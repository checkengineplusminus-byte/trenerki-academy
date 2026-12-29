// Deterministic starting locations and a controlled clock in a disposable
// browser. The generated registry, walking paths, items, saves and UI are real.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const host=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
const url=host+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const marker=' function practicalLoad(';
assert.equal(html.split(marker).length,2);
const fixture=`
  window.__neighbors={
   step(){frame(last?last+100:1000);},
   chat(){
    g.worldT=new Date(2026,11,15,9,15).getTime()/1000;
    let clock=1000000;
    life.heartbeat(clock,false);
    const list=life.residents(E.walkersNear(g,100));
    for(const p of list){
     if(!p.residentId)continue;
     for(const dir of [-1,1]){
      const pos=E.orientedPoint(p.x,p.y,p.a,dir*1.4,0);
      if(E.pedestrianSceneBodies(g,pos.x,pos.y,10).some(b=>E.pedestrianClearance(pos,b)<.35))continue;
      Object.assign(g.playerAvatar,pos,{a:p.a});clearInterpolation();life.heartbeat(clock+=1100,false);
      life.refresh();
      if(document.querySelector('#drive-life-ask'))return p.residentId;
     }
    }
    throw Error('Expected nearby resident in the starting district');
   },
   parking(){
    const a=TrenerkiDrivingLife.createAssistance(E);
    for(const car of E.parkedCars){
     if(!Number.isInteger(car.site))continue;
     Object.assign(g,E.orientedPoint(car.x,car.y,car.a,13,0),{a:car.a});
     const start=E.orientedPoint(car.x,car.y,car.a,0,E.actorWidth(car)/2+.75);
     const pick=E.orientedPoint(g.x,g.y,g.a,0,E.vehicle(g.index).width/2+.8);
     if([start,pick].some(pos=>E.pedestrianSceneBodies(g,pos.x,pos.y,10).some(b=>E.pedestrianClearance(pos,b)<.35)))continue;
     if(E.propertySegmentClear(pick,g,null,.1,false)===false)continue;
     Object.assign(g.playerAvatar,start,{a:g.a,walkDistance:20,parked:{x:g.x,y:g.y,a:g.a,index:g.index}});
     const event=a.scan(g,0,true);
     if(event?.id!==car.id||!event.equipment?.close)continue;
     clearInterpolation();life.refresh();
     return {start,pick,tool:a.items.indexOf(event.equipment.item)};
    }
    throw Error('No valid site for equipment handoff');
   },
   to(pos){Object.assign(g.playerAvatar,pos);clearInterpolation();life.refresh();},
   state(){return {id:g.lastConversation,stage:g.streetAid?.stage,day:g.assistedDay,bank:g.bank};}
  };
`;
const body=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(marker,fixture+marker);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const mobile of [true,false]){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:800};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
  const tap=id=>mobile?page.locator('#'+id).tap():page.locator('#'+id).click();
  const state=()=>page.evaluate(()=>window.__neighbors.state());
  await page.goto(url,{waitUntil:'commit'});
  await page.waitForFunction(()=>!!window.__neighbors,null,{timeout:120000});
  await tap('road-quiz-0');
  await page.evaluate(()=>window.__neighbors.step());
  await tap('seat-toggle');
  await page.evaluate(()=>window.__neighbors.step());
  await tap('world-actions');
  await page.waitForFunction(()=>/lokali, [1-9]/.test(document.querySelector('#drive-life-world').textContent));
  const bank=(await state()).bank;
  await page.evaluate(()=>window.__neighbors.chat());
  await tap('drive-life-ask');
  assert.match((await state()).id,/^resident:/);
  await tap('drive-life-directions');
  assert.ok(await page.locator('#drive-life-chat-cpn').isVisible());
  const job=await page.evaluate(()=>window.__neighbors.parking());
  await tap('drive-aid-accept');
  assert.equal((await state()).stage,'fetch');
  await page.evaluate(p=>window.__neighbors.to(p),job.pick);
  await tap('drive-aid-tool-'+(job.tool+1)%3);
  assert.equal((await state()).stage,'fetch');
  await tap('drive-aid-tool-'+job.tool);
  assert.equal((await state()).stage,'return');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')).game.streetAid.stage),'return');
  await page.evaluate(p=>window.__neighbors.to(p),job.start);
  await tap('drive-aid-deliver');
  const done=await state();
  assert.ok(done.day);assert.equal(done.stage,undefined);assert.equal(done.bank,bank);
  assert.ok(await page.locator('#drive-life-assistance').isHidden());
  assert.deepEqual(errors,[]);
  console.log('PASS',viewport.width,'resident, local directions, equipment selection, persisted return trip and delivery');
  await page.close();
 }
}finally{await browser.close();}
