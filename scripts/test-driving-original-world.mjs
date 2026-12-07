import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../public/academy/driving-world-engine.js",import.meta.url),"utf8");
const mesh=fs.readFileSync(new URL("../public/academy/driving-authored-mesh.js",import.meta.url),"utf8");
const html=fs.readFileSync(new URL("../public/academy/driving-world.html",import.meta.url),"utf8");
const create=new Function(source+"\nreturn worldEngine;");
const E=create()({population:false}),old=create()({population:false,originalScenery:false});
const B=E.defaultVehicle;
assert.equal(E.SIZE,old.SIZE);
assert.equal(E.expansionDistricts.length,12);
assert.equal(E.roads.length-old.roads.length,72);
assert.ok(old.roads.every((r,i)=>{const q=E.roads[i];return q&&r.id===q.id&&r.A.x===q.A.x&&r.A.y===q.A.y&&r.B.x===q.B.x&&r.B.y===q.B.y;}),"old roads must retain their geometry and IDs");
const reached=new Set([E.nodes[0].id]),queue=[E.nodes[0]];
for(let i=0;i<queue.length;i++)for(const r of queue[i].edges){const n=r.A===queue[i]?r.B:r.A;if(!reached.has(n.id)){reached.add(n.id);queue.push(n);}}
assert.equal(reached.size,E.nodes.length);
const sites=E.frontages.filter(s=>s.kind.startsWith("expansion-"));
assert.equal(sites.length,96);
assert.equal(sites.reduce((n,s)=>n+s.buildings.length,0),85);
assert.ok(sites.every(s=>E.gpsSiteTarget(s.id,B)));
for(const d of E.expansionDistricts){
 assert.equal(d.entries.length,2);
 assert.ok(d.entries.every(id=>old.nodes.some(n=>n.id===id)));
 assert.ok(d.roads.every(id=>id>=old.roads.length));
}
const panels=E.frontages.filter(s=>s.kind==="panel-estate");
assert.equal(panels.length,150);
assert.equal(E.panelEstateGroups.length,26);
assert.equal(panels.reduce((n,s)=>n+s.spaces.length,0),3600);
assert.equal(new Set(panels.flatMap(s=>s.buildings.map(b=>b.variant))).size,5);
assert.equal(E.hillSites.length,36);
for(const s of E.hillSites){
 assert.ok(E.hillHeightAt(s.x,s.y)>0);
 assert.ok(E.hillTerrainMesh(s,0).every(f=>f.points.every(p=>p.every(Number.isFinite))));
 assert.ok(E.roadsNear(s.x,s.y,s.rx+60).every(r=>E.projection(r,s.x,s.y).dist>=s.rx+r.width/2+18-1e-5));
}
const reg=E.worldRegistry(),buildings=reg.filter(o=>o.kind==="building");
assert.equal(new Set(buildings.map(b=>b.house_number)).size,buildings.length);
assert.equal(E.busRoutes.filter(r=>E.scheduledBusModel(r)==="jelczpr110").length,50);
assert.equal(reg.filter(o=>o.kind==="bus_vehicle"&&JSON.stringify(o).includes("jelczpr110")).length,50);
const model=new Function(mesh+"\nreturn globalThis.DrivingAuthoredMesh;")().models.jelczpr110;
for(const level of ["low","high"]){const b=model.build(level);assert.ok(b.triangles>10000);assert.ok(b.parts.length>1);}
for(const name of ["paintOriginalPanel","paintUplands","Twórcy modeli i inspiracje","E.expansionDistricts"])assert.ok(html.includes(name));
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
console.log("PASS: connected expansion, unique addresses, original blocks and hills, fifty PR110 schedules and map/renderer syntax.");
