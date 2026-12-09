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
