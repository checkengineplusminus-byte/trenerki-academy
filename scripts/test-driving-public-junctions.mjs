import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false});
const publicArm=r=>!r.station&&!r.feature.parking&&!r.feature.siteAisle&&!r.feature.homeDrive&&!r.feature.closed;
const B=E.defaultVehicle;
for(const node of E.nodes){
 const arms=node.edges.filter(publicArm);
 if(!arms.some(r=>r.feature.roundabout))assert.ok(arms.length<=4,'Unchannelled intersection at '+[node.x,node.y]);
}
let turns=0,yields=0,routes=0,migrated=0;
for(const works of E.junctionWorks){
 if(works.ring!==undefined){
  const q=E.roundabouts[works.ring];assert.equal(E.locate(q.x,q.y,0),null);
  for(const {road,dir} of q.approaches){
   const r=E.roads[road];if(!E.gpsAllowed(r,dir,B))continue;
   assert.equal(E.rule(r,dir),'yield');
   for(const code of ['C-12','A-7'])assert.ok(E.signs.some(s=>s.r===r&&s.dir===dir&&s.code===code&&E.signSiteClear(s)),code+' '+q.name);
  }
  continue;
 }
 for(const node of works.mouths){
  assert.equal(node.edges.length,3,'T junction with separately spaced approaches');
  for(const r of node.edges){
   const dir=r.B===node?1:-1;if(!E.gpsAllowed(r,dir,B))continue;
   if((r.chain?.key||r.name)!==node.priorityRoute){
    assert.equal(E.rule(r,dir),'yield');
    assert.ok(E.signs.some(s=>s.code==='A-7'&&s.value===node.id&&E.signSiteClear(s)),'missing yield sign '+r.id+' at '+node.id);
    yields++;
   }
   const from=E.direct(r,dir);
   for(const out of node.edges){
    const outDir=out.A===node?1:-1;if(out===r||!E.gpsAllowed(out,outDir,B))continue;
    assert.ok(E.gpsTransitionAllowed(from,E.direct(out,outDir)),'Ambiguous turn at '+node.id);
    if(turns++%19!==0)continue;
    const d=Math.min(4,r.len/2),e=Math.min(4,out.len/2),u=outDir===1?e:out.len-e;
    const plan=E.gpsPlan({r,dir,u:dir===1?r.len-d:d},{road:out.id,dir:outDir,u},B,60);
    assert.ok(plan&&plan.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,B)),'Direct route '+r.id+'/'+out.id);
    routes++;
   }
  }
 }
}
for(const {old,pieces} of E.junctionChanges.values())for(const fraction of [.17,.58,.91]){
 const u=old.len*fraction,part=pieces.find(p=>u<=p.end+.0001)||pieces.at(-1);
 const save={road:old.id,...E.lane(old,1,u),a:old.a,dist:12345,bank:3000,ownedModels:['rysa-gt'],mission:{target:{road:old.id,u}}};
 const next=E.migrateRoadGeometry(save,7);
 assert.equal(next.road,part.r.id);assert.equal(next.mission.target.road,part.r.id);
 assert.equal(next.bank,3000);assert.equal(next.dist,12345);assert.deepEqual(next.ownedModels,save.ownedModels);
 assert.ok(E.projection(part.r,next.x,next.y).dist<=old.width/2+.01);migrated++;
}
assert.equal(E.busRoutes.length,72);assert.equal(E.cycleRoutes.length,60);
console.log('PASS public junctions',JSON.stringify({roundabouts:E.roundabouts.length,newRings:E.roundabouts.filter(q=>q.publicJunction).length,turns,yields,routes,migrated}));
