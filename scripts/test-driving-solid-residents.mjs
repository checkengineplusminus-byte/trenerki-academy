// No canvas mocks or test-only placement. Actors use production schedules,
// addresses, dimensions, orientation, prop transforms and street callbacks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/academy/driving-residents.js';
const engine=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(engine+';return worldEngine({population:false})')(),D=globalThis.DrivingDaily;
const summer=+new Date(2026,6,2,16)/1000,spawn=()=>E.fresh(E.defaultVehicle,false,'city');
const g=spawn(),daily=D.create(E),weather={rain:0};
E.registerStreetActors(daily.contact,daily.parking,daily.react,daily.horn,daily.solids);
const body=v=>({...v,length:E.actorLength(v),width:E.actorWidth(v)});
const place={x:142,y:208,a:1.208,seed:71,kind:'work',key:'propcheck'};
let props=0;
for(let id=1;id<=100;id++){
 const job={id,index:7,duration:id===1?115:46,u:.41};
 const visible=D.scene(place,job,true,true),physics=D.scene(place,job,false,false);
 assert.deepEqual(visible.solids,physics.solids);
 assert.equal(new Set(physics.solids.map(s=>s.id)).size,physics.solids.length);
 for(const s of physics.solids){
  assert(s.dailyProp&&s.length>0&&s.width>0&&s.height>0&&[s.x,s.y,s.a].every(Number.isFinite));props++;
 }
 if([1,5,7,16,17,18,19,30,31,33,35,60,61,65,66,68,73,75,80,81,83,90,91].includes(id))
  assert(physics.solids.length>0,'missing ground body '+id);
}
console.log('PASS',props,'metric prop footprints match camera-independent physics');
const origin={x:g.x,y:g.y},home=E.urbanSites.find(s=>s.kind==='home');
const points=[origin,{x:home.x+34,y:home.y+113},...E.busStops.slice(0,12),...E.urbanSites.slice(0,13)];
let poses=0,vCount=0,buildings=0,occupied=null;
for(const target of points){
 Object.assign(g,{x:target.x,y:target.y,worldT:summer,v:0});
 const fixed=E.pedestrianSceneBodies(g,g.x,g.y,87,null,g,true);
 buildings+=fixed.filter(b=>b.occluderKind==='building').length;
 for(let j=0;j<120;j++){
  g.worldT=summer+2*j;
  const f=daily.snapshot(g,weather),cars=f.cars.map(body);
  if(!occupied&&f.parts.length)occupied={at:g.worldT,prop:f.parts[0]};
  if(j%19===0)assert.deepEqual(daily.solids(g,99),f.parts);
  for(const car of cars){vCount++;assert(!fixed.some(b=>E.npcContact(car,b)),'garage vehicle spawned over another body');}
  const all=[...fixed,...cars,...f.parts];
  for(let k=0;k<f.people.length;k++){
   const p=f.people[k];poses++;
   for(let i=0;i<k;i++){
    const b=f.people[i];assert(Math.hypot(b.x-p.x,b.y-p.y)>=.499,'resident overlap '+p.id);
   }
   for(const b of all){
    if(b.site===p.scene&&b.seat)continue;
    if(Math.abs(p.x-b.x)+Math.abs(p.y-b.y)>b.length+b.width+2)continue;
    if(E.pedestrianClearance(p,b)<(b.dailyProp?.26:.34))assert.fail('clipped '+p.daily+' / '+p.id+' into '+b.id);
   }
  }
 }
}
assert(poses>30000&&vCount>100&&buildings>0);
console.log('PASS',points.length,'locations,',poses,'grounded poses,',vCount,'garage car poses without overlap');
{
 const {at,prop}=occupied,q=spawn();
 Object.assign(q,{x:prop.x,y:prop.y,worldT:at});
 const f=daily.snapshot(q,weather);
 assert(!f.parts.some(b=>b.id===prop.id));
 assert(!f.parts.some(b=>E.playerBodies(q).some(a=>E.npcContact(a,b))));
 console.log('PASS occupied space rejects spawning a new solid');
}
{
 // Park across a real runner route. Ensure they reach the far side without
 // snapping through a bumper between ticks, then rejoin the lap.
 Object.assign(g,origin,{worldT:summer});
 const site=D.placesNear(E,g.x,g.y,51).find(q=>q.kind==='walk');
 let time;
 for(let j=0;j<2000;j++){const job=D.schedule(site,summer+j,weather);if(job?.id===39){time=summer+j-job.duration*job.u;break;}}
 assert(Number.isFinite(time));
 const at=E.orientedPoint(site.x,site.y,site.a,0,-.78);
 const car=body({id:'qa-parked',a:site.a+Math.PI/2,...at,model:'125p',kind:'car'});
 g.streetParked=[car];
 let prev=null,detour=0,crossed=false;
 for(let i=0;i<120;i++){
  g.worldT=time+.05*i+.0001;
  const p=daily.snapshot(g,weather).list.find(s=>s.place.key===site.key).people[0];
  if(p.avoiding)detour++;
  if((p.x-at.x)*Math.cos(site.a)+(p.y-at.y)*Math.sin(site.a)>1.35)crossed=true;
  if(prev){
   assert(Math.hypot(p.x-prev.x,p.y-prev.y)<.17,'unphysical step');
   for(let k=0;k<=5;k++){
    const mid={x:prev.x+(p.x-prev.x)*k/5,y:prev.y+(p.y-prev.y)*k/5};
    assert(E.pedestrianClearance(mid,car)>.34,'tunnelled through parked car');
   }
  }
  prev=p;
 }
 assert(detour>8&&crossed);
 console.log('PASS blocked runner changes course and clears parked car with every 50 ms step checked');
}
