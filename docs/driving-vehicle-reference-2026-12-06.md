# Driving Academy — reference vehicle fidelity, 2026-12-06

Owner screenshots show angular substitute meshes and an inconsistent garage preview. A render/no-error test is not visual acceptance. Current Canvas models are procedural approximations, not museum scans. Use the following as the reference and retain it during further vehicle work. Do not change saved vehicle indices, collision footprints, mission state, or points just to alter appearance.

## Named vehicle reference targets
| Model | Reference and key acceptance criteria |
|---|---|
| Polski Fiat 126p | 1973 museum car, 3054 × 1377 × 1335 mm. Rectangular front headlamps, two side doors plus rear side windows, short nose, rear engine cooling slots, upright stacked amber/red rear lights. https://www.mit.krakow.pl/zbior/mim-1201-ii-125/ ; https://rezerwa126p.pl/?page_id=22580 (FL rear details; choose one coherent production version) |
| Polski Fiat 125p | MR75/1980 museum car, 4233 × 1625 × 1440 mm; four-door sedan, four round front headlights, horizontal grille, separate trunk, thin chrome trim. https://www.mit.krakow.pl/zbior/mim-306-ii-36-3/ |
| FSO Polonez | Early five-door hatchback (MR78), 4272 × 1650 × 1379 mm, wheelbase 2509 mm, front/rear overhang 742/1021 mm. Four round front lights, angular body, large sloping hatch window, black bumper, distinctive horizontal rear clusters. https://www.autocentrum.pl/dane-techniczne/fso/polonez/hatchback/silnik-benzynowy-1.5-75km-1978-1988/ ; https://commons.wikimedia.org/wiki/FSO_Polonez |
| Syrena 105 | 1973 museum car, 4040 × 1560 × 1515 mm, two doors, curved fenders and hood, round headlights, chrome bumpers, narrow vertical rear corner lamps. https://www.mit.krakow.pl/zbior/mim-293-ii-33/ |
| Warszawa M20 | 1959 model 200, 4670 × 1695 × 1620 mm. Fastback rear, bulging fenders, curved roof, small rear window, chrome grille and bumpers. https://www.mit.krakow.pl/zbior/mim-237-ii-14/ |
| FSC Żuk | Flat cab, distinct nose and horizontal corrugated body panels, round headlamps, horizontal grille. Select one actual A-series body. https://muzeum-szreniawa.pl/muzeum_tarpana/ |
| Nysa 522 | Rounded tall roof, curved windscreen, short protruding nose with rounded grille and round headlights; side windows for passenger variant. https://muzeum-motoryzacji.com.pl/eksponaty/zabytkowe-samochody/prl |
| Daewoo Lublin | Select an actual Lublin 3 panel-van variant; slanted bonnet and windscreen, distinct front bumper, separate cargo body/doors. Do not reuse Żuk geometry. |
| FSR Tarpan | Select 237 agricultural pickup: hood and cab, separate load bed, visible clearance and chassis. https://muzeum-szreniawa.pl/muzeum_tarpana/ |

## Candidate external 3D assets (research only; not imported)
- Fiat 126p by Martin Trafas, CC BY, 153.9k triangles: https://sketchfab.com/3d-models/polski-fiat-fiat-126p-edc1b9d866484e048b4c54d917cca900
- Fiat 126p by bamber z prl, CC BY, 12.7k triangles: https://sketchfab.com/3d-models/polish-fiat-126-p-3d-model-my-polish-car-bc580a56b6ea421bb89431915bdb40ed
- Żuk by Lionsharp Studios, CC BY, 11.8k triangles: https://sketchfab.com/3d-models/free-zuk-3d-model-bb4OJb5V4L0hgYjM3vtGvPB7ZMt
- Nysa 522 by xazov, CC BY, 601.8k triangles (five styles, retain classic restored only; decimation needed): https://sketchfab.com/3d-models/nysa-522-ca4867ecc36e4e1d9e905075f2337257
- Fiat 125p by bananasbooty, CC BY, 1.7M triangles (requires substantial optimization and visual check): https://sketchfab.com/3d-models/fiat-125p-98081505d52f4aa5911b75485a9e32db
- Museum scans on Sketchfab: 126p, 125p and Syrena 105 explicitly CC BY-NC-SA. Reference only, no incorporation into this commercial-associated site without separate permission. Do not assume that different rights statements on museum photos also grant rights to downloadable 3D meshes.
- Generic original-design vehicles may use documented CC0/CC BY assets after verification, but must not be labelled as an exact named historical car.

For every imported asset verify actual file, author, license, attribution, commercial rights, original model provenance, mesh integrity, texture rights, axis/scale, wheel separation, performance and view in both mirrors. Store assets locally, not remote third-party runtime URLs. Use the same model/LOD family across main view, garage and mirrors. Do not call assets imported until actual files and renderer integration exist.

## Visual acceptance
Five views of each variant: front, front three-quarter, profile, rear three-quarter and rear. Compare to reference photos, not simply against its previous procedural output. Verify daylight, dusk, brake lights and indicators, distance LOD, close camera, both reflected views and garage orientation. A real browser screenshot must be inspected; mock projection only is not acceptance. Repeat desktop and mobile; verify no disabled map controls or dropped simulation input. Keep public release hash check and Expo deploy status separate.

## 2026-12-06 changes
Commit c790476b3b0dfdc6048694218428d395d90c0881 corrects garage camera projection, classic front/rear lamp patterns, wheel positions and selected roofline approximations. Passed syntax plus 75 geometry projections (five named models × five angles × main/left/right). No real downloaded meshes were installed. New source still needs visual browser acceptance. Wheel positions except the documented Polonez wheelbase are visual approximations, not certified dimensions.
