const assert=require('node:assert/strict'),fs=require('node:fs');
require('../public/academy/driving-residents.js');
const s=fs.readFileSync('public/academy/driving-residents.js','utf8'),at=s.indexOf(' function poly(points,color,k=1)',s.indexOf('function scene(place,job'));
const primitives=s.slice(at,s.indexOf(' const nil=()=>{};',at));
const create=new Function('detail','faces','a','const TAU=Math.PI*2,coord=(...p)=>p;'+primitives+';return {box,poly,quad,rod,ball}');
const {draw,catalog,seat}=globalThis.DriveGarden;assert.equal(catalog.length,50);assert.equal(new Set(catalog.map(e=>e.name)).size,50);
let sampleCount=0,pointCount=0,metrics={};
function shape(type,level,seed,preset={}){
 const obj={type,seed,a:Math.PI*.871,nordic:preset.nordic||false},e={t:1849918595.124,month:7,day:2,night:seed%2===1,minute:990,wind:.7,snow:seed%3===0?.52:0,rain:seed%2,hit:0,wear:(seed%4)/3,age:9999,swing:seed%2===1?-1:1,far:level===0,detail:level===2,...preset};
 const faces=[];draw(obj,e,create(e.detail,faces,obj.a));assert(faces.length>0,'empty '+type);
 for(const {points,color,k} of faces){
   assert(points.length>=3&&Number.isFinite(k)&&/^#[0-9a-f]{6}$/i.test(color),'bad colour or lighting '+type);
   for(const p of points){assert(p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<3&&Math.abs(p[1])<3&&p[2]>-.22&&p[2]<6,'bad point '+type+' '+p);pointCount++}
 }
 sampleCount++;return faces;
}
for(const [index,d] of catalog.entries()){
 assert.equal(d.id,index+41);assert(d.length>0&&d.width>0&&d.height>0&&typeof d.solid==='boolean');
 metrics[d.id]=[0,0,0];
 for(const seed of [0,1,2,3,9818474,107482,49915,221,12210,996,117,38655,558903,3301,66,70])for(const level of [0,1,2]){
  const faces=shape(d.id,level,seed);let n=faces.length;
  if([41,43,44].includes(d.id)){
   const impact=shape(d.id,level,seed,{hit:1,age:1});assert.notDeepEqual(impact,faces);
   n=Math.max(n,impact.length);
  }
  metrics[d.id][level]=Math.max(metrics[d.id][level],n);
 }
}
for(const type of [50,69,71,74,80])assert.notDeepEqual(shape(type,2,1),shape(type,2,1,{t:12.3,swing:0}));
for(const f of [-1,-.5,0,.5,1]){
 const [x,y,z]=seat(f);assert.equal(x,0);assert(Math.abs(Math.hypot(y,z-2.21)-1.71)<1e-6);assert(shape(71,2,3,{swing:f}).some(face=>face.points.some(p=>Math.abs(p[2]-(z+.035))<.0001&&Math.abs(p[1]-y-.169)<.0001)));
}
for(const level of [0,1,2]){
 const nordic=shape(50,level,980381,{nordic:true});
 assert(nordic.some(f=>f.color==='#233c56'));assert.notDeepEqual(nordic,shape(50,level,980381));
 metrics[50][level]=Math.max(metrics[50][level],nordic.length);
}
const capped=Object.entries(metrics).filter(([d,v])=>v[0]>23||v[1]>70||v[2]>230);assert.deepEqual(capped,[]);
console.log('PASS',sampleCount,'poses',pointCount,'points',catalog.length,'shapes', [0,1,2].map(i=>Math.max(...Object.values(metrics).map(v=>v[i]))));
if(process.env.METRICS)console.log(metrics);
