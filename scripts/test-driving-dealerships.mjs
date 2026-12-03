import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false}),g=E.fresh(),base=E.locate(g.x,g.y,g.a);
assert.equal(E.dealers.length,6);
const models=E.R.vehicles.flatMap((v,index)=>v.price?[{...v,index}]:[]);
for(const cat of ['B','A']){
 const family=models.filter(v=>v.cat===cat);
 assert.deepEqual(family.map(v=>v.price),[1000,2000,4000,6000,8000]);
 assert.deepEqual(family.map(v=>v.top),[195,220,245,270,300]);
 assert.ok(family.every((v,i)=>!i||v.acceleration>family[i-1].acceleration));
}
assert.ok(!E.buyVehicle(g,models[0].index));
for(const lot of E.dealers){
 const dest=E.gpsSiteTarget(lot.id);assert.ok(E.gpsPlan(base,dest)?.meters>0);
 const r=E.roads[dest.road];Object.assign(g,E.lane(r,1,dest.u),{a:r.a,bank:0});
 assert.equal(E.dealerAt(g).id,lot.id);
 assert.ok(!E.buyVehicle(g,models[0].index));assert.ok(!E.switchVehicle(g,models[0].index));
 g.bank=42000;
 for(const m of models){assert.ok(E.buyVehicle(g,m.index));assert.ok(!E.buyVehicle(g,m.index));assert.ok(E.switchVehicle(g,m.index));}
 assert.equal(g.bank,0);
 const saved=JSON.parse(JSON.stringify(g)),copy=E.fresh(g.index);E.restoreGarage(copy,saved);
 assert.equal(copy.ownedModels.length,10);assert.equal(copy.index,g.index);
 for(const m of models){assert.ok(E.sellVehicle(g,m.index));assert.ok(!E.sellVehicle(g,m.index));}
 assert.equal(g.bank,10000);assert.equal(g.ownedModels.length,0);assert.equal(E.vehicle(g.index).cat,'A');
 assert.ok(!E.sellVehicle(g,g.index));
}
console.log('PASS six reachable forecourts, sixty purchases and sales, exact points, ownership gates, active-vehicle sale and garage restore');

const road=E.roads.find(r=>r.name==='Wjazd na złom'),state=E.fresh(),w={...E.lane(road,1,18),road:road.id,dir:1,a:road.a,id:'yard-delivery',kind:'car',model:'125p',length:4.4,width:1.85};
let scene=E.createRecovery(state,w);state.npcRecovery=[scene];let last=E.recoveryWreckPose(scene),reloaded=false;
for(let frame=0;frame<5400&&!scene.finished;frame++){
 state.worldT+=.05;E.recoveryTick(state,scene,.05);
 const visible=[...E.npcRecoveryVehicles(state),...E.yardVehicles(state)].filter(o=>o.n.id===w.id||o.n.id==='yard-'+w.id);
 assert.equal(visible.length,1,'exactly one rendering owner throughout loading, unloading and handoff');
 const p=visible[0].p;assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<1,'continuous world coordinates');last=p;
 if(scene.unload>3&&!reloaded){
  const data=JSON.parse(JSON.stringify(state));E.restoreRecoveryState(state,data);scene=state.npcRecovery[0];reloaded=true;
 }
}
assert.ok(scene.finished&&reloaded);assert.equal(state.yardStock.length,1);
state.npcRecovery=[];const stages=new Set();
for(let step=0;step<520&&state.yardStock.length;step++){
 stages.add(E.yardStage(state.yardStock[0].age));E.advanceWorld(state,.25);
}
assert.equal(stages.size,5);assert.equal(state.yardSales,1);assert.equal(state.yardStock.length,0);
console.log('PASS loaded truck follows public road into scrapyard, reload midway down the ramp, workshop repair, display and sale');

const rural=E.roads.find(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.station&&!r.feature.parking&&r.len>1300&&r.width>8&&r.width<14&&!r.waterCrossings?.length&&!E.workZones.some(z=>z.r===r));
const game=E.fresh();Object.assign(game,E.lane(rural,1,242,rural.width+5),{a:rural.a,worldT:0});
const target={id:'scene-wreck',kind:'car',road:rural.id,dir:1,d:300,v:0,crashed:true,crashAt:0};
const driver={id:'driver',kind:'car',road:rural.id,dir:1,d:212,v:11,wait:0};
const opposing={id:'opposing',kind:'car',road:rural.id,dir:-1,d:rural.len-360,v:8,wait:0};
game.traffic=[target,driver,opposing];let passed=false,stopped=false,directed=false;
for(let i=0;i<1500;i++){
 E.advanceWorld(game,.05);game.traffic=game.traffic.filter(n=>[target,driver,opposing].includes(n));
 const crew=E.recoveryDetails(game),p=E.npcPoint(driver);
 if(crew.workers.some(o=>o.directing))directed=true;
 if(driver.v<.2&&driver.d<280)stopped=true;
 if(driver.incidentPass){passed=true;assert.ok(directed);assert.ok(opposing.road!==rural.id||opposing.d>=rural.len-270,'oncoming traffic clears first');}
 for(const actor of E.recoveryActors(game))assert.ok(!E.npcContact({...p,a:E.npcHeading(driver),length:4.5,width:1.85},actor),'bypassing driver clears truck and wreck');
 if(driver.d>345)break;
}
assert.ok(stopped&&passed&&driver.d>345&&!driver.crashed&&!opposing.crashed);
console.log('PASS driver stops behind triangle, yields to opposing traffic, follows marshal past the incident and rejoins lane');
