# Driving Academy — varied settlements and steering, 2026-12-02

This release expands the authored training map. It is not a geographic reconstruction of a real town. The established centre grid is retained in part; new street shapes and pedestrian centre blocks reduce repetition without deleting saved achievements.

## Changes

- Twelve separately authored outer neighbourhood shapes and twelve village extensions, with connected alternative routes. Rounded uninterrupted bends preserve shared junctions and continuous chainage. Existing road IDs are retained, with migration of targets when an old edge is split.
- 1,510 frontage houses/farm buildings, rejected where their footprint overlaps a road or water. Individual plots are spatially indexed and do not flood the destination menu.
- Local asphalt, cobbled and gravel streets, different widths and limits; 24 pedestrian centre blocks with B-1, bollards and benches, excluding bus/tram routes. Older saved positions on these blocks move to an adjoining accessible street without changing points, distance or fuel.
- Cached forest vegetation with 12–16 candidates per 25 m tile, occasional clearings, separate pine/spruce/birch silhouettes and distance/detail limits. Road, railway and parcel checks apply to every candidate.
- 404 resident woodland/farm animals moving in checked off-road home ranges, including cows/sheep grazing; smooth pauses. Six cat and six dog roadside encounter sites. These residents are distinct from the existing road-crossing hazards.
- Optional turn assistance: low speed, matching steering and indicator, legal connected branch; heading correction along the same lane connector used by traffic. No position snap or acceleration. Reverse, brake, opposite steering, high speed or turning the feature off cancel it. Existing bend and straight-lane assistance remains.
- Forty road questions, including twenty added situations, and fifty existing yard questions. Ambiguous right-of-way questions now state signal/priority context. Answer shuffling and scoring tested for every answer and all six permutations.

## Executed validation

- `node scripts/test-driving-world.mjs`: complete existing JS and substituted DOM/Canvas regression PASS. The expected bypass junction count changes from 51 to 73 because the neighbourhoods add connections; the 192 legacy bypass position checks remain.
- `node scripts/test-driving-settlements.mjs`: PASS. Survey of 5,731 legally drivable road edges in 10,542 permitted directions; 228,164 geometry samples at no more than 25 m spacing; 98,256 player-physics steps at sampled positions. All directed origins are reachable. These are automated samples, not a continuous human drive of every road.
- Added survey verifies new building clearance, resident animal paths, continuous bend chainage, saved split targets, saved pedestrian-block positions, bus-route preservation, all 90 questions (1,620 shuffled answer/scoring cases), 64 adverse steering/input/traction cases, and actual left/right assisted turns.
- `node scripts/test-driving.mjs`: six complete older scripted drives PASS.
- `node scripts/test-driving-release.mjs`: release packaging/integrity regression PASS.
- `node scripts/test-driving-landing.mjs`: landing and desktop/mobile layout assertions PASS.
- `node scripts/test-driving-settlements.mjs --full-drive`: PASS, 10,114 end-to-end non-roundabout segment/direction runs, 6,141,490 actual physics steps, 5,749.22 simulated km, no gaps/stalls. Traffic disabled to isolate road continuity; intersections and full rings are tested separately. This is not a manual drive.
- Public Chrome UI: the deployed road question, +5 scoring, optional turn-help toggle in both states, map opening and zoom were exercised. Initial Expo publication `78cbf3e7` succeeded; public UI release `7ae6464ca539` observed. A final review corrected rural/urban boundary classification and village terrain, and increased overview-road contrast.
- HTML inline JavaScript and browser test script parse; `git diff --check` PASS.

## Validation limits

Local Playwright execution could not start because Chromium is absent. The supported browser download returned HTTP 403; system dependency installation also requires unavailable privileges. No local browser test is claimed. Three actual Canvas view cases (neighbourhood/forest/village) and optional-assistance UI assertions were added to the existing GitHub browser suite; its execution is reported separately. Production Expo runs the new road/question test before packaging.

No physical iPhone/Android/tablet test, ten-native-platform acceptance, human expert sign-off, full account-to-certificate course traversal, or continuous manual all-road drive is claimed. This change does not create or reopen a paid course.

## Question sources reviewed

- Polish Road Traffic Act, art. 3–4, 11, 17–19, 22–28: https://eli.gov.pl/api/acts/DU/2024/1251/text.html
- Road signs and signals, §§ 3, 9, 21, 36, 86, 89, 95: https://eli.gov.pl/api/acts/DU/2019/2310/text.html
- Current pedestrian/tram distinction corroborated by Warsaw Police, 2026-07-31: https://ksp.policja.gov.pl/wrd/aktualnosci/151579,dok.html

Questions are original training material, not a claim to reproduce the official examination catalogue. Production publication and public UI checks are recorded after deployment; they are not inferred from a commit alone.
