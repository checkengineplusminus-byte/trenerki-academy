// Run against the actual engine (no DOM and no renderer substitutions).
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const base="../public/academy/driving-";
const read=path=>readFileSync(new URL(base+path,import.meta.url),"utf8");
const E=new Function(read("world-engine.js")+";return worldEngine({population:false})")();
const avatar=createRequire(import.meta.url)(base+"player.js").create(E);
const g=E.fresh(E.defaultVehicle,false,"city");
g.worldT=Date.parse("2026-07-05T13:05:00Z")/1000;
let people=[],obstacles=[];
E.registerStreetActors(()=>people,null,null,null,()=>obstacles);
g.roadQuiz=null;
assert(avatar.exit(g).ok);
const initial=avatar.pose(g),ahead=d=>E.orientedPoint(initial.x,initial.y,initial.a,d,0);
people=[{...ahead(1.15),id:'daily-person',a:initial.a,daily:30,v:0,walking:false}];
let min=Infinity;
for(let i=0;i<12;i++){
 g.worldT+=.05;avatar.step(g,{gas:true,run:true},.05);
 const p=avatar.pose(g),sep=Math.hypot(people[0].x-p.x,people[0].y-p.y);
 min=Math.min(min,sep);
}
console.log('Avatar vs resident, minimum distance',min.toFixed(3));
assert(min>=.61,'walked through resident');
g.playerAvatar=null;
const v=E.vehicle(g.index);
const p=E.orientedPoint(g.x,g.y,g.a,12,0);
obstacles=[{id:"lamp",...p,a:0,width:.18,length:.18,height:6}];
people=[];
const finish={...g,...E.orientedPoint(g.x,g.y,g.a,18,0)};
const impact=E.streetImpact(finish,g);
assert(impact?.t>0&&impact.t<1);
assert(!E.streetImpact({...g,...E.orientedPoint(g.x,g.y,g.a,3,0)},g));
const stops=E.busStops.slice(0,10);
for(const stop of stops){
 const geo=E.busStopGeometry(stop),boxes=E.streetSolids({...g,...geo.shelter},10).filter(b=>b.shelter);
 assert(boxes.length>=4);
 for(const [x,y] of [[-3.1,0],[3.1,0],[0,1.05],[-.56,.48]])assert(boxes.some(b=>E.pedestrianClearance(geo.local(x,y),b)<0));
 assert(boxes.every(b=>E.pedestrianClearance(geo.local(0,-.59),b)>.34));
}
console.log('Swept contact with thin obstacle; rear, sides, seating and open front of 10 shelters');
obstacles=[];
const route=E.roads.find(r=>r.urban&&r.len>105&&!r.station&&E.roadsideProfile(r)?.sidewalk);
Object.assign(g,E.lane(route,1,50),{a:route.a});
const at=E.lane(route,1,55,route.width/2+1.9);
let worst=Infinity,finished=0;
for(let i=0;i<110;i++){
 g.worldT+=.08;
 people=[-1,1].map(dir=>({id:'pair'+dir,...E.orientedPoint(at.x,at.y,route.a,dir*(i*.10-5),0),
  a:dir===1?route.a:route.a+Math.PI,v:1.25,walking:true}));
 E.pedestrianTrafficTick(g,.08);
 const [a,b]=people.map(p=>E.pedestrianPose(g,p));
 worst=Math.min(worst,Math.hypot(a.x-b.x,a.y-b.y));
 if(i===109)finished=people.filter((p,j)=>Math.hypot(p.x-[a,b][j].x,p.y-[a,b][j].y)<2).length;
}
console.log('Opposing walkers, minimum distance',worst.toFixed(3),'walkers passed',finished);
assert(worst>.56);assert.equal(finished,2);

// A larger vehicle must also reject a prop well behind the original car.
{
 const game=E.fresh(E.defaultVehicle,false,"city"),old=game.index;
 game.worldT=1798730572;game.roadQuiz=null;people=[];
 const rig=E.R.vehicles.findIndex(v=>v.cat==="C1+E"&&!v.price);
 const tail=E.playerBodies({...game,index:rig,trailerState:null}).at(-1);
 obstacles=[{id:"stand",x:tail.x,y:tail.y,length:.28,width:.30,a:.46}];
 assert.equal(E.switchVehicle(game,rig),false);assert.equal(game.index,old);
 obstacles=[];
 assert.equal(E.switchVehicle(game,rig),true);
 console.log('Trailer change rejected while a fixture is in the way, allowed after it leaves');
}
