-- Only new, submitted work. No rows, grants, exam eligibility or prior grades are rewritten.
DO $guard$
BEGIN
 IF md5(pg_get_functiondef('public.ta_accounting_core_homework_save(smallint,text,boolean,integer)'::regprocedure)) IS DISTINCT FROM '9ecb8c1dc967f5ee91698e68e5608e89' THEN
  RAISE EXCEPTION 'Function changed since review. Review before applying this migration.';
 END IF;
END
$guard$;
CREATE OR REPLACE FUNCTION public.ta_accounting_core_homework_save(p_topic_no smallint, p_response text, p_submit boolean, p_expected_version integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 v_user uuid := auth.uid();
 v_before public.ta_accounting_core_homework_v3;
 v_saved public.ta_accounting_core_homework_v3;
BEGIN
 IF v_user IS NULL OR NOT ta_accounting_internal.can_read() THEN
  RAISE EXCEPTION 'Wymagane zalogowane konto z dostępem do kursu.' USING ERRCODE='42501';
 END IF;
 IF p_topic_no IS NULL OR p_topic_no<1 OR p_topic_no>100 OR NOT EXISTS(
  SELECT 1 FROM public.ta_accounting_core_materials_v3 m WHERE m.topic_no=p_topic_no
    AND (m.editorial_status='approved' OR ta_accounting_internal.is_editor() OR (m.editorial_status='review_needed' AND EXISTS (SELECT 1 FROM public.ta_courses c WHERE c.slug='ksiegowosc-od-podstaw' AND c.published=true)))
 ) THEN
  RAISE EXCEPTION 'Ten temat nie ma dostępnej praktyki.' USING ERRCODE='42501';
 END IF;
 IF p_response IS NULL OR char_length(p_response)>10000 OR p_submit IS NULL OR
   (p_submit AND char_length(btrim(p_response))<120) THEN
  RAISE EXCEPTION 'Zapisz odpowiedź do 10 000 znaków. Przed oddaniem zadania opisz pracę własnymi słowami (minimum 120 znaków).';
 END IF;
 -- Check only new submissions. A draft may be incomplete. Leave historical rows intact.
 IF p_submit THEN
  DECLARE
   v_task text;
   v_body text;
   v_words text[];
   v_hidden text := chr(173)||chr(8203)||chr(8204)||chr(8205)||chr(8206)||chr(8207)||chr(8288)||chr(65279);
  BEGIN
   SELECT m.material#>>'{practice,task}' INTO v_task
    FROM public.ta_accounting_core_materials_v3 m WHERE m.topic_no=p_topic_no;
   v_body := btrim(regexp_replace(lower(translate(p_response,v_hidden,'')), '[^[:alnum:]ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]+',' ','g'));
   v_task := btrim(regexp_replace(lower(translate(v_task,v_hidden,'')), '[^[:alnum:]ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]+',' ','g'));
   IF v_body<>'' AND v_body=v_task THEN
    RAISE EXCEPTION 'To treść polecenia. Pokaż własne rozwiązanie. Wybierz jedną pozycję z zadania i wyjaśnij, co z niej wynika.' USING ERRCODE='22023';
   END IF;
   v_words := string_to_array(v_body,' ');
   IF char_length(replace(v_body,' ',''))<24 OR cardinality(v_words)<6 THEN
    RAISE EXCEPTION 'Brakuje konkretnych danych. Podaj przykład z zadania, pokaż swoje obliczenie lub decyzję i dodaj wniosek.' USING ERRCODE='22023';
   END IF;
   IF (SELECT count(DISTINCT word) FROM unnest(v_words) word)<4 OR
      strpos(substr(v_body||' '||v_body||' ',2),v_body||' ') < char_length(v_body)+1 THEN
    RAISE EXCEPTION 'Odpowiedź się powtarza. Zostaw jeden opis, a potem dopisz, jak sprawdzisz swój wynik lub decyzję.' USING ERRCODE='22023';
   END IF;
   IF EXISTS(
    SELECT 1 FROM public.ta_accounting_core_homework_v3 h
    WHERE h.user_id=v_user AND h.topic_no<>p_topic_no AND h.submitted_at IS NOT NULL
      AND lower(btrim(regexp_replace(translate(h.response,v_hidden,''),'[[:space:]]+',' ','g')))=
          lower(btrim(regexp_replace(translate(p_response,v_hidden,''),'[[:space:]]+',' ','g')))
   ) THEN
    RAISE EXCEPTION 'Ta odpowiedź została już oddana w innym temacie. Wykorzystaj dane z obecnego zadania i zapisz własny wniosek.' USING ERRCODE='22023';
   END IF;
  END;
 END IF;
 SELECT * INTO v_before FROM public.ta_accounting_core_homework_v3
  WHERE user_id=v_user AND topic_no=p_topic_no FOR UPDATE;
 IF NOT FOUND THEN
  IF p_expected_version IS NOT NULL THEN
   RAISE EXCEPTION 'Wersja zadania zmieniła się. Odśwież i porównaj odpowiedzi.' USING ERRCODE='PT409';
  END IF;
  INSERT INTO public.ta_accounting_core_homework_v3(user_id,topic_no,response,version,submitted_at,updated_at)
   VALUES(v_user,p_topic_no,p_response,1,CASE WHEN p_submit THEN now() ELSE NULL END,now())
   ON CONFLICT DO NOTHING RETURNING * INTO v_saved;
  IF v_saved.user_id IS NULL THEN
   RAISE EXCEPTION 'Zadanie zapisano w drugim oknie. Odczytaj aktualny tekst przed edycją.' USING ERRCODE='PT409';
  END IF;
 ELSE
  IF p_expected_version IS DISTINCT FROM v_before.version THEN
   RAISE EXCEPTION 'W innym oknie zapisano nową wersję. Nie nadpisano Twojego tekstu.' USING ERRCODE='PT409';
  END IF;
  UPDATE public.ta_accounting_core_homework_v3
   SET response=p_response,version=version+1,submitted_at=CASE WHEN p_submit THEN now() ELSE NULL END,updated_at=now()
   WHERE user_id=v_user AND topic_no=p_topic_no AND version=v_before.version
   RETURNING * INTO v_saved;
  IF v_saved.user_id IS NULL THEN
   RAISE EXCEPTION 'Konflikt wersji. Zachowaj swoje zmiany i odśwież.' USING ERRCODE='PT409';
  END IF;
 END IF;
 RETURN to_jsonb(v_saved);
END
$function$
;
