// Exercise real application controls. Synthetic course data and all writes stay local.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.argv[2]||'http://127.0.0.1:8787').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const actor={id:'00000000-0000-4000-a000-000000000611',email:'activities@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const art={svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><rect x="100" y="100" width="700" height="400" fill="#527760"/></svg>',alt:'Synthetic training diagram'};
const activities=[
 {id:'explore',kind:'explore',title:'Explore fixture',illustration:art,points:[{id:'a',x:.2,y:.2,title:'Part A',body:'Explanation A'},{id:'b',x:.7,y:.6,title:'Part B',body:'Explanation B'}]},
 {id:'choice',kind:'choice',title:'Choice fixture',multiple:true,options:[{id:'a',text:'Include A'},{id:'b',text:'Include B'},{id:'c',text:'Exclude C'}],correct:['a','b'],explanation:'Choice explanation'},
 {id:'order',kind:'order',title:'Order fixture',options:[{id:'a',text:'First action'},{id:'b',text:'Second action'},{id:'c',text:'Third action'}],correct:['a','b','c'],explanation:'Order explanation'},
 {id:'table',kind:'table',title:'Table fixture',columns:['Column 1','Column 2','Column 3'],rows:[['1','2','3'],['4','5','6']]}
];
const copy={pl:{open:'Pokaż plan lekcji',section:'Przećwicz i sprawdź',submit:'Sprawdź odpowiedź',again:'Spróbuj ponownie',right:'Poprawna odpowiedź.',wrong:'Sprawdź tok rozumowania.',back:'Wstecz'},nb:{open:'Vis leksjonsplanen',section:'Undersøk og prøv',submit:'Sjekk svaret',again:'Prøv igjen',right:'Riktig svar.',wrong:'Se gjennom resonnementet.',back:'Tilbake'},en:{open:'Show lesson outline',section:'Explore and practise',submit:'Check answer',again:'Try again',right:'Correct answer.',wrong:'Review your reasoning.',back:'Back'}};
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});let checked=0;
try{
 for(const width of [360,390,430,768,820,1024,1280,1365,1440,1920])for(const [lang,t] of Object.entries(copy)){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await context.addInitScript(user=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({user,access_token:'local-test',refresh_token:'local-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'})),actor);
  let writes=0,releaseLibrary;
  const libraryReady=new Promise(resolve=>{releaseLibrary=resolve});
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===origin){if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});return route.continue();}
   if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
   const reply=json=>route.fulfill({json,headers});
   if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const endpoint=url.pathname.split('/').at(-1);
   if(endpoint==='user')return reply(actor);
   if(endpoint==='ta-academy')return reply({is_admin:false});
   if(endpoint==='ta-sja-pilot')return reply({ok:false,error:'preview_only'});
   // As in production, only the library supplies practice activities.
   if(endpoint==='ta_no_course_library'){
    await libraryReady;
    return reply({title:'Activities fixture',stages:['Stage 1'],
     lessons:[1,2,3,4].map(n=>({n,stage:1,title:'Unit '+n,checks:[],activities:n===3?activities:[],locked:n>3}))});
   }
   if(endpoint==='ta_no_study'){
    const body=request.postDataJSON();
    if(body.p_action==='courses')return reply([{slug:'no-stillas-stiger-bruker',title:'Activities fixture'}]);
    if(body.p_action==='read')return reply({kind:'lesson',number:3,stage:1,status:'open',revision:'fixture',material:{title:'Local fixture lesson',body:'Introduction\nGeneric fixture reading.',exercise:'Describe the fixture.',homework:'Compare the fixture.'}});
    writes++;throw Error('Practice controls attempted a graded write');
   }
   return reply([]);
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);
  await page.goto(origin+'/norge-pilot?kurs=no-stillas-stiger-bruker&lang='+lang);
  await page.getByText('Generic fixture reading.',{exact:true}).waitFor();
  const consent=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Odrzuć',exact:true}).click();
  // Exercises may arrive after the user has already started typing the graded task.
  const response=page.getByRole('textbox').first();
  await response.fill('Local answer');
  releaseLibrary();
  await page.getByTestId('learning-activity-explore').waitFor();
  assert.equal(await response.inputValue(),'Local answer');
  assert(await response.evaluate(field=>field===document.activeElement),'Late practice displaced the cursor');
  const nav=page.getByRole('button',{name:t.open,exact:false});if(await nav.isVisible())await nav.click();
  await page.getByRole('button',{name:new RegExp('^2\\s+'+t.section+'$')}).click();
  const explore=page.getByTestId('learning-activity-explore');
  await explore.getByRole('button',{name:'1. Part A',exact:true}).click();await explore.getByText('Explanation A',{exact:true}).waitFor();
  await explore.getByRole('button',{name:new RegExp('2: Part B$')}).click();await explore.getByText('Explanation B',{exact:true}).waitFor();
  const multi=page.getByTestId('learning-activity-choice');
  assert(await multi.getByRole('button',{name:t.submit,exact:true}).isDisabled());
  await multi.getByRole('checkbox',{name:'Include A',exact:true}).click();await multi.getByRole('button',{name:t.submit,exact:true}).click();
  await multi.getByText(t.wrong,{exact:true}).waitFor();
  await multi.getByRole('button',{name:t.again,exact:true}).click();
  await multi.getByRole('checkbox',{name:'Include A',exact:true}).click();await multi.getByRole('checkbox',{name:'Include B',exact:true}).click();
  await multi.getByRole('checkbox',{name:'Exclude C',exact:true}).click();await multi.getByRole('button',{name:t.submit,exact:true}).click();await multi.getByText(t.wrong,{exact:true}).waitFor();
  await multi.getByRole('button',{name:t.again,exact:true}).click();
  await multi.getByRole('checkbox',{name:'Include B',exact:true}).click();await multi.getByRole('checkbox',{name:'Include A',exact:true}).click();
  await multi.getByRole('button',{name:t.submit,exact:true}).click();await multi.getByText(t.right,{exact:true}).waitFor();
  const order=page.getByTestId('learning-activity-order');
  await order.getByRole('button',{name:'Third action',exact:true}).click();assert(await order.getByRole('button',{name:t.submit,exact:true}).isDisabled());
  await order.getByRole('button',{name:'1. Third action',exact:true}).click();
  for(const name of ['Second action','First action','Third action'])await order.getByRole('button',{name,exact:true}).click();
  await order.getByRole('button',{name:t.submit,exact:true}).click();await order.getByText(t.wrong,{exact:true}).waitFor();
  await order.getByRole('button',{name:t.again,exact:true}).click();
  for(const name of ['First action','Second action','Third action'])await order.getByRole('button',{name,exact:true}).click();
  await order.getByRole('button',{name:t.submit,exact:true}).click();await order.getByText(t.right,{exact:true}).waitFor();
  assert.equal(writes,0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'No horizontal overflow at '+width+' '+lang);
  await page.getByTestId('learning-activity-table').getByText('6',{exact:true}).waitFor();
  // A reload restores local practice without touching the assessed submission.
  await page.reload();await page.getByText('Generic fixture reading.',{exact:true}).waitFor();
  await multi.getByText(t.right,{exact:true}).waitFor();
  await order.getByText(t.right,{exact:true}).waitFor();
  assert.equal(writes,0);checked++;await context.close();
  console.log('Learning activities: '+lang+' '+width+'px, exploration, incomplete/extra answers, retry, order, table, reload, no graded writes.');
 }
 assert.equal(checked,30);
}finally{await browser.close();}
