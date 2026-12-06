/* TRENERKI original vehicle geometry. Authored in metres; +X forward, +Y right, +Z up.
No external models, photographic textures or runtime libraries. */
(function(root){"use strict";
const spec=Object.freeze({id:"126p",variant:"Polski Fiat 126p 650 — early 1977 body",length:3.054,width:1.377,height:1.335,wheelbase:1.840,frontOverhang:.529,rearOverhang:.685,frontTrack:1.142,rearTrack:1.203,clearance:.144,curbMassKg:600,payloadKg:320,powerKw:17.65,torqueNm:42.5,displacementCm3:652,drive:"RWD",enginePosition:"rear",gears:4,topKmh:105,zeroTo100Seconds:51,turnCircleM:8.6,fuelCapacityL:21,consumptionL100km:7.1,tireWidth:.135,tireRadius:.2604,doors:2,seats:4,sourceUrls:["https://webshop.fiat500126.com/downloads/datenblatt_126_650.pdf","https://magazynauto.pl/wiadomosci/polski-fiat-126p-650-badanie-drogowe-motoru-z-1979-roku%2Caid%2C1861","https://muzeumgryf.pl/eksponaty/polski-fiat-126p-maluch-1977-r/","https://www.autocentrum.pl/dane-techniczne/fiat/126p-maluch/hatchback-3d/silnik-benzynowy-0.65-24km-1977-2001/","https://www.otomoto.pl/news/fiat-126p","https://dzieje.pl/rozmaitosci/nowy-maluch-po-34-latach-odnaleziony-w-garazu"]});
const materials=[["paint","#e6b54f",.52],["tire","#25272a",.04],["steel","#9da6ac",.45],["chrome","#c4ccd0",.84],["glass","#567784",.76],["seal","#20272b",.10],["lamp","#e6e2d1",.68],["red","#b22b22",.55],["amber","#c97a24",.50],["plate","#ecebe4",.25],["vent","#363936",.13],["underbody","#383a38",.06],["badge","#323f48",.25],["interior","#4a4842",.08]];
const M={paint:0,tire:1,steel:2,chrome:3,glass:4,seal:5,lamp:6,red:7,amber:8,plate:9,vent:10,underbody:11,badge:12,interior:13};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
function builder(name,center=[0,0,0],wheel=null){
 const data=[];let triangles=0;
 function tri(a,b,c,m,out){
  let n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-9)return;n=unit(n);
  if(out&&dot(n,out)<0){[b,c]=[c,b];n=n.map(v=>-v);}
  for(const p of [a,b,c])data.push(...p,...n,m);triangles++;
 }
 const quad=(a,b,c,d,m,out)=>{tri(a,b,c,m,out);tri(a,c,d,m,out);};
 function plate(points,m,out){for(let i=1;i<points.length-1;i++)tri(points[0],points[i],points[i+1],m,out);}
 function box(x0,x1,y0,y1,z0,z1,m){
  const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  for(const [indices,n] of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,1,5,4],[0,-1,0]],[[1,2,6,5],[1,0,0]],[[2,3,7,6],[0,1,0]],[[3,0,4,7],[-1,0,0]]])quad(...indices.map(i=>p[i]),m,n);
 }
 function strip(a,b,width,m,normal=[0,0,1]){const d=unit(sub(b,a)),p=unit(cross(d,normal)).map(x=>x*width/2),add=(a,b,s)=>a.map((x,i)=>x+s*b[i]);quad(add(a,p,1),add(b,p,1),add(b,p,-1),add(a,p,-1),m,normal);}
 return {tri,quad,plate,box,strip,finish:()=>({name,center,wheel,vertices:new Float32Array(data),triangles})};
}
const front=spec.length/2-spec.frontOverhang,rear=front-spec.wheelbase;
function build126p(detail="high"){
 const B=builder("body"),S=spec,R=S.tireRadius,arch=R+.026;
 // x, half-width and shoulder height: authored control sections based on
 // early 126p photos, not surveyed factory body-surface coordinates.
 const shape=[[-1.491,.594,.638],[-1.45,.632,.674],[-1.37,.668,.704],[-1.15,.686,.805],[-.94,.6885,.787],[-.73,.686,.759],[-.35,.684,.755],[.10,.684,.755],[.58,.684,.755],[.82,.683,.743],[1.15,.677,.728],[1.38,.651,.697],[1.47,.613,.669],[1.493,.585,.644]];
 const sample=(x,col)=>{let i=1;while(i<shape.length-1&&x>shape[i][0])i++;const a=shape[i-1],b=shape[i];return mix(a[col],b[col],clamp((x-a[0])/(b[0]-a[0]),0,1));};
 const sill=.18,bottom=x=>{let z=sill;for(const a of [front,rear]){const d=Math.abs(x-a);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return Math.min(sample(x,2)-.075,z);};
 const xs=new Set(shape.map(p=>p[0])),n=detail==="high"?16:8;
 for(const a of [front,rear]){for(let j=0;j<=n;j++)xs.add(a+arch*Math.cos(Math.PI*j/n)*.9999);xs.add(a-arch-.002);xs.add(a+arch+.002);}
 const sorted=[...xs].filter(x=>x>=shape[0][0]&&x<=shape.at(-1)[0]).sort((a,b)=>a-b);
 const section=(x,side)=>{const w=sample(x,1),z=sample(x,2),b=bottom(x);return [[x,side*w*.92,b],[x,side*w*.991,Math.min(z-.055,b+.044)],[x,side*w,Math.max(b+.046,z-.19)],[x,side*w*.989,z-.072],[x,side*w*.961,z-.020],[x,side*w*.875,z],[x,side*w*.54,z+.012],[x,0,z+.014]];};
 for(let i=0;i<sorted.length-1;i++)for(const side of [-1,1]){const a=section(sorted[i],side),b=section(sorted[i+1],side);for(let j=0;j<a.length-1;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side*(j<5?1:.15),j<3?0:.7]);}
 for(const [x,normal] of [[shape[0][0],[-1,0,0]],[shape.at(-1)[0],[1,0,0]]]){const a=section(x,-1),b=section(x,1);for(let j=0;j<a.length-1;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,normal);}
 B.box(-1.26,1.26,-.42,.42,.144,.183,M.underbody);
 // Cabin: separate sloping screens, front door glass, small vent pane and
 // rear quarter glass. Only the actual window divisions have pillars.
 const cabin=[[-1.136,.596,.800,-.713,.520,1.276],[-.69,.632,.766,-.64,.541,1.318],[-.38,.635,.759,-.38,.548,1.327],[-.20,.636,.758,-.20,.551,1.329],[.20,.635,.758,.19,.549,1.327],[.42,.630,.759,.24,.533,1.302],[.648,.618,.760,.279,.516,1.270]];
 const base=(r,s)=>[r[0],s*r[1],r[2]],roof=(r,s)=>[r[3],s*r[4],r[5]];
 const panel=(a,b,c,d,normal)=>{
  B.quad(a,b,c,d,M.paint,normal);
  const p=(u,v)=>lerp(lerp(a,b,u),lerp(d,c,u),v).map((x,i)=>x+normal[i]*.004);
  const glass=(u0,u1,v0,v1,m,offset=0)=>{const pts=[p(u0,v0),p(u1,v0),p(u1,v1),p(u0,v1)].map(q=>q.map((x,i)=>x+normal[i]*offset));B.quad(...pts,m,normal);};return {glass,p};
 };
 for(const side of [-1,1])for(let i=0;i<cabin.length-1;i++){
  const a=cabin[i],b=cabin[i+1],normal=unit([0,side,.18]),p=panel(base(a,side),base(b,side),roof(b,side),roof(a,side),normal);
  const start=[0,2,5].includes(i)?.07:0,end=[1,4,5].includes(i)?.07:0;
  p.glass(start,1-end,.10,.90,M.seal,.004);p.glass(start?start+.025:0,end?1-end-.025:1,.14,.86,M.glass,.008);
 }
 for(const [r,sign] of [[cabin[0],-1],[cabin.at(-1),1]]){
  const normal=unit([sign,0,.65]),p=panel(base(r,-1),base(r,1),roof(r,1),roof(r,-1),normal);
  p.glass(.065,.935,.09,.91,M.seal,.004);p.glass(.085,.915,.13,.87,M.glass,.009);
  if(sign===1)for(const y of [.25,.66])B.strip(p.p(y,.12),p.p(y+.21,.25),.014,M.seal,normal);
 }
 for(let i=0;i<cabin.length-1;i++)for(const side of [-1,1]){
  const a=roof(cabin[i],side),b=roof(cabin[i+1],side),c=[b[0],0,Math.min(S.height,b[2]+.006)],d=[a[0],0,Math.min(S.height,a[2]+.006)];B.quad(a,b,c,d,M.paint,[0,side*.20,1]);
 }
 const vertical=(x,y0,y1,z0,z1,m,sign)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[sign,0,0]);
 for(const sign of [-1,1]){
  const x=sign*1.496;B.box(sign<0?-1.527:1.492,sign<0?-1.492:1.527,-.596,.596,.327,.395,M.chrome);
  B.box(sign<0?-1.517:1.495,sign<0?-1.495:1.517,-.585,.585,.347,.358,M.seal);
  for(const side of [-1,1]){
   const y=side*(sign===1?.435:.543);
   if(sign===1){vertical(x+.003,y-.106,y+.106,.510,.645,M.seal,1);vertical(x+.006,y-.094,y+.094,.521,.634,M.lamp,1);for(let i=0;i<5;i++)vertical(x+.008,y-.078+i*.033,y-.075+i*.033,.529,.627,M.steel,1);vertical(x+.007,y-.073,y+.073,.427,.477,M.amber,1);}
   else{vertical(x-.003,y-.055,y+.055,.416,.635,M.seal,-1);vertical(x-.007,y-.047,y+.047,.429,.529,M.red,-1);vertical(x-.007,y-.047,y+.047,.535,.624,M.amber,-1);}
  }
  const z=sign===1?.276:.452;vertical(x+sign*.009,-.20,.20,z,z+.087,M.plate,sign);
  for(let i=0;i<7;i++)vertical(x+sign*.011,-.145+i*.041,-.131+i*.041,z+.019,z+.068,M.badge,sign);
 }
 vertical(1.501,-.038,.038,.574,.603,M.badge,1);
 // Two groups of vertical vents on sloped engine lid.
 for(const side of [-1,1])for(let j=0;j<13;j++){const y=side*.295+(j-6)*.015;B.quad([-1.340,y-.004,.735],[-1.340,y+.004,.735],[-1.190,y+.004,.805],[-1.190,y-.004,.805],M.vent,[-.45,0,1]);}
 for(const side of [-1,1]){
  const y=side*.6875,path=[[-.38,y,.752],[-.39,y,.235],[-.33,y,.209],[.55,y,.209],[.605,y,.250],[.623,y,.750]];
  for(let i=1;i<path.length;i++)B.strip(path[i-1],path[i],.009,M.seal,[0,side,0]);
  const y0=side>0?.680:-.6885,y1=side>0?.6885:-.680;
  B.box(-.32,-.207,y0,y1,.686,.711,M.seal);B.box(-.30,-.222,y0,y1,.693,.707,M.chrome);
  B.strip([-1.28,y,.595],[1.34,y,.599],.009,M.chrome,[0,side,0]);
  for(let j=0;j<7;j++){const x=-.97+j*.026;B.quad([x,y,.681],[x+.012,y,.681],[x+.029,y,.719],[x+.017,y,.719],M.vent,[0,side,0]);}
  B.box(.565,.631,side>0?.602:-.677,side>0?.677:-.602,.820,.866,M.seal);
 }
 const parts=[B.finish()];
 function wheel(side,axle,track,frontWheel){
  const center=[axle,side*track/2,R],W=builder(frontWheel?"front-wheel":"rear-wheel",center,{side,front:frontWheel}),half=S.tireWidth/2,segments=detail==="high"?40:20;
  const profile=[[-half*.72,.161],[-half*.94,.200],[-half,.232],[-half*.82,.253],[-half*.55,R],[half*.55,R],[half*.82,.253],[half,.232],[half*.94,.200],[half*.72,.161]],p=(r,y,t)=>[r*Math.cos(t),y,r*Math.sin(t)];
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){const t=i*Math.PI*2/segments,u=(i+1)*Math.PI*2/segments,a=profile[j],b=profile[j+1],normal=unit([Math.cos((t+u)/2),j<4?-.5:j>5?.5:0,Math.sin((t+u)/2)]);W.quad(p(a[1],a[0],t),p(a[1],a[0],u),p(b[1],b[0],u),p(b[1],b[0],t),M.tire,normal);}
  for(const s of [-1,1]){
   const y=s*half*.76;
   for(let i=0;i<segments;i++){const t=i*Math.PI*2/segments,u=(i+1)*Math.PI*2/segments;W.tri([0,y,0],p(.162,y,t),p(.162,y,u),M.steel,[0,s,0]);W.quad(p(.128,y+s*.001,t),p(.162,y+s*.001,t),p(.162,y+s*.001,u),p(.128,y+s*.001,u),M.chrome,[0,s,0]);W.tri([0,y+s*.012,0],p(.057,y+s*.009,t),p(.057,y+s*.009,u),M.chrome,[0,s,0]);}
   for(let j=0;j<8;j++){const a=j*Math.PI/4,cx=.108*Math.cos(a),cz=.108*Math.sin(a);W.plate(Array.from({length:12},(_,i)=>[cx+.013*Math.cos(i*Math.PI/6),y+s*.003,cz+.013*Math.sin(i*Math.PI/6)]),M.vent,[0,s,0]);}
  }return W.finish();
 }
 for(const side of [-1,1]){parts.push(wheel(side,front,S.frontTrack,true));parts.push(wheel(side,rear,S.rearTrack,false));}
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials};
}
// The measured turning diameter constrains an approximate Ackermann geometry.
function steeringFor(s=spec){const outerCenter=s.turnCircleM/2-s.tireWidth/2,radius=Math.sqrt(Math.max(.1,outerCenter**2-s.wheelbase**2))-s.frontTrack/2;return {rearAxleRadius:radius,centerAngle:Math.atan(s.wheelbase/radius),innerAngle:Math.atan(s.wheelbase/(radius-s.frontTrack/2)),outerAngle:Math.atan(s.wheelbase/(radius+s.frontTrack/2))};}
const api={spec,materials,build126p,steeringFor,models:{"126p":{spec,build:build126p}}};
if(typeof module!=="undefined"&&module.exports)module.exports=api;root.DrivingAuthoredMesh=api;
})(typeof globalThis!=="undefined"?globalThis:this);
