// Run against a local Expo export with synthetic accounts and intercepted payments.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {chromium} from 'playwright';

const origin=new URL(process.argv[2]||'http://127.0.0.1:8787').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const source=readFileSync('public/academy/index.html','utf8');
const core=source.match(/^const COURSES=(\[.*\]);$/m);
const catalogue=source.slice(source.indexOf('const ACCOUNTING_CATALOG='),source.indexOf('const $='));
const courses=JSON.parse(runInNewContext('const COURSES='+core[1]+';'+catalogue+';JSON.stringify(publicCatalogCourses())',{window:{}}))
 .filter(c=>c.id!=='driving-academy')
 .map(c=>({slug:c.id,title_pl:c.title,description_pl:c.short,category_pl:c.cat,price_grosze:Math.round(c.price*100)}));
assert.equal(courses.length,83);
const browser=await chromium.launch(process.env.TRENERKI_TEST_EXECUTABLE?{executablePath:process.env.TRENERKI_TEST_EXECUTABLE}:{});
const api='https://kcvvixcjuwglfvdpypzs.supabase.co';
const user={id:'00000000-0000-4000-a000-000000000201',email:'learner@example.test',aud:'authenticated',role:'authenticated',
 email_confirmed_at:'2026-12-04T00:00:00Z',app_metadata:{},user_metadata:{}};
const session={access_token:'synthetic-access-token',refresh_token:'synthetic-refresh-token',expires_in:3600,
 expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
const failures=[];
try{
 for(const width of (process.env.TRENERKI_TEST_WIDTHS||'1440,390').split(',').map(Number)){
  let checked=0;
  for(const course of courses){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   let signed=false,providerCalls=0,freeCalls=0;
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===origin){
     if(req.isNavigationRequest()&&!url.pathname.includes('.')){
      const path=url.pathname==='/'?'/index':url.pathname;
      return route.fulfill({response:await route.fetch({url:origin+path+'.html'})});
     }
     return route.continue();
    }
    if(url.origin==='https://checkout.stripe.com')return route.fulfill({contentType:'text/html',body:'<h1>Simulated payment provider</h1>'});
    if(url.origin!==api)return route.abort();
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
    const reply=(json,status=200)=>route.fulfill({json,status,headers});
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/auth/v1/token'){signed=true;return reply(session);}
    if(url.pathname==='/auth/v1/user')return signed?reply(user):reply({error_code:'session_not_found'},401);
    if(url.pathname.endsWith('/ta_courses'))return reply(url.searchParams.has('slug')?course:courses);
    if(url.pathname.endsWith('/ta_course_previews'))return reply(null);
    if(url.pathname.endsWith('/ta_enrollments'))return reply([]);
    if(url.pathname.endsWith('/ta-credit'))return reply({ok:true,available_grosze:0});
    if(url.pathname.endsWith('/ta-academy'))return reply({is_admin:false});
    if(url.pathname.endsWith('/ta_effective_course_price'))return reply({effective_price_grosze:course.price_grosze});
    if(url.pathname.endsWith('/ta-enroll-free')){freeCalls++;return reply({ok:true});}
    if(url.pathname.endsWith('/ta-create-checkout')){
     const data=req.postDataJSON();
     assert.equal(data.course_slug,course.slug);
     assert.equal(data.expected_price_grosze,course.price_grosze);
     assert.equal(data.accepted_terms,true);
     assert.equal(data.immediate_content_consent,true);
     providerCalls++;
     return providerCalls===1?reply({error:'payment_provider_unavailable'},502):reply({url:'https://checkout.stripe.com/c/pay/fixture'});
    }
    return reply([]);
   });
   const page=await context.newPage();
   page.setDefaultTimeout(12000);
   try{
    const path=course.slug==='ksiegowosc-od-podstaw'?'/academy/ksiegowosc-od-podstaw.html':'/academy/kursy/'+course.slug+'.html';
    await page.goto(origin+path);
    await page.locator('main a[href*="/konto?course="],main a[href*="/kup?course="]').first().click();
    await page.getByText('Witaj ponownie!',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Konto prywatne',exact:true}).click();
    await page.getByRole('button',{name:'Dla firm',exact:true}).click();
    await page.waitForURL(u=>u.searchParams.get('next')==='company');
    assert.equal(new URL(page.url()).searchParams.get('course'),course.slug,'Company tab lost selected course');
    await page.getByRole('button',{name:'Konto prywatne',exact:true}).click();
    await page.waitForURL(u=>u.searchParams.get('next')!=='company');
    assert.equal(new URL(page.url()).searchParams.get('course'),course.slug,'Private tab lost selected course');
    await page.getByLabel('Adres e-mail',{exact:true}).fill(user.email);
    await page.getByLabel('Hasło',{exact:true}).fill('synthetic-password');
    await page.getByRole('button',{name:'Zaloguj się',exact:true}).click();
    await page.getByText(course.title_pl,{exact:true}).first().waitFor();
    assert.equal(new URL(page.url()).pathname,'/kup');
    assert.equal(new URL(page.url()).searchParams.get('course'),course.slug);
    const dismiss=page.getByRole('button',{name:'Odrzuć',exact:true});
    if(await dismiss.count())await dismiss.click();
    if(course.price_grosze>0){
     await page.getByRole('checkbox').nth(0).click();
     await page.getByRole('checkbox').nth(1).click();
     const pay=page.getByRole('button',{name:'Przejdź do płatności Stripe →',exact:true});
     await pay.click();
     await page.getByRole('alert').filter({hasText:'Nie można teraz połączyć się ze Stripe'}).waitFor();
     assert.equal(new URL(page.url()).searchParams.get('course'),course.slug,'Provider error lost selected course');
     await pay.click();
     await page.getByRole('heading',{name:'Simulated payment provider'}).waitFor();
     assert.equal(providerCalls,2);
    }else{
     await page.getByRole('button',{name:'Odbierz za darmo →',exact:true}).click();
     await page.waitForURL('**/moje-kursy');
     assert.equal(freeCalls,1);
     assert.equal(providerCalls,0);
    }
    checked++;
   }catch(error){
    failures.push({width,slug:course.slug,url:page.url(),error:String(error).slice(0,250)});
   }finally{await context.close();}
  }
  console.log(JSON.stringify({width,checked,total:courses.length,failures}));
 }
}finally{await browser.close();}
assert.deepEqual(failures,[]);
