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

// The plan supplies steering targets only; distance is always the game odometer.
const sweep=25500, margin=1000;
const horizontal=bearing==='east'||bearing==='west';
const startAxis=horizontal?town.x:town.y, sign=horizontal?Math.sign(dx):Math.sign(dy);
const forward=Math.min(sweep,sign>0?atlas.SIZE-margin-startAxis:startAxis-margin);
const side=Math.sqrt(sweep**2-forward**2)*Math.sign(atlas.SIZE/2-(horizontal?town.y:town.x)||1);
const destinationRoad=atlas.gpsTarget(town.x+dx*forward+(horizontal?0:side),town.y+dy*forward+(horizontal?side:0),atlas.defaultVehicle);
const itinerary=atlas.gpsPlan(departure,destinationRoad,atlas.defaultVehicle)?.legs;
assert.ok(itinerary?.length,'No connected road towards the selected destination');
function installDriver({previous,itinerary}){
 const {g,E,save}=window.roadSurvey();

 let leg=previous?.routeLeg??0;
 if(previous&&!Number.isInteger(previous.routeLeg)){
  const near=itinerary.map((l,i)=>({i,dist:E.projection(E.roads[l.road],g.x,g.y).dist})).sort((a,b)=>a.dist-b.dist);
  leg=near[0].i;
 }
 let road=E.roads[itinerary[leg].road], dir=itinerary[leg].dir, clock=performance.now(), frames=previous?.frames||0, stationary=0, offRoad=0;
 let retreat=null, lastRetreat=previous?.lastRetreat;
 let maxPositionStep=previous?.maxPositionStep||0;
 let passUntil=-1, passOffset=0, biggestStep=previous?.biggestStep||0, lastOdometer=g.dist, collisions=previous?.collisions||0, atCrash=!!g.accident;
 const pressed=new Set(), streets=new Set([...(previous?.roadIds||[]),road.id]), junctions=new Set(previous?.junctions), models=new Set(previous?.models), trail=previous?.trail||[], incidents=previous?.incidents||[];
 const approachHistory=[],faults=previous?.faults||[];
 function key(code,down){
  if(down===pressed.has(code))return;
  if(down)pressed.add(code);else pressed.delete(code);
  document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:code==='Space'?' ':code,code,bubbles:true,cancelable:true}));
 }
 function twoWheeler(n){return n.kind==="cycle"||["bike","heavybike","moped","scooter"].includes(E.classicProfile(n.model)?.style);}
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
  // A tight exit can reach the next carriageway before the projection onto
  // the last roundabout chord reaches its end. Reacquire only a nearby leg.
  const actual=E.locate(g.x,g.y,g.a);
  if(actual&&actual.r!==road&&Math.abs(E.ang(g.a-E.direct(actual.r,actual.dir).a))<1){
   const ahead=itinerary.slice(leg+1,leg+5).findIndex(l=>l.road===actual.r.id&&l.dir===actual.dir);
   const along=actual.dir===1?actual.u:actual.r.len-actual.u;
   if(ahead>=0&&along>1.4){leg+=ahead+1;road=actual.r;dir=actual.dir;streets.add(road.id);}
  }
  const p=E.projection(road,g.x,g.y),at=dir===1?p.t:road.len-p.t,left=road.len-at;
  const here=E.direct(road,dir),nextLeg=itinerary[leg+1],next=nextLeg&&E.direct(E.roads[nextLeg.road],nextLeg.dir);
  if(left<50&&here.to.edges.length>=3)junctions.add(here.to.id+' '+[...new Set(here.to.edges.map(r=>r.name))].join(' / '));
  const enteringRing=next?.r.feature.roundabout&&!road.feature.roundabout;
  let signalAhead=0;
  if(road.feature.roundabout){
   for(let i=leg+1,until=left;i<itinerary.length&&until<13;i++){
    const out=E.roads[itinerary[i].road];if(!out.feature.roundabout){signalAhead=1;break;}
    if(i>leg+1&&E.direct(out,itinerary[i].dir).from.edges.some(r=>!r.feature.roundabout))break;
    until+=out.len;
   }
  }else if(next&&!enteringRing&&left<Math.min(24,Math.max(10,g.v*2.8))){
   const angle=E.ang(next.a-here.a);if(Math.abs(angle)>.42)signalAhead=Math.sign(angle);
  }
  if(signalAhead&&g.signal!==signalAhead){
   const code=signalAhead>0?'KeyX':'KeyZ';key(code,true);key(code,false);
  }
  const vehicles=g.traffic.filter(n=>!E.recoveryControls(g,n.id)).map(n=>({
   ...E.npcPoint(n),id:n.id,road:n.road,dir:n.dir,kind:n.kind,model:n.model,a:E.npcHeading(n),v:n.v,length:E.actorLength(n),width:E.actorWidth(n)
  }));
  const responders=E.recoveryDetails(g).workers.map(n=>({...n,kind:'pedestrian',v:0,a:g.a,length:.65,width:.65}));
  const pedestrians=E.crossingPeopleNear(g,55).filter(p=>p.crossing||p.entering)
   .map(p=>({...p,kind:'pedestrian',v:0,a:g.a,length:.65,width:.65}));
  const riders=E.cyclePathRidersNear(g,65).filter(n=>n.crossing||n.entering).map(n=>({...n,length:1.8,width:.65}));
  const actors=[...riders,...vehicles,...E.recoveryActors(g),...responders,...pedestrians].map(n=>{
   const local=E.projection(road,n.x,n.y);
   if(Math.hypot(n.x-g.x,n.y-g.y)<120)models.add(n.model||n.kind);
   return {n,pos:n,along:(local.t-p.t)*dir,side:local.side*dir,alignment:Math.cos(n.a-here.a)};
  });
  const nearby=actors.filter(o=>Math.abs(o.along)<50&&Math.abs(o.side-p.side*dir)<45).map(o=>({
   actor:o.n.id,kind:o.n.model||o.n.kind,front:Math.round(o.along*10)/10,side:Math.round((o.side-p.side*dir)*10)/10,
   kmh:Math.round((o.n.v||0)*3.6),alignment:Math.round(o.alignment*100)/100
  }));
  approachHistory.push({metres:Math.round(g.dist*10)/10,kmh:Math.round(g.v*3.6),road:road.id,nearby});
  if(approachHistory.length>15)approachHistory.shift();
  const detour=E.drivableLocation(g);
  if(detour?.detour&&detour.dir===dir&&g.roadSupport.path.length-detour.pathD>2){
   const path=g.roadSupport.path;
   const aim=E.travelPose(path,detour.pathD+4);
   const angle=E.ang(Math.atan2(aim.y-g.y,aim.x-g.x)-g.a);
   let safeSpeed=g.handoverContacts?.length?1:3;
   for(let d=.5;d<=12;d+=.75){
    const pos=E.travelPose(path,detour.pathD+d);
    const occupied=actors.some(({n})=>{
     const distance=Math.hypot(n.x-g.x,n.y-g.y);
     if(distance>25)return false;
     // After a rear impact, the car can creep forward to separate the bodies.
     if(g.handoverContacts?.includes(n.id)&&n.v===0&&
        (n.x-g.x)*Math.cos(g.a)+(n.y-g.y)*Math.sin(g.a)<0&&
        Math.hypot(n.x-pos.x,n.y-pos.y)>distance)return false;
     // A stationary rider beside the rear bumper can already be inside the
     // clearance margin. Move away only while the real bodies stay separate.
     if(n.kind==='cycle'&&n.v<.05&&(n.x-g.x)*Math.cos(g.a)+(n.y-g.y)*Math.sin(g.a)<0&&
        Math.hypot(n.x-pos.x,n.y-pos.y)>distance&&
        !E.npcContact({...pos,length:E.playerLength(g)+.25,width:E.vehicle(g.index).width+.3},n))return false;
     if((n.x-g.x)*Math.cos(g.a)+(n.y-g.y)*Math.sin(g.a)<-(E.playerLength(g)+n.length)/2-1)return false;
     return E.npcContact({...pos,length:E.playerLength(g)+.25,width:E.vehicle(g.index).width+(twoWheeler(n)?2.5:.3)},n);
    });
    if(occupied){safeSpeed=Math.min(safeSpeed,Math.sqrt(4*Math.max(0,d-1)));break;}
   }
   key('ArrowDown',false);key('ArrowLeft',angle<-.025);key('ArrowRight',angle>.025);
   key('KeyB',g.v>safeSpeed+.12);key('ArrowUp',safeSpeed>.15&&g.v<safeSpeed-.08);
   return;
  }
  const forward=(g.x-road.A.x)*road.dx*dir+(g.y-road.A.y)*road.dy*dir;
  const sceneAhead=!road.feature.roundabout&&actors.some(o=>String(o.n.id).startsWith('recovery-truck-')&&o.along>=0&&o.along<23&&Math.abs(o.side-p.side*dir)<(o.n.width+E.vehicle(g.index).width)/2+1.5);
  const behindClear=actors.every(o=>o.along>=0||o.along< -19||Math.abs(o.side-p.side*dir)>2.8);
  const alreadyRetreated=lastRetreat&&Math.hypot(g.x-lastRetreat.x,g.y-lastRetreat.y)<32;
  if(!retreat&&!alreadyRetreated&&stationary>3&&sceneAhead&&behindClear){
   retreat={from:forward};lastRetreat={x:g.x,y:g.y};
  }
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
  const passingIncident=sceneAhead&&(alreadyRetreated||!behindClear)&&stationary>6&&clearBypass&&!road.oneway&&(left>40||here.to.edges.length===2);
  if(passingIncident){passUntil=g.dist+48;passOffset=incidentLane;}
  const emergency=E.emergencyApproach(g,actual);
  const slow=ahead.filter(o=>o.alignment>-.2&&o.side>-.2&&o.along>-10&&o.along<Math.max(25,g.v*2+15)&&o.n.v<9.8)
   .sort((a,b)=>a.along-b.along)[0];
  if(!emergency&&slow&&slow.along>0&&(slow.n.kind==='cycle'||slow.n.v<.4&&stationary>8)&&!sceneAhead&&!road.urban&&!road.oneway&&gap>200&&(left>40||here.to.edges.length<3)){
   passUntil=g.dist+Math.max(16,slow.along+16);
   passOffset=slow.n.kind==='cycle'?.3:-1.65;
  }
  if(passOffset<E.vehicle(g.index).width/2&&gap<65&&!clearBypass&&(!slow||slow.along>12||slow.along<-6||p.side*dir>=1))passUntil=-1;
  // On a wide lane a stopped rider can be cleared without crossing the centre
  // line. Check the spare width against both the bicycle and opposing traffic.
  if(!emergency&&!sceneAhead&&!road.urban&&!road.oneway&&stationary>3&&(left>40||here.to.edges.length===2)){
   const rider=ahead.find(o=>o.n.kind==='cycle'&&o.alignment>.8&&o.n.v<.4&&o.along>0&&o.along<24);
   const ownHalf=E.vehicle(g.index).width/2,inside=ownHalf+.25;
   if(rider&&rider.side-inside>=ownHalf+rider.n.width/2+1.85&&
      actors.every(o=>o.alignment>-.5||o.along< -8||o.along>65||inside-o.side>ownHalf+(o.n.width||1.8)/2+1)){
    passOffset=inside;passUntil=g.dist+rider.along+12;
   }
  }
  const passing=g.dist<passUntil;
  let offset=passing?passOffset:road.width*.25;
  const crossingWrecks=E.recoveryActors(g).filter(n=>Math.abs(Math.cos(n.a-here.a))<.65);
  for(const n of crossingWrecks){
   const q=E.projection(road,n.x,n.y),ahead=(q.t-p.t)*dir;
   if(ahead< -5||ahead>32)continue;
   const halfSpan=(Math.abs(Math.sin(n.a-here.a))*n.length+Math.abs(Math.cos(n.a-here.a))*n.width)/2;
   const clearRight=q.side*dir+halfSpan+E.vehicle(g.index).width/2+.65;
   if(clearRight>offset&&clearRight<road.width/2-E.vehicle(g.index).width/2-.15)offset=clearRight;
  }
  const circle=road.feature.roundabout||next?.r.feature.roundabout&&left<45;
  let targetRoad=here,targetAt=at+(circle?3.6:Math.max(4,g.v*.8)),targetLeg=leg;
  while(targetAt>targetRoad.r.len&&targetLeg+1<itinerary.length){
   targetAt-=targetRoad.r.len;const l=itinerary[++targetLeg];targetRoad=E.direct(E.roads[l.road],l.dir);
  }
  const aim=E.ringPose(targetRoad.r,targetAt)||(passing||offset>road.width*.25+.01?E.lane(targetRoad.r,targetRoad.dir,targetAt,offset):E.workLane(targetRoad.r,targetRoad.dir,targetAt));
  const steer=E.ang(Math.atan2(aim.y-g.y,aim.x-g.x)-g.a);
  let speed=Math.min(circle?3.4:passing?9:22,E.drivingLimit({r:road,dir,u:p.u},g.index)/3.6-.8);
  if(g.roadSupport?.phase==='open'){
   // At the taper the ordinary lane overlaps the signed 20 km/h detour again.
   const look=E.orientedPoint(g.x,g.y,g.a,Math.max(8,g.v*1.8));
   if(detour?.detour||E.roadSupportLocation(g,look.x,look.y))speed=Math.min(speed,20/3.6-.8);
  }
  if(emergency?.same)speed=Math.min(speed,emergency.gap<40?2:5);
  if(Math.abs(steer)>.45)speed=Math.min(speed,3.2);
  function slowBefore(distance,leaderSpeed,heavy=false){
   const buffer=(heavy?6:4)+Math.max(0,g.v)*(heavy?2:1.35);
   speed=Math.min(speed,Math.sqrt(leaderSpeed**2+4*Math.max(0,distance-buffer)));
   if(distance<buffer)speed=Math.min(speed,Math.max(0,leaderSpeed+(distance-buffer)*.6));
  }
  // Hold behind a rider whenever the current car body has too little lateral clearance.
  for(const o of ahead){
   if(!twoWheeler(o.n)||o.alignment<.65||o.along< -6||o.along>60)continue;
   const longitudinal=(o.n.x-g.x)*Math.cos(g.a)+(o.n.y-g.y)*Math.sin(g.a);
   const angle=o.n.a-g.a,nearEnd=(o.n.length*Math.abs(Math.cos(angle))+o.n.width*Math.abs(Math.sin(angle)))/2;
   if(longitudinal+nearEnd< -E.playerLength(g)/2-.6&&o.n.v<=Math.max(0,g.v)+.1)continue;
   const gap=Math.abs(o.side-p.side*dir)-(E.vehicle(g.index).width+o.n.width)/2;
   if(gap<1.8){
    if(o.along<=Math.max(14,2*g.v))speed=Math.min(speed,Math.max(0,o.n.v-.8));
    else slowBefore(o.along-E.playerLength(g)/2-o.n.length/2,o.n.v,true);
   }
  }
  // Look along the crossing street before the junction comes into braking range.
  if(here.to.edges.length>=3&&left>0&&left<85&&!road.feature.roundabout){
   for(const o of actors){
    if(Math.abs(o.alignment)>.6||o.along<0||Math.abs(o.along-left)>14||!(o.n.v>1))continue;
    const lateralVelocity=Math.sin(o.n.a-here.a)*o.n.v;
    const arrival=(p.side*dir-o.side)/lateralVelocity;
    const travelTime=o.along/Math.max(2.5,g.v);
    if(arrival>=-1.5&&arrival<7&&travelTime<arrival+2.5)
     slowBefore(o.along-(o.n.width||2)/2-E.playerLength(g)/2,0);
   }
  }
  const work=E.workControl(road,dir,at,g.worldT,g.traffic.filter(n=>n.road===road.id).map(n=>({...E.npcPoint(n),n,road:n.road,dir:n.dir,id:n.id})),null,E.playerLength(g));
  if(work?.stop)slowBefore(work.gap,0);
  for(const tram of E.tramsNear(g,160)){
   const pos=E.projection(road,tram.x,tram.y),forward=(pos.t-p.t)*dir;
   if(forward<=0||forward>65)continue;
   const angle=tram.a-here.a,across=Math.sin(angle);
   if(Math.abs(across)<.6)continue;
   const side=(pos.side-p.side)*dir,future=side+across*tram.v*5;
   if(Math.min(side,future)<16&&Math.max(side,future)>-16)slowBefore(forward-4,0);
  }
  if(left>5&&left<85&&E.rule(road,dir)==='light'&&E.light(here.to,g.worldT,road)!=='green')slowBefore(left-4,0);
  if(left>0&&left<33&&here.to.type&&!road.feature.roundabout){
   const toLine=left-E.approachStopDistance(road,dir);
   const warning=g.passWarning||'';
   const giveWay=warning.startsWith('Nie wjeżdżaj na skrzyżowanie')||warning.startsWith('Ustąp pojazd')||warning.startsWith('Skrzyżowanie: pojazd nadjeżdża z prawej');
   const queued=next&&E.exitQueueBlocked(next,vehicles,'player',E.playerLength(g),E.vehicle(g.index).width,0);
   if(toLine>=0&&(giveWay||queued))slowBefore(toLine,0);
  }
  // A stopped vehicle at a feeder may project onto the straight chord of the
  // ring. Check the swept curve up to the next exit before treating it as a leader.
  const ringSweep=[];
  const origin=road.feature.roundabout&&E.ringPose(road,at);
  if(origin){
   for(let d=0;d<=16;d++){
    let along=at+d,segment=here,i=leg;
    while(along>segment.r.len&&i+1<itinerary.length){
     along-=segment.r.len;const l=itinerary[++i];segment=E.direct(E.roads[l.road],l.dir);
    }
    const pos=E.ringPose(segment.r,along)||{...E.lane(segment.r,segment.dir,along),a:segment.a};
    const residual=Math.max(0,1-d/8);
    ringSweep.push({x:pos.x+(g.x-origin.x)*residual,y:pos.y+(g.y-origin.y)*residual,
     a:pos.a+E.ang(g.a-origin.a)*residual,length:E.playerLength(g)+.7,width:E.vehicle(g.index).width+.7});
   }
  }
  for(const o of actors){
   if(ringSweep.length&&o.n.v<.15&&Number.isInteger(o.n.road)&&!E.roads[o.n.road]?.feature.roundabout&&
      ringSweep.every(body=>!E.npcContact(body,{...o.n,width:(o.n.width||1.8)+(o.n.kind==='cycle'?2.6:.4)})))continue;
   // The driver must already be clear of a cyclist before accelerating into a pass.
   // Use the actual and intended lateral positions, not just the target lane.
   if(o.along>0&&o.along<115&&o.alignment>-.30){
    const sine=Math.sqrt(Math.max(0,1-o.alignment**2)),width=o.n.width||1.8,length=o.n.length||4.6;
    const clearance=E.vehicle(g.index).width/2+(width*Math.abs(o.alignment)+length*sine)/2+(twoWheeler(o.n)?1.45:.45);
    const actual=p.side*dir, low=Math.min(actual,offset)-clearance,high=Math.max(actual,offset)+clearance;
    if(o.side>=low&&o.side<=high){
     slowBefore(o.along-(length*Math.abs(o.alignment)+width*sine)/2-E.playerLength(g)/2,Math.max(0,(o.n.v||0)*o.alignment),o.n.length>=7);
    }
   }
   const x=o.pos.x-g.x,y=o.pos.y-g.y,front=x*Math.cos(g.a)+y*Math.sin(g.a),side=-x*Math.sin(g.a)+y*Math.cos(g.a);
   if(front<=0||front>100||Math.abs(side)>1.32+(o.n.width||1.7)/2)continue;
   if(Math.abs(o.side-offset)>1.3+(o.n.width||1.7)/2+(o.n.kind==='cycle'?.65:0)){
    if(Math.abs(side)<1.4&&front<13)speed=Math.min(speed,2.3);
    continue;
   }
   const length=o.n.length||4.6;
   slowBefore(front-length/2-2.4,Math.max(0,(o.n.v||0)*Math.cos((o.n.a??g.a)-g.a)),length>=7);
  }
  if(passing&&passOffset===incidentLane&&clearBypass&&speed<1.2&&actors.every(o=>o.along<=0||o.along-(o.n.length||4.6)/2-E.playerLength(g)/2>3||Math.abs(o.side-p.side*dir)>(o.n.width||1.8)/2+1.4))speed=1.2;
  const requestRing=enteringRing&&left<=11&&left>=0||road.feature.roundabout&&next&&!next.r.feature.roundabout&&left<6;
  // A steering correction at a straight-through junction can engage the turn
  // assistant on the side street. Hold the current lane across that junction.
  const straightThrough=next&&here.to.edges.length>2&&left>=0&&left<26&&!circle&&
   Math.abs(E.ang(next.a-here.a))<.15&&Math.abs(E.ang(g.a-here.a))<.1&&Math.abs(p.side*dir-offset)<.65;
  const guiding=straightThrough||g.turnAssist&&(enteringRing||road.feature.roundabout||E.roads[g.turnAssist.inRoad]?.feature.roundabout);
  key('ArrowLeft',!guiding&&!requestRing&&steer<-.024);key('ArrowRight',!guiding&&(requestRing||steer>.024));
  if(!window.roadSurvey().running&&speed>.15)key('ArrowUp',false);
  key('ArrowUp',g.v<speed-.05&&speed>.15);key('KeyB',g.v>speed+(circle&&speed>=2.5?2.2:.30)||speed<.15&&g.v>.03);
  if(next&&left<.7){leg++;road=next.r;dir=next.dir;streets.add(road.id);}
 }
 window.runSurveyBatch=()=>{
  for(let i=0;i<60;i++){
   const entrySpeed=g.v,lastEvent=g.events.at(-1),fromX=g.x,fromY=g.y;
   drive();
   // Keep the regular physics substeps and give the driver more steering samples on tight curves.
   window.skipSurveyPaint=++frames%13!==0&&i!==59;
   const nearRing=road.feature.roundabout||E.direct(road,dir).to.type==='roundabout';
   const dt=nearRing||g.off||g.turnAssist||road.len<80 ? .05 : .2;
   clock+=dt*1000;window.surveyFrame(clock);
   const newest=g.events.at(-1);
   if(newest&&newest!==lastEvent&&newest.roadPenalty){faults.push({message:newest.msg,metres:g.dist,x:g.x,y:g.y,heading:g.a,road:road.id,leg,approach:approachHistory.slice(-3)});}
   const travelled=g.dist-lastOdometer;lastOdometer=g.dist;
   stationary=travelled<.01?stationary+dt:0;offRoad=g.off?offRoad+dt:0;
   biggestStep=Math.max(biggestStep,travelled);
   maxPositionStep=Math.max(maxPositionStep,Math.hypot(g.x-fromX,g.y-fromY));
   if(g.accident&&!atCrash){
    collisions++;
    const other=g.accident.wreck||g.accident.victim||E.playerContacts(g,E.tramsNear(g,90))[0];
    const approach=approachHistory.map(({nearby,...sample})=>({...sample,other:nearby.find(n=>n.actor===other?.id)||null}));
    incidents.push({metres:Math.round(g.dist),x:Math.round(g.x),y:Math.round(g.y),kmh:Math.round(entrySpeed*3.6),actor:other?.id,kind:other?.model||other?.kind,approach});
   }
   atCrash=!!g.accident;
   if(frames%50===0)trail.push([Math.round(g.x),Math.round(g.y),Math.round(g.dist)]);
   if(g.done||stationary>185||offRoad>4||g.dist>=20000)break;
  }
  window.skipSurveyPaint=false;save();
  return {routeLeg:leg,lastRetreat,faults,metres:g.dist,x:g.x,y:g.y,road:road.name,worldSeconds:g.t,frames,biggestStep,maxPositionStep,collisions,stationary,offRoad,
   done:g.done,roadIds:[...streets],junctions:[...junctions],models:[...models],trail,incidents,events:g.events.slice(-15)};
 };
}

const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({viewport:{width:970,height:640},timezoneId:'Europe/Oslo'}),page=await ctx.newPage(),errors=[];
 // Reload at the saved simulation instant so the game restores the traffic
 // around the car even if the real clock and accelerated test clock differ.
 if(process.env.SURVEY_RESUME&&Number.isFinite(snapshot.game.worldT))
  await page.clock.setFixedTime(new Date(snapshot.game.worldT*1000));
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
 if(previous?.place)assert.ok(previous.place===place&&previous.bearing===bearing,'Checkpoint belongs to a different drive');
 if(previous)assert.ok(Math.abs(previous.metres-snapshot.game.dist)<.01,'Checkpoint odometer does not match the drive');
 await page.evaluate(installDriver,{previous:previous||null,itinerary});
 let result;
 for(let batch=0;batch<550;batch++){
  result=await page.evaluate(()=>window.runSurveyBatch());
  const ended=result.done||result.offRoad>4||result.stationary>185||result.metres>=20000;
  if(batch%10===0||ended){
   const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
   writeFileSync(join(destination,'checkpoint.json'),JSON.stringify({...checkpoint,survey:{...result,place,bearing}}));
   await page.screenshot({path:join(destination,'drive-'+String(batch).padStart(3,'0')+'.png')});
   console.log(place,bearing,Math.round(result.metres)+' m',result.road);
  }
  if(ended)break;
 }
 writeFileSync(join(destination,'survey.json'),JSON.stringify({place,bearing,...result,errors},null,2));
 console.log('Evidence:',destination);
 assert.deepEqual(errors,[]);
 assert.ok(result.biggestStep<20,'Discontinuous odometer during this browser session');
 assert.ok(result.maxPositionStep<20,'Discontinuous player position during this browser session');
 assert.ok(result.metres>=20000,'Incomplete drive. Inspect the screenshot, events and saved checkpoint.');
}finally{await browser.close();}
