import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../public/academy/driving-world-engine.js",import.meta.url),"utf8");
const factory=new Function(source+"\nreturn worldEngine;")();
const E=factory({countachFleet:true}),g=E.fresh(E.defaultVehicle),fleet=E.initCountachFleet(g);
assert.equal(fleet.length,50);assert.equal(new Set(fleet.map(n=>n.id)).size,50);assert.equal(new Set(fleet.map(n=>n.road)).size,50);
assert.equal(new Set(fleet.map(n=>n.color)).size,10);
assert.equal(factory({population:false}).countachCatalog.length,0,"unapproved vehicles must not spawn in production");
const initial=E.countachFleetSave(g);
for(let i=0;i<8;i++){g.worldT+=1;E.syncRuralWorld(g,1);}
assert.equal(fleet.filter((n,i)=>n.d!==initial[i][2]||n.road!==initial[i][0]).length,50);
for(const n of fleet){const p=E.npcPoint(n);assert.ok(p.x>=0&&p.y>=0&&p.x<=E.SIZE&&p.y<=E.SIZE);}
const saved=E.countachFleetSave(g),restored=E.fresh(E.defaultVehicle);
E.restoreCountachFleet(restored,saved);assert.deepEqual(E.countachFleetSave(restored),saved);
console.log("PASS 50 Countach actors, 50 roads, 10 paint colors, movement, save/restore and production gate.");
