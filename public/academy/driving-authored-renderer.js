/* TRENERKI native WebGL2 vehicle renderer. Shared projection for gameplay, garage and mirrors.
   This prototype has no third-party runtime code or remote asset URLs. */
(function(root){"use strict";
const Mesh=root.DrivingAuthoredMesh;if(!Mesh)return;
const status={state:"idle",draws:{main:0,garage:0,mirror:0},fallbacks:0,error:null};
let gl,canvas,program,uniform={},buffers=new Map(),occupants=new Map(),lost=false;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rgb=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
const vert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMaterial;
uniform mat4 uClip;
uniform vec3 uCenter;
uniform vec3 uScale;
uniform vec2 uAngles;
out vec3 vNormal;
out vec3 vPosition;
flat out int vMaterial;
void main(){
 float c=cos(uAngles.y),s=sin(uAngles.y);
 mat3 roll=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
 c=cos(uAngles.x);s=sin(uAngles.x);
 mat3 steer=mat3(c,s,0.,-s,c,0.,0.,0.,1.);
 mat3 rot=steer*roll;
 vec3 p=(rot*aPosition+uCenter)*uScale;
 vPosition=p;vNormal=normalize((rot*aNormal)/uScale);vMaterial=int(aMaterial+.5);
 gl_Position=uClip*vec4(p,1.);
}`;
const frag=`#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vPosition;
flat in int vMaterial;
uniform vec3 uColor[17];
uniform float uGloss[17];
uniform vec3 uView;
uniform vec3 uLight;
uniform float uAmbient;
uniform float uBrake;
uniform float uLights;
uniform float uGlassAlpha;
out vec4 outColor;
void main(){
 vec3 n=normalize(vNormal),v=normalize(uView-vPosition);
 vec3 light=normalize(uLight),halfway=normalize(light+v);
 vec3 base=uColor[vMaterial];
 // Soft sky and reflected ground give rounded sheet metal a readable form.
 float ambient=clamp(uAmbient,0.1,1.);
 float diffuse=max(dot(n,light),0.);
 float soft=max(dot(n,normalize(vec3(-.65,.45,.65))),0.);
 float gloss=uGloss[vMaterial],shine=pow(max(dot(n,halfway),0.),mix(12.,76.,gloss));
 vec3 reflected=reflect(-v,n);
 float fresnel=pow(1.-clamp(abs(dot(v,n)),0.,1.),4.);
 float sky=clamp(.5+.5*reflected.z,0.,1.);
 float horizon=exp(-pow(reflected.z*6.,2.));
 vec3 environment=mix(vec3(.15,.19,.20),vec3(.66,.78,.88),sky);
 float ao=mix(.73,1.,smoothstep(.12,.62,vPosition.z));
 float diffuseLight=(.38+.26*max(n.z,0.)+.34*diffuse+.14*soft)*(.55+.45*ambient);
 vec3 color=base*diffuseLight*ao;
 if(vMaterial==0){
  color=mix(color,environment*(.42+.58*ambient),(.08+.18*fresnel)*gloss);
  color+=vec3(.98,.97,.92)*(shine*.45+horizon*.095)*(.45+.55*ambient);
 }
 if(vMaterial==2||vMaterial==3){
  color=mix(color,environment*(.48+.52*ambient),vMaterial==3?.58:.28);
  color+=vec3(.94,.96,1.)*(shine*.42+horizon*.13);
 }
 if(vMaterial==4){
  float upper=smoothstep(.78,1.42,vPosition.z);
  color=mix(vec3(.085,.14,.17),environment,.30+.35*upper+.22*fresnel)*(.58+.42*ambient);
  color+=vec3(.12,.18,.23)*horizon;
 }
 if(vMaterial==5||vMaterial==10)color*=.75;
 if(vMaterial==7&&uLights>.5)color=max(color,vec3(.53,.055,.035));
 if(vMaterial==7&&uBrake>.5)color=max(color,vec3(.98,.10,.055));
 if(vMaterial==6&&uLights>.5&&vPosition.x>0.)color=max(color,vec3(.95,.91,.77));
 float alpha=vMaterial==4?uGlassAlpha:1.;outColor=vec4(clamp(color,0.,1.)*alpha,alpha);
}`;
function setup(){
 if(gl||lost)return !!gl&&!lost;
 try{
  canvas=document.createElement("canvas");canvas.width=320;canvas.height=320;
  gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:true});
  if(!gl)throw Error("WebGL2 unavailable");
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;status.state="lost";});
  canvas.addEventListener("webglcontextrestored",()=>{gl=null;lost=false;buffers.clear();occupants.clear();status.state="idle";});
  const shader=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  for(const name of ["uClip","uCenter","uScale","uAngles","uColor[0]","uGloss[0]","uView","uLight","uAmbient","uBrake","uLights","uGlassAlpha"])uniform[name]=gl.getUniformLocation(program,name);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
  status.state="ready";return true;
 }catch(e){status.error=String(e);status.state="failed";lost=true;return false;}
}
function get(id,lod){
 const key=id+":"+lod;if(buffers.has(key))return buffers.get(key);
 const model=Mesh.models[id].build(lod);
 const upload=(part,vertices,glass)=>{const buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}return {vao,buffer,count:vertices.length/7,center:part.center,wheel:part.wheel,glass};};
 const parts=model.parts.flatMap(part=>{if(!model.transparentGlass||part.wheel)return [upload(part,part.vertices,false)];const opaque=[],glass=[];for(let i=0;i<part.vertices.length;i+=21){const dst=part.vertices[i+6]===4?glass:opaque;for(let j=0;j<21;j++)dst.push(part.vertices[i+j]);}return [upload(part,new Float32Array(opaque),false),...(glass.length?[upload(part,new Float32Array(glass),true)]:[])];}).sort((a,b)=>Number(a.glass)-Number(b.glass));gl.bindVertexArray(null);const entry={model,parts};buffers.set(key,entry);return entry;
}

 // Cabin occupants are opaque depth-tested geometry, rendered before the
 // transparent glazing. A stable driver palette is shared across camera views.
 function occupantHash(id){let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
 function occupantPart(S,passenger){
  const key=S.id+":"+Number(passenger);if(occupants.has(key))return occupants.get(key);
  const vertices=[],sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
  function tri(a,b,c,m){const n=norm(cross(sub(b,a),sub(c,a)));for(const v of [a,b,c])vertices.push(...v,...n,m);}
  function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m);}
  function oval(o,r,m){const N=8,K=6,pt=(i,j)=>{const a=i*Math.PI*2/N,b=-Math.PI/2+j*Math.PI/K;return [o[0]+r[0]*Math.cos(a)*Math.cos(b),o[1]+r[1]*Math.sin(a)*Math.cos(b),o[2]+r[2]*Math.sin(b)];};for(let j=0;j<K;j++)for(let i=0;i<N;i++)quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),m);}
  function tube(a,b,r1,r2,m){const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u),N=8,pt=(p,r,i)=>add(p,add(mul(u,r*Math.cos(i*Math.PI*2/N)),mul(v,r*Math.sin(i*Math.PI*2/N))));for(let i=0;i<N;i++)quad(pt(a,r1,i),pt(a,r1,i+1),pt(b,r2,i+1),pt(b,r2,i),m);}
  const small=S.id==="126p",x=small?-.09:-.05,y=small?.30:.37,headZ=S.height-.18,shoulderZ=headZ-.20,hipZ=small?.57:.61;
  function person(side,drive){
   const c=side*y,hip=[x,c,hipZ],shoulder=[x+.01,c,shoulderZ],head=[x+.025,c,headZ];
   oval(hip,[.105,.16,.105],13);oval([(hip[0]+shoulder[0])/2,c,(hipZ+shoulderZ)/2],[.12,.18,(shoulderZ-hipZ)*.62],16);
   tube(shoulder,head,.051,.05,14);oval(head,[.092,.086,.115],14);oval([head[0]-.02,c,head[2]+.060],[.090,.088,.060],15);
   oval([head[0]+.086,c,head[2]-.004],[.019,.018,.022],14);
   for(const sign of [-1,1]){
    const sh=[shoulder[0],c+sign*.14,shoulderZ],el=[x+.18,c+sign*.15,shoulderZ-.14],hand=drive?[small?.30:.38,c+sign*.12,small?.96:shoulderZ-.05]:[x+.20,c+sign*.10,hipZ+.08];
    tube(sh,el,.055,.043,16);tube(el,hand,.043,.031,16);oval(hand,[.04,.035,.037],14);
    const knee=[x+.28,c+sign*.095,hipZ-.02],foot=[x+.35,c+sign*.095,.28];tube([x,c+sign*.08,hipZ],knee,.077,.055,13);tube(knee,foot,.055,.037,13);
   }
  }
  person(-1,true);if(passenger)person(1,false);
  const buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}
  gl.bindVertexArray(null);const part={vao,buffer,count:vertices.length/7,center:[0,0,0],wheel:null,glass:false};occupants.set(key,part);return part;
 }

// Exact projective mapping sampled from the simulator camera in world units.
// Orthographic garage and reflected mirror use the same model, with depth testing.
function projection(env,x,y,a,L,W,H,actor){
 const ca=Math.cos(a),sa=Math.sin(a),world=q=>[x+q[0]*ca-q[1]*sa,y+q[0]*sa+q[1]*ca,q[2]+(actor?.towZ||0)+q[0]*Math.sin(actor?.towPitch||0)],p=q=>env.P(...world(q));
 const ortho=!!env.preview,depth=q=>ortho?1:env.camera.viewDepth?env.camera.viewDepth(...world(q)):1/Math.max(.0001,env.camera.scaleAt(...world(q)));
 const corners=[];for(const u of [-L/2,L/2])for(const v of [-W/2,W/2])for(const z of [0,H])corners.push([u,v,z]);
 const ps=corners.map(p),ds=corners.map(depth),viewWidth=env.camera.width||env.ctx.canvas.width,viewHeight=env.camera.height||env.ctx.canvas.height;
 if(ds.some(d=>!Number.isFinite(d)))return null;
 const near=ortho?0:env.camera.viewDepth?(env.camera.near||.35):.0001;
 if(!ortho&&Math.max(...ds)<=near)return null;
 const fullyVisible=ps.every(q=>q&&q.every(Number.isFinite))&&Math.min(...ds)>near*1.01;
 let x0=0,y0=0,w=viewWidth,h=viewHeight;
 if(fullyVisible){
  x0=Math.floor(Math.min(...ps.map(q=>q[0])))-3;y0=Math.floor(Math.min(...ps.map(q=>q[1])))-3;
  w=Math.ceil(Math.max(...ps.map(q=>q[0])))-x0+3;h=Math.ceil(Math.max(...ps.map(q=>q[1])))-y0+3;
 }
 if(w<8||h<5||x0>=viewWidth||y0>=viewHeight||x0+w<0||y0+h<0)return null;
 // Limit offscreen work; clipping occurs in homogeneous coordinates.
 if(w>viewWidth*2||h>viewHeight*2){x0=0;y0=0;w=viewWidth;h=viewHeight;}
 const yaw=env.yaw||0,tilt=env.camera.tilt??.35,od=q=>q[0]*Math.cos(yaw-a)+q[1]*Math.sin(yaw-a)-q[2]*tilt;
 const min=ortho?Math.min(...corners.map(od))-.2:near,max=ortho?Math.max(...corners.map(od))+.2:Math.max(near+.1,Math.max(...ds)*1.25);
 const clip=q=>{const xy=p(q),d=depth(q);if(!xy||!xy.every(Number.isFinite)||!Number.isFinite(d))throw Error("Camera sample outside frustum");
  return [(2*(xy[0]-x0)/w-1)*d,(1-2*(xy[1]-y0)/h)*d,ortho?2*(od(q)-min)/(max-min)-1:((max+min)*d-2*max*min)/(max-min),d];};
 let o,axes;try{o=clip([0,0,0]);axes=[[.04,0,0],[0,.04,0],[0,0,.04]].map(clip);}catch{return null;}
 const m=new Float32Array(16);for(let row=0;row<4;row++){for(let col=0;col<3;col++)m[col*4+row]=(axes[col][row]-o[row])/.04;m[12+row]=o[row];}
 return {matrix:m,x:x0,y:y0,w,h};
}
function draw(env,x,y,a,m,L,W,H,color,player,actor){
 if(!m?.id||!Mesh.models[m.id]||!env.oblique||!env.ctx?.drawImage||actor?.damage?.severity>.35||(player&&env.g?.damage?.severity>.35))return false;
 if(!setup())return false;
 try{
  const q=projection(env,x,y,a,L,W,H,actor);if(!q){status.fallbacks++;return false;}
  const resolution=Math.min(env.mirror?128:384,Math.max(64,Math.ceil(Math.max(q.w,q.h)*1.5)));
  const width=Math.max(8,Math.round(resolution*q.w/Math.max(q.w,q.h))),height=Math.max(8,Math.round(resolution*q.h/Math.max(q.w,q.h)));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  const {model,parts}=get(m.id,Math.max(q.w,q.h)>100&&!env.mirror?"high":"low"),S=model.spec;
  const id=actor?.id??(player?"player":m.id),person=occupantHash(id),skin=["#d2a181","#be8c6e","#e0b49a","#a97c60"][person%4],hair=["#47382c","#696059","#886543","#302f2a"][(person>>>4)%4],coat=["#777961","#806147","#4a5c75","#75464a","#a29886"][(person>>>8)%5];
  const colors=Mesh.materials.flatMap(([key,hex])=>rgb(key==="paint"&&/^#[0-9a-f]{6}$/i.test(color||"")?color:hex)).concat(...[skin,hair,coat].map(rgb));
  gl.uniformMatrix4fv(uniform.uClip,false,q.matrix);gl.uniform3fv(uniform.uScale,[L/S.length,W/S.width,H/S.height]);gl.uniform3fv(uniform["uColor[0]"],colors);gl.uniform1fv(uniform["uGloss[0]"],Mesh.materials.map(v=>v[2]).concat([.12,.06,.08]));
  const eye=env.camera.eye||{},vx=(eye.x??(x-12*Math.cos(env.yaw||0)))-x,vy=(eye.y??(y-12*Math.sin(env.yaw||0)))-y,ca=Math.cos(a),sa=Math.sin(a);
  gl.uniform3fv(uniform.uView,[vx*ca+vy*sa,-vx*sa+vy*ca,eye.z||6]);
  gl.uniform3fv(uniform.uLight,[.7,-.5,.9]);gl.uniform1f(uniform.uAmbient,clamp(env.ambient??1,.1,1));
  gl.uniform1f(uniform.uBrake,player?!!env.g?.braking:!!actor?.braking);gl.uniform1f(uniform.uLights,env.sunlight?.level<.65||env.weather?.rain>.05?1:0);
  const steering=clamp(player?env.g?.steering||0:actor?.steering||0,-1,1),limits=Mesh.steeringFor(S);
  const roll=player?(env.g?.dist||0)/S.tireRadius:(env.visualT||0)*(actor?.v||0)/S.tireRadius;
  gl.uniform1f(uniform.uGlassAlpha,model.transparentGlass?.53:1);
  const occupied=!env.preview&&(player||actor?.site===undefined&&!actor?.crashed&&!actor?.onRecoveryBed&&!actor?.recoveryBody&&!actor?.loaded);
  const drawParts=model.transparentGlass&&occupied?[...parts.filter(p=>!p.glass),occupantPart(S,person%3!==0),...parts.filter(p=>p.glass)]:parts;
  for(const part of drawParts){
   if(part.glass){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
   const delta=part.wheel?.front?steering*(part.wheel.side*Math.sign(steering)>0?limits.innerAngle:limits.outerAngle):0;
   gl.uniform3fv(uniform.uCenter,part.center);gl.uniform2fv(uniform.uAngles,[delta,part.wheel?-roll:0]);gl.bindVertexArray(part.vao);gl.drawArrays(gl.TRIANGLES,0,part.count);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
  env.ctx.drawImage(canvas,q.x,q.y,q.w,q.h);status.draws[env.preview?"garage":env.mirror?"mirror":"main"]++;return true;
 }catch(e){status.error=String(e);status.fallbacks++;return false;}
}
root.DrivingAuthoredRenderer={status,draw,projection};
})(globalThis);
