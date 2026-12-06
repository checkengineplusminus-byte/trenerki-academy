import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__realQA={game:()=>g,engine:E,chase:chaseCamera};function save(){');
mkdirSync('/tmp/driving-real-pilot',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/academy/driving-real-test?vehicles=real3d',r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto('http://127.0.0.1:8787/academy/driving-real-test?vehicles=real3d');
 await page.waitForFunction(()=>['ready','failed'].includes(window.DrivingRealMeshPilot?.state),{},{timeout:90000});
 const status=await page.evaluate(()=>({state:DrivingRealMeshPilot.state,error:DrivingRealMeshPilot.error,meta:DrivingRealMeshPilot.meta}));
 console.log(JSON.stringify(status));assert.equal(status.state,'ready',status.error);
 const result=await page.evaluate(()=>{
  const R=DrivingRealMeshPilot,E=__realQA.engine,model={style:'sedan',modern:true,color:'#e5e9eb'};
  const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=600;const context=sheet.getContext('2d');context.fillStyle='#1e2933';context.fillRect(0,0,1500,600);
  let ok=0;const failures=[];
  function draw(kind,k,camera,P,x,y,a,cellW,cellH){
   const cv=document.createElement('canvas');cv.width=cellW;cv.height=cellH;const ctx=cv.getContext('2d');
   const ambient=k===4?.55:1,env={ctx,camera,P,oblique:true,preview:kind==='garage',mirror:kind==='mirror',yaw:camera.heading||0,ambient};
   const drawn=R.draw(env,x,y,a,model,4.6,1.9,1.55,'#e5e9eb',false,{braking:k===3});
   const pixels=ctx.getImageData(0,0,cellW,cellH).data;let visible=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>20)visible++;
   if(!drawn||visible<60)failures.push({kind,k,drawn,visible,error:R.lastDrawError});else ok++;
   return cv;
  }
  for(let k=0;k<5;k++){
   const a=k*Math.PI*2/5;
   const garage=draw('garage',k,{tilt:.45,heading:a,width:290,height:180},(x,y,z)=>[145+(-x*Math.sin(a)+y*Math.cos(a))*42,135-((x*Math.cos(a)+y*Math.sin(a))*.45+z)*42],0,0,0,290,180);
   const c=__realQA.chase(0,0,a,290,180,4,{length:4.6,width:1.9,height:1.55},1,false);
   const main=draw('main',k,{...c,heading:a},c.project,0,0,0,290,180);
   context.fillStyle='#6b777e';context.fillRect(k*300+5,20,290,180);context.drawImage(garage,k*300+5,20);
   context.fillStyle='#536b76';context.fillRect(k*300+5,210,290,180);context.drawImage(main,k*300+5,210);
   for(const side of [-1,1]){
    const v=E.sideMirror({x:0,y:0,a:0},side,1.9,140,100),camera={viewDepth:(x,y)=>v.depth(x,y),near:.35,heading:v.heading,width:140,height:100};
    const img=draw('mirror',k,camera,v.project,-9,side*4.5,a,140,100);
    const x=k*300+(side<0?5:155);context.fillStyle='#677e83';context.fillRect(x,400,140,100);context.drawImage(img,x,400);
   }
   context.font='14px sans-serif';context.fillStyle='#fff';context.fillText('Angle '+Math.round(a*180/Math.PI)+'°',k*300+8,16);
  }
  return {ok,failures,draws:R.draws,atlas:sheet.toDataURL('image/png').split(',')[1]};
 });
 writeFileSync('/tmp/driving-real-pilot/model-atlas.png',Buffer.from(result.atlas,'base64'));
 console.log(JSON.stringify({ok:result.ok,failures:result.failures,draws:result.draws}));assert.deepEqual(result.failures,[]);assert.equal(result.ok,20);
 await page.locator('#road-quiz-0').click();
 await page.waitForFunction(()=>DrivingRealMeshPilot.draws.main>5);
 await page.locator('#garage-toggle').click();await page.locator('#garage-panel').waitFor({state:'visible'});
 await page.screenshot({path:'/tmp/driving-real-pilot/garage.png'});
 await page.locator('#garage-close').click();
 await page.screenshot({path:'/tmp/driving-real-pilot/driving.png'});
 console.log('Actual game draw counts',await page.evaluate(()=>DrivingRealMeshPilot.draws));
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
