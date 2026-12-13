// QA only. Render one snapshot of the actual road pass with each renderer.
// This compares draw submission and GPU completion, never whole-game FPS.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const base='http://127.0.0.1:8787';
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 await p.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,options,...rest){
   if(type!=='webgl2'||!options?.failIfMajorPerformanceCaveat||options.depth!==false)return get.call(this,type,options,...rest);
   const gl=get.call(this,type,{...options,failIfMajorPerformanceCaveat:false},...rest);
   const mat=gl.uniformMatrix4fv,put=gl.bufferData;
   gl.uniformMatrix4fv=function(slot,transpose,data){window.qaRoadMatrix=Array.from(data);return mat.apply(this,arguments);};
   gl.bufferData=function(target,data,usage,start,n){if(n&&!window.qaRoadVertices){window.qaRoadVertices=Array.from(data.subarray(start,start+n));window.qaSnapshot=window.qaRoadMatrix;}return put.apply(this,arguments);};
   return gl;
  };
 });
 await p.goto(base+'/academy/driving-world.html');
 await p.waitForFunction(()=>window.qaRoadVertices?.length>12);
 const shot=await p.evaluate(()=>[window.qaRoadVertices,window.qaSnapshot]);
 await p.close();
 const page=await browser.newPage();
 await page.route('**/qa-engine/*',route=>{
  const file=new URL(route.request().url()).pathname.split('/').pop();
  if(!['three.module.js','three.core.js','babylon.js'].includes(file))return route.abort();
  return route.fulfill({contentType:'text/javascript',body:readFileSync('node_modules/'+(file==='babylon.js'?'babylonjs/':'three/build/')+file)});
 });
 await page.goto(base+'/');
 await page.addScriptTag({url:base+'/qa-engine/babylon.js'});
 const reports=await page.evaluate(async ([data,matrix])=>{
  const T=await import('/qa-engine/three.module.js'),B=window.BABYLON;
  const n=data.length/6,pos=[],col=[];
  for(let i=0;i<data.length;i+=6){pos.push(...data.slice(i,i+3));col.push(...data.slice(i+3,i+6));}
  const v='precision highp float; attribute vec3 position; attribute vec3 rgb; uniform mat4 roadClip; varying vec3 vRgb; void main(){gl_Position=roadClip*vec4(position,1.0);vRgb=rgb;}';
  const f='precision highp float; varying vec3 vRgb; void main(){gl_FragColor=vec4(vRgb,1.);}';
  const canvas=()=>{const c=document.createElement('canvas');c.width=840;c.height=380;return c;};
  const params={antialias:false,alpha:true,depth:false,stencil:false,preserveDrawingBuffer:true};
  function direct(){
   const c=canvas(),g=c.getContext('webgl2',params),program=g.createProgram();
   for(const [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
    const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);g.attachShader(program,s);
   }
   g.linkProgram(program);g.useProgram(program);
   for(const [key,values] of [['position',pos],['rgb',col]]){
    const at=g.getAttribLocation(program,key);
    g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(values),g.STATIC_DRAW);
    g.vertexAttribPointer(at,3,g.FLOAT,false,0,0);g.enableVertexAttribArray(at);
   }
   g.uniformMatrix4fv(g.getUniformLocation(program,'roadClip'),false,matrix);
   return [g,()=>{g.clear(g.COLOR_BUFFER_BIT);g.drawArrays(g.TRIANGLES,0,n);}];
  }
  function three(){
   const c=canvas(),r=new T.WebGLRenderer({...params,canvas:c}),scene=new T.Scene(),camera=new T.Camera(),geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('rgb',new T.Float32BufferAttribute(col,3));
   const mat=new T.RawShaderMaterial({uniforms:{roadClip:{value:new T.Matrix4().fromArray(matrix)}},vertexShader:v,fragmentShader:f,side:T.DoubleSide,depthWrite:false,depthTest:false});
   const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh);r.setClearColor(0,0);
   return [r.getContext(),()=>r.render(scene,camera)];
  }
  async function babylon(){
   const c=canvas(),g=c.getContext('webgl2',params),e=new B.Engine(g,false,params,false),scene=new B.Scene(e);
   scene.clearColor=new B.Color4(0,0,0,0);new B.FreeCamera('view',new B.Vector3(0,0,-5),scene);
   const mesh=new B.Mesh('road',scene);mesh.setVerticesData('position',pos,false,3);mesh.setVerticesData('rgb',col,false,3);
   mesh.setIndices(Array.from({length:n},(_,i)=>i));mesh.alwaysSelectAsActiveMesh=true;
   const mat=new B.ShaderMaterial('road',scene,{vertexSource:v,fragmentSource:f},{attributes:['position','rgb'],uniforms:['roadClip']});
   mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.depthFunction=B.Constants.ALWAYS;mat.setMatrix('roadClip',B.Matrix.FromArray(matrix));mesh.material=mat;
   await mat.forceCompilationAsync(mesh);
   return [g,()=>scene.render()];
  }
  const all={WebGL2:direct(),Three:three(),Babylon:await babylon()},results={};
  for(const [name,[gl,draw]] of Object.entries(all)){
   for(let i=0;i<5;i++)draw();
   const px=new Uint8Array(840*380*4);gl.readPixels(0,0,840,380,gl.RGBA,gl.UNSIGNED_BYTE,px);
   let coverage=0,checksum=0;for(let i=3;i<px.length;i+=4)if(px[i]){coverage++;checksum+=px[i-3]+px[i-2]+px[i-1];}
   results[name]={coverage,checksum,vertices:n,times:[]};
  }
  for(let i=0;i<6;i++){
   const order=Object.keys(all);if(i%2)order.reverse();
   for(const name of order){
    const [gl,draw]=all[name],pixel=new Uint8Array(4),start=performance.now();
    for(let j=0;j<8;j++)draw();
    gl.readPixels(400,80,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    results[name].times.push((performance.now()-start)/8);
   }
  }
  for(const r of Object.values(results)){r.times.sort((a,b)=>a-b);r.medianMs=(r.times[2]+r.times[3])/2;delete r.times;}
  return results;
 },shot);
 console.log('ROAD DRAW COMPARISON',JSON.stringify(reports));
 for(const row of Object.values(reports)){
  assert.ok(row.coverage>100&&row.checksum>0);
  assert.ok(Math.abs(row.coverage-reports.WebGL2.coverage)<=3,'same raster area');
  assert.ok(Math.abs(row.checksum-reports.WebGL2.checksum)<reports.WebGL2.checksum*.001,'same colour totals');
 }
}finally{await browser.close();}
