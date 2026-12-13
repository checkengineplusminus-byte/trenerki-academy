-- All orders, fixtures and changes to the release register are rolled back.
begin;
do $test$
declare buyer uuid; slug text; n int:=0; amount int; item jsonb; second_try jsonb; result jsonb; checkid uuid; session_ref text; payref text; fixture record;
begin
 select id into strict buyer from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b' and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 if exists(select 1 from ta_norway_private.sale_orders where user_id=buyer) or exists(select 1 from ta_norway_private.study_seats where user_id=buyer and active)
 or exists(select 1 from ta_norway_private.sja_pilot_learners where user_id=buyer and active) then raise exception 'Use a clean QA participant'; end if;
 if has_function_privilege('authenticated','public.ta_no_begin_order(uuid,text,text,integer,text,text)','execute') or has_function_privilege('anon','public.ta_no_order_event(uuid,text,text,text,uuid,integer,text,timestamptz)','execute') then raise exception 'customer can create or settle orders';end if;
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 update ta_norway_private.sale_offers set sale_mode='closed';
 if public.ta_no_sale_offers() is distinct from '[]'::jsonb then raise exception 'Closed catalogue visible';end if;
 for fixture in select d.slug as course,d.planned_price_ore as price from ta_norway_private.course_drafts d join ta_norway_private.sale_offers o using(slug) order by d.slug loop
  slug:=fixture.course;amount:=fixture.price;n:=n+1;
  update ta_norway_private.sale_offers set sale_mode='closed';
  begin perform public.ta_no_begin_order(buyer,slug,'nb',amount,'released','NO-2026-12-03');raise exception 'closed course sellable';exception when others then if sqlerrm<>'sales_closed' then raise;end if;end;
  update ta_norway_private.sale_offers o set sale_mode='released' where o.slug=fixture.course;
  item:=public.ta_no_sale_offers();
  if jsonb_array_length(item) is distinct from 1 or item#>>'{0,slug}' is distinct from fixture.course
   or (item#>>'{0,amount}')::int is distinct from amount or item#>>'{0,currency}' is distinct from 'NOK'
   or item#>>'{0,mode}' is distinct from 'released' then raise exception 'Single course offer mismatch';end if;
  for second_try in select jsonb_build_object('id',d.slug,'amount',d.planned_price_ore) from ta_norway_private.course_drafts d where d.slug<>fixture.course loop
   begin
    perform public.ta_no_begin_order(buyer,second_try->>'id','pl',(second_try->>'amount')::int,'released','NO-2026-12-03');
    raise exception 'A closed course was offered with a different course';
   exception when others then if sqlerrm<>'sales_closed' then raise;end if;end;
  end loop;
  update ta_norway_private.course_drafts d set planned_price_ore=amount+1 where d.slug=fixture.course;
  if public.ta_no_sale_offers() is distinct from '[]'::jsonb then raise exception 'Unapproved price visible';end if;
  begin perform public.ta_no_begin_order(buyer,slug,'nb',amount+1,'released','NO-2026-12-03');raise exception 'Unapproved price accepted';exception when others then if sqlerrm<>'sales_closed' then raise;end if;end;
  update ta_norway_private.course_drafts d set planned_price_ore=amount where d.slug=fixture.course;
  begin perform public.ta_no_begin_order(buyer,slug,'nb',amount+1,'released','NO-2026-12-03');raise exception 'bad price';exception when others then if sqlerrm<>'quote_changed' then raise;end if;end;
  begin perform public.ta_no_begin_order(buyer,slug,'en',amount,'pilot','NO-2026-12-03');raise exception 'pilot accepted';exception when others then if sqlerrm<>'quote_changed' then raise;end if;end;
  item:=public.ta_no_begin_order(buyer,slug,'pl',amount,'released','NO-2026-12-03');checkid:=(item->>'id')::uuid;
  second_try:=public.ta_no_begin_order(buyer,slug,'nb',amount,'released','NO-2026-12-03');
  if item<>second_try or jsonb_array_length(public.ta_no_my_purchases())<>0 then raise exception 'duplicate order or unpaid access';end if;
  session_ref:='cs_live_TEST'||n::text;payref:='pi_TEST'||n::text;
  begin perform public.ta_no_order_event(checkid,'paid',payref,session_ref,buyer,amount,'pln',now());raise exception 'wrong currency';exception when others then if sqlerrm<>'order_mismatch' then raise;end if;end;
  begin perform public.ta_no_order_event(checkid,'paid',payref,session_ref,gen_random_uuid(),amount,'nok',now());raise exception 'wrong account';exception when others then if sqlerrm<>'order_mismatch' then raise;end if;end;
  result:=public.ta_no_order_event(checkid,'paid',payref,session_ref,buyer,amount,'nok',now());
  perform public.ta_no_order_event(checkid,'paid',payref,session_ref,buyer,amount,'nok',now());
  if result->>'state' is distinct from 'paid' or jsonb_array_length(public.ta_no_my_purchases())<>1 then raise exception 'fulfillment';end if;
  if slug='no-sja-risikovurdering' then
   if not exists(select 1 from ta_norway_private.sja_pilot_learners where user_id=buyer and sale_managed and active) then raise exception 'missing SJA seat';end if;
  else
   if not exists(select 1 from ta_norway_private.study_seats where user_id=buyer and course_slug=fixture.course and sale_managed and active) then raise exception 'missing study seat';end if;
   if (public.ta_no_study('read',slug,'pl')->>'position')::int is distinct from 1 then raise exception 'reader inaccessible';end if;
  end if;
  begin perform public.ta_no_begin_order(buyer,slug,'pl',amount,'released','NO-2026-12-03');raise exception 'repurchase accepted';exception when others then if sqlerrm<>'already_owned' then raise;end if;end;
  perform public.ta_no_order_event(checkid,'refund',payref,null,null,amount,'nok');
  result:=public.ta_no_order_event(checkid,'paid',payref,session_ref,buyer,amount,'nok',now());
  if result->>'state'<>'refunded' or public.ta_no_my_purchases()<>'[]'::jsonb then raise exception 'refund replay';end if;
 end loop;
 update ta_norway_private.sale_offers set sale_mode='released';
 if jsonb_array_length(public.ta_no_sale_offers()) is distinct from 8 then raise exception 'Complete catalogue missing';end if;
 update ta_norway_private.sale_offers set sale_mode='closed' where sale_offers.slug='no-sja-risikovurdering';
 if jsonb_array_length(public.ta_no_sale_offers()) is distinct from 7
   or exists(select from jsonb_array_elements(public.ta_no_sale_offers()) row where row->>'slug'='no-sja-risikovurdering') then
   raise exception 'Closing SJA affects the wrong offers';
 end if;
 if n<>8 then raise exception 'incomplete catalogue: %',n;end if;
end $test$;
rollback;
select 'PASS: 8 individual courses, 56 closed alternatives, catalogue of 0/1/7/8, NOK prices, quote, retry, repeat payment, ownership, access, refund and replay' as result;
