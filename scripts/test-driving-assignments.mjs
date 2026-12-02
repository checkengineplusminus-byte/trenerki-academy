import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),assignments=E.missions.filter(m=>m.stages);
const categories=[...new Set(E.R.vehicles.map(v=>v.cat))];
let routes=0,checks=0;
assert.equal(new Set(assignments.map(m=>m.quiz[0])).size,assignments.length);
for(const cat of categories){
 const index=E.R.vehicles.findIndex(v=>v.cat===cat);
 let g=E.fresh(index);g.missionCompleted={[cat]:[1,2,3,4,5]};
 for(const spec of assignments){
  assert.equal(E.nextMission(g).id,spec.id);assert.ok(E.startMission(g,spec.id));
  const bank=g.bank;let previous=null;
  for(const [i,stage] of spec.stages.entries()){
   assert.equal(E.missionStage(g),stage);
   const route=E.missionPlan(g);
   assert.ok(route,cat+' · '+spec.id+' · '+stage.place);
   assert.ok(route.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,index)));routes++;
   const target=g.mission.target,r=E.roads[target.road],dir=route.legs.at(-1).dir;
   if(spec.id===11&&i)assert.notEqual(target.site,previous.site);
   previous=target;
   const restored=E.fresh(index);restored.dist=g.dist;restored.bank=g.bank;restored.fuel=g.fuel;
   E.restoreMissionState(restored,JSON.parse(JSON.stringify(g)));
   assert.equal(restored.mission.stage,i);assert.equal(restored.mission.target.label,target.label);
   assert.equal(restored.mission.target.road,r.id);g=restored;
   const at=u=>({r,u,dir}),pose=u=>Object.assign(g,E.lane(r,dir,dir===1?u:r.len-u),{a:E.direct(r,dir).a});
   const cur=at(target.u);
   pose(target.u);g.v=8;assert.equal(E.missionInteract(g),false);
   E.missionObserve(g,cur,cur,.05);assert.equal(g.mission.stage,i);
   switch(stage.action){
    case 'sign': {
     const before=at(target.u-dir*.2),after=at(target.u+dir*.2);
     E.missionObserve(g,{...after,dir:-dir},{...before,dir:-dir},.05);assert.equal(g.mission.stage,i);
     E.missionObserve(g,before,after,.05);break;
    }
    case 'slow': {
     for(let k=0;k<100;k++)E.missionObserve(g,cur,cur,.05);
     assert.equal(g.mission.stage,i);g.v=2;
     for(let k=0;k<60&&g.mission.stage===i&&g.mission.phase==='drive';k++){
      const u=target.u+dir*(k*.1-5);
      E.missionObserve(g,at(u),at(u+dir*.1),.05);
     }
     break;
    }
    case 'park':case 'wait': {
     g.v=0;g.handbrake=true;
     for(let k=0;k<20;k++)E.missionObserve(g,cur,cur,.05);
     g.v=.5;E.missionObserve(g,cur,cur,.05);assert.equal(g.mission.hold,0);g.v=0;
     for(let k=0;k<stage.seconds*20;k++)E.missionObserve(g,cur,cur,.05);
     break;
    }
    default:{
     g.v=0;
     if(stage.action==='fuel')g.fuel=cat==='B'?50:35;
     const oldRefuels=g.refuels;
     assert.ok(E.missionInteract(g),cat+' · '+spec.title+' · '+stage.place);
     if(stage.action==='fuel'){assert.equal(g.fuel,50);assert.equal(g.refuels-oldRefuels,cat==='B'?0:1);}
     assert.equal(E.missionInteract(g),false);break;
    }
   }
   checks++;assert.ok(i===spec.stages.length-1?g.mission.phase==='quiz':g.mission.stage===i+1,cat+' · '+spec.id+' · '+i);
  }
  const q=E.missionQuestion(g);assert.equal(q.category,cat);
  assert.ok(E.answerMission(g,q.correct));assert.equal(g.bank,bank+spec.id);assert.equal(E.answerMission(g,q.correct),false);
 }
 assert.equal(E.nextMission(g),null);
}
console.log('PASS '+assignments.length+' field missions across '+categories.length+' categories, '+routes+' directed stage routes and '+checks+' completed practical tasks.');
// Keep an unfinished delivery when its driver changes category and reloads.
{
 const g=E.fresh(),index=g.index,cat=E.vehicle(index).cat,other=E.R.vehicles.findIndex(v=>v.cat==='A');
 g.missionCompleted={[cat]:[1,2,3,4,5]};E.startMission(g,6);const route=E.missionPlan(g);
 const t=route.target,r=E.roads[t.road],dir=route.legs.at(-1).dir;
 Object.assign(g,E.lane(r,dir,dir===1?t.u:r.len-t.u),{a:E.direct(r,dir).a});
 assert.ok(E.missionInteract(g));const delivery=E.missionPlan(g).target;
 assert.ok(E.switchVehicle(g,other));assert.equal(E.missionStage(g),null);
 const g2=E.fresh(other);E.restoreMissionState(g2,JSON.parse(JSON.stringify(g)));
 assert.ok(E.switchVehicle(g2,index));assert.equal(g2.mission.stage,1);assert.equal(g2.mission.target.site,delivery.site);
}
// Plan real routes from outlying towns, including a loaded truck and moped.
for(const town of E.towns){
 const index=E.R.vehicles.findIndex(v=>v.cat===['C+E','AM','B'][town.id%3]);
 const site=E.urbanSites.find(s=>s.town===town.id&&s.kind==='market'),t=E.gpsSiteTarget(site.id,index),r=E.roads[t.road];
 const g=E.fresh(index);Object.assign(g,E.lane(r,1,t.u),{a:r.a});
 const id=[6,8,9,11][town.id%4];g.missionCompleted={[E.vehicle(index).cat]:E.missions.slice(0,id-1).map(s=>s.id)};
 assert.ok(E.startMission(g,id));assert.ok(E.missionPlan(g),town.name);
}
console.log('PASS saved cross-category handoff and legal dispatch from all twelve town regions.');
