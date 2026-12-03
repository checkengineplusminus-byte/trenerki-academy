import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false}),base=process.argv[2]||'http://127.0.0.1:8787';
const html=fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const old=E.bypassGeometry.get(3174),game={...E.fresh(),...E.lane(old,-1,old.len-36),a:E.direct(old,-1).a,bank:77,fuel:42,worldT:0};
const snapshot={version:1,world:E.WORLD_VERSION,geometryRevision:5,vehicle:game.index,bank:77,zoom:1,game};
const viewports=[[390,760],[1280,760],[360,740],[412,915],[768,1024],[1024,768],[844,390],[1366,768],[820,1180],[1920,1080]];
const browser=await chromium.launch();
try{
 for(const [i,[width,height]] of viewports.entries()){
  const mobile=width<900,context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/academy/bypass-roundabout-test',route=>route.fulfill({contentType:'text/html',body:html.replace('function save(){','window.__roundaboutQA=()=>({g,E,oblique});function save(){').replace('  catch(error){','  catch(error){window.__roundaboutRenderError=String(error);')}));
  await page.addInitScript(({snapshot,night})=>{
   localStorage.setItem('trenerki-world-3',JSON.stringify(snapshot));
   const D=Date,stamp=D.UTC(2026,6,6,night?23:12);window.Date=class extends D{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}};
   window.spoken=[];Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{lang:'pl-PL'}],speak:u=>window.spoken.push(u.text),cancel:()=>{}}});Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text;}}});
  },{snapshot,night:i===2||i===3});
  await page.goto(base+'/academy/bypass-roundabout-test');assert.equal(await page.evaluate(()=>window.__roundaboutQA().g.bank),77);await page.locator('#road-quiz-0').click();
  const state=await page.evaluate(()=>{const {g,E,oblique}=window.__roundaboutQA();return {bank:g.bank,fuel:g.fuel,road:E.locate(g.x,g.y,g.a)?.r.id,oblique,renderError:window.__roundaboutRenderError||null};});
  assert.ok([76,82].includes(state.bank),'only the quiz award changes the restored bank');
  assert.deepEqual({...state,bank:77},{bank:77,fuel:42,road:3174,oblique:true,renderError:null});
  assert.match(await page.locator('#street').innerText(),/Obwodnica Owidz/);
  if([0,1,2,3].includes(i))await page.screenshot({path:'/tmp/bypass-roundabout-'+width+'-'+(i>=2?'night':'day')+'.png'});
  if(mobile){
   const gas=await page.locator('[data-key="gas"]').boundingBox(),touch=await context.newCDPSession(page);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2}]});
   await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);await page.keyboard.up('ArrowUp');
  }
  assert.ok(await page.evaluate(()=>window.__roundaboutQA().g.dist>0));
  assert.deepEqual(await page.evaluate(()=>window.spoken),[]);assert.deepEqual(errors,[]);
  console.log('PASS bypass roundabout browser',width+'x'+height,'saved v5 drive, 2.5D view, '+(mobile?'touch':'keyboard')+', free-drive silence');
  await context.close();
 }
}finally{await browser.close();}
