import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url);
const Mesh=require('../public/academy/driving-authored-mesh.js');
const S=Mesh.spec;
for(const detail of ['high','low']){
 const model=Mesh.build126p(detail);assert.equal(model.parts.length,5);
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const part of model.parts){
  assert.equal(part.vertices.length,part.triangles*21);
  for(let i=0;i<part.vertices.length;i+=7){
   for(let j=0;j<3;j++){const v=part.vertices[i+j]+part.center[j];assert.ok(Number.isFinite(v));min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v);}
   assert.ok(Math.abs(Math.hypot(...part.vertices.slice(i+3,i+6))-1)<1e-5);
  }
 }
 assert.ok(Math.abs(max[0]-min[0]-S.length)<.005);assert.ok(Math.abs(max[1]-min[1]-S.width)<.005);
 assert.ok(Math.abs(max[2]-min[2]-S.height)<.005);assert.ok(min[2]>-.001);
 const wheels=model.parts.filter(p=>p.wheel);
 for(const side of [-1,1]){
  const f=wheels.find(p=>p.wheel.side===side&&p.wheel.front),r=wheels.find(p=>p.wheel.side===side&&!p.wheel.front);
  assert.ok(Math.abs(f.center[0]-r.center[0]-S.wheelbase)<1e-8);
  assert.ok(Math.abs(Math.abs(f.center[1])*2-S.frontTrack)<1e-8);assert.ok(Math.abs(Math.abs(r.center[1])*2-S.rearTrack)<1e-8);
 }
 console.log('PASS mesh',detail,model.triangles,'triangles',max.map((x,i)=>x-min[i]));
}
const engine=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(engine+';return worldEngine({population:false})')();
const v=E.R.vehicles.find(v=>v.model===S.id);
for(const k of ['length','width','height'])assert.equal(v[k],S[k]);
for(const k of ['curbMassKg','payloadKg','wheelbase','frontTrack','rearTrack','turnCircleM','fuelCapacityL','consumptionL100km','powerKw','torqueNm','displacementCm3'])assert.equal(v.physical[k],S[k]);
const from=engine.indexOf('function authoredAcceleration('),to=engine.indexOf('function steer(g,k',from);
const dynamics=new Function(engine.slice(from,to)+';return {authoredAcceleration,authoredYaw};')();
let speed=0,t=0;
while(speed<100/3.6&&t<100){speed+=dynamics.authoredAcceleration(v,speed)*.025;t+=.025;}
assert.ok(Math.abs(t-51)<2);assert.ok(Math.abs(dynamics.authoredAcceleration(v,105/3.6))<1e-8);
assert.ok(Mesh.steeringFor().innerAngle>Mesh.steeringFor().outerAngle);
console.log('PASS dynamics calibration',t,'s to 100 km/h');
const index=E.R.vehicles.findIndex(q=>q.model===S.id),state=E.fresh(index);
assert.equal(state.fuel,S.fuelCapacityL);assert.equal(state.fuelCapacity,S.fuelCapacityL);assert.equal(state.consumption,S.consumptionL100km);
E.F.advance(state,100000);assert.ok(Math.abs(state.fuel-13.9)<1e-8);
assert.ok(E.F.refuel(state,true,true));assert.equal(state.fuel,21);assert.equal(state.gameLost,10);assert.equal(E.F.refuel(state,true,true),false);
state.fuel=10.5;E.F.setVehicleFuel(state,E.vehicle(E.defaultVehicle));assert.equal(state.fuel,25);
E.F.setVehicleFuel(state,v);assert.equal(state.fuel,10.5);
const old={fuel:42};E.F.setVehicleFuel(old,v,50);assert.ok(Math.abs(old.fuel-17.64)<1e-8);
const wheels=E.combinationWheels({x:0,y:0,a:0},v);assert.equal(wheels.length,4);
assert.ok(Math.abs(wheels[2].x-wheels[0].x-S.wheelbase)<1e-8);
assert.ok(Math.abs(wheels[3].y-wheels[2].y-S.frontTrack)<1e-8);
assert.ok(Math.abs(wheels[1].y-wheels[0].y-S.rearTrack)<1e-8);
console.log('PASS individual 21 l tank, 7.1 l/100 km, refuel cost, switching, migration and wheel contact points');
if(process.argv.includes('--geometry-only'))process.exit(0);
const {chromium}=await import('playwright');
mkdirSync('/tmp/driving-authored-qa',{recursive:true});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__authoredQA={engine:E,game:()=>g,chase:chaseCamera,preview:previewVehicle,select(index){Object.assign(g,E.fresh(index),{roadQuiz:null});clearInterpolation();cameraState=null;roadQuizHud();}};function save(){');
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const viewport of [{width:1280,height:800},{width:390,height:760}]){
  const mobile=viewport.width<500,context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/academy/authored-qa',r=>r.fulfill({contentType:'text/html',body:html}));
  await page.goto('http://127.0.0.1:8787/academy/authored-qa');
  await page.waitForFunction(()=>!!window.DrivingAuthoredRenderer&&!!window.__authoredQA);
  const result=await page.evaluate(()=>{
   const R=DrivingAuthoredRenderer,Q=__authoredQA,E=Q.engine,S=DrivingAuthoredMesh.spec,profile=E.classicProfile(S.id);
   const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=540;
   const c=sheet.getContext('2d');c.fillStyle='#26343e';c.fillRect(0,0,1500,540);
   const failures=[],counts={garage:0,main:0,left:0,right:0},hashes=new Set();
   function draw(kind,k,camera,P,x,y,a,w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');
    const env={ctx,camera,P,oblique:true,preview:kind==='garage',mirror:kind==='left'||kind==='right',yaw:camera.heading||0,ambient:k===4?.48:1,sunlight:{level:k===4?.48:1},weather:{rain:k===3?.3:0},visualT:0,g:{},quality:1};
    const drawn=R.draw(env,x,y,a,profile,S.length,S.width,S.height,profile.color,false,{braking:k===3,steering:k===2?.7:0});
    let visible=0;const data=ctx.getImageData(0,0,w,h).data;for(let i=3;i<data.length;i+=4)if(data[i]>20)visible++;
    if(!drawn||visible<(kind==='garage'||kind==='main'?100:8))failures.push({kind,k,drawn,visible,error:R.status.error});else counts[kind]++;
    if(kind==='garage')hashes.add(cv.toDataURL());return cv;
   }
   for(let k=0;k<5;k++){
    const a=[Math.PI,Math.PI*.75,Math.PI*.5,Math.PI*.25,0][k],x=k*300+5;
    const garage=draw('garage',k,{tilt:.36,heading:a,width:290,height:180,eye:{x:-20*Math.cos(a),y:-20*Math.sin(a),z:8}},(x,y,z)=>[145+(-x*Math.sin(a)+y*Math.cos(a))*62,145-((x*Math.cos(a)+y*Math.sin(a))*.36+z)*62],0,0,0,290,180);
    const cam=Q.chase(0,0,0,290,180,4,{length:S.length,width:S.width,height:S.height},1,false);
    const main=draw('main',k,{...cam,heading:0},cam.project,0,0,a,290,180);
    c.fillStyle='#7d8d95';c.fillRect(x,22,290,180);c.drawImage(garage,x,22);
    c.fillStyle='#637d85';c.fillRect(x,209,290,180);c.drawImage(main,x,209);
    for(const side of [-1,1]){
     const v=E.sideMirror({x:0,y:0,a:0},side,S.width,140,100),camera={viewDepth:(x,y)=>v.depth(x,y),near:.35,heading:v.heading,width:140,height:100,eye:v.origin};
     const img=draw(side<0?'left':'right',k,camera,v.project,-9,side*4.5,a,140,100),sx=x+(side>0?150:0);
     c.fillStyle='#758a8c';c.fillRect(sx,396,140,100);c.drawImage(img,sx,396);
    }
    c.fillStyle='#ffffff';c.font='14px system-ui';c.fillText('View '+(k+1),x+2,16);
   }
   return {failures,counts,distinct:hashes.size,status:R.status,atlas:sheet.toDataURL('image/png').split(',')[1]};
  });
  writeFileSync('/tmp/driving-authored-qa/atlas-'+viewport.width+'.png',Buffer.from(result.atlas,'base64'));
  console.log(JSON.stringify({viewport,failures:result.failures,counts:result.counts,distinct:result.distinct,status:result.status}));
  assert.deepEqual(result.failures,[]);assert.equal(result.distinct,5);
  for(const k of ['garage','main','left','right'])assert.equal(result.counts[k],5);
  await page.locator('#road-quiz-0').click();
  const before=await page.evaluate(()=>DrivingAuthoredRenderer.status.draws.main);
  await page.evaluate(()=>{const Q=__authoredQA,i=Q.engine.R.vehicles.findIndex(v=>v.model==='126p');Q.select(i);});
  await page.waitForFunction(n=>DrivingAuthoredRenderer.status.draws.main>n+2,before);
  const fuel=await page.evaluate(()=>({fuel:__authoredQA.game().fuel,capacity:__authoredQA.game().fuelCapacity,rate:__authoredQA.game().consumption}));
  assert.equal(fuel.fuel,21);assert.equal(fuel.capacity,21);assert.equal(fuel.rate,7.1);
  await page.waitForFunction(()=>document.getElementById('fuel').textContent==='21,0 l');
  await page.screenshot({path:'/tmp/driving-authored-qa/driving-'+viewport.width+'.png'});
  await page.locator('#garage-toggle').click();await page.locator('#garage-panel').waitFor({state:'visible'});
  await page.screenshot({path:'/tmp/driving-authored-qa/garage-'+viewport.width+'.png'});
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();}
