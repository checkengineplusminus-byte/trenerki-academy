import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
// Private course fixtures stay outside GitHub. This test intercepts every service call.
assert(process.env.NORWAY_LESSON_FIXTURE_DIR,'Set NORWAY_LESSON_FIXTURE_DIR to private book-*.json files');
assert(process.env.NORWAY_TEST_EXPORT_DIR,'Set NORWAY_TEST_EXPORT_DIR to the current web export');
const fixtureRoot=path.resolve(process.env.NORWAY_LESSON_FIXTURE_DIR);
const origin=new URL(process.argv[2]||'http://127.0.0.1:8796').origin,root=path.resolve(process.env.NORWAY_TEST_EXPORT_DIR);
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const server=createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,origin).pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
await new Promise(resolve=>server.listen(Number(new URL(origin).port),'127.0.0.1',resolve));
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});let checked=0;
try{for(const width of [390,1365])for(const lang of ['pl','nb','en']){
 const book=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'book-'+lang+'.json')));book.lessons=book.lessons.map(l=>({...l,photoCount:0}));
 const actor={id:'00000000-0000-4000-a000-000000004711',email:'preview@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let writes=0;
 await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user,access_token:'local',refresh_token:'local',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600})),actor);
 await context.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());if(url.origin===origin){if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});return route.continue();}if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'},reply=json=>route.fulfill({json,headers});if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});const name=url.pathname.split('/').at(-1);if(name==='user')return reply(actor);if(name==='ta-academy')return reply({is_admin:false});if(name==='ta-sja-pilot')return reply({ok:false,error:'preview_only'});if(name==='ta_no_course_library')return reply(book);if(name==='ta_no_study'){const b=request.postDataJSON();if(b.p_action==='courses')return reply([{slug:'no-lift-teori',title:book.title}]);if(b.p_action==='read')return reply({kind:'lesson',number:1,stage:1,status:'open',revision:'fixture',material:{title:'Fixture',body:'Fixture'}});writes++;throw Error('Graded write');}return reply([]);});
 const page=await context.newPage();page.setDefaultTimeout(15000);
 for(const n of [1]){
  const l=book.lessons.find(l=>l.n===n);await page.goto(origin+'/norge-pilot?kurs=no-lift-teori&lang='+lang+'&lekcja='+n+'&biblioteka=1');await page.getByRole('heading',{name:l.title,exact:true}).waitFor();
  for(const block of l.body.split('\n\n'))await page.getByRole('heading',{name:block.split('\n')[0],exact:true}).waitFor();
  await page.getByText(l.exercise,{exact:true}).waitFor();await page.getByText(l.homework,{exact:true}).waitFor();
  const a=l.activities.find(a=>a.id==='lift1-document-evidence-v2');
  assert.deepEqual(a.correct,['a']);
  const card=page.getByTestId('learning-activity-'+a.id);
  const labels={pl:{submit:'Sprawdź odpowiedź',again:'Spróbuj ponownie',wrong:'Sprawdź tok rozumowania.',right:'Poprawna odpowiedź.'},nb:{submit:'Sjekk svaret',again:'Prøv igjen',wrong:'Se gjennom resonnementet.',right:'Riktig svar.'},en:{submit:'Check answer',again:'Try again',wrong:'Review your reasoning.',right:'Correct answer.'}}[lang];
  assert(await card.getByRole('button',{name:labels.submit,exact:true}).isDisabled());
  for(const id of ['a','b','c']){
   await card.getByRole('radio',{name:a.options.find(o=>o.id===id).text,exact:true}).click();
   await card.getByRole('button',{name:labels.submit,exact:true}).click();
   await card.getByText(id==='a'?labels.right:labels.wrong,{exact:true}).waitFor();
   await card.getByText(a.explanation,{exact:true}).waitFor();
   await page.reload();await card.getByText(id==='a'?labels.right:labels.wrong,{exact:true}).waitFor();
   await card.getByRole('button',{name:labels.again,exact:true}).click();
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));assert.equal(writes,0);checked++;
 }await context.close();
}}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify({readingCases:checked,languages:3,lessons:1,widths:[390,1365],source:'private protected-book fixture in real reader; photos excluded',choiceAttempts:18,feedbackReloads:18,photos:'excluded from this text check'}));
