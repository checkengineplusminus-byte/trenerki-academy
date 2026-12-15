# Drive Academy — collision, hill and workshop review

Date: 14 December 2026. Base: `0b52b987`; source changes from PR #154 integrated without altering other courses, user accounts, payments or road IDs. No production deployment or database writes were performed by this review.

## Resulting behaviour

Road profiles share their elevation in the main camera and both mirrors. Manual throttle feels the grade; the speed aid holds its setpoint. Parked raster reuse stays anchored to current tyre contact points. Existing streets, model identities, dimensions and save identifiers remain intact.

Serious collision damage transfers the same vehicle/combination to a clear workshop exit after the first-aid flow. If both exits are occupied, the transfer waits and retries. Fuel, odometer, penalties, fines, training balance, owned models and mission state remain. Full repair clears damage, four/six wheel damage values, suspension pose and stale pothole warnings. Minor damage remains at the collision location. Parking templates are not mutated by session damage.

A further bug was found during this review: long render frames could prevent the impact/fall reveal timer from reaching the first-aid buttons. Arrival, quiz reveal and departure now use one wall clock, while background driving physics retains its existing fixed-step budget.

## Checks actually executed

- `test-driving-impact.mjs`: PASS. Relative speed/mass/directional damage, bounded debris, wall contact, damage save, all vehicle workshop exits, blocked-exit retry, idempotent handover and parking-template isolation. The actual frame scheduler also passes a two-second stall followed by a 50 ms tick without double counting first aid.
- `test-driving-materials.mjs`: PASS. 32 shadow cases, 120 wardrobe cases, 2312 hill profiles, 2285 parking-cache reuse cases (worst tyre error 0.470 backing pixel), 24 independent mirror elevation samples, actual uphill/downhill drivetrain in both headings, speed aid and brake priority.
- `test-driving-ground-recovery.mjs`: PASS. 660 pedestrian grounding cases, 54 recovery frames and saved-journey regressions.
- `test-driving-saved-journey.mjs`: PASS. Contact/queue restore, 12 junction turns, 1920 wardrobe samples, 681 apartment views, 240 clothing poses, opposing traffic and graphics recovery.
- `test-driving-keyboard-bridge.mjs`, `test-driving-release.mjs`, all inline HTML JavaScript parsing and `git diff --check`: PASS.
- Collision galleries in Chromium with WebGL2 and forced CPU fallback: PASS. Three damage levels change actual rendered pixels and the GPU shader compiles.
- Chromium desktop 1280×800 and touch phone 390×844: PASS for 10/50/100 km/h contact, visible first aid, trailer collision, all three first-aid answers, workshop exit, trailer alignment and repaired saved state. This targeted functional run used `DRIVING_TEST_SCOPE=flow DRIVING_TEST_CAPTURE=0` and a 30-second control-visibility allowance. No assertions in the selected flow were removed. Default CI still includes galleries and PNG capture.
- `test-driving-materials-browser.mjs`: PASS. Training-car/125p/Autosan pixel differences for reflections and light on GPU and CPU; desktop and phone day, night and reduced-load night scenes; three actual hill positions in each layout. Zero page errors. The successful run disabled optional PNG capture only.

## Remaining release evidence

PNG capture timed out once on the software-rendered runner; a fresh 10 km/h crash image was inspected, but the complete screenshot set was not captured in the successful functional run. Cold world startup and first severe-impact rendering are slow in this environment. These results are functional checks, not proof of a 30 FPS target, comparison against the prior main revision, or certification on physical phones/PCs. Comparative performance and full integrated release verification remain required.
