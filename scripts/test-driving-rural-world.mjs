import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),E=require('../public/academy/driving-world-engine.js')();
const g=E.fresh(),B=E.defaultVehicle;
const learners=E.initLearners(g);assert.equal(learners.length,160);assert.equal(new Set(learners.map(n=>n.id)).size,160);
for(const cat of new Set(E.R.vehicles.map(v=>v.cat)))assert.equal(learners.filter(n=>E.vehicle(n.trainingIndex).cat===cat).length,10,cat);
for(const n of learners){const r=E.roads[n.road];assert.ok(!E.R.access(r.tag,E.vehicle(n.trainingIndex),n.dir===-1));assert.equal(E.actorLength(n),E.vehicle(n.trainingIndex).length);assert.equal(E.actorWidth(n),E.vehicle(n.trainingIndex).width);}
const regions=new Set(learners.map(n=>{const p=E.npcPoint(n);return Math.floor(p.x/20000)+':'+Math.floor(p.y/20000);}));assert.ok(regions.size>=15,regions.size);
// Test persisted, continuous offscreen road travel: not 160 decorative map markers.
g.x=-10000;g.y=-10000;const original=learners.map(n=>({...E.npcPoint(n)}));
for(let i=0;i<3600;i++){g.worldT+=.25;E.syncRuralWorld(g,.25);}
const moved=learners.filter((n,i)=>Math.hypot(E.npcPoint(n).x-original[i].x,E.npcPoint(n).y-original[i].y)>100);
assert.ok(moved.length>145,moved.length);
for(const n of learners){const r=E.roads[n.road];assert.ok(n.d>=0&&n.d<=r.len&&Number.isFinite(E.npcPoint(n).x));assert.ok(!E.R.access(r.tag,E.vehicle(n.trainingIndex),n.dir===-1),n.id+' entered restricted road');}
const saved=E.worldPopulationSave(g),copy=E.fresh();E.restoreWorldPopulation(copy,JSON.parse(JSON.stringify(saved)));assert.deepEqual(E.worldPopulationSave(copy),saved);assert.ok(JSON.stringify(saved).length<12000);
// Switching category neither recreates the map nor resets its actors, score or clock.
const sw=E.fresh();E.initLearners(sw);sw.dist=12500;sw.bank=300;sw.worldT=8765;sw.fuel=31;const refs={learners:sw.learners,traffic:sw.traffic,x:sw.x,y:sw.y};
for(const cat of new Set(E.R.vehicles.map(v=>v.cat))){const index=E.R.vehicles.findIndex(v=>v.cat===cat);assert.ok(E.switchVehicle(sw,index),cat);assert.equal(sw.learners,refs.learners);assert.equal(sw.traffic,refs.traffic);assert.equal(sw.worldT,8765);assert.equal(sw.dist,12500);assert.equal(sw.bank,300);assert.equal(sw.fuel,31);assert.equal(sw.x,refs.x);assert.equal(sw.y,refs.y);}
const motorway=E.roads.find(r=>r.motorway),bad=E.fresh(B);Object.assign(bad,E.lane(motorway,1,200),{a:motorway.a});assert.equal(E.switchVehicle(bad,E.R.vehicles.findIndex(v=>v.cat==='AM')),false);
const cropColors=new Set();for(let x=0;x<100000;x+=375)for(let y=0;y<100000;y+=500){const c=E.cropAt(x,y);cropColors.add(c.color);assert.equal(E.cropAt(x+1,y+1).id,c.id);}assert.equal(cropColors.size,8);
assert.ok(E.farmSites.length>=80);assert.ok(E.farmSites.some(s=>s.combine));assert.ok(E.farmSites.some(s=>!s.combine));
// At the field entrance a machine yields to a nearby moving player, then crosses
// at continuous low speed once the road is clear. No new actor spawns on the road.
const site=E.farmSites[0],r=E.roads[site.road],farm=E.fresh();farm.worldT=1;farm.x=site.x;farm.y=site.y;farm.v=12;E.initLearners(farm);farm.learners.forEach(n=>{n.crashed=true;});E.syncRuralWorld(farm,.25);const n=farm.farmActive[site.id];n.cycle=-1;
for(let i=0;i<120;i++){farm.worldT+=.25;E.syncRuralWorld(farm,.25);}assert.equal(n.state,'wait');assert.equal(n.crossing,undefined);assert.ok(Math.abs(n.offset)>r.width/2);
farm.x=site.x-r.dy*150;farm.y=site.y+r.dx*150;farm.v=0;let crossed=false,prev={x:n.x,y:n.y};
for(let i=0;i<100;i++){farm.worldT+=.25;E.syncRuralWorld(farm,.25);if(n.crossing){crossed=true;assert.ok(Math.hypot(n.x-prev.x,n.y-prev.y)<=.451);}prev={x:n.x,y:n.y};if(farm.farmCrossings)break;}assert.ok(crossed);assert.equal(farm.farmCrossings,1);
// Nearby learners actually join the full collision / signal / yielding traffic.
const active=E.fresh(),p=E.npcPoint(E.learnerCatalog[45]);active.x=p.x+90;active.y=p.y;active.worldT=100;E.advanceWorld(active,.05);assert.ok(active.traffic.some(n=>n.learner!==undefined));
const tanker=E.R.vehicles.find(v=>v.model==='tanker');assert.equal(tanker.cat,'C');assert.equal(E.actorLength({model:'tanker'}),9.2);assert.ok(E.R.access({maxheight:'3'},tanker));
console.log('PASS rural shared world',JSON.stringify({learners:learners.length,categories:16,regions:regions.size,moving:moved.length,crops:cropColors.size,farmSites:E.farmSites.length,saveBytes:JSON.stringify(saved).length,report:E.trainingWorldReport(g)}));

// Ten regional traffic contexts and actual farm-car braking / checkpoint checks.
{
let active=0;
for(let region=0;region<10;region++){
 const original=E.learnerCatalog[region*16],r=E.roads[original.road],p=E.lane(r,original.dir,original.d-80),g=E.fresh();Object.assign(g,p,{a:E.direct(r,original.dir).a,worldT:100+region*130,weather:{grip:region%2?.6:1}});
 for(let i=0;i<240;i++)E.advanceWorld(g,.05);
 assert.equal(E.initLearners(g).length,160);for(const n of g.traffic){const q=E.npcPoint(n);assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y)&&Number.isFinite(n.v));if(n.learner!==undefined){active++;assert.ok(!E.R.access(E.roads[n.road].tag,E.vehicle(n.trainingIndex),n.dir===-1));}}
}
console.log('PASS ten regional traffic scenes; local learners:',active);
const site=E.farmSites[0],r=E.roads[site.road],g=E.fresh();g.x=site.x-r.dy*150;g.y=site.y+r.dx*150;g.worldT=10;E.initLearners(g).forEach(n=>n.crashed=true);
const farm={...E.farmPose(site,g.worldT),state:'cross',side:1,offset:1,forward:0,crossing:true,cycle:Math.floor(g.worldT/180)};g.farmActive={[site.id]:farm};
const car={id:'approach-test',kind:'car',road:r.id,dir:1,d:site.d-23,v:10,wait:0};g.traffic=[farm,car];E.advanceWorld(g,.05);assert.ok(car.braking&&car.v<10);assert.ok(g.traffic.includes(farm));
const save=E.farmSave(g),restored=E.fresh();restored.worldT=g.worldT;E.restoreFarms(restored,save);assert.equal(restored.farmActive[site.id].state,'cross');assert.equal(restored.farmActive[site.id].x,farm.x);assert.equal(restored.farmActive[site.id].y,farm.y);
console.log('PASS crossing farm machine brakes actual autonomous car; checkpoint preserves crossing pose');

}

// A farm wreck stops immediately, is collected by the existing 5-second recovery,
// and cannot reappear or keep crossing after save / restore.
{
 const site=E.farmSites[0],g=E.fresh();g.worldT=1;g.x=site.x+140;g.y=site.y;E.initLearners(g).forEach(n=>n.crashed=true);
 const n={...E.farmPose(site,1),state:'cross',cycle:0,side:1,offset:0,forward:0,crossing:true,crashed:true,crashAt:1};g.farmActive={[site.id]:n};g.traffic=[n];const x=n.x,y=n.y;
 E.advanceWorld(g,.05);assert.equal(n.x,x);assert.equal(n.y,y);assert.equal(n.v,0);
 for(let i=0;i<110;i++)E.advanceWorld(g,.05);assert.ok(!g.traffic.some(o=>o.id===n.id));assert.ok(!E.farmMachinesNear(g).some(o=>o.id===n.id));
 const restored=E.fresh();Object.assign(restored,{x:g.x,y:g.y,worldT:g.worldT});E.restoreFarms(restored,E.farmSave(g),g.farmRetired);E.syncRuralWorld(restored,.05);assert.ok(!E.farmMachinesNear(restored).some(o=>o.id===n.id));
 console.log('PASS farm wreck stop, five-second collection and persistent removal');
}
