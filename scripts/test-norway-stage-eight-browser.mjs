// Verify the actual reader controls with synthetic learners; all service calls stay local.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin=new URL(process.argv[2]||'http://127.0.0.1:8787').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const user={id:'00000000-0000-4000-a000-000000000218',email:'reader@example.test',
 aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const stages=Array.from({length:8},(_,i)=>'Przykładowy etap '+(i+1));
const lessons=Array.from({length:30},(_,i)=>({n:i+1,stage:Math.min(8,Math.floor(i/4)+1),
 title:'Temat ćwiczebny '+(i+1),goal:'Cel ćwiczebny',body:'Materiał próbny.',
 checks:[],photoCount:0,...(i===29?{selfCheck:{q:'Jak sprawdzisz ustalenia?',answer:'Porównam zapis z obserwacją.',why:'Oba źródła są dostępne.'}}:{})}));
const browser=await chromium.launch();
try{
 for(const width of [390,1365]){
  for(const [course,ready] of [['no-sja-risikovurdering',true],['no-verneombud-40',false]]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   await context.addInitScript(actor=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify({
    user:actor,access_token:'synthetic-local-token',refresh_token:'synthetic-local-refresh',
    token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600
   })),user);
   let reads=0, gradedWrites=0;
   await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin===origin){
     if(request.isNavigationRequest()&&url.pathname==='/norge-pilot')
      return route.fulfill({response:await route.fetch({url:origin+'/norge-pilot.html'})});
     return route.continue();
    }
    if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
    const reply=(data,status=200)=>route.fulfill({json:data,status,headers});
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
    const api=url.pathname.split('/').at(-1);
    if(api==='user')return reply(user);
    if(api==='ta-academy')return reply({is_admin:false});
    if(api==='ta_no_course_library')return reply({title:'Kurs próbny',stages,lessons});
    if(api==='ta-sja-pilot'){
     if(request.postDataJSON().action==='state'){if(ready)reads++;return reply({ok:true,passedStage:8});}
     gradedWrites++;return reply({},400);
    }
    if(api==='ta_no_study'){
     const {p_action}=request.postDataJSON();
     if(p_action==='courses')return reply([{slug:'no-verneombud-40',title:'Verneombud'}]);
     if(p_action==='read'){reads++;return reply({kind:'checkpoint',stage:8,number:8,status:'pending',material:{task:'Praca testowa czeka na ocenę.'}});}
     gradedWrites++;return reply({},400);
    }
    return reply([]);
   });
   const page=await context.newPage();page.setDefaultTimeout(15000);
   await page.goto(origin+'/norge-pilot?lang=pl&kurs='+course+'&lekcja=30');
   const label=ready?'Przejdź do egzaminu zaliczeniowego':'Sprawdź stan zaliczenia';
   await page.getByRole('button',{name:label,exact:true}).waitFor();
   const cookies=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});
   if(await cookies.isVisible())await cookies.getByRole('button',{name:'Odrzuć',exact:true}).click();
   if(ready){
    await page.getByRole('button',{name:'Test etapu 8',exact:true}).click();
    await page.getByRole('textbox').fill('Fikcyjna odpowiedź do samodzielnego porównania.');
    await page.getByRole('button',{name:'Sprawdź odpowiedzi',exact:true}).click();
    await page.getByText('Porównam zapis z obserwacją.',{exact:false}).waitFor();
    assert.equal(await page.getByText('0 / 0',{exact:false}).count(),0);
   }
   const before=reads;
   await page.getByRole('button',{name:label,exact:true}).click();
   if(ready)await page.getByRole('button',{name:'Rozpocznij podejście',exact:true}).waitFor();
   else await page.getByText('Praca czeka na ocenę.',{exact:false}).waitFor();
   assert(reads>before,'Leaving the library must retrieve the current graded state');
   assert.equal(gradedWrites,0,'A self-test must not submit or start a graded exam');
   await context.close();
  }
  console.log('Stage 8, final-lesson navigation and written-only self-test passed at '+width+'px.');
 }
}finally{await browser.close();}
