import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(source+';return worldEngine({population:false})')();
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
new vm.Script(source);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
let projections=0;
for(const [w,h] of [[390,300],[390,760],[852,330],[1280,760],[1920,1080]])for(let yaw=0;yaw<Math.PI*2;yaw+=Math.PI/32){
 const camera=E.cameraView(1000,1000,yaw,w,h,5,true,true);
 for(let heading=0;heading<Math.PI;heading+=Math.PI/12){
  const a=E.orientedPoint(1000,1000,heading,-300,0),b=E.orientedPoint(1000,1000,heading,300,0),strip=E.groundRibbon(camera,a.x,a.y,b.x,b.y,9);
  assert.ok(strip.length>=3&&strip.every(q=>q.every(Number.isFinite)));
  const p=E.orientedPoint(1000,1000,heading,4,0),q=E.orientedPoint(1000,1000,heading,6,0),r=E.orientedPoint(1000,1000,heading,8,0);
  const pp=camera.project(p.x,p.y),pq=camera.project(q.x,q.y),pr=camera.project(r.x,r.y);
  assert.ok(Math.abs(cross(pp,pq,pr))<1e-6,'road centreline must stay straight during camera rotation');
  projections++;
 }
 const under=camera.project(1000,1000);assert.ok(under[1]<h&&under[1]>h/2,'car stays on visible ground');
}
for(let yaw=0;yaw<2*Math.PI;yaw+=Math.PI/16){
 const pose={x:450,y:700,a:yaw};
 for(const side of [-1,1]){
  const mirror=E.sideMirror(pose,side,1.8,120,64),own=E.orientedPoint(pose.x,pose.y,yaw,-1,side*4.5),other=E.orientedPoint(pose.x,pose.y,yaw,-1,-side*4.5),front=E.orientedPoint(pose.x,pose.y,yaw,20,side*3);
  assert.ok(mirror.sees(own,4.2,1.7));assert.equal(mirror.sees(other,4.2,1.7),false);assert.equal(mirror.sees(front,4.2,1.7),false);
  const car=[[-2,-.8],[2,-.8],[2,.8],[-2,.8]].map(([u,v])=>{const p=E.orientedPoint(own.x,own.y,yaw,u,v);return [p.x,p.y,1.2];});
  assert.ok(mirror.polygon(car).every(p=>p.every(Number.isFinite)));
  if(side===-1){
   // A distant overtaking vehicle remains inside the glass; straight behind
   // the centre of the car is outside the left mirror's inward edge.
   const distant=E.orientedPoint(pose.x,pose.y,yaw,-60,-4.5),rear=E.orientedPoint(pose.x,pose.y,yaw,-60,0);
   const adjacent=mirror.project(distant.x,distant.y,.75),central=mirror.project(rear.x,rear.y,.75);
   const far=E.orientedPoint(pose.x,pose.y,yaw,-85,-4.5),farPixel=mirror.project(far.x,far.y,.75);
   const shoulder=E.orientedPoint(pose.x,pose.y,yaw,-15,4),shoulderPixel=mirror.project(shoulder.x,shoulder.y,0);
   assert.ok(farPixel&&farPixel[0]>0&&farPixel[0]<120,'distant adjacent traffic');
   assert.ok(!shoulderPixel||shoulderPixel[0]>120,'right shoulder excluded from left mirror');
   assert.ok(adjacent&&adjacent[0]>0&&adjacent[0]<120,'left mirror retains the distant overtaking lane');
   assert.ok(central&&central[0]>120,'left mirror must not behave like a central rear window');
   for(const [x,y] of [[20,40],[60,45],[110,60]]){
    const ground=mirror.groundAt(x,y),screen=mirror.project(ground.x,ground.y,0);
    assert.ok(Math.hypot(screen[0]-x,screen[1]-y)<1e-7,'left mirror terrain must use the inverse optical projection');
   }
  }
 }
}
// Every multi-exit approach in the current atlas must remain manual even
// when GPS names another branch. No steering assistant may re-capture it.
let ambiguousApproaches=0;
for(const r of E.roads){
 if(r.len<26||r.station||r.ramp||r.motorway||r.expressway||r.feature.roundabout||r.feature.closed||r.feature.parking)continue;
 for(const dir of r.oneway?[1]:[1,-1]){
  if(!E.gpsAllowed(r,dir,E.defaultVehicle))continue;
  const q=E.direct(r,dir);if(q.to.type==="roundabout"||E.rule(r,dir)==="light")continue;
  for(const sign of [-1,1]){
   const choices=E.playerTurnChoices(q,sign,E.defaultVehicle);if(choices.length<=1)continue;
   const g=E.fresh();Object.assign(g,E.lane(r,dir,r.len-5),{a:q.a,v:3,signal:sign,signalAt:0});
   const input={gas:true,[sign===1?"right":"left"]:true,routeExit:choices[0].out.r.id},loc={r,dir,...E.projection(r,g.x,g.y)};
   assert.equal(E.assistJunctionTurn(g,input,loc,.025,q.a),false);
   assert.equal(g.turnManualNode,q.to.id);
   assert.equal(E.assistJunctionTurn(g,input,loc,.025,q.a),false);
   assert.equal(g.turnAssist,null);ambiguousApproaches++;
  }
 }
}
assert.ok(ambiguousApproaches>100);
const uniqueRoad=E.roads.find(r=>r.name==="Droga Regionalna 1"&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(r=>!r.oneway).length>=4);
for(const sign of [-1,1]){
 const g=E.fresh();Object.assign(g,E.lane(uniqueRoad,1,uniqueRoad.len-5),{a:uniqueRoad.a,v:3,signal:sign,signalAt:0});
 const input={gas:true,[sign===1?"right":"left"]:true},loc=E.locate(g.x,g.y,g.a);
 assert.equal(E.assistJunctionTurn(g,input,loc,.025,g.a),true);
 E.assistJunctionTurn(g,{gas:true},loc,.025,g.a);
 assert.equal(E.assistJunctionTurn(g,input,loc,.025,g.a),false);
 assert.equal(g.turnAssist,null);
}
console.log('PASS manual steering at',ambiguousApproaches,'ambiguous approaches and same-direction override');
assert.equal(E.workZones.length,24);assert.equal(E.surfaceSites.length,48);
assert.equal(new Set(E.workZones.map(z=>z.kind)).size,3);
let phases=0;
for(const z of E.workZones){
 for(let t=0;t<144;t+=.5){
  const before=z.d-z.length/2-70,after=z.r.len-z.d-z.length/2-70;
  const forward=E.workControl(z.r,1,before,t),back=E.workControl(z.r,-1,after,t);
  if(z.kind!=='shoulder')assert.ok(forward.stop||back.stop,'both directions must never enter simultaneously');
  assert.ok(Math.abs(E.projection(z.r,E.workLane(z.r,1,z.d).x,E.workLane(z.r,1,z.d).y).side)<z.r.width/2);
  phases++;
 }
 if(z.kind==='shoulder')continue;
 const t=Array.from({length:72},(_,t)=>t).find(t=>E.workPhase(z,t)===1);
 const p=E.lane(z.r,-1,z.r.len-z.d),occupied={...p,id:'late-truck',road:z.r.id,dir:-1,kind:'car'};
 assert.ok(E.workControl(z.r,1,z.d-z.length/2-70,t,[occupied],'test').stop,'late opposing vehicle keeps entry closed');
 const leaving=E.workControl(z.r,1,z.d+z.length/2+75,t+36,[occupied],'test');assert.equal(leaving.stop,false,'outgoing vehicle must leave the controlled section');
 assert.ok(E.signs.some(s=>s.code==='A-14'&&s.value?.work===z.id));
}
for(const h of E.surfaceSites.filter(h=>h.type==='pothole')){
 const r=h.r,vehicle=E.vehicle(E.defaultVehicle),forward=vehicle.length*.3,track=vehicle.width*.39;
 const impact=(speed,avoid=false)=>{
  const g=E.fresh(),lateral=h.lateral+track+(avoid?2:0),p=E.lane(r,1,h.d-forward,lateral);
  Object.assign(g,p,{a:r.a,v:speed});
  const prev={x:p.x-r.dx*.5,y:p.y-r.dy*.5,a:r.a};
  E.surfaceTick(g,prev,.05,{r,u:h.d-forward});return {g,prev};
 };
 const slow=impact(2).g,fast=impact(35),miss=impact(35,true).g;
 assert.ok(!slow.wheelDamage.some(x=>x>0),'walking speed must not damage a wheel');
 assert.ok(fast.g.wheelDamage[0]>0,'swept front wheel detects pothole');
 assert.equal(miss.wheelDamage[0],0,'a missed pothole must not damage that wheel');
 const first=fast.g.wheelDamage[0];E.surfaceTick(fast.g,fast.prev,.05,{r,u:h.d-forward});assert.equal(fast.g.wheelDamage[0],first,'one strike per wheel contact');
 assert.ok(Math.abs(fast.g.suspension.heave)>0);
}
const rut=E.surfaceSites.find(h=>h.type==='ruts'),g=E.fresh();Object.assign(g,E.lane(rut.r,1,rut.d+1),{a:rut.r.a,v:20});
E.surfaceTick(g,{...g},.05,{r:rut.r,u:rut.d+1});assert.ok(Math.abs(g.a-rut.r.a)>0&&Math.abs(g.suspension.roll)>0,'ruts affect steering and suspension');
g.wheelDamage=[1,0,0,0];E.surfaceTick(g,{...g},.05,{r:rut.r,u:rut.d+1});assert.ok(g.v<=25/3.6);assert.equal(E.repairWheels(g),false);
const station=E.stations[0];Object.assign(g,{x:station.x,y:station.y,v:0});assert.equal(E.repairWheels(g),true);assert.ok(g.wheelDamage.every(x=>x===0));
assert.match(html,/g\.wheelDamage=Array\.isArray/);assert.match(html,/g\.suspension/);assert.match(html,/E\.groundRibbon\(camera/);
console.log('PASS road quality:',JSON.stringify({cameraProjections:projections,mirrorDirections:64,workZones:E.workZones.length,workPhases:phases,surfaceSites:E.surfaceSites.length,damage:'slow / fast / missed / repeated / service / save',syntax:true}));


// Estate recreation: all 50 new plots and eight parking scenes, real clock.
assert.equal(E.neighborhoodPlaygrounds.length,50);
assert.equal(E.parkingFootball.length,8);
assert.equal(new Set(E.neighborhoodPlaygrounds.map(p=>p.district)).size,24);
assert.equal(new Set(E.parkingFootball.map(p=>p.town)).size,8);
const playTime=(h,m,s=0)=>new Date(2026,11,4,h,m,s).getTime()/1000;
for(const [h,m,sec,active] of [[14,59,59,false],[15,0,0,true],[17,25,0,true],[19,29,59,true],[19,30,0,false],[23,0,0,false]]){
 const clock=playTime(h,m,sec);assert.equal(E.neighborhoodPlayActive(clock),active);
 for(const p of E.neighborhoodPlaygrounds){
  const view={x:p.targetX,y:p.targetY,worldT:clock};
  const children=E.neighborhoodPlayNear(view,28).children.filter(c=>c.id.startsWith(p.id+"-"));
  assert.equal(children.length>0,active);
  for(const c of children)assert.ok(c.x>=p.x&&c.x<=p.x+p.w&&c.y>=p.y&&c.y<=p.y+p.h);
 }
 for(const p of E.parkingFootball){
  const view={x:p.x,y:p.y,worldT:clock},game=E.neighborhoodPlayNear(view,20);
  assert.equal(game.children.length,active?6:0);
  assert.equal(game.balls.length,active?1:0);
  const road=E.roads[p.road];
  for(const c of game.children){assert.ok(c.child&&c.parkingFootball&&E.projection(road,c.x,c.y).dist<road.width/2);assert.ok(E.parkedNear(c.x,c.y,6).length===0);}
 }
}
for(const p of E.neighborhoodPlaygrounds){
 const x=p.targetX,y=p.targetY,rad=Math.hypot(p.w,p.h)/2;
 assert.ok(E.roadsNear(x,y,rad+45).every(r=>E.projection(r,x,y).dist>=rad+r.width/2+3));
 assert.ok(E.homeAccessNear(x,y,rad+8).every(h=>h.segments.every(s=>E.projection(s,x,y).dist>=rad+5)));
 assert.ok(E.urbanSitesNear(x,y,rad+5).every(s=>s===p||s.x>=p.x+p.w+2||s.x+s.w<=p.x-2||s.y>=p.y+p.h+2||s.y+s.h<=p.y-2));
 assert.ok(E.urbanSitesNear(x,y,1).includes(p));
 const geo=E.playgroundGeometry(p.courts[0],playTime(16,0));assert.ok(geo.lines.length>30&&geo.surfaces.length>=6);
 const moving=E.neighborhoodPlayNear({x,y,worldT:playTime(16,0)},30).children;
 assert.ok(moving.some(c=>c.playing==="swing")&&moving.some(c=>c.playing==="slide"));
}
for(const p of E.parkingFootball){
 const a=E.neighborhoodPlayNear({x:p.x,y:p.y,worldT:playTime(16,0)},20),b=E.neighborhoodPlayNear({x:p.x,y:p.y,worldT:playTime(16,0)+.1},20);
 assert.ok(a.balls.some((ball,i)=>Math.hypot(ball.x-b.balls[i].x,ball.y-b.balls[i].y)>0));
 assert.ok(a.children.every((child,i)=>Math.hypot(child.x-b.children[i].x,child.y-b.children[i].y)<1));
}
console.log("PASS 50 estate playgrounds, 8 football scenes, time boundaries, real geometry, continuous movement");


// Closed figure-eight track and local tyre/terrain physics.
const rt=E.raceTrack;
assert.ok(Math.abs(rt.length-4000)<1e-6);
assert.ok(Math.abs(rt.wetLength-2000)<1e-6);
assert.equal(rt.roads.length,160);assert.equal(rt.access.length,2);
assert.equal(rt.sprinklers.length,40);
assert.equal(rt.roads[0].A,rt.roads[79].B);assert.equal(rt.roads[80].A,rt.roads[159].B);
for(const r of rt.roads.concat(rt.access)){
 assert.ok(r.A.edges.includes(r)&&r.B.edges.includes(r));
 assert.ok(E.roadsNear((r.A.x+r.B.x)/2,(r.A.y+r.B.y)/2,1).includes(r));
 for(const [i] of E.R.vehicles.entries()){
  assert.ok(E.gpsAllowed(r,1,i)&&E.gpsAllowed(r,-1,i));
  if(r.feature.raceTrack)assert.equal(E.drivingLimit({r,dir:1,u:r.len/2},i),null);
 }
}
const wet=rt.roads[25],dry=rt.roads[105],makeRace=(r,index=E.defaultVehicle)=>{const g=E.fresh(index);Object.assign(g,E.lane(r,1,r.len*.5,0),{a:r.a,v:12,turnHelp:false,worldT:100});return g;};
assert.ok(Math.abs(E.roadGrip(makeRace(wet))*3-E.roadGrip(makeRace(dry)))<1e-9);
for(const [i] of E.R.vehicles.entries()){
 const a=makeRace(wet,i),b=makeRace(dry,i);E.step(a,{brake:true},.05,false);E.step(b,{brake:true},.05,false);
 assert.ok(Math.abs((12-a.v)*3-(12-b.v))<1e-7,'wet brake grip '+i);
}
const slide=makeRace(wet);slide.v=20;slide.steering=1;
for(let i=0;i<5;i++)E.step(slide,{gas:true,right:true},.025,false);
assert.ok(slide.raceSlip>0.015,'velocity direction must lag body heading on wet asphalt');
assert.equal((slide.terrainMarks||[]).length,0);
const f=makeRace(dry);const q=E.lane(dry,1,dry.len*.5,dry.width/2+16);Object.assign(f,q,{a:dry.a,v:3});
assert.ok(!E.locate(f.x,f.y,f.a));
for(let i=0;i<120;i++)E.step(f,{gas:true},.025,false);
assert.ok((f.terrainMarks||[]).length>8,'continuous tyre ruts on loose soil');
assert.ok(E.terrainTracksNear(f,f.x,f.y,30).length>0);
for(const r of rt.access){
 const anchor=E.roads[12572],dir=anchor.B===r.A?1:-1;
 for(const [i] of E.R.vehicles.entries()){
  const goal=E.gpsTarget(r.B.x,r.B.y,i);
  const start=E.lane(anchor,dir,anchor.len*.5);
  const loc=E.locate(start.x,start.y,E.direct(anchor,dir).a);
  assert.ok(E.gpsPlan(loc,goal,i),'both entrances connected for every vehicle');
 }
}
for(const r of rt.roads.concat(rt.access)){
 const cx=(r.A.x+r.B.x)/2,cy=(r.A.y+r.B.y)/2;
 for(const b of E.roadsNear(cx,cy,r.len/2+20)){
  if(r===b||r.A===b.A||r.A===b.B||r.B===b.A||r.B===b.B)continue;
  const cross=r.dx*b.dy-r.dy*b.dx;if(Math.abs(cross)<1e-6)continue;
  const dx=b.A.x-r.A.x,dy=b.A.y-r.A.y,u=(dx*b.dy-dy*b.dx)/cross,v=(dx*r.dy-dy*r.dx)/cross;
  assert.ok(u<=.01||u>=r.len-.01||v<=.01||v>=b.len-.01,'unconnected raceway intersection');
 }
}
assert.ok(E.gpsSiteTarget(rt.siteId,E.defaultVehicle));
console.log('PASS 4 km figure eight, 2 km wet, 40 cannons, two connections, all vehicle access, grip and off-road ruts');


// Both race circuits are present on the real atlas and reachable by all vehicles.
assert.equal(E.raceTracks.length,2);const coastal=E.coastalRaceTrack;
assert.ok(Math.abs(coastal.length-8000)<1e-6&&Math.abs(coastal.wetLength-4000)<1e-6);
assert.equal(coastal.access.length,2);assert.equal(coastal.sprinklers.length,80);
assert.equal(coastal.roads[0].A,coastal.roads[159].B);assert.equal(coastal.roads[160].A,coastal.roads[319].B);
for(const r of coastal.roads.concat(coastal.access)){
 const mid=E.lane(r,1,r.len/2,0);
 assert.ok(E.landAt(mid.x,mid.y)!=="water","dry road "+r.id);
 for(const [i] of E.R.vehicles.entries())assert.ok(E.gpsAllowed(r,1,i)&&E.gpsAllowed(r,-1,i));
 if(r.feature.raceTrack){const g=E.fresh();Object.assign(g,mid,{a:r.a});assert.ok(Math.abs(E.roadGrip(g)-(r.feature.raceWet?1/3:1))<1e-9,"sector "+r.id);}
}
for(const access of coastal.access){
 const anchor=E.roads[211],dir=anchor.B===access.A?1:-1;
 for(const [i] of E.R.vehicles.entries()){
  const start=E.lane(anchor,dir,anchor.len/2),loc=E.locate(start.x,start.y,E.direct(anchor,dir).a);
  assert.ok(E.gpsPlan(loc,E.gpsTarget(access.B.x,access.B.y,i),i),"coastal circuit access "+i);
 }
}
assert.equal(E.bathingSites.length,5);assert.equal(E.beachResorts.length,11);
for(const b of E.bathingSites){
 const road=E.roads[b.parkingRoad];assert.ok(road.feature.parking&&road.feature.siteAisle&&road.A.edges.includes(road));
 const site=E.urbanSites.find(s=>s.id===b.site);assert.equal(site.spaces.length,25);
 for(const [i] of E.R.vehicles.entries())assert.ok(E.gpsSiteTarget(b.site,i),"parking destination "+i);
}
for(const side of ["north","east","south","west"])for(let u=1800;u<98500;u+=1700){
 const d=E.coastDepth(side,u),w=E.coastPoint(side,u,d.water-15),p=E.coastPoint(side,u,d.water+15);
 assert.equal(E.coastAt(w.x,w.y),"water");assert.equal(E.coastAt(p.x,p.y),"beach");
}
for(const [hh,mm,active] of [[9,59,false],[10,0,true],[12,0,true],[14,59,true],[15,0,false],[22,0,false]]){
 const clock=new Date(2026,11,4,hh,mm).getTime()/1000;
 assert.equal(E.beachActive(clock),active);
 for(const b of E.beachResorts){
  const q=E.coastPoint(b.side,b.u,E.coastDepth(b.side,b.u).water),life=E.beachPopulationNear({...q,worldT:clock},160);
  const people=life.people.filter(p=>p.beach===b.id),swimmers=life.swimmers.filter(p=>p.beach===b.id);
  assert.ok(active?people.length>=10&&people.length<=20&&swimmers.length>=2&&swimmers.length<=10:people.length===0&&swimmers.length===0,"population "+b.id);
  for(const p of people)assert.equal(E.coastAt(p.x,p.y),"beach");
  for(const p of swimmers)assert.equal(E.coastAt(p.x,p.y),"water");
 }
}
const wavePoint=E.coastPoint("south",40000,350),waves=E.coastWaves(wavePoint.x,wavePoint.y,100,0),waves2=E.coastWaves(wavePoint.x,wavePoint.y,100,1);
assert.ok(waves.length&&waves.some((w,i)=>waves2[i]&&Math.hypot(w.a.x-waves2[i].a.x,w.a.y-waves2[i].a.y)>.01));
for(const r of coastal.roads.concat(coastal.access,...E.bathingSites.map(b=>b.roads.map(id=>E.roads[id])))){
 const cx=(r.A.x+r.B.x)/2,cy=(r.A.y+r.B.y)/2;
 for(const b of E.roadsNear(cx,cy,r.len/2+20)){
  if(r===b||r.A===b.A||r.A===b.B||r.B===b.A||r.B===b.B)continue;
  const cross=r.dx*b.dy-r.dy*b.dx;if(Math.abs(cross)<1e-6)continue;
  const dx=b.A.x-r.A.x,dy=b.A.y-r.A.y,u=(dx*b.dy-dy*b.dx)/cross,v=(dx*r.dy-dy*r.dx)/cross;
  assert.ok(u<=.01||u>=r.len-.01||v<=.01||v>=b.len-.01,"unconnected coastal intersection "+r.id+" / "+b.id);
 }
}
console.log("PASS coastal 8 km track, 4 km wet, 80 sprinklers, 5 parks and swimming areas, 11 populated beaches, shoreline and waves");
