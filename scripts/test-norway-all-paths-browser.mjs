// Real browser, synthetic learner and local service responses only.
// Run against a local export: node scripts/test-norway-all-paths-browser.mjs http://127.0.0.1:8798
// Exercises all 30 lessons, 8 failed and retried stage exams, a final retake and PDF download.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8798').origin;
assert.match(origin, /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const slugs = ['no-sja-risikovurdering', 'no-lift-teori', 'no-verneombud-40', 'no-stillas-stiger-bruker', 'no-fallsikring-teori', 'no-grunnleggende-hms', 'no-hms-for-ledere', 'no-internkontroll'];
const user = {
  id: '00000000-0000-4000-a000-000000000248',
  email: 'testlearner@example.test',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {}
};
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
} : {});
async function test(slug, width) {
  const html = await readFile(new URL('../public/academy/norge/' + slug + '/pl.html', import.meta.url), 'utf8');
  // Use each course's public syllabus for the number of lessons in each stage.
  const stageStarts = [...html.matchAll(/<ol start="(\d+)"/g)].map(m => Number(m[1]));
  assert.equal(stageStarts.length, 8);
  assert.equal(stageStarts[0], 1);
  const stageEnds = stageStarts.slice(1).map(n => n - 1).concat(30);
  assert(stageEnds.every((n, i) => n > (stageEnds[i - 1] || 0)));
  const stage = n => stageEnds.findIndex(end => n <= end) + 1;
  const questions = (k, n) => Array.from({length: n}, (_, i) => ({
    id: k + '-' + i,
    question: 'Wybierz wariant ' + k + '-' + i,
    options: [{
      id: 'yes',
      text: 'Trafna ' + k + '-' + i
    }, {
      id: 'no',
      text: 'Nietrafna ' + k + '-' + i
    }]
  }));
  const stages = Array.from({length: 8}, (_, i) => 'Dział ' + (i + 1));
  const lessons = Array.from({length: 30}, (_, i) => ({
    n: i + 1,
    stage: stage(i + 1),
    title: 'Testowy temat ' + (i + 1),
    goal: 'Cel próby',
    body: 'Ćwiczenie na danych syntetycznych',
    exercise: 'Pierwsze pole',
    homework: 'Drugie pole',
    question: 'Jak rozumiesz zagadnienie?',
    photoCount: 0,
    checks: [{
      q: 'Pytanie ' + i,
      yes: 'OK ' + i,
      no: 'Inny ' + i,
      why: 'Uzasadnienie ' + i
    }]
  }));
  const context = await browser.newContext({
    viewport: {
      width,
      height: 900
    },
    serviceWorkers: 'block',
    acceptDownloads: true
  });
  await context.addInitScript(actor => localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token', JSON.stringify({
    user: actor,
    access_token: 'local-test',
    refresh_token: 'local-refresh',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer'
  })), user);
  // Synthetic progress changes only when the application submits the corresponding assignment.
  let nextLesson = 1,
    passedStages = 0,
    id = 0,
    revision = 0,
    examStatus = null,
    caseStatus = 'open',
    wrong = 0,
    passed = 0,
    submitted = 0,
    continuations = 0;
  const sja = slug === 'no-sja-risikovurdering';
  const manager = slug === 'no-hms-for-ledere';
  const info = () => ({
    slug,
    width,
    nextLesson,
    passedStages,
    id,
    examStatus,
    wrong,
    passed,
    submitted,
    continuations
  });
  await context.route('**/*', async route => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin === origin) {
      if (req.isNavigationRequest() && url.pathname === '/norge-pilot') return route.fulfill({
        response: await route.fetch({
          url: origin + '/norge-pilot.html'
        })
      });
      return route.continue();
    }
    if (url.hostname !== 'kcvvixcjuwglfvdpypzs.supabase.co') return route.abort();
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*'
    };
    const reply = (json, status = 200) => route.fulfill({
      json,
      status,
      headers
    });
    if (req.method() === 'OPTIONS') return route.fulfill({
      status: 204,
      headers
    });
    const api = url.pathname.split('/').at(-1);
    if (api === 'user') return reply(user);
    if (api === 'ta-academy') return reply({
      is_admin: false
    });
    if (api === 'ta_no_course_library') return reply({
      title: 'Syntetyczny kurs',
      stages,
      lessons: lessons.map(l => l.n <= nextLesson && l.stage <= passedStages + 1 ? l : {
        n: l.n,
        title: l.title,
        stage: l.stage,
        locked: true,
        body: '',
        goal: '',
        checks: [],
        photoCount: 0
      })
    });
    if (api === 'ta_no_study_result') return reply({
      type: 'theory_completion',
      title: 'Syntetyczny kurs',
      completedAt: '2026-01-01T12:00:00Z',
      holder: 'Uczestnik testowy',
      lessons: 30,
      checkpoints: 8,
      questions: 16,
      score: 16,
      total: 16,
      id: 'test-session'
    });
    if (api === 'ta-sja-pilot' && !sja) return reply({
      ok: false,
      error: 'preview_only'
    });
    if (!['ta_no_study', 'ta-sja-pilot'].includes(api)) return reply([]);
    const {action, p_action, payload, p_arg} = req.postDataJSON();
    const act = action || p_action;
    const data = payload || p_arg;
    if (act === 'courses') return reply(sja ? [] : [{
      slug,
      title: 'Syntetyczny kurs'
    }]);
    if (act === 'state') return reply({
      ok: true,
      nextLesson,
      passedStage: passedStages,
      examStatus
    });
    const kind = passedStages === 8 ? 'exam' : nextLesson > stageEnds[passedStages] ? 'checkpoint' : 'lesson';
    const lesson = lessons[nextLesson - 1];
    const caseActive = (sja && nextLesson === 30 && kind === 'lesson') ||
      (manager && kind === 'checkpoint' && passedStages === 7 && caseStatus !== 'accepted');
    if (act === 'read' || act === 'lesson' || act === 'checkpoint' || act === 'exam_read') {
      if (kind === 'exam') return reply({
        ok: true,
        kind,
        status: examStatus || 'ready',
        revision: String(revision),
        attempt: String(id),
        id: String(id),
        ...(examStatus === 'open' ? {
          questions: questions('final', 16)
        } : examStatus ? {
          score: examStatus === 'passed' ? 16 : 0,
          total: 16
        } : {})
      });
      if (kind === 'checkpoint') {
        const fields = ['Pole kierownika 1', 'Pole kierownika 2', 'Pole kierownika 3'];
        return reply({
          ok: true,
          kind,
          status: caseActive ? caseStatus : 'open',
          stage: passedStages + 1,
          number: passedStages + 1,
          revision: String(revision),
          task: 'Zadanie działu ' + (passedStages + 1),
          material: {
            task: 'Zadanie działu ' + (passedStages + 1)
          },
          stageQuestions: caseActive ? null : questions('dzial' + (passedStages + 1), 3),
          caseForm: caseActive ? {
            fields,
            scenario: {
              title: 'Studium do oddania',
              description: 'Opisz sytuację'
            }
          } : null
        });
      }
      if (sja) return reply({
        ok: true,
        lesson: {
          ...lesson,
          number: nextLesson,
          options: ['Odpowiedź dobra', 'Odpowiedź słaba'],
          ...(caseActive ? {
            capstoneStatus: caseStatus,
            assignedScenario: {
              id: 'demo',
              title: 'Praca do oddania',
              description: 'Stanowisko'
            }
          } : {})
        }
      });
      return reply({
        kind,
        number: nextLesson,
        stage: passedStages + 1,
        position: nextLesson + passedStages,
        status: 'open',
        material: lesson,
        revision: String(revision),
        question: lesson.question
      });
    }
    if (act === 'exam_start') {
      assert.equal(passedStages, 8);
      assert.equal(nextLesson, 31);
      id++;
      revision++;
      examStatus = 'open';
      return reply({
        ok: true
      });
    }
    if (act === 'exam_submit') {
      assert.equal(Object.keys(data.answers).length, 16);
      assert.equal(data.attempt ?? data.id, String(id));
      examStatus = Object.values(data.answers).every(a => a === 'yes') ? 'passed' : 'failed';
      revision++;
      return reply({
        ok: true,
        status: examStatus
      });
    }
    if (act === 'submit' || act === 'submit_lesson' || act === 'submit_checkpoint' || act === 'submit_capstone') {
      if (!sja) assert.equal(data.revision, String(revision));
      if (caseActive) {
        if (sja) {
          assert.equal(data.general.scope.length > 11, true);
          assert.equal(data.rows.length, 5);
          submitted++;
        } else {
          assert.equal(data.risks.length, 6);
        }
        assert.equal(data.decision, 'hold');
        caseStatus = 'pending';
        revision++;
        return reply({
          ok: true,
          status: 'pending'
        });
      }
      if (kind === 'lesson') {
        assert(data.exercise.length >= 30);
        assert(data.homework.length >= 30);
        assert(sja ? data.answer === 0 : data.answer.length >= 15);
        nextLesson++;
        submitted++;
        revision++;
        return reply({
          ok: true,
          status: 'submitted',
          selfCheckFeedback: 'Informacja po lekcji'
        });
      }
      if (kind === 'checkpoint') {
        if (sja) assert.equal(data.stage, passedStages + 1);
        assert(data.answer.length >= 40);
        assert.equal(Object.keys(data.stageAnswers).length, 3);
        const correct = Object.values(data.stageAnswers).filter(a => a === 'yes').length,
          pass = correct === 3;
        const score = {
          score: correct,
          total: 3,
          passed: pass,
          feedback: pass ? [] : [{
            id: 'dzial' + (passedStages + 1) + '-0',
            why: 'Spróbuj ponownie ' + (passedStages + 1)
          }]
        };
        if (pass) {
          passedStages++;
          passed++;
          revision++;
        } else {
          wrong++;
        }
        return reply({
          ok: true,
          stageResult: score
        });
      }
    }
    throw Error(act);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => {
    console.error(e);
    process.exitCode = 1;
  });
  const button = name => page.getByRole('button', {
    name,
    exact: true
  });
  const fillAll = async () => {
    const fields = page.getByRole('textbox');
    const count = await fields.count();
    for (let i = 0; i < count; i++) await fields.nth(i).fill('Opis demonstracyjny numer ' + (i + 1) + ' o dostatecznej długości dla formularza.');
  };
  // Simulate an independent reviewer. No real assessment or award is issued.
  const simulateApproval = async () => {
    await page.getByText('Praca czeka na ocenę.', {
      exact: false
    }).waitFor();
    assert.equal(caseStatus, 'pending');
    caseStatus = 'accepted';
    if (sja) nextLesson++;
    revision++;
    await button('Odśwież').click();
  };
  try {
    await page.goto(origin + '/norge-pilot?kurs=' + slug + '&lang=pl');
    for (let i = 1; i <= 30; i++) {
      if (sja && i === 30) {
        await page.getByText('Zakres pracy', {exact: true}).waitFor();
      } else {
        await page.getByRole('heading', {name: lessons[i - 1].title, exact: true}).waitFor();
      }
      assert.equal(nextLesson, i);
      assert.equal(passedStages, stage(i) - 1);
      await fillAll();
      if (i === 1) {
        await page.reload();
        await page.getByRole('heading', {
          name: lessons[i - 1].title,
          exact: true
        }).waitFor();
        assert.match(await page.getByRole('textbox').first().inputValue(), /Opis demonstracyjny/);
      }
      if (sja) await button(i === 30 ? 'Wstrzymać do wyjaśnienia' : 'Odpowiedź dobra').click();
      const submittedEnd = stageEnds.includes(i) && !(i === 30 && (sja || manager));
      await button(submittedEnd ? 'Oddaj pracę i przejdź do egzaminu działu ' + stage(i) : 'Oddaj pracę').click();
      if (sja && i === 30) await simulateApproval();
      if (!stageEnds.includes(i)) continue;
      if (manager && i === 30) {
        await page.getByText('Studium do oddania', {
          exact: true
        }).waitFor();
        await fillAll();
        await button('Wstrzymać do wyjaśnienia').click();
        await button(/^Oddaj pracę/).click();
        await simulateApproval();
      }
      const stageNumber = stage(i),
        stageSubmit = button('Zakończ egzamin działu');
      await stageSubmit.waitFor();
      assert(await stageSubmit.isDisabled());
      await fillAll();
      for (let j = 0; j < 3; j++) await button((j === 0 ? 'Nietrafna ' : 'Trafna ') + 'dzial' + stageNumber + '-' + j).click();
      await stageSubmit.click();
      await page.getByText('Spróbuj ponownie ' + stageNumber, {
        exact: true
      }).waitFor();
      assert.equal(passedStages, stageNumber - 1);
      assert.equal(await page.getByTestId('norway-stage-next').count(), 0);
      await button('Trafna dzial' + stageNumber + '-0').click();
      await stageSubmit.click();
      await page.getByText('Zdany egzamin działu ' + stageNumber, {
        exact: false
      }).waitFor();
      const next = page.getByTestId('norway-stage-next');
      await next.waitFor();
      assert.equal(await next.and(button(/^Dalej/)).count(), 1);
      assert.equal(await (stageNumber < 8 ? page.getByRole('heading', {
        name: lessons[i].title,
        exact: true
      }) : button('Rozpocznij podejście')).count(), 0);
      await next.click();
      continuations++;
    }
    // First attempt fails, second passes. Both use fake local questions.
    for (let attempt = 1; attempt <= 2; attempt++) {
      await button('Rozpocznij podejście').click();
      const examSubmit = button('Zakończ egzamin końcowy');
      await examSubmit.waitFor();
      assert(await examSubmit.isDisabled());
      for (let j = 0; j < 16; j++) await button((attempt === 1 ? 'Nietrafna ' : 'Trafna ') + 'final-' + j).click();
      await examSubmit.click();
      await page.getByText(attempt === 1 ? 'Egzamin niezdany.' : 'Egzamin zdany.', {
        exact: false
      }).waitFor();
    }
    const [download] = await Promise.all([page.waitForEvent('download', {
      timeout: 8000
    }), button('Pobierz potwierdzenie wyniku (PDF)').click()]);
    const pdf = await readFile(await download.path());
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(continuations, 8);
    assert.equal(wrong, 8);
    assert.equal(passed, 8);
    assert.equal(submitted, 30);
    assert.equal(examStatus, 'passed');
    console.log('PASS', JSON.stringify({
      ...info(),
      pdf: pdf.length
    }));
  } catch (e) {
    console.error('FAIL', info(), e);
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}
try {
  for (let i = 0; i < slugs.length; i += 2) await Promise.all(slugs.slice(i, i + 2).map((slug, j) => test(slug, j % 2 ? 1365 : 390)));
} finally {
  await browser.close();
}
