import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../public/academy/'+file,import.meta.url),'utf8');
const E=new Function(read('driving-world-engine.js')+';return worldEngine({population:false,panelEstates:false});')();
const html=read('driving-world.html');
const honk=new Function('E','g','life','drivingInputBlocked','playEffect',html.match(/function honk\(\)\{[^}]+\}/)[0]+';honk();');
const road=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&r.width>=9&&E.passZone(r,1,150));
function scene(r=road,d=150,opposite=false,clock=70){
 const n={id:'blocking',kind:'car',road:r.id,dir:1,d,v:0,wait:0};
 const g=E.fresh(E.defaultVehicle);
 Object.assign(g,E.lane(r,1,d+(opposite?10.6:-10)),{a:E.ang(r.a+(opposite?Math.PI:0)),t:clock,worldT:clock,v:0,roadQuiz:null,traffic:[n]});
 return {g,n};
}
function tick(g,count,check=()=>{}){
 for(let i=0;i<count;i++){
  E.advanceWorld(g,.1);
  const n=g.traffic.find(o=>o.id==='blocking');
  assert.ok(n&&!n.crashed&&!g.accident);
  const b={...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)};
  assert.ok(!E.playerBodies(g).some(o=>E.npcContact(o,b)));
  check(n);
 }
}
{
 const {g,n}=scene();
 const other={...n,id:'other',d:162};
 g.traffic.unshift(other);
 honk(E,g,{foot:()=>true},()=>false,()=>{});
 assert.ok(!n.hornResponse);
 // A muted mixer must have no effect on the driver's behaviour.
 honk(E,g,null,()=>false,()=>{});
 assert.ok(n.hazardLights&&n.braking&&!other.hornResponse);
 assert.equal(E.hornTraffic(g),false);
 tick(g,5,car=>assert.equal(car.d,150));
 tick(g,4);
 assert.equal(n.hazardLights,false);
 assert.equal(n.junctionSignal,1);
 tick(g,17);
 assert.ok(E.ang(E.npcHeading(n)-road.a)>.05);
 tick(g,20);
 assert.ok(n.lateral>road.width/4+.75&&n.lateral+E.actorWidth(n)/2<road.width/2);
 assert.equal(E.hornTraffic(g),false);
 tick(g,18);
 assert.equal(n.junctionSignal,-1);
 tick(g,38);
 assert.ok(!n.hornResponse&&!n.junctionSignal&&Math.abs(n.lateral-road.width/4)<.03);
}
{
 const {g,n}=scene(road,150,true);
 assert.ok(E.hornTraffic(g));
 tick(g,45);
 assert.ok(n.lateral>road.width/4+.5);
 assert.ok(160.6-n.d-(E.playerLength(g)+E.actorLength(n))/2>=2.99);
 Object.assign(g,E.lane(road,-1,road.len-160.6));
 tick(g,65);
 assert.ok(!n.hornResponse);
}
{
 const {g,n}=scene();
 const wall={id:'wall',street:true,kind:'car',trainingIndex:g.index,...E.lane(road,1,150,road.width/2-.35),a:road.a};
 g.streetParked=[wall];
 assert.ok(E.hornTraffic(g));
 tick(g,20,car=>assert.equal(car.lateral,road.width/4));
 assert.ok(!n.hornResponse);
}
{
 const {g,n}=scene();
 n.v=9;
 assert.equal(E.hornTraffic(g),false);
 n.v=0;n.d=137;
 g.worldT+=2;
 assert.equal(E.hornTraffic(g),false);
}
function pedestrian(g,p){
 g.playerAvatar={version:1,outside:true,id:'person',...p,a:g.a,parked:{x:g.x,y:g.y,a:g.a,index:g.index}};
}
{
 const {g,n}=scene();
 assert.ok(E.hornTraffic(g));
 pedestrian(g,E.lane(road,1,150,road.width/2-.55));
 tick(g,18,car=>assert.equal(car.lateral,road.width/4));
 assert.ok(!n.hornResponse);
}
const intersection=E.roads.find(r=>!r.oneway&&r.urban&&r.len>60&&r.width>=8&&r.B.edges.length>=4&&E.rule(r,1)==='light');
function atLight(r,colour){
 const t=Array.from({length:44},(_,i)=>50+i).find(t=>E.light(r.B,t,r)===colour&&E.light(r.B,t+9,r)===colour);
 const {g,n}=scene(r,r.len-E.approachStopDistance(r,1),false,t);
 const straight=E.straightExit(r,1);
 n.nextRoad=straight.r.id;
 return {g,n,straight};
}
{
 const {g,n,straight}=atLight(intersection,'red');
 assert.ok(E.hornTraffic(g));
 const start=n.d;
 tick(g,22,car=>assert.equal(car.d,start));
 assert.equal(n.nextRoad,straight.r.id);
}
{
 const {g,n,straight}=atLight(intersection,'green');
 assert.ok(E.hornTraffic(g));
 tick(g,10);
 assert.notEqual(n.nextRoad,straight.r.id);
 const goal=n.nextRoad;
 assert.ok(n.junctionSignal);
 tick(g,15);
 assert.ok(n.turn);
 const point=E.turnPoint(n.turn,n.turn.length);
 pedestrian(g,point);
 tick(g,10);
 assert.equal(n.v,0);
 assert.ok(n.braking&&n.turn);
 g.playerAvatar=null;
 tick(g,60);
 assert.equal(n.road,goal);
}
console.log('PASS horn response, muted input, target selection, cooldown, oncoming and following, occupied shoulder, pedestrians, lights and safe turns');
// Neither a reload nor the end of a timer may pull a yielding driver into
// a vehicle still passing it. Use the actual road tangent in both directions.
for(const dir of [1,-1]){
 const {g,n}=scene();
 n.dir=dir;Object.assign(g,E.lane(road,dir,140),{a:E.direct(road,dir).a});
 assert.ok(E.hornTraffic(g));
 let prev={d:n.d,lateral:road.width/4,yaw:0},peak=0;
 tick(g,27,car=>{
  const delta=car.lateral-prev.lateral,ds=car.d-prev.d,yaw=E.ang(E.npcHeading(car)-g.a);
  if(ds>.001)assert.ok(Math.abs(Math.atan2(delta,ds)-(yaw+prev.yaw)/2)<.012);
  else assert.ok(Math.abs(delta)<1e-7);
  prev={d:car.d,lateral:car.lateral,yaw};peak=Math.max(peak,yaw);
 });
 assert.ok(peak>.15);
 const save=JSON.parse(JSON.stringify({nearTraffic:E.nearbyTrafficSave(g),worldT:g.worldT}));
 g.traffic=[];E.restoreNearbyTraffic(g,save);
 const car=g.traffic.find(x=>x.id===n.id);
 assert.equal(car.lateral,n.lateral);assert.equal(E.npcHeading(car),E.npcHeading(n));
 tick(g,28);
 const edge=car.lateral;
 Object.assign(g,E.lane(road,dir,car.d,edge-(E.actorWidth(car)+E.playerBodies(g)[0].width)/2-.38));
 tick(g,33,o=>assert.ok(Math.abs(o.lateral-edge)<.01));
 assert.ok(car.hornResponse&&car.junctionSignal===-1);
 // Continue past the car. Stopping farther up the road would create a new obstacle and trigger an overtake.
 const ahead=car.d+26;g.v=10;
 Object.assign(g,E.lane(road,dir,ahead));
 let frame=0,merged=false;
 tick(g,51,o=>{
  Object.assign(g,E.lane(road,dir,ahead+(++frame)));
  if(!o.hornResponse){assert.ok(Math.abs(o.lateral-road.width/4)<.01);merged=true;}
 });
 assert.ok(merged);
}
console.log('PASS tangent, reload and occupied merge in both directions');
