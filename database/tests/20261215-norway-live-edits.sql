-- Run as the editorial owner. Verify all three locales without storing student data.
begin;
set local lock_timeout='2s';
set constraints all immediate;
do $test$
declare
 c text := 'no-sja-risikovurdering';
 ph text;
 lh text;
begin
 if (select count(*) from jsonb_array_elements(public.ta_no_sale_offers()) a
     where a->>'mode'='released' and a->>'currency'='NOK'
     and a->'amount'=public.ta_no_catalogue_quote(a->>'slug')->'amount'
     and (select count(*) from ta_norway_private.lesson_drafts d where d.course_slug=a->>'slug'
         and d.locale in ('pl','en','nb') and d.lesson_no between 1 and 30 and d.status='draft')=90)<>8
 then raise exception 'Live catalogue or active lessons incomplete'; end if;
 if has_table_privilege('anon','ta_norway_private.course_editorial_versions','SELECT')
 or has_table_privilege('authenticated','ta_norway_private.course_editorial_versions','SELECT')
 then raise exception 'Private snapshot exposed'; end if;
 select md5(programme::text) into strict ph from ta_norway_private.course_drafts where slug=c;
 select md5(material::text) into strict lh from ta_norway_private.lesson_drafts
 where course_slug=c and locale='nb' and lesson_no=1;
 update ta_norway_private.course_drafts set programme=programme||'{"rollback_test":true}'::jsonb where slug=c;
 update ta_norway_private.lesson_drafts set material=material||'{"rollback_test":true}'::jsonb
   where course_slug=c and locale='nb' and lesson_no=1;
 if not exists(select 1 from ta_norway_private.course_editorial_versions where course_slug=c and programme_md5=ph)
 or not exists(select 1 from ta_norway_private.lesson_editorial_versions where course_slug=c and lesson_no=1
  and locale='nb' and revision='auto-'||lh and material_md5=lh)
 then raise exception 'Previous revision was not archived'; end if;
 begin
  update ta_norway_private.course_drafts set programme=programme-'approvedPriceNok' where slug=c;
  raise exception 'Missing catalogue price accepted';
 exception when sqlstate 'P6101' then null; end;
 begin
  update ta_norway_private.lesson_drafts set material=material-'body' where course_slug=c and lesson_no=1 and locale='nb';
  raise exception 'Missing lesson body accepted';
 exception when sqlstate 'P6102' then null; end;
 begin
  update ta_norway_private.course_drafts set programme=programme#-'{protectedAssessmentDraft,questions,0,localized,en}' where slug=c;
  raise exception 'Incomplete question accepted';
 exception when sqlstate 'P6103' then null; end;
 if jsonb_array_length(public.ta_no_sale_offers())<>8 then raise exception 'Lost an offer'; end if;
end $test$;
select jsonb_array_length(public.ta_no_sale_offers()) offers, 2 as previous_versions_checked, 3 as rejected_edits;
rollback;
