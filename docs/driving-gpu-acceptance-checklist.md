# GPU / WebGL2 production acceptance — 2026-12-08
Budget: zero paid assets or libraries. One public game on trenerki.com. No modifications to player saves, accounts, payments, physics or other courses. Keep current production fallback until verified.
- [x] Existing GPU vehicle renderer identified.
- [x] Standalone WebGL2 world prototype, camera-relative geometry, depth buffer and instancing.
- [x] Prototype CI four workflows passed at f742ecd088ab9ecd381da0b4aaa0ab975dc66591 (run 48058257893, scenery/controls/vehicles/education). Not gameplay integration or production acceptance.
- [ ] Connect world GPU geometry to actual gameplay, preserve existing visual details and occlusion, handle context failure.
- [ ] Integrate terrain, roads, markings, bridges and sidewalks.
- [ ] Integrate building facades, roofs, churches and fixtures with stable geometry.
- [ ] Integrate vegetation and water.
- [ ] Integrate vehicles, occupants, pedestrians, cyclists and animations with shared depth.
- [ ] Both mirrors: correct projection, objects, depth, no stale frames.
- [ ] Original/free commercially usable textures: asphalt, concrete, wood, glass, grass; asset provenance.
- [ ] Lighting, shadows, night, rain and reflections; single world clock.
- [ ] Adaptive resolution, antialiasing, LOD, culling, batching; no avoidable per-frame allocations.
- [ ] Maintain all P0 map counts, save schema, road IDs, GPS, controls and collision checks.
- [ ] PR #121: original PRL geometry and 150 blocks / 26 groups; integrate only after stable P0, verify no overlaps or missing model.
- [ ] Locate and recover additional city, validate road connections; after P0.
- [ ] Real gameplay Chromium desktop/mobile, compare FPS and p95 frame time to baseline; target PC 60 FPS, mobile >=30 FPS, not guaranteed.
- [ ] All existing required CI, no weakened assertions; verify actual production manifest, source hashes, files and gameplay after merge.
- [ ] Physical PC and phone visual acceptance; GTA V is a reference, not a claim.
No beta site. Publish verified incremental improvements on existing public game only. No merge of experimental exam/expansion without acceptance.

## 2026-12-09 — follow-up P0
- [x] PR #129 merged into main at 778414f498e41e9325c60fe4c6466cf954cd7957; all four driving browser suites passed on this main push (GitHub run 48291712418). Experimental world GPU remains disabled in production.
- [ ] Production verification run 48291712542 failed: expected source dbf7fb4c2c23132e4bc1f61262769ecf8b1a5a9cf21eaba89ddf9fcbf12a6b; deployed manifest reported 17e234c605b799ee6a6a05d5d0b28e4463bf426e57f5c4cdf94250fcdccecc34 in all 24 attempts. Failed job re-run requested; verify newest result before any release claim. If still mismatched, inspect EAS Hosting production workflow/alias for exact main SHA; do not weaken hash assertions or deploy over other apps.
- [ ] Candidate: bounded deterministic citizen appearance cache (maximum 1024 profiles, no positions or actor references), used by existing main/mirror renderers. Regression added to existing living-details suite: equal uncached fields, movement reuse, outfit invalidation, eviction and stable rebuild. Pending exact candidate CI and comparative frame timing; no FPS improvement claimed yet.
- [ ] Reconcile integration candidate #125 with current main and separate pending #120, #121; do not merge unreconciled exam or missing original asset. Physical-device acceptance and authenticated progress persistence remain open.

## 2026-12-10 — field cache and targeted performance measurements
- [x] Candidate c983a8330777cca36072f7fb4352758c31f779c0: GitHub Actions 48421232625 passed controls, scenery, vehicles and education; three site/course workflows also passed. Controls log includes bounded citizen appearance regression.
- [x] Read actual scenery logs: forced quality 1 software-rendered CPU driving measured 2.64 FPS / p95 work 114.9 ms (390x700), 2.51 FPS / 124.6 ms (1280x720); GPU prototype not a validated improvement (mobile drew zero GPU solids; desktop p95 work 167.6 ms). Other browser scenery checks reported median 16.7–33.4 ms, a different scenario/adaptive configuration. Do not equate these with measured physical phone/PC FPS.
- [x] Commit abf73e60ce4a6456aa5062134e039e1d75143e3d: reuse static deterministic crop samples across ground/field detail/mirrors in the existing bounded 2048-tile cache. Isolated real cache-function test: 120 tiles, 2400 repeated lookups, 60 crop queries, bounded eviction. Commit c273a94aa2f2db5243c0887a51405a85feee019c adds real-engine crop equivalence and long-journey regression; awaits exact CI.
- [x] Commit 517d3830463f95743518d6757b2272236c4b8795 extends the existing real Chromium A/B with uncached CPU control, counts actual citizen calls/builds, and measures mirror work. Instrumentation anchors verified against actual HTML; browser results not yet available. Do not enable experimental GPU.
- [ ] Production blocker confirmed separately: main 778414f498e41e9325c60fe4c6466cf954cd7957 has EAS combined deployment status error; public fingerprint verification 48291712542 still failure. Exact EAS job: https://expo.dev/accounts/adrianflagas-team/projects/trenerki-academy/workflows/01a25a8f-d214-75c1-bacc-77581a818847#job-01a25a8f-d4a0-7778-99d6-8f80e7b8fef9 . Need actual job log and production alias/rollback confirmation. No accessible EAS connector/browser context; relevant recent notification searches yielded no failure email. Do not alter deploy gates or trigger speculative production merges. GitHub tests can continue independently.
- [ ] Next: read CI for exact latest candidate; use mirror/citizen timing and call counts to choose the next bottleneck. Confirm EAS failure step and repair that specific cause before release, then verify actual versioned HTML and modules, browser gameplay at adaptive quality and authorized account save. Supabase project identified as TRENERKI Academy, ACTIVE_HEALTHY; no database or data changes made.

## 2026-12-10 — measured mirror bottleneck and exact clipping fast path
- [x] Exact candidate 3260665f8b9c908b75df81c36303832a54dab0a2 passed all four driving suites (run 48428130420) and three site/course workflows. Controls confirmed 571 authored field tiles, 2400 repeated lookups and bounded citizen cache.
- [x] Real Chromium forced-quality-1 A/B: citizen builds fell from 524 to 1 (390x700) and 626 to 5 (1280x720); no measured total FPS improvement (cached 1.69 / 1.56 FPS versus uncached 1.94 / 1.59). Mirror work averaged 51.8 / 62.13 ms per frame with cache. Software headless compositor, 25 frames per variant; not physical-device FPS. Adaptive scenery median intervals 16.7–50 ms. Experimental GPU remains disabled; no claim of release readiness.
- [x] Commit 6ed14e41a5c38c13875cf9e73b3d0762ec7664a7 optimizes the actual sideMirror five-plane clipping: skip unchanged arrays, reject wholly outside faces early, reuse plane functions and distances. No change to optics, cadence, physical traffic or save state. Isolated 18,000-face comparison produced exactly identical projected vertices and order, including 4,533 visible and 13,467 rejected; three 90,000-face timings old/new 615/462, 692/435, 682/394 ms. These are synthetic clipping timings only.
- [x] Commit cbfe7e726bcc833b04d545d878111fd0ff504bc4 adds independent reference regression to existing scenery suite; executed isolated real engine regression successfully (18,000 generated faces + 30 near-plane fixtures).
- [ ] Next: verify CI of latest candidate; compare actual mirror work and adaptive scene frame timing against previous exact candidate, then profile main renderer if frame budgets still fail. Production EAS status on main remains error; job logs / production alias and rollback access still missing. Do not claim public release or merge unverified fixes; no change to other applications or database.
