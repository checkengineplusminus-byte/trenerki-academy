// Deterministic checks of the night pass, independent of GPU availability.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const html=source('driving-world.html'),engine=source('driving-world-engine.js');
function section(text,a,b){
 const i=text.indexOf(a),j=text.indexOf(b,i+1);
 assert.ok(i>=0&&j>i,a);
 return text.slice(i,j);
}
const lampShadow=new Function('clamp',section(engine,' function lampShadow(',' function impactMass(')+';return lampShadow;')((v,a,b)=>Math.max(a,Math.min(v,b)));
let projections=0;
const E={lampShadow(...args){projections++;return lampShadow(...args);}};
const project=new Function('E',section(html,' const lampFootprints=', ' function draw(elapsed=1/60)')+';return projectedLightFootprint;')(E);
const lamp={hx:300,hy:200,height:7},body={x:303,y:201,a:1,v:0,z:0,length:4.5,width:2,height:1.7};
const parked=project(body,lamp,1);
assert.ok(parked);
for(let frame=0;frame<120;frame++)assert.equal(project({...body},lamp,1),parked);
assert.equal(projections,1,'fixed world footprint survives camera motion');
for(const [key,value] of Object.entries({a:1.4,x:302,y:202,z:.25,length:6,width:2.4,height:2.55,v:1})){
 assert.notEqual(project({...body,[key]:value},lamp,1),parked,key);
}
assert.notEqual(project(body,{...lamp,hx:290},1),parked);
assert.equal(project(body,lamp,0),null);
assert.ok(project(body,lamp,1));
for(let i=0;i<4000;i++){
 const caster={...body,x:298+.31*(i%41),a:i/8,y:182+i%37,v:i%2?0:10,height:i%3?1.6:3.2};
 const power=(i%11)*.1,actual=project(caster,lamp,power),expected=lampShadow(caster,{...lamp,power});
 if(!expected){assert.equal(actual,null);continue;}
 assert.equal(actual.alpha,expected.alpha);
 const points=expected.points;
 const center=points.reduce((a,p)=>[a[0]+p[0]/points.length,a[1]+p[1]/points.length],[0,0]);
 for(const [name,size] of [['outer',1.07],['inner',1]]){
  assert.deepEqual(actual[name],points.map(p=>[center[0]+(p[0]-center[0])*size,center[1]+(p[1]-center[1])*size,p[2]]));
 }
}
let queries=0,searches=0;
const g={worldT:10};
const probe=new Function('E','g','visibleFurniture',section(html,' const vehicleMaterialCache=', ' const furnitureCache=')+';return vehicleMaterials;')(
 {visualMaterials(x,y,lamps,light){queries++;return {x,y,lamps,light}}},g,()=>{searches++;return {lamps:[lamp]};});
const start=probe(10,10,.7);
for(let i=0;i<240;i++){
 g.worldT+=.1;
 assert.equal(probe(10,10,.7),start);
}
assert.equal(queries,1);
assert.equal(probe(10.1,10,.7),start,'shared within the same half-metre cell and tick');
g.worldT+=.2;
assert.equal(probe(10.1,10,.7).x,10.1);
g.worldT+=.2;
assert.equal(probe(10.1,10,.69).light,.69);
assert.equal(searches,3);
assert.deepEqual(probe(10.1,10,0).lamps,[]);
assert.equal(searches,3,'unlit material skips the furniture query');
console.log('PASS 4000 projected lamp outlines, parked cache invalidation, material samples and daylight');
