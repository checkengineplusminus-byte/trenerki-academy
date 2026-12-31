// Exercise authored roads and the same control path as the game, with
// measured travel, not just the coefficients returned by the surface API.
import assert from "node:assert/strict";
import engine from "../public/academy/driving-world-engine.js";
const E=engine({population:false}),B=E.defaultVehicle,dt=.025;
const clear=E.weatherAt(new Date(2026,11,7,7)),wet=E.weatherAt(new Date(2026,11,6,7));
const dry=[E.roads.find(r=>r.name==="Droga Północna"&&!r.urban&&!r.oneway&&r.len>1000).id,12];
const snow=[9043,159],ice=[8165,406],climb=[8351,575],descent=[8168,523];
function place([id,u],v=0,dir=1,weather=clear,index=B){
 const r=E.roads[id],d=dir===1?u:r.len-u;
 return Object.assign(E.fresh(index),E.lane(r,dir,d),{v,a:E.direct(r,dir).a,turnHelp:false,weather,worldT:100,roadQuiz:null,traffic:[]});
}
function drive(g,k,n,traffic=false){
 for(let i=0;i<n;i++)E.step(g,k,dt,traffic);
 assert([g.v,g.a,g.x,g.y].every(Number.isFinite)&&!g.accident&&!g.done);
 return g;
}
const origin=E.fresh(B,false,"city"),start=E.locate(origin.x,origin.y,origin.a);
for(const section of [ice,snow,climb,descent]){
 const g=place(section),surface=E.winterAt(g.x,g.y,clear);
 const target=E.gpsTarget(g.x,g.y,B),plan=E.gpsPlan(start,target,B);
 assert.equal(E.locate(g.x,g.y,g.a).r.id,section[0]);
 assert.equal(target.road,section[0]);
 assert(plan?.meters>1000&&plan.legs.at(-1).road===target.road);
 assert(plan.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,B)));
 assert.equal(surface.snow,1);
 assert.equal(surface.grip,E.roadGrip(g));
 assert.equal(surface.height,E.mountainHeight(g.x,g.y));
 assert.equal(surface.ice,E.winterAt(g.x,g.y,clear,true).ice);
 assert.equal(surface.ice,+(section===ice));
}
for(const t of E.towns){
 const s=E.winterAt(t.x,t.y,clear);
 assert(t.y>71000?s.snow>.6&&s.height>20:!s.snow&&!s.height&&s.grip===1);
}
for(const t of E.raceTracks)for(const r of t.roads){
 const pos=E.lane(r,1,r.len*.5,0);
 assert.equal(E.winterAt(pos.x,pos.y,wet).snow,0);
 assert.equal(E.mountainHeight(pos.x,pos.y),0);
}
let steep=0,samples=0;
for(let y=70900;y<=96600;y+=25)for(const x of [1000,6000,19000,41200,68900,92100,99000]){
 const s=E.winterAt(x,y,clear),w=E.winterAt(x,y,wet);
 assert(s.snow<=1&&s.ice>=0&&s.ice<=s.snow&&w.ice>=s.ice);
 assert(w.grip>=.24&&s.grip<=1&&w.grip<=s.grip);
 assert(s.height>=0&&Math.hypot(s.gradeX,s.gradeY)<.10);
 assert(Math.abs(E.mountainHeight(x,y+1)-s.height-s.gradeY)<.001);
 if(Math.abs(s.gradeY)>.035)steep++;
 samples++;
}
assert(steep>15);
console.log("PASS",samples,"snow, frost, wetness and relief samples, coast and wet track preserved, 4 legal GPS routes from spawn");
function stop(section,weather=clear,keys={brake:true},v=50/3.6,mode="keyboard"){
 const g=place(section,v,1,weather);g.mode=mode;
 let n=0;
 while(Math.abs(g.v)>1e-8&&n++<1500){
  const previous=g.v;
  E.step(g,keys,dt,false);
  assert(previous*g.v>=0&&!g.done&&!g.accident);
 }
 assert(g.v===0&&g.braking&&g.dist>0);
 const stopped=g.dist;
 drive(g,keys,30);
 assert.equal(g.dist,stopped,"held brake must not creep");
 return stopped;
}
const distances=[stop(dry),stop(snow),stop(ice),stop(ice,wet)];
assert(distances[0]>14&&distances[0]<18);
assert(distances[1]>distances[0]*1.6&&distances[2]>distances[1]*1.5&&distances[3]>distances[2]);
assert.equal(distances[2],stop(ice,clear,{brake:true},50/3.6,"touch"));
for(const keys of [{},{brake:true},{handbrake:true}])for(const v of [-3.5,9]){
 assert(stop(ice,clear,keys,v)>stop(dry,clear,keys,v)*1.5);
}
const launch=(section,dir=1,weather=clear)=>drive(place(section,0,dir,weather),{gas:true},40).v;
assert(launch(dry)>launch(snow)&&launch(snow)>launch(ice)&&launch(ice)>launch(ice,1,wet));
assert(launch(climb)>0&&launch(climb,-1)>launch(climb)*2);
assert(launch(descent)>launch(descent,-1)*2);
assert(stop(descent)>stop(climb)*1.4);
console.log("PASS stopping distances in m at 50 km/h on dry road / snow / ice / wet ice",distances.map(d=>d.toFixed(2)).join(" / "),"with hill launch, reverse, input parity and brake hold");
for(const right of [true,false]){
 const input={gas:true,right,left:!right};
 const car=place(ice,13),normal=place(dry,13);
 const a=car.a,b=normal.a;
 drive(car,input,30);drive(normal,input,30);
 assert((right?1:-1)*car.driftSlip>.015);
 assert(!normal.driftSlip);
 assert(Math.abs(E.ang(car.a-a))<Math.abs(E.ang(normal.a-b))*.85);
 const slip=Math.abs(car.driftSlip);
 drive(car,{gas:true,right:!right,left:right},10);
 drive(car,{brake:true},60);
 assert(Math.abs(car.driftSlip||0)<slip*.4);
}
function npcLaunch(section,weather=clear){
 const g=place(section,0,1,weather),n={id:"winter-ai",kind:"car",road:section[0],dir:1,d:section[1]+14,v:0,wait:0,signal:0};
 g.traffic=[n];drive(g,{},10,true);
 assert(n.d>section[1]+14&&n.v>0&&!n.crashed);
 return n.v;
}
assert(npcLaunch(dry)>npcLaunch(snow)&&npcLaunch(snow)>npcLaunch(ice));
assert(npcLaunch(ice)>npcLaunch(ice,wet));
assert(npcLaunch(descent)>npcLaunch(climb));
for(const [cat,count] of [["B",2],["A",1],["B+E",4]]){
 const index=E.R.vehicles.findIndex(v=>v.cat===cat),g=place(snow,10,1,clear,index);
 drive(g,{gas:true},12);
 const tracks=E.terrainTracksNear(g,g.x,g.y,10);
 assert.equal(tracks.length,count,cat+" wheel trails");
 assert(tracks.every(m=>m.kind==="snow"&&m.depth>=1&&Math.hypot(m.x-m.tx,m.y-m.ty)>=2.3));
}
const asphalt=drive(place(dry,10),{gas:true},20);
assert.equal(E.terrainTracksNear(asphalt,asphalt.x,asphalt.y).length,0);
console.log("PASS loss of lateral grip and recovery, local NPC traction and rear-axle snow marks for motorcycle, car and trailer");
// From rest, first accelerate, then brake with the same pedal command.
// Each licence class must remain driveable in both weather states.
let runs=0;
for(const cat of new Set(E.R.vehicles.map(v=>v.cat))){
 const index=E.R.vehicles.findIndex(v=>v.cat===cat);
 for(const surface of [snow,ice])for(const weather of [clear,wet]){
  const g=drive(place(surface,0,1,weather,index),{gas:true},90);
  assert(g.v>.4&&!g.off&&g.dist>0,cat+" launch");
  const first=g.dist;
  drive(g,{brake:true},300);
  assert(g.v===0&&g.dist>first&&!g.off,cat+" brake");
  runs++;
 }
}
assert(runs>=64);
console.log("PASS",runs,"launch and stop scenarios across all driving licence classes");
