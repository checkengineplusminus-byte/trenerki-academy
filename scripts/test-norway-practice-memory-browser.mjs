// Synthetic local-only records. No participant answers or paid course content.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const origin=new URL(process.argv[2]||'http://127.0.0.1:8797').origin;
assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
let server;
if(process.env.NORWAY_TEST_EXPORT_DIR){
 const root=path.resolve(process.env.NORWAY_TEST_EXPORT_DIR);
 server=createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,origin).pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(Number(new URL(origin).port),'127.0.0.1',resolve));
}
const baseUser={id:'00000000-0000-4000-a000-000000004501',email:'memory@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const labels={pl:{submit:'Sprawdź odpowiedź',again:'Spróbuj ponownie',right:'Poprawna odpowiedź.',write:'Twoja odpowiedź pisemna',compare:'Porównaj odpowiedź z przykładem',hide:'Ukryj odpowiedź'},nb:{submit:'Sjekk svaret',again:'Prøv igjen',right:'Riktig svar.',write:'Ditt skriftlige svar',compare:'Sammenlign med eksempelsvaret',hide:'Skjul svaret'},en:{submit:'Check answer',again:'Try again',right:'Correct answer.',write:'Your written answer',compare:'Compare with the model answer',hide:'Hide answer'}};
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
let cases=0;
try{for(const width of [390,1365])for(const [lang,t]of Object.entries(labels)){
 let actor={...baseUser},revision=1,writes=0;
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
 const session=user=>({user,access_token:'local-test',refresh_token:'local-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'});
 await context.addInitScript(value=>{const key='sb-kcvvixcjuwglfvdpypzs-auth-token';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value));},session(actor));
 function lesson(n){return {n,stage:1,title:'Fixture '+n,body:'Fixture introduction\nSynthetic reading.',goal:'Fixture goal',exercise:'Fixture exercise',homework:'Fixture homework',checks:[],photoCount:0,
  selfCheck:{q:'Fixture writing',answer:'Fixture model answer',why:'Fixture explanation'},
  activities:[{id:'multi',kind:'choice',multiple:true,title:'Choice revision '+revision,options:[{id:'a',text:'Include A'},{id:'b',text:'Include B'},{id:'c',text:'Exclude C'}],correct:['a','b'],explanation:'Fixture choice explanation'},
  {id:'order',kind:'order',title:'Fixture order',options:[{id:'a',text:'First'},{id:'b',text:'Second'},{id:'c',text:'Third'}],correct:['a','b','c'],explanation:'Fixture order explanation'},
  {id:'explore',kind:'explore',title:'Fixture explore',points:[{id:'a',title:'Detail A',body:'Observed detail A',x:.2,y:.2},{id:'b',title:'Detail B',body:'Observed detail B',x:.8,y:.8}]}]};}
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
  if(endpoint==='ta_no_course_library')return reply({title:'Memory fixture',stages:['Fixture stage'],lessons:[lesson(1),lesson(2)]});
  if(endpoint==='ta_no_study'){
   const body=request.postDataJSON();
   if(body.p_action==='courses')return reply([{slug:'no-lift-teori',title:'Memory fixture'},{slug:'no-stillas-stiger-bruker',title:'Other fixture'}]);
   if(body.p_action==='read')return reply({kind:'lesson',number:1,stage:1,status:'open',revision:'fixture',material:{title:'Fixture assignment',body:'Fixture assignment reading'}});
   writes++;throw Error('Formative practice attempted an assessed write');
  }
  return reply([]);
 });
 const page=await context.newPage();page.setDefaultTimeout(15000);
 const url=(n=1,course='no-lift-teori',locale=lang)=>origin+'/norge-pilot?kurs='+course+'&lang='+locale+'&lekcja='+n+'&biblioteka=1';
 const multi=()=>page.getByTestId('learning-activity-multi');
 const order=()=>page.getByTestId('learning-activity-order');
 const explore=()=>page.getByTestId('learning-activity-explore');
 const submit=()=>multi().getByRole('button',{name:t.submit,exact:true});
 async function ready(){await page.waitForFunction(()=>{const option=document.querySelector('[data-testid="learning-activity-multi"] [role="checkbox"]'),input=document.querySelector('textarea');return option&&!option.disabled&&option.getAttribute('aria-disabled')!=='true'&&input&&!input.readOnly;});}
 await page.goto(url());await ready();
 const consent=page.getByRole('region',{name:'Zgoda na pomiary reklamowe'});if(await consent.isVisible())await consent.getByRole('button',{name:'Odrzuć',exact:true}).click();
 await multi().getByRole('checkbox',{name:'Include A',exact:true}).click();
 await order().getByRole('button',{name:'Third',exact:true}).click();
 await explore().getByRole('button',{name:'1. Detail A',exact:true}).click();
 await page.getByRole('textbox',{name:t.write,exact:true}).fill('My independent fixture reasoning');
 await page.getByRole('button',{name:t.compare,exact:true}).click();
 await page.reload();await ready();
 await page.waitForFunction(()=>document.querySelector('textarea')?.value==='My independent fixture reasoning');
 assert(await submit().isEnabled());await order().getByRole('button',{name:'1. Third',exact:true}).waitFor();
 await explore().getByText('Observed detail A',{exact:true}).waitFor();await page.getByRole('button',{name:t.hide,exact:true}).waitFor();cases+=4;
 await multi().getByRole('checkbox',{name:'Include B',exact:true}).click();await submit().click();await multi().getByText(t.right,{exact:true}).waitFor();
 await page.reload();await multi().getByText(t.right,{exact:true}).waitFor();cases++;
 await multi().getByRole('button',{name:t.again,exact:true}).click();await page.reload();await ready();
 assert(await submit().isDisabled());cases++;
 await page.goto(url(2));await ready();assert.equal(await page.getByRole('textbox',{name:t.write,exact:true}).inputValue(),'');
 await page.goto(url());await ready();await page.waitForFunction(()=>document.querySelector('textarea')?.value==='My independent fixture reasoning');cases++;
 await page.goto(url(1,'no-stillas-stiger-bruker'));await ready();assert.equal(await page.getByRole('textbox',{name:t.write,exact:true}).inputValue(),'');cases++;
 const otherLocale=lang==='pl'?'en':'pl';await page.goto(url(1,'no-lift-teori',otherLocale));await ready();
 assert.equal(await page.getByRole('textbox',{name:labels[otherLocale].write,exact:true}).inputValue(),'');cases++;
 actor={...baseUser,id:'00000000-0000-4000-a000-000000004502'};
 await page.evaluate(value=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify(value)),session(actor));
 await page.goto(url());await ready();assert.equal(await page.getByRole('textbox',{name:t.write,exact:true}).inputValue(),'');cases++;
 actor={...baseUser};await page.evaluate(value=>localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token',JSON.stringify(value)),session(actor));
 await page.reload();await ready();await page.waitForFunction(()=>document.querySelector('textarea')?.value==='My independent fixture reasoning');cases++;
 await multi().getByRole('checkbox',{name:'Include A',exact:true}).click();revision++;
 await page.reload();await multi().getByText('Choice revision 2',{exact:true}).waitFor();await ready();assert(await submit().isDisabled());cases++;
 await page.evaluate(()=>{for(const key of Object.keys(localStorage))if(key.startsWith('ta:norway-practice:')&&key.includes('activity:multi'))localStorage.setItem(key,'{broken');});
 await page.reload();await ready();assert(await submit().isDisabled());cases++;
 await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key.startsWith('ta:norway-practice:'))throw new Error('Fixture storage denied');return original.call(this,key,value)};});
 await multi().getByRole('checkbox',{name:'Include A',exact:true}).click();await multi().getByRole('checkbox',{name:'Include B',exact:true}).click();await submit().click();await multi().getByText(t.right,{exact:true}).waitFor();cases++;
 assert.equal(writes,0);await context.close();console.log('Practice memory '+lang+' '+width+'px passed: reload, ordered partial, exploration, writing, feedback, retry, lesson/course/language/account isolation, changed exercise, malformed/denied storage, no assessed writes.');
 }}finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
assert.equal(cases,84);console.log(JSON.stringify({cases,widths:[390,1365],languages:['pl','nb','en'],environment:'Linux Chromium, simulated viewports'}));
