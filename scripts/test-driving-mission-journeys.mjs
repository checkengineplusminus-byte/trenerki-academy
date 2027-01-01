import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Isolated Chromium run. Actual touch actions and complete dialogues.
// Progress along the road is simulated here. The physical route replay is
// in test-driving-neighbours-physical.mjs, with real foot collision checks.
const url=(process.argv[2]||process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787')+'/academy/driving-world.html';
const html=readFileSync('public/academy/driving-world.html','utf8');
const fixture=`
 window.qa={
 reset(kids){g.kidsMode=kids;ageDisplay();shifts.syncAge(g);g.roadQuiz=null;g.freeDrive=true;startQuizDue=false;hud();},
 get(){const x=shifts.inspect(g);return {step:x?.j.step,reply:x?.s.r?.correct,widget:x?.s.activity,seed:x?.j.seed,album:g.career.city?.memories,balance:g.career.balance}},
 arrive(){const j=drivingShifts.live(g),t=j.stops[j.step];g.x=t.x;g.y=t.y;g.a=E.direct(E.roads[t.road],t.dir).a;g.v=0;j.leg=t.meters;
 const m=DrivingStreetVisuals.point(E,t,g);
 g.playerAvatar={outside:true,version:1,x:m.x+1,y:m.y,a:g.a,v:0,walkDistance:1,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
 hud();return shifts.inspect(g).ready;},
 depart(){g.playerAvatar=null;hud();},
 };`;
const body=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(' function practicalLoad(',fixture+' function practicalLoad(');
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM||undefined}),page=await browser.newPage({viewport:{width:390,height:754},isMobile:true,hasTouch:true});
const errors=[];page.on("pageerror",e=>{errors.push(e.message);console.error('error',e.message);});
page.setDefaultTimeout(85000);
const state=()=>page.evaluate(()=>qa.get());
const tap=async s=>{const el=page.locator(s);await el.scrollIntoViewIfNeeded({timeout:10000});
 await el.evaluate(b=>b.scrollIntoView({block:'center',behavior:'instant'}));await el.tap({timeout:10000})};

const fit=async s=>assert.ok(await page.locator('#mission-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),s);
try{
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url,{waitUntil:'commit'});await page.waitForFunction(()=>!!window.qa);await tap('#road-quiz-0');
 let count=0;let before=(await state()).balance;
 for(const [width,height,kids] of [[320,640,true],[852,370,false]]){
  await page.setViewportSize({width,height});
  await page.evaluate(k=>qa.reset(k),kids);
  await tap('#missions-toggle');
  
  const ids=await page.locator('.neighbour-card').evaluateAll(nodes=>nodes.map(n=>n.id.slice(10)));
  assert.equal(ids.length,14);
  for(const replyIndex of [0,1])for(const id of ids){
   await fit('board');await tap('#neighbour-'+id);await fit('invitation');
   await tap('#neighbour-reply-'+replyIndex);
   let st=await state();
   assert.ok(st.step!==undefined,'start '+id+' '+JSON.stringify(st));
   for(let n=0;n<5;n++){
    if(await page.locator('#mission-panel').isHidden()){
     assert.ok(await page.evaluate(()=>qa.arrive()));
     await page.locator('#shift-interact').tap({timeout:5000});
    }
    const {widget,seed,reply,step}=await state();
    await fit(id);
    if(widget){
     const act=(a)=>tap('[data-act="'+a+'"]'),a=seed%3,b=(a+1+Math.floor(seed/3)%2)%3;
     const data=()=>page.locator('#neighbour-activity .td-desk').evaluate(n=>({...n.dataset}));
     if(widget==='sort')for(let i=0;i<3;i++)await act('bin-'+Math.floor((Number((await data()).code)-100)/300));
     if(widget==='power'){
      for(let i=0;i<3;i++)for(let n=0;n<4&&!(await page.locator('[data-act=turn-'+i+']').evaluate(b=>b.hasAttribute('data-lit')));n++)await act('turn-'+i);
      await act('light');
     }
     if(widget==='radio'){
      let d=await data(),diff=d.target-d.tuned,key=diff>0?'up':'down';for(let n=Math.abs(diff);n>=5;n-=5)await act(key+'5');
      for(let n=Math.abs(diff)%5;n>0;n--)await act(key);await act('receive');
     }
     if(widget==='photo'){
      for(let n=0;n<4&&Number((await data()).offset);n++)await act(Number((await data()).offset)>0?'east':'west');
      for(let n=0;n<4&&(await data()).zoom!==(await data()).want;n++)await act('zoom');
      await act('shoot');
     }
     if(widget==='load'){
      let arr=(await data()).weights.split(',').map(Number);
      for(const w of arr)await act(w===Math.max(...arr)||w===Math.min(...arr)?'left':'right');
      await act('secure');
     }
     if(widget==='bike'){await act('patch-'+a);for(let i=0;i<(kids?3:4+seed%2);i++)await act('pump');}
     if(widget==='cake'){await act('cream-'+a);await act('fruit-'+((seed+Math.floor(seed/3)+1)%3));await act('pack');}
     if(widget==='music'){let notes=await page.locator('.td-slot').allTextContents();for(const k of notes)await act('beat-'+['Puk','Klap','Tup'].indexOf(k));}
     if(widget==='star'){for(let i=0;i<(kids?3:5);i++)await act('star-'+i);await act('shine');}
     if(widget==='flowers'){for(let i=0;i<(kids?1:2)+seed%2;i++)await act('pick-'+a);for(let i=0;i<(kids?1:2);i++)await act('pick-'+b);await act('give');}
    }else if(reply!==undefined)await tap('#neighbour-answer-'+reply);
    else await tap('#neighbour-give');
    let current=await state();if(current.step===undefined)break;
    if(current.step!==step)await page.evaluate(()=>qa.depart());
   }
   st=await state();assert.equal(st.step,undefined);assert.ok(st.album[id]);assert.ok(st.balance>before);
   before=st.balance;
   console.log('PASS',width,id,st.balance,st.album[id].runs);count++;
   assert.equal(st.album[id].runs,replyIndex+1);assert.equal(st.album[id].reply,replyIndex);
   await tap('#shift-next');await page.evaluate(()=>qa.depart());
  }
  await tap('#mission-close');
 }
 assert.equal(count,56);console.log('COMPLETE',count,errors);assert.deepEqual(errors,[]);
} catch(e){console.log(await state(),await page.locator('#mission-panel').innerText());throw e;}
finally{await browser.close()}
