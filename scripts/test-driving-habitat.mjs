// The catalog is not the acceptance test. Locate each kind in the playable
// neighbourhoods, construct real mesh primitives, then drive into the props.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/academy/driving-residents.js';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),D=globalThis.DriveHabitat;
const g=E.fresh(E.defaultVehicle,false,'city');
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
assert(html.includes('paintHabitat(ctx,item,visualT')&&html.includes('paintHabitat(c,item,visualT'));
const examples=[new Map(),new Map()];
const actual=[g,...E.workZones.slice(0,5),...E.hazards.filter(h=>h.type==='bump').slice(0,5),...E.urbanSites.slice(0,420),...E.roads.filter(r=>r.len>200&&!r.urban).slice(0,60).map(r=>r.A)];
let count=0,slots=0;
for(const site of actual){
 const set=D.placeSet(E,site.x,site.y,107);
 slots+=set.length;count++;
 assert.equal(set.length,new Set(set.map(s=>s.id)).size);
 for(const o of set){
  const map=examples[+o.plant];if(!map.has(o.type))map.set(o.type,o);
  assert(o.width>0&&o.height>0&&o.length>0);
 }
 if(examples.every(m=>m.size===100))break;
}
console.log('Map coverage',count,slots,examples.map(m=>m.size));
let meshes=0,vertices=0;
const baseline={month:7,day:6,minute:735,t:132,wind:.39,rain:.1,snow:0,speed:37,light:0,stop:0,night:false,near:.45,crush:0,bend:.03,hit:0,age:9999,wear:.64,swing:.56};
const draw=(place,opt={},fine=true,far=false)=>D.geometry({place,env:{...baseline,...opt},people:[]},fine,far);
for(let i=0;i<2;i++){
 const catalog=i?D.flora:D.street;
 assert.equal(catalog.length,100);
 assert.equal(new Set(catalog.map(q=>q.name)).size,100);
 const unique=new Set();
 for(let id=1;id<=100;id++){
  const o=examples[i].get(id);assert(o,'No placement '+i+'/'+id);
  const atOrigin={...o,x:0,y:0,a:0,scale:1,seed:7203};
  unique.add(JSON.stringify(draw(atOrigin,{month:i?catalog[id-1].first:7})));
  for(const [fine,far] of [[true,false],[false,false],[false,true]]){
   for(const opt of [{month:i?catalog[id-1].first:7},{month:1,snow:.83,t:42,night:true},{month:10,rain:.72,wind:.75,crush:.55,hit:1,age:.25,light:.37,stop:.21}]){
    const faces=draw(o,opt,fine,far);
    assert(faces.length,'missing geometry '+i+'/'+id);
    for(const f of faces){
     assert(/^#[a-f0-9]{6}$/i.test(f.color),JSON.stringify(f.color)+' '+i+'/'+id);
     assert(Number.isFinite(f.k));assert(f.points.length>=3);
     for(const p of f.points){vertices++;assert(p.every(Number.isFinite),'NaN '+i+'/'+id);}
    }
    meshes++;
   }
  }
 }
 assert.equal(unique.size,100);
}
console.log('PASS distinct meshes',meshes,vertices,'finite vertices');
const simulation=D.create(E),world=E.fresh(E.defaultVehicle,false,'city');
world.roadQuiz=null;world.worldT=+new Date(2026,6,1,14,17)/1000;
const frame=()=>simulation.frame(world,world.x,world.y,world.worldT,{rain:.12,wet:.67},[]);
for(const type of [4,41,43,44,84,91]){
 const origin=examples[0].get(type);Object.assign(world,{x:origin.x,y:origin.y,a:origin.a,v:4});
 let current=frame(),target=current.parts.find(p=>p.id===origin.id);
 assert(target?.onStrike,'no impact hook '+type);
 assert.equal(current.decor.find(e=>e.place.id===target.id).env.hit,0);
 target.onStrike(target,world,5);world.worldT+=.35;
 const state=frame(),entry=state.decor.find(e=>e.place.id===target.id);
 assert(entry.env.hit>0);
 assert.notDeepEqual(draw(origin),D.geometry(entry,true));
 if(type===91||type===84)assert(Math.hypot(origin.x-entry.place.x,origin.y-entry.place.y)>.03);
 if(type===41||type===4||type===91)assert(!state.parts.some(p=>p.id===origin.id));
}
const cone=examples[0].get(91);
const car=E.fresh(E.defaultVehicle,false,'city'),r=E.roads.find(r=>r.len>850&&!r.urban&&!r.ramp&&r.width>7);
Object.assign(car,E.lane(r,1,220),{worldT:2026,roadQuiz:null,v:4,a:r.a,turnHelp:false,traffic:[]});
const movable={...cone,...E.lane(r,1,223),a:r.a};
let collision=0;movable.onStrike=(o,src,speed)=>{assert.equal(o.id,cone.id);assert(speed>0);collision++};
E.registerStreetActors(null,null,null,null,()=>collision?[]:[movable]);
for(let i=0;i<24;i++)E.step(car,{gas:true},.025,true);
assert.equal(collision,1);
for(const type of [1,4,71,82]){
 const o=examples[0].get(type),frames=[];
 for(let t=0;t<120;t+=.25){const env={...baseline,t};frames.push([D.visit(o,env),env.swing]);}
 assert(frames.some(([p])=>p?.walking)&&frames.some(([p])=>p&&!p.walking)&&frames.some(([p])=>!p));
 if(type===71)assert(frames.some(([p,w])=>!p&&Math.abs(w)>.01));
}
console.log('PASS impacts, first contact, bin, mailbox, fences, trolley, cones, bench, ATM and swing decay');
