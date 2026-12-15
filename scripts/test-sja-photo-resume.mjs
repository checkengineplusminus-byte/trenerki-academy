import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
// Private fixtures must be kept outside the repository. This test never writes graded work.
const fixture=process.env.NORWAY_PHOTO_FIXTURE_DIR;
assert(fixture,'Set NORWAY_PHOTO_FIXTURE_DIR to private book-*.json, before.json and photos.json');
assert(process.env.NORWAY_TEST_EXPORT_DIR,'Set NORWAY_TEST_EXPORT_DIR to the current web export');
const fixtureRoot=path.resolve(fixture),root=path.resolve(process.env.NORWAY_TEST_EXPORT_DIR);
const course='no-sja-risikovurdering';
assert.match(course, /^no-[a-z0-9-]+$/);
const lesson=Number(process.env.NORWAY_PHOTO_LESSON||1);
assert(Number.isInteger(lesson)&&lesson>=1&&lesson<=30);

const selected=(process.env.NORWAY_PHOTO_SELECTED||'1,3,7,11').split(',').map(Number);
assert(selected.length&&selected.every(n=>Number.isInteger(n)&&n>=1&&n<=20));
const last=selected.at(-1);
// For a second rewrite, exercise the complete local history with three
// actual versions of each selected prompt. Never seed real user storage.
const threeVersions=process.env.SJA_PHOTO_THREE_VERSIONS==='1';
assert(last>1&&last<20,'Finish with a middle photo for the arrow checks');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8796').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const widths=(process.env.NORWAY_PHOTO_WIDTHS??'320,1365').split(',').map(Number);
const langs=(process.env.NORWAY_PHOTO_LANGS??'pl,nb,en').split(',');
assert(widths.every(n=>Number.isInteger(n)&&n>=320&&n<=3840)&&new Set(widths).size===widths.length);
assert(langs.every(n=>['pl','nb','en'].includes(n))&&new Set(langs).size===langs.length);
assert.equal(new Set(selected).size,selected.length);
let verified=0;

const server=createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,origin).pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
await new Promise(resolve=>server.listen(Number(new URL(origin).port),'127.0.0.1',resolve));
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});const read=name=>JSON.parse(fs.readFileSync(path.join(fixtureRoot,name)));
try{for(const width of widths)for(const lang of langs){
 let photos=read('before.json');
 const book=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'book-'+lang+'.json')));
 const actor={id:'00000000-0000-4000-a000-000000004711',email:'preview@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let writes=0;
 await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user:{...user,id:localStorage.getItem('qa-user')||user.id},access_token:'local',refresh_token:'local',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600})),actor);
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

 const media=page.getByTestId('lesson-media');
 const base=page.url();
 const openOld={pl:'Twoje odpowiedzi na wcześniejsze wersje pytania',nb:'Svarene dine på tidligere versjoner av spørsmålet',en:'Your answers to earlier versions of this question'}[lang];
 const show=p=>media.getByRole('img',{name:p.labels[lang].alt,exact:true}).waitFor({timeout:8000});
 const old=photos;
 const earliest=threeVersions?read('earliest.json'):null;
 const choose=async(check,key)=>{
  const card=media.getByTestId('learning-activity-'+check.q);
  await card.getByRole('radio',{name:check[key],exact:true}).click();
  await card.getByRole('button',{name:labels.submit,exact:true}).click();
  await card.getByText(check.why,{exact:true}).waitFor();
 };
 const key=width<600?'no':'yes';
 const earlierKey=key==='yes'?'no':'yes';
 if(earliest){
  photos=earliest;
  await page.reload();
  for(const n of selected){
   const first=photos[n-1];
   assert.equal(first.n,n);
   assert.notEqual(first.labels[lang].check.q,old[n-1].labels[lang].check.q);
   await pick(first);
   await choose(first.labels[lang].check,earlierKey);
  }
  photos=old;
  await page.reload();
  await show(old[last-1]);
 }
 async function checkHistory(n){
  const previous=old[n-1].labels[lang].check;
  const entry=check=>media.getByText(check.q,{exact:true}).locator('..');
  await entry(previous).getByText(previous[key],{exact:true}).waitFor();
  if(earliest){
   const first=earliest[n-1].labels[lang].check;
   assert.notEqual(first.q,photos[n-1].labels[lang].check.q);
   await entry(first).getByText(first[earlierKey],{exact:true}).waitFor();
  }
 }
 for(const n of selected){
  await pick(old[n-1]);
  await choose(old[n-1].labels[lang].check,key);
 }
 photos=read('photos.json');
 await page.reload();
 await show(photos[last-1]); // No picker or manual selection after reload.
 const history=media.getByRole('button',{name:openOld,exact:false});
 for(const n of selected){
  const p=photos[n-1],prev=old[n-1].labels[lang].check,now=p.labels[lang].check;
  assert.notEqual(prev.q,now.q);
  await pick(p);
  await history.click();
  await checkHistory(n);
  assert.equal(await media.getByRole('radio',{checked:true}).count(),0);
  await history.click();
  await choose(now,'yes');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await page.reload();
 await show(photos[last-1]);
 for(const n of selected){
  const p=photos[n-1];
  await pick(p);
  await media.getByText(p.labels[lang].check.why,{exact:true}).waitFor();
  await history.click();
  await checkHistory(n);
  verified++;
 }
 await page.goto(base+'&foto=1');
 await show(photos[0]);
 await page.goto(base);
 await show(photos[last-1]);
 await media.getByRole('button',{name:{pl:'Następne zdjęcie',nb:'Neste bilde',en:'Next photo'}[lang],exact:true}).click();
 await show(photos[last]);
 await page.reload();
 await show(photos[last]);
 await media.getByRole('button',{name:{pl:'Poprzednie zdjęcie',nb:'Forrige bilde',en:'Previous photo'}[lang],exact:true}).click();
 await page.reload();
 await show(photos[last-1]);
 actor.id='00000000-0000-4000-a000-000000004712';
 await page.evaluate(id=>localStorage.setItem('qa-user',id),actor.id);
 await page.reload();
 await show(photos[0]);
 await pick(photos[last-1]);
 await media.getByRole('radio').first().waitFor();
 assert.equal(await history.count(),0);
 assert.equal(await media.getByRole('radio',{checked:true}).count(),0);
 assert.equal(writes,0);
 await context.close();
}}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
assert.equal(verified,selected.length*widths.length*langs.length);
console.log(JSON.stringify({verified,widths,langs,versions:threeVersions?3:2,chromium:browser.version()}));
