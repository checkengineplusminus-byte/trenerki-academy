// Browser regression: direct links and course entry cannot skip access or assessment.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.argv[2]||'http://127.0.0.1:8798').origin;
assert.match(origin,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const slugs=['no-sja-risikovurdering','no-lift-teori','no-verneombud-40','no-stillas-stiger-bruker','no-fallsikring-teori','no-grunnleggende-hms','no-hms-for-ledere','no-internkontroll'];
const actor={id:'00000000-0000-4000-a000-000000004615',email:'sequential@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const book={title:'Synthetic course',stages:Array.from({length:8},(_,i)=>'Stage '+(i+1)),lessons:Array.from({length:30},(_,i)=>({n:i+1,stage:Math.min(8,Math.floor(i/4)+1),title:'Synthetic lesson '+(i+1),body:'Fixture text',checks:[{q:'Fixture question',yes:'Yes',no:'No',why:'Fixture reason'}],photoCount:0}))};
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
    if(req.postDataJSON().action==='state')return reply({ok:true,passedStage:0,nextLesson:1});
    if(req.postDataJSON().action==='lesson')return reply({ok:true,lesson:{number:1,title:'Current assignment',body:'Current fixture',exercise:'Exercise',homework:'Homework'}});
   }
   if(endpoint==='ta_no_study'){
    if(req.postDataJSON().p_action==='courses')return reply(paid?[{slug,title:book.title}]:[]);
    if(req.postDataJSON().p_action==='read')return paid?reply({kind:'lesson',number:1,stage:1,status:'open',revision:'fixture',material:{title:'Current assignment',body:'Current fixture'}}):reply({message:'seat_required'},403);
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
  await context.close();console.log(slug+' '+lang+' '+width+'px: unpaid, direct future link and early mock blocked');
 }
}finally{await browser.close();}
