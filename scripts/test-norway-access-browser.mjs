// Browser regression: direct links and course entry cannot skip access or assessment.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.argv[2]||'http://127.0.0.1:8798').origin;
assert.match(origin,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const slugs=['no-sja-risikovurdering','no-lift-teori','no-verneombud-40','no-stillas-stiger-bruker','no-fallsikring-teori','no-grunnleggende-hms','no-hms-for-ledere','no-internkontroll'];
const actor={id:'00000000-0000-4000-a000-000000004615',email:'sequential@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const book={title:'Synthetic course',stages:Array.from({length:8},(_,i)=>'Stage '+(i+1)),lessons:Array.from({length:30},(_,i)=>({n:i+1,stage:[3,5,8,11,15,20,25,30].findIndex(end=>i<end)+1,title:'Synthetic lesson '+(i+1),body:'Fixture text',checks:[{q:'Fixture question',yes:'Yes',no:'No',why:'Fixture reason'}],photoCount:0}))};
const labels={
 nb:{contents:'Leksjonsoversikt',lesson:'Leksjon',exam:'Prøve for trinn',final:'Sluttprøve',done:'Fullført',locked:'Låst'},
 pl:{contents:'Spis lekcji',lesson:'Lekcja',exam:'Egzamin działu',final:'Egzamin końcowy',done:'Zaliczone',locked:'Zablokowane'},
 en:{contents:'Lesson contents',lesson:'Lesson',exam:'Stage exam',final:'Final exam',done:'Completed',locked:'Locked'},
};
// The first stage is passed. Lessons 1–3 can be reviewed, 4 is assigned,
// and even the next lesson within the same stage must remain locked.
async function checkOutline(page,lang,width){
 const t=labels[lang],desktop=width>=1100;
 await page.setViewportSize({width,height:900});
 const plan=page.getByTestId(desktop?'norway-course-outline':'norway-mobile-outline');
 if(!desktop){
  await page.getByTestId('norway-course-outline').waitFor({state:'detached'});
  assert.equal(await plan.count(),0);
  await page.getByRole('button',{name:t.contents,exact:true}).click();
 }
 await plan.waitFor();
 const rows=await plan.getByRole('button').evaluateAll(buttons=>buttons.map(button=>({
  id:button.dataset.testid,text:button.textContent.trim(),label:button.getAttribute('aria-label'),
  disabled:button.matches(':disabled')||button.getAttribute('aria-disabled')==='true',
 })));
 const expected=[];
 function add(id,title,label,done,locked,disabled){
  expected.push({id:'norway-'+id,text:(done?'✓ ':locked?'🔒 ':'')+title,
   label:label+(done?' · '+t.done:locked?' · '+t.locked:''),disabled});
 }
 for(let stage=1;stage<=8;stage++){
  for(const {n,title} of book.lessons.filter(l=>l.stage===stage)){
   const name=n+'. '+title;
   add('lesson-'+n,name,t.lesson+' '+name,n<4,n>4,n>4);
  }
  const exam=t.exam+' '+stage;
  add('stage-exam-'+stage,exam,exam,stage===1,stage>1,true);
 }
 add('final-exam',t.final,t.final,false,true,true);
 assert.equal(rows.length,39);
 assert.deepEqual(rows,expected,lang+' '+width+'px: 30 numbered lessons, eight stage exams and final in order, with status and access');
 const review=desktop?2:3;
 await plan.getByTestId('norway-lesson-'+review).click();
 await page.getByRole('heading',{name:'Synthetic lesson '+review,exact:true}).waitFor();
 if(!desktop)await plan.waitFor({state:'detached'});
}
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
try{
 for(const [i,slug] of slugs.entries()){
  const lang=['nb','pl','en'][i%3],width=i%2?390:1365;
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user,access_token:'local-test',refresh_token:'local-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'})),actor);
  let paid=false,libraryCalls=0;
  await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===origin){if(req.isNavigationRequest()&&u.pathname==='/norge-pilot')return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});return route.continue();}
   if(u.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
   const reply=(json,status=200)=>route.fulfill({json,status,headers});
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const endpoint=u.pathname.split('/').at(-1);
   if(endpoint==='user')return reply(actor);
   if(endpoint==='ta-academy')return reply({is_admin:false});
   if(endpoint==='ta_no_course_library'){libraryCalls++;return reply(book);}
   if(endpoint==='ta-sja-pilot'){
    if(!paid||slug!==slugs[0])return reply({ok:false,error:'preview_only'});
    if(req.postDataJSON().action==='state')return reply({ok:true,passedStage:1,nextLesson:4});
    if(req.postDataJSON().action==='lesson')return reply({ok:true,lesson:{number:4,title:'Current assignment',body:'Current fixture',exercise:'Exercise',homework:'Homework'}});
   }
   if(endpoint==='ta_no_study'){
    if(req.postDataJSON().p_action==='courses')return reply(paid?[{slug,title:book.title}]:[]);
    if(req.postDataJSON().p_action==='read')return paid?reply({kind:'lesson',number:4,stage:2,status:'open',revision:'fixture',material:{title:'Current assignment',body:'Current fixture'}}):reply({message:'seat_required'},403);
   }
   return reply([]);
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);
  const path=origin+'/norge-pilot?kurs='+slug+'&lang='+lang;
  await page.goto(path+'&lekcja=30&biblioteka=1&trening=course&paid=1');
  await page.getByText({pl:'To konto nie ma jeszcze dostępu do kursu.',nb:'Denne kontoen har ikke tilgang til kurset ennå.',en:'This account does not have access to the course yet.'}[lang],{exact:false}).waitFor();
  assert.equal(libraryCalls,0);
  assert.equal(await page.getByTestId('norway-practice-quiz').count(),0);
  paid=true;await page.reload();
  await page.getByText({pl:'Zaliczenie poprzednich lekcji',nb:'Fullfør tidligere leksjoner',en:'Complete the previous lessons'}[lang],{exact:false}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Synthetic lesson 30'}).count(),0);
  await page.goto(path+'&lekcja=1&biblioteka=1&trening=course');
  await page.getByRole('heading',{name:'Synthetic lesson 1',exact:true}).waitFor();
  assert.equal(await page.getByTestId('norway-practice-quiz').count(),0);
  const mock=page.getByRole('button',{name:{pl:'Egzamin próbny',nb:'Prøveeksamen',en:'Mock exam'}[lang],exact:true});
  assert(await mock.isDisabled());
  const consent=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Odrzuć',exact:true}).click();
  await checkOutline(page,lang,1365);
  await checkOutline(page,lang,390);
  await context.close();console.log(slug+' '+lang+': unpaid, direct future link and early mock blocked, 30+8+1 checks on desktop and mobile');
 }
}finally{await browser.close();}
