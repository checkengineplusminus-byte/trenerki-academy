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
  Object.assign(g,E.lane(r,1,where),{a:r.a,signal:type==='turn'?1:0,worldT:Date.now()/1000});
  window.checkTurn=()=>({off:g.off,done:g.done,road:E.locate(g.x,g.y,g.a)?.r.id,v:g.v,active:!!g.turnAssist,sign:g.signal,preview:E.junctionPreview(g)[0]?.outRoad,angle:g.a,speed:g.v});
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
 const session=mobile?await ctx.newCDPSession(p):null;
 const slot=async(key,id)=>{const {x,y,width,height}=await p.locator('[data-key="'+key+'"]').boundingBox();return {id,x:x+width/2,y:y+height/2};};
 const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
 for(const dir of ['left','right']){
   const left=dir==='left',signal=left?'#sl':'#sr',key=left?'ArrowLeft':'ArrowRight';
   const result=await p.evaluate(()=>window.playCase('start'));
   const gas=await slot('gas',1),steer=await slot(dir,2);
   if(mobile)await p.locator(signal).tap();else await p.locator(signal).click();
   const pre=await p.evaluate(()=>window.checkTurn());
   console.log('ENTRY',directionLabel(dir),JSON.stringify(pre));
   assert.equal(pre.sign,left?-1:1);assert.ok(pre.preview!=null);
   if(mobile)await touch('touchStart',[gas]);else await p.keyboard.down('ArrowUp');
   try{
    await p.waitForFunction(()=>window.checkTurn().v>1.2,null,{timeout:8000});
    if(mobile)await touch('touchStart',[gas,steer]);else await p.keyboard.down(key);
    await p.waitForFunction(()=>window.checkTurn().active,null,{timeout:4000});
    if(mobile){await touch('touchEnd',[]);await touch('touchStart',[gas]);}else await p.keyboard.up(key);
    await p.waitForFunction(()=>!window.checkTurn().active||window.checkTurn().done,null,{timeout:22000});
    const out=await p.evaluate(()=>window.checkTurn());
    console.log('TURN EXIT',directionLabel(dir),JSON.stringify(out));
    await p.screenshot({path:'/tmp/drive-public-exit'+dir+'-'+width+'.png'});
    assert.equal(out.road,pre.preview);assert.ok(!out.off&&!out.done&&out.v>0);
   }finally{
    if(mobile)await touch('touchEnd',[]);else{await p.keyboard.up('ArrowUp');await p.keyboard.up(key);}
   }
 }
 function directionLabel(dir){return width+' '+dir;}
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
