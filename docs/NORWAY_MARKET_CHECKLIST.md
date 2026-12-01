# NORWAY — delivery checklist / register
Updated 2026-12-01. Track only measured work. Never mark a draft as a completed lesson. Update after each successful change.

## Course production
All eight programmes have eight stage outlines in nb/pl/en. Private database contains 37 aligned lesson drafts (111 localized records); 30 SJA lessons and seven introductory drafts for the other programmes, each in all three languages. None has passed full editorial, human expert and platform acceptance. Each course needs at least 30 substantive distinct lessons in each language (240 aligned lessons / 720 localized versions minimum; increase lesson count as needed for realistic duration). Learning time must be substantiated by reading, practice, homework and assessment, not just declared.

| Slug | All drafts nb/pl/en | Fully accepted lessons | Minimum minutes | Stage outlines | Published |
|---|---|---|---|---|---|
| no-hms-for-ledere | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-verneombud-40 | 1/1/1 | 0/30 | 2400 | 8/8 | No |
| no-lift-teori | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-fallsikring-teori | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-stillas-stiger-bruker | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-sja-risikovurdering | 30/30/30 | 0/30 | 480 | 8/8 | No |
| no-grunnleggende-hms | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-internkontroll | 1/1/1 | 0/30 | 480 | 8/8 | No |

Per course acceptance (all unchecked initially): full trilingual texts and terminology; time budget and real tasks; practical scenario, two useful tips, curiosity, homework and self-check per lesson; original diagrams and alt text; eight checkpoints; validated protected randomized assessment bank; learner access and progress tests; certificate scope; documented source review; real domain expert approval; 10 environment and 64 adversarial tests as defined in COURSE_QUALITY_STANDARD.md.

## Measured content quality — 2026-12-01

| Course | Structured drafts nb/pl/en | Estimated minutes per language (structured only) | Draft practice/homework/illustrations/self-check (aligned) | Expert acceptance | Final test results |
|---|---|---:|---|---|---|
| HMS for ledere | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |
| Verneombud og AMU | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |
| Lift theory | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |
| Fall protection | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |
| Scaffold and ladder user | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |
| SJA / risk assessment | 30/30/30 | 894 | 30/30/30/30 | pending | 0/10; 0/64 |
| Foundational HMS | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |
| Internkontroll | 0/0/0 | 0 | 0/0/0/0 | pending | 0/10; 0/64 |

The 113 minutes are a provisional reading/practice/homework/self-check budget, not measured learner time. No validated stage checkpoint or final exam bank exists yet. For SJA, lessons 2–6 (stage 1: 2–3, stage 2: 4–5, stage 3: 6) now contain goals, original explanations, fictional workplace scenarios, desk exercises, homework with self-check criteria, pitfalls, curiosity, two tips, private practice Q&A with feedback, and original localized SVG diagrams with alt text. Source review 2026-12-01: Arbeidstilsynet risk assessment guidance and organisation/management/participation regulations §7-1. Drafts require further expansion, visual rendering checks, learner timing and expert review; no approved lesson credit. All five translated titles per language are distinct, and all 15 new records passed SQL field coverage checks (body >=600 characters, two tips, assessment fields, SVG+alt). Inserts used conflict-safe semantics; no existing lessons changed. SQL read-back: 39 localized records / 13 aligned drafts / 8 draft courses; private tables have RLS enabled, no schema usage or SELECT for anon/authenticated. Historical note: this paragraph describes the first five structured SJA drafts (lessons 2–6), not the current total.

Second verified SJA batch (lessons 7–11): acute hazard mapping, cumulative exposure, likelihood, consequence, and risk matrices with uncertainty. All five are aligned across nb/pl/en. Each includes an original substantive explanation (1,110–1,240 characters), objective, four actionable analysis steps, fictional scenario, desk exercise, homework with self-check criteria, common pitfalls, curiosity, two tips, three-option practice question with validated answer and feedback, and distinct localized original SVG diagram. Added 164 estimated minutes per language (277 total structured minutes); timings remain estimates, not observed learner duration. Current SQL read-back: 15/15 inserted and 15/15 structural checks passed, 11 drafts and 10 structured drafts per SJA language, 54 localized records across all eight programmes (18 aligned drafts). RLS enabled and anon/authenticated schema and SELECT permissions absent. 83 published Polish courses unaffected; eight Norwegian course drafts remain unpublished. Sources rechecked 2026-12-01: Arbeidstilsynet risikovurdering guidance (hazard identification, likelihood, severity, uncertainty and documentation), AML §3-1(2)(c), internkontrollforskriften §5. No actual browser/learner timing, stage checkpoints or human expert acceptance yet. Next content target: controls hierarchy, selecting controls, effectiveness verification, residual risk and stage checks; revisit introductory lesson 1. Full course cover and NOK release gates remain pending.

## Latest measured SJA state — 2026-12-01

- SQL read-back: 30/30 contiguous lessons in each of nb/pl/en, 90 localized SJA records; 8 distinct stages, 30/30 structured lessons and 30/30 practice question/answer fields per language. Estimated reading/practice/homework/self-check budget 894 minutes (14 h 54 min) per language, not measured learner duration. All 30 illustrations per language have SVG namespace prefix; rendering and human translation/expert checks remain pending. Body length varies (695–1240 characters); expand shorter explanations as needed rather than treating structural completeness as final acceptance.
- Private protectedAssessmentDraft: 24 distinct question records and 8 checkpoints; proposed stratified 16-question draw (2 per stage), shuffled options, threshold 80%, all checkpoints and capstone required. Selection policy explicitly has implemented=false; no final examiner or certificate integration yet. Lesson 30 contains three localized fictional written SJA assignments including roof tiles and balcony deliveries, weighted rubric and mandatory critical safety criteria.
- Implemented a separate formative workshop at /sja-praktyka?lang=nb/pl/en: fictional assignments, learner-authored 5–12-row risk register, general analysis, stop decision, consent, authenticated Anielka review. Backend Edge Function ta-sja-practice version 1 ACTIVE with JWT verification and confirmed account check; reuses existing tutor quota. Score gate requires >=80/100, full critical criteria, no unsafe assessment and a hold decision for the deliberately unconfirmed scenarios. No final exam credit, enrollment or certificate can be generated by the workshop. 33 direct source assertions passed (input validation, critical scoring, malformed model response rejection), deployment workflow has a dedicated Node test gate. Commit bb3814015c0a77e46fd440b4d788ce05e27fe97e, Expo reported success. Independent live browser/real authenticated model submission not verified; web fetch of production route was unavailable. Final assessment must remain private, server-assigned, integrated with learner progress and independently reviewed before certification.
- Private tables: RLS on, no schema usage or SELECT permissions for anon/authenticated, 83 published PLN courses preserved. No Norwegian sale or certificate enabled. Remaining SJA priorities: secure course learner access/progress, server-side checkpoint and protected exam implementation, persist learner capstone submissions and independent grading/review, full acceptance and translation/illustration quality, original HD course cover, validated NOK checkout, NB+EN PDF/email, and end-to-end testing. Do not move on to new courses until SJA's complete learner journey is ready or an external expert approval is the only remaining blocker.

### Independent database regression — 2026-12-01

This run inserted lessons 12–29 (54 localized rows), expanded lesson 1 in all three languages, and added original diagrams to the existing three localized capstone records without replacing its rubric. The current 90/90 localized lessons pass structural checks; all 90 SVG documents parse as well-formed XML, but this is not a visual inspection. The 24 bank items have 72/72 complete localized question/option/feedback records; 8 checkpoints have 24/24 localized tasks and rubrics. In a read-only SQL simulation, 40/40 stratified draws selected 16 distinct items (2 from each of 8 stages; 40 distinct sets). This tests the proposed selection algorithm, not a deployed examination service. Added reusable read-only aggregate checks in `scripts/check-sja-draft.sql`: 10/10 checks passed against project data, including 20 additional simulated draws and RLS/role checks; the query emits no lesson content or answer keys. Rechecked official Arbeidstilsynet risk assessment guidance, AML §§2-2, 2-3, 6-3 and the psychosocial rules clarified from 2026-01-01 (AML §4-3, regulations chapter 1A). All SJA records remain draft; overall 37/240 aligned drafts, 111/720 localized drafts, 83 published PL courses preserved. No final learner journey, exam service or expert acceptance claimed. Do not enable sale or certificates before the outstanding gates are fulfilled.


### SJA private owner pilot – backend integration (2026-12-01)

Implemented and deployed, not a published course: private `sja_pilot_progress` and explicit `sja_pilot_reviewers` tables, RLS enabled, no web-role or service-role direct table grants; a narrowly scoped service-only RPC with owner/appointed-reviewer checks and a verified-session Edge Function `ta-sja-pilot` (ACTIVE v1, JWT verification true). All writes are confined to the new private pilot tables. One stable learner state across NB/PL/EN; lesson data returned by explicit allowlist with no answer keys, skipped lessons rejected; exercise/homework/self-check submitted as pending, reviewer required for progress; eight mandatory checkpoints with separately protected rubrics; randomly assigned persistent capstone scenario, five to twelve distinct hazard rows, hold decision for the unresolved critical prerequisites, independent weighted human rubric and critical criteria; server-side snapshot draw of 16 questions (2/stage), stable shuffled choices across language changes, server score >=13/16, exact answer set and replay protection; exam is not certificate eligible. Reviewer appointments are out-of-band, empty at deployment; self-review prohibited, submission ID and version checks prevent stale decisions. The public practice workshop is unchanged. SQL rollback-only integration tests in `scripts/test-sja-pilot.sql` passed (role restrictions, missing inputs, language stability, lockouts, key redaction, pending exercise, checkpoint and scenario, negative capstone checks, real exam draw/grade and replay rejection). Later-stage setup was simulated inside the transaction; no real review, user progress or certificate was generated. Persistent pilot rows/reviewers remained 0. SQL migration mirror in `database/2026-12-01-sja-owner-pilot.sql`; edge source in `supabase/functions/ta-sja-pilot/index.ts`. The private Anielka integration was attempted but its migration failed; existing formative workshop remains the only model-scored path. Remaining: authenticated learner/reviewer UI, actual reviewer appointment and expert review, separate Anielka feedback for stored assigned capstone, full authenticated end-to-end/browser tests, retention/attempt history, final commercial enrollment and certificate pipeline, cover and NOK checkout. Course remains draft. Total authored drafts unchanged: 37/240 aligned, 111/720 localized; SJA 30/30 in three languages, 0/30 expert accepted; 83 PL courses preserved. No paid content or answers in repository.

## Platform gates
- [x] Separate NO catalogue preview and PL/NO switch in source.
- [x] NO locale selection nb/pl/en and remembered preference on catalogue page; 10 simulated DOM/static checks passed in initial implementation.
- [x] Private draft tables created with RLS, no access for anon/authenticated, and 24 introductory translations verified in database.
- [ ] Verify latest Expo deployment and actual responsive production page; previous first deployment reported success, corrected navigation deployment pending at checklist creation.
- [ ] Complete global UI/localisation and market routing; retain existing Polish URLs and account/entitlement access.
- [ ] Design private translation API with server-side locale validation and enrollment checks, no access to draft/answer keys.
- [ ] Implement stable course market metadata and market-independent language switching with shared learner progress.
- [ ] Implement market-specific prices, NOK checkout, Stripe reconciliation, receipts and refunds; verify market and currency in all backend paths before enabling purchase.
- [ ] Localize legal terms and review Norwegian consumer, business/tax requirements.
- [ ] Implement server-side certificate language mapping PL -> pl/en, NO -> nb/en, based on authoritative course/enrollment snapshot, not URL or user preference.
- [ ] Implement certificate PDF, registry, email, authenticity and revocation; distinguish theory completion from verified practical training.
- [ ] Add employer workflow for competent trainer and equipment/workplace-specific evidence; verify identity, consent, audit history and scope before issuing any full documented-training record.
- [ ] End-to-end learner journey and all quality gates; no paid Norwegian course until completed and verified.

## Official regulatory source register
Source pages reviewed 2026-12-01. Record specific provision, course context and review date for each authored fact; legal overview is not expert approval.
- HMS for ledere: https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/arbeidsgiver/hms-oplaring-ledere/ — AML §3-5 employer's own training obligation is personal and cannot be delegated; distinguish §3-2 supervisory competence. No statutory fixed course duration; tailor to actual industry and workplace, document actual content. Eight hours is a proposed course target, not a statutory minimum.
- Verneombud and AMU: https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/verneombud and https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/arbeidsmiljoutvalg-amu/ — default 40 hours, additional training where needed; content and duration rules §§3-18/3-19 in https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-organisering-ledelse-og-medvirkning/. No claim that a short self-paced course automatically meets the obligation.
- Lift: https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/ — documented theory AND practical instruction for relevant group/type and tasks. Course alone cannot qualify someone to operate all lifts; equipment-specific workplace training remains necessary.
- Fall protection: https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/ and https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/unnga-fall-ved-arbeid-pa-tak/ — risk assessment and collective measures; appropriate training and practice including rescue planning. Avoid unsupervised practical drills or generic equipment rules overriding manuals.
- Scaffold user: https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/montering-og-bruk-av-stillas/ — instruction on the actual scaffold, distinguish erection/alteration/inspection requirements. Separate user theory from scaffolder qualification.
- SJA / risk: https://www.arbeidstilsynet.no/hms/risikovurdering/ — written current risk assessment and measures suited to actual work; no universal required scoring matrix; SJA is task-focused complement, not replacement.
- General HMS: https://www.arbeidstilsynet.no/arbeidstid-og-organisering/generelle-krav-til-opplaring/ and organisation/management/participation §8-1 — instruction understandable to the worker, necessary practical exercise, tailored to worker/task.
- Internkontroll: https://www.arbeidstilsynet.no/regelverk/forskrifter/internkontrollforskriften/ — §§4–5 responsibility, worker participation and written documentation of points 4–8; procedures must operate in practice.

## Iteration protocol
Inspect HEAD and database state at start; avoid stale writes and preserve concurrent work. Aim for five substantive completed changes per cycle, not five superficial edits. Store paid text only in protected database. Record verified counts and tests with evidence; don't claim successful deployment without status or actual page evidence. Prioritize expanding introductory drafts into full lessons and progressively fill curriculum, while developing secure platform integration. Update this register using actual measurements. Do not publish unfinished courses or falsely represent certification.

## Course-card release gates — owner update 2026-12-01

| Course | Planned price (not active) | Final gross NOK price / checkout reconciliation | Original HD WebP cover + alt nb/pl/en | Native-quality copy nb/pl/en |
|---|---:|---|---|---|
| no-hms-for-ledere | 990 NOK | pending | pending | pending |
| no-verneombud-40 | 3990 NOK | pending | pending | pending |
| no-lift-teori | 790 NOK | pending | pending | pending |
| no-fallsikring-teori | 690 NOK | pending | pending | pending |
| no-stillas-stiger-bruker | 690 NOK | pending | pending | pending |
| no-sja-risikovurdering | 490 NOK | pending | pending | pending |
| no-grunnleggende-hms | 490 NOK | pending | pending | pending |
| no-internkontroll | 790 NOK | pending | pending | pending |

Each course card must have a distinct original image (minimum 1600×900 pixels; optimized WebP; no third-party stock, watermark, repeated placeholders, or incorrect safety equipment; verify visual quality and deployed image loading on mobile and desktop), correct final NOK price backed by verified checkout and applicable consumer tax treatment, localized title/description/outcomes, and comprehensive course content with fact-checked curiosities. Check terminology and translation equivalence across nb/pl/en. Only show active sale pricing after full completion and acceptance. No generic accreditation paragraph in footer; retain relevant training limitations and legal information at individual courses and purchase terms. Country entry: Poland directly to Polish catalogue, Norway only has language selection. Preserve deep links and campaign parameters.
