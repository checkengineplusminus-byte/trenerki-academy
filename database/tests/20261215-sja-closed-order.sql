-- Pre-release only. The existing SJA gate must be closed before and after.
-- No release switches, payment provider calls, user creation or grant changes.
begin;
set local lock_timeout = '3s';
do $gate$
declare
  target constant text := 'no-sja-risikovurdering';
  buyer uuid;
  amount integer;
  lang text;
  mode text;
  denied integer := 0;
begin
  select d.planned_price_ore into strict amount
    from ta_norway_private.course_drafts d
    join ta_norway_private.sale_offers o using (slug)
   where d.slug=target and d.status='draft' and o.sale_mode='closed'
     and d.programme->>'published'='false'
     and d.programme->>'approvedPriceCurrency'='NOK'
     and d.planned_price_ore>0 and d.planned_price_ore%100=0
     and (d.programme->>'approvedPriceNok')::integer*100=d.planned_price_ore
     for share of d,o;
  select id into strict buyer from auth.users
   where split_part(email,'@',1)='qa-preflight-1795788651405-b'
     and split_part(email,'@',2) in ('example.test','example.invalid')
     and deleted_at is null and email_confirmed_at is not null;
  if exists(select from ta_norway_private.sale_orders where course_slug=target and user_id=buyer)
    or exists(select from ta_norway_private.sja_pilot_learners where user_id=buyer and active)
  then raise exception 'Expected a clean synthetic buyer';end if;
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  if exists(select from jsonb_array_elements(public.ta_no_sale_offers()) t where t->>'slug'=target)
    or exists(select from jsonb_array_elements(public.ta_no_my_purchases()) t where t->>'slug'=target)
  then raise exception 'SJA visible for purchase or owned by QA';end if;
  foreach mode in array array['anon','authenticated'] loop
    if has_function_privilege(mode,'public.ta_no_begin_order(uuid,text,text,integer,text,text)','execute')
      or has_function_privilege(mode,'public.ta_no_order_event(uuid,text,text,text,uuid,integer,text,timestamptz)','execute')
    then raise exception 'Direct order access';end if;
  end loop;
  foreach lang in array array['pl','nb','en'] loop
    for attempt in 1..2 loop
      begin
        perform public.ta_no_begin_order(buyer,target,lang,amount,'released','NO-2026-12-03');
        raise exception 'Order accepted for closed SJA';
      exception when raise_exception then
        if sqlerrm <> 'sales_closed' then raise;end if;
        denied := denied+1;
      end;
    end loop;
  end loop;
  if denied<>6 or exists(select from ta_norway_private.sale_orders where course_slug=target and user_id=buyer)
    or exists(select from ta_norway_private.sja_pilot_learners where user_id=buyer and active)
    or not exists(select from ta_norway_private.sale_offers where slug=target and sale_mode='closed')
  then raise exception 'Unexpected result or side effect';end if;
end $gate$;
rollback;
select 'SJA pre-release: hidden, both web roles restricted, 6 rejected requests, no QA order or access' as result;
