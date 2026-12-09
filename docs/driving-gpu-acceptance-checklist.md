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
