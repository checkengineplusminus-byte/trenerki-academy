import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';

// Example: node scripts/test-driving-overnight-route.mjs Owidz east /tmp/owidz
// SURVEY_RESUME can point to this drive's checkpoint after an interrupted run.
const [place='Owidz', bearing='east', output] = process.argv.slice(2);
const destination = output ? resolve(output) : mkdtempSync(join(tmpdir(),'trenerki-road-'));
mkdirSync(destination,{recursive:true});
const atlas=worldEngine({population:false}), town=atlas.towns.find(t=>t.name===place);
const headings={east:0,south:Math.PI/2,west:Math.PI,north:-Math.PI/2};
assert.ok(town && Object.hasOwn(headings,bearing),'Expected a town name and east/west/north/south');
const a=headings[bearing], dx=Math.cos(a), dy=Math.sin(a);
const departure=atlas.locate(town.x+dx*741-dy*2.7,town.y+dy*741+dx*2.7,a);
assert.ok(departure,'Find a connected starting street for '+place+' '+bearing);
const initial=atlas.fresh();
Object.assign(initial,atlas.lane(departure.r,departure.dir,departure.dir===1?departure.u:departure.r.len-departure.u),{a:atlas.direct(departure.r,departure.dir).a});
const snapshot=process.env.SURVEY_RESUME?JSON.parse(readFileSync(process.env.SURVEY_RESUME,'utf8')):
 {version:1,world:atlas.WORLD_VERSION,geometryRevision:atlas.ROAD_GEOMETRY_REVISION,vehicle:initial.index,bank:0,zoom:3,game:initial};
const assets=fileURLToPath(new URL('../public/academy/',import.meta.url));
const html=readFileSync(join(assets,'driving-world.html'),'utf8')
 .replace('function save(){','window.roadSurvey=()=>({g,E,running,save});function save(){')
 .replace('function draw(elapsed=1/60){','function draw(elapsed=1/60){if(window.skipSurveyPaint)return;');
assert.ok(html.includes('window.roadSurvey=') && html.includes('if(window.skipSurveyPaint)'));

function installDriver(previous){
 const {g,E,save}=window.roadSurvey();
 const start=E.locate(g.x,g.y,g.a);
 let road=start.r, dir=start.dir, clock=performance.now(), frames=previous?.frames||0, stationary=0, offRoad=0;
 let retreat=null;
 let passUntil=-1, passOffset=0, biggestStep=previous?.biggestStep||0, lastOdometer=g.dist, collisions=previous?.collisions||0, atCrash=!!g.accident;
 const pressed=new Set(), streets=new Set([...(previous?.roadIds||[]),road.id]), junctions=new Set(previous?.junctions), models=new Set(previous?.models), trail=previous?.trail||[], incidents=previous?.incidents||[];
 const approachHistory=[];
 function key(code,down){
  if(down===pressed.has(code))return;
  if(down)pressed.add(code);else pressed.delete(code);
  document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:code==='Space'?' ':code,code,bubbles:true,cancelable:true}));
 }
 function drive(){
  if(g.roadQuiz){const quiz=E.roadQuizQuestion(g);if(quiz)document.getElementById('road-quiz-'+quiz.correct)?.click();}
  if(E.accidentActive(g)||E.policeHold(g)){
   for(const code of [...pressed])key(code,false);
   if(g.accident?.phase==='quiz'){
    const a=g.accident;
    document.getElementById(a.answer?'aid-next':'aid-'+a.orders[a.index].indexOf(0)).click();
   }
   if(E.policeHold(g))document.getElementById('police-release').click();
   return;
  }
  const p=E.projection(road,g.x,g.y),at=dir===1?p.t:road.len-p.t,left=road.len-at;
  const here=E.direct(road,dir),next=here.to.edges.filter(r=>r!==road&&r.name===road.name)
   .map(r=>E.direct(r,r.A===here.to?1:-1)).filter(q=>E.gpsAllowed(q.r,q.dir,g.index))
   .sort((q,r)=>Math.cos(r.a-here.a)-Math.cos(q.a-here.a))[0];
  if(left<50&&here.to.edges.length>=3)junctions.add(here.to.id+' '+[...new Set(here.to.edges.map(r=>r.name))].join(' / '));
  const vehicles=g.traffic.filter(n=>!E.recoveryControls(g,n.id)).map(n=>({
   ...E.npcPoint(n),id:n.id,kind:n.kind,model:n.model,a:E.npcHeading(n),v:n.v,length:E.actorLength(n),width:E.actorWidth(n)
  }));
  const responders=E.recoveryDetails(g).workers.map(n=>({...n,kind:'pedestrian',v:0,length:.65,width:.65}));
  const pedestrians=E.crossingPeopleNear(g,55).filter(p=>p.crossing||p.entering)
   .map(p=>({...p,kind:'pedestrian',v:0,a:g.a,length:.65,width:.65}));
  const actors=[...vehicles,...E.recoveryActors(g),...responders,...pedestrians].map(n=>{
   const local=E.projection(road,n.x,n.y);
   if(Math.hypot(n.x-g.x,n.y-g.y)<120)models.add(n.model||n.kind);
   return {n,pos:n,along:(local.t-p.t)*dir,side:local.side*dir,alignment:Math.cos(n.a-here.a)};
  });
  const nearby=actors.filter(o=>Math.abs(o.along)<50&&Math.abs(o.side-p.side*dir)<8).map(o=>({
   actor:o.n.id,kind:o.n.model||o.n.kind,front:Math.round(o.along*10)/10,side:Math.round((o.side-p.side*dir)*10)/10,
   kmh:Math.round((o.n.v||0)*3.6),alignment:Math.round(o.alignment*100)/100
  }));
  approachHistory.push({metres:Math.round(g.dist*10)/10,kmh:Math.round(g.v*3.6),road:road.id,nearby});
  if(approachHistory.length>15)approachHistory.shift();
  const forward=(g.x-road.A.x)*road.dx*dir+(g.y-road.A.y)*road.dy*dir;
  const sceneAhead=actors.some(o=>o.n.id?.startsWith('recovery-truck-')&&o.along>=0&&o.along<23);
  const behindClear=actors.every(o=>o.along>=0||o.along< -19||Math.abs(o.side-p.side*dir)>2.8);
  if(!retreat&&stationary>3&&sceneAhead&&behindClear)retreat={from:forward};
  if(retreat){
   const backing=behindClear&&forward>retreat.from-11;
   key('ArrowUp',false);key('ArrowLeft',false);key('ArrowRight',false);
   key('KeyB',!backing);key('ArrowDown',backing&&g.v> -1.8);
   if(!backing&&Math.abs(g.v)<.15)retreat=null;
   return;
  }
  key('ArrowDown',false);
  const ahead=actors.filter(o=>Math.abs(o.side)<road.width*.6);
  const oncoming=ahead.filter(o=>o.alignment<-.5&&o.along>=-10&&o.side<.7);
  const gap=Math.min(Infinity,...oncoming.map(o=>o.along));
  const incidentLane=-road.width*.25;
  const clearBypass=actors.every(o=>o.along< -12||o.along>Math.max(55,(o.n.v||0)*8)||Math.abs(o.side-incidentLane)>(o.n.width||1.8)/2+1.4);
  const passingIncident=sceneAhead&&!behindClear&&stationary>6&&clearBypass&&!road.oneway&&(left>40||here.to.edges.length===2);
  if(passingIncident){passUntil=g.dist+48;passOffset=incidentLane;}
  const slow=ahead.filter(o=>o.alignment>-.2&&o.side>-.2&&o.along>-10&&o.along<Math.max(25,g.v*2+15)&&o.n.v<9.8)
   .sort((a,b)=>a.along-b.along)[0];
  if(slow&&(slow.n.kind==='cycle'||slow.n.v<.4&&stationary>8)&&!sceneAhead&&!road.urban&&!road.oneway&&gap>200&&(left>40||here.to.edges.length<3)){
   passUntil=g.dist+Math.max(16,slow.along+16);
   passOffset=slow.n.kind==='cycle'?.35:-1.65;
  }
  if(gap<65&&!clearBypass&&(!slow||slow.along>12||slow.along<-6||p.side*dir>=1))passUntil=-1;
  const passing=g.dist<passUntil, offset=passing?passOffset:road.width*.25;
  const look=at+Math.max(6,g.v*1.05);
  const targetRoad=look>road.len&&next?next:here;
  const targetAt=targetRoad===here?Math.min(road.len,Math.max(0,look)):look-road.len;
  const aim=passing?E.lane(targetRoad.r,targetRoad.dir,targetAt,passOffset):E.workLane(targetRoad.r,targetRoad.dir,targetAt);
  const steer=E.ang(Math.atan2(aim.y-g.y,aim.x-g.x)-g.a);
  let speed=Math.min(passing?9:22,E.drivingLimit({r:road,dir,u:p.u},g.index)/3.6-.8);
  function slowBefore(distance,leaderSpeed,heavy=false){
   const buffer=(heavy?6:4)+Math.max(0,g.v)*(heavy?2:1.35);
   speed=Math.min(speed,Math.sqrt(leaderSpeed**2+4*Math.max(0,distance-buffer)));
   if(distance<buffer)speed=Math.min(speed,Math.max(0,leaderSpeed+(distance-buffer)*.6));
  }
  if(left>5&&left<85&&E.rule(road,dir)==='light'&&E.light(here.to,g.worldT,road)!=='green')slowBefore(left-4,0);
  if(left>0&&left<33&&here.to.type&&g.passWarning?.startsWith('Nie wjeżdżaj na skrzyżowanie'))slowBefore(left-E.approachStopDistance(road,dir),0);
  for(const o of actors){
   // The driver must already be clear of a cyclist before accelerating into a pass.
   // Use the actual and intended lateral positions, not just the target lane.
   if(o.along>0&&o.along<115&&o.alignment>-.30){
    const clearance=E.vehicle(g.index).width/2+(o.n.width||1.8)/2+(o.n.kind==='cycle'?1.25:.65);
    const actual=p.side*dir, low=Math.min(actual,offset)-clearance,high=Math.max(actual,offset)+clearance;
    if(o.side>=low&&o.side<=high){
     slowBefore(o.along-(o.n.length||4.6)/2-E.playerLength(g)/2,Math.max(0,(o.n.v||0)*o.alignment),o.n.length>=7);
    }
   }
   const x=o.pos.x-g.x,y=o.pos.y-g.y,front=x*Math.cos(g.a)+y*Math.sin(g.a),side=-x*Math.sin(g.a)+y*Math.cos(g.a);
   if(front<=0||front>100||Math.abs(side)>1.32+(o.n.width||1.7)/2)continue;
   if(Math.abs(o.side-offset)>1.3+(o.n.width||1.7)/2+(o.n.kind==='cycle'?.65:0)){
    if(Math.abs(side)<1.4&&front<13)speed=Math.min(speed,2.3);
    continue;
   }
   const length=o.n.length||4.6;
   slowBefore(front-length/2-2.4,Math.max(0,o.n.v*Math.cos(o.n.a-g.a)),length>=7);
  }
  if(passing&&passOffset===incidentLane&&clearBypass&&speed<1.2&&actors.every(o=>o.along<=0||o.along-(o.n.length||4.6)/2-E.playerLength(g)/2>3||Math.abs(o.side-p.side*dir)>(o.n.width||1.8)/2+1.4))speed=1.2;
  key('ArrowLeft',steer<-.024);key('ArrowRight',steer>.024);
  if(!window.roadSurvey().running&&speed>.15)key('ArrowUp',false);
  key('ArrowUp',g.v<speed-.05&&speed>.15);key('KeyB',g.v>speed+.30||speed<.15&&g.v>.03);
  if(next&&left<.8&&Math.abs(E.ang(g.a-next.a))<.8){road=next.r;dir=next.dir;streets.add(road.id);}
 }
 window.runSurveyBatch=()=>{
  for(let i=0;i<60;i++){
   const entrySpeed=g.v;
   drive();
   // Feed the normal browser frame clock in 200 ms slices. Each slice still
   // runs the game's eight 25 ms physics steps, traffic, controls and HUD.
   window.skipSurveyPaint=++frames%13!==0&&i!==59;
   clock+=200;window.surveyFrame(clock);
   const travelled=g.dist-lastOdometer;lastOdometer=g.dist;
   stationary=travelled<.01?stationary+.2:0;offRoad=g.off?offRoad+.2:0;
   biggestStep=Math.max(biggestStep,travelled);
   if(g.accident&&!atCrash){
    collisions++;
    const other=g.accident.wreck||g.accident.victim;
    const approach=approachHistory.map(({nearby,...sample})=>({...sample,other:nearby.find(n=>n.actor===other?.id)||null}));
    incidents.push({metres:Math.round(g.dist),x:Math.round(g.x),y:Math.round(g.y),kmh:Math.round(entrySpeed*3.6),actor:other?.id,kind:other?.model||other?.kind,approach});
   }
   atCrash=!!g.accident;
   if(frames%50===0)trail.push([Math.round(g.x),Math.round(g.y),Math.round(g.dist)]);
   if(g.done||stationary>185||offRoad>4||g.dist>=20000)break;
  }
  window.skipSurveyPaint=false;save();
  return {metres:g.dist,x:g.x,y:g.y,road:road.name,worldSeconds:g.t,frames,biggestStep,collisions,stationary,offRoad,
   done:g.done,roadIds:[...streets],junctions:[...junctions],models:[...models],trail,incidents,events:g.events.slice(-15)};
 };
}

const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({viewport:{width:970,height:640},timezoneId:'Europe/Oslo'}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.addInitScript(s=>{
  localStorage.setItem('trenerki-world-3',JSON.stringify(s));
  window.requestAnimationFrame=fn=>{window.surveyFrame=fn;return 1;};
 },snapshot);
 await page.route('http://drive.test/academy/**',route=>{
  const name=new URL(route.request().url()).pathname.slice('/academy/'.length);
  if(name==='survey.html')return route.fulfill({contentType:'text/html',body:html});
  const filename=resolve(assets,name);
  if(!filename.startsWith(assets)||!existsSync(filename))return route.fulfill({status:404,body:''});
  return route.fulfill({contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'application/octet-stream',body:readFileSync(filename)});
 });
 await page.goto('http://drive.test/academy/survey.html');
 const resumeReport=process.env.SURVEY_RESUME?join(resolve(process.env.SURVEY_RESUME,'..'),'survey.json'):null;
 let previous=snapshot.survey;
 if(!previous&&resumeReport&&existsSync(resumeReport)){
  const candidate=JSON.parse(readFileSync(resumeReport,'utf8'));
  if(candidate.place===place&&candidate.bearing===bearing&&Math.abs(candidate.metres-snapshot.game.dist)<.01)previous=candidate;
 }
 await page.evaluate(installDriver,previous||null);
 let result;
 for(let batch=0;batch<550;batch++){
  result=await page.evaluate(()=>window.runSurveyBatch());
  const ended=result.done||result.offRoad>4||result.stationary>185||result.metres>=20000;
  if(batch%10===0||ended){
   const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
   writeFileSync(join(destination,'checkpoint.json'),JSON.stringify({...checkpoint,survey:result}));
   await page.screenshot({path:join(destination,'drive-'+String(batch).padStart(3,'0')+'.png')});
   console.log(place,bearing,Math.round(result.metres)+' m',result.road);
  }
  if(ended)break;
 }
 writeFileSync(join(destination,'survey.json'),JSON.stringify({place,bearing,...result,errors},null,2));
 console.log('Evidence:',destination);
 assert.deepEqual(errors,[]);
 assert.ok(result.biggestStep<20,'Discontinuous odometer during this browser session');
 assert.ok(result.metres>=20000,'Incomplete drive. Inspect the screenshot, events and saved checkpoint.');
}finally{await browser.close();}
