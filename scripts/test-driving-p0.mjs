import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const E=new Function(read('driving-world-engine.js')+'\nreturn worldEngine({population:false});')(),html=read('driving-world.html'),renderer=read('driving-authored-renderer.js');
assert.equal(E.buildingLayoutRepairs.length,32);
assert.equal(E.roads.filter(r=>!r.feature.roadside).length,23634);
assert.equal(E.roads.filter(r=>r.feature.roadside).length,3100);
assert.equal(E.roads.length,26734);
assert.equal(E.homeAccesses.filter(h=>h.building.sourceModel!=='panel-house').length,5116);
assert.equal(E.homeAccesses.filter(h=>h.building.sourceModel==='panel-house').length,150);
assert.equal(E.homeAccesses.length,5266);
// A wider safe driveway can exclude an adjacent decorative fixture. Do not
// force a specific count by placing it inside the widened vehicle clearance.
// The full settlement-details suite independently validates every placement.
assert.ok(E.settlementDetails.length>=4210,'preserve nearly all original fixtures after clearance repairs');
assert.equal(new Set(E.settlementDetails.map(d=>d.id)).size,E.settlementDetails.length);
for(const d of E.settlementDetails){
 const x=d.x+d.w/2,y=d.y+d.h/2,margin=Math.hypot(d.w,d.h)/2+2.4;
 assert.ok(!E.homeAccessNear(x,y,margin+14).some(a=>a.segments.some(s=>{const q=E.projection(s,x,y);return q.dist<E.homeAccessWidth(a,s,q.u)/2+margin-1e-6;})),d.id+' overlaps a widened driveway');
}
const cells=new Map(),buildings=[...E.urbanSites,...E.frontages].flatMap(s=>s.buildings.map(b=>({s,b})));
for(const o of buildings){const b=o.b,seen=new Set();for(let x=Math.floor(b.x/50);x<=Math.floor((b.x+b.w)/50);x++)for(let y=Math.floor(b.y/50);y<=Math.floor((b.y+b.h)/50);y++){const k=x+':'+y,arr=cells.get(k)||[];for(const a of arr){if(seen.has(a))continue;seen.add(a);if(a.s===o.s&&o.s.kind==='church'&&[a.b.shape,b.shape].includes('spire'))continue;const w=Math.min(b.x+b.w,a.b.x+a.b.w)-Math.max(b.x,a.b.x),h=Math.min(b.y+b.h,a.b.y+a.b.h)-Math.max(b.y,a.b.y);assert.ok(w<=.08||h<=.08,'building overlap '+a.s.id+' '+o.s.id);}arr.push(o);cells.set(k,arr);}}
for(const rain of [0,.32])for(const level of [0,.5,1]){const l=E.vehicleLighting({model:'126p'},{level,rain},true);assert.ok(!l.front&&!l.rear&&!l.beam);}
const key=new Function(renderer.slice(renderer.indexOf('function materialStamp('),renderer.indexOf('function softwareDraw('))+'\nreturn softwareSpriteKey;')();
const env={camera:{width:800,height:600},ctx:{canvas:{width:800,height:600}},ambient:.7,sunlight:{level:1},weather:{rain:0},indicators:[0,0]},q={x:100,y:140,w:55,h:35,matrix:new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,10])},actor={id:'qa-1',site:0},model={id:'126p'};
const k=key(env,q,model,3,1.4,1.4,'#112233',false,actor);assert.ok(k);assert.equal(key(env,{...q,x:104,y:144},model,3,1.4,1.4,'#112233',false,actor),k);assert.notEqual(key(env,q,model,3,1.4,1.4,'#aa3333',false,actor),k);assert.equal(key(env,{...q,x:0},model,3,1.4,1.4,'#112233',false,actor),null);assert.equal(key(env,q,model,3,1.4,1.4,'#112233',true,actor),null);
// Fixed facade/lamp identity invalidates every retained view. Nearby bodies
// also invalidate as their position under a light changes; tiny distant views
// retain their image until the visible lighting identity actually changes.
const drawKey=(materials,rect=q)=>key({...env,materials},rect,model,3,1.4,1.4,'#112233',false,actor);
assert.notEqual(drawKey({stamp:'lamp-a'}),drawKey({stamp:'lamp-b'}));
assert.equal(drawKey({stamp:'same',sampleStamp:'position-a'}),drawKey({stamp:'same',sampleStamp:'position-b'}));
assert.notEqual(drawKey({stamp:'same',sampleStamp:'position-a'},{...q,w:120}),drawKey({stamp:'same',sampleStamp:'position-b'},{...q,w:120}));
assert.ok(html.includes('elapsed=activeInput ? .10 : 0'));
console.log('PASS: P0 footprint, parked lamps, raster cache key and active-input slow-frame guard; '+buildings.length+' buildings.');

{
 const view=new Function(renderer.slice(renderer.indexOf("function materialStamp("),renderer.indexOf("function softwareDraw("))+"\n"+renderer.slice(renderer.indexOf("function distantViewKey("),renderer.indexOf("function draw(env,x,y,a,m,L,W,H,color,player,actor){"))+"\nreturn distantViewKey;")();
 const key=(changes={},vehicleChanges={},camera={},isPlayer=false)=>view({...env,...changes},{...q,w:33,h:21,...camera}, model,3,1.4,1.4,'#112233',isPlayer,{...actor,...vehicleChanges});
 const baseline=key();assert.ok(baseline);
 for(const change of [{indicators:[0,1]},{indicators:[1,0]},{weather:{rain:.4}},{sunlight:{level:.2}},{ambient:.4},{mirror:true}])assert.notEqual(key(change),baseline);
 for(const change of [{steering:.5},{braking:!actor.braking},{crashed:true},{onRecoveryBed:true},{loaded:true},{damage:{severity:.4}}])assert.notEqual(key({},change),baseline);
 assert.equal(key({preview:true}),null);assert.equal(key({}, {}, {},true),null);assert.equal(key({}, {},{w:115}),null);
 console.log("PASS distant GPU view reuse preserves current controls, damage, lights, weather and mirrors.");
}
