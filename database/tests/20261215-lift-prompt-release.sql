-- Prepared Lift question-only update. Default is ROLLBACK.
-- Do not change to COMMIT until c5a0368e2ca124a08f12bfe7280181817b40294f or
-- a verified descendant is deployed live with the compatibility reader.
-- No paid course content or learner records are stored in this SQL.
begin;
set local lock_timeout='5s';
lock table ta_norway_private.lesson_photos in share row exclusive mode;
lock table ta_norway_private.course_drafts,ta_norway_private.sale_offers in share mode;
create temp table lift_expected(l int primary key,stamp text) on commit drop;
insert into lift_expected values (14,'08141a3bb02a8f87bc0fcacd18a3a58b'),(15,'ae5cd43c7edd96cac2988e9cdb6a09f6'),(16,'73ce60137a7d27e8e0fdb9af3e91017b'),(17,'6c697ff32fe8a02e7b97f7f7d8cf3f43');
create temp table lift_incoming on commit drop as
 select e.l,(r->>'photo')::int n,r->'before' old,r->'after' new,r->>'before_labels_md5' old_stamp,r->>'webp_sha256' webp,r->>'source_sha256' source
 from lift_expected e join ta_norway_private.lesson_editorial_versions v on v.course_slug='no-lift-teori' and v.lesson_no=e.l and v.locale='pl' and v.revision='lift-unique-prompts-20261215-v1' and v.material_md5=e.stamp and md5(v.material::text)=e.stamp
 cross join lateral jsonb_array_elements(v.material->'rows') r;
create temp table lift_result(changed int,scenes int,localized int,unique_questions int,api_matches int,offers_unchanged boolean) on commit drop;
do $release$
declare c text:='no-lift-teori'; offer jsonb; old_count int; new_count int; updated int; la text; le int; j jsonb; m int; unique_total int:=0; match_total int:=0; i record;
begin
 offer:=public.ta_no_sale_offers();
 if jsonb_array_length(offer)<>8 or (select count(distinct a->>'slug') from jsonb_array_elements(offer)a)<>8 or exists(select 1 from jsonb_array_elements(offer)a where a->>'mode'<>'released' or a->>'currency'<>'NOK' or a->'amount' is distinct from public.ta_no_catalogue_quote(a->>'slug')->'amount') then raise exception 'Sales unavailable or catalogue mismatch';end if;
 if not exists(select from ta_norway_private.course_drafts where slug=c and status='draft' and programme->>'published'='false') then raise exception 'Course state changed';end if;
 if (select count(*) from lift_incoming)<>76 or (select count(distinct (l,n)) from lift_incoming)<>76 then raise exception 'Incomplete staged set';end if;
 if exists(select from lift_incoming where l not between 14 and 17 or n not between 2 and 20 or md5(old::text)<>old_stamp or old#-'{pl,check,q}'#-'{nb,check,q}'#-'{en,check,q}' is distinct from new#-'{pl,check,q}'#-'{nb,check,q}'#-'{en,check,q}') then raise exception 'Candidate changed fields other than prompt';end if;
 if exists(select from lift_incoming s left join ta_norway_private.lesson_photos p on p.course_slug=c and p.lesson_no=s.l and p.photo_no=s.n where p.photo_no is null or p.source_sha256<>s.source or encode(sha256(p.image_webp),'hex')<>s.webp or p.motion_mp4 is not null or (p.labels is distinct from s.old and p.labels is distinct from s.new)) then raise exception 'Concurrent changes detected';end if;
 select count(*) filter(where p.labels=s.old),count(*) filter(where p.labels=s.new) into old_count,new_count from lift_incoming s join ta_norway_private.lesson_photos p on p.course_slug=c and p.lesson_no=s.l and p.photo_no=s.n;
 if not ((old_count=76 and new_count=0) or (old_count=0 and new_count=76)) then raise exception 'Mixed version detected';end if;
 update ta_norway_private.lesson_photos p set labels=s.new from lift_incoming s where p.course_slug=c and p.lesson_no=s.l and p.photo_no=s.n and p.labels=s.old;
 get diagnostics updated=row_count;
 if updated<>old_count then raise exception 'Update count differs';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',(select t.user_id from public.ta_admins t join ta_norway_private.sja_pilot_reviewers rev using(user_id) where t.role='owner' and rev.active),'role','authenticated')::text,true);
 foreach la in array array['pl','nb','en'] loop
  for le in 1..30 loop
   j:=public.ta_no_lesson_photos(c,le,la,null);
   select count(distinct lower(btrim(e#>>'{check,q}'))) into m from jsonb_array_elements(j)e;
   if jsonb_array_length(j)<>20 or m<>20 then raise exception 'Incomplete or repeated prompts % %',la,le;end if;
   unique_total:=unique_total+m;
   select count(*) into m from jsonb_array_elements(j)e join ta_norway_private.lesson_photos p on p.course_slug=c and p.lesson_no=le and p.photo_no=(e->>'n')::int where e-'n'-'width'-'height'-'motion'=p.labels->la and e->>'motion' is null and not e?'_editorial' and nullif(e#>>'{check,why}','') is not null;
   if m<>20 then raise exception 'API mismatch % %',la,le;end if;
   match_total:=match_total+m;
  end loop;
 end loop;
 perform set_config('request.jwt.claims','{}',true);
 if public.ta_no_sale_offers() is distinct from offer then raise exception 'Offer changed';end if;
 insert into lift_result values(updated,76,228,unique_total,match_total,true);
end
$release$;
select * from lift_result;
rollback;
