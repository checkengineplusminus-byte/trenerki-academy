/* TRENERKI native WebGL2 vehicle renderer. Shared projection for gameplay, garage and mirrors.
   This prototype has no third-party runtime code or remote asset URLs. */
(function(root){"use strict";
const Mesh=root.DrivingAuthoredMesh;if(!Mesh)return;
const status={state:"idle",draws:{main:0,garage:0,mirror:0},fallbacks:0,error:null};
let gl,canvas,program,uniform={},buffers=new Map(),occupants=new Map(),lost=false;
const cpuModels=new Map(),cpuPeople=new Map(),cpuPlates=new Map(),gpuPlates=new Map();let cpuCanvas=null,cpuCtx=null;const cpuSurfaces=new Map();status.softwareDraws={main:0,garage:0,mirror:0};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rgb=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};

function reflectionSample(origin,ray,probes){
 let nearest=80,result=null;
 for(const b of probes||[]){
  let near=-Infinity,far=Infinity;
  const lo=[b.x,b.y,0],hi=[b.x+b.w,b.y+b.h,b.height];
  for(let i=0;i<3;i++){
   if(Math.abs(ray[i])<1e-5){if(origin[i]<lo[i]||origin[i]>hi[i]){far=-Infinity;break;}continue;}
   const a=(lo[i]-origin[i])/ray[i],c=(hi[i]-origin[i])/ray[i];near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));
  }
  if(far<Math.max(.04,near)||near<=.04||near>=nearest)continue;
  nearest=near;const tint=rgb(b.color),z=origin[2]+ray[2]*near,unit=Math.sin(z*1.96);
  result=tint.map((v,i)=>v*(unit>.72?.60:.82)+(unit>.72?[.08,.14,.18][i]:0));
 }
 return result;
}
function reflectionAt(env,p,n,eye,x,y,a){
 if(!env.materials?.probes?.length)return null;
 const d=[eye[0]-p[0],eye[1]-p[1],eye[2]-p[2]],len=Math.hypot(...d)||1,nn=Math.hypot(...n)||1,N=n.map(v=>v/nn),V=d.map(v=>v/len),dot=V.reduce((s,v,i)=>s+v*N[i],0),r=V.map((v,i)=>2*dot*N[i]-v),c=Math.cos(a),s=Math.sin(a);
 const world=[x+c*p[0]-s*p[1],y+s*p[0]+c*p[1],p[2]],ray=[c*r[0]-s*r[1],s*r[0]+c*r[1],r[2]];
 return reflectionSample(world,ray,env.materials?.probes);
}

const vert=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMaterial;
uniform mat4 uClip;
uniform vec3 uCenter;
uniform vec3 uScale;
uniform vec2 uAngles;
uniform vec4 uDamage;
uniform vec3 uDimensions;
uniform float uDeform;
out float vDeform;
out float vContact;
vec3 deformBody(vec3 p){
 float severity=uDamage.x,nx=uDamage.y,ny=uDamage.z;
 vec2 tangent=vec2(-ny,nx);
 float reach=dot(abs(uDamage.yz),uDimensions.xy)*.5;
 float t=clamp((dot(p.xy,uDamage.yz)/max(.1,reach)-.15)/.85,0.,1.);
 float span=max(.1,dot(abs(tangent),uDimensions.xy)*.5);
 float offset=clamp(uDamage.w,-span,span);
 float spread=min(1.80,.42+span*.69+.39*severity)*(1.-.52*abs(offset)/span);
 float d=min(1.,abs(dot(p.xy,tangent)-offset)/spread);
 t*=1.-.94*d*d*(3.-2.*d);
 vContact=t;
 if(t<=0.)return p;
 float weight=t*t*(3.-2.*t),height=p.z/uDimensions.z;
 float waist=max(0.,1.-abs(height-.39)*2.08),rail=clamp((height-.59)*2.75,0.,1.);
 float crush=severity*clamp(reach*.44,.38,1.32)*weight*(.85+.15*waist-.56*rail);
 float metal=clamp((p.z-.26)/.24,0.,1.);
 float crease=sin(p.x*8.+p.y*13.)+.47*sin(p.x*15.-p.y*7.);
 float hood=max(0.,1.-abs(height-.54)*4.2)*abs(nx);
 float ridge=sin(weight*3.14159265)*(.07+.09*hood)+weight*(crease*.038+hood*severity*.17);
 float fold=metal*severity*ridge*(1.-.82*rail);
 return vec3(p.xy-uDamage.yz*crush,max(.055,p.z+fold-max(0.,severity-.72)*weight*uDimensions.z*.27));
}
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
 vContact=0.;
 if(uDeform>.5&&uDamage.x>0.)p=deformBody(p);
 vDeform=uDeform;vPosition=p;vNormal=normalize((rot*aNormal)/uScale);vMaterial=int(aMaterial+.5);
 gl_Position=uClip*vec4(p,1.);
}`;
const frag=`#version 300 es
precision highp float;
in float vContact;
in vec3 vNormal;
in vec3 vPosition;
flat in int vMaterial;
uniform vec4 uDamage;
uniform vec3 uDimensions;
in float vDeform;
uniform vec3 uColor[21];
uniform float uGloss[21];
uniform vec3 uView;
uniform vec4 uPose;
uniform vec4 uProbeRect[2];
uniform vec2 uProbeHeight;
uniform vec3 uProbeColor[2];
uniform vec3 uPoint[2];
uniform vec2 uPointPower;
uniform vec3 uLight;
uniform float uAmbient;
uniform float uBrake;
uniform float uLights;
uniform float uGlassAlpha;
uniform vec2 uIndicators; // left, right in vehicle-local coordinates
out vec4 outColor;
vec3 facadeReflection(vec3 original,vec3 ray){
 vec3 origin=vec3(uPose.x+uPose.z*vPosition.x-uPose.w*vPosition.y,uPose.y+uPose.w*vPosition.x+uPose.z*vPosition.y,vPosition.z);
 vec3 r=vec3(uPose.z*ray.x-uPose.w*ray.y,uPose.w*ray.x+uPose.z*ray.y,ray.z);
 vec3 result=original;float best=78.;
 for(int i=0;i<2;i++){
  float h=i==0?uProbeHeight.x:uProbeHeight.y;if(h<=0.)continue;
  vec4 b=uProbeRect[i];vec3 safeR=vec3(r.x<0.?-max(abs(r.x),.00001):max(abs(r.x),.00001),r.y<0.?-max(abs(r.y),.00001):max(abs(r.y),.00001),r.z<0.?-max(abs(r.z),.00001):max(abs(r.z),.00001));vec3 inv=1./safeR;
  vec3 a=(vec3(b.xy,0.)-origin)*inv,c=(vec3(b.zw,h)-origin)*inv,lo=min(a,c),hi=max(a,c);
  float start=max(max(lo.x,lo.y),lo.z),end=min(min(hi.x,hi.y),hi.z);
  if(start>.04&&end>=start&&start<best){
   best=start;float z=origin.z+r.z*start,glass=step(.72,sin(z*1.96));
   result=mix(uProbeColor[i]*.82,uProbeColor[i]*.60+vec3(.08,.14,.18),glass);
  }
 }
 return mix(original,result,.72);
}
void main(){
 vec3 n=normalize(vNormal),v=normalize(uView-vPosition);
 vec3 light=normalize(uLight),halfway=normalize(light+v);
 vec3 base=uColor[vMaterial];
 float severity=uDamage.x*vDeform;
 float damageZone=vContact;
 if(severity>.58&&damageZone>.68&&(vMaterial==2||vMaterial==3)&&vPosition.z<.48)discard;
 if(severity>.14&&damageZone>.15){
  vec3 folded=normalize(cross(dFdx(vPosition),dFdy(vPosition)));
  if(dot(folded,n)<0.)folded=-folded;
  n=normalize(mix(n,folded,min(.8,severity)));
 }
 // Soft sky and reflected ground give rounded sheet metal a readable form.
 float ambient=clamp(uAmbient,0.1,1.);
 float diffuse=max(dot(n,light),0.);
 float soft=max(dot(n,normalize(vec3(-.65,.45,.65))),0.);
 float gloss=vMaterial==0?min(.82,uGloss[vMaterial]+.12):uGloss[vMaterial],shine=pow(max(dot(n,halfway),0.),mix(12.,76.,gloss));
 vec3 reflected=reflect(-v,n);
 float fresnel=pow(1.-clamp(abs(dot(v,n)),0.,1.),4.);
 float sky=clamp(.5+.5*reflected.z,0.,1.);
 float horizon=exp(-36.*reflected.z*reflected.z);
 vec3 environment=mix(vec3(.15,.19,.20),vec3(.66,.78,.88),sky);
 if(vMaterial==0||vMaterial==2||vMaterial==3||vMaterial==4)environment=facadeReflection(environment,reflected);
 float ao=mix(.73,1.,smoothstep(.12,.62,vPosition.z));
 float diffuseLight=(.425+.22*max(n.z,0.)+.345*diffuse+.19*soft)*(.55+.45*ambient);
 vec3 color=base*diffuseLight*ao;
 if(vMaterial==1)color=max(color,base*(.55+.12*ambient));
 if(vMaterial==0){
  color=mix(color,environment*(.42+.58*ambient),(.10+.24*fresnel)*gloss);
  color+=vec3(.98,.97,.92)*(shine*.46+horizon*.075)*(.45+.55*ambient);
 }
 if(vMaterial==2||vMaterial==3){
  color=mix(color,environment*(.48+.52*ambient),vMaterial==3?.58:.28);
  color+=vec3(.94,.96,1.)*(shine*.42+horizon*.13);
 }
 if(vMaterial==4){
  float upper=smoothstep(.78,1.42,vPosition.z);
  color=mix(vec3(.085,.14,.17),environment,.30+.35*upper+.22*fresnel)*(.58+.42*ambient);
  color+=vec3(.12,.18,.23)*horizon*.7+vec3(.13,.17,.21)*upper*ambient;
 }
 for(int i=0;i<2;i++){
  float power=i==0?uPointPower.x:uPointPower.y;if(power<=0.)continue;
  vec3 delta=uPoint[i]-vPosition;float d2=dot(delta,delta),d=sqrt(max(.01,d2));
  vec3 L=delta/d,H=normalize(L+v);float fall=power*pow(max(0.,1.-d/32.),2.)/(1.+d2*.018);
  color+=base*vec3(1.,.87,.68)*max(0.,dot(n,L))*fall*.36;
  if(vMaterial==0||vMaterial==4||vMaterial==3)color+=vec3(1.,.89,.71)*pow(max(0.,dot(n,H)),64.)*fall*.55;
 }
 if(vMaterial==5||vMaterial==10)color*=.75;
 if(vMaterial==9)color=max(color,base*(.73+.2*ambient));
 if(vMaterial==7||vMaterial==8)color=max(color,base*(.56+.26*ambient));
 if(vMaterial==7&&uLights>.5)color=max(color,vec3(.53,.055,.035));
 if(vMaterial==7&&uBrake>.5)color=max(color,vec3(.98,.10,.055));
 if(vMaterial==6&&uLights>.5&&vPosition.x>0.)color=max(color,vec3(.95,.91,.77));
 if(vMaterial==8&&(vPosition.y<0.?uIndicators.x:uIndicators.y)>.5)color=vec3(1.,.675,.137);
 if(vMaterial==14||vMaterial>=17)color=max(color,base*(.61+.15*ambient));
 if(vMaterial==0&&severity>.14&&damageZone>.2){
  vec2 tangent=vec2(-uDamage.z,uDamage.y);
  float along=dot(vPosition.xy,tangent)-uDamage.w;
  float streak=sin(142.*vPosition.z+along*4.+sin(19.*along));
  float flakes=fract(sin(dot(floor(vPosition*vec3(65.,76.,97.)),vec3(12.9,78.2,39.6)))*4375.);
  float chipped=smoothstep(1.29,1.72,streak+flakes)*severity*damageZone;
  color=mix(color,vec3(.35,.34,.31),chipped*.82);
 }
 if((vMaterial==6||vMaterial==7||vMaterial==8)&&severity>.44&&damageZone>.45)color=vec3(.07,.08,.08);
 if(vMaterial==4&&severity>.27&&damageZone>.075){
  vec2 tangent=vec2(-uDamage.z,uDamage.y);
  float span=max(.4,dot(abs(tangent),uDimensions.xy));
  vec2 pane=vec2((dot(vPosition.xy,tangent)-clamp(uDamage.w,-.32*span,.32*span))/span,vPosition.z/max(.4,uDimensions.z)-.72);
  float r=length(pane),a=atan(pane.y,pane.x);
  float crack=max(1.-smoothstep(.015,.045,abs(sin(a*7.+r*3.))),1.-smoothstep(.02,.055,abs(sin(r*59.))));
  if(severity>.73&&r<severity*.20&&sin(a*4.)>.3)discard;
  if(r<.15+severity*.25)color=mix(color,vec3(.76,.83,.82),crack*severity*.88);
 }
 float alpha=vMaterial==4?uGlassAlpha:1.;outColor=vec4(clamp(color,0.,1.)*alpha,alpha);
}`;
function setup(){
 if(gl||lost)return !!gl&&!lost;
 try{
  canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
  gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:true});
  if(!gl)throw Error("WebGL2 unavailable");
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;status.state="lost";});
  canvas.addEventListener("webglcontextrestored",()=>{gl=null;lost=false;buffers.clear();occupants.clear();gpuPlates.clear();distantGpuViews.clear();status.state="idle";});
  const shader=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  for(const name of ["uClip","uCenter","uScale","uAngles","uDamage","uDimensions","uDeform","uColor[0]","uGloss[0]","uView","uPose","uProbeRect[0]","uProbeHeight","uProbeColor[0]","uPoint[0]","uPointPower","uLight","uAmbient","uBrake","uLights","uGlassAlpha","uIndicators"])uniform[name]=gl.getUniformLocation(program,name);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
  status.state="ready";return true;
 }catch(e){status.error=String(e);status.state="failed";lost=true;return false;}
}
function visualModel(id){return Mesh.models[id]||(id==="training-car"?{spec:Mesh.trainingSpec,build:Mesh.buildTrainingCar}:null);}
function get(id,lod){
 const key=id+":"+lod;if(buffers.has(key))return buffers.get(key);
 const model=visualModel(id).build(lod);
 const upload=(part,vertices,glass)=>{const buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}return {vao,buffer,count:vertices.length/7,center:part.center,wheel:part.wheel,rigid:part.rigid,glass};};
 const parts=model.parts.flatMap(part=>{if(!model.transparentGlass||part.wheel)return [upload(part,part.vertices,false)];const opaque=[],glass=[];for(let i=0;i<part.vertices.length;i+=21){const dst=part.vertices[i+6]===4?glass:opaque;for(let j=0;j<21;j++)dst.push(part.vertices[i+j]);}return [upload(part,new Float32Array(opaque),false),...(glass.length?[upload(part,new Float32Array(glass),true)]:[])];}).sort((a,b)=>Number(a.glass)-Number(b.glass));gl.bindVertexArray(null);const entry={model,parts};buffers.set(key,entry);return entry;
}

 // Cabin occupants are opaque depth-tested geometry, rendered before the
 // transparent glazing. A stable driver palette is shared across camera views.
 function occupantHash(id){let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
 // Anatomical seated profiles, with bounded mesh variants and distance-based
 // detail. The high version adds facial landmarks, clothing and individual hands.
 function occupantGeometry(S,passenger,variant=0,detail="low"){
  const key=S.id+":"+Number(passenger)+":"+variant+":"+detail;if(cpuPeople.has(key))return cpuPeople.get(key);
  const vertices=[],sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
  const high=detail==="high",N=high?20:10,K=high?12:6;
  function tri(a,b,c,m){const raw=cross(sub(b,a),sub(c,a));if(Math.hypot(...raw)<1e-10)return;const n=norm(raw);for(const v of [a,b,c])vertices.push(...v,...n,m);}
  function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m);}
  function oval(o,r,m,detailN=N,detailK=K){const pt=(i,j)=>{const a=i*Math.PI*2/detailN,b=-Math.PI/2+j*Math.PI/detailK;return [o[0]+r[0]*Math.cos(a)*Math.cos(b),o[1]+r[1]*Math.sin(a)*Math.cos(b),o[2]+r[2]*Math.sin(b)];};
   function smooth(a,b,c){if(Math.hypot(...cross(sub(b,a),sub(c,a)))<1e-10)return;for(const p of [a,b,c])vertices.push(...p,...norm(p.map((v,i)=>(v-o[i])/(r[i]*r[i]))),m);}
   for(let j=0;j<detailK;j++)for(let i=0;i<detailN;i++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);smooth(a,b,c);smooth(a,c,d);}}
  function tube(a,b,r1,r2,m,flat=1){const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u),n=high?12:7,pt=(p,r,i)=>add(p,add(mul(u,r*Math.cos(i*Math.PI*2/n)*flat),mul(v,r*Math.sin(i*Math.PI*2/n))));for(let i=0;i<n;i++)quad(pt(a,r1,i),pt(a,r1,i+1),pt(b,r2,i+1),pt(b,r2,i),m);}
  function contour(rows,mat){const rings=rows.map(([x,y,z,rx,ry])=>Array.from({length:N},(_,i)=>{const t=i*Math.PI*2/N;return [x+rx*Math.cos(t),y+ry*Math.sin(t),z];}));for(let j=0;j<rings.length-1;j++)for(let i=0;i<N;i++){const k=(i+1)%N;quad(rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],typeof mat==="function"?mat(j,Math.cos((i+.5)*Math.PI*2/N)):mat);}for(let i=1;i<N-1;i++){tri(rings[0][0],rings[0][i+1],rings[0][i],typeof mat==="function"?14:mat);tri(rings.at(-1)[0],rings.at(-1)[i],rings.at(-1)[i+1],typeof mat==="function"?15:mat);}}
  const small=S.id==="126p",van=S.id==="zuk"||S.shape==="van",seat=S.seat,x=seat?seat[0]:van?.94:small?-.09:-.05,y=seat?seat[1]:van?.38:small?.30:.37,headZ=seat?seat[3]:van?1.91:S.height-.164,shoulderZ=headZ-.20,hipZ=seat?seat[2]:van?1.15:small?.57:.61;
  function person(side,drive){
   const form=(variant+(drive?0:2))%4,c=side*y,hip=[x,c,hipZ],shoulder=[x+.018,c,shoulderZ],head=[x+.027,c,headZ-(form%2)*.012],hx=head[0],hz=head[2],size=[1,.96,1.035,.99][form],wide=[1,.90,1.06,.97][form];
   oval(hip,[.105,.151,.095],13,high?14:8,6);
   contour([[x,c,hipZ,.095,.13],[x+.008,c,hipZ+.07,.115,.145],[x+.012,c,shoulderZ-.05,.121,.174*wide],[x+.012,c,shoulderZ,.102,.168*wide],[x+.022,c,shoulderZ+.039,.063,.096]],16);
   tube([x+.025,c,shoulderZ+.015],[hx,c,hz-.065],.047,.037,14);
   const rows=[[-.002,-.092,.045,.038],[.013,-.072,.068,.051],[.009,-.036,.083,.071],[.001,.005,.090,.078],[-.006,.046,.088,.075],[-.013,.081,.065,.059],[-.015,.104,.024,.028],[-.015,.109,.004,.005]].map(([dx,dz,rx,ry])=>[hx+dx*size,c,hz+dz*size,rx*size,ry*size*wide]);
   contour(rows,(j,front)=>j>=5||j>=2&&front<-.35||j>=4&&front<.48?15:14);
   for(const sign of [-1,1]){
    oval([hx-.008,c+sign*.077*wide,hz-.018],[.019,.013,.030],14,high?12:8,6);
    if(high)oval([hx-.003,c+sign*.083*wide,hz-.018],[.009,.004,.016],20,8,4);
    const ey=c+sign*.031*wide,ex=hx+.077*size,ez=hz+.021*size;
    oval([ex,ey,ez],[.009,.016,.006],17,high?12:8,4);
    oval([ex+.007,ey,ez],[.004,.006,.005],18,8,4);
    if(high){tube([ex-.002,ey-.017,ez+.012],[ex+.001,ey+.014,ez+.014],.0027,.0024,15);oval([hx+.064*size,c+sign*.043,hz-.012],[.016,.018,.020],14,10,5);}
   }
   oval([hx+.091*size,c,hz-.009],[.019,.015,.022],14,high?12:8,6);
   oval([hx+.096*size,c,hz-.023],[.012,.017,.009],14,8,4);
   if(high){oval([hx+.101*size,c-.008,hz-.025],[.003,.004,.003],20,6,4);oval([hx+.101*size,c+.008,hz-.025],[.003,.004,.003],20,6,4);}
   oval([hx+.071*size,c,hz-.049],[.007,.024,.004],19,high?12:8,4);
   if(form===1||form===3){oval([hx-.052,c,hz+.043],[.041,.078,.062],15,high?14:8,6);if(form===3)oval([hx-.066,c,hz-.058],[.034,.061,.077],15,high?12:8,6);}
   // Open collar, seat belt and bent arms; hands lie on the steering wheel.
   if(high){quad([x+.10,c-.065,shoulderZ+.018],[x+.116,c-.022,shoulderZ-.063],[x+.116,c+.022,shoulderZ-.063],[x+.10,c+.065,shoulderZ+.018],20);
    quad([x+.104,c-.113,shoulderZ+.014],[x+.118,c-.082,shoulderZ+.014],[x+.13,c+.123,hipZ+.055],[x+.13,c+.091,hipZ+.055],5);}
   for(const sign of [-1,1]){
    const sh=[shoulder[0],c+sign*.143*wide,shoulderZ-.012],el=[x+.18,c+sign*.15,shoulderZ-.14],hand=drive?[seat?x+.32:van?1.28:small?.30:.38,c+sign*.12,seat?headZ-.39:van?1.49:small?.96:shoulderZ-.05]:[x+.20,c+sign*.10,hipZ+.08];
    oval(sh,[.060,.057,.072],16,high?12:8,6);tube(sh,el,.051,.041,16);tube(el,hand,.039,.027,16);
    oval(hand,[.039,.027,.021],14,high?12:8,5);
    if(high)for(let k=0;k<4;k++){const dy=(k-1.5)*.010;tube([hand[0]+.018,hand[1]+dy,hand[2]],[hand[0]+.033,hand[1]+dy,hand[2]-.012],.0054,.0045,14);}
    const knee=[x+.28,c+sign*.095,hipZ-.02],foot=[x+.35,c+sign*.095,seat?(S.shape==="bus"?.86:van?.49:.29):van?.53:.28];tube([x,c+sign*.08,hipZ],knee,.073,.053,13);tube(knee,foot,.053,.037,13);
    if(high)oval([foot[0]+.044,foot[1],foot[2]-.006],[.081,.044,.028],5,10,5);
   }
  }
  person(-1,true);if(passenger&&S.shape!=="bus")person(1,false);
  const part={vertices:new Float32Array(vertices),center:[0,0,0],wheel:null,rigid:true};cpuPeople.set(key,part);return part;
 }
 function occupantPart(S,passenger,variant,detail){
  const key=S.id+":"+Number(passenger)+":"+variant+":"+detail;if(occupants.has(key))return occupants.get(key);
  const geom=occupantGeometry(S,passenger,variant,detail),buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,geom.vertices,gl.STATIC_DRAW);
  for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}
  gl.bindVertexArray(null);const part={vao,buffer,count:geom.vertices.length/7,center:geom.center,wheel:null,glass:false,rigid:true};occupants.set(key,part);return part;
 }


function plateKey(S,id){return S.id+":"+Mesh.registrationFor(id);}
function plateGeometry(S,id){
 const key=plateKey(S,id);if(cpuPlates.has(key))return cpuPlates.get(key);
 if(cpuPlates.size>=120)cpuPlates.delete(cpuPlates.keys().next().value);
 const p={...Mesh.registrationPart(S,id),rigid:!!S.trackOnly};cpuPlates.set(key,p);return p;
}
function platePart(S,id){
 const key=plateKey(S,id);if(gpuPlates.has(key))return gpuPlates.get(key);
 if(gpuPlates.size>=120){const first=gpuPlates.keys().next().value,p=gpuPlates.get(first);gl.deleteBuffer(p.buffer);gl.deleteVertexArray(p.vao);gpuPlates.delete(first);}
 const geom=plateGeometry(S,id),buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,geom.vertices,gl.STATIC_DRAW);
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}
 gl.bindVertexArray(null);const part={vao,buffer,count:geom.vertices.length/7,center:geom.center,wheel:null,glass:false,rigid:geom.rigid};gpuPlates.set(key,part);return part;
}

// Exact projective mapping sampled from the simulator camera in world units.
// Orthographic garage and reflected mirror use the same model, with depth testing.
// Compose roll and pitch in vehicle coordinates about the axle plane.
 // Keep the unsprung wheel meshes on their original projection.
function chassisMatrix(M,body){
 if(!body)return M;
 const r=clamp(body.cornerRoll||0,-.09,.09),p=clamp(body.loadPitch||0,-.04,.04);
 if(!r&&!p)return M;
 const cr=Math.cos(r),sr=Math.sin(r),cp=Math.cos(p),sp=Math.sin(p),out=new Float32Array(16);
 for(let i=0;i<4;i++){
  const x=M[i],y=M[4+i],z=M[8+i],up=z*cp-x*sp;
  out[i]=x*cp+z*sp;out[i+4]=y*cr+up*sr;out[i+8]=up*cr-y*sr;
  out[i+12]=M[i+12]+.38*(z-out[i+8]);
 }
 return out;
}
function projection(env,x,y,a,L,W,H,actor){
 if(![x,y,a,L,W,H].every(Number.isFinite)||Math.min(L,W,H)<=0)return null;
 const ca=Math.cos(a),sa=Math.sin(a),world=q=>[x+q[0]*ca-q[1]*sa,y+q[0]*sa+q[1]*ca,q[2]+(actor?.towZ||0)+q[0]*Math.sin(actor?.towPitch||0)],p=q=>env.P(...world(q));
 const ortho=!!env.preview,depth=q=>ortho?1:env.camera.viewDepth?env.camera.viewDepth(...world(q)):1/Math.max(.0001,env.camera.scaleAt(...world(q)));
 const viewWidth=env.camera.width||env.ctx.canvas.width,viewHeight=env.camera.height||env.ctx.canvas.height;
 if(![viewWidth,viewHeight].every(v=>Number.isFinite(v)&&v>0))return null;
 // Include tyres, mirror housings, lamps and roof accessories in one bound.
 const corners=[];for(const u of [-L/2-.15,L/2+.15])for(const v of [-W/2-.15,W/2+.15])for(const z of [-.06,H+.18])corners.push([u,v,z]);
 const ds=corners.map(depth),near=ortho?0:env.camera.viewDepth?(env.camera.near||.35):.0001;
 if(ds.some(d=>!Number.isFinite(d))||!ortho&&Math.max(...ds)<=near+.00001)return null;
 // Clip the complete bounding box at the physical near plane, rather than
 // projecting a centre or a corner behind the camera with a clamped divisor.
 const clipped=[],plane=near+.00001;
 for(let i=0;i<corners.length;i++){
  if(ortho||ds[i]>=plane)clipped.push(corners[i]);
  if(ortho)continue;
  for(const bit of [1,2,4]){const j=i^bit;if(j<=i||(ds[i]>=plane)===(ds[j]>=plane))continue;
   const t=(plane-ds[i])/(ds[j]-ds[i]);clipped.push(corners[i].map((v,k)=>v+(corners[j][k]-v)*t));}
 }
 const ps=clipped.map(p).filter(q=>q&&q.every(Number.isFinite));if(!ps.length)return null;
 const minX=Math.min(...ps.map(q=>q[0])),maxX=Math.max(...ps.map(q=>q[0])),minY=Math.min(...ps.map(q=>q[1])),maxY=Math.max(...ps.map(q=>q[1]));
 let x0=Math.max(0,Math.floor(minX)-3),y0=Math.max(0,Math.floor(minY)-3),x1=Math.min(viewWidth,Math.ceil(maxX)+3),y1=Math.min(viewHeight,Math.ceil(maxY)+3),w=x1-x0,h=y1-y0;
 if(w<2||h<2)return null;
 // Keep the full projection even as a vehicle crosses the screen edge.
 // Reuse is only permitted if all eight corners clear the near plane.
 const span=Math.max(maxX-minX,maxY-minY)+6;
 const tracked=env.pressure===2&&actor?.site===undefined&&actor?.id!=null&&!actor?.damage&&!actor?.crashed&&!actor?.recoveryBody;
 const complete=(actor?.site!==undefined||tracked)&&!ortho&&Math.min(...ds)>plane&&
  span<=768&&span*(env.dpr||1)<=(tracked?240:204);
 if(complete){x0=minX-3;y0=minY-3;w=maxX-minX+6;h=maxY-minY+6;}
 const yaw=env.yaw||0,tilt=env.camera.tilt??.35,od=q=>q[0]*Math.cos(yaw-a)+q[1]*Math.sin(yaw-a)-q[2]*tilt;
 const min=ortho?Math.min(...corners.map(od))-.2:near,max=ortho?Math.max(...corners.map(od))+.2:Math.max(near+.1,Math.max(...ds)*1.25);
 const clip=q=>{const xy=p(q),d=depth(q);if(!xy||!xy.every(Number.isFinite)||!Number.isFinite(d)||!ortho&&d<near)throw Error("Camera sample outside frustum");
  return [(2*(xy[0]-x0)/w-1)*d,(1-2*(xy[1]-y0)/h)*d,ortho?2*(od(q)-min)/(max-min)-1:((max+min)*d-2*max*min)/(max-min),d];};
 // The homogeneous transform is affine before perspective division. Derive
 // it from a point IN FRONT of the near plane, then recover its translation.
 // Sampling the centre behind the camera used to warp or erase half a car.
 const anchor=ortho?[0,0,0]:corners[ds.indexOf(Math.max(...ds))],step=Math.min(.04,Math.max(.000001,(depth(anchor)-near)*.2));
 let o,axes;try{o=clip(anchor);axes=[0,1,2].map(i=>{const q=anchor.slice();q[i]+=step;return clip(q);});}catch{return null;}
 const m=new Float32Array(16);for(let row=0;row<4;row++){let offset=o[row];for(let col=0;col<3;col++){const v=(axes[col][row]-o[row])/step;m[col*4+row]=v;offset-=v*anchor[col];}m[12+row]=offset;}
 if(!m.every(Number.isFinite))return null;
 return {matrix:m,x:x0,y:y0,w,h,complete};
}

// Software depth-buffer renderer: EXACT same authored triangles, independent of
// WebGL or GPU support. The old generic box fallback is never used merely
// because the browser lacks WebGL. Small raster size bounds mobile CPU work.
// Bound angles before sending them to GPU float32 trig; use travelled distance
// instead of multiplying epoch seconds by speed whenever possible.
function wheelRoll(env,S,player,actor){
 const R=S.tireRadius,tau=Math.PI*2;
 if(!(Number.isFinite(R)&&R>0))return 0;
 let distance=player?env.g?.dist:actor?.progress;
 if(!Number.isFinite(distance)&&!player&&Number.isFinite(actor?.d))distance=Math.abs(actor.d); // lane distance grows along both directed lanes
 if(!Number.isFinite(distance)){
  const speed=Number.isFinite(actor?.v)?actor.v:0,t=env.visualT;
  distance=Number.isFinite(t)&&speed!==0?(t%(tau*R/Math.abs(speed)))*speed:0;
 }
 return (distance/R)%tau;
}
const softwareSprites=new Map();
function materialStamp(env,q){
 const m=env.materials,stamp=(Math.max(q.w,q.h)>100?m?.sampleStamp:m?.stamp)||m?.stamp||"";
 return env.sunVector?stamp+":"+Math.round(env.sunVector[0]*20)+":"+Math.round(env.sunVector[1]*20):stamp;
}
function localSun(light,a){
 if(!light||![light.hour,light.sunrise,light.sunset].every(Number.isFinite))return null;
 const phase=Math.PI*(light.hour-light.sunrise)/Math.max(.1,light.sunset-light.sunrise);
 const horizontal=1.65-1.05*Math.max(0,Math.sin(phase)),length=Math.sqrt(1+horizontal*horizontal);
 const power=.26+.74*light.level;
 return [Math.cos(phase-a)*horizontal/length*power,Math.sin(phase-a)*horizontal/length*power,1/length];
}
function softwareSpriteKey(env,q,m,L,W,H,color,player,actor){
 if(player||env.preview||actor?.damage||actor?.recoveryBody||actor?.towZ||actor?.towPitch||actor?.fallRoll)return null;
 const parked=actor?.site!==undefined,extent=Math.max(q.w,q.h),vw=env.camera.width||env.ctx.canvas?.width,vh=env.camera.height||env.ctx.canvas?.height;
 if(extent>(parked?150:64)||!Number.isFinite(vw)||!Number.isFinite(vh)||q.x<4||q.y<4||q.x+q.w>vw-4||q.y+q.h>vh-4)return null;
 const d=q.matrix[15];if(!Number.isFinite(d)||d<=0)return null;
 return JSON.stringify([materialStamp(env,q),m.id,actor?.id??"",color,L,W,H,Math.round(q.w/4),Math.round(q.h/4),Array.from(q.matrix,v=>Math.round(v/d*45)),Math.round((env.ambient??1)*20),env.sunlight?.level<.65,env.weather?.rain>.05,!!actor?.braking,env.indicators||[0,0],parked,!!env.mirror]);
}
// Screen rounding makes a projected matrix change on every pixel boundary.
// For small vehicles, identify the angle and elevation from the camera in
// vehicle space instead. The original screen rectangle is still updated on
// every frame. A steering, light, colour or occupancy change invalidates it.
// Compare all eight projected corners against the last rendered view in
// backing pixels. The screen rectangle and depth order are updated every
// frame. Movement across a pixel or a quantisation boundary is not a new
// view. Never reuse an image clipped by the near plane.
const parkedViews=new Map();
let parkedSerial=0;
function sameParkedView(prev,q,L,W,H,ratio,tolerance){
 if(prev.w<q.w*.68||prev.h<q.h*.68||prev.w>q.w*1.5||prev.h>q.h*1.5)return false;
 const A=prev.matrix,B=q.matrix,sx=q.w*ratio*.5,sy=q.h*ratio*.5;
 for(let i=0;i<8;i++){
  const x=(i&1?.5:-.5)*L,y=(i&2?.5:-.5)*W,z=i&4?H:0;
  const a=A[3]*x+A[7]*y+A[11]*z+A[15],b=B[3]*x+B[7]*y+B[11]*z+B[15];
  if(!(a>0&&b>0))return false;
  const dx=(A[0]*x+A[4]*y+A[8]*z+A[12])/a-(B[0]*x+B[4]*y+B[8]*z+B[12])/b;
  const dy=(A[1]*x+A[5]*y+A[9]*z+A[13])/a-(B[1]*x+B[5]*y+B[9]*z+B[13])/b;
  if(Math.abs(dx*sx)>tolerance||Math.abs(dy*sy)>tolerance)return false;
 }
 return true;
}
function groundAnchorShift(prev,q,L,W){
 const A=prev.matrix,B=q.matrix;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(let i=0;i<4;i++){
  const x=(i&1?.31:-.31)*L,y=(i&2?.42:-.42)*W;
  const a=A[3]*x+A[7]*y+A[15],b=B[3]*x+B[7]*y+B[15];
  const dx=((B[0]*x+B[4]*y+B[12])/b-(A[0]*x+A[4]*y+A[12])/a)*q.w*.5;
  const dy=((A[1]*x+A[5]*y+A[13])/a-(B[1]*x+B[5]*y+B[13])/b)*q.h*.5;
  left=Math.min(left,dx);right=Math.max(right,dx);top=Math.min(top,dy);bottom=Math.max(bottom,dy);
 }
 return {dx:(left+right)/2,dy:(top+bottom)/2,error:Math.max(right-left,bottom-top)/2};
}
function parkedViewKey(env,q,m,L,W,H,color,actor,moving=false){
 const id=JSON.stringify([materialStamp(env,q),actor.id,m.id,color,L,W,H,env.mirrorSide||0,!!env.mirror,env.quality,
  Math.round((env.ambient??1)*32),env.sunlight?.level<.65,env.weather?.rain>.05,
  !!actor.braking,env.indicators,actor.steering||0,actor.site!==undefined,moving,
  Math.max(q.w,q.h)*(env.dpr||1)>112]);
 const old=parkedViews.get(id),ratio=env.dpr||1;
 // Register cached pixels on the current ground plane. Fitting an old
 // silhouette to a new screen box used to lift the wheels by several pixels.
 if(old&&sameParkedView(old.q,q,L,W,H,ratio,moving?1.25:1.35)){
  if(!moving){
   const shift=groundAnchorShift(old.q,q,L,W);
   if(shift.error*ratio<=.47){
    q.anchorX=shift.dx;q.anchorY=shift.dy;
    return old.key;
   }
  }else return old.key;
 }
 const key="park-"+(++parkedSerial);
 if(parkedViews.size>=128)parkedViews.delete(parkedViews.keys().next().value);
 parkedViews.set(id,{key,q});return key;
}
function motionViewKey(env,q,x,y,a,m,L,W,H,color,player,actor){
 if(!env.pressure&&actor?.site===undefined||!actor||player||env.preview||actor.crashed||actor.loaded||actor.damage||
    actor.onRecoveryBed||actor.recoveryBody||actor.towZ||actor.towPitch||actor.fallRoll)return null;
 if(q.complete&&actor.id!=null&&(!actor.v||env.pressure===2)){
  return parkedViewKey(env,q,m,L,W,H,color,actor,actor.site===undefined);
 }
 const parked=actor.site!==undefined,extent=Math.max(q.w,q.h),c=env.camera,eye=c?.eye;
 if(extent>(parked?150:70)||!eye||!Number.isFinite(eye.z)||q.x<4||q.y<4||q.x+q.w>c.width-4||q.y+q.h>c.height-4)return null;
 const dx=eye.x-x,dy=eye.y-y,yaw=env.yaw-a,view=Math.atan2(dy,dx)-a;
 if(![dx,dy,yaw,view,c.tilt].every(Number.isFinite))return null;
 const steps=extent>85?48:extent>45?24:12,bin=t=>Math.round(Math.atan2(Math.sin(t),Math.cos(t))*steps);
 return JSON.stringify([materialStamp(env,q),"drive",m.id,actor.id,color,L,W,H,parked,!!env.mirror,env.quality,extent>45,extent>95,extent>115,extent>125,
   bin(yaw),bin(view),bin(Math.atan2(eye.z,Math.hypot(dx,dy))),Math.round(c.tilt*100),
   Math.round(q.w/12),Math.round(q.h/12),Math.round((env.ambient??1)*32),env.sunlight?.level<.65,
   env.weather?.rain>.05,!!actor.braking,env.indicators||[0,0],Math.round((actor.steering||0)*12)]);
}
// Settled wrecks need no new raster until their camera, light or damage changes.
// Keep this separate from traffic reuse so a moving damaged car stays live.
const wreckViews=new Map();let wreckSerial=0;
function wreckViewKey(env,q,m,L,W,H,color,player,actor){
 const d=actor?.damage||(player?env.g?.damage:null),speed=player?env.g?.v:actor?.v;
 if(!d||env.preview||Math.abs(speed||0)>.03||actor?.recoveryBody||actor?.loaded||actor?.onRecoveryBed||actor?.towZ||actor?.towPitch||actor?.fallRoll||
    Number.isFinite(d.at)&&(env.visualT??env.g?.worldT??0)-d.at<1.6)return null;
 const c=env.camera;if(q.x<3||q.y<3||q.x+q.w>c.width-3||q.y+q.h>c.height-3)return null;
 const extent=Math.max(q.w,q.h),id=JSON.stringify([materialStamp(env,q),player?'player':actor?.id,m.id,color,L,W,H,env.mirrorSide||0,!!env.mirror,env.quality,env.pressure,
  d.severity,d.angle,d.lever,d.side,d.at,actor?.crashed,actor?.site,env.g?.visualSteering??env.g?.steering,actor?.steering,env.indicators,
  !!(player?env.g?.braking:actor?.braking),Math.round((env.ambient??1)*32),env.sunlight?.level<.65,env.weather?.rain>.05,
  extent>45,extent>115,extent>125,extent>190]);
 const old=wreckViews.get(id);
 if(old&&sameParkedView(old.q,q,L,W,H,env.dpr||1,.3))return old.key;
 const key='wreck-'+(++wreckSerial);if(wreckViews.size>=64)wreckViews.delete(wreckViews.keys().next().value);
 wreckViews.set(id,{q,key});return key;
}

// The authored meshes are triangle lists. Index identical position/normal
// tuples once per part. Lighting stays separate across sharp edges and
// transformations are recomputed for every new camera and wheel pose.
const vertexTables=new WeakMap();
function vertexTable(V){
 let entry=vertexTables.get(V);
 if(entry)return entry;
 const count=V.length/7,index=new Uint32Array(count),bits=new Uint32Array(V.buffer,V.byteOffset,V.length);
 let cap=16;while(cap<count*2)cap*=2;
 const slots=new Uint32Array(cap);let used=0;
 for(let i=0;i<count;i++){
  const k=i*7;
  let h=0;for(let j=0;j<6;j++)h=Math.imul(h^bits[k+j],16777619);
  let s=(h^(h>>>16))&(cap-1);
  while(slots[s]){
   const other=slots[s]-1,t=other*7;
   if(bits[k]===bits[t]&&bits[k+1]===bits[t+1]&&bits[k+2]===bits[t+2]&&bits[k+3]===bits[t+3]&&bits[k+4]===bits[t+4]&&bits[k+5]===bits[t+5]&&((V[k+6]===0)===(V[t+6]===0)))break;
   s=(s+1)&(cap-1);
  }
  if(slots[s])index[i]=index[slots[s]-1];else{slots[s]=i+1;index[i]=used++;}
 }
 // Normals and colours split many vertices sharing the exact same body
 // position. Only the second index can be used for geometric visibility.
 slots.fill(0);
 const positions=new Uint32Array(count),first=new Uint32Array(used);
 let unique=0;
 for(let i=0;i<count;i++){
  const k=i*7;
  const h=Math.imul(Math.imul(bits[k],16777619)^bits[k+1],16777619)^bits[k+2];
  let s=(h^(h>>>16))&(cap-1);
  while(slots[s]){
   const t=(slots[s]-1)*7;
   if(bits[k]===bits[t]&&bits[k+1]===bits[t+1]&&bits[k+2]===bits[t+2])break;
   s=(s+1)&(cap-1);
  }
  if(slots[s])positions[i]=positions[slots[s]-1];
  else{slots[s]=i+1;first[unique]=k;positions[i]=unique++;}
 }
 entry={index,used,positions,first:first.slice(0,unique)};vertexTables.set(V,entry);return entry;
}
// One synchronous CPU draw uses this scratch space at a time. No vehicle,
// plate, occupant or previous pose is retained between projection passes.
let projectedBody=new Float64Array(0);
function projectBody(V,table,center,scale,M,C,D,cr,sr,w,h,near){
 const first=table.first;
 if(projectedBody.length<first.length*9)projectedBody=new Float64Array(first.length*9);
 const data=projectedBody;
 for(let j=0,t=0;j<first.length;j++,t+=9){
  const k=first[j],X=V[k]*cr+V[k+2]*sr,Y=V[k+1],Z=V[k+2]*cr-V[k]*sr;
  const x=(X*C-Y*D+center[0])*scale[0],y=(X*D+Y*C+center[1])*scale[1],z=(Z+center[2])*scale[2];
  data[t]=x;data[t+1]=y;data[t+2]=z;
  const u=M[0]*x+M[4]*y+M[8]*z+M[12],v=M[1]*x+M[5]*y+M[9]*z+M[13],
   depth=M[2]*x+M[6]*y+M[10]*z+M[14],d=M[3]*x+M[7]*y+M[11]*z+M[15];
  data[t+3]=u;data[t+4]=v;data[t+5]=depth;data[t+6]=d;
  // Triangles crossing the near plane must still be clipped in 4D.
  data[t+7]=d<=near||depth< -d?NaN:(u/d+1)*w*.5;
  data[t+8]=(1-v/d)*h*.5;
 }
 return data;
}
function triangleMayCover(data,a,b,c,w,h){
 const x0=data[a+7],x1=data[b+7],x2=data[c+7];
 if(!Number.isFinite(x0+x1+x2))return true;
 const y0=data[a+8],y1=data[b+8],y2=data[c+8];
 if(Math.abs((x1-x0)*(y2-y0)-(y1-y0)*(x2-x0))<.015)return false;
 // Sample locations are at pixel centres. Two barycentrics can both
 // reach -0.0001, so conservatively expand each axis by 0.0002 of its span.
 const l=Math.min(x0,x1,x2),r=Math.max(x0,x1,x2),u=(r-l)*.00021+.00001;
 if(r+u<.5||l-u>w-.5||Math.ceil(l-.5-u)>Math.floor(r-.5+u))return false;
 const t=Math.min(y0,y1,y2),bott=Math.max(y0,y1,y2),v=(bott-t)*.00021+.00001;
 return !(bott+v<.5||t-v>h-.5||Math.ceil(t-.5-v)>Math.floor(bott-.5+v));
}
function softwareDraw(env,q,x,y,a,m,L,W,H,color,player,actor){
 try{
  const extent=Math.max(q.w,q.h),backing=env.pressure===2&&!player&&!env.preview?Math.min(extent,extent*(env.dpr||1)):extent;
  const detail=(env.preview&&extent>=120||!env.pressure&&env.quality>0&&player&&extent>190)?"high":!env.mirror&&(player||backing>125)?"low":"traffic",key=m.id+":"+detail;
  const spriteKey=wreckViewKey(env,q,m,L,W,H,color,player,actor)||motionViewKey(env,q,x,y,a,m,L,W,H,color,player,actor)||softwareSpriteKey(env,q,m,L,W,H,color,player,actor),cached=spriteKey&&softwareSprites.get(spriteKey);
  if(cached){softwareSprites.delete(spriteKey);softwareSprites.set(spriteKey,cached);env.ctx.drawImage(cached,0,0,cached.width,cached.height,q.x+(q.anchorX||0),q.y+(q.anchorY||0),q.w,q.h);const site=env.mirror?"mirror":"main";status.draws[site]++;status.softwareDraws[site]++;return true;}
  if(!cpuModels.has(key))cpuModels.set(key,visualModel(m.id).build(detail));
  const model=cpuModels.get(key),S=model.spec,ratio=Math.min(player?2:1.35,Math.max(.4,backing/extent*(player?Math.max(1.35,env.dpr||1):1.35)),(env.mirror?96:env.preview||player?512:extent>120?224:144)/extent);
  const w=Math.max(2,Math.round(q.w*ratio)),h=Math.max(2,Math.round(q.h*ratio));
  if(!cpuCanvas){cpuCanvas=document.createElement("canvas");cpuCanvas.width=512;cpuCanvas.height=512;cpuCtx=cpuCanvas.getContext("2d",{alpha:true});}
  if(!cpuCtx||typeof cpuCtx.createImageData!=="function")return false;
  // Reuse a small pool of CPU raster buffers. Never resize a canvas per car.
  const surfaceKey=w+":"+h;let surface=cpuSurfaces.get(surfaceKey);
  if(!surface){if(cpuSurfaces.size>=12)cpuSurfaces.delete(cpuSurfaces.keys().next().value);surface={img:cpuCtx.createImageData(w,h),zbuf:new Float32Array(w*h)};cpuSurfaces.set(surfaceKey,surface);}
  const {img,zbuf}=surface;if(!img?.data)return false;const px=img.data;px.fill(0);zbuf.fill(Infinity);
  const person=occupantHash(actor?.id??(player?"player":m.id)),colors=Mesh.materials.map(([k,hex])=>rgb(k==="paint"&&/^#[0-9a-f]{6}$/i.test(color||"")?color:hex));
  colors.push(rgb(["#d2a181","#be8c6e","#e0b49a","#a97c60"][person%4]),rgb(["#47382c","#696059","#886543","#302f2a"][(person>>>4)%4]),rgb(["#777961","#806147","#4a5c75","#75464a","#a29886"][(person>>>8)%5]),rgb("#ded9d1"),rgb(["#494235","#324c59","#575d43","#292a29"][(person>>>10)%4]),rgb("#986359"),rgb(["#a97c60","#94674e","#b18b71","#805c45"][person%4]));
  const parked=!player&&actor?.site!==undefined,lightOn=!parked&&!env.preview&&(env.sunlight?.level<.65||env.weather?.rain>.05),brake=!parked&&(player?!!env.g?.braking:!!actor?.braking),amb=clamp(env.ambient??1,.1,1);
  const scale=[L/S.length,W/S.width,H/S.height],M=q.matrix,near=1e-5,steering=clamp(player?(env.g?.visualSteering??env.g?.steering??0):actor?.steering||0,-1,1),lim=Mesh.steeringFor(S),roll=wheelRoll(env,S,player,actor);
  const damage=actor?.damage||(player?env.g?.damage:null),glass=[],occupied=!env.preview&&!(player&&env.g?.playerAvatar?.outside)&&(player||actor?.site===undefined&&!actor?.crashed&&!actor?.onRecoveryBed&&!actor?.recoveryBody&&!actor?.loaded);
  const id=actor?.id??(player?"player":m.id),parts=[...model.parts];if(occupied&&model.transparentGlass)parts.push(occupantGeometry(S,person%3!==0,(person>>>12)%4,(!env.mirror&&!env.pressure&&(player||backing>115))?"high":"low"));if(Math.max(q.w,q.h)>45)parts.push(plateGeometry(S,S.trackOnly?"line:"+(actor?.name||"1"):id));
  const sprung=q.sprung||M;
  function clipCoord(x,y,z,M){return [M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14],M[3]*x+M[7]*y+M[11]*z+M[15]];}
  function cut(poly,plane){
   const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=plane(a),db=plane(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const k=da/(da-db);out.push(a.map((v,i)=>v+(b[i]-v)*k));}}return out;
  }
  function raster(a,b,c,co,alpha,paintColor){
   const clipMin=near*(1-1e-6);
   if(a[3]<clipMin||b[3]<clipMin||c[3]<clipMin)return;
   // Project without allocating three new screen vectors per triangle.
   const x0=(a[0]/a[3]+1)*w*.5,y0=(1-a[1]/a[3])*h*.5,z0=a[2]/a[3],
    x1=(b[0]/b[3]+1)*w*.5,y1=(1-b[1]/b[3])*h*.5,z1=b[2]/b[3],
    x2=(c[0]/c[3]+1)*w*.5,y2=(1-c[1]/c[3])*h*.5,z2=c[2]/c[3];
   const dx1=x1-x0,dy1=y1-y0,dx2=x2-x0,dy2=y2-y0,area=dx1*dy2-dy1*dx2;
   if(Math.abs(area)<.015||!Number.isFinite(area+z0+z1+z2))return;
   if(paintColor&&!Number.isFinite(a[4]+a[5]+b[4]+b[5]+c[4]+c[5]))return;
   const minx=Math.max(0,Math.floor(Math.min(x0,x1,x2))),maxx=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2))),
    miny=Math.max(0,Math.floor(Math.min(y0,y1,y2))),maxy=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)));
   for(let y=miny;y<=maxy;y++){
    const Y=y+.5-y0,row1=Y*dx2,row2=dx1*Y;
    for(let x=minx;x<=maxx;x++){
    const X=x+.5-x0,bary1=(X*dy2-row1)/area;
    if(bary1<-.0001)continue;
    const bary2=(row2-dy1*X)/area;
    if(bary2<-.0001||bary1+bary2>1.0001)continue;
    const z=z0+bary1*(z1-z0)+bary2*(z2-z0),idx=y*w+x;if(z>zbuf[idx]+1e-5)continue;
    const i=idx*4;if(paintColor){const b0=1-bary1-bary2,wa=b0/a[3],wb=bary1/b[3],wc=bary2/c[3],sum=wa+wb+wc,k=(wa*a[4]+wb*b[4]+wc*c[4])/sum,shine=(wa*a[5]+wb*b[5]+wc*c[5])/sum;px[i]=Math.round(clamp(paintColor[0]*k+shine,0,1)*255);px[i+1]=Math.round(clamp(paintColor[1]*k+shine*.985,0,1)*255);px[i+2]=Math.round(clamp(paintColor[2]*k+shine*.95,0,1)*255);px[i+3]=255;}else if(alpha<1&&px[i+3]){for(let k=0;k<3;k++)px[i+k]=co[k]*alpha+px[i+k]*(1-alpha);px[i+3]=255;}else{px[i]=co[0];px[i+1]=co[1];px[i+2]=co[2];px[i+3]=255;}
    if(alpha===1)zbuf[idx]=z;
    }
   }
  }
  function drawTriangle(v,co,alpha,paintColor){let p=v;if(p.some(v=>v[3]<=near||v[2]<-v[3])){p=cut(p,v=>v[3]-near);p=cut(p,v=>v[2]+v[3]);}for(let i=1;i<p.length-1;i++)raster(p[0],p[i],p[i+1],co,alpha,paintColor);}
  // Interpolate the authored smooth normals in the software path. The
  // previous flat triangle lighting made an otherwise curved car faceted.
  const eye=env.camera.eye||{},ca=Math.cos(a),sa=Math.sin(a),vx=(eye.x??(x-12*Math.cos(env.yaw||0)))-x,vy=(eye.y??(y-12*Math.sin(env.yaw||0)))-y,eyeLocal=[vx*ca+vy*sa,-vx*sa+vy*ca,eye.z||6];
  function paintLighting(n,p){
   const len=Math.hypot(...n)||1,nx=n[0]/len,ny=n[1]/len,nz=n[2]/len,dx=eyeLocal[0]-p[0],dy=eyeLocal[1]-p[1],dz=eyeLocal[2]-p[2],vl=Math.hypot(dx,dy,dz)||1;
   const [lx,ly,lz]=env.sunVector||[.563,-.402,.724],diff=Math.max(0,nx*lx+ny*ly+nz*lz),soft=Math.max(0,-.61*nx+.42*ny+.61*nz);
   const hx=lx+dx/vl,hy=ly+dy/vl,hz=lz+dz/vl,hl=Math.hypot(hx,hy,hz)||1,spec=Math.pow(Math.max(0,(nx*hx+ny*hy+nz*hz)/hl),34),ao=.76+.24*clamp((p[2]-.12)/.50,0,1);
   let glow=0;for(const l of env.materials?.lights||[]){const dx=l.x-x,dy=l.y-y,d=Math.hypot(dx*ca+dy*sa-p[0],-dx*sa+dy*ca-p[1],l.z-p[2]);glow+=l.power*Math.max(0,1-d/32)**2/(1+d*d*.018);}
   const reflected=env.pressure===2?null:reflectionAt(env,p,n,eyeLocal,x,y,a),fresnel=Math.pow(1-Math.abs((dx*nx+dy*ny+dz*nz)/vl),4);
   const signal=reflected?(reflected[0]*.30+reflected[1]*.45+reflected[2]*.25)*(.025+.05*fresnel):0;
   return [(.425+.22*Math.max(0,nz)+.345*diff+.19*soft)*(.55+.45*amb)*ao*(1+glow*.22),spec*.27*(.45+.55*amb)+signal];
  }
  for(const part of parts){
   const toe=part.wheel&&damage?.severity>.36?Mesh.wheelToe(part.center.map((v,i)=>v*scale[i]),L,W,damage):0;
   const V=part.vertices,angle=toe+(part.wheel?.front?steering*(part.wheel.side*Math.sign(steering)>0?lim.innerAngle:lim.outerAngle):0),spin=part.wheel?roll:0,C=Math.cos(angle),D=Math.sin(angle),cr=Math.cos(spin),sr=Math.sin(spin);
   const transform=(x,y,z)=>{const X=x*cr+z*sr,Z=z*cr-x*sr;return [X*C-y*D,X*D+y*C,Z];};
   const wheelCenter=part.center.map((v,i)=>v*scale[i]);
   const displaced=part.wheel&&damage?.severity?Mesh.deformWheel(wheelCenter,L,W,H,damage):wheelCenter;
   const wheelShift=displaced.map((v,i)=>v-wheelCenter[i]);
   const table=vertexTable(V),projected=new Array(table.used);
   const indices=table.positions;
   const points=damage?.severity?null:projectBody(V,table,part.center,scale,part.wheel?M:sprung,C,D,cr,sr,w,h,near);
   for(let i=0,tri=0;i<V.length;i+=21,tri+=3){
    if(points&&!triangleMayCover(points,indices[tri]*9,indices[tri+1]*9,indices[tri+2]*9,w,h))continue;
    // Paint uses perspective-correct, per-vertex lighting. Computing
    // flat face colour too would repeat the same lamp work needlessly.
    const mat=V[i+6],c=colors[mat]||colors[0];
    let flat=null;
    if(mat!==0){
     const norm=transform((V[i+3]+V[i+10]+V[i+17])/3,(V[i+4]+V[i+11]+V[i+18])/3,(V[i+5]+V[i+12]+V[i+19])/3),light=.52+.32*Math.max(0,norm[2])+.25*Math.max(0,norm[0]*.57-norm[1]*.36+norm[2]*.73),factor=light*(.58+.42*amb);
     let co=c.map(v=>Math.round(clamp(v*(mat===1?Math.max(factor,.55+.12*amb):factor),0,1)*255));
     if(mat===4){
      const sky=clamp(((V[i+2]+V[i+9]+V[i+16])/3+part.center[2])/Math.max(.4,S.height),0,1);
      co=[39+sky*31,62+sky*39,73+sky*42].map(v=>Math.round(v*(.6+.4*amb)));
     }
     if(mat===4&&env.materials?.probes?.length){
      const p=[(V[i]+V[i+7]+V[i+14])/3+part.center[0],(V[i+1]+V[i+8]+V[i+15])/3+part.center[1],(V[i+2]+V[i+9]+V[i+16])/3+part.center[2]].map((v,i)=>v*scale[i]);
      const hit=reflectionAt(env,p,norm,eyeLocal,x,y,a);if(hit)co=co.map((v,j)=>Math.round(v*.68+hit[j]*255*.32*(.58+.42*amb)));
     }
     if(mat===9||mat===7||mat===8)co=c.map((v,k)=>Math.max(co[k],Math.round(v*255*(mat===9?.73+.2*amb:.56+.26*amb))));
     if(mat===7&&lightOn)co=co.map((v,i)=>Math.max(v,[136,15,10][i]));
     if(mat===7&&brake)co=co.map((v,i)=>Math.max(v,[245,25,15][i]));
     if(mat===6&&lightOn&&V[i]>0)co=co.map((v,i)=>Math.max(v,[240,227,195][i]));
     if(mat===8&&env.indicators?.[(V[i+1]+V[i+8]+V[i+15])<0?0:1])co=[255,172,35];
     if(mat===14||mat>=17)co=c.map((v,k)=>Math.max(co[k],Math.round(v*(.68+.13*amb)*255)));
     if(env.materials?.lights?.length){
      const px=(V[i]+V[i+7]+V[i+14])/3+part.center[0],py=(V[i+1]+V[i+8]+V[i+15])/3+part.center[1];
      let glow=0;for(const l of env.materials.lights){const dx=l.x-x,dy=l.y-y,d=Math.hypot(dx*ca+dy*sa-px,-dx*sa+dy*ca-py,l.z-H*.5);glow+=l.power*Math.max(0,1-d/32)**2/(1+d*d*.018);}
      co=co.map((v,j)=>Math.min(255,Math.round(v*(1+glow*.22)+glow*[9,7,4][j])));
     }
     flat=co;
    }
    let co=flat,scraped=false,zone=0;
    if(damage?.severity&&!part.wheel&&!part.rigid){
     const center=[(V[i]+V[i+7]+V[i+14])/3+part.center[0],(V[i+1]+V[i+8]+V[i+15])/3+part.center[1],(V[i+2]+V[i+9]+V[i+16])/3+part.center[2]].map((p,j)=>p*scale[j]);
     zone=Mesh.damageWeight(center,L,W,damage.angle||0,damage.lever,damage.severity);
    if(damage?.severity>.58&&zone>.68&&(mat===2||mat===3)&&center[2]<.48)continue;
    if(mat===0&&zone>.2&&damage?.severity>.14&&Math.sin(center[0]*61+center[1]*43+center[2]*83)>.8)scraped=true;
    if(mat===4&&damage?.severity>.27&&zone>.075){
     const nx=Math.cos(damage.angle||0),ny=Math.sin(damage.angle||0),span=Math.max(.4,Math.abs(ny)*L+Math.abs(nx)*W);
     const py=(-center[0]*ny+center[1]*nx-clamp(damage.lever||0,-.32*span,.32*span))/span,pz=center[2]/Math.max(.4,H)-.72,r=Math.hypot(py,pz),a=Math.atan2(pz,py);
     if(damage.severity>.73&&r<damage.severity*.20&&Math.sin(a*4)>.3)continue;
     if(r<.15+damage.severity*.25&&(Math.abs(Math.sin(a*7+r*3))<.18||Math.abs(Math.sin(r*59))<.22))co=[180,199,198];
    }
    }
    if((mat===6||mat===7||mat===8)&&damage?.severity>.44&&!part.wheel&&zone>.45)co=[18,20,20];
    const pts=[];for(let j=0;j<3;j++){
     const k=i+j*7,index=table.index[i/7+j];
     if(projected[index]){pts.push(projected[index]);continue;}
     let p,q;
     if(points){
      const t=indices[tri+j]*9;
      q=[points[t+3],points[t+4],points[t+5],points[t+6]];
      if(mat===0)p=[points[t],points[t+1],points[t+2]];
     }else{
      p=transform(V[k],V[k+1],V[k+2]);for(let n=0;n<3;n++)p[n]=(p[n]+part.center[n])*scale[n];
      if(!part.wheel&&!part.rigid)p=Mesh.deformBody(p,L,W,H,damage);
      else if(part.wheel)p=p.map((v,i)=>v+wheelShift[i]);
      q=clipCoord(...p,part.wheel?M:sprung);
     }
     if(mat===0){const n=transform(V[k+3],V[k+4],V[k+5]).map((v,j)=>v/scale[j]);q.push(...paintLighting(n,p));}projected[index]=q;pts.push(q);}
    if(mat===4&&model.transparentGlass){glass.push({pts,co,d:pts.reduce((n,v)=>n+v[2]/Math.max(near,v[3]),0)/3});continue;}
    drawTriangle(pts,co,1,mat===0?(scraped?c.map(v=>v*.60):c):null);
   }
  }
  glass.sort((a,b)=>b.d-a.d);for(const f of glass)drawTriangle(f.pts,f.co,.32);
  // Upload cacheable rasters straight to their retained surface.
  let sprite=null;
  if(spriteKey){try{const copy=document.createElement("canvas");copy.width=w;copy.height=h;const brush=copy.getContext("2d",{alpha:true});if(brush){brush.putImageData(img,0,0);sprite=copy;}}catch{/* Shared raster remains available. */}}
  if(!sprite)cpuCtx.putImageData(img,0,0);
  env.ctx.drawImage(sprite||cpuCanvas,0,0,w,h,q.x,q.y,q.w,q.h);
  if(sprite){if(softwareSprites.size>=96)softwareSprites.delete(softwareSprites.keys().next().value);softwareSprites.set(spriteKey,sprite);}
  const site=env.preview?"garage":env.mirror?"mirror":"main";status.draws[site]++;status.softwareDraws[site]++;return true;
 }catch(e){status.error="Software vehicle: "+String(e);return false;}
}

// GPU uniforms depend on a finite paint/palette combination, not on pose.
const gpuPaletteCache=new Map(),GPU_PALETTE_LIMIT=256;let gpuGloss=null;
function vehiclePalette(color,person){
 const paint=/^#[0-9a-f]{6}$/i.test(color||"")?color:"";
 const skinIndex=person%4,hairIndex=(person>>>4)%4,coatIndex=(person>>>8)%5,pantsIndex=(person>>>10)%4;
 const key=paint+":"+skinIndex+":"+hairIndex+":"+coatIndex+":"+pantsIndex;
 const existing=gpuPaletteCache.get(key);if(existing)return existing;
 const skin=["#d2a181","#be8c6e","#e0b49a","#a97c60"][skinIndex],hair=["#47382c","#696059","#886543","#302f2a"][hairIndex],coat=["#777961","#806147","#4a5c75","#75464a","#a29886"][coatIndex];
 const colors=Mesh.materials.flatMap(([key,hex])=>rgb(key==="paint"&&paint?paint:hex)).concat(...[skin,hair,coat,"#ded9d1",["#494235","#324c59","#575d43","#292a29"][pantsIndex],"#986359",["#a97c60","#94674e","#b18b71","#805c45"][skinIndex]].map(rgb));
 if(gpuPaletteCache.size>=GPU_PALETTE_LIMIT)gpuPaletteCache.delete(gpuPaletteCache.keys().next().value);
 gpuPaletteCache.set(key,colors);return colors;
}
function vehicleGloss(){return gpuGloss||(gpuGloss=Mesh.materials.map(v=>v[2]).concat([.12,.06,.08,.15,.20,.08,.08]));}
// Avoid waiting for a GL-to-Canvas transfer every frame for unchanged
// distant vehicles. Keep player, garage, articulated recovery and close
// views live. The same view key as the CPU path tracks light and signals.
const distantGpuViews=new Map();
function distantViewKey(env,q,m,L,W,H,color,player,actor){
 if(!actor||player||env.preview||actor.crashed||actor.onRecoveryBed||actor.loaded||
    Math.max(q.w,q.h)>(actor.site!==undefined?90:45))return null;
 const key=softwareSpriteKey(env,q,m,L,W,H,color,player,actor);
 return key&&key+":"+Math.round((actor.steering||0)*12);
}
// On some drivers even a small drawImage from GL blocks on the entire
// command queue. Traffic has its own lower threshold, since there can
// be multiple transfers per frame. The garage always uses full detail.
let costlyCopies=0,trafficRasterUntil=0;
// Some mobile browsers synchronously flush multisampled GL to the 2D
// canvas. A single long frame (e.g. a shader compiling) must not switch
// modes. Fall back only when player readbacks alone exhaust a frame.
let blockedPlayerCopies=0,playerRasterUntil=0;
function preferRaster(env,player,now){
 if(env.preview||!env.pressure)return false;
 // Retry a blocked player readback at rest. Never induce a periodic
 // hitch in a long drive just because the timer expired.
 if(playerRasterUntil&&now>=playerRasterUntil&&Math.abs(env.g?.v||0)<.05)playerRasterUntil=0;
 return !!playerRasterUntil||!player&&now<trafficRasterUntil;
}
function recordTransfer(env,player,latency,end){
 if(env.preview||!env.pressure)return;
 if(player){
  if(env.mirror)return;
  blockedPlayerCopies=latency>16?blockedPlayerCopies+1:Math.max(0,blockedPlayerCopies-1);
  if(blockedPlayerCopies>=3){
   playerRasterUntil=trafficRasterUntil=end+45000;
   blockedPlayerCopies=0;
  }
 }else{
  costlyCopies=latency>1.3?Math.min(12,costlyCopies+2):Math.max(0,costlyCopies-1);
  if(costlyCopies>=8){trafficRasterUntil=end+24000;costlyCopies=0;}
 }
}
function draw(env,x,y,a,m,L,W,H,color,player,actor){
 if(!m?.id||!visualModel(m.id)||!env.oblique||!env.ctx?.drawImage)return false;
 env={...env,sunVector:localSun(env.sunlight,a)};
 const spec=visualModel(m.id).spec,boundH=spec.trackOnly?H*spec.pantographHeight/spec.height:H;
 const q=projection(env,x,y,a,L,W,boundH,actor);if(!q)return true; // known body outside the frustum, not a generic car
 if(player&&!env.preview&&!env.mirror)q.sprung=chassisMatrix(q.matrix,env.g?.suspension);
 const sample=!env.preview&&typeof performance!=="undefined";
 if(sample&&preferRaster(env,player,performance.now()))
  return softwareDraw(env,q,x,y,a,m,L,W,H,color,player,actor);
 if(!setup())return softwareDraw(env,q,x,y,a,m,L,W,H,color,player,actor);
 try{
  const viewKey=wreckViewKey(env,q,m,L,W,H,color,player,actor)||motionViewKey(env,q,x,y,a,m,L,W,H,color,player,actor)||distantViewKey(env,q,m,L,W,H,color,player,actor);
  const retained=viewKey&&distantGpuViews.get(viewKey);
  if(retained){
   env.ctx.drawImage(retained,0,0,retained.width,retained.height,q.x+(q.anchorX||0),q.y+(q.anchorY||0),q.w,q.h);
   status.draws[env.mirror?"mirror":"main"]++;return true;
  }
  // The compositor on some devices resolves the entire WebGL surface
  // even for a tiny source rectangle. Change buffer size only on a change
  // of rendering mode. Main view, player and mirrors share one size.
  // Mirrors use backing-pixel projection coordinates, but their shared GL
  // surface must follow the same gameplay buffer policy as the main view.
  // Otherwise every main/mirror transition reallocates and clears the GL buffer.
  const surface=env.pressure&&!env.preview&&(env.surfaceDpr??env.dpr??1)<=1?224:512;
  if(canvas.width!==surface||canvas.height!==surface){canvas.width=surface;canvas.height=surface;}
  const extent=Math.max(q.w,q.h),close=player||env.preview,cap=Math.min(surface,env.mirror?128:close?512:env.quality===0?224:320);
  const resolution=Math.min(cap,Math.max(24,Math.ceil(extent*(q.complete?Math.min(1,(env.dpr||1)*1.35):1)*(env.pressure&&!env.preview?(close?Math.min(2,Math.max(1.15,env.dpr||1)):1):close?1.75:1.15))));
  const width=Math.max(8,Math.round(resolution*q.w/Math.max(q.w,q.h))),height=Math.max(8,Math.round(resolution*q.h/Math.max(q.w,q.h)));
  // Render into the upper-left region of a fixed-size surface. Resizing a
  // WebGL drawing buffer for every actor forces expensive reallocations.
  const bottom=canvas.height-height;
  gl.viewport(0,bottom,width,height);gl.scissor(0,bottom,width,height);gl.depthMask(true);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  const {model,parts}=get(m.id,q.complete&&extent*(env.dpr||1)<112?"traffic":!env.mirror&&(env.preview||(env.quality>0&&(close||extent>150)))?"high":!env.mirror&&(close||extent>95)?"low":"traffic"),S=model.spec;
  const id=actor?.id??(player?"player":m.id),person=occupantHash(id);
  const damage=actor?.damage||(player?env.g?.damage:null),severity=clamp(damage?.severity||0,0,.98),damageAngle=Number.isFinite(damage?.angle)?damage.angle:0;
  gl.uniform4fv(uniform.uDamage,[severity,Math.cos(damageAngle),Math.sin(damageAngle),Number.isFinite(damage?.lever)?damage.lever:0]);
  gl.uniform3fv(uniform.uDimensions,[L,W,H]);
  gl.uniformMatrix4fv(uniform.uClip,false,q.matrix);gl.uniform3fv(uniform.uScale,[L/S.length,W/S.width,H/S.height]);gl.uniform3fv(uniform["uColor[0]"],vehiclePalette(color,person));gl.uniform1fv(uniform["uGloss[0]"],vehicleGloss());
  const eye=env.camera.eye||{},vx=(eye.x??(x-12*Math.cos(env.yaw||0)))-x,vy=(eye.y??(y-12*Math.sin(env.yaw||0)))-y,ca=Math.cos(a),sa=Math.sin(a);
  gl.uniform3fv(uniform.uView,[vx*ca+vy*sa,-vx*sa+vy*ca,eye.z||6]);
  const materials=env.materials||{},probes=materials.probes||[],lights=materials.lights||[];
  gl.uniform4fv(uniform.uPose,[x,y,ca,sa]);
  gl.uniform4fv(uniform['uProbeRect[0]'],[0,1].flatMap(i=>{const b=probes[i];return b?[b.x,b.y,b.x+b.w,b.y+b.h]:[0,0,0,0];}));
  gl.uniform2fv(uniform.uProbeHeight,[probes[0]?.height||0,probes[1]?.height||0]);
  gl.uniform3fv(uniform['uProbeColor[0]'],[0,1].flatMap(i=>probes[i]?rgb(probes[i].color):[0,0,0]));
  gl.uniform3fv(uniform['uPoint[0]'],[0,1].flatMap(i=>{const l=lights[i];if(!l)return [0,0,0];const dx=l.x-x,dy=l.y-y;return [dx*ca+dy*sa,-dx*sa+dy*ca,l.z];}));
  gl.uniform2fv(uniform.uPointPower,[lights[0]?.power||0,lights[1]?.power||0]);
  gl.uniform3fv(uniform.uLight,env.sunVector||[.7,-.5,.9]);gl.uniform1f(uniform.uAmbient,clamp(env.ambient??1,.1,1));
  const parked=!player&&actor?.site!==undefined;gl.uniform1f(uniform.uBrake,!parked&&(player?!!env.g?.braking:!!actor?.braking)?1:0);gl.uniform1f(uniform.uLights,!parked&&!env.preview&&(env.sunlight?.level<.65||env.weather?.rain>.05)?1:0);
  const steering=clamp(player?(env.g?.visualSteering??env.g?.steering??0):actor?.steering||0,-1,1),limits=Mesh.steeringFor(S);
  const roll=wheelRoll(env,S,player,actor);
  // Glass mixes its tint with the already drawn cabin, not the map underneath.
  // Final glazing alpha is always one: an empty cabin ray cannot expose asphalt.
  gl.uniform1f(uniform.uGlassAlpha,1);
  gl.uniform2fv(uniform.uIndicators,env.indicators||[0,0]);
  const occupied=!env.preview&&!(player&&env.g?.playerAvatar?.outside)&&(player||actor?.site===undefined&&!actor?.crashed&&!actor?.onRecoveryBed&&!actor?.recoveryBody&&!actor?.loaded);
  const drawParts=[...parts.filter(p=>!p.glass)];if(model.transparentGlass&&occupied)drawParts.push(occupantPart(S,person%3!==0,(person>>>12)%4,(!env.mirror&&!env.pressure&&(player||extent>115))?"high":"low"));if(Math.max(q.w,q.h)>45)drawParts.push(platePart(S,S.trackOnly?"line:"+(actor?.name||"1"):id));drawParts.push(...parts.filter(p=>p.glass));
  let currentProjection=q.matrix;
  for(const part of drawParts){
   const matrix=part.wheel?q.matrix:q.sprung||q.matrix;
   if(matrix!==currentProjection){gl.uniformMatrix4fv(uniform.uClip,false,matrix);currentProjection=matrix;}
   if(part.glass){gl.enable(gl.BLEND);gl.blendColor(0,0,0,.32);gl.blendFuncSeparate(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA,gl.ONE,gl.ZERO);gl.depthMask(false);}
   let delta=part.wheel?.front?steering*(part.wheel.side*Math.sign(steering)>0?limits.innerAngle:limits.outerAngle):0;
   gl.uniform1f(uniform.uDeform,part.wheel||part.rigid?0:1);
   let center=part.center;
   if(part.wheel&&severity){
    const scale=[L/S.length,W/S.width,H/S.height],p=center.map((v,i)=>v*scale[i]),d=Mesh.deformWheel(p,L,W,H,damage);
    center=d.map((v,i)=>v/scale[i]);
    delta+=Mesh.wheelToe(p,L,W,damage);
   }
   gl.uniform3fv(uniform.uCenter,center);gl.uniform2fv(uniform.uAngles,[delta,part.wheel?roll:0]);gl.bindVertexArray(part.vao);gl.drawArrays(gl.TRIANGLES,0,part.count);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
  const copyStart=sample?performance.now():0;
  let source=canvas;
  if(viewKey){
   try{
    let copy;
    if(distantGpuViews.size>=96){
     const oldest=distantGpuViews.keys().next().value;
     copy=distantGpuViews.get(oldest);distantGpuViews.delete(oldest);
    }else copy=document.createElement("canvas");
    if(copy.width!==width)copy.width=width;if(copy.height!==height)copy.height=height;
    const brush=copy.getContext("2d",{alpha:true});
    if(brush){
     brush.globalCompositeOperation="copy";brush.drawImage(canvas,0,0,width,height,0,0,width,height);
     distantGpuViews.set(viewKey,copy);source=copy;
    }
   }catch{/* The completed GL view is still available. */}
  }
  env.ctx.drawImage(source,0,0,width,height,q.x,q.y,q.w,q.h);
  if(sample){
   const end=performance.now(),latency=end-copyStart;
   recordTransfer(env,player,latency,end);
  }
  status.draws[env.preview?"garage":env.mirror?"mirror":"main"]++;return true;
 }catch(e){status.error=String(e);status.fallbacks++;try{gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);}catch{}return softwareDraw(env,q,x,y,a,m,L,W,H,color,player,actor);}
}
root.DrivingAuthoredRenderer={status,draw,projection,wheelRoll};
root.DrivingAuthoredRenderer.reflectionSample=reflectionSample;
})(globalThis);

