// Serve a local export. Intercept all service calls; no requests to the payment provider.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin=new URL(process.argv[2]||'http://127.0.0.1:8919').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const slug='no-sja-risikovurdering';
const offer={slug,amount:39200,currency:'NOK',mode:'released',
 title:{nb:'SJA og risikovurdering',pl:'SJA i ocena ryzyka',en:'Job safety analysis and risk assessment'}};
const copy={
 nb:{buy:'Kjøp kurs',login:'Logg inn eller opprett konto',closed:'Påmeldingen til dette kurset er stengt.'},
 pl:{buy:'Kup kurs',login:'Zaloguj się lub załóż konto',closed:'Zapisy na ten kurs są zamknięte.'},
 en:{buy:'Buy course',login:'Sign in or create an account',closed:'Enrolment for this course is closed.'}
};
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
try{
 for(const width of [390,1365])for(const [lang,t] of Object.entries(copy)){
  const context=await browser.newContext({viewport:{width,height:880},serviceWorkers:'block'});
  let enabled=true,attempts=0;
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin){
    if(req.isNavigationRequest()&&url.pathname==='/norge-kjop')return route.fulfill({response:await route.fetch({url:origin+'/norge-kjop.html'})});
    return route.continue();
   }
   if(url.hostname==='checkout.stripe.com'||url.pathname.endsWith('/ta-no-checkout'))attempts++;
   if(url.hostname!=='kcvvixcjuwglfvdpypzs.supabase.co')return route.abort();
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
   if(req.method()==='OPTIONS')return route.fulfill({headers,status:204});
   if(url.pathname.endsWith('/ta_no_sale_offers'))return route.fulfill({headers,json:enabled?[offer]:[]});
   if(url.pathname.endsWith('/ta_no_catalogue_quote'))return route.fulfill({headers,json:offer});
   return route.fulfill({headers,json:[]});
  });
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  const catalog=origin+'/academy/norge.html?lang='+lang;
  const programme=origin+'/academy/norge/'+slug+'/'+lang+'.html';
  const target='/norge-kjop?kurs='+slug+'&lang='+lang;
  const buy=page.locator('.norway-buy');
  await page.goto(catalog);
  await buy.waitFor();
  assert.equal(await page.locator('[data-no-offer]').count(),8);
  assert.equal(await buy.count(),1);
  assert.equal(await buy.getAttribute('href'),target);
  assert.equal(await buy.innerText(),t.buy+' · 392 NOK');
  await page.goto(programme);
  await buy.waitFor();
  assert.equal(await buy.getAttribute('href'),target);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
  await buy.click();
  await page.getByRole('button',{name:t.login,exact:true}).waitFor();
  assert.equal(page.url(),origin+target);
  enabled=false;
  await page.reload();
  await page.getByText(t.closed,{exact:true}).waitFor();
  await page.goto(catalog,{waitUntil:'networkidle'});
  assert.equal(await buy.count(),0);
  assert.equal(await page.locator('[data-no-offer]').count(),8);
  assert.equal(attempts,0);
  await context.close();
  console.log(lang,width,'one SJA offer, login, closed checkout, closed catalogue, no transactions');
 }
}finally{await browser.close()}
