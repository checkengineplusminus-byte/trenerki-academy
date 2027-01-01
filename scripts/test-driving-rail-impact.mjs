import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import '../public/academy/driving-residents.js';

const E=engine({population:false}),crossing=E.tramCrossings[2];
const line=E.tramLines[crossing.line],r=E.roads[crossing.road],lane=E.lane(r,1,crossing.u);
const trailer=E.R.vehicles.findIndex(v=>v.cat==='B+E');
function atTrack(dir,side=0,index=E.defaultVehicle,freeDrive=true){
 for(let t=0;t<line.cycle;t+=.01){
  const p=E.tramAt(line,t);
  const gap=(lane.y-p.y)*dir;
  if(!p||p.dir!==dir||gap>8.15||gap<8.04)continue;
  const g=E.fresh(index);
  Object.assign(g,{x:p.x+side,y:lane.y,a:0,v:0,t:10,worldT:t,roadQuiz:null,freeDrive,traffic:[]});
  E.restoreTrailer(g,{});
  return g;
 }
 assert.fail('tram timetable does not reach this crossing');
}
const unit=g=>E.tramsNear(g,35).find(t=>t.id==='tram-'+line.id+'-0');
const clear=(g,n)=>E.playerBodies(g).every(p=>!E.npcContact(p,n));
let count=0;
for(const dir of [-1,1])for(const dt of [.025,.05,.1,.25])for(const train of [false,true]){
 const g=atTrack(dir,0,E.defaultVehicle,!train),initial=g.y;
 assert.ok(clear(g,unit(g)));
 for(let i=0;i<10&&!g.accident;i++){
  if(dt<=.05)E.step(g,{brake:true},dt);
  else E.advanceWorld(g,dt);
 }
 const a=g.accident,t=unit(g);
 assert.ok(a?.contact?.rail&&a.contact.railId===t.id,'a stopped driver must be struck');
 assert.equal(a.phase,train?'quiz':'departure');
 assert.equal(a.wreck,undefined,'rail vehicles cannot become road tow loads');
 assert.equal(a.impact.speedKmh,36);
 assert.ok(a.impact.energyKJ>30&&g.damage.motion&&g.damage.severity>.2);
 assert.ok((g.y-initial)*dir>1&&clear(g,t)&&t.stopped&&g.v===0);
 const saved=JSON.parse(JSON.stringify({worldT:g.worldT,railStops:g.railStops,accident:g.accident}));
 const copy={x:g.x,y:g.y,worldT:g.worldT+360,accident:saved.accident};
 E.restoreRailStops(copy,saved);
 assert.equal(unit(copy).y,t.y,'a saved rescue must retain the actual position');
 delete copy.accident;E.restoreRailStops(copy,saved);
 assert.equal(copy.railStops,undefined,'discard expired vehicle delays');
 for(let i=0;i<5;i++){
  E.advanceWorld(g,.2);
  assert.equal(g.accident,a);assert.equal(unit(g).y,t.y);
  assert.ok(clear(g,unit(g)));
 }
 if(train)for(let j=0;j<3;j++){
  E.answerAccident(g,a.orders[j].indexOf(0));E.nextAccidentQuestion(g);
 }
 for(let i=0;i<40&&g.accident;i++)E.advanceWorld(g,.2);
 assert.equal(g.accident,null);assert.equal(g.damage,null);
 assert.ok(Math.hypot(g.x-lane.x,g.y-lane.y)>15,'workshop after severe lateral impact');
 const released=unit({x:t.x,y:t.y,worldT:g.worldT+.1,railStops:g.railStops});
 assert.ok(released.v>0&&released.v<1&&Math.abs(released.y-t.y)<.1);
 count++;
}
for(const dir of [-1,1]){
 const g=atTrack(dir,3,trailer);
 E.advanceWorld(g,.25);
 assert.ok(g.accident.contact.rail&&g.accident.contact.trailer);
 assert.ok(clear(g,unit(g)));
 const miss=atTrack(dir,-dir*4.5);
 for(let i=0;i<12;i++)E.advanceWorld(miss,.25);
 assert.ok(!miss.damage&&!miss.accident&&!miss.railStops,'clear beside the track');
}
{
 // Driving into the side of a passing tram transfers the player's momentum.
 const g=atTrack(1,-4);
 g.worldT+=.8;g.v=16;
 E.step(g,{gas:true},.05);
 assert.ok(g.accident?.contact.rail&&g.accident.contact.normal>14);
 assert.ok(g.v===0&&clear(g,unit(g))&&g.damage.motion.x<0);
}
{
 // Regional crossings also have a reversing shunter on a separate clock.
 const D=globalThis.DrivingDaily,p=D.polandSites(E).places[143],daily=D.create(E,null,true);
 const g=E.fresh();
 Object.assign(g,{x:p.x,y:p.y-3.9,a:-Math.PI/2,v:0,t:10,worldT:1798801200,roadQuiz:null,freeDrive:true,traffic:[]});
 E.registerStreetActors(daily.contact,daily.parking,(_,q)=>daily.react(g,q),daily.horn,daily.solids);
 const train=()=>daily.snapshot(g).jobs.get(p.key).solids.find(o=>o.motorType==='train');
 assert.ok(clear(g,train()));
 for(let j=0;j<100&&!g.accident;j++)E.advanceWorld(g,.1);
 const n=train(),a=g.accident;
 assert.ok(a?.contact.rail&&a.contact.railId===n.id&&Math.abs(a.contact.other)>.5);
 assert.ok(g.damage.motion.x>0&&clear(g,n));
 for(let i=0;i<63;i++){
  E.advanceWorld(g,.1);
  assert.ok(clear(g,train())&&Math.abs(train().x-n.x)<1e-6,'must not drive through a standing car after rescue');
 }
 assert.equal(g.accident,null);
 g.y-=8;
 for(let j=0;j<6;j++)E.advanceWorld(g,.1);
 assert.ok(Math.abs(train().x-n.x)>.12&&!g.accident,'clearance permits a smooth restart');
}
console.log('PASS',count,'tram strikes, rescue and saved positions, two trailer impacts, near misses, moving car and regional locomotive');
