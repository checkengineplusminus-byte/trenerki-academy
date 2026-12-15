// The optional private fixture directory contains learner RPC results, never committed course material.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8796').origin;
assert.match(origin, /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const fixtureDirectory = process.argv[3];
const course = 'no-lift-teori';
const actor = {
  id: '00000000-0000-4000-a000-000000004492',
  email: 'layout@example.test',
  role: 'authenticated',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: {},
};
const text = {
  pl: {
    contents: 'Spis lekcji',
    open: 'Pokaż plan lekcji',
    plan: 'Plan kursu',
    lesson: 'Lekcja',
    next: 'Następna lekcja',
    mock: 'Egzamin próbny',
    compare: 'Porównaj odpowiedź z przykładem',
  },
  nb: {
    contents: 'Leksjonsoversikt',
    open: 'Vis leksjonsplanen',
    plan: 'Kursoversikt',
    lesson: 'Leksjon',
    next: 'Neste leksjon',
    mock: 'Prøveeksamen',
    compare: 'Sammenlign med eksempelsvaret',
  },
  en: {
    contents: 'Lesson contents',
    open: 'Show lesson outline',
    plan: 'Course outline',
    lesson: 'Lesson',
    next: 'Next lesson',
    mock: 'Mock exam',
    compare: 'Compare with the model answer',
  },
};
const syntheticLessons = Array.from({ length: 30 }, (_, i) => ({
  n: i + 1,
  stage: Math.min(8, Math.floor(i / 4) + 1),
  title: 'Lesson ' + (i + 1),
  goal: 'Describe the observation.',
  body: 'Introduction\nRead the example.\n\nReasoning\nIdentify what changes the decision.',
  scenario: 'A delivery route crosses a doorway.',
  steps: ['Identify the crossing.', 'Ask who controls access.'],
  tips: ['Check the route.', 'Confirm the arrangement.'],
  facts: ['A changed route requires a new check.'],
  mistakes: ['Assuming the route is clear.'],
  exercise: 'Describe the crossing.',
  homework: 'Draw a revised route.',
  checks: [
    {
      q: 'Which check comes first?',
      yes: 'Inspect the crossing.',
      no: 'Assume it is clear.',
      why: 'The conditions need confirmation.',
    },
  ],
  selfCheck: {
    q: 'What will you verify?',
    answer: 'I will check the route and the person controlling access.',
    why: 'Both conditions affect the plan.',
  },
  photoCount: 0,
}));
const books = fixtureDirectory
  ? JSON.parse(fs.readFileSync(path.join(fixtureDirectory, 'lift-books.json')))
  : Object.keys(text).map((lang) => ({
      lang,
      book: {
        title: 'Layout test course',
        stages: Array.from({ length: 8 }, (_, i) => 'Stage ' + (i + 1)),
        lessons: syntheticLessons,
      },
    }));
let photographs = fixtureDirectory
  ? JSON.parse(fs.readFileSync(path.join(fixtureDirectory, 'lift-photos.json')))
  : [];
const galleryFile =
  fixtureDirectory && path.join(fixtureDirectory, 'lift-gallery7.json');
if (galleryFile && fs.existsSync(galleryFile)) {
  photographs = [
    ...photographs.filter((item) => item.lesson !== 7),
    ...JSON.parse(fs.readFileSync(galleryFile)),
  ];
}
const launch = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
  : {};
const browser = await chromium.launch(launch);
let reviewed = 0;

try {
  for (const width of [390, 1365]) {
    for (const { lang, book } of books) {
      const t = text[lang];
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        hasTouch: width < 500,
        isMobile: width < 500,
        serviceWorkers: 'block',
      });
      await context.addInitScript(
        (user) =>
          localStorage.setItem(
            'sb-kcvvixcjuwglfvdpypzs-auth-token',
            JSON.stringify({
              user,
              access_token: 'local-layout',
              refresh_token: 'local-layout',
              token_type: 'bearer',
              expires_at: Math.floor(Date.now() / 1000) + 3600,
            }),
          ),
        actor,
      );
      let writes = 0;
      let libraryMode = 'normal';
      let releaseLibrary;
      await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === origin) {
          if (request.isNavigationRequest() && url.pathname === '/norge-pilot')
            return route.fulfill({
              response: await route.fetch({
                url: origin + '/norge-pilot.html',
              }),
            });
          return route.continue();
        }
        if (url.hostname !== 'kcvvixcjuwglfvdpypzs.supabase.co')
          return route.abort();
        const reply = (json) =>
          route.fulfill({
            json,
            headers: {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Headers': '*',
            },
          });
        if (request.method() === 'OPTIONS') return reply({});
        const api = url.pathname.split('/').at(-1);
        if (api === 'user') return reply(actor);
        if (api === 'ta-academy') return reply({ is_admin: false });
        const input = request.postDataJSON() || {};
        if (api === 'ta_no_course_library') {
          assert.equal(input.p_course, course);
          assert.equal(input.p_lang, lang);
          if (libraryMode === 'delayed')
            await new Promise((resolve) => {
              releaseLibrary = resolve;
            });
          if (libraryMode === 'error')
            return route.fulfill({
              status: 500,
              json: { message: 'Synthetic library failure' },
              headers: { 'Access-Control-Allow-Origin': '*' },
            });
          return reply(book);
        }
        if (api === 'ta_no_library_photos' || api === 'ta_no_lesson_photos') {
          assert.equal(input.p_course, course);
          const images = photographs.filter(
            (item) => item.lesson === input.p_lesson,
          );
          if (input.p_photo) {
            const image = images.find((item) => item.n === input.p_photo);
            assert(image, 'Requested image exists in the private fixture');
            return reply(image.image);
          }
          return reply(
            images.map((item) => ({
              n: item.n,
              width: item.width,
              height: item.height,
              ...item.labels[lang],
            })),
          );
        }
        if (api === 'ta-sja-pilot') return reply({ ok: true, passedStage: 8 });
        if (api === 'ta_no_study' && input.p_action === 'courses')
          return reply([{ slug: course, title: book.title }]);
        // A learner at the final can freely review all 30 lessons. Keep a new
        // learner for the delayed-library case, which tests the assigned work.
        if (api === 'ta_no_study' && input.p_action === 'read') {
          if (libraryMode !== 'delayed')
            return reply({ kind: 'exam', status: 'ready', revision: 'local-layout' });
          return reply({
            kind: 'lesson',
            number: 1,
            stage: 1,
            status: 'open',
            revision: 'local-layout',
            material: {
              ...book.lessons[0],
              studyChecks: book.lessons[0].checks,
            },
            question: 'Local check',
          });
        }
        writes++;
        throw Error(
          'Unexpected request from the course layout: ' +
            api +
            ' ' +
            (input.p_action || input.action || request.method()),
        );
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      await page.goto(
        origin +
          '/norge-pilot?kurs=' +
          course +
          '&lang=' +
          lang +
          '&lekcja=1&biblioteka=1',
      );
      await page
        .getByRole('heading', { name: book.lessons[0].title, exact: true })
        .first()
        .waitFor();
      const consent = page.getByRole('region', {
        name: 'Zgoda na pomiary reklamowe',
      });
      if (await consent.isVisible())
        await consent
          .getByRole('button', { name: 'Odrzuć', exact: true })
          .click();
      const main = page.getByTestId('norway-course-scroll');
      const desktop = width >= 1100;
      const outline = page.getByTestId('norway-course-outline');
      const mobileOutline = page.getByTestId('norway-mobile-outline');
      const contents = page.getByRole('button', { name: t.contents, exact: true });
      if (!desktop) {
        assert.equal(await outline.count(), 0);
        assert.equal(await mobileOutline.count(), 0);
        await contents.click();
      }
      const plan = desktop ? outline : mobileOutline;
      await plan.waitFor();
      assert.equal(await plan.getByRole('button').count(), 39);
      assert.equal(await plan.getByTestId(/^norway-lesson-\d+$/).count(), 30);
      assert.equal(await plan.getByTestId(/^norway-stage-exam-\d+$/).count(), 8);
      assert.equal(await plan.getByTestId('norway-final-exam').count(), 1);
      assert(await plan.getByTestId('norway-final-exam').isEnabled());
      for (const unit of book.lessons) {
        if (!desktop && unit.n !== 1) await contents.click();
        const step = plan.getByTestId('norway-lesson-' + unit.n);
        await step.click();
        if (!desktop) await mobileOutline.waitFor({ state: 'detached' });
        await main
          .getByRole('heading', { name: unit.title, exact: true })
          .first()
          .waitFor();
        if (unit.goal)
          await main.getByText(unit.goal, { exact: true }).first().waitFor();
        const photograph = photographs.find((item) => item.lesson === unit.n);
        if (photograph) {
          await main
            .getByRole('img', {
              name: photograph.labels[lang].alt,
              exact: true,
            })
            .waitFor();
          const frame = await main
            .getByTestId('lesson-photo-frame')
            .boundingBox();
          assert(frame.width > 150 && frame.height > 75);
          assert(
            Math.abs(
              frame.width / frame.height - photograph.width / photograph.height,
            ) < 0.04,
          );
        }
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          'No horizontal overflow at ' + width + ' ' + lang + ' ' + unit.n,
        );
        const clipped = await main.evaluate((node) => {
          const bounds = node.getBoundingClientRect();
          return [...node.querySelectorAll('[role="button"]')]
            .filter((button) => {
              const rect = button.getBoundingClientRect();
              return (
                rect.width > 0 &&
                (rect.right > bounds.right + 1 || rect.left < bounds.left - 1)
              );
            })
            .map((button) => button.textContent.slice(0, 90));
        });
        assert.deepEqual(
          clipped,
          [],
          'Reading controls fit the content column',
        );
        if (desktop) assert.equal(await step.getAttribute('aria-current'), 'page');
        const gallery = photographs.filter((item) => item.lesson === unit.n);
        if (unit.n === 7 && gallery.length > 1) {
          const nextPhoto = page.getByRole('button', {
            name: {
              pl: 'Następne zdjęcie',
              nb: 'Neste bilde',
              en: 'Next photo',
            }[lang],
            exact: true,
          });
          const previousPhoto = page.getByRole('button', {
            name: {
              pl: 'Poprzednie zdjęcie',
              nb: 'Forrige bilde',
              en: 'Previous photo',
            }[lang],
            exact: true,
          });
          assert(await previousPhoto.isDisabled());
          for (const image of gallery.slice(1)) {
            await nextPhoto.click();
            await main
              .getByRole('img', { name: image.labels[lang].alt, exact: true })
              .waitFor();
          }
          assert(await nextPhoto.isDisabled());
          for (let i = gallery.length - 2; i >= 0; i--) {
            await previousPhoto.click();
            await main
              .getByRole('img', {
                name: gallery[i].labels[lang].alt,
                exact: true,
              })
              .waitFor();
          }
        }
        if ([7, 30].includes(unit.n) && fixtureDirectory) {
          await main.evaluate((node) => node.scrollTo({ top: 0 }));
          await page.screenshot({
            path: path.join(
              fixtureDirectory,
              'layout-' + lang + '-' + width + '-' + unit.n + '.png',
            ),
          });
          if (unit.n === 7 && lang === 'pl') {
            await main
              .getByTestId('lesson-photo-frame')
              .scrollIntoViewIfNeeded();
            await page.screenshot({
              path: path.join(
                fixtureDirectory,
                'layout-media-' + width + '.png',
              ),
            });
          }
        }
        reviewed++;
      }
      // Leaving a practice exam through the course outline must display the requested lesson.
      if (width >= 1100) {
        await page
          .getByRole('button', { name: t.mock, exact: true })
          .first()
          .click();
        await outline.getByTestId('norway-lesson-7').click();
        await main
          .getByRole('heading', { name: book.lessons[6].title, exact: true })
          .first()
          .waitFor();
        const next = outline.getByTestId('norway-lesson-8');
        await next.focus();
        await page.keyboard.press('Enter');
        await main
          .getByRole('heading', { name: book.lessons[7].title, exact: true })
          .first()
          .waitFor();
        if (lang === 'pl') {
          for (const resized of [320, 820, 1100, 1920]) {
            await page.setViewportSize({ width: resized, height: 900 });
            await outline.waitFor({
              state: resized >= 1100 ? 'visible' : 'detached',
            });
            await main
              .getByRole('heading', {
                name: book.lessons[7].title,
                exact: true,
              })
              .first()
              .waitFor();
            assert(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
              'Responsive reading at ' + resized,
            );
          }
        }
      }
      await page.reload();
      const saved = width >= 1100 ? book.lessons[7] : book.lessons[29];
      await main
        .getByRole('heading', { name: saved.title, exact: true })
        .first()
        .waitFor();
      if (lang === 'pl') {
        libraryMode = 'delayed';
        await page.goto(
          origin + '/norge-pilot?kurs=' + course + '&lang=' + lang,
        );
        await main
          .getByRole('heading', { name: book.lessons[0].title, exact: true })
          .first()
          .waitFor();
        assert.equal(
          typeof releaseLibrary,
          'function',
          'The assigned lesson opens while the course library is still loading',
        );
        releaseLibrary();
        libraryMode = 'error';
        await page.goto(
          origin +
            '/norge-pilot?kurs=' +
            course +
            '&lang=' +
            lang +
            '&lekcja=7&biblioteka=1',
        );
        await main.getByRole('alert').waitFor();
        libraryMode = 'normal';
        await main
          .getByRole('button', { name: 'Spróbuj ponownie', exact: true })
          .click();
        await main
          .getByRole('heading', { name: book.lessons[6].title, exact: true })
          .first()
          .waitFor();
      }
      assert.equal(
        writes,
        0,
        'Reading navigation must not alter graded progress',
      );
      console.log(
        'Passed',
        lang,
        width,
        book.lessons.length,
        'lessons, eight stage exams and a final in the plan, reload and no graded writes',
      );
      await context.close();
    }
  }
  console.log(
    JSON.stringify({
      reviewed,
      fixture: fixtureDirectory
        ? 'private enrolled-reader data'
        : 'synthetic layout fixtures',
    }),
  );
} finally {
  await browser.close();
}
