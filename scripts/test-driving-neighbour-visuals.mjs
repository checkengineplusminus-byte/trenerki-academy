// Exercise the production citizen pose and the actual curb used by a help job.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import engine from '../public/academy/driving-world-engine.js';
import routes from '../public/academy/driving-dispatch.js';
import '../public/academy/driving-street-visuals.js';

const E=engine({population:false}),V=globalThis.DrivingStreetVisuals;
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const mesh=new Function('E',section(' function citizenHash(',' function uniqueCitizens(')+
 section(' function citizenMesh(',' function estateBenchMesh(')+';return citizenMesh;')(E);
const cameraFor=new Function(section(' function chaseCamera(',' // Batch the road surface')+';return chaseCamera;')();
const g=E.fresh(),[first,next]=routes.neighbourhood(E,g,['meet','home'],34);
g.career={active:{instance:'work:47'},history:[]};
const names=[];
let saved=0;
const ctx=new Proxy({globalAlpha:1,save(){saved++;},restore(){saved--;},fillText(s){names.push(s);}},
 {get(o,k){return k in o?o[k]:(...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n));};}});
function park(target){
 const p=V.point(E,target);
 Object.assign(g,{x:target.x,y:target.y,a:E.direct(E.roads[target.road],target.dir).a,v:0});
 return {x:p.x+1.6*Math.cos(p.a),y:p.y+1.6*Math.sin(p.a),a:p.a+Math.PI,player:true,id:'driver'};
}
let walker=park(first);
function draw(job,time=7,reduce=false){
 const list=[];
 const camera=cameraFor(walker.x,walker.y,walker.a,980,680,3,E.vehicle(g.index),1,false);
 V.draw({E,g,ctx,walker,camera,pose:walker,reduce,visualT:time,
  visibleVolume:camera.boundsVisible,queueObject:(x,y,paint)=>paint(),pedestrian:p=>list.push(p)},job,[]);
 assert.equal(saved,0);
 return list;
}
const base={kind:'help',id:'work:47-1',step:1,target:first,person:'Łucja',sex:'female',action:'walk',progress:0,seed:7};
assert.equal(draw({...base,action:'phone',step:0}).length,0);
const shapes=new Set();
function geometry(p,scale=62){
 const faces=[];
 V.tray(p,(points,color)=>{
  assert.match(color,/^#[a-fA-F0-9]{6}$/);
  for(const corner of points){
   assert.ok(corner.every(Number.isFinite));
   assert.ok(corner[0]>.06&&corner[0]<.63&&Math.abs(corner[1])<.35&&corner[2]>.72&&corner[2]<1.6);
  }
  faces.push({points,color});
 },scale);
 return faces;
}
for(const theme of ['dog','cake','bike','picnic','music','flowers','library','star','kitten','festival']){
 const job={...base,theme,gift:'show'};
 const [p]=draw(job);
 assert.equal(p.neighbourGift.theme,theme);
 assert.equal(p.sex,'female');
 assert.equal(p.walking,false);
 assert.deepEqual([p.x,p.y],[V.point(E,first).x,V.point(E,first).y]);
 assert.equal(names.at(-1),base.person);
 assert.equal(V.people(g,20).length,1);
 assert.equal(V.solids(g,20).length,0);
 const art=geometry(p);
 assert.ok(art.length>=18&&art.length<300,theme);
 shapes.add(JSON.stringify(art));
 assert.equal(geometry(p,2).length,0);
 assert.ok(geometry(p,11).length<=art.length);
 assert.deepEqual(geometry(draw(job,4,true)[0]),geometry(draw(job,10,true)[0]));
 assert.notDeepEqual(geometry(draw(job,4)[0]),geometry(draw(job,10)[0]));
 // A detached mesh test cannot detect a missing citizenMesh hook.
 const count=person=>{
  let n=0;
  mesh(person,7,62,(x,y,z)=>x+y+z,points=>{
   assert.ok(points.every(q=>q.every(Number.isFinite)));n++;
  },color=>color,.84);
  return n;
 };
 assert.equal(count(p)-count({...p,neighbourGift:null}),art.length);
}
assert.equal(shapes.size,10);
for(const [theme,person,prop] of [['dog','Olek','sail'],['festival','Tomek','music'],['festival','Ewa','library']]){
 const [p]=draw({...base,theme,person,gift:'show',final:theme==='dog'});
 assert.equal(p.neighbourGift.theme,prop);
 assert.ok(geometry(p).length>15);
}
const bouquet={...base,person:'Pola',theme:'flowers',gift:'pickup'};
const [pola]=draw(bouquet);
assert.equal(pola.role,'teen');
g.kidsMode=true;
assert.ok(geometry(draw(bouquet)[0]).length<geometry(pola).length);
g.kidsMode=false;
const pickup={...base,theme:'cake',gift:'pickup'};
const [baker]=draw(pickup);
assert.equal(walker.neighbourGift,undefined);
assert.equal(baker.neighbourGift.theme,'cake');
const deliver={...pickup,step:2,id:'work:47-2',target:next,gift:'deliver',final:true};
const previous=draw(deliver,11).find(p=>p.id===baker.id);
assert.ok(previous&&!previous.neighbourGift);
assert.equal(walker.neighbourGift.theme,'cake','walk back to the car carrying the cake');
assert.notDeepEqual(previous.right,draw(deliver,11.41).find(p=>p.id===baker.id).right);
walker=park(next);
const customer=draw(deliver,17).find(p=>p.id!==baker.id);
assert.equal(customer.outfitId,baker.outfitId);
assert.equal(customer.neighbourGift,undefined);
assert.equal(walker.neighbourGift.theme,'cake');
g.career.active=null;
g.career.history.push({type:'job',id:'work:47'});
const receiver=draw(null,18).find(p=>p.id===customer.id);
assert.equal(receiver.neighbourGift.theme,'cake');
assert.equal(walker.neighbourGift,undefined);
walker.x+=450;
assert.equal(draw(null,19).length,0);
assert.equal(V.people(g,20).length,0);
console.log('PASS ten neighbourhood meshes, labelled residents, reduced motion, handoffs and departure');
