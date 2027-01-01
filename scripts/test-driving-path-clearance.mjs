// Inspect planted positions independently of the placement filter. Audit the
// actual road ranges where the renderer draws a pavement, not a fixed offset.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/academy/driving-residents.js';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),D=globalThis.DriveHabitat,A=globalThis.DrivingDaily;
const trace=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):[E.fresh()];
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const terrain=html.slice(html.indexOf(' function terrainTile('),html.indexOf(' function sampleBeforeStep('));
const [get,tufts]=new Function('E','terrainCache',terrain+';return [terrainTile,terrainTufts];')(E,new Map());
const seen=new Set(),tiles=new Set();
let plants=0;
function audit(x,y,m){
 for(const r of E.roadsNear(x,y,22)){
  const f=E.roadsideProfile(r);if(!f)continue;
  const q=E.projection(r,x,y);
  if(Math.abs(Math.abs(q.side)-f.walkOffset)>=f.walkWidth*.5+m)continue;
  for(const {start,end} of E.roadsideRanges(r)){
   if(q.t<start||q.t>end)continue;
   const spans=E.roadsideClearRanges(r,Math.sign(q.side)*f.walkOffset,f.walkWidth,start,end);
   assert.ok(!spans.some(s=>s.start<=q.t&&q.t<=s.end),'pavement '+JSON.stringify({x,y,road:r.id}));
  }
 }
 assert.ok(!E.footpathAt(x,y,m),'path '+[x,y]);
 assert.ok(!E.homeAccessLocation(x,y,0,m),'driveway '+[x,y]);
 assert.ok(!E.cycleSegmentsNear(x,y,3+m).some(s=>E.projection(s,x,y).dist<1.32+m),'cycle path '+[x,y]);
}
for(let i=0;i<trace.length;i+=15){
 const {x,y}=trace[i];
 for(const o of D.placeSet(E,x,y,95)){
  if(o.zone==='home'&&!o.plant)assert.notEqual(o.type,33);
  if(!o.plant||seen.has(o.x+','+o.y))continue;
  seen.add(o.x+','+o.y);plants++;audit(o.x,o.y,.34);
 }
 for(let u=Math.floor(x/25)*25-75;u<=x+75;u+=25)for(let v=Math.floor(y/25)*25-75;v<=y+75;v+=25){
  const key=u+','+v;if(tiles.has(key))continue;tiles.add(key);
  const tile=get(u,v);
  if(['field','forest','meadow','village'].includes(tile.land))for(const p of tufts(u,v,tile))audit(p.x,p.y,.15);
  for(const [x,y,r] of tile.shrubs)audit(x,y,r*.55);
 }
}
assert.ok(plants>0);
for(let band=0;band<9;band++)for(const winter of [false,true])for(const rain of [false,true]){
 const c={band,winter,rain,month:winter?1:7};
 for(const kind of ['home','garage'])assert.ok(!A.choices(kind,c).some(id=>id===30||id===31));
 assert.ok(A.choices('station',c).includes(30)&&A.choices('station',c).includes(31));
}
console.log('PASS planting, residential plots and service stations',{plants,tiles:tiles.size,metres:trace.at(-1).dist});
const home=E.homeAccesses.find(h=>h.address==='256');
assert.equal(E.urbanSites.find(s=>s.id===home.site).label,'Dom 4 · Owidz');
const places=A.placesNear(E,home.target.x,home.target.y,100);
const garage=places.find(o=>o.key==='b135-12600-23527');
assert.equal(garage?.kind,'garage');
assert.ok(!E.homeAccessLocation(garage.x,garage.y,garage.a,4.2));
for(let i=0;i<3600;i++){
 const job=A.schedule(garage,Date.parse('2026-12-31T19:00:00Z')/1000+i,{});
 if(!job)continue;
 assert.ok(job.id!==30&&job.id!==31);
 if(i%17===0){
  const scene=A.scene(garage,job,false,false);
  for(const b of [...scene.solids,...scene.cars])assert.ok(!E.homeAccessLocation(b.x,b.y,b.a||0,Math.hypot(b.length||4.35,b.width||1.8)*.5));
 }
}
console.log('PASS driveway remains open at Dom 4, Owidz',garage.x,garage.y);
const order=new Function(html.slice(html.indexOf(' function supportDepth('),html.indexOf(' function signFixture('))+';return supportDepth')();
const o={x:0,y:0};
for(const a of [0,.4,Math.PI/2,Math.PI,5.3]){
 const rot=(u,v)=>({x:u*Math.cos(a)-v*Math.sin(a),y:u*Math.sin(a)+v*Math.cos(a)});
 const hit={fallen:true,point:([x,y,z])=>{const p=rot(z,0);return [p.x,p.y,.065];}};
 const b={...rot(1.1,0),length:4.5,width:1.8,occluderKind:'vehicle',a};
 for(const view of [{viewDepth:()=>9},{depth:()=>9}]){
  assert.ok(order(view,[b],o,hit,2.2,.4,8)>9);
  assert.equal(order(view,[{...b,...rot(1.1,2)}],o,hit,2.2,.4,8),8);
  assert.equal(order(view,[b],o,null,2.2,.4,8),8);
 }
}
console.log('PASS support ordering for main and rear views, contact, pass-by and intact sign');
