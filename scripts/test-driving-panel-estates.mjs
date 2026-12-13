import assert from "node:assert/strict";
import fs from "node:fs";
const src=fs.readFileSync(new URL("../public/academy/driving-world-engine.js",import.meta.url),"utf8");
const world=new Function(src+"\nreturn worldEngine;")();
const base=world({population:false,panelEstates:false}),E=world({population:false});
const sites=E.frontages.filter(s=>s.kind==="panel-estate");
assert.equal(sites.length,150);assert.equal(E.panelEstateGroups.length,26);
assert.equal(new Set(sites.map(s=>s.town)).size,12);
assert.equal(E.roads.length,base.roads.length);
assert.equal(base.frontages.filter(s=>s.kind==="panel-estate").length,0);
const overlaps=(a,b,pad=0)=>a.x<b.x+b.w+pad&&a.x+a.w>b.x-pad&&a.y<b.y+b.h+pad&&a.y+a.h>b.y-pad;
assert.deepEqual(E.roads.map(r=>[r.id,r.A.x,r.A.y,r.B.x,r.B.y]),base.roads.map(r=>[r.id,r.A.x,r.A.y,r.B.x,r.B.y]));
assert.deepEqual(E.homeAccesses.slice(0,base.homeAccesses.length).map(h=>[h.id,h.road,h.address]),base.homeAccesses.map(h=>[h.id,h.road,h.address]));
assert.equal(E.homeAccesses.length,base.homeAccesses.length+150);
const addresses=new Set([...E.urbanSites,...E.frontages].flatMap(s=>s.buildings).concat(E.wierzbicaKiosk).filter(b=>b.shape!=='container').map(b=>b.houseNumber));
assert.equal(addresses.size,5509); // 5358 original buildings, kiosk and 150 apartment houses
for(const path of E.footpaths)for(const seg of path.segments)assert.ok(E.propertySegmentClear(seg.A,seg.B,null,.8),path.id);
for(const sign of E.signs)assert.ok(E.signSiteClear(sign),"sign conflict "+sign.code+" on "+sign.r.id);
let bays=0,walks=0;
for(let i=0;i<sites.length;i++){
 const s=sites[i],b=s.buildings[0];
 assert.equal(s.buildings.length,1);assert.equal(b.sourceModel,"panel-house");
 assert.equal(Math.max(b.w,b.h),E.panelHouseSpec.length);assert.equal(Math.min(b.w,b.h),E.panelHouseSpec.depth);
 assert.ok(!sites.slice(0,i).some(p=>overlaps(s,p,10)));
 assert.ok(!base.urbanSitesNear(s.x+s.w/2,s.y+s.h/2,90).some(p=>overlaps(s,p,3)));
 const access=E.homeAccesses[s.homeAccesses[0]];
 assert.equal(access.width,7);assert.equal(access.parkingWidth,18);assert.ok(E.gpsSiteTarget(s.id,E.defaultVehicle),s.id);
 for(const seg of access.segments){
  assert.ok(E.propertySegmentClear(seg.A,seg.B,null),s.id);
  for(const [x,y] of E.homeAccessMesh(access,seg))assert.ok(E.propertySegmentClear({x,y},{x,y},null,.01),s.id);
 }
 assert.ok(!E.settlementDetailsNear(s.x+s.w/2,s.y+s.h/2,90).some(d=>overlaps(s,d)),s.id);
 assert.equal(s.spaces.length,24);
 for(const p of s.spaces){assert.ok(E.locate(p.x+p.w/2,p.y+p.h/2,0)?.propertyAccess);bays++;}
 for(const prefix of ["panel-walk-","panel-back-walk-"]){assert.ok(E.footpaths.some(p=>p.id===prefix+s.number));walks++;}
}
assert.equal(bays,3600);assert.equal(walks,300);
assert.equal(new Set(sites.map(s=>s.buildings[0].houseNumber)).size,150);
assert.equal(E.worldRegistry().filter(x=>x.kind==="building"&&x.object_id.includes("panel-block")).length,150);
console.log("PASS: 150 source-scale houses, 26 estates, 12 towns, 3600 drivable bays, 300 paths; stable existing road graph.");
