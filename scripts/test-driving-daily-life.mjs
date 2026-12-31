// Reproducible street-life tests on the actual world coordinates. No wall-clock waits.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import "../public/academy/driving-residents.js";
const D=globalThis.DrivingDaily;
const text=name=>readFileSync(new URL("../public/academy/driving-"+name,import.meta.url),"utf8");
const E=new Function(text("world-engine.js")+";return worldEngine({population:false})")();
const daily=D.create(E),g=E.fresh(E.defaultVehicle,false,"city");
const day=(month,hour)=>+new Date(2026,month-1,24,hour,0,0)/1000;
const summer=day(7,16);
g.worldT=summer;
E.registerStreetActors(daily.contact,daily.parking,(_,p)=>daily.react(g,p),daily.horn);
const minutes=[5,7,9,12,14,16,18,21,23];
assert.deepEqual(minutes.map(hour=>D.calendar(day(7,hour)).band),[0,1,2,3,4,5,6,7,8]);
assert.equal(D.calendar(day(12,3)).band,8);
const IDs=new Set(),seasonal=new Set();
for(const month of [1,6,10,12])for(const hour of minutes)for(const rain of [0,.31]){
 const c=D.calendar(day(month,hour),{rain});
 for(const k of ['home','garage','walk','work','stop','shop','play','station','shore']){
  const list=D.choices(k,c);
  for(const i of list){IDs.add(i);if(c.winter)seasonal.add(i);}
  if(c.winter||c.rain||c.band===8)assert(!list.includes(1));
  if(!c.winter)assert(!list.some(i=>i>=96));
 }
}
for(const k of [50,51,58,59])IDs.add(k); // Only crossings or a bus with a live stop.
assert.equal(IDs.size,100);assert(seasonal.has(100));
const stop={key:'beta',x:0,y:0,a:0,seed:12,kind:'stop'};
assert.equal(D.schedule(stop,summer,{}, {dwell:3}).id,59);
assert.equal(D.schedule(stop,summer,{}, {dwell:0,served:true,departure:2}).id,58);
assert([56,57].includes(D.schedule(stop,summer,{}).id));
console.log('PASS nine time windows, wet days, four seasons and live bus transfer phases');
const origin={key:'test',x:52,y:68,a:1.88,seed:1141,kind:'home'};
let frames=0,vertices=0;
for(let id=1;id<=100;id++){
 const shapes=new Set();
 for(let j=0;j<=30;j++){
  const u=j/30,job={id,u,duration:id===1?115:46,index:1,bus:{dwell:u*12,departure:u*24}};
  const high=D.scene(origin,job,true,true),low=D.scene(origin,job,false,false);
  const coords=q=>q.people.map(p=>[p.id,p.x,p.y,p.z||0,p.a]);
  assert.deepEqual(coords(high),coords(low),"person "+id);assert.deepEqual(high.cars,low.cars);
  for(const p of high.people)assert([p.x,p.y,p.z||0,p.a,...(p.left||[]),...(p.right||[])].every(Number.isFinite),"pose "+id);
  for(const f of high.faces){assert.match(f.color,/^#[0-9a-f]{6}$/i);for(const v of f.points){assert(v.every(Number.isFinite));vertices++;}}
  shapes.add(JSON.stringify(high.people));frames++;
 }
 assert(shapes.size>2,'activity does not move '+id);
}
console.log('PASS 100 scenes, '+frames+' motion samples, '+vertices+' valid prop vertices, identical display/contact coordinates');
const plot={...origin,kind:"home",key:"42-yard"};
for(const id of [0,1,4,9,17,19,20]){
 const f=D.scene(plot,{id,duration:115,u:.48,index:3},true,true);
 assert(f.faces.some(q=>q.color==="#635e57"),"missing roof after activity "+id);
}
const home=E.urbanSites.find(s=>s.kind==='home');
for(const target of [g,{x:home.x+34,y:home.y+113},...E.busStops.slice(0,2)]){
 Object.assign(g,{x:target.x,y:target.y,v:0});
 const kinds=new Set();let min=Infinity;
 for(let j=0;j<=300;j++){
  g.worldT=summer+j;
  const sample=daily.snapshot(g),items=sample.list.filter(o=>o.distance<55&&o.people.length);
  min=Math.min(min,items.length);for(const item of items)kinds.add(item.job.id);
  assert.equal(sample,daily.snapshot(g),'mirror and camera snapshot');
  if(j%59===0)for(const car of sample.cars)assert(E.parkedNear(car.x,car.y,8,g).some(n=>n.id===car.id));
 }
 assert(min>0&&kinds.size>8);console.log('PASS 300 s',g.x.toFixed(1),g.y.toFixed(1),'min nearby',min,'different',kinds.size);
}
const runner=E.crossings.find(p=>p.id%11===2),person=E.crossings.find(p=>p.id%11===5);
assert(E.ped(runner,7-runner.phase).jogging);
assert(E.ped(person,3-person.phase).look);
const helper=E.crossingPeopleNear({...g,x:person.x,y:person.y,worldT:7-person.phase},24,true);
assert(helper.some(p=>p.id==='escort-'+person.id&&p.walking));
const homeRoad=E.roads.find(r=>r.urban&&!r.motorway&&r.len>80&&r.width>6);
const at=(f,l)=>E.lane(homeRoad,1,30+f,homeRoad.width*.5+l);
Object.assign(g,at(0,0),{v:10,a:homeRoad.a,worldT:summer+600,braking:false});
const p={id:'reactor',...at(3,4),a:homeRoad.a,role:'adult'};
daily.snapshot(g);E.hornTraffic(g);g.worldT+=.4;daily.snapshot(g);
assert.equal(daily.react(g,p).reaction,'horn');
g.braking=true;g.v=8;g.worldT+=.15;daily.snapshot(g,{wet:1});
assert.equal(daily.react(g,p).reaction,'startle');
assert.equal(daily.react(g,{...p,id:'wet',...at(0,2)}).reaction,'splash');
assert.equal(daily.react(g,{...p,id:'curb',...at(4,.9)}).reaction,'avoid');
daily.react(g,{...p,id:'pet',dog:true});assert(daily.sounds(g).some(s=>s.name==='bark'));
g.v=0;g.braking=false;g.worldT+=3;
const scene=E.fresh(E.defaultVehicle,false,"city");scene.worldT=summer;
const fake={...E,accidentVehicles:()=>[{n:{medical:true},p:{x:scene.x+5,y:scene.y+1}}]};
const response=D.create(fake);response.observe(scene,fake.accidentVehicles(scene));response.snapshot(scene);
assert(Number.isFinite(response.react(scene,{id:'siren',x:scene.x+7,y:scene.y+2,a:2}).lookA));
scene.accident={victim:{x:scene.x+6,y:scene.y+1}};scene.worldT+=.1;response.snapshot(scene);
scene.worldT+=3;response.snapshot(scene);
const responses=new Set();
for(let j=0;j<25;j++)responses.add(response.react(scene,{id:'spectator'+j,x:scene.x+2,y:scene.y+2,a:0}).reaction);
for(const k of ['call','record','watch'])assert(responses.has(k));
console.log('PASS crossing escort, running and looking, horn, braking, splash, avoidance, barking, ambulance, accident witnesses');
// The parking query is called recursively by the recovery planner if a
// neighbourhood observer asks the engine to materialise the tow vehicle.
{
 const i=E.R.vehicles.findIndex(v=>v.cat==='B+E'),r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway),d=r.len*.55;
 const q=E.fresh(i,false,'city'),time=Date.parse('2026-12-14T11:00:00Z')/1000;
 Object.assign(q,E.lane(r,1,d),{a:r.a,v:100/3.6,worldT:time,t:20,roadQuiz:null});
 E.restoreTrailer(q,{});
 const other={id:'qa-impact',kind:'car',model:'polonez',road:r.id,dir:-1,d:r.len-d-(E.playerLength(q)+E.classicProfile('polonez').length)/2+.04,v:100/3.6,lateral:-r.width*.25,wait:0};
 q.traffic=[other];
 const life=D.create(E);
 E.registerStreetActors((target,reach)=>target===q?life.contact(target,reach):[],life.parking,(_,p)=>life.react(q,p),life.horn);
 life.snapshot(q);
 E.startAccident(q,{x:q.x,y:q.y,a:q.a},()=>.3,other);
 assert(E.needsWorkshop(q));
 for(let k=0;k<245&&q.accident;k++){
  if(k===40)for(let j=0;j<3;j++){
   E.answerAccident(q,q.accident.orders[j].indexOf(0));assert(E.nextAccidentQuestion(q));
  }
  q.worldT+=.1;
  E.parkedNear(q.x,q.y,30,q);
  life.observe(q,E.accidentVehicles(q));
  life.snapshot(q);
  E.tickAccident(q,.1,true);
 }
 assert.equal(q.accident,null);assert.equal(q.damage,null);
 assert.equal(E.locate(q.x,q.y,q.a).r.feature.siteId,E.salvageYard.id);
 assert.equal(q.trailerState.angle,q.a);
 console.log('PASS live residents during B+E collision, first aid, dispatch and aligned workshop exit');
}
