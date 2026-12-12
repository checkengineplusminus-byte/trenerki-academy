// Local-only service transport. An optional private fixture directory is never committed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const origin=new URL(process.argv[2]||'http://127.0.0.1:8798').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const fixture=process.argv[3];
let server;
if(process.env.NORWAY_TEST_EXPORT_DIR){
 const root=path.resolve(process.env.NORWAY_TEST_EXPORT_DIR);
 server=createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,origin).pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });await new Promise(resolve=>server.listen(Number(new URL(origin).port),'127.0.0.1',resolve));
}
const copy={pl:{lesson:'Lekcja',practice:'Test treningowy działu',mock:'Egzamin próbny',submit:'Sprawdź odpowiedzi',again:'Powtórz test',next:'Następna lekcja',back:'Cofnij do lekcji',score:'Wynik części wyboru'},nb:{lesson:'Leksjon',practice:'Øvingstest for trinn',mock:'Prøveeksamen',submit:'Se resultatet',again:'Prøv på nytt',next:'Neste leksjon',back:'Tilbake til leksjonen',score:'Resultat for flervalg'},en:{lesson:'Lesson',practice:'Practice test for stage',mock:'Mock exam',submit:'Check answers',again:'Try again',next:'Next lesson',back:'Back to the lesson',score:'Multiple-choice score'}};
const synthetic={title:'Quiz resume fixture',stages:Array.from({length:8},(_,i)=>'Stage '+(i+1)),lessons:Array.from({length:30},(_,i)=>({n:i+1,stage:[1,4,7,10,12,16,20,26].filter(n=>n<=i+1).length,title:'Fixture '+(i+1),body:'Reading\nFixture reading.',goal:'Fixture goal',exercise:'Fixture exercise',homework:'Fixture homework',photoCount:0,checks:[{q:'Choice '+(i+1),yes:'Observed '+(i+1),no:'Assumed '+(i+1),why:'Choice explanation '+(i+1)}],selfCheck:{q:'Written '+(i+1),answer:'Model '+(i+1),why:'Reason '+(i+1)}}))};
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
let stages=0,mocks=0;
try{for(const width of [390,1365])for(const [lang,t]of Object.entries(copy)){
 const actor={id:'00000000-0000-4000-a000-000000004601',email:'quiz-resume@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
 const raw=fixture?JSON.parse(fs.readFileSync(path.join(fixture,'book-'+lang+'.json'),'utf8')):synthetic;
 const book={...raw,lessons:raw.lessons.map(l=>({...l,photoCount:0}))};
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
 await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user,access_token:'local-test',refresh_token:'local-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'})),actor);
 let writes=0;
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===origin){if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});return route.continue();}
  if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'},reply=json=>route.fulfill({json,headers});
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  const endpoint=url.pathname.split('/').at(-1);
  if(endpoint==='user')return reply(actor);if(endpoint==='ta-academy')return reply({is_admin:false});if(endpoint==='ta-sja-pilot')return reply({ok:false,error:'preview_only'});
  if(endpoint==='ta_no_course_library')return reply(book);
  if(endpoint==='ta_no_study'){
   const body=request.postDataJSON();
   if(body.p_action==='courses')return reply([{slug:'no-lift-teori',title:book.title}]);
   if(body.p_action==='read')return reply({kind:'lesson',number:1,stage:1,status:'open',revision:'fixture',material:{title:'Fixture assessed assignment',body:'Fixture assessed reading'}});
   writes++;throw Error('Practice attempted an assessed write');
  }return reply([]);
 });
 const page=await context.newPage();page.setDefaultTimeout(15000);
 await page.goto(origin+'/norge-pilot?kurs=no-lift-teori&lang='+lang+'&lekcja=1&biblioteka=1');
 await page.getByRole('heading',{name:book.lessons[0].title,exact:true}).waitFor();
 const consent=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});if(await consent.isVisible())await consent.getByRole('button',{name:'Odrzuć',exact:true}).click();
 const quiz=()=>page.getByTestId('norway-practice-quiz');
 async function snapshot(){return quiz().locator('[data-testid^="practice-question-"]').evaluateAll(rows=>rows.map(row=>({question:row.firstElementChild.textContent,options:[...row.querySelectorAll('button')].map(b=>b.textContent)})));}
 async function answerRows(lessons,partial=false,wrong=false){
  const choiceMap=new Map(lessons.flatMap(l=>l.checks.map(q=>[q.q,wrong?q.no:q.yes])));
  const rows=await quiz().locator('[data-testid^="practice-question-"]').all();let wrote=0,picked=0;
  for(const row of rows){const title=await row.locator(':scope > :first-child').innerText();const q=title.replace(/^\d+\.\s*/,''),choice=choiceMap.has(q)?[q,choiceMap.get(q)]:null;
   if(choice){if(!partial||!picked){await row.getByRole('button',{name:choice[1],exact:true}).click();picked++;}}
   else if(!partial||!wrote){await row.getByRole('textbox').fill('Independent reasoning for local interaction test.');wrote++;}
  }return {wrote,picked};
 }
 for(let stage=1;stage<=8;stage++){
  const units=book.lessons.filter(l=>l.stage===stage);
  // Earlier stages must have moved here without leaving the course.
  await page.getByRole('heading',{name:units[0].title,exact:true}).waitFor();
  await page.getByRole('button',{name:t.practice+' '+stage,exact:true}).click();await quiz().waitFor();
  const before=await snapshot();const partial=await answerRows(units,true);
  await page.reload();await quiz().waitFor();assert.deepEqual(await snapshot(),before,'Question and option order must survive reload');
  assert.equal((await quiz().getByRole('textbox').evaluateAll(elements=>elements.map(el=>el.value))).filter(Boolean).length,partial.wrote);
  if(partial.picked){const selected=await quiz().getByRole('button').evaluateAll(elements=>elements.filter(el=>getComputedStyle(el).backgroundColor==='rgb(32, 83, 70)').length);assert.equal(selected,partial.picked);}
  await answerRows(units);await quiz().getByRole('button',{name:t.submit,exact:true}).click();
  const choices=units.flatMap(l=>l.checks).length;
  if(stage<8){if(!choices)await quiz().getByRole('button',{name:t.next,exact:true}).click();await page.getByRole('heading',{name:book.lessons.find(l=>l.stage===stage+1).title,exact:true}).waitFor();assert(!new URL(page.url()).searchParams.has('trening'));}
  else{await quiz().getByRole('button',{name:t.again,exact:true}).waitFor();await page.reload();await quiz().getByRole('button',{name:t.again,exact:true}).waitFor();}
  assert.equal(writes,0);stages++;
 }
 await page.getByRole('button',{name:t.back,exact:true}).click();await page.getByRole('heading',{name:book.lessons.find(l=>l.stage===8).title,exact:true}).waitFor();
 await page.getByRole('button',{name:t.mock,exact:true}).first().click();await quiz().waitFor();
 const before=await snapshot();const partial=await answerRows(book.lessons,true);
 await page.reload();await quiz().waitFor();assert.deepEqual(await snapshot(),before);
 assert.equal((await quiz().getByRole('textbox').evaluateAll(elements=>elements.map(el=>el.value))).filter(Boolean).length,partial.wrote);
 await answerRows(book.lessons,false,true);await quiz().getByRole('button',{name:t.submit,exact:true}).click();await quiz().getByRole('button',{name:t.again,exact:true}).waitFor();
 await page.reload();await quiz().getByRole('button',{name:t.again,exact:true}).waitFor();await quiz().getByRole('button',{name:t.again,exact:true}).click();
 assert((await quiz().getByRole('textbox').evaluateAll(elements=>elements.map(el=>el.value))).every(value=>value===''));assert(await quiz().getByRole('button',{name:t.submit,exact:true}).isDisabled());
 await page.reload();await quiz().getByRole('button',{name:t.submit,exact:true}).waitFor();assert((await quiz().getByRole('textbox').evaluateAll(elements=>elements.map(el=>el.value))).every(value=>value===''));assert.equal(writes,0);mocks++;
 await context.close();console.log('Quiz resume '+lang+' '+width+'px: eight stage draws, partial answers, reload, automatic next stage, final-stage feedback, course mock, failed feedback and retry passed without assessed writes.');
 }}finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
assert.equal(stages,48);assert.equal(mocks,6);console.log(JSON.stringify({stagePaths:stages,mockPaths:mocks,environment:'Linux Chromium with simulated phone and desktop widths',material:fixture?'protected learner fixture':'synthetic'}));
