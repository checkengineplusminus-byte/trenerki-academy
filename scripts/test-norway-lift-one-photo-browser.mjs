import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
// Private fixtures must be kept outside the repository. This test never writes graded work.
const fixture=process.env.NORWAY_PHOTO_FIXTURE_DIR;
assert(fixture,'Set NORWAY_PHOTO_FIXTURE_DIR to private book-*.json, photos.json and synthetic responses.json');
assert(process.env.NORWAY_TEST_EXPORT_DIR,'Set NORWAY_TEST_EXPORT_DIR to the current web export');
const fixtureRoot=path.resolve(fixture),root=path.resolve(process.env.NORWAY_TEST_EXPORT_DIR);
const course=process.env.NORWAY_PHOTO_COURSE||'no-lift-teori';
assert.match(course, /^no-[a-z0-9-]+$/);
const lesson=Number(process.env.NORWAY_PHOTO_LESSON||1),firstNew=Number(process.env.NORWAY_PHOTO_FIRST_NEW||8);
assert(Number.isInteger(lesson)&&lesson>=1&&lesson<=30);assert(Number.isInteger(firstNew)&&firstNew>=1&&firstNew<=20);
const selected=(process.env.NORWAY_PHOTO_SELECTED||'').split(',').filter(Boolean).map(Number);assert(selected.every(n=>Number.isInteger(n)&&n>=1&&n<=20));
const origin=new URL(process.argv[2]||'http://127.0.0.1:8796').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const screenRoot=path.join(fixtureRoot,'screens');
const server=createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,origin).pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
await new Promise(resolve=>server.listen(Number(new URL(origin).port),'127.0.0.1',resolve));
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});let checked=0,attempts=0,written=0;const responses=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'responses.json')));const photos=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'photos.json')));assert.equal(photos.length,20);assert.deepEqual(photos.map(p=>p.n),Array.from({length:20},(_,i)=>i+1));fs.mkdirSync(screenRoot,{recursive:true});
try{for(const width of [390,1365])for(const lang of ['pl','nb','en']){
 const book=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'book-'+lang+'.json')));
 const actor={id:'00000000-0000-4000-a000-000000004711',email:'preview@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let writes=0;
 await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user,access_token:'local',refresh_token:'local',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600})),actor);
 await context.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());if(url.origin===origin){if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});return route.continue();}if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'},reply=json=>route.fulfill({json,headers});if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});const name=url.pathname.split('/').at(-1);if(name==='user')return reply(actor);if(name==='ta-academy')return reply({is_admin:false});
  if(name==='ta-sja-pilot'){
   if(course!=='no-sja-risikovurdering')return reply({ok:false,error:'preview_only'});
   // Only simulate the two read calls needed to enter the private SJA library.
   const b=request.postDataJSON(),unit=book.lessons.find(x=>x.n===lesson);
   assert.equal(b.locale,lang);
   assert(unit&&unit.stage>=1&&unit.stage<=8);
   if(b.action==='state')return reply({ok:true,nextLesson:lesson,passedStage:unit.stage-1});
   if(b.action==='lesson'&&b.payload?.lesson===lesson)return reply({ok:true,lesson:{...unit,number:lesson,submissionStatus:'open'}});
   writes++;throw Error('Unexpected SJA action');
  }
  if(name==='ta_no_library_photos'||name==='ta_no_lesson_photos'){const b=request.postDataJSON();if(b.p_lesson!==lesson)return reply(b.p_photo?null:[]);if(b.p_photo)return reply(photos.find(p=>p.n===b.p_photo).image);return reply(photos.map(p=>({n:p.n,width:p.width,height:p.height,...p.labels[lang]})));}if(name==='ta_no_course_library')return reply(book);if(name==='ta_no_study'){const b=request.postDataJSON();if(b.p_action==='courses')return reply(course==='no-sja-risikovurdering'?[]:[{slug:course,title:book.title}]);if(b.p_action==='read')return reply({kind:'lesson',number:1,stage:1,status:'open',revision:'fixture',material:{title:'Fixture',body:'Fixture'}});writes++;throw Error('Graded write');}return reply([]);});
 const page=await context.newPage();page.setDefaultTimeout(15000);

 const labels={pl:{pick:'Wybierz zdjęcie',submit:'Sprawdź odpowiedź',again:'Spróbuj ponownie',wrong:'Sprawdź tok rozumowania.',right:'Poprawna odpowiedź.'},nb:{pick:'Velg bilde',submit:'Sjekk svaret',again:'Prøv igjen',wrong:'Se gjennom resonnementet.',right:'Riktig svar.'},en:{pick:'Choose a photo',submit:'Check answer',again:'Try again',wrong:'Review your reasoning.',right:'Correct answer.'}}[lang];
 async function pick(p){await page.getByRole('button',{name:labels.pick,exact:true}).click();await page.getByRole('button',{name:p.n+'. '+p.labels[lang].title,exact:true}).click();await page.getByRole('img',{name:p.labels[lang].alt,exact:true}).waitFor();}
 await page.goto(origin+'/norge-pilot?kurs='+course+'&lang='+lang+'&lekcja='+lesson+'&biblioteka=1');
 const reject=page.getByRole('button',{name:'Odrzuć',exact:true});
 await reject.click({timeout:2000}).catch(()=>{});
 for(const p of photos.filter(p=>!selected.length||selected.includes(p.n))){await pick(p);const frame=page.getByTestId('lesson-photo-frame');await frame.scrollIntoViewIfNeeded();const box=await frame.boundingBox();assert(Math.abs(box.width/box.height-p.width/p.height)<0.04);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checked++;
 if(p.n<firstNew)continue;
 if(lang==='pl')await frame.screenshot({path:path.join(screenRoot,width+'-'+p.n+'.png')});
 const check=p.labels[lang].check;
 if('answer' in check){
 const words={pl:{write:'Twoja odpowiedź pisemna',compare:'Porównaj odpowiedź z przykładem',hide:'Ukryj odpowiedź'},nb:{write:'Ditt skriftlige svar',compare:'Sammenlign med eksempelsvaret',hide:'Skjul svaret'},en:{write:'Your written answer',compare:'Compare with the model answer',hide:'Hide answer'}}[lang];
 const input=page.getByTestId('lesson-media').getByRole('textbox',{name:words.write,exact:true});const compare=page.getByTestId('lesson-media').getByRole('button',{name:words.compare,exact:true});
 assert(await compare.isDisabled());await input.fill(responses[lang][p.n]);await page.reload();await pick(p);assert.equal(await input.inputValue(),responses[lang][p.n]);
 await compare.click();await page.getByText(check.answer,{exact:true}).waitFor();await page.reload();await pick(p);assert.equal(await input.inputValue(),responses[lang][p.n]);await page.getByText(check.answer,{exact:true}).waitFor();await page.getByTestId('lesson-media').getByRole('button',{name:words.hide,exact:true}).click();assert.equal(await page.getByText(check.answer,{exact:true}).count(),0);written++;continue;
 }
 const card=page.getByTestId('learning-activity-'+check.q);
 for(const choice of ['no','yes']){await card.getByRole('radio',{name:check[choice],exact:true}).click();await card.getByRole('button',{name:labels.submit,exact:true}).click();await card.getByText(choice==='yes'?labels.right:labels.wrong,{exact:true}).waitFor();await card.getByText(check.why,{exact:true}).waitFor();await page.reload();await pick(p);await card.getByText(choice==='yes'?labels.right:labels.wrong,{exact:true}).waitFor();await card.getByText(check.why,{exact:true}).waitFor();await card.getByRole('button',{name:labels.again,exact:true}).click();attempts++;}
 }
 assert.equal(writes,0);await context.close();
}}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify({imageCases:checked,choiceAttempts:attempts,feedbackReloads:attempts,writtenCases:written,writtenDraftReloads:written,writtenFeedbackReloads:written,widths:[390,1365],languages:3,screenshots:photos.filter(p=>p.n>=firstNew&&(!selected.length||selected.includes(p.n))).length*2,source:'private fixture transported to the real reader; verify protected metadata and file hashes separately'}));
