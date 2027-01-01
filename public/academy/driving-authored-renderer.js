/* TRENERKI native WebGL2 vehicle renderer. Shared projection for gameplay, garage and mirrors.
   This prototype has no third-party runtime code or remote asset URLs. */
(function(root){"use strict";
const Mesh=root.DrivingAuthoredMesh;if(!Mesh)return;
const status={state:"idle",draws:{main:0,garage:0,mirror:0},fallbacks:0,error:null};
let gl,canvas,program,uniform={},buffers=new Map(),occupants=new Map(),lost=false;
const cpuModels=new Map(),cpuPeople=new Map(),cpuPlates=new Map(),gpuPlates=new Map();let cpuCanvas=null,cpuCtx=null;const cpuSurfaces=new Map();status.softwareDraws={main:0,garage:0,mirror:0};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rgb=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};

function smooth(lo,hi,value){
 const t=clamp((value-lo)/(hi-lo),0,1);return t*t*(3-2*t);
}
// Intersect the nearest facade before tinting. Reuse the caller's colour
// triple and the reciprocal ray direction across the (at most two) boxes.
function probeAt(x,y,z,rx,ry,rz,probes,out){
 const ix=(rx<0?-1:1)/Math.max(.00001,Math.abs(rx)),iy=(ry<0?-1:1)/Math.max(.00001,Math.abs(ry)),iz=(rz<0?-1:1)/Math.max(.00001,Math.abs(rz));
 let nearest=78,wall=null,side=false;
 for(const b of probes){
  const x0=(b.x-x)*ix,x1=(b.x+b.w-x)*ix,y0=(b.y-y)*iy,y1=(b.y+b.h-y)*iy,z0=-z*iz,z1=(b.height-z)*iz;
  const tx=Math.min(x0,x1),ty=Math.min(y0,y1),near=Math.max(tx,ty,Math.min(z0,z1));
  if(near<=.04||near>=nearest||near>Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1)))continue;
  wall=b;nearest=near;side=tx>ty;
 }
 if(!wall)return false;
 const across=(side?y-wall.y+ry*nearest:x-wall.x+rx*nearest)/2.85,h=z+rz*nearest,floor=h/3.2;
 const bay=Math.max(Math.abs(across-Math.floor(across)-.5),Math.abs(floor-Math.floor(floor)-.5));
 const pane=(1-smooth(.18,.29,bay))*(1-smooth(20,55,nearest)),ledge=.18*(1-smooth(.05,.25,wall.height-h));
 const tint=wall.tint||rgb(wall.color),plaster=(side?.76:.61)*(1-pane);
 out[0]=tint[0]*plaster+(.13+out[0]*.15)*pane+ledge;
 out[1]=tint[1]*plaster+(.225+out[1]*.15)*pane+ledge;
 out[2]=tint[2]*plaster+(.305+out[2]*.15)*pane+ledge;
 // Optional fourth channel for the reflected radiance of lit windows.
 // The public RGB sampling API and daylight samples need no extra work.
 if(out.length>3)out[3]=wall.height>5.5&&(Math.floor(across)*3+Math.floor(floor)*5)%7<3?pane:0;
 return true;
}
function reflectionSample(origin,ray,probes){
 if(!probes?.length)return null;
 const out=[.55,.68,.79];
 return probeAt(origin[0],origin[1],origin[2],ray[0],ray[1],ray[2],probes,out)?out:null;
}

// One world-oriented hemispherical cloud map. A stereographic projection
// avoids a seam at north and a pole on the roof. The same field is used by
// the CPU and WebGL, without rendering the scene a second time for each car.
let cirrus;
function cloudMap(){
 if(cirrus)return cirrus;
 cirrus=new Uint8Array(128*128);
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
  const x=(i-63.5)/64,y=(j-63.5)/64,u=.79*x+.61*y,v=.79*y-.61*x;
  const wave=16*v+2.2*Math.sin(7*u+v)+1.5*Math.sin(5*v-3*u);
  const field=.5+.21*Math.sin(wave)+.13*Math.sin(6*u-9*v)+.105*Math.sin(1.7*wave-13*u)+
    .075*Math.sin(3.8*wave+21*u)+.04*Math.sin(51*u-3.7*wave)+.025*Math.cos(83*u+6*wave);
  cirrus[j*128+i]=Math.round(255*smooth(.40,.82,field));
 }
 return cirrus;
}
function skySample(x,y){
 const u=clamp(x,0,126.999),v=clamp(y,0,126.999),a=u|0,b=v|0,i=b*128+a,f=u-a,g=v-b;
 return ((cirrus[i]*(1-f)+cirrus[i+1]*f)*(1-g)+(cirrus[i+128]*(1-f)+cirrus[i+129]*f)*g)/255;
}
// Keep two nearby crowns in car space. Their positions come from the same
// trees as the ground shadows. A broad penumbra softens the edge of leaves.
function treeProbes(env,q,x,y,a,player){
 const trees=env.crowns;
 if(!trees?.length||env.mirror||(!player&&(Math.max(q.w,q.h)<115||env.pressure)))return null;
 let first,second,d1=324,d2=324;
 for(const t of trees){
  const dx=t.x-x,dy=t.y-y,d=dx*dx+dy*dy;
  if(d>=d2||!(t.radius>0&&t.height>0))continue;
  if(d<d1){second=first;d2=d1;first=t;d1=d;}
  else{second=t;d2=d;}
 }
 if(!first)return null;
 const c=Math.cos(a),s=Math.sin(a),pack=t=>{
  const u=t.x-x,v=t.y-y;
  return [u*c+v*s,v*c-u*s,.66*t.height,1/(t.radius*t.radius)];
 };
 const probes=pack(first);
 probes.push(...(second?pack(second):[0,0,0,0]));
 return probes;
}
function crownCover(t,p,rx,ry,rz){
 let cover=0;
 for(let i=0;i<8&&t[i+3];i+=4){
  const x=t[i]-p[0],y=t[i+1]-p[1],z=t[i+2]-p[2],along=x*rx+y*ry+z*rz;
  if(along<=0||along>=19)continue;
  const miss=(x*x+y*y+z*z-along*along)*t[i+3];
  if(miss<1.23)cover=Math.max(cover,(1-smooth(.5,1.23,miss))*(1-smooth(10,18,along)));
 }
 return cover;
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
uniform vec4 uBelt;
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
out vec3 vTyre;
uniform vec2 uTyreScale;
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
 // Use the unrotated contact patch so the tread moves with the wheel.
 vTyre=aPosition*uTyreScale.xyx;
 vContact=0.;
 if(uBelt.w>0.)p+=uBelt.xyz*smoothstep(uBelt.w,uBelt.w+.57*uScale.z,p.z);
 if(uDeform>.5&&uDamage.x>0.)p=deformBody(p);
 // Pressed hubcaps and steel rims have a shallow dish. The normal is
 // attached to the wheel, including its steering and rolling rotation.
 vec3 normal=aNormal;
 if(uCenter.z>.1&&(aMaterial==2.||aMaterial==3.)&&abs(normal.y)>.8)
  normal.xz+=aPosition.xz*(.64/uCenter.z);
 vDeform=uDeform;vPosition=p;vNormal=normalize((rot*normal)/uScale);vMaterial=int(aMaterial+.5);
 gl_Position=uClip*vec4(p,1.);
}`;
const frag=`#version 300 es
precision highp float;
in float vContact;
in vec3 vTyre;
in vec3 vNormal;
in vec3 vPosition;
flat in int vMaterial;
uniform vec4 uDamage;
uniform vec4 uScuff[3];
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
// Three vec4s per lamp, in the local coordinates of the receiving car.
// xyz and power, optical axis and aperture, then colour and inverse range.
uniform vec4 uEmit[12];
uniform vec3 uLight;
uniform sampler2D uCirrus;
uniform vec4 uCrown[2];
uniform vec2 uExposure; // sky visibility and fractional snow cover
float crownCover(vec3 ray){
 float cover=0.;
 for(int i=0;i<2;i++){
  vec4 t=uCrown[i];if(t.w<=0.)break;
  vec3 v=t.xyz-vPosition;
  float d=dot(ray,v);
  if(d<=0.||d>=19.)continue;
  float miss=(dot(v,v)-d*d)*t.w;
  cover=max(cover,(1.-smoothstep(.5,1.23,miss))*(1.-smoothstep(10.,18.,d)));
 }
 return cover;
}
uniform float uAmbient;
uniform vec3 uSky; // daylight, water film and cloud cover
uniform float uBrake;
uniform float uLights;
uniform float uGlassAlpha;
uniform vec2 uIndicators; // left, right in vehicle-local coordinates
out vec4 outColor;
vec3 facadeReflection(vec3 original,vec3 ray,out float windows){
 windows=0.;
 vec3 origin=vec3(uPose.x+uPose.z*vPosition.x-uPose.w*vPosition.y,uPose.y+uPose.w*vPosition.x+uPose.z*vPosition.y,vPosition.z);
 vec3 r=vec3(uPose.z*ray.x-uPose.w*ray.y,uPose.w*ray.x+uPose.z*ray.y,ray.z);
 // Shared reciprocal for both world-space probes. Window coordinates
 // follow the hit wall, so the panes slide across the body as it turns.
 vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),r))/max(abs(r),vec3(.00001));
 vec3 result=original;float best=78.;
 for(int i=0;i<2;i++){
  float h=i==0?uProbeHeight.x:uProbeHeight.y;if(h<=0.)continue;
  vec4 b=uProbeRect[i];
  vec3 a=(vec3(b.xy,0.)-origin)*inv,c=(vec3(b.zw,h)-origin)*inv,lo=min(a,c),hi=max(a,c);
  float start=max(max(lo.x,lo.y),lo.z),end=min(min(hi.x,hi.y),hi.z);
  if(start>.04&&end>=start&&start<best){
   best=start;
   vec3 hit=origin+r*start;
   float across=lo.x>lo.y?hit.y-b.y:hit.x-b.x;
   vec2 bay=abs(fract(vec2(across/2.85,hit.z/3.2))-.5);
   float pane=(1.-smoothstep(.18,.29,max(bay.x,bay.y)))*(1.-smoothstep(20.,55.,start));
   float ledge=1.-smoothstep(.05,.25,h-hit.z);
   vec3 plaster=uProbeColor[i]*(lo.x>lo.y?.76:.61);
   result=mix(plaster,vec3(.13,.225,.305)+original*.15,pane)+ledge*.18;
   if(uSky.x<.5){
    float unit=mod(3.*floor(across/2.85)+5.*floor(hit.z/3.2),7.);
    windows=h>5.5&&unit<3.?pane:0.;
   }
  }
 }
 return mix(original,result,.84);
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
 // A broad sky reflection and a much tighter clear-coat lobe.
 // Both use the actual view direction, including garage and mirror views.
 float ambient=clamp(uAmbient,0.1,1.),day=uSky.x,film=uSky.y,cloud=uSky.z;
 float direct=uExposure.x*(1.-.82*crownCover(light));
 float shade=1.-(1.-direct)*day*(1.-.68*cloud);
 float diffuse=max(dot(n,light),0.)*shade;
 float soft=max(dot(n,normalize(vec3(-.65,.45,.65))),0.);
 float ao=mix(.73,1.,smoothstep(.12,.62,vPosition.z));
 vec3 color=base*(.425+.22*max(n.z,0.)+.345*diffuse+.19*soft)*(.55+.45*ambient)*ao*(.82+.18*shade);
 if(vMaterial==1){
  float across=abs(vTyre.y),radius=length(vTyre.xz);
  float face=1.-smoothstep(.62,.94,across);
  float slot=1.-smoothstep(.026,.068,abs(across-.29));
  float cut=atan(vTyre.z,vTyre.x)*6.3661977-1.1*across;
  float groove=(1.-smoothstep(.055,.17,abs(fract(cut)-.5)))*(1.-smoothstep(.21,.63,fwidth(cut)));
  float shoulder=1.-smoothstep(.012,.036,abs(radius-.88));
  float tread=face*max(slot,groove)*(.95-.65*smoothstep(.1,.35,fwidth(across)));
  color=max(color,base*(.57+.13*ambient))*(.82+.09*shoulder-.51*tread);
  color+=vec3(.037,.043,.049)*film*max(0.,n.z)*(1.-tread);
 }
 bool polished=vMaterial==0||vMaterial==2||vMaterial==3||vMaterial==4;
 bool lens=vMaterial>=6&&vMaterial<=8;
 if(polished||lens){
  vec3 reflected=reflect(-v,n);
  float edge=1.-clamp(abs(dot(v,n)),0.,1.);
  float fresnel=edge*edge;
  float gloss=uGloss[vMaterial];
  float lobe=pow(max(dot(n,halfway),0.),mix(26.,68.,gloss));
  float sun=lobe*(.26+1.34*lobe*lobe*lobe)*day*(1.-.85*cloud)*direct;
  // The lower sky is much brighter than the zenith. A soft, elongated
  // cloud reflection follows the world, even when the car turns in place.
  float height=reflected.z;
  float horizon=1.-smoothstep(.008,.085,abs(height-.052));
  float sky=smoothstep(-.085,.078,height);
  float dome=smoothstep(.035,.8,height);
  vec2 worldRay=vec2(dot(reflected.xy,vec2(uPose.z,-uPose.w)),dot(reflected.xy,uPose.wz));
  vec2 uv=.5+.5*worldRay/(1.+max(0.,height));
  float plume=texture(uCirrus,uv).r;
  float bank=(.62-.28*cloud)*plume+.52*cloud;
  vec3 high=mix(vec3(.105,.316,.577),vec3(.95,.967,.98),bank);
  float dusk=4.*day*(1.-day)*(1.-.7*cloud);
  float facing=max(0.,dot(light.xy,reflected.xy));
  vec3 lower=mix(vec3(.94,.951,.94),vec3(1.32,.65,.308),dusk*(.47+.53*facing));
  vec3 clouds=mix(lower,high,dome);
  vec3 road=vec3(.071,.092,.109)+vec3(.28,.30,.34)*uExposure.y;
  vec3 environment=mix(road,clouds,sky)+vec3(.26,.252,.222)*horizon;
  float leaves=crownCover(reflected);
  environment=mix(environment,vec3(.085,.144,.096)+vec3(.48,.52,.6)*uExposure.y,.93*leaves);
  float windows=0.;
  if(polished)environment=facadeReflection(environment,reflected,windows);
  environment*=mix(vec3(.194,.28,.409),vec3(1.),day)*(.8+.2*ambient);
  environment+=vec3(.76,.571,.29)*windows*max(0.,1.-2.*day);
  if(vMaterial==0){
   // A bus or panel van has a more diffuse finish. Keep its livery under
   // grazing sky reflections, but retain the surface film when it rains.
   float enamel=1.-.46*smoothstep(2.,2.7,uDimensions.z);
   float coat=min(.88,((.245+.35*fresnel+.14*fresnel*fresnel+.167*max(n.z,0.))*enamel+.12*film)*(.65+.68*gloss));
   // Paint remains visible under the varnish, with a darker lower sill.
   // Lower doors reflect the darker road. At the belt line the lacquer
   // catches the bright horizon even under a broad overcast sky.
   float zBody=vPosition.z/max(.1,uDimensions.z);
   float shoulder=(1.-smoothstep(.0,.095,abs(zBody-.56)))*(1.-abs(n.z));
   color*=.56+.44*smoothstep(.18,.53,zBody);
   color+=vec3(.083,.094,.101)*day*shoulder*enamel;
   color+=vec3(.082,.091,.10)*day*horizon*enamel;
   // The neutral surface reflection is strongest at grazing angles.
   // Retain saturated pigment in the broad, face-on lobe.
   vec3 pigment=mix(vec3(.59)+.46*base,vec3(1.),fresnel);
   color=color*(1.-.85*coat)+environment*coat*pigment+vec3(1.,.965,.88)*sun;
   color+=base*vec3(.065,.075,.087)*day*(1.-sky)*smoothstep(.12,.42,zBody);
  }else if(vMaterial==4){
   float upper=smoothstep(.45,.95,vPosition.z/uDimensions.z);
   color=mix(vec3(.031,.078,.11),environment,min(1.,.60+.30*upper+.26*fresnel+.08*film));
   color+=vec3(.025,.07,.095)*upper*day+vec3(1.,.978,.932)*sun;
   // Water beads are fixed on the curved glazing. Fade them below pixel
   // scale, including mirrors, rather than emitting flickering bright dots.
   if(film>.02){
    vec2 pane=vec2(vPosition.x+vPosition.y,vPosition.z-.36*vPosition.x)*21.;
    vec2 grid=floor(pane);
    float seed=fract(sin(dot(grid,vec2(23.1,45.7)))*317.17);
    vec2 delta=fract(pane)-.5+.58*(vec2(seed,fract(seed*14.))-0.5);
    float radius=.035+.085*seed;
    float bead=1.-smoothstep(radius*.25,radius*1.6,length(delta*vec2(1.,.74)));
    color+=vec3(.8,.89,1.)*(.08-delta.y)*bead*film*(1.-smoothstep(.15,.57,fwidth(pane.y)));
   }
  }else if(lens){
   // Passive lens reflections must not switch on a parked car's lights.
   color+=vec3(1.,.95,.86)*(.48*sun+.085*day*fresnel)+environment*.105;
  }else{
   color=mix(color,environment,vMaterial==3?.76:.43)+vec3(.97,.98,1.)*sun;
   color+=base*(.08+.08*day)*(1.-sky);
  }
 }
 if(vMaterial==9||vMaterial==7||vMaterial==8)color=max(color,base*(vMaterial==9?.73+.2*ambient:.56+.26*ambient));
 for(int i=0;i<2;i++){
  float power=i==0?uPointPower.x:uPointPower.y;if(power<=0.)continue;
  vec3 delta=uPoint[i]-vPosition;float d2=dot(delta,delta),d=sqrt(max(.01,d2));
  vec3 L=delta/d;float fall=power*pow(max(0.,1.-d/32.),2.)/(1.+d2*.018);
  float facing=max(0.,dot(n,L));
  vec3 warm=vec3(1.,.835,.57);
  color+=base*warm*facing*fall*(lens||vMaterial==9?.76:.36);
  if(polished||lens){
   float lobe=pow(max(0.,dot(n,normalize(L+v))),24.);
   color+=warm*lobe*(.53+2.42*lobe*lobe*lobe)*fall;
  }
 }
 if(polished||vMaterial==9||vMaterial==10||vMaterial==7||(vMaterial==6&&uLights<.5)){
  for(int i=0;i<4;i++){
   vec4 lamp=uEmit[3*i];if(lamp.w<=0.)break;
   vec4 axis=uEmit[3*i+1],tint=uEmit[3*i+2];
   vec3 delta=lamp.xyz-vPosition;
   float d2=dot(delta,delta),d=sqrt(max(.035,d2));
   vec3 L=delta/d;
   float incidence=dot(n,L),cone=clamp((-dot(axis.xy,L.xy)-axis.z)*axis.w,0.,1.);
   float reach=1.-d*tint.w;
   if(incidence<=0.||cone<=0.||reach<=0.)continue;
   // Project the mirror ray onto a finite lamp, in the emitter's own
   // transverse / vertical axes. A pair of lights moves across the finish
   // independently, even on a flat panel whose normal is constant.
   float fall=cone*cone*(3.-2.*cone)*reach*reach*lamp.w/(1.+.078*d2);
   float h=clamp((incidence+dot(n,v))*inversesqrt(max(.0001,2.+2.*dot(L,v))),0.,1.);
   float h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8;
   vec2 side=vec2(-axis.y,axis.x);
   vec2 offset=vec2(dot(delta.xy,side),delta.z);
   vec3 ray=reflect(-v,n);
   vec2 miss=(offset-d*vec2(dot(ray.xy,side),ray.z))/(vec2(.132,.049)+vec2(.036,.024)*d);
   float lensImage=1./(1.+dot(miss,miss));
   vec2 spread=offset/(vec2(.255,.126)+vec2(.082,.055)*d);
   float pool=1./(1.+dot(spread,spread));
   if(vMaterial==7){
    // A red reflex reflector returns incident white light predominantly
    // towards its source. It must also work when the car is parked.
    float alignment=max(0.,dot(v,L));
    color+=vec3(.32,.047,.013)*tint.b*fall*pool*incidence*alignment*alignment;
    continue;
   }
   float coat=h16*(.018+.083*pool+(.21+.42*lensImage)*lensImage);
   float spec=vMaterial==10?.09:vMaterial==9?.26:vMaterial==4?1.32:1.;
   vec3 spill=vMaterial==4?vec3(.022):vec3(.116)+base*.18;
   color+=tint.rgb*fall*(incidence*spill*(.12+1.09*pool)+coat*spec)*(vMaterial==10?.35:1.);
  }
 }
 // Compress only bright peaks and preserve hue in sunlight and under lamps.
 if(polished||lens||vMaterial==9){
  float peak=max(color.r,max(color.g,color.b));
  if(peak>.86)color*=(.86+.14*(peak-.86)/(peak-.72))/peak;
 }
 if(vMaterial==5||vMaterial==10)color*=.75;
 if(vMaterial==7&&uLights>.5)color=max(color,vec3(.53,.055,.035));
 if(vMaterial==7&&uBrake>.5)color=max(color,vec3(.98,.10,.055));
 if(vMaterial==6&&uLights>.5&&vPosition.x>0.)color=max(color,vec3(.95,.91,.77));
 if(lens){
  // Moulded optics. Fade out the ribs below pixel scale to avoid shimmer.
  float phase=(vPosition.y*.41+vPosition.z)*218.;
  float rib=(.5+.5*cos(phase))*(1.-smoothstep(.65,2.8,fwidth(phase)));
  color+=vec3(.102,.069,.041)*rib;
  if(vMaterial==7&&uBrake>.5)color.gb+=vec2(.055,.012)*rib;
 }
 if(vMaterial==8&&(vPosition.y<0.?uIndicators.x:uIndicators.y)>.5)color=vec3(1.,.675,.137);
 if(vMaterial==14||vMaterial>=17)color=max(color,base*(.61+.15*ambient));
 // The relatively soft primer halo and the thin bright exposed metal
 // have separate wear profiles. Both use car space, including the mirrors.
 if(vMaterial==0&&vDeform>.5&&uScuff[0].w>0.){
  for(int i=0;i<3;i++){
   vec4 s=uScuff[i];
   if(s.w<=0.)break;
   float extent=dot(abs(s.xy),uDimensions.xy)*.5;
   float along=dot(vPosition.xy,vec2(-s.y,s.x))-s.z;
   if(abs(along)>s.w||dot(vPosition.xy,s.xy)<extent*.67)continue;
   float track=vPosition.z-min(.59,uDimensions.z*.37)-.024*along-.007*sin(13.*along);
   float edge=1.-smoothstep(.53,1.,abs(along)/s.w);
   float grit=.72+.16*sin(82.*along+track*120.)+.11*sin(133.*along);
   float metal=1.-smoothstep(.009,.031,min(abs(track),abs(track+.066-.012*along)));
   float primer=1.-smoothstep(.035,.13,abs(track+.026));
   color=mix(color,vec3(.11,.108,.104)*(.52+ambient*.48),primer*edge*.70);
   color=mix(color,vec3(.766,.751,.70)*(.17+.83*ambient),metal*edge*grit);
  }
 }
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
  for(const name of ["uClip","uCenter","uBelt","uScale","uAngles","uDamage","uScuff[0]","uDimensions","uDeform","uColor[0]","uGloss[0]","uView","uPose","uProbeRect[0]","uProbeHeight","uCrown[0]","uExposure","uTyreScale","uProbeColor[0]","uPoint[0]","uPointPower","uEmit[0]","uLight","uAmbient","uSky","uBrake","uLights","uGlassAlpha","uIndicators"])uniform[name]=gl.getUniformLocation(program,name);
  const skyTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,skyTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,128,128,0,gl.RED,gl.UNSIGNED_BYTE,cloudMap());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D); // Only sampler in this dedicated context, unit zero.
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
 // detail. The high version adds clothing detail and individual hands.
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
  // The vehicle mesh records the hip and wheel hub in body coordinates.
  // Clear the headliner before posing the spine, rather than flattening hair
  // or hands against the roof after the pose has been assembled.
  const small=S.id==="126p",zuk=S.id==="zuk",bus=S.shape==="bus",van=zuk||S.shape==="van";
  const seat=S.seat,training=S.id==="training-car",retro=!!seat&&!training;
  const x=seat?seat[0]:zuk?.94:small?-.105:-.094,y=seat?seat[1]:zuk?.38:small?.289:.363;
  const ceiling=S.height-(van?.23:small?.203:.207);
  const hipZ=seat?seat[2]+.027:zuk?1.173:small?.59:.626;
  const headZ=Math.min(ceiling,seat?seat[3]:zuk?1.91:S.height-.19),shoulderZ=headZ-.191;
  const floor=retro?(bus?.915:van?.545:.345):zuk?.46:small?.32:.34;
  const hub=retro?[x+.32,-y,seat[3]-.39]:zuk?[1.28,-.38,1.49]:small?[.30,-.31,.96]:[.38,-S.width*.24,S.height-.47];
  const radius=bus?.23:zuk?.18:retro?.17:small?.145:.155;
  function person(side,drive){
   const form=(variant+(drive?0:2))%4,c=side*y,hip=[x,c,hipZ],shoulder=[x-.012,c,shoulderZ],head=[x+.008,c,headZ-(form%2)*.012],hx=head[0],hz=head[2],size=[1,.96,1.035,.99][form],wide=[1,.90,1.06,.97][form];
   oval(hip,[.105,.151,.095],13,high?14:8,6);
   contour([[x,c,hipZ,.095,.13],[x+.008,c,hipZ+.07,.115,.145],[x+.012,c,shoulderZ-.05,.121,.174*wide],[x+.012,c,shoulderZ,.102,.168*wide],[x+.022,c,shoulderZ+.039,.063,.096]],16);
   tube([x+.025,c,shoulderZ+.015],[hx,c,hz-.065],.047,.037,14);
   const rows=[[-.002,-.092,.045,.038],[.013,-.072,.068,.051],[.009,-.036,.083,.071],[.001,.005,.090,.078],[-.006,.046,.088,.075],[-.013,.081,.065,.059],[-.015,.104,.024,.028],[-.015,.109,.004,.005]].map(([dx,dz,rx,ry])=>[hx+dx*size,c,hz+dz*size,rx*size,ry*size*wide]);
   contour(rows,(j,front)=>j>=5||j>=2&&front<-.35||j>=4&&front<.48?15:14);
   // Anonymous occupants behind tinted glass, including in close mirrors.
   if(form===1||form===3){oval([hx-.052,c,hz+.043],[.041,.078,.062],15,high?14:8,6);if(form===3)oval([hx-.066,c,hz-.058],[.034,.061,.077],15,high?12:8,6);}
   // Open collar, seat belt and bent arms; hands lie on the steering wheel.
   if(high){quad([x+.10,c-.065,shoulderZ+.018],[x+.116,c-.022,shoulderZ-.063],[x+.116,c+.022,shoulderZ-.063],[x+.10,c+.065,shoulderZ+.018],20);
    // Mirror the passenger belt at the outboard shoulder. Follow the
    // chest and lap so neither end floats in the window opening.
    const belt=[[.098,.112,shoulderZ+.013],[.129,.043,shoulderZ-.063],[.128,-.038,hipZ+.17],[.115,-.108,hipZ+.042]];
    const anchor=([f,b,h],offset)=>[x+f,c+side*(b+offset),h];
    for(let i=1;i<belt.length;i++)quad(anchor(belt[i-1],-.019),anchor(belt[i-1],.019),anchor(belt[i],.019),anchor(belt[i],-.019),5);
    for(const ear of [-1,1])oval([hx-.008,c+ear*.075*wide,hz-.012],[.014,.009,.022],14,8,4);
   }
   for(const sign of [-1,1]){
    // Hands sit at ten and two on the inclined wheel rim. The front
    // passenger rests both forearms on the thighs instead.
    const upper=radius*.51;
    const sh=[shoulder[0],c+sign*.143*wide,shoulderZ-.012];
    const hand=drive?[hub[0]-.31*upper,hub[1]+sign*.86*radius,hub[2]+.95*upper]:[x+.227,c+sign*.078,hipZ+.084];
    const el=[x+(drive?.132:.044),c+sign*(drive?.171:.181),Math.max(hipZ+.093,shoulderZ-(drive?.196:.247))];
    oval(sh,[.060,.057,.072],16,high?12:8,6);tube(sh,el,.051,.041,16);tube(el,hand,.039,.027,16);
    oval(hand,[.039,.027,.021],14,high?12:8,5);
    if(high){
     tube(add(el,mul(sub(hand,el),.78)),add(el,mul(sub(hand,el),.88)),.035,.032,17);
     oval([hand[0]+.011,hand[1]-.022*sign,hand[2]+.013],[.019,.012,.013],14,8,4);
    }
    if(high)for(let k=0;k<4;k++){const dy=(k-1.5)*.010;tube([hand[0]+.018,hand[1]+dy,hand[2]],[hand[0]+.033,hand[1]+dy,hand[2]-.012],.0054,.0045,14);}
    const knee=[x+(small?.263:.292),c+sign*.089,hipZ+(drive?.03:.007)];
    const foot=[x+(small?.324:retro?.358:.395)+(drive?.013*sign:0),c+sign*.085,floor+.038];
    tube([x,c+sign*.08,hipZ],knee,.073,.053,13);tube(knee,foot,.053,.037,13);
    if(high)oval([foot[0]+.044,foot[1],foot[2]-.006],[.081,.044,.028],5,10,5);
   }
  }
  person(-1,true);if(passenger&&S.shape!=="bus")person(1,false);
  const part={vertices:new Float32Array(vertices),center:[0,0,0],wheel:null,rigid:true,occupant:true};cpuPeople.set(key,part);return part;
 }
 function occupantPart(S,passenger,variant,detail){
  const key=S.id+":"+Number(passenger)+":"+variant+":"+detail;if(occupants.has(key))return occupants.get(key);
  const geom=occupantGeometry(S,passenger,variant,detail),buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,geom.vertices,gl.STATIC_DRAW);
  for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset);}
  gl.bindVertexArray(null);const part={vao,buffer,count:geom.vertices.length/7,center:geom.center,wheel:null,glass:false,rigid:true,occupant:true};occupants.set(key,part);return part;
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
// Wheels follow individual road contacts. Cabin motion is damped separately.
function wheelProjection(q,part){
 if(!part.wheel)return q.sprung||q.matrix;
 return q.tyres?.[(part.wheel.front?2:0)+(part.wheel.side>0?1:0)]||q.matrix;
}
function chassisMatrix(M,body){
 if(!body)return M;
 const r=clamp(body.cornerRoll||0,-.09,.09)+(body.roadRoll||0);
 const p=clamp(body.loadPitch||0,-.04,.04)+(body.roadPitch||0),lift=body.roadLift||0;
 if(!r&&!p&&!lift)return M;
 const cr=Math.cos(r),sr=Math.sin(r),cp=Math.cos(p),sp=Math.sin(p),out=new Float32Array(16);
 for(let i=0;i<4;i++){
  const x=M[i],y=M[4+i],z=M[8+i],up=z*cp-x*sp;
  out[i]=x*cp+z*sp;out[i+4]=y*cr+up*sr;out[i+8]=up*cr-y*sr;
  out[i+12]=M[i+12]+.38*(z-out[i+8])+lift*z;
 }
 return out;
}
// Couple the impact to the sprung shell, not the wheels. A short initial
// compression peaks during the impulse. Suspension then unloads and settles
// while the permanent dent remains. Both render paths share this clock.
function contactFrame(q,damage,body,now){
 if(body?.roadWheels)q.tyres=body.roadWheels.slice(0,4).map(h=>{
  if(!h)return q.matrix;
  const matrix=new Float32Array(q.matrix);
  for(let i=0;i<4;i++)matrix[12+i]+=h*matrix[8+i];
  return matrix;
 });
 if(!damage||!Number.isFinite(damage.at)||!Number.isFinite(now)){
  if(body)q.sprung=chassisMatrix(q.matrix,body);
  return;
 }
 const t=Math.max(0,now-damage.at);
 if(t>=1.2){if(body)q.sprung=chassisMatrix(q.matrix,body);return;}
 const delta=Math.max(0,(damage.deltaKmh||0)/3.6);
 const hit=damage.hitAngle??damage.angle??0;
 const force=1-Math.exp(-delta/7),corner=clamp((damage.hitLever??damage.lever??0)*.43,-.65,.65);
 const wave=force*Math.exp(-4.45*t)*(1-(t/1.2)**3);
 const decay=Math.exp(-6*t);
 const cornerRoll=(body?.cornerRoll||0)*decay-.153*wave*Math.sin(14*t)*(Math.sin(hit)+corner*Math.cos(hit));
 const loadPitch=(body?.loadPitch||0)*decay-.076*wave*Math.sin(17*t)*Math.cos(hit);
 q.sprung=chassisMatrix(q.matrix,{...body,cornerRoll,loadPitch});
 // Short restrained torso excursion. The lap stays on the seat and the
 // head settles inside the same cabin, with no per-frame GPU mesh copies.
 const sway=force*Math.exp(-4.6*t)*Math.sin(12*t)*(1-(t/1.2)**2);
 q.belt=[.137*sway*Math.cos(hit),.073*sway*Math.sin(hit),-.038*Math.abs(sway)];
 const crushTime=.105+.06*force;
 if(t<crushTime){
  const old=damage.priorSeverity||0,progress=1-(1-t/crushTime)**2;
  q.compression={...damage,severity:old+(damage.severity-old)*progress};
 }
}
function projection(env,x,y,a,L,W,H,actor){
 if(![x,y,a,L,W,H].every(Number.isFinite)||Math.min(L,W,H)<=0)return null;
 const ca=Math.cos(a),sa=Math.sin(a),world=q=>[x+q[0]*ca-q[1]*sa,y+q[0]*sa+q[1]*ca,q[2]+(actor?.towZ||0)+q[0]*Math.sin(actor?.towPitch||0)],p=q=>env.P(...world(q));
 const ortho=!!env.preview,depth=q=>ortho?1:env.camera.viewDepth?env.camera.viewDepth(...world(q)):1/Math.max(.0001,env.camera.scaleAt(...world(q)));
 const viewWidth=env.camera.width||env.ctx.canvas.width,viewHeight=env.camera.height||env.ctx.canvas.height;
 if(![viewWidth,viewHeight].every(v=>Number.isFinite(v)&&v>0))return null;
 // Include tyres, mirror housings, lamps and roof accessories in one bound.
 const travel=env.g?.suspension?.ride&&!actor&&!env.preview ? .28 : 0;
 const corners=[];for(const u of [-L/2-.15,L/2+.15])for(const v of [-W/2-.15,W/2+.15])for(const z of [-.06-travel*.4,H+.18+travel])corners.push([u,v,z]);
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
 const surroundings=(env.canopy?.join(",")||"")+":"+Math.round((env.exposure??1)*16)+":"+Math.round((env.frost||0)*8);
 const sky=stamp+":"+surroundings+":"+(env.incident?.stamp||"")+":"+Math.round((env.daylight??1)*16)+":"+Math.round((env.film||0)*8)+":"+Math.round((env.cloud||0)*8);
 return env.sunVector?sky+":"+Math.round(env.sunVector[0]*20)+":"+Math.round(env.sunVector[1]*20):sky;
}
function localSun(light,a){
 if(!light||![light.hour,light.sunrise,light.sunset].every(Number.isFinite))return null;
 const phase=Math.PI*(light.hour-light.sunrise)/Math.max(.1,light.sunset-light.sunrise);
 const horizontal=1.65-1.05*Math.max(0,Math.sin(phase)),length=Math.sqrt(1+horizontal*horizontal);
 const power=.26+.74*light.level;
 return [Math.cos(phase-a)*horizontal/length*power,Math.sin(phase-a)*horizontal/length*power,1/length];
}
// Keep the software renderer and polygonal service vehicles on the same
// angular distribution as the fragment shader. No per-vertex allocations.
function spillAt(out,lamps,p,nx,ny,nz,vx,vy,vz,dot,glass,r,g,b,material=0){
 out[0]=out[1]=out[2]=0;
 const rx=2*dot*nx-vx,ry=2*dot*ny-vy,rz=2*dot*nz-vz;
 const spec=glass?1.32:material===10?.09:material===9?.26:1;
 for(let i=0;i<lamps.length;i++){
  const l=lamps[i],x=l.x-p[0],y=l.y-p[1],z=l.z-p[2],d2=x*x+y*y+z*z;
  const d=Math.sqrt(Math.max(.035,d2)),reach=1-d*l.inv;
  if(reach<=0)continue;
  const facing=(x*nx+y*ny+z*nz)/d;
  if(facing<=0)continue;
  const cone=Math.min(1,(-(x*l.fx+y*l.fy)/d-l.cut)*l.focus);
  if(cone<=0)continue;
  const fall=cone*cone*(3-2*cone)*reach*reach*l.power/(1+.078*d2);
  const h=clamp((facing+dot)/Math.sqrt(Math.max(.0001,2+2*(x*vx+y*vy+z*vz)/d)),0,1);
  const h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8;
  const across=y*l.fx-x*l.fy,mx=(across-d*(ry*l.fx-rx*l.fy))/(.132+.036*d),mz=(z-d*rz)/(.049+.024*d);
  const lensImage=1/(1+mx*mx+mz*mz),sx=across/(.255+.082*d),sz=z/(.126+.055*d),pool=1/(1+sx*sx+sz*sz);
  if(material===7){
   const alignment=Math.max(0,(vx*x+vy*y+vz*z)/d),retro=l.tint[2]*fall*pool*facing*alignment*alignment;
   out[0]+=.32*retro;out[1]+=.047*retro;out[2]+=.013*retro;continue;
  }
  const coat=h16*(.018+.083*pool+(.21+.42*lensImage)*lensImage);
  const diffuse=facing*(.12+1.09*pool);
  const lit=fall*((glass?.022:.116)*diffuse+coat*spec),bounce=glass?0:.18*fall*diffuse;
  out[0]+=l.tint[0]*(lit+r*bounce);
  out[1]+=l.tint[1]*(lit+g*bounce);
  out[2]+=l.tint[2]*(lit+b*bounce);
 }
 return out;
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
  d.severity,d.angle,d.lever,d.side,d.at,d.scuffs,actor?.crashed,actor?.site,env.g?.visualSteering??env.g?.steering,actor?.steering,env.indicators,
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
   if(bits[k]===bits[t]&&bits[k+1]===bits[t+1]&&bits[k+2]===bits[t+2]&&bits[k+3]===bits[t+3]&&bits[k+4]===bits[t+4]&&bits[k+5]===bits[t+5]&&V[k+6]===V[t+6])break;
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
  const model=cpuModels.get(key),S=model.spec,ratio=Math.min(player?2:1.35,Math.max(.4,backing/extent*(player?Math.max(1.35,env.dpr||1):1.35)),(env.mirror?96:env.preview||player?512:extent>224?Math.min(448,env.surfaceBudget||384):extent>120?224:144)/extent);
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
  const damage=q.compression||actor?.damage||(player?env.g?.damage:null),glass=[],occupied=!env.preview&&!(player&&env.g?.playerAvatar?.outside)&&(player||actor?.site===undefined&&!actor?.parked&&!actor?.onRecoveryBed&&(!actor?.recoveryBody||actor?.occupied)&&!actor?.loaded);
  const id=actor?.id??(player?"player":m.id),parts=[...model.parts];if(occupied&&model.transparentGlass)parts.push(occupantGeometry(S,person%3!==0,(person>>>12)%4,(!env.mirror&&!env.pressure&&(player||backing>115))?"high":"low"));if(Math.max(q.w,q.h)>45)parts.push(plateGeometry(S,S.trackOnly?"line:"+(actor?.name||"1"):id));
  const belt=q.belt;
  const lap=((S.seat?.[2]??(S.id==="zuk"?1.146:S.id==="126p"?.563:.599))+.027)*H/S.height;
  const scuffs=damage?.scuffs?.length?scuffData(damage):null;
  function clipCoord(x,y,z,M){return [M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14],M[3]*x+M[7]*y+M[11]*z+M[15]];}
  function cut(poly,plane){
   const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=plane(a),db=plane(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const k=da/(da-db);out.push(a.map((v,i)=>v+(b[i]-v)*k));}}return out;
  }
  function raster(a,b,c,co,alpha,tint){
   const clipMin=near*(1-1e-6);
   if(a[3]<clipMin||b[3]<clipMin||c[3]<clipMin)return;
   // Project without allocating three new screen vectors per triangle.
   const x0=(a[0]/a[3]+1)*w*.5,y0=(1-a[1]/a[3])*h*.5,z0=a[2]/a[3],
    x1=(b[0]/b[3]+1)*w*.5,y1=(1-b[1]/b[3])*h*.5,z1=b[2]/b[3],
    x2=(c[0]/c[3]+1)*w*.5,y2=(1-c[1]/c[3])*h*.5,z2=c[2]/c[3];
   const dx1=x1-x0,dy1=y1-y0,dx2=x2-x0,dy2=y2-y0,area=dx1*dy2-dy1*dx2;
   if(Math.abs(area)<.015||!Number.isFinite(area+z0+z1+z2))return;
   if(tint&&!Number.isFinite(a[4]+a[5]+a[6]+b[4]+b[5]+b[6]+c[4]+c[5]+c[6]))return;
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
    const i=idx*4;
    let red,green,blue;
    if(tint){
     const wa=(1-bary1-bary2)/a[3],wb=bary1/b[3],wc=bary2/c[3],k=tint/(wa+wb+wc);
     red=(wa*a[4]+wb*b[4]+wc*c[4])*k;
     green=(wa*a[5]+wb*b[5]+wc*c[5])*k;
     blue=(wa*a[6]+wb*b[6]+wc*c[6])*k;
     // The transparent pass carries a direction and transmittance.
     // The opaque pass can carry local coordinates for lamps and scuffs.
     if(paneDetail&&alpha<1){
      const strength=(wa*a[9]+wb*b[9]+wc*c[9])*k;
      if(strength>.1){
       const u=(wa*a[7]+wb*b[7]+wc*c[7])*k,v=(wa*a[8]+wb*b[8]+wc*c[8])*k;
       const f=strength*skySample(u,v);
       red+=.845*f*(.194+.806*day);green+=.651*f*(.28+.72*day);blue+=.403*f*(.409+.591*day);
      }
     }else if(a.length===13&&b.length===13&&c.length===13){
      // Large bumpers may have only two triangles. Evaluate reflections
      // after the depth test in local space so both lamp peaks survive.
      const inv=1/(wa+wb+wc);
      for(let j=0;j<3;j++)point[j]=(wa*a[j+7]+wb*b[j+7]+wc*c[j+7])*inv;
      const x=eyeLocal[0]-point[0],y=eyeLocal[1]-point[1],z=eyeLocal[2]-point[2],iv=1/(Math.sqrt(x*x+y*y+z*z)||1);
      const nx=wa*a[10]+wb*b[10]+wc*c[10],ny=wa*a[11]+wb*b[11]+wc*c[11],nz=wa*a[12]+wb*b[12]+wc*c[12];
      const nr=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),paint=colors[0];
      spillAt(spill,env.incident,point,nx*nr,ny*nr,nz*nr,x*iv,y*iv,z*iv,(x*nx+y*ny+z*nz)*iv*nr,false,paint[0],paint[1],paint[2]);
      red+=255*spill[0];green+=255*spill[1];blue+=255*spill[2];
      const peak=Math.max(red,green,blue);
      if(peak>219.3){const gain=(219.3+35.7*(peak-219.3)/(peak-183.6))/peak;red*=gain;green*=gain;blue*=gain;}
     }
     if(scuffs&&alpha===1&&a.length>=10&&b.length>=10&&c.length>=10){
      // Perspective-correct local coordinates on painted triangles only.
      const inv=1/(wa+wb+wc),height=(wa*a[9]+wb*b[9]+wc*c[9])*inv;
      if(height>.16&&height<.94){
       const u=(wa*a[7]+wb*b[7]+wc*c[7])*inv,v=(wa*a[8]+wb*b[8]+wc*c[8])*inv;
       for(let j=0;j<12&&scuffs[j+3];j+=4){
        const nx=scuffs[j],ny=scuffs[j+1],along=nx*v-ny*u-scuffs[j+2],span=scuffs[j+3];
        if(Math.abs(along)>span||u*nx+v*ny<.335*(Math.abs(nx)*L+Math.abs(ny)*W))continue;
        const track=height-Math.min(.59,H*.37)-.024*along-.007*Math.sin(13*along);
        const edge=1-smooth(.53,1,Math.abs(along)/span);
        const grit=.72+.16*Math.sin(82*along+track*120)+.11*Math.sin(133*along);
        const metal=(1-smooth(.009,.031,Math.min(Math.abs(track),Math.abs(track+.066-.012*along))))*edge*grit;
        const primer=(1-smooth(.035,.13,Math.abs(track+.026)))*edge*.70;
        const base=(1-primer)*(1-metal),shade=primer*(1-metal)*(.52+.48*amb),bare=metal*(.17+.83*amb);
        red=red*base+28*shade+195*bare;green=green*base+27*shade+192*bare;blue=blue*base+26*shade+179*bare;
       }
      }
     }
    }else{red=co[0];green=co[1];blue=co[2];}
    if(alpha<1&&px[i+3]){
     px[i]=red*alpha+px[i]*(1-alpha);px[i+1]=green*alpha+px[i+1]*(1-alpha);px[i+2]=blue*alpha+px[i+2]*(1-alpha);
    }else{px[i]=red;px[i+1]=green;px[i+2]=blue;}
    px[i+3]=255;
    if(alpha===1)zbuf[idx]=z;
    }
   }
  }
  function drawTriangle(v,co,alpha,tint){let p=v;if(p.some(v=>v[3]<=near||v[2]<-v[3])){p=cut(p,v=>v[3]-near);p=cut(p,v=>v[2]+v[3]);}for(let i=1;i<p.length-1;i++)raster(p[0],p[i],p[i+1],co,alpha,tint);}
  // Interpolate the authored smooth normals in the software path. The
  // previous flat triangle lighting made an otherwise curved car faceted.
  const eye=env.camera.eye||{},ca=Math.cos(a),sa=Math.sin(a),vx=(eye.x??(x-12*Math.cos(env.yaw||0)))-x,vy=(eye.y??(y-12*Math.sin(env.yaw||0)))-y,eyeLocal=[vx*ca+vy*sa,-vx*sa+vy*ca,eye.z||6];
  // Resolve world inputs once per vehicle. Even under load, keep building
  // reflections on nearby bodies. Skip rays that cannot hit either facade.
  const probes=env.materials?.probes?.map(b=>({...b,tint:rgb(b.color)}));
  const lights=env.materials?.lights?.map(l=>({x:(l.x-x)*ca+(l.y-y)*sa,y:-(l.x-x)*sa+(l.y-y)*ca,z:l.z,power:l.power}))||[];
  const day=env.daylight,film=env.film,cloud=env.cloud,skyScale=.8+.2*amb,hit=day<.5?[0,0,0,0]:[0,0,0];
  cloudMap();
  const {canopy,exposure,frost}=env;
  const cloudStrength=.62-.28*cloud,dusk=4*day*(1-day)*(1-.7*cloud);
  const paneDetail=model.transparentGlass&&!env.mirror&&backing>=108&&(!env.pressure||player);
  const nearPaint=env.pressure!==2||player||(!env.mirror&&backing>=56);
  const enamel=1-.46*smooth(2,2.7,H);
  const source=env.sunVector||[.563,-.402,.724],sunScale=1/(Math.hypot(...source)||1);
  const lx=source[0]*sunScale,ly=source[1]*sunScale,lz=source[2]*sunScale;
  const detailedMetal=!env.mirror&&(env.preview||(!env.pressure&&backing>120));
  const spill=env.incident?[0,0,0]:null;
  const pixelPaint=spill&&backing>=50,point=pixelPaint?[0,0,0]:null;
  function surfaceLighting(q,n,p,mat,c){
   const nl=1/(Math.sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])||1),nx=n[0]*nl,ny=n[1]*nl,nz=n[2]*nl;
   const dx=eyeLocal[0]-p[0],dy=eyeLocal[1]-p[1],dz=eyeLocal[2]-p[2],iv=1/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1);
   const vx=dx*iv,vy=dy*iv,vz=dz*iv,dot=nx*vx+ny*vy+nz*vz,rx=2*dot*nx-vx,ry=2*dot*ny-vy,rz=2*dot*nz-vz;
   const edge=1-Math.abs(dot),fresnel=edge*edge,sky=smooth(-.085,.078,rz),dome=smooth(.035,.8,rz)*sky;
   const horizon=1-smooth(.008,.085,Math.abs(rz-.052));
   const mapScale=64/(1+Math.max(0,rz)),u=63.5+(ca*rx-sa*ry)*mapScale,v=63.5+(sa*rx+ca*ry)*mapScale;
   const image=mat===4&&paneDetail;
   const plume=dome&&!image?skySample(u,v):0,bank=cloudStrength*plume+.52*cloud;
   const warm=dusk*(.47+.53*Math.max(0,lx*rx+ly*ry))*(sky-dome);
   const road=(1-sky)*frost;
   let er=.071+.869*sky+(.845*bank-.835)*dome+.26*horizon+.38*warm+.28*road,
       eg=.092+.859*sky+(.651*bank-.635)*dome+.252*horizon-.301*warm+.30*road,
       eb=.109+.831*sky+(.403*bank-.363)*dome+.222*horizon-.632*warm+.34*road;
   const leaves=canopy ? .93*crownCover(canopy,p,rx,ry,rz) : 0;
   if(leaves){
    er+=leaves*(.085+.48*frost-er);eg+=leaves*(.144+.52*frost-eg);eb+=leaves*(.096+.6*frost-eb);
   }
   let transmission=1-leaves;
   let windows=0;
   if(probes?.length&&(nearPaint||mat===4)){
    hit[0]=er;hit[1]=eg;hit[2]=eb;
    if(probeAt(x+ca*p[0]-sa*p[1],y+sa*p[0]+ca*p[1],p[2],ca*rx-sa*ry,sa*rx+ca*ry,rz,probes,hit)){
     transmission*=.16;er=.16*er+.84*hit[0];eg=.16*eg+.84*hit[1];eb=.16*eb+.84*hit[2];
     if(day<.5)windows=hit[3]*(1-2*day);
    }
   }
   er=er*(.194+.806*day)*skyScale+.76*windows;eg=eg*(.28+.72*day)*skyScale+.571*windows;eb=eb*(.409+.591*day)*skyScale+.29*windows;
   const direct=exposure*(canopy?1-.82*crownCover(canopy,p,lx,ly,lz):1);
   const shade=1-(1-direct)*day*(1-.68*cloud);
   const diff=Math.max(0,nx*lx+ny*ly+nz*lz)*shade,soft=Math.max(0,-.61*nx+.42*ny+.61*nz);
   const hx=lx+vx,hy=ly+vy,hz=lz+vz,hl=Math.sqrt(hx*hx+hy*hy+hz*hz)||1;
   const spec=Math.max(0,(nx*hx+ny*hy+nz*hz)/hl),s4=spec*spec*spec*spec,s16=s4*s4*s4*s4;
   const lobe=s16*s16*s16;
   const sun=lobe*(.26+1.34*lobe*lobe*lobe)*day*(1-.85*cloud)*direct;
   let red,green,blue;
   if(mat===4){
    const upper=smooth(.45,.95,p[2]/H),weight=Math.min(1,.60+.30*upper+.26*fresnel+.08*film);
    transmission*=weight*skyScale*dome*cloudStrength;
    red=.031*(1-weight)+er*weight+.025*upper*day+sun;
    green=.078*(1-weight)+eg*weight+.07*upper*day+.978*sun;
    blue=.11*(1-weight)+eb*weight+.095*upper*day+.932*sun;
   }else{
    const coat=mat===3?.76:mat===2?.43:Math.min(.88,(.245+.35*fresnel+.14*fresnel*fresnel+.167*Math.max(nz,0))*enamel+.12*film);
    const zBody=p[2]/Math.max(.1,H);
    const diffuse=mat===0?(.56+.44*smooth(.18,.53,zBody))*(1-.85*coat):1-coat;
    const highlight=mat===0?day*enamel*(1-.85*coat)*(horizon+(1-smooth(0,.095,Math.abs(zBody-.56)))*(1-Math.abs(nz))):0;
    const base=(.425+.22*Math.max(0,nz)+.345*diff+.19*soft)*(.55+.45*amb)*(.73+.27*smooth(.12,.62,p[2]))*(.82+.18*shade)*diffuse+(mat===0?0:(.08+.08*day)*(1-sky));
    const tint=mat===0?1-fresnel:0,fill=mat===0?day*(1-sky)*smooth(.12,.42,zBody):0;
    red=c[0]*(base+.065*fill)+er*coat*(1+tint*(.46*c[0]-.41))+sun+.082*highlight;
    green=c[1]*(base+.075*fill)+eg*coat*(1+tint*(.46*c[1]-.41))+.965*sun+.092*highlight;
    blue=c[2]*(base+.087*fill)+eb*coat*(1+tint*(.46*c[2]-.41))+.88*sun+.10*highlight;
   }
   for(const l of lights){
    const dx=l.x-p[0],dy=l.y-p[1],dz=l.z-p[2],d2=dx*dx+dy*dy+dz*dz,d=Math.sqrt(Math.max(.01,d2));
    const fall=l.power*Math.max(0,1-d/32)**2/(1+d2*.018),facing=(dx*nx+dy*ny+dz*nz)/d;
    const half=Math.sqrt(Math.max(.0001,2+2*(dx*vx+dy*vy+dz*vz)/d));
    const f=clamp((facing+dot)/half,0,1),f4=f*f*f*f,f8=f4*f4;
    const lobe=f8*f8*f8,spot=lobe*(.53+2.42*lobe*lobe*lobe)*fall;
    const diffuse=.36*fall*Math.max(0,facing);
    red+=c[0]*diffuse+spot;green+=.835*(c[1]*diffuse+spot);blue+=.57*(c[2]*diffuse+spot);
   }
   if(spill&&!(pixelPaint&&mat===0)){
    spillAt(spill,env.incident,p,nx,ny,nz,vx,vy,vz,dot,mat===4,c[0],c[1],c[2]);
    red+=spill[0];green+=spill[1];blue+=spill[2];
   }
   const peak=Math.max(red,green,blue),k=peak>.86?255*(.86+.14*(peak-.86)/(peak-.72))/peak:255;
   q.push(red*k,green*k,blue*k);
   // A pane can cover a hundred pixels with only two triangles. Interpolate
   // direction, not colour, and sample the sky after the visibility test.
   if(image)q.push(u,v,transmission*k);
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
   const partMatrix=wheelProjection(q,part);
   const points=damage?.severity||part.occupant&&q.belt?null:projectBody(V,table,part.center,scale,partMatrix,C,D,cr,sr,w,h,near);
   for(let i=0,tri=0;i<V.length;i+=21,tri+=3){
    if(points&&!triangleMayCover(points,indices[tri]*9,indices[tri+1]*9,indices[tri+2]*9,w,h))continue;
    // Share each smooth colour only between vertices of the same material.
    const mat=V[i+6],c=colors[mat]||colors[0];
    let flat=null;
    const smoothColor=mat===0||mat===4||(detailedMetal&&(mat===2||mat===3));
    if(!smoothColor){
     const norm=transform((V[i+3]+V[i+10]+V[i+17])/3,(V[i+4]+V[i+11]+V[i+18])/3,(V[i+5]+V[i+12]+V[i+19])/3),light=.52+.32*Math.max(0,norm[2])+.25*Math.max(0,norm[0]*.57-norm[1]*.36+norm[2]*.73),factor=light*(.58+.42*amb);
     let co=c.map(v=>Math.round(clamp(v*(mat===1?Math.max(factor,.55+.12*amb):factor),0,1)*255));
     if(mat===1&&part.wheel){
      const h=(Math.abs(V[i+1])+Math.abs(V[i+8])+Math.abs(V[i+15]))*(2/3)/S.tireWidth;
      const shade=h<.62 ? .90 : h<.95 ? .98 : .78;
      co[0]*=shade;co[1]*=shade;co[2]*=shade;
     }
     if(mat>=6&&mat<=8){
      const dx=eyeLocal[0]-V[i],dy=eyeLocal[1]-V[i+1],dz=eyeLocal[2]-V[i+2];
      const eyeDot=Math.abs(dx*norm[0]+dy*norm[1]+dz*norm[2])/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1);
      const glint=day*(4+22*(1-eyeDot)**2);
      co[0]+=glint;co[1]+=.95*glint;co[2]+=.87*glint;
     }
     if(mat===9||mat===7||mat===8)co=c.map((v,k)=>Math.max(co[k],Math.round(v*255*(mat===9?.73+.2*amb:.56+.26*amb))));
     if(mat===7&&lightOn)co=co.map((v,i)=>Math.max(v,[136,15,10][i]));
     if(mat===7&&brake)co=co.map((v,i)=>Math.max(v,[245,25,15][i]));
     if(mat===6&&lightOn&&V[i]>0)co=co.map((v,i)=>Math.max(v,[240,227,195][i]));
     if(mat===8&&env.indicators?.[(V[i+1]+V[i+8]+V[i+15])<0?0:1])co=[255,172,35];
     if(mat===14||mat>=17)co=c.map((v,k)=>Math.max(co[k],Math.round(v*(.68+.13*amb)*255)));
     if(lights.length){
      const px=(V[i]+V[i+7]+V[i+14])/3+part.center[0],py=(V[i+1]+V[i+8]+V[i+15])/3+part.center[1];
      let glow=0;for(const l of lights){const dx=l.x-px,dy=l.y-py,dz=l.z-H*.5,d2=dx*dx+dy*dy+dz*dz;glow+=l.power*Math.max(0,1-Math.sqrt(d2)/32)**2/(1+d2*.018);}
      const gain=1+glow*(mat>=6&&mat<=9?.38:.22);
      co[0]=Math.min(255,co[0]*gain+9*glow);co[1]=Math.min(255,co[1]*gain+7*glow);co[2]=Math.min(255,co[2]*gain+4*glow);
     }
     // Under load, the bumper, unlit headlamp glass and grille still
     // receive the brake lights of the car ahead. Use one sample per
     // small rigid face instead of changing the metal LOD on every blink.
     if(spill&&!part.wheel&&(mat===2||mat===3||mat===7||mat===9||mat===10||mat===6&&!lightOn)){
      const p=[0,1,2].map(k=>((V[i+k]+V[i+k+7]+V[i+k+14])/3+part.center[k])*scale[k]);
      const dx=eyeLocal[0]-p[0],dy=eyeLocal[1]-p[1],dz=eyeLocal[2]-p[2],inv=1/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1);
      const dot=(norm[0]*dx+norm[1]*dy+norm[2]*dz)*inv;
      if(dot>0){
       spillAt(spill,env.incident,p,norm[0],norm[1],norm[2],dx*inv,dy*inv,dz*inv,dot,false,c[0],c[1],c[2],mat);
       const strength=mat===10?89:255;
       co[0]+=spill[0]*strength;co[1]+=spill[1]*strength;co[2]+=spill[2]*strength;
      }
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
      if(smoothColor)p=[points[t],points[t+1],points[t+2]];
     }else{
      p=transform(V[k],V[k+1],V[k+2]);for(let n=0;n<3;n++)p[n]=(p[n]+part.center[n])*scale[n];
      if(!part.wheel&&!part.rigid)p=Mesh.deformBody(p,L,W,H,damage);
      else if(part.wheel)p=p.map((v,i)=>v+wheelShift[i]);
      if(part.occupant&&belt){
       const weight=smooth(lap,lap+.57*scale[2],p[2]);
       for(let k=0;k<3;k++)p[k]+=belt[k]*weight;
      }
      q=clipCoord(...p,partMatrix);
     }
     if(smoothColor){
      const dish=part.wheel&&part.center[2]>.1&&(mat===2||mat===3)&&Math.abs(V[k+4])>.8?.64/part.center[2]:0;
      const n=transform(V[k+3]+dish*V[k],V[k+4],V[k+5]+dish*V[k+2]);
      n[0]/=scale[0];n[1]/=scale[1];n[2]/=scale[2];surfaceLighting(q,n,p,mat,c);
      if(mat===0){
       if(pixelPaint)q.push(p[0],p[1],p[2],n[0],n[1],n[2]);
       else if(scuffs&&!part.wheel&&!part.rigid)q.push(p[0],p[1],p[2]);
      }
     }
     projected[index]=q;pts.push(q);
    }
    if(mat===4&&model.transparentGlass){glass.push({pts,co,d:pts.reduce((n,v)=>n+v[2]/Math.max(near,v[3]),0)/3});continue;}
    drawTriangle(pts,co,1,co?0:scraped?.60:1);
   }
  }
  glass.sort((a,b)=>b.d-a.d);for(const f of glass)drawTriangle(f.pts,f.co,.54,f.co?0:1);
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
const blankScuffs=new Float32Array(12);
function scuffData(d){
 if(!d?.scuffs?.length)return blankScuffs;
 const vector=new Float32Array(12);
 for(let i=0;i<Math.min(3,d.scuffs.length);i++){
  const s=d.scuffs[i];
  vector[i*4]=Math.cos(s.angle);vector[i*4+1]=Math.sin(s.angle);
  vector[i*4+2]=s.center;vector[i*4+3]=s.span;
 }
 return vector;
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
const emitPack=new Float32Array(48),emptyCrowns=new Float32Array(8);
function uploadEmitters(lamps){
 emitPack.fill(0);
 if(lamps)for(let i=0;i<lamps.length;i++){
  const p=lamps[i],k=12*i;
  emitPack[k]=p.x;emitPack[k+1]=p.y;emitPack[k+2]=p.z;emitPack[k+3]=p.power;
  emitPack[k+4]=p.fx;emitPack[k+5]=p.fy;emitPack[k+6]=p.cut;emitPack[k+7]=p.focus;
  emitPack[k+8]=p.tint[0];emitPack[k+9]=p.tint[1];emitPack[k+10]=p.tint[2];emitPack[k+11]=p.inv;
 }
 gl.uniform4fv(uniform["uEmit[0]"],emitPack);
}
function draw(env,x,y,a,m,L,W,H,color,player,actor){
 if(!m?.id||!visualModel(m.id)||!env.oblique||!env.ctx?.drawImage)return false;
 const film=clamp(env.weather?.rain||0,0,1);
 env={...env,sunVector:localSun(env.sunlight,a),daylight:clamp(env.sunlight?.level??env.ambient??1,0,1),film,cloud:clamp((env.weather?.cloud||0)+.9*film+(env.weather?.mist||0),0,1)};
 const spec=visualModel(m.id).spec,boundH=spec.trackOnly?H*spec.pantographHeight/spec.height:H;
 const q=projection(env,x,y,a,L,W,boundH,actor);if(!q)return true; // known body outside the frustum, not a generic car
 env.canopy=treeProbes(env,q,x,y,a,player);
 env.exposure=clamp(env.skyVisibility??1,0,1);env.frost=clamp(env.snow||0,0,1);
 if(!env.preview&&(player||actor?.damage))
  contactFrame(q,actor?.damage||(player?env.g?.damage:null),player&&!env.mirror?env.g?.suspension:null,env.visualT??env.g?.worldT);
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
  const surface=env.pressure&&!env.preview&&(env.surfaceDpr??env.dpr??1)<=1?(env.surfaceBudget||224):512;
  if(canvas.width!==surface||canvas.height!==surface){canvas.width=surface;canvas.height=surface;}
  const extent=Math.max(q.w,q.h),close=player||env.preview,cap=Math.min(surface,env.mirror?128:close?512:extent>224?448:env.quality===0?224:320);
  const resolution=Math.min(cap,Math.max(24,Math.ceil(extent*(q.complete?Math.min(1,(env.dpr||1)*1.35):1)*(env.pressure&&!env.preview?(close?Math.min(2,Math.max(1.15,env.dpr||1)):1):close?1.75:1.15))));
  const width=Math.max(8,Math.round(resolution*q.w/Math.max(q.w,q.h))),height=Math.max(8,Math.round(resolution*q.h/Math.max(q.w,q.h)));
  // Render into the upper-left region of a fixed-size surface. Resizing a
  // WebGL drawing buffer for every actor forces expensive reallocations.
  const bottom=canvas.height-height;
  gl.viewport(0,bottom,width,height);gl.scissor(0,bottom,width,height);gl.depthMask(true);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  const {model,parts}=get(m.id,q.complete&&extent*(env.dpr||1)<112?"traffic":!env.mirror&&(env.preview||(env.quality>0&&(close||extent>150)))?"high":!env.mirror&&(close||extent>95)?"low":"traffic"),S=model.spec;
  const id=actor?.id??(player?"player":m.id),person=occupantHash(id);
  const damage=q.compression||actor?.damage||(player?env.g?.damage:null),severity=clamp(damage?.severity||0,0,.98),damageAngle=Number.isFinite(damage?.angle)?damage.angle:0;
  gl.uniform4fv(uniform.uDamage,[severity,Math.cos(damageAngle),Math.sin(damageAngle),Number.isFinite(damage?.lever)?damage.lever:0]);
  gl.uniform3fv(uniform.uDimensions,[L,W,H]);
  gl.uniform4fv(uniform["uScuff[0]"],scuffData(damage));
  gl.uniformMatrix4fv(uniform.uClip,false,q.matrix);gl.uniform3fv(uniform.uScale,[L/S.length,W/S.width,H/S.height]);gl.uniform3fv(uniform["uColor[0]"],vehiclePalette(color,person));gl.uniform1fv(uniform["uGloss[0]"],vehicleGloss());
  const eye=env.camera.eye||{},vx=(eye.x??(x-12*Math.cos(env.yaw||0)))-x,vy=(eye.y??(y-12*Math.sin(env.yaw||0)))-y,ca=Math.cos(a),sa=Math.sin(a);
  gl.uniform3fv(uniform.uView,[vx*ca+vy*sa,-vx*sa+vy*ca,eye.z||6]);
  const materials=env.materials||{},probes=materials.probes||[],lights=materials.lights||[];
  gl.uniform4fv(uniform.uPose,[x,y,ca,sa]);
  gl.uniform4fv(uniform["uCrown[0]"],env.canopy||emptyCrowns);
  gl.uniform2f(uniform.uExposure,env.exposure,env.frost);
  gl.uniform2f(uniform.uTyreScale,1/(S.tireRadius||1),2/(S.tireWidth||1));
  gl.uniform4fv(uniform['uProbeRect[0]'],[0,1].flatMap(i=>{const b=probes[i];return b?[b.x,b.y,b.x+b.w,b.y+b.h]:[0,0,0,0];}));
  gl.uniform2fv(uniform.uProbeHeight,[probes[0]?.height||0,probes[1]?.height||0]);
  gl.uniform3fv(uniform['uProbeColor[0]'],[0,1].flatMap(i=>probes[i]?rgb(probes[i].color):[0,0,0]));
  gl.uniform3fv(uniform['uPoint[0]'],[0,1].flatMap(i=>{const l=lights[i];if(!l)return [0,0,0];const dx=l.x-x,dy=l.y-y;return [dx*ca+dy*sa,-dx*sa+dy*ca,l.z];}));
  uploadEmitters(env.incident);
  gl.uniform2fv(uniform.uPointPower,[lights[0]?.power||0,lights[1]?.power||0]);
  gl.uniform3fv(uniform.uLight,env.sunVector||[.7,-.5,.9]);gl.uniform1f(uniform.uAmbient,clamp(env.ambient??1,.1,1));gl.uniform3f(uniform.uSky,env.daylight,env.film,env.cloud);
  const parked=!player&&actor?.site!==undefined;gl.uniform1f(uniform.uBrake,!parked&&(player?!!env.g?.braking:!!actor?.braking)?1:0);gl.uniform1f(uniform.uLights,!parked&&!env.preview&&(env.sunlight?.level<.65||env.weather?.rain>.05)?1:0);
  const steering=clamp(player?(env.g?.visualSteering??env.g?.steering??0):actor?.steering||0,-1,1),limits=Mesh.steeringFor(S);
  const roll=wheelRoll(env,S,player,actor);
  // Glass mixes its tint with the already drawn cabin, not the map underneath.
  // Final glazing alpha is always one: an empty cabin ray cannot expose asphalt.
  gl.uniform1f(uniform.uGlassAlpha,1);
  gl.uniform2fv(uniform.uIndicators,env.indicators||[0,0]);
  const occupied=!env.preview&&!(player&&env.g?.playerAvatar?.outside)&&(player||actor?.site===undefined&&!actor?.parked&&!actor?.onRecoveryBed&&(!actor?.recoveryBody||actor?.occupied)&&!actor?.loaded);
  const drawParts=[...parts.filter(p=>!p.glass)];if(model.transparentGlass&&occupied)drawParts.push(occupantPart(S,person%3!==0,(person>>>12)%4,(!env.mirror&&!env.pressure&&(player||extent>115))?"high":"low"));if(Math.max(q.w,q.h)>45)drawParts.push(platePart(S,S.trackOnly?"line:"+(actor?.name||"1"):id));drawParts.push(...parts.filter(p=>p.glass));
  let currentProjection=q.matrix,beltSet=false;
  const lap=((S.seat?.[2]??(S.id==="zuk"?1.146:S.id==="126p"?.563:.599))+.027)*H/S.height;
  gl.uniform4f(uniform.uBelt,0,0,0,0);
  for(const part of drawParts){
   if(part.occupant&&q.belt){gl.uniform4f(uniform.uBelt,...q.belt,lap);beltSet=true;}
   else if(beltSet){gl.uniform4f(uniform.uBelt,0,0,0,0);beltSet=false;}
   const matrix=wheelProjection(q,part);
   if(matrix!==currentProjection){gl.uniformMatrix4fv(uniform.uClip,false,matrix);currentProjection=matrix;}
   if(part.glass){gl.enable(gl.BLEND);gl.blendColor(0,0,0,.54);gl.blendFuncSeparate(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA,gl.ONE,gl.ZERO);gl.depthMask(false);}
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
root.DrivingAuthoredRenderer.spillAt=spillAt;
})(globalThis);

