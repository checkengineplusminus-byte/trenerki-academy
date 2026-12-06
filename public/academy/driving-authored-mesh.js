/* TRENERKI original vehicle geometry. Authored in metres; +X forward, +Y right, +Z up.
No external models, photographic textures or runtime libraries. */
(function(root){"use strict";
const spec=Object.freeze({id:"126p",variant:"Polski Fiat 126p 650 — early 1977 body",length:3.054,width:1.377,height:1.335,wheelbase:1.840,frontOverhang:.529,rearOverhang:.685,frontTrack:1.142,rearTrack:1.203,clearance:.144,curbMassKg:600,payloadKg:320,powerKw:17.65,torqueNm:42.5,displacementCm3:652,drive:"RWD",enginePosition:"rear",gears:4,topKmh:105,zeroTo100Seconds:51,turnCircleM:8.6,fuelCapacityL:21,consumptionL100km:7.1,tireWidth:.135,tireRadius:.2604,doors:2,seats:4,sourceUrls:["https://webshop.fiat500126.com/downloads/datenblatt_126_650.pdf","https://magazynauto.pl/wiadomosci/polski-fiat-126p-650-badanie-drogowe-motoru-z-1979-roku%2Caid%2C1861","https://muzeumgryf.pl/eksponaty/polski-fiat-126p-maluch-1977-r/","https://www.autocentrum.pl/dane-techniczne/fiat/126p-maluch/hatchback-3d/silnik-benzynowy-0.65-24km-1977-2001/","https://www.otomoto.pl/news/fiat-126p","https://dzieje.pl/rozmaitosci/nowy-maluch-po-34-latach-odnaleziony-w-garazu"]});
const materials=[["paint","#e6b54f",.52],["tire","#25272a",.04],["steel","#9da6ac",.45],["chrome","#c4ccd0",.84],["glass","#567784",.76],["seal","#20272b",.10],["lamp","#e6e2d1",.68],["red","#b22b22",.55],["amber","#c97a24",.50],["plate","#101214",.10],["vent","#363936",.13],["underbody","#383a38",.06],["badge","#323f48",.25],["interior","#4a4842",.08],["plateInk","#eeeae0",.12],["rimCream","#d6cdb5",.28]];
const M={paint:0,tire:1,steel:2,chrome:3,glass:4,seal:5,lamp:6,red:7,amber:8,plate:9,vent:10,underbody:11,badge:12,interior:13,plateInk:14,rimCream:15};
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
  // Individual plate mesh supplied by renderer.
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

// Body stations in metres from reference photographs. The original surfacing,
// not a factory CAD scan; published dimensions are separate from estimates.
const spec125p=Object.freeze({"id":"125p","variant":"Polski Fiat 125p MR75 1500","length":4.226,"width":1.63,"height":1.44,"wheelbase":2.506,"frontOverhang":0.67,"rearOverhang":1.05,"frontTrack":1.298,"rearTrack":1.275,"curbMassKg":970,"payloadKg":400,"powerKw":55.2,"torqueNm":115,"displacementCm3":1481,"drive":"RWD","enginePosition":"front","gears":4,"topKmh":155,"zeroTo100Seconds":18,"turnCircleM":10.6,"fuelCapacityL":45,"consumptionL100km":8.5,"tireWidth":0.165,"tireRadius":0.2971,"doors":4,"seats":5,"estimated":["turnCircleM","payloadKg","consumptionL100km"],"sourceUrls":["https://classicautomag.pl/ca.classic/zagraniczne-marzenia-471611","https://www.autocentrum.pl/dane-techniczne/fiat/125p/sedan/silnik-benzynowy-1.5-70km-1967-1983/","https://polska-motoryzacja.5v.pl/fso.htm","https://www.auto-swiat.pl/klasyki/polski-fiat-125p-mr-75-marzenie-polakow/k45fctx"]});
const specPolonez=Object.freeze({"id":"polonez","variant":"FSO Polonez MR78 1500 5d","length":4.272,"width":1.651,"height":1.379,"wheelbase":2.509,"frontOverhang":0.742,"rearOverhang":1.021,"frontTrack":1.314,"rearTrack":1.292,"curbMassKg":1140,"payloadKg":400,"powerKw":55,"torqueNm":115,"displacementCm3":1481,"drive":"RWD","enginePosition":"front","gears":4,"topKmh":150,"zeroTo100Seconds":17.5,"turnCircleM":11,"fuelCapacityL":45,"consumptionL100km":9.6,"tireWidth":0.165,"tireRadius":0.2971,"doors":5,"seats":5,"estimated":[],"sourceUrls":["https://www.forumsamochodowe.pl/dane-techniczne/15125-fso-polonez-i-1-5-mt-75-km-hatchback","https://www.autocentrum.pl/dane-techniczne/fso/polonez/hatchback/silnik-benzynowy-1.3-65km-1978-1980/","https://www.autocentrum.pl/spalanie/fso/polonez/hatchback/silnik-benzynowy-1.5-75km-1978-1988/","https://commons.wikimedia.org/wiki/Category:FSO_Polonez_MR%2778","https://opcwaw.blogspot.com/2013/09/1982-fso-polonez-1500.html"]});
function classicWheels(S,detail){
 const parts=[],R=S.tireRadius,half=S.tireWidth/2,n=detail==="high"?40:20,front=S.length/2-S.frontOverhang,rear=front-S.wheelbase;
 const rim=.1651,p=(r,y,t)=>[r*Math.cos(t),y,r*Math.sin(t)];
 for(const [axle,track,isFront] of [[rear,S.rearTrack,false],[front,S.frontTrack,true]])for(const side of [-1,1]){
  const W=builder(isFront?"front-wheel":"rear-wheel",[axle,side*track/2,R],{side,front:isFront});
  const section=[[-half*.72,rim],[-half*.94,R*.74],[-half,R*.86],[-half*.89,R*.96],[-half*.62,R],[half*.62,R],[half*.89,R*.96],[half,R*.86],[half*.94,R*.74],[half*.72,rim]];
  for(let j=0;j<section.length-1;j++)for(let i=0;i<n;i++){
   const t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n,a=section[j],b=section[j+1];
   W.quad(p(a[1],a[0],t),p(a[1],a[0],u),p(b[1],b[0],u),p(b[1],b[0],t),M.tire,unit([Math.cos((t+u)/2),j<4?-.5:j>5?.5:0,Math.sin((t+u)/2)]));
  }
  for(const q of [-1,1]){
   const y=q*half*.74,cap=S.id==="125p"?.105:.075;
   for(let i=0;i<n;i++){
    const t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n;
    W.tri([0,y,0],p(rim,y,t),p(rim,y,u),M.steel,[0,q,0]);
    W.quad(p(rim*.80,y+q*.003,t),p(rim,y+q*.003,t),p(rim,y+q*.003,u),p(rim*.80,y+q*.003,u),M.chrome,[0,q,0]);
    W.tri([0,y+q*.022,0],p(cap,y+q*.012,t),p(cap,y+q*.012,u),M.chrome,[0,q,0]);
   }
   for(let j=0;j<8;j++){
    const a=j*Math.PI/4,cx=.127*Math.cos(a),cz=.127*Math.sin(a);
    W.plate(Array.from({length:10},(_,i)=>[cx+.016*Math.cos(i*Math.PI/5),y+q*.005,cz+.010*Math.sin(i*Math.PI/5)]),M.vent,[0,q,0]);
   }
  }parts.push(W.finish());
 }return parts;
}
function buildClassic(S,detail){
 const B=builder("body"),polo=S.id==="polonez",L=S.length/2,W=S.width/2,H=S.height,R=S.tireRadius,front=L-S.frontOverhang,rear=front-S.wheelbase,arch=R+.045;
 // Distinct silhouettes: 125p has separate horizontal boot and more upright C pillar;
 // the MR78 has a lower wedge bonnet and a long slanted tailgate.
 const shape=polo?[[-L+.06,.728,.772],[-2.02,.790,.835],[-1.83,.815,.860],[-1.55,W,.867],[-1.23,W,.859],[-.86,.822,.846],[0,.821,.833],[.75,.821,.817],[1.34,.820,.780],[1.78,.805,.704],[L-.12,.765,.667],[L-.06,.725,.643]]:
 [[-L+.055,.730,.822],[-2.00,.793,.862],[-1.80,.811,.875],[-1.32,W,.875],[-.90,W,.857],[0,.810,.844],[.82,.809,.841],[1.40,W,.824],[1.78,.804,.797],[L-.12,.780,.780],[L-.055,.733,.757]];
 const sample=(x,col)=>{let i=1;while(i<shape.length-1&&x>shape[i][0])i++;const a=shape[i-1],b=shape[i];return mix(a[col],b[col],clamp((x-a[0])/(b[0]-a[0]),0,1));};
 const sill=polo?.205:.225,bottom=x=>{let z=sill;for(const a of [front,rear]){let d=Math.abs(x-a);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return Math.min(sample(x,2)-.07,z);};
 const xs=new Set(shape.map(r=>r[0])),n=detail==="high"?16:8;
 for(const a of [front,rear]){for(let j=0;j<=n;j++)xs.add(a+arch*Math.cos(Math.PI*j/n)*.9999);xs.add(a-arch-.003);xs.add(a+arch+.003);}
 const sorted=[...xs].filter(x=>x>=shape[0][0]&&x<=shape.at(-1)[0]).sort((a,b)=>a-b);
 const section=(x,side)=>{const w=sample(x,1),z=sample(x,2),b=bottom(x);return [[x,side*w*.92,b],[x,side*w*.995,Math.min(z-.055,b+.05)],[x,side*w,Math.max(b+.055,z-.23)],[x,side*w*.995,z-.092],[x,side*w*.971,z-.025],[x,side*w*.86,z],[x,side*w*.50,z+.017],[x,0,z+.020]];};
 for(let i=0;i<sorted.length-1;i++)for(const side of [-1,1]){
  const a=section(sorted[i],side),b=section(sorted[i+1],side);
  for(let j=0;j<a.length-1;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side*(j<5?1:.15),j<3?0:.7]);
 }
 for(const [x,normal] of [[shape[0][0],[-1,0,0]],[shape.at(-1)[0],[1,0,0]]]){
  const a=section(x,-1),b=section(x,1);for(let j=0;j<a.length-1;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,normal);
 }
 B.box(-L*.83,L*.83,-W*.64,W*.64,.165,.22,M.underbody);
 // Six longitudinal stations align separate B pillars, doors and hatch glass.
 const cabin=polo?[[-1.94,.690,.865,-1.04,.570,H-.065],[-1.26,.738,.858,-.98,.619,H-.016],[-.50,.763,.849,-.48,.644,H-.006],[.12,.765,.838,.12,.641,H-.008],[.68,.740,.818,.64,.602,H-.055],[1.04,.708,.817,.47,.586,H-.093]]:
 [[-1.30,.700,.875,-.86,.584,H-.074],[-.83,.742,.859,-.74,.650,H-.024],[-.25,.760,.851,-.24,.680,H-.006],[.12,.762,.850,.12,.680,H-.007],[.58,.744,.849,.54,.646,H-.037],[.92,.707,.845,.59,.606,H-.077]];
 // Keep roof stations monotonically ordered to avoid folded front pillar.
 if(polo){cabin[4][3]=.42;cabin[5][3]=.64;}else{cabin[4][3]=.43;cabin[5][3]=.62;}
 const base=(r,s)=>[r[0],s*r[1],r[2]],roof=(r,s)=>[r[3],s*r[4],r[5]];
 function panel(a,b,c,d,normal){
  B.quad(a,b,c,d,M.paint,normal);
  const p=(u,v)=>lerp(lerp(a,b,u),lerp(d,c,u),v);
  function pane(u0,u1,v0,v1,m,eps){const pts=[p(u0,v0),p(u1,v0),p(u1,v1),p(u0,v1)].map(q=>q.map((x,i)=>x+normal[i]*eps));B.quad(...pts,m,normal);}
  return {p,pane};
 }
 for(const side of [-1,1])for(let i=0;i<cabin.length-1;i++){
  const a=cabin[i],b=cabin[i+1],normal=unit([0,side,.23]),P=panel(base(a,side),base(b,side),roof(b,side),roof(a,side),normal);
  if(i===0&&polo){P.pane(.30,.92,.08,.87,M.vent,.010);for(let j=1;j<=7;j++){const v=j*.105;B.strip(P.p(.36,v).map((x,a)=>x+normal[a]*.013),P.p(.86,v).map((x,a)=>x+normal[a]*.013),.007,M.steel,normal);}continue;}
  if(i===0&&!polo)continue;
  const trim=polo?M.seal:M.chrome,u0=i===1||i===3?.08:.012,u1=i===2||i===4?.92:.988;
  P.pane(u0,u1,.07,.94,trim,.006);P.pane(u0+.013,u1-.013,.11,.90,M.glass,.010);
 }
 for(const [r,end] of [[cabin[0],-1],[cabin.at(-1),1]]){
  const normal=unit([end,0,polo?.95:.67]),P=panel(base(r,-1),base(r,1),roof(r,1),roof(r,-1),normal);
  P.pane(.055,.945,.07,.94,polo?M.seal:M.chrome,.006);P.pane(.077,.923,.105,.905,M.glass,.011);
  if(end===1||polo)for(const u of end===1?[.27,.63]:[.42])B.strip(P.p(u,.12).map((x,i)=>x+normal[i]*.016),P.p(u+.23,.22).map((x,i)=>x+normal[i]*.016),.014,M.seal,normal);
 }
 for(let i=0;i<cabin.length-1;i++)for(const side of [-1,1]){
  const a=roof(cabin[i],side),b=roof(cabin[i+1],side);
  B.quad(a,b,[b[0],0,Math.min(H,b[2]+.008)],[a[0],0,Math.min(H,a[2]+.008)],M.paint,[0,side*.20,1]);
 }
 const plate=(x,y0,y1,z0,z1,m,end)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[end,0,0]);
 const disc=(x,y,z,r,m,end)=>B.plate(Array.from({length:detail==="high"?32:16},(_,i)=>[x,y+r*Math.cos(i*2*Math.PI/(detail==="high"?32:16)),z+r*Math.sin(i*2*Math.PI/(detail==="high"?32:16))]),m,[end,0,0]);
 // Full-width black grille, four round lamps; different bezels and bumpers.
 const xf=shape.at(-1)[0]+.007,xr=shape[0][0]-.007;
 plate(xf,-.676,.676,polo?.444:.49,polo?.638:.739,M.seal,1);
 for(let j=0;j<6;j++)plate(xf+.004,-.665,.665,(polo?.454:.50)+j*.032,(polo?.454:.50)+j*.032+.008,M.steel,1);
 for(const side of [-1,1])for(const y of [.39,.57]){
  const z=polo?.542:.613,r=polo?.081:.088;disc(xf+.008,side*y,z,r+.012,M.seal,1);disc(xf+.012,side*y,z,r+.004,M.chrome,1);disc(xf+.016,side*y,z,r-.006,M.lamp,1);disc(xf+.018,side*y,z,r*.62,M.lamp,1);
 }
 for(const side of [-1,1]){
  const y=side*.717,z=polo?.510:.568;
  plate(xf+.010,y-.036,y+.036,z-.061,z+.061,M.amber,1);
  if(!polo)plate(xf+.012,y-.033,y+.033,z-.060,z-.010,M.lamp,1);
  const rearY=side*.576,rz=polo?.625:.665,h=polo?.156:.142;
  plate(xr-.002,rearY-.166,rearY+.166,rz-h/2-.009,rz+h/2+.009,M.seal,-1);
  plate(xr-.006,rearY-.156,rearY+.156,rz-h/2,rz-.006,M.red,-1);
  plate(xr-.007,rearY-.156,rearY+.156,rz+.002,rz+h/2,M.amber,-1);
  const inner=rearY-side*.109;plate(xr-.010,inner-.039,inner+.039,rz+.003,rz+h/2,M.lamp,-1);
 }
 for(const end of [-1,1]){
  const edge=end*L,inside=end*(L-(polo?.14:.105)),x0=Math.min(edge,inside),x1=Math.max(edge,inside);
  const lo=polo?.30:.345,hi=polo?.455:.405;
  B.box(x0,x1,-W*.985,W*.985,lo,hi,polo?M.seal:M.chrome);
  B.box(x0+.004,x1-.004,-W*.965,W*.965,polo?.353:.364,polo?.373:.380,M.seal);
  // Individual plate mesh supplied by renderer.
 }
 plate(xf+.020,-.045,.045,polo?.535:.580,polo?.580:.628,M.badge,1);
 if(polo){B.box(-1.98,-1.90,-.73,.73,.850,.876,M.seal);B.box(.78,.91,-.28,.28,.822,.844,M.vent);}
 for(const side of [-1,1]){
  const y=side*(W-.001),normal=[0,side,0];
  for(const x of [-1.03,-.12,.80]){
   const pts=[[x,y,.825],[x+.016,y,.64],[x+.025,y,.255]];
   for(let j=0;j<pts.length-1;j++)B.strip(pts[j],pts[j+1],.010,M.seal,normal);
  }
  B.strip([-L+.23,y,polo?.478:.515],[L-.23,y,polo?.478:.515],polo?.059:.018,M.seal,normal);
  if(!polo)B.strip([-L+.25,y,.526],[L-.25,y,.526],.009,M.chrome,normal);
  const a=side>0?W-.012:-W,b=side>0?W:-W+.012;
  for(const x of [-.91,.02]){B.box(x-.105,x+.012,a,b,.755,.785,M.seal);B.box(x-.09,x-.006,a,b,.763,.777,M.chrome);}
  B.box(.76,.85,a,b,.903,.955,M.seal);
  B.box(-1.64,-1.48,a,b,.701,.827,M.badge);
 }
 const parts=[B.finish(),...classicWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials};
}
function build125p(detail="high"){return buildClassic(spec125p,detail);}
function buildPolonez(detail="high"){return buildClassic(specPolonez,detail);}


// Rounded coachwork, model-specific station coordinates in metres. Original
// visual approximations from reference photos and a dimensioned side drawing.
const specSyrena=Object.freeze({"id":"syrena","variant":"FSM Syrena 105 S-31, 1973–1983","length":4.04,"width":1.565,"height":1.515,"wheelbase":2.3,"frontOverhang":0.774,"rearOverhang":0.966,"frontTrack":1.2,"rearTrack":1.24,"clearance":0.2,"curbMassKg":905,"payloadKg":375,"powerKw":29.4,"torqueNm":78.8,"displacementCm3":842,"drive":"FWD","enginePosition":"front","gears":4,"topKmh":120,"zeroTo100Seconds":32.5,"turnCircleM":10.8,"fuelCapacityL":35,"consumptionL100km":8.8,"tireWidth":0.155,"tireRadius":0.3175,"doors":2,"seats":4,"estimated":["tireRadius","turnCircleM"],"sourceUrls":["https://cdn.deagostini.com/dea/live/media/3635pie001-syrena-105-boost/3635pie001-syrena-105-boost.pdf","https://www.auto-swiat.pl/syrena-105-zabytek-calkiem-polski/skk87hz"]});
const specWarszawa=Object.freeze({"id":"warszawa","variant":"FSO Warszawa M20 1951–1957, 50 KM","length":4.665,"width":1.695,"height":1.64,"wheelbase":2.7,"frontOverhang":0.8,"rearOverhang":1.165,"frontTrack":1.365,"rearTrack":1.36,"clearance":0.2,"curbMassKg":1460,"payloadKg":375,"powerKw":37,"torqueNm":116,"displacementCm3":2120,"drive":"RWD","enginePosition":"front","gears":3,"topKmh":105,"zeroTo100Seconds":45,"turnCircleM":12.6,"fuelCapacityL":55,"consumptionL100km":13.5,"tireWidth":0.16,"tireRadius":0.365,"doors":4,"seats":5,"estimated":["payloadKg","turnCircleM","tireWidth","tireRadius","clearance"],"sourceUrls":["https://www.autocentrum.pl/dane-techniczne/fso/warszawa/m20/silnik-benzynowy-2.1-50km-1951-1957/","https://www.zabytki-techniki.org.pl/index.php/muzeum-techniki-i-motoryzacji-w-otrebusach-wirtualny/313-samochody-otrebusy/335-prl-otrebusy/2565-samochod-osobowy-warszawa-m20","https://www.auto-swiat.pl/klasyki/fso-warszawa-m-20-garbaty-dar-przyjazni/tpytd2k","https://otoklasyki.pl/404/fso-warszawa-m-20-garbus-niebieski-1958"]});
function smoothSample(rows,x,col){
 let i=1;while(i<rows.length-1&&x>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],t=clamp((x-a[0])/(b[0]-a[0]),0,1);
 const slope=(j)=>{if(j===0||j===rows.length-1)return 0;const l=(rows[j][col]-rows[j-1][col])/(rows[j][0]-rows[j-1][0]),r=(rows[j+1][col]-rows[j][col])/(rows[j+1][0]-rows[j][0]);return l*r<=0?0:2*l*r/(l+r);};
 const d=b[0]-a[0],t2=t*t,t3=t2*t;
 return clamp((2*t3-3*t2+1)*a[col]+(t3-2*t2+t)*d*slope(i-1)+(-2*t3+3*t2)*b[col]+(t3-t2)*d*slope(i),Math.min(a[col],b[col]),Math.max(a[col],b[col]));
}
function periodWheels(S,detail){
 const parts=[],R=S.tireRadius,half=S.tireWidth/2,n=detail==="high"?48:24,front=S.length/2-S.frontOverhang,rear=front-S.wheelbase,wa=S.id==="warszawa",rim=wa?.2032:.1905;
 const p=(r,y,t)=>[r*Math.cos(t),y,r*Math.sin(t)];
 for(const [axle,track,isFront] of [[rear,S.rearTrack,false],[front,S.frontTrack,true]])for(const side of [-1,1]){
  const W=builder(isFront?"front-wheel":"rear-wheel",[axle,side*track/2,R],{side,front:isFront});
  const section=[[-half*.68,rim],[-half*.89,R*.68],[-half,R*.81],[-half*.96,R*.91],[-half*.78,R*.975],[-half*.52,R],[half*.52,R],[half*.78,R*.975],[half*.96,R*.91],[half,R*.81],[half*.89,R*.68],[half*.68,rim]];
  for(let j=0;j<section.length-1;j++)for(let i=0;i<n;i++){
   const t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n,a=section[j],b=section[j+1];W.quad(p(a[1],a[0],t),p(a[1],a[0],u),p(b[1],b[0],u),p(b[1],b[0],t),M.tire,unit([Math.cos((t+u)/2),j<5?-.65:j>6?.65:0,Math.sin((t+u)/2)]));
  }
  for(const q of [-1,1]){
   const y=q*half*.73,discMat=wa?M.rimCream:M.paint;
   for(let i=0;i<n;i++){
    const t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n;
    W.tri([0,y,0],p(rim,y,t),p(rim,y,u),discMat,[0,q,0]);
    W.quad(p(rim*.91,y+q*.004,t),p(rim,y+q*.004,t),p(rim,y+q*.004,u),p(rim*.91,y+q*.004,u),M.chrome,[0,q,0]);
    const cap=wa?.126:.101;
    for(const [r0,r1,d0,d1] of [[0,cap*.45,.034,.031],[cap*.45,cap*.80,.031,.020],[cap*.80,cap,.020,.007]]){
     W.quad(p(r0,y+q*d0,t),p(r1,y+q*d1,t),p(r1,y+q*d1,u),p(r0,y+q*d0,u),M.chrome,[0,q,0]);
    }
    // Warsaw's period white/cream wheel insert is not a modern alloy wheel.
    if(wa)W.quad(p(rim*1.06,q*half*.91,t),p(rim*1.16,q*half*.91,t),p(rim*1.16,q*half*.91,u),p(rim*1.06,q*half*.91,u),M.rimCream,[0,q,0]);
   }
   if(!wa)for(let j=0;j<10;j++){const a=j*Math.PI/5,cx=.144*Math.cos(a),cz=.144*Math.sin(a);W.plate(Array.from({length:10},(_,i)=>[cx+.012*Math.cos(i*Math.PI/5),y+q*.006,cz+.009*Math.sin(i*Math.PI/5)]),M.vent,[0,q,0]);}
   // Valve stem is present in the close model.
   if(detail==="high")W.box(.147,.155,y-.003,y+.012,-.005,.005,M.seal);
  }
  parts.push(W.finish());
 }return parts;
}
function buildRounded(S,detail){
 const B=builder("body"),wa=S.id==="warszawa",L=S.length/2,W=S.width/2,H=S.height,R=S.tireRadius,front=L-S.frontOverhang,rear=front-S.wheelbase,arch=R+.047;
 // The M20 has distinct bulbous front/rear wings and a continuous fastback;
 // the Syrena has a narrow boot, rounded wings and a separate two-door cabin.
 const shape=wa?[[-L+.060,.54,.77],[-2.15,.64,.83],[-1.93,.76,.91],[-1.65,.83,.96],[-1.25,W,.98],[-.86,.815,.955],[-.44,.775,.93],[.10,.765,.925],[.61,.784,.915],[1.04,.831,.929],[1.42,W,.954],[1.74,.826,.949],[2.02,.765,.90],[L-.12,.664,.83],[L-.060,.590,.77]]:
 [[-L+.055,.535,.67],[-1.91,.641,.76],[-1.73,.718,.83],[-1.44,.769,.87],[-1.12,W,.87],[-.80,.766,.86],[-.34,.755,.858],[.16,.752,.865],[.67,.762,.882],[1.06,.780,.885],[1.32,W,.885],[1.62,.755,.858],[1.83,.701,.802],[L-.12,.632,.746],[L-.055,.575,.704]];
 const sample=(x,col)=>smoothSample(shape,x,col),sill=wa?.265:.225;
 const bottom=x=>{let z=sill;for(const a of [front,rear]){const d=Math.abs(x-a);if(d<arch)z=Math.max(z,R+Math.sqrt(Math.max(0,arch*arch-d*d)));}return Math.min(sample(x,2)-.075,z);};
 const xs=new Set(shape.map(r=>r[0])),n=detail==="high"?24:12;
 for(let i=0;i<shape.length-1;i++)for(let j=1;j<=(detail==="high"?3:1);j++)xs.add(mix(shape[i][0],shape[i+1][0],j/(detail==="high"?4:2)));
 for(const a of [front,rear]){for(let j=0;j<=n;j++)xs.add(a+arch*Math.cos(Math.PI*j/n)*.9999);xs.add(a-arch-.003);xs.add(a+arch+.003);}
 const sorted=[...xs].filter(x=>x>=shape[0][0]&&x<=shape.at(-1)[0]).sort((a,b)=>a-b),bands=detail==="high"?10:6;
 const section=(x,side)=>{const w=sample(x,1),z=sample(x,2),b=bottom(x),out=[[x,side*w*.87,b]];
  for(let j=0;j<=bands;j++){const t=j/bands,q=t*Math.PI/2;
   const yy=w*(j===0?1:Math.cos(q)),zz=mix(Math.min(z-.06,b+.042),z,Math.sin(q));
   out.push([x,side*yy,zz]);}
  return out;
 };
 for(let i=0;i<sorted.length-1;i++)for(const side of [-1,1]){
  const a=section(sorted[i],side),b=section(sorted[i+1],side);
  for(let j=0;j<a.length-1;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,[0,side*Math.max(.05,1-j/bands),Math.max(0,j/bands)]);
 }
 for(const [x,normal] of [[shape[0][0],[-1,0,0]],[shape.at(-1)[0],[1,0,0]]]){
  const a=section(x,-1),b=section(x,1);for(let j=0;j<a.length-1;j++)B.quad(a[j],b[j],b[j+1],a[j+1],M.paint,normal);
 }
 B.box(-L*.77,L*.77,-W*.58,W*.58,S.clearance,S.clearance+.035,M.underbody);
 // Elliptical longitudinal upper-body sections. Windshield and rear glass
 // are independent rounded surfaces, with their own body pillars and seals.
 const rings=wa?[[-2.0,.52,.86,.73],[-1.72,.61,1.10,.90],[-1.39,.656,1.36,.92],[-1.0,.673,1.55,.925],[-.54,.675,1.631,.925],[-.05,.672,H,.925],[.44,.660,1.595,.920],[.76,.625,1.47,.922],[1.10,.586,1.00,.917]]:
 [[-1.47,.557,.883,.859],[-1.19,.607,1.15,.859],[-.88,.645,1.40,.859],[-.56,.660,1.494,.857],[-.08,.665,H,.856],[.30,.655,1.505,.865],[.61,.635,1.45,.874],[.97,.586,.93,.881]];
 const sampleCab=(x,col)=>smoothSample(rings,x,col);
 const cabStart=rings[0][0],cabEnd=rings.at(-1)[0];
 const cabPoint=(x,t,side,offset=0)=>{const angle=t*Math.PI/2,ww=sampleCab(x,1),top=sampleCab(x,2),base=sampleCab(x,3);return [x,side*(ww*Math.cos(angle)+offset*Math.cos(angle)),Math.min(H,base+(top-base)*Math.sin(angle)+offset*Math.sin(angle))];};
 const cuts=new Set(rings.map(r=>r[0])),step=detail==="high"?.055:.12;
 for(let x=cabStart;x<cabEnd;x+=step)cuts.add(x);
 const cx=[...cuts].sort((a,b)=>a-b),nb=detail==="high"?14:8;
 for(let i=0;i<cx.length-1;i++)for(const side of [-1,1])for(let j=0;j<nb;j++){
  const x=cx[i],y=cx[i+1],t=j/nb,u=(j+1)/nb;
  B.quad(cabPoint(x,t,side),cabPoint(y,t,side),cabPoint(y,u,side),cabPoint(x,u,side),M.paint,[0,side*Math.cos(t*Math.PI/2),Math.sin(t*Math.PI/2)]);
 }
 // Curved side windows follow the shell. Each rounded aperture is clipped
 // to its own x/t ellipse at the corners instead of one oversized glass box.
 function sideWindow(a,b,t0,t1,side){
  const rx=.065,rt=.075,clipped=(u,v,inset)=>{const q=clamp(u,rx,1-rx),p=clamp(v,rt,1-rt);return ((u-q)/rx)**2+((v-p)/rt)**2<=1.05&&u>=inset&&u<=1-inset&&v>=inset&&v<=1-inset;};
  const nx=Math.max(5,Math.ceil((b-a)/(detail==="high"?.035:.075))),ny=detail==="high"?10:6;
  for(const [m,off,inset] of [[M.seal,.009,0],[M.glass,.015,.045]])for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
   const u=(i+.5)/nx,v=(j+.5)/ny;if(!clipped(u,v,inset))continue;
   const u0=i/nx,u1=(i+1)/nx,v0=j/ny,v1=(j+1)/ny;
   const p=(u,v)=>cabPoint(mix(a,b,u),mix(t0,t1,v),side,off);
   B.quad(p(u0,v0),p(u1,v0),p(u1,v1),p(u0,v1),m,[0,side, .2]);
  }
 }
 for(const side of [-1,1]){
  if(wa){sideWindow(-1.50,-.37,.10,.63,side);sideWindow(-.28,.65,.10,.65,side);}
  else{sideWindow(-1.12,-.32,.095,.65,side);sideWindow(-.24,.75,.095,.65,side);}
 }
 // Front and rear windows mapped on the actual sloping roof surface,
 // leaving a wide painted perimeter and rounded ends.
 function endWindow(x0,x1,t0,t1){
  const nx=detail==="high"?18:10,ny=detail==="high"?18:10;
  const p=(u,v,off)=>{const t=mix(t0,t1,Math.abs(v)),side=v<0?-1:1;return cabPoint(mix(x0,x1,u),t,side,off);};
  for(const [m,off,inset] of [[M.seal,.011,0],[M.glass,.017,.055]])for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
   const u=(i+.5)/nx,v=-1+2*(j+.5)/ny;if(u<inset||u>1-inset||Math.abs(v)>1-inset||((u-.5)/.56)**4+v**4>.97)continue;
   const a=i/nx,b=(i+1)/nx,c=-1+2*j/ny,d=-1+2*(j+1)/ny;
   B.quad(p(a,c,off),p(b,c,off),p(b,d,off),p(a,d,off),m,[0,0,1]);
  }
 }
 endWindow(wa?.57:.46,wa?.94:.85,.98,.34);
 endWindow(wa?-1.71:-1.32,wa?-1.30:-.93,.98,wa?.54:.33);
 // The M20's split windscreen and small oval rear window; two wipers on Syrena.
 if(wa){const a=cabPoint(.58,1,1,.023),b=cabPoint(.94,1,1,.023);B.strip(a,b,.018,M.chrome,[0,0,1]);}
 for(const side of [-1,1]){
  const a=cabPoint(wa?.86:.80,.56,side,.023),b=cabPoint(wa?.70:.62,.76,side,.023);B.strip(a,b,.014,M.seal,[0,0,1]);
 }
 const plate=(x,y0,y1,z0,z1,m,end)=>B.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],m,[end,0,0]);
 function roundLamp(x,y,z,rad,kind,end){
  const N=detail==="high"?36:18;
  for(const [r,off,m] of [[rad+.012,0,M.seal],[rad+.004,.006,M.chrome],[rad-.008,.010,kind]]){
   const points=Array.from({length:N},(_,i)=>[x+end*off,y+r*Math.cos(i*2*Math.PI/N),z+r*Math.sin(i*2*Math.PI/N)]);B.plate(points,m,[end,0,0]);
  }
  if(kind===M.lamp&&detail==="high")for(let i=-3;i<=3;i++)plate(x+end*.012,y+i*rad*.19-.002,y+i*rad*.19+.002,z-rad*.64,z+rad*.64,M.steel,end);
 }
 const xf=L-.051,xr=-L+.051;
 // Radiator grille and headlamp housings: Syrena oval mesh, M20 stacked
 // horizontal chrome slats and separate front wings.
 const grille=wa?{half:.50,lo:.49,hi:.81}:{half:.425,lo:.43,hi:.65};
 const ellipse=Array.from({length:40},(_,i)=>[xf,grille.half*Math.cos(i*Math.PI/20),(grille.hi+grille.lo)/2+(grille.hi-grille.lo)/2*Math.sin(i*Math.PI/20)]);
 B.plate(ellipse,M.chrome,[1,0,0]);B.plate(ellipse.map(([x,y,z])=>[x+.004,y*.95,mix((grille.hi+grille.lo)/2,z,.88)]),M.seal,[1,0,0]);
 for(let j=1;j<=(wa?8:7);j++){const f=j/(wa?9:8),z=mix(grille.lo,grille.hi,f),w=grille.half*.94*Math.sqrt(Math.max(0,1-(2*f-1)**2));plate(xf+.008,-w,w,z-.006,z+.006,M.chrome,1);}
 if(!wa)for(let j=-12;j<=12;j++){const y=j*.031,f=y/grille.half,h=(grille.hi-grille.lo)*.43*Math.sqrt(Math.max(0,1-f*f)),z=(grille.hi+grille.lo)/2;plate(xf+.009,y-.003,y+.003,z-h,z+h,M.chrome,1);}
 for(const side of [-1,1]){
  // Lamp assemblies fixed in the front wings; individual rear lamps.
  const ly=side*(wa?.595:.565),lz=wa?.836:.770,fr=wa?.105:.093;
  roundLamp(xf-.005,ly,lz,fr,M.lamp,1);
  roundLamp(xf-.004,ly,wa?.612:.555,wa?.046:.051,M.amber,1);
  if(wa){
   const y=side*.648;plate(xr,y-.081,y+.081,.498,.612,M.chrome,-1);plate(xr-.006,y-.069,y+.069,.505,.558,M.red,-1);plate(xr-.007,y-.069,y+.069,.562,.603,M.amber,-1);
   roundLamp(xr-.008,side*.652,.357,.032,M.red,-1);
  }else{
   const y=side*.585;plate(xr,y-.050,y+.050,.455,.704,M.chrome,-1);plate(xr-.006,y-.041,y+.041,.469,.586,M.red,-1);plate(xr-.007,y-.041,y+.041,.593,.688,M.amber,-1);
  }
 }
 // Wraparound bumper rails, overriders on the Warszawa.
 for(const end of [-1,1]){
  const x0=Math.min(end*L,end*(L-.115)),x1=Math.max(end*L,end*(L-.115)),bwidth=wa?.745:.706;
  B.box(x0,x1,-bwidth,bwidth,wa?.318:.305,wa?.408:.371,M.chrome);
  for(const side of [-1,1]){
   B.box(Math.min(end*(L-.145),end*(L-.07)),Math.max(end*(L-.145),end*(L-.07)),side>0?bwidth-.08:-bwidth,side>0?bwidth:-bwidth+.08,wa?.318:.305,wa?.408:.371,M.chrome);
   if(wa)B.box(Math.min(end*(L-.045),end*(L-.105)),Math.max(end*(L-.045),end*(L-.105)),side*.40-.035,side*.40+.035,.285,.505,M.chrome);
  }
 }
 for(const side of [-1,1]){
  const y=side*(W-.001),norm=[0,side,0];
  const seams=wa?[-1.48,-.33,.84]:[-.91,.78];
  for(const x of seams){const a=[x,side*sample(x,1),.87],b=[x+.045,side*sample(x+.045,1),sill+.035];B.strip(a,b,.009,M.seal,norm);}
  for(const x of wa?[-.68,.44]:[-.60]){
   const yy=side*(sample(x,1)-.004);B.box(x-.055,x+.065,Math.min(yy,yy+side*.009),Math.max(yy,yy+side*.009),.782,.802,M.chrome);
  }
  for(let i=0;i<sorted.length-1;i++){const a=sorted[i],b=sorted[i+1];if(Math.abs(a)<L-.22&&Math.abs(b)<L-.22)B.strip([a,side*sample(a,1),wa?.875:.745],[b,side*sample(b,1),wa?.875:.745],.013,M.chrome,norm);}
  // Outlined rocker, front door mirror, rear fender accent.
  B.strip([-.75,y,sill+.035],[.78,y,sill+.035],.019,M.chrome,norm);
  B.box(.70,.765,side>0?W-.065:-W,side>0?W:-W+.065,.965,1.021,M.chrome);
  if(wa)B.strip([-1.78,side*.71,.68],[-1.42,side*.80,.93],.045,M.chrome,norm);
 }
 // Hood and trunk seams are drawn on the actual curved surface.
 for(const side of [-1,1])for(const [a,b] of [[.99,L-.13],[-L+.18,wa?-1.78:-1.42]]){
  for(let i=0;i<12;i++){const x=mix(a,b,i/12),u=mix(a,b,(i+1)/12);B.strip([x,side*sample(x,1)*.46,sample(x,2)+.003],[u,side*sample(u,1)*.46,sample(u,2)+.003],.009,M.seal,[0,0,1]);}
 }
 const parts=[B.finish(),...periodWheels(S,detail)];
 return {id:S.id,spec:S,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0),materials};
}
function buildSyrena(detail="high"){return buildRounded(specSyrena,detail);}
function buildWarszawa(detail="high"){return buildRounded(specWarszawa,detail);}


const regions=["WA","KR","PO","GD","LU","WR","KA","BI","SZ","KI","OP","RA","OL","BY","KO","TO","RZ","CE","EL","SE"],letters="ABCDEFGHIJKLMNOPRSTUWXYZ",byIdentity=new Map(),byNumber=new Map();
function registration(key){
 key=String(key??"unassigned");if(byIdentity.has(key))return byIdentity.get(key);
 let hash=2166136261;for(const ch of key){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619);}
 const total=regions.length*letters.length*9999;let code=(hash>>>0)%total;
 for(let i=0;i<total;i++,code=(code+1)%total){
  const number=regions[Math.floor(code/(letters.length*9999))]+letters[Math.floor(code/9999)%letters.length]+" "+String(code%9999+1).padStart(4,"0");
  if(!byNumber.has(number)){byIdentity.set(key,number);byNumber.set(number,key);return number;}
 }throw Error("Registration pool exhausted");
}
function registrationKey(env,m,actor,player){
 if(actor?.registrationKey!=null)return String(actor.registrationKey);
 if(player&&Number.isInteger(env.g?.index))return "owned:"+env.g.index;
 if(actor?.site==="garage")return "garage:"+(m.id||m.style);
 if(actor?.id!=null)return "traffic:"+actor.id;
 return "model:"+(m.id||m.style);
}
const glyphs={A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],J:[7,2,2,2,18,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
"0":[14,17,19,21,25,17,14],"1":[4,12,4,4,4,4,14],"2":[14,17,1,2,4,8,31],"3":[30,1,1,14,1,1,30],"4":[2,6,10,18,31,2,2],"5":[31,16,16,30,1,1,30],"6":[14,16,16,30,17,17,14],"7":[31,1,2,4,8,8,8],"8":[14,17,17,14,17,17,14],"9":[14,17,17,15,1,1,14]};
function plateCells(number,width,height,twoRows=false){
 const rows=twoRows?number.split(" "):[number],rects=[];
 for(let j=0;j<rows.length;j++){const row=rows[j],total=[...row].reduce((n,c)=>n+(c===" "?3:6),0)-1,cell=Math.min(width*.88/total,height*.72/(rows.length*7+(rows.length-1)*2));let x=-total*cell/2;const top=(rows.length*7+(rows.length-1)*2)*cell/2-j*9*cell;
  for(const ch of row){if(ch===" "){x+=3*cell;continue;}const glyph=glyphs[ch];if(!glyph)throw Error("Unsupported glyph "+ch);
   for(let y=0;y<7;y++){let a=0;while(a<5){while(a<5&&!(glyph[y]&(1<<(4-a))))a++;if(a>=5)break;let b=a+1;while(b<5&&(glyph[y]&(1<<(4-b))))b++;rects.push([x+a*cell,x+b*cell,top-(y+1)*cell,top-y*cell]);a=b;}}x+=6*cell;}
 }return rects;
}
function plateMounts(S){const L=S.length/2,w=S.id==="126p"?.405:.455,z=({"126p":[.285,.451],"125p":[.266,.568],polonez:[.254,.533],syrena:[.288,.428],warszawa:[.306,.665]})[S.id]||[.29,.44];return [{end:1,x:L+.001,z:z[0],width:w,height:.112},{end:-1,x:-L+(S.id==="126p"?.017:.038),z:z[1],width:w,height:.112}];}
function buildRegistration(S,number,detail=true){
 const B=builder("registration");for(const p of plateMounts(S)){
  const n=[p.end,0,0],z=p.z+p.height/2;
  const rect=(x,y0,y1,z0,z1,m)=>{const sign=p.end>0?-1:1;B.quad([x,y0*sign,z+z0],[x,y1*sign,z+z0],[x,y1*sign,z+z1],[x,y0*sign,z+z1],m,n);};
  rect(p.x,-p.width/2,p.width/2,-p.height/2,p.height/2,M.plate);
  const edge=.0028;for(const side of [-1,1]){rect(p.x+p.end*.001,side*p.width/2-side*edge,side*p.width/2,-p.height/2,p.height/2,M.plateInk);rect(p.x+p.end*.001,-p.width/2,p.width/2,side*p.height/2-side*edge,side*p.height/2,M.plateInk);}
  if(detail)for(const [a,b,c,d] of plateCells(number,p.width,p.height))rect(p.x+p.end*.002,a,b,c,d,M.plateInk);
 }return B.finish();
}

// The measured turning diameter constrains an approximate Ackermann geometry.
function steeringFor(s=spec){const outerCenter=s.turnCircleM/2-s.tireWidth/2,radius=Math.sqrt(Math.max(.1,outerCenter**2-s.wheelbase**2))-s.frontTrack/2;return {rearAxleRadius:radius,centerAngle:Math.atan(s.wheelbase/radius),innerAngle:Math.atan(s.wheelbase/(radius-s.frontTrack/2)),outerAngle:Math.atan(s.wheelbase/(radius+s.frontTrack/2))};}
const api={spec,materials,build126p,steeringFor,registration,registrationKey,plateCells,plateMounts,buildRegistration,models:{"126p":{spec,build:build126p},"125p":{spec:spec125p,build:build125p},polonez:{spec:specPolonez,build:buildPolonez},syrena:{spec:specSyrena,build:buildSyrena},warszawa:{spec:specWarszawa,build:buildWarszawa}}};
if(typeof module!=="undefined"&&module.exports)module.exports=api;root.DrivingAuthoredMesh=api;
})(typeof globalThis!=="undefined"?globalThis:this);
