# Shared rural world — 2 December 2026

Implemented in the existing world/version 3, with stable roads and saved vehicle indices:

- Eight deterministic crop profiles: wheat, rye, barley, maize, rape, potatoes, beet and ploughed soil. Parcel colors, row direction and near maize stalks differ; generic shrubs are removed from cultivated fields.
- One hundred surveyed farm sites with clearance from other roads, buildings, rails and water. Tractors and combines work continuous field paths, approach an entrance, wait for a traffic gap, cross slowly and resume work on the other side. Crossing machines enter ordinary collision geometry; autonomous traffic brakes for them. Ongoing crossings have compact validated checkpoints.
- Selectable C-category fuel tanker and autonomous tankers. Cylindrical tank, orange 33/1203 panels front/rear, class-3 flame diamond. Truck HUD shows modeled mass, width, height and length. Existing category, weight, height and width restrictions remain active.
- Sixteen categories × ten persistent learners = 160 agents, initially distributed across 19 large regions of the map. Nearby learners join ordinary traffic physics (priority, signals, pedestrian yielding, braking and collisions) with category dimensions and slower practice speeds; far learners advance at one-second intervals over the same legal road graph. The latter is a coarse traffic simulation, not full offscreen collision physics. No paid external agents or separate worlds are created.
- All learners appear on the map; the player's category is highlighted. Saved population positions take approximately 4.5 KB. Changing category preserves the game object, position, distance, fuel, score, world clock and population. A switch to a vehicle prohibited on the current road is rejected with an explanation.

## Findings and corrections

An initial 15-minute population test exposed stopped learners at dead ends. Legal reverse departures now allow them to continue; the repeated-stall counter became a unique blocked-direction count. Final test: all 160 moved over 100 m, 5,099 directed transitions, 15 turnaround events, zero blocked directions or forbidden-road entries. These are simulated events with the player away from the population, not 160 human driving sessions.

Long learner vehicles now receive a larger corner connector allowance. Learners do not initiate opportunistic overtaking. Removed crashed learner vehicles can resume from their original area only after a recovery delay and outside the player's view. Farm crossings cannot begin beside the player or approaching traffic. No claim of complete articulated trailer tracking or a finished ADR training course is made.

## Executed checks

- `node scripts/test-driving-rural-world.mjs`: 160 unique learners, ten per category, geographic spread, 15 simulated minutes, legal roads, save round-trip, all-category switching without world reset, eight crop palettes, 100 farm sites, yielding/continuous farm crossing, active local learners and tanker dimensions/restriction checks PASS.
- `node scripts/test-driving-world.mjs`: existing JS and substituted DOM/Canvas regression PASS. Fixture engine uses `population:false` to isolate established physics scenarios from the new autonomous population; the dedicated test above uses the production default.
- `node scripts/test-driving-settlements.mjs`: 5,731 roads / 10,542 allowed directions, 228,164 geometry samples, 98,256 sampled player-physics steps, 1,620 question permutations and 64 adverse scenarios PASS.
- Existing outer-toolbar keyboard browser test passed in real Chromium in day/night with a forced 1.15 s render stall before this rural extension (workflow 46926505003).
- New Chromium farm/tanker/learner scenes and category switching are included in CI; results are recorded after execution. Physical iPhone/Android and ten-native-device acceptance are not claimed.

This is a free simulator extension, not a new paid course or certificate. No prices, course purchases or database migrations changed.

## ADR reference

BAM DGG-Info, UN 1203 Motor spirit, class 3 / hazard identification 33:
https://dgg.bam.de/dgginfo/detailinfo/adr/ck8lzv86?lang=en

Polish government firefighter vehicle-construction training, tanker marking examples:
https://www.gov.pl/attachment/38cd8655-293f-4793-a531-d241e06392bb

Markings describe the modeled petrol load; selecting category C alone is not represented as obtaining an ADR qualification.

## Chromium review and follow-up

Workflow 46928826284 / job 143631307268 passed the day/night keyboard tests and all three new scenes, including switching B → T and then driving without a hidden modal. Artifact screenshots were visually inspected. That inspection found a real rendering defect: the working-machine loop was inside the night-headlamp block. The loop was moved to the normal actor pass and the browser test now records actual machine labels drawn in daylight, rather than relying only on engine population data. Final rerun is checked after this correction.

Ten additional regional traffic scenes (dry/reduced grip) produced finite, legal local learner actors. An actual approaching autonomous car braked for a crossing combine, and the active crossing retained its exact pose through a checkpoint round-trip. These checks are now part of the production rural regression. Learner body lights now use the learner's own brake and indicator state; the farm entrance also produces a driver coaching warning.

The broader browser run also reproduced an existing 390 × 300 layout defect: wrapped selectors left only 71 px for the map, below its 85 px acceptance bound. A short-viewport toolbar override keeps one row while retaining the 43.7 px driving touch targets. The full driving-browser suite is added to the isolated job. Its pinch assertion's regex was corrected to read decimal digits (the double escape previously matched a literal backslash/d). The unrelated gift-card UI test failure in the broad site workflow is outside this simulator change.

## Completed browser acceptance

Workflow 46929679444 / job 143634393898 PASS, including actual daytime machine drawing, farm/tanker/learner scenes, B → T world continuity, outer-toolbar keyboard day/night with forced stalls, touch steering/pinch/manual gas, and full-stage rendering at 390 × 300, 390 × 700, 852 × 330 and 1280 × 720. District/forest/village scenes and optional turn help also PASS. Farm and short-viewport screenshots were visually reviewed. Expo publication for `ce083cb5` succeeded. Live public UI confirmed selectable tanker, modeled truck dimensions and the 160-learner map at the same position after switching B → C.

A final collision review found that a collided crossing machine could continue its farm path while the road actor was marked crashed. Farm wrecks now stop, use the existing five-second roadside recovery and remain removed after restoring a save. Dedicated stop/removal/checkpoint regression PASS; no new collision physics or paid-course state was introduced. Final commit publication is checked separately.
