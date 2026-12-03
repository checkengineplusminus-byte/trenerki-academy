-- All eight verified offers form one release.
create or replace function ta_norway_private.catalogue_released() returns boolean
language sql stable set search_path='' as $$
 select count(*)=8 and count(*) filter(where o.sale_mode='released' and d.programme->>'approvedPriceCurrency'='NOK' and (d.programme->>'approvedPriceNok')::int * 100 = d.planned_price_ore)=8
 from ta_norway_private.sale_offers o join ta_norway_private.course_drafts d using(slug)
 where o.slug=any(array['no-fallsikring-teori','no-grunnleggende-hms','no-hms-for-ledere','no-internkontroll','no-lift-teori','no-sja-risikovurdering','no-stillas-stiger-bruker','no-verneombud-40']);
$$;
revoke all on function ta_norway_private.catalogue_released() from public, anon, authenticated;

-- Keep existing grants, submission records, grading and role checks in the live routines.
do $patch$
declare
 edit record; original text;
begin
 for edit in select * from (values
  ('ta_norway_private.study(text,text,text,uuid,jsonb)','return jsonb_build_object(''status'',work->''status'');
   elsif p_action=''review'' then','return jsonb_build_object(''status'',work->''status'',''selfCheckFeedback'',case when kind=''lesson'' then mat#>>''{assessment,feedback}'' end);
   elsif p_action=''review'' then'),
  ('public.ta_sja_pilot_v1(uuid,text,text,jsonb)','return jsonb_build_object(''ok'',true,''status'',''pending'',''nextLesson'',p.next_lesson);','return jsonb_build_object(''ok'',true,''status'',''pending'',''nextLesson'',p.next_lesson,''selfCheckFeedback'',m#>>''{assessment,feedback}'');'),
  ('public.ta_sja_pilot_v1(uuid,text,text,jsonb)','return jsonb_build_object(''ok'',true,''status'',''pending'',''expertReviewRequired'',true);','return jsonb_build_object(''ok'',true,''status'',''pending'',''expertReviewRequired'',true,''selfCheckFeedback'',(select l.material#>>''{assessment,feedback}'' from ta_norway_private.lesson_drafts l where l.course_slug=''no-sja-risikovurdering'' and l.locale=p_locale and l.lesson_no=30));'),
  ('public.ta_no_sale_offers()','where o.sale_mode<>''closed''','where ta_norway_private.catalogue_released() and o.sale_mode=''released'''),
  ('public.ta_no_begin_order(uuid,text,text,integer,text,text)',' select o.sale_mode,d.planned_price_ore',' -- Hold all eight quotes through this transaction so a concurrent closure cannot open a partial catalogue.
 perform d.slug from ta_norway_private.sale_offers o join ta_norway_private.course_drafts d using(slug) order by d.slug for share of o,d;
 if not ta_norway_private.catalogue_released() then raise exception ''sales_closed'';end if;
 select o.sale_mode,d.planned_price_ore')
 ) as changes(signature,before_text,after_text) loop
  select pg_get_functiondef(edit.signature::regprocedure) into strict original;
  if strpos(original,edit.after_text)=0 then
   if (length(original)-length(replace(original,edit.before_text,'')))<>length(edit.before_text) then raise exception 'Cannot identify unique patch site in %',edit.signature; end if;
   execute replace(original,edit.before_text,edit.after_text);
  end if;
 end loop;
end;
$patch$;
