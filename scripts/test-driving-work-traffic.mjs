import assert from 'node:assert/strict';
import fs from 'node:fs';
const E=new Function(fs.readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8')+';return worldEngine({population:false})')();
let movements=0,stops=0,steps=0;
for(const z of E.workZones.filter(z=>z.kind!=='shoulder')){
 const r=z.r,g=E.fresh(),passed=new Set(),stopped=new Set(),npcs=[1,-1].map(dir=>({id:'work-test-'+dir,kind:'car',road:r.id,dir,d:dir===1?z.d-z.length/2-100:r.len-z.d-z.length/2-100,v:6,wait:0,color:'#7a9eb5'}));
 Object.assign(g,E.lane(r,1,z.d,r.width/2+15),{a:r.a,v:0,worldT:0,emergencyNext:1e12});g.traffic=npcs;
 for(let i=0;i<2400&&passed.size<2;i++){
  E.advanceWorld(g,.1);steps++;
  for(const n of npcs){
   assert.ok(!n.crashed,'working traffic must not collide: zone '+z.id);
   if(n.v<.1)stopped.add(n.id);
   if(n.road!==r.id||(n.dir===1?n.d-z.d:r.len-z.d-n.d)>z.length/2+20)passed.add(n.id);
  }
  if(npcs.every(n=>n.road===r.id)){
   const a=E.npcPoint(npcs[0]),b=E.npcPoint(npcs[1]);assert.ok(!E.npcContact({...a,a:E.npcHeading(npcs[0]),length:4.5,width:1.8},{...b,a:E.npcHeading(npcs[1]),length:4.5,width:1.8}),'opposing traffic must not overlap');
  }
 }
 assert.equal(passed.size,2,'both directions must clear zone '+z.id+' '+JSON.stringify(npcs));
 movements+=passed.size;stops+=stopped.size;
}
console.log('PASS actual work traffic:',JSON.stringify({controlledZones:16,movements,stops,steps,collisions:0}));
