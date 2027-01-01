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
function draw(job,time=7,reduce=false,scene={}){
 const list=[];
 const camera=cameraFor(walker.x,walker.y,walker.a,980,680,3,E.vehicle(g.index),1,false);
 V.draw({E,g,ctx,walker,camera,pose:walker,reduce,visualT:time,
  visibleVolume:camera.boundsVisible,queueObject:(x,y,paint)=>paint(),pedestrian:p=>list.push(p),...scene},job,[]);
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
const themes=['dog','cake','bike','picnic','music','flowers','library','star','kitten','festival',
 'parcel','tools','documents','radio','crate','water','key','camera'];
for(const theme of themes){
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
assert.equal(shapes.size,themes.length);
for(const [mission,theme] of [['seeds','flowers'],['kites','library'],['lantern','star']]){
 g.career.active.theme=mission;
 const art=reply=>{
  g.career.active.reply=reply;
  const [actor]=draw({...base,theme,gift:'show'});
  assert.equal(actor.neighbourGift.theme,mission);
  return geometry(actor);
 };
 assert.notDeepEqual(art(0),art(1));
}
delete g.career.active.theme;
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

// A parked car at the normal marker forces a sidestep, and both the UI and
// physical contacts must follow. A passing resident also needs space.
walker=park(first);
g.career.active={instance:'work:48'};
const work={...base,id:'work:48-0',step:0,theme:'parcel',gift:'pickup'};
const origin=V.point(E,first);
const parked={...origin,a:origin.a+Math.PI/2,length:4.25,width:1.8,height:1.6,v:0,occluderKind:'vehicle'};
const scene={citizenBodies:[parked],streetFrame:{people:[],parts:[]}};
const [aside]=draw(work,21,false,scene);
assert.ok(E.pedestrianClearance(aside,parked)>.58);
const live=V.point(E,first,g);
assert.deepEqual([live.x,live.y],[aside.x,aside.y]);
assert.deepEqual(V.point(E,structuredClone(first),g),live);
assert.equal(V.people(g,20)[0].id,aside.id);
assert.deepEqual(V.point(E,first),origin);
for(const {points} of geometry(aside))for(const [x,y] of points)
 assert.ok(E.pedestrianClearance(E.orientedPoint(aside.x,aside.y,aside.a,x,y),parked)>0);
const [stayed]=draw(work,21.1,false,{citizenBodies:[]});
assert.deepEqual([stayed.x,stayed.y],[aside.x,aside.y]);
scene.streetFrame.people.push(stayed);
const [moved]=draw(work,21.2,false,scene);
assert.equal(moved.id,aside.id);
assert.ok(Math.hypot(moved.x-stayed.x,moved.y-stayed.y)>.66);
const blocked={citizenBodies:[{...parked,length:20,width:20}]};
assert.equal(draw(work,21.3,false,blocked).length,0);
assert.equal(V.point(E,first,g),null);
assert.equal(V.people(g,20).length,0);
assert.equal(draw(work,21.6,false,scene)[0].id,aside.id);
g.career.active=null;
assert.equal(draw(null,21.8).length,0);

// A resumed trip can begin far from the drop-off and without a retired NPC.
g.career.active={instance:'work:49'};
const trip={...work,id:'work:49-1',step:1,target:next,gift:'deliver',final:true};
draw(trip,22);
assert.equal(walker.neighbourGift.theme,'parcel');
walker=park(next);
const [accepted]=draw({...trip,progress:1},23);
assert.equal(accepted.neighbourGift.theme,'parcel');
assert.equal(walker.neighbourGift,undefined);
g.career.active=null;
draw(null,24);
assert.equal(walker.neighbourGift,undefined);
assert.equal(V.people(g,20).length,0);
console.log('PASS neighbourhood and work meshes, branches, live contacts, reduced motion, handoffs and departure');
