# Drive Academy — test branch journal (2026-12-15)

This branch is for offline acceptance only. Do not merge into main, deploy, run a production migration, or alter player accounts/reward balances without a separate release decision.

## Baseline

- Candidate: a1d9716d4d70806f2c741065cc0b0498798bf4b4 (codex/drive-world-release-20261214). It contains walking, careers, resident registry, practical exams and a nearby-player candidate.
- Recovery: b898724f3f5a88068d7663aff589515c9027c593 (codex/drive-streetlight-terrain-recovery-20261214), open PR #154. Candidate notes say PR #154 changes were integrated. Exact mesh and renderer blobs match the recovery branch. Engine, HTML and test blobs differ; do not overwrite them with the older branch. Full semantic parity of the two diverging branches remains to be checked.
- GitHub compare against main reported divergence (179 commits behind). Before release, reconcile on a clean current-main integration candidate with a reviewed Drive-only diff; never blindly replace main. Preserve all unrelated course changes. No production migration or deployment has been attempted.

## Iteration 1 — pedestrian boundary and regression harness

- 7ebcaaf6f92c7e10c6b0aeca81f6b11788c003c9: constrain collision slides and restored ground corrections to the existing 120 m parked-car radius. An outward slide could previously escape the limit, and recovery could strand a pedestrian outside the playable neighbourhood.
- 1634badc120b0416cf2dee24ca09fdf0233322e2: add regression cases for legal alternative slide, reload, rejection of an outward recovery, successful inward recovery and unchanged journey.
- 018b8ceafcd1a4b9773a0ae7a21af5488e1bc198: repair the test-only engine export injection anchor after driving-licence integration; assert the anchor occurs exactly once. Before this fix the integrated suite failed with E.localActors is not a function.

Evidence: fetched source and tests executed in an isolated JS runtime, with minimal assert.ok/deepEqual adapters and the actual 698663-character world engine. The original player module failed the added boundary regression (outside-circle x slide is rejected); the updated deterministic fixture passed 103 assertions. After fixing the stale export anchor, the integrated script body passed 699 counted assertions, 16 real vehicle categories, 192 real walking steps, 9 NPC yield cases, 2 turns, 1 parking and 1 freight service case. This was not a Node CLI invocation or a browser test. Git clone was unavailable due to DNS; no paid workflow was requested. No database, account, reward, road-ID or production changes.

## Next iterations

Continue on drive-test-life-20261215. Read this journal and compare branch heads before editing. Start with resident/mission integration and a deterministic local encounter prototype: disabled vehicle on a safe shoulder, optional assistance on foot, no new account rewards, no spawn in active exams/accidents, no blocked travel or duplicate event after reload. Keep work small and use the existing engine and UI contracts; verify real integration rather than adding disconnected demo code. Other work: traffic/weather interactions, road works, everyday jobs, emergency response, hidden missions, CPU/GPU profiling, 13th-city integration and nearby-player security. Maintain bounded event counts and existing save compatibility.

## Release checklist (pending)

- Review Drive-only diff against current main; reconcile recovery PR #154, test branch and all existing course changes. Check release workflow and package scripts before any action.
- Run Node regressions for player, careers, residents, exam, impact, materials, saved journey, release and online client; run database security tests in a disposable environment only, with separately approved migration.
- Desktop browser: keyboard and mouse, stop/exit/walk/return, 120 m boundary and obstruction, reload on foot, lane-aware traffic, careers/workshop, severe crash/first aid/repair, exams and no duplicate awards.
- Mobile browser and physical phone: touch controls, portrait/landscape, safe exit, walking/return, pause/resume, reload and no stuck inputs. Check touch target size and no screen clipping.
- Record FPS and frame times for same route/scene/device and prior revision; test GPU and CPU fallback, cold start, mirrors and impact. Do not label 30 FPS achieved without measurements.
- Confirm unchanged existing saves, balances, licence awards, courses, payments, world IDs, and safe rollback. Verify correct 13th city and nearby-player behavior only in a test environment.
- Obtain separate release authorization. Build using existing release pipeline and budget; verify actual public manifest, fingerprints and PC/mobile loaded version after deployment. No production release yet.

## Iteration 2 — life panel responsiveness and recovery

- 0870ec41c3342bb1e2cfeca9dd7722865bf65818: peer packets and resident registry completion now update their own labels instead of rebuilding the job list (which invokes route planning). Preserve keyboard focus. Failed or hung registry worker cleans up and can retry after 30 s on reopening; cached counts validated. Reopening the workshop clears stale confirmation; reset GPS target when a job ends, so an identical later target can route again.
- 15b7aa0ed3572f68559cce08f753761b37f4342c: dedicated `node scripts/test-driving-life-ui.mjs` regression. Original UI failed at repeated peer updates triggering route computation; patched source passed 23 assertions in isolated JavaScript with mocked DOM, worker and career API. No Node CLI or real browser/FPS measurement in this run.
- Rechecked candidate: four prior commits ahead and zero behind before this iteration; PR #154 still open, recovery diverged by 2 commits, main 179 behind. No merge, deploy, production data or paid workflow. Keep prior recovery parity and main reconciliation open. Next priority: safe deterministic local encounter/hidden mission integrated with walking; do not claim this iteration implements it.

## Work integration, 15 December

The owner authorized this candidate for publication after passing checks at no extra cost. The owner subsequently authorized periodic publication of tested Drive changes through the existing free runner. Unverified changes stay on the test branch. Continue from the current drive-test-life-20261215 head. The release review is tracked in PR #155.

- Merged the full Drive test history with main at 49a9b02. Terrain, collision recovery and the other changes in #154 are present. Do not reapply those patches or change the SQL schema. Nearby players require a separately provisioned backend, EXPO_PUBLIC_DRIVE_NEARBY=1 and player opt-in. The default is independent driving.
- Walking retains the parked brake and shows walking controls and distance to the car. The life panel supports two-step job cancellation without a payout and clears only the matching route. Restoring an already normalized trailer angle preserves it exactly.
- Parking encounters use existing stationary cars. A daily selection shows emergency flashers. Walk within 4.5 metres to help with a flat tyre, flat battery or overheating. The request is simulated locally. One successful action per game day, no new rewards or external requests, no new road or actor IDs. These encounters do not place disabled vehicles on traffic lanes.
- Local checks passed for movement, NPC avoidance, wallet separation, resident registry, cancellations, assistance and reload, isolated PostgreSQL presence rules, traffic survey and settlement checks. Chromium at 1280 and 390 pixels passed the controlled movement, job and repair flow and 16-category exam UI. Exam result persistence used a fixture. The 120 connected routes were tested in the model. Software-rendered checks do not establish real device performance. The PR checks track integrated rendering and export.
- Reproduce using the life suite in .github/workflows/driving-keyboard-forest.yml. For acceptance on hardware check a touch phone in both orientations and a keyboard PC. Try walking, returning to the car, phone rotation, job cancellation, crash recovery, a flashing parked car, resume and an exam. Keep physical device results separate from Chromium emulation.
- Publish only the reviewed Drive diff via the existing main workflow after the checks. Inspect the deployed source fingerprint and manifest with node scripts/check-live-driving-release.mjs. For a rollback revert the Drive change only, keeping player snapshots and unrelated courses intact. The isolated database test does not authorize migrations.
