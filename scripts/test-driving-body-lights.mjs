// Genuine CPU and WebGL pixel comparisons. No external resources or game saves.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false,panelEstates:false});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('  function vehicleIndicatorState('),html.indexOf('  function trailerLampActor('));
const field=new Function('E',code+';return carLightField;')(E);
const g=E.fresh(E.defaultVehicle),v=E.vehicle(g.index);
Object.assign(g,{a:0,v:0,t:13,worldT:1798675320.12,signal:1,signalElapsed:.1});
const parked={site:8,id:'idle',kind:'car',model:'125p'};
const sample=(x,y,a=0,active=true,bodies=[],cars=[],level=0)=>{
 const list=field(g,g,cars,bodies,active,level,{rain:0},g.worldT);
 return list?.(g.x+x,g.y+y,a,v.length,v.width,false,parked)||null;
};
const amber=sample(0,2.9);
assert.ok(amber?.length>=2&&amber.every(l=>l.tint[1]>.2&&l.tint[1]<.5));
assert.equal(sample(0,-2.9),null);
assert.equal(sample(0,10),null);
assert.equal(sample(0,2.9,0,false),null);
assert.equal(field(g,g,[],[],true,0,{},g.worldT)(g.x,g.y,g.a,v.length,v.width,true,null),null);
g.signalElapsed=.56;
assert.equal(sample(0,2.9),null,'every blink must expire at the same time as its source');
g.signal=-1;g.signalElapsed=.03;
assert.ok(sample(0,-2.9)?.length);assert.equal(sample(0,2.9),null);
g.signal=0;g.accident={phase:'quiz'};
assert.ok(sample(0,2.9)?.length&&sample(0,-2.9)?.length);
g.accident=null;
const white=sample(6.5,0),distant=sample(12,0);
assert.ok(white?.length===2&&white.every(l=>l.tint[2]>.6));
assert.ok(distant[0].rank<white[0].rank);assert.equal(sample(25,0),null);
assert.equal(sample(12,0,0,true,[{x:g.x+6,y:g.y,a:0,height:1.5,length:4,width:2}]),null,'a solid car blocks the beam');
assert.equal(sample(0,2.9,0,false,[],[],0),null);
const tail=sample(-5.8,0);g.braking=true;
const brake=sample(-5.8,0);
assert.ok(brake?.length&&brake[0].power>tail[0].power&&brake.stamp!==tail.stamp);
g.braking=false;
// The brake must stay on at zero velocity without honking or an accident.
{
 const road=E.roads.find(r=>!r.oneway&&r.urban&&r.len>60&&r.width>=8&&r.B.edges.length>=4&&E.rule(r,1)==='light');
 const clock=Array.from({length:44},(_,i)=>50+i).find(t=>E.light(road.B,t,road)==='red'&&E.light(road.B,t+6,road)==='red');
 const d=road.len-E.approachStopDistance(road,1),state=E.fresh(E.defaultVehicle);
 const car={id:'waiting',kind:'car',road:road.id,dir:1,d,v:0,wait:0,nextRoad:E.straightExit(road,1).r.id};
 Object.assign(state,E.lane(road,1,d-6.4),{a:road.a,v:0,t:clock,worldT:clock,traffic:[car],roadQuiz:null});
 for(let i=0;i<25;i++){
  E.advanceWorld(state,.1);
  assert.ok(car.braking&&car.v===0&&!state.accident,'pedal must remain held at red');
 }
 const p={...E.npcPoint(car),a:E.npcHeading(car)};
 const reflected=field(state,state,[{p,n:car}],[],true,0,{},state.worldT)(state.x,state.y,state.a,v.length,v.width,true,null);
 assert.ok(reflected?.length===2&&reflected.every(l=>l.tint[1]<.1&&l.power>1),'two stop lamps on following vehicle');
 state.worldT=Array.from({length:44},(_,i)=>clock+i).find(t=>E.light(road.B,t,road)==='green');
 E.advanceWorld(state,.1);
 assert.ok(car.v>0&&!car.braking,'release on pulling away');
}
const incoming={n:{id:'traffic',kind:'car',model:'125p',signal:1},p:{x:g.x,y:g.y-2.85,a:0}};
const traffic=t=>field({...g,worldT:t},g,[incoming],[],true,0,{},t)(g.x,g.y,0,v.length,v.width,true,null);
assert.ok(traffic(12.12)?.length);assert.equal(traffic(12.62),null);
assert.equal(sample(0,2.9,0,false,[],[],1),null);
for(const key of ['loaded','onRecoveryBed','riderDetached','parkedPatrol']){
 incoming.n[key]=true;assert.equal(traffic(12.12),null);delete incoming.n[key];
}
for(let i=0;i<24;i++){
 const a=i*Math.PI/12,pose={...g,signal:1,a},dst=E.orientedPoint(pose.x,pose.y,a,0,2.9);
 const lit=field(pose,pose,[],[],true,0,{},pose.worldT)(dst.x,dst.y,a,v.length,v.width,false,parked);
 assert.ok(lit?.length===amber.length&&Math.abs(amber[0].rank-lit[0].rank)<1e-8);
}
console.log('PASS lamp direction, phase, hazards, occlusion, falloff, active traffic, parked receivers and rotation');
// Verify actual perspective visibility of the brake lights just beyond the
// learner's roof. Positions are in metres, not a screen-space light overlay.
{
 const section=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
 const chase=new Function(section(' function chaseCamera(',' // Batch the road surface')+';return chaseCamera')();
 const queue=new Function('E',section(' function queueView(',' let queueHeight=')+';return queueView')(E);
 const roadCar={length:4.6,width:1.9,height:1.55,type:'motorcar'},pose={x:0,y:0,a:0};
 const n={kind:'car',model:'125p'},p={x:(roadCar.length+E.actorLength(n))/2+1.5,y:0,a:0};
 const lift=queue(pose,roadCar,[{n,p}],0);
 assert.equal(lift,1);
 assert.equal(queue(pose,roadCar,[{n,p}],12),0);
 for(const other of [{...p,y:3.6},{...p,x:-p.x},{...p,a:Math.PI},{...p,x:18}]){
  assert.equal(queue(pose,roadCar,[{n,p:other}],0),0);
 }
 let count=0;
 for(const [w,h] of [[320,480],[390,592],[844,245],[1280,726],[1920,964]])for(let zoom=0;zoom<=4;zoom++){
  let last;
  for(let i=0;i<=128;i++){
   const camera=chase(0,0,0,w,h,zoom,roadCar,1,w<500,null,i/128);
   const top=Math.min(...[[-1,1.51],[-.4,1.65],[1,1.52]].map(([x,z])=>camera.project(x,0,z)[1]));
   if(last!=null)assert.ok(Math.abs(top-last)<h*.003,'smooth camera pitch during approach');
   if(i===128)assert.ok(camera.project(3.8,0,.64)[1]<top,'lamp hidden by roof at '+w+' zoom '+zoom);
   last=top;count++;
  }
 }
 console.log('PASS',count,'camera projections, all five zooms, no response to other lanes or oncoming traffic');
}
const pack=arr=>({items:[...arr],stamp:arr.stamp});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const cpu of [false,true]){
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<canvas width="400" height="240"></canvas>');
  if(cpu)await page.evaluate(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(kind,...a){return kind==='webgl2'?null:get.call(this,kind,...a);};
  });
  for(const file of ['mesh','renderer'])await page.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-authored-'+file+'.js',import.meta.url))});
  const result=await page.evaluate(data=>{
   const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true}),M=DrivingAuthoredMesh,R=DrivingAuthoredRenderer;
   // Keep the rendering backend fixed for each three-frame comparison.
   // Constrained mode can adaptively switch GL to CPU on a long readback.
   function draw(id,yaw,name,scale,mirror=false){
    const S=id==='training-car'?M.trainingSpec:M.models[id].spec,c=Math.cos(yaw),s=Math.sin(yaw);
    const viewDepth=(x,y,z=0)=>12+x*c+y*s-.14*z;
    const P=(x,y,z=0)=>[200+(-x*s+y*c)*scale*12/viewDepth(x,y,z),120-((x*c+y*s)*.14+z-.7)*scale*12/viewDepth(x,y,z)];
    const camera={width:400,height:240,viewDepth,near:.35,eye:{x:-c*12,y:-s*12,z:2.38},project:P,scaleAt:()=>scale,tilt:.14};
    ctx.clearRect(0,0,400,240);
    const incident=name?Object.assign(data[name].items,{stamp:data[name].stamp}):null;
    const ok=R.draw({ctx,camera,P,oblique:true,incident,mirror,pressure:data.cpu?2:0,ambient:.44,yaw,quality:0,dpr:1,sunlight:{level:0},weather:{},indicators:[0,0]},0,0,0,{id},S.length,S.width,S.height,'#6a727a',false,{id:'static',site:1});
    if(!ok)throw Error('No car '+R.status.error);
    return ctx.getImageData(0,0,400,240).data;
   }
   // Test a flat clear-coated panel without any geometry or albedo changes.
   // An overexposed solid patch would fail the two-peak test.
   const response=(key,y,angle=0)=>{
    const lights=data[key].items,lamp=lights[0],sign=Math.sign(lamp.x);
    return R.spillAt([0,0,0],lights,[sign*2.3,y,lamp.z],sign,0,0,sign*Math.cos(angle),Math.sin(angle),0,Math.cos(angle),false,.28,.33,.37);
   };
   const peaks=['white','brake'].map(key=>{
    const y=Math.abs(data[key].items[0].y);
    return {key,left:response(key,-y)[0],right:response(key,y)[0],middle:response(key,0)[0],side:response(key,y,.5)[0]};
   });
   const rows=[];
   for(const id of ['training-car','125p','126p'])for(const [name,yaw] of [['amber',1.1],['white',.11],['brake',3.1]])for(const scale of [22,58]){
    const plain=draw(id,yaw,null,scale),lit=draw(id,yaw,name,scale),again=draw(id,yaw,null,scale);
    let changed=0,outside=0,restored=0,red=0,green=0,blue=0;
    for(let i=0;i<plain.length;i+=4){
     const r=lit[i]-plain[i],g=lit[i+1]-plain[i+1],b=lit[i+2]-plain[i+2];
     if(r>9){changed++;red+=r;green+=g;blue+=b;}
     if(!plain[i+3]&&lit[i+3])outside++;
     if(plain[i]!==again[i]||plain[i+1]!==again[i+1]||plain[i+2]!==again[i+2])restored++;
    }
    rows.push({id,name,scale,changed,outside,restored,red,green,blue});
   }
   for(const yaw of [Math.PI-.32,Math.PI+.32]){
    const tail=draw('training-car',yaw,'tail',48,true),stop=draw('training-car',yaw,'brake',48,true);
    const release=draw('training-car',yaw,'tail',48,true);
    let red=0,stale=0;
    for(let i=0;i<tail.length;i+=4){
     if(stop[i]-tail[i]>7&&stop[i+1]-tail[i+1]<5)red++;
     if(release[i]!==tail[i])stale++;
    }
    if(red<20||stale)throw Error('Mirror brake reflection '+JSON.stringify({yaw,red,stale}));
   }
   return {rows,peaks,status:R.status};
  },{cpu,amber:pack(amber),white:pack(white),brake:pack(brake),tail:pack(tail)});
  assert.deepEqual(errors,[]);assert.equal(result.status.fallbacks,0,JSON.stringify(result.status));
  if(cpu)assert.ok(result.status.softwareDraws.main>0);
  else {assert.equal(result.status.state,'ready',JSON.stringify(result.status));assert.equal(result.status.softwareDraws.main,0);}
  for(const p of result.peaks){
   assert.ok(Math.min(p.left,p.right)>p.middle*1.35&&p.side<p.right*.80,JSON.stringify(p));
  }
  for(const r of result.rows){
   assert.ok(r.changed>12&&!r.outside&&!r.restored,JSON.stringify(r));
   if(r.name==='amber')assert.ok(r.red>r.green&&r.green>r.blue,JSON.stringify(r));
   if(r.name==='white')assert.ok(r.blue>r.red*.29,JSON.stringify(r));
   if(r.name==='brake')assert.ok(r.red>r.green*4,JSON.stringify(r));
  }
  console.log('PASS',cpu?'CPU':'WebGL2',result.rows.length,'lamp/body/size checks, no spill outside body and no stale flash');
  await page.close();
 }
}finally{await browser.close();}
