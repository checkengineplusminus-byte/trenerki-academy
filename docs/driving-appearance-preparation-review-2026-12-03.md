# Driving Academy — appearance, lights and departure preparation

Review date: 2026-12-03. Scope: the existing free driving simulator, not publication or certification of a paid course.

## Changes

- The close camera uses the detailed vehicle renderer for the generic player and traffic too: sloping car windows, pillars, door seams, handles, bumpers, grille, plates, actual vertical wheel meshes and wheel arches. Separate geometry remains for motorcycles, quads, tractors, trucks and articulated combinations. Bus side/rear windows sit outside the body rather than being hidden inside it. Vehicle articulation/physics are unchanged by this patch.
- Buildings gain deterministic plaster/roof variants, foundation masonry, window frames/sills/reflections, door handles, roof courses, hips, eaves and roof equipment. Grass/field palettes are less saturated; local ground details stay attached to world coordinates.
- Urban asphalt gains deterministic manhole covers and curb drain grilles. Covers avoid junction marking buffers and bridge spans. They are surface decoration, not new obstacles or wheel-damage triggers. Existing pothole, rut and roadworks behavior remains separate.
- Every moving motor vehicle has front lamps in daylight. Modern simulated vehicles use DRL in clear daytime; historical models and two-wheelers use dipped beams. Rain, mist, tunnels and low light select dipped beams and rear lamps. Bicycles have a separate visibility-dependent lighting rule. The HUD reports the selected mode.
- The departure question pool contains 25 distinct original illustrated situations, each with a three-step expandable tutorial. Selection respects vehicle category (e.g. helmet/drive train for open vehicles, coupling/lighting for trailers). Start questions do not repeat within their applicable pool; red-light question history remains independent. Correct-answer +5 / wrong-answer -1 and existing progress storage remain intact. Old saved generic start questions are replaced without resetting points.

## Verification and limits

Actual automated checks:

- `test-driving-visual-preparation.mjs`: 240 lighting states across all 40 vehicle variants; 648 category-appropriate question attempts, category selection, full pool non-repetition, quiz save/restore and single-award scoring; all generated urban surface-detail positions.
- `test-driving-visual-preparation-browser.mjs`: Chromium 390×500 touch and 1280×800 desktop, decoding and displaying all 25 unique SVG illustrations, opening the three steps and answering through the UI; rendering all 40 vehicle variants without page errors.
- `test-driving-road-scenery-browser.mjs`: 10 Chromium viewport/scene/day-night combinations, covering town, buildings, fields/ruts, potholes and roadworks. These are browser simulations, not ten physical devices or ten browser engines.
- `test-driving-close-view.mjs`: mobile/desktop side-mirror separation and live updates, exclusion of cars ahead, stalled-frame handling, menu isolation, wheel-damage save/reload and repair.
- `test-driving-world.mjs`, `test-driving-settlements.mjs`: existing world, category, traffic and junction regressions; settlement survey covered 19,895 roads, 37,554 directions, 330,438 survey samples, 414,948 physics steps, 2,070 quiz-answer checks and 64 adversarial cases. This is automated sampling, not a manual drive along every road.
- New pure checks run during EAS deployment; illustration/browser checks and screenshots are included in the driving GitHub workflow.

Visual inspection performed by the implementing assistant: mobile preparation panel, car, bus, tractor, town/manhole and building views. This is not a claim of a human test panel or independent professional sign-off. The five model-review perspectives were vehicle/visibility behavior, beginner instruction, Polish wording, responsive/accessibility behavior and compatibility/security. This remains a lightweight projected game renderer; no claim of photorealistic assets or complete manual traversal of every road/category is made.

The more than 64 executed lighting/quiz cases are automated engine scenarios. There is no new paid-course release, payment change, diploma/certificate path or user-data migration in this patch. Course-wide physical-device and professional editorial acceptance are not inferred from simulator tests. Existing earlier manual driving limitations remain open in their own reviews.

## Source checks

Official Polish Road Traffic Act, art. 51(1–2), allows DRL in place of dipped beams from dawn to dusk in normal visibility. Art. 30(1) addresses reduced visibility; the simulator conservatively selects dipped beams whenever rain/mist is active. Sources checked 2026-12-03:

- https://eli.gov.pl/api/acts/DU/2024/1251/text.html
- https://isap.sejm.gov.pl/isap.nsf/download.xsp/WDU20240001251/U/D20241251Lj.pdf

The start situations are authored safety practice, not copied official examination questions. Their SVGs are original educational diagrams, not photographs counted toward a course's required photographic media.
