-- HTTP 409 reports an optimistic conflict without retrying a serialization failure.
-- Keep every existing validation, privilege and version check.
DO $migration$
DECLARE proc_name text; original text; revised text;
BEGIN
 FOREACH proc_name IN ARRAY ARRAY['public.ta_accounting_core_homework_save(smallint,text,boolean,integer)', 'public.ta_accounting_form_save(text,text,text,integer,jsonb)', 'public.ta_accounting_note_save(integer,text,timestamp with time zone)', 'public.ta_accounting_official_draft_save(text,integer,jsonb,integer)'] LOOP
  SELECT pg_get_functiondef(proc_name::regprocedure) INTO original;
  revised := replace(original, '''40001''', '''PT409''');
  IF revised <> original THEN EXECUTE revised; END IF;
 END LOOP;
END
$migration$;
