-- Carry pre-exam written submissions forward and remove the obsolete review tickets.
-- No learner receives a stage grade until they answer the new exam.
update ta_norway_private.study_work w
set portfolio=jsonb_set(w.portfolio,array[w.position::text],w.portfolio->w.position::text||
 jsonb_build_object('status','open','previousSubmissionStatus','pending')),revision=gen_random_uuid()
where w.position between 1 and 38 and w.portfolio->w.position::text->>'kind'='checkpoint'
 and w.portfolio->w.position::text->>'status'='pending' and not (w.portfolio->w.position::text ? 'stageResult')
 and not (w.course_slug='no-hms-for-ledere' and w.portfolio->w.position::text->>'number'='8');

update ta_norway_private.sja_pilot_progress p
set checkpoints=jsonb_set(p.checkpoints,array[(p.passed_stage+1)::text],p.checkpoints->((p.passed_stage+1)::text)||
 jsonb_build_object('status','open','previousSubmissionStatus','pending')),updated_at=now()
where p.passed_stage between 0 and 7 and p.checkpoints->((p.passed_stage+1)::text)->>'status'='pending'
 and not (p.checkpoints->((p.passed_stage+1)::text) ? 'stageResult');
