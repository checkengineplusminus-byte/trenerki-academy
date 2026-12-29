// Real canvas readback for the WebGL2 and software paths. No site or account required.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const software of [false,true]){
  const page=await browser.newPage({viewport:{width:1200,height:720}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<style>body{margin:0;background:#c2cbd1}canvas{display:block;background:linear-gradient(#c2cbd1 66.66%,#39434d 66.66%)}</style><canvas width="1200" height="720"></canvas>');
  if(software)await page.evaluate(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:get.call(this,kind,...args);};
  });
  for(const file of ['mesh','renderer'])await page.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-authored-'+file+'.js',import.meta.url))});
  const result=await page.evaluate(()=>{
   const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true}),M=DrivingAuthoredMesh,R=DrivingAuthoredRenderer;
   const probes=[{x:4,y:-12,w:8,h:24,height:11,color:'#bc8365'},{x:-12,y:5,w:24,h:7,height:15,color:'#879bad'}];
   const lights=[{x:3,y:2,z:7,power:1},{x:-4,y:-2,z:8,power:.8}];
   function render(id,color,yaw,materials,ambient=1,eyeZ=4,pressure=0,rain=0){
    const S=id==='training-car'?M.trainingSpec:M.models[id].spec,scale=338/S.length,c=Math.cos(yaw),s=Math.sin(yaw);
    const P=(x,y,z=0)=>[200+(-x*s+y*c)*scale,190-((x*c+y*s)*.35+z)*scale];
    const camera={width:1200,height:720,eye:{x:-c*10,y:-s*10,z:eyeZ},project:P,scaleAt:()=>scale,tilt:.35};
    ctx.clearRect(0,0,400,240);
    const ok=R.draw({ctx,camera,P,oblique:true,preview:!pressure,pressure,ambient,yaw,quality:1,sunlight:{level:ambient},weather:{rain},materials},0,0,0,{id},S.length,S.width,S.height,color,true,{id:'viewer'});
    if(!ok)throw new Error('No render '+R.status.error);
    return ctx.getImageData(0,0,400,240).data;
   }
   function diff(a,b){
    let changed=0,peak=0,total=0;
    for(let i=0;i<a.length;i+=4)if(a[i+3]&&b[i+3]){
     const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
     if(delta>15)changed++;
     peak=Math.max(peak,delta);total+=delta;
    }
    return {changed,peak,total};
   }
   const reports=[],gallery=[];
   for(const [id,color,yaw] of [['126p','#c94127',.88],['125p','#23506d',-2.23],['training-car','#e2d8c9',.46]]){
    const draw=(materials,ambient,eyeZ,load,rain)=>render(id,color,yaw,materials,ambient,eyeZ,load,rain);
    const plain=draw({}),town=draw({probes}),dark=draw({probes},.22),lit=draw({probes,lights},.22);
    const moved=draw({probes:probes.map(b=>({...b,x:b.x+.72,y:b.y-.38}))});
    const eye=draw({},1,2),limited=draw({},1,4,2),wet=draw({},1,4,0,.9);
    gallery.push([plain,town,lit]);
    let pixels=0,clipped=0;
    for(let i=0;i<town.length;i+=4)if(town[i+3]){pixels++;if(Math.max(town[i],town[i+1],town[i+2])>=254)clipped++;}
    reports.push({id,pixels,clipped,facade:diff(plain,town),moving:diff(town,moved),view:diff(plain,eye),lamp:diff(dark,lit),rain:diff(plain,wet),limited:limited.some(n=>n>0)});
   }
   gallery.forEach((column,x)=>column.forEach((data,y)=>ctx.putImageData(new ImageData(data,400,240),x*400,y*240)));
   return {reports,status:R.status};
  });
  console.log(software?'CPU':'GPU',JSON.stringify(result));
  if(process.env.DRIVING_TEST_CAPTURE==='1')await page.screenshot({path:'/tmp/driving-reflections-'+(software?'cpu':'gpu')+'.png'});
  assert.deepEqual(errors,[]);assert.equal(result.status.fallbacks,0);
  if(!software){assert.equal(result.status.error,null);assert.equal(result.status.state,'ready');}
  else assert.ok(result.status.softwareDraws.garage>0);
  for(const r of result.reports){
   assert.ok(r.pixels>10000&&r.clipped/r.pixels<.005&&r.limited,r.id+' visible with bounded highlights');
   assert.ok(r.facade.changed>r.pixels*.10&&r.moving.changed>r.pixels*.008,r.id+' world-anchored reflections');
   assert.ok(r.rain.changed>100,r.id+' wet clear coat');
   assert.ok(r.view.changed>r.pixels*.20&&r.lamp.changed>r.pixels*.2&&r.lamp.peak>100,r.id+' camera and local illumination');
  }
  await page.close();
 }
}finally{await browser.close();}
