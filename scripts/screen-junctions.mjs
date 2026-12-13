import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const mobile=process.argv[2]==='mobile',width=mobile?390:1363,height=mobile?844:936;
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 let html=readFileSync('public/academy/driving-world.html','utf8').replace(' function save(){',`
 window.playCase=(type,offset=0)=>{
  const idx=E.R.vehicles.findIndex(v=>v.cat==='B+E');
  g=E.fresh(idx,false,'city');zoom=4;g.roadQuiz=null;startQuizDue=false;
  const s=E.frontages.find(s=>s.kind==='panel-estate'),b=s.buildings[0];
  const r=type==='block'?E.roads[s.road]:E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(r=>!r.oneway).length>=4);
  const where=type==='block'?s.u-65+offset:r.len-13;
  Object.assign(g,E.lane(r,1,where),{a:r.a,signal:type==='block'?0:1,worldT:Date.now()/1000});
  E.restoreTrailer(g,{});running=false;beforeStep=null;cameraState=null;clearInterpolation();updateZoomLabel();hud();resize();
  return [g.x,g.y,g.a,E.junctionPreview(g).length,constrained];
 };
 function save(){`);
 await p.route('**/academy/scenario',route=>route.fulfill({contentType:'text/html',body:html}));
 await p.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-13T12:00:00Z');let seed=14;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}});
 await p.goto('http://127.0.0.1:8787/academy/scenario',{waitUntil:'domcontentloaded',timeout:90000});
 await p.locator('#road-quiz-0').click({timeout:90000});await p.locator('#road-quiz').waitFor({state:'hidden'});
 for(const [type,d] of [['block',0],['block',21],['block',50],['turn',0]]){
  const result=await p.evaluate(([type,d])=>window.playCase(type,d),[type,d]);
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  console.log('CASE',type,d,width,result);
  await p.screenshot({path:'/tmp/drive-public-'+type+d+'-'+width+'.png'});
  assert.equal(await p.locator('#map').getAttribute('data-render'),'ok');
  if(type==='turn')assert.equal(result[3],1);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
