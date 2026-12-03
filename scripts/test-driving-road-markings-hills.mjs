import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import worldEngine from "../public/academy/driving-world-engine.js";

const E=worldEngine({population:false});
const html=readFileSync(new URL("../public/academy/driving-world.html",import.meta.url),"utf8");
assert.match(html,/E\.roadMarkings\(r\)/,"renderer must use the same markings as the road model");
assert.match(html,/zoom===driveScales\.length-1,E\.terrainElevation/,"in-car perspective must use ground elevation");
assert.match(html,/ctx\.lineDashOffset=-phase\*z/,"2D markings retain phase across road segments");
for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);

const crests=E.roads.filter(r=>r.crest);
assert.ok(crests.length>=10,"keep existing P-4 road coverage");
let dashed=0,double=0,warning=0,profiles=0,roadChecks=0;
for(const r of E.roads){
 const plan=E.roadMarkings(r),bounds=E.roadMarkingRange(r);
 for(let i=0;i<plan.length;i++){
  const m=plan[i];assert.ok(m.end>m.start&&m.start>=bounds.start-1e-7&&m.end<=bounds.end+1e-7);
  if(i)assert.ok(Math.abs(plan[i-1].end-m.start)<1e-5,"no missing paint at section transitions "+r.id);
  assert.ok(["P-1","P-6","P-4"].includes(m.kind));
  dashed+=m.kind==="P-1";double+=m.kind==="P-4";warning+=m.kind==="P-6";
 }
 if(plan.length){assert.ok(Math.abs(plan[0].start-bounds.start)<1e-5);assert.ok(Math.abs(plan.at(-1).end-bounds.end)<1e-5);}
 if(r.crest){
  assert.equal(plan.filter(p=>p.kind==="P-4").length,1,"every enforced P-4 stretch is actually painted");
  const p=plan.find(p=>p.kind==="P-4");
  assert.ok(Math.abs(p.start-r.crest.start)<1e-5&&Math.abs(p.end-r.crest.end)<1e-5);
  assert.equal(plan.filter(p=>p.kind==="P-6").length,2,"both approaches have warning markings");
  const at=distance=>E.lane(r,1,distance,0);
  const mid=at(r.crest.u),left=at(r.crest.u-240),right=at(r.crest.u+240);
  const rise=E.terrainElevation(mid.x,mid.y)-(E.terrainElevation(left.x,left.y)+E.terrainElevation(right.x,right.y))/2;
  if(rise>2)profiles++;
  const v=E.cameraView(left.x,left.y,r.a,390,760,4.5,true,true,E.terrainElevation);
  const standard=E.cameraView(left.x,left.y,r.a,390,760,4.5,true,true);
  assert.ok(v.project(mid.x,mid.y).every(Number.isFinite));
  assert.ok(standard.project(mid.x,mid.y).every(Number.isFinite));
  const q=E.groundRibbon(v,left.x,left.y,mid.x,mid.y,r.width);
  assert.ok(q.length>=3&&q.every(p=>p.every(Number.isFinite)));
 }
 roadChecks++;
}
assert.ok(dashed>500,"lane separators must exist across the road network");
assert.equal(double,crests.length);
assert.equal(warning,crests.length*2);
assert.ok(profiles>=Math.min(10,crests.length),"hill geometry must be visible at no-overtaking crests");
const planar=E.cameraView(1000,1000,0,500,500,4,false,false,E.terrainElevation);
assert.deepEqual(planar.project(1040,1050),E.cameraView(1000,1000,0,500,500,4,false).project(1040,1050),"top-down maps remain level");
console.log("PASS markings and relief",JSON.stringify({roadChecks,crests:crests.length,dashed,double,warning,visibleHills:profiles}));
