import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),r=E.roads[220];
function fresh(){
 const g=E.fresh();
 Object.assign(g,E.lane(r,1,230),{worldT:1800000000,a:r.a,freeDrive:true,v:15,traffic:[]});
 return g;
}
const g=fresh();
const advance=(s,to)=>{
 for(let i=0;i<26000&&s.dist<to&&!s.done;i++){E.step(s,{gas:true},.025,false);}
 assert.ok(s.dist>=to,"actual drive "+s.dist);
};
advance(g,999);
assert.equal(g.bank,0);
advance(g,1015);
assert.equal(g.safeKm,1);assert.equal(g.bank,50);
advance(g,2050);
assert.equal(g.bank,100);
assert.equal(g.events.filter(e=>e.cleanKm).length,2);
assert.ok(Math.abs(g.safeMetres-50)<2);
const saved=JSON.parse(JSON.stringify(g));saved.v=0;
const before=saved.safeMetres;E.step(saved,{brake:true},.025,false);assert.equal(saved.safeMetres,before);
const limit=E.drivingLimit(E.locate(g.x,g.y,g.a),g.index);
g.v=(limit+22)/3.6;g.gasManual=true;E.step(g,{gas:true},.025,false);
assert.equal(g.safeMetres,0);assert.equal(g.bank,100);
const b=fresh();advance(b,996);b.v=0;
Object.assign(b,E.lane(r,1,2010));
E.step(b,{brake:true},.025,false);assert.equal(b.bank,0);
b.x=-100;b.y=-100;b.v=2;E.step(b,{gas:true},.025,false);
assert.equal(b.safeMetres,0);assert.equal(b.bank,0);
console.log("PASS",g.dist.toFixed(1),"m of driving. 2 clean kilometres earned 100 points. Error reset, no idle or teleport credit.");
