-- Server-issued, time-limited demo enrolments use the same learner route.
-- Generic previews keep their original scope. Exam certificates retain demo status.
CREATE OR REPLACE FUNCTION ta_accounting_internal.can_read()
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 SELECT ta_accounting_internal.is_editor() OR EXISTS (
  SELECT 1 FROM public.ta_enrollments e
  WHERE e.user_id = auth.uid()
    AND e.course_slug = 'ksiegowosc-od-podstaw'
    AND e.expires_at > now()
    AND (e.status = 'active' OR (
      e.status = 'demo' AND e.amount_grosze = 0
      AND e.stripe_checkout_session_id = 'trenerki_learning_demo_' || e.id::text
    ))
 )
$function$;
