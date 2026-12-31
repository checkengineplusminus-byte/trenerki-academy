// Draw identical cars on both sides, then compare only the rubbed paint.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const software of [false,true]){
  const p=await b.newPage({viewport:{width:900,height:540}});
  if(software)await p.evaluate(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:get.call(this,k,...a);};});
  for(const name of ['mesh','renderer'])await p.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-authored-'+name+'.js',import.meta.url))});
  const result=await p.evaluate(()=>{
   const canvas=document.createElement('canvas');canvas.width=900;canvas.height=540;document.body.style='margin:0;background:#ccd6de';document.body.appendChild(canvas);
   const ctx=canvas.getContext('2d'),R=DrivingAuthoredRenderer,S=DrivingAuthoredMesh.models['125p'].spec;
   const reports=[];
   for(const side of [1,-1]){
    const images=[];
    for(const [i,dir] of [0,side,-side,0].entries()){
     const yaw=-side*Math.PI/2,P=(x,y,z=0)=>[225+i%2*450+x*side*94,218+Math.floor(i/2)*270-94*(z-side*y*.24)];
     const camera={width:900,height:540,eye:{x:0,y:side*10,z:3},project:P,scaleAt:()=>94,tilt:.24};
     const damage={severity:0,side:1};
     if(dir)damage.scuffs=[{angle:dir*Math.PI/2,center:-.21,span:1.44,at:3}];
     const ok=R.draw({ctx,camera,P,oblique:true,preview:true,ambient:1,yaw,quality:1,sunlight:{level:1},weather:{rain:0}},0,0,0,{id:'125p'},S.length,S.width,S.height,'#963321',false,{id:'paint',damage});
     if(!ok)throw Error('renderer '+R.status.error);
     images.push(ctx.getImageData(i%2*450,Math.floor(i/2)*270,450,270).data);
    }
    const diff=data=>{let n=0;for(let j=0;j<data.length;j+=4)if(Math.abs(data[j]-images[0][j])+Math.abs(data[j+1]-images[0][j+1])>26)n++;return n;};
    reports.push({side,visible:diff(images[1]),hidden:diff(images[2]),reset:diff(images[3])});
    if(side===1)ctx.clearRect(0,0,900,540);
   }
   return {reports,state:R.status};
  });
  if(process.env.SCUFF_CAPTURE)await p.screenshot({path:process.env.SCUFF_CAPTURE+(software?'-cpu.png':'-webgl.png')});
  console.log(software?'CPU':'WebGL',result);
  if(software)assert.equal(result.state.softwareDraws.garage,8);else assert.equal(result.state.state,"ready",result.state.error);
  for(const row of result.reports){
   assert.ok(row.visible>100);
   assert.ok(row.hidden<10&&row.reset===0);
  }
  await p.close();
 }
}finally{await b.close();}
