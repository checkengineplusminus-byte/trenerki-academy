# Driving Academy — theory and dashed-marking correction

Date: 2026-12-03. This patch improves the existing free simulator's teaching/practice surface. It does not enable paid-course sales, change purchases, award a diploma or declare an OSK course accepted.

## User correction and implementation

The prior 25 SVG departure situations were too narrow and visually inadequate as a theory-learning program. The game now loads a separate curriculum with 32 developed topics in eight sections, original explanations, specific examples, three application steps, distinct homework and 64 authored comprehension questions. A full-topic view can be opened directly from a question or through game options. Opening it pauses player input. Existing points and driving saves are retained.

Both departure and red-light practice draw from category-appropriate curriculum questions and display actual photographs. The SVG generator is removed. The set includes 19 distinct licensed photographs, covering Polish roads/markings, junctions, a roundabout, works, a railway crossing and vehicle/safety equipment. Images are hosted with the site; original file URLs, authors, licenses and conversion notes are recorded in `public/academy/assets/driving-theory/credits.json` and exposed in the learning UI. These are real external photographs, not generated photographs counted toward the editorial 20-per-lesson target.

The theory view records completed topics and the last practice result in this browser's local storage, independently of driving reward points. It does not claim new cross-device account synchronization. Completion requires correct answers to both comprehension checks; a wrong answer receives an explanation and can be corrected. A separate 32-question practice test has 20 yes/no and 12 ABC questions, a 25-minute timer, 74 available points and a 68-point threshold. Questions are authored practice, not an unlicensed copy of the state examination catalogue. Failed items can be reviewed after the test.

Dashed road markings use explicit world-distance intervals and retain dash phase from route chainage, including reversed route segments. Thin markings receive a bounded minimum display width so they remain visible at an overview camera scale. Marking geometry still clips at junctions and stays in the road's local axes. This does not change legal overtaking rules or invent terrain elevation.

## Sources and media review

Checked official sources:
- https://www.gov.pl/web/infrastruktura/prawo-jazdy — examination format and July 2026 question catalogue; the catalogue's separate under-verification sheet is not treated as an approved question source.
- https://isap.sejm.gov.pl/isap.nsf/download.xsp/WDU20240001251/U/D20241251Lj.pdf — consolidated Road Traffic Act.
- https://api.sejm.gov.pl/eli/acts/DU/2019/2310/text.html — signs/signals, including P-1/P-2/P-3/P-4 and yellow temporary markings.
- https://www.erc.edu/science-research/guidelines/guidelines-2025/ — first-aid/resuscitation source. Practical training remains necessary.
- Wikimedia Commons per-file licenses and authors are preserved in the media manifest. Government examination multimedia were inspected for reference, not republished on an assumed blanket license.

Visual review inspected all 19 photos in a contact sheet and representative mobile/desktop lesson/game screenshots. The road-marking photo at Klempicz illustrates P-3, so its associated opening question discusses P-3 rather than mislabelling it as P-4.

## Executed validation

- `test-driving-theory.mjs`: 32 distinct topics, eight modules, developed text, 64 questions with distinct answers/explanations, real media files and reusable license records; 64 dash-phase clipping/split cases.
- `test-driving-theory-browser.mjs`: 10 Chromium viewport/touch configurations; 128 topic views, 256 comprehension answers, correct/wrong feedback, image decoding, persistence, credits, horizontal overflow checks; 128 exam answers covering complete pass and complete fail on mobile and desktop.
- `test-driving-visual-preparation.mjs`: all 40 vehicle variants, category applicability, question cycling, save/restore, one-time reward behavior and unchanged lighting/surface checks.
- `test-driving-visual-preparation-browser.mjs`: all 32 theory photo prompts and all 40 vehicle variants at mobile/desktop sizes; opening/closing full theory and blocking driving input while it is open.
- `test-driving-road-scenery-browser.mjs`: 10 day/night/viewport scene combinations, including town, forest road, works, potholes and buildings.
- `test-driving-world.mjs` and `test-driving-road-quality.mjs`: existing driving and surface/camera/lighting regressions.

The configurations above are browser simulations, not ten physical operating-system/browser combinations. No manual drive of all road segments is claimed. Five model-review perspectives covered subject accuracy (including P-3 vs P-4), pedagogy (explanation/example/check), Polish wording, responsive UX/input isolation and data/license compatibility. They are not independent human expert sign-offs. Formal full-course editorial acceptance, 20 photos per lesson, the required practical sessions, a full certificate path and an eight-hour learning-time audit are not claimed by this simulator patch.

## Production correction

The first live check found that the sitewide deployment preparer replaced the first HTML header, deleting the theory menu/test controls and causing a null onclick assignment. The theory toolbar now uses its own banner container. `test-driving-theory-release.mjs` executes the actual public-navigation preparation on an isolated copy and asserts that all theory controls survive; browser checks also run against that prepared output. Photos can be assigned per question, so a motorway-turnaround question displays the motorway instead of the broader turning lesson’s town photo. Asset versions were advanced to avoid stale content.
