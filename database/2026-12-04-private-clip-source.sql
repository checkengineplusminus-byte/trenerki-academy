-- Keep editable production files alongside their private rendered video.
-- Learner RPCs select only the requested video bytes.
alter table ta_private.lesson_process_clips
  add column if not exists editorial_source jsonb;

create table if not exists ta_private.lesson_acceptance_reviews (
  revision text not null,
  course_slug text not null,
  lesson_no integer not null,
  round_no integer not null check (round_no between 1 and 5),
  review_mode text not null check (review_mode in ('model','human')),
  learner jsonb not null,
  teacher jsonb not null,
  critic jsonb not null,
  corrections jsonb not null,
  retest jsonb not null,
  reviewed_at timestamptz not null default now(),
  primary key (revision,course_slug,lesson_no,round_no)
);
alter table ta_private.lesson_acceptance_reviews enable row level security;
revoke all on ta_private.lesson_acceptance_reviews from public,anon,authenticated;
