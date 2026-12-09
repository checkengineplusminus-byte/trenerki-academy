/* TRENERKI world GPU prototype. No external dependencies.
 * World coordinates: metres, XY ground, Z up. Camera-relative coordinates
 * prevent loss of precision on the 100 km map. Not yet connected to gameplay.
 */
(function(root){
 "use strict";
 function cameraMatrix(camera,yaw,far=1000){
  const {width:w,height:h,near,depthCos:c,depthSin:s}=camera;
  const f=Math.max(w*.58,h*.86),a=Math.cos(yaw),b=Math.sin(yaw);
  const right=[-b,a,0],up=[a*s,b*s,c],depth=[a*c,b*c,-s];
  const zScale=(far+near)/(far-near),zOffset=-2*far*near/(far-near);
  const m=new Float32Array(16);
  for(let i=0;i<3;i++){m[i*4]=right[i]*2*f/w;m[i*4+1]=up[i]*2*f/h;m[i*4+2]=depth[i]*zScale;m[i*4+3]=depth[i];}
  m[14]=zOffset;
  return m;
 }
 function prism(width,length,height,roofRaise=0){
  const x=width/2,y=length/2,z=height;
  const p=[[-x,-y,0],[x,-y,0],[x,y,0],[-x,y,0],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
  const out=[];
  function tri(a,b,c,material){
   const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
   if(l<1e-8)return;
   for(const point of [a,b,c])out.push(...point,...n.map(v=>v/l),material);
  }
  function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m);}
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(p[i],p[j],p[j+4],p[i+4],0);}
  if(roofRaise>0){
   const r=[0,-y,z+roofRaise],s=[0,y,z+roofRaise];
   quad(p[4],r,s,p[7],1);quad(r,p[5],p[6],s,1);
   tri(p[4],p[5],r,0);tri(p[7],s,p[6],0);
  }else quad(p[4],p[5],p[6],p[7],1);
  return new Float32Array(out);
 }
 const vert=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 pos;
 layout(location=1) in vec3 normal;
 layout(location=2) in float mat;
 layout(location=3) in vec3 instanceOffset;
 uniform mat4 viewProjection;
 out vec3 n;flat out int material;
 void main(){n=normal;material=int(mat+.5);gl_Position=viewProjection*vec4(pos+instanceOffset,1.);}`;
 const frag=`#version 300 es
 precision highp float;
 in vec3 n;flat in int material;
 uniform vec3 wall;uniform vec3 roof;uniform float ambient;
 out vec4 color;
 void main(){vec3 base=material==1?roof:wall;float sunlight=max(dot(normalize(n),normalize(vec3(-.5,.35,1.))),0.);color=vec4(base*ambient*(.56+.44*sunlight),1.);}`;
 function create(canvas){
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,depth:true,premultipliedAlpha:true});
  if(!gl)return null;
  function compile(kind,src){const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(msg);}return sh;}
  const vs=compile(gl.VERTEX_SHADER,vert),fs=compile(gl.FRAGMENT_SHADER,frag),program=gl.createProgram();
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const uniforms=Object.fromEntries(["viewProjection","wall","roof","ambient"].map(k=>[k,gl.getUniformLocation(program,k)]));
  let lost=false;const meshes=new Set();
  const available=()=>!lost&&!gl.isContextLost();
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;});
  // Caller recreates this renderer after a context loss; no silent stale buffer reuse.
  function mesh(vertices){
   const vao=gl.createVertexArray(),buf=gl.createBuffer(),instances=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}
   gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,12,0);gl.vertexAttribDivisor(3,1);gl.bindVertexArray(null);
   const m={vao,buf,instances,count:vertices.length/7};meshes.add(m);return m;
  }
  function begin(camera,yaw,ambient=1,matrix=null,region=null){
   if(!available())return false;
   // The transitional painter uses a fixed backing buffer. Render into its
   // top-left rectangle (WebGL viewport/scissor origins are bottom-left).
   if(region){const {width,height}=region,y=canvas.height-height;gl.viewport(0,y,width,height);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,y,width,height);}
   else{gl.viewport(0,0,canvas.width,canvas.height);gl.disable(gl.SCISSOR_TEST);}
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
   gl.uniformMatrix4fv(uniforms.viewProjection,false,matrix||cameraMatrix(camera,yaw));gl.uniform1f(uniforms.ambient,ambient);return true;
  }
  function draw(m,positions,eye,wall=[.68,.67,.62],roof=[.40,.29,.23]){
   if(!available()||!positions.length)return 0;
   const data=new Float32Array(positions.length*3);
   for(let i=0;i<positions.length;i++){const p=positions[i];data[i*3]=p.x-eye.x;data[i*3+1]=p.y-eye.y;data[i*3+2]=(p.z||0)-eye.z;}
   gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.instances);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
   gl.uniform3fv(uniforms.wall,wall);gl.uniform3fv(uniforms.roof,roof);
   gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,positions.length);gl.bindVertexArray(null);return available()?positions.length:0;
  }
  function dispose(){for(const m of meshes){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.buf);gl.deleteBuffer(m.instances);}meshes.clear();gl.deleteProgram(program);}
  return {mesh,begin,draw,dispose,available};
 }
 // Rasterize a bounded mesh into the existing painter queue. This transitional
 // adapter preserves the ordering of legacy actors and world objects.
 function createSolidPainter(){
  // Keep one bounded backing store rather than reallocating the drawing
  // buffer (and its depth/MSAA attachments) for every changing object size.
  const canvas=document.createElement("canvas");canvas.width=384;canvas.height=384;
  const renderer=create(canvas);if(!renderer)return null;
  const cache=new Map();let disabled=false;
  function draw(ctx,camera,yaw,x,y,w,h,top,bottom,color,ambient){
   // isContextLost() is synchronous; the DOM event can arrive a frame later.
   if(disabled)return false;
   if(!renderer.available()){disabled=true;return false;}
   if(w<=0||h<=0||top<=bottom||!/^#[0-9a-f]{6}$/i.test(color))return false;
   // Restrict the first integration to bounded, fully visible meshes. Near-plane
   // intersections and tiny or giant objects retain the established fallback.
   const pts=[];for(const a of [x,x+w])for(const b of [y,y+h])for(const z of [bottom,top]){
    if(camera.viewDepth(a,b,z)<=camera.near+0.05)return false;
    pts.push(camera.project(a,b,z));
   }
   const left=Math.floor(Math.min(...pts.map(p=>p[0])))-2,right=Math.ceil(Math.max(...pts.map(p=>p[0])))+2;
   const upper=Math.floor(Math.min(...pts.map(p=>p[1])))-2,lower=Math.ceil(Math.max(...pts.map(p=>p[1])))+2;
   const W=right-left,H=lower-upper;if(W<12||H<12||W>384||H>384||left<0||upper<0||right>camera.width||lower>camera.height)return false;
   try{
    const key=[w,h,top-bottom].join(":");let mesh=cache.get(key);
    if(!mesh){if(cache.size>=96)return false;mesh=renderer.mesh(prism(w,h,top-bottom));cache.set(key,mesh);}
    const matrix=cameraMatrix(camera,yaw);
    // Remap full-view clip coordinates into a small per-object framebuffer.
    for(let j=0;j<4;j++){const k=j*4,d=matrix[k+3];matrix[k]=(matrix[k]*camera.width+(camera.width-2*left-W)*d)/W;matrix[k+1]=(matrix[k+1]*camera.height+(H+2*upper-camera.height)*d)/H;}
    const n=parseInt(color.slice(1),16),rgb=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
    if(!renderer.begin(camera,yaw,ambient,matrix,{width:W,height:H})){disabled=true;return false;}
    if(renderer.draw(mesh,[{x:x+w/2,y:y+h/2,z:bottom}],camera.eye,rgb,rgb)!==1||!renderer.available()){disabled=!renderer.available();return false;}
    // Copy only the rendered rectangle, not the unused backing buffer.
    ctx.drawImage(canvas,0,0,W,H,left,upper,W,H);return true;
   }catch(e){disabled=true;return false;}
  }
  return {draw};
 }
 root.DrivingWorldGPU={cameraMatrix,prism,create,createSolidPainter};
})(globalThis);
