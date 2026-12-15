// Actual SJA service responses exported by 20261213-sja-student-path.sql, transported locally.
// Fixtures contain paid material and answer keys; keep them outside the repository.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import {chromium} from 'playwright';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8830').origin;
assert.match(origin, /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const directory = process.argv[3];
assert(directory, 'A private fixture directory is required');
const photos = JSON.parse(fs.readFileSync(path.join(directory, 'photos.json')));
const course = 'no-sja-risikovurdering';
// Optional first-lesson test. Abort in the mock transport before accepting
// a write. This does not simulate a lost acknowledgement after a commit.
const recovery = process.env.SJA_PATH_RECOVERY === '1';
// Model a lost response separately. Advance the simulated server first,
// then check the learner can recover through Refresh without another write.
const lostReply = process.env.SJA_PATH_LOST_REPLY === '1';
const library = process.env.SJA_PATH_LIBRARY === '1';
assert([library,lostReply,recovery].filter(Boolean).length<=1, 'Run optional scenarios separately');
const actor = {id:'00000000-0000-4000-a000-000000004613',email:'sja-path@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const copy = {
 pl:{send:'Oddaj pracę',exercise:'Ćwiczenie',homework:'Praca domowa',answer:'Odpowiedź',stage:'Zakończ egzamin działu',start:'Rozpocznij podejście',finish:'Zakończ egzamin końcowy',refresh:'Odśwież',pending:'Praca czeka na ocenę.',pdf:'Pobierz potwierdzenie wyniku (PDF)',plan:['Zakres pracy','Uczestnicy','Niewiadome','Warunki zatrzymania','Plan awaryjny'],row:['Etap pracy','Zagrożenie','Osoby narażone','Ryzyko przed','Zabezpieczenie','Odpowiedzialny','Weryfikacja','Ryzyko po'],add:'Dodaj zagrożenie',hold:'Wstrzymać do wyjaśnienia'},
 nb:{send:'Lever besvarelsen',exercise:'Øvelse',homework:'Hjemmeoppgave',answer:'Svar',stage:'Fullfør trinnprøven',start:'Start et forsøk',finish:'Lever slutteksamen',refresh:'Oppdater',pending:'Besvarelsen venter på vurdering.',pdf:'Last ned resultatbekreftelse (PDF)',plan:['Oppdragets omfang','Deltakere','Usikkerhet','Stanskriterier','Beredskap'],row:['Arbeidssteg','Fare','Utsatte personer','Risiko før','Tiltak','Ansvarlig','Kontroll','Risiko etter'],add:'Legg til fare',hold:'Avvent avklaring'},
 en:{send:'Submit work',exercise:'Exercise',homework:'Homework',answer:'Response',stage:'Finish stage exam',start:'Start an attempt',finish:'Submit final exam',refresh:'Refresh',pending:'Your submission is awaiting review.',pdf:'Download result record (PDF)',plan:['Scope','Participants','Uncertainty','Stop conditions','Emergency response'],row:['Work step','Hazard','People at risk','Initial risk','Controls','Responsible role','Verification','Residual risk'],add:'Add a hazard',hold:'Hold pending verification'},
};
const plan = ['scope','participants','uncertainty','stop','emergency'];
const risk = ['step','hazard','people','before','control','owner','verify','after'];
let server;
if (process.env.NORWAY_TEST_EXPORT_DIR) {
 const root = path.resolve(process.env.NORWAY_TEST_EXPORT_DIR);
 server = createServer((request, response) => {
  const file = path.resolve(root, '.' + new URL(request.url, origin).pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {response.writeHead(404);response.end();return;}
  response.setHeader('Content-Type', ({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'})[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
 });
 await new Promise(resolve => server.listen(Number(new URL(origin).port), '127.0.0.1', resolve));
}
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {});
const reports = [];
try {
 async function scenario(width,lang) {
  const fixture = JSON.parse(fs.readFileSync(path.join(directory, 'path-' + lang + '.json'))), t = copy[lang];
  const context = await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:true});
  await context.addInitScript(user => localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token', JSON.stringify({user,access_token:'local-sja-test',refresh_token:'local-sja-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'})), actor);
  let index = 0, capstone = 'open', final = 'ready', submits = 0, rejectedChoices = 0, stageFailures = 0, pdfReads = 0;
  let fatal;
  let checkedPrompts = 0, restoredChoices = 0;
  let checkedScenarios = 0, checkedFeedback = 0;
  let interrupted = 0;
  const lost = [];
  const seenPhotos = new Set();
  await context.route('**/*', async route => {
   try {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin) {
     if (request.isNavigationRequest() && url.pathname === '/norge-pilot') return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});
     return route.continue();
    }
    if (url.hostname !== 'kcvvixcjuwglfvdpypzs.supabase.co') return route.abort();
    const headers = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
    const reply = (json,status=200) => route.fulfill({json,status,headers});
    const accepted = (label,json) => {
     if(!lostReply)return reply(json);
     assert(!lost.includes(label),'Repeated submission after losing a response');
     lost.push(label);
     return route.abort('connectionreset');
    };
    if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers});
    const endpoint = url.pathname.split('/').at(-1), input = request.postDataJSON() || {};
    if (endpoint === 'user') return reply(actor);
    if (endpoint === 'ta-academy') return reply({is_admin:false});
    if (endpoint === 'ta_no_course_library') {assert.equal(input.p_course,course);assert.equal(input.p_lang,lang);return reply(fixture.book);}
    if (endpoint === 'ta_no_study' && input.p_action === 'courses') return reply([]);
    if (endpoint === 'ta_no_study_result') {assert.equal(final,'passed');pdfReads++;return reply(fixture.document);}
    if (endpoint === 'ta_no_library_photos' || endpoint === 'ta_no_lesson_photos') {
     assert.equal(input.p_course,course);
     const items = photos.filter(p => p.lesson === input.p_lesson);
     if (!input.p_photo) return reply(items.map(p => ({n:p.n,width:p.width,height:p.height,...p.labels[lang]})));
     const photo = items.find(p => p.n === input.p_photo);assert(photo?.image,'Real primary photograph required');seenPhotos.add(input.p_lesson);
     return reply(photo.image);
    }
    assert.equal(endpoint,'ta-sja-pilot','Unexpected external write: '+endpoint);
    assert.equal(input.locale,lang);
    const {action,payload} = input, step = fixture.steps[index];
    if (recovery) await new Promise(resolve => setTimeout(resolve,450));
    if (action === 'state') return reply(step ? {...step.state,...(step.kind === 'capstone' ? {capstoneStatus:capstone} : {})} : {...fixture.steps.at(-1).afterState,examStatus:final === 'ready' ? null : final === 'first' || final === 'second' ? 'open' : final});
    if (action === 'lesson') {
     assert.equal(payload.lesson,step.number);assert.notEqual(step.kind,'checkpoint');
     return reply(step.kind === 'capstone' && capstone === 'revise' ? step.revisedTask : step.kind === 'capstone' && capstone === 'pending' ? step.pendingTask : step.task);
    }
    if (action === 'checkpoint') {assert.equal(payload.stage,step.stage);return reply(step.task);}
    if (action === 'submit_lesson') {
     assert.equal(step.kind,'lesson');assert.equal(payload.lesson,step.number);
     if (recovery && interrupted === 0) {
      assert.deepEqual(payload,step.payload);
      interrupted++;
      return route.abort('internetdisconnected');
     }
     assert.equal(payload.exercise,step.payload.exercise);assert.equal(payload.homework,step.payload.homework);
     if (step.wrong && payload.answer === step.wrong.payload.answer) {rejectedChoices++;return reply({error:step.wrong.reply.error},409);}
     assert.deepEqual(payload,step.payload);index++;submits++;
     return step.number===1 ? accepted('lesson',step.reply) : reply(step.reply);
    }
    if (action === 'submit_checkpoint') {
     assert.equal(step.kind,'checkpoint');assert.equal(payload.stage,step.stage);assert.equal(payload.answer,step.payload.answer);
     if (!step.task.stageQuestions.every(q => payload.stageAnswers[q.id] === step.payload.stageAnswers[q.id])) {
      assert(step.task.stageQuestions.every(q => payload.stageAnswers[q.id] && payload.stageAnswers[q.id] !== step.payload.stageAnswers[q.id]));stageFailures++;return reply(step.wrong.reply);
     }
     assert.deepEqual(payload,step.payload);index++;submits++;return accepted('stage-'+step.stage,step.reply);
    }
    if (action === 'submit_capstone') {
     assert.equal(step.kind,'capstone');assert.equal(payload.rows.length,7);assert.deepEqual(payload.rows,step.payload.rows);
     assert.deepEqual(payload.general,step.payload.general);assert.equal(payload.decision,'hold');
     const label='capstone-'+capstone;
     capstone = 'pending';submits++;return accepted(label,step.reply);
    }
    if (action === 'exam_start') {
     assert.equal(index,38);final = final === 'failed' ? 'second' : 'first';return reply(fixture.final[final].task);
    }
    if (action === 'exam_read') {
     assert.equal(index,38);
     return reply(final === 'first' || final === 'second' ? fixture.final[final].task : fixture.final[final === 'failed' ? 'first' : 'second'].read);
    }
    if (action === 'exam_submit') {
     const attempt = fixture.final[final];assert.equal(payload.attempt,attempt.task.attempt);assert.deepEqual(payload.answers,attempt.answers);
     final = final === 'first' ? 'failed' : 'passed';submits++;return accepted('exam-'+final,attempt.result);
    }
    throw Error('Unexpected SJA action '+action);
   } catch (error) {fatal=error;await route.abort();}
  });
  const page = await context.newPage();page.setDefaultTimeout(12000);
  const url = origin+'/norge-pilot?kurs='+course+'&lang='+lang;
  const button = label => page.getByRole('button',{name:label,exact:true});
  async function noErrors() {if(fatal)throw fatal;assert.equal(await page.getByRole('alert').count(),0);}
  async function reloadWithDraft() {await page.reload();await button(t.send).waitFor();if(fatal)throw fatal;}
  async function expectVisibleError() {
   const alert=page.getByRole('alert');
   await alert.waitFor();
   await page.waitForFunction(()=>{
    const rect=document.querySelector('[role="alert"]')?.getBoundingClientRect();
    return rect && rect.top>=0 && rect.bottom<=window.innerHeight
     && rect.left>=0 && rect.right<=window.innerWidth;
   });
   assert(await alert.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'Submission error is covered by another element');
  }
  async function recoverReceipt(label) {
   if(!lostReply)return;
   await expectVisibleError();
   assert.equal(lost.at(-1),label);
   const writes=submits;
   await button(t.refresh).click();
   await page.getByRole('alert').waitFor({state:'detached'});
   await page.waitForFunction(() => !Object.keys(sessionStorage).some(k=>k.startsWith('ta:norge-pilot:draft:')));
   assert.equal(submits,writes);
   if(fatal)throw fatal;
  }
  try {
   await page.goto(url);
   await page.getByRole('heading',{name:fixture.steps[0].task.lesson.title,exact:true}).waitFor();
   const consent = page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});if(await consent.isVisible())await consent.getByRole('button',{name:'Odrzuć',exact:true}).click();
   if(library){
    const nav={pl:['Następna lekcja','Poprzednia lekcja'],nb:['Neste leksjon','Forrige leksjon'],en:['Next lesson','Previous lesson']}[lang];
    const units=fixture.steps.filter(s=>s.kind!=='checkpoint');
    assert.equal(units.length,30);
    for(const step of units){
     const lesson=step.task.lesson;
     const unit=fixture.book.lessons.find(x=>x.n===step.number);
     assert.equal(unit.title,lesson.title);
     if(step.number===3)await button(nav[0]).click();
     else await page.goto(url+'&biblioteka=1&lekcja='+step.number);
     await page.getByRole('heading',{name:lesson.title,exact:true}).first().waitFor();
     for(const field of ['exercise','homework']){
      assert.equal(unit[field],lesson[field]);
      const prompt=page.getByText(lesson[field],{exact:true}).first();
      await prompt.waitFor();
      await prompt.scrollIntoViewIfNeeded();
      assert(await prompt.evaluate(el=>{
       const rect=el.getBoundingClientRect();
       return rect.left>=-1 && rect.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1;
      }),'Library assignment overflows at '+step.number);
      checkedPrompts++;
     }
     if(step.number===3){
      await page.screenshot({path:path.join(directory,'library-'+lang+'-'+width+'.png')});
      await button(nav[1]).click();
      await page.getByRole('heading',{name:units[1].task.lesson.title,exact:true}).first().waitFor();
     }
     await noErrors();
    }
    assert.equal(submits,0);assert.equal(checkedPrompts,60);
    reports.push({lang,width,checkedPrompts,libraryLessons:units.length,forwardBack:true,submits});
    return;
   }
   if (recovery) {
    const step=fixture.steps[0], {exercise,homework,answer}=step.payload;
    const first=page.getByRole('textbox',{name:t.exercise,exact:true});
    const second=page.getByRole('textbox',{name:t.homework,exact:true});
    const chosen=button(step.task.lesson.options[answer]);
    const focused=locator=>locator.evaluate(el=>document.activeElement===el);
    await first.focus();
    await page.keyboard.insertText(exercise);
    await page.keyboard.press('Tab');
    assert(await focused(second),'Tab did not reach homework');
    await page.keyboard.insertText(homework);
    for(let i=0;i<3 && !await focused(chosen);i++) await page.keyboard.press('Tab');
    assert(await focused(chosen),'Cannot reach lesson choice with Tab');
    await page.keyboard.press('Space');
    assert.equal(await chosen.getAttribute('aria-pressed'),'true');
    for(let i=0;i<4 && !await focused(button(t.send));i++) await page.keyboard.press('Tab');
    assert(await focused(button(t.send)),'Cannot reach submit with Tab');
    await page.keyboard.press('Enter');
    await expectVisibleError();
    await page.screenshot({path:path.join(directory,'recovery-'+lang+'-'+width+'.png')});
    assert.equal(interrupted,1);assert.equal(index,0);
    await reloadWithDraft();
    assert.equal(await first.inputValue(),exercise);
    assert.equal(await second.inputValue(),homework);
    assert.equal(await chosen.getAttribute('aria-pressed'),'true');
    await button(t.send).press('Enter');
    await page.getByRole('heading',{name:fixture.steps[1].task.lesson.title,exact:true}).waitFor();
    await noErrors();assert.equal(index,1);assert.equal(submits,1);
    reports.push({lang,width,interrupted,submits,keyboard:true,delayMs:450,realGradedWrites:0});
    return;
   }
   for (const step of fixture.steps) {
    if (fatal) throw fatal;
    if (step.kind === 'lesson') {
     await page.getByRole('heading',{name:step.task.lesson.title,exact:true}).waitFor();
     const scenarioText = step.task.lesson.scenario;
     assert(scenarioText?.trim(), 'Missing lesson scenario');
     for (const paragraph of scenarioText.trim().split(/\n\s*\n/)) {
      const content = page.getByTestId('lesson-reading').getByText(paragraph.trim(),{exact:true});
      assert(await content.first().isVisible(), 'Incomplete lesson scenario');
     }
     checkedScenarios++;
     for (const prompt of [step.task.lesson.exercise, step.task.lesson.homework]) {
      assert(prompt?.trim(), 'Missing assignment text');
      assert(await page.getByText(prompt,{exact:true}).first().isVisible(), 'Incomplete assignment text');
      checkedPrompts++;
     }
     await page.getByRole('textbox',{name:t.exercise,exact:true}).fill(step.payload.exercise);
     await page.getByRole('textbox',{name:t.homework,exact:true}).fill(step.payload.homework);
     if (step.task.lesson.options?.length) {
      for (const label of step.task.lesson.options) {
       const option = button(label);
       assert(await option.isVisible(), 'Missing lesson option');
       assert.equal(await option.getAttribute('aria-pressed'),'false','Unexpected preselected answer');
       assert(await option.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.left >= -1 && rect.right <= window.innerWidth + 1 && rect.height >= 44
         && el.scrollWidth <= el.clientWidth + 1;
       }), 'Option outside viewport, clipped or too short');
      }
      if (step.wrong) {
       await button(step.task.lesson.options[step.wrong.payload.answer]).click();await button(t.send).click();
       await expectVisibleError();
       assert.equal(await page.getByRole('textbox',{name:t.exercise,exact:true}).inputValue(),step.payload.exercise);
      }
      await button(step.task.lesson.options[step.payload.answer]).click();
     } else await page.getByRole('textbox',{name:t.answer,exact:true}).fill(step.payload.answer);
     if (step.task.lesson.options?.length || [2,5].includes(step.number)) {
      await reloadWithDraft();assert.equal(await page.getByRole('textbox',{name:t.exercise,exact:true}).inputValue(),step.payload.exercise);
      assert.equal(await page.getByRole('textbox',{name:t.homework,exact:true}).inputValue(),step.payload.homework);
      if (step.task.lesson.options?.length) {
       const chosen = button(step.task.lesson.options[step.payload.answer]);
       assert.equal(await chosen.getAttribute('aria-pressed'),'true','Saved choice missing after reload');
       restoredChoices++;
      } else assert.equal(await page.getByRole('textbox',{name:t.answer,exact:true}).inputValue(),step.payload.answer);
     }
     await button(t.send).click();
     if(step.number===1)await recoverReceipt('lesson');
     // A lost acknowledgement cannot supply the explanation from its response.
     if (!lostReply || step.number!==1) {
      const hint = step.reply.selfCheckFeedback;
      assert(hint?.trim(), 'Missing explanation in lesson response');
      const explanation = page.getByText(hint,{exact:true}).first();
      await explanation.waitFor({state:'visible'});
      assert(await explanation.evaluate(el => {
       const r = el.getBoundingClientRect();
       return r.left>=-1 && r.right<=window.innerWidth+1 &&
        el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1;
      }), 'Clipped lesson explanation');
      checkedFeedback++;
     }
    } else if (step.kind === 'checkpoint') {
     await button(t.stage).waitFor();assert(await button(t.stage).isDisabled());
     await page.getByRole('textbox',{name:t.answer,exact:true}).fill(step.payload.answer);
     for (const question of step.task.stageQuestions) await button(question.options.find(o=>o.id!==step.payload.stageAnswers[question.id]).text).click();
     await button(t.stage).click();await page.getByText(step.wrong.reply.stageResult.feedback[0].why,{exact:true}).waitFor();
     assert.equal(index,step.position-1,'Wrong stage answers cannot advance');
     for (const question of step.task.stageQuestions) await button(question.options.find(o=>o.id===step.payload.stageAnswers[question.id]).text).click();
     await page.reload();await button(t.stage).waitFor();assert.equal(await page.getByRole('textbox',{name:t.answer,exact:true}).inputValue(),step.payload.answer);
     assert(!(await button(t.stage).isDisabled()),'Stage choices and reasoning must survive reload');
     await button(t.stage).click();
     await recoverReceipt('stage-'+step.stage);
    } else {
     await button(t.send).waitFor();
     for (let i=0;i<plan.length;i++) await page.getByRole('textbox',{name:t.plan[i],exact:true}).fill(step.payload.general[plan[i]]);
     for (let i=0;i<2;i++) await button(t.add).click();
     for (let row=0;row<7;row++) for (let k=0;k<risk.length;k++) await page.getByRole('textbox',{name:t.row[k],exact:true}).nth(row).fill(step.payload.rows[row][risk[k]]);
     await button(t.hold).click();await reloadWithDraft();
     for (let k=0;k<risk.length;k++) assert.equal(await page.getByRole('textbox',{name:t.row[k],exact:true}).nth(6).inputValue(),step.payload.rows[6][risk[k]]);
     await button(t.send).click();await recoverReceipt('capstone-open');
     await page.getByText(t.pending,{exact:false}).waitFor();assert.equal(index,step.position-1);
     // A synthetic reviewer return is delivered through the same service contract, never a real acceptance.
     capstone='revise';await button(t.refresh).click();await button(t.send).waitFor();
     await page.reload();await button(t.send).waitFor();
     for (let i=0;i<plan.length;i++) assert.equal(await page.getByRole('textbox',{name:t.plan[i],exact:true}).inputValue(),step.payload.general[plan[i]]);
     for (let row=0;row<7;row++) for (let k=0;k<risk.length;k++) assert.equal(await page.getByRole('textbox',{name:t.row[k],exact:true}).nth(row).inputValue(),step.payload.rows[row][risk[k]]);
     // A fresh change is required before resubmission; the saved fields remain intact.
     const scope=page.getByRole('textbox',{name:t.plan[0],exact:true});await scope.fill(step.payload.general.scope+' ');await scope.fill(step.payload.general.scope);
     await button(t.send).click();await recoverReceipt('capstone-revise');
     await page.getByText(t.pending,{exact:false}).waitFor();
     index++;await button(t.refresh).click();
    }
    if (step.position<38) {
     const next=fixture.steps[step.position];
     if(next.kind==='lesson')await page.getByRole('heading',{name:next.task.lesson.title,exact:true}).waitFor();
     else await button(next.kind==='checkpoint'?t.stage:t.send).waitFor();
    }
   }
   await button(t.start).waitFor();assert.equal(index,38);
   for (const name of ['first','second']) {
    const attempt=fixture.final[name];await button(t.start).click();
    const finish=button(t.finish);await finish.waitFor();assert(await finish.isDisabled());
    for(const question of attempt.task.questions)await button(question.options.find(o=>o.id===attempt.answers[question.id]).text).click();
    await page.reload();await finish.waitFor();assert(!(await finish.isDisabled()),'Exam draw and choices survive reload');
    await finish.click();await recoverReceipt(name==='first'?'exam-failed':'exam-passed');
    await button(name==='first'?t.start:t.pdf).waitFor();
    await page.reload();await button(name==='first'?t.start:t.pdf).waitFor();
   }
   const downloading=page.waitForEvent('download');await button(t.pdf).click();const download=await downloading;
   const output=path.join(directory,'result-'+lang+'-'+width+'.pdf');await download.saveAs(output);
   const pdf=fs.readFileSync(output);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert(pdf.length>4000);assert.equal(pdfReads,1);
   await noErrors();assert.equal(index,38);assert.equal(seenPhotos.size,30);assert.equal(stageFailures,8);
   await page.screenshot({path:path.join(directory,'completed-'+lang+'-'+width+'.png'),fullPage:true});
   const report={lang,width,lessons:30,stages:8,stageFailures,rejectedChoices,submits,retainedCapstoneRows:7,pdfBytes:pdf.length,actualPrimaryPhotographs:seenPhotos.size,realGradedWrites:0};
   assert.equal(checkedPrompts,58);
   assert.equal(restoredChoices,24);
   assert.equal(checkedScenarios,29);
   assert.equal(checkedFeedback,lostReply?28:29);
   Object.assign(report,{checkedPrompts,restoredChoices,checkedScenarios,checkedFeedback});
   if(lostReply){
    assert.equal(lost.length,13);
    assert.equal(submits,41);
    report.recoveredAfterCommit=lost;
   }
   reports.push(report);console.log(JSON.stringify(report));
  } catch(error) {
   await page.screenshot({path:path.join(directory,'failure-'+lang+'-'+width+'.png'),fullPage:true}).catch(()=>{});
   console.error(JSON.stringify({lang,width,index,capstone,final,fatal:fatal?.message}));
   throw fatal||error;
  } finally {await context.close();}
 }
 const widths=process.env.SJA_PATH_WIDTHS?process.env.SJA_PATH_WIDTHS.split(',').map(Number):[390,1365];
 const languages=process.env.SJA_PATH_LANGS?process.env.SJA_PATH_LANGS.split(','):['pl','nb','en'];
 await Promise.all(widths.flatMap(width=>languages.map(lang=>scenario(width,lang))));
 const out=library?'library-results.json':recovery?'recovery-results.json':lostReply?'lost-reply-results.json':'browser-results.json';
 fs.writeFileSync(path.join(directory,out),JSON.stringify({evidence:'Linux Chromium; simulated widths; live RPC fixtures with synthetic rolled-back grades; no human acceptance or learning measurement',reports},null,2));
} finally {await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
