import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),node=E.nodes[96],out=E.roads[14713],outDir=out.A===node?1:-1;
let cases=0;
for(const road of [396,4305])for(const model of ['tanker','star','jelcz','refuse','autosan','jelcz043','125p','polonez'])for(const distance of [1,3,5,7]){
 const r=E.roads[road],dir=r.B===node?1:-1,g=E.fresh(E.defaultVehicle);
 Object.assign(g,E.lane(out,outDir,distance),{a:E.direct(out,outDir).a,v:0,worldT:100,emergencyNext:1e12});
 const n={id:'clearance-test',model,kind:['autosan','jelcz043'].includes(model)?'bus':'car',road:r.id,dir,d:r.len-16,v:5,wait:1,served:true,nextRoad:E.straightExit(r,dir).r.id};
 for(let tick=0;tick<300;tick++){
  g.traffic=[n];E.advanceWorld(g,.05);
  assert.equal(E.playerContact(g,E.npcPoint(n),E.npcHeading(n),E.actorLength(n),E.actorWidth(n)),false,`${model} crosses departing student's body: road ${road}, clearance ${distance}`);
 }
 assert.equal(n.v,0,'cross traffic waits for the rear of the student to clear');
 const far=E.followingContinuation(out,outDir);
 Object.assign(g,E.lane(far?.r||out,far?.dir||outDir,60),{a:far?.a||E.direct(out,outDir).a});
 for(let tick=0;tick<500&&n.road===r.id;tick++){g.traffic=[n];E.advanceWorld(g,.05);}
 assert.notEqual(n.road,r.id,'traffic resumes once the junction is clear');cases++;
}
console.log('PASS Lipowa physical junction clearance: '+cases+' vehicle approaches, stopped clearances and resumptions');
