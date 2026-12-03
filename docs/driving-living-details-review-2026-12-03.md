# Driving Academy — paths, ADR tankers and visible recovery

2026-12-03. Scope: existing public simulator; no paid-course release or certificate acceptance.

## Changes

- 467 indexed walking paths: 376 property approaches, 48 park paths, 43 woodland paths. Paths reject building, water and public-carriageway intersections. Forest vegetation leaves a corridor around the trails. Park/trail paths have gravel detail and benches.
- Pedestrian heads are plain capped/hair silhouettes seen from above, with no visible facial features; the changed game views contain no human-face photographs. Pedestrians use the paths and additional existing sidewalks, with animated walking/running, arms, backpacks and reflective clothing. Pedestrian/cyclist medical custody remains ambulance-only.
- Tankers have a rounded 20-facet tank with curved end caps, three axles, bands, manhole covers, ladder, upper rails and outlet equipment.
- Two selected fuel loads: gasoline 33 / UN 1203 and diesel 30 / UN 1202, both class 3. Food/milk tankers carry no ADR markings. Numbered orange plates are vertical 0.40 × 0.30 m surfaces on front/rear and sides. Class/environment placards are mounted on side/rear surfaces. Digits are world-space segments, without oversized minimum-pixel billboards. Face culling uses the true perspective eye, rather than its look-ahead target; browser checks also count visible orange plate pixels.
- An ADR notice appears on a real relative-position pass near the player, identifying the actual actor's load, hazard number, UN number and class. It does not trigger for stationary/far-away/non-ADR tankers or camera yaw changes. Notice duration: nine simulation seconds; same-actor cooldown: 120 seconds; history: five encounters, saved and validated.
- Traffic incident custody now transfers from the traffic array into a persistent scene at the original collision position. It does not start on the flatbed. The recovery truck approaches, lowers ramps, winches the vehicle, secures it and moves away. Loading height and position change continuously. The truck/load wait for occupied space; a scene does not disappear while a nearby observer is watching. Retirement occurs only beyond the active viewing/traffic area.
- Ordinary cars use a flatbed; larger vehicles use rear wheel-lift recovery. Recovery retains freight vehicle dimensions/render identity and scene state on reload. It remains a simplified 2.5D animation, not a recovery-equipment engineering simulation.
- Impact severity affects dents and glass cracks. Recovery has a reflective-clothing operator, cones and small glass fragments for larger impacts. No arbitrary explosions or hazardous-cargo spills were added.
- The learner can resume after the existing first-aid sequence while recovery continues visibly in the same world. Dialog completion does not erase the truck or wreck.

## Sources checked

- UNECE ADR 2025, Part 5.3 (orange plates/placards), official catalogue: https://unece.org/adr-2025-files . Text/diagram of 5.3.2.2.3 was available in indexed ADR 2025 Volume II; direct PDF retrieval was unavailable.
- BAM DGG-Info gasoline entry, including 33 / 1203 and class 3: https://dgg.bam.de/dgginfo/detailinfo/adr/ck8lzv86?lang=en
- BAM DGG-Info diesel entry, including 30 / 1202 and class 3: https://dgg.bam.de/dgginfo/shortinfo/adr/v56h6795?lang=en

These are selected single-product training vehicles. They do not represent every ADR classification, exemption, mixed load or emergency-response requirement.

## Validation

- `test-driving-living-details.mjs`: 467 path geometries, 64 ADR encounters, 64 recovery scenes, 40,960 sampled frames, smooth loading/height/departure, a blocked winch route and subsequent resumption, simultaneous recovery trucks yielding without overlap, 64 scene reloads, non-ADR negative cases, malformed saved data.
- `test-driving-living-details-browser.mjs`: 12 desktop/touch-phone views of encounter notices, tanker geometry, woodland path, winching, securing and departure. ADR encounter history also survives the actual game save/reload handlers. Screenshots inspected separately.
- Full existing world regression, property access, settlements, road/camera/work-zone quality, articulated-vehicle checks and traffic/junction/detour suites retained. Earlier assertions requiring a 2.5-second teleport were replaced by assertions of visible custody at the original crash position; medical-only and collision-clearance assertions remain.
- All 5,124 residential/farm approaches still pass, including 30,768 movement samples, 64 street turns and 64 forward/reverse approaches. The map survey still covers 19,895 roads, 37,554 directions, 330,438 geometric samples, 414,948 short physics steps and 64 adversarial scenarios.

## Review perspectives

Implementation-agent code/screenshot reviews, not five independent human approvals:

1. Student: non-blocking ADR notices, readable explanations, saved history, no lost points/progress during scenery changes.
2. Vehicle rendering: metre-scale marks, tank/cab/axle proportions, deck/ramp/cable, the same load position throughout custody transfers.
3. Movement: safe path placement, real encounter crossing, continuous recovery positions and heights, occupied-route pauses.
4. Road safety: no yard shortcuts for through traffic, no tow carrying people, no truck/wreck crossing occupied geometry, selected ADR data checked against primary references.
5. Persistence: validated bounded histories/scenes, freight/vehicle identity and recovery state retained, no authentication or purchase changes.

Browser environments are Chromium viewport/touch emulation. Automated controllers and surveys are not manual driving of every street/category. Real-phone performance and the full course start-to-certificate acceptance are not claimed. Recovery uses an available local shoulder corridor and waits if it cannot proceed safely.
