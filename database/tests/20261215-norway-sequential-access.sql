-- Synthetic position matrix: no real payments or participant changes. Run in a rollback transaction.
BEGIN;
DO $qa$
DECLARE tester uuid; c record; lang text; b jsonb; lesson record; stage_end int; frontier int; n int; checks int:=0; order_id uuid; r jsonb;
BEGIN
 SELECT id INTO STRICT tester FROM auth.users WHERE split_part(email,'@',1)='qa-preflight-1795788651405-b' AND split_part(email,'@',2) IN ('example.test','example.invalid');
 IF EXISTS(SELECT FROM ta_norway_private.sale_orders WHERE user_id=tester) OR EXISTS(SELECT FROM public.ta_admins WHERE user_id=tester) THEN RAISE EXCEPTION 'QA must have no orders/admin'; END IF;
 PERFORM set_config('request.jwt.claim.sub',tester::text,true);
 UPDATE ta_norway_private.study_seats SET active=false WHERE user_id=tester;
 UPDATE ta_norway_private.sja_pilot_learners SET active=false WHERE user_id=tester;
 UPDATE ta_norway_private.study_work SET position=1 WHERE user_id=tester;
 UPDATE ta_norway_private.sja_pilot_progress SET next_lesson=1,passed_stage=0 WHERE user_id=tester;
 FOR c IN SELECT d.slug,d.planned_price_ore,d.programme FROM ta_norway_private.course_drafts d JOIN ta_norway_private.sale_offers o USING(slug) WHERE o.sale_mode='released' ORDER BY CASE WHEN d.slug='no-sja-risikovurdering' THEN 0 WHEN d.slug='no-lift-teori' THEN 1 ELSE 2 END,d.slug LOOP
   FOREACH lang IN ARRAY ARRAY['nb','pl','en'] LOOP
     BEGIN PERFORM public.ta_no_course_library(c.slug,lang); RAISE EXCEPTION 'unpaid library %',c.slug; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
     BEGIN PERFORM public.ta_no_library_photos(c.slug,1,lang,null); RAISE EXCEPTION 'unpaid photos %',c.slug; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
     BEGIN PERFORM public.ta_no_lesson_photos(c.slug,1,lang,null); RAISE EXCEPTION 'unpaid assessed photos %',c.slug; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
     IF c.slug='no-sja-risikovurdering' THEN
       IF public.ta_sja_pilot_v1(tester,'state',lang,'{}')->>'error'<>'preview_only' THEN RAISE EXCEPTION 'unpaid SJA';END IF;
     ELSE BEGIN PERFORM public.ta_no_study('read',c.slug,lang); RAISE EXCEPTION 'unpaid study %',c.slug; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END IF;
   END LOOP;
   INSERT INTO ta_norway_private.sale_orders(user_id,course_slug,locale,amount_ore,title,sale_mode,terms_version)
   VALUES(tester,c.slug,'nb',c.planned_price_ore,c.programme#>>'{title,nb}','released','QA-ROLLBACK') RETURNING id INTO order_id;
   IF ta_norway_private.has_learning_access(tester,c.slug) THEN RAISE EXCEPTION 'open order grants access';END IF;
   UPDATE ta_norway_private.sale_orders SET state='paid',paid_at=now(),access_until=now()+interval '1 hour' WHERE id=order_id;
   PERFORM ta_norway_private.sync_paid_seat(tester,c.slug);
   IF NOT ta_norway_private.has_learning_access(tester,c.slug) THEN RAISE EXCEPTION 'paid access denied';END IF;
   IF c.slug='no-sja-risikovurdering' THEN
     r:=public.ta_sja_pilot_v1(tester,'state','nb','{}'); IF r->>'nextLesson'<>'1' THEN RAISE EXCEPTION 'SJA initial position';END IF;
   ELSE r:=public.ta_no_study('read',c.slug,'nb'); IF r->>'number'<>'1' THEN RAISE EXCEPTION 'initial position';END IF;END IF;
   FOR n IN 1..39 LOOP
     IF c.slug='no-sja-risikovurdering' THEN
       -- Independently model each ordered lesson and checkpoint, including stage 8 and final.
       SELECT count(*) INTO frontier FROM ta_norway_private.lesson_drafts l WHERE l.course_slug=c.slug AND l.locale='nb' AND l.lesson_no+(l.material->>'stage')::int-1<=n;
       SELECT count(*) INTO stage_end FROM (SELECT (material->>'stage')::int AS s,max(lesson_no) AS last FROM ta_norway_private.lesson_drafts WHERE course_slug=c.slug AND locale='nb' GROUP BY 1) t WHERE last+s<n;
       UPDATE ta_norway_private.sja_pilot_progress SET next_lesson=least(31, n-stage_end),passed_stage=stage_end WHERE user_id=tester;
     ELSE
       UPDATE ta_norway_private.study_work SET position=n WHERE user_id=tester AND course_slug=c.slug;
       SELECT count(*) INTO frontier FROM ta_norway_private.lesson_drafts l WHERE l.course_slug=c.slug AND l.locale='nb' AND l.lesson_no+(l.material->>'stage')::int-1<=n;
     END IF;
     FOREACH lang IN ARRAY ARRAY['nb','pl','en'] LOOP
       b:=public.ta_no_course_library(c.slug,lang);
       IF (b->>'unlockedThrough')::int<>frontier OR jsonb_array_length(b->'lessons')<>30 OR
        EXISTS(SELECT FROM jsonb_array_elements(b->'lessons') x WHERE ((x->>'n')::int>frontier AND (x->>'locked'<>'true' OR (x-'n'-'stage'-'title'-'locked')<>jsonb_build_object('body','','goal','','checks','[]'::jsonb,'photoCount',0,'exercise','','homework',''))) OR ((x->>'n')::int<=frontier AND (x->>'locked'<>'false' OR NOT x?'body'))) THEN
        RAISE EXCEPTION 'frontier mismatch %/%/% expected % got %',c.slug,lang,n,frontier,b->>'unlockedThrough';
       END IF;
       IF frontier<30 THEN
        BEGIN PERFORM public.ta_no_library_photos(c.slug,frontier+1,lang,null); RAISE EXCEPTION 'future gallery'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
        BEGIN PERFORM public.ta_no_lesson_photos(c.slug,frontier+1,lang,1); RAISE EXCEPTION 'future photo'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
       END IF;
       IF frontier>0 THEN PERFORM public.ta_no_library_photos(c.slug,1,lang,null);END IF;
       checks:=checks+1;
     END LOOP;
   END LOOP;
   UPDATE ta_norway_private.sale_orders SET access_until=now()-interval '1 second' WHERE id=order_id;
   IF ta_norway_private.has_learning_access(tester,c.slug) THEN RAISE EXCEPTION 'expired paid access';END IF;
   UPDATE ta_norway_private.sale_orders SET state='refunded' WHERE id=order_id;
 IF ta_norway_private.has_learning_access(tester,c.slug) THEN RAISE EXCEPTION 'refunded paid access'; END IF;
 END LOOP;
 IF checks<>936 THEN RAISE EXCEPTION 'missing course coverage %',checks;END IF;
 RAISE NOTICE 'Verified % course/language/position combinations',checks;
END $qa$;
ROLLBACK;
SELECT '936 course/locale/position combinations, unpaid and expired access and photo boundaries verified' AS result;
