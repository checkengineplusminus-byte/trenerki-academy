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
const widths=(process.env.NORWAY_PHOTO_WIDTHS??'390,1365').split(',').map(Number);
const langs=(process.env.NORWAY_PHOTO_LANGS??'pl,nb,en').split(',');
assert(widths.every(n=>Number.isInteger(n)&&n>=320&&n<=3840)&&new Set(widths).size===widths.length);
assert(langs.every(n=>['pl','nb','en'].includes(n))&&new Set(langs).size===langs.length);
assert.equal(new Set(selected).size,selected.length);
let screenshots=0, reloads=0, keyboardChecks=0;
const screenRoot=path.join(fixtureRoot,'screens');
const server=createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,origin).pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
await new Promise(resolve=>server.listen(Number(new URL(origin).port),'127.0.0.1',resolve));
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});let checked=0,attempts=0,written=0;const responses=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'responses.json')));const photos=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'photos.json')));assert.equal(photos.length,20);assert.deepEqual(photos.map(p=>p.n),Array.from({length:20},(_,i)=>i+1));fs.mkdirSync(screenRoot,{recursive:true});
// Optional private snapshots exercise a real edit between saving and reopening.
// Only enable this for manually verified, equivalent tasks.
const priorFile=process.env.NORWAY_PHOTO_PREVIOUS;
const prior=priorFile?JSON.parse(fs.readFileSync(priorFile)):null;
if(prior)assert.equal(prior.length,photos.length);
try{for(const width of widths)for(const lang of langs){
 const revisions=photos.map(p=>p.labels[lang].check);
 if(prior)for(const p of photos.filter(p=>!selected.length||selected.includes(p.n))){
  const old=prior[p.n-1];
  assert.equal(old.n,p.n);
  assert.equal(old.webp,p.sha);
  p.labels[lang].check=old.before[lang].check;
 }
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
 const page=await context.newPage();page.setDefaultTimeout(30000);

 const labels={pl:{pick:'Wybierz zdjęcie',submit:'Sprawdź odpowiedź',again:'Spróbuj ponownie',wrong:'Sprawdź tok rozumowania.',right:'Poprawna odpowiedź.'},nb:{pick:'Velg bilde',submit:'Sjekk svaret',again:'Prøv igjen',wrong:'Se gjennom resonnementet.',right:'Riktig svar.'},en:{pick:'Choose a photo',submit:'Check answer',again:'Try again',wrong:'Review your reasoning.',right:'Correct answer.'}}[lang];
 async function pick(p){await page.getByRole('button',{name:labels.pick,exact:true}).click();await page.getByRole('button',{name:p.n+'. '+p.labels[lang].title,exact:true}).click();await page.getByRole('img',{name:p.labels[lang].alt,exact:true}).waitFor();}
 await page.goto(origin+'/norge-pilot?kurs='+course+'&lang='+lang+'&lekcja='+lesson+'&biblioteka=1');
 const reject=page.getByRole('button',{name:'Odrzuć',exact:true});
 await reject.click({timeout:2000}).catch(()=>{});
 // Three passes catch cross-photo state leaks as well as loss after a reload.
 const items=photos.filter(p=>!selected.length||selected.includes(p.n));
 const media=page.getByTestId('lesson-media');
 const words={pl:{write:'Twoja odpowiedź pisemna',compare:'Porównaj odpowiedź z przykładem',hide:'Ukryj odpowiedź'},nb:{write:'Ditt skriftlige svar',compare:'Sammenlign med eksempelsvaret',hide:'Skjul svaret'},en:{write:'Your written answer',compare:'Compare with the model answer',hide:'Hide answer'}}[lang];
 const next={pl:'Następne zdjęcie',nb:'Neste bilde',en:'Next photo'}[lang];
 const prev={pl:'Poprzednie zdjęcie',nb:'Forrige bilde',en:'Previous photo'}[lang];
 for(const phase of [0,1,2]){
  if(prior&&phase===1)for(const p of photos)p.labels[lang].check=revisions[p.n-1];
  if(phase){await page.reload();reloads++;}
  let previous;
  for(const p of phase===1?[...items].reverse():items){
   const check=p.labels[lang].check;
   if(previous&&Math.abs(p.n-previous)===1){
    await media.getByRole('button',{name:p.n>previous?next:prev,exact:true}).click();
    await media.getByRole('img',{name:p.labels[lang].alt,exact:true}).waitFor();
   }else await pick(p);
   previous=p.n;
   if(!phase){
    const frame=page.getByTestId('lesson-photo-frame');
    await frame.scrollIntoViewIfNeeded();
    const box=await frame.boundingBox();
    assert(Math.abs(box.width/box.height-p.width/p.height)<0.04);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    checked++;
    if(lang==='pl'&&p.n>=firstNew){
     await frame.locator('img').evaluate(el=>el.decode());
     await frame.screenshot({path:path.join(screenRoot,width+'-'+p.n+'.png')});screenshots++;
    }
   }
   if(p.n<firstNew)continue;
   if('answer' in check){
    const input=media.getByRole('textbox',{name:words.write,exact:true});
    const compare=media.getByRole('button',{name:words.compare,exact:true});
    if(!phase){
     assert(await compare.isDisabled());
     const draft=responses[lang][p.n];
     assert(draft?.trim());
     await input.scrollIntoViewIfNeeded();
     await input.click();
     await input.evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     assert(await input.isEditable());
     assert(await input.evaluate(el=>el===document.activeElement));
     // A focused textarea can still miss the first key. Check before sending
     // spaces, which may otherwise page the exercise out of view.
     const [first,...rest]=Array.from(draft);
     const where=`lesson ${lesson}, photo ${p.n}, ${lang}, ${width}px, Chromium ${browser.version()}`;
     await input.pressSequentially(first);
     assert.equal(await input.inputValue(),first,'First character missing: '+where);
     await input.pressSequentially(rest.join(''),{delay:15});
     assert.equal(await input.inputValue(),draft,'Draft mismatch: '+where);
     assert(await input.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el===document.activeElement && r.bottom>0 && r.top<innerHeight;
     }),'Focus or viewport lost while typing: '+where);
     keyboardChecks++;
     await compare.click({trial:true});
     continue;
    }
    await input.waitFor();
    assert.equal(await input.inputValue(),responses[lang][p.n]);
    if(phase===1)await compare.click();
    await media.getByText(check.answer,{exact:true}).waitFor();
    if(check.why&&check.why!==check.answer)await media.getByText(check.why,{exact:true}).waitFor();
    if(phase===2){
     await media.getByRole('button',{name:words.hide,exact:true}).click();
     await media.getByText(check.answer,{exact:true}).waitFor({state:'hidden'});written++;
    }
   }else{
    const card=media.getByTestId('learning-activity-'+check.q);
    const feedback=async right=>{
     await card.getByText(right?labels.right:labels.wrong,{exact:true}).waitFor();
     await card.getByText(check.why,{exact:true}).waitFor();
    };
    if(phase){
     await feedback(phase===2);
     await card.getByRole('button',{name:labels.again,exact:true}).click();
    }
    if(phase<2){
     await card.getByRole('radio',{name:phase?check.yes:check.no,exact:true}).click();
     await card.getByRole('button',{name:labels.submit,exact:true}).click();
     await feedback(phase===1);attempts++;
    }
   }
  }
 }
 assert.equal(writes,0);await context.close();
}}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
const count=widths.length*langs.length;
const tested=photos.filter(p=>(!selected.length||selected.includes(p.n))&&p.n>=firstNew);
assert.equal(checked,(selected.length||photos.length)*count);
assert.equal(written+attempts/2,tested.length*count);
assert.equal(keyboardChecks,written);
assert.equal(screenshots,langs.includes('pl')?tested.length*widths.length:0);
console.log(JSON.stringify({chromium:browser.version(),revisionTransition:!!prior,keyboardChecks,imageCases:checked,choiceAttempts:attempts,restoredChoiceResults:attempts,writtenCases:written,restoredDrafts:written,restoredExamples:written,reloads,widths,langs,screenshots,source:'Reader with private fixtures and isolated transport. Gallery state checked across two full page reloads per language and viewport. Protected RPCs tested separately.'}));
