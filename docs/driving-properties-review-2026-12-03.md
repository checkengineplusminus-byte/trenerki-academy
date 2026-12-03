# Driving Academy — property access and small road covers

Date: 2026-12-03. Scope: public simulator scenery and vehicle access. This does not release or certify a paid driving course.

## Result

- Every one of the 5,124 authored residential buildings and farm buildings has a physical, indexed approach connected geometrically to an existing drivable road. There are 5,128 driveway segments, including four approaches with bends. Unregistered tile-generated houses were replaced with greenery; they previously had no reachable property entrance.
- Driveways are 4.2 m wide, with a flared 7.6 m entrance tapering after the road edge. The same geometry supplies the rendering and the drivable footprint. This includes flush crossings through the footway, without off-road deductions. Each stopping point clears building walls by 5.5 m and public carriageways by at least 2.7 m.
- Household cars were moved into side bays. Door faces and house numbers are fixed in world space. Houses have metre-scale doors/windows, paved approaches, footpaths, low planting beds, gate posts/short fence sections and mailboxes where space permits. Small gardens use low plants instead of four oversized park trees.
- Buildings stop vehicle movement at their walls. Old saved positions already inside previously non-solid buildings can leave them. Existing road IDs, geometry revision, purchases and saved course progress are unchanged.
- Manhole outer diameter is 0.70 m; drains are 0.50 × 0.30 m. Frames, covers, bars and handles are bounded world-space polygons. They do not use the minimum screen-width rule for road markings. Covers remain flush and do not damage wheels.
- Private surfaces are separate from public through-traffic routing. GPS targets for frontage homes lead to their public-road entrance. NPCs do not use yards as shortcuts.

## Executed checks

| Check | Evidence |
| --- | --- |
| Complete property inventory | 5,124 / 5,124 approaches; zero missing; 5,128 connected physical segments |
| Movement and reverse samples | 30,768 physics samples, including 15,384 reverse samples; no off-road deduction or wall blockage on planned corridors |
| Continuous manoeuvres | 64 complete forward approaches and reverse exits; 64 street-to-driveway turns using actual simulated pedals/steering, normal assistance enabled |
| Collision / old saves | 64 wall-contact stops and recovery from an old position overlapping a building |
| Surface dimensions | Cover/grate meshes checked at 64 rotations each; all decoration stays within the stated footprint |
| Wider map regression | 19,895 traversable roads, 37,554 directions, 330,438 geometric samples, 414,948 short physics steps, 64 adversarial scenarios |
| Existing turns / priority | 160 town turns; 312 property/fuel exits; 619 cross-traffic approaches; 72 roundabout entries and exits; 40 main-road merges; 48 ramp exits |
| Road / camera regression | 3,900 projections; 64 mirror directions; 24 work zones, 6,912 phase checks; pothole/rut damage and service/save scenarios |
| Trailer regression | 4,176 samples covering B+E, C1+E, C+E, D1+E, D+E, T; 12 jackknife checks |
| Browser rendering | 10 desktop/mobile/landscape/day/night scenery configurations, plus six dedicated property/manhole views (390 px and 1280 px) |
| Close-view regression | Both mirror views, passing traffic, front exclusion, stalled frames, menus, wheel-damage reload and repair, at 390 px and 1280 px |

The full `test-driving-world.mjs` regression also passes. Checks are reproducible in `test-driving-properties.mjs`, `test-driving-properties-browser.mjs`, and the existing world/settlements/road-quality/trailers/browser suites. Property checks run in deployment CI.

## Review perspectives

These are code and screenshot reviews by the implementation agent, not five independent human approvals:

1. Vehicle movement: matching rendered/physical surfaces, forward/reverse, steering at the street entrance, clear stopping areas and side parking.
2. Map geometry: no new public-road renumbering, no inaccessible decorative homes, no building/water intersections in approaches or entrance meshes.
3. Close graphics: fixed door orientation, realistic door/window dimensions, bounded manhole/grate details, uncluttered planting and clear gate gaps.
4. Student experience: property driving recognized as on-surface; slow manoeuvring guidance; road signs/red-light questions are not projected into private yards.
5. Compatibility and safety: original progress identifiers retained, old overlapping positions can recover, existing vehicle/category/route tests retained; no purchase/auth changes.

## Limits

Browser tests use Chromium viewport/touch emulation. They are not physical-phone performance tests. Automated controller runs and road surveys are not a manual drive of every street or every property with every vehicle category. This update improves the existing procedural 2.5D renderer; it is not a photorealistic 3D asset replacement. The course's full start-to-certificate acceptance is outside this scenery change and is not claimed here.
