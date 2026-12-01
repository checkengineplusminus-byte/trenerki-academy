# NORWAY — delivery checklist / register
Updated 2026-12-01. Track only measured work. Never mark a draft as a completed lesson. Update after each successful change.

## Course production
All eight programmes have eight stage outlines in nb/pl/en. Private database contains one introductory draft per programme in all three languages (24 localized records, eight distinct lesson numbers across courses). Those drafts still need full editorial development and review; none has passed full acceptance. Each course needs at least 30 substantive distinct lessons in each language (240 aligned lessons / 720 localized versions minimum; increase lesson count as needed for realistic duration). Learning time must be substantiated by reading, practice, homework and assessment, not just declared.

| Slug | Intro drafts nb/pl/en | Fully accepted lessons | Minimum minutes | Stage outlines | Published |
|---|---|---|---|---|---|
| no-hms-for-ledere | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-verneombud-40 | 1/1/1 | 0/30 | 2400 | 8/8 | No |
| no-lift-teori | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-fallsikring-teori | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-stillas-stiger-bruker | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-sja-risikovurdering | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-grunnleggende-hms | 1/1/1 | 0/30 | 480 | 8/8 | No |
| no-internkontroll | 1/1/1 | 0/30 | 480 | 8/8 | No |

Per course acceptance (all unchecked initially): full trilingual texts and terminology; time budget and real tasks; practical scenario, two useful tips, curiosity, homework and self-check per lesson; original diagrams and alt text; eight checkpoints; validated protected randomized assessment bank; learner access and progress tests; certificate scope; documented source review; real domain expert approval; 10 environment and 64 adversarial tests as defined in COURSE_QUALITY_STANDARD.md.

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
