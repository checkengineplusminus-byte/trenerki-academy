// Render the real exam screens with isolated local service responses.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';

const origin=new URL(process.argv[2]||'http://127.0.0.1:8787').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const courses=['no-sja-risikovurdering','no-verneombud-40','no-hms-for-ledere','no-fallsikring-teori','no-lift-teori','no-stillas-stiger-bruker','no-grunnleggende-hms','no-internkontroll'];
const actor={id:'00000000-0000-4000-a000-000000000392',email:'exam-browser@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const questions=Array.from({length:16},(_,i)=>({id:'case-'+i,question:'Sytuacja testowa '+(i+1),stage:Math.floor(i/2)+1,options:[{id:'a',text:'Sprawdzam warunki '+(i+1)},{id:'b',text:'Pomijam sprawdzenie '+(i+1)}]}));
const language={
 pl:{title:'Egzamin końcowy',start:'Rozpocznij podejście',finish:'Zakończ egzamin końcowy',review:'Pokaż omówienie odpowiedzi',record:'Pobierz potwierdzenie wyniku (PDF)',passed:'Egzamin zdany. Wynik części teoretycznej został zapisany.',failed:'Egzamin niezdany. Przejrzyj omówienie i rozpocznij kolejne podejście.'},
 nb:{title:'Slutteksamen',start:'Start et forsøk',finish:'Lever slutteksamen',review:'Vis svar og forklaringer',record:'Last ned resultatbekreftelse (PDF)',passed:'Eksamen er bestått. Resultatet fra teoridelen er lagret.',failed:'Eksamen er ikke bestått. Se gjennom forklaringene og start et nytt forsøk.'},
 en:{title:'Final exam',start:'Start an attempt',finish:'Submit final exam',review:'Show answers and explanations',record:'Download result record (PDF)',passed:'Exam passed. Your theory result has been saved.',failed:'Exam not passed. Review the explanations and start another attempt.'}
};
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
try{
 for(const width of [390,1365])for(const [lang,t] of Object.entries(language))for(const course of courses){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user,access_token:'local-synthetic-token',refresh_token:'local-synthetic-refresh',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600})),actor);
  let status='ready',attempt=0,score=0,savedAnswers={},submissions=0;
  const state=()=>({kind:'exam',status,revision:String(attempt),id:String(attempt),...(status==='open'?{questions}:status==='ready'?{}:{score,total:16,review:questions.map(q=>({id:q.id,question:q.question,passed:savedAnswers[q.id]==='a',selected:q.options.find(o=>o.id===savedAnswers[q.id]).text,correct:q.options[0].text,explanation:'Omówienie sytuacji '+q.id}))})});
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===origin){
    if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});
    return route.continue();
   }
   if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
   const reply=data=>route.fulfill({json:data,headers});
   if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const endpoint=url.pathname.split('/').at(-1);
   if(endpoint==='user')return reply(actor);
   if(endpoint==='ta-academy')return reply({is_admin:false});
   if(endpoint==='ta_no_study_result'){
    assert.equal(status,'passed');
    return reply({type:'pilot_result',id:'00000000-0000-4000-a000-000000000392',holder:actor.email,title:course,completedAt:'2026-12-11T10:00:00Z',lessons:30,checkpoints:8,questions:16,score,total:16});
   }
   if(endpoint!=='ta-sja-pilot'&&endpoint!=='ta_no_study')return reply([]);
   const body=request.postDataJSON(),action=body.action||body.p_action,arg=body.payload||body.p_arg||{};
   if(action==='courses')return reply(courses.filter(c=>c!=='no-sja-risikovurdering').map(slug=>({slug,title:slug})));
   if(action==='state')return reply({ok:true,passedStage:8,...(status==='ready'?{}:{examStatus:status})});
   if(action==='read'||action==='exam_read')return reply({ok:true,...state(),attempt:String(attempt)});
   if(action==='exam_start'){attempt++;status='open';return reply({ok:true,...state(),attempt:String(attempt)});}
   if(action==='exam_submit'){
    assert.equal(Object.keys(arg.answers).length,16);
    score=questions.filter(q=>arg.answers[q.id]==='a').length;savedAnswers=arg.answers;
    status=score>=13?'passed':'failed';submissions++;
    return reply({ok:true,status,score,total:16});
   }
   return reply({ok:false,error:'unexpected_test_request'});
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);
  await page.goto(origin+'/norge-pilot?lang='+lang+'&kurs='+course);
  await page.getByRole('heading',{name:t.title,exact:true}).waitFor();
  const consent=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Odrzuć',exact:true}).click();
  await page.getByRole('button',{name:t.start,exact:true}).click();
  const finish=page.getByRole('button',{name:t.finish,exact:true});await finish.waitFor();
  assert(await finish.isDisabled());
  for(let i=0;i<16;i++)await page.getByRole('button',{name:(i<4?'Pomijam sprawdzenie ':'Sprawdzam warunki ')+(i+1),exact:true}).click();
  assert(await finish.isEnabled());await finish.click();
  await page.getByText(t.failed,{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:t.record,exact:true}).count(),0);
  await page.getByRole('button',{name:t.review,exact:true}).click();
  await page.getByText('Omówienie sytuacji case-0',{exact:true}).waitFor();
  await page.getByRole('button',{name:t.start,exact:true}).click();
  for(let i=0;i<16;i++)await page.getByRole('button',{name:(i<3?'Pomijam sprawdzenie ':'Sprawdzam warunki ')+(i+1),exact:true}).click();
  await finish.click();await page.getByText(t.passed,{exact:true}).waitFor();
  await page.getByRole('button',{name:t.record,exact:true}).waitFor();
  await page.getByText(lang==='en'?'13 / 16 · 81.25%':'13 / 16 · 81,25%',{exact:true}).waitFor();
  if(course==='no-sja-risikovurdering'&&width===390){
   const downloadEvent=page.waitForEvent('download',{timeout:30000});
   await page.getByRole('button',{name:t.record,exact:true}).click();
   const download=await downloadEvent;
   const bytes=await fs.readFile(await download.path());
   assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert(bytes.length>8000);
   assert.equal(download.suggestedFilename(),'TRENERKI-'+course+'-'+lang+'-00000000-0000-4000-a000-000000000392.pdf');
  }
  await page.reload();await page.getByText(t.passed,{exact:true}).waitFor();
  assert.equal(submissions,2);assert.equal(attempt,2);
  await context.close();
  console.log('Final exam passed: '+course+' '+lang+' '+width+'px, fail, explanation, retry, 80% threshold, completion, reload.');
 }
}finally{await browser.close();}
