/* © 2026 TRENERKI. Autorski silnik szkoleniowy. */
// Exact critically damped yaw filter. Shortest-arc interpolation keeps rotation
// continuous through +/- pi and independent of the display refresh rate.

// Visual equipment: old vehicles without DRL use dipped beams throughout the day.
function vehicleLighting(v,conditions={},parked=false){
 const poor=(conditions.rain||0)>0||(conditions.mist||0)>0||(conditions.level??1)<.62||conditions.tunnel===true;
 const cycle=v.type==="cycle"||v.kind==="cycle";
 const drl=!cycle&&!v.model&&!["moped","motorcycle","agricultural"].includes(v.type);
 const mode=parked?"off":cycle?(poor?"cycle":"off"):poor||!drl?"dipped":"daytime";
 return {mode,front:mode!=="off",rear:mode==="dipped"||mode==="cycle",beam:mode==="dipped",colour:mode==="daytime"?"#effaff":"#fff2ce"};
}

function cameraFollow(previous,target,dt,mobile=false){
 if(!Number.isFinite(target))target=0;
 if(!previous||!Number.isFinite(previous.angle)||!Number.isFinite(previous.velocity))return {angle:target,velocity:0};
 const t=Math.max(0,Math.min(.25,Number.isFinite(dt)?dt:0)),omega=mobile?12:17;
 const nearest=previous.angle+Math.atan2(Math.sin(target-previous.angle),Math.cos(target-previous.angle));
 const x=previous.angle-nearest,v=previous.velocity,e=Math.exp(-omega*t),c=v+omega*x;
 return {angle:nearest+(x+c*t)*e,velocity:(v-omega*c*t)*e};
}
// World-local axes are shared by all direction-sensitive roadside geometry.
// Positive lateral is always the driver's right (world Y grows south).
function orientedPoint(x,y,heading,forward=0,lateral=0){
 const c=Math.cos(heading),s=Math.sin(heading);
 return {x:x+forward*c-lateral*s,y:y+forward*s+lateral*c};
}
function roadFace(heading,viewerHeading){
 const alignment=Math.cos(heading-viewerHeading);
 return {face:alignment>.22?"front":alignment<-.22?"back":"edge",alignment,width:Math.max(.045,Math.abs(alignment))};
}
// A sign's normal points toward oncoming traffic on its own directed approach.
// In north-up 2D mode use player heading for its symbolic face, never mirror text.
// Fixed physical sign artwork dimensions, in metres per artwork unit.
function signWorldUnit(sign){
 const code=sign.code;
 return code==="S-1"?.025:["E-2a","E-19a","E-5","E-17a","E-18a"].includes(code)?.024:.0225;
}
function signBoardSize(s){
    const code=s.code;let ww=32,hh=32;
    if(code==="S-1"){ww=18;hh=40;}
    else if(code==="E-2a"||code==="E-19a"||code==="E-5"){const rows=Array.isArray(s.value)?s.value:[s.value];ww=Math.max(90,Math.min(190,Math.max(...rows.map(r=>r.label.length*5.9+(r.ref?25:0)+(r.km?27:0)+24))));hh=rows.length*18+6;}
    else if(code==="E-17a"||code==="E-18a"){ww=Math.max(36,Math.min(100,String(s.value||"Miejscowość").length*6+10));hh=18;}
    else if(code==="D-42"||code==="D-43"){ww=48;hh=22;}
    else if(["E-15a","E-15c","E-15d"].includes(code)){ww=38;hh=22;}
    else if(code==="D-3"){ww=20;hh=34;}
    else if(["D-15","D-17","D-25","D-26c","D-27","D-28","D-29","D-23"].includes(code)){ww=28;hh=34;}
    return [ww,hh];
 }
function signOutline(s,ww,hh){
  let outline;
  if(s.code==="B-20")outline=Array.from({length:8},(_,i)=>[17*Math.cos(Math.PI/8+i*Math.PI/4),17*Math.sin(Math.PI/8+i*Math.PI/4)]);
  else if(s.code.startsWith("A-"))outline=s.code==="A-7"?[[-17,-13],[17,-13],[0,17]]:[[0,-17],[17,14],[-17,14]];
  else if(s.code==="D-1"||s.code==="D-2")outline=[[0,-17],[17,0],[0,17],[-17,0]];
  else if(s.code.startsWith("B-")||s.code.startsWith("C-"))outline=Array.from({length:20},(_,i)=>[16*Math.cos(i*Math.PI/10),16*Math.sin(i*Math.PI/10)]);
  else {const w=ww===32?15:ww/2,h=hh===32?15:hh/2;outline=[[-w,-h],[w,-h],[w,h],[-w,h]];}
  return outline;
 }
function signFacePixels(sign,camera,front=true){
 return 32*signWorldUnit(sign)*Math.max(0,camera.scaleAt(sign.x,sign.y));
}
// Project rigid artwork planes with UV-preserving near clipping.
function planarArtMesh(camera,point){
 const depth=camera.viewDepth||camera.depth,near=(camera.near??.35)+.00001;
 const sample=(u,v)=>{const p=point(u,v);return {p,u,v,d:depth?depth(...p):1};};
 const project=q=>{const p=camera.project(...q.p);return p&&p.every(Number.isFinite)?{x:p[0],y:p[1],u:q.u,v:q.v,d:q.d}:null;};
 const corners=[sample(0,0),sample(1,0),sample(1,1),sample(0,1)];
 if(corners.every(q=>depth&&q.d<near))return null;
 const full=corners.every(q=>!depth||q.d>=near),screen=full?corners.map(project):null;
 const offscreen=points=>Number.isFinite(camera.width)&&Number.isFinite(camera.height)&&(Math.max(...points.map(p=>p.x))<0||Math.min(...points.map(p=>p.x))>camera.width||Math.max(...points.map(p=>p.y))<0||Math.min(...points.map(p=>p.y))>camera.height);
 if(full&&screen.every(Boolean)){
  if(offscreen(screen))return null;
  const [a,b,c,d]=screen,det=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);
  if(Math.abs(det)<.0001)return null;
  const mid=project(sample(.5,.5));
  const deviation=Math.max(Math.hypot(c.x-(b.x+d.x-a.x),c.y-(b.y+d.y-a.y)),mid?Math.hypot(mid.x-(b.x+d.x)/2,mid.y-(b.y+d.y)/2):0);
  if(deviation<.20)return {affine:[a,b,d],triangles:[]};
 }
 const n=full&&screen?.every(Boolean)?Math.min(6,Math.max(2,Math.ceil(Math.sqrt(Math.max(...corners.map(q=>q.d))/Math.max(near,Math.min(...corners.map(q=>q.d)))*2)))):6;
 const triangles=[],mix=(a,b,t)=>({p:a.p.map((v,i)=>v+(b.p[i]-v)*t),u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t,d:a.d+(b.d-a.d)*t});
 const clip=poly=>{if(!depth)return poly;const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],av=a.d-near,bv=b.d-near;if(av>=0)out.push(a);if((av>=0)!==(bv>=0))out.push(mix(a,b,av/(av-bv)));}return out;};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=sample(x/n,y/n),b=sample((x+1)/n,y/n),c=sample((x+1)/n,(y+1)/n),d=sample(x/n,(y+1)/n);
  for(const poly of [[a,b,c],[a,c,d]]){const points=clip(poly).map(project);if(points.length<3||points.some(p=>!p))continue;
   for(let i=1;i<points.length-1;i++){const tri=[points[0],points[i],points[i+1]];if(offscreen(tri))continue;
    const [a,b,c]=tri,det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(det)>.0001)triangles.push(tri);}
  }
 }
 return triangles.length?{affine:null,triangles}:null;
}
function signBoardView(sign,camera,viewerHeading,oblique=true){
 const a=sign.heading??(sign.r.a+(sign.dir===-1?Math.PI:0)),eye=camera.eye||camera.origin,physical=oblique&&(camera.viewDepth||camera.origin)&&eye,alignment=physical?((sign.x-eye.x)*Math.cos(a)+(sign.y-eye.y)*Math.sin(a))/Math.max(.0001,Math.hypot(sign.x-eye.x,sign.y-eye.y)):Math.cos(a-viewerHeading),f=physical?{face:alignment>=0?"front":"back",alignment,width:Math.abs(alignment)}:roadFace(a,viewerHeading),elev=sign.code==="S-1"?3.1:2.2;
 if(!oblique)return {...f,heading:a,ux:f.width,uy:0};
 const p=orientedPoint(sign.x,sign.y,a,0,-.5),q=orientedPoint(sign.x,sign.y,a,0,.5);
 const l=camera.project(p.x,p.y,elev),r=camera.project(q.x,q.y,elev),k=Math.max(.0001,camera.scaleAt(sign.x,sign.y));
 if(!l||!r)return {...f,heading:a,ux:0,uy:0};
 const dx=(r[0]-l[0])/k,dy=(r[1]-l[1])/k;
 return {...f,heading:a,ux:f.face==="edge"?.035:Math.abs(dx),uy:f.face==="edge"?0:dy*(dx<0?-1:1)};
}
function signBoardLayout(signs,camera,heading,oblique=true,loc=null,project=signBoardView){
 const entries=[];
 for(const s of signs){
  const elev=oblique?(s.code==="S-1"?3.1:2.2):0;
  if(oblique&&camera.viewDepth&&camera.viewDepth(s.x,s.y,elev)<(camera.near||.35))continue;
  const board=project(s,camera,heading,oblique),ground=camera.project(s.x,s.y),center=camera.project(s.x,s.y,elev);
  if(!ground||!center||!ground.every(Number.isFinite)||!center.every(Number.isFinite))continue;
  const [x,y]=center;let ww=36,hh=36;
  if(s.code==="S-1"){ww=18;hh=40;}
  else if(["E-2a","E-19a","E-5"].includes(s.code)){const rows=Array.isArray(s.value)?s.value:[s.value];ww=Math.max(90,Math.min(190,Math.max(...rows.map(r=>r.label.length*5.9+(r.ref?25:0)+(r.km?27:0)+24))));hh=rows.length*18+6;}
  else if(["E-17a","E-18a"].includes(s.code)){ww=Math.max(36,Math.min(100,String(s.value||"Miejscowość").length*6+10));hh=18;}
  else if(s.code==="D-42"||s.code==="D-43"){ww=48;hh=22;}
  else if(["E-15a","E-15c","E-15d"].includes(s.code)){ww=38;hh=22;}
  else if(s.code==="D-3"){ww=20;hh=34;}
  const size=signFacePixels(s,camera),unit=size/32,m=signWorldUnit(s);
  const down=oblique?camera.project(s.x,s.y,elev-.5):null,up=oblique?camera.project(s.x,s.y,elev+.5):null;
  const vx=down&&up?(down[0]-up[0])*m:0,vy=down&&up?(down[1]-up[1])*m:unit;
  const hx=unit*board.ux,hy=unit*board.uy,rx=(ww*Math.abs(hx)+hh*Math.abs(vx))/2,ry=(ww*Math.abs(hy)+hh*Math.abs(vy))/2;
  if(![size,hx,hy,vx,vy,rx,ry].every(Number.isFinite))continue;
  const box={left:x-rx,right:x+rx,top:y-ry,bottom:y+ry};
  if(!camera.viewDepth&&Number.isFinite(camera.width)&&Number.isFinite(camera.height)&&(box.right<0||box.left>camera.width||box.bottom<0||box.top>camera.height))continue;
  entries.push({s,board,ground,x,y,size,hx,hy,vx,vy,box});
 }
 // Draw physical objects in depth order, even if their screen rectangles overlap.
 return entries;
}
// Render-only rounded body profile, inside the unchanged collision footprint.
// Original procedural vehicle designs inspired by Polish automotive heritage.
 // Dimensions and maximum speeds are rounded training-model parameters, not
 // a certified historic specification. No downloaded textures or manufacturer logos.
 const CLASSIC_MODELS=[
 // id, display name, category, style, length, width, height, training top, colour
 ["126p","Polski Fiat 126p · Maluch","B","micro",3.054,1.377,1.335,105,"#e8b45b"],
 ["125p","Polski Fiat 125p · Duży Fiat","B","sedan",4.226,1.63,1.44,155,"#a3bfa3"],
 ["polonez","FSO Polonez","B","liftback",4.272,1.651,1.379,150,"#c3d0d5"],
 ["syrena","FSO Syrena 105","B","rounded",4.04,1.56,1.51,115,"#83a8c8"],
 ["warszawa","FSO Warszawa M20","B","fastback",4.66,1.70,1.65,110,"#c8b595"],
 ["zuk","FSC Żuk","B","utility",4.35,1.76,2.20,95,"#72938c"],
 ["nysa","Nysa 522","B","minivan",4.55,1.76,2.235,100,"#d9cfb4"],
 ["lublin","Daewoo Lublin","B","van",5.10,1.98,2.30,120,"#c6d2d9"],
 ["tarpan","FSR Tarpan","B","pickup",4.35,1.70,1.90,100,"#8a9a55"],
 ["star","Star 200","C","truck",6.40,2.35,2.82,80,"#6c9d8a"],
 ["jelcz","Jelcz 315","C","heavy",7.55,2.50,3.05,80,"#c4854a"],
 ["jelcz043","Jelcz 043 · Ogórek","D","coach",10.85,2.50,2.95,80,"#bc5750"],
 ["autosan","Autosan H9","D","bus",9.30,2.50,3.05,90,"#63918c"],
 ["wsk","WSK 125","A1","bike",2.00,.75,1.15,85,"#b84c36"],
 ["junak","Junak M10","A2","heavybike",2.16,.76,1.15,120,"#343c40"],
 ["komar","Romet Komar","AM","moped",1.85,.65,1.10,45,"#9c4337"],
 ["ogar","Romet Ogar 205","AM","moped",1.93,.68,1.13,45,"#d0a244"],
 ["osa","Osa M52","A2","scooter",2.00,.72,1.15,80,"#81aca4"],
 ["shl","SHL M11","A2","bike",2.05,.74,1.12,90,"#536e94"],
 ["ursus","Ursus C-360","T","tractor",3.60,1.80,2.25,30,"#d29b38"],
 ["tanker","Cysterna paliwowa ADR · 33 / 1203","C","tanker",9.2,2.55,3.5,80,"#b6c6cc"],
 ["refuse","Śmieciarka","C","refuse",8.2,2.5,3.4,70,"#d9a348"]
 ].map(([id,label,cat,style,length,width,height,top,color])=>({id,label,cat,style,length,width,height,top,color}));
 // Reference pack zhigi_pack.fbx: separate 2103, 2104, 2105, 2106 and 2107 shells.
 // Approximate dimensions in metres based on the supplied reference geometry.
 // Separate list preserves original classic and persisted dealer indices.
 const REFERENCE_MODELS=[
 ["lada2103","Łada 2103","B","sedan",4.12,1.60,1.40,145,"#e0bc6c"],
 ["lada2104","Łada 2104 · kombi","B","sedan",4.04,1.60,1.40,135,"#526f92"],
 ["lada2105","Łada 2105","B","sedan",4.04,1.60,1.40,145,"#a8b9a0"],
 ["lada2106","Łada 2106","B","sedan",4.11,1.60,1.40,150,"#9b4d43"],
 ["lada2107","Łada 2107","B","sedan",4.06,1.60,1.40,150,"#d8d3c2"]
 ].map(([id,label,cat,style,length,width,height,top,color])=>({id,label,cat,style,length,width,height,top,color}));
 const upgradePrices=[1000,2000,4000,6000,8000],upgradeSpeeds=[195,220,245,270,300];
 const shopModels=[
  ["B","Rysa GT","liftback",4.18,1.80,1.48,"#408cab"],["B","Orkan S","sedan",4.55,1.86,1.43,"#a85142"],
  ["B","Sokół RS","fastback",4.62,1.89,1.35,"#d8a741"],["B","Ryś V8","fastback",4.78,1.95,1.28,"#495d8c"],["B","Błysk R","fastback",4.53,2.01,1.16,"#e95441"],
  ["A","Szlak 500","bike",2.09,.83,1.25,"#478557"],["A","Wicher 650","bike",2.12,.81,1.17,"#4e84ae"],
  ["A","Jastrząb 800","heavybike",2.16,.79,1.14,"#d48b42"],["A","Żmija 950","heavybike",2.09,.78,1.10,"#89729b"],["A","Grom RR","heavybike",2.05,.76,1.06,"#cb443a"]
 ].map(([cat,label,style,length,width,height,color],i)=>({id:"komis-"+cat.toLowerCase()+(i%5+1),cat,label,style,length,width,height,color,top:upgradeSpeeds[i%5],price:upgradePrices[i%5],acceleration:3.2+i%5*.72}));
 // Sourced values describe the actual early 650. The acceleration and drag
 // coefficients are simulation calibration, not additional manufacturer data.
 const AUTHORED_DRIVING_SPECS=Object.freeze({"126p":Object.freeze({curbMassKg:600,payloadKg:320,wheelbase:1.840,frontTrack:1.142,rearTrack:1.203,frontOverhang:.529,rearOverhang:.685,turnCircleM:8.6,tireWidth:.135,fuelCapacityL:21,consumptionL100km:7.1,powerKw:17.65,torqueNm:42.5,displacementCm3:652,drive:"RWD",gears:4,zeroTo100Seconds:51,calibration:Object.freeze({effectiveWheelPowerW:11300,launchAcceleration:1.35,rollingCoefficient:.015})}),"125p":Object.freeze({"curbMassKg":970,"payloadKg":400,"wheelbase":2.506,"frontTrack":1.298,"rearTrack":1.275,"frontOverhang":0.67,"rearOverhang":1.05,"turnCircleM":10.6,"tireWidth":0.165,"fuelCapacityL":45,"consumptionL100km":8.5,"powerKw":55.2,"torqueNm":115,"displacementCm3":1481,"drive":"RWD","gears":4,"zeroTo100Seconds":18,"estimated":["turnCircleM","payloadKg","consumptionL100km"],"calibration":{"effectiveWheelPowerW":40600,"launchAcceleration":1.65,"rollingCoefficient":0.015}}),"polonez":Object.freeze({"curbMassKg":1140,"payloadKg":400,"wheelbase":2.509,"frontTrack":1.314,"rearTrack":1.292,"frontOverhang":0.742,"rearOverhang":1.021,"turnCircleM":11,"tireWidth":0.165,"fuelCapacityL":45,"consumptionL100km":9.6,"powerKw":55,"torqueNm":115,"displacementCm3":1481,"drive":"RWD","gears":4,"zeroTo100Seconds":17.5,"estimated":[],"calibration":{"effectiveWheelPowerW":41400,"launchAcceleration":1.95,"rollingCoefficient":0.015}})});
 const CLASSIC_BY_ID=new Map([...CLASSIC_MODELS,...shopModels,...REFERENCE_MODELS].map(m=>[m.id,m]));
 const TRAM_PROFILE=Object.freeze({id:"konstal105na",label:"Konstal 105Na",style:"tram",length:13.50,width:2.40,height:3.06,pantographHeight:4.80,trackOnly:true,color:"#a63835"});
 function classicProfile(id){return id===TRAM_PROFILE.id?TRAM_PROFILE:CLASSIC_BY_ID.get(id)||null;}
 function classicModelForRoad(r,serial,kind){
  if(kind==="cycle"||kind==="emergency"||kind==="tram")return null;
  const pool=kind==="bus"?["jelcz043","autosan"]:r.motorway||r.expressway||r.ramp?["125p","polonez","lublin","star","jelcz","tanker","junak","lada2105","lada2107"]:r.width<6?["126p","syrena","wsk","komar","lada2104","lada2103"]:["126p","125p","polonez","syrena","warszawa","zuk","nysa","lublin","tarpan","star","jelcz","tanker","wsk","junak","komar","ogar","osa","shl","lada2103","lada2104","lada2105","lada2106","lada2107"];
  return classicProfile(pool[((serial%pool.length)+pool.length)%pool.length]);
 }
function vehicleSilhouette(length,width,van=false){
 const l=length/2,w=width/2,front=van?Math.min(.32,l*.1):Math.min(.52,l*.25),rear=van?Math.min(.24,l*.1):Math.min(.36,l*.18);
 return [[-l+rear,-w], [l-front,-w], [l-front*.35,-w*.96], [l,-w*.65],[l,w*.65],[l-front*.35,w*.96],[l-front,w],[-l+rear,w],[-l+rear*.3,w*.94],[-l,w*.72],[-l,-w*.72],[-l+rear*.3,-w*.94]];
}
function vegetationVariant(x,y,r,forest){
 const raw=(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(y*10),19349663))>>>0,seed=(Math.imul(raw^(raw>>>16),0x45d9f3b)^(raw>>>8))>>>0;
 const fraction=(i)=>((Math.imul(seed^(i*2654435761),1597334677)>>>8)&65535)/65535;
 const species=forest?["pine","spruce","birch","oak","pine","spruce"][seed%6]:["birch","oak","lime","maple"][seed%4];
 return {species,conifer:["pine","spruce"].includes(species),height:forest?(species==="pine"||species==="spruce"?17+fraction(1)*11:12+fraction(1)*8):r*(1.30+fraction(1)*.6),spread:r*(.74+fraction(2)*.19),tone:seed%4,lobes:Array.from({length:5},(_,i)=>({angle:i*2*Math.PI/5+fraction(i+3)*.44,size:.38+fraction(i+9)*.19}))};
}
function forestPlants(x,y,safe=()=>true){
 const hash=(i)=>{let n=(Math.imul(x|0,73856093)^Math.imul(y|0,19349663)^Math.imul(i+1,83492791))>>>0;n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;return (n^(n>>>16))>>>0;};
 const clearing=hash(79)%19===0,count=clearing?4:12+hash(80)%5,plants=[];
 for(let i=0;i<count;i++){const h=hash(i),px=x+1+(h%2300)/100,py=y+1+((h>>>12)%2300)/100,r=2.6+((h>>>23)%20)/10;if(safe(px,py,r))plants.push([px,py,r]);}
 return plants;
}
function cameraView(x,y,a,w,h,z,oblique=true,closeView=false){
 const f=Math.cos(a),s=Math.sin(a),tilt=oblique?(closeView?.40:.70):1;
 // Camera looks ahead, placing the player's car below the centre.
 const look=oblique?h*.22/(z*tilt):0, cx=x+f*look,cy=y+s*look;
 const depth=oblique?Math.min(closeView?.020:.0018,.22/Math.max(1,look)):0;
 function project(px,py,elev=0){
  const dx=px-cx,dy=py-cy,front=dx*f+dy*s,right=-dx*s+dy*f;
  if(!oblique)return [w/2+dx*z,h/2+dy*z-elev*z];
  const scale=z/Math.max(.58,1+front*depth);
  return [w/2+right*scale,h/2-front*scale*tilt-elev*scale*.82];
 }
 function scaleAt(px,py){return oblique?z/Math.max(.58,1+((px-cx)*f+(py-cy)*s)*depth):z;}
 const radius=Math.hypot(w,h)/(2*z*tilt)*(oblique?1.28:1)+35;
 function groundPolygon(points){
  if(!oblique)return points.map(p=>project(...p));
  const value=p=>1+((p[0]-cx)*f+(p[1]-cy)*s)*depth-.58;
  const out=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],av=value(a),bv=value(b);if(av>=0)out.push(a);if((av>=0)!==(bv>=0)){const t=av/(av-bv);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
  return out.map(p=>project(...p));
 }
 return {x:cx,y:cy,eye:{x:cx-f/(depth||.00001),y:cy-s/(depth||.00001)},width:w,height:h,project,scaleAt,radius,tilt,groundPolygon};
}
// Clip world-space polygons before perspective division. Clamping each vertex
// independently bends a long asphalt strip away from its short lane markings.
function dashIntervals(start,end,on,off,phase=0){
 if(![start,end,on,off,phase].every(Number.isFinite)||end<=start||on<=0||off<0)return [];
 const period=on+off,out=[];if(period<=0)return out;
 for(let d=Math.floor((start+phase)/period)*period-phase;d<end;d+=period){const a=Math.max(start,d),b=Math.min(end,d+on);if(b>a)out.push([a,b]);}
 return out;
}
function groundRibbon(camera,x1,y1,x2,y2,width){
 const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);if(len<1e-8)return [];
 const nx=-dy/len*width/2,ny=dx/len*width/2;
 return camera.groundPolygon([[x1+nx,y1+ny],[x2+nx,y2+ny],[x2-nx,y2-ny],[x1-nx,y1-ny]]);
}
// Each side mirror has its own optical origin and outward-facing frustum.
// Coordinates are reflected once, after projection. The near plane clips bodies
// crossing the glass instead of stretching them across the entire mirror.
function sideMirror(pose,side,vehicleWidth,w,h){
 const origin=orientedPoint(pose.x,pose.y,pose.a,.8,side*(vehicleWidth/2+.12));
 // The driver-side mirror sees the adjacent lane far behind, but not the
 // opposite carriageway or a centred rear-window view. Leave the right optics unchanged.
 const heading=pose.a+Math.PI-side*(side<0?.65:.63),c=Math.cos(heading),s=Math.sin(heading),half=side<0?.62:.66,tan=Math.tan(half),focal=w/(2*tan),near=.35,horizon=h*.31,eye=1.25;
 const local=(x,y,z=0)=>{const dx=x-origin.x,dy=y-origin.y;return {right:-dx*s+dy*c,depth:dx*c+dy*s,z};};
 const projectLocal=p=>[w/2-p.right*focal/p.depth,horizon+(eye-p.z)*focal/p.depth];
 // Clip to all five visible frustum planes BEFORE division by depth. A nearby
 // bumper, sign or road edge must not stretch into enormous screen polygons.
 // The plane equations are fixed for this optical pose, not each polygon.
 const planes=[p=>p.depth-near,p=>p.depth*tan-p.right,p=>p.depth*tan+p.right,p=>horizon*p.depth+(eye-p.z)*focal,p=>(h-horizon)*p.depth-(eye-p.z)*focal];
 function polygon(points){
  let out=points.map(p=>local(...p));
  for(const distance of planes){
   const input=out,n=input.length;if(!n)break;
   // Most tiny road/vehicle faces are either wholly inside or wholly outside
   // a plane. Avoid allocating a replacement vertex array for those cases.
   const first=distance(input[0])>=0;let mixed=false;
   for(let i=1;i<n;i++)if((distance(input[i])>=0)!==first){mixed=true;break;}
   if(!mixed){if(!first)return [];continue;}
   out=[];let da=distance(input[0]);
   for(let i=0;i<n;i++){const a=input[i],b=input[(i+1)%n],db=distance(b);
    if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({right:a.right+(b.right-a.right)*t,depth:a.depth+(b.depth-a.depth)*t,z:a.z+(b.z-a.z)*t});}
    da=db;
   }
  }
  return out.map(projectLocal);
 }
 function sees(p,length=4.5,width=1.8){
  const forward=(p.x-pose.x)*Math.cos(pose.a)+(p.y-pose.y)*Math.sin(pose.a);
  if(forward>length*.5+.8||Math.hypot(p.x-origin.x,p.y-origin.y)>110)return false;
  const q=local(p.x,p.y),radius=Math.hypot(length,width)/2;
  return q.depth+radius>near&&Math.abs(q.right)<Math.max(0,q.depth)*tan+radius;
 }
 // Invert the very same reflected projection at road level. Sampling the
 // authored terrain through this ray avoids projecting large square map tiles.
 function groundAt(x,y,maxRange=85){
  if(y<=horizon)return null;
  const u=(w/2-x)/focal,d=Math.min(maxRange/Math.hypot(1,u),eye*focal/(y-horizon)),r=u*d;
  return {x:origin.x+d*c-r*s,y:origin.y+d*s+r*c};
 }
 return {origin,heading,polygon,sees,groundAt,near,width:w,height:h,depth:(x,y)=>local(x,y).depth,scaleAt:(x,y)=>focal/Math.max(near,local(x,y).depth),project:(x,y,z=0)=>{const p=local(x,y,z);return p.depth>=near?projectLocal(p):null;}};
}
// North-up overview of the same authored world. Zoom follows the actual player.
function overviewLabelLayout(items,w,h,reserved=[]){
 const boxes=reserved.slice(),out=[];
 for(const item of items.slice().sort((a,b)=>(b.priority||0)-(a.priority||0))){
  const width=item.width,height=item.height||12;
  for(const dy of (item.priority>=100?[-height-5,5,-height-18,22,-height-36,40,-height-54,58]:[-height-5,5,-height-18])){
   const x=Math.max(width/2+2,Math.min(w-width/2-2,item.x)),y=item.y+dy;
   const box={left:x-width/2-2,right:x+width/2+2,top:y,bottom:y+height};
   if(box.left<0||box.right>w||box.top<0||box.bottom>h||boxes.some(q=>box.left<q.right&&box.right>q.left&&box.top<q.bottom&&box.bottom>q.top))continue;
   boxes.push(box);out.push({...item,x,y:y+height/2,box});break;
  }
 }
 return out;
}
const OVERVIEW_MAX_ZOOM=4096;
function drivingOverview(x,y,w,h,zoom=1,size=100000){
 const k=Math.max(.000001,(Math.min(w,h)-24)/size)*Math.min(OVERVIEW_MAX_ZOOM,Math.max(1,zoom));
 const hx=w/(2*k),hy=h/(2*k);
 const cx=hx>=size/2?size/2:Math.max(hx,Math.min(size-hx,x));
 const cy=hy>=size/2?size/2:Math.max(hy,Math.min(size-hy,y));
 return {scale:k,cx,cy,left:cx-hx,right:cx+hx,top:cy-hy,bottom:cy+hy,project:(px,py)=>[w/2+(px-cx)*k,h/2+(py-cy)*k],unproject:(px,py)=>[cx+(px-w/2)/k,cy+(py-h/2)/k]};
}
function overviewGesture(view,w,h,oldPoint,newPoint,ratio=1,size=100000){
 const base=Math.max(.000001,(Math.min(w,h)-24)/size),zoom=Math.max(1,Math.min(OVERVIEW_MAX_ZOOM,view.scale/base*(Number.isFinite(ratio)&&ratio>0?ratio:1))),scale=base*zoom;
 const anchor=view.unproject(oldPoint.x,oldPoint.y),cx=anchor[0]-(newPoint.x-w/2)/scale,cy=anchor[1]-(newPoint.y-h/2)/scale;
 const result=drivingOverview(cx,cy,w,h,zoom,size);
 return {zoom,cx:result.cx,cy:result.cy};
}
// Pure, continuous falloff for reusable light sprites: t=distance, lateral=-1..1.
// Right-hand-traffic dipped-beam approximation, in ground-plane metres.
// Negative lateral is the driver's left; the near centreline side fades sooner.
function headlightAlpha(t,lateral){
 if(!Number.isFinite(t)||!Number.isFinite(lateral)||t<=0||t>=1||Math.abs(lateral)>=1)return 0;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const spread=Math.sqrt(t),left=.16+.19*spread,right=.25+.65*spread,centre=.045+.16*t;
 const edge=lateral<centre?(lateral+left)/(centre+left):(right-lateral)/(right-centre);
 return smooth(t/.065)*smooth(edge)*Math.pow(1-t,1.6)*.78;
}
function lowBeamGeometry(player=true,length=4.6){return {front:Math.max(.4,length*.5-.15),range:player?54:43,radius:player?5.2:4.8};}
function beamAt(x,y,a,tx,ty,beam){
 const dx=tx-x,dy=ty-y,f=Math.cos(a),s=Math.sin(a);
 return headlightAlpha((dx*f+dy*s-beam.front)/beam.range,(-dx*s+dy*f)/beam.radius);
}
function renderPixelRatio(w,h,device,quality=1){
 const limit=quality>=2?1.25e6:quality===1?8e5:3.8e5;
 return Math.max(.35,Math.min(Number.isFinite(device)&&device>0?device:1,quality>=2?1.5:quality===1?1.25:1,Math.sqrt(limit/Math.max(1,w*h))));
}
// Authored training weather follows local device time, not real weather data.
function weatherAt(date=new Date()){
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 if(!Number.isFinite(date.getTime()))return {kind:"clear",label:"Sucho",rain:0,cloud:0,mist:0,wet:0,grip:1};
 const day=date.getDay(),m=date.getHours()*60+date.getMinutes()+date.getSeconds()/60;
 let rain=0,wet=0;
 if(day===0)for(const start of [420,1020]){
  const t=m-start;
  // Light showers 07:00–08:00 / 17:00–18:00; five-minute ramps around them.
  rain=Math.max(rain,smooth((t+5)/5)*(1-smooth((t-60)/5))*.32);
  wet=Math.max(wet,smooth((t+5)/5)*(1-smooth((t-65)/30)));
 }
 const mist=(day===3||day===6)?smooth((m-345)/20)*(1-smooth((m-465)/25))*.17:0;
 const background=.18+.28*(.5+.5*Math.cos((day*1440+m)*Math.PI/1900));
 const cloud=Math.max(background,rain>0?.48+rain*.22:wet*.35);
 const kind=rain>.015?"rain":wet>.02?"wet":mist>.02?"mist":cloud>.32?"cloudy":"clear";
 const label={rain:"Lekki deszcz · mokro",wet:"Mokra jezdnia",mist:"Lekka mgła",cloudy:"Pochmurno",clear:"Pogodnie"}[kind];
 return {kind,label,rain,cloud,mist,wet,grip:1-.28*wet};
}
function rules(){
 const vehicles=[
 ["AM","Motorower","moped",.15,.7,1.2,45,false],["AM","Lekki czterokołowiec","quad",.45,1.5,1.5,45,false],
 ["A1","Motocykl 125 cm³","motorcycle",.16,.8,1.2,125,false],["A2","Motocykl do 35 kW","motorcycle",.2,.8,1.2,155,false],["A","Motocykl","motorcycle",.25,.8,1.2,180,false],
 ["B1","Czterokołowiec","quad",.55,1.5,1.6,80,false],["B","Samochód osobowy","motorcar",1.8,1.9,1.55,170,false],["B+E","Osobowy z przyczepą","motorcar",4.5,2.1,2.4,120,true],
 ["C1","Ciężarówka 7,5 t","hgv",7.5,2.45,3.3,100,false],["C1+E","Ciężarówka z przyczepą 12 t","hgv",12,2.55,3.5,100,true],["C","Ciężarówka 18 t","hgv",18,2.55,3.8,100,false],["C+E","Zestaw 40 t","hgv",40,2.55,4,100,true],
 ["D1","Minibus","bus",5,2.2,3,110,false],["D1+E","Minibus z przyczepą","bus",6.5,2.2,3,100,true],["D","Autobus","bus",18,2.55,3.5,110,false],["D+E","Autobus z przyczepą","bus",20,2.55,3.5,100,true],
 ["T","Ciągnik z przyczepą","agricultural",12,2.5,3,50,true],["T","Ciągnik rolniczy","agricultural",6,2.4,2.9,40,false]
 ].map(([cat,label,type,mass,width,height,top,trailer])=>({cat,label,type,mass,width,height,top,trailer,icon:({moped:"🛵",motorcycle:"🏍️",quad:"🛞",motorcar:"🚗",hgv:"🚚",bus:"🚌",agricultural:"🚜"})[type],length:({moped:2,motorcycle:2.2,quad:2.5,motorcar:4.6,hgv:8,bus:8,agricultural:4.6})[type]+(trailer?({motorcar:3.4,hgv:5,bus:4,agricultural:4.4})[type]||0:0)}));
 // Append choices, never reorder the persisted base vehicle indices.
 for(const m of CLASSIC_MODELS){
  const base=vehicles.find(v=>v.cat===m.cat&&!v.trailer);if(!base)continue;
  const physical=AUTHORED_DRIVING_SPECS[m.id];
  vehicles.push({...base,label:m.label,model:m.id,length:m.length,width:m.width,height:m.height,top:Math.min(base.top,m.top),...(physical?{mass:(physical.curbMassKg+physical.payloadKg)/1000,physical}: {})});
 }
 for(const m of shopModels){
  const base=vehicles.find(v=>v.cat===m.cat&&!v.trailer);
  vehicles.push({...base,...m,model:m.id});
 }
 // Appended only, so existing saved numeric selection IDs are unchanged.
 for(const m of REFERENCE_MODELS){
  const base=vehicles.find(v=>v.cat===m.cat&&!v.trailer);
  vehicles.push({...base,label:m.label,model:m.id,length:m.length,width:m.width,height:m.height,top:Math.min(base.top,m.top)});
 }
 const num=v=>/^\d+(\.\d+)?(?:\s*(?:km\/h|t|m))?$/.test(String(v??"").trim())?parseFloat(v):null;
 function roadType(t){if(t.highway==="motorway"||t.highway==="motorway_link")return "motorway";if(/^S\d/.test(t.ref||"")&&["trunk","trunk_link","primary"].includes(t.highway)||t["zone:traffic"]==="PL:expressway")return "expressway";return "ordinary";}
 function access(t,v,rev=false){
  const type=roadType(t);
  if((type!=="ordinary"||t.motorroad==="yes")&&["moped","quad","agricultural"].includes(v.type))return {code:"road",reason:"Ten pojazd nie może wjechać na tę drogę.",law:"Art. 2 pkt 3–4 PoRD"};
  if((t.oneway==="yes"||t.oneway==="1"||(t.junction==="roundabout"||t.highway==="motorway")&&t.oneway!=="no"&&t.oneway!=="-1")&&rev||t.oneway==="-1"&&!rev)return {code:"oneway",reason:"Wjazd pod prąd.",law:"Oznakowanie drogi jednokierunkowej"};
  if(Object.keys(t).some(k=>k.endsWith(":conditional")&&(/access|vehicle|hgv|bus|moped|motorcar|motorcycle|agricultural|maxweight|maxheight|maxwidth|oneway/.test(k))))return {unknown:true,reason:"Ograniczenie warunkowe — wymagane sprawdzenie oznakowania."};
  const keys=[v.type,...(v.type==="quad"?["motorcar"]:[]),"motor_vehicle","vehicle","access"];
  const key=keys.find(k=>t[k]!==undefined);
  if(key&&["no","private"].includes(t[key]))return {code:key,reason:"Zakaz wjazdu lub brak uprawnień do tej drogi ("+key+").",law:"Oznakowanie / dane dostępu"};
  if(key&&["destination","delivery","customers","permit","agricultural","forestry"].includes(t[key]))return {unknown:true,reason:"Dostęp warunkowy: "+t[key]+". Nie oceniono automatycznie."};
  for(const [k,value,unit] of [["maxweight",v.mass,"t"],["maxheight",v.height,"m"],["maxwidth",v.width,"m"]]){const limit=num(t[k]);if(limit!==null&&value>limit)return {code:k,reason:"Ograniczenie "+limit+" "+unit+"; Twój pojazd: "+value+" "+unit+".",law:"Oznakowanie ograniczenia parametrów pojazdu"};}
  return null;
 }
 function speedLimit(t,v,rev=false){
  if(t.training_zone==="track")return null;
  if(Object.keys(t).some(k=>k.startsWith("maxspeed")&&(k.endsWith(":conditional")||k.includes(":lanes"))))return null;
  const dir=rev?"backward":"forward",type=roadType(t),z=t["zone:traffic"]||t["source:maxspeed"]||t["maxspeed:type"]||"";
  const raw=t["maxspeed:"+v.type+":"+dir]??t["maxspeed:"+v.type]??t["maxspeed:"+dir]??t.maxspeed;
  let posted=num(raw);
  if(t.highway?.endsWith("_link")&&posted===null&&!t.training_zone)return null;
  const urban=z==="PL:urban"||t.training_zone==="urban",rural=z==="PL:rural"||t.training_zone==="rural",living=t.highway==="living_street";
  const divided=t.training_divided==="yes"||t.dual_carriageway==="yes"||t.oneway==="yes"&&type==="expressway"&&Number(t.lanes)>=2;
  const light=["motorcar","motorcycle"].includes(v.type)&&!v.trailer;
  let limit=living?20:type==="motorway"?(light?140:80):type==="expressway"?(light?(divided?120:100):80):urban?50:rural?(light?(divided?100:90):(divided?80:70)):null;
  if(type==="expressway"&&light&&!divided&&t.training_single!=="yes"&&t.dual_carriageway!=="no"&&posted===null)return null;
  if(living)return Math.min(20,posted??20);
  if(posted!==null){
   if(light)limit=limit===null||urban?posted:Math.min(limit,posted);
   else if(limit!==null)limit=Math.min(limit,posted);
   else if(posted<=50)limit=posted;
   else return null;
  }
  if(v.type==="agricultural")limit=limit===null?null:Math.min(limit,40);
  if(v.type==="moped"||v.cat==="AM")limit=limit===null?null:Math.min(limit,45);
  return limit;
 }
 function assess(s,kmh,lim,dt){
  if(lim===null||kmh<=lim+1){s.over=0;s.clear=(s.clear||0)+dt;if(s.clear>=1)s.event=null;return;}
  s.clear=0;s.over=(s.over||0)+dt;if(s.over<=.5&&!s.event)return;
  if(!s.event||s.event.limit!==lim){s.event={limit:lim,peak:0,points:0,hint:"Zwolnij do "+lim+" km/h."};s.events.push(s.event);}
  const e=s.event;e.peak=Math.max(e.peak,Math.round(kmh));const delta=e.peak-lim,p=delta<=10?5:delta<=20?10:delta<=30?15:delta<=40?20:30;
  s.score=Math.max(0,s.score-Math.max(0,p-e.points));e.points=Math.max(e.points,p);e.roadPenalty=e.points;e.msg=e.peak+" km/h / limit "+lim+" km/h · przekroczenie o "+delta+" km/h · −"+e.points+" pkt";
 }
 return {vehicles,roadType,access,speedLimit,assess};
}
function journey(){
 const TANK=50,RESERVE=60,GOAL=1000,REFUEL_COST=10,TOW_COST=100;
 function rate(v){const base=v.physical?.consumptionL100km??({moped:2.5,quad:4,motorcycle:5,motorcar:7,hgv:28,bus:24,agricultural:30}[v.type]||7);return base*(v.trailer?1.2:1);}
 const capacity=v=>v.physical?.fuelCapacityL??TANK,capacityOf=s=>Number.isFinite(s.fuelCapacity)&&s.fuelCapacity>0?s.fuelCapacity:TANK;
 // Transfer only the fill fraction during a car change or migration. This preserves the journey and never grants a free full tank.
 function setVehicleFuel(s,v,oldCapacity=capacityOf(s)){const cap=capacity(v),fraction=Math.max(0,Math.min(1,Number.isFinite(s.fuel)?s.fuel/oldCapacity:1));s.fuelCapacity=cap;s.fuel=fraction*cap;s.consumption=rate(v);return s.fuel;}
 function fresh(v,reserve=false){const consumption=rate(v),fuelCapacity=capacity(v);return {fuel:reserve?Math.min(fuelCapacity,consumption*RESERVE/100):fuelCapacity,fuelCapacity,consumption,earned:0,gameLost:0,gameWon:false,tow:false,refuels:0};}
 const available=s=>Math.max(0,s.fuel/s.consumption*100000);
 const reserve=s=>available(s)<=RESERVE*1000+0.0001;
 const range=s=>Math.max(0,Math.ceil(available(s)/1000-1e-8));
 const deductions=s=>s.gameLost+s.events.reduce((n,e)=>n+(e.roadPenalty||0),0);
 const points=s=>s.earned-deductions(s);
 function advance(s,metres){const d=Math.min(Math.max(0,metres),available(s));s.dist+=d;s.fuel=Math.max(0,s.fuel-d*s.consumption/100000);
  const km=s.dist/1000+1e-9;s.earned=Math.floor(km/10)*50+Math.floor(km/50)*100+Math.floor(km/100)*500;
  return d;}
 function refuel(s,station,stopped,free=false){const cap=capacityOf(s);if(s.tow||s.gameWon||!station||!stopped||s.fuel>=cap-.01)return false;
  s.fuel=cap;s.refuels++;if(!free)s.gameLost+=REFUEL_COST;s.events.push({msg:"Tankowanie do "+cap+" l · "+(free?"CPN: 3/3 poprawne odpowiedzi · 0 pkt":"−"+REFUEL_COST+" pkt gry")});return true;}
 function outcome(s){if(s.tow)return "tow";if(s.gameWon)return "win";
  if(s.fuel<1e-8){s.fuel=0;s.tow=true;s.gameLost+=TOW_COST;s.events.push({msg:"Brak paliwa. Laweta · −"+TOW_COST+" pkt gry. Rozpocznij kurs od nowa."});return "tow";}
  if(!["drive","quiz"].includes(s.mission?.phase)&&points(s)>=GOAL){s.gameWon=true;s.events.push({msg:"Zwycięstwo! Osiągnięto 1000 pkt gry."});return "win";}return null;}
 return {TANK,RESERVE,GOAL,REFUEL_COST,TOW_COST,rate,capacity,capacityOf,setVehicleFuel,fresh,available,reserve,range,points,deductions,advance,refuel,outcome};
}


function worldEngine(options={}){
 const R=rules(),F=journey(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const SIZE=100000,WORLD_VERSION=3;
 const roads=[],nodes=[],stations=[],crossings=[],signs=[],hazards=[],keys=new Map(),raw=[];
 const towns=[],roundabouts=[],parkingAreas=[],urbanSites=[],parkedCars=[],villages=[],districts=[],frontages=[],bypasses=[],fastCorridors=[],bridgeSpans=[];const townNames=["Owidz","Nowe Łąki","Wierzbica","Sosnowe Pole","Różanów","Zielone Wzgórza","Dębowy Las","Jasny Brzeg","Kalinów","Zacisze","Kamienne Łąki","Borki"];
 let ti=0;for(const y of [22000,50000,78000])for(const x of [14000,38000,62000,86000])towns.push({id:ti,name:townNames[ti++],x,y,left:x-1000,right:x+1000,top:y-600,bottom:y+600});
 const villageAt=(x,y)=>villages.find(t=>x>=t.left&&x<=t.right&&y>=t.top&&y<=t.bottom)||null;
 const townAt=(x,y)=>towns.find(t=>x>=t.left&&x<=t.right&&y>=t.top&&y<=t.bottom)||districts.find(t=>x>=t.left&&x<=t.right&&y>=t.top&&y<=t.bottom)?.place||villageAt(x,y);
 const rivers=[
  {id:0,name:"Rzeka Brzeźna",width:76,points:[[28000,0],[29200,12000],[27000,23000],[30600,34000],[28600,47000],[31200,60000],[28500,75000],[31000,87000],[29500,SIZE]]},
  {id:1,name:"Rzeka Srebrna",width:102,points:[[50800,0],[49500,14000],[52500,28000],[50200,43000],[53100,57000],[51000,71000],[54400,85000],[51500,SIZE]]}
 ];
 const riverSegments=rivers.flatMap(r=>r.points.slice(1).map((b,i)=>{const a=r.points[i],dx=b[0]-a[0],dy=b[1]-a[1];return {river:r.id,name:r.name,width:r.width,a,b,dx,dy,len2:dx*dx+dy*dy};}));
 function riverAt(x,y){return riverSegments.find(s=>{const h=s.width/2;if(x<Math.min(s.a[0],s.b[0])-h||x>Math.max(s.a[0],s.b[0])+h||y<Math.min(s.a[1],s.b[1])-h||y>Math.max(s.a[1],s.b[1])+h)return false;const u=clamp(((x-s.a[0])*s.dx+(y-s.a[1])*s.dy)/s.len2,0,1);return Math.hypot(x-s.a[0]-u*s.dx,y-s.a[1]-u*s.dy)<=h;})||null;}
 // Preserve legacy graph generation; activate the smoother coast only after
 // all existing roads and site identifiers have been allocated.
 let enhancedCoast=false,coastalCircuitSand=null;
 const coastSides=["north","east","south","west"];
 function coastPoint(side,u,d){return side==="north"?{x:u,y:d}:side==="south"?{x:u,y:SIZE-d}:side==="west"?{x:d,y:u}:{x:SIZE-d,y:u};}
 function coastUV(side,x,y){return side==="north"?[x,y]:side==="south"?[x,SIZE-y]:side==="west"?[y,x]:[y,SIZE-x];}
 function coastDepth(side,u){
  const phase=coastSides.indexOf(side)*1.7,corner=clamp(1-Math.min(u,SIZE-u)/1800,0,1),water=320+39*Math.sin(u/1180+phase)+23*Math.sin(u/370-phase)+420*corner*corner;
  return {water,sand:Math.max(650,water+275+45*Math.sin(u/2100+phase))};
 }
 function coastalSandAt(x,y){
  const c=coastalCircuitSand;if(!c||Math.abs(x-c.x)>1900||y<c.y-900)return false;
  return ((x-c.x)/1750)**2+((y-c.y)/850)**2<=1||(Math.abs(x-c.x)<650&&y>=c.y&&y<=SIZE);
 }
 function coastAt(x,y){
  if(!enhancedCoast){const side=Math.min(x,SIZE-x),edge=Math.min(y,SIZE-y);const shore=300+80*clamp(Math.min((y-18000)/3000,(82000-y)/3000),0,1);return side<shore||edge<300?"water":side<600||edge<600?"beach":null;}
  if(x<0||x>SIZE||y<0||y>SIZE)return "water";
  let sand=false;
  if(Math.min(x,y,SIZE-x,SIZE-y)<1150)for(const side of coastSides){
   const [u,d]=coastUV(side,x,y);if(d>1150)continue;const profile=coastDepth(side,u);
   if(d<profile.water)return "water";if(d<profile.sand)sand=true;
  }
  return sand||coastalSandAt(x,y)?"beach":null;
 }
 function coastBands(x,y,radius,step=35){
  const bands=[];
  for(const side of coastSides){
   const [u,d]=coastUV(side,x,y);if(d>radius+1150||d< -radius)continue;
   const lo=clamp(Math.floor((u-radius-60)/step)*step,0,SIZE),hi=clamp(Math.ceil((u+radius+60)/step)*step,0,SIZE);
   if(hi<=lo)continue;
   const us=[];for(let at=lo;at<hi;at+=step)us.push(at);us.push(hi);
   const edge=kind=>us.map(at=>coastPoint(side,at,coastDepth(side,at)[kind]));
   const outside=[coastPoint(side,lo,-radius-20),coastPoint(side,hi,-radius-20)];
   bands.push({side,sand:outside.concat(edge("sand").reverse()),water:outside.concat(edge("water").reverse())});
  }
  return bands;
 }
 function coastWaves(x,y,radius,t){
  const lines=[];
  for(const side of coastSides){
   const [u,d]=coastUV(side,x,y);if(d>radius+440||d< -radius)continue;
   const lo=Math.max(0,Math.floor((u-radius)/18)*18),hi=Math.min(SIZE,u+radius+18);
   for(let at=lo;at<hi;at+=18)for(let j=0;j<3;j++){
    const depth=5+j*17+3.5*Math.sin(t*1.1+j*1.4+at*.006),end=Math.min(SIZE,at+18);
    const a=coastPoint(side,at,coastDepth(side,at).water-depth),b=coastPoint(side,end,coastDepth(side,end).water-depth);
    if(Math.hypot((a.x+b.x)/2-x,(a.y+b.y)/2-y)<radius+22)lines.push({a,b,width:j===0?.85:.32,foam:j===0});
   }
  }
  return lines;
 }
 const airport={x:95800,y:36200,w:2800,h:1250,name:"Lotnisko Regionalne Srebrna",runway:{x:95900,y:36850,w:1900,h:46}};
 const airportAt=(x,y)=>x>=airport.x&&x<=airport.x+airport.w&&y>=airport.y&&y<=airport.y+airport.h;
 const hamlets=[];
 const urban=(x,y)=>!!townAt(x,y);
 // Water is placed entirely inside rural blocks; ordinary roads do not cross the lakes.
 const lakes=[{x:23500,y:30500,rx:4300,ry:2700},{x:72000,y:42500,rx:3400,ry:2400},{x:50000,y:85000,rx:3100,ry:1900}];
 const forests=[{x:6500,y:14500,rx:4800,ry:4600},{x:27000,y:13000,rx:7600,ry:3800},{x:52000,y:12500,rx:7500,ry:4200},{x:76000,y:15000,rx:7000,ry:4500},{x:94500,y:29000,rx:3500,ry:6800},{x:50000,y:41000,rx:8000,ry:4300},{x:25500,y:42000,rx:6500,ry:3600},{x:7000,y:62000,rx:4500,ry:6000},{x:26500,y:63000,rx:7400,ry:5000},{x:74000,y:65000,rx:8000,ry:4700},{x:50000,y:96000,rx:8500,ry:3000},{x:95500,y:90000,rx:3500,ry:7000}];
 // Wooded ridges and riverbank copses grow in groups around the larger forests.
 for(const [x,y,rx,ry] of [[11,11,4,1.8],[32,16,4,2],[43,8.7,4,1.4],[60,16,3,2],[67,19,5,1.4],[83,23,3,3],[9,39,4,2],[19,37,3,2],[34,45,4,2.5],[40,32,3,2],[57,40,4,2],[66,40,3,2.5],[79,34,3.5,2],[89,43,4,2],[14,55,3,2],[21,57,4,2],[37,61,3,2.2],[56,60,4.3,2.2],[69,55,3,2],[83,61,4,3],[91,65,3,3],[17,73,6,2],[31,80,4,2.2],[44,75,4.5,2],[61,81,3,2.5],[77,85,4,2],[86,88,3,2.3],[33,93,4.5,1.8]]){
  forests.push({x:x*1000,y:y*1000,rx:rx*1000,ry:ry*1000});
 }
 const inside=(p,x,y)=>((x-p.x)/p.rx)**2+((y-p.y)/p.ry)**2<=1;
 function woodland(p,x,y){
  const dx=(x-p.x)/p.rx,dy=(y-p.y)/p.ry;if(Math.abs(dx)>1.14||Math.abs(dy)>1.14)return false;
  const a=Math.atan2(dy,dx),seed=p.x*.00031+p.y*.00014,k=1+.095*Math.sin(3*a+seed)+.054*Math.cos(5*a-seed)+.025*Math.sin(9*a+seed);
  return dx*dx+dy*dy<=k*k;
 }
 const baseForests=forests.slice(),groveCells=new Map();
 function addGrove(p){
  forests.push(p);
  for(let i=Math.floor((p.x-p.rx)/1000);i<=Math.floor((p.x+p.rx)/1000);i++)for(let j=Math.floor((p.y-p.ry)/1000);j<=Math.floor((p.y+p.ry)/1000);j++){
   const k=i+":"+j;if(!groveCells.has(k))groveCells.set(k,[]);groveCells.get(k).push(p);
  }
 }
 function landAt(x,y){if(x<0||x>SIZE||y<0||y>SIZE)return "boundary";const coast=coastAt(x,y);if(coast)return coast;if(riverAt(x,y))return "water";if(airportAt(x,y))return "airport";if(villageAt(x,y)||districts.some(d=>d.kind==="village"&&x>=d.left&&x<=d.right&&y>=d.top&&y<=d.bottom))return "village";if(urban(x,y))return "town";if(lakes.some(p=>inside(p,x,y)))return "water";if(baseForests.some(p=>woodland(p,x,y))||(groveCells.get(Math.floor(x/1000)+":"+Math.floor(y/1000))||[]).some(p=>inside(p,x,y)))return "forest";return (Math.sin(x/2400+y/4550)+.74*Math.cos(y/1700-x/7300)+.36*Math.sin((x+y)/850))>1.03?"meadow":"field";}
 let authoredPath=0;
 function line(name,p,o={}){const path=authoredPath++;let start=0;for(let i=1;i<p.length;i++){const len=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);raw.push({name,a:p[i-1],b:p[i],o,path,start,len});start+=len;}}
 const H=(name,y,xs,o)=>line(name,xs.map(x=>[x,y]),o),V=(name,x,ys,o)=>line(name,ys.map(y=>[x,y]),o);
 const xs=[1000,14000,38000,62000,86000,99000],ys=[8000,22000,36000,50000,64000,78000,92000,99000];
 const ruralNames=["Droga Północna","Droga Leśna","Droga Jeziorna","Droga Dolinna","Droga Polna","Droga Wzgórz","Droga Łąkowa","Obwodnica Południowa"];
 ys.forEach((y,i)=>H(ruralNames[i],y,xs));
 xs.forEach((x,i)=>V(i===0?"Obwodnica Zachodnia":i===xs.length-1?"Obwodnica Wschodnia":"Droga Regionalna "+i,x,i===0||i===xs.length-1?[1000,4000,...ys]:ys.slice(0,-1)));
 H("Droga Nadleśna",4000,xs);H("Obwodnica Północna",1000,xs);for(const x of xs.slice(1,-1))V("Droga do lasu",x,[1000,4000]);
 const names=["Zachodnia","Kwiatowa","Szkolna","Parkowa","Ratuszowa","Główna","Ogrodowa","Rynkowa","Kolejowa","Sportowa","Wschodnia"];
 for(const t of towns){
  const cx=Array.from({length:11},(_,i)=>t.left+i*200),cy=Array.from({length:7},(_,i)=>t.top+i*200);
  for(let i=0;i<cx.length;i++)V("ul. "+names[i],cx[i],cy,{slow:i===2,truckBan:i===7});
  for(let i=0;i<cy.length;i++){if(i===3)continue;H("ul. "+["Północna","Dworcowa","Szkolna","Główna","Lipowa","Słoneczna","Południowa"][i],cy[i],cx,{slow:i===2});}
  // Separate one-way connecting alleys, not a one-way whole city.
  line("ul. Jednokierunkowa",[[t.x-800,t.y+400],[t.x-700,t.y+480],[t.x-600,t.y+400]],{oneway:true,localOneWay:true,width:4.5,limit:30});
  // A three-approach roundabout, with a continuous anticlockwise carriageway.
  const rr=14,rx=t.x+1280,ry=t.y+200,ring=[];
  for(let i=0;i<=16;i++){const a=Math.PI-i*Math.PI/8;ring.push([rx+Math.cos(a)*rr,ry+Math.sin(a)*rr]);}
  line("Rondo "+t.name,ring,{roundabout:true,oneway:true,width:5.5,limit:30});
  line("ul. Rondo Zachód",[[t.right,t.y+200],ring[0]],{limit:30,width:8});
  line("ul. Rondo Północ",[ring[12],[rx,t.y]],{limit:30,width:8});
  line("ul. Rondo Południe",[ring[4],[rx,t.y+400],[t.right,t.y+400]],{limit:30,width:8});
  roundabouts.push({x:rx,y:ry,r:rr,id:t.id,town:t.id,name:"Rondo "+t.name});
  line(t.id<2?"ul. Łącznik Północny":"ul. Ślepa",[[t.x-800,t.y-600],[t.x-800,t.y-690],[t.x-720,t.y-690]],{deadend:t.id>=2,width:6,limit:20});
  line("Parking "+t.name,[[t.x-200,t.y-600],[t.x-200,t.y-650],[t.x-150,t.y-650],[t.x-150,t.y-675],[t.x-200,t.y-675],[t.x-200,t.y-650]],{parking:true,width:8,limit:20});
  parkingAreas.push({x:t.x-175,y:t.y-660,name:t.name});
  // A locally closed construction shortcut. The ordinary grid stays available.
  line("Roboty drogowe",[[t.x+600,t.y+200],[t.x+700,t.y+260],[t.x+800,t.y+200]],{works:true,width:6,limit:20,closed:true});
  // Authored underpasses/narrow bridges with matching restrictions and a legal alternative route.
  line("ul. Pod Mostem",[[t.x+400,t.y+400],[t.x+500,t.y+480],[t.x+600,t.y+400]],{underpass:true,width:6,limit:30,maxheight:"3"});
  line("Most Lokalny",[[t.x-400,t.y-400],[t.x-300,t.y-480],[t.x-200,t.y-400]],{bridge:true,width:5.6,limit:30,maxweight:"7"});
  line("ul. Wąska",[[t.x+400,t.y-400],[t.x+500,t.y-480],[t.x+600,t.y-400]],{narrow:true,width:3.0,limit:20,maxwidth:"2.2"});
  // Each village has a school crossing and a physical speed bump on a local street.
  line("ul. Przy Szkole",[[t.x-600,t.y+200],[t.x-500,t.y+260],[t.x-400,t.y+200]],{school:true,width:7,limit:30});
  line("ul. Osiedlowa",[[t.x+200,t.y+200],[t.x+300,t.y+260],[t.x+400,t.y+200]],{bump:true,width:7,limit:20});
 }
 // Grade-separated motorway corridor: paired carriageways and real access roads;
 // normal north/south travel passes around its ends. No perpendicular road at grade.
 const east=6014,west=5986,interchanges=Array.from({length:10},(_,i)=>8000+i*9000);
 const eastXs=[3000,...interchanges.flatMap(x=>[x-650,x+650]),97000];
 H("A1 · autostrada treningowa",east,eastXs,{motorway:true,oneway:true,width:8});
 H("A1 · autostrada treningowa",west,[...eastXs].reverse(),{motorway:true,oneway:true,width:8});
 for(const x of interchanges){
  line("Zjazd A1",[[x-650,east],[x-240,6900],[x,8000]],{ramp:true,oneway:true,width:4.5});
  line("Wjazd A1",[[x,8000],[x+240,6900],[x+650,east]],{ramp:true,oneway:true,width:4.5});
  line("Zjazd A1",[[x+650,west],[x+240,5100],[x,4000]],{ramp:true,oneway:true,width:4.5});
  line("Wjazd A1",[[x,4000],[x-240,5100],[x-650,west]],{ramp:true,oneway:true,width:4.5});
 }
 line("Wjazd A1",[[1000,8000],[2000,7000],[3000,east]],{ramp:true,oneway:true,width:4.5});
 line("Zjazd A1",[[97000,east],[98000,7000],[99000,8000]],{ramp:true,oneway:true,width:4.5});
 line("Wjazd A1",[[99000,4000],[98000,5000],[97000,west]],{ramp:true,oneway:true,width:4.5});
 line("Zjazd A1",[[3000,west],[2000,5000],[1000,4000]],{ramp:true,oneway:true,width:4.5});
 // An independent expressway along the southern perimeter. Approaches do not
 // cross its through carriageways at grade; local roads bypass either end.
 const sy=96014,sn=95986;
 H("S7 · droga ekspresowa",sy,eastXs,{expressway:true,oneway:true,width:8});
 H("S7 · droga ekspresowa",sn,[...eastXs].reverse(),{expressway:true,oneway:true,width:8});
 for(const x of interchanges){
  line("Zjazd S7",[[x-650,sy],[x-240,97500],[x,99000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
  line("Wjazd S7",[[x,99000],[x+240,97500],[x+650,sy]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
  line("Zjazd S7",[[x+650,sn],[x+240,94000],[x,92000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
  line("Wjazd S7",[[x,92000],[x-240,94000],[x-650,sn]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 }
 line("Wjazd S7",[[1000,99000],[2000,97800],[3000,sy]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 line("Zjazd S7",[[97000,sy],[98000,97800],[99000,99000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 line("Wjazd S7",[[99000,92000],[98000,93800],[97000,sn]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 line("Zjazd S7",[[3000,sn],[2000,93800],[1000,92000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 function station(x,y,vertical,n){
  const p=vertical?[[x,y+20],[x+18,y+20],[x+18,y-20],[x,y-20]]:[[x-20,y],[x-20,y+18],[x+20,y+18],[x+20,y]];
  line("Stacja paliw "+n,p,{station:true,width:8});stations.push({x:vertical?x+18:x,y:vertical?y:y+18,n});
 }
 for(const t of towns)station(t.x,t.y+550,true,t.id+1);
 for(let i=0;i<interchanges.length;i++)station(interchanges[i]+80,8000,false,13+i);
 // Curving woodland routes with wildlife crossing; each route connects to the rural grid.
 for(const [y,row] of [[8000,0],[36000,1],[64000,2]]){
  for(let i=0;i<4;i++){const x=xs[i];const right=xs[i+1],mid=(x+right)/2;const dy=row===1?-1900:1900;
   line("Droga przez las "+(row*4+i+1),[[x,y],[x+1100,y+dy],[mid,y+dy*1.25],[right-1100,y+dy],[right,y]],{wildlife:true,limit:70});
  }
 }
 // The named forest road must actually run through woodland, including the
 // reported DK12 km 0.2 near the western boundary. Continuous overlapping belts
 // also follow the authored woodland detours; cities/water retain precedence.
 // Named mixed-use parcels and their own connected streets.
 const layouts=[
  ["market","Market spożywczy",-200,400,true,"SKLEP","S","#39917c",24],
  ["mall","Centrum handlowe",-400,200,true,"GALERIA","CH","#be985a",42],
  ["church","Kościół",-200,-200,false,"KOŚCIÓŁ","+","#d4bd9c",12],
  ["estate","Osiedle mieszkaniowe",200,0,true,"OSIEDLE","O","#a1b4c1",32],
  ["playground","Plac zabaw",400,0,false,"PLAC ZABAW","Z","#8eb568",12],
  ["school","Szkoła",-600,0,false,"SZKOŁA","SZ","#c2b27d",16],
  ["retail","Pasaż sklepów",200,400,true,"PASAŻ","P","#c48e64",24],
  ["clinic","Przychodnia",-800,-200,false,"PRZYCHODNIA","M","#8cbab3",18]
 ];
 const tints=["#e2d7c5","#bfc9c9","#c9b6a1","#e1d5b4","#b5c3bc","#c2bbc9"];
 const names2=["Pod Lipami","Zielony Zakątek","Słoneczne Tarasy","Parkowe","Nowe Domy","Dębowe"];
 for(const town of towns){
  for(const [k,[baseKind,baseName,dx,dy,oneway,baseShort,baseIcon,baseColor,spaces]] of layouts.entries()){
   // Ten parishes, ten cemeteries. Preserve both remaining plots and their road IDs as cultural centres.
   const community=baseKind==="church"&&[9,10].includes(town.id),kind=community?"community":baseKind,name=community?"Dom kultury":baseName,short=community?"DOM KULTURY":baseShort,icon=community?"DK":baseIcon,color=community?"#baad9a":baseColor;
   const x=town.x+dx,y=town.y+dy,id=town.id*layouts.length+k,flip=(town.id+k)%2===1;
   const coord=(u,v)=>[x+(flip?200-u:u),y+(flip?200-v:v)];
   const rect=(u,v,w,h)=>({x:x+(flip?200-u-w:u),y:y+(flip?200-v-h:v),w,h});
   const label=(kind==="estate"?"Osiedle "+names2[town.id%6]:kind==="mall"?"Galeria "+town.name:name)+" · "+town.name;
   const site={id,town:town.id,kind,label,short,icon,color,x,y,w:200,h:200,buildings:[],courts:[],spaces:[],oneway,entrance:coord(0,0),exit:coord(200,200)};
   const b=(u,v,w,h,height,wall,roof,label="",shape="flat")=>site.buildings.push({...rect(u,v,w,h),height,wall,roof,label,shape,flip});
   const court=(u,v,w,h,kind)=>site.courts.push({...rect(u,v,w,h),kind});
   const tint=tints[town.id%6];
   if(kind==="market"){b(94,19,82,42,7.5,tint,"#56726b","MARKET","store");b(47,23,34,32,4.8,"#e0c7a0","#8c624b","PIEKARNIA","store");}
   else if(kind==="mall"){b(43,18,136,83,11+town.id%3,tint,"#627987","GALERIA","mall");b(44,108,32,14,4.2,"#d9b67f","#7c7364","KAWIARNIA","store");}
   else if(kind==="church"){b(82,32,27,69,10.5,"#d2bca0","#985e4c","","gable");const clock=town.name==="Wierzbica";b(87,18,17,20,clock?23:19+town.id%3,clock?"#aa6048":"#d2bca0",clock?"#57897e":"#526866","KOŚCIÓŁ","spire");if(clock)site.buildings.at(-1).clockTower=true;
    if(town.name==="Dębowy Las")Object.assign(site.buildings.at(-1),{oakFrame:true,wall:"#d5c7aa",roof:"#564e43"});
    if(town.name==="Nowe Łąki")Object.assign(site.buildings.at(-1),{roseWindow:true,wall:"#ac7560",roof:"#59716d"});
    if(town.name==="Kalinów")Object.assign(site.buildings.at(-1),{bellGallery:true,height:22,wall:"#8d684e",roof:"#54665f"});
    b(113,64,26,26,5.5,tint,"#9d6755","","gable");court(42,20,34,100,"garden");}
   else if(kind==="community"){b(82,32,27,69,8.5,"#d2bca0","#985e4c","DOM KULTURY","gable");b(87,18,17,20,6.5,tint,"#526866","BIBLIOTEKA","flat");b(113,64,26,26,5.5,tint,"#9d6755","ŚWIETLICA","gable");court(42,20,34,100,"garden");}
   else if(kind==="estate"){for(let i=0;i<3;i++)b(46+i*47,19+(i%2)*8,33,88-(i%2)*16,12+3*((town.id+i)%4),tints[(town.id+i)%6],"#798d97",i===0?"OSIEDLE":"","apartments");court(83,111,51,24,"garden");}
   else if(kind==="playground"){court(41,19,131,85,"playground");b(143,107,25,17,3.6,"#d4c7a0","#9e7959","PARK","gable");}
   else if(kind==="school"){b(43,20,87,46,9.5,tint,"#8e6250","SZKOŁA","gable");b(138,25,37,37,8.4,"#c1c8bc","#6b8b83","SALA");court(45,74,129,53,"sport");}
   else if(kind==="retail"){b(43,26,38,54,5.4,"#d9c4a3","#8e6554","PIEKARNIA","store");b(90,20,38,58,6.3,"#c5d4ce","#587e70","APTEKA","store");b(137,30,38,46,5.2,"#dfc0ad","#8a6c57","KAWIARNIA","store");}
   else{b(61,24,111,61,8.6,tint,"#68958e","PRZYCHODNIA","store");court(47,93,119,31,"garden");}
   const opts={parking:true,siteId:id,width:7,limit:20,oneway,localOneWay:oneway};
   line("Dojazd · "+label,[coord(0,0),coord(26,29),coord(26,150)],opts);
   line("Parking · "+label,[coord(26,150),coord(174,150)],{parking:true,siteId:id,siteAisle:true,width:20,limit:20});
   line("Wyjazd · "+label,[coord(174,150),coord(200,200)],opts);
   const perRow=spaces/2,start=100-perRow*3.05/2;
   for(let row=0;row<2;row++)for(let n=0;n<perRow;n++){
    const slot=rect(start+n*3.05,row?154:140.5,3.05,5.5);
    slot.occupied=(town.id*13+k*7+n*3+row)%7<2;site.spaces.push(slot);
    if(slot.occupied)parkedCars.push({id:"park-"+id+"-"+row+"-"+n,site:id,x:slot.x+slot.w/2,y:slot.y+slot.h/2,a:(row?-Math.PI/2:Math.PI/2)+(flip?Math.PI:0),kind:"car",color:["#c4d0d8","#a3aeba","#e8e4dc","#486785","#b46058"][(id+n+row)%5]});
   }
   const target=coord(100,150);site.targetX=target[0];site.targetY=target[1];urbanSites.push(site);
  }
  // Through streets usable by autonomous traffic, independent of parking entrances.
  for(const [j,dx,dy] of [[0,-800,-400],[1,600,-200]]){
   const x=town.x+dx,y=town.y+dy,pts=[[x,y],[x+38,y+32],[x+155,y+32],[x+174,y+165],[x+200,y+200]];
   if((town.id+j)%2)pts.reverse();
   line((j?"ul. Rzemieślnicza":"ul. Spacerowa")+" · "+town.name,pts,{oneway:true,localOneWay:true,urbanConnector:true,width:5.5,limit:30});
  }
 }
 // Connected bypasses and independent dual-carriageway shortcuts in rural blocks.
 // Approach from separated 45-degree branches, rather than overlapping the radial street.
 const previousRingLayout=[[[0,-600],[240,-860],[1450,-860],[1650,-280],[1280,0]],[[1280,0],[1750,120],[1750,1050],[350,1050],[0,600]],[[0,600],[-350,1050],[-1600,1050],[-1700,160],[-1000,0]],[[-1000,0],[-1700,-160],[-1600,-1050],[-350,-1050],[0,-600]]];
 const ringLayout=[[[0,-600],[240,-860],[1450,-860],[1650,-370],[1280,0]],[[1280,0],[1750,470],[1750,1050],[350,1050],[0,600]],[[0,600],[-350,1050],[-1600,1050],[-1600,600],[-1000,0]],[[-1000,0],[-1600,-600],[-1600,-1050],[-350,-1050],[0,-600]]];
 for(const t of towns){const name="Obwodnica "+t.name,points=ringLayout.flatMap((p,i)=>i?p.slice(1):p).map(([x,y])=>[t.x+x,t.y+y]);line(name,points,{bypass:true,bypassTown:t.id,width:10,limit:70});bypasses.push({town:t.id,name,points,x:t.x,y:t.y});}
 function fastLink(name,from,to,expressway){
  const dx=to[0]-from[0],dy=to[1]-from[1],len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len,nx=-uy,ny=ux,pt=(d,o)=>[from[0]+ux*d+nx*o,from[1]+uy*d+ny*o],id=fastCorridors.length;
  for(const side of [-1,1]){
   const p=pt(850,side*15),q=pt(len-850,side*15),a=side===1?from:to,b=side===1?to:from,first=side===1?p:q,last=side===1?q:p,code=expressway?"S8":"A2",ramp={ramp:true,expressRamp:expressway,oneway:true,width:4.5,fastLink:id};
   line("Wjazd "+code,[a,first],ramp);line(name,[first,last],{fastLink:id,width:8,oneway:true,expressway,motorway:!expressway});line("Zjazd "+code,[last,b],ramp);
  }
  fastCorridors.push({id,name,expressway,from,to,length:len-1700});
 }
 fastLink("A2 · autostrada centralna",[39750,51050],[62000,64000],false);
 fastLink("S8 · droga ekspresowa zachodnia",[15750,51050],[38000,64000],true);
 function newSite(kind,label,short,icon,color,x,y,w,h,target,extra={}){const id=urbanSites.length,s={id,town:null,kind,label,short,icon,color,x,y,w,h,targetX:target[0],targetY:target[1],buildings:[],courts:[],spaces:[],oneway:false,...extra};urbanSites.push(s);return s;}
 function building(s,x,y,w,h,height,wall,roof,label="",shape="gable"){s.buildings.push({x,y,w,h,height,wall,roof,label,shape,flip:false});}
 function bayRow(s,x,y,count,seed=0){for(let i=0;i<count;i++){const p={x:x+i*3.05,y,w:3.05,h:5.5,occupied:(i+seed)%5===0};s.spaces.push(p);if(p.occupied)parkedCars.push({id:"park-extra-"+s.id+"-"+i,site:s.id,x:p.x+p.w/2,y:p.y+p.h/2,a:Math.PI/2,kind:"car",color:"#8fa6b7"});}}
 for(const t of towns){
  const x=t.x-200,y=t.y+200,s=newSite("centre","Centrum · "+t.name,"CENTRUM","C","#d3b36e",x,y,200,200,[x+100,y+150],{centreTown:t.id});
  building(s,x+45,y+23,50,45,15,"#e0c9a3","#926d57","RATUSZ");building(s,x+98,y+20,28,45,12,"#d9c1ac","#886d5e","KAMIENICE","apartments");building(s,x+132,y+22,44,64,20,"#b7c8c9","#587484","BIURA","apartments");building(s,x+46,y+91,34,36,9,"#e3d2ae","#927864","HOTEL","store");s.courts.push({x:x+92,y:y+92,w:78,h:41,kind:"square"});
  line("Dojazd · "+s.label,[[x,y],[x+26,y+29],[x+26,y+150]],{parking:true,siteId:s.id,width:7,limit:20});line("Parking · "+s.label,[[x+26,y+150],[x+174,y+150]],{parking:true,siteId:s.id,siteAisle:true,width:20,limit:20});line("Wyjazd · "+s.label,[[x+174,y+150],[x+200,y+200]],{parking:true,siteId:s.id,width:7,limit:20});bayRow(s,x+65,y+140.5,23,t.id);
 }
 const villageNames=["Lipniki","Młynowo","Zalesie","Wólka","Dąbrowa","Stare Pole","Rudniki","Wierzbowa","Łęgi","Klonowo","Kamionka","Brzozówka"];
 for(const [row,yy] of [36000,64000,92000].entries())for(const [col,xx] of [14000,38000,62000,86000].entries()){
  const sy=row===0?1:-1,id=villages.length,name=villageNames[id],p=(u,v)=>[xx+u,yy+v*sy],rect=(u,v,w,h)=>({x:xx+u,y:yy+(sy===1?v:-v-h),w,h});
  const v={id,name,x:xx+300,y:yy+340*sy,left:xx+20,right:xx+650,top:Math.min(yy+40*sy,yy+650*sy),bottom:Math.max(yy+40*sy,yy+650*sy),anchor:[xx,yy],sign:sy,town:row*4+col};villages.push(v);
  const b=rect(35,70,590,555),s=newSite("village","Wieś "+name,name,"W","#b2bd85",b.x,b.y,b.w,b.h,p(300,180),{village:id});
  const loop=[p(90,180),p(510,180),p(510,520),p(90,520),p(90,180)];
  line("Dojazd · "+name,[[xx,yy],p(90,180)],{village:id,width:7,limit:50});
  for(let k=1;k<loop.length;k++)line("ul. Wiejska · "+name,[loop[k-1],loop[k]],{village:id,siteId:s.id,siteDestination:k===1,width:7,limit:40});
  for(let k=0;k<7;k++){const q=rect(118+k*49,215+(k%2)*18,23,17);building(s,q.x,q.y,q.w,q.h,4.5+k%3,"#e4d3ad","#9e6651");const a=rect(118+k*49,436-(k%2)*16,27,21);building(s,a.x,a.y,a.w,a.h,5.5,"#c5bca1","#766756",k===0?"GOSPODARSTWO":"");}
  const shop=rect(330,92,45,35),barn=rect(184,300,79,41),yard=rect(300,300,130,84);building(s,shop.x,shop.y,shop.w,shop.h,4.6,"#d2ddc5","#657d69","SKLEP","store");building(s,barn.x,barn.y,barn.w,barn.h,7,"#c5b7a1","#957457","STODOŁA");s.courts.push({...yard,kind:"field"});v.loop=loop;v.site=s.id;
 }
 {
  const s=newSite("airport",airport.name,"LOTNISKO","✈","#9dbfc8",airport.x,airport.y,airport.w,airport.h,[98320,36600]);
  line("Dojazd na lotnisko",[[99000,36000],[98650,36200],[98000,36200],[98000,36600]],{airport:true,width:10,limit:50});line("Terminal · parking",[[98000,36600],[98650,36600]],{airport:true,parking:true,siteId:s.id,siteAisle:true,width:20,limit:20});line("Wyjazd z lotniska",[[98650,36600],[98650,36200]],{airport:true,width:9,limit:30});
  building(s,98040,36630,480,85,15,"#c0d4db","#628391","TERMINAL","mall");building(s,98010,36300,90,65,10,"#b2c7d0","#687f8d","PARKING P1","flat");building(s,97790,36500,18,18,28,"#d7dedc","#5c7f90","WIEŻA","flat");building(s,97320,36430,160,90,13,"#aab8bd","#758b92","HANGAR","flat");s.courts.push({...airport.runway,kind:"runway"},{x:97650,y:36735,w:760,h:72,kind:"apron"});bayRow(s,98170,36590.5,46,2);airport.site=s.id;
 }
 for(const side of [-1,1])for(const [i,yy] of [22000,50000,78000].entries()){
  const anchor=side===1?99000:1000,u=d=>anchor+side*d,rx=side===1?anchor:anchor-700,name="Plaża "+(side===1?"Wschodnia":"Zachodnia")+" "+(i+1),s=newSite("beach",name,"PLAŻA","P","#e3cb83",rx,yy,700,450,[u(380),yy+200]);
  line("Dojazd · "+name,[[anchor,yy],[u(140),yy+65],[u(380),yy+90]],{coast:true,width:7,limit:30});line("Parking · "+name,[[u(380),yy+90],[u(380),yy+290]],{coast:true,parking:true,siteId:s.id,siteAisle:true,width:12,limit:20});line("Wyjazd · "+name,[[u(380),yy+290],[u(130),yy+345],[anchor,yy]],{coast:true,width:7,limit:30});
  building(s,Math.min(u(265),u(330)),yy+145,65,26,5,"#e4d1ad","#947356","BAR PLAŻOWY","store");building(s,Math.min(u(445),u(475)),yy+190,30,19,5,"#e6d4a8","#9b7350","RATOWNICY","flat");s.courts.push({x:Math.min(u(550),u(605)),y:yy+28,w:55,h:245,kind:"beach"});
 }
 // Coastal promenades: append without splitting any existing road interior.
 const coastRoutes=[];
 for(const side of [-1,1]){
  const mirror=x=>side===-1?x:SIZE-x,name="Droga Nadmorska "+(side===-1?"Zachodnia":"Wschodnia"),points=[];
  const ys=[22290,50290,78290];
  for(let i=0;i<ys.length-1;i++){
   const lo=ys[i],hi=ys[i+1],count=Math.ceil((hi-lo)/350);
   for(let j=0;j<count;j++){const y=lo+(hi-lo)*j/count;points.push([mirror(470),y]);}
  }
  points.push([mirror(470),ys.at(-1)]);
  line(name,points,{coast:true,scenicCoast:true,width:7,limit:40});
  for(const y of ys)line("Łącznik nadmorski "+side+" "+y,[[mirror(620),y],[mirror(470),y]],{coast:true,width:7,limit:30});
  coastRoutes.push({name,side,length:56000});
 }
 // One connected examination-training complex, appended to the existing graph.
 // Geometry references: Dz.U. 2023 poz. 2659, annex 1 figs 1–4 and 6–9.
 const practiceCategories=[...new Set(R.vehicles.map(v=>v.cat))];
 const practiceSite=newSite("maneuver","Plac manewrowy","Plac manewrowy","L","#69c6e9",14358,23104,565,570,[14425,23142]);
 const practicePads=practiceCategories.map((cat,i)=>{
  const col=i%4,row=Math.floor(i/4),x=14365+col*140,y=23132+row*140,w=120,h=116;
  return {id:i,cat,x,y,w,h,cx:x+w/2,site:practiceSite.id,road:null,exercises:[]};
 });
 const practiceRows=[23120,23260,23400,23540];
 line("Dojazd · Plac manewrowy",[[14350,23050],...practiceRows.map(y=>[14350,y])],{parking:true,width:8,limit:20});
 for(let row=0;row<4;row++){
  const pads=practicePads.filter((p,i)=>Math.floor(i/4)===row),y=practiceRows[row];
  line("Aleja · Plac manewrowy",[[14350,y],...pads.map(p=>[p.cx,y])],{parking:true,width:8,limit:20});
  for(const p of pads){
   line("Wjazd · kat. "+p.cat,[[p.cx,y],[p.cx,p.y]],{parking:true,width:6,limit:20});
   line("Plac manewrowy · kat. "+p.cat,[[p.cx,p.y],[p.cx,p.y+p.h-4]],{parking:true,siteAisle:true,siteId:practiceSite.id,practicePad:p.id,width:8,limit:["AM","A1","A2","A"].includes(p.cat)?60:20});
  }
 }
 const pp=(x,y)=>({x,y}),arcPoints=(x,y,r)=>Array.from({length:25},(_,i)=>{const a=-Math.PI/2+i*Math.PI/48;return pp(x+r*Math.cos(a),y+r*Math.sin(a));});
 function practiceArc(p,x,y,dim,types=null){
  const {a,b,c,d,e,r,R,g,f}=dim,outer=[pp(x,y),...arcPoints(x+a,y+R,R),pp(x+a+R,y+R+e)],inner=[pp(x,y+b),...arcPoints(x+c,y+b+r,r),pp(x+c+r,y+b+r+d)];
  const center=outer.map((q,i)=>pp((q.x+inner[i].x)/2,(q.y+inner[i].y)/2)),stop=f||Math.min(15,a-3),endStop=f||Math.min(15,d-1);
  const start=pp(x+stop/2,y+b/2),end=pp(x+a+R-g/2,y+R+e-endStop/2);
  const lines=[outer,inner,[outer[0],inner[0]],[outer.at(-1),inner.at(-1)],[pp(x+stop,y),pp(x+stop,y+b)],[pp(x+a+R-g,y+R+e-endStop),pp(x+a+R,y+R+e-endStop)]];
  const posts=[outer[0],inner[0],outer[1],inner[1],outer[13],inner[13],outer.at(-1),inner.at(-1),...lines.slice(4).flat()];
  return {id:"arc",title:"Jazda pasem do przodu i do tyłu",fig:1,dim,types,lines,posts,forward:[start,...center.slice(1,-1),end],reverse:true,start,end};
 }
 function practiceBike(p){
  const x=p.x+10,y=p.y+15,slowPosts=[],slow=[pp(x,y+1)],fastPosts=[],fast=[pp(x,y+25)];
  for(let i=0;i<5;i++){const u=x+6+i*3.5,v=y+(i%2)*2.1;slowPosts.push(pp(u,v),pp(u,v+1.9));slow.push(pp(u,v+.95));}
  slow.push(pp(x+25,y+1));p.exercises.push({id:"slow",fig:6,title:"Slalom wolny · 5 bramek",types:["moped","motorcycle"],lines:[],posts:slowPosts,forward:slow,start:slow[0],end:slow.at(-1)});
  for(let i=0;i<5;i++){const u=x+32+i*7,v=y+25;if(i===0||i===4){fastPosts.push(pp(u,v-.75),pp(u,v+.75));fast.push(pp(u,v));}else{fastPosts.push(pp(u,v));fast.push(pp(u,v+(i%2?1.65:-1.65)));}}
  fast.push(pp(x+68,y+25));p.exercises.push({id:"fast",fig:7,title:"Slalom szybki",types:["moped","motorcycle"],lines:[],posts:fastPosts,forward:fast,start:fast[0],end:fast.at(-1)});
  const fx=x+6,fy=y+42,rect=[pp(fx,fy),pp(fx+14,fy),pp(fx+14,fy+7),pp(fx,fy+7),pp(fx,fy)],eight=[[17,3.5],[14,3.5],[11.8,1],[8.5,1],[7,3.5],[5.5,6],[2,6],[1,3.5],[2,1],[5.5,1],[7,3.5],[8.5,6],[12,6],[13,3.5],[17,3.5]].map(([u,v])=>pp(fx+u,fy+v));
  p.exercises.push({id:"eight",fig:9,title:"Ósemka",types:["moped","motorcycle"],lines:[rect],posts:[pp(fx+3.5,fy+3.5),pp(fx+10.5,fy+3.5)],forward:eight,start:eight[0],end:eight.at(-1)});
  if(p.cat!=="AM"){
   const ox=x+48,oy=y+65,posts=[pp(ox,oy-1),pp(ox,oy+1),pp(ox+10,oy-.5),pp(ox+10,oy),pp(ox+10,oy+.5),pp(ox+20,oy-1),pp(ox+20,oy+1)],forward=[pp(x,oy),pp(ox,oy),pp(ox+10,oy-2.2),pp(ox+20,oy),pp(ox+33,oy)];
   p.exercises.push({id:"avoid",fig:8,title:"Ominięcie przeszkody",types:["motorcycle"],lines:[],posts,forward,start:forward[0],end:forward.at(-1)});
  }
 }
 const lightDim={a:30.5,b:3,c:27.5,d:6,e:9,f:5,g:3,r:6,R:6},mediumDim={a:34,b:3.5,c:27.5,d:12,e:18.5,f:null,g:3.5,r:12,R:9},heavyDim={a:32,b:4,c:25,d:19,e:26,f:null,g:4,r:15,R:12},semiDim={a:38,b:4,c:22,d:16.5,e:31.5,f:null,g:5,r:18,R:7};
 function practiceParking(p){
  const short=["B+E","C1","C","D1"].includes(p.cat),semi=p.cat==="C+E",depth=short?14:19,width=short?4:semi?5:4.5,entry=short?12:semi?18:16;
  const x=p.x+75,y=p.y+24;
  function parking(id,fig,title,pts,guide,reverse=true){p.exercises.push({id,fig,title,lines:[pts],posts:pts.filter((v,i)=>i<pts.length-1),forward:guide,reverse,start:guide[0],end:guide.at(-1)});}
  const perp=[pp(x,y),pp(x,y+depth),pp(x+width,y+depth),pp(x+width,y)],guide=[pp(x+width/2,y-entry),pp(x+width/2,y-3),pp(x+width/2,y+depth/2)];
  parking("perp",3,"Parkowanie prostopadłe",perp,guide);
  const sx=x+2,sy=p.y+56,skew=depth/Math.sqrt(3),sw=semi?5.1:4.6,angled=[pp(sx,sy),pp(sx+skew,sy+depth),pp(sx+skew+sw,sy+depth),pp(sx+sw,sy)],ag=[pp(sx-4,sy-7),pp(sx+sw/2,sy),pp(sx+skew/2+sw/2,sy+depth/2)];
  parking("angled",2,"Parkowanie skośne",angled,ag);
  if(["B","B1","C1","C","D1","D"].includes(p.cat)){const u=p.x+13,v=p.y+91,len=["B","B1"].includes(p.cat)?8:["D1","D"].includes(p.cat)?16:12;parking("parallel",4,"Parkowanie równoległe",[pp(u,v),pp(u,v+3),pp(u+len,v+3),pp(u+len,v)],[pp(u+len+8,v-3),pp(u+len,v-1),pp(u+len/2,v+1.5)]);}
 }
 for(const p of practicePads){
  if(["AM","A1","A2","A"].includes(p.cat)){practiceBike(p);if(p.cat==="AM")p.exercises.push(practiceArc(p,p.x+7,p.y+82,lightDim,["quad"]));}
  else {const dim=["B","B1"].includes(p.cat)?lightDim:["C1","C","D1"].includes(p.cat)?mediumDim:p.cat==="C+E"?semiDim:heavyDim;p.exercises.push(practiceArc(p,p.x+8,p.y+14,dim));practiceParking(p);}
 }
 // Training-only extras on unused perimeter strips. The hill is a 10% grade,
 // with a level top long enough for combinations and a gentle exit transition.
 for(const p of practicePads){
  const x=p.x+108,y=p.y+16,half=3.8,ramp={x,y,half,up0:y+10,up1:y+24,top1:y+47,down1:y+61,rise:1.4};
  p.hill=ramp;
  const forward=[pp(x,y),pp(x,y+8),pp(x,y+19),pp(x,y+32),pp(x,y+47),pp(x,y+61),pp(x,y+73)];
  p.exercises.push({id:"hill",title:"Ruszanie na wzniesieniu",fig:10,training:true,hill:true,stopAt:2,lines:[],posts:[],forward,start:forward[0],end:forward.at(-1)});
  const v=p.y+105,u=p.x+9,points=[pp(u,v),pp(u+24,v),pp(u+50,v),pp(u+78,v)];
  p.exercises.push({id:"brake",title:"Hamowanie do wyznaczonej linii",fig:11,training:true,braking:true,lines:[[pp(u,v-2),pp(u+78,v-2)],[pp(u,v+2),pp(u+78,v+2)],[pp(u+78,v-2),pp(u+78,v+2)]],posts:[],forward:points,start:points[0],end:points.at(-1)});
 }
 // A common longitudinal profile for the road surface, scenery and
 // drivetrain. Leave bridges, urban streets, ramps and junctions level.
 const rollingRoads=new WeakMap();
 function roadTerrain(r){
  if(!r)return null;
  if(rollingRoads.has(r))return rollingRoads.get(r);
  let profile=null;
  if(!r.urban&&!r.oneway&&!r.station&&!r.ramp&&!r.motorway&&!r.expressway&&r.len>420&&r.width<13&&
     !r.waterCrossings?.length&&!r.feature.closed&&!r.feature.roundabout&&!r.feature.raceTrack&&
     !r.feature.parking&&!r.feature.homeDrive&&!r.feature.pedestrian&&!Number.isInteger(r.feature.practicePad)){
   const seed=(Math.imul(r.id+3,2654435761)>>>0);
   const buffer=72+(seed%24),span=r.len-buffer*2;
   const count=Math.max(1,Math.round(span/(360+seed%115))),period=span/count;
   const grade=.028+.019*((seed>>>8)%127)/126;
   profile={r,buffer,end:r.len-buffer,period,grade,height:grade*period/Math.PI};
  }
  rollingRoads.set(r,profile);return profile;
 }
 function roadHeight(profile,u){
  if(!profile||u<=profile.buffer||u>=profile.end)return 0;
  const wave=Math.sin(Math.PI*(u-profile.buffer)/profile.period);
  return profile.height*wave*wave;
 }
 function roadSlope(r,u,a){
  const p=roadTerrain(r);if(!p||u<=p.buffer||u>=p.end)return 0;
  return p.grade*Math.sin(2*Math.PI*(u-p.buffer)/p.period)*Math.cos(a-r.a);
 }
 function practiceElevation(x,y){
  const p=practicePadAt(x,y),h=p?.hill;if(!h||Math.abs(x-h.x)>h.half||y<h.up0||y>h.down1)return 0;
  return y<h.up1?h.rise*(y-h.up0)/(h.up1-h.up0):y<=h.top1?h.rise:h.rise*(h.down1-y)/(h.down1-h.top1);
 }
 function practiceGradient(x,y,a){
  const h=practicePadAt(x,y)?.hill;if(!h||Math.abs(x-h.x)>h.half)return 0;
  return (y>h.up0&&y<h.up1?h.rise/(h.up1-h.up0):y>h.top1&&y<h.down1?-h.rise/(h.down1-h.top1):0)*Math.sin(a);
 }
 function practicePadAt(x,y){return practicePads.find(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h)||null;}
 function practicePadFor(index){return practicePads.find(p=>p.cat===vehicle(index).cat)||null;}
 function practiceGuide(g){
  if(g.practicalExamActive&&g.practicalExamPhase!=="yard")return null;
  const pad=practicePadAt(g.x,g.y);if(!pad){g.practice=null;return null;}
  const v=vehicle(g.index);if(pad.cat!==v.cat){g.practice=null;return {pad,wrong:true,label:"Kat. "+pad.cat+" — przejedź na plac "+v.cat,points:[],target:{x:pad.cx,y:pad.y}};}
  const tasks=pad.exercises.filter(x=>(!x.types||x.types.includes(v.type))&&(!g.practicalExamActive||g.practicalYardTasks?.includes(x.id)));if(!tasks.length)return null;
  const dist=p=>Math.hypot(g.x-p.x,g.y-p.y),now=Number.isFinite(g.t)?g.t:0,nearest=g.practicalExamActive?tasks[0]:tasks.slice().sort((a,b)=>dist(a.start)-dist(b.start))[0];
  let s=g.practice;
  if(!s||s.pad!==pad.id||s.vehicle!==g.index||!tasks.some(x=>x.id===s.id)){s=g.practice={pad:pad.id,vehicle:g.index,id:nearest.id,phase:"start",cursor:0,completed:[],previous:null};}
  s.completed=Array.isArray(s.completed)?s.completed.filter(id=>tasks.some(q=>q.id===id)):[];
  let task=tasks.find(x=>x.id===s.id),tol=task.id==="arc"?1.8:task.hill?2.1:2.4;
  const previous=s.previous;s.previous={x:g.x,y:g.y};
  const passed=point=>{
   if(dist(point)<=tol)return true;if(!previous)return false;
   const dx=g.x-previous.x,dy=g.y-previous.y,len=dx*dx+dy*dy;
   if(len<1e-8||len>144)return false;
   const t=clamp(((point.x-previous.x)*dx+(point.y-previous.y)*dy)/len,0,1);
   return Math.hypot(point.x-previous.x-dx*t,point.y-previous.y-dy*t)<=tol;
  };
  const complete=()=>{
   if(!s.completed.includes(task.id))s.completed.push(task.id);
   s.phase="complete";s.completedAt=now;s.cursor=0;
  };
  if(s.phase==="complete"&&s.completed.length<tasks.length&&(now-(s.completedAt??now)>=1.2||dist(task.end)>5&&(!task.reverse||dist(task.start)>5))){
   const next=tasks.slice(tasks.indexOf(task)+1).concat(tasks).find(q=>!s.completed.includes(q.id));
   if(next){task=next;s.id=next.id;s.phase="start";s.cursor=0;s.hillStopped=false;s.previous=null;}
  }
  if(s.phase==="start"&&dist(task.start)<tol){s.phase="forward";s.cursor=1;s.hillStopped=false;s.hillPeak=null;}
  let points=s.phase==="reverse"?task.forward.slice().reverse():task.forward;
  if(s.phase==="forward"||s.phase==="reverse"){
   s.cursor=clamp(Math.floor(s.cursor||0),0,points.length-1);
   // Only ordered waypoints can advance. Dense arc points may be consumed in
   // one physics step, without requiring the driver to hit an invisible pixel.
   while(s.cursor<points.length-1&&passed(points[s.cursor])){
    if(task.hill&&s.phase==="forward"&&s.cursor===task.stopAt&&!s.hillStopped){
     if(dist(points[s.cursor])<tol&&Math.abs(g.v)<.12){s.hillStopped=true;s.hillPeak=g.y;s.hillRollback=0;s.phase="hill-start";}
     break;
    }
    s.cursor++;
   }
   if(s.cursor>=points.length-1&&dist(points.at(-1))<tol&&Math.abs(g.v)<.2){
    if(s.phase==="forward"&&task.reverse){s.phase="reverse";s.cursor=1;points=task.forward.slice().reverse();}
    else complete();
   }
  }else if(s.phase==="hill-start"){
   s.hillPeak=Math.max(s.hillPeak??g.y,g.y);
   s.hillRollback=Math.max(s.hillRollback||0,s.hillPeak-g.y);
   if(s.hillRollback>.2){s.hillFailed=true;s.phase="start";s.cursor=0;s.hillStopped=false;}
   else if(g.v>.18&&g.y>(task.forward[task.stopAt].y-.8)){s.phase="forward";s.cursor=task.stopAt+1;}
  }
  const all=s.completed.length===tasks.length,finished=s.phase==="complete",waiting=s.phase==="hill-start"||task.hill&&s.phase==="forward"&&s.cursor===task.stopAt&&!s.hillStopped;
  const target=s.phase==="start"?task.start:finished?(all?null:task.reverse?task.start:task.end):s.phase==="hill-start"?task.forward[task.stopAt+1]:points[s.cursor];
  const label=s.phase==="start"?(s.hillFailed?"Cofnięcie na wzniesieniu powyżej 20 cm — powtórz: ":"Podjedź do początku: ")+task.title:s.phase==="hill-start"?"Rusz pod górę bez cofania":waiting?"Zatrzymaj pojazd na wzniesieniu":s.phase==="reverse"?"Cofnij do pola początkowego":finished?(all?"Wszystkie stanowiska ukończone":"Ćwiczenie zakończone — następne stanowisko"):s.cursor===points.length-1?"Zatrzymaj pojazd: "+task.title:task.title;
  const remainingPoints=s.phase==="start"?[task.start]:finished?[]:s.phase==="hill-start"?points.slice(task.stopAt+1):points.slice(s.cursor);
  let remaining=target?dist(target):0;for(let i=1;i<remainingPoints.length;i++)remaining+=Math.hypot(remainingPoints[i].x-remainingPoints[i-1].x,remainingPoints[i].y-remainingPoints[i-1].y);
  return {pad,task,phase:s.phase,cursor:s.cursor,points,label,target,remaining,remainingPoints,completed:s.completed.length,total:tasks.length,all,waiting};
 }
 // A second, wider roundabout in each town, on the north-west side of town.
 // Each ring has three radial approaches to three distinct existing street ends.
 // These do not cross the bypass or split existing road interiors.
 for(const t of towns){
  const cx=t.x-1110,cy=t.y-400,rr=18,ring=[];
  for(let i=0;i<=16;i++){const a=Math.PI-i*Math.PI/8;ring.push([cx+rr*Math.cos(a),cy+rr*Math.sin(a)]);}
  const name="Rondo Północno-Zachodnie · "+t.name,opts={roundabout:true,oneway:true,width:6.5,limit:30};
  line(name,ring,opts);
  const arm={width:7,limit:30,roundaboutAccess:true};
  line("ul. Rondo · Dworcowa", [ring[8],[t.left,cy]],arm);
  line("ul. Rondo · Północna", [ring[12],[cx,t.y-580],[cx+20,t.y-600],[t.left,t.y-600]],arm);
  line("ul. Rondo · Szkolna", [ring[4],[cx,t.y-220],[cx+20,t.y-200],[t.left,t.y-200]],arm);
  roundabouts.push({x:cx,y:cy,r:rr,id:roundabouts.length,town:t.id,name});
  // Two formerly blind local streets become real links to the next block.
  if(t.id<2)line("ul. Łącznik Północny",[[t.x-720,t.y-690],[t.x-650,t.y-690],[t.x-600,t.y-640],[t.x-600,t.y-600]],{width:6,limit:20,localLink:true});
  else{
   // The remaining signed cul-de-sacs terminate in an actual turning loop.
   const x=t.x-702,y=t.y-690,R=18,pts=[];
   for(let i=0;i<=12;i++){const a=Math.PI-i*Math.PI/6;pts.push([x+R*Math.cos(a),y+R*Math.sin(a)]);}
   line("Plac do zawracania · "+t.name,pts,{deadend:true,turnaround:true,parking:true,width:6,limit:20});
  }
 }
 // Fictional Polish route numbers, stable across intersections and city limits.
 // A/S carriageways share a common geographic chainage, increasing in one direction.
 const numbered=new Map(ruralNames.map((name,i)=>[name,{ref:String([11,12,15,16,19,20,22,25][i]),kind:"national"}]));
 for(const [i,name] of ["Obwodnica Zachodnia","Droga Regionalna 1","Droga Regionalna 2","Droga Regionalna 3","Droga Regionalna 4","Obwodnica Wschodnia","Droga Nadleśna","Obwodnica Północna"].entries())numbered.set(name,{ref:String(501+i),kind:"regional"});
 for(let i=1;i<=12;i++)numbered.set("Droga przez las "+i,{ref:String(610+i-1),kind:"regional"});
 for(const b of bypasses)numbered.set(b.name,{ref:String(701+b.town),kind:"regional"});
 function routeChain(s,t0,t1,A,B){
  const route=numbered.get(s.name),o=s.o;
  if(o.motorway||o.expressway){
   const ref=s.name.match(/^[AS][0-9]+/)?.[0];if(!ref)return null;
   let at=p=>p.x-3000;
   if(o.fastLink!==undefined){const c=fastCorridors[o.fastLink],dx=c.to[0]-c.from[0],dy=c.to[1]-c.from[1],len=Math.hypot(dx,dy);at=p=>((p.x-c.from[0])*dx+(p.y-c.from[1])*dy)/len-850;}
   return {key:ref,ref,kind:o.motorway?"motorway":"expressway",start:Math.max(0,at(A)),end:Math.max(0,at(B))};
  }
  return {key:route?"R"+route.ref:"path-"+s.path,ref:route?.ref??null,kind:route?.kind??"local",start:s.start+s.len*t0,end:s.start+s.len*t1};
 }
 const cuts=raw.map(()=>[0,1]),eps=1e-6;
 function param(s,p){let x=s.b[0]-s.a[0],y=s.b[1]-s.a[1];return ((p[0]-s.a[0])*x+(p[1]-s.a[1])*y)/(x*x+y*y);}
 const rawCells=new Map(),BIN=2000;
 const boundsKeys=(x1,y1,x2,y2,size)=>{const out=[];for(let x=Math.floor(x1/size);x<=Math.floor(x2/size);x++)for(let y=Math.floor(y1/size);y<=Math.floor(y2/size);y++)out.push(x+":"+y);return out;};
 const rawKeys=s=>boundsKeys(Math.min(s.a[0],s.b[0]),Math.min(s.a[1],s.b[1]),Math.max(s.a[0],s.b[0]),Math.max(s.a[1],s.b[1]),BIN);
 raw.forEach((s,i)=>{for(const key of rawKeys(s)){if(!rawCells.has(key))rawCells.set(key,[]);rawCells.get(key).push(i);}});
 for(let i=0;i<raw.length;i++)for(const j of new Set(rawKeys(raw[i]).flatMap(key=>rawCells.get(key)||[]).filter(j=>j>i))){
  const a=raw[i],b=raw[j],rx=a.b[0]-a.a[0],ry=a.b[1]-a.a[1],sx=b.b[0]-b.a[0],sy=b.b[1]-b.a[1],qx=b.a[0]-a.a[0],qy=b.a[1]-a.a[1],d=rx*sy-ry*sx;
  if(Math.abs(d)>eps){const t=(qx*sy-qy*sx)/d,u=(qx*ry-qy*rx)/d;if(t>=-eps&&t<=1+eps&&u>=-eps&&u<=1+eps){cuts[i].push(clamp(t,0,1));cuts[j].push(clamp(u,0,1));}}
  else if(Math.abs(qx*ry-qy*rx)<eps){for(const p of [a.a,a.b]){const u=param(b,p);if(u>eps&&u<1-eps)cuts[j].push(u);}for(const p of [b.a,b.b]){const t=param(a,p);if(t>eps&&t<1-eps)cuts[i].push(t);}}
 }
 function node(x,y){const key=Math.round(x*1000)+":"+Math.round(y*1000);if(keys.has(key))return keys.get(key);const n={id:nodes.length,x,y,edges:[],type:null};nodes.push(n);keys.set(key,n);return n;}
 const seen=new Set();
 raw.forEach((s,i)=>{const ts=[...new Set(cuts[i].map(t=>Math.round(t*1e8)/1e8))].sort((a,b)=>a-b);
  const at=t=>node(s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t);
  for(let j=1;j<ts.length;j++){
   const A=at(ts[j-1]),B=at(ts[j]),dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy),key=[A.id,B.id].sort((a,b)=>a-b).join(":");if(len<.1||seen.has(key))continue;seen.add(key);
   const o=s.o,u=urban((A.x+B.x)/2,(A.y+B.y)/2)&&!o.motorway&&!o.expressway&&!o.ramp,tag={highway:o.motorway?"motorway":o.expressway?"trunk":o.expressRamp?"trunk_link":o.ramp?"motorway_link":o.station||o.parking?"service":u?"residential":"secondary",training_zone:u?"urban":"rural"};if(o.expressway||o.expressRamp){tag.ref=o.fastLink!==undefined?"S8":"S7";tag.training_divided="yes";}if(o.roundabout)tag.junction="roundabout";if(o.closed)tag.access="no";
   if(o.oneway)tag.oneway="yes";if(o.ramp)tag.maxspeed="70";if(o.station)tag.maxspeed="20";if(o.slow&&u)tag.maxspeed="30";if(o.truckBan&&u)tag.hgv="no";if(o.limit)tag.maxspeed=String(o.limit);for(const k of ["maxheight","maxweight","maxwidth"])if(o[k])tag[k]=o[k];
   const r={id:roads.length,A,B,dx:dx/len,dy:dy/len,len,a:Math.atan2(dy,dx),width:(o.width||9)*(o.siteAisle?1:1.2),name:s.name,tag,urban:u,oneway:!!o.oneway,motorway:!!o.motorway,expressway:!!o.expressway,ramp:!!o.ramp,station:!!o.station,feature:o,chain:routeChain(s,ts[j-1],ts[j],A,B)};roads.push(r);A.edges.push(r);B.edges.push(r);
  }
 });
 // Move diagonal property entrances away from intersection corners.
 // Keep the original road IDs and the original public centreline; append pieces.
 const legacyAccess=new Map(),streetSplits=new Map(),accessChanges=[];
 const publicStreet=r=>!r.feature.parking&&!r.station&&!r.ramp&&!r.feature.closed;
 const originalRoads=roads.slice(),plans=[];
 for(const r of originalRoads){
  if(!r.feature.parking||!Number.isInteger(r.feature.siteId)||!/^((Dojazd)|(Wyjazd)) · /.test(r.name)||r.len>70)continue;
  for(const [old,inner] of [[r.A,r.B],[r.B,r.A]]){
   if(!old.edges.some(publicStreet)||Math.abs(inner.x-old.x)<5||Math.abs(inner.y-old.y)<5)continue;
   for(const vertical of [true,false]){
    const axis=vertical?"y":"x",d=inner[axis]-old[axis],street=old.edges.find(s=>publicStreet(s)&&Math.abs(vertical?s.dx:s.dy)<.001&&Math.sign((s.A===old?s.B:s.A)[axis]-old[axis])===Math.sign(d)&&s.len>Math.abs(d)+10);
    if(!street)continue;
    const x=vertical?old.x:inner.x,y=vertical?inner.y:old.y;
    const obstruct=originalRoads.some(o=>o!==street&&o!==r&&!inner.edges.includes(o)&&Math.max(o.A.x,o.B.x)>=Math.min(x,inner.x)-12&&Math.min(o.A.x,o.B.x)<=Math.max(x,inner.x)+12&&Math.max(o.A.y,o.B.y)>=Math.min(y,inner.y)-12&&Math.min(o.A.y,o.B.y)<=Math.max(y,inner.y)+12&&[.15,.3,.45,.6,.75,.9].some(f=>projection(o,x+(inner.x-x)*f,y+(inner.y-y)*f).dist<o.width/2+.5));
    if(obstruct)continue;
    plans.push({r,street,old,inner,x,y,u:projection(street,x,y).u});break;
   }
  }
 }
 function regeometry(r,A,B,chain){
  const dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy);
  Object.assign(r,{A,B,dx:dx/len,dy:dy/len,len,a:Math.atan2(dy,dx),chain});
 }
 function detach(r){for(const n of [r.A,r.B])n.edges=n.edges.filter(s=>s!==r);}
 for(const street of new Set(plans.map(p=>p.street))){
  const old={...street},list=plans.filter(p=>p.street===street).sort((a,b)=>a.u-b.u);
  for(const p of list)p.join=node(old.A.x+old.dx*p.u,old.A.y+old.dy*p.u);
  const points=[{join:old.A,u:0},...list,{join:old.B,u:old.len}],pieces=[];
  detach(street);
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],r=i===1?street:{...old,id:roads.length};
   const chain=old.chain?{...old.chain,start:old.chain.start+(old.chain.end-old.chain.start)*a.u/old.len,end:old.chain.start+(old.chain.end-old.chain.start)*b.u/old.len}:null;
   regeometry(r,a.join,b.join,chain);if(i>1)roads.push(r);
   r.A.edges.push(r);r.B.edges.push(r);pieces.push({r,start:a.u,end:b.u});
  }
  streetSplits.set(street.id,{old,pieces});
 }
 for(const p of plans){
  const r=p.r,old={...r},A=r.A===p.old?p.join:r.A,B=r.B===p.old?p.join:r.B;
  legacyAccess.set(r.id,{...old,r});detach(r);regeometry(r,A,B,r.chain);
  r.A.edges.push(r);r.B.edges.push(r);
  accessChanges.push({road:r.id,node:p.join.id,oldNode:p.old.id});
  const site=urbanSites[r.feature.siteId];
  if(site?.entrance&&r.name.startsWith("Dojazd"))site.entrance=[p.join.x,p.join.y];
  if(site?.exit&&r.name.startsWith("Wyjazd"))site.exit=[p.join.x,p.join.y];
 }
 // Individual outskirts: the existing connected centre remains usable, but each
 // settlement now has its own street shape, parcels and route choices.
 const settlementLayouts=[
  [[0,0],[180,-100],[440,-100],[660,80],[700,330],[520,500],[180,530],[0,580]],
  [[0,0],[220,0],[420,140],[620,140],[820,340],[820,550],[300,580],[0,580]],
  [[0,0],[160,-80],[380,60],[500,260],[380,440],[160,580],[0,580]],
  [[0,0],[300,-50],[620,0],[860,180],[620,360],[350,420],[200,580],[0,580]],
  [[0,0],[180,130],[400,160],[680,80],[840,240],[640,460],[300,500],[0,580]],
  [[0,0],[340,0],[550,180],[800,180],[960,350],[800,550],[350,580],[0,580]],
  [[0,0],[160,-100],[400,-40],[580,140],[540,380],[780,480],[400,600],[0,580]],
  [[0,0],[240,100],[540,0],[780,100],[860,350],[600,550],[200,450],[0,580]],
  [[0,0],[300,-80],[650,-80],[920,130],[740,380],[480,380],[300,580],[0,580]],
  [[0,0],[180,60],[460,60],[680,240],[460,420],[680,540],[280,620],[0,580]],
  [[0,0],[220,-80],[480,0],[700,200],[900,420],[620,600],[260,520],[0,580]],
  [[0,0],[300,40],[520,-60],[820,80],[1000,300],[800,500],[440,620],[0,580]]
 ];
 const districtStyles=["Stare Przedmieście","Ogrody","Podlesie","Rzemieślnicza","Zacisze","Nowe Osiedle","Wzgórze","Sady","Dolina","Zagórze","Łąki","Zielone Przedmieście"];
 const newStreets=[];
 function street(name,points,opts={}){const path=authoredPath++;let start=0;for(let i=1;i<points.length;i++){const len=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);newStreets.push({name,a:points[i-1],b:points[i],o:opts,path,start,len});start+=len;}}
 for(const t of towns){
  const x=t.x+1950,y=t.y+470,shape=settlementLayouts[t.id],pt=p=>[x+p[0],y+p[1]],label=districtStyles[t.id]+" · "+t.name;
  districts.push({id:districts.length,kind:"town",name:label,left:x-10,right:x+1050,top:y-130,bottom:y+650,place:t});
  const opts={district:t.id,settlement:true,width:[6.5,6,5.5][t.id%3],limit:30,surface:t.id%4===0?"cobblestone":"asphalt"};
  const path=[[t.x+1750,y],...shape.map(pt),[t.x+1750,t.y+1050]];
  street("ul. "+districtStyles[t.id],path,opts);
  // Different chord locations produce staggered T junctions and unequal blocks.
  const ai=1+t.id%2,bi=5+t.id%2,a=shape[ai],b=shape[bi],bend=[Math.max(a[0],b[0])+120+(t.id%3)*55,(a[1]+b[1])/2];
  street("ul. "+["Kasztanowa","Brukowa","Leśna","Warsztatowa"][t.id%4],[pt(a),pt(bend),pt(b)],{...opts,width:5.2,limit:20,surface:t.id%2?"asphalt":"cobblestone"});
 }
 for(const v of villages){
  const [x,y]=v.anchor,sy=v.sign,shape=settlementLayouts[(v.id+5)%12],pt=p=>[x+650+p[0]*.72,y+sy*(180+p[1]*.57)],label="Kolonia · "+v.name;
  const pts=[[x+510,y+sy*180],...shape.map(pt),[x+510,y+sy*520]];
  street("Droga zagrodowa · "+v.name,pts,{village:v.id,settlement:true,width:5,limit:30,surface:v.id%3===0?"gravel":"asphalt"});
  // A second exit makes a genuine through village, not an isolated rectangle.
  const exit=pt(shape[3]);street("Droga do pól · "+v.name,[exit,[x+1630,y+sy*230],[x+1770,y]],{village:v.id,settlement:true,width:4.5,limit:30,surface:"gravel"});
  districts.push({id:districts.length,kind:"village",name:label,left:x+600,right:x+1500,top:Math.min(y+sy*90,y+sy*600),bottom:Math.max(y+sy*90,y+sy*600),place:v});
 }
 // Round only uninterrupted bends. Shared junction endpoints remain exact;
 // chord streets and village exits must not be detached by smoothing a corner.
 const junctionCounts=new Map(),pointKey=p=>p.map(v=>v.toFixed(4)).join(":");
 for(const s of newStreets)for(const p of [s.a,s.b])junctionCounts.set(pointKey(p),(junctionCounts.get(pointKey(p))||0)+1);
 const paths=new Map();for(const s of newStreets){if(!paths.has(s.path))paths.set(s.path,[]);paths.get(s.path).push(s);}
 newStreets.length=0;
 for(const rows of paths.values()){
  const points=[rows[0].a,...rows.map(s=>s.b)],rounded=[points[0]];
  for(let i=1;i<points.length-1;i++){
   const a=points[i-1],b=points[i],c=points[i+1],la=Math.hypot(b[0]-a[0],b[1]-a[1]),lb=Math.hypot(c[0]-b[0],c[1]-b[1]),delta=Math.abs(ang(Math.atan2(c[1]-b[1],c[0]-b[0])-Math.atan2(b[1]-a[1],b[0]-a[0])));
   if(junctionCounts.get(pointKey(b))!==2||delta<.06||delta>2.3){rounded.push(b);continue;}
   const trim=Math.min(24,la*.23,lb*.23),p=[b[0]-(b[0]-a[0])*trim/la,b[1]-(b[1]-a[1])*trim/la],q=[b[0]+(c[0]-b[0])*trim/lb,b[1]+(c[1]-b[1])*trim/lb];rounded.push(p);
   for(let j=1;j<=6;j++){const u=j/6,k=1-u;rounded.push([k*k*p[0]+2*k*u*b[0]+u*u*q[0],k*k*p[1]+2*k*u*b[1]+u*u*q[1]]);}
  }
  rounded.push(points.at(-1));street(rows[0].name,rounded,rows[0].o);
 }
 // Intersections split the original edge in place; all established road IDs
 // stay stable. Saved targets on a split edge retain their original chainage.
 const settlementSplits=new Map(),all=roads.map(r=>({a:[r.A.x,r.A.y],b:[r.B.x,r.B.y],r})).concat(newStreets),extraCuts=all.map(()=>[0,1]);
 const oldCount=roads.length;
 // Keep the original pair order, but only compare overlapping grid cells.
 const streetBins=new Map();
 function streetKeys(e,pad=0){
  return boundsKeys(Math.min(e.a[0],e.b[0])-pad,Math.min(e.a[1],e.b[1])-pad,
   Math.max(e.a[0],e.b[0])+pad,Math.max(e.a[1],e.b[1])+pad,512);
 }
 for(let i=0;i<all.length;i++)for(const key of streetKeys(all[i])){
  if(!streetBins.has(key))streetBins.set(key,[]);
  streetBins.get(key).push(i);
 }
 for(let i=oldCount;i<all.length;i++)for(const j of [...new Set(streetKeys(all[i],1).flatMap(k=>streetBins.get(k)||[]))].sort((a,b)=>a-b)){
  if(j>=i)break;
  const a=all[i],b=all[j];if(Math.max(a.a[0],a.b[0])+1<Math.min(b.a[0],b.b[0])||Math.min(a.a[0],a.b[0])-1>Math.max(b.a[0],b.b[0])||Math.max(a.a[1],a.b[1])+1<Math.min(b.a[1],b.b[1])||Math.min(a.a[1],a.b[1])-1>Math.max(b.a[1],b.b[1]))continue;
  const rx=a.b[0]-a.a[0],ry=a.b[1]-a.a[1],sx=b.b[0]-b.a[0],sy=b.b[1]-b.a[1],qx=b.a[0]-a.a[0],qy=b.a[1]-a.a[1],den=rx*sy-ry*sx;
  if(Math.abs(den)<1e-7)continue;const t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den;
  if(t>=-1e-7&&t<=1+1e-7&&u>=-1e-7&&u<=1+1e-7){extraCuts[i].push(clamp(t,0,1));extraCuts[j].push(clamp(u,0,1));}
 }
 streetBins.clear();
 for(const [i,s] of all.entries()){
  const ts=[...new Set(extraCuts[i].map(t=>Math.round(t*1e9)/1e9))].sort((a,b)=>a-b);if(s.r&&ts.length===2)continue;
  const old=s.r?{...s.r}:null,pieces=[];if(old)for(const n of [old.A,old.B])n.edges=n.edges.filter(r=>r!==s.r);
  for(let j=1;j<ts.length;j++){
   const start=ts[j-1],end=ts[j],A=node(s.a[0]+(s.b[0]-s.a[0])*start,s.a[1]+(s.b[1]-s.a[1])*start),B=node(s.a[0]+(s.b[0]-s.a[0])*end,s.a[1]+(s.b[1]-s.a[1])*end),dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy);if(len<.1)continue;
   const o=s.o,isUrban=!!townAt((A.x+B.x)/2,(A.y+B.y)/2),chain=old?.chain?{...old.chain,start:old.chain.start+(old.chain.end-old.chain.start)*start,end:old.chain.start+(old.chain.end-old.chain.start)*end}:null;
   const r=old?(j===1?s.r:{...old,id:roads.length}):{id:roads.length,width:o.width*1.2,name:s.name,tag:{highway:o.surface==="gravel"?"unclassified":"residential",training_zone:isUrban?"urban":"rural",maxspeed:String(o.limit),surface:o.surface},urban:isUrban,oneway:false,motorway:false,expressway:false,ramp:false,station:false,feature:o,chain:{key:"settlement-"+s.path,ref:null,kind:"local",start:s.start+s.len*start,end:s.start+s.len*end}};
   Object.assign(r,{A,B,dx:dx/len,dy:dy/len,len,a:Math.atan2(dy,dx),...(old?{chain}:{} )});if(!old||j>1)roads.push(r);A.edges.push(r);B.edges.push(r);pieces.push({r,start:start*(old?.len||len),end:end*(old?.len||len)});
  }
  if(old)settlementSplits.set(old.id,{old,pieces});
 }
 // Frontage buildings follow the new roads, with a real setback. Rectangular
 // plots are rejected if any building corner intersects another carriageway.
 const newRoads=roads.filter(r=>r.feature.settlement);
 for(const r of newRoads){
  if(r.len<60)continue;
  for(let d=32;d<r.len-24;d+=55+(r.id%3)*13)for(const side of [-1,1]){
   const q=lane(r,1,d,side*(r.width/2+23)),w=12+r.id%4,h=10+r.id%3,x=q.x-w/2,y=q.y-h/2;
   if(roads.some(o=>Math.min(o.A.x,o.B.x)<x+w+5&&Math.max(o.A.x,o.B.x)>x-5&&Math.min(o.A.y,o.B.y)<y+h+5&&Math.max(o.A.y,o.B.y)>y-5&&[[x,y],[x+w,y],[x,y+h],[x+w,y+h],[q.x,q.y]].some(([px,py])=>projection(o,px,py).dist<o.width/2+6)))continue;
   if(riverAt(q.x,q.y)||lakes.some(p=>inside(p,q.x,q.y)))continue;
   const rural=Number.isInteger(r.feature.village),site=newSite(rural?"farmstead":"home",rural?"Zagroda":"Dom",rural?"ZAGRODA":"DOM","",rural?"#b2bd85":"#a9b792",x-6,y-6,w+12,h+12,[q.x,q.y]);
   urbanSites.pop();site.id="frontage-"+frontages.length;site.scenery=true;frontages.push(site);
   building(site,x,y,w,h,4+(r.id%3),["#e4d3b8","#cfb6a1","#c9d2c0","#d1c8b8"][r.id%4],["#9c6650","#686f6e","#876e53"][r.id%3]);site.courts.push({x:x-3,y:y+h+1,w:w+6,h:3,kind:"garden"});
  }
 }
 for(const r of roads){if(r.urban&&!r.oneway&&!r.station&&!r.feature.parking&&!r.feature.settlement&&r.name.startsWith("ul. ")&&!r.feature.narrow){const t=towns.find(t=>Math.abs((r.A.x+r.B.x)/2-t.x)<=1000&&Math.abs((r.A.y+r.B.y)/2-t.y)<=600);if(t&&["ul. Kwiatowa","ul. Parkowa","ul. Lipowa","ul. Słoneczna"].includes(r.name)){r.width=6.4+(t.id%4)*.45;r.feature={...r.feature,width:r.width/1.2};r.tag.surface=(t.id+r.name.length)%4===0?"cobblestone":"asphalt";}}}
 // New regional itineraries are authored in kilometres in the original survey
 // coordinate system. Intersections are cut BEFORE alignment, so a GPS route,
 // a school vehicle and the road renderer all traverse the same nodes.
 const regionalPaths=[];
 function itinerary(name,points,kind="county",place=null){
  const metres=points.map(([x,y])=>[x*1000,y*1000]),smooth=[metres[0]];
  for(let i=1;i<metres.length-1;i++){
   const a=metres[i-1],b=metres[i],c=metres[i+1];
   const ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]);
   const trim=Math.min(kind==="street"?120:720,ab*.32,bc*.32);
   const p=b.map((v,k)=>v+(a[k]-v)*trim/ab),q=b.map((v,k)=>v+(c[k]-v)*trim/bc);
   smooth.push(p);
   for(let j=1;j<=4;j++){const u=j/4,t=1-u;smooth.push(b.map((v,k)=>t*t*p[k]+2*t*u*v+u*u*q[k]));}
  }
  smooth.push(metres.at(-1));
  regionalPaths.push({name,points:smooth,feature:{regional:kind,place,width:(kind==="county"?6.8:kind==="lane"?4.8:5.6)/1.2,limit:kind==="street"?30:kind==="lane"?40:70,surface:kind==="lane"?"gravel":"asphalt"}});
 }
 const itineraries=[
  ["Trakt Młyński",[[5,22],[8,19.6],[10.4,17.7],[16.5,16.8],[20,13.5],[24.8,13],[31,8]]],
  ["Droga przez Buczynę",[[14,10.8],[16.2,13.4],[20,16],[23.6,18.3],[28,18.7],[32,22]]],
  ["Szosa Wierzbicka",[[32,22],[36,18.5],[41,16.5],[47.3,17.8],[50.5,16.6],[56,12],[62,11.2]]],
  ["Trakt Bartników",[[58.3,22],[59.1,20.2],[60.8,18.8],[64,19],[68.7,18.4],[72,14.5],[77,13],[80,9.8],[86,12]]],
  ["Droga do Tartaku",[[74,22],[78,18.8],[84,18.4],[90,15.5],[94.5,14.3],[99,16]]],
  ["Szosa nad Jeziorem",[[1,28],[6.5,27],[13.5,29.4],[17,31.8],[21,34],[26,34.9],[31,36]]],
  ["Trakt Garncarski",[[31,36],[33.4,31.3],[37.8,29.6],[42.6,30.8],[46.4,27.5],[51.6,26.8],[56,22]]],
  ["Droga pod Dębami",[[55,36],[58.5,33.5],[64,33.3],[69.8,29.8],[74.3,30.6],[81,28],[86,26]]],
  ["Szosa Folwarczna",[[83,36],[86,32.6],[90.4,31.8],[94.1,28.3],[99,26.8]]],
  ["Trakt Ceglany",[[4,50],[7.5,47],[13,45.5],[17.6,41.9],[24,41.2],[29,36]]],
  ["Droga Sadowa",[[28,50],[32.6,46.5],[38.8,45.4],[43.4,41.6],[50,40.5],[54,36]]],
  ["Szosa Kociewska",[[48,50],[54.5,46.8],[60.5,47.2],[65.4,44.2],[66.8,40.4],[74,36]]],
  ["Droga Żwirowa",[[74,50],[78,47],[83.6,45.2],[88.8,45.7],[93.2,41.5],[99,40]],"lane"],
  ["Trakt Mokradłowy",[[1,59],[5.5,57],[9.8,57.2],[12,54.5],[14,53]]],
  ["Szosa Łąkowa",[[68,64],[72,59.6],[77,59],[80.5,55.5],[85,55.6],[90,50]]],
  ["Gościniec Zachodni",[[4,78],[9,74.8],[14.4,73.6],[19.3,69.8],[24.5,68.9],[27,64]]],
  ["Trakt Bednarzy",[[25,78],[28.6,74.4],[35.6,74.8],[40,70.4],[44.5,69],[50,64]]],
  ["Droga Wrzosowa",[[49,78],[53.6,74],[58.8,73.4],[61.6,69.9],[66,69.5],[71,64]]],
  ["Szosa Kamienna",[[72,78],[75.6,74.5],[81.6,74.6],[86.8,70.1],[92,69.4],[96,64]]],
  ["Droga do Przystani",[[1,85],[7.8,83.8],[13.2,85.8],[19.5,83.4],[23.9,83.6],[29,78]]],
  ["Trakt Południowy",[[19,92],[24.7,89],[30,89.5],[36.8,85],[42.6,85.5],[47,78]]],
  ["Droga Słonecznikowa",[[54,92],[58.7,87.3],[64.1,87.5],[69.2,83.1],[73,83.5],[78,78]]],
  ["Szosa Brzozowa",[[76,92],[80.3,88.3],[85.4,88.9],[89.7,85.6],[94.4,85.8],[99,83]]]
 ];
 // Radial and valley roads link the east-west market routes. Forks at
 // different distances give each district distinct through journeys.
 itineraries.push(
  ["Szlak Doliny Brzeźnej",[[31,8],[30.2,13.6],[28.8,18],[30.2,23.9],[28.2,29.6],[31,36],[32.8,41.6],[30.7,45.3],[32,50]]],
  ["Gościniec Bursztynowy",[[9,8],[7.3,13.8],[9.2,17.4],[7.8,23.4],[9.1,27.1],[7.4,31.9],[10.3,36]]],
  ["Trakt Pszczelarzy",[[45.8,8],[46.2,13.7],[44.6,19.7],[46.7,25.8],[44.5,32.3],[46,36],[43.4,42.8],[45.6,50]]],
  ["Droga pod Wiatrakami",[[73,8],[71.4,13.6],[74.3,19.4],[72.4,24.5],[74.5,30.2],[73.4,36]]],
  ["Droga Kolejarzy",[[92,8],[89.8,13.4],[92.1,18.1],[90.8,23.4],[93.5,29.7],[90.9,35.3],[93.4,42],[91.8,50]]],
  ["Droga Mleczarska",[[6,36],[9,41.2],[8.1,46.6],[10.4,53.3],[8.3,58.9],[9.7,64],[8.3,70.3],[11.5,76.7],[7.7,85.6],[8.9,92]]],
  ["Szosa Żuławska",[[68,36],[65.6,41.9],[68.7,47.4],[67.1,53.6],[69.4,60.2],[67.6,64],[71.5,70],[69.6,78]]],
  ["Trakt Kowalski",[[94.2,50],[90.8,56.4],[92.3,62.3],[90.1,68.8],[92,73.6],[89.3,78],[91.3,83.8],[89.4,92]]],
  ["Droga Starych Sadów",[[31,64],[33.7,69.4],[31.6,75.2],[34.4,81.4],[32.7,85.7],[34.5,92]]],
  ["Gościniec Pielgrzymów",[[57,64],[54.8,70.1],[56.3,75.9],[53.9,80.4],[55.4,86.9],[53.8,92]]],
  ["Szosa na Grodzisko",[[19,50],[20.9,47.6],[24,46],[26.6,46.6],[29,46.1],[31,50]],"county"],
  ["Aleja Lipowa",[[68.3,64],[70.5,66.4],[74,67.1],[77.1,68.8],[80.7,68.2],[86,70.1]],"county"]
 );
 for(const args of itineraries)itinerary(...args);
 // Join the suburbs to the town bypass and to a different rural approach.
 // Staggered junctions, side streets and a lane form traversable blocks.
 for(const t of towns){
  const x=t.x/1000,y=t.y/1000,k=t.id%4,h=1.9+(t.id*7%11)*.13;
  const p=(u,v)=>[x+u,y+v],market=p(.8+k*.18,-h),fork=p(2.2+k*.12,-h-.45);
  itinerary("ul. Podmiejska · "+t.name,[p(-.35,-1.05),p(-.55,-1.4),market],"street",t.name);
  itinerary("ul. Podmiejska · "+t.name,[market,p(1.65,-h-.05),fork],"street",t.name);
  itinerary("ul. Wylotowa · "+t.name,[fork,p(2.95,-h+.25),p(3.65,-1.25),p(4.55+k*.37,0)],"street",t.name);
  itinerary("ul. Akacjowa · "+t.name,[market,p(.65,-h-.55),p(1.3,-h-1.1),p(2,-h-.9),fork],"street",t.name);
  itinerary("ul. Kolejowa Górna · "+t.name,[fork,p(2.3,-h-1.15),p(1.1,-h-1.65),p(0,-h-2)],"street",t.name);
 }
 const surveyed=roads.slice(),regionalStart=roads.length,sourceByRoad=new Map(),regionalSplits=new Map();
 for(const route of regionalPaths){
  let distance=0;
  for(let i=1;i<route.points.length;i++){
   const A=node(...route.points[i-1]),B=node(...route.points[i]),f=route.feature,len=Math.hypot(B.x-A.x,B.y-A.y);
   if(len<.1)continue;
   const r={id:roads.length,name:route.name,feature:f,width:f.width*1.2,urban:f.regional==="street",station:false,oneway:false,motorway:false,expressway:false,ramp:false,tag:{highway:f.regional==="street"?"residential":"unclassified",surface:f.surface,maxspeed:String(f.limit),training_zone:f.regional==="street"?"urban":"rural"}};
   regeometry(r,A,B,{key:route.name,ref:null,kind:"local",start:distance,end:distance+len});distance+=len;
   roads.push(r);A.edges.push(r);B.edges.push(r);
  }
 }
 const routesBeforeAlignment=roads.slice(),joins=new Map(),surveyBins=new Map();
 function cutAt(r,u){if(u>.001&&u<r.len-.001){if(!joins.has(r))joins.set(r,[]);joins.get(r).push(u/r.len);}}
 for(const r of routesBeforeAlignment){
  const boxes=boundsKeys(Math.min(r.A.x,r.B.x),Math.min(r.A.y,r.B.y),Math.max(r.A.x,r.B.x),Math.max(r.A.y,r.B.y),2000);
  if(r.id>=regionalStart)for(const other of new Set(boxes.flatMap(k=>surveyBins.get(k)||[]))){
   const cross=r.dx*other.dy-r.dy*other.dx;if(Math.abs(cross)<1e-7)continue;
   const x=other.A.x-r.A.x,y=other.A.y-r.A.y,u=(x*other.dy-y*other.dx)/cross,v=(x*r.dy-y*r.dx)/cross;
   if(u<-.001||u>r.len+.001||v<-.001||v>other.len+.001)continue;
   if(other.motorway||other.expressway||other.ramp)throw Error("Regional road intersects limited access route: "+r.name);
   cutAt(r,u);cutAt(other,v);
  }
  for(const k of boxes){if(!surveyBins.has(k))surveyBins.set(k,[]);surveyBins.get(k).push(r);}
 }
 // Smooth regional offsets are zero inside existing developed parcels. The
 // shared alignment field keeps adjacent carriageways and their slip roads paired.
 const smoothStep=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
 const fixedAreas=[...lakes.map(l=>[l.x-l.rx-250,l.y-l.ry-250,l.x+l.rx+250,l.y+l.ry+250]),...towns.map(t=>[t.x-2100,t.y-1400,t.x+3200,t.y+1900]),...villages.map(v=>[v.anchor[0]-80,v.anchor[1]-900,v.anchor[0]+1850,v.anchor[1]+900]),...stations.map(s=>[s.x-150,s.y-100,s.x+150,s.y+100]),[95000,35700,99500,37800],...urbanSites.filter(s=>s.kind==="beach").map(s=>[s.x-350,s.y-300,s.x+s.w+350,s.y+s.h+200])];
 const townSurvey=towns.map(t=>({x:t.x,y:t.y}));
 const townOffsets=[[0,0],[-1700,3500],[2500,-3300],[-1700,2100],[0,0],[0,0],[2500,3200],[-1800,-3300],[2600,2100],[-2100,-3400],[-2200,3300],[2200,-2400]];
 function townShift(x,y){
  let dx=0,dy=0;
  for(let i=0;i<townSurvey.length;i++){
   const c=townSurvey[i],distance=Math.hypot(x-c.x,y-c.y);
   if(distance>=12200)continue;const weight=1-smoothStep((distance-5100)/7100);
   dx+=townOffsets[i][0]*weight;dy+=townOffsets[i][1]*weight;
  }
  return [x+dx,y+dy];
 }
 function alignment(x,y){
  let distance=7000;
  for(const [left,top,right,bottom] of fixedAreas){const dx=Math.max(left-x,0,x-right),dy=Math.max(top-y,0,y-bottom);if(dx<distance&&dy<distance)distance=Math.min(distance,Math.hypot(dx,dy));}
  const weight=smoothStep(distance/7000);
  const sideways=(1900*Math.sin(y/7500+x/18200)+1150*Math.sin(y/4100-x/14300))*weight;
  const rise=(2250*Math.sin(x/8200+y/24500)+1100*Math.sin(x/4900-y/13700))*weight;
  const coast=smoothStep((Math.min(x,SIZE-x)-1250)/9500);
  const inland=[x+coast*sideways,y+rise*coast*smoothStep((rise<0?y:SIZE-y)/5500)];
  if(y>=20100)return townShift(...inland);
  // One continuous profile for both A1 carriageways, interchange ramps and
  // parallel service roads. Elevations here are plan offsets in kilometres.
  const marks=[1,8,17,26,35,44,53,62,71,80,89,99],offsets=[0,.9,2.8,3.6,1.5,1,-.9,-.2,2,3,1.8,0];
  const j=Math.max(1,marks.findIndex(k=>k*1000>=x)),from=marks[j-1]*1000,to=marks[j]*1000;
  const offset=x<=1000||x>=99000?0:1000*(offsets[j-1]+(offsets[j]-offsets[j-1])*smoothStep((x-from)/(to-from)));
  const f=smoothStep((y-8300)/11800),northY=y+offset*(offset<0?smoothStep((y-300)/3700):1);
  return townShift(x+(inland[0]-x)*f,northY+(inland[1]-northY)*f);
 }
 const legacyNode=n=>({x:n.x,y:n.y}),movedNodes=new Map();
 function mapNode(n){if(!movedNodes.has(n)){const [x,y]=alignment(n.x,n.y);movedNodes.set(n,x===n.x&&y===n.y?n:node(x,y));}return movedNodes.get(n);}
 for(const r of routesBeforeAlignment){
  const old={...r,A:legacyNode(r.A),B:legacyNode(r.B)},breaks=[0,...(joins.get(r)||[]),1];
  // Keep the two straight diagonal high-speed corridors, whose entries and
  // exits are already fixed. The paired northern and southern routes bend.
  const fixedDiagonal=r.feature.fastLink!==undefined;
  const at=u=>alignment(old.A.x+old.dx*u*old.len,old.A.y+old.dy*u*old.len);
  function sampleBend(s,t){
   const a=at(s),b=at(t),span=(t-s)*old.len;
   if(span<320)return;
   const error=Math.max(...[.25,.5,.75].map(v=>{const p=at(s+(t-s)*v);return Math.hypot(p[0]-a[0]-(b[0]-a[0])*v,p[1]-a[1]-(b[1]-a[1])*v);}));
   if(error<3.5)return;
   const middle=(s+t)/2;breaks.push(middle);sampleBend(s,middle);sampleBend(middle,t);
  }
  if(!fixedDiagonal){const bounds=breaks.slice().sort((a,b)=>a-b);for(let j=1;j<bounds.length;j++)sampleBend(bounds[j-1],bounds[j]);}
  const ts=breaks.sort((a,b)=>a-b).filter((t,i,a)=>!i||t-a[i-1]>.001/old.len);
  const A=fixedDiagonal?r.A:mapNode(r.A),B=fixedDiagonal?r.B:mapNode(r.B);
  if(ts.length===2&&A===r.A&&B===r.B)continue;
  detach(r);let start=A;const pieces=[];
  for(let i=1;i<ts.length;i++){
   const t=ts[i],s=ts[i-1],end=i===ts.length-1?B:node(...at(t)),part=i===1?r:{...r,id:roads.length};
   const chain=old.chain&&{...old.chain,start:old.chain.start+(old.chain.end-old.chain.start)*s,end:old.chain.start+(old.chain.end-old.chain.start)*t};
   regeometry(part,start,end,chain);if(i>1)roads.push(part);start.edges.push(part);end.edges.push(part);
   pieces.push({r:part,start:s*old.len,end:t*old.len});sourceByRoad.set(part.id,{old,start:s*old.len,end:t*old.len});start=end;
  }
  if(r.id<regionalStart)regionalSplits.set(r.id,{old,pieces});
 }

 function translate(item,dx,dy){
  for(const key of ["x","left","right","targetX"])if(Number.isFinite(item[key]))item[key]+=dx;
  for(const key of ["y","top","bottom","targetY"])if(Number.isFinite(item[key]))item[key]+=dy;
  for(const key of ["entrance","exit"])if(item[key]){item[key][0]+=dx;item[key][1]+=dy;}
 }
 for(const t of towns){
  const [dx,dy]=townOffsets[t.id];if(!dx&&!dy)continue;
  for(const s of urbanSites.filter(s=>s.town===t.id||s.centreTown===t.id)){
   translate(s,dx,dy);for(const b of [...s.buildings,...s.courts,...s.spaces])translate(b,dx,dy);
  }
  for(const p of parkedCars)if(urbanSites[p.site]?.town===t.id||urbanSites[p.site]?.centreTown===t.id)translate(p,dx,dy);
  for(const s of frontages.filter(f=>Math.hypot(f.x-t.x,f.y-t.y)<4800)){
   translate(s,dx,dy);for(const b of [...s.buildings,...s.courts])translate(b,dx,dy);
  }
  for(const d of districts.filter(d=>d.place===t))translate(d,dx,dy);
  for(const p of roundabouts.filter(p=>p.town===t.id))translate(p,dx,dy);
  translate(parkingAreas[t.id],dx,dy);const ring=bypasses[t.id];translate(ring,dx,dy);
  for(const p of ring.points){p[0]+=dx;p[1]+=dy;}
  translate(t,dx,dy);
 }
 for(const station of stations){const [x,y]=alignment(station.x,station.y);Object.assign(station,{x,y});}
 // Freight yards connect to existing junctions so old road IDs remain valid.
 const warehouses=[];
 for(const [townId,name] of [[0,"Zachód"],[3,"Północ"],[11,"Wschód"],[8,"Południe"]]){
  const town=towns[townId],x=town.x-600,y=town.y-600;
  const street=roads.find(r=>Math.abs(r.A.y-y)<.01&&Math.abs(r.B.y-y)<.01&&Math.abs(Math.min(r.A.x,r.B.x)-x)<.01&&Math.abs(r.len-200)<.01);
  const site=newSite("warehouse","Hurtownia "+name+" · "+town.name,"Hurtownia "+name,"H","#eead69",x+5,y-124,190,118,[x+100,y-48],{depotTown:townId,depot:warehouses.length});
  building(site,x+34,y-117,124,39,9,"#c4cdce","#6b7c84","HURTOWNIA "+name.toUpperCase(),"warehouse");
  building(site,x+144,y-25,16,12,4,"#d8cbac","#747b78","BRAMA","store");
  const gates=[street.A,street.B].sort((a,b)=>a.x-b.x);
  const corners=[gates[0],node(x+42,y-48),node(x+158,y-48),gates[1]];
  for(let i=0;i<3;i++){
   const A=corners[i],B=corners[i+1],feature={width:9,parking:true,siteId:site.id,siteAisle:i===1};
   const r={id:roads.length,name:(i===1?"Rampa · ":"Dojazd · ")+site.label,width:i===1?9:10.8,feature,urban:true,oneway:true,motorway:false,expressway:false,ramp:false,station:false,tag:{highway:"service",oneway:"yes",maxspeed:"20",training_zone:"urban"}};
   regeometry(r,A,B,null);roads.push(r);A.edges.push(r);B.edges.push(r);if(i===1)site.dockRoad=r.id;
  }
  warehouses.push(site);
 }

 // The older town centres used a regular survey grid. Keep property access and
 // route IDs while giving the streets staggered junctions and continuous bends.
 const urbanSplits=new Map(),urbanSources=new Map();
 const corePlots=urbanSites.filter(s=>s.town!==undefined||s.centreTown!==undefined||s.depotTown!==undefined);
 for(const r of roads)if(r.feature.bridge||r.feature.underpass||r.feature.narrow||r.feature.school||r.feature.bump){
  const x=Math.min(r.A.x,r.B.x)-16,y=Math.min(r.A.y,r.B.y)-16;
  corePlots.push({x,y,w:Math.abs(r.A.x-r.B.x)+32,h:Math.abs(r.A.y-r.B.y)+32});
 }
 const plotGrid=new Map();
 for(const s of corePlots)for(const key of boundsKeys(s.x-185,s.y-185,s.x+s.w+185,s.y+s.h+185,384)){
  if(!plotGrid.has(key))plotGrid.set(key,[]);
  plotGrid.get(key).push(s);
 }
 function plotClearance(x,y){
  // 185 metres is the maximum influence of any plot on urbanAlignment.
  let distance=185;
  for(const s of plotGrid.get(Math.floor(x/384)+":"+Math.floor(y/384))||[]){
   const dx=Math.max(s.x-x,0,x-s.x-s.w),dy=Math.max(s.y-y,0,y-s.y-s.h);
   if(dx<distance&&dy<distance)distance=Math.min(distance,Math.hypot(dx,dy));
  }
  return distance;
 }
 function urbanAlignment(x,y){
  const t=towns.find(t=>Math.abs(x-t.x)<1600&&Math.abs(y-t.y)<1100);
  if(!t)return [x,y];
  const u=x-t.x,v=y-t.y;
  let weight=(1-smoothStep((Math.abs(u)-880)/220))*(1-smoothStep((Math.abs(v)-420)/300));
  // Keep existing entrances, the tram corridor and both principal streets exact.
  weight*=smoothStep((Math.abs(u)-145)/120)*smoothStep(Math.abs(v)/120);
  weight*=smoothStep((plotClearance(x,y)-25)/160);
  for(const ring of roundabouts)if(ring.town===t.id)weight*=smoothStep((Math.hypot(x-ring.x,y-ring.y)-ring.r-35)/90);
  const phase=t.id*.71;
  return [x+weight*(88+7*(t.id%3))*Math.sin(u/260)*Math.sin(v/190+phase),
   y+weight*(74+6*(t.id%4))*Math.sin(u/245+phase)*Math.sin(v/220)];
 }
 function urbanSource(r){
  if(!urbanSources.has(r.id))urbanSources.set(r.id,{old:{...r,A:{x:r.A.x,y:r.A.y},B:{x:r.B.x,y:r.B.y}},start:0,end:r.len});
  return urbanSources.get(r.id);
 }
 for(const town of towns){
  const candidates=nodes.filter(n=>{
   const x=Math.abs(n.x-town.x),y=Math.abs(n.y-town.y);
   return x>170&&x<1050&&y>150&&y<300&&Math.abs(x-400)>5&&Math.abs(x-800)>5&&n.edges.length===4&&
    !n.edges.some(r=>r.station||r.feature.parking||r.feature.school||r.feature.bump||r.feature.roundabout||r.feature.roundaboutAccess||r.feature.closed)&&plotClearance(n.x,n.y)>110;
  });
  for(const [i,n] of candidates.slice(0,3).entries()){
   const vertical=n.edges.find(r=>Math.abs(r.dx)<.001&&r.len>100&&(r.A===n?r.B.y:r.A.y)<n.y);
   const horizontal=n.edges.find(r=>Math.abs(r.dy)<.001&&r.len>110&&(r.A===n?r.B.x:r.A.x)>n.x);
   if(!vertical||!horizontal)continue;
   urbanSource(vertical);const source=urbanSource(horizontal);
   const old={...horizontal},distance=48+(town.id+i)%3*10;
   const join=node(n.x+distance,n.y),along=projection(old,join.x,join.y).u;
   detach(vertical);regeometry(vertical,vertical.A===n?join:vertical.A,vertical.B===n?join:vertical.B,vertical.chain);vertical.A.edges.push(vertical);vertical.B.edges.push(vertical);
   detach(horizontal);
   const tail={...old,id:roads.length};
   const fraction=along/old.len;
   regeometry(horizontal,old.A,join,old.chain&&{...old.chain,end:old.chain.start+(old.chain.end-old.chain.start)*fraction});
   regeometry(tail,join,old.B,old.chain&&{...old.chain,start:old.chain.start+(old.chain.end-old.chain.start)*fraction});
   horizontal.A.edges.push(horizontal);horizontal.B.edges.push(horizontal);tail.A.edges.push(tail);tail.B.edges.push(tail);roads.push(tail);
   urbanSources.set(horizontal.id,{...source,end:source.start+(source.end-source.start)*fraction});
   urbanSources.set(tail.id,{...source,start:source.start+(source.end-source.start)*fraction});
  }
 }
 const urbanNodeMap=new Map();
 function urbanNode(n){
  if(!urbanNodeMap.has(n)){const p=urbanAlignment(n.x,n.y);urbanNodeMap.set(n,p[0]===n.x&&p[1]===n.y?n:node(...p));}
  return urbanNodeMap.get(n);
 }
 for(const r of roads.slice()){
  const midX=(r.A.x+r.B.x)/2,midY=(r.A.y+r.B.y)/2;
  if(!towns.some(t=>Math.abs(midX-t.x)<1750&&Math.abs(midY-t.y)<1250)||r.feature.roundabout||r.feature.practicePad!==undefined)continue;
  const original={...r},source=urbanSource(r),cuts=[0,1];
  const point=u=>urbanAlignment(original.A.x+original.dx*original.len*u,original.A.y+original.dy*original.len*u);
  function sample(start,end){
   const a=point(start),b=point(end),span=(end-start)*original.len;
   if(span<26)return;
   const error=Math.max(...[.25,.5,.75].map(t=>{const p=point(start+(end-start)*t);return Math.hypot(p[0]-a[0]-(b[0]-a[0])*t,p[1]-a[1]-(b[1]-a[1])*t);}));
   if(error<.85)return;
   const middle=(start+end)/2;cuts.push(middle);sample(start,middle);sample(middle,end);
  }
  sample(0,1);
  const points=cuts.sort((a,b)=>a-b),A=urbanNode(original.A),B=urbanNode(original.B);
  const changed=A!==original.A||B!==original.B||points.length>2||urbanSources.get(r.id).old.a!==r.a||source.old.id!==r.id||source.start!==0||source.end!==source.old.len;
  if(!changed)continue;
  detach(r);let start=A;
  if(!urbanSplits.has(source.old.id))urbanSplits.set(source.old.id,{old:source.old,pieces:[]});
  for(let i=1;i<points.length;i++){
   const from=points[i-1],to=points[i],end=i===points.length-1?B:node(...point(to)),part=i===1?r:{...original,id:roads.length};
   const chain=original.chain&&{...original.chain,start:original.chain.start+(original.chain.end-original.chain.start)*from,end:original.chain.start+(original.chain.end-original.chain.start)*to};
   regeometry(part,start,end,chain);if(i>1)roads.push(part);start.edges.push(part);end.edges.push(part);
   part.feature={...part.feature,urbanCurve:true};
   urbanSplits.get(source.old.id).pieces.push({r:part,start:source.start+(source.end-source.start)*from,end:source.start+(source.end-source.start)*to});
   start=end;
  }
 }
 for(const split of urbanSplits.values())split.pieces.sort((a,b)=>a.start-b.start);

 // Six individual homes on a connected, slow residential loop in each town.
 // Append roads so existing checkpoints keep their road identifiers.
 const wasteBins=[],housingRoutes=[];
 function residentialRoad(name,A,B,feature){
  const width=feature.width||5.6;
  const r={id:roads.length,name,width,urban:true,station:false,oneway:false,motorway:false,expressway:false,ramp:false,feature:{...feature,width:feature.siteAisle?width:width/1.2},tag:{highway:feature.parking?"service":"living_street",maxspeed:"20",training_zone:"urban"},chain:{key:"housing-"+feature.town,ref:null,kind:"local",start:0,end:0}};
  regeometry(r,A,B,r.chain);roads.push(r);A.edges.push(r);B.edges.push(r);return r;
 }
 for(const town of towns){
  const x=town.x,y=town.y,anchor=nodes.find(n=>n.edges.some(r=>r.feature.bypassTown===town.id)&&Math.hypot(n.x-(x-350),n.y-(y+1050))<.1);
  if(!anchor)continue;
  const points=[[-1000,950],[-1080,950],[-1240,950],[-1400,950],[-1500,950],[-1600,1000],[-1500,1050],[-1400,1050],[-1240,1050],[-1080,1050],[-1000,1050],[-1000,950]].map(([u,v])=>[x+u,y+v+400]);
  const protectedPoints=new Set([1,2,3,7,8,9]),rounded=[points[0]];
  for(let i=1;i<points.length-1;i++){
   if(protectedPoints.has(i)){rounded.push(points[i]);continue;}
   const a=points[i-1],b=points[i],c=points[i+1],ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),trim=Math.min(22,ab*.25,bc*.25);
   const from=[b[0]+(a[0]-b[0])*trim/ab,b[1]+(a[1]-b[1])*trim/ab],to=[b[0]+(c[0]-b[0])*trim/bc,b[1]+(c[1]-b[1])*trim/bc];rounded.push(from);
   for(let j=1;j<=6;j++){const t=j/6,k=1-t;rounded.push([k*k*from[0]+2*k*t*b[0]+t*t*to[0],k*k*from[1]+2*k*t*b[1]+t*t*to[1]]);}
  }
  rounded.push(points.at(-1));
  const loop=[];
  for(let i=1;i<rounded.length;i++){const r=residentialRoad("ul. Domowa · "+town.name,node(...rounded[i-1]),node(...rounded[i]),{town:town.id,homeStreet:true,width:5.6});loop.push({road:r.id,dir:1});}
  let access=anchor;
  for(let i=1;i<=20;i++){
   const u=i/20,k=1-u,end=i===20?node(...points[0]):node(k*k*k*anchor.x+3*k*k*u*(x-350)+3*k*u*u*(x-750)+u*u*u*points[0][0],k*k*k*anchor.y+3*k*k*u*(y+1300)+3*k*u*u*(y+1350)+u*u*u*points[0][1]);
   residentialRoad("ul. Domowa · dojazd",access,end,{town:town.id,homeStreet:true,width:5.6});access=end;
  }
  districts.push({id:districts.length,kind:"town",housing:true,name:"Domy jednorodzinne · "+town.name,left:x-1640,right:x-960,top:y+1210,bottom:y+1580,place:town});
  const stops=[];
  for(const [i,u] of [-1400,-1240,-1080,-1400,-1240,-1080].entries()){
   const side=i<3?-1:1,streetY=y+(side<0?1350:1450),centreX=x+u,driveEnd=streetY+side*38;
   const site=newSite("home","Dom "+(i+1)+" · "+town.name,"DOM","",i%2?"#bfc49e":"#b6c69d",centreX-34,side<0?streetY-112:streetY+6,68,106,[centreX,driveEnd],{town:town.id,home:true});
   const houseY=side<0?streetY-88:streetY+65;
   building(site,centreX-14,houseY,28,23,6.5+i%2,["#ded3be","#d5c0ae","#d0d8ca"][i%3],["#8e6250","#626c6c"][i%2],"","gable");
   site.courts.push({x:centreX-28,y:side<0?streetY-109:streetY+91,w:56,h:14,kind:"garden"});
   const driveway=residentialRoad("Podjazd · "+site.label,node(centreX,streetY),node(centreX,driveEnd),{town:town.id,parking:true,siteAisle:true,siteId:site.id,homeDrive:true,width:4.2});
   const parkedY=driveEnd-side*5,space={x:centreX-1.6,y:parkedY-2.9,w:3.2,h:5.8,occupied:(town.id+i)%3!==0};site.spaces.push(space);
   if(space.occupied)parkedCars.push({id:"park-home-"+town.id+"-"+i,site:site.id,x:centreX,y:parkedY,a:side*Math.PI/2,kind:"car",color:["#b9c5ce","#6f899b","#a0594d"][i%3]});
   const leg=loop.find(l=>{const r=roads[l.road];return projection(r,centreX,streetY).dist<.01&&projection(r,centreX,streetY).u>r.len-1;});
   const next=leg&&loop[(loop.indexOf(leg)+1)%loop.length],road=next?roads[next.road]:roads[loop[0].road],d=2.5;
   for(let j=0;j<2;j++)wasteBins.push({id:wasteBins.length,site:site.id,town:town.id,x:centreX+6+j*1.1,y:streetY+side*5.5,color:j?"#38758d":"#434b48",road:road.id,d});
   stops.push({road:road.id,d,bin:wasteBins.length-2});
  }
  housingRoutes.push({id:housingRoutes.length,town:town.id,legs:loop,stops});
 }

 // Append connected commercial yards beyond the residential loops. Existing
 // road and vehicle IDs are part of player saves and must remain stable.
 const dealers=[];
 let salvageYard;
 for(const townId of [0,2,5,7,8,11]){
  const town=towns[townId],streets=roads.filter(r=>r.feature.homeStreet&&r.feature.town===townId);
  const gates=[...new Set(streets.flatMap(r=>[r.A,r.B]))].sort((a,b)=>a.x-b.x);
  const gate=gates[0],north=gates.find(n=>n.y<gate.y-8),south=gates.find(n=>n.y>gate.y+8);
  const x=gate.x-98,y=gate.y-46;
  const lot=newSite("dealer","Komis · "+town.name,"Komis "+town.name,"K","#e7ba67",x,y,84,92,[x+44,y+46]);
  const innerA=node(x+44,y+24),innerB=node(x+44,y+68);
  const link=(name,a,b,site,aisle=false)=>residentialRoad(name,a,b,{parking:true,siteAisle:aisle,siteId:site.id,width:8});
  link("Wjazd · "+lot.label,north,innerA,lot);link(lot.label,innerA,innerB,lot,true);link("Wyjazd · "+lot.label,innerB,south,lot);
  building(lot,x+6,y+9,24,18,5,"#becace","#566b78","KOMIS","store");
  building(lot,x+6,y+(salvageYard?65:62),21,salvageYard?15:11,4,"#d7cebc","#667880","BIURO","store");
  for(let j=0;j<10;j++){
   const model=shopModels[j],p={id:"showroom-"+townId+"-"+j,site:lot.id,model:model.id,color:model.color,kind:"car",x:x+10+(j%5)*5.4,y:y+(j<5?36:56),a:Math.PI/2};
   parkedCars.push(p);lot.spaces.push({x:p.x-1.45,y:p.y-2.8,w:2.9,h:5.6,occupied:true});
  }
  dealers.push(lot);
  if(!salvageYard){
   const sx=x-108,sy=y-8;
   const yard=newSite("salvage","Złom i warsztat · "+town.name,"Złom i warsztat","Z","#d69870",sx,sy,107,108,[sx+48,sy+48]);
   const entrance=node(x+44,sy-10),access=node(sx+48,sy-10),dock=node(sx+48,sy+76);
   link("Droga do warsztatu",innerA,entrance,yard);link("Wjazd na złom",entrance,access,yard);
   yard.dockRoad=link("Rozładunek · "+town.name,access,dock,yard,true).id;
   // A separate return lane keeps incoming and departing recovery trucks apart.
   const exit=node(sx+78,sy+88),back=node(x+44,sy+88);
   yard.exitRoad=link("Wyjazd z warsztatu",dock,exit,yard).id;yard.returnRoad=link("Powrót do komisu",exit,back,yard).id;link("Dojazd do komisu",back,innerB,lot);
   building(yard,sx+7,sy+14,27,34,6,"#a5aba4","#565d60","WARSZTAT","warehouse");
   building(yard,sx+6,sy+75,24,15,4,"#b19477","#75695b","STACJA DEMONTAŻU","warehouse");
   salvageYard=yard;
  }
 }
 // Rzemieślnicza used to meet both Leśna and Sportowa at the same corner.
 // Move its one-way entrance to the next Sportowa node. All road IDs survive.
 const owidzStreetChanges=new Map();
 const owidzCorner=nodes.find(n=>n.edges.some(r=>r.name==="ul. Rzemieślnicza · Owidz")&&n.edges.some(r=>r.name==="Droga Leśna"));
 const sportsNorth=owidzCorner.edges.find(r=>r.name==="ul. Sportowa"&&(r.A===owidzCorner?r.B:r.A).y<owidzCorner.y);
 const craftEntrance=owidzCorner.edges.find(r=>r.name==="ul. Rzemieślnicza · Owidz");
 const craftBend=craftEntrance.B,craftNext=craftBend.edges.find(r=>r!==craftEntrance);
 const craftJunction=sportsNorth.A===owidzCorner?sportsNorth.B:sportsNorth.A;
 for(const r of [craftEntrance,craftNext]){
  const old={...r,A:{x:r.A.x,y:r.A.y},B:{x:r.B.x,y:r.B.y}};
  owidzStreetChanges.set(r.id,{old,pieces:[{r,start:0,end:old.len}]});detach(r);
 }
 // A short, square mouth and a chamfer lead naturally into the old street.
 craftBend.x=craftJunction.x-20;craftBend.y=craftJunction.y+.6;
 regeometry(craftEntrance,craftJunction,craftBend,craftEntrance.chain);
 regeometry(craftNext,craftBend,craftNext.B,craftNext.chain);
 for(const r of [craftEntrance,craftNext]){r.A.edges.push(r);r.B.edges.push(r);}
 const wierzbica=towns.find(t=>t.name==="Wierzbica");
 const wierzbicaKiosk={x:wierzbica.x-15,y:wierzbica.y+773,w:3.8,h:4.6,height:2.7};
 const hills=towns.find(t=>t.name==="Zielone Wzgórza");
 // Small roadside parish cemetery, set back from the pedestrian and cycle routes.
 const shoreTown=towns.find(t=>t.name==="Jasny Brzeg");
 const oldRoadStone={x:shoreTown.x-11,y:shoreTown.y+750,w:1.4,h:1.3};
 const borki=towns.find(t=>t.name==="Borki");
 const pineTown=towns.find(t=>t.name==="Sosnowe Pole");
 const pineHive={x:pineTown.x-1658,y:pineTown.y-13,w:1.48,h:1.22};
 const borkiTrailMap={x:borki.x-750,y:borki.y+12,w:1.05,h:2.9};
 const hillsCemetery={id:"cemetery-town-"+hills.id,town:hills.id,label:"Cmentarz parafialny · "+hills.name,x:hills.x+750,y:hills.y+24,w:23,h:18,pathY:hills.y+7,parentSite:null};
 // Preserve the existing cemetery and place nine more inside authored
 // church gardens, without crossing roads or replacing church buildings.
 const cemeteries=[hillsCemetery];
 for(const townId of [0,1,2,3,4,6,7,8,11]){
  const site=urbanSites.find(s=>s.kind==="church"&&s.town===townId),garden=site?.courts.find(c=>c.kind==="garden");
  if(!garden)throw Error("Missing church garden "+townId);
  const x=garden.x+3,y=garden.y+12,w=garden.w-6,h=garden.h-24;
  cemeteries.push({id:"cemetery-town-"+townId,town:townId,label:"Cmentarz parafialny · "+towns[townId].name,x,y,w,h,pathY:y,parentSite:site.id});
 }
 const owidzPhone={x:owidzCorner.x+13.4,y:owidzCorner.y-13.8};
 // Replace multi-arm bypass gateways with a circulating carriageway. Keep the
 // IDs of existing roads, because checkpoints and missions refer to them.
 const bypassRoundaboutRoadStart=roads.length,bypassGeometry=new Map(),bypassSites=new Set();
 const bypassGateways=nodes.filter(n=>n.edges.some(r=>r.feature.bypass)&&n.edges.filter(r=>!r.station&&!r.feature.parking).length>=5).filter(n=>towns.some(t=>Math.abs(n.x-t.x)<1&&Math.abs(Math.abs(n.y-t.y)-600)<1||Math.abs(n.y-t.y)<1&&(Math.abs(n.x-t.x+1000)<1||Math.abs(n.x-t.x-1280)<1)));
 const bypassFixtureGeometry=new Map([...parkedCars,...urbanSites.flatMap(s=>s.spaces)].map(p=>[p,{...p}]));
 const oldRoadGeometry=roads.map(r=>({...r,A:{x:r.A.x,y:r.A.y},B:{x:r.B.x,y:r.B.y}}));
 // Update keys for displaced nodes only, instead of rebuilding the entire
 // 100 km map for each gateway. Keep original node IDs and insertion order.
 const nodeKey=n=>Math.round(n.x*1000)+":"+Math.round(n.y*1000);
 keys.clear();for(const n of nodes)keys.set(nodeKey(n),n);
 for(const hub of bypassGateways){
  const x=hub.x,y=hub.y,radius=30,influence=180,town=towns.find(t=>hub.edges.some(r=>r.feature.bypassTown===t.id));
  const approaches=hub.edges.slice().map(r=>({r,atStart:r.A===hub,angle:Math.atan2((r.A===hub?r.B:r.A).y-y,(r.A===hub?r.B:r.A).x-x)}));
  // Move the short street sections beyond the edge of the island. A radial,
  // monotonic displacement avoids reversed segments beside split driveways.
  function expand(p){
   const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy);
   if(d<.001||d>=influence)return {x:p.x,y:p.y};
   const t=clamp((d-65)/(influence-65),0,1),shift=radius*(1-t*t*(3-2*t));
   return {x:p.x+dx/d*shift,y:p.y+dy/d*shift};
  }
  function moveRect(rect){const p=expand({x:rect.x+rect.w/2,y:rect.y+rect.h/2});rect.x=p.x-rect.w/2;rect.y=p.y-rect.h/2;}
  const displaced=[];
  for(const n of nodes)if(n!==hub&&Math.abs(n.x-x)<influence&&Math.abs(n.y-y)<influence){
   const at=expand(n);
   if(n.x===at.x&&n.y===at.y)continue;
   keys.delete(nodeKey(n));Object.assign(n,at);displaced.push(n);
  }
  for(const n of displaced)keys.set(nodeKey(n),n);
  for(const site of [...urbanSites,...frontages]){
   moveRect(site);
   const target=expand({x:site.targetX,y:site.targetY});if(Math.hypot(target.x-site.targetX,target.y-site.targetY)>.001)bypassSites.add(site);site.targetX=target.x;site.targetY=target.y;
   for(const key of ["entrance","exit"])if(site[key]){const p=expand({x:site[key][0],y:site[key][1]});site[key]=[p.x,p.y];}
   for(const rect of [...site.buildings,...site.courts,...site.spaces])moveRect(rect);
   const right=Math.max(site.x+site.w,...site.buildings.map(b=>b.x+b.w)),bottom=Math.max(site.y+site.h,...site.buildings.map(b=>b.y+b.h));
   site.x=Math.min(site.x,...site.buildings.map(b=>b.x));site.y=Math.min(site.y,...site.buildings.map(b=>b.y));site.w=right-site.x;site.h=bottom-site.y;
  }
  for(const p of [...parkedCars,...stations,...wasteBins])Object.assign(p,expand(p));
  // Approach angles are vertices on the ring. Extra vertices keep the circle
  // smooth while preventing a through road across its central island.
  const angles=approaches.map(a=>a.angle).sort((a,b)=>b-a),vertices=[];
  for(const [i,a] of angles.entries()){
   const b=i===angles.length-1?angles[0]-Math.PI*2:angles[i+1],steps=Math.ceil((a-b)/(Math.PI/16));
   for(let j=0;j<steps;j++){
    const angle=a+(b-a)*j/steps;
    const n=vertices.length?node(x+radius*Math.cos(angle),y+radius*Math.sin(angle)):hub;
    if(n===hub){keys.delete(Math.round(x*1000)+":"+Math.round(y*1000));hub.x=x+radius*Math.cos(angle);hub.y=y+radius*Math.sin(angle);keys.set(Math.round(hub.x*1000)+":"+Math.round(hub.y*1000),hub);hub.edges=[];}
    vertices.push({n,angle});
   }
  }
  const q={id:roundabouts.length,x,y,r:radius,town:town.id,bypass:true,name:"Rondo obwodnicy · "+town.name+" · "+(roundabouts.length-23),approaches:[]};
  for(const arm of approaches){
   const vertex=vertices.find(v=>Math.abs(ang(v.angle-arm.angle))<1e-6).n;
   if(arm.atStart)arm.r.A=vertex;else arm.r.B=vertex;
   vertex.edges.push(arm.r);q.approaches.push({road:arm.r.id,dir:arm.atStart?-1:1,node:vertex.id});
   arm.r.feature={...arm.r.feature,roundaboutAccess:true,bypassGateway:q.id};
  }
  for(let i=0;i<vertices.length;i++){
   const A=vertices[i].n,B=vertices[(i+1)%vertices.length].n;
   const r={id:roads.length,name:q.name,width:7.2,urban:urban(x,y),oneway:true,motorway:false,expressway:false,ramp:false,station:false,feature:{roundabout:true,bypassRoundabout:q.id,width:6,limit:30},tag:{highway:"residential",junction:"roundabout",oneway:"yes",maxspeed:"30",training_zone:urban(x,y)?"urban":"rural"},chain:{key:"bypass-roundabout-"+q.id,ref:null,kind:"local",start:0,end:0}};
   regeometry(r,A,B,r.chain);roads.push(r);A.edges.push(r);B.edges.push(r);
  }
  q.splitters=approaches.filter(a=>a.r.len>12).map(arm=>{
   const dir=arm.atStart?-1:1,r=arm.r;
   // The displaced endpoint has changed, so refresh this approach before
   // deriving its island from distances measured along the real carriageway.
   regeometry(r,r.A,r.B,r.chain);
   const end=r.len-7,start=Math.max(2,end-13),taper=Math.min(3,(end-start)/3);
   const at=(d,off)=>lane(r,dir,d,off);
   return {road:r.id,dir,points:[at(start,0),at(start+taper,-.65),at(end-taper,-.65),at(end,0),at(end-taper,.65),at(start+taper,.65)]};
  }).filter(s=>Math.hypot(s.points[0].x-s.points[3].x,s.points[0].y-s.points[3].y)>3);
  roundabouts.push(q);
 }
 // Keep relocated property entrances perpendicular to their public street.
 // Their first interior node also belongs to the parking aisle.
 for(const change of accessChanges){
  const road=roads[change.road],old=oldRoadGeometry[road.id],join=movedNodes.get(nodes[change.node])||nodes[change.node];
  if(Math.hypot(road.A.x-old.A.x,road.A.y-old.A.y)<1e-6&&Math.hypot(road.B.x-old.B.x,road.B.y-old.B.y)<1e-6)continue;
  const street=join.edges.find(r=>r!==road&&!r.feature.parking);if(!street)continue;
  const other=street.A===join?street.B:street.A,inner=road.A===join?road.B:road.A;
  const dx=other.x-join.x,dy=other.y-join.y,length=Math.hypot(dx,dy),distance=Math.hypot(inner.x-join.x,inner.y-join.y);
  const side=Math.sign(-dy*(inner.x-join.x)+dx*(inner.y-join.y));
  inner.x=join.x-side*dy/length*distance;inner.y=join.y+side*dx/length*distance;
 }
 keys.clear();for(const n of nodes)keys.set(Math.round(n.x*1000)+":"+Math.round(n.y*1000),n);
 for(let i=0;i<bypassRoundaboutRoadStart;i++){
  const r=roads[i],old=oldRoadGeometry[i];
  if(Math.hypot(r.A.x-old.A.x,r.A.y-old.A.y)<1e-6&&Math.hypot(r.B.x-old.B.x,r.B.y-old.B.y)<1e-6)continue;
  bypassGeometry.set(r.id,old);regeometry(r,r.A,r.B,r.chain);
  const site=[...urbanSites,...frontages].find(s=>s.id===r.feature.siteId);if(site)bypassSites.add(site);
 }
 for(const site of bypassSites){
  const oldAisles=oldRoadGeometry.filter(r=>r.feature.siteId===site.id&&r.feature.siteAisle);
  for(const item of [...site.spaces,...parkedCars.filter(p=>p.site===site.id)]){
   const old=bypassFixtureGeometry.get(item);if(!old)continue;
   const isSpace=Number.isFinite(old.w),x=old.x+(isSpace?old.w/2:0),y=old.y+(isSpace?old.h/2:0);
   const at=oldAisles.map(r=>({r,p:projection(r,x,y)})).sort((a,b)=>a.p.dist-b.p.dist)[0];if(!at)continue;
   const r=roads[at.r.id],p=lane(r,1,at.p.u/at.r.len*r.len,at.p.side);
   item.x=p.x-(isSpace?old.w/2:0);item.y=p.y-(isSpace?old.h/2:0);
   if(Number.isFinite(old.a))item.a=ang(old.a+r.a-at.r.a);
  }
  const at=roads.filter(r=>r.feature.siteId===site.id&&r.feature.siteAisle).map(r=>({r,p:projection(r,site.targetX,site.targetY)})).sort((a,b)=>a.p.dist-b.p.dist)[0];
  if(at){const p=lane(at.r,1,at.p.u,0);site.targetX=p.x;site.targetY=p.y;}
 }
 // Fuel destinations remain on the actual service carriageway after the
 // junction displacement, including the nearby station at Owidz km 5.9.
 for(const station of stations){
  const list=roads.filter(r=>r.station&&r.name==="Stacja paliw "+station.n);
  const at=list.map(r=>({r,p:projection(r,station.x,station.y)})).sort((a,b)=>a.p.dist-b.p.dist)[0];
  if(at)Object.assign(station,lane(at.r,1,at.p.u,0));
 }
 // Survey the whole at-grade network after laying out the bypasses and properties.
 // For a fifth urban arm, keep the two through streets and give the side street
 // its own T. Only widely spaced rural approaches share a new roundabout.
 const junctionChanges=new Map(),junctionWorks=[],surveyRoadCount=roads.length;
 const publicArm=r=>!r.station&&!r.feature.parking&&!r.feature.siteAisle&&!r.feature.homeDrive&&!r.feature.closed;
 function bearingAt(r,n){return ang(r.a+(r.B===n?Math.PI:0));}
 function gap(a,b){return Math.abs(ang(a-b));}
 function junctionSurvey(hub){
  const arms=hub.edges.filter(publicArm).map(r=>({r,a:bearingAt(r,hub)})).sort((a,b)=>a.a-b.a);
  if(arms.length<3||arms.some(({r})=>r.motorway||r.expressway||r.feature.roundabout))return null;
  const spacing=Math.min(...arms.map((p,i)=>gap(p.a,arms[(i+1)%arms.length].a)));
  const openCountry=arms.every(({r})=>!r.urban&&r.len>=160);
  if(arms.length<=4&&arms.some(({r})=>r.ramp))return null;
  const squareOnly=arms.length<=4&&spacing>=Math.PI*(openCountry?55:35)/180;
  if(squareOnly&&(arms.length!==3||hub.edges.length!==3||spacing>=Math.PI/3))return null;
  return {hub,arms,spacing,squareOnly};
 }
 const junctionSurveyList=nodes.map(junctionSurvey).filter(Boolean);
 const previousJunctionRoad=r=>junctionChanges.get(r.id)?.old||r;
 function rememberJunctionRoad(r){
  if(!junctionChanges.has(r.id))junctionChanges.set(r.id,{old:{...r,A:{x:r.A.x,y:r.A.y},B:{x:r.B.x,y:r.B.y}},pieces:[{r,start:0,end:r.len}]});
 }
 function ruralRing({hub,arms}){
  const x=hub.x,y=hub.y,radius=34,other=(r)=>r.A===hub?r.B:r.A;
  const angles=arms.map(arm=>({...arm,a:Math.atan2(other(arm.r).y-y,other(arm.r).x-x)})).sort((a,b)=>b.a-a.a);
  const nearest=towns.reduce((a,b)=>Math.hypot(a.x-x,a.y-y)<Math.hypot(b.x-x,b.y-y)?a:b);
  const q={id:roundabouts.length,x,y,r:radius,town:nearest.id,publicJunction:true,name:"Rondo "+(roundabouts.length+1)+" · "+nearest.name,approaches:[],splitters:[]},vertices=[];
  for(const [i,arm] of angles.entries()){
   const end=i+1<angles.length?angles[i+1].a:angles[0].a-Math.PI*2,count=Math.ceil((arm.a-end)/(Math.PI/16));
   for(let k=0;k<count;k++){
    const a=arm.a+(end-arm.a)*k/count,v=node(x+radius*Math.cos(a),y+radius*Math.sin(a));vertices.push(v);
    if(k)continue;
    const r=arm.r,atStart=r.A===hub;rememberJunctionRoad(r);detach(r);
    regeometry(r,atStart?v:r.A,atStart?r.B:v,r.chain);r.A.edges.push(r);r.B.edges.push(r);
    q.approaches.push({road:r.id,dir:atStart?-1:1,node:v.id});
   }
  }
  // Reuse the former hub as a ring vertex so pre-existing node IDs stay stable.
  const first=vertices[0];keys.delete(Math.round(x*1000)+":"+Math.round(y*1000));
  hub.x=first.x;hub.y=first.y;keys.set(Math.round(hub.x*1000)+":"+Math.round(hub.y*1000),hub);
  for(const r of first.edges){if(r.A===first)r.A=hub;else r.B=hub;hub.edges.push(r);}
  first.edges=[];vertices[0]=hub;
  for(const [i,A] of vertices.entries()){
   const B=vertices[(i+1)%vertices.length],r={id:roads.length,name:q.name,width:7.2,urban:false,oneway:true,motorway:false,expressway:false,ramp:false,station:false,feature:{roundabout:true,width:6,limit:30},tag:{highway:"secondary",junction:"roundabout",oneway:"yes",maxspeed:"30",training_zone:"rural"},chain:{key:"regional-ring-"+q.id,kind:"local",start:0,end:0}};
   regeometry(r,A,B,r.chain);roads.push(r);A.edges.push(r);B.edges.push(r);
  }
  roundabouts.push(q);junctionWorks.push({x,y,original:arms.length,ring:q.id});
 }
 const reservations=new Map(),branchPlans=new Map(),mouths=[];
 function chooseThrough(arms,keep){
  let best=null;
  function consider(group,at){
   if(group.length<keep){for(let i=at;i<=arms.length-keep+group.length;i++)consider([...group,arms[i]],i+1);return;}
   const target=keep===2?Math.PI:2*Math.PI/keep;
   const deviations=group.map((p,i)=>Math.abs(gap(p.a,group[(i+1)%keep].a)-target));
   const continuity=group.filter(p=>group.some(t=>p!==t&&p.r.name===t.r.name&&gap(p.a,t.a)>2.4)).length;
   const score=Math.max(...deviations)+deviations.reduce((a,b)=>a+b,0)*.16-continuity*.17+group.filter(p=>p.r.ramp||p.r.oneway).length*.18;
   if(!best||score<best.score)best={group,score};
  }
  consider([],0);return best.group;
 }
 // Follow intervening short geometry segments, but never pass another junction.
 function landingSites(hub,spine){
  const found=[];let r=spine.r,from=hub,travel=0;
  for(let i=0;i<10&&travel<145;i++){
   const to=r.A===from?r.B:r.A,dir=r.A===from?1:-1;
   for(const d of [26,34,42,52,64,80,100,125]){
    const at=d-travel;if(at<=0||at>r.len||Math.min(at,r.len-at)<10)continue;
    const u=dir===1?at:r.len-at;found.push({r,u,...lane(r,1,u,0),d,spine});
   }
   travel+=r.len;
   if(to.edges.length!==2||to.edges.some(t=>!publicArm(t)))break;
   const next=to.edges.find(t=>t!==r);if(next.name!==r.name||gap(bearingAt(next,to),spine.a)>.35)break;
   if(travel>=23&&travel<=140)found.push({r,u:dir===1?r.len:0,x:to.x,y:to.y,join:to,d:travel,spine});
   from=to;r=next;
  }
  return found;
 }
 function branchShape(r,p){
  const old=previousJunctionRoad(r),points=[];
   const dir=p.atStart?1:-1,other=p.atStart?r.B:r.A;

   const tangent=p.spine.a,normal=tangent+(Math.sin(Math.atan2(other.y-p.y,other.x-p.x)-tangent)>0?1:-1)*Math.PI/2;
   const out=Math.atan2(other.y-p.y,other.x-p.x);
   if(gap(out,normal)<.19)return [];
   // Join the original alignment tangentially, starting square to the priority street.
   const lead=Math.min(old.len*(r.feature.village!==undefined?.32:.47),Math.max(36,p.d*1.8)),u=p.atStart?lead:old.len-lead;
   const end=lane(old,1,u,0),span=Math.hypot(end.x-p.x,end.y-p.y);
   const straight=Math.min(9,span*.22,Math.abs((end.x-p.x)*Math.cos(normal)+(end.y-p.y)*Math.sin(normal))*.6);
   const mouth={x:p.x+straight*Math.cos(normal),y:p.y+straight*Math.sin(normal)},ratio=straight/(span+straight);
   if(straight>.3)points.push({x:mouth.x,y:mouth.y,u:p.atStart?lead*ratio:old.len-lead*ratio});
   const handle=span*.3;
   const c1={x:mouth.x+Math.cos(normal)*handle,y:mouth.y+Math.sin(normal)*handle};
   const c2={x:end.x-dir*old.dx*handle,y:end.y-dir*old.dy*handle};
   for(let k=1;k<=4;k++){
    const t=k/4,s=1-t,x=s*s*s*mouth.x+3*s*s*t*c1.x+3*s*t*t*c2.x+t*t*t*end.x,y=s*s*s*mouth.y+3*s*s*t*c1.y+3*s*t*t*c2.y+t*t*t*end.y;
    points.push({x,y,u:p.atStart?(ratio+t*(1-ratio))*lead:old.len-(ratio+t*(1-ratio))*lead});
   }
  return points;
 }
 const junctionBins=new Map();
 for(const r of roads){
  for(const key of boundsKeys(Math.min(r.A.x,r.B.x),Math.min(r.A.y,r.B.y),Math.max(r.A.x,r.B.x),Math.max(r.A.y,r.B.y),256)){
   if(!junctionBins.has(key))junctionBins.set(key,[]);junctionBins.get(key).push(r);
  }
 }
 const junctionBuildingBins=new Map();
 for(const site of [...frontages,...urbanSites])for(const b of site.buildings){
  for(const key of boundsKeys(b.x-12,b.y-12,b.x+b.w+12,b.y+b.h+12,256)){
   if(!junctionBuildingBins.has(key))junctionBuildingBins.set(key,[]);junctionBuildingBins.get(key).push(b);
  }
 }
 function clipsBuilding(a,dx,dy,b,margin){
  let lo=0,hi=1;
  for(const [at,d,min,max] of [[a.x,dx,b.x-margin,b.x+b.w+margin],[a.y,dy,b.y-margin,b.y+b.h+margin]]){
   if(Math.abs(d)<1e-8){if(at<=min||at>=max)return false;continue;}
   const t=(min-at)/d,u=(max-at)/d;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
   if(hi<=lo)return false;
  }
  return true;
 }
 function sideStreetClear(r,p){
  if(reservations.has(r))return false;
  const far=p.atStart?r.B:r.A,curve=[p,...branchShape(r,p),far];
  for(let i=1;i<curve.length;i++){
   const a=curve[i-1],b=curve[i],dx=b.x-a.x,dy=b.y-a.y;
   for(let j=1;j<i-1;j++){
    const c=curve[j-1],d=curve[j],ex=d.x-c.x,ey=d.y-c.y,det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-7)continue;
    const x=c.x-a.x,y=c.y-a.y,t=(x*ey-y*ex)/det,u=(x*dy-y*dx)/det;
    if(t>0&&t<1&&u>0&&u<1)return false;
   }
   const keys=boundsKeys(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y),256);
   for(const bldg of new Set(keys.flatMap(k=>junctionBuildingBins.get(k)||[]))){
    if(clipsBuilding(a,dx,dy,bldg,r.width/2+2.1))return false;
   }
   for(const other of new Set(keys.flatMap(k=>junctionBins.get(k)||[]))){
    if(other===r)continue;
    const det=dx*other.dy-dy*other.dx;if(Math.abs(det)<1e-7)continue;
    const x=other.A.x-a.x,y=other.A.y-a.y,t=(x*other.dy-y*other.dx)/det,u=(x*dy-y*dx)/det;
    if(t>1e-5&&t<1-1e-5&&u>.02&&u<other.len-.02)return false;
   }
  }
  return true;
 }
 for(const item of junctionSurveyList.sort((a,b)=>b.arms.length-a.arms.length)){
  const {hub,arms,spacing}=item;
  if(arms.length>=5&&spacing>.48&&arms.every(({r})=>!r.urban&&r.len>170)&&hub.edges.length===arms.length){
   ruralRing(item);continue;
  }
  const keep=chooseThrough(arms,Math.min(4,arms.length-1)),side=arms.filter(a=>!keep.includes(a));
  const record={x:hub.x,y:hub.y,original:arms.length,mouths:[]};
  if(item.squareOnly){
   const arm=side[0],spine=keep[0];
   if(keep[1].r.name!==spine.r.name||gap(keep[1].a,spine.a)<2.85||arm.r.len<32||spine.r.feature.parking)continue;
   const plan={x:hub.x,y:hub.y,d:0,spine,r:spine.r,branch:arm.r,hub,join:hub,atStart:arm.r.A===hub};
   if(!sideStreetClear(arm.r,plan))continue;
   if(!branchPlans.has(arm.r))branchPlans.set(arm.r,[]);branchPlans.get(arm.r).push(plan);
   mouths.push(plan);record.mouths.push(hub);junctionWorks.push(record);continue;
  }
  for(const arm of side){
   const i=arms.indexOf(arm),left=arms[(i+arms.length-1)%arms.length],right=arms[(i+1)%arms.length];
   const spines=[...keep].sort((a,b)=>gap(a.a,arm.a)-gap(b.a,arm.a)).filter(s=>{
    const signed=ang(s.a-arm.a);
    return !arms.some(t=>t!==s&&t!==arm&&Math.sign(ang(t.a-arm.a))===Math.sign(signed)&&gap(t.a,arm.a)<Math.abs(signed)-1e-5&&keep.includes(t));
   });
   const near=arm.r.A===hub?arm.r.B:arm.r.A;
   let best=null;
   for(const s of spines){
    if(gap(s.a,arm.a)>1.65)continue;
    for(const p of landingSites(hub,s)){
     if((reservations.get(p.r)||[]).some(t=>Math.hypot(t.x-p.x,t.y-p.y)<22)||mouths.some(t=>Math.hypot(t.x-p.x,t.y-p.y)<21)||branchPlans.has(p.r))continue;
     const out=Math.atan2(near.y-p.y,near.x-p.x),square=Math.abs(Math.PI/2-gap(out,s.a));
     const clearance=Math.hypot(near.x-p.x,near.y-p.y);if(clearance<13)continue;
     const adjacent=s===left||s===right;
     const cost=square*25+Math.abs(p.d-(arm.r.urban?45:75))*.12+(p.join?-5:0)+(adjacent?0:15);
     if((!best||cost<best.cost)&&sideStreetClear(arm.r,{...p,atStart:arm.r.A===hub}))best={...p,cost};
    }
   }
   if(!best)continue;
   const join=best.join||node(best.x,best.y);
   const plan={...best,hub,join,branch:arm.r,atStart:arm.r.A===hub};
   if(!reservations.has(best.r))reservations.set(best.r,[]);reservations.get(best.r).push(plan);
   if(!branchPlans.has(arm.r))branchPlans.set(arm.r,[]);branchPlans.get(arm.r).push(plan);
   mouths.push(plan);record.mouths.push(join);
  }
  if(record.mouths.length)junctionWorks.push(record);
 }
 function rebuildJunctionStreet(r,points){
  rememberJunctionRoad(r);const change=junctionChanges.get(r.id),old=change.old;
  detach(r);change.pieces=[];
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];if(a.n===b.n)continue;
   const part=change.pieces.length?{...old,id:roads.length}:r;
   const c=old.chain,chain=c?{...c,start:c.start+(c.end-c.start)*a.u/old.len,end:c.start+(c.end-c.start)*b.u/old.len}:c;
   regeometry(part,a.n,b.n,chain);if(part!==r){part.junctionParent=r.id;roads.push(part);}
   part.A.edges.push(part);part.B.edges.push(part);change.pieces.push({r:part,start:a.u,end:b.u});
  }
 }
 for(const r of new Set([...reservations.keys(),...branchPlans.keys()])){
  const plans=branchPlans.get(r)||[],old=previousJunctionRoad(r),points=[{n:r.A,u:0},{n:r.B,u:old.len}];
  for(const p of reservations.get(r)||[])if(!p.join.edges.length||p.join!==r.A&&p.join!==r.B)points.push({n:p.join,u:p.u});
  for(const p of plans){
   points[p.atStart?0:1].n=p.join;
   for(const t of branchShape(r,p))points.push({n:node(t.x,t.y),u:t.u});
  }
  points.sort((a,b)=>a.u-b.u);rebuildJunctionStreet(r,points);
 }
 for(const p of mouths){p.join.staggeredPriority=p.r.chain?.key||p.r.name;}
 const retainedNodes=nodes.filter(n=>n.edges.length),renumber=new Map(retainedNodes.map((n,i)=>[n.id,i]));
 for(const c of accessChanges){c.node=renumber.get((movedNodes.get(nodes[c.node])||nodes[c.node]).id);c.oldNode=renumber.get((movedNodes.get(nodes[c.oldNode])||nodes[c.oldNode]).id);}
 nodes.length=0;for(const n of retainedNodes){n.id=nodes.length;nodes.push(n);}
 for(const q of roundabouts)for(const a of q.approaches||[])a.node=direct(roads[a.road],a.dir).to.id;
 for(const r of roads.filter(r=>r.name==="Droga Leśna"||r.feature.wildlife)){
  const count=Math.max(1,Math.ceil(r.len/650));
  for(let i=0;i<=count;i++){
   const d=r.len*i/count,x=r.A.x+r.dx*d,y=r.A.y+r.dy*d;
   if(r.name==="Droga Leśna"&&x<3200||Math.sin(x/3400+y/5100)+.55*Math.cos(y/2600-x/7800)>.65){
    addGrove({x,y,rx:560+180*Math.sin(x/1550),ry:480+180*Math.cos(y/1250+x/1600)});
   }
  }
 }
 for(const r of roads)if(Number.isInteger(r.feature.practicePad))practicePads[r.feature.practicePad].road=r.id;
 for(const n of nodes){if(n.edges.some(r=>r.feature.roundabout)){n.type="roundabout";continue;}if(n.edges.filter(r=>!r.station&&!r.motorway&&!r.expressway&&!r.ramp&&!r.feature.parking&&!r.feature.deadend&&!r.feature.works).length>=3){const k=(Math.round(n.x/200)+Math.round(n.y/200))%4;n.type=urban(n.x,n.y)?(k===0?"light":k===1?"stop":k===2?"yield":"equal"):"yield";}}
 // Sportowa is the through street. The one-way branch starts here, so there
 // is no approaching traffic from it and no reason for a second traffic light.
 craftJunction.type=null;
 // An exit from a property or filling station can meet a road between intersections.
 function propertyRoad(r){return r.station||!!r.feature.parking&&!r.feature.turnaround;}
 function fastRoad(r){return r.motorway||r.expressway;}
 function rampControl(r,node){
  if(!r.ramp||node.type==="light")return null;
  if(node.edges.some(fastRoad))return node.edges.some(o=>fastRoad(o)&&o.B===node)?"merge":null;
  if(node.edges.some(o=>!o.ramp&&publicCarriageway(o)))return "rampYield";
  return null;
 }
 function publicCarriageway(r){return !propertyRoad(r)&&!r.feature.closed&&!r.feature.works;}
 for(const node of nodes){
  node.propertyExit=node.edges.some(propertyRoad)&&node.edges.some(publicCarriageway);
 }
 // Establish one priority route at each new rural junction, including oblique
 // three-way junctions where compass bearing alone cannot describe priority.
 for(const n of nodes){
  if(n.type!=="yield"||!n.edges.some(r=>r.feature.regional))continue;
  const order=r=>r.chain?.kind==="national"?5:r.chain?.kind==="regional"?4:r.feature.regional==="county"?3:r.feature.regional==="street"?2:1;
  const groups=new Map();for(const r of n.edges){const key=r.chain?.key||r.name;groups.set(key,(groups.get(key)||0)+1);}
  const best=n.edges.slice().sort((a,b)=>order(b)-order(a)||(groups.get(b.chain?.key||b.name)-groups.get(a.chain?.key||a.name))||a.id-b.id)[0];
  n.priorityRoute=best.chain?.key||best.name;
 }
 for(const n of nodes)if(n.staggeredPriority){n.type="yield";n.priorityRoute=n.staggeredPriority;}
 // Authored crest zones on separate woodland routes. P-4 is stored in
 // centreline metres. This is a 2D approximation, not terrain elevation.
 const crestRoads=new Map();
 for(const r of roads)if(r.feature.wildlife&&!r.urban&&!r.oneway&&r.len>650&&(!crestRoads.has(r.name)||crestRoads.get(r.name).len<r.len))crestRoads.set(r.name,r);
 for(const r of crestRoads.values())r.crest={u:r.len*.5,start:r.len*.5-140,end:r.len*.5+140};
 function markingAhead(r,dir,d){
  if(!r.crest)return Infinity;
  const lo=dir===1?r.crest.start:r.len-r.crest.end,hi=dir===1?r.crest.end:r.len-r.crest.start;
  return d>hi?Infinity:Math.max(0,lo-d);
 }
 // River crossing spans follow the actual road geometry; no junction is created in water.
 for(const r of roads)for(const s of riverSegments){
  const den=r.dx*s.dy-r.dy*s.dx;if(Math.abs(den)<.05)continue;
  const qx=s.a[0]-r.A.x,qy=s.a[1]-r.A.y,d=(qx*s.dy-qy*s.dx)/den,v=(qx*r.dy-qy*r.dx)/den;
  if(d<0||d>r.len||v<0||v>1)continue;const sine=Math.abs(den)/Math.sqrt(s.len2);if(sine<.12)continue;
  const half=s.width/(2*sine)+8,kind=r.motorway||r.expressway?"viaduct":"bridge",span={id:bridgeSpans.length,road:r.id,river:s.river,kind,d,start:Math.max(0,d-half),end:Math.min(r.len,d+half),x:r.A.x+r.dx*d,y:r.A.y+r.dy*d};bridgeSpans.push(span);(r.waterCrossings??=[]).push(span);
 }
 const CELL=256,roadCells=new Map(),nearCaches=new WeakMap();
 function indexItem(map,item,keys){nearCaches.delete(map);for(const k of keys){if(!map.has(k))map.set(k,[]);map.get(k).push(item);}}
 for(const r of roads)indexItem(roadCells,r,boundsKeys(Math.min(r.A.x,r.B.x)-20,Math.min(r.A.y,r.B.y)-20,Math.max(r.A.x,r.B.x)+20,Math.max(r.A.y,r.B.y)+20,CELL));
 function around(map,x,y,d){
  const x0=Math.floor((x-d)/CELL),x1=Math.floor((x+d)/CELL),y0=Math.floor((y-d)/CELL),y1=Math.floor((y+d)/CELL);
  const key=x0+":"+x1+":"+y0+":"+y1,cells=(x1-x0+1)*(y1-y0+1);
  let cache=nearCaches.get(map);if(!cache){cache=new Map();nearCaches.set(map,cache);}
  if(cache.has(key))return cache.get(key).slice();
  const seen=new Set(),out=[];
  for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){const list=map.get(i+":"+j);if(!list)continue;for(const item of list)if(!seen.has(item)){seen.add(item);out.push(item);}}
  if(cells<=1024){if(cache.size>=96)cache.delete(cache.keys().next().value);cache.set(key,out);}
  return out.slice();
 }
 const roadsNear=(x,y,d=180)=>around(roadCells,x,y,d);
 const hamletNames=["Młyniska","Buczyna","Bartniki","Tartak","Garncary","Podlesie","Sady","Olszynki","Mokradła","Bednary","Wrzosy","Przystań","Kolonia Brzozowa"];
 const countyRoads=itineraries.slice(0,23).filter((_,i)=>i%2===0);
 for(const [i,[name]] of countyRoads.entries()){
  const list=roads.filter(r=>r.name===name&&r.len>90).sort((a,b)=>a.chain.start-b.chain.start);
  const r=list.slice(Math.floor(list.length*.4)).find(r=>{const p=lane(r,1,r.len/2,0);return ["meadow","field"].includes(landAt(p.x,p.y));});if(!r)continue;
  const p=lane(r,1,r.len/2,0);hamlets.push({...p,name:hamletNames[i],road:name});
 }
 const houses=new Map();
 for(const r of roads.filter(r=>r.feature.regional)){
  const hamlet=hamlets.find(h=>h.road===r.name&&projection(r,h.x,h.y).dist<550);
  if(!hamlet&&r.feature.regional!=="street")continue;
  for(let d=22;d<r.len-12;d+=hamlet?62:52){
   const side=(r.id+Math.floor(d/10))%2?1:-1,p=lane(r,1,d,side*(r.width*.5+20)),w=11+r.id%5,h=9+r.id%4;
   if(hamlet&&Math.hypot(p.x-hamlet.x,p.y-hamlet.y)>480||["water","boundary","airport"].includes(landAt(p.x,p.y)))continue;
   if(roadsNear(p.x,p.y,32).some(o=>projection(o,p.x,p.y).dist<o.width*.5+11))continue;
   const cell=Math.floor(p.x/32)+":"+Math.floor(p.y/32);
   if(houses.has(cell))continue;houses.set(cell,true);
   const site={id:"regional-home-"+frontages.length,kind:hamlet?"farmstead":"home",x:p.x-w/2-2,y:p.y-h/2-2,w:w+4,h:h+4,scenery:true,buildings:[],spaces:[],courts:[]};
   building(site,p.x-w/2,p.y-h/2,w,h,5+r.id%3,["#e3d8c1","#c5c9b7","#ddcbb6"][r.id%3],["#975f49","#6c7471","#875e4b"][r.id%3]);
   frontages.push(site);
  }
 }

 // Resolve inherited footprint conflicts before the address and collision indices
 // are built. Preserve road IDs, parcel identities and address-number ordering.
 const buildingLayoutRepairs=[];
 {
  const entries=[...urbanSites,...frontages].flatMap(site=>site.buildings.map(b=>({site,b}))),cells=new Map(),unit=48;
  function keys(b,pad=0){const out=[];for(let i=Math.floor((b.x-pad)/unit);i<=Math.floor((b.x+b.w+pad)/unit);i++)for(let j=Math.floor((b.y-pad)/unit);j<=Math.floor((b.y+b.h+pad)/unit);j++)out.push(i+":"+j);return out;}
  function add(o){for(const k of keys(o.b)){if(!cells.has(k))cells.set(k,new Set());cells.get(k).add(o);}}
  function drop(o){for(const k of keys(o.b))cells.get(k)?.delete(o);}
  function overlap(a,b,pad=0){return Math.min(a.x+a.w+pad,b.x+b.w)-Math.max(a.x-pad,b.x)>.06&&Math.min(a.y+a.h+pad,b.y+b.h)-Math.max(a.y-pad,b.y)>.06;}
  function joined(a,b){return a.site===b.site&&a.site.kind==="church"&&[a.b.shape,b.b.shape].includes("spire");}
  function conflicts(o,b=o.b,pad=0){const seen=new Set();for(const k of keys(b,pad))for(const a of cells.get(k)||[]){if(a===o||seen.has(a)||joined(a,o))continue;seen.add(a);if(overlap(b,a.b,pad))return true;}return false;}
  function roadHits(b,r){const pad=r.width/2+.65,dx=r.B.x-r.A.x,dy=r.B.y-r.A.y;let lo=0,hi=1;function cut(v,d,min,max){if(Math.abs(d)<1e-9)return v>=min&&v<=max;let a=(min-v)/d,z=(max-v)/d;if(a>z)[a,z]=[z,a];lo=Math.max(lo,a);hi=Math.min(hi,z);return hi>=lo;}return cut(r.A.x,dx,b.x-pad,b.x+b.w+pad)&&cut(r.A.y,dy,b.y-pad,b.y+b.h+pad);}
  function clear(o,b){if(conflicts(o,b,.7))return false;const x=b.x+b.w/2,y=b.y+b.h/2,rad=Math.hypot(b.w,b.h)/2;for(const [px,py] of [[x,y],[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]])if(["water","boundary","airport"].includes(landAt(px,py)))return false;
   if(roadsNear(x,y,rad+30).some(r=>roadHits(b,r)))return false;return true;}
  for(const o of entries)add(o);
  for(const o of entries){
   if(!conflicts(o))continue;
   const {site,b}=o,ox=b.x,oy=b.y,whole=site.scenery&&site.buildings.length===1,limit=whole?45:28;
   let best=null;
   for(let d=1;d<=limit&&!best;d++)for(let k=0;k<32;k++){
    const a=k*Math.PI/16,dx=Math.cos(a)*d,dy=Math.sin(a)*d,q={...b,x:ox+dx,y:oy+dy};
    if(!whole&&(q.x<site.x+1||q.y<site.y+1||q.x+q.w>site.x+site.w-1||q.y+q.h>site.y+site.h-1||site.spaces.some(c=>overlap(q,c,.3))||site.courts.some(c=>overlap(q,c,.3))))continue;
    if(clear(o,q)){best={dx,dy};break;}
   }
   if(!best)continue;
   drop(o);const {dx,dy}=best;b.x+=dx;b.y+=dy;
   if(whole){site.x+=dx;site.y+=dy;if(Number.isFinite(site.targetX))site.targetX+=dx;if(Number.isFinite(site.targetY))site.targetY+=dy;for(const c of [...site.courts,...site.spaces]){c.x+=dx;c.y+=dy;}for(const p of parkedCars)if(p.site===site.id){p.x+=dx;p.y+=dy;}}
   add(o);buildingLayoutRepairs.push({site:site.id,from:[ox,oy],to:[b.x,b.y],moved:Math.hypot(dx,dy)});
  }
 }

 // Property surfaces extend the drivable world without renumbering public roads,
 // changing saved routes or attracting through traffic into somebody's garden.
 const homeAccesses=[],homeAccessCells=new Map(),homeBuildingCells=new Map();
 const residentialSites=[...urbanSites,...frontages].filter(s=>["home","farmstead","village","estate","centre"].includes(s.kind));
 const residentialBuildings=residentialSites.flatMap(site=>site.buildings.filter(b=>b.shape==="gable"||b.shape==="apartments").map(building=>({site,building})));
 const allBuildings=[pineHive,borkiTrailMap,oldRoadStone,...cemeteries,wierzbicaKiosk,...[...urbanSites,...frontages].flatMap(s=>s.buildings)];
 // Stable global address order: homes first, then all other permanent buildings.
 const addressBuildings=[...new Set([...residentialBuildings.map(v=>v.building),...[...urbanSites,...frontages].flatMap(v=>v.buildings),wierzbicaKiosk])].filter(b=>b.shape!=="container");
 function addressNumber(index){let group=Math.floor(index/1000),suffix="";while(group>0){group--;suffix=String.fromCharCode(65+group%26)+suffix;group=Math.floor(group/26);}return String(index%1000+1)+suffix;}
 for(const [i,b] of addressBuildings.entries()){b.houseNumber=addressNumber(i);b.addressId=i+1;}
 for(const b of allBuildings)indexItem(homeBuildingCells,b,boundsKeys(b.x-5,b.y-5,b.x+b.w+5,b.y+b.h+5,CELL));
 // Segment / expanded building intersection, including both ends of the car.
 function propertySegmentClear(a,b,own,pad=2.6,onRoad=false){
  const minX=Math.min(a.x,b.x)-pad,minY=Math.min(a.y,b.y)-pad,maxX=Math.max(a.x,b.x)+pad,maxY=Math.max(a.y,b.y)+pad;
  for(const block of around(homeBuildingCells,(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)/2+30)){
   if(block===own||block.x>maxX+1e-7||block.x+block.w<minX-1e-7||block.y>maxY+1e-7||block.y+block.h<minY-1e-7)continue;
   let lo=0,hi=1;const dx=b.x-a.x,dy=b.y-a.y;
   const clip=(v,d,min,max)=>{if(Math.abs(d)<1e-8)return v>=min&&v<=max;let x=(min-v)/d,y=(max-v)/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);return hi>=lo;};
   if(clip(a.x,dx,block.x-pad,block.x+block.w+pad)&&clip(a.y,dy,block.y-pad,block.y+block.h+pad))return false;
  }
  if(onRoad)return true;
  const length=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.ceil(length/3);
  for(let i=0;i<=steps;i++){const t=i/Math.max(1,steps),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;if(riverAt(x,y)||lakes.some(l=>inside(l,x,y))||coastAt(x,y)==="water")return false;}
  return true;
 }
 function propertyPlan(site,b){
  const cx=b.x+b.w/2,cy=b.y+b.h/2,existing=existingHomeDrives.get(site.id);
  const candidates=existing?[existing]:roadsNear(cx,cy,220).filter(r=>!r.station&&!r.motorway&&!r.expressway&&!r.ramp&&!r.feature.closed&&!r.feature.works&&!r.feature.pedestrian&&!r.feature.roundabout&&!Number.isInteger(r.feature.practicePad)&&!r.waterCrossings?.length&&!r.feature.parking).sort((a,c)=>projection(a,cx,cy).dist-projection(c,cx,cy).dist).slice(0,12);
  const ends=[{x:cx,y:b.y-5.5,face:0},{x:b.x+b.w+5.5,y:cy,face:1},{x:cx,y:b.y+b.h+5.5,face:2},{x:b.x-5.5,y:cy,face:3}];
  const safeEnds=ends.filter(end=>!roadsNear(end.x,end.y,35).some(r=>!r.feature.parking&&!r.station&&!r.feature.closed&&!r.feature.pedestrian&&projection(r,end.x,end.y).dist<r.width/2+2.7));
  let best=null;
  for(const r of candidates){
   const centre=projection(r,cx,cy),u=clamp(centre.u,Math.min(5,r.len/2),Math.max(r.len-5,r.len/2));
   for(const delta of [0,-12,12,-26,26]){
    const entryU=existing?0:clamp(u+delta,0,r.len),entry=lane(r,1,entryU,0);
    for(const end of safeEnds){
     // Keep the approach outside the house, rather than drawing through its wall.
     const clear=(a,z)=>propertySegmentClear(a,z,null);
     const routes=[[entry,end],[entry,{x:entry.x,y:end.y},end],[entry,{x:end.x,y:entry.y},end]];
     for(const points of routes){
      if(points.some((p,i)=>i&& !clear(points[i-1],p)))continue;
      const path=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.1),length=path.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-path[i].x,p.y-path[i].y),0);
      if(length<3||length>240||best&&length>=best.length)continue;
      best={r,entryU,points:path,length,face:end.face};
     }
    }
    if(best&&best.length<35)break;
   }
   if(best&&best.length<35)break;
  }
  return best;
 }
 const existingHomeDrives=new Map(roads.filter(r=>r.feature.homeDrive).map(r=>[r.feature.siteId,r]));
 const inaccessibleHomes=[];
 for(const {site,building:b} of residentialBuildings){
  const plan=propertyPlan(site,b);if(!plan){inaccessibleHomes.push({site:site.id,x:b.x,y:b.y});continue;}
  const id=homeAccesses.length,access={id,site:site.id,building:b,road:plan.r.id,entryU:plan.entryU,points:plan.points,width:4.2,length:plan.length,gateD:Math.min(plan.length-3,plan.r.width/2+1.8),number:id+1,segments:[],target:plan.points.at(-1)};
  b.frontFace=plan.face;access.address=b.houseNumber;
  for(let i=1;i<access.points.length;i++){const A=access.points[i-1],B=access.points[i],len=Math.hypot(B.x-A.x,B.y-A.y);access.segments.push({A,B,len,dx:(B.x-A.x)/len,dy:(B.y-A.y)/len,width:access.width,access});}
  homeAccesses.push(access);site.homeAccesses??=[];site.homeAccesses.push(id);
  for(const seg of access.segments)indexItem(homeAccessCells,access,boundsKeys(Math.min(seg.A.x,seg.B.x)-5,Math.min(seg.A.y,seg.B.y)-5,Math.max(seg.A.x,seg.B.x)+5,Math.max(seg.A.y,seg.B.y)+5,CELL));
  // A parked household car belongs in the side bay, leaving the entire driveway open.
  if(site.home)for(const parked of parkedCars.filter(p=>p.site===site.id)){
   parked.x+=7;const space=site.spaces[0];if(space)space.x+=7;
  }
 }
 function homeAccessWidth(access,seg,u){
  if(seg!==access.segments[0])return access.parkingWidth??access.width;
  const start=Math.min(seg.len*.5,roads[access.road].width/2),end=Math.min(seg.len,start+6),t=clamp((u-start)/Math.max(.1,end-start),0,1);
  // Narrow roads leave less room for the rear axle to swing into a drive.
  // Flare only the apron: both its rendered edges and tyre support taper
  // back to the original property width within the same six metres.
  const road=roads[access.road],mouth=clamp(9.7-(road.width-5.4),7.6,9.7);
  return mouth+(access.width-mouth)*t;
 }
 function homeAccessMesh(access,seg,pad=0){
  const first=seg===access.segments[0],start=Math.min(seg.len*.5,roads[access.road].width/2),end=Math.min(seg.len,start+6),at=first?[0,start,end,seg.len]:[0,seg.len];
  const edge=sign=>at.map(u=>{const p=lane(seg,1,u,sign*(homeAccessWidth(access,seg,u)/2+pad));return [p.x,p.y];});
  const polygon=[...edge(-1),...edge(1).reverse()];
  // The physics connection retains its centreline; the visible apron ends at
  // the near carriageway edge, never on the opposite lane.
  if(!first)return polygon;
  // A named Podjazd is itself a short road. Its last metres up to the
  // front door run along the centreline, not off one side of it.
  const road=roads[access.road];
  if(road.feature.homeDrive&&seg.dx*road.dx+seg.dy*road.dy>.9999){
   const join=road.len-access.entryU;
   if(join>=seg.len)return [];
   return [-1,1].flatMap(side=>(side<0?[join,seg.len]:[seg.len,join]).map(u=>{
    const q=lane(seg,1,u,side*(homeAccessWidth(access,seg,u)*.5+pad));return [q.x,q.y];
   }));
  }
  const side=Math.sign(projection(road,seg.B.x,seg.B.y).side)||1;
  const distance=p=>side*projection(road,p[0],p[1]).side-road.width/2;
  const clipped=[];
  for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(a),db=distance(b);if(da>=0)clipped.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
  return clipped;
 }
 function homeAccessNear(x,y,d=180){return [...new Set(around(homeAccessCells,x,y,d))].filter(h=>h.segments.some(s=>projection(s,x,y).dist<d+4));}
 function homeAccessLocation(x,y,a,extra=0){
  let best=null;
  for(const access of homeAccessNear(x,y,8+extra))for(const seg of access.segments){
   const p=projection(seg,x,y);if(p.dist>homeAccessWidth(access,seg,p.u)/2+extra||best&&p.dist>=best.w)continue;
   const r=roads[access.road],q=projection(r,x,y);
   best={r,...q,u:access.entryU,dir:Math.cos(a-r.a)>=0?1:-1,w:p.dist,propertyAccess:access};
  }return best;
 }
 function homeBuildingContact(g){
  return around(homeBuildingCells,g.x,g.y,playerLength(g)+10).find(b=>playerContact(g,{x:b.x+b.w/2,y:b.y+b.h/2},0,b.w,b.h));
 }

 const urbanSiteCells=new Map(),parkedCells=new Map();
 const siteBounds=new Map();
 for(const s of [...urbanSites,...frontages]){
  const b={x:s.x,y:s.y,right:s.x+s.w,bottom:s.y+s.h};
  for(const v of s.buildings){b.x=Math.min(b.x,v.x);b.y=Math.min(b.y,v.y);b.right=Math.max(b.right,v.x+v.w);b.bottom=Math.max(b.bottom,v.y+v.h);}
  siteBounds.set(s,b);indexItem(urbanSiteCells,s,boundsKeys(b.x,b.y,b.right,b.bottom,CELL));
 }
 for(const p of parkedCars)indexItem(parkedCells,p,[Math.floor(p.x/CELL)+":"+Math.floor(p.y/CELL)]);
 const urbanSitesNear=(x,y,d=180)=>around(urbanSiteCells,x,y,d).filter(s=>{const b=siteBounds.get(s)??{x:s.x,y:s.y,right:s.x+s.w,bottom:s.y+s.h};return b.x<=x+d&&b.right>=x-d&&b.y<=y+d&&b.bottom>=y-d;});
 const urbanParcelAt=(x,y,pad=0)=>urbanSitesNear(x,y,pad).find(s=>s.x<=x+pad&&s.x+s.w>=x-pad&&s.y<=y+pad&&s.y+s.h>=y-pad)||null;
 const parkedById=new Map(parkedCars.map(p=>[p.id,p]));
 const parkedNear=(x,y,d=10,g=null,skipDaily=false)=>{const result=around(parkedCells,x,y,d).filter(p=>Math.abs(p.x-x)<=d&&Math.abs(p.y-y)<=d&&!g?.removedParked?.includes(p.id)).map(p=>g?.parkedOverrides?.[p.id]?{...p,...g.parkedOverrides[p.id],model:classicProfile(g.parkedOverrides[p.id].model)?.cat==="B"?g.parkedOverrides[p.id].model:p.model}:p);
  if(g&&!skipDaily&&streetParking)for(const n of streetParking(g))if(Math.abs(n.x-x)<=d&&Math.abs(n.y-y)<=d)result.push(n);
  if(g?.streetParked)for(const n of g.streetParked)if(Math.abs(n.x-x)<=d&&Math.abs(n.y-y)<=d)result.push(n);
  const wreck=g?.accident?.wreck;
  if(wreck?.parked&&wreck.damage?.motion&&parkedById.has(wreck.id)&&!recoveryControls(g,wreck.id)&&!g.removedParked?.includes(wreck.id)){
   const i=result.findIndex(p=>p.id===wreck.id);
   if(Math.abs(wreck.x-x)<=d&&Math.abs(wreck.y-y)<=d){
    const source=i>=0?result[i]:parkedById.get(wreck.id);
    result[i>=0?i:result.length]={...source,...wreck};
   }else if(i>=0)result.splice(i,1);
  }
  return result;
 };
 // Only known parked-car identifiers can be carried into a saved training session.
 function restoreParkedDamage(g,saved){
  restoreFixtureDamage(g,saved);
  g.medicalRemoved=Array.isArray(saved.medicalRemoved)?saved.medicalRemoved.filter(s=>s&&(typeof s.id==="string"&&s.id.length<=150||Number.isInteger(s.id))&&Number.isFinite(s.until)).slice(-64):[];
  g.removedParked=Array.isArray(saved.removedParked)?[...new Set(saved.removedParked.filter(id=>typeof id==="string"&&parkedById.has(id)))]:[];
  const overrides=saved.parkedOverrides||{};
  g.parkedOverrides={};
  for(const [id,value] of Object.entries(overrides))if(parkedById.has(id)&&value&&/^#[0-9a-f]{6}$/i.test(value.color||"")){
   const damage=cleanDamage(value.damage);
   g.parkedOverrides[id]={color:value.color,model:classicProfile(value.model)?.id,...(damage?{damage}:{})};
  }
  g.parkingNext={};for(const [id,at] of Object.entries(saved.parkingNext||{}))if(urbanSites[id]&&Number.isFinite(at))g.parkingNext[id]=at;
  g.binEmptied={};for(const [id,at] of Object.entries(saved.binEmptied||{}))if(wasteBins[id]&&Number.isFinite(at)&&at<=g.worldT+1)g.binEmptied[id]=at;
  restoreStreet(g,saved);
  const w=g.accident?.wreck;
  if(!w)return;
  if(w.parked||parkedById.has(w.id)){
   const p=parkedById.get(w.id)||g.streetParked.find(n=>n.id===w.id);
   if(!p){delete g.accident.wreck;return;}
   g.accident.wreck={...streetWreck(p),id:p.id,kind:p.kind,model:g.parkedOverrides[p.id]?.model||p.model,color:g.parkedOverrides[p.id]?.color||p.color,x:p.x,y:p.y,a:p.a,damage:cleanDamage(w.damage),parked:true,loaded:!!w.loaded};
   const motion=g.accident.wreck.damage?.motion;
   if(motion&&!p.street)Object.assign(g.accident.wreck,{x:p.x+motion.x,y:p.y+motion.y,a:ang(p.a+motion.a)});
   if(w.loaded&&!g.removedParked.includes(p.id))g.removedParked.push(p.id);
  }else if(typeof w.id!=="string"||!["car","pirate","bus","cycle","emergency","tow","freight","garbage","learner","farm"].includes(w.kind)||![w.x,w.y,w.a].every(Number.isFinite)||w.x<0||w.x>SIZE||w.y<0||w.y>SIZE){delete g.accident.wreck;}
 }
 // Test the articulated footprint seen by the player, including trailers
 // abandoned at an angle. A nearby wreck must not hide the car behind it.
 function trafficBody(n,p,a){
  const body={x:p.x,y:p.y,a,length:actorLength(n),width:actorWidth(n)};
  const v=n.serviceType==="freight"?vehicle(truckIndex):n.street||n.learner!==undefined?vehicle(n.trainingIndex):null;
  if(v?.trailer)body.bodies=combinationBodies(body,v,n.trailerState);
  return body;
 }
 function parkedCollision(g,bodyPose=g){
  return parkedNear(bodyPose.x,bodyPose.y,19,g).find(n=>{
   if(recoveryControls(g,n.id))return false;
   const b=trafficBody(n,n,n.a);
   return playerContact(bodyPose,b,b.a,b.length,b.width);
  })||null;
 }
 function direct(r,dir){return {r,dir,from:dir===1?r.A:r.B,to:dir===1?r.B:r.A,a:ang(r.a+(dir===1?0:Math.PI))};}
 function lane(r,dir,d,offset){const u=dir===1?d:r.len-d,o=offset===undefined?(r.ramp||r.feature.roundabout||r.feature.homeDrive?0:r.feature.siteAisle?1.8:r.width*.25):offset;return {x:r.A.x+r.dx*u-r.dy*o*dir,y:r.A.y+r.dy*u+r.dx*o*dir};}
 function rule(r,dir){const n=dir===1?r.B:r.A;if(rampControl(r,n)==="rampYield")return "yield";if(!n.type||r.station||r.motorway||r.expressway||r.ramp||r.feature.roundabout)return null;if(n.type==="roundabout")return "yield";if(n.type==="light"||n.type==="equal")return n.type;if(n.priorityRoute)return (r.chain?.key||r.name)===n.priorityRoute?null:n.type;if(Math.abs(r.dy)>.7)return n.type;return null;}
 function addSign(r,dir,d,code,value){const p=lane(r,dir,clamp(d,0,r.len),r.width/2+1.7);signs.push({...p,code,value,r,dir,heading:direct(r,dir).a,distance:clamp(d,0,r.len)});}
 function sideStreetYield(r,dir,n){
  let road=r,direction=dir,after=0;
  while(road.len+after<12){
   const from=direct(road,direction).from;if(from.edges.length!==2)break;
   const previous=from.edges.find(e=>e!==road&&e.name===r.name);if(!previous)break;
   after+=road.len;road=previous;direction=road.B===from?1:-1;
  }
  addSign(road,direction,road.len+after-12,"A-7",n.id);
  signs.at(-1).junctionAhead=after;
 }
 function oneWayMouthSign(r,dir,code){
  let entry=direct(r,dir),d=9;
  while(d>entry.r.len&&entry.to.edges.length===2){
   const next=entry.to.edges.find(e=>e!==entry.r&&e.name===r.name&&e.feature.localOneWay);
   if(!next)break;
   d-=entry.r.len;entry=direct(next,next.A===entry.to?1:-1);
  }
  addSign(entry.r,entry.dir,d,code);
 }
 for(const r of roads)for(const dir of r.oneway?[1]:[1,-1]){
  const n=direct(r,dir),pr=n.from.edges.filter(x=>x!==r),q=rule(r,dir),fromTown=townAt(n.from.x,n.from.y),toTown=townAt(n.to.x,n.to.y);
  if(q==="yield"&&n.to.staggeredPriority)sideStreetYield(r,dir,n.to);
  else if(q==="stop"||q==="yield"||q==="light")addSign(r,dir,r.len-8,q==="stop"?"B-20":q==="yield"?"A-7":"S-1",n.to.id);
  if(q==="equal"&&r.len>35)addSign(r,dir,r.len-27,"A-5",n.to.id);
    if(n.to.type&&(n.to.type==="stop"||n.to.type==="yield")&&q===null&&!r.motorway&&!r.expressway&&!r.ramp&&!r.station&&r.len>30){addSign(r,dir,Math.min(18,r.len-10),"D-1");if(!r.urban&&r.len>350)addSign(r,dir,r.len-180,"A-6a");}
  if(q==="equal"&&Math.abs(r.dx)>.7&&pr.some(x=>Math.abs(x.dx)>.7&&(direct(x,x.B===n.from?1:-1).from.type==="stop"||direct(x,x.B===n.from?1:-1).from.type==="yield")))addSign(r,dir,r.len-15,"D-2");
  if(n.to.type==="roundabout"&&!r.feature.roundabout&&r.len>8){addSign(r,dir,r.len-9,"C-12");if(r.len>65)addSign(r,dir,r.len-45,"A-8");}
  if(r.feature.deadend&&pr.some(x=>!x.feature.deadend))addSign(r,dir,4,"D-4a");
  if(r.feature.parking&&!r.feature.turnaround&&pr.some(x=>!x.feature.parking))addSign(r,dir,5,"D-18");
  if(r.feature.works&&pr.some(x=>!x.feature.works)){addSign(r,dir,5,"B-1");for(const approach of pr.filter(x=>x.len>40&&!x.feature.works)){const ad=approach.B===n.from?1:-1;addSign(approach,ad,approach.len-25,"A-14");}}
  if(!r.station&&!r.motorway&&!r.expressway&&!r.ramp&&!r.feature.parking&&!r.feature.closed){
   const incoming=pr.flatMap(e=>e.B===n.from?[direct(e,1)]:!e.oneway?[direct(e,-1)]:[]).filter(e=>!e.r.station&&!e.r.ramp&&!e.r.feature.parking&&!e.r.feature.closed&&Math.abs(ang(n.a-e.a))<.75).sort((a,b)=>Number(b.r.chain?.key===r.chain?.key)-Number(a.r.chain?.key===r.chain?.key)||Math.abs(ang(n.a-a.a))-Math.abs(ang(n.a-b.a)))[0];
   const here=townAt((r.A.x+r.B.x)/2,(r.A.y+r.B.y)/2),there=incoming?townAt((incoming.r.A.x+incoming.r.B.x)/2,(incoming.r.A.y+incoming.r.B.y)/2):null;
   if(incoming&&incoming.r.urban!==r.urban){
    const t=r.urban?here:there;if(t){addSign(r,dir,Math.min(5,r.len*.15),r.urban?"D-42":"D-43");addSign(r,dir,Math.min(11,r.len*.35),r.urban?"E-17a":"E-18a",t.name);}
   }else if(r.feature.village!==undefined&&r.name.startsWith("Dojazd")&&dir===1&&r.urban&&!townAt(n.from.x,n.from.y)&&here){addSign(r,dir,25,"E-17a",here.name);addSign(r,dir,32,"D-42");}
  }
  if(r.tag.maxspeed&&!r.station&&pr.some(x=>x.tag.maxspeed!==r.tag.maxspeed)){
   let entry=n,d=14;
   while(d>entry.r.len&&entry.to.edges.length===2){
    const next=entry.to.edges.find(e=>e!==entry.r&&e.name===r.name&&e.tag.maxspeed===r.tag.maxspeed);
    if(!next||next.oneway&&next.A!==entry.to)break;
    d-=entry.r.len;entry=direct(next,next.A===entry.to?1:-1);
   }
   addSign(entry.r,entry.dir,d,"B-33",r.tag.maxspeed);
  }
  if(r.tag.hgv==="no"&&pr.some(x=>x.tag.hgv!=="no"))addSign(r,dir,20,"B-5");
  if(r.ramp&&["Wjazd A1","Wjazd A2"].includes(r.name)&&pr.some(x=>!x.ramp&&!x.motorway))addSign(r,dir,7,"D-9");
  if(r.ramp&&["Zjazd A1","Zjazd A2"].includes(r.name)&&pr.some(x=>x.motorway))addSign(r,dir,7,"D-10");
  if(r.feature.expressRamp&&["Wjazd S7","Wjazd S8"].includes(r.name)&&pr.some(x=>!x.ramp&&!x.expressway))addSign(r,dir,7,"D-7");
  if(r.feature.expressRamp&&["Zjazd S7","Zjazd S8"].includes(r.name)&&pr.some(x=>x.expressway))addSign(r,dir,7,"D-8");
  if(r.station&&pr.some(x=>!x.station))addSign(r,dir,4,"D-23");
  if(r.feature.localOneWay&&pr.some(x=>!x.feature.localOneWay))oneWayMouthSign(r,dir,"D-3");
  for(const [key,code] of [["maxheight","B-16"],["maxweight","B-18"],["maxwidth","B-15"]])if(r.tag[key]&&pr.some(x=>x.tag[key]!==r.tag[key]))addSign(r,dir,6,code,r.tag[key]);
 }
 for(const r of roads.filter(r=>r.feature.localOneWay&&r.B.edges.some(x=>!x.feature.localOneWay)))oneWayMouthSign(r,-1,"B-2");
 function addCross(r,d,school=false){
  const p=lane(r,1,d,0);crossings.push({id:crossings.length,r,d,...p,phase:(r.id%7)*2,school});
  for(const dir of [1,-1]){const ahead=dir===1?d:r.len-d;addSign(r,dir,ahead-4,"D-6");if(school)addSign(r,dir,ahead-18,"A-17");}
 }
 for(const r of roads.filter(r=>r.urban&&!r.station&&!r.oneway&&r.len>70&&(r.id%3===0||r.feature.school)))addCross(r,r.len*.55,!!r.feature.school);
 for(const r of roads.filter(r=>r.feature.bump&&r.len>30&&r.A.edges.some(x=>!x.feature.bump))){
  const d=r.len*.55,p=lane(r,1,d,0);hazards.push({id:hazards.length,type:"bump",r,d,...p});addSign(r,1,d-20,"A-11a");addSign(r,-1,r.len-d-20,"A-11a");
 }
 // Distinct animal encounters on existing roads; preserve original hazard IDs.
 const animalKinds=["deer","moose","boar","roe"];
 const animalSpeed={deer:6,moose:4.3,boar:3.1,roe:5.5,cow:1.1,sheep:1.6,cat:4.2,dog:3.4,fox:3.4,hare:3.2,wolf:3.1,badger:1.4,horse:2.5,goat:1.5,chicken:1.2};
 function animalSite(r,d,species,domestic=false){
  const id=hazards.length,p=lane(r,1,d,0),code=domestic?"A-18a":"A-18b";
  hazards.push({id,type:"wildlife",r,d,...p,species,domestic,phase:(r.id*17+id*11)%97,period:83+id%5*13});
  for(const dir of [1,-1]){
   const at=dir===1?d:r.len-d,range=warningRange(r,dir,code),ahead=range.min>=150?200:55;
   if(at>=ahead+2)addSign(r,dir,at-ahead,code,{hazard:id});
  }
 }
 const wildNames=new Set(),wildRoads=[];
 for(const r of roads.filter(r=>r.feature.wildlife&&r.len>500)){
  if(wildNames.has(r.name))continue;
  wildNames.add(r.name);wildRoads.push(r);animalSite(r,r.len*.5,animalKinds[(wildRoads.length-1)%4]);
 }
 for(const [i,r] of wildRoads.entries())if(r.len>1300)animalSite(r,r.len*.78,animalKinds[(i+1)%4]);
 for(const r of roads.filter(r=>r.feature.wildlife&&r.len>1000)){
  const at=[.25,.5,.75].map(f=>r.len*f).find(u=>[-38,38].every(o=>{const p=lane(r,1,u,o);return landAt(p.x,p.y)==="forest";})&&!hazards.some(h=>h.r===r&&Math.abs(h.d-u)<300));
  if(at!==undefined)animalSite(r,at,r.id%2?"moose":"deer");
 }
 for(const v of villages){
  const r=roads.find(r=>r.feature.village===v.id&&!r.oneway&&r.name.startsWith("Dojazd")&&r.len>=120);
  if(r)animalSite(r,r.len*.5,v.id%2?"sheep":"cow",true);
 }
 // Long regional roads also need real, spaced-out training situations.
 // A-11: transverse unevenness, not an invented speed limit. A-18b: real
 // woodland crossing sites, not warning signs sprinkled on empty roads.
 const ruralScenarios=[];
 for(const r of roads.filter(r=>!r.urban&&!r.oneway&&!r.station&&!r.ramp&&!r.feature.parking&&!r.feature.closed&&!r.feature.coast&&!r.feature.bypass&&!r.feature.wildlife&&(r.len>=3500||r.len>=900&&r.id%2===0))){
  const count=Math.ceil(r.len/3400);
  for(let i=0;i<count;i++){
   const center=(i+.5)*r.len/count;
   let d=null;
   for(const shift of [0,150,-150,300,-300,450,-450]){
    const u=center+shift;if(u<350||u>r.len-350)continue;
    if(r.waterCrossings?.some(b=>u>b.start-180&&u<b.end+180))continue;
    if(hazards.some(h=>h.r===r&&Math.abs(h.d-u)<550))continue;
    if(![-60,0,60].every(o=>{const p=lane(r,1,u,o);return ["forest","meadow","field"].includes(landAt(p.x,p.y));}))continue;
    d=u;break;
   }
   if(d===null)continue;
   const p=lane(r,1,d,0),wild=(i+r.id)%3===0&&[-105,105].every(offset=>{const bank=lane(r,1,d,offset);return ["field","meadow","forest"].includes(landAt(bank.x,bank.y));});
   if(wild){
    // Irregular woodland patches reach the actual visible verge, not the sea.
    for(const side of [-1,1]){
     const q=lane(r,1,d,side*105),rx=Math.abs(r.dx)>.6?270:145,ry=Math.abs(r.dy)>.6?270:145;
     if(["field","meadow","forest"].includes(landAt(q.x,q.y)))addGrove({x:q.x,y:q.y,rx,ry});
    }
    animalSite(r,d,animalKinds[(r.id+i)%animalKinds.length]);ruralScenarios.push(hazards.at(-1));
   }else{
    const id=hazards.length,h={id,type:"rough",r,d,...p,length:18+(r.id%3)*4};hazards.push(h);ruralScenarios.push(h);
    for(const dir of [1,-1]){const at=dir===1?d:r.len-d,range=warningRange(r,dir,"A-11"),ahead=range.min>=150?210:60;addSign(r,dir,at-ahead,"A-11",{hazard:id});}
   }
  }
 }
 // Public transport infrastructure is part of the same authored world.
 const busRoutes=[],busStops=[],tramLines=[],tramCrossings=[],busStopKeys=new Map();
 function connectRoundaboutLegs(legs){
  const joined=[];
  for(let i=0;i<legs.length;i++){
   const leg=legs[i],target=direct(roads[legs[(i+1)%legs.length].road],legs[(i+1)%legs.length].dir).from;
   joined.push(leg);let at=direct(roads[leg.road],leg.dir).to;
   if(at!==target&&at.type!=="roundabout"&&Math.hypot(at.x-target.x,at.y-target.y)<170){
    // A scheduled line may formerly have turned at the common corner. Follow
    // the new short stretch of through street between the two stop lines.
    const queue=[{n:at,path:[],d:0}],visited=new Set([at]);
    for(let j=0;j<queue.length;j++){
     const walk=queue[j];if(walk.n===target){joined.push(...walk.path);at=target;break;}
     for(const r of walk.n.edges){
      if(!publicArm(r)||r.oneway&&r.A!==walk.n||walk.d+r.len>240)continue;
      const dir=r.A===walk.n?1:-1,to=direct(r,dir).to;if(visited.has(to))continue;
      visited.add(to);queue.push({n:to,path:[...walk.path,{road:r.id,dir}],d:walk.d+r.len});
     }
    }
   }
   const seen=new Set();
   while(at!==target&&!seen.has(at)){
    seen.add(at);const next=at.edges.find(r=>r.feature.roundabout&&r.A===at);if(!next)break;
    joined.push({road:next.id,dir:1});at=next.B;
   }
  }
  return joined;
 }
 function addBusRoute(legs,name,town=null,village=null){
  legs=legs.flatMap(l=>{
   const pieces=junctionChanges.get(l.road)?.pieces;if(!pieces)return [l];
   return (l.dir===1?pieces:[...pieces].reverse()).map(p=>({road:p.r.id,dir:l.dir}));
  });
  legs=connectRoundaboutLegs(legs);
  if(!legs.length||!legs.every((p,i)=>direct(roads[p.road],p.dir).to===direct(roads[legs[(i+1)%legs.length].road],legs[(i+1)%legs.length].dir).from))return null;
  const coords=legs.flatMap(p=>{const r=roads[p.road];return [r.A,r.B];}),route={id:busRoutes.length,town,village,name,legs:legs.map(p=>({...p})),total:legs.reduce((n,p)=>n+roads[p.road].len,0),phase:town!==null&&name===String(town+1)+"A"?town*97:town!==null&&name===String(town+1)+"B"?town*97+180:(town??village??0)*97+busRoutes.length*41,left:Math.min(...coords.map(p=>p.x)),right:Math.max(...coords.map(p=>p.x)),top:Math.min(...coords.map(p=>p.y)),bottom:Math.max(...coords.map(p=>p.y))};
  busRoutes.push(route);
  for(const p of route.legs){
   const r=roads[p.road],change=junctionChanges.get(r.junctionParent??r.id),old=change?.old||r;
   if(old.len<70||r.motorway||r.expressway||r.ramp||r.feature.bypass||r.feature.roundabout||!r.urban&&r.feature.village===undefined)continue;
   let d=old.len*.5;
   for(const t of towns){if(Math.abs(old.dy)>.001||Math.abs(old.A.y-t.y)>650)continue;const at=(t.x+80-old.A.x)/old.dx,dd=p.dir===1?at:old.len-at;if(Math.abs(dd-d)<23)d=clamp(d+(dd<d?30:-30),24,old.len-24);}
   if(change){
    const u=p.dir===1?d:old.len-d;
    const part=change.pieces.filter(p=>p.r.len>=36).sort((a,b)=>Math.abs(clamp(u,a.start,a.end)-u)-Math.abs(clamp(u,b.start,b.end)-u))[0];
    if(part?.r!==r)continue;
    const at=clamp((u-part.start)/(part.end-part.start)*r.len,16,r.len-16);d=p.dir===1?at:r.len-at;
   }
   if(r.waterCrossings?.some(b=>{const u=p.dir===1?d:r.len-d;return u>b.start-20&&u<b.end+20;}))continue;
   const key=r.id+":"+p.dir+":"+Math.round(d);let stop=busStopKeys.get(key);
   if(!stop){const xy=lane(r,p.dir,d,r.width/2+1.35);stop={id:busStops.length,road:r.id,dir:p.dir,d,...xy,routes:[],name:r.name+" · "+(town!==null?towns[town].name:villages[village]?.name||"Regionalny")};busStops.push(stop);busStopKeys.set(key,stop);addSign(r,p.dir,d,"D-15");}
   stop.routes.push(route.id);p.stop=stop.id;
  }
  return route;
 }
 const survey=[...roads.slice(0,surveyRoadCount).filter(r=>!r.feature.urbanCurve).map(r=>({old:previousJunctionRoad(r),pieces:[{r}]})),...urbanSplits.values()];
 const close=(a,b)=>Math.abs(a-b)<.03;
 for(const t of towns){
  const x0=t.x-400,x1=t.x+400,y0=t.y-400,y1=t.y+400;
  function routeSide(axis,value,min,max,forward){
   const k=axis==="x"?"y":"x";
   const list=survey.filter(({old:r})=>!r.oneway&&!r.station&&!r.feature.closed&&!r.feature.parking&&close(r.A[axis],value)&&close(r.B[axis],value)&&Math.min(r.A[k],r.B[k])>=min-.03&&Math.max(r.A[k],r.B[k])<=max+.03);
   list.sort((a,b)=>(forward?1:-1)*(Math.min(a.old.A[k],a.old.B[k])-Math.min(b.old.A[k],b.old.B[k])));
   return list.flatMap(({old,pieces})=>{const dir=(old.B[k]>old.A[k])===forward?1:-1;return (dir===1?pieces:pieces.slice().reverse()).map(p=>({road:p.r.id,dir}));});
  }
  for(const [i,xx,yy] of [[0,400,400],[1,800,600]]){
   const a=t.x-xx,b=t.x+xx,c=t.y-yy,d=t.y+yy;
   const loop=[...routeSide("y",c,a,b,true),...routeSide("x",b,c,d,true),...routeSide("y",d,a,b,false),...routeSide("x",a,c,d,false)];
   for(const reverse of [false,true])addBusRoute(reverse?[...loop].reverse().map(p=>({road:p.road,dir:-p.dir})):loop,String(t.id+1)+(i?"O":"")+(reverse?"B":"A"),t.id);
  }
  const line={id:tramLines.length,name:String(t.id+1),town:t.id,x:t.x+80,y0:t.top-70,y1:t.bottom+70,stops:[t.top-70,t.top+100,t.y-100,t.y+100,t.bottom-100,t.bottom+70],phase:t.id*71,legs:[],cycle:0};
  const ys=[...line.stops,...line.stops.slice(0,-1).reverse()];
  for(let i=1;i<ys.length;i++){const from=ys[i-1],to=ys[i],dist=Math.abs(to-from),dir=Math.sign(to-from),v=Math.min(10,Math.sqrt(dist*.9)),ramp=v/.9,run=2*ramp+Math.max(0,(dist-v*v/.9)/v),dwell=i===ys.length-1||i===line.stops.length-1?18:10;line.legs.push({from,to,dist,dir,v,ramp,run,dwell});line.cycle+=run+dwell;}
  tramLines.push(line);
  for(const r of roads.filter(r=>Math.abs(r.dy)<.001&&!r.oneway&&!r.station&&r.A.y>=t.top-.03&&r.A.y<=t.bottom+.03&&Math.min(r.A.x,r.B.x)<line.x-12&&Math.max(r.A.x,r.B.x)>line.x+12)){
   const u=(line.x-r.A.x)/r.dx;
   tramCrossings.push({id:tramCrossings.length,line:line.id,road:r.id,x:line.x,y:r.A.y,u});
   for(const dir of [1,-1])addSign(r,dir,(dir===1?u:r.len-u)-28,"A-21");
  }
  for(const y of line.stops.slice(1,-1)){
   const nearest=roadsNear(line.x,y,120).filter(r=>r.urban&&!r.station).sort((a,b)=>projection(a,line.x,y).dist-projection(b,line.x,y).dist)[0];
   if(nearest)for(const dir of [1,-1])signs.push({x:line.x-dir*6.8,y,code:"D-17",r:nearest,dir,distance:0,heading:dir*Math.PI/2,visualOnly:true,tramLine:line.id});
  }
 }
 // Local rural loops plus scheduled return routes between each village and its city.
 function roadChain(points,filter=()=>true){
  const oldRoads=roads.slice(0,surveyRoadCount).filter(filter).map(previousJunctionRoad);
  const out=[];for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],r=oldRoads.find(r=>((Math.hypot(r.A.x-a[0],r.A.y-a[1])<.02&&Math.hypot(r.B.x-b[0],r.B.y-b[1])<.02)||(Math.hypot(r.B.x-a[0],r.B.y-a[1])<.02&&Math.hypot(r.A.x-b[0],r.A.y-b[1])<.02)));
   if(!r)return [];out.push({road:r.id,dir:Math.hypot(r.A.x-a[0],r.A.y-a[1])<.02?1:-1});
  }return out;
 }
 for(const v of villages){
  const loop=roadChain(v.loop,r=>r.feature.village===v.id);if(!loop.length)continue;
  addBusRoute(loop,"W"+(v.id+1),null,v.id);
  const access=roadChain([v.anchor,v.loop[0]],r=>r.feature.village===v.id),t=towns[v.town],x=v.anchor[0],min=townSurvey[t.id].y+400,max=v.anchor[1];
  const spine=[];
  for(const r of surveyed){
   const split=regionalSplits.get(r.id),original=split?.old||previousJunctionRoad(r);
   if(original.oneway||original.feature.closed||Math.abs(original.A.x-x)>.02||Math.abs(original.B.x-x)>.02||Math.min(original.A.y,original.B.y)<min-.02||Math.max(original.A.y,original.B.y)>max+.02)continue;
   const dir=original.B.y>original.A.y?1:-1;
   for(const p of split?.pieces||[{r,start:0,end:original.len}])spine.push({road:p.r.id,dir,order:original.A.y+original.dy*(dir===1?p.start:p.end)});
  }
  spine.sort((a,b)=>a.order-b.order);
  const trunk=[...spine,...access];if(!trunk.length)continue;
  const city=busRoutes.find(r=>r.town===v.town&&r.name===String(v.town+1)+"A");
  const anchor=direct(roads[trunk[0].road],trunk[0].dir).from,idx=city?.legs.findIndex(p=>direct(roads[p.road],p.dir).from===anchor)??-1;
  const cityLoop=idx>=0?[...city.legs.slice(idx),...city.legs.slice(0,idx)]:[];
  addBusRoute([...trunk,...loop,...[...trunk].reverse().map(p=>({road:p.road,dir:-p.dir})),...cityLoop],"R"+(v.id+1),v.town,v.id);
 }
 const tramByRoad=new Map();for(const c of tramCrossings){if(!tramByRoad.has(c.road))tramByRoad.set(c.road,[]);tramByRoad.get(c.road).push(c);}
 const crossingsOnRoad=r=>tramByRoad.get(r.id)||[];
 // One geometry for the bay, platform and shelter, in the stop's own travel frame.
 function busStopGeometry(stop){
  const r=roads[stop.road],a=direct(r,stop.dir).a;
  const point=(forward,lateral)=>lane(r,stop.dir,stop.d+forward,lateral);
  const bay=point(0,r.width/2+1.35),shelter=point(0,r.width/2+3.7);
  return {heading:a,bay,from:point(-11,r.width/2+1.35),to:point(11,r.width/2+1.35),shelter,
   local:(u,v)=>orientedPoint(shelter.x,shelter.y,a,u,v)};
 }
 const busStopCells=new Map();for(const s of busStops)indexItem(busStopCells,s,[Math.floor(s.x/CELL)+":"+Math.floor(s.y/CELL)]);
 const busStopsNear=(x,y,d=180)=>around(busStopCells,x,y,d).filter(s=>Math.abs(s.x-x)<d&&Math.abs(s.y-y)<d);
 const mod=(x,n)=>((x%n)+n)%n;
 function tramAt(line,t,offset=0){
  let p=mod(t+line.phase+offset,line.cycle);
  for(const leg of line.legs){
   if(p<leg.run+leg.dwell){let d=leg.dist,speed=0;
    if(p<leg.run){const q=leg.run-p;if(p<leg.ramp){d=.45*p*p;speed=.9*p;}else if(q<leg.ramp){d=leg.dist-.45*q*q;speed=.9*q;}else{d=.45*leg.ramp*leg.ramp+leg.v*(p-leg.ramp);speed=leg.v;}}
    return {id:"tram-"+line.id+"-"+offset,kind:"tram",model:TRAM_PROFILE.id,trackOnly:true,length:TRAM_PROFILE.length,width:TRAM_PROFILE.width,height:TRAM_PROFILE.height,color:TRAM_PROFILE.color,line:line.id,name:line.name,x:line.x-2.2*leg.dir,y:leg.from+leg.dir*d,a:leg.dir===1?Math.PI/2:-Math.PI/2,v:speed,stopped:p>=leg.run,dir:leg.dir};
   }p-=leg.run+leg.dwell;
  }
 }
 function tramsNear(g,d=200){return tramLines.filter(l=>Math.abs(g.x-l.x)<d+15&&g.y>l.y0-d&&g.y<l.y1+d).flatMap(l=>[tramAt(l,g.worldT??g.t,0),tramAt(l,g.worldT??g.t,l.cycle/2)]).filter(p=>p&&Math.hypot(p.x-g.x,p.y-g.y)<d+20);}
 function railNear(g,d=140){return tramLines.filter(l=>Math.abs(g.x-l.x)<d+15&&g.y>l.y0-d&&g.y<l.y1+d);}
 function railCorridor(x,y){return tramLines.some(l=>Math.abs(x-l.x)<10&&y>=l.y0-8&&y<=l.y1+8);}
 // Separate footways and cycle tracks use the same metre coordinates as the actors.
 // PoRD art. 11 and 33: footway first, otherwise left shoulder; designated cycle track.
 // Pedestrianised centre blocks break the repeated four-way traffic grid.
 // Keep every frontage reachable around the block and leave bus/tram routes open.
 const pedestrianStreets=[],transitRoads=new Set(busRoutes.flatMap(b=>b.legs.map(l=>l.road)));
 const propertyEntrances=new Set(homeAccesses.map(h=>h.road));
 for(const t of towns){
  const eligible=roads.filter(r=>r.urban&&r.name.startsWith("ul. ")&&!r.oneway&&!r.feature.parking&&!r.feature.closed&&!r.feature.settlement&&!r.feature.school&&!r.feature.bump&&!r.feature.bridge&&!r.feature.narrow&&!r.feature.underpass&&r.len>=70&&r.len<=200&&Math.abs((r.A.x+r.B.x)/2-t.x)<850&&Math.abs((r.A.y+r.B.y)/2-t.y)<500&&!transitRoads.has(r.id)&&!crossings.some(c=>c.r===r)&&!tramCrossings.some(c=>c.road===r.id));
  for(let i=0;i<Math.min(1+t.id%3,eligible.length);i++){
   const first=(t.id*7+i*11)%eligible.length;
   let r=eligible[first];if(r.feature.pedestrian)continue;
   if(propertyEntrances.has(r.id)){
    r=eligible.slice(first+1).concat(eligible.slice(0,first)).find(alt=>!propertyEntrances.has(alt.id)&&!alt.feature.pedestrian);
    if(!r)continue;
   }
   r.feature={...r.feature,closed:true,pedestrian:true};r.tag={...r.tag,access:"no",highway:"pedestrian"};pedestrianStreets.push(r);
   for(const dir of [1,-1])addSign(r,dir,Math.min(5,r.len*.1),"B-1");
  }
 }
 const roadsideBusRoads=new Set(busStops.map(s=>s.road)),urbanStreamParents=new Map();
 for(const split of urbanSplits.values()){
  for(const p of split.pieces)urbanStreamParents.set(p.r.id,split);
  if(split.pieces.some(p=>roadsideBusRoads.has(p.r.id)))for(const p of split.pieces)roadsideBusRoads.add(p.r.id);
 }
 const roadsideProfiles=new Map();
 for(const r of roads){
  if(r.motorway||r.expressway||r.ramp||r.feature.roundabout||r.station||r.feature.closed||r.feature.parking||r.feature.siteAisle||r.feature.narrow||r.feature.bridge||r.feature.underpass||r.waterCrossings?.length||r.len<2)continue;
  const village=r.feature.village!==undefined||!!villageAt((r.A.x+r.B.x)/2,(r.A.y+r.B.y)/2);
  if(!r.urban&&!village)continue;
  const trim=n=>n.edges.length===2&&r.feature.urbanCurve?0:Math.max(5,...n.edges.map(x=>x.width/2+1));
  const start=trim(r.A),end=r.len-trim(r.B);
  if(end-start<9)continue;
  // A shelter extends 4.75 m from the road edge. Leave 0.4 m or more beyond it.
  const setback=!village&&roadsideBusRoads.has(r.id)?5:0;
  roadsideProfiles.set(r.id,{start,end,village,sidewalk:!village,walkOffset:r.width/2+(village?.75:1.25+setback),walkWidth:village?1.5:2.2,cycle:false,cycleOffset:r.width/2+3.95+setback,cycleWidth:2.6});
 }
 const villageMouths=new Set();
 for(const v of villages){
  const access=roads.find(r=>r.name.startsWith("Dojazd")&&r.feature.village===v.id&&[r.A,r.B].some(n=>n.edges.some(other=>publicArm(other)&&other.feature.village!==v.id)));
  const join=access&&[access.A,access.B].find(n=>n.edges.some(other=>publicArm(other)&&other.feature.village!==v.id));
  if(join){v.anchor=[join.x,join.y];villageMouths.add(join);}
 }
 // Walk the through street for 320 m in either direction of the present
 // village entrance. Geometry subdivisions do not terminate the shoulder.
 const villageShoulders=new Map();
 for(const mouth of villageMouths)for(const first of mouth.edges.filter(r=>r.feature.village===undefined&&publicArm(r))){
  let r=first,from=mouth,left=320;
  const visited=new Set();
  while(r&&left>10&&!visited.has(r)){
   visited.add(r);
   const to=r.A===from?r.B:r.A,dir=r.A===from?1:-1,d=Math.min(left,r.len);
   const trim=n=>n.edges.length===2?0:Math.max(7,...n.edges.map(x=>x.width/2+1));
   const start=dir===1?trim(from):Math.max(r.len-d,trim(to)),end=dir===1?Math.min(d,r.len-trim(to)):r.len-trim(from);
   if(!villageShoulders.has(r))villageShoulders.set(r,[]);villageShoulders.get(r).push({start,end});
   left-=r.len;const bearing=bearingAt(r,from),next=to.edges.find(o=>o!==r&&o.name===r.name&&gap(bearingAt(o,to),bearing)<.65);from=to;r=next;
  }
 }
 for(const [r,ranges] of villageShoulders){
  if(roadsideProfiles.has(r.id)||r.urban||r.motorway||r.expressway||r.ramp||r.oneway||r.station||r.feature.closed||r.feature.parking||r.feature.roundabout||r.feature.narrow||r.feature.bridge||r.feature.underpass||r.width<6)continue;
  const safe=ranges.filter(f=>f.end-f.start>=8&&!r.waterCrossings?.some(b=>b.start<f.end+5&&b.end>f.start-5));
  if(!safe.length)continue;
  if(safe.length===2&&safe[0].end>=safe[1].start)safe.splice(0,2,{start:safe[0].start,end:safe[1].end});
  roadsideProfiles.set(r.id,{...safe[0],ranges:safe,village:true,villageApproach:true,sidewalk:false,walkOffset:r.width/2+.75,walkWidth:1.5,cycle:false});
 }
 // The east footway of Sportowa has no side road to cross. One approach
 // has a wider bus-stop setback, so taper the pavement across the T.
 const owidzWalkEnds=craftJunction.edges.filter(r=>r.name==="ul. Sportowa").map(r=>{
  const f=roadsideProfiles.get(r.id),dir=r.dy>0?-1:1;
  return lane(r,1,r.A===craftJunction?f.start:f.end,dir*f.walkOffset);
 }).sort((a,b)=>a.y-b.y);
 const owidzFootway=[owidzWalkEnds[0],{x:owidzWalkEnds[0].x,y:owidzWalkEnds[0].y+1.4},
  {x:owidzWalkEnds[1].x,y:owidzWalkEnds[1].y-1.4},owidzWalkEnds[1]];
 function roadsideProfile(r){return roadsideProfiles.get(r.id)||null;}
 function roadsideRanges(r){const f=roadsideProfile(r);return f?(f.ranges||[f]):[];}
 const roadsideClipCache=new Map();
 function roadsideClearRanges(r,offset,width,start,end){
  const key=[r.id,offset,width,start,end].join(":");
  if(roadsideClipCache.has(key))return roadsideClipCache.get(key);
  const cuts=[],mid=lane(r,1,(start+end)/2,offset),half=width/2;
  for(const o of [...roadsNear(mid.x,mid.y,(end-start)/2+Math.abs(offset)+width+20),...homeAccessNear(mid.x,mid.y,(end-start)/2+Math.abs(offset)+width+20).flatMap(h=>h.segments)]){
   if(o===r)continue;
   const p=lane(r,1,0,offset),dx=p.x-o.A.x,dy=p.y-o.A.y;
   const a=r.dx*o.dx+r.dy*o.dy,b=-r.dx*o.dy+r.dy*o.dx;
   // The entire strip, including its outer edge, must clear the other road.
   let lo=start,hi=end;
   function clip(v,s,min,max){if(Math.abs(s)<1e-9)return v>=min&&v<=max;let x=(min-v)/s,y=(max-v)/s;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);return hi>lo;}
   const longPad=Math.abs(b)*half+.25,sidePad=Math.abs(a)*half+.25;
   if(clip(dx*o.dx+dy*o.dy,a,-longPad,o.len+longPad)&&clip(-dx*o.dy+dy*o.dx,b,-o.width/2-sidePad,o.width/2+sidePad))cuts.push([lo,hi]);
  }
  cuts.sort((a,b)=>a[0]-b[0]);const clear=[];let at=start;
  for(const [lo,hi] of cuts){if(lo>at+.1)clear.push({start:at,end:lo});at=Math.max(at,hi);}
  if(end>at+.1)clear.push({start:at,end});roadsideClipCache.set(key,clear);return clear;
 }
 // A route follows a whole named street. Roads are split at junctions and bends,
 // so their IDs are unsuitable as either journey endpoints or rider identities.
 const cycleRoutes=[],cycleCells=new Map(),trackRoads=new Set();
 const cycleStreetNames=new Set(["ul. Ogrodowa","ul. Ratuszowa","ul. Kolejowa","ul. Lipowa"]);
 function cycleLink(from,to){
  // At a staggered junction the two arms meet different nodes on the cross street.
  // Follow that street's actual bends between the arms.
  const queue=[{node:from,legs:[],distance:0}],seen=new Set();
  while(queue.length){
   queue.sort((a,b)=>b.distance-a.distance);const state=queue.pop();
   if(state.node===to)return state.legs;
   if(seen.has(state.node))continue;seen.add(state.node);
   for(const r of state.node.edges){
    if(r.station||r.ramp||r.feature.parking||r.feature.closed||r.motorway)continue;
    const dir=r.A===state.node?1:-1,next=dir===1?r.B:r.A,distance=state.distance+r.len;
    if(r.oneway&&dir===-1)continue;
    if(distance<=185&&!seen.has(next))queue.push({node:next,distance,legs:[...state.legs,{r,dir}]});
   }
  }
  return null;
 }
 function cycleSegment(A,B,road){
  const len=Math.hypot(B.x-A.x,B.y-A.y);
  return {A,B,len,dx:(B.x-A.x)/len,dy:(B.y-A.y)/len,road};
 }
 function cycleCrossings(seg){
  const mid=lane(seg,1,seg.len/2,0),reach=seg.len/2+12,cuts=[];
  const intersect=(r,half)=>{
   const rx=seg.A.x-r.A.x,ry=seg.A.y-r.A.y;
   let lo=0,hi=seg.len;
   for(const [v,d,min,max] of [[rx*r.dx+ry*r.dy,seg.dx*r.dx+seg.dy*r.dy,0,r.len],[-rx*r.dy+ry*r.dx,-seg.dx*r.dy+seg.dy*r.dx,-half,half]]){
    if(Math.abs(d)<1e-8){if(v<min||v>max)return;continue;}
    const a=(min-v)/d,b=(max-v)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
   }
   if(hi>lo+.05)cuts.push({start:lo,end:hi});
  };
  for(const r of roadsNear(mid.x,mid.y,reach))if(!r.feature.pedestrian)intersect(r,r.width/2);
  for(const home of homeAccessNear(mid.x,mid.y,reach))for(const driveway of home.segments)intersect(driveway,homeAccessWidth(home,driveway,projection(driveway,mid.x,mid.y).u)/2);
  const merged=[];
  for(const cut of cuts.sort((a,b)=>a.start-b.start)){
   if(merged.length&&cut.start<=merged.at(-1).end+.1)merged.at(-1).end=Math.max(merged.at(-1).end,cut.end);
   else merged.push(cut);
  }
  return merged;
 }
 function cycleSegmentsNear(x,y,range){
  return around(cycleCells,x,y,range+3).filter(seg=>projection(seg,x,y).dist<range+3);
 }
 function buildCycleRoute(legs){
  if(!legs.length)return;
  const legsLength=legs.reduce((n,l)=>n+l.r.len,0);if(legsLength<250)return;
  const corners=[],points=[];
  for(const {r,dir} of legs){
   const a=direct(r,dir),offset=r.width/2+3.95+(roadsideBusRoads.has(r.id)?5:0);
   corners.push({from:a.from,to:a.to,dx:r.dx*dir,dy:r.dy*dir,offset,r});
  }
  for(const [i,c] of corners.entries()){
   const prev=corners[i-1],o=c.offset;
   if(!prev)points.push({...lane(c.r,legs[i].dir,Math.min(18,c.r.len*.4),o),road:c.r.id});
   else{
    // Shared offset vertex on a bend. The bisector keeps the ribbon and both
    // cycling directions joined, including at changes of setback near bus bays.
    const scale=(o+prev.offset)/2/Math.max(.22,1+prev.dx*c.dx+prev.dy*c.dy);
    points.push({x:c.from.x-(prev.dy+c.dy)*scale,y:c.from.y+(prev.dx+c.dx)*scale,road:c.r.id});
   }
   if(c.r.len>35){
    for(const d of [.35,.65].filter(d=>(i>0||d*c.r.len>18)&&(i<corners.length-1||(1-d)*c.r.len>18)))points.push({...lane(c.r,legs[i].dir,c.r.len*d,o),road:c.r.id});
   }
   if(i===corners.length-1)points.push({...lane(c.r,legs[i].dir,c.r.len-Math.min(18,c.r.len*.4),o),road:c.r.id});
  }
  // An offset line can fold back at very short inside corners. Remove the
  // fold before rounding corners so neither direction has to reverse there.
  for(let i=1;i<points.length-1;i++){
   const a=cycleSegment(points[i-1],points[i],0),b=cycleSegment(points[i],points[i+1],0);
   if(a.len<.05||b.len<.05||a.dx*b.dx+a.dy*b.dy<-.55){points.splice(i,1);i=Math.max(0,i-2);}
  }
  // Both termini have enough level space for the full cycle shelter outside
  // road junctions, driveways and the tram reservation.
  function trimTerminal(reverse){
   if(reverse)points.reverse();
   while(points.length>2){
    const a=points[0],b=points[1],seg=cycleSegment(a,b,a.road);
    let found=false;
    for(let u=0;u<seg.len;u+=1){
     const p=lane(seg,1,u,0);
     if(roadSurfaceClear(p,3.4)&&!railCorridor(p.x,p.y)&&propertySegmentClear(p,p,null,3.4)){
      points[0]={...p,road:a.road};found=true;break;
     }
    }
    if(found)break;points.shift();
   }
   if(reverse)points.reverse();
  }
  trimTerminal(false);trimTerminal(true);
  const smooth=[points[0]];
  for(let i=1;i<points.length-1;i++){
   const a=points[i-1],b=points[i],c=points[i+1],prev=cycleSegment(a,b,a.road),next=cycleSegment(b,c,b.road);
   const dot=prev.dx*next.dx+prev.dy*next.dy;
   if(dot>.998){smooth.push(b);continue;}
   const radius=Math.min(7,prev.len*.40,next.len*.40),start=lane(prev,1,prev.len-radius,0),end=lane(next,1,radius,0);
   for(let j=0;j<=6;j++){
    const t=j/6,k=1-t;
    smooth.push({x:k*k*start.x+2*t*k*b.x+t*t*end.x,y:k*k*start.y+2*t*k*b.y+t*t*end.y,road:t<.5?a.road:b.road});
   }
  }
  smooth.push(points.at(-1));
  const route={id:cycleRoutes.length,segments:[],length:0};
  for(let i=1;i<smooth.length;i++){
   const seg=cycleSegment(smooth[i-1],smooth[i],smooth[i-1].road);
   if(seg.len<.01)continue;
   seg.route=route.id;seg.start=route.length;seg.crossings=cycleCrossings(seg);
   route.segments.push(seg);route.length+=seg.len;
  }
  if(!route.segments.length)return;
  for(const [i,seg] of route.segments.entries()){
   const normal=s=>({x:-s.dy,y:s.dx});
   const join=(other)=>{if(!other)return normal(seg);const k=1/Math.max(.25,1+seg.dx*other.dx+seg.dy*other.dy);return {x:-(seg.dy+other.dy)*k,y:(seg.dx+other.dx)*k};};
   seg.leftA=join(route.segments[i-1]);seg.leftB=join(route.segments[i+1]);
   seg.terminalA=i===0;seg.terminalB=i===route.segments.length-1;
   indexItem(cycleCells,seg,boundsKeys(Math.min(seg.A.x,seg.B.x)-4,Math.min(seg.A.y,seg.B.y)-4,Math.max(seg.A.x,seg.B.x)+4,Math.max(seg.A.y,seg.B.y)+4,CELL));
   trackRoads.add(seg.road);
  }
  route.lanes={};
  for(const dir of [1,-1]){
   const arc=[0];
   for(const seg of route.segments){
    const a=cyclePoint(seg,0,dir*.62),b=cyclePoint(seg,seg.len,dir*.62);
    arc.push(arc.at(-1)+Math.hypot(a.x-b.x,a.y-b.y));
   }
   route.lanes[dir]=arc;
  }
  cycleRoutes.push(route);
  for(const [first,seg] of [[true,route.segments[0]],[false,route.segments.at(-1)]]){
   const r=roads[seg.road];
   for(const dir of [1,-1]){
    const d=first?Math.min(3,seg.len/2):seg.len-Math.min(3,seg.len/2),p=cyclePoint(seg,d,dir*1.95),u=projection(r,p.x,p.y).u;
    signs.push({...p,code:first===(dir===1)?"C-13":"C-13a",r,dir,distance:dir===1?u:r.len-u,heading:Math.atan2(seg.dy,seg.dx)+(dir===1?0:Math.PI),visualOnly:true,cycleTrack:true});
   }
  }
 }
 function cyclePoint(seg,d,lateral=0){
  const t=clamp(d/seg.len,0,1);
  return {x:seg.A.x+seg.dx*d+lateral*(seg.leftA.x*(1-t)+seg.leftB.x*t),y:seg.A.y+seg.dy*d+lateral*(seg.leftA.y*(1-t)+seg.leftB.y*t)};
 }
 const cycleStreets=new Map();
 for(const r of roads){
  if(!r.urban||(!cycleStreetNames.has(r.name)&&!r.name.startsWith("Droga Regionalna ")))continue;
  const town=towns.find(t=>Math.abs((r.A.x+r.B.x)/2-t.x)<1450&&Math.abs((r.A.y+r.B.y)/2-t.y)<900);if(!town)continue;
  const key=town.id+"/"+r.chain.key;
  if(!cycleStreets.has(key))cycleStreets.set(key,[]);
  cycleStreets.get(key).push(r);
 }
 for(const street of cycleStreets.values()){
  let legs=[];
  for(const r of street.sort((a,b)=>a.chain.start-b.chain.start)){
   const prev=legs.at(-1)?.r;
   if(prev&&prev.B!==r.A){
    const link=cycleLink(prev.B,r.A);
    if(link)legs.push(...link);else{buildCycleRoute(legs);legs=[];}
   }
   legs.push({r,dir:1});
  }
  buildCycleRoute(legs);
 }
 for(const [id,f] of roadsideProfiles)f.cycle=trackRoads.has(id);
 // Stable local identities follow continuous paths, including the end turns.
 // Village walkers cross only at the ends, where traffic can yield to them.
 const roadsideLoopCache=new Map();
 // Stable gait classes use the same identity hash as the civilian renderer.
 function pedestrianIdentity(id){let h=2166136261;for(const ch of String(id)){h=Math.imul(h^ch.charCodeAt(0),16777619);}return h>>>0;}
 function civilianWalkSpeed(id,base){const h=pedestrianIdentity(id)%100;return h<18?.76+(h%4)*.055:h<25?1.12+(h%3)*.1:base;}
 function roadsideStream(r,f,dir,t,kind,phase=0){
  if(kind==="pedestrian"){
   const speed=1.15+(r.id%3)*.1,start=f.start+.25,end=f.end-.25,length=end-start;if(length<.3)return null;
   const gap=Math.min(12*speed,length*.8),period=length+gap;
   const age=mod((t+phase)*speed+r.id*13+(dir<0?period*.5:0),period);
   if(age>length)return null;
   const along=dir===1?start+age:end-age,p=lane(r,1,along,-dir*roadsideProfile(r).walkOffset);
   return {...p,id:"pedestrian-"+r.id+"-"+dir,road:r.id,d:along,dir,kind:"pedestrian",a:direct(r,dir).a,v:speed,walkDistance:(t+phase)*speed,walking:true,crossing:false,entering:false,turning:false};
  }
  const group=urbanStreamParents.get(r.id),root=group?.old.id??r.id;
  const cityWalk=kind==="sidewalk",key=root+":"+(group?"street:":f.start+":"+f.end)+":"+kind+":"+(cityWalk?dir:0);
  let path=roadsideLoopCache.get(key);
  if(!path){
   const pieces=group?group.pieces.map(p=>p.r):[r];
   const first=pieces[0],last=pieces.at(-1),start=group?clamp(roadsideProfile(first)?.start??0,0,first.len-.2):f.start,end=group?clamp(roadsideProfile(last)?.end??last.len,.2,last.len):f.end;
   const centre=cityWalk?dir*f.walkOffset:0,side=kind==="pedestrian"?-1:1;
   const radius=cityWalk?.32:roadsideProfile(r).walkOffset;
   const inset=Math.min(3,Math.max(.5,(pieces.reduce((n,p)=>n+p.len,0)-start-(last.len-end))*.10));
   const points=[];
   function join(a,b,offset){const factor=offset/Math.max(.25,1+a.dx*b.dx+a.dy*b.dy);return {x:a.B.x-(a.dy+b.dy)*factor,y:a.B.y+(a.dx+b.dx)*factor};}
   for(const [i,road] of pieces.entries()){
    const lo=i===0?start+inset:0,hi=i===pieces.length-1?end-inset:road.len,steps=Math.max(1,Math.ceil((hi-lo)/8));
    if(i>0)Object.assign(points.at(-1),join(pieces[i-1],road,centre+side*radius),{turning:true});
    for(let j=i===0?0:1;j<=steps;j++){const d=lo+(hi-lo)*j/steps;points.push({...lane(road,1,d,centre+side*radius),road:road.id,dir:1,d,turning:i>0&&j===1});}
   }
   const atEnd=end-inset,atStart=start+inset,turnRadius=cityWalk?Math.min(inset,radius):inset;
   for(let i=1;i<=16;i++){const a=Math.PI/2-i*Math.PI/16,d=atEnd+turnRadius*Math.cos(a);points.push({...lane(last,1,d,centre+side*radius*Math.sin(a)),road:last.id,dir:1,d,turning:true});}
   const reversePieces=pieces.slice().reverse();
   for(const [i,road] of reversePieces.entries()){
    const hi=i===0?end-inset:road.len,lo=i===pieces.length-1?start+inset:0,steps=Math.max(1,Math.ceil((hi-lo)/8));
    if(i>0)Object.assign(points.at(-1),join(road,reversePieces[i-1],centre-side*radius),{turning:true});
    for(let j=1;j<=steps;j++){const d=hi+(lo-hi)*j/steps;points.push({...lane(road,1,d,centre-side*radius),road:road.id,dir:-1,d,turning:i>0&&j===1});}
   }
   for(let i=1;i<=16;i++){const a=-Math.PI/2-i*Math.PI/16,d=atStart+turnRadius*Math.cos(a);points.push({...lane(first,1,d,centre+side*radius*Math.sin(a)),road:first.id,dir:-1,d,turning:true});}
   path=travelPath(points);
   path.speed=cityWalk?civilianWalkSpeed(kind+"-"+root+"-"+dir,1.15+(root%3)*.1):1.15+(root%3)*.1;
   roadsideLoopCache.set(key,path);
  }
  const speed=path.speed,walkDistance=(t+phase)*speed+root*13+(dir<0&&!cityWalk?path.length/2:0),distance=mod(walkDistance,path.length);
  const index=travelSegment(path,distance),p=travelPoseAt(path,distance,index),road=roads[p.road];
  const actualDir=Math.cos(p.a-road.a)>=0?1:-1,crossing=false; // Dedicated pedestrian roads returned above.
  const turning=!!(path.points[index].turning||path.points[index-1].turning);
  return {...p,id:kind+"-"+root+"-"+dir,kind:kind==="sidewalk"?"pedestrian":kind,dir:actualDir,v:speed,walkDistance,walking:true,crossing,entering:crossing,turning};
 }
 // Casualty IDs belong to one simulated trip; never mutate global road data.
 // An active casualty remains unavailable until medical handover, and a
 // procedural stream cannot spawn the very same actor immediately afterwards.
 function casualtyUnavailable(g,id){
  return id!==undefined&&(g.accident?.victim?.id===id||g.npcRecovery?.some(r=>r.medical&&r.id===id)||(g.medicalRemoved||[]).some(s=>s.id===id&&s.until>(g.worldT??g.t??0)));
 }
 function rememberMedicalRemoval(g,id,now){
  if(typeof id!=="string"&&!Number.isInteger(id))return;
  const until=now+(typeof id==="string"&&(id.startsWith("cycle-column-")||id.startsWith("stagger-"))?1900:120);
  g.medicalRemoved=(g.medicalRemoved||[]).filter(s=>s.id!==id&&s.until>now).slice(-63);
  g.medicalRemoved.push({id,until});
 }
 function cyclePathRidersNear(g,d=130){
  const time=g.worldT??g.t,near=new Set(cycleSegmentsNear(g.x,g.y,d+2).map(s=>s.route)),out=[];
  for(const id of near){
   const route=cycleRoutes[id],speed=4.25+id%4*.22,accel=1.25,ramp=speed/accel;
   const count=Math.max(2,Math.round(route.length/320));
   for(const dir of [1,-1]){
    const arc=route.lanes[dir],length=arc.at(-1),duration=length/speed+ramp,period=duration+37;
    for(let slot=0;slot<count;slot++){
     const clock=time+id*13+(slot+(dir<0?.51:.13))*period/count,age=mod(clock,period);
     if(age>duration)continue;
     const left=duration-age,v=Math.min(speed,age*accel,left*accel);
     const travelled=age<ramp?.5*accel*age*age:left<ramp?length-.5*accel*left*left:speed*(age-ramp/2);
     const u=dir===1?travelled:length-travelled;
     let lo=0,hi=route.segments.length-1;
     while(lo<hi){const mid=(lo+hi+1)>>1;if(arc[mid]<=u)lo=mid;else hi=mid-1;}
     const seg=route.segments[lo],at=seg.len*clamp((u-arc[lo])/(arc[lo+1]-arc[lo]),0,1),p=cyclePoint(seg,at,dir*.62);
     if(Math.hypot(p.x-g.x,p.y-g.y)>d)continue;
     const riderId="cycle-trip-"+id+"-"+dir+"-"+slot+"-"+Math.floor(clock/period);if(casualtyUnavailable(g,riderId))continue;
     const a=Math.atan2(seg.dy+dir*.62*(seg.leftB.y-seg.leftA.y)/seg.len,seg.dx+dir*.62*(seg.leftB.x-seg.leftA.x)/seg.len)+(dir===1?0:Math.PI);
     const crossing=seg.crossings.some(c=>at>=c.start&&at<=c.end),entering=seg.crossings.some(c=>dir===1?at<c.start&&at>c.start-3:at>c.end&&at<c.end+3);
     out.push({...p,a:ang(a),id:riderId,route:id,progress:travelled,road:seg.road,dir,v,kind:"cycle",onCycleTrack:true,crossing,entering});
    }
   }
  }
  return out;
 }
 // Fifty independent adult walkers, spread across towns. Choose long blocks
 // with a sidewalk, away from junctions, the spawn and dedicated cycle routes.
 // Only the local spatial cells are sampled by traffic and the two cameras.
 const staggerRoutes=[],staggerCells=new Map();
 const staggerBlocks=roads.filter(r=>{
  const f=roadsideProfile(r);
  return r.urban&&r.tag.highway==="residential"&&f?.sidewalk&&!f.cycle&&!f.village&&f.end-f.start>90&&
   !r.oneway&&!r.station&&!r.ramp&&!r.feature.roundabout&&!r.feature.parking&&!r.feature.siteAisle&&!r.feature.bridge;
 }).map(r=>({r,seed:pedestrianIdentity("walk-block-"+r.id),...lane(r,1,r.len/2,0)})).sort((a,b)=>a.seed-b.seed);
 for(const town of towns){
  let count=0;
  for(const {r,seed,x,y} of staggerBlocks){
   if(Math.hypot(x-town.x,y-town.y)>1900||Math.hypot(x-14002,y-22450)<240||staggerRoutes.some(q=>Math.hypot(q.x-x,q.y-y)<340))continue;
   const f=roadsideProfile(r),half=Math.min(64,(f.end-f.start)/2-9),mid=(f.start+f.end)/2;
   const route={id:"stagger-"+town.id+"-"+count,town:town.id,road:r.id,x,y,start:mid-half,length:half*2,
    edge:seed%2?1:-1,speed:.72+(seed%39)*.01,phase:(seed%631)*.01,offset:(seed%997)/997,rate:.24+((seed>>>9)%10)*.011};
   staggerRoutes.push(route);
   const pad=half+r.width/2+4;
   indexItem(staggerCells,route,boundsKeys(x-pad,y-pad,x+pad,y+pad,CELL));
   if(++count>=(town.id===0||town.id===towns.length-1?5:4))break;
  }
 }
 function staggerPose(route,t){
  // Tangent half-circles turn the walker around without reversing their
  // heading in one frame. Vary the pace, balance and occasional larger drift
  // onto the adjacent lane independently, fading the latter before each turn.
  const {road,id,start,length,edge,speed,phase,offset,rate}=route,r=roads[road],radius=.44,arc=Math.PI*radius,lap=length+arc;
  const distance=t*speed+offset*lap*2+.26*Math.sin(t*.83+phase),u=mod(distance,2*lap);
  const dir=u<lap?1:-1,s=u%lap,turn=Math.max(0,s-length)/radius;
  const along=s<length?s:length+radius*Math.sin(turn),d=start+(dir>0?along:length-along);
  const w=speed+.26*.83*Math.cos(t*.83+phase),forward=dir*w*Math.cos(turn);
  const k=clamp(Math.min(s,length-s)/5,0,1),fade=k*k*(3-2*k),fadeV=6*k*(1-k)*w*(s<length/2?1:-1)/5;
  const a=t*rate+phase,b=t*(rate*3.7)+phase*2,c=t*.67+phase,h=Math.max(0,Math.sin(a));
  const incursion=Math.min(2.2,r.width*.21);
  const drift=.26*Math.sin(b)+.21*Math.sin(c)-incursion*h**4;
  const driftV=.26*rate*3.7*Math.cos(b)+.21*.67*Math.cos(c)-4*incursion*h**3*rate*Math.cos(a);
  const side=edge*(r.width*.5+.14+dir*radius*Math.cos(turn)+fade*drift);
  const sideV=edge*(-dir*w*Math.sin(turn)+fade*driftV+fadeV*drift);
  return {...lane(r,1,d,side),id,road,d,side,sideV,dir,kind:"pedestrian",role:"adult",unsteady:true,
   wobble:.69*Math.sin(b+.48)+.31*Math.sin(t*1.91+phase),a:ang(r.a+Math.atan2(sideV,forward)),
   v:Math.hypot(forward,sideV),walkDistance:distance,walking:true,crossing:false,entering:false};
 }
 function staggerNear(g,d=130,raw=false){
  const out=[],t=g.worldT??g.t??0;
  for(const route of around(staggerCells,g.x,g.y,d)){
   if(casualtyUnavailable(g,route.id))continue;
   const p=staggerPose(route,t),q=raw?p:pedestrianPose(g,p);
   if(Math.hypot(q.x-g.x,q.y-g.y)>d)continue;
   if(q!==p){
    const r=roads[q.road],at=projection(r,q.x,q.y);
    q.d=at.u;q.side=at.side;q.sideV=q.v*Math.sin(q.a-r.a);
   }
   out.push(q);
  }
  return out;
 }
 function walkersNear(g,d=130,raw=false){
  const t=g.worldT??g.t,out=footpathWalkers(g,d),visited=new Set();
  out.push(...staggerNear(g,d,true));
  for(const r of roadsNear(g.x,g.y,d+15)){
   const f=roadsideProfile(r),root=urbanStreamParents.get(r.id)?.old.id??r.id;if(!f||visited.has(root))continue;visited.add(root);
   for(const dir of [1,-1]){
    if(f.village){
     // Left of the actual walking direction, even on a one-way motor road.
     for(const range of roadsideRanges(r)){
      const speed=1.15+(r.id%3)*.1,length=Math.max(0,range.end-range.start-.5),period=(length+Math.min(12*speed,length*.8))/speed;
      const count=f.villageApproach?Math.max(1,Math.ceil((range.end-range.start)/105)):1;
      for(let i=0;i<count;i++){
       const p=roadsideStream(r,range,dir,t,"pedestrian",i*period/count);
       if(p&&Math.hypot(p.x-g.x,p.y-g.y)<d)out.push({...p,id:p.id+"-"+range.start+"-"+i,reflective:true,onShoulder:true});
      }
     }
    }else{
     const p=roadsideStream(r,f,dir,t,"sidewalk");
     if(Math.hypot(p.x-g.x,p.y-g.y)<d)out.push({...p,onSidewalk:true});
    }
   }
  }const seen=new Set(),people=out.filter(p=>!casualtyUnavailable(g,p.id)&&!seen.has(p.id)&&seen.add(p.id));return raw?people:people.map(p=>pedestrianPose(g,p));
 }
 const footpaths=[],footpathCells=new Map();
 function addFootpath(id,kind,points,width=1.35){
  const clean=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.1);if(clean.length<2)return;
  if(clean.slice(1).some((p,i)=>!propertySegmentClear(clean[i],p,null,.85)))return;
  const segments=clean.slice(1).map((B,i)=>{const A=clean[i],len=Math.hypot(B.x-A.x,B.y-A.y);return {A,B,len,dx:(B.x-A.x)/len,dy:(B.y-A.y)/len,width};});
  if(segments.some(seg=>roadsNear((seg.A.x+seg.B.x)/2,(seg.A.y+seg.B.y)/2,seg.len/2+12).some(r=>!r.feature.parking&&[0,.25,.5,.75,1].some(t=>{const x=seg.A.x+(seg.B.x-seg.A.x)*t,y=seg.A.y+(seg.B.y-seg.A.y)*t;return projection(r,x,y).dist<r.width/2+.45;}))))return;
  const path={id,kind,points:clean,segments,width,length:segments.reduce((n,s)=>n+s.len,0)};footpaths.push(path);
  for(const seg of segments)indexItem(footpathCells,path,boundsKeys(Math.min(seg.A.x,seg.B.x)-3,Math.min(seg.A.y,seg.B.y)-3,Math.max(seg.A.x,seg.B.x)+3,Math.max(seg.A.y,seg.B.y)+3,CELL));
 }
 for(const h of homeAccesses){
  if(h.id%13!==0)continue;const seg=h.segments[0],start=Math.min(seg.len*.65,roads[h.road].width/2+1.6),b=h.building,face=b.frontFace;
  const door=face===0?{x:b.x+b.w/2,y:b.y-1}:face===1?{x:b.x+b.w+1,y:b.y+b.h/2}:face===2?{x:b.x+b.w/2,y:b.y+b.h+1}:{x:b.x-1,y:b.y+b.h/2};
  addFootpath("house-walk-"+h.id,"property",[lane(seg,1,start,1.35),...h.points.slice(1).map(p=>({...p})),door],1.1);
 }
 for(const site of urbanSites)for(const [i,c] of site.courts.entries()){
  if(!["garden","playground"].includes(c.kind)||c.w<25||c.h<16)continue;
  const mid=c.y+c.h*.54;addFootpath("garden-walk-"+site.id+"-"+i,"park",[{x:c.x+2,y:mid},{x:c.x+c.w*.43,y:mid+3},{x:c.x+c.w-2,y:mid}],1.5);
 }
 for(const r of roads){
  if(r.id%37||r.len<140||r.urban||r.motorway||r.expressway||r.ramp||r.station||r.feature.closed||r.feature.parking||r.waterCrossings?.length)continue;
  const u=r.len*.5,side=r.id%2?1:-1,edge=r.width/2+2;
  if(landAt(...Object.values(lane(r,1,u,side*22)))!=="forest")continue;
  addFootpath("wood-walk-"+r.id,"trail",[lane(r,1,u,side*edge),lane(r,1,u+8,side*14),lane(r,1,u+28,side*23),lane(r,1,u+55,side*18)],1.25);
 }
 function footpathsNear(x,y,d=180){return [...new Set(around(footpathCells,x,y,d))].filter(p=>p.segments.some(s=>projection(s,x,y).dist<d+3));}
 function footpathAt(x,y,pad=0){return footpathsNear(x,y,3+pad).some(p=>p.segments.some(s=>projection(s,x,y).dist<=p.width/2+pad));}
 function footpathWalkers(g,d=130){
  const out=[],now=g.worldT??g.t;
  for(const path of footpathsNear(g.x,g.y,d))for(let i=0;i<(path.kind==="property"?1:2);i++){
   const speed=path.kind==="trail"&&i?2.1:civilianWalkSpeed(path.id+"-walker-"+i,1.05+i*.18),period=path.length*2+8,at=((now*speed+path.id.length*7+i*path.length*.6)%period+period)%period,forward=at<path.length+4,travel=forward?Math.min(path.length,at):Math.max(0,path.length*2+4-at);let distance=travel,seg=path.segments.at(-1);
   for(const s of path.segments){seg=s;if(distance<=s.len)break;distance-=s.len;}
   const p=lane(seg,1,clamp(distance,0,seg.len),i?.25:-.25);if(Math.hypot(p.x-g.x,p.y-g.y)>d)continue;
   out.push({...p,id:path.id+"-walker-"+i,a:Math.atan2(seg.dy,seg.dx)+(forward?0:Math.PI),walking:at<path.length||at>path.length+4&&at<period-4,v:speed,walkDistance:Math.floor((now*speed+path.id.length*7+i*path.length*.6)/period)*path.length*2+(forward?travel:path.length*2-travel),onFootpath:true,backpack:path.kind==="trail",jogging:speed>1.8,color:["#a66a4e","#6b8c9e","#8b7e99"][path.id.length%3]});
  }return out.filter(p=>!casualtyUnavailable(g,p.id));
 }
 // Direction signs derived from shortest paths in the directed public graph.
 // The destination and turn are real graph data, never random place names.
 const publicRoad=r=>!r.feature.closed&&!r.station&&!r.feature.parking&&!r.feature.deadend;
 const signedPlaces=[...towns.map(t=>({name:t.name,x:t.x,y:t.y,town:t})),...villages.map(v=>({name:v.name,x:v.loop[0][0],y:v.loop[0][1],village:v}))];
 function nearestPublicNode(x,y){let best=null,dist=Infinity;for(const n of nodes){if(!n.edges.some(publicRoad))continue;const d=Math.hypot(n.x-x,n.y-y);if(d<dist){best=n;dist=d;}}return best;}
 function placeDistances(node){
  const dist=new Float64Array(nodes.length);dist.fill(Infinity);const next=new Int32Array(nodes.length);next.fill(-1);const heap=[];
  function push(id,cost){let i=heap.length;heap.push({id,cost});while(i){const p=(i-1)>>1;if(heap[p].cost<=cost)break;heap[i]=heap[p];i=p;}heap[i]={id,cost};}
  function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].cost<heap[c].cost)c++;if(heap[c].cost>=last.cost)break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;}
  dist[node.id]=0;push(node.id,0);
  while(heap.length){const {id,cost}=pop();if(cost!==dist[id])continue;const n=nodes[id];for(const r of n.edges){if(!publicRoad(r)||r.oneway&&r.B!==n)continue;const prev=r.B===n?r.A:r.B,c=cost+r.len;if(c>=dist[prev.id])continue;dist[prev.id]=c;next[prev.id]=r.id;push(prev.id,c);}}
  return {dist,next};
 }
 for(const p of signedPlaces){p.node=nearestPublicNode(p.x,p.y);Object.assign(p,placeDistances(p.node));}
 const signTurn=(a,b)=>{const diff=ang(b-a);return diff<-.42?"left":diff>.42?"right":"straight";};
 const major=r=>publicRoad(r)&&!!r.chain?.ref&&!r.motorway&&!r.expressway&&!r.ramp;
 for(const n of nodes){
  const incoming=n.edges.flatMap(r=>!publicRoad(r)?[]:r.B===n?[direct(r,1)]:!r.oneway?[direct(r,-1)]:[]);
  const outgoing=n.edges.flatMap(r=>!publicRoad(r)?[]:r.A===n?[direct(r,1)]:!r.oneway?[direct(r,-1)]:[]);
  if(n.type==="roundabout"){
   const ring=outgoing.find(b=>b.r.feature.roundabout),q=ring&&roundabouts.find(q=>q.name===ring.r.name);
   if(q?.bypass)for(const a of incoming.filter(a=>!a.r.feature.roundabout&&major(a.r)&&a.r.len>=35)){
    const entry={road:ring.r.id,dir:1,turn:"straight"};
    if(!a.r.feature.bypass)addSign(a.r,a.dir,a.r.len-Math.min(45,a.r.len*.45),"E-19a",{...entry,label:"Obwodnica",ref:String(701+q.town),kind:"regional"});
    const center=signedPlaces.find(p=>p.town===towns[q.town]);
    if(center&&center.next[n.id]===ring.r.id)addSign(a.r,a.dir,a.r.len-Math.min(30,a.r.len*.35),"E-5",{...entry,label:"Centrum",targetNode:center.node.id});
    const rows=signedPlaces.filter(p=>p.next[n.id]===ring.r.id&&p.town!==towns[q.town]&&p.dist[n.id]>=300).sort((a,b)=>a.dist[n.id]-b.dist[n.id]).slice(0,2).map(p=>({...entry,label:p.name,km:Math.max(1,Math.round(p.dist[n.id]/1000)),meters:p.dist[n.id],targetNode:p.node.id}));
    if(rows.length)addSign(a.r,a.dir,a.r.len-Math.min(70,a.r.len*.6),"E-2a",rows);
   }
   continue;
  }
  if(outgoing.length<2)continue;
  const town=towns.find(t=>Math.abs(n.x-t.x)<=1755&&Math.abs(n.y-t.y)<=1060);
  for(const a of incoming){
   if(a.r.len<35||a.r.motorway||a.r.expressway||a.r.ramp)continue;
   const options=outgoing.filter(b=>b.r!==a.r&&Math.abs(ang(b.a-a.a))<2.65);
   if(!options.length)continue;
   // Only major junctions, not every little driveway.
   if(major(a.r)&&options.some(b=>major(b.r)&&b.r.chain.key!==a.r.chain.key)&&(!a.r.urban||n.edges.filter(major).length>=3)){
    const rows=[];
    for(const b of options){
     if(!major(b.r)&&!b.r.ramp)continue;
     const p=signedPlaces.filter(p=>p.node!==n&&p.dist[n.id]>=300&&p.next[n.id]===b.r.id&&p.name!==town?.name).sort((x,y)=>x.dist[n.id]-y.dist[n.id])[0];
     if(!p)continue;
     rows.push({label:p.name,km:Math.max(1,Math.round(p.dist[n.id]/1000)),meters:p.dist[n.id],turn:signTurn(a.a,b.a),road:b.r.id,dir:b.dir,ref:b.r.chain?.ref,kind:b.r.chain?.kind,targetNode:p.node.id});
    }
    if(rows.length){const keep=rows.sort((x,y)=>x.meters-y.meters).slice(0,3);addSign(a.r,a.dir,a.r.len-Math.min(32,a.r.len*.45),"E-2a",keep);}
   }
   const bypass=options.find(b=>b.r.feature.bypass&&!a.r.feature.bypass);
   if(bypass&&major(a.r)){addSign(a.r,a.dir,a.r.len-Math.min(13,a.r.len*.22),"E-19a",{label:"Obwodnica",turn:signTurn(a.a,bypass.a),road:bypass.r.id,dir:bypass.dir,ref:bypass.r.chain?.ref,kind:bypass.r.chain?.kind});}
   const center=town&&signedPlaces.find(p=>p.town===town),branch=center&&options.find(b=>b.r.id===center.next[n.id]);
   if(center&&branch&&major(a.r)&&center.dist[n.id]>=180&&center.dist[n.id]<=1800&&(a.r.feature.bypass||!a.r.urban||Math.abs(n.x-town.x)>=990||Math.abs(n.y-town.y)>=590)){
    addSign(a.r,a.dir,a.r.len-Math.min(bypass?24:13,a.r.len*.28),"E-5",{label:"Centrum",turn:signTurn(a.a,branch.a),road:branch.r.id,dir:branch.dir,targetNode:center.node.id});
   }
  }
 }
 // Additional Polish sign families: warning signs derive from the road itself;
 // service signs must point to an actually authored, accessible facility.
 const addedSignCodes=["A-1","A-2","A-3","A-4","A-16","A-29","D-25","D-26c","D-27","D-28","D-29","E-15a","E-15c","E-15d"];
 const ordinaryApproach=r=>!r.station&&!r.ramp&&!r.motorway&&!r.expressway&&!r.feature.roundabout&&!r.feature.closed&&!r.feature.parking;
 function bendContinuation(q){
  const n=q.to;if(n.type||n.edges.length!==2)return null;
  const b=n.edges.find(r=>r!==q.r);
  if(!b||!ordinaryApproach(b)||b.name!==q.r.name||b.chain?.key!==q.r.chain?.key)return null;
  return b.A===n?direct(b,1):!b.oneway?direct(b,-1):null;
 }
 for(const r of roads)for(const dir of r.oneway?[1]:[1,-1]){
  if(!ordinaryApproach(r))continue;
  const q=direct(r,dir),b=bendContinuation(q),limit=R.speedLimit(r.tag,R.vehicles.find(v=>v.cat==='B'))||50,warningDistance=limit>60?175:55;
  if(b&&r.len>=warningDistance+12){
   const delta=ang(b.a-q.a);
   if(Math.abs(delta)>.4&&Math.abs(delta)<2.4){
    const c=bendContinuation(b),multiple=c&&b.r.len<=250&&Math.abs(ang(c.a-b.a))>.4;
    const code=multiple?(delta>0?"A-3":"A-4"):(delta>0?"A-1":"A-2");
    addSign(r,dir,r.len-warningDistance,code,{bend:b.r.id,node:q.to.id,next:multiple?c.r.id:null,angle:delta});
   }
  }
  // Sign at a real signalized approach, leaving adequate space before the lights.
  if(rule(r,dir)==="light"&&q.to.type==="light"&&r.len>=warningDistance+20&&(r.feature.urbanConnector||!r.urban||r.id%3===0)){
   addSign(r,dir,r.len-warningDistance,"A-29",{node:q.to.id});
  }
 }
 for(const c of crossings){
  if(!c.school&&!c.r.feature.school)continue;
  for(const dir of [1,-1]){
   const d=dir===1?c.d:c.r.len-c.d;
   if(d>=36)addSign(c.r,dir,d-30,"A-16",{crossing:c.id});
  }
 }
 // Existing hotels, cafes and playground buildings gain named services.
 for(const site of urbanSites){
  const facilities=[];
  if(site.kind==="centre"){
   const hotel=site.buildings.find(b=>b.label==="HOTEL");
   if(hotel){hotel.label="HOTEL · RESTAURACJA";hotel.services=["D-28","D-29"];facilities.push(...hotel.services.map(code=>({code,building:hotel})));}
   const post={x:site.x+44,y:site.y+71,w:30,h:15,height:4.8,wall:"#e1c4a2",roof:"#a76b4e",label:"POCZTA",shape:"store",flip:false,services:["D-25"]};
   post.addressId=addressBuildings.length+1;post.houseNumber=addressNumber(addressBuildings.length);addressBuildings.push(post);
   site.buildings.push(post);indexItem(homeBuildingCells,post,boundsKeys(post.x-5,post.y-5,post.x+post.w+5,post.y+post.h+5,CELL));
   const bounds=siteBounds.get(site);if(bounds){bounds.x=Math.min(bounds.x,post.x);bounds.y=Math.min(bounds.y,post.y);bounds.right=Math.max(bounds.right,post.x+post.w);bounds.bottom=Math.max(bounds.bottom,post.y+post.h);indexItem(urbanSiteCells,site,boundsKeys(bounds.x,bounds.y,bounds.right,bounds.bottom,CELL));}
   facilities.push({code:"D-25",building:post});
  }
  if(site.kind==="mall"||site.kind==="retail"){
   const cafe=site.buildings.find(b=>b.label==="KAWIARNIA");
   if(cafe){cafe.services=["D-27"];facilities.push({code:"D-27",building:cafe});}
  }
  if(site.kind==="playground"){
   const wc=site.buildings.find(b=>b.label==="PARK");
   if(wc){wc.label="WC PUBLICZNE";wc.services=["D-26c"];facilities.push({code:"D-26c",building:wc});}
  }
  if(!facilities.length)continue;
  const access=roads.filter(r=>r.feature.siteId===site.id&&r.feature.siteAisle).sort((a,b)=>b.len-a.len)[0];
  if(!access)continue;
  for(const dir of [1,-1])for(let i=0;i<facilities.length;i++){
   const {code,building}=facilities[i];addSign(access,dir,Math.min(12+i*10,access.len*.4),code,{site:site.id,label:building.label});
  }
 }
 // Route shields on actual numbered roads, after joins or at regular distance
 // intervals on long uninterrupted roads; no fabricated route references.
 for(const r of roads){
  const chain=r.chain;if(!chain?.ref||r.ramp||r.station||r.feature.parking||r.feature.closed||r.len<85)continue;
  const code=chain.kind==="motorway"?"E-15c":chain.kind==="expressway"?"E-15d":chain.kind==="national"?"E-15a":null;
  if(!code)continue;
  for(const dir of r.oneway?[1]:[1,-1]){
   const q=direct(r,dir),join=q.from.edges.some(b=>b!==r&&(b.ramp||b.chain?.key!==chain.key));
   if(join)addSign(r,dir,Math.min(40,r.len*.25),code,chain.ref);
   if(r.len>=2500){const interval=5000,slope=(chain.end-chain.start)/r.len,low=Math.min(chain.start,chain.end),high=Math.max(chain.start,chain.end);
    if(Math.abs(slope)>1e-8)for(let m=Math.ceil((low+180)/interval)*interval;m<high-180;m+=interval){const u=(m-chain.start)/slope;addSign(r,dir,dir===1?u:r.len-u,code,chain.ref);}
   }
  }
 }
 // Clip lane markings against every intersecting road strip, not a fixed 6 m.
 function markingTrim(r,node,offsets=[-r.width*.48,0,r.width*.48]){
  if(node.edges.length<2)return 0;
  const dir=r.A===node?1:-1,ux=r.dx*dir,uy=r.dy*dir;
  let end=0;
  for(const o of node.edges){
   if(o===r)continue;
   const od=o.A===node?1:-1,vx=o.dx*od,vy=o.dy*od;
   if(ux*vx+uy*vy<-.985)continue;
   for(const offset of offsets){
    const x=-uy*offset,y=ux*offset;
    let lo=0,hi=r.len;
    const clip=(a,b,min,max)=>{
     if(Math.abs(b)<1e-9)return a>=min&&a<=max;
     let t0=(min-a)/b,t1=(max-a)/b;if(t0>t1)[t0,t1]=[t1,t0];
     lo=Math.max(lo,t0);hi=Math.min(hi,t1);return hi>=lo;
    };
    if(clip(x*vx+y*vy,ux*vx+uy*vy,-.35,o.len+.35)&&clip(-x*vy+y*vx,-ux*vy+uy*vx,-o.width/2-.35,o.width/2+.35))end=Math.max(end,hi);
   }
  }
  return Math.min(r.len,end+.15);
 }
 for(const r of roads){
  r.markingRange={start:markingTrim(r,r.A),end:r.len-markingTrim(r,r.B)};
  const offsets=r.oneway?[-r.width*.48,0,r.width*.48]:[-r.width*.48,0];
  r.stopMarks=[r.B,r.A].map(node=>Math.max(6,Math.round((markingTrim(r,node,offsets)+.1)*100)/100));
 }
 function roadMarkingRange(r){return r.markingRange;}
 // The 12 revised bypasses retain their IDs and endpoints at junctions.
 // Migrate legacy saved coordinates once, preserving lane offset, heading and
 // fractional distance on the corresponding changed segment.
 const ROAD_GEOMETRY_REVISION=8,legacyBypass=new Map();
 for(const town of towns){
  const center=townSurvey[town.id];
  const points=previousRingLayout.flatMap((p,i)=>i?p.slice(1):p).map(([x,y])=>({x:center.x+x,y:center.y+y}));
  const list=roads.filter(r=>r.feature.bypassTown===town.id);
  if(list.length!==points.length-1)continue;
  for(const [i,r] of list.entries()){
   const A=points[i],B=points[i+1],len=Math.hypot(B.x-A.x,B.y-A.y);
   const prior=regionalSplits.get(r.id)?.old||bypassGeometry.get(r.id)||previousJunctionRoad(r);
   if(Math.hypot(A.x-prior.A.x,A.y-prior.A.y)<.01&&Math.hypot(B.x-prior.B.x,B.y-prior.B.y)<.01)continue;
   legacyBypass.set(r.id,{r,A,B,len,dx:(B.x-A.x)/len,dy:(B.y-A.y)/len,a:Math.atan2(B.y-A.y,B.x-A.x),width:r.width});
  }
 }
 function migrateUrbanGeometry(saved,splits=urbanSplits){
  function position(id,u){
   const split=splits.get(id);if(!split||!Number.isFinite(u))return null;
   const part=split.pieces.find(p=>u<=p.end+1e-6)||split.pieces.at(-1);
   const r=splits===urbanSplits?(owidzStreetChanges.get(part.r.id)?.old||bypassGeometry.get(part.r.id)||previousJunctionRoad(part.r)):(bypassGeometry.get(part.r.id)||previousJunctionRoad(part.r));
   return {r,u:clamp((u-part.start)/Math.max(1e-9,part.end-part.start),0,1)*r.len};
  }
  function pose(value){
   if(!value||![value.x,value.y,value.a].every(Number.isFinite))return value;
   let best=null;
   for(const {old} of splits.values()){
    const p=projection(old,value.x,value.y);if(p.dist>old.width/2+2||p.t<-.1||p.t>old.len+.1)continue;
    const angle=Math.acos(clamp(Math.abs(Math.cos(value.a-old.a)),0,1)),weight=p.dist+20*angle;
    if(angle<.6&&(!best||weight<best.weight))best={old,p,weight};
   }
   if(!best)return value;
   if(splits===owidzStreetChanges){
    const current=locate(value.x,value.y,value.a);
    if(current&&!splits.has(current.r.id)&&current.dist+20*Math.acos(clamp(Math.abs(Math.cos(value.a-current.r.a)),0,1))<best.weight)return value;
   }
   const at=position(best.old.id,best.p.u);
   return {...value,...lane(at.r,1,at.u,best.p.side),a:ang(value.a+at.r.a-best.old.a)};
  }
  function mission(m){
   if(!m?.target)return m;const at=position(m.target.road,m.target.u);
   return at?{...m,target:{...m.target,road:at.r.id,u:at.u,...lane(at.r,1,at.u,0)}}:m;
  }
  const result={...pose(saved)};
  if(saved.mission)result.mission=mission(saved.mission);
  if(saved.categoryMissions)result.categoryMissions=Object.fromEntries(Object.entries(saved.categoryMissions).map(([cat,m])=>[cat,mission(m)]));
  if(saved.accident){const a=saved.accident;result.accident={...pose(a),safe:pose(a.safe),...(a.wreck?{wreck:pose(a.wreck)}:{})};delete result.accident.towPlan;}
  if(Array.isArray(saved.schoolState))result.schoolState=saved.schoolState.map(z=>{
   if(!Array.isArray(z))return z;const split=splits.get(z[0]);if(!split)return z;
   const at=position(z[0],z[1]===1?z[2]:split.old.len-z[2]);
   return [at.r.id,z[1],z[1]===1?at.u:at.r.len-at.u,z[3],null,z[5]];
  });
  if(Array.isArray(saved.nearTraffic))result.nearTraffic=saved.nearTraffic.map(row=>{
   if(!Array.isArray(row))return row;const copy=row.slice(),split=splits.get(row[2]);
   if(split&&[-1,1].includes(row[3])&&Number.isFinite(row[4])){
    const at=position(row[2],row[3]===1?row[4]:split.old.len-row[4]);
    copy[2]=at.r.id;copy[4]=row[3]===1?at.u:at.r.len-at.u;copy[9]=null;copy[19]=null;
   }
   if(row[1]==="bus"){const route=busRoutes[row[14]];if(route)copy[15]=route.legs.findIndex(l=>l.road===copy[2]&&l.dir===copy[3]);}
   return copy;
  });
  return result;
 }
 function migrateBypassGeometry(saved){
  const intermediate=id=>previousJunctionRoad(roads[id]);
  function pose(value){
   if(!value||![value.x,value.y,value.a].every(Number.isFinite))return value;
   const known=bypassGeometry.get(value.road);
   let best=known?{old:known,p:projection(known,value.x,value.y),weight:-1}:null;
   for(const old of known?[]:bypassGeometry.values()){
    const p=projection(old,value.x,value.y),angle=Math.acos(clamp(Math.abs(Math.cos(value.a-old.a)),0,1));
    if(p.dist>old.width/2+2||p.t<-.2||p.t>old.len+.2||angle>.7)continue;
    const weight=p.dist+20*angle;if(!best||weight<best.weight)best={old,p,weight};
   }
   if(!best)return value;
   const {old,p}=best,r=intermediate(old.id),at=lane(r,1,p.u/old.len*r.len,p.side);
   return {...value,...at,a:ang(value.a+r.a-old.a),...(Number.isFinite(value.d)?{d:clamp(value.d/old.len,0,1)*r.len}:{})};
  }
  function mission(m){
   if(!m?.target)return m;const old=bypassGeometry.get(m.target.road);if(!old)return m;
   const r=intermediate(old.id),u=clamp(m.target.u/old.len,0,1)*r.len;
   return {...m,target:{...m.target,u,...lane(r,1,u,0)}};
  }
  function recovery(row){
   if(!row?.wreck)return row;
   const old=bypassGeometry.get(row.wreck.road);if(!old)return row;
   const result={...row,wreck:pose(row.wreck)};
   if(row.plan){
    const p=row.plan,prior=bypassGeometry.get(p.road),at=pose({...p,road:p.road});
    result.plan={...p,...at,...(prior?{center:clamp(p.center/prior.len,0,1)*intermediate(prior.id).len}:{})};
   }
   return result;
  }
  const result=pose(saved);
  if(result===saved&&!saved.mission&&!saved.accident&&!saved.nearTraffic&&!saved.categoryMissions&&!saved.npcRecovery)return saved;
  const state={...result};
  if(saved.mission)state.mission=mission(saved.mission);
  if(saved.categoryMissions)state.categoryMissions=Object.fromEntries(Object.entries(saved.categoryMissions).map(([cat,m])=>[cat,mission(m)]));
  if(saved.accident){const a=saved.accident;state.accident={...pose(a),safe:pose(a.safe),...(a.wreck?{wreck:pose(a.wreck)}:{})};delete state.accident.towPlan;if(a.recovery)state.accident.recovery=recovery(a.recovery);}
  for(const key of ["nearTraffic","schoolState"])if(Array.isArray(saved[key]))state[key]=saved[key].map(row=>{
   if(!Array.isArray(row))return row;
   const index=key==="nearTraffic"?2:0,old=bypassGeometry.get(row[index]);if(!old)return row;
   const copy=row.slice();copy[index+2]=clamp(row[index+2]/old.len,0,1)*intermediate(old.id).len;
   copy[key==="nearTraffic"?9:4]=null;if(key==="nearTraffic")copy[19]=null;
   return copy;
  });
  if(Array.isArray(saved.npcRecovery))state.npcRecovery=saved.npcRecovery.map(recovery);
  delete state.turnAssist;delete state.bendAssist;delete state.pendingTurn;
  return state;
 }
 function migrateJunctions(saved){
  function mapped(old,u){
   const part=junctionChanges.get(old.id).pieces.find(p=>u<=p.end+.0001)||junctionChanges.get(old.id).pieces.at(-1);
   return {r:part.r,u:clamp((u-part.start)/(part.end-part.start),0,1)*part.r.len};
  }
  function pose(value){
   if(!value||![value.x,value.y,value.a].every(Number.isFinite))return value;
   const tagged=junctionChanges.get(value.road);if(!tagged&&Number.isInteger(value.road))return value;
   let best=null;
   for(const {old} of tagged?[tagged]:junctionChanges.values()){
    const p=projection(old,value.x,value.y),angle=Math.acos(clamp(Math.abs(Math.cos(value.a-old.a)),0,1)),score=p.dist+20*angle;
    if(!tagged&&(p.dist>old.width/2+1||p.t<-.01||p.t>old.len+.01||angle>.55)||best&&best.score<=score)continue;
    best={old,p,score};
   }
   if(!best)return value;
   const current=locate(value.x,value.y,value.a);
   if(!tagged&&current&&!junctionChanges.has(current.r.id)&&current.r.id<surveyRoadCount&&current.dist+20*Math.acos(clamp(Math.abs(Math.cos(value.a-current.r.a)),0,1))<best.score-.01)return value;
   const {old,p}=best,at=mapped(old,p.u);
   return {...value,...lane(at.r,1,at.u,p.side),a:ang(value.a+at.r.a-old.a),...(tagged?{road:at.r.id}:{}),...(Number.isFinite(value.d)?{d:value.dir===-1?at.r.len-at.u:at.u}:{})};
  }
  function mission(m){
   const t=m?.target,old=junctionChanges.get(t?.road)?.old;if(!old)return m;
   const at=mapped(old,t.u);return {...m,target:{...t,road:at.r.id,u:at.u,...lane(at.r,1,at.u,0)}};
  }
  function recovery(row){
   if(!row?.wreck)return row;
   const wreck=pose(row.wreck),plan=row.plan&&pose(row.plan);
   if(plan&&junctionChanges.has(row.plan.road)){const old=junctionChanges.get(row.plan.road).old,at=mapped(old,row.plan.dir===-1?old.len-row.plan.center:row.plan.center);return {...row,wreck,plan:{...plan,road:at.r.id,center:row.plan.dir===-1?at.r.len-at.u:at.u}};}
   return {...row,wreck,...(plan?{plan}:{})};
  }
  const state={...pose(saved)};
  if(saved.mission)state.mission=mission(saved.mission);
  if(saved.categoryMissions)state.categoryMissions=Object.fromEntries(Object.entries(saved.categoryMissions).map(([k,m])=>[k,mission(m)]));
  if(saved.accident){const a=saved.accident;state.accident={...pose(a),safe:pose(a.safe),...(a.wreck?{wreck:pose(a.wreck)}:{}),...(a.recovery?{recovery:recovery(a.recovery)}:{})};delete state.accident.towPlan;}
  if(Array.isArray(saved.npcRecovery))state.npcRecovery=saved.npcRecovery.map(recovery);
  for(const key of ["nearTraffic","schoolState"])if(Array.isArray(saved[key]))state[key]=saved[key].map(row=>{
   if(!Array.isArray(row))return row;
   const i=key==="nearTraffic"?2:0,old=junctionChanges.get(row[i])?.old;if(!old)return row;
   const copy=row.slice(),dir=row[i+1],at=mapped(old,dir===1?row[i+2]:old.len-row[i+2]);
   copy[i]=at.r.id;copy[i+2]=dir===1?at.u:at.r.len-at.u;copy[key==="nearTraffic"?9:4]=null;if(key==="nearTraffic")copy[19]=null;
   return copy;
  });
  delete state.turnAssist;delete state.bendAssist;delete state.pendingTurn;return state;
 }
 function migrateRoadGeometry(saved,revision){
  if(!saved||revision===ROAD_GEOMETRY_REVISION||revision>ROAD_GEOMETRY_REVISION)return saved;
  if(revision<7||revision==null)saved=migratePreviousGeometry(saved,revision);
  return migrateJunctions(saved);
 }
 function migratePreviousGeometry(saved,revision){
  if(revision===6)return migrateBypassGeometry(saved);
  if(revision===5)return migrateBypassGeometry(migrateUrbanGeometry(saved,owidzStreetChanges));
  if(revision===4)return migrateBypassGeometry(migrateUrbanGeometry(migrateUrbanGeometry(saved),owidzStreetChanges));
  function pose(value){
   if(!value||![value.x,value.y,value.a].every(Number.isFinite))return value;
   let best=null;
   for(const old of [...(revision<1||revision==null?legacyBypass.values():[]),...(revision<2||revision==null?legacyAccess.values():[])]){
    const p=projection(old,value.x,value.y);
    if(p.dist>old.width/2||p.t<-.01||p.t>old.len+.01)continue;
    const angle=Math.acos(clamp(Math.abs(Math.cos(value.a-old.a)),0,1)),w=p.dist+20*angle;
    if(angle>.35||best&&best.w<=w)continue;
    best={old,p,w};
   }
   if(!best)return value;
   const current=locate(value.x,value.y,value.a);
   if(current&&current.r!==best.old.r&&current.w<best.w-.1)return value;
   const {old,p}=best,r=regionalSplits.get(old.r.id)?.old||bypassGeometry.get(old.r.id)||previousJunctionRoad(old.r),q=lane(r,1,p.u/old.len*r.len,p.side);
   return {...value,...q,a:ang(value.a+r.a-old.a)};
  }
  const state={...pose(saved)};
  if(revision<3){const here=locate(state.x,state.y,state.a);if(here?.r.feature.pedestrian){const candidates=roadsNear(state.x,state.y,230).filter(r=>!r.feature.closed&&!r.oneway&&!r.feature.parking&&r.urban).map(r=>({r,p:projection(r,state.x,state.y)})).sort((a,b)=>a.p.dist-b.p.dist);if(candidates.length){const {r,p}=candidates[0],dir=Math.cos(state.a-r.a)>=0?1:-1,q=lane(r,dir,dir===1?p.u:r.len-p.u);Object.assign(state,q,{a:direct(r,dir).a,v:0});}}}

  if(saved.mission?.target){
   const target=saved.mission.target,old=(revision<2||revision==null?legacyAccess.get(target.road):null)||(revision<1||revision==null?legacyBypass.get(target.road):null),split=revision<3?settlementSplits.get(target.road)||streetSplits.get(target.road):null;
   if(split&&Number.isFinite(target.u)){
    const piece=split.pieces.find(p=>target.u<=p.end+.0001)||split.pieces.at(-1),u=clamp(target.u-piece.start,0,piece.end-piece.start);
    state.mission={...saved.mission,target:{...target,road:piece.r.id,u,...lane(previousJunctionRoad(piece.r),1,u,0)}};
   }else if(old&&Number.isFinite(target.u)){
    const prior=regionalSplits.get(old.r.id)?.old||bypassGeometry.get(old.r.id)||previousJunctionRoad(old.r),u=clamp(target.u/old.len,0,1)*prior.len;
    state.mission={...saved.mission,target:{...target,u,...lane(prior,1,u,0)}};
   }
  }
  if(saved.accident)state.accident={...pose(saved.accident),safe:pose(saved.accident.safe),...(saved.accident.wreck?{wreck:pose(saved.accident.wreck)}:{})};
  function onAlignment(id,u){
   const split=regionalSplits.get(id);if(!split||!Number.isFinite(u))return null;
   const part=split.pieces.find(p=>u<=p.end+.0001)||split.pieces.at(-1);
   const geometry=urbanSplits.get(part.r.id)?.old||bypassGeometry.get(part.r.id)||previousJunctionRoad(part.r);
   return {r:geometry,u:clamp((u-part.start)/(part.end-part.start),0,1)*geometry.len};
  }
  function regionalPose(value){
   if(!value||![value.x,value.y,value.a].every(Number.isFinite))return value;
   let best=null;
   for(const {old} of regionalSplits.values()){
    const p=projection(old,value.x,value.y);if(p.dist>old.width/2+2)continue;
    const weight=p.dist+20*Math.acos(clamp(Math.abs(Math.cos(value.a-old.a)),0,1));
    if(!best||weight<best.weight)best={old,p,weight};
   }
   if(!best)return value;
   const {old,p}=best,at=onAlignment(old.id,p.u);
   return {...value,...lane(at.r,1,at.u,p.side),a:ang(value.a+at.r.a-old.a)};
  }
  function regionalMission(m){
   if(!m?.target)return m;
   const at=onAlignment(m.target.road,m.target.u);
   return at?{...m,target:{...m.target,road:at.r.id,u:at.u,...lane(at.r,1,at.u,0)}}:m;
  }
  const result=regionalPose(state);
  if(state.mission)result.mission=regionalMission(state.mission);
  if(state.categoryMissions)result.categoryMissions=Object.fromEntries(Object.entries(state.categoryMissions).map(([cat,m])=>[cat,regionalMission(m)]));
  if(state.accident){const a=state.accident;result.accident={...regionalPose(a),safe:regionalPose(a.safe),...(a.wreck?{wreck:regionalPose(a.wreck)}:{})};delete result.accident.towPlan;}
  if(Array.isArray(state.schoolState))result.schoolState=state.schoolState.map(z=>{
   if(!Array.isArray(z))return z;const split=regionalSplits.get(z[0]);if(!split)return z;
   const at=onAlignment(z[0],z[1]===1?z[2]:split.old.len-z[2]);return at?[at.r.id,z[1],z[1]===1?at.u:at.r.len-at.u,z[3],null,z[5]]:z;
  });
  const oldFarmRoads=[0,4,10,13,29,30,33,83,100,140,141,192,193,195,196,197,199,200,203,206,210,211,213,217,221,222,238,247,248,257,268,277,278,287,288,297,298,307,308,317,318,327,328,337,338,347,350,351,357,359,362,366,368,369,370,371,372,373,374,376,377,378,379,3172,3180,3188,3196,3199,3204,3207,3215,3220,3223,3234,3239,3242,3252,3255,3263,3268,3271,3276,3279,3287,3292,3295,3303,3311,3319,3322,3327,3338,3343,3348,3354,4510,4511,4514,4517,4518];
  function migratedFarm(id){
   const road=oldFarmRoads[id];if(road===undefined)return null;
   const route=regionalSplits.get(road),old=route?.old||roads[road],at=onAlignment(road,old.len*.51),point=lane(at?.r||old,1,at?.u??old.len*.51,0);
   return farmSites.filter(s=>(sourceByRoad.get(s.road)?.old.id??s.road)===road).sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y))[0];
  }
  if(Array.isArray(state.farmRetired))result.farmRetired=state.farmRetired.map(id=>migratedFarm(id)?.id).filter(Number.isInteger);
  if(Array.isArray(state.farmState))result.farmState=state.farmState.flatMap(z=>{
   if(!Array.isArray(z))return [];const site=migratedFarm(z[0]);if(!site)return [];
   const r=roads[site.road],v=z[4]*z[3],u=z[5];
   return [[site.id,z[1],z[2],z[3],z[4],u,site.x+r.dx*u-r.dy*v,site.y+r.dy*u+r.dx*v,r.a-z[3]*Math.PI/2]];
  });
  return migrateBypassGeometry(migrateUrbanGeometry(migrateUrbanGeometry(result),owidzStreetChanges));
 }

 // Single-product tankers: verified ADR 2025 fuel entries. The food tanker
 // intentionally carries neither orange plates nor dangerous-goods placards.
 const adrLoads=[
  {id:"petrol",name:"Benzyna",hazard:"33",un:"1203",label:"3",danger:"ciecz wysoce łatwopalna",environmental:true,source:"https://dgg.bam.de/dgginfo/detailinfo/adr/ck8lzv86?lang=en"},
  {id:"diesel",name:"Olej napędowy",hazard:"30",un:"1202",label:"3",danger:"ciecz zapalna",environmental:true,source:"https://dgg.bam.de/dgginfo/shortinfo/adr/v56h6795?lang=en"}
 ];
 function tankerLoad(n){
  if(n?.model!=="tanker"&&n?.style!=="tanker")return null;
  if(!n.id)return adrLoads[0];let seed=0;for(const c of String(n.id).slice(0,100))seed=(seed*31+c.charCodeAt(0))>>>0;
  return seed%5===0?{id:"milk",name:"Mleko",food:true}:adrLoads[seed%2];
 }
 function adrCargo(n){const cargo=tankerLoad(n);return cargo&&!cargo.food?cargo:null;}
 function adrMarkings(n,length=9.2,width=2.55,height=3.5){
  const cargo=adrCargo(n);if(!cargo)return [];
  const l=length/2,w=width/2,marks=[];
  for(const end of [-1,1])marks.push({kind:"orange",cargo,origin:[end*(end<0?l*.97:l+.018),0,end<0?height*.58:.70],axis:[0,end,0],normal:[end,0,0],width:.4,height:.3});
  for(const side of [-1,1]){
   marks.push({kind:"orange",cargo,origin:[-length*.24,side*(w*.90+.018),height*.58],axis:[-side,0,0],normal:[0,side,0],width:.4,height:.3});
   marks.push({kind:"class",cargo,origin:[-length*.08,side*(w*.90+.025),height*.58],axis:[-side,0,0],normal:[0,side,0],width:.354,height:.354});
   marks.push({kind:"environment",cargo,origin:[length*.02,side*(w*.90+.025),height*.58],axis:[-side,0,0],normal:[0,side,0],width:.354,height:.354});
  }
  marks.push({kind:"class",cargo,origin:[-l*.97,-.55,height*.62],axis:[0,-1,0],normal:[-1,0,0],width:.354,height:.354});
  marks.push({kind:"environment",cargo,origin:[-l*.97,.55,height*.62],axis:[0,-1,0],normal:[-1,0,0],width:.354,height:.354});return marks;
 }
 function adrEncounterTick(g){
  const now=g.worldT??g.t;g.adrNear??=Object.create(null);g.adrSeen??=Object.create(null);
  const current=Object.create(null);
  for(const n of g.traffic){const cargo=adrCargo(n);if(!cargo||n.crashed||Math.abs(n.v)<.2)continue;
   const p=npcPoint(n),dx=p.x-g.x,dy=p.y-g.y,distance=Math.hypot(dx,dy);if(distance>80)continue;
   const along=dx*Math.cos(g.a)+dy*Math.sin(g.a),side=-dx*Math.sin(g.a)+dy*Math.cos(g.a),old=g.adrNear[n.id];
   current[n.id]={along,side,at:now,a:g.a,x:p.x,y:p.y,px:g.x,py:g.y};
   if(!old||Math.abs(ang(g.a-old.a))>.35||now-old.at>1||old.along*along>0||Math.abs(old.along-along)<.005||Math.abs(side)>13||distance>23||now-(g.adrSeen[n.id]??-Infinity)<120)continue;
   const heading=npcHeading(n),oncoming=Math.cos(heading-g.a)<-.3,action=oncoming?"Minęliście się":along>old.along?"Wyprzedziła Cię cysterna":"Minąłeś cysternę";
   const notice={id:n.id,at:now,until:now+9,hazard:cargo.hazard,un:cargo.un,name:cargo.name,label:cargo.label,danger:cargo.danger,action,source:cargo.source};
   g.adrNotice=notice;g.adrSeen[n.id]=now;g.adrHistory=[notice,...(g.adrHistory||[])].slice(0,5);
  }
  g.adrNear=current;g.adrSeen=Object.fromEntries(Object.entries(g.adrSeen).filter(([id,t])=>now-t<600).slice(-64));
 }
 function adrNotice(g){return g.adrNotice&&(g.worldT??g.t)<g.adrNotice.until?g.adrNotice:null;}

 function roadSurfaceDetails(r,start=0,end=r.len){
  if(!r.urban||r.station||r.ramp||r.motorway||r.expressway||r.feature.parking||r.feature.pedestrian||r.feature.roundabout||Number.isInteger(r.feature.practicePad)||r.tag.surface==="gravel")return [];
  const range=roadMarkingRange(r),lo=Math.max(14,start,range.start+3),hi=Math.min(r.len-14,end,range.end-3),out=[];
  const point=(d,off,kind,serial)=>({...lane(r,1,d,off),d,lateral:off,a:r.a,kind,width:kind==="manhole"?.70:.50,height:kind==="manhole"?.70:.30,id:r.id+":"+kind+":"+serial});
  for(let d=Math.ceil((lo-(r.id%5)*3)/42)*42+(r.id%5)*3;d<hi;d+=42){if(d<lo||(r.waterCrossings||[]).some(b=>d>b.start-3&&d<b.end+3))continue;out.push(point(d,(r.id%2?1:-1)*r.width*.24,"manhole",Math.round(d)));}
  for(let d=Math.ceil(lo/34)*34;d<hi;d+=34)for(const side of [-1,1])out.push(point(d,side*(r.width/2-.28),"drain",Math.round(d)+":"+side));
  return out;
 }
 // All cover details are polygons in metres. Road-line pixel minimums must never
 // turn a 12 mm grate bar into a road-sized stripe at a close camera angle.
 function roadSurfaceMesh(d){
  const layers=[],add=(points,color)=>layers.push({points:points.map(([u,v])=>{const p=orientedPoint(d.x,d.y,d.a,u,v);return [p.x,p.y];}),color});
  const rect=(x,y,w,h,color)=>add([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],color);
  if(d.kind==="manhole"){
   const ring=(r,color)=>add(Array.from({length:32},(_,i)=>{const t=i*Math.PI/16;return [Math.cos(t)*r,Math.sin(t)*r];}),color);
   ring(.35,"#424a49");ring(.295,"#94998e");ring(.265,"#505b59");
   for(let u=-.21;u<=.211;u+=.07){const half=Math.sqrt(.24*.24-(Math.abs(u)+.006)**2);rect(u-.006,-half,.012,half*2,"#89958b");}
   for(const side of [-1,1])rect(-.035,side*.19-.015,.07,.03,"#26312e");
  }else{
   rect(-.25,-.15,.50,.30,"#89938c");rect(-.215,-.115,.43,.23,"#303d3c");
   for(let u=-.18;u<.19;u+=.06)rect(u-.007,-.115,.014,.23,"#9aa59b");
  }return layers;
 }
 function approachStopDistance(r,dir){
  const mark=r.stopMarks[dir===1?0:1];
  return rule(r,dir)&&!r.feature.roundabout&&mark<r.len-1?mark:6;
 }
 for(const q of roundabouts){
  const ring=roadsNear(q.x,q.y,q.r+10).find(r=>r.feature.roundabout&&r.name===q.name);
  const half=(ring?.width||6.6)/2;
  q.geometry={inner:Math.max(1,q.r*Math.cos(Math.PI/16)-half),outer:q.r+half,apron:q.bypass||q.publicJunction?2.4:0};
  for(const r of roadsNear(q.x,q.y,q.r+10).filter(r=>r.feature.roundabout&&r.name===q.name)){
   const start=Math.atan2(r.A.y-q.y,r.A.x-q.x),end=Math.atan2(r.B.y-q.y,r.B.x-q.x);
   r.ring={q,start,sweep:Math.abs(ang(end-start))};
  }
 }
 function roundaboutGeometry(q){return q.geometry;}
 function ringPose(r,d,offset=0){const ring=r.ring;if(!ring)return null;const a=ring.start-ring.sweep*clamp(d/r.len,0,1),radius=ring.q.r+offset;return {x:ring.q.x+radius*Math.cos(a),y:ring.q.y+radius*Math.sin(a),a:ang(a-Math.PI/2)};}
 // Stable, authored road-condition scenes. IDs of existing roads/hazards stay intact.
 const workZones=[],surfaceSites=[];
 const surfaceRoads=roads.filter(r=>!r.urban&&!r.oneway&&!r.ramp&&!r.station&&!r.feature.parking&&!r.feature.closed&&!r.feature.roundabout&&!r.feature.bridge&&!r.feature.underpass&&!r.feature.narrow&&!r.waterCrossings?.length&&r.len>1200&&r.width>=6.5);
 for(let i=0;i<24;i++){
  const r=surfaceRoads[Math.floor(i*surfaceRoads.length/24)];if(!r)continue;
  const d=r.len*.42,p=lane(r,1,d,0),id=hazards.length;
  const h={id,type:i%2?"ruts":"pothole",r,d,...p,length:i%2?Math.min(140,r.len*.18):1.1,lateral:(i%3===0?-1:1)*(r.width*.25-.68),radius:.42+(i%3)*.09,depth:.08+(i%4)*.025};
  hazards.push(h);surfaceSites.push(h);
  if(h.type==="pothole")for(const offset of [8,17]){const dd=d+offset,q=lane(r,1,dd,0),hh={...h,id:hazards.length,d:dd,...q,lateral:-h.lateral,depth:h.depth*.85};hazards.push(hh);surfaceSites.push(hh);}
  for(const dir of [1,-1])addSign(r,dir,(dir===1?d:r.len-d)-180,"A-11",{hazard:id});
  const wd=r.len*.72,length=44,kind=["shoulder","resurfacing","utilities"][i%3],wp=lane(r,1,wd,0),zone={id:workZones.length,r,d:wd,length,kind,...wp};
  workZones.push(zone);
  for(const dir of [1,-1]){
   const at=dir===1?wd:r.len-wd;
   addSign(r,dir,at-180,"A-14",{work:zone.id});
   addSign(r,dir,at-length/2-100,"B-33",30);
   addSign(r,dir,at+length/2+100,"B-34",30);
  }
 }
 // Roadworks are fixed at map creation. Preserve source order for roads
 // with multiple worksites; their lights and occupancy remain live.
 const worksByRoad=new Map();
 for(const z of workZones){
  if(!worksByRoad.has(z.r))worksByRoad.set(z.r,[]);
  worksByRoad.get(z.r).push(z);
 }
 function workPhase(zone,t){const phase=mod(t+zone.id*11,72);return phase<26?1:phase>=36&&phase<62?-1:0;}
 function workControl(r,dir,d,t,actors=[],ignore=null,length=4.6){
  const u=dir===1?d:r.len-d;
  const zone=worksByRoad.get(r)?.find(z=>u>z.d-z.length/2-100&&u<z.d+z.length/2+100);if(!zone)return null;
  const entry=zone.d-dir*(zone.length/2+47),gap=(entry-u)*dir-length/2;
  const inside=Math.abs(u-zone.d)<zone.length/2+40;
  const occupied=actors.some(o=>o.id!==ignore&&o.road===r.id&&o.dir!==dir&&Math.abs(projection(r,o.x??npcPoint(o).x,o.y??npcPoint(o).y).u-zone.d)<zone.length/2+actorLength(o.n||o)/2+38);
  const controlled=zone.kind!=="shoulder",green=!controlled||workPhase(zone,t)===dir;
  const blend=controlled?clamp((zone.length/2+32-Math.abs(u-zone.d))/25,0,1):0;
  const normal=r.width*.25,lateral=normal+(-dir*r.width*.25-normal)*blend;
  return {zone,green,inside,gap,lateral,stop:controlled&&gap>-.5&&(!green||occupied),occupied,limit:30};
 }
 function workLane(r,dir,d){const wc=workControl(r,dir,d,0);return lane(r,dir,d,wc?.zone.kind!=="shoulder"?wc?.lateral:undefined);}
 function drivingLimit(loc,index=def){if(!loc||loc.r.feature.raceTrack)return null;if(loc.propertyAccess)return 10;const d=loc.dir===1?loc.u:loc.r.len-loc.u,work=workControl(loc.r,loc.dir,d,0);return Math.min(loc.detour?20:R.speedLimit(loc.r.tag,vehicle(index),loc.dir===-1),work?30:Infinity);}
 // Acceleration excites the sprung mass. Maintain separate angular rates
 // so a steering reversal unloads one side before compressing the other.
 function chassisMotion(body,speed,oldSpeed,yawStep,dt,v){
  if(!(dt>0))return;
  const wide=v.type==="bus"||v.type==="hgv",car=v.type==="motorcar"||wide||v.type==="quad";
  const lateral=clamp((oldSpeed+speed)*.5*ang(yawStep)/dt,-8,8);
  const accel=clamp((speed-oldSpeed)/dt,-9,5);
  const spring=(key,target,w)=>{
   const rate=key+"Rate";
   let x=body[key]||0,d=body[rate]||0;
   const n=Math.ceil(dt/.0125),h=dt/n;
   for(let i=0;i<n;i++){d+=((target-x)*w*w-1.44*w*d)*h;x+=d*h;}
   body[key]=Math.abs(x)<.00002&&Math.abs(d)<.0002?0:x;body[rate]=d;
  };
  spring("cornerRoll",car?lateral*(wide?.010:.0082)+(body.fixtureRoll||0):0,wide?7.5:10.5);
  // Fork dive under braking and rear squat under drive. Only sprung
  // components move; the tyre contact patches stay on the road.
  const bike=v.type==="motorcycle"||v.type==="moped";
  spring("loadPitch",car?accel*(wide?.0018:.0034)+(body.fixturePitch||0):0,wide?8.5:12);
  if(bike)spring("forkPitch",accel*(accel<0?.009:.006)+(body.fixturePitch||0),14);
  else if(body.forkPitch||body.forkPitchRate)body.forkPitch=body.forkPitchRate=0;
 }
 // The fallen tube is low enough for the floor pan to pass over. Wheels
 // still meet both the shaft and the projected, rotated metal plate.
 // Rebuild from the immutable atlas after a restore, never from the camera.
 const flattenedFixtures=new WeakMap();
 function fallenPatches(g,id,d){
  let entry=flattenedFixtures.get(d);
  if(!entry){
   const source=fixedStreetBodies(d.x,d.y,7).find(o=>o.id===id&&o.support===d.kind);
   entry={source};flattenedFixtures.set(d,entry);
  }
  const b=entry.source;
  if(!b||b.barrier)return null;
  if(entry.rest)return entry.rest;
  const pose=fixturePose(g,id);
  if(!pose||pose.angle<1.32)return null;
  const patches=[];
  function add(points,rise){
   // A tyre centre crosses a convex plate expanded by the patch radius.
   // Compute inward edge normals in ground coordinates once per polygon.
   const edges=[],cx=points.reduce((s,q)=>s+q[0],0)/points.length,cy=points.reduce((s,q)=>s+q[1],0)/points.length;
   for(let i=0;i<points.length;i++){
    const a=points[i],z=points[(i+1)%points.length];
    const x=z[1]-a[1],y=a[0]-z[0],n=Math.hypot(x,y);
    if(n<1e-7)continue;
    const scale=((cx-a[0])*x+(cy-a[1])*y<0?-1:1)/n;
    edges.push([a[0],a[1],x*scale,y*scale]);
   }
   if(edges.length>=3)patches.push({edges,rise});
  }
  const post=d.kind==='post',signal=d.kind==='signal';
  const r=post?.065:.027,head=pose.point([d.x,d.y,b.height]),sx=d.dy*r,sy=-d.dx*r;
  add([[d.x+sx,d.y+sy],[head[0]+sx,head[1]+sy],[head[0]-sx,head[1]-sy],[d.x-sx,d.y-sy]],post?.024:.054);
  if(b.faceWidth){
   const ca=Math.cos(b.heading),sa=Math.sin(b.heading);
   const unit=signWorldUnit({code:b.plateCode});
   const outline=signOutline({code:b.plateCode},b.faceWidth/unit,b.faceHeight/unit);
   const polygon=outline.map(([u,z])=>pose.point([d.x-sa*u*unit,d.y+ca*u*unit,b.height-z*unit]));
   add(polygon,signal?.113:.048);
  }
  if(pose.age>=2)entry.rest=patches;
  return patches;
 }
 // Sweep the entire fixed-step tyre track, so a narrow tube cannot be
 // skipped between display frames. No world-space sample spacing.
 function wheelCrosses(a,b,r,edges){
  let enter=0,exit=1;
  for(const [x,y,nx,ny] of edges){
   const from=(a.x-x)*nx+(a.y-y)*ny+r,to=(b.x-x)*nx+(b.y-y)*ny+r;
   if(from<0&&to<0)return false;
   if(from<0)enter=Math.max(enter,from/(from-to));
   else if(to<0)exit=Math.min(exit,from/(from-to));
   if(enter>exit)return false;
  }
  return true;
 }
 function fallenWheelTick(g,v,previous,dt,two){
  const body=g.suspension,old=body.fixtureWheels;
  const speed=Math.abs(g.v),range=v.length+7+speed*dt;
  let from,to,wheels,heights,drag=0;
  for(const id in g.fixtureDamage){
   const d=g.fixtureDamage[id];
   if(!d?.fallen||Math.abs(g.x-d.x)>range||Math.abs(g.y-d.y)>range)continue;
   const patches=fallenPatches(g,id,d);
   if(!patches?.length)continue;
   from??=combinationWheels(previous,v,previous.trailerState);
   to??=combinationWheels(g,v,g.trailerState);
   const patchRadius=(v.physical?.tireWidth|| (two?.108:v.width>2.2?.25:.192))*.5;
   for(let j=0;j<to.length;j++){
    let height=0;
    for(const p of patches)if(wheelCrosses(from[j],to[j],patchRadius,p.edges))height=Math.max(height,p.rise);
    if(!height)continue;
    wheels??=[];heights??=Array(to.length).fill(0);
    const key=id+':'+j;
    wheels.push(key);
    heights[j]=Math.max(heights[j],height);
    // Apply the small dissipative loss once on entry, never at rest or
    // per frame. A loaded tyre compresses light plastic more than steel.
    if(speed>.2&&!old?.includes(key))drag+=height*(d.kind==='post'?.16:.42)/to.length;
   }
  }
  if(!wheels&&!old&&!body.fixtureLift)return;
  body.fixtureWheels=wheels;
  if(drag)g.v=Math.sign(g.v)*Math.sqrt(Math.max(.94*speed*speed,speed*speed-2*9.81*drag));
  let heave=0,pitch=0,roll=0;
  if(heights){
   const axles=rollingAxles(v),track=v.physical?.frontTrack||v.width*.78;
   for(let j=0;j<heights.length;j++){
    const lift=heights[j],front=two?j===1:v.trailer?j<2:j>=2;
    const weight=j>=4?.25:1;
    heave+=weight*lift/(two?2:4);
    pitch+=weight*lift*(front?1:-1)/((two?1:2)*axles.base);
    if(!two)roll+=weight*lift*(j%2?1:-1)/(2*track);
   }
  }
  // Smooth loading and rebound. Holding a tyre on the obstacle keeps the
  // same ride height. A rear wheel compresses the opposite end of the car.
  const prev=body.fixtureLift||0;
  const lift=prev+(heave-prev)*(1-Math.exp(-(heave>prev?33:14)*dt));
  body.fixtureLift=lift<.000025?0:lift;
  body.heave+=body.fixtureLift;
  body.fixturePitch=pitch;body.fixtureRoll=roll;
 }
 function surfaceTick(g,previous,dt,cur){
  g.suspension??={heave:0,roll:0,pitch:0};g.wheelDamage??=[0,0,0,0];if(vehicle(g.index).trailer)while(g.wheelDamage.length<6)g.wheelDamage.push(0);
  const body=g.suspension,decay=Math.exp(-9*dt);body.heave=(body.heave-(body.fixtureLift||0))*decay;body.roll*=decay;body.pitch*=decay;
  g.surfaceWarning="";const speed=Math.abs(g.v),v=vehicle(g.index),two=["moped","motorcycle"].includes(v.type);
  if(g.fixtureDamage||body.fixtureLift||body.fixtureWheels)fallenWheelTick(g,v,previous,dt,two);
  if(body.railKick||body.railWet){
   const fade=two?Math.exp(-22*dt):0;
   body.railKick*=fade;body.railWet*=fade;
   if(body.railKick<.00005)body.railKick=body.railWet=0;
  }
  if(!cur||cur.propertyAccess)return;
  // The two tram tracks are centred 2.2 m either side of the crossing.
  // Sweep each tyre through both rails, even on a slow display. Front
  // and rear fork loads act in opposite directions, never on the heading.
  if(two&&speed>.8&&tramByRoad.has(cur.r.id))for(const c of crossingsOnRoad(cur.r)){
   if(Math.abs(g.x-c.x)>6+speed*dt)continue;
   const kick=clamp(speed/13,0,1);
   for(const side of [1,-1]){
    const axle=side*rollingAxles(v).base*.5;
    const from=previous.x+Math.cos(previous.a)*axle,to=g.x+Math.cos(g.a)*axle;
    for(const offset of [-2.92,-1.48,1.48,2.92]){
     const rail=c.x+offset;
     if(!((from<rail&&to>=rail)||(from>rail&&to<=rail)))continue;
     body.forkPitchRate=clamp((body.forkPitchRate||0)+side*.59*kick,-.86,.86);
     body.railKick=Math.min(.031,(body.railKick||0)+.018*kick);
     body.railWet=clamp((1-weatherGrip(g))*.38*kick,0,.12);
    }
   }
  }
  const touched=[];let beforeWheels,afterWheels;
  for(const h of hazardsNear(g.x,g.y,180)){
   if(h.r!==cur.r)continue;
   if(h.type==="ruts"||h.type==="rough"){
    if(Math.abs(cur.u-h.d)>h.length/2)continue;
    const amplitude=clamp(speed/22,0,1),wave=(cur.u-h.d)*1.9;
    body.heave+=Math.sin(wave)*amplitude*.045*(1-decay);body.roll+=Math.sin(wave*.61)*amplitude*.065*(1-decay);body.pitch+=Math.cos(wave*.81)*amplitude*.025*(1-decay);
    if(h.type==="ruts"&&speed>.2){g.a=ang(g.a+Math.sin(wave*.61)*amplitude*.018*dt);g.surfaceWarning="Koleiny · trzymaj kierownicę i zwolnij";}
   }
   if(h.type!=="pothole")continue;
   const centre=lane(h.r,1,h.d,h.lateral);
   beforeWheels??=combinationWheels(previous,v,previous.trailerState);
   afterWheels??=combinationWheels(g,v,g.trailerState);
   for(let wheel=0;wheel<afterWheels.length;wheel++){
    // Damage slots are front-first; ground traces are rear-first on rigid bodies.
    const front=two?wheel===0:wheel<2,slot=v.trailer?wheel:wheel^(two?1:2);
    const a=beforeWheels[slot],b=afterWheels[slot],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy,t=den?clamp(((centre.x-a.x)*dx+(centre.y-a.y)*dy)/den,0,1):0;
    if(Math.hypot(a.x+dx*t-centre.x,a.y+dy*t-centre.y)>h.radius+.12)continue;
    const key=h.id+":"+wheel;touched.push(key);if((g.surfaceContacts||[]).includes(key)||speed<.5)continue;
    const impact=clamp((speed*3.6-18)/60,0,1.5)*h.depth/.12;
    body.heave-=Math.min(.18,impact*.10);body.roll+=(wheel%2?1:-1)*Math.min(.12,impact*.09);body.pitch+=(front?1:-1)*Math.min(.09,impact*.06);
    if(impact>.48){const before=g.wheelDamage[wheel];g.wheelDamage[wheel]=clamp(before+impact*.65,0,1);g.surfaceWarning=g.wheelDamage[wheel]>=1?"Uszkodzone koło · zwolnij i zjedź na stację serwisową":"Uderzenie w dziurę · koło uszkodzone";if(before<1)g.events.push({t:g.t,msg:g.surfaceWarning,hint:"Omijaj ubytki bez gwałtownych manewrów. Zwolnij przed nierównością."});}
   }
  }
  g.surfaceContacts=touched;
  if(g.wheelDamage.some(x=>x>=1)){g.v=clamp(g.v,-2,25/3.6);if(speed>.2)g.a=ang(g.a+Math.sin(g.dist*2.1)*.025*dt);g.surfaceWarning="Uszkodzone koło · maks. 25 km/h · serwis na stacji paliw";}
 }
 function repairWheels(g){if(!atStation(g)||Math.abs(g.v)>.12||!g.wheelDamage?.some(x=>x>0))return false;g.wheelDamage=Array(vehicle(g.index).trailer?6:4).fill(0);g.suspension={heave:0,roll:0,pitch:0};g.events.push({t:g.t,msg:"Koła naprawione w serwisie stacji paliw"});return true;}
 // Correct sign positions globally. Bus and crossing signs keep chainage.
 // §3 ust. 2–3 of Dz.U. 2019 poz. 2310: road warning distances.
 function warningRange(r,dir,code){
  const speed=R.speedLimit(r.tag,R.vehicles.find(v=>v.cat==="B"),dir===-1)||50;
  return code==="A-7"?{min:0,max:speed>60?50:25}:{min:speed>60?150:0,max:speed>60?300:100};
 }
 function warningTarget(s){
  const {r,dir,code}=s;
  if(code==="A-14"&&s.value?.work!==undefined){const z=workZones[s.value.work];if(z)return dir===1?z.d-z.length/2:r.len-z.d-z.length/2;}
  if(["A-18a","A-18b","A-11a","A-11"].includes(code)){
   const h=s.value?.hazard!==undefined?hazards[s.value.hazard]:hazards.find(h=>h.r===r&&h.type==="bump");
   if(h)return dir===1?h.d:r.len-h.d;
  }
  if(code==="A-17"||code==="A-16"){
   const c=s.value?.crossing!==undefined?crossings[s.value.crossing]:crossings.find(c=>c.r===r);
   if(c)return dir===1?c.d:r.len-c.d;
  }
  if(code==="A-21"){
   const c=tramCrossings.find(c=>c.road===r.id);
   if(c)return dir===1?c.u:r.len-c.u;
  }
  return r.len+(s.junctionAhead||0);
 }
 function warningBounds(s){
  if(!s.code.startsWith("A-"))return null;
  const target=warningTarget(s),range=warningRange(s.r,s.dir,s.code);
  return {target,lo:Math.max(0,target-range.max),hi:Math.min(s.r.len,target-Math.max(1,range.min))};
 }
 function roadSurfaceClear(p,margin){
  if(roadsNear(p.x,p.y,16).some(r=>projection(r,p.x,p.y).dist<r.width/2+margin)||practicePadAt(p.x,p.y))return false;
  for(const h of homeAccessNear(p.x,p.y,10+margin))for(const seg of h.segments){
   const q=projection(seg,p.x,p.y);if(q.dist<homeAccessWidth(h,seg,q.u)/2+margin)return false;
  }
  for(const stop of busStopsNear(p.x,p.y,20)){
   const road=roads[stop.road],dx=p.x-stop.x,dy=p.y-stop.y;
   if(Math.abs(dx*road.dx+dy*road.dy)<11+margin&&Math.abs(-dx*road.dy+dy*road.dx)<1.55+margin)return false;
  }
  return true;
 }
 function signSiteClear(p){
  return roadSurfaceClear(p,.55)&&!cycleSegmentsNear(p.x,p.y,3).some(seg=>projection(seg,p.x,p.y).dist<1.65);
 }
 function signPlacement(){
  const fixed=new Set(["D-6","D-15"]),priority=new Set(["S-1","A-7","B-20","C-12"]),used=new Map(),BIN=8;
  const nearbyPosts=(x,y)=>{const out=[];for(let i=Math.floor(x/BIN)-1;i<=Math.floor(x/BIN)+1;i++)for(let j=Math.floor(y/BIN)-1;j<=Math.floor(y/BIN)+1;j++)out.push(...(used.get(i+":"+j)||[]));return out;};
  const add=p=>{const k=Math.floor(p.x/BIN)+":"+Math.floor(p.y/BIN);if(!used.has(k))used.set(k,[]);used.get(k).push(p);};

  const ordered=[...signs].sort((a,b)=>Number(fixed.has(b.code)||b.visualOnly)-Number(fixed.has(a.code)||a.visualOnly)||Number(priority.has(b.code))-Number(priority.has(a.code)));
  for(const s of ordered){
   if(s.visualOnly){
    if(!signSiteClear(s)){
     let placed=false;
     const a=s.heading,original={x:s.x,y:s.y};
     for(let distance=.5;distance<=24&&!placed;distance+=.5)for(const [forward,side] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const p=orientedPoint(original.x,original.y,a,forward*distance,side*distance);
      if(signSiteClear(p)){Object.assign(s,p);placed=true;break;}
     }
     if(!placed){s.placementException=true;continue;}
    }
    add(s);continue;
   }
   const {r,dir}=s,bounds=warningBounds(s),lo=bounds?bounds.lo:0,hi=bounds?bounds.hi:r.len;
   if(hi<lo){s.placementException=true;continue;}
   const original=clamp(s.distance,lo,hi),offset=r.width/2+1.7;let best=null,fallback=null;
   const consider=(d,lateral)=>{
    if(d<lo-1e-8||d>hi+1e-8)return false;
    const p=lane(r,dir,d,lateral);if(!signSiteClear(p))return false;
    const candidate={...p,distance:d,shoulderOffset:lateral};
    if(!fallback)fallback=candidate;
    if(nearbyPosts(p.x,p.y).some(o=>Math.hypot(o.x-p.x,o.y-p.y)<3))return false;
    best=candidate;return true;
   };
   // The high-speed exercise pad is paved across its full width. Put the
   // limit at the mouth of the pad, beside the entrance aisle.
   if(Number.isInteger(r.feature.practicePad)&&s.code==="B-33"){
    const p=lane(r,dir,-1,offset);
    if(signSiteClear(p))best={...p,distance:0,shoulderOffset:offset};
   }
   if(!best&&!consider(original,offset)){
    const max=fixed.has(s.code)?0:Math.min(bounds?Math.ceil(hi-lo):45,r.len);
    outer:for(let lateral=0;lateral<=16;lateral++)for(let delta=0;delta<=max;delta++)for(const sign of delta===0?[0]:[-1,1]){
     const d=original+sign*delta;if(d<0||d>r.len)continue;
     if(consider(d,offset+lateral))break outer;
    }
   }
   if(!best&&!fallback&&s.code==="D-6"){
    // A wide driveway can occupy the normal post position at a crossing.
    for(let delta=.5;delta<=9&&!best;delta+=.5)for(let side=0;side<=6;side+=.5){
     if(consider(original-delta,offset+side))break;
    }
   }
   if(!best&&!fallback){s.placementException=true;continue;}
   Object.assign(s,best||fallback);
   if(bounds)s.warningMetres=bounds.target-s.distance;
   add(s);
  }
  for(let i=signs.length-1;i>=0;i--)if(signs[i].placementException)signs.splice(i,1);
 }
 signPlacement();
 for(const v of villages){
  const r=roads.find(r=>r.feature.village===v.id&&r.name.startsWith("ul. Wiejska")&&r.len>100);if(!r)continue;
  const d=r.len*.43,p=lane(r,1,d,0);hazards.push({id:hazards.length,type:"pet",r,d,...p,species:v.id%2?"dog":"cat",domestic:true,phase:v.id*31,period:137+v.id*7});
 }
 const signCells=new Map(),crossCells=new Map(),hazardCells=new Map();
 for(const [arr,map] of [[signs,signCells],[crossings,crossCells],[hazards,hazardCells]])for(const item of arr)indexItem(map,item,[Math.floor(item.x/CELL)+":"+Math.floor(item.y/CELL)]);
 const signsNear=(x,y,d)=>around(signCells,x,y,d),hazardsNear=(x,y,d)=>around(hazardCells,x,y,d);
 // Index by the actual road and direction, not Euclidean proximity to another street.
 const signRoutes=new Map();
 for(const s of signs){if(s.visualOnly)continue;const k=s.r.id+":"+s.dir,u=projection(s.r,s.x,s.y).u,d=s.dir===1?u:s.r.len-u;
  if(!signRoutes.has(k))signRoutes.set(k,[]);signRoutes.get(k).push({...s,along:d});}
 for(const list of signRoutes.values())list.sort((a,b)=>a.along-b.along);
 const signList=l=>l?signRoutes.get(l.r.id+":"+l.dir)||[]:[];
 const signPosition=l=>l.dir===1?l.u:l.r.len-l.u;
 function signsAhead(l,max=85){if(!l||l.propertyAccess)return [];const d=signPosition(l);return signList(l).filter(s=>s.along>=d-.02&&s.along<=d+max).map(s=>({...s,ahead:Math.max(0,s.along-d)}));}
 function signsPassed(old,cur){
  if(!old||!cur||old.propertyAccess||cur.propertyAccess)return [];const a=signPosition(old),b=signPosition(cur);
  if(old.r===cur.r&&old.dir===cur.dir)return b>a?signList(cur).filter(s=>s.along>a&&s.along<=b):[];
  if(direct(old.r,old.dir).to!==direct(cur.r,cur.dir).from||old.r.len-a+b>12)return [];
  return [...signList(old).filter(s=>s.along>a),...signList(cur).filter(s=>s.along<=b)];
 }

 function darkSignal(g,l){
  return !!g.fixtureDamage&&signList(l).some(s=>s.code==='S-1'&&g.fixtureDamage['sign-'+s.x+'-'+s.y]?.broken);
 }
 function signCoverage(){const result={};for(const s of signs){if(!result[s.code])result[s.code]={count:0,sites:new Set()};result[s.code].count++;result[s.code].sites.add(s.r.id);}return Object.fromEntries(Object.entries(result).map(([code,r])=>[code,{count:r.count,sites:r.sites.size}]));}
 function projection(r,x,y){const dx=x-r.A.x,dy=y-r.A.y,t=dx*r.dx+dy*r.dy,u=clamp(t,0,r.len);return {t,u,side:-dx*r.dy+dy*r.dx,dist:Math.hypot(dx-r.dx*u,dy-r.dy*u)};}
 // Tangent kerb radii on ordinary street corners. The renderer and tyre
 // support use the same arc. The road graph and its directed routes stay put.
 function junctionFillets(node){
  const cache=junctionFillets.cache??=new WeakMap();
  let arcs=cache.get(node);if(arcs)return arcs;
  arcs=[];cache.set(node,arcs);
  const usable=r=>r.len>18&&r.width>=4&&r.width<=13&&r.urban&&!r.ramp&&!r.station&&!r.motorway&&!r.expressway&&
   !r.feature.roundabout&&!r.feature.raceTrack&&!r.feature.parking&&!r.feature.siteAisle&&!r.feature.pedestrian&&
   !r.feature.homeDrive&&!r.feature.closed&&!r.feature.turnaround&&!Number.isInteger(r.feature.practicePad)&&r.tag.surface!=="gravel";
  if(node.edges.length<2||node.edges.length>5)return arcs;
  const edges=node.edges.map(r=>{
   const sign=r.A===node?1:-1,dx=sign*r.dx,dy=sign*r.dy;
   return {r,dx,dy,heading:Math.atan2(dy,dx),half:r.width/2};
  }).sort((a,b)=>a.heading-b.heading);
  for(let i=0;i<edges.length;i++){
   const a=edges[i],b=edges[(i+1)%edges.length],cross=a.dx*b.dy-a.dy*b.dx;
   if(cross<.84||!usable(a.r)||!usable(b.r))continue;
   const angle=Math.acos(clamp(a.dx*b.dx+a.dy*b.dy,-1,1));
   const radius=clamp((a.half+b.half)*.54,2.6,4.6);
   // Intersect the two offset lines once at the old corner and again
   // at the centre of the circle tangent to both carriageway edges.
   const point=d=>[node.x+((a.half+d)*b.dx+(b.half+d)*a.dx)/cross,node.y+((a.half+d)*b.dy+(b.half+d)*a.dy)/cross];
   const corner=point(0),[x,y]=point(radius),sweep=Math.PI-angle;
   const start=a.heading-Math.PI*.5;
   const u=(x-node.x)*a.dx+(y-node.y)*a.dy,v=(x-node.x)*b.dx+(y-node.y)*b.dy;
   if(u>a.r.len*.46||v>b.r.len*.46||u<1||v<1)continue;
   const arc=offset=>Array.from({length:11},(_,j)=>{
    const t=start-sweep*j/10,k=radius+offset;return [x+Math.cos(t)*k,y+Math.sin(t)*k];
   });
   const rim=arc(0);
   arcs.push({x,y,radius,a,b,corner,rim,surface:[corner,...rim],
    border:[...arc(.055),...arc(.24).reverse()],edge:[...rim,...arc(-.085).reverse()]});
  }
  return arcs;
 }
 function supportedCorner(node,x,y,extra,road){
  for(const c of junctionFillets(node)){
   if(c.a.r!==road&&c.b.r!==road)continue;
   const dx=x-c.corner[0],dy=y-c.corner[1];
   if(dy*c.a.dx-dx*c.a.dy<extra-1e-6||dx*c.b.dy-dy*c.b.dx<extra-1e-6)continue;
   const X=x-c.x,Y=y-c.y;
   if(X*c.a.dx+Y*c.a.dy>1e-6||X*c.b.dx+Y*c.b.dy>1e-6)continue;
   if(X*X+Y*Y>=(c.radius-extra)**2)return true;
  }
  return false;
 }
 // In a shared junction surface, the closest centreline alone is ambiguous.
 // Prefer the carriageway aligned to the vehicle's actual heading. Use the
 // unsigned axis for scoring but retain the signed direction for access checks.
 function locate(x,y,a,extra=0){const pad=practicePadAt(x,y);if(pad&&pad.road!==null){const r=roads[pad.road],p=projection(r,x,y);return {r,...p,dir:Math.cos(a-r.a)>=0?1:-1,w:0};}let best=null;for(const r of roadsNear(x,y,20+extra)){if(x<Math.min(r.A.x,r.B.x)-12-extra||x>Math.max(r.A.x,r.B.x)+12+extra||y<Math.min(r.A.y,r.B.y)-12-extra||y>Math.max(r.A.y,r.B.y)+12+extra)continue;const p=projection(r,x,y);
   if(p.dist>r.width/2+extra){
    if(!r.urban||extra<0||extra>=2||p.dist>r.width/2+2.7+extra||Math.min(p.u,r.len-p.u)>16)continue;
    const n=p.u<r.len/2?r.A:r.B;
    if(!supportedCorner(n,x,y,extra,r))continue;
   }
   const c=Math.cos(a-r.a),angle=Math.acos(clamp(Math.abs(c),0,1)),w=p.dist+20*angle;if(!best||w<best.w)best={r,...p,dir:c>=0?1:-1,w};}return best||homeAccessLocation(x,y,a,extra);}
 const def=R.vehicles.findIndex(v=>v.cat==="B"),vehicle=i=>R.vehicles[i]||R.vehicles[def];
 // Local GPS over the authored directed graph. No external map, network or changes to physics.
 function gpsAllowed(r,dir,index){return !!r&&(!r.oneway||dir===1)&&!r.feature.closed&&!R.access(r.tag,vehicle(index),dir===-1);}
 function gpsTarget(x,y,index=def,station=null){
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>SIZE||y>SIZE)return null;
  const st=station===null?null:stations.find(s=>s.n===station);if(station!==null&&!st)return null;
  if(st){x=st.x;y=st.y;}
  let best=null;
  for(const r of roads){
   if(st&&(!r.station||r.name!=="Stacja paliw "+st.n))continue;
   if(!gpsAllowed(r,1,index)&&!gpsAllowed(r,-1,index))continue;
   const p=projection(r,x,y);if(best&&p.dist>=best.gap)continue;
   best={road:r.id,u:p.u,x:r.A.x+r.dx*p.u,y:r.A.y+r.dy*p.u,label:st?"Stacja paliw "+st.n:r.name,station:st?.n??null,gap:p.dist};
  }
  return best;
 }
 // Stable locally generated roadside furniture; never allocate every post in the world.
 function roadLit(r){
  if(r.feature.closed||r.station||r.ramp||r.motorway||r.expressway||r.feature.bypass||r.len<18)return false;
  if(r.feature.airport)return true;
  if(!r.urban||r.feature.parking&&!r.feature.siteAisle)return false;
  if(r.feature.village!==undefined){return !!r.feature.siteDestination||r.id%3===0;}
  if(r.name.startsWith("Droga ")||r.feature.siteAisle)return true;
  let seed=0;for(const c of r.name)seed=(seed*31+c.charCodeAt(0))>>>0;
  return seed%5!==0;
 }
 function roadChainage(r,u){
  if(!r?.chain||!Number.isFinite(u))return null;
  const m=Math.max(0,r.chain.start+(r.chain.end-r.chain.start)*clamp(u/r.len,0,1)),hm=Math.floor((m+.00001)/100);
  return {key:r.chain.key,ref:r.chain.ref,kind:r.chain.kind,meters:m,km:Math.floor(hm/10),hm:hm%10};
 }
 function roadDashPhase(r,u,on=3){const ch=roadChainage(r,u);return ch?(r.chain.end<r.chain.start?on-ch.meters:ch.meters):u;}
 function guideSpacing(r){
  if(r.urban||r.station||r.ramp||r.feature.parking||r.feature.closed||r.feature.roundabout||r.len<24)return 0;
  // The graph represents bends by chords. Denser training posts on the curved
  // forest/bypass routes, rather than claiming a precise geometric curve radius.
  return r.feature.wildlife||r.feature.bypass?50:100;
 }
 // Lamp positions are shared by the mesh, lighting and collision bodies.
 // Reserve the apron and the swept ends of each bus bay on its travel side.
 const busAprons=new Map();
 for(const stop of busStops){
  if(!busAprons.has(stop.road))busAprons.set(stop.road,[]);
  const u=stop.dir===1?stop.d:roads[stop.road].len-stop.d;
  busAprons.get(stop.road).push({u,side:stop.dir});
 }
 // The outer edge of the red track is 1.30 m from its centreline.
 // White crossing marks reach 1.55 m. Include a shoulder at bends and
 // use finite segments so posts cannot sit on either end of a track.
 function cycleFixtureConflict(x,y,radius){
  return cycleSegmentsNear(x,y,radius+2).some(s=>projection(s,x,y).dist<1.76+radius);
 }
 // Mesh and physics read the same cached placement decision.
 const entranceConflicts=new Map();
 function drivewayBlocked(id,p){
  if(!entranceConflicts.has(id))entranceConflicts.set(id,!!homeAccessLocation(p.x,p.y,0,.18)||cycleFixtureConflict(p.x,p.y,.15));
  return entranceConflicts.get(id);
 }
 function roadsideNear(x,y,radius=180){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius<=0)return {lamps:[],posts:[]};
  const lamps=[],posts=[],limit=Math.min(450,radius),range=limit+15;
  // Enumerate only the relevant interval of each candidate segment.
  function samples(r,u,spacing,visit){
   const n=Math.ceil(r.len/spacing),step=r.len/n;
   const lo=Math.max(0,Math.ceil((u-range)/step-.5)),hi=Math.min(n-1,Math.floor((u+range)/step-.5));
   for(let i=lo;i<=hi;i++){const d=(i+.5)*step;if(d>=8&&r.len-d>=8)visit(d,i);}
  }
  for(const r of roadsNear(x,y,range)){
   const p=projection(r,x,y);if(p.dist>range+r.width)continue;
   if(roadLit(r))samples(r,p.u,36,(u,i)=>{
    const side=(i+r.id)%2?1:-1,apron=busAprons.get(r.id)?.some(s=>s.side===side&&Math.abs(s.u-u)<23);
    const base=lane(r,1,u,side*(r.width/2+(apron?5.35:1.35))),head=lane(r,1,u,side*Math.max(0,r.width/2+(apron?2.35:-.7)));
    if(Math.hypot(base.x-x,base.y-y)>range||landAt(base.x,base.y)==="water")return;
    const id="lamp-"+r.id+"-"+i;
    if(!drivewayBlocked(id,base))lamps.push({id,road:r.id,u,side,...base,hx:head.x,hy:head.y,height:7});
   });
   const spacing=guideSpacing(r),chain=r.chain;
   if(spacing&&chain&&Math.abs(chain.end-chain.start)>.001){
    // Sample an absolute kilometre/hectometre grid, not a fresh grid for each edge.
    const slope=(chain.end-chain.start)/r.len,m=chain.start+slope*p.u,low=Math.min(chain.start,chain.end),high=Math.max(chain.start,chain.end),lo=Math.ceil((Math.max(low,m-range)-.00001)/spacing),hi=Math.floor((Math.min(high,m+range)+.00001)/spacing);
    for(let i=lo;i<=hi;i++){
     const meters=i*spacing;if(meters>=high-.00001)continue;
     const u=clamp((meters-chain.start)/slope,0,r.len),atNode=u<8?r.A:r.len-u<8?r.B:null;
     // Do not plant a post inside a junction mouth. The same chainage resumes after it.
     if(atNode&&atNode.edges.some(e=>e!==r&&e.chain?.key!==chain.key))continue;
     const numbered=chain.ref!==null&&Math.abs(meters/100-Math.round(meters/100))<1e-7,km=Math.floor(meters/1000),hm=Math.floor((meters%1000)/100);
     for(const side of [-1,1]){
      const bridge=r.waterCrossings?.some(b=>u>=b.start&&u<=b.end),point=lane(r,1,u,side*(r.width/2+(bridge?.65:1)));
      if(Math.hypot(point.x-x,point.y-y)>range||!bridge&&landAt(point.x,point.y)==="water")continue;
      const id="post-"+r.id+"-"+i+"-"+side;
      if(!drivewayBlocked(id,point))posts.push({id,road:r.id,u,side,...point,height:bridge?1.15:1,barrier:!!bridge,spacing,meters,km:numbered?km:null,hm:numbered?hm:null,ref:numbered&&hm===0?chain.ref:null,routeRef:chain.ref,routeKind:chain.kind,chainKey:chain.key});
     }
    }
   }
  }
  return {lamps,posts};
 }
 // Both directions have independent reflectors on two-way roads; one-way
 // carriageways have no coloured reverse-facing reflector.
 function guidePostView(post,viewerHeading){
  const r=roads[post.road];if(!r)return {face:"edge",color:null,width:.055};
  const f=roadFace(r.a,viewerHeading);
  if(f.face==="edge"||r.oneway&&f.face==="back")return {...f,color:null};
  const dir=f.face==="front"?1:-1;
  return {...f,color:post.side*dir>0?"red":"white",heading:direct(r,dir).a};
 }
 function guideReflectorColor(post,x,y,a=0){
  const r=roads[post.road];if(!r)return "white";
  const approach=(post.x-x)*r.dx+(post.y-y)*r.dy;
  const dir=r.oneway?1:Math.abs(approach)>.05?Math.sign(approach):Math.cos(a-r.a)>=0?1:-1;
  return post.side*dir>0?"red":"white";
 }
 function reflectorLight(x,y,a,post,beam){
  const facing=guidePostView(post,a);if(!facing.color)return 0;
  const dx=post.x-x,dy=post.y-y,f=Math.cos(a),s=Math.sin(a),ahead=dx*f+dy*s,lateral=Math.abs(-dx*s+dy*f);
  if(ahead<=0||ahead>=105||lateral>7.5)return 0;
  // Weak off-axis retroreflection is separate from the projected ground beam.
  const direct=beamAt(x,y,a,post.x,post.y,beam);
  const spill=.18*Math.max(0,1-ahead/105)*Math.max(0,1-lateral/7.5);
  return Math.min(1,(direct*1.25+spill)*Math.abs(facing.alignment));
 }
 // Covered drive-through bays on existing, connected parking aisles. The
 // numbered route graph, GPS access rules and legacy parking IDs stay intact.
 const wordCentres=[0,1,2,3,4,5,7,8,10,11].map((town,i)=>{
  const site=urbanSites.find(s=>s.town===town&&s.kind==="retail");
  const r=roads.find(r=>r.feature.siteId===site.id&&r.feature.siteAisle);
  const u=33,c=lane(r,1,u,4.5);
  return {...c,town,id:"word-"+town,label:"WORD · "+towns[town].name,number:i+1,road:r.id,u,a:r.a};
 });
 function wordTarget(id,index=def){
  const c=wordCentres.find(c=>c.id===id);if(!c)return null;
  const r=roads[c.road];if(!gpsAllowed(r,1,index)&&!gpsAllowed(r,-1,index))return null;
  return {x:c.x,y:c.y,u:c.u,road:r.id,site:id,label:c.label,station:null,gap:0,word:true};
 }
 function wordBay(g){
  for(const c of wordCentres){
   if(Math.abs(g.x-c.x)>8||Math.abs(g.y-c.y)>8)continue;
   const f=Math.cos(c.a),s=Math.sin(c.a),dx=g.x-c.x,dy=g.y-c.y;
   if(Math.abs(dx*f+dy*s)<=7.25&&Math.abs(dy*f-dx*s)<3.75)return c;
  }
  return null;
 }
 // Adapted scenarios with catalogue IDs, Ministry of Infrastructure, July 2026.
 // https://www.gov.pl/web/infrastruktura/jak-uzyskac-prawo-jazdy.
 // Text only. No referenced exam footage is necessary for the answer.
 // Explanations below and shuffled distractors belong to this training game.
 const wordBasics=[
  [13404,3,1,"Osoba z widoczną trudnością w poruszaniu się wchodzi na przejście. Czy masz być gotowy się zatrzymać?","Trzeba umożliwić jej bezpieczne przejście."],
  [13460,3,1,"Auto utknęło na torach i nie da się go usunąć. Czy należy niezwłocznie ostrzec maszynistę o zagrożeniu?","Jeśli usunięcie pojazdu jest niemożliwe, ostrzeż kierującego pojazdem szynowym."],
  [13464,3,0,"Półzapora właśnie zaczęła opadać. Czy wolno jeszcze wjechać na przejazd?","Zakaz obowiązuje już od początku opuszczania zapór."],
  [13522,3,1,"Poza pasami przechodzi osoba, która wyraźnie ma trudności z chodzeniem. Czy musisz się zatrzymać, żeby umożliwić jej przejście?","Szczególna ochrona tej osoby obowiązuje także poza przejściem."],
  [13540,3,1,"Omijasz pieszego stojącego przy jezdni. Czy musisz zwolnić, jeśli wymaga tego bezpieczeństwo?","Dobierz prędkość i odległość do warunków."],
  [13551,3,1,"Za miastem we mgle wyprzedzasz autem idącego pieszego. Czy należy dać krótkie sygnały klaksonem?","W takich warunkach poza obszarem zabudowanym ostrzega się podczas wyprzedzania i omijania."],
  [13560,3,0,"Czy jadąc z prędkością zgodną z limitem, możesz zignorować ryzyko utraty panowania nad autem?","Nawet poniżej limitu trzeba zachować kontrolę."],
  [13618,3,0,"Szlabany są podniesione. Czy możesz przejechać przez tory bez sprawdzenia, czy nadjeżdża pociąg?","Trzeba upewnić się, że nie zbliża się pojazd szynowy."],
  [8320,3,1,"Czy na jednokierunkowej jezdni można wyprzedzić tramwaj z lewej strony, gdy pozostałe warunki na to pozwalają?","Na jezdni jednokierunkowej ten manewr jest dopuszczalny."],
  [13553,3,0,"Na wspólnym przystanku bez wysepki stoi autobus. Czy wolno odciąć pasażerom dojście do niego przez jezdnię?","Zatrzymaj się tak, aby pozostawić pasażerom swobodne dojście."],
  [13463,3,1,"Czy w razie uwięzienia auta między zamkniętymi rogatkami można ratować się, wyłamując rogatkę?","Trzeba jak najszybciej opuścić strefę zagrożenia na torach."],
  [13623,3,1,"Czy przed wjazdem na tory należy również obserwować sygnały zapowiadające przejazd pociągu?","Zwróć uwagę na sygnalizację i inne oznaki zbliżania się pociągu."],
  [3187,2,0,"Czy mała dawka narkotyku poprawia ocenę zagrożeń na jezdni?","Substancje odurzające zaburzają ocenę sytuacji."],
  [3232,2,1,"Czy po alkoholu trudniej jednocześnie obserwować drogę i wykonywać manewry?","Alkohol zaburza podzielność uwagi."],
  [6318,2,0,"Czy po alkoholu pole widzenia kierowcy zawsze pozostaje bez zmian?","Alkohol może ograniczać pole widzenia."],
  [7465,2,1,"Parkujesz na pochyłości. Czy musisz zapobiec samoczynnemu zjazdowi pojazdu?","Zabezpiecz pojazd przed stoczeniem."],
  [13580,2,0,"Czy na nieoświetlonych zakrętach nocą jazda z prędkością równą limitowi zawsze jest bezpieczna?","Dobierz prędkość do zasięgu widzenia i przebiegu drogi."],
  [13592,2,1,"Czy przy dużej prędkości inni kierowcy mogą zauważyć Cię zbyt późno?","W krótkim czasie pokonujesz większą odległość."],
  [13593,2,1,"Czy przy 120 km/h sekunda zwłoki w hamowaniu oznacza ponad 30 metrów dodatkowej jazdy?","120 km/h to około 33,3 m na sekundę."],
  [13594,2,0,"Jedziesz 100 km/h. Czy w sekundę przejedziesz mniej niż 20 m?","Dzieląc 100 przez 3,6 otrzymujesz około 27,8 m/s."],
  [14107,2,0,"Czy na urządzeniu transportu osobistego wolno jechać wzdłuż zwykłej zebry dla pieszych?","Aby skorzystać z samej zebry, zejdź z urządzenia."],
  [3658,1,1,"Czy jako uczestnik wypadku musisz pomóc rannym, mimo że nie pracujesz w służbie zdrowia?","Udziel pomocy w granicach możliwości i wezwij służby."],
  [10805,1,1,"Czy polecenia uprawnionego pilota prowadzącego przejazd pojazdu nienormatywnego są dla Ciebie wiążące?","Pilot może kierować ruchem podczas takiego przejazdu."],
  [13604,1,0,"Czy na hulajnodze elektrycznej możesz zabrać drugą osobę?","Na hulajnodze elektrycznej nie wolno przewozić pasażera."],
  [13609,1,0,"Czy za pojazdem wolno ciągnąć osobę na rolkach?","Zakaz obejmuje osoby używające urządzeń wspomagających ruch."]
 ];
 // First option is the key before randomisation. A family label is used
 // for category-specific situations, * for common road safety skills.
 const wordSpecial=[
  [3573,3,"*","Widzisz potrącenie pieszego. Jak reagujesz?","Zatrzymuję się bezpiecznie, wzywam służby i pomagam.","Czekam na pierwszego świadka z apteczką.","Jadę dalej, jeżeli sprawca się zatrzymał."],
  [4578,3,"*","Dzwonisz na 112 po zderzeniu. Co pomoże wysłać właściwe służby?","Dokładna lokalizacja oraz liczba i stan rannych.","Wyłącznie dane ubezpieczycieli.","Ocena kosztu naprawy obu pojazdów."],
  [7461,3,"*","Na którym odcinku przy tej samej prędkości droga hamowania będzie na ogół najdłuższa?","Na lodzie.","Na suchym asfalcie.","Na suchym betonie."],
  [3629,3,"*","Jaki boczny odstęp zostawiasz, wyprzedzając motocykl?","Bezpieczny, co najmniej 1 m.","Wystarczy pół metra.","Wystarczy 80 cm, jeśli jadę powoli."],
  [3651,3,"*","Co wydłuży drogę zatrzymania, choć hamulce pozostają sprawne?","Dłuższa reakcja kierującego.","Wcześniejsze dostrzeżenie przeszkody.","Szybsza reakcja kierującego."],
  [13570,3,"*","Jak prędkość w chwili zderzenia wpływa na ryzyko obrażeń?","Większa prędkość może pogorszyć skutki.","Nie ma wpływu po zapięciu pasów.","Ma znaczenie tylko przy zderzeniu bocznym."],
  [2535,3,"*","Zaczyna padać, przyczepność maleje. Jaka reakcja jest właściwa?","Płynnie zwalniam.","Zbliżam się do poprzedzającego pojazdu.","Przyspieszam, aby skrócić czas jazdy w deszczu."],
  [6361,3,"*","Nocą używasz świateł drogowych. Co robisz, gdy z przeciwka nadjeżdża auto, które możesz oślepić?","Zmieniam światła na mijania.","Przełączam na pozycyjne.","Zostawiam drogowe do chwili minięcia."],
  [7446,3,"*","Stajesz w korku w tunelu. Ile wolnego miejsca musi pozostać przed Tobą do następnego pojazdu?","Minimum 5 m.","Minimum 1 m.","Minimum 3 m."],
  [3634,3,"*","Podwajasz prędkość przy identycznej przyczepności i opóźnieniu. Jak zmienia się sama droga hamowania?","Rośnie około czterokrotnie.","Podwaja się.","Wydłuża się o połowę."],
  [7447,2,"*","Która czynność podczas jazdy łamie zakaz używania telefonu?","Rozmowa z telefonem trzymanym w ręku.","Użycie sterowania głosowego bez trzymania telefonu.","Odsłuch komunikatu nawigacji."],
  [7445,2,"*","Czego nie wolno robić na drodze publicznej zimą?","Ciągnąć pojazdem sanek z dziećmi.","Zmniejszyć prędkości przed zakrętem.","Zwiększyć odstępu przy oblodzeniu."],
  [13561,2,"*","Jak rozpoznasz bezpieczną prędkość?","Pozwala panować nad pojazdem w danych warunkach.","Jest równa limitowi ze znaku.","Jest równa prędkości najszybszego pojazdu."],
  [13684,2,"*","Który wybór świadczy o rozważnej jeździe?","Zwiększam uwagę przed przejściem.","Zawsze utrzymuję maksymalną dozwoloną prędkość.","Przyspieszam przed zebrą."],
  [13569,1,"*","Co dzieje się z czasem dostępnym na reakcję na przeszkodę przy tej samej odległości i wyższej prędkości?","Jest krótszy.","Jest dłuższy.","Pozostaje taki sam."],
  [13562,1,"*","Widoczność przed Tobą gwałtownie spada. Jak dobierasz prędkość?","Uwzględniam odległość, na jaką widzę drogę.","Kieruję się wyłącznie limitem.","Równam do najszybszych pojazdów."],
  [6340,3,"B","Jak działają poduszki powietrzne?","Ograniczają obrażenia, współpracując z pasami.","Zastępują pasy.","Skracają hamowanie."],
  [7463,3,"B","Co daje ABS przy gwałtownym hamowaniu?","Pomaga zachować sterowność, ograniczając blokowanie kół.","Zawsze skraca hamowanie na każdej nawierzchni.","Sam wybiera tor ominięcia przeszkody."],
  [4362,3,"B","Kiedy po długim suchym okresie deszcz potrafi szczególnie zwiększyć ryzyko poślizgu?","Na początku, gdy woda miesza się z zabrudzeniami.","Dopiero po godzinie opadów.","Dopiero gdy deszcz ustanie."],
  [3859,2,"B","Podczas hamowania awaryjnego pedał pulsuje, działa ABS. Co robisz?","Utrzymuję zdecydowany nacisk.","Puszczam hamulec.","Szybko pompuję pedałem."],
  [3340,2,"B","Ruszanie autem z ręczną skrzynią. Jak używasz sprzęgła, żeby uniknąć szarpnięcia?","Stopniowo puszczam pedał.","Zdejmuję stopę gwałtownie.","Trzymam sprzęgło do końca wciśnięte."],
  [4593,1,"B","W czasie jazdy zapaliła się czerwona kontrolka ciśnienia oleju. Co najpierw?","Bezpiecznie zatrzymuję auto i gaszę silnik.","Jadę do celu na niższym biegu.","Zwiększam obroty silnika."],
  [7519,1,"B","Kiedy zwykle sprawdzasz olej bagnetem na równym podłożu?","Na zimnym silniku albo po odczekaniu zgodnie z instrukcją.","W trakcie przyspieszania.","Wyłącznie przy pracującym silniku."],
  [7518,1,"B","Kierunkowskaz miga nagle znacznie szybciej. Co sprawdzisz najpierw?","Czy wszystkie lampy kierunkowskazów działają.","Poziom płynu chłodzącego.","Stan hamulca postojowego."],
  [7592,3,"A","Jakie jest główne zadanie kombinezonu motocyklowego?","Ochrona ciała w razie upadku.","Usunięcie działania bocznego wiatru.","Zmniejszenie kąta pochylenia na łuku."],
  [7581,3,"A","Wymijasz motocyklem duży autobus. Na co szczególnie uważać?","Na zmianę siły i kierunku bocznego podmuchu.","Na samoczynne zablokowanie skrzyni biegów.","Na zgaśnięcie silnika od podmuchu."],
  [7577,3,"A","Musisz zdecydowanie zwolnić motocyklem na długim zjeździe. Jak to zrobisz?","Używam obu hamulców i korzystam z hamowania silnikiem.","Zjeżdżam na luzie i używam tylko tylnego hamulca.","Wyłączam silnik w trakcie jazdy."],
  [7510,2,"A","Jak połączysz dwa motocykle przy dozwolonym holowaniu?","Elastycznie, z możliwością szybkiego rozłączenia.","Sztywnym dyszlem.","Przywiązując linę do kierującego."],
  [7575,2,"A","Co zwykle dzieje się z użytecznym polem widzenia, gdy jedziesz motocyklem coraz szybciej?","Zawęża się.","Rozszerza się.","Rośnie tylko z prawej strony."],
  [6623,1,"A","Co sprawdzisz, zanim ruszysz motocyklem?","Obejrzę opony pod kątem uszkodzeń.","Poluzuję osie kół.","Spuszczę część powietrza z obu kół bez pomiaru."],
  [7553,1,"A","Co może spowodować zbyt wysokie ciśnienie w oponach motocykla?","Gorszą skuteczność hamowania.","Pewniejsze hamowanie w każdych warunkach.","Stały wzrost powierzchni styku z jezdnią."],
  [13040,3,"AM","Do jakiej prędkości konstrukcyjnie ograniczony jest motorower?","45 km/h.","60 km/h.","70 km/h."],
  [6527,3,"AM","Co silnie wpływa na długość hamowania motoroweru?","Stan i rodzaj podłoża.","Kolor klosza tylnej lampy.","Liczba lusterek."],
  [6553,2,"AM","Gdzie patrzeć, skręcając motorowerem na łuku?","W kierunku dalszego toru jazdy.","Tuż pod przednie koło.","Na zewnętrzny krawężnik przez cały zakręt."],
  [7573,2,"AM","Jak na prostej skutecznie zwolnić motorowerem z dwoma sprawnymi hamulcami?","Dozować siłę obu hamulców.","Użyć tylko tyłu.","Wyłącznie zamknąć gaz."],
  [7558,1,"AM","Jakie ryzyko niosą zużyte amortyzatory motoroweru?","Utrata stabilności na nierównościach.","Lepsza przyczepność na wybojach.","Wyłącznie większe zużycie paliwa."],
  [7731,3,"C","Co silnie wpływa na przyczepność ogumienia ciężarówki?","Stan i rodzaj nawierzchni.","Wysokość fotela.","Ustawienie lusterek."],
  [7728,3,"C","Nadzorujesz rozładunek swojej ciężarówki. Co wybierasz w tachografie?","Inną pracę.","Odpoczynek.","Prowadzenie pojazdu."],
  [7532,2,"C","Kiedy trzeba oznaczyć ładunek wystający przed obrys ciężarówki?","Przy każdym takim wystawaniu.","Tylko po zmroku.","Dopiero powyżej metra."],
  [7533,2,"C","Jakiego koloru chorągiewki użyjesz do oznaczenia wystającego z przodu ładunku ciężarówki?","Pomarańczowej.","Niebieskiej.","Zielonej."],
  [6827,1,"C","Jakie ryzyko stwarza ubytek oleju z ręcznej skrzyni biegów ciężarówki?","Uszkodzenie jej podzespołów.","Wzrost skuteczności hamowania.","Wzrost ciśnienia w ogumieniu."],
  [11490,1,"C","Czym grozi nieszczelny amortyzator w ciężarówce na wybojach?","Gorszym kontaktem koła z jezdnią.","Krótszym hamowaniem.","Lepszym tłumieniem drgań."],
  [6896,3,"D","Co powinien widzieć kierowca autobusu w ustawionych lusterkach bocznych?","Boki pojazdu i obszar za nim.","Jedynie boki nadwozia.","Wyłącznie tylne koła."],
  [6886,3,"D","Jaki odstęp jest wymagany między zorganizowanymi kolumnami autobusów?","Co najmniej 500 m.","Co najmniej 50 m.","Co najmniej 200 m."],
  [7536,2,"D","Ile gaśnic musi mieć autobus dłuższy niż 6 m?","Co najmniej dwie.","Wystarczy jedna.","Nie są wymagane."],
  [7663,2,"D","Co określa limit osób w przegubowym autobusie miejskim?","Liczba miejsc w dowodzie rejestracyjnym.","Liczba uchwytów.","Liczba drzwi."],
  [7767,1,"D","Po co w silniku Diesla autobusu stosuje się świece żarowe?","Aby ułatwić rozruch na zimno.","Aby chłodzić układ hamulcowy.","Aby zapalać mieszankę iskrą przy każdym cyklu."],
  [7765,1,"D","Jak dodatkowo zabezpieczyć autobus przed przetoczeniem przy zmianie koła?","Zastosować kliny pod przeciwległym kołem.","Zwolnić hamulec postojowy.","Włączyć światła postojowe."],
  [7607,3,"T","Cofasz ciągnikiem rolniczym z przyczepą. Jak kontrolujesz tor ruchu?","Obserwuję tył przez szybę oraz w lusterkach.","Patrzę wyłącznie na przednie koła.","Patrzę tylko w jedno lusterko."],
  [7608,3,"T","Czy blokada mechanizmu różnicowego powinna być włączona podczas jazdy ciągnikiem po krętej szosie?","Nie, grozi to uszkodzeniem układu.","Tak, zawsze na łukach.","Tak, jeśli ciągnę przyczepę."],
  [7635,2,"T","Których świateł w ciągniku należy unikać podczas gęstej mgły?","Drogowych.","Mijania.","Przednich przeciwmgłowych."],
  [6678,2,"T","Jaki bieg wybrać, ruszając ciągnikiem na lodzie?","Pozwalający ruszyć z możliwie małą siłą napędową na kołach.","Zawsze zapewniający maksymalną siłę na kołach.","Bieg neutralny."],
  [7626,1,"T","Który zestaw możesz prowadzić w Polsce z kategorią T?","Ciągnik rolniczy z dwiema przyczepami.","Autobus z przyczepą.","Samochód ciężarowy z naczepą."]
 ];
 const wordItems=new Map();
 for(const [id,weight,yes,text,why] of wordBasics)wordItems.set(id,{id,weight,text,why,options:["Tak","Nie"],correct:yes?0:1,basic:true});
 for(const [id,weight,family,text,...options] of wordSpecial)wordItems.set(id,{id,weight,family,text,options,correct:0,basic:false});
 const wordCategory=index=>{const cat=vehicle(index).cat;return cat==="AM"?cat:cat[0];};
 function wordExam(g,centre=null,now=Date.now(),rng=Math.random){
  const family=wordCategory(g.index),items=[...wordItems.values()];
  function mix(rows){
   for(let i=rows.length-1;i>0;i--){const j=clamp(Math.floor(rng()*(i+1)),0,i);[rows[i],rows[j]]=[rows[j],rows[i]];}
   return rows;
  }
  const pick=(filter,n)=>mix(items.filter(filter)).slice(0,n);
  const part=(basic,counts)=>mix(counts.flatMap((n,k)=>{
   const all=q=>q.basic===basic&&q.weight===3-k;
   if(basic)return pick(all,n);
   const specific=pick(q=>all(q)&&q.family===family,Math.min(n,k===2?1:2));
   return specific.concat(pick(q=>all(q)&&q.family==="*",n-specific.length));
  }));
  const questions=centre?[...part(true,[10,6,4]),...part(false,[6,4,2])]:
   mix([...pick(q=>[13540,13522,13404,13464,13560,13618,13580,13592,13593,13594,3658,7465].includes(q.id),5),
    ...pick(q=>q.id===3573||q.id===4578,2),...pick(q=>q.family===family&&q.weight===3,1),
    ...pick(q=>[7461,3651,13570,2535,6361,3634].includes(q.id),2)]);
  return {centre:centre?.id||null,family,ids:questions.map(q=>q.id),orders:questions.map(q=>q.basic?[0,1]:mix([0,1,2])),
   answers:[],start:now,since:now,reading:!!centre,selected:null};
 }
 function wordQuestion(a,index=a.answers.length){
  const q=wordItems.get(a.ids[index]);if(!q)return null;
  const order=a.orders[index];
  return {...q,options:order.map(i=>q.options[i]),correct:order.indexOf(q.correct),points:a.centre?q.weight:1};
 }
 function wordScore(a){
  let score=0,hits=0,base=0,missed=0;
  a.answers.forEach((choice,i)=>{const q=wordQuestion(a,i);if(choice===q.correct){score+=q.points;hits++;if(q.basic)base+=q.points;}if(choice===-1)missed++;});
  return {score,hits,base,missed,total:a.ids.length,max:a.centre?74:10,passed:a.centre?score>=68:null};
 }
 function wordTiming(a){
  const q=wordQuestion(a);
  if(!q||!a.centre)return null;
  const end=a.start+1500000;
  return {end,until:Math.min(end,a.since+(q.basic?a.reading?20000:15000:50000))};
 }
 function wordAdvance(a,now,manual=false){
  let changed=false;
  while(a.answers.length<a.ids.length){
   const time=wordTiming(a),expired=time&&now>=time.until;
   if(!manual&&!expired)break;
   const at=expired?time.until:now;manual=false;
   if(a.reading&&at<time.end){a.reading=false;}
   else{
    if(!expired&&a.selected==null)break;
    a.answers.push(a.selected??-1);a.selected=null;
    a.reading=!!(a.centre&&wordQuestion(a)?.basic);
   }
   changed=true;a.since=at;
  }
  return changed;
 }
 function restoreWord(g,state,now=Date.now()){
  g.wordHistory={};
  for(const c of [...wordCentres,{id:"review"}]){
   const h=state?.wordHistory?.[c.id],max=c.id==="review"?10:74;
   if(h&&Number.isInteger(h.score)&&h.score>=0&&h.score<=max&&["A","AM","B","C","D","T"].includes(h.family))g.wordHistory[c.id]={score:h.score,family:h.family};
  }
  const a=state?.wordQuiz;if(!a||g.freeDrive||g.accident||g.done)return;
  const required=a.centre===null,n=required?10:32;
  if(!required&&wordBay(g)?.id!==a.centre)return;
  const valid=Array.isArray(a.ids)&&a.ids.length===n&&new Set(a.ids).size===n&&Array.isArray(a.orders)&&a.orders.length===n&&
   Array.isArray(a.answers)&&a.answers.length<=n&&a.family===wordCategory(g.index)&&
   a.ids.every((id,i)=>{
    const q=wordItems.get(id),o=a.orders[i];
    return q&&(required||q.basic===(i<20))&&(!q.family||q.family==="*"||q.family===a.family)&&Array.isArray(o)&&o.length===q.options.length&&
     q.options.every((_,j)=>o.includes(j))&&(i>=a.answers.length||Number.isInteger(a.answers[i])&&a.answers[i]>=(required?0:-1)&&a.answers[i]<o.length);
   })&&[a.start,a.since].every(Number.isFinite)&&a.since>=a.start&&a.since<=now+2000;
  if(!valid){if(required)g.wordQuiz=wordExam(g,null,now);return;}
  const q=wordQuestion(a),reading=!!(q?.basic&&!required&&a.reading);
  const selected=!reading&&q&&Number.isInteger(a.selected)&&a.selected>=0&&a.selected<q.options.length?a.selected:null;
  g.wordQuiz={centre:a.centre,family:a.family,ids:a.ids,orders:a.orders,answers:a.answers,start:a.start,since:a.since,reading,selected};
  wordAdvance(g.wordQuiz,now);g.v=0;
 }
 function seriousCollision(a){
  // This impact only. Accumulated dents or a high-speed grazing swipe
  // must not turn a small parking scrape into a major accident.
  return !a?.noQuiz&&!!a?.impact&&a.impact.severity>=.65;
 }
 function gpsSiteTarget(id,index=def){
  if(typeof id==="string"&&id.startsWith("word-"))return wordTarget(id,index);
  const s=urbanSites.find(s=>s.id===id)||frontages.find(s=>s.id===id);if(!s)return null;
  if(s.kind==="cemetery"){const target=s.parentSite!=null?gpsSiteTarget(s.parentSite,index):gpsTarget(s.targetX,s.targetY,index);return target?{...target,label:s.label,site:s.id,gap:0}:null;}
  if(s.scenery&&s.homeAccesses?.length){const h=homeAccesses[s.homeAccesses[0]],r=roads[h.road],p=lane(r,1,h.entryU,0);if(gpsAllowed(r,1,index)||gpsAllowed(r,-1,index))return {road:r.id,u:h.entryU,...p,label:s.label||"Dom "+h.number,station:null,site:s.id,gap:0,propertyTarget:h.target};}
  if(s.kind==="maneuver"){const p=practicePadFor(index),r=p&&roads[p.road];if(!r)return null;const u=9,q=lane(r,1,u,0);return {road:r.id,u,...q,label:"Plac manewrowy · kat. "+p.cat,station:null,site:s.id,gap:0};}
  let best=null;
  for(const r of roadsNear(s.targetX,s.targetY,50)){
   if(r.feature.siteId!==s.id||!(r.feature.siteAisle||r.feature.siteDestination)||!gpsAllowed(r,1,index)&&!gpsAllowed(r,-1,index))continue;
   const p=projection(r,s.targetX,s.targetY);if(!best||p.dist<best.gap)best={road:r.id,u:p.u,x:r.A.x+r.dx*p.u,y:r.A.y+r.dy*p.u,label:s.label,station:null,site:s.id,gap:p.dist};
  }
  return best;
 }
 // A named-road target is a point on an allowed, reachable carriageway.
 function gpsRoadTarget(name,loc,index=def){
  if(!loc||typeof name!=="string")return null;
  const x=loc.r.A.x+loc.r.dx*loc.u,y=loc.r.A.y+loc.r.dy*loc.u;
  const list=roads.filter(r=>r.name===name&&(gpsAllowed(r,1,index)||gpsAllowed(r,-1,index))).map(r=>({r,p:projection(r,x,y)})).sort((a,b)=>a.p.dist-b.p.dist);
  let best=null;for(const {r,p} of list.slice(0,12)){const u=clamp(p.u,Math.min(20,r.len*.25),Math.max(r.len-20,r.len*.75)),t={road:r.id,u,x:r.A.x+r.dx*u,y:r.A.y+r.dy*u,label:name,station:null,gap:p.dist};const plan=gpsPlan(loc,t,index);if(plan&&(!best||plan.meters<best.meters))best={...t,meters:plan.meters};}
  return best;
 }
 function junctionManeuver(from,to){
  if(!from||!to||from.to!==to.from)return "straight";
  const a=from.r,b=to.r,delta=ang(to.a-from.a);
  if(!a.feature.roundabout&&b.feature.roundabout)return "roundabout";
  if(a.feature.roundabout&&!b.feature.roundabout)return "exit";
  if(a.feature.roundabout&&b.feature.roundabout)return "straight";
  if(a===b&&from.dir!==to.dir)return "uturn";
  if(from.to.edges.length<=2)return "straight";
  if(Math.abs(delta)>2.65)return "uturn";
  return Math.abs(delta)>.40?(delta>0?"right":"left"):"straight";
 }
 // A nearest-segment switch inside an intersection is not proof of turning.
 // Confirm the new branch only once the vehicle is moving along it, beyond the overlap.
 function playerJunctionManeuver(g,old,cur,previousHeading=g.a){
  if(!cur||g.v<0){g.pendingTurn=null;g.turnApproach=null;return null;}
  const q=direct(cur.r,cur.dir),prior=old&&direct(old.r,old.dir);
  // Remember a genuine incoming approach while the vehicle is aligned to it.
  // Perpendicular projections in the overlapping junction polygon must never
  // replace the incoming direction, even if they are the nearest centreline.
  if(prior){
   const fromD=old.dir===1?old.u:old.r.len-old.u,left=prior.r.len-fromD;
   if(left>=-1&&left<=35&&Math.abs(ang(previousHeading-prior.a))<=.30){
    const saved=g.turnApproach;
    const confirming=saved&&prior.from.id===saved.node&&prior.r.id!==saved.road&&g.pendingTurn?.node===saved.node&&fromD<Math.min(7,prior.r.len*.65);
    if(!confirming&&(!saved||saved.node!==prior.to.id||saved.road===prior.r.id)){
     g.turnApproach={road:prior.r.id,dir:prior.dir,node:prior.to.id,fromD,heading:saved?.node===prior.to.id&&saved.road===prior.r.id?saved.heading:previousHeading,signal:signalEvidence(g),age:signalAge(g)};
    }
   }
  }
  const incoming=g.turnApproach;if(!incoming){g.pendingTurn=null;return null;}
  if(q.from.id!==incoming.node){
   if(q.to.id!==incoming.node){g.pendingTurn=null;g.turnApproach=null;}
   return null;
  }
  const from=direct(roads[incoming.road],incoming.dir),kind=junctionManeuver(from,q);
  const entry=cur.dir===1?cur.u:cur.r.len-cur.u,threshold=Math.min(7,cur.r.len*.65);
  if(!["left","right","exit"].includes(kind)){
   g.pendingTurn=null;if(entry>=threshold){g.turnApproach=null;}return null;
  }
  if((from.r.station&&q.r.station)||g.turnNode===q.from.id){g.pendingTurn=null;g.turnApproach=null;return null;}
  if(!g.pendingTurn||g.pendingTurn.road!==cur.r.id||g.pendingTurn.dir!==cur.dir){
   g.pendingTurn={road:cur.r.id,dir:cur.dir,node:incoming.node,kind,fromRoad:incoming.road,fromDir:incoming.dir,fromD:incoming.fromD,signal:signalEvidence(g),age:signalAge(g)};
  }
  // Require a changed physical heading, not merely a different road ID.
  // Roundabout exits require a right signal even when the branch is tangent.
  if(entry<threshold||Math.abs(ang(g.a-q.a))>.30||g.v<.15||kind!=="exit"&&Math.abs(ang(g.a-incoming.heading))<.35)return null;
  const p=g.pendingTurn;
  // A signal at the observed beginning of the turn stays valid until that
  // same turn is completed; accept a correct signal during the turn too.
  const required=p.kind==="left"?-1:1;
  if(signalEvidence(g)===required)p.signal=required;
  g.pendingTurn=null;g.turnApproach=null;g.turnNode=p.node;
  return {...p,required:p.kind==="left"?-1:1};
 }
 function gpsLeg(r,dir,start,end){return {road:r.id,dir,start,end,meters:Math.max(0,end-start)};}
 // Conservative training routing: connected forward travel, not arbitrary U-turns.
 function gpsTransitionAllowed(from,to){
  return !!from&&!!to&&from.to===to.from&&!(from.r===to.r&&from.dir!==to.dir)&&Math.abs(ang(to.a-from.a))<=2.65;
 }
 function gpsPlan(loc,target,index=def,maxMeters=Infinity){
  if(!loc||!target||!gpsAllowed(loc.r,loc.dir,index))return null;
  const r=loc.r,dir=loc.dir,goalRoad=roads[target.road];if(!goalRoad||!Number.isFinite(target.u))return null;
  const d=clamp(dir===1?loc.u:r.len-loc.u,0,r.len),u=clamp(target.u,0,goalRoad.len);
  const goals=[1,-1].filter(v=>(!target.dir||target.dir===v)&&gpsAllowed(goalRoad,v,index)).map(v=>({q:direct(goalRoad,v),end:v===1?u:goalRoad.len-u}));
  if(!goals.length)return null;
  let best=maxMeters,directLegs=null,chosen=null;
  if(r===goalRoad&&(!target.dir||target.dir===dir)){const end=dir===1?u:r.len-u;if(end>=d-.001&&end-d<best){best=Math.max(0,end-d);directLegs=[gpsLeg(r,dir,d,Math.max(d,end))];}}
  const first=gpsLeg(r,dir,d,r.len),key=(r,dir)=>r.id*2+(dir===-1?1:0),origin=key(r,dir);
  // Local parking trips visit few segments. Avoid allocating a world-sized pair of arrays for each candidate.
  const dist=Number.isFinite(maxMeters)?Object.create(null):new Float64Array(roads.length*2).fill(Infinity);
  const prev=Number.isFinite(maxMeters)?Object.create(null):new Array(dist.length),heap=[];
  function push(id,cost){let i=heap.length;heap.push({id,cost});while(i){const p=(i-1)>>1;if(heap[p].cost<=cost)break;heap[i]=heap[p];i=p;}heap[i]={id,cost};}
  function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].cost<heap[c].cost)c++;if(heap[c].cost>=last.cost)break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;}
  dist[origin]=first.meters;push(origin,first.meters);
  while(heap.length){
   const {id,cost}=pop();if(cost!==dist[id])continue;if(cost>=best)break;
   const from=direct(roads[id>>1],id%2?-1:1),n=from.to;
   for(const end of goals)if(end.q.from===n&&gpsTransitionAllowed(from,end.q)&&cost+end.end<best){best=cost+end.end;chosen={id,end};directLegs=null;}
   for(const edge of n.edges){const nextDir=edge.A===n?1:-1;if(!gpsAllowed(edge,nextDir,index))continue;
    const to=direct(edge,nextDir);if(!gpsTransitionAllowed(from,to))continue;
    const next=key(edge,nextDir),nextCost=cost+edge.len;
    if(nextCost>=best||nextCost>=(dist[next]??Infinity))continue;
    dist[next]=nextCost;prev[next]={from:id,leg:gpsLeg(edge,nextDir,0,edge.len)};push(next,nextCost);
   }
  }
  let legs=directLegs;
  if(chosen){const path=[];let id=chosen.id;while(id!==origin){const p=prev[id];if(!p)return null;path.push(p.leg);id=p.from;}
   legs=[first,...path.reverse(),gpsLeg(goalRoad,chosen.end.q.dir,0,chosen.end.end)];
  }
  if(!legs)return null;
  let total=0;for(let i=legs.length-1;i>=0;i--){legs[i].after=total;total+=legs[i].meters;}
  return {target:{...target},legs,meters:total};
 }
 function gpsProgress(route,loc,cursor=0){
  if(!route||!loc)return null;
  const legs=route.legs,d=loc.dir===1?loc.u:loc.r.len-loc.u;
  let i=-1;
  // Direction and segment match prevent shortcuts across adjacent carriageways.
  for(let k=Math.max(0,cursor);k<legs.length;k++){const q=legs[k];if(q.road===loc.r.id&&q.dir===loc.dir&&d>=q.start-8&&d<=q.end+8){i=k;break;}}
  if(i<0)return null;
  const leg=legs[i],at=clamp(d,leg.start,leg.end),remaining=leg.end-at+leg.after;
  if(i===legs.length-1&&remaining<=6)return {cursor:i,at,remaining:0,distance:0,kind:"arrival",road:route.target.label};
  let distance=leg.end-at;
  for(let k=i;k<legs.length-1;k++){
   const a=legs[k],b=legs[k+1],ra=roads[a.road],rb=roads[b.road],from=direct(ra,a.dir),to=direct(rb,b.dir),delta=ang(to.a-from.a);
   if(!gpsTransitionAllowed(from,to))return null;
   let kind=junctionManeuver(from,to);
   if(kind==="straight"&&!ra.feature.roundabout&&!rb.feature.roundabout&&from.to.edges.length===2&&Math.abs(delta)>.48)kind=delta>0?"bend-right":"bend-left";
   if(kind!=="straight")return {cursor:i,at,remaining,distance,kind,road:rb.name};
   distance+=b.meters;
  }
  return {cursor:i,at,remaining,distance:remaining,kind:"straight",road:route.target.label};
 }
 // Internal progression only: these records never credit the redeemable course wallet.
 const GAME_LICENCE_POINTS=24;
 function drivingLicence(g,category=vehicle(g.index).cat){
  const record=g.licences?.[category];
  if(!record)return {category,status:"learning"};
  if(record.status==="licensed"&&Math.max(0,(g.legalPoints||0)-record.penaltyBaseline)>=GAME_LICENCE_POINTS){record.status="revoked";record.revokedAt=Math.max(0,g.worldT||0);}
  return {...record,category};
 }
 function hasDrivingLicence(g,category=vehicle(g.index).cat){return drivingLicence(g,category).status==="licensed";}
 function drivingLicenceLabel(g,category=vehicle(g.index).cat){const s=drivingLicence(g,category).status;return s==="licensed"?"uprawnienia w grze: zdobyte":s==="revoked"?"uprawnienia w grze: utracone — zdaj ponownie":"uprawnienia w grze: nauka";}
 function restoreDrivingLicences(g,saved){
  g.licences={};
  for(const category of [...new Set(R.vehicles.map(v=>v.cat))]){
   const r=saved?.licences?.[category];
   if(!r||!["licensed","revoked"].includes(r.status)||r.testVersion!==1||typeof r.routeId!=="string"||!/^[A-Z]{2}-[0-9]{3}$/.test(r.routeId)||r.routeId.length>45||![r.awardedAt,r.penaltyBaseline].every(Number.isFinite)||r.awardedAt<0||r.penaltyBaseline<0||r.penaltyBaseline>1e6)continue;
   g.licences[category]={status:r.status,testVersion:1,routeId:r.routeId,awardedAt:r.awardedAt,penaltyBaseline:r.penaltyBaseline,...(Number.isFinite(r.revokedAt)&&r.revokedAt>=0?{revokedAt:r.revokedAt}:{})};drivingLicence(g,category);
  }
 }
 function awardDrivingLicence(g,result){
  if(result?.phase!=="passed"||result.testVersion!==1||!result.timeMet||!R.vehicles.some(v=>v.cat===result.category)||typeof result.routeId!=="string"||!/^[A-Z]{2}-[0-9]{3}$/.test(result.routeId)||!Array.isArray(result.yardDone)||result.yardDone.length!==result.yardTasks?.length||result.technicalPassed?.length!==2||result.faults?.some(f=>f.critical))return false;
  g.licences??={};g.licences[result.category]={status:"licensed",testVersion:1,routeId:result.routeId,awardedAt:Math.max(0,g.worldT||0),penaltyBaseline:Math.max(0,g.legalPoints||0)};
  if(vehicle(g.index).cat===result.category){g.roadQuiz=null;g.practiceExam=null;}return true;
 }
 function fresh(index=def,reserve=false,spawn="city",bank=0){const v=vehicle(index);let x=14002.25,y=22450,a=-Math.PI/2;
  return {licences:{},world:WORLD_VERSION,index,spawn:"city",x,y,a,v:0,t:0,dist:0,score:100,events:[],over:0,clear:0,event:null,bank,done:false,braking:false,handbrake:false,signal:0,signalAt:0,mode:"touch",wrong:0,wrongFlag:false,off:false,blocked:null,approach:null,pedFlag:null,turnNode:null,hazardSeen:null,traffic:[],removedParked:[],worldT:0,weather:{kind:"clear",label:"Sucho",rain:0,cloud:0,mist:0,wet:0,grip:1},actorSeq:0,pass:null,passWarning:"",cycleGap:null,railFlag:null,mergeFlag:null,emergencyNext:600,emergencySeq:0,...F.fresh(v,reserve)};
 }
 function light(n,t,r){const p=(t+(n.id%4)*4)%44;return Math.abs(r.dy)>.7?(p<16?"green":p<19?"yellow":p<43?"red":"redyellow"):(p>=22&&p<38?"green":p>=38&&p<41?"yellow":p>=21&&p<22?"redyellow":"red");}
 function ped(c,t){const time=mod(t+c.phase,56),p=time%28,hurry=!!streetResponse&&c.id%11===2,span=hurry?5.7:10,walking=p>=5&&p<5+span,raw=walking?(p-5)/span:p>=5+span?1:0,ratio=time<28?raw:1-raw,s=(ratio-.5)*(c.r.width+4);return {id:c.id,road:c.r.id,d:c.d,x:c.x-c.r.dy*s,y:c.y+c.r.dx*s,a:c.r.a+(time<28?Math.PI/2:-Math.PI/2),v:walking?(c.r.width+4)/span:0,...(streetResponse?{look:!walking&&p<5?Math.sin(p*2.8)*1.08:0,jogging:hurry&&walking,role:c.id%11===5?"elder":"adult"}:{}),walkDistance:(Math.floor((t+c.phase)/28)+raw)*(c.r.width+4),walking,crossing:walking&&Math.abs(s)<c.r.width/2+1,entering:walking&&Math.abs(s)<c.r.width/2+1.5};}
 const nearby=(g,d=170)=>around(crossCells,g.x,g.y,d).filter(c=>Math.abs(g.x-c.x)<d&&Math.abs(g.y-c.y)<d);
 function crossingPeopleNear(g,d=170,raw=false){
  // Sidewalk loops, shoulder walkers and separate footpaths never enter a
  // crossing. Only the marked crossing stream feeds this query. The complete
  // set of walkers still participates in avoidance, contact and both cameras.
  const people=nearby(g,d).filter(c=>!casualtyUnavailable(g,c.id)).map(c=>ped(c,g.worldT??g.t));
  if(streetResponse)for(const p of people.slice())if(p.role==="elder"){
   const id="escort-"+p.id;
   if(!casualtyUnavailable(g,id)){
    const r=roads[p.road];people.push({...p,id,role:"adult",x:p.x+r.dx*.68,y:p.y+r.dy*.68,d:p.d+.68,
      [Math.sin(p.a-r.a)>0?"right":"left"]:[.09,Math.sin(p.a-r.a)>0?.35:-.35,1.06],look:p.walking?.24:p.look});
   }
  }
  return raw?people:people.map(p=>pedestrianPose(g,p));
 }
 // Player avatars have their own collision-checked movement. Include their
 // real position in traffic avoidance without inventing a crossing at the
 // parked car, or drawing another copy in the NPC pedestrian stream.
 function playerPedestriansNear(g,radius=200.001){
  const p=g.playerAvatar,parked=p?.parked;
  if(p?.version!==1||p.outside!==true||!parked||parked.index!==g.index||![p.x,p.y,parked.x,parked.y,parked.a].every(Number.isFinite)||Math.hypot(parked.x-g.x,parked.y-g.y)>.05||Math.abs(ang(parked.a-g.a))>.005||Math.hypot(p.x-g.x,p.y-g.y)>radius)return [];
  return roadsNear(p.x,p.y,12).flatMap(r=>{
   const q=projection(r,p.x,p.y);
   if(q.t<0||q.t>r.len||q.dist>r.width/2+.34)return [];
   return [{id:p.id||"player-avatar",player:true,x:p.x,y:p.y,road:r.id,d:q.u,side:q.side,crossing:true,entering:true}];
  });
 }
 function playerAvatarBody(g){
  const p=g.playerAvatar,s=p?.parked;
  if(p?.version!==1||p.outside!==true||!s||s.index!==g.index||![p.x,p.y,p.a,s.x,s.y,s.a].every(Number.isFinite)||Math.hypot(s.x-g.x,s.y-g.y)>.05||Math.abs(ang(s.a-g.a))>.005||Math.hypot(p.x-g.x,p.y-g.y)>200.001)return null;
  return {id:"player-avatar",kind:"pedestrian",playerAvatar:true,x:p.x,y:p.y,a:p.a,v:0,length:.68,width:.68,road:-1,dir:1};
 }
 function avatarOccupies(g,p,a,length,width){const body=playerAvatarBody(g);return !!body&&npcContact({...p,a,length:length+.12,width:width+.12},body);}
 // Local persistent pedestrian navigation. The same corrected positions feed
 // the physics, yielding logic and both cameras. No world/save format change.
 const pedestrianTrafficState=new WeakMap();
 function pedestrianClearance(p,b){
  const dx=p.x-b.x,dy=p.y-b.y,c=Math.cos(b.a),s=Math.sin(b.a);
  return Math.max(Math.abs(dx*c+dy*s)-b.length/2,Math.abs(-dx*s+dy*c)-b.width/2);
 }
 function pedestrianOutside(p,b,margin=.43){
  const c=Math.cos(b.a),s=Math.sin(b.a),dx=p.x-b.x,dy=p.y-b.y,u=dx*c+dy*s,v=-dx*s+dy*c,l=b.length/2+margin,w=b.width/2+margin;
  if(Math.abs(u)>=l||Math.abs(v)>=w)return p;
  const out=l-Math.abs(u)<w-Math.abs(v)?[u<0?-l:l,v]:[u,v<0?-w:w];
  return {...p,x:b.x+out[0]*c-out[1]*s,y:b.y+out[0]*s+out[1]*c};
 }
 function pedestrianAvoidance(raw,prior,bodies,dt){
  const margin=.40,near=bodies.filter(b=>Math.hypot(b.x-raw.x,b.y-raw.y)<Math.hypot(b.length,b.width)/2+9||prior&&Math.hypot(b.x-prior.x,b.y-prior.y)<Math.hypot(b.length,b.width)/2+9);
  let p=prior||raw;
  const clear=q=>near.every(b=>pedestrianClearance(q,b)>=margin-.001);
  for(let i=0;i<3;i++)for(const b of near)if(pedestrianClearance(p,b)<margin)p=pedestrianOutside(p,b,margin+.035);
  if(!clear(p)){
   if(prior&&clear(prior))p=prior;
   else{let safe=null;for(let radius=.15;radius<=3&&!safe;radius+=.15)for(let i=0;i<24;i++){const a=i*Math.PI/12,q={...p,x:p.x+radius*Math.cos(a),y:p.y+radius*Math.sin(a)};if(clear(q)){safe=q;break;}}if(safe)p=safe;}
  }
  const goalDist=Math.hypot(raw.x-p.x,raw.y-p.y),moving=raw.walking!==false&&!raw.seated,heading=Number.isFinite(raw.a)?raw.a:Math.atan2(raw.y-p.y,raw.x-p.x),speed=Math.max(.70,Math.min(2.15,raw.v||1.15)),step=Math.max(.001,dt)*speed;
  const goal=goalDist>.035?Math.atan2(raw.y-p.y,raw.x-p.x):heading;
  const crossing=!!(raw.crossing||raw.entering||prior?.crossing||prior?.entering);if(!near.length&&!prior?.adjusted)return {...raw,adjusted:false,gesture:null};
  const toward={x:p.x+Math.cos(heading)*1.35,y:p.y+Math.sin(heading)*1.35};
  const blocker=near.filter(b=>pedestrianClearance(p,b)<2.3&&pedestrianClearance(toward,b)<.65).sort((a,b)=>pedestrianClearance(p,a)-pedestrianClearance(p,b))[0];
  const gesture=crossing&&blocker&&pedestrianClearance(p,blocker)<1.7;
  if(blocker&&Math.abs(blocker.v||0)>.65){
   return {...raw,x:p.x,y:p.y,a:gesture?Math.atan2(blocker.y-p.y,blocker.x-p.x):heading,v:0,walking:false,walkDistance:prior?.walkDistance??raw.walkDistance,gesture:gesture?"protest":null,adjusted:true};
  }
  if(!blocker&&clear(raw)&&goalDist<=step*1.6+.06)return {...raw,adjusted:false,gesture:null};
  if(!moving&&goalDist<.06)return {...raw,x:p.x,y:p.y,walking:false,v:0,adjusted:true,gesture:gesture?"protest":null};
  const length=Math.min(step,Math.max(goalDist,blocker?step:0)),side=pedestrianIdentity(raw.id)%2?1:-1;
  let best=null;
  // Evaluate the whole short walking step, not merely its endpoint. This
  // keeps people outside car doors, bumpers and every articulated body.
  for(const delta of [0,side*.55,-side*.55,side*1.12,-side*1.12,side*Math.PI/2,-side*Math.PI/2,side*2.12,-side*2.12,Math.PI]){
   const angle=goal+delta,q={x:p.x+Math.cos(angle)*length,y:p.y+Math.sin(angle)*length};
   if(!clear(q)||!clear({x:(q.x+p.x)/2,y:(q.y+p.y)/2}))continue;
   const gap=Math.hypot(q.x-raw.x,q.y-raw.y),cost=gap+.025*Math.abs(delta)+.05*(prior?.a!==undefined?Math.abs(ang(angle-prior.a)):0);
   if(!best||cost<best.cost)best={...q,a:angle,cost};
  }
  if(!best||length<.002)return {...raw,x:p.x,y:p.y,a:gesture?Math.atan2(blocker.y-p.y,blocker.x-p.x):heading,v:0,walking:false,walkDistance:prior?.walkDistance??raw.walkDistance,adjusted:true,gesture:gesture?"protest":null};
  return {...raw,x:best.x,y:best.y,a:best.a,v:speed,walking:true,walkDistance:(prior?.walkDistance??raw.walkDistance??0)+length,adjusted:true,gesture:gesture?"protest":null,lookA:gesture?Math.atan2(blocker.y-p.y,blocker.x-p.x):undefined};
 }
 // Continuous stance/swing gait in distance space. The planted foot travels
 // backwards at ground speed; swing matches that tangent at both endpoints.
 function gaitFoot(phase,stride,duty,lift,strength=1){
  const q=mod(phase,1),amp=stride*duty*.5;
  if(q<duty)return {x:(amp-stride*q)*strength,z:0};
  const u=(q-duty)/(1-duty),u2=u*u,u3=u2*u;
  return {x:(-amp+2*amp*(3*u2-2*u3)-stride*(1-duty)*(u-3*u2+2*u3))*strength,z:lift*Math.sin(Math.PI*u)**2*strength};
 }
 // Solve a fixed-length two-segment limb toward its foot/hand target.
 // The chosen bend direction is projected into the plane normal to the limb.
 function gaitJoint(a,b,upper,lower,bend=1){
  const d=b.map((v,i)=>v-a[i]),dist=Math.hypot(...d),n=d.map(v=>v/Math.max(dist,1e-7));
  const len=clamp(dist,Math.abs(upper-lower)+.0001,upper+lower-.0001);
  const along=(upper*upper-lower*lower+len*len)/(2*len),h=Math.sqrt(Math.max(0,upper*upper-along*along));
  const raw=[bend,0,0].map((v,i)=>v-bend*n[0]*n[i]),mag=Math.hypot(...raw),u=mag>1e-6?raw.map(v=>v/mag):[0,0,1];
  return a.map((v,i)=>v+n[i]*along+u[i]*h);
 }
 function pedestrianPose(g,p){
  const state=pedestrianTrafficState.get(g),q=state?.people.get(p.id);
  const tracked=q&&Math.abs((g.worldT??g.t)-state.at)<.4&&(q.adjusted||q.reaction);
  const pose=tracked?{...p,...q}:p;
  const protest=g.pedestrianProtest;if(protest?.id===p.id&&protest.until>(g.worldT??g.t??0))return {...pose,gesture:"protest",lookA:Math.atan2(protest.y-pose.y,protest.x-pose.x)};
  return !tracked&&streetResponse?streetResponse(g,pose):pose;
 }
 // The avoidance solver stays authoritative. Rendering interpolates only a
 // short, verified clear segment from the previous tick, never through a car.
 function pedestrianVisualPose(g,p,t){
  const state=pedestrianTrafficState.get(g),pose=pedestrianPose(g,p);
  if(!state||!state.previous||!Number.isFinite(t)||Math.abs(t-state.at)>.25)return pose;
  const q=state.people.get(p.id),old=state.previous.people.get(p.id);
  if(!q||!old||!q.adjusted&&!old.adjusted||Math.hypot(q.x-old.x,q.y-old.y)>.40)return pose;
  const span=Math.max(.025,state.at-state.previous.at),f=clamp((t-state.at)/span,0,1);
  const v={...pose,x:old.x+(q.x-old.x)*f,y:old.y+(q.y-old.y)*f,a:old.a+ang(q.a-old.a)*f};
  if(state.bodies.some(b=>pedestrianClearance(v,b)<.32)||playerBodies(g).some(b=>pedestrianClearance(v,b)<.32))return pose;
  return v;
 }

 // World-space, ground-level pedestrian occupancy shared by the physics and both cameras.
 // No actor, recovery platform or solid building is treated as walkable ground.
 const pedestrianStaticBodies=new WeakMap();
 // Same local coordinates as the glazed shelter and its bench. Leave the
 // kerbward edge open and the area beside the timetable accessible.
 const busPartCache=new WeakMap();
 function busParts(x,y,radius){
  const bodies=[];
  for(const stop of busStopsNear(x,y,radius+9)){
   let parts=busPartCache.get(stop);
   if(!parts){
    const geo=busStopGeometry(stop);
    const box=(name,u,v,length,width,height)=>({...geo.local(u,v),a:geo.heading,
     id:'shelter-'+stop.id+'-'+name,length,width,height,v:0,occluderKind:'fixture',shelter:true,support:name==='seat'?null:'glass'});
    const rear=box('rear',0,1.05,6.2,.09,2.45);
    // The uprights are still bolted down after the glass has shattered.
    rear.frame=[-3.1,-1.55,0,1.55,3.1].map((u,i)=>({...box('frame'+i,u,1.035,.146,.13,2.45),support:null,material:'metal'}));
    parts=[rear,box('seat',-.56,.481,3.64,.602,1.05)];
    for(const side of [-1,1])parts.push(box('pane'+side,side*3.1,.35,.10,1.40,2.45));
    busPartCache.set(stop,parts);
   }
   for(const p of parts)if(Math.abs(p.x-x)<=radius+4&&Math.abs(p.y-y)<=radius+4)bodies.push(p);
  }
  return bodies;
 }
 // A spatial cache for real vertical obstacles only. Paint, kerbs and lamp
 // halos never block a traveller. The same coordinates are used for driving,
 // street life and walking; never rebuild geometry for an individual walker.
 // SI units. The anchored tube, secondary plate and car each contribute
 // inertia. These are tuning values for gameplay, not rated crash data.
 // work = plastic work to fold the support (J), spring = elastic threshold.
 const supports={
  sign:  {mass:13,work:1840,spring:90,flex:.115,period:.53,material:'metal'},
  signal:{mass:56,work:18900,spring:670,flex:.038,period:.79,material:'metal'},
  post:  {mass:3,work:355,spring:127,flex:.58,period:.34,material:'plastic'},
  lamp:  {mass:172,work:570000,spring:5400,flex:.021,period:1.1,material:'metal'},
  tree:  {mass:360,work:2700000,spring:1450,flex:.041,period:1.08,material:'wood'},
  glass: {mass:43,work:520,spring:41,flex:0,period:.25,material:'glass'}
 };
 function fixturePose(g,id,now=g.worldT){
  const d=g.fixtureDamage?.[id];
  if(!d||!Object.hasOwn(supports,d.kind))return null;
  const {x,y,dx,dy,kind,broken,fallen}=d,p=supports[kind],age=Math.max(0,now-d.at);
  const t=Math.min(1,age/d.time),phase=2*Math.PI*age/p.period;
  // Elastic motion starts at contact; a collapsed shaft bounces off the ground
  // instead of oscillating through it. A yielded base keeps its permanent set.
  let blend=t*(2-t);
  const landed=Math.max(0,age-d.time);
  // A fast bumper sweeps a yielding shaft forward immediately. The
  // contact migrates towards the fold as the tube tucks under the car.
  // Use elapsed impact time so a restored frame follows the same path.
  if(fallen&&d.foldSpeed&&t<1){
   const arc=x=>Math.atan2(x*(1+.75*x),.47);
   blend=Math.max(blend,arc(d.foldSpeed*age)/arc(d.foldSpeed*d.time));
  }
  // The heavy signal housing damps the bounce more than a thin sign.
  const rebound=!d.foldSpeed?.092:kind==='signal'?.003:.026;
  const angle=age>=2?d.end:fallen?d.start+(d.end-d.start)*blend-rebound*Math.abs(Math.sin(landed*21))*Math.exp(-landed*7):
   d.start+(d.end-d.start)*blend+d.flex*Math.sin(phase)*Math.exp(-phase*.48);
  const twist=d.spin0+(d.spin-d.spin0)*blend;
  // Constant curvature in the short yielding section at the mounting.
  // The support is vertical at the foot. The straight section above it
  // and the plate keep their original lengths and remain attached.
  const rolling=fallen&&d.foldSpeed;
  const hinge=kind==='tree'?1.08:kind==='lamp'?.62:kind==='post'?(rolling?.055:.22):kind==='signal'?(rolling?.11:.16):.085;
  // The metal below the bumper buckles first. The bend travels up the
  // tube with the leading bumper, stopping short of the plate. The two
  // straight portions keep their full combined length. At touchdown
  // both angles agree and only the fixed mounting curve remains.
  const push=rolling&&t<1?d.foldSpeed*age:0;
  const fold=push?Math.max(angle,Math.min(d.end,push*16)):angle;
  const flat=push?clamp(push+.05,0,kind==='signal'?2.4:kind==='post'?.79:1.28):0;
  const sc=Math.sin(fold),cc=Math.cos(fold);
  const ct=Math.cos(twist),st=Math.sin(twist);
  function point([px,py,z]){
   const u=(px-x)*dx+(py-y)*dy,v=(py-y)*dx-(px-x)*dy;
   const along=u*ct-v*st,across=u*st+v*ct;
   const curved=clamp(z,0,hinge),low=clamp(z-curved,0,flat),straight=z-curved-low;
   const mount=fold*curved/hinge,turn=straight>0?angle:mount;
   const c=Math.cos(turn),s=Math.sin(turn);
   const f=along*c+straight*s+low*sc+(Math.abs(fold)<1e-7?0:hinge*(1-Math.cos(mount))/fold);
   const h=straight*c-along*s+low*cc+(Math.abs(fold)<1e-7?curved:hinge*Math.sin(mount)/fold);
   return [x+f*dx-across*dy,y+f*dy+across*dx,Math.max(.006,h)];
  }
  return {x,y,dx,dy,angle,twist,age,point,broken,fallen,foldAt:flat?flat+hinge:0,material:p.material};
 }
 function restoreFixtureDamage(g,saved){
  const states=saved?.fixtureDamage;
  g.fixtureDamage={};
  if(!states||typeof states!=='object'||Array.isArray(states))return;
  for(const [id,d] of Object.entries(states).slice(-96)){
   if(!d||typeof d.kind!=='string'||!Object.hasOwn(supports,d.kind)||id.length>98||
     !/^(?:sign-|lamp-|post-|trunk-|shelter-)[\w.+-]+$/.test(id))continue;
   const {kind,x,y,dx,dy,at,time,start,end,spin0,spin,flex}=d;
   if(![x,y,dx,dy,at,time,start,end,spin0,spin,flex].every(Number.isFinite)||
      Math.abs(x)>SIZE+100||Math.abs(y)>SIZE+100||Math.abs(Math.hypot(dx,dy)-1)>.001||
      at<0||at>(g.worldT||0)+.05||time<.03||time>2||Math.abs(start)>1.6||end<0||end>1.58||
      Math.abs(spin)>1.6||Math.abs(spin0)>1.6||flex<0||flex>1.4)continue;
   const fallen=d.fallen===true&&end>1.18&&kind!=='glass'&&kind!=='lamp'&&kind!=='tree';
   g.fixtureDamage[id]={kind,x,y,dx,dy,at,time,start,end,spin0,spin,flex,fallen,broken:fallen||d.broken===true};
   if(fallen&&Number.isFinite(d.foldSpeed)&&d.foldSpeed>0&&d.foldSpeed<=90)g.fixtureDamage[id].foldSpeed=d.foldSpeed;
  }
 }
 function strikeSupport(g,b,a,hit){
  const kind=b.support,p=supports[kind],now=g.worldT,id=b.id;
  if(!p||hit.normal<.045)return null;
  const states=g.fixtureDamage??={},old=states[id],prior=old&&fixturePose(g,id);
  if(old&&now-old.at<.21&&hit.normal<.5)return null;
  const x=b.baseX??b.x,y=b.baseY??b.y,panel=hit.a.panel||a;
  const radius2=(panel.length**2+panel.width**2)/12;
  const vehicleMass=a.massKg/(1+hit.a.lever**2/radius2);
  const bumper=clamp(.21+.185*vehicle(g.index).height,.32,.96);
  const height=b.board?b.height:bumper;
  const extra=b.plateMass||0,rotInertia=(p.mass/3+extra)*(b.height||1)**2;
  const resistingMass=rotInertia/height**2;
  // A corner strike diverts energy into yaw. Lower contacts have less leverage.
  const drive=.5*vehicleMass*hit.normal**2;
  const gain=kind==='glass'?1:clamp(height/.51,.55,2.4);
  const section=kind==='tree'?clamp(((b.treeRadius||2.45)/2.45)**3,.22,4):1;
  const work=drive*gain/section,limit=p.work*(1+extra/p.mass*.33);
  const tangent=a.v*Math.sin(a.a-(a.driftSlip||0)-Math.atan2(hit.ny,hit.nx));
  const friction=clamp(tangent/(hit.normal+.15),-.28,.28);
  let dx=hit.nx-friction*hit.ny,dy=hit.ny+friction*hit.nx;
  const norm=Math.hypot(dx,dy);dx/=norm;dy/=norm;
  const residual=old?.end||0;
  const yieldAngle=kind==='glass'?0:Math.min(1.57,Math.max(0,(work-p.spring)/(limit-p.spring))*.98);
  const ux=dx*yieldAngle+residual*(old?.dx||0),uy=dy*yieldAngle+residual*(old?.dy||0);
  let end=Math.hypot(ux,uy);
  if(end>.0001){dx=ux/end;dy=uy/end;}
  const fallen=kind!=='glass'&&kind!=='lamp'&&kind!=='tree'&&end>=.98;
  end=fallen?1.544:Math.min(kind==='lamp'?.74:kind==='tree'?.15:.98,end);
  const broken=!!old?.broken||fallen||(kind==='glass'?work>=limit:(kind==='signal'||kind==='lamp')&&end>.095);
  const start=prior?prior.angle*(prior.dx*dx+prior.dy*dy):0;
  const flex=p.flex*Math.min(1.45,Math.sqrt(work/p.spring)*1.65);
  const spin0=prior?.twist||0;
  const torque=(hit.b.lever||0)/Math.max(.12,b.width)+.65*friction;
  let spin=clamp(spin0+torque*Math.min(1.6,yieldAngle+flex*.18),-1.24,1.24);
  if(fallen&&b.faceWidth){
   // As the lower rim meets the ground the plate rolls on its shaft.
   // A side-on strike must not flatten the lower half of a wide board.
   const axis=Math.atan2(dy,dx)-b.heading,roll=Math.atan(Math.tan(axis));
   const radius=b.faceWidth/2,clearance=kind==='signal'?.075:.039;
   const rimTurn=(kind==='signal'?.005:.016)/radius;
   spin=roll+clamp(spin-roll,-rimTurn,rimTurn);
   spin=clamp(spin,-1.57,1.57);
   const rim=radius*Math.abs(Math.sin(spin-axis))+clearance;
   // The curved mounting itself lifts the tube above the ground.
   const base=(kind==='signal'?.11:.085)*.60;
   end=Math.min(1.562,Math.atan2(b.elevation-b.faceHeight/2,Math.max(.008,rim-base)));
  }
  const foldSpeed=clamp(hit.normal,.045,90);
  const time=fallen?Math.min(clamp(.215*Math.sqrt(b.height/2.2)+Math.sqrt(rotInertia/Math.max(1,drive)),.135,.58),
   Math.max(.052,(b.height+.1)/foldSpeed)):
   clamp(Math.sqrt(rotInertia/Math.max(1,drive))*1.45,.075,p.period*.38);
  if(old)delete states[id];
  states[id]={kind,x,y,dx,dy,at:now,time,start,end,spin0,spin,flex,fallen,broken};
  if(fallen)states[id].foldSpeed=foldSpeed;
  const ids=Object.keys(states);
  if(ids.length>96)delete states[ids.find(k=>!states[k].end&&!states[k].broken&&now-states[k].at>2)||ids[0]];
  if(!fallen&&!(kind==='glass'&&broken))return {broken,material:p.material};
  // Once the support gives way, only the work of failure plus the energy
  // transferred into the released mass is taken out of the car.
  const yieldWork=Math.min(drive,limit/gain*Math.max(.05,1-residual/.98));
  const mass=kind==='glass'?p.mass*.32:Math.min(resistingMass,p.mass*3+extra*2);
  const lost=yieldWork+(drive-yieldWork)*(1-(vehicleMass/(vehicleMass+mass))**2);
  return {released:true,absorbedJ:lost,mass,broken,material:p.material,fallTime:fallen?time:0};
 }
 // Bodies in streetGrid are shared by all journeys. Instantiate only the bent
 // shafts in this journey. A flattened support is a tyre contact, not a wall.
 function damagedBody(g,b){
  const d=g.fixtureDamage?.[b.id];
  if(!d||d.kind!==b.support)return b;
  if(d.fallen||d.kind==='glass'&&d.broken)return null;
  if(!d.end)return b;
  const reach=Math.min(b.height*Math.sin(d.end),.65*Math.tan(d.end));
  return {...b,baseX:b.x,baseY:b.y,x:b.x+d.dx*reach*.5,y:b.y+d.dy*reach*.5,
   a:Math.atan2(d.dy,d.dx),length:b.length+reach,height:b.height*Math.cos(d.end)};
 }
 // Plates overhang the pole. A car may clear the bottom edge while the roof
 // or box of a tall vehicle catches it. The plate and pole have one hinge.
 function signPlate(g,b,roof){
  const x=b.baseX??b.x,y=b.baseY??b.y,d=g.fixtureDamage?.[b.id];
  const z=b.elevation,half=b.faceHeight/2;
  if(!d&&roof<z-half)return null;
  const pose=d&&fixturePose(g,b.id),a=b.heading+(pose?.twist||0);
  const centre=pose?pose.point([x,y,z]):[x,y,z],tilt=pose?.angle||0;
  const radius=b.faceWidth*.5,side=Math.sin(a)*(pose?.dx||0)-Math.cos(a)*(pose?.dy||0);
  if(centre[2]-half*Math.cos(tilt)-radius*Math.abs(side*Math.sin(tilt))>roof)return null;
  const vert=half*Math.sin(tilt),ax=-Math.sin(a)+side*(1-Math.cos(tilt))*(pose?.dx||0);
  const ay=Math.cos(a)+side*(1-Math.cos(tilt))*(pose?.dy||0);
  const heading=Math.atan2(-ax,ay);
  const normalTilt=pose?pose.dx*Math.cos(heading)+pose.dy*Math.sin(heading):0;
  const sideTilt=pose?pose.dy*Math.cos(heading)-pose.dx*Math.sin(heading):0;
  return {...b,board:true,x:centre[0],y:centre[1],baseX:x,baseY:y,a:heading,height:z,
   length:(b.support==='signal'?.17:.084)+2*Math.abs(vert*normalTilt),
   width:b.faceWidth*Math.hypot(ax,ay)+2*Math.abs(vert*sideTilt)};
 }
 const streetGrid=new Map();
 function fixedStreetBodies(x,y,radius){
  const range=Math.max(32,Math.ceil(radius/32)*32),cx=Math.round(x/16)*16,cy=Math.round(y/16)*16;
  const key=cx+":"+cy+":"+range;
  if(streetGrid.has(key))return streetGrid.get(key);
  const reach=range+16,items=busParts(cx,cy,reach);
  const {lamps,posts}=roadsideNear(cx,cy,reach);
  function pole(p,size,id,height,support){
   if(Math.abs(p.x-cx)>reach||Math.abs(p.y-cy)>reach)return;
   // Some long road segments overlap the mouth of a side street.
   // Never add an invisible blocker to the driving lane in this case.
   if(roadsNear(p.x,p.y,12).some(r=>projection(r,p.x,p.y).dist<r.width*.5+.22))return;
   const body={id,x:p.x,y:p.y,a:0,width:size,length:size,height,support,occluderKind:"fixture",v:0};
   if(p.barrier)body.barrier=true;
   if(p.code){
    const [w,h]=signBoardSize(p),unit=signWorldUnit(p);
    body.plateCode=p.code;
    Object.assign(body,{heading:p.heading??(p.r.a+(p.dir===-1?Math.PI:0)),elevation:height,
     faceWidth:w*unit,faceHeight:h*unit,plateMass:w*h*unit**2*6.7});
    if(support==='signal')body.object='sygnalizator';
   }
   items.push(body);
  }
  for(const p of lamps)pole(p,.21,p.id,p.height,'lamp');
  for(const p of posts)pole(p,.16,p.id,p.height,'post');
  for(const p of signsNear(cx,cy,reach))pole(p,.115,"sign-"+p.x+"-"+p.y,p.code==="S-1"?3.1:2.2,p.code==="S-1"?"signal":"sign");
  if(sceneryParts)items.push(...sceneryParts(cx,cy,reach));
  if(streetGrid.size>40)streetGrid.delete(streetGrid.keys().next().value);
  streetGrid.set(key,items);
  return items;
 }
 let dailyParts=null,sceneryParts=null,readingParts=false;
 function locationBodies(g,x,y,radius,skipDaily=false){
  const out=fixedStreetBodies(x,y,radius).filter(b=>Math.abs(b.x-x)<=radius+4&&Math.abs(b.y-y)<=radius+4);
  if(g.fixtureDamage)for(let i=out.length-1;i>=0;i--){
   if(!out[i].support)continue;
   const b=damagedBody(g,out[i]);
   if(b)out[i]=b;else out.splice(i,1,...(out[i].frame||[]));
  }
  if(dailyParts&&!skipDaily&&!readingParts){
   readingParts=true;
   try{for(const b of dailyParts(g,radius+Math.hypot(x-g.x,y-g.y)+5)||[]){
    if(Math.abs(b.x-x)<=radius+5&&Math.abs(b.y-y)<=radius+5)out.push(b);
   }}finally{readingParts=false;}
  }
  return out;
 }
 function streetSolids(g,radius=90){return locationBodies(g,g.x,g.y,radius);}
 // Time of first contact for every rigid member of a combination, including
 // a trailer swinging into a thin object outside the tractor's path.
 function buildingBodies(x,y,radius){
  const out=[];
  for(const b of around(homeBuildingCells,x,y,radius)){
   if(b.x>x+radius||b.x+b.w<x-radius||b.y>y+radius||b.y+b.h<y-radius)continue;
   const wall=!b.settlementDetail;
   out.push({id:b.id??("building-"+b.x+"-"+b.y),wall,object:wall?"ściana budynku":b.label||"przeszkoda",
    x:b.x+b.w/2,y:b.y+b.h/2,a:0,length:b.w,width:b.h,height:b.height,v:0});
  }
  return out;
 }
 function streetImpact(g,before,buildings=false,scene=g){
  const from=playerBodies(before),to=playerBodies(g);
  let hit=null;
  const step=Math.hypot(g.x-before.x,g.y-before.y),range=playerLength(g)+step+3,solids=streetSolids(scene,range);
  const roof=vehicle(g.index).height;
  for(let i=solids.length-1;i>=0;i--){
   const b=solids[i];
   if(!b.faceWidth||Math.abs(g.x-b.x)>range+b.faceWidth||Math.abs(g.y-b.y)>range+b.faceWidth)continue;
   const plate=signPlate(scene,b,roof);
   if(plate)solids.push(plate);
  }
  if(buildings)solids.push(...buildingBodies(g.x,g.y,range));
  for(const b of solids){
   for(let i=0;i<to.length;i++){
    const a=to[i],p=from[i],reach=a.length+Math.max(b.length,b.width)+step+1;
    if(!p||Math.abs(a.x-b.x)>reach||Math.abs(a.y-b.y)>reach)continue;
    if(npcContact(p,b)){
     // A restored game can already touch a new prop. Permit backing out.
     if(!npcContact(a,b)||(a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y)<=0)continue;
     return {t:0,b};
    }
    const t=personSweep(p,a,b,b);
    if(t!=null&&(!hit||t<hit.t))hit={t,b};
   }
  }
  return hit;
 }

 pedestrianSceneBodies.skipDaily=true;
 function pedestrianSceneBodies(g,x=g.x,y=g.y,radius=100,visualActors=null,playerPose=g,skipDaily=false){
  const out=[],ids=new Set();
  const add=(b,id=null)=>{
   if(!b||![b.x,b.y,b.a,b.length,b.width].every(Number.isFinite)||b.length<=0||b.width<=0)return;
   if(Math.hypot(b.x-x,b.y-y)>radius+Math.hypot(b.length,b.width)/2+4)return;
   if(id!=null){if(ids.has(String(id)))return;ids.add(String(id));}
   out.push(b);
  };
  const addActor=(n,p=n)=>{
   if(!n||!p||n.riderDetached)return;
   const a=Number.isFinite(p.a)?p.a:n.a;if(!Number.isFinite(a))return;
   const v=n.street||n.learner!==undefined?vehicle(n.trainingIndex):n.serviceType==="freight"?vehicle(truckIndex):null,profile=classicProfile(n.model);
   if(v?.trailer){for(const [i,b] of combinationBodies({...p,a},v,n.trailerState).entries())add({...b,kind:i?"trailer":n.kind,model:n.model,v:n.v||0,height:i?(v.type==="hgv"?3.5:v.type==="agricultural"?1.5:1.65):v.type==="motorcar"?1.55:v.height,occluderKind:"vehicle"},n.id==null?null:n.id+":"+i);return;}
   const height=n.height||profile?.height||v?.height||(n.kind==="tow"?2.5:n.kind==="tram"?3.1:n.kind==="bus"?3.1:n.kind==="farm"?3.4:n.kind==="emergency"?rescueInfo(n).height:1.5);
   add({...p,id:n.id,kind:n.kind,model:n.model,a,v:n.v||0,length:actorLength(n),width:actorWidth(n),height,towZ:n.towZ||0,occluderKind:"vehicle"},n.id);
  };
  for(const b of combinationBodies(playerPose,vehicle(g.index),g.trailerState)){const v=vehicle(g.index),height=!v.trailer?v.height:b.part==="trailer"?(v.type==="hgv"?3.5:v.type==="agricultural"?1.5:1.65):v.type==="motorcar"?1.55:v.height;add({...b,kind:b.part==="trailer"?"trailer":v.type,model:v.model,v:g.v||0,height:height||1.5,occluderKind:"vehicle"});}
  const actorList=visualActors||(skipDaily?(g.traffic||[]).map(n=>({n,p:{...npcPoint(n),a:npcHeading(n)}})):[...(g.traffic||[]).filter(n=>!recoveryControls(g,n.id)).map(n=>({n,p:{...npcPoint(n),a:npcHeading(n)}})),...accidentVehicles(g),...npcRecoveryVehicles(g),...yardVehicles(g)]);
  for(const item of actorList)addActor(item.n,item.p);
  if(g.pursuit)addActor(pursuitActor(g));
  for(const n of parkedNear(x,y,radius+12,g,skipDaily))if(!recoveryControls(g,n.id)&&g.accident?.wreck?.id!==n.id)addActor(n);
  for(const n of tramsNear({x,y,worldT:g.worldT??g.t},radius+18))addActor(n);
  for(const n of farmMachinesNear(g,x,y,radius+15))addActor(n);
  const support=!skipDaily&&g.roadSupport&&roadSupportView(g);if(support?.truck)addActor(support.truck);
  if(!visualActors||skipDaily)for(const b of locationBodies(g,x,y,radius,skipDaily))add(b,b.id);
  if(!visualActors)for(const bike of cyclePathRidersNear({x,y,worldT:g.worldT??g.t},radius+4)){
   add({...bike,width:.62,length:1.76,height:1.68,occluderKind:"vehicle"},bike.id);
  }
  for(const b of around(homeBuildingCells,x,y,radius+12)){
   if(![b.x,b.y,b.w,b.h,b.height].every(Number.isFinite)||b.height<.45)continue;
   if(visualActors&&b.settlementDetail&&["bench","picnic","sandbox","clothes"].includes(b.type))continue;
   let body=pedestrianStaticBodies.get(b);if(!body){body={x:b.x+b.w/2,y:b.y+b.h/2,a:0,length:b.w,width:b.h,height:b.height,v:0,occluderKind:b.settlementDetail?"fixture":"building"};pedestrianStaticBodies.set(b,body);}add(body);
  }
  return out;
 }
 function pedestrianGroundPose(p,bodies,margin=.34){
  if(!p||![p.x,p.y].every(Number.isFinite))return null;
  const near=bodies.filter(b=>Math.hypot(b.x-p.x,b.y-p.y)<=Math.hypot(b.length,b.width)/2+4);
  const clear=q=>near.every(b=>pedestrianClearance(q,b)>=margin-.0001);
  if(clear(p))return p;
  // Restore to nearby clear ground, never a roof or vehicle deck. Keep
  // off-road walkers off the carriageway and do not relocate distant actors.
  const onRoad=q=>roadsNear(q.x,q.y,12).some(r=>projection(r,q.x,q.y).dist<r.width/2+.12);
  const originallyOnRoad=onRoad(p);
  const safe=q=>clear(q)&&!["water","boundary"].includes(landAt(q.x,q.y))&&(originallyOnRoad||!onRoad(q));
  const base=Number.isFinite(p.a)?p.a:0;
  let candidate=p;
  for(let j=0;j<3;j++)for(const b of near)if(pedestrianClearance(candidate,b)<margin)candidate=pedestrianOutside(candidate,b,margin+.04);
  if(Math.hypot(candidate.x-p.x,candidate.y-p.y)<=3.15&&safe(candidate))return {...candidate,walking:false,v:0,groundAdjusted:true};
  for(const d of [.20,.40,.65,.95,1.35,1.8,2.4,3.15])for(let i=0;i<16;i++){
   const a=base+i*Math.PI/8,q={...p,x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)};
   if(safe(q))return {...q,walking:false,v:0,groundAdjusted:true};
  }
  return null;
 }

 // Work crews and residents are generated by the scenery module. Query its
 // world coordinates directly, independent of render culling, mirrors and FPS.
 let streetActors=options.streetActors,streetParking=null,streetResponse=null,streetHorn=null;
 function registerStreetActors(source,parking=null,response=null,horn=null,props=null,scenery=null){
  streetActors=source;streetParking=parking;streetResponse=response;streetHorn=horn;
  dailyParts=props;sceneryParts=scenery;streetGrid.clear();
 }
 // A walking capsule has a round footprint. Reserve space for non-route
 // actors (workers, people using tools and the local player) before steering
 // walkers. A walker should go round a neighbour, not wait until both overlap.
 const humanRadius=p=>(p.player||p.playerAvatar) ? .34 : (p.child||p.role==="child") ? .235 : .30;
 function crowdStep(raw,old,bodies,fixed,delta){
  const people=new Map(),grid=new Map(),pending=[];
  function insert(p){
   const key=Math.floor(p.x/3)*100000+Math.floor(p.y/3);
   let cell=grid.get(key);if(!cell)grid.set(key,cell=[]);
   cell.push(p);
  }
  for(const p of fixed)insert(p);
  for(const p of raw){
   const last=old?.people.get(p.id);
   const prior=last&&Math.hypot((last.routeX??last.x)-p.x,(last.routeY??last.y)-p.y)<3?last:null;
   const root=prior||p;
   const row={raw:p,x:root.x,y:root.y,a:p.a,v:p.v||0,id:p.id,child:p.child,prior,role:p.role};
   pending.push(row);insert(row);
  }
  for(const row of pending){
   const {raw:p,prior}=row;
   let dest=pedestrianAvoidance(p,prior,bodies,delta);
   const cx=Math.floor(row.x/3),cy=Math.floor(row.y/3),close=[];
   for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
    const bucket=grid.get(i*100000+j);
    if(bucket)for(const q of bucket)if(q!==row&&q.id!==p.id&&Math.abs(row.x-q.x)<2.35&&Math.abs(row.y-q.y)<2.35)close.push(q);
   }
   if(close.length){
    const radius=humanRadius(p),heading=p.a||0,dx=Math.cos(heading),dy=Math.sin(heading);
    const margin=q=>radius+humanRadius(q)+.025;
    const clear=(x,y)=>close.every(q=>(x-q.x)**2+(y-q.y)**2>=margin(q)**2-1e-6);
    const pace=Math.min(3,Math.max(.85,p.v||1.1))*delta;
    let shift=0,obstacle=null;
    for(const q of close){
     const rx=q.x-row.x,ry=q.y-row.y,forward=dx*rx+dy*ry,side=dx*ry-dy*rx;
     if(forward<=0||forward>1.95||Math.abs(side)>margin(q)+.08||!p.walking)continue;
     const closing=(p.v||1.1)-(q.v||0)*Math.cos((q.a||0)-heading);
     if(closing<=.09&&forward>margin(q)+.18)continue;
     // Keep right on a head-on approach. Both parties choose compatible
     // passing lines even when the direction of enumeration changes.
     const weight=(1.95-forward)/1.35*(margin(q)+.10-Math.abs(side));
     if(weight>Math.abs(shift)){shift=(side>.09?-1:1)*weight;obstacle=q;}
    }
    if(obstacle||!clear(dest.x,dest.y)||!clear(row.x,row.y)){
     const local=bodies.filter(b=>Math.abs(b.x-row.x)<(b.length+b.width)/2+2&&Math.abs(b.y-row.y)<(b.length+b.width)/2+2);
     const free=(x,y)=>clear(x,y)&&local.every(b=>pedestrianClearance({x,y},b)>=.355);
     const reach=prior?Math.min(pace,Math.hypot(dest.x-row.x,dest.y-row.y)+Math.abs(shift)):.0;
     const route=prior?Math.atan2(dest.y-row.y,dest.x-row.x):heading;
     let best=null;
     const tryPoint=(x,y,score)=>{
      if(best&&score>=best.score||!free(x,y))return;
      best={x,y,score};
     };
     if(shift||!clear(dest.x,dest.y)){
      const angle=shift?heading+clamp(shift*2.35,-1.24,1.24):route;
      const len=prior?Math.min(pace,Math.max(reach,Math.abs(shift)>.015?pace:0)):0;
      for(const a of [angle,route,heading+.72,heading-.72,heading+1.42,heading-1.42]){
       const x=row.x+Math.cos(a)*len,y=row.y+Math.sin(a)*len;
       tryPoint(x,y,Math.abs(ang(a-angle))+.2*Math.hypot(x-p.x,y-p.y));
      }
     }else tryPoint(dest.x,dest.y,0);
     tryPoint(row.x,row.y,3);
     // Only overlap on spawn or displacement by a moving obstacle needs
     // depenetration. Prefer the shortest clear step on the same pavement.
     if(!best)for(let ring=1;ring<=19&&!best;ring++)for(let k=0;k<16;k++){
      const a=heading+k*Math.PI/8,d=ring*.08;
      const x=row.x+Math.cos(a)*d,y=row.y+Math.sin(a)*d;
      tryPoint(x,y,Math.hypot(x-p.x,y-p.y));
     }
     if(best){
      const move=Math.hypot(best.x-row.x,best.y-row.y),walk=move>.005&&!!prior;
      dest={...dest,x:best.x,y:best.y,a:walk?Math.atan2(best.y-row.y,best.x-row.x):p.a,
       v:walk?Math.min(3.1,move/delta):0,walking:walk,adjusted:true,
       walkDistance:(prior?.walkDistance??p.walkDistance??0)+(walk?move:0)};
     }
    }
   }
   if(prior&&dest.adjusted&&bodies[0]&&Math.abs(bodies[0].v)>.03){
    const dx=dest.x-prior.x,dy=dest.y-prior.y,dist=Math.hypot(dx,dy);
    const limit=delta*clamp(p.v||1.15,1.15,2.15);
    if(dist>limit&&bodies.slice(0,bodies[1]?.part==="trailer"?2:1).some(b=>pedestrianClearance(prior,b)<.4)){
     dest.x=prior.x+dx*limit/dist;dest.y=prior.y+dy*limit/dist;
    }
   }
   row.x=dest.x;row.y=dest.y;
   dest.routeX=p.x;dest.routeY=p.y;
   people.set(p.id,dest);
  }
  return people;
 }
 function pedestrianTrafficTick(g,dt){
  const now=g.worldT??g.t??0,avatar=playerAvatarBody(g),focus=avatar||g;
  let old=pedestrianTrafficState.get(g);
  if(old&&(now<old.at||now-old.at>.55||old.index!==g.index||Math.hypot(focus.x-old.x,focus.y-old.y)>25))old=null;
  if(old&&now-old.at<.075)return;
  const delta=old?clamp(now-old.at,.025,.20):Math.max(.025,dt),radius=72;
  const bodies=pedestrianSceneBodies(g,focus.x,focus.y,radius+12);
  const world=avatar?{...g,x:focus.x,y:focus.y}:g;
  const raw=[],fixed=[],ids=new Set();
  const actors=streetActors?.(g,radius+Math.hypot(focus.x-g.x,focus.y-g.y)+4)||[];
  if(avatar)fixed.push(avatar);
  for(const p of [...actors,...walkersNear(world,radius,true),...crossingPeopleNear(world,radius,true),
   ...schoolChildrenNear(g,focus.x,focus.y,radius),...neighborhoodPlayNear(world,radius).children,
   ...streetWitnesses(g),...garbageWorkers(g),...recoveryDetails(g).workers]){
   if(!p||p.id==null||ids.has(p.id)||p.inCar||p.z>.55||Math.abs(focus.x-p.x)>radius+3||Math.abs(focus.y-p.y)>radius+3||casualtyUnavailable(g,p.id))continue;
   ids.add(p.id);
   if(p.daily!=null||p.seated||p.sunbathing||p.work||p.medic||p.officer)fixed.push(p);
   else raw.push(streetResponse?streetResponse(g,p):p);
  }
  const people=crowdStep(raw,old,bodies,fixed,delta);
  pedestrianTrafficState.set(g,{at:now,x:focus.x,y:focus.y,index:g.index,people,fixed,bodies,previous:old?{at:old.at,people:old.people}:null});
 }
 function walkingBodies(g,x,y,radius){
  const out=pedestrianSceneBodies(g,x,y,radius);
  pedestrianTrafficTick(g,.025);
  const state=pedestrianTrafficState.get(g);
  function add(p){
   if(p.playerAvatar||p.player||Math.abs(x-p.x)>radius||Math.abs(y-p.y)>radius)return;
   const size=2*humanRadius(p);
   out.push({x:p.x,y:p.y,a:0,id:p.id,length:size,width:size,v:0,person:true});
  }
  for(const p of state.people.values())add(p);
  for(const p of state.fixed)add(p);
  return out;
 }
 // Yield across the entire marked crossing, not just the vehicle's current
 // lateral lane. The stop target is measured from the FRONT bumper.
 // Art. 26(1) PoRD; distances/decelerations are simulation parameters.
 function pedestrianYield(r,dir,d,length,people,grip=1,width=1.85,lateral=null){
  let cap=Infinity,stop=Infinity;
  for(const p of people){
   if(p.road!==r.id||!p.crossing&&!p.entering&&!p.unsteady)continue;
   if(p.player||p.unsteady){
    // An avatar beside the road or in the other lane cannot hold all
    // traffic. Brake for their actual body in this vehicle's swept lane.
    const offset=Number.isFinite(lateral)?lateral:r.ramp||r.feature.roundabout||r.feature.homeDrive?0:r.feature.siteAisle?1.8:r.width*.25;
    const gap=p.side*dir-offset,next=gap+(p.unsteady?p.sideV*dir*.65:0);
    if(!Number.isFinite(gap)||gap*next>0&&Math.min(Math.abs(gap),Math.abs(next))>width/2+.54)continue;
   }
   const at=dir===1?p.d:r.len-p.d,remaining=at-d;
   if(remaining< -length/2||remaining>90)continue;
   const available=remaining-length/2-3;
   stop=Math.min(stop,available);
   cap=Math.min(cap,Math.sqrt(Math.max(0,2*2.4*grip*available)));
  }
  return {cap,stop};
 }
 // Separate rider and machine for training accidents. These are bounded
 // animation poses, not a biomechanical injury or impact prediction.
 function twoWheelKind(n){
  if(!n)return null;if(n.kind==="cycle"||n.kind==="cyclist")return "cyclist";
  const v=n.learner!==undefined?vehicle(n.trainingIndex):null,m=classicProfile(n.model);
  return ["motorcycle","moped","motorcyclist"].includes(n.kind)||["motorcycle","moped"].includes(v?.type)||["bike","heavybike","moped","scooter"].includes(m?.style)?"motorcyclist":null;
 }
 // Keep path and traffic IDs for removal, but snapshot the same actor the
 // player just saw. The renderer may know a resident's outfit or interpolated
 // gait that is not part of the path solver. No renderer references enter saves.
 function validSeatedPose(rig){
  const point=q=>Array.isArray(q)&&q.length===3&&q.every(n=>Number.isFinite(n)&&Math.abs(n)<3);
  return !!rig&&[rig.hip,rig.shoulder,rig.head].every(point)&&rig.hip[2]>.25&&rig.hip[2]<1.6&&
   [rig.look,rig.level,rig.nod].every(Number.isFinite)&&Array.isArray(rig.limbs)&&rig.limbs.length===2&&
   rig.limbs.every(arm=>arm&&[arm.root,arm.foot,arm.knee,arm.sh,arm.hand,arm.elbow].every(point));
 }
 function fallSnapshot(victim,at){
  const shown=options.fallActor?.(victim,at)??victim,record={};
  for(const key of ["residentId","outfitId","outfit","role","sex","child","backpack","work","officer","reflective","helmet","color","jogging","walking","v","walkDistance","gaitSpeed","gaitDistance","gaitPhase","unsteady","wobble","gestureBlend","gesture","z"]){
   const value=shown[key];
   if(typeof value==="string"||typeof value==="boolean"||Number.isFinite(value))record[key]=value;
  }
  if(Number.isFinite(shown.a))record.a=shown.a;
  if(Number.isFinite(shown.poseTime))record.poseTime=shown.poseTime;
  if(validSeatedPose(shown.seatedPose))record.seatedPose=shown.seatedPose;
  if(Number.isFinite(shown.initialRoll))record.initialRoll=shown.initialRoll;
  if(Number.isFinite(shown.x)&&Number.isFinite(shown.y)&&Math.hypot(victim.x-shown.x,victim.y-shown.y)<1.25){
   record.fallFromX=shown.x;record.fallFromY=shown.y;
  }
  return record;
 }
 // Resolve takeoff once. All cameras, shadows and replay use game seconds.
 // horizontal stores speed at release, contact launches the friction slide.
 function fallArc(speed,horizontal,drop,grip=1,riding=false){
  const vertical=clamp((speed-(riding?1:3))*(riding?.104:.112),0,2.55);
  const delay=(riding?.086:.157)-.049*clamp(speed/15,0,1);
  const flight=(vertical+Math.sqrt(vertical*vertical+19.62*drop))/9.81;
  const contact=delay+flight,slideV=horizontal*(.32+.11*clamp(speed/21,0,1));
  const slide=Math.min(.95,slideV/(9.81*.56*clamp(grip,.24,1)));
  const distance=horizontal*(delay*.5+flight)+.5*slideV*slide;
  return {vertical,drop,delay,contact,horizontal,slideV,slide,distance};
 }
 function fallMotion(v,seconds=v.fallElapsed||0){
  const q=v.arc,t=Math.max(0,seconds),x0=v.fallFromX??v.x,y0=v.fallFromY??v.y;
  if(!q||!validFallArc(q)){
   const phase=clamp(t/(v.fallDuration||.94),0,1),travel=1-(1-phase)**2;
   return {x:x0+(v.x-x0)*travel,y:y0+(v.y-y0)*travel,travel,phase,lift:0,airborne:0};
  }
  const dt=Math.max(0,Math.min(t,q.contact)-q.delay),after=Math.max(0,t-q.contact);
  const height=q.vertical*dt-4.905*dt*dt,slid=Math.min(q.slide,after);
  const run=q.horizontal*(Math.min(t,q.delay)**2/(2*q.delay)+dt);
  const distance=run+q.slideV*slid*(1-.5*slid/Math.max(.001,q.slide));
  const travel=t>=q.contact+q.slide?1:clamp(distance/q.distance,0,1);
  const phase=t<q.contact?.68*t/q.contact:.68+.32*clamp(after/.34,0,1);
  const airborne=clamp(q.vertical*1.25,0,1)*clamp(Math.min(dt/.085,(q.contact-t)/.13),0,1);
  const bounce=Math.max(0,after*(.38+.086*q.vertical-4.905*after));
  const lift=(after>0?-q.drop:height)+bounce;
  return {x:travel===1?v.x:x0+(v.x-x0)*travel,y:travel===1?v.y:y0+(v.y-y0)*travel,
   travel,phase,lift,airborne,bounce,contact:q.contact};
 }
 function validFallArc(q){
  return q&&[q.vertical,q.drop,q.delay,q.contact,q.horizontal,q.slideV,q.slide,q.distance].every(n=>Number.isFinite(n)&&n>=0&&n<=12)
   &&q.delay>.01&&q.contact>q.delay&&q.contact<1.2&&q.drop>.1&&q.drop<1.6&&q.slide<=1&&q.distance>.01&&q.vertical<3;
 }
 function makeTwoWheelFall(victim,bodies=[],at=0){
  const kind=victim.kind==="cyclist"?"cyclist":"motorcyclist",a=Number.isFinite(victim.a)?victim.a:0,origin={x:victim.x,y:victim.y},profile=classicProfile(victim.model),f=Math.cos(a),s=Math.sin(a);
  const length=kind==="cyclist"?1.8:victim.length||profile?.length||2.1,width=kind==="cyclist"?.65:victim.width||profile?.width||.8,height=kind==="cyclist"?1.1:victim.height||profile?.height||1.2;
  const nearest=bodies.slice().sort((b,d)=>Math.hypot(b.x-origin.x,b.y-origin.y)-Math.hypot(d.x-origin.x,d.y-origin.y))[0];
  const lateral=nearest?-(nearest.x-origin.x)*s+(nearest.y-origin.y)*f:0,side=Math.abs(lateral)>.02?-Math.sign(lateral):(pedestrianIdentity(victim.id)%2?1:-1);
  const safe=(p,margin)=>{for(let i=0;i<4;i++)for(const b of bodies)p=pedestrianOutside(p,b,margin);return p;};
  // The two-wheeler loses speed while sliding. Sweep a short, conservative
  // visual path so the fallen machine cannot slide through the struck body.
  const speed=Number.isFinite(victim.v)?Math.abs(victim.v):0,direction=victim.v<0?-1:1;
  const impactSpeed=Math.max(speed,Number.isFinite(victim.impactSpeed)?Math.abs(victim.impactSpeed):0);
  // A bike hit at a standstill used to fall in place even in a broadside.
  // Transfer the normal impulse in world space, retaining tangential speed.
  const hit=victim.damage,impulse=(hit&&at===hit.at)?clamp((hit.deltaKmh||0)/3.6,0,36):0;
  const bearing=a+(hit?.hitAngle??hit?.angle??0),ux=f*speed*direction-Math.cos(bearing)*impulse,uy=s*speed*direction-Math.sin(bearing)*impulse;
  const travelA=Math.atan2(uy,ux),slideSpeed=Math.min(impulse>0?6.2:4.1,Math.hypot(ux,uy)*.31);
  const target=slideSpeed**2/(2*5.4),start=safe(origin,.18);
  let machine=start;
  for(let i=1;i<=Math.ceil(target/.12);i++){
   const u=Math.min(target,i*.12),p={x:start.x+Math.cos(travelA)*u,y:start.y+Math.sin(travelA)*u};
   if(bodies.some(b=>pedestrianClearance(p,b)<.18||npcContact({...p,a,length:length+.1,width:width+.1},b)))break;
   machine=p;
  }
  const slide=Math.hypot(machine.x-start.x,machine.y-start.y),m={...machine,a,length,width};
  const bikeX=machine.x,bikeY=machine.y,twist=impulse?clamp((hit.yawRate||0)*.22,-.48,.48):0;
  const yaw=twist-side*(.14+.12*slide);
  let bikeA=ang(a+yaw);
  // Prevent a wheel from rotating back through the car after the slide.
  for(let i=0;i<5&&bodies.some(b=>npcContact({...m,a:bikeA},b));i++)bikeA=ang(a+yaw*(4-i)/5);
  m.a=bikeA;
  const lead=direction*(.18+Math.min(.9,speed*.056));
  const candidates=[side,-side].flatMap(sign=>[1.35,1.7,2.1].map(offset=>safe({x:bikeX-s*offset*sign+f*lead,y:bikeY+f*offset*sign+s*lead},.65)));
  const clear=p=>bodies.every(b=>pedestrianClearance(p,b)>=.60)&&pedestrianClearance(p,m)>=.62;
  const landing=candidates.find(clear)||safe({x:bikeX-s*side*1.85+f*.25,y:bikeY+f*side*1.85+s*.25},.65);
  const dx=landing.x-bikeX,dy=landing.y-bikeY,fallA=Math.atan2(dy,dx),actualSide=Math.sign(-dx*s+dy*f)||side;
  const actor=fallSnapshot(victim,at);
  const arc=fallArc(impactSpeed,clamp(Math.hypot(landing.x-start.x,landing.y-start.y)*1.64,1.35,7),
   clamp((actor.seatedPose?.hip?.[2]??.91)-.22,.45,1.1),winterAt(start.x,start.y,null,true).grip,true);
  return {id:victim.id,kind,x:landing.x,y:landing.y,a,fallA,fallFromX:start.x,fallFromY:start.y,role:"adult",...actor,arc,fallDuration:arc.contact+Math.max(.34,arc.slide),riderSeparation:true,helmet:true,at,collected:false,
   machine:{id:victim.id,impactSpeed,damage:cleanDamage(victim.damage),kind:kind==="cyclist"?"cycle":"motorcycle",model:profile?.id||victim.model||null,color:victim.color||profile?.color||"#778f90",x:bikeX,y:bikeY,a:bikeA,fromX:start.x,fromY:start.y,slideTime:Math.sqrt(2*slide/5.4),fromA:a,side:actualSide,length,width,height}};
 }
 function fallenMachinePose(v,elapsed){
  if(!v?.machine)return null;const m=v.machine,t=clamp(elapsed/((v.fallDuration||1.05)*.74),0,1),ease=t*t*(3-2*t);
  const remaining=m.slideTime?(1-clamp(elapsed/m.slideTime,0,1))**2:0;
  // Small unload and return after the handlebar touches the ground.
  const q=clamp((elapsed-(v.fallDuration||1.05)*.74)/.23,0,1);
  const bounce=Math.sin(q*Math.PI)*(.025+.065*Math.min(1,(m.impactSpeed||0)/15));
  const x=m.x+((m.fromX??m.x)-m.x)*remaining,y=m.y+((m.fromY??m.y)-m.y)*remaining;
  return {n:{...m,crashed:true,riderDetached:true,fallRoll:ease===0?0:m.side*(ease*1.43-bounce),v:0},p:{x,y,a:ang(m.fromA+ang(m.a-m.fromA)*ease)}};
 }
 function fallenPlayerBike(g){return fallenMachinePose(g.accident?.playerFall,g.accident?.arrivalElapsed||0);}
 function medicalCasualty(g){
  const v=g.accident?.victim;
  return v&&!v.collected&&Number.isFinite(v.x)&&Number.isFinite(v.y)?{...v,fallElapsed:g.accident.arrivalElapsed||0}:null;
 }
 function npcRiderFall(g,n){
  if(!n.crashed||!twoWheelKind(n)||g.accident?.victim?.id===n.id)return null;
  if(!n.riderFall){const p=npcPoint(n),training=n.learner!==undefined?vehicle(n.trainingIndex):null;n.riderFall=makeTwoWheelFall({...n,...p,a:npcHeading(n),kind:twoWheelKind(n),model:n.model||training?.model,height:training?.height,length:actorLength(n),width:actorWidth(n)},[],Number.isFinite(n.crashAt)?n.crashAt:g.worldT);}
  return {...n.riderFall,fallElapsed:Math.max(0,g.worldT-n.riderFall.at)};
 }
 function fallenTwoWheelers(g){
  const out=[],v=g.accident?.victim;if(v?.machine){const p=fallenMachinePose(v,g.accident.arrivalElapsed||0);if(p)out.push(p);}
  for(const n of g.traffic||[]){const r=npcRiderFall(g,n);if(r){const p=fallenMachinePose(r,r.fallElapsed);if(p)out.push(p);}}
  for(const r of g.npcRecovery||[])if(r.medical&&r.victim){
   const p=fallenMachinePose(r.victim,Math.max(5,g.worldT-r.victim.at));if(p)out.push(p);
  }
  return out;
 }
 function fallenRiders(g){
  const out=[],v=medicalCasualty(g);if(v)out.push(v);
  if(g.accident?.playerFall)out.push({...g.accident.playerFall,fallElapsed:g.accident.arrivalElapsed||0});
  for(const n of g.traffic||[]){const r=npcRiderFall(g,n);if(r)out.push(r);}
  for(const r of g.npcRecovery||[])if(r.medical&&r.victim&&!r.victim.collected)
   out.push({...r.victim,fallElapsed:Math.max(5,g.worldT-r.victim.at)});
  return out;
 }
 // ABC training only: PoRD and regulation Dz.U. 2019 poz. 2310.
 // Situation-based questions; stable IDs and original legal references.
 const roadQuizBank=[["Zatrzymałeś się na czerwonym S-1 przed linią P-14. Droga poprzeczna jest pusta. Kiedy możesz ruszyć za sygnalizator?","Po sygnale zezwalającym na wjazd lub odpowiednim poleceniu kierującego ruchem.","Po upewnieniu się, że nie ma ruchu poprzecznego ani pieszych.","Po odczekaniu jednego cyklu, jeśli sygnalizacja nadal nie zmienia koloru.","§95 ust. 1 pkt 3","Pusty wlot nie uchyla zakazu wjazdu na czerwonym."],["S-1 pokazuje jednocześnie czerwone i żółte światło. Jak przygotujesz dalszy przejazd?","Przygotuję pojazd do ruszenia, ale nie wjadę za sygnalizator do zielonego.","Wjadę za sygnalizator, jeśli skrzyżowanie jest już wolne.","Przekroczę linię zatrzymania i poczekam przed środkiem skrzyżowania.","§95 ust. 1 pkt 4","Czerwone z żółtym zapowiada zielone, lecz nadal zabrania wjazdu."],["Przed skrzyżowaniem masz zielone, a za nim luka jest krótsza od Twojego pojazdu. Gdzie czekasz?","Przed skrzyżowaniem do czasu, aż zmieszczę się za nim.","W obrębie skrzyżowania, jeśli nie zmienię zajmowanego pasa.","Za linią zatrzymania na przejściu, aby skorzystać z zielonego.","art. 25 ust. 4 pkt 1; §95 ust. 2","Zielone nie zezwala na wjazd bez możliwości opuszczenia skrzyżowania."],["STOP z linią P-12 znajduje się przed miejscem, z którego dobrze widać drogę poprzeczną. Jak wykonasz manewr?","Zatrzymam się przed linią, potem ostrożnie podjadę i ustąpię pierwszeństwa.","Zatrzymam się wyłącznie dalej, gdzie widzę drogę poprzeczną.","Zwolnię przy linii i zatrzymam się tylko przy nadjeżdżającym pojeździe.","§21 ust. 1–2; §89 ust. 1","Linia P-12 wyznacza miejsce obowiązkowego zatrzymania."],["Poza obszarem zabudowanym nie ma drogi dla pieszych, a pieszy korzysta z pobocza. Po której stronie powinien iść?","Lewą stroną drogi względem własnego kierunku marszu.","Prawą, tak jak pojazdy na sąsiednim pasie.","Stroną lepiej widoczną z miejsca, w którym wchodzi na pobocze.","art. 11 ust. 2","Przy korzystaniu z pobocza lub jezdni pieszy zasadniczo porusza się lewą stroną."],["Po zmierzchu pieszy idzie poboczem poza obszarem zabudowanym, pod latarniami. Nie korzysta z drogi dla pieszych ani drogi dla rowerów. Czy potrzebuje odblasku?","Tak, musi używać odblasku widocznego dla innych uczestników.","Nie, jeśli odcinek pobocza jest oświetlony latarniami.","Nie, jeśli ma jasną kurtkę dobrze widoczną z przodu.","art. 11 ust. 4a","Oświetlenie pobocza nie zastępuje obowiązkowego odblasku."],["Wyprzedzasz rower na wąskiej jezdni. Zmierzony odstęp boczny wyniósłby 0,9 m. Co robisz?","Czekam na warunki pozwalające zachować co najmniej 1 m.","Wyprzedzam po zmniejszeniu prędkości do 20 km/h.","Wyprzedzam, jeżeli rowerzysta utrzymuje stabilny tor.","art. 24 ust. 2","Prędkość i zachowanie rowerzysty nie obniżają ustawowego minimum odstępu."],["Pieszy wchodzi na przejście bez sygnalizacji z lewej strony i jeszcze nie dotarł do Twojego pasa. Jak postępujesz?","Zwalniam i ustępuję mu, jeśli przejazd naruszyłby jego pierwszeństwo.","Przejeżdżam przed nim, skoro nie dotarł jeszcze do mojego pasa.","Przejeżdżam, jeśli pieszy jest po przeciwnej stronie osi jezdni.","art. 26 ust. 1","Pierwszeństwo pieszego wchodzącego na przejście nie zależy od zajęcia Twojego pasa."],["Na dwupasowej jezdni zbliżasz się do niekierowanego przejścia; samochód obok jedzie wolniej. Czy możesz go wyprzedzić bez zmiany pasa?","Nie, zakaz obejmuje również wyprzedzanie bez zmiany pasa.","Tak, gdy nie przekraczam linii między pasami.","Tak, jeżeli na przejściu aktualnie nie ma pieszych.","art. 26 ust. 3 pkt 1","Wyprzedzanie nie wymaga zmiany pasa; zakaz przed przejściem nadal obowiązuje."],["Zamierzasz zmienić pas, a 10 m wcześniej znajduje się wjazd do posesji. Jak zasygnalizujesz manewr?","Zawczasu i wyraźnie, w sposób niebudzący wątpliwości co do zamiaru.","Po rozpoczęciu zmiany pasa, by nikt nie pomylił manewru z wjazdem.","Włączę sygnał dużo wcześniej i rozpocznę zmianę bez ponownej obserwacji.","art. 22 ust. 5","Sygnał ma być odpowiednio wczesny i czytelny; nie zastępuje kontroli otoczenia."],["Na równorzędnym skrzyżowaniu jedziesz prosto szerszą jezdnią, a z prawej wyjeżdża samochód węższą asfaltową drogą. Komu ustępujesz?","Samochodowi z prawej.","Samochód z węższej drogi ustępuje jadącemu prosto.","Ustępuję tylko, jeśli samochód z prawej wjechał pierwszy.","art. 25 ust. 1","Szerokość jezdni nie rozstrzyga pierwszeństwa na skrzyżowaniu równorzędnym."],["Skręcasz w lewo na równorzędnym skrzyżowaniu, z przeciwka samochód jedzie prosto. Twój kierunkowskaz działa od kilku sekund. Kto przejeżdża pierwszy?","Samochód jadący prosto.","Ja, jeżeli wcześniej zasygnalizowałem skręt.","Ja, jeśli dotarłem do skrzyżowania przed nim.","art. 25 ust. 1 PoRD","Sygnał kierunkowskazu nie zmienia obowiązku ustąpienia pojazdowi z przeciwka jadącemu prosto."],["Przy drodze leśnej widzisz A-18b. Jakiego zagrożenia dotyczy?","Możliwości pojawienia się dzikich zwierząt na drodze.","Miejsca przepędzania zwierząt gospodarskich.","Odcinka, na którym poruszają się wyłącznie pojazdy leśne.","§9","A-18b ostrzega o dzikich zwierzętach; A-18a dotyczy gospodarskich."],["Przed przejazdem przez wieś widzisz A-18a. Jak interpretujesz znak?","Ostrzega przed zwierzętami gospodarskimi mogącymi znaleźć się na drodze.","Ostrzega wyłącznie przed dziką zwierzyną na skraju lasu.","Ostrzega przed powolnymi pojazdami rolniczymi.","§9","Znak dotyczy zwierząt gospodarskich, nie maszyn rolniczych."],["Na drodze z dopuszczalną prędkością 90 km/h ustawiono zwykły znak ostrzegawczy inny niż A-7, bez tabliczki T-1. Jaka jest zasadnicza odległość od zagrożenia?","150–300 m.","50–150 m.","300–500 m.","§3 ust. 2–4","Dla limitu powyżej 60 km/h zasadniczy zakres wynosi 150–300 m."],["Na ulicy z limitem 50 km/h ustawiono A-7. Jaka jest typowa maksymalna odległość znaku od skrzyżowania?","25 m.","50 m.","100 m.","§3 ust. 3","Dla A-7 przy prędkości do 60 km/h obowiązuje odrębna reguła do 25 m."],["Pod znakiem ostrzegającym o nierównościach widzisz T-1 z napisem 300 m. Co oznacza ta liczba?","Odległość od znaku do miejsca niebezpiecznego.","Długość nierównego odcinka od miejsca ustawienia znaku.","Odległość do końca ograniczenia prędkości.","§3 ust. 4","T-1 wskazuje odległość do początku zagrożenia, a nie długość odcinka."],["Po deszczu widzisz mokrą jezdnię i poprzedzający samochód hamujący przed zakrętem. Jak zmieniasz jazdę?","Płynnie zmniejszam prędkość i zwiększam odstęp.","Zmniejszam prędkość, ale zostawiam suchy odstęp, bo oboje zwalniamy.","Utrzymuję prędkość, zwiększając odstęp dopiero po zakręcie.","art. 19 ust. 1–2","Ograniczona przyczepność i widoczność wymagają większego zapasu."],["Podczas powolnej jazdy w korku chcesz zmienić trasę, trzymając telefon w ręku. Kiedy możesz to zrobić?","Po zatrzymaniu w bezpiecznym miejscu poza sytuacją prowadzenia pojazdu.","Podczas toczenia się z prędkością pieszego.","W czasie chwilowego postoju w kolejce, trzymając telefon do kolejnego ruszenia.","art. 45 ust. 2 pkt 1","Zakaz dotyczy korzystania podczas jazdy z telefonu wymagającego trzymania go w ręku."],["Żółty S-1 zapala się, gdy jesteś 8 m od sygnalizatora i zatrzymanie wymagałoby gwałtownego hamowania. Co oznacza ten sygnał?","Zakaz wjazdu z wyjątkiem sytuacji, gdy bez gwałtownego hamowania nie można się zatrzymać.","Bezwzględny obowiązek zatrzymania niezależnie od odległości i możliwości.","Zezwolenie na wjazd, jeśli zdążę przed zapaleniem czerwonego.","§95 ust. 1 pkt 2","Wyjątek dotyczy sytuacji w momencie zapalenia żółtego, nie dowolnego przyspieszania."],["Wyjeżdżasz z posesji, z lewej samochód jedzie po drodze publicznej. Brak A-7. Kto ustępuje?","Ja, ponieważ włączam się do ruchu.","Kierowca samochodu, bo nadjeżdżam z jego prawej strony.","Ja tylko wtedy, gdy wyjazd ma nawierzchnię nieutwardzoną.","art. 17 ust. 1–2 PoRD","Wyjazd z posesji jest włączaniem się do ruchu niezależnie od znaku."],["Skręcasz w prawo w ulicę bez przejścia dla pieszych. Pieszy już przechodzi przez jej jezdnię. Co robisz?","Ustępuję pieszemu przed przecięciem jego toru.","Przejeżdżam, jeżeli pieszy nie jest na mojej połowie jezdni.","Zatrzymuję się tylko wtedy, gdy pieszy przechodzi po wyznaczonych pasach.","art. 26 ust. 2 PoRD","Przy skręcie w drogę poprzeczną obowiązek dotyczy także pieszego poza przejściem."],["Przed przejściem auto na sąsiednim pasie stoi, przepuszczając pieszego. Twój pas jest pusty. Jak jedziesz?","Nie omijam auta, czekam na możliwość zgodnego z prawem przejazdu.","Omijam powoli, jeśli dostrzegam pieszego po drugiej stronie.","Omijam, jeśli nie zmieniam pasa i nie przekraczam linii ciągłej.","art. 26 ust. 3 pkt 2 PoRD","Zakaz omijania pojazdu ustępującego pieszemu obejmuje tę sytuację."],["Masz zielony S-1, skręcasz w lewo, a z przeciwka na zielonym jedzie auto prosto. Czy możesz zakończyć skręt przed nim, jeśli wymagałoby to jego hamowania?","Nie, ustępuję mu pierwszeństwa.","Tak, gdy znajduję się już na środku skrzyżowania.","Tak, jeśli wcześniej zasygnalizowałem skręt.","art. 25 ust. 1 PoRD; §95","Ogólny zielony sygnał nie usuwa obowiązku ustąpienia pojazdowi jadącemu z przeciwka prosto."],["Rondo C-12 i A-7. Nadjeżdżający po obwiedni samochód nie sygnalizuje zjazdu. Jak oceniasz lukę?","Wjeżdżam tylko wtedy, gdy nie wymuszę istotnej zmiany jego prędkości lub toru.","Wjeżdżam, jeśli jego lewy kierunkowskaz nie jest włączony.","Wjeżdżam, gdy mój wlot leży z jego prawej strony.","§36 ust. 2; definicja ustąpienia pierwszeństwa PoRD","Pierwszeństwo na oznakowanym rondzie wynika z C-12 i A-7."],["Jedziesz w płynnym ruchu, bez zwężenia. Na docelowym pasie auto jest obok Ciebie. Kiedy możesz zmienić pas?","Po ustąpieniu temu pojazdowi i uzyskaniu bezpiecznej luki.","Gdy włączę kierunkowskaz na kilka sekund.","Gdy moja prędkość jest wyższa i mogę wjechać przed jego przód.","art. 22 ust. 4–5 PoRD","Zwykła zmiana pasa wymaga ustąpienia pojazdom jadącym po pasie docelowym."],["Na mokrej ekspresówce jedziesz 90 km/h, poza wyprzedzaniem, w odległości 45 m od auta. Jak oceniasz odstęp?","To minimum ustawowe, ale mokra nawierzchnia może wymagać większego odstępu.","45 m gwarantuje bezpieczne zatrzymanie przy każdej przyczepności.","Można zmniejszyć do 30 m, jeśli oba pojazdy jadą równie szybko.","art. 19 ust. 1–2 PoRD","Ustawowe minimum nie zastępuje odstępu odpowiedniego do warunków."],["Sarna stoi przy skraju lasu za A-18b. Druga sarna może być w pobliżu. Jak postąpisz?","Zwolnię przed miejscem zagrożenia i przygotuję się do zatrzymania.","Utrzymam prędkość, dopóki pierwsza sarna pozostaje poza jezdnią.","Przyspieszę po minięciu pierwszej sarny, zakładając że ryzyko minęło.","art. 3 i 19 PoRD; §9","Zwierzęta mogą pojawić się nagle lub grupowo."],["Kot wbiega na jezdnię, z przeciwka nadjeżdża pojazd. Jak ograniczasz ryzyko?","Hamuję z kontrolą toru; omijam tylko przy bezpiecznej przestrzeni.","Natychmiast skręcam na przeciwny pas, bo hamowanie potrwa dłużej.","Zachowuję prędkość do ostatniego momentu, licząc na ucieczkę zwierzęcia.","art. 3 i 19 PoRD — bezpieczna reakcja na zagrożenie","Unikanie przeszkody nie może tworzyć większego zagrożenia."],["Zapory kolejowe są podniesione, ale za torami mieści się tylko połowa zestawu. Gdzie czekasz?","Przed przejazdem, aż cały zestaw będzie mógł go opuścić.","Na torach, jeśli przód zestawu zmieści się za nimi.","Za rogatką, jeżeli ostatni wagon przejechał przed chwilą.","art. 28 ust. 3 pkt 2 PoRD","Zakaz wjazdu przy braku miejsca dotyczy całego pojazdu lub zestawu."],["Na ekspresówce minąłeś zjazd o 30 m; pas awaryjny jest wolny. Jak skorygujesz trasę?","Do kolejnego dozwolonego zjazdu jadę dalej.","Cofnę pasem awaryjnym, obserwując lusterka.","Zatrzymam się i zawrócę na najbliższej przerwie technicznej.","art. 23 ust. 2 PoRD","Cofanie i zawracanie na drodze ekspresowej są zabronione."],["Autobus na oznaczonym przystanku w obszarze zabudowanym sygnalizuje wyjazd, a jesteś za nim. Jak reagujesz?","Zwalniam, a w razie potrzeby zatrzymuję się, żeby umożliwić bezpieczny wyjazd.","Utrzymuję prędkość, bo autobus zawsze ma obowiązek czekać.","Omijam autobus, dopóki nie przekroczył krawędzi swojego pasa.","art. 18 ust. 1 PoRD","Przepis wymaga umożliwienia autobusowi wyjazdu bez tworzenia zagrożenia."],["Na równorzędnym skrzyżowaniu bez świateł z lewej nadjeżdża tramwaj, Ty jedziesz prosto. Kto ma pierwszeństwo?","Tramwaj, jako pojazd szynowy w tej sytuacji.","Ja, bo tramwaj nadjeżdża z lewej strony.","Ja, jeśli tramwaj skręca, a mój kierunek jest prosty.","art. 25 ust. 2 PoRD","Pojazd szynowy ma szczególną pozycję na skrzyżowaniu równorzędnym."],["Pieszy jest już na niekierowanym przejściu przed tramwajem. Jak powinien zachować się motorniczy?","Ustąpić pieszemu znajdującemu się na przejściu.","Przejechać, bo wyjątek dla tramwaju obejmuje wszystkich pieszych.","Ustąpić tylko wtedy, gdy pieszy znajduje się dokładnie na szynie.","art. 26 ust. 1a PoRD","Wyjątek dotyczący wchodzącego na przejście nie znosi pierwszeństwa pieszego już na nim."],["Cofasz furgonetką, a kamera nie obejmuje obszaru tuż za jednym narożnikiem. Jak zapewnisz widoczność?","Zapewnię pomoc innej osoby, jeśli nie mogę dostatecznie widzieć przestrzeni.","Zastosuję bardzo małą prędkość zamiast pomocy.","Będę cofał tylko na podstawie czujników i sygnału dźwiękowego.","art. 23 ust. 1 pkt 3 PoRD","Przy braku dostatecznej widoczności przepisy wymagają pomocy innej osoby."],["Auto z tyłu wyprzedza Cię, a ograniczenie prędkości właśnie się kończy. Czy możesz przyspieszyć?","Nie zwiększam prędkości podczas wyprzedzania ani bezpośrednio po nim.","Przyspieszam do nowego limitu, skoro nie wymuszam zmiany pasa.","Przyspieszam, gdy przednia oś wyprzedzającego minęła moje auto.","art. 24 ust. 6 PoRD","Zakaz zwiększania prędkości dotyczy trwania i bezpośredniego zakończenia manewru."],["Na drodze z P-4 jedzie powolny ciągnik. Z przeciwka nic nie nadjeżdża. Jak wyprzedzisz?","Poczekam na odcinek, gdzie manewr jest legalny i bezpieczny.","Przekroczę linię, jeśli całą jezdnię widać na wystarczającą odległość.","Przekroczę linię tylko kołami po lewej stronie pojazdu.","§86 ust. 5","P-4 zakazuje przejeżdżania przez linię i najeżdżania na nią."],["Rowerzysta znajduje się już na niekierowanym przejeździe, ale jeszcze nie na Twoim pasie. Co robisz?","Zachowuję szczególną ostrożność i ustępuję mu pierwszeństwa.","Jadę przed nim, jeśli na moim pasie przejazd jest jeszcze pusty.","Ustępuję tylko przy znakach A-7 i D-6b razem.","art. 27 ust. 1 PoRD","Pierwszeństwo rowerzysty na przejeździe nie ogranicza się do pojedynczego pasa."],["We mgle limit wynosi 90 km/h, lecz widoczność jest znacznie krótsza. Na czym opierasz decyzję?","Na możliwości zatrzymania w widocznej przestrzeni, przyczepności i innych warunkach.","Na samym limicie, jeśli jadę z włączonymi światłami mijania.","Na prędkości poprzedzającego pojazdu, jeśli jego światła są widoczne.","art. 19 ust. 1 i art. 30 PoRD","Dopuszczalna prędkość nie jest automatycznie bezpieczna."],["Masz pierwszeństwo, ale auto z drogi podporządkowanej nie zwalnia i widać ryzyko kolizji. Jak reagujesz?","Podejmuję bezpieczne działanie zapobiegające zderzeniu.","Kontynuuję jazdę, bo drugi kierowca ma obowiązek się zatrzymać.","Zwiększam prędkość, aby wcześniej opuścić jego tor.","art. 3 i 4 PoRD","Zasada ograniczonego zaufania i obowiązek unikania zagrożenia obowiązują także mającego pierwszeństwo."]];
 const practiceExamBank=[["Po użyciu nawiewu widzisz drogę przez środek przedniej szyby, ale boczne szyby są nadal zaparowane. Czy pojazd jest gotowy do ruszenia?","Nie, trzeba przywrócić widoczność niezbędną do obserwacji drogi.","Tak, jeśli przed wyjazdem sprawdzę tylko wewnętrzne lusterko.","Tak, pod warunkiem pozostawienia nawiewu na najwyższym biegu.","art. 66 PoRD","Widoczność jest potrzebna już przy wyjeździe, także podczas skręcania."],["Pod pojazdem widzisz świeży wyciek, poziom płynu hamulcowego jest poniżej MIN. Co zrobisz?","Nie rozpocznę jazdy do usunięcia przyczyny wycieku.","Uzupełnię płyn i pojadę, jeżeli kontrolka zgaśnie.","Sprawdzę hamowanie przy małej prędkości i podejmę decyzję w trasie.","art. 66 PoRD","Uzupełnienie płynu nie usuwa nieszczelności."],["Opona ma prawidłowe ciśnienie i bieżnik, ale na boku widać wybrzuszenie. Jak oceniasz jej stan?","Nie jest gotowa do jazdy; wymaga fachowego sprawdzenia i wymiany.","Jest bezpieczna, dopóki ciśnienie pozostaje zgodne z tabliczką.","Można jej używać na krótkich odcinkach przy niższej prędkości.","art. 66 PoRD","Wybrzuszenie może oznaczać uszkodzenie struktury opony."],["Po dłuższej jeździe ciśnienie w ciepłej oponie jest wyższe od wartości dla zimnej. Kiedy porównasz je z zaleceniem producenta?","Po ostygnięciu opony, zgodnie z instrukcją.","Od razu spuszczę powietrze do wartości podanej dla zimnej opony.","Porównam z maksymalnym ciśnieniem na boku opony.","Bezpieczne przygotowanie pojazdu","Temperatura wpływa na ciśnienie; nie należy korygować rozgrzanej opony według wartości dla zimnej."],["Czerwona kontrolka ciśnienia oleju nie gaśnie po uruchomieniu silnika. Jaka jest właściwa reakcja?","Wyłączę silnik w bezpiecznym miejscu i wyjaśnię przyczynę.","Pozostawię silnik na biegu jałowym, dopóki kontrolka sama nie zgaśnie.","Uzupełnię olej przy pracującym silniku i od razu ruszę.","Bezpieczne przygotowanie pojazdu","Czerwona kontrolka może sygnalizować brak właściwego smarowania."],["Samochód stoi na pochyłości po długiej jeździe. Jak wiarygodnie sprawdzisz olej bagnetem?","Ustawię go na równym podłożu i zastosuję czas oraz metodę z instrukcji.","Odczytam poziom na pochyłości zaraz po wyłączeniu silnika.","Odczytam poziom przy pracującym silniku, żeby pompa rozprowadzała olej.","Zał. 1, tabela 2 — przygotowanie do jazdy","Warunki pomiaru wpływają na wynik; stosuj instrukcję producenta."],["Po przegrzaniu silnika zbiornik płynu chłodzącego jest gorący. Jak sprawdzisz poziom?","Poczekam na ostygnięcie i zastosuję bezpieczną procedurę producenta.","Odkręcę korek stopniowo, gdy wskaźnik zacznie spadać.","Odkręcę korek przy pracującym silniku, aby wyrównać ciśnienie.","Zał. 1, tabela 2 — przygotowanie do jazdy","Gorący układ może być pod ciśnieniem i powodować oparzenia."],["Spryskiwacze nie działają, choć zbiornik jest pełny. Na trasie jest błoto pośniegowe. Co robisz?","Usuwam usterkę przed jazdą, bo widoczność może szybko się pogorszyć.","Ruszam, jeśli szyby są obecnie czyste.","Używam samych wycieraczek, ponieważ płynu w zbiorniku nie brakuje.","Zał. 1, tabela 2 — przygotowanie do jazdy","Pełny zbiornik nie gwarantuje działania układu spryskiwaczy."],["Po ustawieniu fotela w lewym lusterku widzisz głównie własne drzwi. Jak ustawisz lustro?","Tak, by obejmowało obszar obok i za pojazdem, z niewielkim odniesieniem do boku.","Tak, by widzieć połowę własnego pojazdu dla kontroli jego szerokości.","Tak, by oba lusterka boczne pokazywały ten sam środkowy obszar za autem.","Zał. 1, tabela 2 — przygotowanie do jazdy","Lusterka boczne uzupełniają wzajemnie pole obserwacji."],["Przed rozpoczęciem cofania człowiek stoi za samochodem, ale sygnalizuje, że widzi kierowcę. Co robisz?","Czekam, aż tor cofania będzie wolny i bezpieczny.","Cofam powoli, bo pieszy potwierdził, że mnie widzi.","Rozpoczynam cofanie, gdy osoba stoi poza obrazem kamery.","art. 23 ust. 1 pkt 3 PoRD","Kontakt wzrokowy nie zastępuje wolnego toru manewru."],["Cofając zestawem nie widzisz przeszkód przy prawym tylnym narożniku. Co zapewnisz?","Pomoc innej osoby, jeśli sam nie mogę zapewnić dostatecznej widoczności.","Sygnał awaryjny i prędkość poniżej 5 km/h zamiast pomocy.","Obserwację wyłącznie lewego lusterka, bo pokazuje dalszą część placu.","art. 23 ust. 1 pkt 3 PoRD","Pomoc jest wymagana, gdy obserwacja za pojazdem jest niewystarczająca."],["Wyjeżdżasz z placu manewrowego na drogę publiczną; z prawej samochód, z lewej rowerzysta. Komu ustąpisz?","Obu, jeśli mój wyjazd wpływa na ich ruch.","Tylko samochodowi z prawej, zgodnie z regułą prawej strony.","Tylko rowerzyście, ponieważ jest niechronionym uczestnikiem ruchu.","art. 17 PoRD","Włączanie się do ruchu wymaga ustąpienia innym uczestnikom."],["Ruszając na wzniesieniu masz samochód blisko z tyłu. Jak wykonasz ruszenie?","Przygotuję napęd i zwolnię hamulec w sposób zapobiegający stoczeniu.","Zwolnię hamulec wcześniej, żeby znaleźć punkt pracy napędu podczas staczania.","Utrzymam samochód przez dłuższy czas wyłącznie napędem i bez hamulca.","Zał. 1 — ruszanie na wzniesieniu","Celem jest kontrolowane ruszenie bez niebezpiecznego cofnięcia."],["Pas bezpieczeństwa jest zapięty, ale część barkowa przebiega pod pachą. Co poprawisz?","Poprowadzę ją przez bark, usunę luz i skręcenie pasa.","Pozostawię tak, jeśli część biodrowa przebiega prawidłowo.","Przesunę część barkową za plecy, aby nie uciskała.","art. 39 PoRD","Prawidłowy przebieg obu części pasa decyduje o jego działaniu."],["Zagłówek jest nisko, a górna krawędź sięga tylko karku. Jak go ustawisz?","Zgodnie z instrukcją, blisko tyłu głowy i na odpowiedniej wysokości.","Najniżej, aby nie ograniczał widoczności do tyłu.","Jak najdalej od głowy, aby pozostawić miejsce na jej ruch.","Zał. 1, tabela 2","Zagłówek ogranicza ruch głowy podczas uderzenia, gdy jest prawidłowo ustawiony."],["Sprawdzając światła STOP widzisz odbicie tylko jednej lampy. Jak potwierdzisz sprawność?","Włączę hamulec i sprawdzę wszystkie wymagane światła, np. z pomocą osoby.","Uznaję, że działają, jeżeli na desce nie ma kontrolki usterki.","Sprawdzę światła pozycyjne zamiast STOP, bo używają podobnych lamp.","Zał. 1, tabela 2","Działanie jednego światła nie potwierdza działania pozostałych."],["Światła awaryjne działają, lecz prawy kierunkowskaz nie. Czy wystarczą do sygnalizowania skrętów?","Nie, trzeba usunąć niesprawność kierunkowskazu.","Tak, gdy przed skrętem włączę je na krótko.","Tak, jeśli dodatkowo sygnalizuję zamiar położeniem pojazdu.","art. 22 ust. 5 PoRD","Awaryjne nie wskazują jednoznacznie kierunku zamierzonego manewru."],["Pachołek znika z prawego lusterka podczas parkowania. Jak oceniasz sytuację?","Zwalniam lub zatrzymuję się i ponownie sprawdzam odległość.","Kontynuuję, bo zniknięcie oznacza minięcie pachołka.","Zwiększam skręt, zakładając że pachołek znajduje się za pojazdem.","Bezpieczne wykonanie manewru","Przeszkoda może znaleźć się w martwym polu."],["Parkujesz na pochyłym stanowisku i zamierzasz wysiąść. Co zapewniasz?","Zabezpieczenie przed samoczynnym przemieszczeniem zgodnie z pojazdem.","Wyłącznie wyłączenie silnika, jeśli auto stało bez ruchu.","Pozostawienie skrzyni w położeniu neutralnym bez hamulca, jeśli koła są prosto.","art. 46 PoRD","Pojazd musi być zabezpieczony przed samoczynnym ruchem."],["Ruszając od prawej krawędzi jezdni widzisz w lusterku nadjeżdżający samochód. Jak postąpisz?","Ustąpię mu, zasygnalizuję zamiar i ruszę po uzyskaniu bezpiecznej luki.","Ruszam, bo mój pojazd jest ustawiony równolegle do ruchu.","Ruszam, jeśli samochód może zmienić pas, aby mnie ominąć.","art. 17 PoRD","Ruszanie po postoju oznacza włączanie się do ruchu."],["Skręcasz w prawo, a pieszy przechodzi przez jezdnię drogi docelowej poza pasami. Kiedy możesz skręcić?","Gdy ustąpię pieszemu i nie przetnę jego toru w sposób naruszający pierwszeństwo.","Od razu, jeżeli pieszy jest jeszcze na lewej połowie drogi.","Po sygnale kierunkowskazu, jeżeli brak znaku D-6.","art. 26 ust. 2 PoRD","Przepis przy skręcie dotyczy także pieszego poza wyznaczonym przejściem."],["Rowerzysta jedzie już po przejeździe rowerowym, zbliżając się do Twojego pasa. Co zrobisz?","Zwolnię i ustąpię jego pierwszeństwa.","Przejadę przed nim, bo znajduje się jeszcze poza moim pasem.","Zatrzymam się tylko wtedy, gdy do przejazdu prowadzi A-7.","art. 27 ust. 1 PoRD","Pierwszeństwo rowerzysty na przejeździe nie zależy od położenia na pasie."],["Samochód obok zatrzymał się przed przejściem, aby ustąpić pieszemu. Czy wolny pas pozwala go ominąć?","Nie, poczekam na legalny przejazd.","Tak, jeśli widzę całą prawą część przejścia.","Tak, jeśli nie zmieniam pasa podczas omijania.","art. 26 ust. 3 pkt 2 PoRD","Zakaz omijania tak zatrzymanego pojazdu obejmuje także sąsiedni pas."],["Pasażer prosi o wysadzenie na przejściu, gdzie ruch jest chwilowo zatrzymany. Co zrobisz?","Wysadzę go dopiero w dozwolonym i bezpiecznym miejscu.","Wysadzę go, jeśli już stoję z powodu ruchu.","Wysadzę go po włączeniu świateł awaryjnych.","art. 49 PoRD","Nie wolno wykorzystywać przejścia jako miejsca zatrzymania w celu wysadzenia pasażera."],["Rogatki są opuszczone, ale nie widzisz pociągu. Co oznacza ta sytuacja?","Zatrzymuję się i czekam, aż przejazd będzie dozwolony.","Omijam rogatkę, jeżeli tory są widoczne w obu kierunkach.","Wjeżdżam, gdy rogatka po przeciwnej stronie jest już podniesiona.","art. 28 PoRD","Brak widocznego pociągu nie uchyla zakazu."],["Kolejka za przejazdem zaczyna się przesuwać, ale luka nadal jest krótsza od pojazdu. Kiedy wjedziesz?","Dopiero gdy istnieje możliwość całkowitego opuszczenia torów.","Gdy pojazd poprzedzający zacznie ruszać, nawet bez odpowiedniej luki.","Gdy przód mojego samochodu będzie mógł minąć ostatnią szynę.","art. 28 ust. 3 PoRD","Trzeba zapewnić możliwość opuszczenia przejazdu całym pojazdem."],["Słyszysz sygnał karetki i widzisz ją w lusterku na zatłoczonej ulicy. Jak reagujesz?","Ułatwiam przejazd, bezpiecznie usuwając się z drogi i w razie potrzeby zatrzymując.","Zatrzymuję się natychmiast na swoim pasie, niezależnie od położenia karetki.","Przyspieszam do najbliższego skrzyżowania, nie zmieniając dotąd toru.","art. 9 PoRD","Ustąpienie wymaga skutecznego i bezpiecznego stworzenia miejsca."],["Na dwupasowej jezdni w korku jedziesz lewym pasem. Jak utworzysz korytarz życia?","Zjadę możliwie bezpiecznie w lewo.","Zjadę w prawo, tak samo jak kierowcy z prawego pasa.","Pozostanę pośrodku lewego pasa, gdy prawy pas już zjechał.","art. 9 ust. 2 PoRD","Skrajny lewy pas przesuwa się w lewo, pozostałe w prawo."],["Podczas wyprzedzania Twojego auta zaczyna się odcinek z wyższym limitem. Jak zmienisz prędkość?","Nie zwiększę jej w czasie i bezpośrednio po wyprzedzaniu.","Zwiększę ją do limitu, gdy wyprzedzający jest już obok.","Zwiększę ją po minięciu mojego przodu przez wyprzedzający pojazd.","art. 24 ust. 6 PoRD","Zakaz zwiększania prędkości umożliwia bezpieczne zakończenie manewru."],["Przed wyprzedzeniem ciężarówki widzisz prostą jezdnię i pojazd w dużej odległości z przeciwka. Co jeszcze sprawdzisz?","Czy jest odpowiednia widoczność, miejsce na cały manewr i czy nikt za mną nie wyprzedza.","Czy pojazd z przeciwka nie przekracza limitu; to wystarcza do decyzji.","Czy moja prędkość przewyższa prędkość ciężarówki, bez ponownej kontroli lusterek.","art. 24 ust. 1 PoRD","Trzeba ocenić warunki z przodu i z tyłu oraz możliwość powrotu na pas."],["Widzisz P-4; pojazd przed Tobą porusza się bardzo powoli, a przeciwny pas jest pusty. Co robisz?","Nie najeżdżam na linię ani jej nie przekraczam.","Przekraczam ją, jeśli nie widać innych pojazdów.","Najeżdżam na linię tylko lewymi kołami, zachowując odstęp.","Rozporządzenie o znakach i sygnałach — P-4","P-4 nie dopuszcza takiego przekraczania ani najeżdżania."],["Przy tej samej prędkości suchy odcinek zmienia się w śliski. Jak zmieniasz odstęp?","Zwiększam go zależnie od pogorszonej przyczepności.","Pozostawiam ten sam, jeśli pojazd z przodu także ma ABS.","Zmniejszam go, ponieważ na śliskim odcinku oboje jadą wolniej.","art. 19 PoRD","Systemy wspomagające nie gwarantują jednakowej drogi hamowania."],["Na rondzie C-12 i A-7 samochód na obwiedni zbliża się do Twojego wlotu. Kiedy ruszysz?","Gdy mój wjazd nie wymusi istotnej zmiany jego prędkości lub toru.","Gdy ustawię się przy prawej krawędzi wlotu.","Gdy samochód na rondzie nie sygnalizuje skrętu w lewo.","Rozporządzenie o znakach i sygnałach — C-12 z A-7","Pierwszeństwo pojazdu na rondzie wynika z oznakowania."],["Na autostradzie widzisz przejazd techniczny w barierze i pustą przeciwną jezdnię. Możesz nim zawrócić?","Nie, zwykły kierowca kontynuuje jazdę do dozwolonego zjazdu.","Tak, jeśli przejazd jest otwarty i nie ma ruchu.","Tak, jeśli po zawróceniu nie przekroczę prędkości minimalnej.","art. 22 ust. 6 PoRD","Zawracanie na autostradzie jest zabronione."],["Na drodze ekspresowej przejechałeś wjazd do MOP i widzisz wolne pobocze. Jak wrócisz?","Pojadę dalej do kolejnego dozwolonego zjazdu.","Cofnę poboczem, jeśli odległość jest krótsza niż 50 m.","Cofnę po zatrzymaniu, jeśli mogę obserwować cały tor.","art. 23 ust. 2 PoRD","Zakaz cofania na ekspresówce nie zależy od odległości."],["Nocą widzisz światła auta z przeciwka za łagodnym zakrętem. Kiedy przełączysz drogowe na mijania?","Odpowiednio wcześnie, aby nie oślepić kierującego.","Dopiero gdy oba pojazdy będą na tej samej prostej.","Gdy samochód z przeciwka pierwszy przełączy swoje światła.","art. 51 PoRD","Wymóg uniknięcia oślepienia nie zależy od reakcji drugiego kierowcy."],["Widoczność we mgle wzrosła z 35 m do 70 m. Co z tylnym przeciwmgłowym?","Wyłączam je, ponieważ przejrzystość powietrza się poprawiła.","Pozostawiam włączone do całkowitego ustąpienia mgły.","Wyłączam dopiero po przekroczeniu 100 m widoczności.","art. 30 ust. 3 PoRD","Tylne przeciwmgłowe służy przy widoczności poniżej 50 m."],["Na wlocie ulicy widzisz B-2 i żadnej tabliczki dotyczącej Twojego auta. Ulica jest pusta. Co robisz?","Nie wjeżdżam od strony tego znaku.","Wjeżdżam na krótko, jeśli zachowam prawą stronę.","Wjeżdżam, gdy na ulicy nie pojawi się ruch z przeciwka.","Rozporządzenie o znakach i sygnałach — B-2","B-2 zabrania wjazdu od strony jego ustawienia."],["Widzisz B-1 bez tabliczki zezwalającej na ruch Twojego pojazdu. Co oznacza?","Nie wjeżdżam na drogę objętą zakazem ruchu.","Zakaz dotyczy tylko kierunku, z którego nadjeżdżam, jak przy B-2.","Zakaz dotyczy tylko pojazdów silnikowych powyżej 3,5 t.","Rozporządzenie o znakach i sygnałach — B-1","B-1 dotyczy ruchu w obu kierunkach, z uwzględnieniem ewentualnych wyjątków."],["Po A-11 dostrzegasz nierówności jezdni przed zakrętem. Kiedy i jak zwolnisz?","Przed nierównościami płynnie dobiorę prędkość do nawierzchni.","Dopiero po pierwszej nierówności, gdy ocenię zawieszenie.","Utrzymam prędkość ze znaku, jeśli koła nie tracą przyczepności.","Rozporządzenie o znakach i sygnałach — A-11","Wyprzedzające dostosowanie jazdy ogranicza utratę kontroli."],["Przed skrzyżowaniem masz D-1, a sygnalizator S-1 pokazuje czerwone. Który sygnał rozstrzyga przejazd?","Czerwone S-1, muszę się zatrzymać.","D-1, bo ustanawia pierwszeństwo na drodze.","D-1, jeśli na drodze poprzecznej nie ma pojazdów.","Rozporządzenie o znakach i sygnałach — D-1","Sygnalizacja ma pierwszeństwo przed znakami regulującymi pierwszeństwo."],["Jedziesz płynnie, bez zwężenia. Pojazd na docelowym pasie znajduje się na wysokości Twojego tyłu. Jak zmienisz pas?","Ustąpię mu i zmienię pas dopiero po uzyskaniu bezpiecznej luki.","Zastosuję suwak i zmienię pas, gdy włączę kierunkowskaz.","Rozpocznę zmianę, jeśli mój przód jest przed jego przodem.","art. 22 ust. 4 PoRD","Przy zwykłej zmianie pasa pierwszeństwo ma jadący po pasie docelowym."],["Masz limit 50 km/h, lecz 40 km/h nie pozwala Ci zatrzymać się przed widoczną przeszkodą. Jak oceniasz tę prędkość?","Jest niedostosowana mimo pozostawania poniżej limitu.","Jest dopuszczalna i bezpieczna, bo nie przekracza 50 km/h.","Jest bezpieczna, jeśli układ ABS jest sprawny.","art. 19 ust. 1 PoRD","Kierowca musi dostosować prędkość do warunków, nie tylko limitu."],["Po awarii pojazd zatrzymał się na pasie autostrady. Co robisz z miejscem postoju?","Zabezpieczam siebie i miejsce zgodnie z warunkami, wzywając potrzebną pomoc.","Czekam przy pojeździe bez oznaczenia, jeśli włączyłem wcześniej kierunkowskaz.","Pozostawiam pojazd bez sygnalizacji, jeśli ruch może ominąć go drugim pasem.","art. 50 PoRD","Awaria wymaga odpowiedniego zabezpieczenia, z uwzględnieniem własnego bezpieczeństwa."],["W wypadku są ranni, ruch stwarza dodatkowe zagrożenie. Jakie działanie ma pierwszeństwo przed formalnościami?","Zabezpieczenie, wezwanie służb i niezbędna pierwsza pomoc.","Ustalenie sprawcy i sporządzenie oświadczenia przed wezwaniem pomocy.","Przestawienie wszystkich pojazdów przed oceną stanu rannych.","art. 44 ust. 2 PoRD","Przy rannych należy udzielić niezbędnej pomocy i zawiadomić służby."],["Po kilku godzinach jazdy zauważasz opóźnione reakcje mimo kawy. Jak postąpisz?","Zatrzymam się w bezpiecznym miejscu i odpocznę.","Będę kontynuował przy mniejszej prędkości do zaplanowanego postoju.","Zwiększę wentylację i pojadę, jeśli uda się utrzymać pas.","art. 3 i 19 PoRD","Zmęczenie nie jest usuwane przez samą kawę lub zmniejszenie prędkości."],["Ładunek blokuje część widoczności i może przesunąć się podczas hamowania. Jak go przygotujesz?","Rozmieszczę i zabezpieczę go zgodnie z wymogami widoczności oraz bezpieczeństwa.","Zabezpieczę go wyłącznie przed ruchem na boki.","Pozostawię tak, jeśli masa ładunku nie przekracza dopuszczalnej.","art. 61 PoRD","Dopuszczalna masa nie zwalnia z zabezpieczenia ładunku ani zapewnienia widoczności."],["Przy próbie hamowania na placu pedał zachowuje się inaczej niż zwykle, lecz kontrolki nie świecą. Co zrobisz?","Nie rozpocznę jazdy przed wyjaśnieniem niesprawności.","Pojadę, ponieważ system nie zgłasza błędu.","Sprawdzę hamulec dopiero w ruchu drogowym przy większej prędkości.","art. 66 PoRD","Brak kontrolki nie potwierdza mechanicznej sprawności hamulców."],["Podczas manewru gęsta mgła ogranicza widoczność granic stanowiska. Jak działasz?","Zatrzymuję się, gdy nie mogę bezpiecznie kontynuować.","Jadę według zapamiętanego położenia linii, nie zmieniając prędkości.","Kończę manewr na podstawie samej odległości obliczonej z prędkości.","Bezpieczne wykonanie manewru","Tor jazdy trzeba rzeczywiście kontrolować, nie tylko szacować."],["Na torze ćwiczenia pojawia się przedmiot niewiadomej wielkości. Co zrobisz przed ruszeniem?","Wstrzymam manewr, ocenię przeszkodę i zapewnię wolny tor.","Przejadę obok, jeśli przeszkoda jest niższa od maski.","Rozpocznę jazdę, aby lepiej ocenić położenie przeszkody z bliska.","art. 3 PoRD","Nie rozpoczynaj manewru bez zapewnienia bezpieczeństwa toru."]];
 // Visual checks need the two diagram modules. Legacy text-only clients still
 // receive their normal five scored questions and retain the same saved IDs.
 const yardCoach=globalThis.DrivingPracticalVisuals?.scene&&globalThis.DrivingPracticalExam?.startInspection?globalThis.DrivingPracticalExam:null;
 function practiceExamTick(g,random=Math.random,manual=false){
  if(g.freeDrive||g.practicalExamActive||!manual&&hasDrivingLicence(g))return false;
  const p=practiceSite,inside=g.x>=p.x&&g.x<=p.x+p.w&&g.y>=p.y&&g.y<=p.y+p.h;
  if(!inside){if(g.x<p.x-8||g.x>p.x+p.w+8||g.y<p.y-8||g.y>p.y+p.h+8)g.practiceExamInside=false;return false;}
  if(g.pursuit||!manual&&g.practiceExamInside||g.roadQuiz||g.practiceExam||g.done||g.fuelQuiz||g.playerAvatar?.outside||accidentActive(g)||policeHold(g)||g.mission?.phase==="quiz")return false;
  if(manual&&(!yardCoach||Math.abs(g.v)>.1))return false;
  if(yardCoach){
   // Rotate each bank independently. No repeat until each fluid has appeared.
   g.inspectionVisit=Number.isInteger(g.inspectionVisit)?(g.inspectionVisit+1)%360:Math.min(359,Math.floor(random()*360));
   if(manual){g.practiceExam={manual:true,inspection:yardCoach.startInspection(vehicle(g.index),g.inspectionVisit)};g.v=0;return true;}
  }
  let seen=g.practiceExamSeen??=[],pool=practiceExamBank.map((_,i)=>i).filter(i=>!seen.includes(i));
  if(pool.length<5){const last=seen.slice(-5);seen=g.practiceExamSeen=[];pool=practiceExamBank.map((_,i)=>i).filter(i=>!last.includes(i));}
  const ids=[],orders=[];for(let i=0;i<5;i++){ids.push(pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0]);const order=[0,1,2];for(let j=2;j>0;j--){const k=Math.min(j,Math.floor(random()*(j+1)));[order[j],order[k]]=[order[k],order[j]];}orders.push(order);}
  g.practiceExamInside=true;g.practiceExamSeen.push(...ids);g.practiceExam={ids,orders,index:0,correct:0};g.v=0;
  if(yardCoach)g.practiceExam.inspection=yardCoach.startInspection(vehicle(g.index),g.inspectionVisit);
  return true;
 }
 const legacyPreparationLessons=[{"art":"seat","scope":"cabin","title":"Pożyczone auto","steps":["Usiądź plecami do oparcia.","Ustaw fotel tak, by pewnie wciskać pedały z lekko ugiętą nogą.","Ustaw zagłówek i kierownicę; dopiero potem lusterka."],"row":["Po zmianie ustawienia fotela przestajesz widzieć skraj pojazdu w lusterku. W jakiej kolejności przygotujesz miejsce kierowcy?","Najpierw pozycja, zagłówek i kierownica, następnie wszystkie lusterka.","Najpierw lusterka, potem dopasowanie fotela do ich obrazu.","Najpierw kierownica i lusterko wewnętrzne, fotel dopiero po ruszeniu.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Usiądź plecami do oparcia. Ustaw fotel tak, by pewnie wciskać pedały z lekko ugiętą nogą. Ustaw zagłówek i kierownicę; dopiero potem lusterka."]},{"art":"belt","scope":"cabin","title":"Pas bez luzu","steps":["Zdejmij grubą kurtkę, jeśli utrudnia dociągnięcie pasa.","Przełóż taśmę przez bark i biodra.","Zapnij klamrę i usuń luz."],"row":["Pas barkowy przebiega pod pachą i jest skręcony. Jak przywrócisz prawidłowe działanie?","Wyprostuję taśmę, poprowadzę ją przez bark i nisko po biodrach.","Usunę skręcenie, zostawiając część barkową pod pachą.","Dociągnę pas, pozostawiając skręcenie, jeśli klamra jest zapięta.","art. 39 ust. 1 PoRD; instrukcja producenta","Zdejmij grubą kurtkę, jeśli utrudnia dociągnięcie pasa. Przełóż taśmę przez bark i biodra. Zapnij klamrę i usuń luz."]},{"art":"mirrors","scope":"all","title":"Zmiana pasa po wyjeździe","steps":["Zajmij prawidłową pozycję kierowcy.","Ustaw każde lusterko osobno, z niewielkim odniesieniem do boku pojazdu.","Sprawdź otoczenie także bezpośrednio, gdy wymaga tego manewr."],"row":["W bocznym lusterku widzisz przede wszystkim własne drzwi. Jak je ustawisz?","Na obszar obok i za pojazdem z niewielkim odniesieniem do boku.","Na jak największą część własnych drzwi i tylnego błotnika.","Na ten sam środkowy obszar co lusterko wewnętrzne.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Zajmij prawidłową pozycję kierowcy. Ustaw każde lusterko osobno, z niewielkim odniesieniem do boku pojazdu. Sprawdź otoczenie także bezpośrednio, gdy wymaga tego manewr."]},{"art":"tyre","scope":"all","title":"Miękka opona rano","steps":["Obejrzyj boki opony, bieżnik i felgę.","Zmierz ciśnienie na zimnej oponie.","Porównaj z tabliczką pojazdu, a nie maksymalnym ciśnieniem na boku opony."],"row":["Jedno koło wygląda na niedopompowane, a kontrolka ciśnienia nie świeci. Co zrobisz?","Sprawdzę oponę i zmierzę ciśnienie według instrukcji; usunę usterkę.","Ruszam, bo brak kontrolki oznacza prawidłowy stan.","Dopompuję do maksymalnego ciśnienia podanego na boku opony.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Obejrzyj boki opony, bieżnik i felgę. Zmierz ciśnienie na zimnej oponie. Porównaj z tabliczką pojazdu, a nie maksymalnym ciśnieniem na boku opony."]},{"art":"glass","scope":"cabin","title":"Zaparowane szyby","steps":["Włącz nawiew na szybę i odpowiednie ogrzewanie.","W razie potrzeby użyj klimatyzacji do osuszania.","Rusz dopiero z dostateczną widocznością."],"row":["Szyba odparowała w środku, ale nie przy bocznych krawędziach i lusterkach. Co robisz?","Przywracam pełną potrzebną widoczność przed ruszeniem.","Ruszam powoli, jeśli widzę środek jezdni.","Ruszam po uruchomieniu ogrzewania lusterek, zanim odzyskam widoczność.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Włącz nawiew na szybę i odpowiednie ogrzewanie. W razie potrzeby użyj klimatyzacji do osuszania. Rusz dopiero z dostateczną widocznością."]},{"art":"snow","scope":"cabin","title":"Zimowy wyjazd","steps":["Odśnież nadwozie i dach bez zrzucania śniegu na przechodniów.","Oczyść wszystkie szyby, lusterka, lampy i tablice.","Sprawdź, czy wycieraczki nie są przymarznięte."],"row":["Po odśnieżeniu szyb śnieg pozostał na dachu i lampach. Co robisz?","Usuwam go również z dachu, świateł i tablic przed ruszeniem.","Usuwam tylko ze świateł, bo śnieg z dachu zsunie się sam.","Pozostawiam śnieg na dachu, jeśli jest ubity.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Odśnież nadwozie i dach bez zrzucania śniegu na przechodniów. Oczyść wszystkie szyby, lusterka, lampy i tablice. Sprawdź, czy wycieraczki nie są przymarznięte."]},{"art":"daylight","scope":"all","title":"Wyjazd w słoneczny dzień","steps":["Sprawdź, jakie lampy rzeczywiście świecą.","Jeśli auto nie ma świateł dziennych, użyj mijania.","Nie myl podświetlonej deski rozdzielczej z włączonymi lampami."],"row":["W pogodny dzień podczas jazdy samochodem możesz stosować jakie oświetlenie?","Mijania albo homologowane światła dzienne.","Światła pozycyjne, jeśli jedziesz poza obszarem zabudowanym.","Wyłącznie światła drogowe przy braku ruchu z przeciwka.","art. 51 ust. 1–2 PoRD","Sprawdź, jakie lampy rzeczywiście świecą. Jeśli auto nie ma świateł dziennych, użyj mijania. Nie myl podświetlonej deski rozdzielczej z włączonymi lampami."]},{"art":"rain","scope":"all","title":"Deszcz i ciemny tył auta","steps":["Włącz światła mijania przy ograniczonej widoczności.","Sprawdź pracę wycieraczek i spryskiwaczy.","Zwiększ odstęp i dobierz prędkość do widoczności."],"row":["W dzień pojawia się ulewa, a auto na światłach dziennych ma z tyłu ciemne lampy. Co robisz?","Włączam właściwe światła do jazdy przy ograniczonej przejrzystości, np. mijania.","Pozostawiam dzienne, bo jest jeszcze jasno.","Włączam pozycyjne zamiast mijania, żeby uruchomić tylne lampy.","art. 30 ust. 1 PoRD","Włącz światła mijania przy ograniczonej widoczności. Sprawdź pracę wycieraczek i spryskiwaczy. Zwiększ odstęp i dobierz prędkość do widoczności."]},{"art":"dashboard","scope":"all","title":"Czerwona kontrolka oleju","steps":["Rozróżniaj test kontrolek po włączeniu zapłonu od ostrzeżenia przy pracującym silniku.","Nie kontynuuj pracy silnika z takim ostrzeżeniem.","Sprawdź instrukcję i zorganizuj pomoc."],"row":["Kontrolka ciśnienia oleju pozostaje czerwona po starcie silnika. Co robisz?","Wyłączam silnik i wyjaśniam przyczynę zgodnie z instrukcją.","Czekam z pracującym silnikiem, aż kontrolka sama zgaśnie.","Ruszam po sprawdzeniu poziomu oleju, mimo utrzymującej się kontrolki.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Rozróżniaj test kontrolek po włączeniu zapłonu od ostrzeżenia przy pracującym silniku. Nie kontynuuj pracy silnika z takim ostrzeżeniem. Sprawdź instrukcję i zorganizuj pomoc."]},{"art":"brake","scope":"all","title":"Hamulce przed wyjazdem","steps":["Sprawdź komunikaty i kontrolki.","Próby wykonuj w bezpiecznym miejscu zgodnie z instrukcją pojazdu.","Nie rozpoczynaj jazdy z podejrzeniem niesprawnych hamulców."],"row":["Pedał hamulca zapada się bez normalnego oporu, choć zbiornik płynu wygląda na pełny. Co robisz?","Nie wyjeżdżam, dopóki układ nie będzie sprawdzony i sprawny.","Ruszam, bo poziom płynu jest prawidłowy.","Sprawdzam hamowanie dopiero na pierwszej ulicy.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Sprawdź komunikaty i kontrolki. Próby wykonuj w bezpiecznym miejscu zgodnie z instrukcją pojazdu. Nie rozpoczynaj jazdy z podejrzeniem niesprawnych hamulców."]},{"art":"bottle","scope":"cabin","title":"Butelka pod pedałem","steps":["Sprawdź przestrzeń pod pedałami.","Zamocuj właściwy dywanik bez układania kilku warstw.","Przewoź drobiazgi w zamykanych schowkach."],"row":["Butelka może przetoczyć się pod pedał hamulca. Jak przygotujesz kabinę?","Usunę przedmiot i zabezpieczę także dywanik oraz inne luźne rzeczy.","Przesunę butelkę pod siedzenie bez sprawdzania, czy może wrócić.","Pozostawię ją obok pedału, jeśli nie utrudnia obecnie ruchu.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Sprawdź przestrzeń pod pedałami. Zamocuj właściwy dywanik bez układania kilku warstw. Przewoź drobiazgi w zamykanych schowkach."]},{"art":"door","scope":"cabin","title":"Niedomknięte drzwi","steps":["Zanim ruszysz, sprawdź zamknięcie drzwi i pokryw.","Upewnij się, że pasażerowie są przygotowani do jazdy.","Wyjaśnij aktywne ostrzeżenia."],"row":["Kontrolka drzwi informuje o niedomknięciu drzwi pasażera, który twierdzi, że są zamknięte. Co robisz?","Sprawdzam i zapewniam ich prawidłowe zamknięcie przed jazdą.","Ruszam, jeśli pasażer trzyma klamkę.","Ruszam po zapięciu przez pasażera pasa, mimo ostrzeżenia.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Zanim ruszysz, sprawdź zamknięcie drzwi i pokryw. Upewnij się, że pasażerowie są przygotowani do jazdy. Wyjaśnij aktywne ostrzeżenia."]},{"art":"child","scope":"motorcar","title":"Codzienny dojazd z dzieckiem","steps":["Dobierz urządzenie do dziecka i pojazdu.","Sprawdź mocowanie i przebieg pasów.","Nie ustawiaj fotelika tyłem przed aktywną poduszką czołową."],"row":["Dziecko wymaga urządzenia przytrzymującego. Jak dobierzesz i sprawdzisz fotelik?","Według wzrostu, wymogów i instrukcji sprawdzę montaż oraz zapięcie.","Wyłącznie według wieku, bez sprawdzania zakresu producenta.","Według tego, czy fotelik fizycznie mieści się na siedzeniu.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Dobierz urządzenie do dziecka i pojazdu. Sprawdź mocowanie i przebieg pasów. Nie ustawiaj fotelika tyłem przed aktywną poduszką czołową."]},{"art":"load","scope":"all","title":"Zakupy i narzędzia","steps":["Sprawdź miejsce i dopuszczalną masę bagażu.","Rozłóż i zabezpiecz bagaż zgodnie z konstrukcją pojazdu.","Upewnij się, że nie ogranicza sterowania ani widoczności."],"row":["Narzędzia leżą w bagażniku bez mocowania. Co sprawdzisz przed wyjazdem?","Czy ładunek jest rozmieszczony i zabezpieczony przed przemieszczaniem.","Czy narzędzia mają łączną masę niższą od limitu, bez ich mocowania.","Czy narzędzia są za oparciem, niezależnie od możliwości jego uszkodzenia.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Sprawdź miejsce i dopuszczalną masę bagażu. Rozłóż i zabezpiecz bagaż zgodnie z konstrukcją pojazdu. Upewnij się, że nie ogranicza sterowania ani widoczności."]},{"art":"reverse","scope":"cabin","title":"Dziecko za zaparkowanym autem","steps":["Obejdź pojazd, gdy wymaga tego widoczność.","Sprawdź lusterka, kamerę i obszary, których urządzenia nie obejmują.","Cofaj powoli; w razie braku widoczności skorzystaj z pomocy."],"row":["Kamera cofania pokazuje wolny środek, ale za bokiem pojazdu jest chodnik. Co sprawdzisz?","Cały tor cofania, również boki i strefy poza kamerą.","Tylko obszar kamery, jeśli czujniki działają.","Tylko lusterko od strony jezdni, ponieważ cofasz z parkingu.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Obejdź pojazd, gdy wymaga tego widoczność. Sprawdź lusterka, kamerę i obszary, których urządzenia nie obejmują. Cofaj powoli; w razie braku widoczności skorzystaj z pomocy."]},{"art":"washer","scope":"cabin","title":"Brudna szyba po deszczu","steps":["Uzupełnij odpowiedni płyn.","Sprawdź dysze i pióra wycieraczek.","Usuń przyczynę braku sprawności, jeśli widoczność może ucierpieć."],"row":["Zbiornik spryskiwacza jest pełny, ale dysze nie podają płynu. Co robisz?","Sprawdzę i usunę niesprawność przed jazdą.","Ruszam z czystą szybą, bo zbiornik jest pełny.","Sprawdzę dysze dopiero po pierwszym zabrudzeniu szyby.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Uzupełnij odpowiedni płyn. Sprawdź dysze i pióra wycieraczek. Usuń przyczynę braku sprawności, jeśli widoczność może ucierpieć."]},{"art":"phone","scope":"all","title":"Wyjazd w nieznane miejsce","steps":["Ustaw trasę na postoju.","Umieść urządzenie w odpowiednim uchwycie.","Zmiany wymagające obsługi ręką wykonuj po bezpiecznym zatrzymaniu."],"row":["Telefon z nawigacją leży luźno w dłoni. Jak przygotujesz podróż?","Ustawię trasę przed ruszeniem i zamocuję urządzenie bez ograniczania widoczności.","Ułożę go na kolanach, żeby móc szybko poprawić trasę.","Ustawię trasę podczas wolnej jazdy, trzymając telefon nisko.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Ustaw trasę na postoju. Umieść urządzenie w odpowiednim uchwycie. Zmiany wymagające obsługi ręką wykonuj po bezpiecznym zatrzymaniu."]},{"art":"fatigue","scope":"all","title":"Zmęczenie przed trasą","steps":["Oceń swoją zdolność do bezpiecznego kierowania.","Zaplanuj odpoczynek i przerwy.","Nie traktuj kofeiny jako zamiennika snu."],"row":["Po nieprzespanej nocy kawa nie usuwa problemów z koncentracją. Co zrobisz?","Odłożę jazdę, odpocznę lub wybiorę innego sprawnego kierowcę.","Pojadę wolniej z otwartym oknem do najbliższego celu.","Pojadę po kolejnej kawie, jeśli trasa jest dobrze znana.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Oceń swoją zdolność do bezpiecznego kierowania. Zaplanuj odpoczynek i przerwy. Nie traktuj kofeiny jako zamiennika snu."]},{"art":"helmet","scope":"two","title":"Krótki przejazd motocyklem","steps":["Sprawdź dopasowanie i stan kasku.","Zapnij go zgodnie z instrukcją.","Dobierz odzież i obuwie ochronne do jazdy."],"row":["Kask homologowany jest odpowiedni rozmiarem, ale pasek nie jest zapięty. Co robisz?","Prawidłowo zapinam i dopasowuję zapięcie przed jazdą.","Pozostawiam niezapięty na krótką jazdę po mieście.","Dociągam sam kask, pozostawiając zapięcie luźne.","art. 40 ust. 1 PoRD","Sprawdź dopasowanie i stan kasku. Zapnij go zgodnie z instrukcją. Dobierz odzież i obuwie ochronne do jazdy."]},{"art":"chain","scope":"two","title":"Kontrola motocykla","steps":["Obejrzyj napęd właściwy dla swojego motocykla.","Dla łańcucha sprawdź stan i luz według instrukcji.","Kontroluj też opony, hamulce i lampy."],"row":["W jednośladzie widzisz niepokojący luz napędu przed startem. Jak postąpisz?","Sprawdzę go według instrukcji i usunę usterkę przed jazdą.","Skoryguję dopiero po rozgrzaniu napędu podczas przejazdu.","Ruszam, jeśli luz nie powoduje obecnie hałasu.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Obejrzyj napęd właściwy dla swojego motocykla. Dla łańcucha sprawdź stan i luz według instrukcji. Kontroluj też opony, hamulce i lampy."]},{"art":"hitch","scope":"trailer","title":"Podłączenie przyczepy","steps":["Sprawdź zamknięcie i blokadę zaczepu.","Zastosuj właściwą linkę lub zabezpieczenie zgodnie z konstrukcją.","Podłącz przewód i sprawdź światła przyczepy."],"row":["Przyczepa jest podłączona elektrycznie, ale nie sprawdziłeś blokady zaczepu. Co jeszcze zrobisz?","Sprawdzę sprzęgnięcie, zabezpieczenia i działanie instalacji.","Ruszam, jeśli kontrolka przyczepy świeci na zielono.","Sprawdzę mechaniczne zabezpieczenie po pierwszych metrach.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Sprawdź zamknięcie i blokadę zaczepu. Zastosuj właściwą linkę lub zabezpieczenie zgodnie z konstrukcją. Podłącz przewód i sprawdź światła przyczepy."]},{"art":"trailer-lights","scope":"trailer","title":"Kontrola oświetlenia przyczepy","steps":["Poproś drugą osobę o pomoc lub użyj bezpiecznego odbicia.","Sprawdź wymagane lampy i kierunkowskazy.","Upewnij się, że przewód nie szoruje po drodze."],"row":["Lewy kierunkowskaz przyczepy nie działa, ale kierunkowskaz auta działa. Czy zestaw jest gotowy?","Nie, sprawdzę połączenie i usunę usterkę.","Tak, jeżeli kierunkowskaz pojazdu ciągnącego jest widoczny z boku.","Tak, jeśli przed zmianą kierunku zwolnię i użyję świateł awaryjnych.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Poproś drugą osobę o pomoc lub użyj bezpiecznego odbicia. Sprawdź wymagane lampy i kierunkowskazy. Upewnij się, że przewód nie szoruje po drodze."]},{"art":"cargo-straps","scope":"hgv","title":"Zabezpieczenie dostawy","steps":["Sprawdź rozkład i masę ładunku.","Dobierz oraz sprawdź środki mocujące.","Nie ruszaj z uszkodzonym lub luźnym zabezpieczeniem."],"row":["W ciężarówce jeden pas ładunku jest luźny mimo prawidłowej masy. Co robisz?","Sprawdzam stan i poprawiam zabezpieczenie przed jazdą.","Pozostawiam go, gdy pozostałe pasy są napięte.","Dociągam dopiero po pierwszym zakręcie, gdy ładunek się ułoży.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Sprawdź rozkład i masę ładunku. Dobierz oraz sprawdź środki mocujące. Nie ruszaj z uszkodzonym lub luźnym zabezpieczeniem."]},{"art":"passengers","scope":"bus","title":"Odjazd z przystanku","steps":["Sprawdź strefę drzwi i otoczenie.","Zamknij drzwi i potwierdź ich stan.","Rusz płynnie, uwzględniając bezpieczeństwo pasażerów."],"row":["Autobus ma zamknięte drzwi, ale pasażer stoi w strefie utrudniającej bezpieczne ruszenie. Co robisz?","Upewniam się, że pasażerowie są bezpieczni i dopiero ruszam.","Ruszam powoli, skoro drzwi już się zamknęły.","Ruszam po sygnale dźwiękowym, niezależnie od położenia pasażera.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Sprawdź strefę drzwi i otoczenie. Zamknij drzwi i potwierdź ich stan. Rusz płynnie, uwzględniając bezpieczeństwo pasażerów."]},{"art":"tractor","scope":"agricultural","title":"Z pola na drogę","steps":["Ustaw i zabezpiecz osprzęt w pozycji transportowej.","Oczyść pojazd, lampy i oznaczenia.","Oceń widoczność przed włączeniem się do ruchu."],"row":["Ciągnik z osprzętem wyjeżdża z gospodarstwa. Osprzęt ogranicza widoczność i może przysłaniać lampę. Co robisz?","Zapewniam prawidłowe zabezpieczenie, widoczność, światła i oznaczenie.","Ruszam, jeśli osprzęt nie dotyka nawierzchni.","Ruszam w dzień, gdy inni widzą dużą sylwetkę ciągnika.","Zasady bezpiecznego przygotowania pojazdu; instrukcja producenta","Ustaw i zabezpiecz osprzęt w pozycji transportowej. Oczyść pojazd, lampy i oznaczenia. Oceń widoczność przed włączeniem się do ruchu."]}];
 const theoryContent=typeof DrivingTheory!=="undefined"?DrivingTheory:typeof require==="function"?require("./driving-theory-content.js"):null;
 const preparationLessons=theoryContent?theoryContent.lessons.map(l=>({art:l.id,scope:l.scope,title:l.title,steps:l.steps,body:l.body,photo:l.question.photo||l.photo,theoryLesson:l.id,row:[l.question.text,l.question.options[l.question.correct],...l.question.options.filter((_,i)=>i!==l.question.correct),l.law,l.question.explanation]})):legacyPreparationLessons;
 const preparationOffset=roadQuizBank.length;roadQuizBank.push(...preparationLessons.map(l=>l.row));
 function preparationPool(g){const v=vehicle(g.index);return preparationLessons.flatMap((l,i)=>l.scope==="all"||l.scope==="cabin"&&!["moped","motorcycle","quad"].includes(v.type)||l.scope===v.type||l.scope==="two"&&["moped","motorcycle","quad"].includes(v.type)||l.scope==="trailer"&&v.trailer?[preparationOffset+i]:[]);}
 function restoreRoadQuiz(g,s){
  g.roadQuizSeen=Array.isArray(s?.roadQuizSeen)?[...new Set(s.roadQuizSeen.filter(i=>Number.isInteger(i)&&i>=0&&i<roadQuizBank.length))]:[];
  g.practiceExamSeen=Array.isArray(s?.practiceExamSeen)?[...new Set(s.practiceExamSeen.filter(i=>Number.isInteger(i)&&i>=0&&i<practiceExamBank.length))]:[];
  g.practiceExamInside=s?.practiceExamInside===true;
  if(Number.isInteger(s?.inspectionVisit)&&s.inspectionVisit>=0&&s.inspectionVisit<360)g.inspectionVisit=s.inspectionVisit;
  const check=yardCoach?.restoreInspection(vehicle(g.index),s?.practiceExam?.inspection);
  if(!g.freeDrive&&check&&s.practiceExam.manual===true&&!g.practicalExamActive&&g.x>=practiceSite.x&&g.x<=practiceSite.x+practiceSite.w&&g.y>=practiceSite.y&&g.y<=practiceSite.y+practiceSite.h){
   g.practiceExam={manual:true,inspection:check};g.roadQuiz=null;g.v=0;return;
  }
  if(g.freeDrive||hasDrivingLicence(g)){g.practiceExam=null;g.roadQuiz=null;return;}
  const p=s?.practiceExam;
  if(p&&Array.isArray(p.ids)&&p.ids.length===5&&new Set(p.ids).size===5&&p.ids.every(i=>Number.isInteger(i)&&practiceExamBank[i])&&Array.isArray(p.orders)&&p.orders.length===5&&p.orders.every(o=>Array.isArray(o)&&o.length===3&&[0,1,2].every(i=>o.includes(i)))&&Number.isInteger(p.index)&&p.index>=0&&p.index<5){
   g.practiceExam={ids:p.ids.slice(),orders:p.orders.map(o=>o.slice()),index:p.index,correct:clamp(Number(p.correct)||0,0,p.index)};g.practiceExamInside=true;g.v=0;
   if(check&&p.index===0)g.practiceExam.inspection=check;
  }
  const q=s?.roadQuiz;
  if(q?.kind==="start"&&Number.isInteger(q.id)&&q.id>=preparationOffset&&roadQuizBank[q.id]&&Array.isArray(q.order)&&q.order.length===3&&[0,1,2].every(i=>q.order.includes(i)))g.roadQuiz={kind:"start",id:q.id,order:q.order.slice()};
 }
 function offerRoadQuiz(g,kind,random=Math.random){
  if(g.freeDrive||g.practicalExamActive||hasDrivingLicence(g))return false;
  if(g.pursuit||g.fuelQuiz||g.roadQuiz||g.practiceExam||g.done||accidentActive(g)||policeHold(g)||g.mission?.phase==="quiz")return false;
  const available=kind==="red"?Array.from({length:preparationOffset},(_,i)=>i):preparationPool(g);let seen=g.roadQuizSeen??=[],pool=available.filter(i=>!seen.includes(i));
  if(!pool.length){const last=seen.filter(i=>available.includes(i)).at(-1);g.roadQuizSeen=seen=seen.filter(i=>!available.includes(i)||i===last);pool=available.filter(i=>!seen.includes(i));}
  const id=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))],order=[0,1,2];
  for(let i=2;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[order[i],order[j]]=[order[j],order[i]];}
  g.roadQuiz={kind,id,order};g.roadQuizSeen.push(id);return true;
 }
 function roadQuizQuestion(g){
  if(g.practiceExam?.inspection&&yardCoach){
   const s=g.practiceExam.inspection,q=yardCoach.inspectionQuestion(s);
   if(q)return {kind:"practice",number:s.step+1,total:2,text:q.prompt,diagram:q};
  }
  if(g.practiceExam){const p=g.practiceExam,row=practiceExamBank[p.ids[p.index]],order=p.orders[p.index];if(!row)return null;return {kind:"practice",number:p.index+1,total:5,correctCount:p.correct,text:row[0],options:order.map(i=>row[i+1]),correct:order.indexOf(0),explanation:row[1]+(row[5]?" "+row[5]:""),law:row[4]};}
  const q=g.roadQuiz,row=q&&roadQuizBank[q.id];if(!row)return null;
  return {kind:q.kind,lesson:preparationLessons[q.id-preparationOffset]||null,text:row[0],options:q.order.map(i=>row[i+1]),correct:q.order.indexOf(0),explanation:row[1]+(row[5]?" "+row[5]:""),law:row[4]};
 }
 function redQuizApproach(g){
  if(g.done||accidentActive(g)||policeHold(g)||g.mission?.phase==="quiz")return null;
  const l=locate(g.x,g.y,g.a);if(!l||l.propertyAccess||Math.abs(l.side)>l.r.width/2||rule(l.r,l.dir)!=="light")return null;
  const n=direct(l.r,l.dir).to,left=l.dir===1?l.r.len-l.u:l.u,stop=approachStopDistance(l.r,l.dir);
  if(left<Math.max(1,stop-3)||left>stop+32)return null;
  return {key:n.id+":"+l.r.id+":"+l.dir,red:!darkSignal(g,l)&&light(n,g.worldT,l.r)==="red",stopped:Math.abs(g.v)<.12};
 }
 function roadQuizTick(g,dt,random=Math.random){
  if(!g.freeDrive&&g.practiceExam?.manual&&g.practiceExam.inspection)return false;
  if(g.freeDrive||g.practicalExamActive||hasDrivingLicence(g)){g.roadQuiz=null;g.practiceExam=null;return false;}
  if(g.fuelQuiz)return false;
  if(practiceExamTick(g,random))return true;
  if(g.practiceExam)return false;
  const at=redQuizApproach(g);
  if(!at){g.redQuizVisit=null;g.redQuizWait=0;if(g.roadQuiz?.kind==="red")g.roadQuiz=null;return false;}
  if(g.redQuizVisit!==at.key){g.redQuizVisit=at.key;g.redQuizOffered=false;g.redQuizWait=0;}
  if(!at.red||!at.stopped){g.redQuizWait=0;if(g.roadQuiz?.kind==="red")g.roadQuiz=null;return false;}
  g.redQuizWait=(g.redQuizWait||0)+Math.max(0,dt);
  if(!g.redQuizOffered&&!g.roadQuiz&&g.redQuizWait>=.30&&offerRoadQuiz(g,"red",random)){g.redQuizOffered=true;return true;}
  return false;
 }
 function answerRoadQuiz(g,choice){
  if(g.practiceExam?.inspection)return null;
  const q=roadQuizQuestion(g);if(!q||!Number.isInteger(choice)||choice<0||choice>2)return null;
  if(q.kind==="red"){const at=redQuizApproach(g);if(!at?.red||!at.stopped){g.roadQuiz=null;return null;}}
  if(g.done||accidentActive(g)||policeHold(g)||g.mission?.phase==="quiz")return null;
  const ok=choice===q.correct,delta=ok?5:-1;
  if(q.kind==="practice"){
   const p=g.practiceExam;p.correct+=Number(ok);p.index++;
   const complete=p.index===5,correct=p.correct;g.bank=(Number.isFinite(g.bank)?g.bank:0)+delta;
   if(complete)g.practiceExam=null;
   return {ok,delta,explanation:q.explanation,law:q.law,practice:true,complete,correct};
  }
  g.roadQuiz=null;g.bank=(Number.isFinite(g.bank)?g.bank:0)+delta;
  return {ok,delta,explanation:q.explanation,law:q.law};
 }
 const missions=[
 {id:1,km:1,title:"Pierwszy kilometr",goal:"Przejedź przez obszar zabudowany zgodnie z ograniczeniem.",kind:"urban"},
 {id:2,km:2,title:"Bezpieczne skrzyżowanie",goal:"Zatrzymaj się przed STOP i przejedź skrzyżowanie.",kind:"stop"},
 {id:3,km:3,title:"Piesi w mieście",goal:"Przejedź przez przejście dla pieszych bez naruszenia pierwszeństwa.",kind:"ped"},
 {id:4,km:4,title:"Rondo",goal:"Przejedź przez rondo i zasygnalizuj wyjazd.",kind:"roundabout"},
 {id:5,km:5,title:"Poza miastem",goal:"Przejedź poza obszarem zabudowanym zgodnie z limitem.",kind:"rural"}
 ];
 // Each field assignment uses actual places or signed approaches in the shared world.
 const stopAt=(place,button)=>({place,action:"exchange",button});
 const waitAt=(place,seconds)=>({place,action:"wait",seconds});
 const parkAt=place=>({place,action:"park",seconds:2});
 const slowAt=place=>({place,action:"slow"});
 const passSign=code=>({place:code,action:"sign"});
 function assignment(title,goal,stages,question,options,correct){
  missions.push({id:missions.length+1,title,goal,stages,quiz:[question,options,correct]});
 }
 assignment("Przesyłka do przychodni","Odbierz kopertę na parkingu handlowym. Przekaż ją w przychodni.",
  [stopAt("retail","Odbierz kopertę"),stopAt("clinic","Przekaż kopertę")],
  "Co w tej misji potwierdziło doręczenie koperty?",["Wjazd na ulicę przychodni.","Przekazanie koperty na postoju przy celu.","Minięcie tablicy z nazwą miasta."],1);
 assignment("Szkolny poranek","Poczekaj w punkcie zbiórki na materiały dla szkoły. Ostatnie metry na szkolnym parkingu przejedź powoli.",
  [waitAt("estate",3),slowAt("school")],
  "Przy szkole dziecko wychodzi zza zaparkowanego auta. Jak reagujesz?",["Zwalniam i w razie potrzeby zatrzymuję pojazd.","Przyspieszam, żeby szybko minąć parking.","Patrzę wyłącznie na strzałkę GPS."],0);
 assignment("Dyżur na stacji","Sprawdź zapas paliwa przy dystrybutorze, a potem odbierz kartę pojazdu w hurtowni.",
  [{place:"fuel",action:"fuel"},stopAt("warehouse","Odbierz kartę pojazdu")],
  "Na stacji masz pełny zbiornik. Jak zakończysz kontrolę w grze?",["Wracam do menu głównego.","Płacę za ponowne napełnienie baku.","Potwierdzam poziom paliwa przy dystrybutorze."],2);
 assignment("Czytanie drogi","Odszukaj po kolei znak ograniczenia prędkości i znak przejścia dla pieszych. Miń oba w kierunku wskazanym przez GPS.",
  [passSign("B-33"),passSign("D-6")],
  "Jaki obiekt wskazywał drugi znak na trasie?",["Przystanek tramwajowy.","Przejście dla pieszych.","Parking."],1);
 assignment("Manewry na parkingach","Przejedź powoli przez punkt kontrolny przy markecie. Na parkingu galerii wykonaj dwusekundowy postój.",
  [slowAt("market"),parkAt("mall")],
  "Co warto obserwować podczas manewrowania między zaparkowanymi autami?",["Wyłącznie licznik prędkości.","Tylko pojazd z przodu.","Również pieszych i pojazdy wyjeżdżające z miejsc postojowych."],2);
 assignment("Między hurtowniami","Odbierz list przewozowy przy pierwszej rampie i uzyskaj potwierdzenie w innej hurtowni.",
  [stopAt("warehouse","Odbierz list przewozowy"),stopAt("warehouse","Potwierdź odbiór")],
  "Dokąd należało zawieźć list przewozowy?",["Do drugiej hurtowni wskazanej przez GPS.","Z powrotem pod tę samą rampę.","Na najbliższą stację paliw."],0);
 assignment("Odprawa na lotnisku","Odbierz dokumenty w centrum. Na parkingu przy terminalu poczekaj cztery sekundy na odbiór.",
  [stopAt("centre","Odbierz dokumenty"),waitAt("airport",4)],
  "Co przerywa odliczanie postoju przy terminalu?",["Otwarcie mapy po zakończeniu zadania.","Ruszenie z miejsca przed końcem odliczania.","Przyjazd z włączonymi światłami."],1);
 assignment("Z miasta nad wodę","Miń znak końca miejscowości. Zakończ przejazd postojem na parkingu przy plaży.",
  [passSign("E-18a"),parkAt("beach")],
  "Którą tablicę polecił odszukać GPS przed wyjazdem nad wodę?",["Tablicę z numerem autostrady.","Tablicę z nazwą lotniska.","Przekreśloną tablicę z nazwą miejscowości."],2);
 assignment("Objazd miejski","Odszukaj znak skrzyżowania równorzędnego i znak drogi z pierwszeństwem. Zakończ objazd postojem w centrum.",
  [passSign("A-5"),passSign("D-1"),parkAt("centre")],
  "Jaki kształt miał drugi znak na trasie?",["Żółty romb w jasnym obramowaniu.","Czerwony ośmiokąt.","Niebieskie koło."],0);
 assignment("Dyżur terenowy","Odbierz teczkę w hurtowni, zatrzymaj się przy przychodni, przejedź powoli przez punkt przy szkole i oddaj teczkę w punkcie odbioru.",
  [stopAt("warehouse","Odbierz teczkę"),waitAt("clinic",3),slowAt("school"),stopAt("estate","Oddaj teczkę")],
  "Które zadanie kończyło dyżur?",["Tankowanie na stacji.","Przekazanie teczki w punkcie odbioru.","Powrót do szkoły."],1);
 const missionGeneral=[["Przed skrętem w prawo widzisz rowerzystę jadącego prosto wzdłuż opuszczanej drogi. Jak wykonasz manewr?",["Zasygnalizuję, sprawdzę tor rowerzysty i ustąpię przed skrętem.","Zasygnalizuję skręt i pojadę, jeśli rowerzysta jest jeszcze przed przejazdem.","Skręcę przed rowerzystą, jeżeli jadę szybciej."],0,"Kierunkowskaz nie daje pierwszeństwa; skręcający ustępuje rowerzyście jadącemu prosto."],["STOP z P-12 jest przed ograniczoną widocznością. Jak przejedziesz?",["Zatrzymam się dopiero w miejscu widoczności za linią.","Zatrzymam się przed linią, ostrożnie podjadę i ustąpię.","Zwolnię przy linii, zatrzymując się tylko przy nadjeżdżających autach."],1,"Obowiązkowe zatrzymanie i ocena pierwszeństwa to dwa odrębne działania."],["Auto obok stoi przed przejściem, aby przepuścić pieszego. Twój pas jest wolny. Jak jedziesz?",["Omijam powoli, jeśli pieszy pozostaje poza moim pasem.","Omijam, jeśli nie muszę zmieniać pasa.","Nie omijam stojącego pojazdu i ustępuję pieszemu."],2,"Zakaz omijania pojazdu ustępującego pieszemu nie zależy od zajęcia pasa."],["Na rondzie na wewnętrznym pasie masz auto obok na zewnętrznym. Zbliża się Twój zjazd. Jak postąpisz?",["Ustąpię przy zmianie pasa; jeśli nie zdążę bezpiecznie, pojadę dalej po rondzie.","Zasygnalizuję i zjadę z wewnętrznego pasa, bo jadący zewnętrznym musi ustąpić.","Zatrzymam auto obok, aby zjechać przed nim."],0,"Zjazd nie znosi zasad zmiany pasa."],["Na drodze poza miastem jedziesz przy limicie 90 km/h, zbliża się niewidoczny zakręt. Co zrobisz?",["Utrzymam limit, jeśli nie ma znaku dodatkowego ostrzeżenia.","Dobiorę prędkość do widoczności i przyczepności przed zakrętem.","Zwolnię po wjeździe w zakręt, jeśli pojawi się przeszkoda."],1,"Limit nie zastępuje dostosowania prędkości do rzeczywistej widoczności."]];
 const missionChallengeAssignments=[["Dojechałeś do przychodni z przesyłką. Przed wejściem jest zakaz zatrzymywania, a parking dalej jest wolny. Jak wykonasz dostawę?",["Zatrzymam się przed wejściem, jeżeli dostawa potrwa mniej niż minutę.","Zaparkuję w dozwolonym miejscu i przekażę kopertę na postoju.","Włączę awaryjne i przekażę kopertę, pozostając na zakazie."],1,"Wykonanie dostawy nie uchyla zakazu zatrzymywania."],["Przy szkole dziecko jest częściowo zasłonięte przez zaparkowane auto. Jak pojedziesz?",["Zwolnię przed zasłoniętym miejscem, przygotowany do zatrzymania.","Utrzymam limit, jeżeli dziecko nie jest jeszcze widoczne na jezdni.","Zmienię tor bliżej osi jezdni bez wcześniejszego zwolnienia."],0,"Przewidywalne zagrożenie wymaga wcześniejszego zmniejszenia prędkości."],["Przed dłuższą trasą na stacji widzisz pełny bak, ale wskaźnik rezerwy był wcześniej niestabilny. Co sprawdzisz?",["Zignoruję wskazanie, skoro ostatnie tankowanie było pełne.","Wyzeruję licznik podróży zamiast sprawdzania wskaźnika.","Poziom paliwa i ewentualną niesprawność wskazania przed trasą."],2,"Kontrola paliwa jest elementem przygotowania do podróży."],["Minąłeś znak B-33 i zbliżasz się do D-6 bez sygnalizacji. Pieszy stoi przy krawędzi. Jak postąpisz?",["Utrzymam prędkość z B-33, dopóki pieszy nie znajdzie się na moim pasie.","Dostosuję prędkość do przejścia, obserwuję pieszego i jestem gotów ustąpić.","Zmienię pas, jeśli poprzedzający kierowca zwalnia przed przejściem."],1,"Znak limitu nie zwalnia z ostrożności i obowiązków przed przejściem."],["Na parkingu między zaparkowanymi autami pojawia się pieszy i cofający samochód. Jak ruszysz?",["Ruszam, jeśli pieszy jeszcze nie wchodzi na mój tor i mam pierwszeństwo.","Ruszam po klaksonie, oczekując, że cofający samochód się zatrzyma.","Powoli, po sprawdzeniu całego toru, z gotowością do zatrzymania."],2,"Parking wymaga ciągłej obserwacji martwych pól i niechronionych uczestników."],["Wiezie Cię GPS do drugiej hurtowni. Proponuje przejazd ulicą z zakazem dotyczącym Twojego pojazdu. Co zrobisz?",["Wybiorę legalną alternatywę i dowiozę dokument do celu.","Wjadę, jeśli dostawa jest zlecona i trwa krótko.","Wjadę, jeśli GPS zna aktualną trasę i nie pokazuje objazdu."],0,"Nawigacja nie uchyla ograniczeń wjazdu."],["Na terminalu czekasz na dokumenty na pochyłym stanowisku. Jak zabezpieczysz pojazd na czas postoju?",["Pozostawię na luzie, jeśli stoję krótko i pozostaję za kierownicą.","Zabezpieczę przed samoczynnym ruchem i ruszę dopiero po sprawdzeniu otoczenia.","Będę utrzymywał pozycję wyłącznie napędem bez hamulca."],1,"Krótki postój również wymaga zabezpieczenia przed samoczynnym ruchem."],["Wyjeżdżasz z obszaru zabudowanego za D-43, lecz droga nad wodę jest wąska i kręta. Co decyduje o prędkości?",["Wyłącznie ogólny limit poza obszarem zabudowanym.","Prędkość poprzedzającego samochodu, jeśli nie przekracza limitu.","Ograniczenia dla pojazdu oraz widoczność, nawierzchnia i sytuacja na drodze."],2,"Koniec obszaru zabudowanego nie oznacza automatycznie bezpiecznej większej prędkości."],["Znak D-1 wskazuje drogę z pierwszeństwem, ale przed Tobą sygnalizator pokazuje czerwone. Co obowiązuje?",["Czerwony sygnał, a znak nie zezwala wtedy na przejazd.","D-1 ma pierwszeństwo, jeśli ruch poprzeczny jest pusty.","D-1 obowiązuje, dopóki nie miniesz znaku D-2."],0,"Sygnalizacja ma pierwszeństwo przed znakami regulującymi pierwszeństwo."],["Podczas dyżuru przy szkole zbliża się karetka na sygnale. Przed Tobą korek. Jak pomagasz?",["Przyspieszam do punktu odbioru, by szybciej zwolnić drogę.","Bezpiecznie tworzę miejsce do przejazdu, w razie potrzeby zatrzymuję się.","Zatrzymuję się na środku pasa, niezależnie od toru karetki."],1,"Pojazd uprzywilejowany wymaga skutecznego, bezpiecznego ułatwienia przejazdu."]];
 missions.slice(5).forEach((m,i)=>{m.quiz=missionChallengeAssignments[i];});
 const missionCategoryChallenges={"AM":[["W dokumentacji motoroweru podano konstrukcyjną prędkość 45 km/h. Czy zmiana ograniczenia na drodze do 70 km/h zmienia jego klasyfikację?",["Nie, prędkość konstrukcyjna pozostaje cechą pojazdu.","Tak, jeśli motorower porusza się drogą poza miastem.","Tak, gdy kierujący ma także kategorię B."],0,"Klasyfikacja motoroweru zależy od cech konstrukcyjnych, nie limitu drogi."],["Motorower zbliża się do drogi ekspresowej, po której ruch odbywa się z większą prędkością. Jak wybierzesz trasę?",["Wjadę, jeśli limit na wlocie wynosi 50 km/h.","Wybiorę inną drogę dozwoloną dla motoroweru.","Wjadę pasem awaryjnym, by nie spowalniać samochodów."],1,"Motorower nie jest dopuszczony do ruchu na drodze ekspresowej."]],"agricultural":[["Ciągnik rolniczy może konstrukcyjnie jechać 40 km/h. Czy wyższy limit na autostradzie daje mu prawo wjazdu?",["Nie, wybiorę trasę dozwoloną dla ciągnika.","Tak, jeśli jadę wyłącznie prawym pasem.","Tak, jeśli ciągnik jest wyposażony w odpowiednie oświetlenie."],0,"Ciągnik rolniczy nie jest dopuszczony do ruchu na autostradzie."],["Osprzęt ciągnika zasłania część tylnych świateł przed wyjazdem na drogę. Jak przygotujesz pojazd?",["Wyjadę w dzień, kiedy światła nie są potrzebne innym kierowcom.","Zapewnię właściwe oznaczenie i widoczne wymagane światła oraz zabezpieczę osprzęt.","Podniosę osprzęt bez sprawdzania zabezpieczeń, by odsłonić światła."],1,"Wymogi bezpieczeństwa osprzętu i oświetlenia obowiązują także podczas krótkiego przejazdu."]],"trailer":[["Skręcasz zestawem w wąską ulicę. Który obszar jest ważny poza torem auta ciągnącego?",["Tor wewnętrznych kół przyczepy, wychylenie i długość całego zestawu.","Tylko obszar przed przednim zderzakiem auta.","Tor przyczepy można pominąć, jeśli zaczep jest przegubowy."],0,"Przyczepa nie porusza się dokładnie po śladzie pojazdu ciągnącego."],["W czasie cofania zestawem kąt przyczepy szybko rośnie, a ograniczenie placu jest blisko. Co robisz?",["Kontynuuję cofanie, zakładając, że kąt sam zmaleje.","Zatrzymuję się, sprawdzam otoczenie i bezpiecznie koryguję ustawienie.","Zwiększam prędkość, aby szybciej wyprostować zestaw."],1,"Narastające załamanie zestawu wymaga wczesnej korekty."]],"hgv":[["Ciężarówka ma DMC 18 t, lecz rzeczywistą masę 11 t. Znak B-18 pokazuje 12 t bez wyjątków. Czy sam ten znak zakazuje wjazdu?",["Nie, zakaz dotyczy rzeczywistej masy większej niż 12 t.","Tak, ponieważ DMC wynosi 18 t.","Tak, ponieważ wszystkie ciężarówki o DMC ponad 3,5 t objęte są B-18."],0,"B-18 dotyczy rzeczywistej masy całkowitej; inne ograniczenia nadal obowiązują."],["Zbliżasz się ciężarówką do skrętu w prawo, a rowerzysta znajduje się w pobliżu prawego boku. Co robisz?",["Skręcam powoli, bo mam włączony kierunkowskaz i duży pojazd.","Wstrzymuję skręt do sprawdzenia martwego pola i ustąpienia rowerzyście.","Rozpoczynam szeroki skręt, oceniając rowerzystę dopiero w trakcie."],1,"Martwe pole ciężarówki nie zwalnia z obowiązku obserwacji i ustąpienia."]],"bus":[["Autobus przewozi stojących pasażerów i zbliża się do czerwonego światła. Jak planujesz hamowanie?",["Wcześnie i płynnie, uwzględniając przyczepność oraz bezpieczeństwo pasażerów.","Później i mocniej, by jak najdłużej utrzymać płynność ruchu.","Tak samo jak pustym autobusem, jeśli oba mają sprawny ABS."],0,"Pasażerowie stojący są szczególnie narażeni na nagłe zmiany przyspieszenia."],["Z zatoki w obszarze zabudowanym chcesz włączyć się autobusem do ruchu, samochód jest już tuż obok. Jak reagujesz?",["Wyjeżdżam, bo każdy kierowca ma obowiązek natychmiast zrobić miejsce.","Sygnalizuję zamiar i czekam na bezpieczny wyjazd.","Wysuwam przód na pas, aby zmusić kierowcę do zatrzymania."],1,"Obowiązek ułatwienia wyjazdu autobusu nie pozwala mu stworzyć zagrożenia."]],"motorcycle":[["Motocykl ma prawidłowo dobrany homologowany kask, ale pasek jest luźny. Co robisz?",["Dopasowuję i zapinam go prawidłowo przed ruszeniem.","Ruszam, jeśli kask ciasno przylega do głowy.","Ruszam na krótką trasę i poprawiam pasek podczas postoju w ruchu."],0,"Prawidłowe zapięcie jest niezbędne do działania ochronnego kasku."],["Na mokrym zakręcie widzisz metalową pokrywę studzienki. Jak dostosujesz tor i prędkość?",["Zwiększę pochylenie na studzience, żeby szybciej ją minąć.","Zwolnię przed nią, ograniczę pochylenie i gwałtowne ruchy na śliskiej powierzchni.","Zahamuję dopiero na studzience, gdy przednie koło znajdzie się na metalu."],1,"Mokra metalowa powierzchnia może mieć mniejszą przyczepność."]],"quad":[["Przed jazdą quadem po drodze publicznej sprawdzasz pojazd i uprawnienia. Co decyduje o dopuszczeniu?",["Klasyfikacja i dopuszczenie pojazdu do ruchu oraz właściwe uprawnienia.","Wyłącznie pojemność silnika, niezależnie od dokumentów.","Wyłącznie fakt, że kierowca ma dowolną kategorię prawa jazdy."],0,"Uprawnienia zależą od kategorii pojazdu i jego dopuszczenia do ruchu."],["Na łuku mokrej drogi prowadzisz otwarty czterokołowiec. Jak ograniczysz ryzyko utraty kontroli?",["Zahamuję dopiero przy maksymalnym skręcie, aby wykorzystać napęd.","Zmniejszę prędkość przed łukiem i uniknę gwałtownych zmian toru.","Utrzymam limit, bo cztery koła zapobiegają utracie przyczepności."],1,"Cztery koła nie gwarantują stabilności przy zbyt dużej prędkości i śliskiej nawierzchni."]]};
 // Training campaign. IDs, completion ledgers and rewards of M1–15 are stable.
 // Dispatches link through a common story, but all targets are chosen on the
 // current vehicle's connected road network, never by teleporting the driver.
 for(const m of missions){m.km=m.id;m.chapter=m.id<=5?"Pierwsze trasy":m.id<=10?"Dyżur w mieście":"W teren";}
 const footAt=(place,button)=>({place,action:"foot",button});
 const inspectAt=(place,button)=>({place,action:"inspect",button});
 const fuelAt=()=>({place:"fuel",action:"fuel"});
 let chapter;
 function dispatch(title,goal,stages,question,right,second,third,explanation){
  const id=missions.length+1;
  const options=[right,second,third],correct=(Math.floor(id/3)+2*id)%3;
  [options[0],options[correct]]=[options[correct],options[0]];
  missions.push({id,km:id,chapter,title,goal,stages,quiz:[question,options,correct,explanation]});
 }
 chapter="Paczka bez adresu";
 dispatch("Klucz od skrytki","W hurtowni czeka klucz do szkolnej skrytki. Odbierz go w okienku, podjedź pod szkołę i zanieś klucz woźnej.",
  [stopAt("warehouse","Odbierz klucz"),footAt("school","Przekaż klucz woźnej")],
  "Na parkingu szkoły woźna macha do Ciebie zza szlabanu. Czy możesz przekazać klucz bezpośrednio z pasa wjazdowego?",
  "Zwalniam wjazd, parkuję i podchodzę do woźnej.","Zatrzymuję się przy szlabanie, dopóki woźna nie podejdzie.","Wjeżdżam za dostawcą, zanim szlaban opadnie.",
  "Przekazanie klucza na parkingu nie blokuje wjazdu. Przy szlabanie kierowcy skupiają się na otwierającym przejeździe.");
 dispatch("Ślad na etykiecie","Z tyłu pojazdu została taśma z numerem paczki. Sprawdź ją na parkingu szkoły, przejedź wolno przez pasaż i zaparkuj przy hurtowni.",
  [inspectAt("school","Odczytaj numer z taśmy"),slowAt("retail"),parkAt("warehouse")],
  "Tuż po odczytaniu numeru ktoś przestawił wózek za Twoim pojazdem. Jak przygotujesz się do wyjazdu tyłem?",
  "Sprawdzam ponownie obszar za pojazdem i szukam wolnego toru.","Korzystam z wcześniejszych oględzin, cofając po śladzie kół.","Obserwuję wyłącznie stronę, po której zostawiono wózek.",
  "Oględziny opisują sytuację tylko w chwili sprawdzania. Po powrocie za kierownicę przeszkoda może już stać gdzie indziej.");
 dispatch("Dwa podobne numery","Magazynier znalazł dwa listy przewozowe. Odbierz kopie, sprawdź adres w centrum i zanieś właściwą kartę na osiedle.",
  [stopAt("warehouse","Odbierz obie kopie"),waitAt("centre",4),footAt("estate","Oddaj kartę adresową")],
  "GPS podaje dwa wjazdy na osiedle. Krótszy kończy się przy bramie dla pieszych, drugi przy parkingu. Który wybierzesz?",
  "Jadę na parking i porównuję numer budynku z kartą.","Podjeżdżam do bramy pieszej, skoro tam kończy się pinezka.","Pozostawiam przesyłkę w pierwszym budynku o tym numerze.",
  "Wskazanie budynku i dostępny wjazd dla pojazdu mogą być różnymi punktami. Kartę sprawdzasz po zaparkowaniu.");
 dispatch("Kto odebrał kopertę?","Na osiedlu czeka podpisany kwit. Odbierz go pieszo, wypatruj przystanku i przekaż kwit dyspozytorce w centrum.",
  [footAt("estate","Odbierz podpisany kwit"),passSign("D-15"),stopAt("centre","Przekaż kwit")],
  "Autobus zatrzymuje się tuż przed Twoim skrętem w boczną ulicę. Którego zagrożenia nie pokazuje sama strzałka nawigacji?",
  "Przechodnia zasłoniętego przez autobus.","Zmiany godziny przyjazdu po wykonaniu skrętu.","Zmiany numeru drogi po skręcie.",
  "Duży pojazd zasłania przestrzeń przy krawędzi jezdni. Najpierw odzyskaj widoczność, nawet jeżeli GPS już wskazuje skręt.");
 dispatch("Zamknięcie reklamacji","Odbierz protokół w centrum, sprawdź mocowanie z tyłu pojazdu w hurtowni i dostarcz oryginał do szkoły.",
  [stopAt("centre","Odbierz protokół"),inspectAt("warehouse","Sprawdź mocowanie"),footAt("school","Oddaj protokół")],
  "Po kontroli z tyłu pojazdu zauważasz luźny koniec paska. Co potwierdza gotowość do odjazdu?",
  "Pasek jest zabezpieczony, a zamknięcie sprawdzone po poprawce.","Klamra wygląda jak na zdjęciu z początku trasy.","Koniec paska pozostaje w obrysie, gdy pojazd stoi.",
  "Na postoju luźny pasek może wyglądać stabilnie. Przed odjazdem sprawdź również mocowanie po korekcie.");
 chapter="Otwarcie kąpieliska";
 dispatch("Pierwszy obchód","Ratownicy nie dostali planu dojazdu. Odbierz mapę w centrum, sprawdź drogę przy tablicy końca miejscowości i zanieś mapę na kąpielisko.",
  [stopAt("centre","Odbierz mapę"),passSign("E-18a"),footAt("coastal-bathing","Przekaż mapę ratownikowi")],
  "Na mapie wjazd do kąpieliska i droga techniczna kończą się przy tej samej plaży. Co podasz ekipie, która ma przyjechać za Tobą?",
  "Nazwę kąpieliska, drogę do parkingu i stronę wjazdu.","Położenie wieży ratowniczej na brzegu.","Samą odległość od ostatniej tablicy miejscowości.",
  "Punkt widoczny na brzegu nie wyznacza przejezdnego wjazdu. Nazwa i kierunek dojazdu odróżnią dwa końce plaży.");
 dispatch("Prześwit między słupkami","Obsługa chce otworzyć wąską bramę. Odbierz jej wymiary na plaży, przejedź wolno przez punkt przy kąpielisku i odnieś pomiar do centrum.",
  [stopAt("beach","Odbierz pomiar bramy"),slowAt("coastal-bathing"),footAt("centre","Złóż kartę pomiaru")],
  "W modelu brama ma @gate m szerokości, a pojazd @width m. Ile luzu pozostaje po każdej stronie przy idealnym wycentrowaniu?",
  "Po 30 cm.","Po 60 cm.","Po 15 cm.",
  "Różnica to 60 cm na cały przejazd. Połowa przypada na każdą stronę. Obliczenie dotyczy prostego wjazdu.");
 dispatch("Pomyłka w magazynie","Zamiast oznaczeń sektora C przywieziono tabliczki B. W hurtowni porównaj oznaczenia z tyłu pojazdu, potem wymień kwit na plaży.",
  [inspectAt("warehouse","Porównaj numery sektorów"),stopAt("beach","Wymień potwierdzenie")],
  "Na kwicie są pola B–04 i C–04 z identyczną godziną. Jak unikniesz przypisania potwierdzenia niewłaściwej ekipie?",
  "Sprawdzam literę sektora, numer i nazwisko odbiorcy.","Rozróżniam przesyłki według numeru 04 i czasu.","Porównuję wyłącznie kolejność odbiorów w terminalu.",
  "Numer 04 występuje w obu sektorach. Dopiero pełny identyfikator i odbiorca rozstrzygają, gdzie trafiła paczka.");
 dispatch("Dwa zejścia na plażę","Dokumenty powędrowały na sąsiedni parking. Zaczekaj na telefon przy pierwszej plaży, wysiądź na drugim parkingu i odbierz segregator.",
  [waitAt("beach",4),footAt("beach","Odbierz segregator")],
  "Po ruszeniu z pierwszego parkingu zgubiłeś wskazanie GPS. Jak odróżnisz drugi punkt, zanim tam wjedziesz?",
  "Porównam nazwę plaży i jej numer z aktualnym etapem.","Wybiorę pierwszą drogę kończącą się nad wodą.","Wrócę do pinezki z poprzedniego etapu.",
  "Sąsiednie zejścia mają różne parkingi. Powtórzony rodzaj miejsca nie oznacza tego samego celu.");
 dispatch("Ostatni autobus znad wody","Kierownik kąpieliska prosi o sprawdzenie dojazdu na przystanek. Odbierz rozpiskę, miń oznakowanie przystanku i zaparkuj w centrum.",
  [footAt("coastal-bathing","Odbierz rozkład"),passSign("D-15"),parkAt("centre")],
  "Ostatnie połączenie odjeżdża o 20.10. Przejście z parkingu trwa 9 minut, a ekipa ma być przy autobusie 6 minut wcześniej. Kiedy najpóźniej musi ruszyć pieszo?",
  "O 19.55.","O 20.01.","O 19.49.",
  "Od 20.10 odejmij 6 minut zapasu i 9 minut marszu. Czas parkowania trzeba uwzględnić osobno.");
 chapter="Zamknięta sala";
 dispatch("Próba przed koncertem","Próba przenosi się ze szkoły do domu kultury. Zabierz listę, zwolnij na parkingu osiedla i odszukaj kierownika nowej sali.",
  [stopAt("school","Odbierz listę muzyków"),slowAt("estate"),footAt("community","Oddaj listę kierownikowi")],
  "Na placu przy sali idą dwie grupy. Jedna znika za rzędem dostawczaków. Który obraz najpełniej opisuje sytuację?",
  "Część pieszego przejścia jest niewidoczna, nawet gdy widoczna część jest pusta.","Liczba osób przed pojazdem spadła, więc droga do sali jest wolna.","Znikająca grupa przeszła na chodnik, bo nie widać jej w lusterku.",
  "Zasłonięty chodnik może się łączyć z przejazdem. Obserwuj jego wylot i zostaw sobie miejsce na zatrzymanie.");
 dispatch("Bilet z inną godziną","Kasa galerii wydrukowała starą godzinę. Zabierz wzór biletu, poczekaj przy szkole na decyzję i dostarcz korektę do domu kultury.",
  [footAt("mall","Odbierz wzór biletu"),waitAt("school",3),stopAt("community","Potwierdź zmianę godziny")],
  "Próba zaczęła się 15 minut później. Zostało 25 minut rezerwy, a objazd zajmie 18 minut. Co przekażesz obsłudze, jeśli oba opóźnienia obciążają tę samą rezerwę?",
  "Zabraknie 8 minut.","Zostanie 7 minut.","Zabraknie 18 minut.",
  "Łączne opóźnienie to 33 minuty. Odjęcie 25 minut rezerwy zostawia 8 minut do uzgodnienia z obsługą.");
 dispatch("Listwa od futerału","Muzyk zgubił element futerału. Obejrzyj tył pojazdu przy sali, odbierz część w pasażu i odnieś ją do szkoły.",
  [inspectAt("community","Sprawdź ślad na osłonie"),stopAt("retail","Odbierz listwę"),footAt("school","Zwróć część")],
  "Przy wysiadaniu drzwi sąsiedniego auta ograniczają miejsce z jednej strony. Jak sprawdzisz, czy można obejść pojazd?",
  "Patrzę, czy pozostaje ciągłe przejście od drzwi do tylnej części.","Sprawdzam tylko odstęp przy tylnym kole.","Ocenę miejsca opieram na szerokości namalowanej zatoki.",
  "Przejście musi być dostępne na całej długości. Wystający element może zamykać je w połowie pojazdu.");
 dispatch("Gdzie staną goście?","Organizatorka szuka miejsca dla kolejnej grupy. Miń znak parkingu, sprawdź powolny przejazd przez plac galerii i zaparkuj przy sali.",
  [passSign("D-18"),slowAt("mall"),parkAt("community")],
  "W symulatorze pojazd ma @length m długości. Pole ma @bay m, a organizator prosi o 0,5 m z przodu i 0,8 m z tyłu. Czy zmieścisz się z tym zapasem?",
  "Zabraknie 30 cm.","Pozostanie 20 cm.","Zmieści się dokładnie.",
  "Pole jest dłuższe od pojazdu o metr. Wymagane dwa odstępy to razem 1,30 m, jeszcze przed uwzględnieniem manewru.");
 dispatch("Po zgaszeniu świateł","Po koncercie trzeba zwrócić dwa komplety kluczy. Odbierz je w domu kultury. Pierwszy oddaj przy szkole, drugi w centrum.",
  [stopAt("community","Odbierz dwa komplety"),footAt("school","Oddaj klucze do szkoły"),footAt("centre","Oddaj klucze do sali")],
  "Po oddaniu pierwszego kompletu odkrywasz, że pokwitowanie obejmuje oba. Co robisz przed wyjazdem?",
  "Koryguję liczbę i zachowuję drugi komplet do następnego etapu.","Zostawiam oba komplety w szkole, skoro tak podaje kwit.","Dopisuję dwa miejsca odbioru bez potwierdzenia drugiej osoby.",
  "Dokument powinien odzwierciedlać to, co rzeczywiście przekazano. Drugi odbiorca potwierdza własny odbiór.");
 chapter="Przyjęcie do warsztatu";
 dispatch("Brakująca karta pojazdu","W komisie brakuje karty przeglądu. Obejrzyj oznaczenie z tyłu pojazdu i podjedź po właściwą kartę do warsztatu.",
  [inspectAt("dealer","Spisz oznaczenie"),stopAt("salvage","Odbierz kartę przeglądu")],
  "W rejestrze widnieją dwa pojazdy tego samego modelu i koloru. Co rozstrzyga, której karty szukasz?",
  "Pełny identyfikator konkretnego pojazdu.","Kolor, rok produkcji i miejsce na placu.","Model i podobny stan licznika.",
  "Stanowiska można zamienić, a podobny przebieg niczego nie potwierdza. Karta dotyczy jednego egzemplarza.");
 dispatch("Powrót po część","Część do naprawy czeka w hurtowni. Odbierz kwit, potwierdź zgodność numeru przy pojeździe i wróć do okienka warsztatu.",
  [stopAt("salvage","Odbierz numer zamówienia"),inspectAt("warehouse","Porównaj numer części"),footAt("salvage","Zanieś zgodę na montaż")],
  "Na części jest numer 840-2, na zleceniu 840-2R. Oba opakowania pasują do opisu modelu. Jak zamkniesz odbiór?",
  "Proszę magazyn o sprawdzenie wersji i strony montażu.","Przyjmuję część, bo zgadza się pierwszych pięć znaków.","Porównuję wymiary opakowań i pomijam przyrostek.",
  "Dopisek może oznaczać inną wersję. Sam model pojazdu nie potwierdza zgodności konkretnego elementu.");
 dispatch("Krótka jazda próbna","Warsztat prosi o kontrolę po naprawie. Wjedź powoli na parking komisu, miń oznaczenie nierównej drogi i wróć na postój do warsztatu.",
  [slowAt("dealer"),passSign("A-11"),parkAt("salvage")],
  "Stuk pojawia się tylko na nierównej nawierzchni. Który zapis będzie najprzydatniejszy podczas kolejnej próby?",
  "Odcinek, kierunek, prędkość oraz moment wystąpienia odgłosu.","Łączny czas przejazdu i liczba pokonanych skrzyżowań.","Godzina rozpoczęcia próby i miejsce ostatniego postoju.",
  "Mechanik może odtworzyć warunki, jeśli zna rodzaj nawierzchni, kierunek i prędkość. Sam czas przejazdu tego nie wskazuje.");
 dispatch("Koszt objazdu","Sprawdź poziom paliwa, miń znak robót i zanieś do warsztatu wyliczenie dodatkowego zużycia.",
  [fuelAt(),passSign("A-14"),footAt("salvage","Oddaj kartę zużycia")],
  "Model zużywa @rate l na 100 km. Ile dodatkowego paliwa w grze pochłoną dwa objazdy po 10 km?",
  "Około @f20 l.","Około @f10 l.","Około @f40 l.",
  "Oba objazdy to 20 km, czyli jedna piąta dystansu odniesienia. Stosujemy stałe zużycie z symulatora.");
 dispatch("Wydanie po naprawie","W warsztacie odbierz potwierdzenie, przy komisie sprawdź tylną część pojazdu. Zakończ dyżur postojem na osiedlu.",
  [footAt("salvage","Odbierz potwierdzenie naprawy"),inspectAt("dealer","Sprawdź osłonę"),parkAt("estate")],
  "Mechanik oddał pojazd i podał koszt części, ale w pokwitowaniu są też robocizna i odbiór. Jak sprawdzisz końcowy koszt?",
  "Porównuję każdą pozycję z uzgodnioną wyceną i potwierdzam wykonanie.","Sprawdzam jedynie zgodność numeru części z zamówieniem.","Uznaję wszystkie pozycje, jeśli suma mieści się w budżecie.",
  "Budżet wyznacza granicę wydatku. Dopiero porównanie zakresu pozwala wykryć naliczenie niewykonanej usługi.");
 chapter="Linia zastępcza";
 dispatch("Kartka na przystanku","Przy szkole oczekują na nowy rozkład. Odbierz go w centrum, sprawdź oznaczenie przystanku i przekaż kartkę opiekunce.",
  [stopAt("centre","Odbierz rozkład zastępczy"),passSign("D-15"),footAt("school","Oddaj rozkład")],
  "Po obu stronach ulicy przystanek ma tę samą nazwę. Który dodatkowy szczegół odróżnia dwa odjazdy o tej samej godzinie?",
  "Kierunek i następny przystanek danej linii.","Numer strefy biletowej.","Kolor paska na tabliczce z nazwą przystanku.",
  "Ta sama linia może równocześnie obsługiwać przeciwne kierunki. Sprawdź przystanek następny w kolejności.");
 dispatch("Kłopotliwa zatoka","Dyspozytorka zgłasza zastawiony wjazd przy osiedlu. Obejrzyj dojazd, miń znak ruchu jednokierunkowego i złóż raport w galerii.",
  [slowAt("estate"),passSign("D-3"),footAt("mall","Przekaż raport o dojeździe")],
  "Po minięciu wjazdu na ulicy jednokierunkowej GPS wskazuje za plecy. Jak odzyskasz trasę w symulatorze?",
  "Jadę dalej i wybieram połączony objazd prowadzący do wjazdu.","Wracam przeciwnym pasem tego samego odcinka.","Zawracam, gdy za mną nie widać pojazdów.",
  "Strzałka do celu nie zmienia kierunku ulicy. Ponowne wytyczenie trasy wykorzystuje dostępne połączenia.");
 dispatch("Minuty do przesiadki","Odbierz meldunek z punktu we wsi. Przy przystanku sprawdź stronę drogi, a na parkingu w centrum poczekaj na koordynatora.",
  [stopAt("village","Odbierz meldunek"),passSign("D-15"),waitAt("centre",5)],
  "Między przyjazdem a odjazdem jest 12 minut. Pierwszy kurs opóźnił się o 7 minut, przejście trwa 6 minut. Jaki jest wynik bez zmiany odjazdu?",
  "Brakuje minuty na przesiadkę.","Pozostaje minuta zapasu.","Pozostaje pięć minut zapasu po przejściu.",
  "Po opóźnieniu zostaje pięć minut. Sześciominutowe przejście kończy się minutę po odjeździe.");
 dispatch("Pętla przy galerii","Organizator sprawdza dwa możliwe miejsca nawrotu. Wjedź wolno na parking galerii, a przy innej galerii zaparkuj. Odwieź kartę trasy do centrum.",
  [slowAt("mall"),parkAt("mall"),stopAt("centre","Zwróć kartę trasy")],
  "Na prostej pojazd mieści się w przejeździe. Co jeszcze trzeba sprawdzić przy ciasnym łuku między wysepkami?",
  "Tor kół po wewnętrznej stronie i obrys po zewnętrznej.","Wyłącznie szerokość wjazdu między pierwszą parą słupków.","Sam odstęp widoczny w lusterku po wewnętrznej stronie.",
  "Na łuku różne części pojazdu zakreślają różne tory. Pojedynczy pomiar szerokości nie opisuje manewru.");
 dispatch("Raport po ostatnim kursie","Ze szkoły zabierz poprawki, w centrum uzyskaj podpis, a przy domu kultury zanieś dokument koordynatorowi.",
  [footAt("school","Zabierz poprawki"),waitAt("centre",4),footAt("community","Złóż raport")],
  "GPS zapisał 40 km trasy, a licznik 43 km. Po drodze był dodatkowy dojazd po podpis. Jak rozliczysz przejazd?",
  "Zapisuję 43 km i osobno opisuję trzy kilometry różnicy.","Przyjmuję 40 km i pomijam dojazd.","Dodaję trzy kilometry jeszcze raz do stanu licznika.",
  "Licznik już obejmuje dodatkowy dojazd. Opis różnicy umożliwia sprawdzenie przejazdu bez podwójnego liczenia.");
 chapter="Dzień otwarty na torze";
 dispatch("Pierwsze identyfikatory","Załoga toru czeka na listę zgłoszeń. Odbierz ją w galerii, miń oznakowanie ronda i zgłoś się przy wejściu na tor.",
  [footAt("mall","Zabierz listę zgłoszeń"),passSign("C-12"),stopAt("raceway","Zgłoś się do obsługi")],
  "Wjazdy do stref dla widzów i zawodników mają wspólną bramę. Masz identyfikator organizatora bez numeru stanowiska. Gdzie go sprawdzisz?",
  "Przy punkcie obsługi przed rozjazdem.","Dopiero w kolejce na tor, za samochodami załogi.","W pierwszym wolnym boksie, po rozstawieniu sprzętu.",
  "Wspólna brama nie oznacza wspólnych stanowisk. Sprawdzenie przy wjeździe ogranicza cofanie w tłumie.");
 dispatch("Dwóch sędziów, jeden numer","Przy torze odbierz numer radiowy. Poczekaj na porównanie list w centrum i zanieś poprawkę do drugiego punktu załogi.",
  [stopAt("raceway","Odbierz kartę radiową"),waitAt("centre",5),footAt("community","Zanieś poprawkę")],
  "Przez radio słyszysz polecenie dla numeru 12. Wiesz, że oba zespoły mają taki numer. Co potwierdzisz przed zmianą miejsca?",
  "Nazwę zespołu, odcinek i ustalony numer.","Samo brzmienie numeru w drugim wywołaniu.","Pozycję pojazdu stojącego najbliżej bramy.",
  "Powtórzenie tego samego numeru nie wyjaśnia, do kogo był skierowany meldunek. Potrzebny jest drugi identyfikator.");
 dispatch("Lotny punkt kontroli","Na parkingu hurtowni sprawdź oznaczenie z tyłu, przy komisie przejedź wolno obok kontroli i zaparkuj przy torze.",
  [inspectAt("warehouse","Sprawdź oznaczenie zespołu"),slowAt("dealer"),parkAt("raceway")],
  "Czujnik rejestruje przejazd w chwili minięcia go przednim kołem. Drugi koniec pojazdu jeszcze zajmuje bramkę. Kiedy obsługa może użyć jej ponownie?",
  "Po zwolnieniu przejazdu przez cały pojazd.","Gdy wydrukuje się pierwszy pomiar.","Gdy kierowca minie stanowisko sędziego.",
  "Pomiar czasu i zwolnienie przestrzeni to dwa różne zdarzenia. Tylny obrys pojazdu może pozostawać w bramce.");
 dispatch("Zapas na powrót","Przed odbiorem wyników sprawdź stan paliwa. Odbierz wydruk przy torze i zanieś go do punktu w galerii.",
  [fuelAt(),stopAt("raceway","Odbierz wydruk pomiaru"),footAt("mall","Oddaj wyniki")],
  "Do celu jest 35 km, a do kolejnego postoju po wykonaniu zadania jeszcze 15 km. Przy zużyciu @rate l na 100 km jaki zapas pokryje oba odcinki w grze?",
  "@f50 l.","@f40 l.","@f60 l.",
  "Trasa liczy w sumie 50 km. W modelu przy stałym spalaniu pokrywa ją połowa zużycia podanego dla 100 km.");
 dispatch("Zjazd ekipy technicznej","Zabierz kartę zamknięcia imprezy na torze. Miń oznakowanie końca drogi z pierwszeństwem, potem odnieś kartę do magazynu.",
  [footAt("raceway","Zabierz kartę zamknięcia"),passSign("D-2"),stopAt("warehouse","Zwróć kartę zespołu")],
  "Po opuszczeniu toru GPS wciąż prowadzi prosto, ale właśnie minąłeś D-2. Która informacja jest potrzebna przed kolejnym skrzyżowaniem?",
  "Aktualne oznakowanie własnego wlotu i sytuacja na drogach poprzecznych.","Kierunek jazdy ostatniego samochodu ekipy.","Przebieg najkrótszej trasy na mapie imprezy.",
  "Kierunek trasy nie określa pierwszeństwa. Przy kolejnym wlocie ponownie obserwujesz oznakowanie oraz innych uczestników.");
 chapter="Remont na dojeździe";
 dispatch("Przerwana dostawa","Magazynier zgłasza zamknięcie starego wjazdu. Odbierz nowy szkic, wypatrz roboty drogowe i dostarcz kopię administracji osiedla.",
  [stopAt("warehouse","Zabierz szkic objazdu"),passSign("A-14"),footAt("estate","Dostarcz szkic zarządcy")],
  "Na szkicu wjazd prowadzi przez bramę od północy. Przy drodze od południa widać ten sam numer budynku. Co potwierdzi właściwą trasę?",
  "Oznaczenie czynnej bramy i droga dojazdowa z aktualnego szkicu.","Krótsza odległość do numeru budynku.","Lokalizacja miejsca postoju poprzedniej zmiany.",
  "Adres nie zmienił się po przeniesieniu wjazdu. Ostatnie metry wyznaczają czynna brama i jej dojazd.");
 dispatch("Bramka pomiarowa","Przy markecie przejedź przez punkt pomiarowy z małą prędkością. W warsztacie sprawdź oznaczenie pojazdu i zanieś wynik do biura w centrum.",
  [slowAt("market"),inspectAt("salvage","Odczytaj numer karty"),footAt("centre","Dostarcz wynik pomiaru")],
  "Przejazd ma @gate m, pojazd @width m. Nowa bariera zabiera 20 cm szerokości. Jaki jest teraz luz przy wycentrowaniu pojazdu?",
  "Po 20 cm z każdej strony.","Po 40 cm z każdej strony.","Po 10 cm z każdej strony.",
  "Z początkowej różnicy 60 cm pozostaje 40 cm. Po wycentrowaniu połowa przypada na każdą stronę.");
 dispatch("Odcinek wahadłowy","Porównaj dwie informacje o dojeździe. Miń znak robót, odszukaj ostrzeżenie o sygnalizacji i zatrzymaj się dla koordynatora przy pasażu.",
  [passSign("A-14"),passSign("A-29"),waitAt("retail",4)],
  "Kolejka rusza, ale za zwężeniem nie ma już miejsca na Twój pojazd. Co ma znaczenie przy ocenie przejazdu?",
  "Możliwość opuszczenia zwężenia całym pojazdem.","Długość kolejki, która ustawiła się za Tobą.","Samo ruszenie pojazdu na początku kolumny.",
  "Wolna przestrzeń na wyjeździe decyduje, czy po zmianie kierunku ruchu przejazd pozostanie wolny.");
 dispatch("Utracona tabliczka","Mieszkańcy zgubili informację o objazdach. Zabierz druk w pasażu, miń tablicę wjazdową do miejscowości i oddaj go we wsi.",
  [footAt("retail","Zabierz wydruk objazdu"),passSign("E-17a"),stopAt("village","Potwierdź odbiór we wsi")],
  "Przy wjeździe widzisz nazwę miejscowości. Jak odróżnisz potwierdzenie adresu od informacji o początku obszaru zabudowanego?",
  "Nazwę sprawdzam na E-17a, granicę obszaru na D-42.","Przyjmuję, że obie granice zaczynają się na E-17a.","Obie granice wyznaczam po pierwszym budynku.",
  "Mapa gry rozdziela oznaczenie miejscowości i początku obszaru zabudowanego. Tablice mogą występować w różnych punktach.");
 dispatch("Koniec objazdu","Zbierz kwity z dwóch hurtowni, zatrzymaj się w centrum i oddaj dyspozytorce zestawienie odległości.",
  [stopAt("warehouse","Zabierz kwit wyjazdu"),stopAt("warehouse","Odbierz kwit powrotu"),parkAt("centre")],
  "Objazd miał 12 km i zastąpił sześciokilometrowy odcinek. Wykonano dwa pełne kursy tam i z powrotem tym objazdem. Ile kilometrów przybyło?",
  "24 km.","12 km.","48 km.",
  "Jedna zmiana trasy dodaje 6 km. Dwa kursy w obie strony oznaczają cztery przejazdy przez zmieniony odcinek.");
 chapter="Targ w dwóch gminach";
 dispatch("Lista wystawców","Zabierz rejestr we wsi. Przejedź przez strefę rozstawiania stoisk przy markecie i odszukaj organizatora w centrum.",
  [stopAt("village","Odbierz rejestr"),slowAt("market"),footAt("centre","Przekaż listę wystawców")],
  "Przy rozstawianiu stoisk kolega pokazuje wolną przestrzeń. Na chwilę tracisz go z oczu. Która informacja uzasadnia ponowne ruszenie?",
  "Widzę ponownie osobę kierującą manewrem oraz wolną trasę.","Ostatni sygnał przed utratą kontaktu oznaczał jazdę.","Zniknięcie osoby z lusterka oznacza, że jest poza torem.",
  "Ostatni sygnał opisuje wcześniejszy stan placu. Kiedy zmienia się ustawienie ludzi i stoisk, potrzebujesz aktualnego obrazu.");
 dispatch("Pieczęć drugiej gminy","W pierwszym centrum odbierz kartę stoiska, w kolejnym uzyskaj pieczęć. Wróć z dokumentem do punktu we wsi.",
  [footAt("centre","Odbierz kartę stoiska"),waitAt("centre",4),stopAt("village","Zwróć kartę z pieczęcią")],
  "Po zmianie pojazdu GPS wrócił na inną trasę. Jak sprawdzisz, czy druga pieczęć należy do tej samej misji?",
  "Sprawdzam kategorię, numer misji i bieżący etap.","Porównuję tylko liczbę kilometrów na liczniku.","Wybieram najbliższy budynek o tej samej nazwie.",
  "Gra zapisuje etapy osobno dla poszczególnych kategorii. Przebieg całej jazdy nie jest licznikiem jednej misji.");
 dispatch("Wąski przejazd przy stoiskach","W pasażu sprawdź mocowanie oznaczenia, przy markecie potwierdź wolny przejazd i zaparkuj w galerii.",
  [inspectAt("retail","Sprawdź tabliczkę wystawcy"),slowAt("market"),parkAt("mall")],
  "Rząd stoisk lekko zakręca. W lusterku na początku manewru widziałeś duży odstęp. Co obserwujesz w trakcie skrętu?",
  "Zmianę odstępu przy boku, tylnym narożu i przednim obrysie.","Wyłącznie odległość od stojaka po stronie zewnętrznej.","Samą odległość między pierwszymi dwoma stoiskami.",
  "Na zakręcie odstęp zmienia się wzdłuż pojazdu. Początkowy pomiar nie opisuje miejsca przy tylnym narożu.");
 dispatch("Zaginiony kupon","Na jednym z dwóch targowisk został kwit za stoisko. Zbierz numery z dwóch marketów i zanieś je do domu kultury.",
  [stopAt("market","Zapisz pierwszy numer"),footAt("market","Odczytaj drugi numer"),footAt("community","Zwróć kupon organizatorce")],
  "Wydano kupony od 181 do 205 włącznie. Dwa anulowano, jednego nie zwrócono. Ile ważnych kuponów wróciło?",
  "22.","21.","23.",
  "Numery 181–205 obejmują 25 kuponów. Odejmujesz dwa anulowane i jeden ważny, którego jeszcze brakuje.");
 dispatch("Powrót po zamknięciu stoisk","Poczekaj we wsi na potwierdzenie zakończenia targu. Sprawdź paliwo, miń oznakowanie zwierząt gospodarskich i zwróć rejestr.",
  [waitAt("village",5),fuelAt(),passSign("A-18a"),stopAt("centre","Oddaj rejestr targu")],
  "Za pierwszym zwierzęciem widać otwartą bramę gospodarstwa. Jak zmienia to ocenę drogi?",
  "Przy bramie mogą pojawić się kolejne zwierzęta, więc obserwuję także pobocza.","Po zejściu pierwszego zwierzęcia cała grupa jest już poza drogą.","Skupiam się na mijanym zwierzęciu, bo pozostałe będą szły po jego śladzie.",
  "Wyjście z zagrody może pozostawać zasłonięte. Widok jednego zwierzęcia nie określa wielkości grupy.");
 chapter="Zmiana na lotnisku";
 dispatch("Koperta z terminalu","W terminalu kierownik zostawił plan odbiorów. Odbierz go pieszo, potwierdź godzinę przyjazdu w centrum i zaparkuj przy hotelowym punkcie w galerii.",
  [footAt("airport","Odbierz plan odbiorów"),stopAt("centre","Potwierdź godzinę"),parkAt("mall")],
  "Samolot wylądował o 18.12. Do hali pasażerowie dojdą po 14 minutach, a na parking po kolejnych 8. Kiedy najwcześniej będą przy pojeździe?",
  "O 18.34.","O 18.26.","O 18.42.",
  "Czas dojścia do hali i czas dojścia do parkingu sumują się. Żaden z tych odcinków nie zaczyna się przed zakończeniem poprzedniego.");
 dispatch("Zmieniona brama odbioru","Poczekaj przy galerii na numer bramy. Miń znak drogi jednokierunkowej i przekaż kartkę na parkingu terminalu.",
  [waitAt("mall",3),passSign("D-3"),footAt("airport","Oddaj nowy numer bramy")],
  "Widzisz znajomego po przeciwnej stronie ogrodzenia lotniska. Wskazuje krótszą drogę przez zaplecze. Który cel ustawisz?",
  "Publiczny parking przy terminalu i ustalone miejsce spotkania.","Najbliższy punkt na ogrodzeniu.","Boczną drogę techniczną do płyty lotniska.",
  "Publiczne dojście do terminalu i zaplecze obsługi mają oddzielne wejścia. Znaczenie ma dostępna droga, a nie odległość w linii prostej.");
 dispatch("Etykieta bez nazwiska","Pracownik znalazł oderwaną etykietę. Sprawdź tył pojazdu na lotnisku, odbierz drugą część w pasażu i dostarcz obie do centrum.",
  [inspectAt("airport","Sprawdź tylną osłonę"),stopAt("retail","Odbierz fragment etykiety"),footAt("centre","Oddaj oba fragmenty")],
  "Na jednym fragmencie jest data i numer lotu, na drugim tylko końcówka numeru bagażu. Co pozwoli dopasować zgłoszenie?",
  "Porównanie pełnego numeru z kwitem nadania w punkcie obsługi.","Zgodna końcówka numeru oraz kolor torby.","Zgodna data oraz miejsce postoju pojazdu.",
  "Jednym lotem podróżuje wiele osób i wiele podobnych toreb. Pełny numer rozróżnia konkretne nadanie.");
 dispatch("Paliwo przed kolejną zmianą","Odbierz kartę następnej zmiany w centrum. Przy dystrybutorze sprawdź poziom paliwa i zaparkuj na lotnisku.",
  [stopAt("centre","Zabierz grafik"),fuelAt(),parkAt("airport")],
  "Na karcie zmiany trzeba wpisać zużycie dla 80 km przy stałej stawce @rate l na 100 km. Co wpiszesz?",
  "@f80 l.","@f60 l.","@f40 l.",
  "Dla 80 km mnożysz zużycie z karty pojazdu przez 0,8. Pojemność zbiornika nie jest tu potrzebna.");
 dispatch("Nocny dyżur przekazany","Odbierz dziennik przy terminalu. Sprawdź oznaczenie początku obszaru zabudowanego, poczekaj przy centrum i odnieś klucz na osiedle.",
  [stopAt("airport","Odbierz dziennik zmiany"),passSign("D-42"),waitAt("centre",4),footAt("estate","Oddaj klucz następcy")],
  "Jeden wpis w dzienniku jest z 23.52, kolejny z 00.17 następnego dnia. Ile czasu upłynęło między zgłoszeniami?",
  "25 minut.","35 minut.","15 minut.",
  "Do północy upłynęło osiem minut, następnie siedemnaście. Do rozliczenia zmiany użyj obu dat.");
 chapter="Cicha przesyłka";
 dispatch("Poranny meldunek","Z przychodni odbierz pustą kartę transportu. Przy szkole przejedź powoli przez plac i dostarcz kartę do punktu na osiedlu.",
  [stopAt("clinic","Odbierz pustą kartę"),slowAt("school"),footAt("estate","Oddaj kartę koordynatorowi")],
  "Koordynator chce potwierdzenia dojazdu, a na karcie widać dane pacjenta. Co wystarczy wpisać do wspólnego dziennika kierowców?",
  "Numer zlecenia, czas i potwierdzenie odbioru.","Zdjęcie obu stron karty.","Nazwisko pacjenta i przyczynę wizyty.",
  "Do sprawdzenia przebiegu kursu wystarczą dane zlecenia. Nie trzeba rozpowszechniać informacji o wizycie.");
 dispatch("Dwie przychodnie","W pierwszej przychodni zabierz dokumenty. Przy drugiej poczekaj na właściwego odbiorcę i wróć z potwierdzeniem do biura w centrum.",
  [footAt("clinic","Zabierz dokumenty"),waitAt("clinic",5),footAt("centre","Złóż potwierdzenie")],
  "Pracownik z sąsiedniej placówki proponuje odbiór za koleżankę. Jak zamkniesz zlecenie z imiennym odbiorem?",
  "Uzgodnię zmianę z koordynatorem i sprawdzę osobę odbierającą.","Wpiszę nazwisko z formularza i przekażę dokumenty zastępcy.","Wystarczy potwierdzenie, że obie placówki współpracują.",
  "Deklarowane zastępstwo nie potwierdza, komu powierzono dokument. Zmiana wymaga uzgodnienia i poprawnego zapisu.");
 dispatch("Zapasowe formularze","Przy pasażu odbierz wydruk, sprawdź zabezpieczenie koperty przy hurtowni i zaparkuj przy przychodni.",
  [stopAt("retail","Odbierz zapas formularzy"),inspectAt("warehouse","Sprawdź zamknięcie torby"),parkAt("clinic")],
  "Numer plomby w dzienniku to 2216. Na torbie odczytujesz 2261. Jak zachowasz możliwość późniejszego wyjaśnienia różnicy?",
  "Wstrzymam przekazanie, zapiszę oba numery i uzgodnię dalszy krok.","Poprawię numer w dzienniku bez pozostawiania poprzedniej wartości.","Oddam torbę i wpiszę zgodność, jeśli liczba kopert się zgadza.",
  "Zapis obu wartości pozwala odtworzyć moment zauważenia rozbieżności. Sama liczba kopert nie wyjaśnia numeru plomby.");
 dispatch("Wejście od podwórza","Przychodnia przeniosła odbiór na drugą stronę budynku. Odbierz wskazówki na osiedlu, miń znak parkingu i zanieś kartę do recepcji.",
  [stopAt("estate","Odbierz instrukcję dojścia"),passSign("D-18"),footAt("clinic","Oddaj kartę w recepcji")],
  "Ostatnie 90 m pokonujesz pieszo z prędkością 1,5 m/s. Na potwierdzenie odbioru potrzeba 45 sekund. Ile łącznie do zakończenia, bez powrotu?",
  "1 minuta i 45 sekund.","2 minuty i 15 sekund.","2 minuty i 45 sekund.",
  "Dziewięćdziesiąt metrów przy 1,5 m/s to minuta. Dodajesz czas przekazania, ponieważ pytanie nie obejmuje powrotu.");
 dispatch("Lista zamkniętych zleceń","W centrum odbierz listę, sprawdź raport zgłoszeń we wsi i wróć do przychodni z kompletem podpisów.",
  [footAt("centre","Odbierz zestawienie"),waitAt("village",4),footAt("clinic","Przekaż zestawienie")],
  "Na liście jest 17 zleceń. Dwa odwołano, trzy przekazano innej zmianie. Masz jedenaście pokwitowań. Ilu własnych pokwitowań brakuje?",
  "Jednego.","Trzech.","Czterech.",
  "Do zamknięcia na Twojej zmianie pozostało dwanaście kursów. Jedenaście podpisów pozostawia jeden przypadek do sprawdzenia.");
 chapter="Po obu stronach lasu";
 dispatch("Odblaski na skraju wsi","Odbierz szkic drogi we wsi, wypatrz ostrzeżenie o dzikich zwierzętach i odnieś mapę do centrum.",
  [stopAt("village","Zabierz szkic leśnego odcinka"),passSign("A-18b"),footAt("centre","Oddaj uzupełniony szkic")],
  "Na skraju drzew widzisz krótki odblask, potem znika za krzakami. Jak odróżnisz ciągły rząd słupków od możliwej przeszkody?",
  "Sprawdzam położenie względem pobocza i czy punkt porusza się niezależnie od szeregu.","Zakładam, że każdy powtarzalny błysk jest słupkiem.","Uznaję, że zniknięcie odblasku potwierdza wolną drogę.",
  "Widoczność może zmieniać się przez roślinność. Pojedynczego błysku nie wystarczy, by wykluczyć ruch przy krawędzi drogi.");
 dispatch("Zakładka na mapie","Na początku trasy odbierz mapę przy szkole. Odszukaj ostrzeżenia o zakrętach w prawo i w lewo, potem zaparkuj we wsi.",
  [footAt("school","Odbierz mapę rajdu"),passSign("A-1"),passSign("A-2"),parkAt("village")],
  "Po pierwszym zakręcie GPS zapowiada następny w przeciwną stronę. Kiedy najlepiej ocenić prędkość wejścia w drugi łuk?",
  "Na odcinku przed łukiem, biorąc pod uwagę widoczny fragment drogi.","Dopiero po minięciu środka drugiego łuku.","Według prędkości pierwszego łuku, skoro zakręty są oznaczone podobnie.",
  "Dwa podobne ostrzeżenia mogą prowadzić do łuków o zupełnie innym promieniu i widoczności.");
 dispatch("Meldunek z rozwidlenia","Zgłoszono dwa podobne drogowskazy. Spisz pierwszy kierunek, miń tablicę końca miejscowości i potwierdź dojazd we wsi.",
  [passSign("E-2a"),passSign("E-18a"),stopAt("village","Wyślij meldunek z trasy")],
  "Podając miejsce rozwidlenia masz nazwę drogi, kierunek i dwa odczyty kilometrażu. Jak ustalisz kierunek rosnących numerów?",
  "Porównam kolejne odczyty na tej samej drodze w kolejności przejazdu.","Przyjmę, że kilometraż zawsze rośnie w kierunku północy.","Użyję większej wartości z dwóch różnych dróg.",
  "Kilometraż odnosi się do konkretnego ciągu drogi. Dwie wartości z różnych tras nie pozwalają określić jego kierunku.");
 dispatch("Odcięta dostawa","W hurtowni odbierz zmienioną trasę do wsi. Sprawdź mocowanie na parkingu przy markecie i zakończ zadanie przy wiejskim punkcie odbioru.",
  [stopAt("warehouse","Odbierz nową trasę"),inspectAt("market","Skontroluj mocowanie"),stopAt("village","Potwierdź dostawę")],
  "Wyjazd z placu wydaje się otwarty, lecz GPS nie znajduje dalszej trasy dla tej kategorii. Co sprawdzisz najpierw?",
  "Dostępność kolejnych dróg dla pojazdu oraz kierunek wyjazdu.","Tylko szerokość bramy, przy której stoję.","Wyłącznie odległość w linii prostej do celu.",
  "Otwarta brama może prowadzić do ograniczonego odcinka. GPS sprawdza połączenia dla pojazdu na całej trasie.");
 dispatch("Spotkanie w połowie","Uczestnicy wyprawy wrócą do dwóch wsi. Zaczekaj przy pierwszej, miń drogowskaz, a w drugiej oddaj dziennik przejazdu.",
  [waitAt("village",4),passSign("E-2a"),footAt("village","Zwróć dziennik przejazdu")],
  "W połowie dystansu 70 km upłynęło już 50 minut. Druga połowa zajęła 35 minut. Jaka była średnia prędkość na pełnej trasie bez zaokrąglania czasu?",
  "Około 49,4 km/h.","Dokładnie 51 km/h.","Około 46,7 km/h.",
  "Dzielisz 70 km przez 85/60 godziny. Średnia arytmetyczna dwóch prędkości pominęłaby różny czas odcinków.");
 chapter="Powrót do szkoły";
 dispatch("Zamiana wejść","Podczas remontu szkoła korzysta z bocznego wejścia. Pobierz nowy plan na osiedlu, wypatrz znak ostrzegający o dzieciach i przekaż go opiekunce.",
  [footAt("estate","Zabierz plan dojścia"),passSign("A-17"),footAt("school","Pokaż plan opiekunce")],
  "Przy starym wejściu nikogo nie ma. Idące poboczem dzieci skręcają za ogrodzenie. Co trzeba uwzględnić przy dojeździe do nowej bramy?",
  "Miejsce, w którym ich droga może przeciąć tor wjazdu.","Wyłącznie dawną bramę zaznaczoną na mapie.","Pusty chodnik przed frontem budynku jako obraz terenu za ogrodzeniem.",
  "Nowe dojście może przebiegać przez czynny wjazd. Ogrodzenie skraca czas obserwacji przed przecięciem się torów.");
 dispatch("Dzwonek przed czasem","Odbierz informację w szkole. Miń ostrzeżenie o nierównej drodze, przejedź wolno przez punkt na osiedlu i wróć z notatką do biura.",
  [stopAt("school","Odbierz zmianę planu"),passSign("A-11"),slowAt("estate"),stopAt("centre","Zgłoś wcześniejsze wyjście")],
  "Na jednej z nierówności przód pojazdu jest już na płaskim odcinku, lecz tył jeszcze nie. Jak ocenisz moment zakończenia przejazdu?",
  "Uwzględnię przejazd ostatniej osi przez nierówność.","Wystarczy, że przednie koło zjedzie z nierówności.","Wystarczy, że przód pojazdu zasłoni przeszkodę.",
  "Ostatnia oś pokonuje przeszkodę później niż pierwsza. W dłuższym pojeździe odstęp ten jest szczególnie wyraźny.");
 dispatch("Zapasowe identyfikatory","W galerii czeka koperta dla dwóch szkół. Odbierz ją przy okienku, oddaj pierwszą część na postoju i zanieś drugą do innej szkoły.",
  [stopAt("mall","Odbierz pakiet"),stopAt("school","Oddaj pierwszą partię"),footAt("school","Dostarcz drugą partię")],
  "W pakiecie było 90 kart. Pierwszej szkole przysługiwały dwie piąte, ale sześć z jej kart wróciło do poprawy. Ile kart jest przeznaczonych dla drugiej szkoły?",
  "54 karty.","60 kart.","48 kart.",
  "Dwie piąte to 36 kart. Zwrot sześciu do poprawy nie zmienia przydziału pozostałych 54 kart.");
 dispatch("Przejście za zakrętem","Organizator prosi, żeby sprawdzić dojazd pieszych. Miń ostrzeżenie o przejściu, odszukaj oznaczone przejście i zaparkuj przy szkole.",
  [passSign("A-16"),passSign("D-6"),parkAt("school")],
  "Widziałeś ostrzeżenie o przejściu, ale samo przejście zasłania łuk. Która informacja najlepiej wyznacza, jak wcześnie zwolnić?",
  "Długość odcinka, na którym rzeczywiście widzę drogę i mogę się zatrzymać.","Odległość do następnej komendy nawigacji.","Czas, jaki minął od ostatniego postoju na skrzyżowaniu.",
  "Przeszkoda może znajdować się zaraz za granicą widoczności. Nawigacja nie pokazuje ruchu pieszych w czasie rzeczywistym.");
 dispatch("Dwa zbiory podręczników","Zabierz potwierdzenie przy szkole, skontroluj pojemnik przy hurtowni i zanieś protokół do domu kultury.",
  [footAt("school","Odbierz potwierdzenie"),inspectAt("warehouse","Sprawdź pojemnik zwrotny"),footAt("community","Zdaj protokół przekazania")],
  "Pierwszy wykaz obejmuje książki 101–145, drugi 141–175. Ile różnych numerów obejmują oba wykazy łącznie?",
  "75.","80.","74.",
  "Pięć numerów od 141 do 145 występuje dwa razy. Łączny zakres bez powtórek to 101–175 włącznie.");
 chapter="Zmiana w porcie lotniczym";
 dispatch("Opóźniony bagaż","Odbierz formularz zgłoszenia na osiedlu, poczekaj na potwierdzenie przy galerii i zamelduj się przy terminalu.",
  [footAt("estate","Odbierz formularz"),waitAt("mall",5),stopAt("airport","Zgłoś odbiór przy terminalu")],
  "Status bagażu zmienił się z „w drodze” na „przyjęty do magazynu”. Co jeszcze potwierdzisz, zanim uznasz kurs za wykonany?",
  "Faktyczne wydanie przez magazyn i odbiór przez wskazaną osobę.","Sam czas zeskanowania etykiety przy rozładunku.","Numer stanowiska, na którym bagaż spodziewany był rano.",
  "Przyjęcie do magazynu potwierdza miejsce składowania. Ostatni etap obejmuje wydanie i potwierdzenie odbioru.");
 dispatch("Wymiana plakietek","Stara plakietka została w pojeździe. Sprawdź oznaczenie przy terminalu, odbierz nową w centrum i zanieś ją do biura przy galerii.",
  [inspectAt("airport","Odczytaj numer plakietki"),stopAt("centre","Pobierz nową plakietkę"),footAt("mall","Potwierdź wymianę")],
  "Przy wydaniu nowej plakietki operator wprowadził prawidłowy numer pojazdu i starą datę ważności. Co porównasz przed zatwierdzeniem?",
  "Nowy numer plakietki, przypisany pojazd i cały okres ważności.","Tylko numer pojazdu po obu stronach dokumentu.","Datę wystawienia bez sprawdzania końca ważności.",
  "Wymiana dotyczy kilku pól jednocześnie. Zgodny numer pojazdu nie wykryje pozostawienia starego terminu.");
 dispatch("Odprawa techniczna","Z hurtowni zabierz listę zespołu technicznego. Sprawdź paliwo i zanieś listę obsłudze parkingu przy lotnisku.",
  [stopAt("warehouse","Weź listę zespołu"),fuelAt(),footAt("airport","Zdaj listę dyżurnemu")],
  "Plan obejmuje 40 km w jedną stronę. Po powrocie tym samym odcinkiem dochodzi jeszcze 20 km. Ile wynosi zużycie w grze przy stawce @rate l na 100 km?",
  "@rate l.","@f80 l.","@f60 l.",
  "Czterdzieści kilometrów w obie strony oraz dwadzieścia dodatkowych daje razem sto kilometrów.");
 dispatch("Dwa postoje po drodze","Zabierz kartę trasy spod terminalu, odczekaj potwierdzenie na parkingu marketu i zaparkuj w centrum.",
  [footAt("airport","Zabierz kartę trasy"),waitAt("market",3),parkAt("centre")],
  "Między 14.12 a 15.35 zanotowano dwa postoje po 7 minut i jeden trzyminutowy. Ile czasu pojazd był w ruchu?",
  "66 minut.","69 minut.","76 minut.",
  "Od rozpoczęcia do końca minęły 83 minuty. Odjęcie wszystkich trzech postojów daje 66 minut.");
 dispatch("Zapomniana teczka","Kierownik zostawił teczkę podczas przesiadki. Odbierz ją przy galerii. Miń znak wjazdu do miejscowości, sprawdź zamknięcie na lotnisku i zanieś potwierdzenie do biura.",
  [stopAt("mall","Odbierz teczkę"),passSign("E-17a"),inspectAt("airport","Skontroluj zawieszkę"),footAt("centre","Zwróć pokwitowanie")],
  "W odbiorniku są dwa komunikaty. Pierwszy zmienia adres, drugi podaje stary adres z nowym nazwiskiem. Którą wersję wykorzystasz?",
  "Potwierdzoną przez dyspozytora parę adresu i odbiorcy.","Ostatni adres połączony z pierwszym nazwiskiem.","Nowy adres połączony z późniejszym nazwiskiem.",
  "Samodzielne złączenie części dwóch komunikatów może utworzyć trzecie zlecenie, którego nikt nie wydał.");
 chapter="Kontrola przed nocną zmianą";
 dispatch("Dwa światła w lusterku","Przy komisie sprawdź oznaczenie z tyłu pojazdu, potem przejedź przez punkt przy markecie i zaparkuj przy warsztacie.",
  [inspectAt("dealer","Porównaj tylne odblaski"),slowAt("market"),parkAt("salvage")],
  "Po zmroku widzisz dwa punkty światła, które z pozoru są daleko od siebie. Dlaczego sam rozstaw nie wystarczy do oceny odległości?",
  "Mogą należeć do różnych pojazdów albo mieć różny rzeczywisty rozstaw.","Rozstaw daje dokładną odległość, jeśli oba światła mają ten sam kolor.","Rozstaw wystarczy, gdy oba punkty widać w jednym lusterku.",
  "Obraz nie podaje rzeczywistej szerokości źródła. Zmiany położenia i rozmiaru w kolejnych chwilach dają więcej informacji.");
 dispatch("Zapasowy klucz do magazynu","Odbierz klucz u zarządcy osiedla i sprawdź numer przy właściwej hurtowni. Zamelduj zakończenie w centrum.",
  [footAt("estate","Odbierz klucz do bramy"),inspectAt("warehouse","Porównaj numer breloka"),stopAt("centre","Potwierdź przekazanie")],
  "Przy bramie widać dwie tabliczki, a światło latarki odbija się od jednej z nich. Jak sprawdzisz ostatnią cyfrę bez zgadywania?",
  "Zmieniam położenie i kąt świecenia, potem porównuję cały numer.","Odczytuję odbicie cyfry w szybie obok bramy.","Sprawdzam tylko początek napisu, bo obie bramy są obok siebie.",
  "Wąski odblask może zasłonić część napisu. Zmiana kąta pozwala ponownie odczytać pełny numer.");
 dispatch("Zmiana dyspozytora","Odbierz raport ze wsi, sprawdź poziom paliwa, a przy domu kultury poczekaj na następcę.",
  [stopAt("village","Odbierz raport zmiany"),fuelAt(),waitAt("community",5)],
  "Następca ma przejechać 40 km i zostawić zapas na 20 km. Przy zużyciu @rate l na 100 km jaka jest najmniejsza ilość paliwa na całość w tym modelu?",
  "@f60 l.","@f40 l.","@f80 l.",
  "Wymagany dystans to 60 km łącznie z rezerwą. W grze zużycie na tym odcinku wynosi 60% stawki dla 100 km.");
 dispatch("Odblask przy przejściu","Przy szkole odbierz plan kontroli. Miń ostrzeżenie o dzieciach oraz znak przejścia dla pieszych i odnieś kartę opiekunowi w osiedlowym punkcie.",
  [stopAt("school","Zabierz plan obchodu"),passSign("A-17"),passSign("D-6"),footAt("estate","Oddaj kartę obchodu")],
  "Pieszy z odblaskiem znika za zaparkowanym autem przy przejściu. Czego nie można ustalić z samego zniknięcia odblasku?",
  "Czy pieszy zatrzymał się, czy nadal zbliża się do przejścia.","Że odblask był wcześniej widoczny.","Że między kierowcą i chodnikiem znajduje się przeszkoda.",
  "Przeszkoda zasłania ruch. Brak widocznego odblasku nie pozwala odróżnić postoju od dalszego marszu.");
 dispatch("Dyżur bez telefonu","Koordynator przekazał papierową kartę trasy. Weź ją przy pasażu, miń znak stacji paliw i potwierdź przyjazd na lotnisko.",
  [footAt("retail","Odbierz kartę trasy"),passSign("D-23"),stopAt("airport","Oddaj kartę dyżurnemu")],
  "Po postoju wskazanie na papierowej karcie różni się od przebiegu o 3 km. Wiesz, że od początku trasy wykonano objazd. Jak zlokalizujesz właściwy zjazd?",
  "Porównuję kolejność punktów, nazwę drogi i kierunek z oznakowaniem.","Skręcam po osiągnięciu pierwotnego wskazania licznika.","Odejmuję trzy kilometry od każdej odległości pomiędzy punktami.",
  "Objazd zmienia przebieg łączny. Bez zmian na pozostałych odcinkach nie skraca odległości między następnymi punktami.");
 chapter="Trasa po ulewie";
 dispatch("Mokra nawierzchnia","Zabierz w centrum notatkę o stanie dróg. Miń znak nierówności, sprawdź przejazd przy markecie w niskim tempie i wróć do warsztatu.",
  [stopAt("centre","Odbierz notatkę drogową"),passSign("A-11"),slowAt("market"),parkAt("salvage")],
  "Na znanej drodze po deszczu obraz jezdni odbija światła. Jaki błąd może powstać przy porównaniu jej z suchą trasą?",
  "Odbicie może zamaskować krawędź zagłębienia i zaburzyć ocenę nawierzchni.","Każda jasna plama oznacza wystającą część drogi.","Równa linia odbicia potwierdza równą nawierzchnię pod wodą.",
  "Widzisz światło odbite od powierzchni wody. Nie pokazuje ono kształtu drogi poniżej lustra wody.");
 dispatch("Wydruk po zalaniu","Przy kąpielisku zabierz numer sprawy, poczekaj na kopię w pasażu, a przy biurze w centrum oddaj dokument pieszo.",
  [footAt("coastal-bathing","Zabierz numer zgłoszenia"),waitAt("retail",4),footAt("centre","Przekaż kopię dokumentu")],
  "Wydruk ma nieczytelną godzinę i dwa możliwe numery sprawy. Dyspozytor potrzebuje jednego wpisu. Jak uniknąć podwójnego zgłoszenia?",
  "Porównuję lokalizację i numer z pierwotnym rejestrem, potem uzupełniam istniejący wpis.","Zakładam dwie sprawy i zamykam tę, która dostanie odpowiedź później.","Wybieram numer z najbliższą godziną wydruku.",
  "Porównanie niezależnych szczegółów pozwala połączyć wpisy bez utraty wcześniejszych ustaleń i bez podwójnego wysłania ekipy.");
 dispatch("Plac po burzy","Przy hurtowni sprawdź tył pojazdu. Przejedź powoli przez punkt przy galerii i zanieś zarządcy osiedla informację o przejeździe.",
  [inspectAt("warehouse","Sprawdź zabezpieczenie osłony"),slowAt("mall"),footAt("estate","Przekaż informację o placu")],
  "Na zakręcie leży gałąź. Między nią a ścianą jest @gate m, a pojazd ma @width m szerokości. Co wynika z tej różnicy?",
  "Pozostaje 60 cm szerokości na prostej, ale trzeba jeszcze ocenić obrys na łuku.","Na całym łuku pozostanie co najmniej 30 cm przy obu bokach.","Przy każdym obrocie pojazdu odstęp po obu stronach pozostanie równy.",
  "Obliczenie szerokości dotyczy ustawienia równoległego. Skręcający pojazd potrzebuje miejsca dla całego przemieszczającego się obrysu.");
 dispatch("Przesunięty punkt zbiórki","Odbierz kartę nad wodą, miń tablicę wjazdową i potwierdź nowy punkt przy domu kultury. Odwieź podpisaną kopię do szkoły.",
  [stopAt("beach","Odbierz kartę punktu zbiórki"),passSign("E-17a"),footAt("community","Zbierz podpis"),stopAt("school","Zdaj kopię")],
  "Masz nowy adres i starą pinezkę GPS. Obie prowadzą do obiektów o takiej samej nazwie w różnych miejscowościach. Które dane porównasz?",
  "Miejscowość, drogę dojazdową i numer punktu z ostatnim potwierdzonym komunikatem.","Nazwę obiektu oraz najkrótszy czas dojazdu.","Długość poprzedniego kursu oraz bieżący przebieg.",
  "Nazwa powtarza się na mapie. Dopiero komplet danych lokalizacyjnych wskazuje właściwy obiekt po przeniesieniu zbiórki.");
 dispatch("Kontrola dwóch parkingów","Odbierz listę przy pierwszym kąpielisku. Przy drugim zatrzymaj się na oględziny, następnie sprawdź paliwo i oddaj raport w centrum.",
  [footAt("coastal-bathing","Odbierz listę do sprawdzenia"),parkAt("coastal-bathing"),fuelAt(),stopAt("centre","Zamknij raport parkingów")],
  "Na pierwszym parkingu było wolnych 12 z 48 miejsc, na drugim 15 z 75. Który miał większy procent wolnych miejsc?",
  "Pierwszy, o 5 punktów procentowych.","Drugi, o 3 punkty procentowe.","Oba miały ten sam udział.",
  "Na pierwszym wolna była jedna czwarta, na drugim jedna piąta. Sama liczba wolnych stanowisk odwraca wniosek.");
 chapter="Przejazd kontrolny";
 dispatch("Trzy stemple","Odbierz kartę od koordynatora w centrum. Miń oznaczenie drogi z pierwszeństwem, uzyskaj stempel w hurtowni i zamknij kartę na osiedlu.",
  [footAt("centre","Odbierz kartę kontroli"),passSign("D-1"),waitAt("warehouse",5),footAt("estate","Oddaj ostemplowaną kartę")],
  "Po drugim stemplu zmieniono kolejność ulic, lecz końcowy punkt pozostał ten sam. Jak sprawdzisz, czy kolejny etap jest zaliczony?",
  "Sprawdzam nazwę bieżącego celu i potwierdzenie etapu w grze.","Sprawdzam, czy minęło tyle czasu, ile podawał pierwszy plan.","Porównuję liczbę miniętych skrzyżowań z pierwszą trasą.",
  "Przeliczenie trasy może zmienić czas i liczbę skrzyżowań. Etap zależy od wykonania czynności we właściwym punkcie.");
 dispatch("Odbiór na zmianę","Na osiedlu sprawdź oznaczenie pojemnika, przejdź do odbiorcy w przychodni i zakończ odbiór w drugiej placówce.",
  [inspectAt("estate","Sprawdź numer pojemnika"),footAt("clinic","Potwierdź pierwszy odbiór"),stopAt("clinic","Zapisz drugi odbiór")],
  "Każda placówka potwierdziła odbiór, ale tylko jedna podała numer pojemnika. Co trzeba uzupełnić, by rozdzielić dwa przekazania?",
  "Numery pojemników przypisane do oddzielnych potwierdzeń.","Wspólną godzinę wystawienia zestawienia.","Łączny przebieg obu odcinków.",
  "Dwa podpisy potwierdzają udział dwóch osób. Numer przy każdym przekazaniu pozwala jeszcze ustalić, do kogo trafił konkretny pojemnik.");
 dispatch("Zgłoszenie z toru","Odbierz kartę techniczną przy torze. Przejedź wolno przez komis, sprawdź pojazd przy warsztacie i odwieź kartę do hurtowni.",
  [stopAt("raceway","Zabierz kartę techniczną"),slowAt("dealer"),inspectAt("salvage","Sprawdź tylną krawędź"),footAt("warehouse","Oddaj kartę techniczną")],
  "Stanowisko ma @bay m długości, a pojazd @length m. Po ustawieniu z przodu pozostaje 35 cm. Jaki odstęp zostaje z tyłu w prostym ustawieniu?",
  "65 cm.","50 cm.","35 cm.",
  "Łączny nadmiar długości to metr. Po zajęciu 35 cm z przodu zostaje 65 cm z tyłu pojazdu.");
 dispatch("Pas ruchu przy szkole","Miń najpierw ostrzeżenie o sygnalizacji, potem znak przejścia. Przy szkole odbierz uwagę opiekuna i przekaż ją w urzędzie w centrum.",
  [passSign("A-29"),passSign("D-6"),footAt("school","Odbierz uwagę opiekuna"),stopAt("centre","Zgłoś uwagę do protokołu")],
  "Kamera pokazuje zielone światło i zaznaczone przejście, ale nagranie zaczyna się już w trakcie zmiany. Czego nie ustalisz z jednej klatki?",
  "Czy pieszy rozpoczął przechodzenie przed zmianą sygnału.","Czy na obrazie znajduje się przejście.","Jaki kolor widać na zarejestrowanym sygnalizatorze.",
  "Pojedynczy obraz pokazuje stan w jednej chwili. Do określenia kolejności zdarzeń potrzebne są wcześniejsze klatki.");
 dispatch("Trasa rezerwowa","Zabierz plan rezerwowy przy terminalu. Sprawdź paliwo, miń oznakowanie końca obszaru zabudowanego i zanieś plan do punktu we wsi.",
  [footAt("airport","Weź plan rezerwowy"),fuelAt(),passSign("D-43"),footAt("village","Zdaj potwierdzony plan")],
  "Na całej trasie jest 95 km, w tym 15 km objazdu. Drugi plan zastępuje objazd odcinkiem 10 km. O ile zmieni się długość tej trasy?",
  "Skróci się o 5 km.","Skróci się o 15 km.","Wydłuży się o 10 km.",
  "Zmieniasz tylko jeden odcinek. Po odjęciu 15 km i dodaniu 10 km zostaje 90 km. Minimalny dystans misji nadal trzeba wykonać.");
 chapter="Ostatnie pięć kursów";
 dispatch("Otwarcie szlaku","W domu kultury czeka plan uroczystości. wypatrz znak ronda, przy kąpielisku sprawdź powolny przejazd i oddaj plan na plaży.",
  [footAt("community","Odbierz plan uroczystości"),passSign("C-12"),slowAt("coastal-bathing"),footAt("beach","Zanieś plan na stanowisko")],
  "Przegapiasz zjazd z ronda podczas przejazdu z planem imprezy. Jak wybierzesz dalszy tor?",
  "Sprawdzam kierunki dozwolone z mojego pasa i kontynuuję zgodnie z nimi do nowej trasy.","Przecinam sąsiedni tor, zanim minę ostatnią wysepkę.","Zatrzymuję się przy zjeździe na czas przeliczenia GPS.",
  "Po minięciu właściwego rozjazdu nawigacja może poprowadzić dalej. Najpierw trzeba uwzględnić tor dostępny z aktualnego pasa.");
 dispatch("Sprawdzenie odbiorców","W hurtowni obejrzyj plombę, potwierdź przyjęcie w szkole, odczekaj kontrolę na osiedlu i oddaj kopię w centrum.",
  [inspectAt("warehouse","Sprawdź numer plomby"),stopAt("school","Potwierdź przekazanie"),waitAt("estate",5),footAt("centre","Zdaj kopię przekazania")],
  "Dziennik pokazuje 28 potwierdzeń, ale trzy numery występują dwa razy. Wszystkie pozostałe występują raz. Ile różnych przekazań potwierdzono?",
  "25.","22.","26.",
  "Każdy z trzech powtórzonych numerów ma jeden nadmiarowy wpis. Usunięcie powtórek nie usuwa samych przekazań.");
 dispatch("Od serwisu do terminalu","Odbierz kartę postoju przy warsztacie. Skontroluj tył pojazdu przy komisie, sprawdź paliwo i podjedź do wyznaczonej strefy terminalu.",
  [stopAt("salvage","Odbierz kartę postoju"),inspectAt("dealer","Sprawdź stan osłony"),fuelAt(),parkAt("airport")],
  "Od startu przejechano 38 z 98 km misji. Przy zużyciu @rate l na 100 km ile paliwa potrzeba w symulatorze na sam brakujący dystans?",
  "@f60 l.","@f40 l.","@f80 l.",
  "Brakuje 60 km, więc mnożysz stawkę przez 0,6. Do faktycznego celu GPS może pozostać dłuższa droga.");
 dispatch("Ostatni podpis","Zabierz dziennik przy terminalu. Miń drogowskaz i tablicę miejscowości. W punkcie we wsi odbierz podpis, a w domu kultury oddaj dziennik.",
  [footAt("airport","Zabierz dziennik"),passSign("E-2a"),passSign("E-17a"),stopAt("village","Odbierz ostatni podpis"),footAt("community","Oddaj dziennik zmiany")],
  "Na 85. kilometrze wstrzymujesz misję i wykonujesz 12 km innego zlecenia. Po wznowieniu przejeżdżasz jeszcze 9 km. Ile brakuje do minimum tej misji?",
  "5 km.","2 km.","Minimum zostało przekroczone o 7 km.",
  "Aktywna jazda w tej misji to 85 plus 9 km. Dystans innego zlecenia podczas pauzy nie zwiększa jej postępu.");
 dispatch("Setny kurs","Zamknij książkę wyjazdów. Weź ją w centrum, obejrzyj pojazd w hurtowni, przejedź wolno przy szkole, miń znak parkingu i przekaż książkę na lotnisku.",
  [footAt("centre","Odbierz książkę wyjazdów"),inspectAt("warehouse","Potwierdź stan pojazdu"),slowAt("school"),passSign("D-18"),footAt("airport","Przekaż książkę dyżurnemu")],
  "Na parkingu lotniska cofasz obok furgonu. W bocznym lusterku znika osoba z wózkiem, a kamera pokazuje pusty środek stanowiska. Co robisz?",
  "Zatrzymuję pojazd i ustalam, gdzie jest pieszy, zanim dokończę manewr.","Kontynuuję powoli, skoro środek obrazu z kamery jest wolny.","Koryguję skręt w stronę wolnego miejsca, obserwując tylko przód.",
  "Kamera obejmuje fragment parkingu. Człowiek z wózkiem może znaleźć się poza kadrem i nadal być na torze narożnika pojazdu.");
 // The final airport manoeuvre changes with the vehicle used for this course.
 const terminalQuestions={
  trailer:["Pod terminalem skręcasz w prawo. Ciągnący pojazd już minął niski słupek po prawej. Czy to wystarczy, by dokończyć skręt?",
   ["Tak, jeśli dyszel znajduje się już po stronie parkingu.","Sprawdzam jeszcze tor prawego koła i boku przyczepy, zanim pojadę dalej.","Tak, jeśli obie części zestawu mają identyczną szerokość."],1,
   "Przyczepa ścina zakręt. Słupek może pozostać na jej torze mimo wolnego przejazdu pierwszego pojazdu."],
  hgv:["Przy rampie lotniska pomocnik prowadzi Cię podczas cofania. Tracisz go z pola widzenia. Co robisz z ostatnim sygnałem do jazdy?",
   ["Kończę na jego podstawie tylko prostą część cofania.","Zatrzymuję się dopiero przy pierwszym sygnale czujnika.","Przerywam cofanie i wznawiam po odzyskaniu kontaktu i sprawdzeniu strefy."],2,
   "Poprzedni sygnał dotyczył widocznej wtedy sytuacji. Za wysokim nadwoziem mógł pojawić się inny pojazd lub sam pomocnik."],
  bus:["Odjeżdżasz z przystanku pod terminalem. Skręcasz w lewo, prawy tył autobusu jest blisko słupa. Co sprawdzasz?",
   ["Prawy tylny narożnik, który przy skręcie może wychylić się w stronę słupa.","Tylko odstęp prawego przedniego koła od krawężnika.","Lewy bok, bo tył od razu podąży w stronę skrętu."],0,
   "Nadwozie wystaje za tylną oś. Gdy przód skręca w lewo, koniec nadwozia może zajść w prawo."],
  motorcycle:["Przy terminalu masz zaparkować motocykl na bocznej podpórce. Nawierzchnia opada mocno w lewo. Co zmieniasz?",
   ["Obracam samo przednie koło pod górę i zostawiam motocykl.","Szukam twardego, równiejszego miejsca i kontroluję przechył przed puszczeniem motocykla.","Podpieram motocykl na miękkim poboczu po niższej stronie."],1,
   "Spadek po stronie podpórki może nadmiernie zwiększyć przechył. Podpórka na miękkim gruncie może się zapaść."],
  AM:["Pod terminalem zatrzymujesz motorower na wąskim stanowisku. Po prawej pasażer otwiera drzwi taksówki. Jak dokończysz wjazd?",
   ["Poczekam poza zasięgiem drzwi i sprawdzę drogę pasażera.","Wjadę, jeśli przednie koło mieści się w luce.","Przejadę bliżej drzwi, gdy tylko pasażer postawi stopę na jezdni."],0,
   "Kierownica jest szersza od koła, a wysiadający może wejść na tor jazdy. Wolna szczelina przy nawierzchni nie zapewnia miejsca na całej wysokości."],
  quad:["Przed terminalem wyznaczono ciasny wjazd między barierami. Tor przedniej osi quada jest wolny. Co jeszcze sprawdzisz przy skręcie?",
   ["Prześwit pod środkiem nadwozia wystarczy do oceny boku.","Wystarczy obserwować koło po zewnętrznej stronie.","Sprawdzę odstęp wewnętrznego tylnego koła od bariery."],2,
   "Na zakręcie tylne koło może jechać bliżej środka skrętu niż przednie. Przy wąskim wjeździe trzeba uwzględnić obie osie."],
  agricultural:["Na zapleczu lotniska masz zostawić ciągnik z szerokim osprzętem. Jak ocenisz miejsce przy ciągu pieszym?",
   ["Porównam szerokość stanowiska z rozstawem kół.","Uwzględnię cały obrys osprzętu i pozostawię wolne przejście.","Wyrównam tylną oś z linią stanowiska bez sprawdzania osprzętu."],1,
   "Osprzęt może sięgać poza koła i kabinę. Cały zestaw musi zmieścić się poza przejściem."]
 };
 // End of dispatch roster.
 function missionQuestion(g){
  const m=g.mission,v=vehicle(g.index);if(!m||m.paused||m.phase!=="quiz")return null;
  const key=v.cat==="AM"?"AM":v.type==="agricultural"?"agricultural":v.trailer?"trailer":v.type;
  const row=(m.id===100&&terminalQuestions[key])||missions[m.id-1]?.quiz||((m.id===1||m.id===5)&&missionCategoryChallenges[key]?missionCategoryChallenges[key][m.id===1?0:1]:missionGeneral[m.id-1]);
  if(!row)return null;
  let [text,options,correct,explanation]=row;
  if(m.id>15){
   // Read the actual class vehicle on this journey. Do not assume that
   // a motorcycle, an articulated truck and a compact car share figures.
   const rate=F.rate(v);
   const values={width:v.width,gate:v.width+.6,length:v.length,bay:v.length+1,rate,f10:rate*.1,f20:rate*.2,f40:rate*.4,f50:rate*.5,f60:rate*.6,f80:rate*.8};
   const format=s=>s.replace(/@(\w+)/g,(_,key)=>values[key].toFixed(2).replace(".",","));
   text="Kat. "+v.cat+" · "+format(text);options=options.map(format);explanation=format(explanation);
  }
  // Stable per-category permutation; remains unchanged when a saved mission reloads.
  const shift=(m.id+Array.from(v.cat).reduce((n,c)=>n+c.charCodeAt(0),0))%3,order=[shift,(shift+1)%3,(shift+2)%3];
  return {text,options:order.map(i=>options[i]),correct:order.indexOf(correct),category:v.cat,explanation};
 }
 
 function missionDistance(g){
  const m=g.mission,spec=m&&missions[m.id-1],required=(spec?.km||0)*1000;
  const meters=m?(m.carried||0)+Math.max(0,(m.phase==="complete"?m.finishedAt??g.dist:m.paused?m.pausedAt??g.dist:g.dist)-m.start):0;
  return {meters,required,remaining:Math.max(0,required-meters)};
 }
 // The driving odometer is shared. Keep the journey running in other
 // categories without advancing a suspended licence-category assignment.
 function changeMissionCategory(g,oldCat,newCat){
  if(oldCat===newCat)return;
  g.categoryMissions??={};
  if(g.mission)g.categoryMissions[oldCat]={...g.mission,suspendedAt:g.dist};
  else delete g.categoryMissions[oldCat];
  const resumed=g.categoryMissions[newCat];
  g.mission=resumed||null;delete g.categoryMissions[newCat];
  if(resumed){
   if(Number.isFinite(resumed.suspendedAt)&&!resumed.paused&&resumed.phase==="drive")resumed.start+=Math.max(0,g.dist-resumed.suspendedAt);
   delete resumed.suspendedAt;
  }
 }
 const lastStage=m=>m.stage===missions[m.id-1].stages.length-1;
 function needsMissionDistance(g){return lastStage(g.mission)&&missionDistance(g).remaining>1e-6;}
 // Find an intermediate road on a legal itinerary whose length is as
 // close as possible to the contracted minimum. Forward distances end at
 // the road's exit. Reverse distances start at its entrance. Subtract its
 // length once when combining the two sides. This avoids a 12 km loop for
 // a 6 km errand, or a forced U-turn at a roadside checkpoint.
 function missionVia(g,loc,goal,need,exits){
  const budget=need+Math.max(65,need*.012),cutoff=budget*1.4+5500;
  const key=(r,d)=>r.id*2+(d===-1?1:0);
  function search(backward){
   const heap=[],costs=new Float64Array(roads.length*2).fill(Infinity);
   function add(r,d,cost){
    const id=key(r,d);
    if(cost>cutoff||cost>=costs[id]||!exits[id])return;
    costs[id]=cost;
    let i=heap.length;while(i>0){const parent=(i-1)>>1;if(heap[parent].cost<=cost)break;heap[i]=heap[parent];i=parent;}
    heap[i]={id,cost};
   }
   if(backward){
    const r=roads[goal.road];
    for(const d of [1,-1])if(!goal.dir||d===goal.dir)add(r,d,d===1?goal.u:r.len-goal.u);
   }else add(loc.r,loc.dir,loc.dir===1?loc.r.len-loc.u:loc.u);
   while(heap.length){
    const {id,cost}=heap[0],tail=heap.pop();
    if(heap.length){
     let i=0;
     while(i*2+1<heap.length){
      let next=i*2+1;if(next+1<heap.length&&heap[next+1].cost<heap[next].cost)next++;
      if(heap[next].cost>=tail.cost)break;
      heap[i]=heap[next];i=next;
     }
     heap[i]=tail;
    }
    if(cost!==costs[id])continue;
    const q=direct(roads[id>>1],id%2?-1:1),node=backward?q.from:q.to;
    for(const edge of node.edges){
     const d=(edge.A===node?1:-1)*(backward?-1:1),next=direct(edge,d);
     if(backward?gpsTransitionAllowed(next,q):gpsTransitionAllowed(q,next))add(edge,d,cost+edge.len);
    }
   }
   return costs;
  }
  const forward=search(false),reverse=search(true);
  let best=null;
  for(let i=0;i<forward.length;i++){
   if(!Number.isFinite(forward[i])||!Number.isFinite(reverse[i]))continue;
   const r=roads[i>>1];
   if(r.len<50||r===loc.r||r.id===goal.road||r.station||r.feature.closed||r.feature.parking||r.feature.roundabout||r.ramp)continue;
   const u=r.len*.5,first=forward[i]-u,last=reverse[i]-u;
   if(first<30||last<30||first+last<budget)continue;
   const score=first+last-budget+.055*Math.abs(first-last);
   if(!best||score<best.score)best={r,dir:i%2?-1:1,u,score};
  }
  if(!best)return null;
  const {r,dir,u}=best;
  const point={road:r.id,u,...lane(r,1,u,0),dir,via:true,label:"Punkt trasy · "+r.name};
  const route=gpsPlan(loc,point,g.index);if(!route)return null;
  g.mission.target={...point,next:goal};return route;
 }
 function carryMissions(g,previous){
  if(!previous)return;
  const carry=m=>{
   if(!m)return null;
   const dist=m.suspendedAt??previous.dist;
   const done=missionDistance({mission:m,dist}).meters;
   return {...m,carried:done,start:g.dist,hold:0,pausedAt:m.paused?g.dist:undefined,
    suspendedAt:m.suspendedAt!=null?g.dist:undefined,finishedAt:m.phase==="complete"?g.dist:undefined};
  };
  const saved={missionCompleted:previous.missionCompleted,categoryMissions:{}};
  for(const [cat,m] of Object.entries(previous.categoryMissions||{}))saved.categoryMissions[cat]=carry(m);
  const active=carry(previous.mission);
  if(active?.category===vehicle(g.index).cat)saved.mission=active;
  else{
   if(active)saved.categoryMissions[active.category]={...active,suspendedAt:g.dist};
   const cat=vehicle(g.index).cat;saved.mission=saved.categoryMissions[cat];delete saved.categoryMissions[cat];
   if(saved.mission)delete saved.mission.suspendedAt;
  }
  restoreMissionState(g,saved);
 }
 function pauseMission(g){
  const m=g.mission;if(!m||m.paused||m.phase!=="drive")return false;
  m.paused=true;m.pausedAt=g.dist;return true;
 }
 function nextMission(g){const completed=g.missionCompleted?.[vehicle(g.index).cat]||[];return missions.find(s=>!completed.includes(s.id))||null;}
 function startMission(g,id){
  const spec=missions.find(m=>m.id===id),cat=vehicle(g.index).cat;if(!spec||g.done||g.pursuit||accidentActive(g)||policeHold(g)||g.mission?.phase==="quiz"||(g.missionCompleted?.[cat]||[]).includes(id))return false;
  if(g.mission?.phase==="drive"&&g.mission.id===id&&g.mission.category===cat){
   const m=g.mission;
   if(m.paused){m.start+=Math.max(0,g.dist-m.pausedAt);m.paused=false;delete m.pausedAt;}
   return true;
  }
  if(nextMission(g)?.id!==id)return false;
  g.mission={id,category:cat,start:g.dist,phase:"drive",paused:false,seen:false,errors:0,target:null,...(spec.stages?{stage:0,hold:0,lastSite:null}:{})};return true;
 }
 function missionRouteCovers(route,kind){
  if(!route)return false;
  return route.legs.some((l,i)=>{
   const r=roads[l.road];if(l.meters<.1)return false;
   if(kind==="urban")return r.urban;
   if(kind==="rural")return !r.urban;
   if(kind==="stop")return rule(r,l.dir)==="stop"&&l.start<r.len-15&&l.end>=r.len-5&&i<route.legs.length-1;
   if(kind==="roundabout")return r.feature.roundabout&&i+1<route.legs.length&&!roads[route.legs[i+1].road].feature.roundabout;
   if(kind==="ped")return crossings.some(c=>c.r===r&&(()=>{const u=projection(r,c.x,c.y).u,p=l.dir===1?u:r.len-u;return l.start<p-1&&l.end>p+1;})());
   return false;
  });
 }
 function missionStage(g){
  const m=g.mission;return m?.phase==="drive"?missions[m.id-1]?.stages?.[m.stage]||null:null;
 }
 // A legal entrance can feed a one-way exit onto a restricted street. Walk
 // the directed graph backwards once per vehicle to retain routes back out.
 const missionExits=new Map(),alternativeSites={retail:"market",estate:"centre"};
 function reachableMissionExits(index){
  if(missionExits.has(index))return missionExits.get(index);
  const spawn=fresh(index),origin=locate(spawn.x,spawn.y,spawn.a).r,allowed=new Uint8Array(roads.length*2),queue=[];
  function add(r,dir){const key=r.id*2+(dir===-1?1:0);if(!allowed[key]&&gpsAllowed(r,dir,index)){allowed[key]=1;queue.push(direct(r,dir));}}
  for(const dir of [1,-1])add(origin,dir);
  for(let i=0;i<queue.length;i++){
   const next=queue[i];
   for(const r of next.from.edges){const dir=r.B===next.from?1:-1;if(gpsTransitionAllowed(direct(r,dir),next))add(r,dir);}
  }
  missionExits.set(index,allowed);return allowed;
 }
 function missionStagePlan(g,loc,stage){
  const m=g.mission,exits=reachableMissionExits(g.index);
  const remaining=missionDistance(g).remaining;
  const accept=(target,route)=>{
   if(!target.via&&lastStage(m)&&remaining>0&&route.meters<remaining+30){
    const via=missionVia(g,loc,target,remaining,exits);
    if(via)return via;
   }
   m.target={...target};return route;
  };
  if(m.target){
   const target=m.target,route=gpsPlan(loc,target,g.index);
   if(route)return accept(target,route);
  }
  let candidates;
  if(stage.action==="sign"){
   candidates=signs.filter(s=>s.code===stage.place&&!s.visualOnly&&gpsAllowed(s.r,s.dir,g.index));
  }else if(stage.action==="fuel")candidates=stations;
  else candidates=urbanSites.filter(s=>(s.kind===stage.place||s.kind===alternativeSites[stage.place])&&s.id!==m.lastSite);
  const distance=s=>Math.hypot((s.targetX??s.x)-g.x,(s.targetY??s.y)-g.y);
  // Keep the pickup local, then distribute the contracted distance
  // across the remaining stops. Do not substitute a distant site when
  // the assignment calls for a specific object such as a sign or pump.
  const legsLeft=missions[m.id-1].stages.length-m.stage;
  const aim=!m.stage||stage.action==="fuel"||stage.action==="sign"?0:remaining*(legsLeft===1?.56:.64/legsLeft);
  const cost=s=>Math.abs(distance(s)-aim);
  for(const s of candidates.slice().sort((a,b)=>Number(b.kind===stage.place)-Number(a.kind===stage.place)||cost(a)-cost(b))){
   let target;
   if(stage.action==="sign"){
    const u=projection(s.r,s.x,s.y).u,p=lane(s.r,1,u,0);
    target={road:s.r.id,u,...p,dir:s.dir,label:s.code+" · "+s.r.name};
   }else target=stage.action==="fuel"?gpsTarget(s.x,s.y,g.index,s.n):gpsSiteTarget(s.id,g.index);
   if(!target)continue;
   const directions=[1,-1].filter(dir=>(!target.dir||target.dir===dir)&&exits[target.road*2+(dir===-1?1:0)]);
   if(!directions.length)continue;
   if(directions.length===1)target={...target,dir:directions[0]};
   const route=gpsPlan(loc,target,g.index);if(!route)continue;
   // Approach the face from upstream so the sign can actually be passed.
   if(stage.action==="sign"&&route.legs.at(-1).meters<1)continue;
   return accept(target,route);
  }
  return null;
 }
 function missionAtTarget(g,cur,radius=7){
  const t=g.mission?.target;
  return !!(t&&cur&&cur.r.id===t.road&&Math.abs(cur.u-t.u)<=radius&&(!t.via&&missionStage(g)?.action!=="sign"||t.dir===cur.dir));
 }
 function finishMissionStage(g){
  const m=g.mission;m.lastSite=m.target?.site??null;m.target=null;m.hold=0;
  if(m.stage+1<missions[m.id-1].stages.length){m.stage++;return;}
  m.seen=true;m.phase="quiz";g.v=0;
 }
 const walkTask=stage=>stage?.action==="foot"||stage?.action==="inspect";
 const footMarkers=new WeakMap();
 function missionMarker(g){
  const m=g.mission,t=m?.target,stage=missionStage(g);
  if(!t||m.paused||m.phase!=="drive")return null;
  const p=g.playerAvatar;
  if(t.via||!walkTask(stage)||!p?.outside||!missionAtTarget(g,locate(g.x,g.y,g.a),10))return {x:t.x,y:t.y,label:t.label,foot:false};
  const cached=footMarkers.get(p);if(cached?.target===t)return cached.marker;
  // Keep the handoff on the exit side. Inspect the back of the last
  // body, including a trailer. Reject points inside scenery and cars.
  const bodies=pedestrianSceneBodies(g,g.x,g.y,30),vehicleParts=playerBodies(g);
  const rear=stage.action==="inspect",part=rear?vehicleParts.at(-1):vehicleParts[0];
  const side=Math.sign(-(p.x-g.x)*Math.sin(g.a)+(p.y-g.y)*Math.cos(g.a))||1;
  const free=q=>!["water","boundary"].includes(landAt(q.x,q.y))&&bodies.every(b=>pedestrianClearance(q,b)>=.36);
  const clear=q=>{
   if(!propertySegmentClear(p,q,null,.34,false))return false;
   const steps=Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/.25);
   for(let i=1;i<=steps;i++)if(!free({x:p.x+(q.x-p.x)*i/steps,y:p.y+(q.y-p.y)*i/steps}))return false;
   return free(q);
  };
  let point;
  for(const lateral of (rear?[1,1.5,2,.65,2.5]:[4.5,4,3.5,3,2.5,2,1.5])){
   const q=orientedPoint(part.x,part.y,part.a,rear?-part.length*.46:Math.min(2.6,part.length*.6),side*(part.width/2+lateral));
   if(clear(q)){point=q;break;}
  }
  // If the clear side is very narrow or a trailer is articulated, allow
  // walking around it. The player still has to reach a physical free point.
  if(!point)for(const dir of [side,-side]){
   const q=orientedPoint(part.x,part.y,part.a,rear?-part.length*.44:part.length*.45,dir*(part.width/2+(rear?.8:2.6)));
   if(free(q)&&propertySegmentClear(q,q,null,.34,false)){point=q;break;}
  }
  if(!point)return null;
  const marker={x:point.x,y:point.y,label:stage.button,foot:true};
  footMarkers.set(p,{target:t,marker});return marker;
 }
 function missionCanInteract(g){
  const stage=missionStage(g);
  if(!stage||g.mission.paused||g.mission.target?.via||needsMissionDistance(g)||g.done||g.practiceExam||g.practicalExamActive||g.pursuit||g.fuelQuiz||g.roadQuiz||accidentActive(g)||policeHold(g)||Math.abs(g.v)>=.12)return false;
  if(walkTask(stage)){
   const p=g.playerAvatar;if(!p?.outside)return false;
   const marker=missionMarker(g);
   return !!(marker?.foot&&Math.hypot(p.x-marker.x,p.y-marker.y)<=1.2&&propertySegmentClear(p,marker,null,.34,false));
  }
  if(g.playerAvatar?.outside||!missionAtTarget(g,locate(g.x,g.y,g.a)))return false;
  return stage.action==="exchange"||stage.action==="fuel"&&atStation(g);
 }
 function missionInteract(g){
  if(!missionCanInteract(g))return false;
  if(missionStage(g).action==="fuel"&&g.fuel<F.capacityOf(g)-.01&&!refuel(g))return false;
  finishMissionStage(g);return true;
 }
 function needsParkingBrake(g){return !["motorcycle","moped"].includes(vehicle(g.index).type);}
 function missionStageHint(g){
  const stage=missionStage(g);if(!stage)return "";
  if(g.mission.paused)return "Misja wstrzymana. Wznów ją w menu misji.";
  if(g.pursuit)return "Zakończ pościg, aby kontynuować misję.";
  if(g.mission.target?.via)return "Przejedź przez punkt na trasie. Nie musisz się zatrzymywać.";
  if(walkTask(stage)){
   if(!g.playerAvatar?.outside)return "Zaparkuj przy celu i wysiądź. "+stage.button+".";
   const marker=missionMarker(g);
   if(!marker)return "Brak przejścia. Przestaw pojazd bliżej celu.";
   if(!marker.foot)return "Wróć do pojazdu i zaparkuj przy celu.";
   const d=Math.hypot(g.playerAvatar.x-marker.x,g.playerAvatar.y-marker.y);
   return (d<=1.2?"":stage.action==="inspect"?"Podejdź do tyłu pojazdu · "+Math.ceil(d)+" m. ":"Podejdź do znacznika · "+Math.ceil(d)+" m. ")+stage.button+".";
  }
  if(g.playerAvatar?.outside)return "Wróć do pojazdu, żeby kontynuować trasę.";
  if(stage.action==="exchange")return "Zatrzymaj się i wybierz „"+stage.button+"”.";
  if(stage.action==="fuel")return "Zatrzymaj się przy dystrybutorze i sprawdź paliwo.";
  if(stage.action==="sign")return "Miń znak "+stage.place+" od strony jego tarczy.";
  if(stage.action==="slow")return "Przejedź ostatnie 4 m punktu kontrolnego z prędkością do 10 km/h.";
  const left=Math.max(0,Math.ceil(stage.seconds-(g.mission.hold||0)));
  return (stage.action==="park"&&needsParkingBrake(g)?"Zatrzymaj się i trzymaj hamulec ręczny":"Pozostań na postoju")+" · "+left+" s.";
 }
 function observeMissionStage(g,stage,old,cur,dt){
  const m=g.mission,t=m.target;if(!t||g.done||accidentActive(g)||policeHold(g))return;
  if(t.via){
   if(missionAtTarget(g,cur,12)){m.target=t.next||null;m.hold=0;}
   return;
  }
  if(needsMissionDistance(g)){
   if(missionAtTarget(g,cur,12)){m.target=null;m.hold=0;}
   return;
  }
  if(stage.action==="sign"){
   if((cur?.r.id===t.road||old?.r.id===t.road)&&signsPassed(old,cur).some(s=>s.code===stage.place&&s.r.id===t.road&&s.dir===t.dir&&Math.abs(projection(s.r,s.x,s.y).u-t.u)<.2))finishMissionStage(g);
   return;
  }
  if(stage.action==="slow"){
   if(!missionAtTarget(g,cur,13)||g.v<0||g.v*3.6>10.01){m.hold=0;return;}
   if(old?.r===cur.r&&g.v>0)m.hold+=Math.min(Math.abs(cur.u-old.u),g.v*dt+.001);
   if(m.hold>=4&&missionAtTarget(g,cur))finishMissionStage(g);
   return;
  }
  if(stage.action!=="wait"&&stage.action!=="park")return;
  if(!missionAtTarget(g,cur)||Math.abs(g.v)>=.12||stage.action==="park"&&needsParkingBrake(g)&&!g.handbrake){m.hold=0;return;}
  m.hold+=dt;if(m.hold+1e-6>=stage.seconds)finishMissionStage(g);
 }
 function missionPlan(g){
  const m=g.mission,spec=m&&missions[m.id-1],loc=locate(g.x,g.y,g.a);if(!spec||m.paused||m.phase!=="drive"||!loc)return null;
  if(spec.stages)return missionStagePlan(g,loc,missionStage(g));
  const need=Math.max(70,missionDistance(g).remaining+12),candidates=[],local=roadsNear(g.x,g.y,Math.max(2600,Math.min(20000,need*1.7+800)));
  for(const r of local){
   if(r.station||r.feature.closed||r.feature.parking||r.len<25||!gpsAllowed(r,1,g.index)&&!gpsAllowed(r,-1,g.index))continue;
   const p=projection(r,g.x,g.y).u;
   const special=spec.kind==="roundabout"&&!r.feature.roundabout&&[r.A,r.B].some(n=>n.edges.some(q=>q.feature.roundabout))||spec.kind==="stop"&&[r.A,r.B].some(n=>n.edges.some(q=>q!==r&&rule(q,q.B===n?1:-1)==="stop"))||spec.kind==="ped"&&crossings.some(c=>c.r===r);
   for(const u of new Set([r.len*.5,clamp(p+need,12,r.len-12),clamp(p-need,12,r.len-12)])){
    const q=lane(r,1,u,0),distance=Math.hypot(q.x-g.x,q.y-g.y);if(distance<24)continue;
    candidates.push({road:r.id,u,x:q.x,y:q.y,label:"Misja "+m.id+" · "+r.name,delta:Math.abs(distance-need),distance,special});
   }
  }
  candidates.sort((a,b)=>a.delta-b.delta);
  let best=null,checkpoint=null;const tested=new Set();
  const tryCandidate=c=>{const key=c.road+":"+c.u;if(tested.has(key))return;tested.add(key);
   const target={road:c.road,u:c.u,x:c.x,y:c.y,label:c.label},route=gpsPlan(loc,target,g.index);
   if(!route||route.meters<35||!m.seen&&!missionRouteCovers(route,spec.kind))return;
   if(!checkpoint||route.meters<checkpoint.meters)checkpoint=route;
   if(route.meters>=need&&(!best||route.meters<best.meters))best=route;
  };
  for(const c of candidates.slice(0,130)){tryCandidate(c);if(best&&best.meters<need+30)break;}
  if(!best&&!m.seen){for(const c of candidates.filter(c=>c.special).sort((a,b)=>a.distance-b.distance).slice(0,90))tryCandidate(c);}
  // A coastal/rural start can be many kilometres from the nearest STOP,
  // crossing or roundabout. Try the actual required situation across the
  // connected world, not merely targets in the local distance-radius.
  if(!best&&!m.seen&&!checkpoint){
   const remote=[];
   const addRemote=(r,dir,end)=>{
    if(!gpsAllowed(r,dir,g.index)||r.feature.closed||r.station)return;
    const u=dir===1?end:r.len-end,q=lane(r,1,u,0),distance=Math.hypot(q.x-g.x,q.y-g.y);
    remote.push({road:r.id,u,...q,label:"Misja "+m.id+" · "+r.name,distance});
   };
   if(spec.kind==="stop"||spec.kind==="roundabout"){
    for(const r of roads)for(const dir of r.oneway?[1]:[1,-1]){
     if(!gpsAllowed(r,dir,g.index)||r.len<20||!(spec.kind==="stop"?rule(r,dir)==="stop":r.feature.roundabout))continue;
     const from=direct(r,dir),n=from.to;
     for(const next of n.edges){
      const nd=next.A===n?1:-1,to=direct(next,nd);
      if(next.len<20||next.feature.parking||next.feature.roundabout||!gpsTransitionAllowed(from,to))continue;
      addRemote(next,nd,Math.min(next.len*.65,55));
     }
    }
   }else if(spec.kind==="ped"){
    for(const c of crossings)for(const dir of c.r.oneway?[1]:[1,-1]){
     const at=dir===1?c.d:c.r.len-c.d;
     if(at+8<c.r.len)addRemote(c.r,dir,Math.min(at+20,c.r.len-2));
    }
   }else for(const r of roads)if(r.len>=40&&!r.feature.parking&&(spec.kind==="urban"?r.urban:!r.urban))for(const dir of r.oneway?[1]:[1,-1])addRemote(r,dir,r.len*.5);
   remote.sort((a,b)=>a.distance-b.distance);
   // The first valid nearby situation is preferable to a long series of
   // redundant global searches on a mobile device.
   for(const c of remote.slice(0,100)){tryCandidate(c);if(best||checkpoint)break;}
  }
  const route=best||checkpoint;if(route)m.target={...route.target};return route;
 }
 function restoreMissionState(g,a){
  g.missionCompleted={};
  for(const cat of new Set(R.vehicles.map(v=>v.cat))){const ids=a?.missionCompleted?.[cat];if(Array.isArray(ids))g.missionCompleted[cat]=[...new Set(ids.filter(id=>missions.some(m=>m.id===id)))];}
  g.categoryMissions={};
  for(const [cat,m] of Object.entries(a?.categoryMissions||{})){
   const index=R.vehicles.findIndex(v=>v.cat===cat);
   if(index>=0&&m){const saved=restoreMission(m,index);if(saved)g.categoryMissions[cat]=saved;}
  }
  g.mission=restoreMission(a?.mission,g.index)||null;
  function restoreMission(m,index){
   if(!m||!missions.some(s=>s.id===m.id)||m.category!==vehicle(index).cat||!["drive","quiz","failed","complete"].includes(m.phase)||!Number.isFinite(m.start)||m.start<0||m.start>g.dist)return;
   const r=roads[m.target?.road],u=m.target?.u,valid=r&&Number.isFinite(u)&&u>=0&&u<=r.len&&(gpsAllowed(r,1,index)||gpsAllowed(r,-1,index)),p=valid?lane(r,1,u,0):null;
   const legacyQuiz=m.phase==="failed"&&m.reason==="Niepoprawna odpowiedź ABC.";
   if(legacyQuiz){g.missionCompleted[m.category]??=[];if(!g.missionCompleted[m.category].includes(m.id))g.missionCompleted[m.category].push(m.id);}
   const restored={id:m.id,category:m.category,start:m.start,phase:legacyQuiz?"complete":m.phase==="failed"&&!g.done&&Number(m.errors)>0?"drive":m.phase,quizOk:legacyQuiz?false:m.quizOk,seen:m.seen===true,errors:clamp(Number(m.errors)||0,0,1000),reason:typeof m.reason==="string"?m.reason.slice(0,350):"",target:p?{road:r.id,u,x:p.x,y:p.y,label:"Misja "+m.id+" · "+r.name}:null};
   const spec=missions[m.id-1];
   if(Number.isFinite(m.carried))restored.carried=clamp(m.carried,0,spec.km*1000);
   restored.paused=m.paused===true&&restored.phase==="drive";
   if(restored.paused)restored.pausedAt=Number.isFinite(m.pausedAt)?clamp(m.pausedAt,m.start,g.dist):g.dist;
   if(Number.isFinite(m.suspendedAt))restored.suspendedAt=clamp(m.suspendedAt,m.start,g.dist);
   if(restored.phase==="complete")restored.finishedAt=Number.isFinite(m.finishedAt)?clamp(m.finishedAt,m.start,g.dist):g.dist;
   if(spec.stages){
    restored.stage=clamp(Number.isInteger(m.stage)?m.stage:0,0,spec.stages.length-1);
    restored.hold=0;restored.lastSite=Number.isInteger(m.lastSite)&&urbanSites.some(s=>s.id===m.lastSite)?m.lastSite:null;
    const stage=spec.stages[restored.stage];let t=null;
    if(valid){
     if(m.target.via===true&&lastStage(restored)){
      t={road:r.id,u,...p,label:"Punkt trasy · "+r.name,via:true};
      const next=m.target.next;
      if(next&&!next.via){
       const clean=restoreMission({...m,target:next},index);
       if(clean?.target)t.next=clean.target;
      }
     }
     else if(stage.action==="sign"){const sign=signs.find(s=>!s.visualOnly&&s.code===stage.place&&s.r===r&&s.dir===m.target.dir&&Math.abs(projection(r,s.x,s.y).u-u)<.2);if(sign)t={road:r.id,u,...p,dir:sign.dir,label:sign.code+" · "+r.name};}
     else if(stage.action==="fuel"){const st=stations.find(s=>s.n===m.target.station);if(st)t=gpsTarget(st.x,st.y,index,st.n);}
     else{const site=urbanSites.find(s=>s.id===m.target.site&&(s.kind===stage.place||s.kind===alternativeSites[stage.place])&&s.id!==restored.lastSite);if(site)t=gpsSiteTarget(site.id,index);}
    }
    if(t&&[1,-1].includes(m.target.dir)&&gpsAllowed(roads[t.road],m.target.dir,index))t.dir=m.target.dir;
    if(t?.via&&(!t.dir||!t.next))t=null;
    restored.target=t;
    if(t&&t.road===r.id&&Math.abs(t.u-u)<.2&&Number.isFinite(m.hold))restored.hold=clamp(m.hold,0,stage.seconds||4);
   }
   return restored;
  }
 }
 function missionObserve(g,old,cur,dt=0){
  const m=g.mission;if(!m||m.paused||m.phase!=="drive"||g.playerAvatar?.outside||g.pursuit)return;
  const stage=missionStage(g);if(stage){observeMissionStage(g,stage,old,cur,clamp(dt,0,.05));return;}
  if(!cur)return;
  const spec=missions[m.id-1],r=cur.r,v=vehicle(g.index),lim=R.speedLimit(r.tag,v,cur.dir===-1),legal=lim!==null&&Math.abs(g.v)*3.6<=lim+1;
  if(spec.kind==="urban"&&r.urban&&legal&&g.v>1)m.seen=true;
  if(spec.kind==="rural"&&!r.urban&&legal&&g.v>1)m.seen=true;
  if(spec.kind==="stop"&&g.approach?.stopped&&g.approach?.checked&&rule(r,cur.dir)==="stop")m.seen=true;
  if(spec.kind==="ped"&&old?.r===r&&legal){for(const c of nearby(g,12))if(c.r===r){const a=projection(r,c.x,c.y).u;if((old.u-a)*(cur.u-a)<=0&&Math.abs(cur.u-old.u)>.001)m.seen=true;}}
  if(spec.kind==="roundabout"&&old?.r.feature.roundabout&&!r.feature.roundabout&&signalEvidence(g)===1)m.seen=true;
  const reached=m.target&&cur.r.id===m.target.road&&Math.abs(cur.u-m.target.u)<=6;
  if(reached&&!g.done&&!accidentActive(g)&&!policeHold(g)){
   if(missionDistance(g).remaining<=1e-6&&m.seen){m.phase="quiz";g.v=0;}
   else{m.target=null;}
  }
 }
 function answerMission(g,choice){const m=g.mission,q=missionQuestion(g);if(!q||!Number.isInteger(choice)||choice<0||choice>2)return false;const cat=m.category;g.missionCompleted??={};g.missionCompleted[cat]??=[];if(g.missionCompleted[cat].includes(m.id)){m.phase="complete";return false;}const ok=choice===q.correct;g.missionCompleted[cat].push(m.id);g.bank+=ok?m.id:-1;m.phase="complete";m.finishedAt=g.dist;m.quizOk=ok;m.reason=ok?(q.explanation||""):"Poprawna odpowiedź: "+q.options[q.correct]+". "+(q.explanation||"");return ok;}
 function fault(g,p,msg,hint){g.score=Math.max(0,g.score-p);g.events.push({msg,hint,roadPenalty:p,t:g.t});if(g.mission?.phase==="drive"&&!g.mission.paused){g.mission.errors++;g.mission.reason=msg;/* Driving mistakes incur deductions, not an automatic mission failure. */}}
 function weatherGrip(g){const v=g.weather?.grip;return Number.isFinite(v)?clamp(v,.6,1):1;}
 // Southern uplands. The snow line and relief taper into the existing
 // beaches, keeping the sprinkler test circuit on its original surface.
 function snowRamp(t){return t<=0?0:t>=1?1:t*t*(3-2*t);}
 function snowCover(x,y){
  if(!(y>71000&&y<96500&&x>800&&x<SIZE-800))return 0;
  return snowRamp((y-71000)/6000)*snowRamp((96500-y)/3000)*snowRamp((Math.min(x,SIZE-x)-800)/2400);
 }
 // Elevations are relative to the old atlas. The function is called by
 // both cameras for each ground vertex, so keep this path allocation-free.
 function mountainHeight(x,y){
  const cover=snowCover(x,y);if(!cover)return 0;
  const ridge=snowRamp((y-71000)/14000)*snowRamp((96500-y)/11500)*snowRamp((Math.min(x,SIZE-x)-800)/8000);
  return 132*ridge+cover*(37+13*Math.sin(x*.00145+y*.00081)
   +9*Math.sin(y*.00172-x*.00049)+2.8*Math.sin(x*.0026-y*.0032));
 }
 // The pass floor (mountainHeight) controls the grade of the carriageway.
 // Beyond its clear zone add a separate, steeper surface for the valley
 // sides. Sample the same fixed triangle in the renderer and drivetrain.
 const bankNodes=new Map(),bankStep=8;
 function bankNode(i,j){
  const key=i*16384+j;
  let z=bankNodes.get(key);if(z!==undefined)return z;
  const x=i*bankStep,y=j*bankStep,cover=snowCover(x,y);
  z=0;
  if(cover>0){
   // A triangle spans at most 11.32 m. Keep every part of that triangle
   // clear of the travelled width, shoulder and junction on every arm.
   let gap=116;
   for(const r of roadsNear(x,y,140)){
    const dx=x-r.A.x,dy=y-r.A.y,t=clamp(dx*r.dx+dy*r.dy,0,r.len);
    gap=Math.min(gap,Math.hypot(dx-r.dx*t,dy-r.dy*t)-r.width*.5);
    if(gap<=14)break;
   }
   if(gap>14&&!railCorridor(x,y)&&!urbanParcelAt(x,y,12)&&!homeAccessLocation(x,y,0,13)&&!footpathAt(x,y,12)){
    const land=landAt(x,y);
    if(land==="forest"||land==="meadow"||land==="field"){
     const spine=.48+.24*Math.sin(.018*x+.012*y)+.19*Math.cos(.009*x-.026*y)+.09*Math.sin(.041*x+.035*y);
     const crag=1-Math.abs(Math.sin(x*.081-y*.061+.6*Math.cos(x*.10+y*.023)));
     const talus=(Math.imul(i,1274126177)^Math.imul(j,668265263))>>>0;
     const edge=gap-14,run=102*(1-Math.exp(-edge*.0098));
     z=cover*run*(.095+.65*spine+.115*crag+(talus/4294967296-.5)*.076)*Math.min(1,.33+edge/17);
    }
   }
  }
  if(bankNodes.size>=12288)bankNodes.delete(bankNodes.keys().next().value);
  bankNodes.set(key,z);return z;
 }
 let lastBankI=NaN,lastBankJ=NaN,bankA,bankB,bankC,bankD;
 function mountainBank(x,y){
  if(y<=70992||y>=96508||x<=792||x>=SIZE-792)return 0;
  const i=Math.floor(x/bankStep),j=Math.floor(y/bankStep),u=x/bankStep-i,v=y/bankStep-j;
  if(i!==lastBankI||j!==lastBankJ){
   bankA=bankNode(i,j);bankB=bankNode(i+1,j);bankC=bankNode(i,j+1);bankD=bankNode(i+1,j+1);
   lastBankI=i;lastBankJ=j;
  }
  return u+v<1?bankA+(bankB-bankA)*u+(bankC-bankA)*v:bankD+(bankC-bankD)*(1-u)+(bankB-bankD)*(1-v);
 }
 function bankGrade(x,y,a){
  const dx=Math.cos(a),dy=Math.sin(a);
  return clamp((mountainBank(x+dx,y+dy)-mountainBank(x-dx,y-dy))*.5,-.38,.38);
 }
 // Wind-polished patches follow world coordinates, never the player or
 // frame number. Moisture broadens the frozen areas as the road gets wet.
 function winterAt(x,y,weather,surfaceOnly=false){
  const snow=snowCover(x,y),base=Number.isFinite(weather?.grip)?clamp(weather.grip,.6,1):1;
  let ice=0,height=0,gradeX=0,gradeY=0;
  if(snow){
   const wet=Number.isFinite(weather?.wet)?clamp(weather.wet,0,1):0;
   const frost=.54*Math.sin(x/47+y/77)+.33*Math.sin(y/31-x/99)+.13*Math.cos(x/19+y/24);
   ice=snow*snowRamp((frost-.22+wet*.12)/.36);
   if(!surfaceOnly){
    height=mountainHeight(x,y);
    gradeX=(mountainHeight(x+1,y)-mountainHeight(x-1,y))*.5;
    gradeY=(mountainHeight(x,y+1)-mountainHeight(x,y-1))*.5;
   }
  }
  const grip=Math.max(.24,base*(1-.45*snow-.26*ice));
  return {snow,ice,grip,gradeX,gradeY,height};
 }
 function roadGrip(g){
  const base=snowCover(g.x,g.y)?winterAt(g.x,g.y,g.weather,true).grip:weatherGrip(g);
  return wetRaceAt(g)?base/3:base;
 }
 function mountainGrade(surface,a){return surface.gradeX*Math.cos(a)+surface.gradeY*Math.sin(a);}
 function authoredAcceleration(v,speed){
  const p=v.physical,c=p?.calibration;if(!c)return null;
  const mass=p.curbMassKg,top=v.top/3.6,rolling=c.rollingCoefficient*9.81*mass,drag=(c.effectiveWheelPowerW/top-rolling)/(top*top);
  return Math.max(0,Math.min(c.launchAcceleration,(c.effectiveWheelPowerW/Math.max(5,speed)-rolling-drag*speed*speed)/mass));
 }
 // The origin of an articulated set is the centre of the entire straight
 // combination. Its towing axle can therefore lie *ahead* of that origin.
 // Share these signed offsets between the tyres, steering and ground traces.
 const bikeAxleRatios={wsk:.72,junak:.73,komar:.76,ogar:.75,osa:.69,shl:.71,
  "komis-a1":.73,"komis-a2":.74,"komis-a3":.73,"komis-a4":.72,"komis-a5":.73};
 function bikeWheelbase(model,length){return length*(bikeAxleRatios[model]??.72);}
 const axleCache=new WeakMap();
 function rollingAxles(v){
  const known=axleCache.get(v);if(known)return known;
  const two=v.type==="motorcycle"||v.type==="moped",c=trailerGeometry(v),p=v.physical;
  const base=p?.wheelbase??(two?bikeWheelbase(v.model,v.length):(c?.towLength??v.length)*.60);
  const front=p?v.length*.5-p.frontOverhang:(c?.towOffset??0)+base*.5,rear=front-base;
  const lock=v.trailer?.58:two?.47:v.type==="quad"?.62:.68;
  const axles={base,rear,front,curvature:1/Math.hypot(base/Math.tan(lock),rear)};
  axleCache.set(v,axles);return axles;
 }
 function authoredYaw(v,speed){
  const p=v.physical;if(!p)return Infinity;
  const outer=p.turnCircleM/2-p.tireWidth/2,rearRadius=Math.sqrt(Math.max(.1,outer*outer-p.wheelbase*p.wheelbase))-p.frontTrack/2;
  const rearOffset=p.wheelbase-(v.length/2-p.frontOverhang),centerRadius=Math.hypot(rearRadius,rearOffset);
  return speed/centerRadius;
 }
 // Rear wheel lock changes the heading of the body faster than the
 // direction of travel. Positive slip is a tail sliding out to the left.
 function stopSlide(g){g.driftSlip=0;g.driftYaw=0;g.raceMotion=null;g.raceSlip=0;g.visualSteering=0;}
 function slideStep(g,v,dt,grip,lock,rackYaw,capacity=8.4){
  const slip=g.driftSlip||0,omega=g.driftYaw||0,counter=g.steering*slip<0;
  const wheelbase=v.physical?.wheelbase||v.length*.59;
  const response=clamp(2.53/wheelbase,.78,1.19);
  const saturation=clamp((Math.sign(g.steering)*slip-.18)/.69,0,1);
  const torque=lock*g.steering*response*(1.92+.50*(1-grip))*(1-saturation*saturation);
  // Rear contact recovers progressively after release. Countersteering
  // shortens recovery without snapping the body to the velocity vector.
  const restoring=(2.65*(1-lock)+.24*lock)*(counter?1.48:1)*Math.sqrt(grip);
  const target=torque-restoring*slip;
  const next=omega+(target-omega)*(-Math.expm1(-dt*(counter?15:9.5)));
  const yaw=rackYaw+(omega+next)*.5;
  const maxRate=Math.min(capacity,8.4-2.45*lock)*grip/Math.max(g.v,2);
  const roadYaw=clamp(rackYaw+slip*(5.6-4.3*lock)*grip,-maxRate,maxRate);
  const residual=slip+(yaw-roadYaw)*dt;
  // At walking speed the sideways momentum dissipates before parking.
  const fade=clamp((g.v-.8)/2.7,0,1);
  g.driftSlip=clamp(residual,-.95,.95)*fade;
  g.driftYaw=next*fade;
  if(!lock&&Math.abs(rackYaw)<=maxRate&&Math.abs(g.driftSlip)<.001&&Math.abs(g.driftYaw)<.007)g.driftYaw=g.driftSlip=0;
  g.a=ang(g.a+yaw*dt);
 }
 function steer(g,k,dt,limit=null,winter=null){const v=vehicle(g.index),gas=!!k.gas&&!k.reverse,reverse=!!k.reverse&&!k.gas,grip=winter?.grip??roadGrip(g);g.handbrake=!!k.handbrake;g.braking=g.handbrake||!!k.brake||!gas&&!reverse||(gas&&g.v<0)||(reverse&&g.v>0);
  // Release accelerator brakes normally on PC and mobile; Space is the separate handbrake.
  // The parking brake remains a firm stop in a straight line. A car
  // cornering under rear lock spends part of its tyre force sideways.
  const car=v.type==="motorcar"&&!v.trailer,bike=v.type==="motorcycle"||v.type==="moped";
  const blend=car&&g.handbrake?clamp((g.v-4.2)/6,0,1):0,lock=blend*blend*(3-2*blend);
  if((!car||g.v<.8)&&(g.driftSlip||g.driftYaw))stopSlide(g);
  if(!gas&&g.gasManual){g.gasManual=false;g.gasReady=false;g.gasRepress=false;}
  if(g.handbrake)g.v-=Math.sign(g.v)*Math.min(Math.abs(g.v),(8.5-3.55*lock*Math.abs(g.steering||0))*grip*dt);
  else if(k.brake)g.v-=Math.sign(g.v)*Math.min(Math.abs(g.v),6*grip*dt);
  else if(gas&&g.v>=0){
   let acceleration=authoredAcceleration(v,Math.abs(g.v))??v.acceleration??(["hgv","bus","agricultural"].includes(v.type)?1.25:2.1);
   if(bike){
    // Separate small mopeds, period machines and the training fleet.
    // Roll on progressively from a standstill, then lose drive to drag.
    const peak=v.acceleration??(v.type==="moped"?1.65:v.model?2.25:v.cat==="A1"?2.95:v.cat==="A2"?3.8:4.8);
    const ratio=clamp(g.v*3.6/v.top,0,1);
    acceleration=Math.min(peak,1.98+g.v*.67)*Math.max(.06,1-ratio**3)*Math.sqrt(weatherGrip(g));
   }
   if(winter){
    // Launch is friction limited even for a high-powered car. Low gearing
    // still lets a heavy vehicle crawl out of an icy uphill section.
    acceleration=Math.min(acceleration*(1-.16*(1-grip)*winter.snow),7.1*grip);
   }else if(wetRaceAt(g))acceleration/=3;
   const cap=Number.isFinite(limit)&&limit>0?Math.min(v.top,limit)/3.6:null;
   if(cap===null||g.gasLimit!==limit){g.gasManual=false;g.gasReady=false;}
   // Deliberate second accelerator press after moving in LIMIT mode,
   // including below the cap. Braking and releasing MANUAL re-arm LIMIT.
   if(cap!==null&&(g.gasTapOverride||(!g.gasHeld||g.gasRepress)&&g.gasReady&&g.v>.5))g.gasManual=true;
   if(cap!==null&&!g.gasManual){
    g.v=g.v>cap?Math.max(cap,g.v-2.0*grip*dt):Math.min(cap,g.v+acceleration*dt);
    if(g.v>.5&&g.v<=cap+.01)g.gasReady=true;
   }else g.v=Math.min(v.top/3.6,g.v+acceleration*dt);
  }
  else if(reverse&&g.v<=0)g.v=Math.max(-3.8,g.v-1.1*(winter?1-.1*winter.snow-.06*winter.ice:1)*dt);
  else{
   const drag=bike&&!reverse&&!gas&&g.v>1?Math.min(3.35,1.6+.058*g.v):3.5;
   g.v-=Math.sign(g.v)*Math.min(Math.abs(g.v),drag*grip*dt);
  }
  const cap=Number.isFinite(limit)&&limit>0?Math.min(v.top,limit)/3.6:null;
  if(k.brake||k.handbrake||reverse||cap===null||(!gas&&g.gasLimit!==limit)||(!gas&&g.v<=.5)){g.gasReady=false;g.gasManual=false;}
  if(g.gasManual&&!gas&&g.v<=.5){g.gasManual=false;g.gasReady=false;}
  g.gasHeld=gas&&!k.brake&&!k.handbrake;g.gasLimit=limit;g.gasRepress=false;g.gasTapOverride=false;
  if(Math.abs(g.v)<1e-8)g.v=0;
  // Digital controls move the steering rack over time. Never jump from
  // one lock to the other when a second finger takes over the controls.
  const turn=Number(!!k.right)-Number(!!k.left),prev=clamp(Number.isFinite(g.steering)?g.steering:0,-1,1);
  const speed=Math.abs(g.v),slow=clamp((12-speed)/5,0,1);
  const compact=!v.trailer&&(v.type==="motorcar"||v.type==="quad"||bike),boost=compact?slow:slow*.40;
  if(speed<=.04){g.steering=0;g.touchTurn=0;stopSlide(g);return 0;}
  if(k.touchSteerStart||turn!==g.touchTurn)g.touchTurn=k.touchSteerStart?turn:0;
  if(!turn){
   const rate=Math.max(1.6,Math.min(7,Math.abs(prev)*12));
   g.steering=prev-clamp(prev,-rate*dt,rate*dt);
  }else{
   // A 125 ms touch remains perceptible at road speed. At parking speed
   // there is no longer an initial 38% lock followed by a rapid ramp.
   const roadSpeed=clamp((speed-6)/7,0,1)*clamp((27-speed)/11,0,1);
   const gain=3+boost*(bike?1.6:1.85)+(g.touchTurn?7.2:compact?.95:0)*roadSpeed;
   // At 20 Hz the rack can reach centre partway through a tick. Apply
   // only the unused time to the new lock, with the same slew limit.
   const reverseLock=prev*turn<0,remain=reverseLock?dt-Math.abs(prev)/8:dt;
   if(remain<=0)g.steering=prev+turn*8*dt;
   else{
    const from=reverseLock?0:prev;
    const change=(turn-from)*(-Math.expm1(-remain*gain));
    g.steering=from+clamp(change,-9.4*remain,9.4*remain);
   }
   if(Math.abs(g.steering-turn)<.002)g.steering=turn;
  }
  // Keep the vehicle-specific turning circle, with less lateral acceleration
  // available for a full-lock turn in the urban speed range.
  const lockCurvature=car?(v.physical?Infinity:Math.tan(.65)/(v.length*.59)):rollingAxles(v).curvature;
  const force=bike?(v.type==="moped"?5.55:6.95):car&&!g.handbrake&&!g.driftSlip?5.55:4.8;
  const lateral=force+((compact?6.35:7.8)-force)*boost;
  const yaw=Math.min(1.05+.50*boost,speed*lockCurvature,lateral/Math.max(5,speed),authoredYaw(v,speed));
  let rackYaw=g.steering*Math.sign(g.v)*yaw*(g.handbrake?.55+.45*lock:1);
  if(bike&&g.v>0){
   // At road speed an upright machine has to roll in before reaching
   // steady yaw. Hard braking and low grip reserve less force for cornering.
   const balance=clamp((speed-2)/7,0,1);
   const settled=Math.abs(rackYaw)>.0001?clamp(Math.tan(g.bikeBank||0)*9.81/(g.v*rackYaw),0,1):0;
   rackYaw*=(1-.34*balance*(1-settled))*(1-(g.suspension?.railWet||0));
   const traction=((k.brake||k.handbrake)?.61:1)*weatherGrip(g)*7.2/speed;
   rackYaw=clamp(rackYaw,-traction,traction);
  }
  // Reserve lateral force for combined braking/steering. Past the
  // adhesion limit the body yaws faster than the direction of travel.
  // A light steering correction remains precise, even on polished ice.
  const capacity=winter?(k.brake?4.1:k.handbrake?4.7:7.1):8.4;
  const available=capacity*grip/Math.max(2,speed);
  const saturated=winter&&Math.abs(rackYaw)>available;
  if(saturated){
   const excess=Math.abs(rackYaw)-available;
   rackYaw=Math.sign(rackYaw)*(available+(car&&g.v>3?.46*excess:0));
  }
  if(car&&g.v>.8&&(lock&&g.steering||saturated||g.driftSlip||g.driftYaw))slideStep(g,v,dt,grip,lock,rackYaw,capacity);
  else g.a=ang(g.a+rackYaw*dt);
  return rackYaw;
 }
 const rescueServices=[{label:"POLICJA",color:"#3777b6",length:4.6,width:1.9,height:1.6},{label:"KARETKA",color:"#f4eee1",length:6,width:2.1,height:2.7},{label:"STRAŻ POŻARNA",color:"#c93239",length:8,width:2.45,height:3.2}];
 function rescueInfo(n){return rescueServices[n?.service]||rescueServices[0];}
 function actorWidth(n){if(n.playerAvatar)return .68;if(n.recoveryBody&&Number.isFinite(n.width))return n.width;if(n.kind==="trailer")return n.width;if(n.serviceType==="freight")return vehicle(truckIndex).width;if(n.street||n.learner!==undefined)return vehicle(n.trainingIndex).width;if(n.kind==="farm")return n.combine?3:2.4;return n.kind==="tow"?2.4:n.kind==="emergency"?rescueInfo(n).width:n.kind==="cycle"?.65:n.kind==="tram"?TRAM_PROFILE.width:n.kind==="bus"?(classicProfile(n.model)?.width||2.55):classicProfile(n.model)?.width||1.85;}
 function actorLength(n){if(n.playerAvatar)return .68;if(n.recoveryBody&&Number.isFinite(n.length))return n.length;if(n.kind==="trailer")return n.length;if(n.serviceType==="freight")return vehicle(truckIndex).length;if(n.street||n.learner!==undefined)return vehicle(n.trainingIndex).length;if(n.kind==="farm")return n.combine?8:4.6;return n.kind==="tow"?8:n.kind==="emergency"?rescueInfo(n).length:n.kind==="cycle"?1.8:n.kind==="bus"?(classicProfile(n.model)?.length||11.5):n.kind==="tram"?TRAM_PROFILE.length:classicProfile(n.model)?.length||4.5;}
 function npcTrainingVehicle(n){
  if(n.learner!==undefined)return vehicle(n.trainingIndex);
  const m=classicProfile(n.model);return m?R.vehicles.find(v=>v.model===m.id)||vehicle(def):vehicle(def);
 }
 function npcModelAllowed(n,r,dir){
  if(r.feature.raceTrack||r.feature.raceAccess)return false;
  if(!n.model&&n.learner===undefined)return true;
  const v=npcTrainingVehicle(n);return !R.access(r.tag,v,dir===-1)&&r.width>=v.width+1;
 }
 // Parking width includes both rows of bays. Use the same centreline
 // offset as lane() so traffic stays in the usable aisle between them.
 function defaultOffset(r,n){return r.ramp||r.feature.roundabout||r.feature.homeDrive?0:r.feature.siteAisle?1.8:n.kind==="cycle"?r.width/2-.75:r.width*.25;}
 // Lane-to-lane cubic connector, sampled by travelled metres rather than time.
 function turnConnector(r,dir,next,n){
  const q=direct(r,dir),angle=ang(next.a-q.a);
  const entering=!!next.r.feature.roundabout&&!r.feature.roundabout,leaving=!!r.feature.roundabout&&!next.r.feature.roundabout,ringChange=entering||leaving;
  if(next.from!==q.to||Math.abs(angle)<.45||Math.abs(angle)>2.7||r.feature.roundabout&&next.r.feature.roundabout||(r.ramp||next.r.ramp)&&!ringChange&&!n.playerGuide)return null;
  const nominal=n.learner!==undefined?Math.max(5.25,Math.min(9,actorLength(n)*.65)):n.kind==="bus"?7.5:5.25;
  const trim=Math.min(nominal,r.len*(ringChange?.43:.35),ringChange?Infinity:next.r.len*.35);
  const end=ringChange?Math.min(nominal,next.r.len*.43):trim;
  if(trim<1.5||end<1.5)return null;
  // A vehicle held at the stop line may already be past the nominal entry.
  // Start at its actual position instead of skipping the connector or jumping backwards.
  // Short ring chords get their own trim: never use a tiny approach radius
  // simply because the ring is represented by many short segments.
  const start=clamp(Number.isFinite(n.d)?n.d:r.len-trim,r.len-trim,r.len),offset=Number.isFinite(n.lateral)?n.lateral:defaultOffset(r,n),p0=ringPose(r,start,offset)||lane(r,dir,start,offset),p3=ringPose(next.r,end)||lane(next.r,next.dir,end,defaultOffset(next.r,n));
  const reach=Math.max(1,Math.hypot(p3.x-p0.x,p3.y-p0.y)*.48);
  const heading0=p0.a??q.a,heading3=p3.a??next.a;
  const p1={x:p0.x+Math.cos(heading0)*reach,y:p0.y+Math.sin(heading0)*reach},p2={x:p3.x-Math.cos(heading3)*reach,y:p3.y-Math.sin(heading3)*reach};
  const curve={p0,p1,p2,p3,start,end,node:q.to.id,road:next.r.id,dir:next.dir,angle,signal:entering?0:leaving?1:Math.sign(angle),s:0,arc:[0],length:0};
  let prev=p0;
  for(let i=1;i<=32;i++){const p=turnSample(curve,i/32);curve.length+=Math.hypot(p.x-prev.x,p.y-prev.y);curve.arc.push(curve.length);prev=p;}
  return curve;
 }
 function turnSample(c,u){
  const k=1-u,{p0,p1,p2,p3}=c;
  const x=k*k*k*p0.x+3*k*k*u*p1.x+3*k*u*u*p2.x+u*u*u*p3.x,y=k*k*k*p0.y+3*k*k*u*p1.y+3*k*u*u*p2.y+u*u*u*p3.y;
  const dx=3*k*k*(p1.x-p0.x)+6*k*u*(p2.x-p1.x)+3*u*u*(p3.x-p2.x),dy=3*k*k*(p1.y-p0.y)+6*k*u*(p2.y-p1.y)+3*u*u*(p3.y-p2.y);
  return {x,y,a:Math.atan2(dy,dx)};
 }
 function turnPoint(c,s=c.s){
  const distance=clamp(s,0,c.length);let i=1;
  while(i<c.arc.length-1&&c.arc[i]<distance)i++;
  return turnSample(c,(i-1+(distance-c.arc[i-1])/Math.max(1e-9,c.arc[i]-c.arc[i-1]))/32);
 }
 function busBayPose(n,r){
  if(n.kind!=="bus")return null;
  const leg=busRoutes[n.route]?.legs[n.routeIndex],stop=leg?.stop!==undefined?busStops[leg.stop]:null;
  if(!stop)return null;
  const normal=defaultOffset(r,n),bay=r.width/2+1.35,delta=bay-normal;
  const span=Math.min(24,Math.max(10,Math.min(stop.d,r.len-stop.d)-1));
  const approach=clamp((n.d-stop.d+span)/span,0,1),departure=clamp((n.d-stop.d)/span,0,1);
  // Zero curvature at the stop keeps the far corner of a long vehicle
  // clear of the shelter as it pulls in and out of a short bay.
  const u=n.served?departure:approach,short=span<20;
  const blend=short?u*u*u*(10+u*(6*u-15)):u*u*(3-2*u);
  const derivative=(short?30*u*u*(1-u)*(1-u):6*u*(1-u))/span;
  const lateral=normal+delta*(n.served?1-blend:blend),slope=delta*derivative*(n.served?-1:1);
  return {lateral,a:ang(direct(r,n.dir).a+Math.atan(slope)),span,stop};
 }
 // Art. 18 PoRD: help an indicating bus depart in an urban area, but
 // never grant it a merge through an occupied lane.
 function busMergeIntent(o){
  return o.kind==="bus"&&o.n&&!o.n.crashed&&!o.n.turn&&o.n.signal===-1&&(o.n.dwell>=9||o.n.served);
 }
 function busMergeBlocked(r,n,actors,grip=1){
  const p=npcPoint(n),normal=defaultOffset(r,n),length=actorLength(n);
  return actors.some(o=>{
   if(o.id===n.id||o.road!==r.id||o.dir!==n.dir||Math.abs(projection(r,o.x,o.y).side*n.dir-normal)>2.8)return false;
   const ahead=relative(r,n.dir,p,o).ahead,half=(length+(o.length||actorLength(o.n||o)))/2,gap=Math.abs(ahead)-half;
   if(ahead>=0)return gap<3;
   if(gap>=2.2+Math.max(0,o.v||0)*.65+Math.max(0,o.v||0)**2/(2*4*grip))return false;
   if(o.v>.15)return true;
   // A stationary follower just behind the bay can remain stationary while
   // the bus moves away. Check the swept footprint, not an arbitrary 16 m.
   const pose={...o,a:Number.isFinite(o.a)?o.a:direct(r,o.dir).a,length:o.length||actorLength(o.n||o),width:o.width||actorWidth(o.n||o)};
   for(let d=0;d<=24;d+=.5){
    const probe={...n,served:true,d:Math.min(r.len,n.d+d)},q=npcPoint(probe);
    if(npcContact({...q,a:npcHeading(probe),length:length+.4,width:actorWidth(n)+.3},pose))return true;
   }
   return false;
  });
 }
 function busYieldLeader(r,n,p,actors){
  if(!r.urban||n.kind==="emergency"||n.pass||projection(r,p.x,p.y).side*n.dir<-.45)return null;
  let best=null;
  for(const o of actors){
   if(o.id===n.id||o.road!==r.id||o.dir!==n.dir||!busMergeIntent(o))continue;
   const ahead=relative(r,n.dir,p,o).ahead;
   if(ahead<=0||ahead>75)continue;
   const gap=ahead-(actorLength(n)+(o.length||actorLength(o.n)))/2;
   if(!best||gap<best.gap)best={id:o.id,gap,v:Math.max(0,o.v),actor:o};
  }
  return best;
 }
 function npcPoint(n){if(n.crashed&&n.contactPose)return {x:n.contactPose.x,y:n.contactPose.y};if(n.parkingTrip)return travelPose(n.parkingTrip.path,n.parkingTrip.s);if(n.supportPass)return travelPose(n.supportPass.path,n.supportPass.s);if(n.kind==="farm")return {x:n.x,y:n.y};if(n.turn)return turnPoint(n.turn);const r=roads[n.road],bay=busBayPose(n,r),off=bay?bay.lateral:Number.isFinite(n.lateral)?n.lateral:defaultOffset(r,n);return ringPose(r,n.d,off)||lane(r,n.dir,n.d,off);}
 function npcHeading(n){if(n.crashed&&n.contactPose)return n.contactPose.a;if(n.parkingTrip)return travelPose(n.parkingTrip.path,n.parkingTrip.s).a;if(n.supportPass)return travelPose(n.supportPass.path,n.supportPass.s).a;if(n.kind==="farm")return n.a;return n.turn?turnPoint(n.turn).a:ringPose(roads[n.road],n.d)?.a??busBayPose(n,roads[n.road])?.a??direct(roads[n.road],n.dir).a+(n.hornResponse?.yaw||0);}
 function enterRoad(n,next,remaining){
  const previous=roads[n.road],continuing=(n.pass||n.kind==="emergency")&&!n.turn&&followingContinuation(previous,n.dir)?.r===next.r;
  const keepCorridor=continuing&&n.kind==="emergency"&&Number.isFinite(n.lateral);
  const wasRing=!!roads[n.road].feature.roundabout;if(next.r.feature.roundabout)n.ringSteps=wasRing?(n.ringSteps||0)+1:0;else if(wasRing){n.ringSteps=0;n.ringEntry=null;}
  if(n.kind==="garbage"&&housingRoutes[n.route])n.routeIndex=(n.routeIndex+1)%housingRoutes[n.route].legs.length;
  if(n.kind==="bus"&&busRoutes[n.route])n.routeIndex=(n.routeIndex+1)%busRoutes[n.route].legs.length;
  n.road=next.r.id;n.dir=next.dir;n.d=Math.min(next.r.len,remaining);n.wait=0;n.served=false;n.dwell=0;n.junctionSignal=0;n.nextRoad=null;n.turn=null;
  if(!(continuing&&n.pass)){n.pass=null;n.signal=0;if(!keepCorridor)n.lateral=defaultOffset(next.r,n);}
 }
 function moveTurn(n,metres){
  const c=n.turn;c.s+=Math.max(0,metres);
  if(c.s>=c.length){const next=direct(roads[c.road],c.dir);enterRoad(n,next,c.end+c.s-c.length);}
  else n.d=c.start+(roads[n.road].len-c.start)*c.s/c.length;
 }
 function turnSpeed(n,actors,dt,grip=1,clearTravel=Infinity){
  const c=n.turn,p=turnPoint(c),corner=n.kind==="bus"?3.5:n.kind==="cycle"?3.8:4.5;
  let target=Math.min(corner*Math.sqrt(grip),Math.sqrt(2*4.8*grip*clearTravel));
  for(const player of actors.filter(o=>o.id==="player"||o.playerAvatar))if(Math.abs(player.v)<.25&&Math.hypot(player.x-p.x,player.y-p.y)<actorLength(n)+player.length+15){
   const length=actorLength(n),width=actorWidth(n);
   // The rear corner also swings across the road as the heading changes.
   // Sample the oriented body through the curve and onto its receiving lane.
   const horizon=Math.max(3,n.v*n.v/(2*4.8*grip)+1.5);
   for(let d=.2;d<=horizon+.2;d+=.2){
    const next=c.s+d;
    let pose;
    if(next<=c.length)pose=turnPoint(c,next);
    else{
     const out=roads[c.road],along=c.end+next-c.length;
     pose=ringPose(out,along)||{...lane(out,c.dir,along,defaultOffset(out,n)),a:direct(out,c.dir).a};
    }
    if(npcContact({...pose,length:length+.16,width:width+.16},player)){
     clearTravel=Math.min(clearTravel,Math.max(0,d-.4));
     target=Math.min(target,Math.sqrt(2*4.8*grip*clearTravel));
     break;
    }
   }
  }
  // Brake for an obstacle on the actual curve, not for traffic on adjacent lanes.
  for(const o of actors){
   if(o.id===n.id)continue;
   for(const ahead of [2,4,6,8,10]){
    if(c.s+ahead>c.length+1)break;
    const q=turnPoint(c,c.s+ahead),dx=o.x-q.x,dy=o.y-q.y;
    const along=dx*Math.cos(q.a)+dy*Math.sin(q.a),side=-dx*Math.sin(q.a)+dy*Math.cos(q.a);
    if(Math.abs(along)<(o.length||actorLength(o.n||o))/2+1&&Math.abs(side)<(actorWidth(n)+actorWidth(o.n||o))/2+.3){
     target=Math.min(target,Math.sqrt(Math.max(0,5*grip*(ahead-actorLength(n)/2-2))));break;
    }
   }
  }
  if(n.hornResponse)n.braking=target<n.v-.15||target<.1;
  n.blockedFor=target<.15&&n.v<.2?(n.blockedFor||0)+dt:0;
  n.v=target>n.v?Math.min(target,n.v+1.2*dt):Math.max(target,n.v-4.8*grip*dt);
  if(n.v*dt>clearTravel)n.v=clearTravel/dt;
  moveTurn(n,n.v*dt);
 }
 // Distances are metres between bumpers, not between vehicle centres.
 // The player's length matches the current rendered training vehicle footprint.
 // A tow vehicle and its single-axle trailer share a hitch, not a heading.
 // The saved player origin remains the old combination centre, preserving trips.
 function trailerGeometry(v){
  if(!v.trailer)return null;
  const extra=({motorcar:3.4,hgv:5,bus:4,agricultural:4.4})[v.type],towLength=v.length-extra,tongue=v.type==="hgv"||v.type==="agricultural"?1:.7,bodyLength=extra-tongue;
  return {key:v.cat+":"+v.length,towLength,towOffset:extra/2,hitchOffset:(extra-towLength)/2,tongue,bodyLength,bodyOffset:tongue+bodyLength/2,axleDistance:tongue+bodyLength*.60,maxAngle:1.30};
 }
 function combinationBodies(pose,v,state=null){
  const c=trailerGeometry(v);if(!c)return [{...pose,length:v.length,width:v.width,part:"vehicle"}];
  const angle=state?.key===c.key&&Number.isFinite(state.angle)?state.angle:pose.a,hitch=orientedPoint(pose.x,pose.y,pose.a,c.hitchOffset),tow=orientedPoint(pose.x,pose.y,pose.a,c.towOffset),body=orientedPoint(hitch.x,hitch.y,angle,-c.bodyOffset);
  return [{...tow,a:pose.a,length:c.towLength,width:v.type==="motorcar"?Math.min(1.9,v.width):v.width,part:"vehicle"},{...body,a:angle,length:c.bodyLength,width:v.width,part:"trailer",hitch,axle:orientedPoint(hitch.x,hitch.y,angle,-c.axleDistance),tongue:c.tongue}];
 }
 function combinationSelfContact(pose,v,state){
  const bodies=combinationBodies(pose,v,state);if(bodies.length<2)return false;
  if(v.cat==="C+E"){
   // The semi-trailer is above the tractor's low chassis. Only the cab is
   // an obstacle to articulation; a 2D chassis overlap is not a collision.
   const tow=bodies[0],cab=orientedPoint(tow.x,tow.y,tow.a,tow.length*.31);
   return npcContact({...cab,a:tow.a,length:tow.length*.34,width:tow.width},bodies[1]);
  }
  return npcContact(bodies[0],bodies[1]);
 }
 function trailerStep(previous,current,v,state=null){
  const c=trailerGeometry(v);if(!c)return null;
  let angle=state?.key===c.key&&Number.isFinite(state.angle)?state.angle:previous.a;
  const startAngle=angle,start=orientedPoint(previous.x,previous.y,previous.a,c.hitchOffset),end=orientedPoint(current.x,current.y,current.a,c.hitchOffset),distance=Math.hypot(end.x-start.x,end.y-start.y);
  if(distance>20||Math.hypot(current.x-previous.x,current.y-previous.y)>20)return {key:c.key,angle:current.a,pose:{x:current.x,y:current.y,a:current.a},blocked:false};
  const steps=Math.max(1,Math.ceil(distance/.08),Math.ceil(Math.abs(ang(current.a-previous.a))/.025));
  let hitch=start;
  for(let i=1;i<=steps;i++){
   const t=i/steps,next={x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t};
   const axle=orientedPoint(hitch.x,hitch.y,angle,-c.axleDistance),dx=next.x-axle.x,dy=next.y-axle.y;
   if(Math.hypot(dx,dy)>.01)angle=Math.atan2(dy,dx);hitch=next;
  }
  const delta=Math.abs(ang(current.a-angle)),prior=Math.abs(ang(previous.a-startAngle));
  const touch=combinationSelfContact(current,v,{key:c.key,angle});
  const blocked=delta>prior+1e-6&&(delta>c.maxAngle||touch);
  return {key:c.key,angle:blocked?startAngle:ang(angle),pose:blocked?{x:previous.x,y:previous.y,a:previous.a}:{x:current.x,y:current.y,a:current.a},blocked};
 }
 function restoreTrailer(g,data){
  const c=trailerGeometry(vehicle(g.index)),z=data?.trailerState;
  g.trailerState=c?{key:c.key,angle:z?.key===c.key&&Number.isFinite(z.angle)&&Math.abs(ang(z.angle-g.a))<=c.maxAngle+.001?(Math.abs(z.angle)<=Math.PI?z.angle:ang(z.angle)):g.a,pose:{x:g.x,y:g.y,a:g.a},blocked:false}:null;
 }
 function playerBodies(g){return combinationBodies(g,vehicle(g.index),g.trailerState);}
 function playerContact(g,p,a,length,width){
  // Build only the two footprints used by SAT. Spreading the entire live
  // game (including the journey and traffic) for every wall was very costly.
  const v=vehicle(g.index),other=p.bodies?{bodies:p.bodies}:{x:p.x,y:p.y,a,length,width};
  if(!v.trailer&&!g.bodies)return npcContact({x:g.x,y:g.y,a:g.a,length:v.length,width:v.width},other);
  return playerBodies(g).some(b=>npcContact(b,other));
 }
 function combinationWheels(pose,v,state=null){
  const c=trailerGeometry(v),track=v.width*.39;
  if(!c){
   const p=v.physical,{rear,front}=rollingAxles(v);
   if(v.type==="moped"||v.type==="motorcycle")return [rear,front].map(u=>orientedPoint(pose.x,pose.y,pose.a,u));
   return [[rear,p?.rearTrack/2||track],[front,p?.frontTrack/2||track]].flatMap(([u,t])=>[-t,t].map(l=>orientedPoint(pose.x,pose.y,pose.a,u,l)));
  }
  const bodies=combinationBodies(pose,v,state),tow=bodies[0],trailer=bodies[1];
  return [c.towLength*.30,-c.towLength*.30].flatMap(u=>[-track,track].map(l=>orientedPoint(tow.x,tow.y,tow.a,u,l))).concat([-track,track].map(l=>orientedPoint(trailer.axle.x,trailer.axle.y,trailer.a,0,l)));
 }
 function playerLength(g){return vehicle(g.index).length;}
 // Distance along the ring, across several short chords, not across the island.
 function ringNext(node){const r=node.edges.find(r=>r.feature.roundabout&&r.A===node);return r?direct(r,1):null;}
 function ringDistance(node,o,backward=false){
  const r=roads[o.road];if(!r?.feature.roundabout||o.dir!==1)return Infinity;
  let at=node,dist=0;const seen=new Set();
  while(!seen.has(at.id)&&dist<120){
   seen.add(at.id);
   const e=at.edges.find(e=>e.feature.roundabout&&(backward?e.B===at:e.A===at));if(!e)break;
   if(e===r){const u=projection(e,o.x,o.y).u;return dist+(backward?e.len-u:u);}
   dist+=e.len;at=backward?e.A:e.B;
  }return Infinity;
 }
 function ringEntryReason(r,dir,d,v,actors,id,length=4.5){
  const node=direct(r,dir).to,left=r.len-d;
  if(node.type!=="roundabout"||r.feature.roundabout||left<0||left>85)return null;
  const eta=Math.max(0,left-6)/Math.max(v,2.5);
  if(!ringNext(node))return null;
  for(const o of actors){
   if(o.id===id)continue;
   if(o.n?.turn?.node===node.id)return "occupied";
   const back=ringDistance(node,o,true),front=ringDistance(node,o,false),half=(o.length||actorLength(o.n||o))/2;
   if(front<length/2+half+3)return "occupied";
   if(back<Math.max(10,half+Math.max(0,o.v||0)*Math.min(6,eta+3.2)))return "priority";
  }return null;
 }
 function ringLeader(r,p,actors,id,length=4.5){
  const u=projection(r,p.x,p.y).u;let best=null;
  for(const o of actors){
   if(o.id===id||!roads[o.road]?.feature.roundabout||o.dir!==1)continue;
   const other=roads[o.road],along=projection(other,o.x,o.y).u;
   const centre=other===r&&along>u?along-u:r.len-u+ringDistance(r.B,o,false);
   if(!(centre>0&&centre<35))continue;
   const gap=centre-(length+(o.length||actorLength(o.n||o)))/2;
   if(!best||gap<best.gap)best={id:o.id,gap,centre,v:Math.max(0,o.v||0),actor:o};
  }return best;
 }
 // Bounded lookahead through connected road segments, in actual travelled metres.
 function followingContinuation(r,dir){
  const q=direct(r,dir);if(q.to.type==="roundabout")return null;
  const next=straightExit(r,dir);if(next)return next;
  if(q.to.edges.length!==2)return null;
  const e=q.to.edges[0]===r?q.to.edges[1]:q.to.edges[0];
  if(e===r||e.A!==q.to&&e.oneway||e.station||e.feature.closed||e.feature.parking||e.feature.roundabout)return null;
  const b=direct(e,e.A===q.to?1:-1),same=r.chain?.key&&r.chain.key===b.r.chain?.key||r.name===b.r.name;
  return same&&Math.abs(ang(b.a-q.a))<=.9?b:null;
 }
 // Internal road IDs are non-negative integer indices. A signed key
 // separates the two directions without allocating strings for every pair.
 function directedKey(id,dir){
  if(typeof id==="string"&&String(+id)===id)id=+id;
  if(dir==="1"||dir==="-1")dir=+dir;
  return Number.isInteger(id)&&id>=0&&(dir===1||dir===-1)?(dir===1?id:-1-id):id+":"+dir;
 }
 function followingLeader(r,dir,p,actors,id,length=4.5,range=180,rider=null){
  if(r.feature.roundabout&&dir===1)return ringLeader(r,p,actors,id,length);
  const pr=projection(r,p.x,p.y),ownSide=pr.side*dir,highway=r.motorway||r.expressway,ownAlong=dir===1?pr.u:r.len-pr.u;
  const segments=new Map([[directedKey(r.id,dir),{r,dir,base:-ownAlong}]]);let q={r,dir},base=r.len-ownAlong;
  for(let i=0;i<12&&base<range;i++){
   const next=followingContinuation(q.r,q.dir);if(!next)break;
   const k=directedKey(next.r.id,next.dir);if(segments.has(k)||!!(next.r.motorway||next.r.expressway)!==!!highway||next.r.feature.roundabout)break;
   segments.set(k,{r:next.r,dir:next.dir,base});base+=next.r.len;q=next;
  }
  let best=null;
  for(const o of actors){
   if(o.id===id||!Number.isFinite(o.x)||!Number.isFinite(o.y)||!Number.isFinite(o.v)||o.v<0||o.n?.turn)continue;
   const seg=segments.get(directedKey(o.road,o.dir));if(!seg)continue;
   const p=projection(seg.r,o.x,o.y),side=p.side*seg.dir,along=seg.dir===1?p.u:seg.r.len-p.u,ahead=seg.base+along;
   if(highway&&(ownSide<0)!==(side<0))continue;
   const expected=ownSide+(ownSide<0?-1:1)*(seg.r.width-r.width)*.25;
   if(!highway&&Math.abs(side-expected)>2.1)continue;
   if(ahead<=0||ahead>range)continue;
   // A stopped parallel vehicle can leave a clear strip on its right.
   if(rider&&seg.r===r&&ahead<16&&o.v===0&&!o.bodies&&!o.signal&&Number.isFinite(o.a)){
    const theta=ang(o.a-direct(r,dir).a),width=o.width||actorWidth(o.n||o),long=o.length||actorLength(o.n||o);
    const span=(Math.abs(Math.cos(theta))*width+Math.abs(Math.sin(theta))*long)/2;
    if(Math.abs(theta)<.22&&ownSide-side>actorWidth(rider)/2+span+.42)continue;
   }
   const gap=ahead-(length+(o.length||actorLength(o.n||o)))/2;
   if(!best||gap<best.gap)best={id:o.id,gap,centre:ahead,v:o.v,actor:o};
  }
  return best;
 }
 function followingBrake(v,lead){
  if(!lead||!Number.isFinite(v)||v<=0||lead.v>=v)return 4.8;
  const usable=Math.max(.1,lead.gap-.65-v*.12),demand=(v*v-lead.v*lead.v)/(2*usable);
  return clamp(demand,4.8,8.5);
 }
 function legalGap(speed){return Math.max(0,speed)*1.8;} // 0.5 × km/h; speed in m/s.
 function followingCap(v,lead,highway=false,reckless=false,grip=1){
  if(!lead)return Infinity;
  const headway=(reckless?.75:highway?2:1.65)/grip,standstill=2.2,brake=(reckless?3.8:2.8)*grip;
  const usable=Math.max(0,lead.gap-standstill),desired=standstill+Math.max(0,v)*headway;
  const adjust=lead.v+(lead.gap-desired)/Math.max(2.5,headway);
  const braking=Math.sqrt(Math.max(0,lead.v*lead.v+2*brake*usable));
  return Math.max(0,Math.min(adjust,braking));
 }
 function playerFollowing(g,cur,dt,actors){
  const r=cur.r,dir=cur.dir,d=dir===1?cur.u:r.len-cur.u;
  if(!(r.motorway||r.expressway)||g.v<=0||r.oneway&&dir!==1){g.follow=null;g.followWarning="";return;}
  const lead=followingLeader(r,dir,g,actors??localActors(g),"player",playerLength(g),180);
  const overtaking=g.pass&&g.pass.road===r.id&&cur.side*dir<-.45&&passZone(r,dir,d);
  const min=legalGap(g.v);
  if(!lead||overtaking||lead.gap>=min){g.follow=null;g.followWarning="";return;}
  g.followWarning="Odstęp "+Math.max(0,Math.floor(lead.gap))+" m / min. "+Math.ceil(min)+" m — zwiększ odstęp.";
  if(g.follow?.id!==lead.id)g.follow={id:lead.id,time:0,charged:false};
  g.follow.time+=dt;
  // A training grace period allows a safe response to a sudden cut-in.
  if(g.follow.time>=2&&!g.follow.charged){fault(g,15,"Za mały odstęp na A/S (art. 19 ust. 3a PoRD)","Odpuść gaz i zwiększ odległość od pojazdu przed Tobą.");g.follow.charged=true;}
 }
 // Keep the student visible on authorised detours and during off-road recovery.
 function localActors(g){
  const l=drivableLocation(g),avatar=playerAvatarBody(g);
  const actors=yardVehicles(g).map(({n,p})=>({...p,id:n.id,kind:n.kind,v:0,length:n.length,width:n.width}));
  for(const a of recoveryActors(g))actors.push(a);
  if(g.accident?.victim){
   const rescue=medicalRescue(g);
   if(rescue?.visible&&!rescue.plan.offScene){
    const {n,p,plan}=rescue;
    actors.push({...p,id:n.id,kind:n.kind,road:plan.road,dir:plan.dir,length:6,width:2.1,v:n.v});
    if(!g.accident.victim.collected)actors.push({...rescue.patient,kind:"pedestrian",v:0,length:2,width:1.6,road:-1,dir:1});
   }
  }
  for(const n of g.traffic){
   if(recoveryControls(g,n.id))continue;
   // Turns, roundabouts and parking paths already projected an exact heading.
   const p=npcPoint(n);
   actors.push({...p,n,id:n.id,kind:n.kind||"car",road:n.road,dir:n.dir,v:n.v,a:p.a??npcHeading(n),
    length:actorLength(n),width:actorWidth(n),signal:n.signal||n.junctionSignal||0,
    passTarget:n.pass?.id,passReturning:!!n.pass?.returning});
  }
  if(g.pursuit){const a=pursuitActor(g);if(a)actors.push(a);}
  for(const p of streetWitnesses(g))actors.push({...p,kind:"pedestrian",road:-1,dir:1,length:.68,width:.68});
  for(const n of g.streetParked||[])if(Math.abs(n.x-g.x)<300&&Math.abs(n.y-g.y)<300)actors.push({...n,length:actorLength(n),width:actorWidth(n),v:0});
  if(avatar)actors.push(avatar);
  actors.push({x:g.x,y:g.y,id:"player",kind:"player",...(vehicle(g.index).trailer?{bodies:playerBodies(g)}:{}),
   road:l?.propertyAccess?-1:l?.r.id??-1,dir:l?.dir??1,v:Math.max(0,g.v),a:g.a,length:playerLength(g),
   width:vehicle(g.index).width||1.85,signal:g.signal,passTarget:g.pass?.id,passReturning:!!(g.pass?.cleared||g.pass?.aborting)});
  return actors;
 }
 function relative(r,dir,p,q){const dx=q.x-p.x,dy=q.y-p.y;return {ahead:(dx*r.dx+dy*r.dy)*dir,side:(-dx*r.dy+dy*r.dx)*dir};}
 // Following leaders only cover the same direction. A stopped player can
 // face the traffic in its own lane, including while answering a question.
 // Project the tow car and trailer separately onto the approaching lane.
 function opposingPlayerGap(r,n,p,player){
  const dx=r.dx*n.dir,dy=r.dy*n.dir;
  if(Math.abs(p.x-player.x)>110||Math.abs(p.y-player.y)>110||
     dx*Math.cos(player.a)+dy*Math.sin(player.a)>-.65)return Infinity;
  let gap=Infinity;
  for(const b of player.bodies||[player]){
   const {ahead,side}=relative(r,n.dir,p,b);
   if(ahead<=0||ahead>100||ahead>r.len-n.d+14)continue;
   const x=Math.cos(b.a),y=Math.sin(b.a),c=Math.abs(x*dx+y*dy),s=Math.abs(x*dy-y*dx);
   if(Math.abs(side)>(actorWidth(n)+b.width*c+b.length*s)*.5+.25)continue;
   gap=Math.min(gap,ahead-(actorLength(n)+b.length*c+b.width*s)*.5);
  }
  return gap;
 }
 // Reserve one vehicle length for the return manoeuvre in a head-on queue.
 function opposingSpace(length){return clamp(length,6,12);}
 // The authored junction model distinguishes an arriving vehicle from one
 // already leaving. Rules apply to the approach, not simply proximity.
 function junctionApproach(o,node){
  const r=roads[o.road];if(!r||![1,-1].includes(o.dir))return null;
  const q=direct(r,o.dir);if(q.to!==node)return null;
  const u=projection(r,o.x,o.y).u,d=q.dir===1?r.len-u:u;
  return {r,q,d,kind:rule(r,q.dir),v:Math.max(0,o.v||0)};
 }
 function straightExit(r,dir){
  const q=direct(r,dir);
  // A strict minimum keeps the same first candidate on equal angles.
  let best=null,angle=.30;
  for(const x of q.to.edges){
   if(x===r||x.A!==q.to&&x.oneway||x.feature.closed||x.station||x.feature.parking)continue;
   const exit=direct(x,x.A===q.to?1:-1),delta=Math.abs(ang(exit.a-q.a));
   if(delta<angle){best=exit;angle=delta;}
  }
  return best;
 }
 // Intent selects only a connected, legal branch. A signal is a hint,
 // not proof that the player actually turned.
 function turnExit(r,dir,signal){
  const q=direct(r,dir);if(!signal)return straightExit(r,dir);
  return q.to.edges.flatMap(x=>x===r?[]:x.A===q.to?[direct(x,1)]:!x.oneway?[direct(x,-1)]:[])
   .filter(x=>!x.r.feature.closed&&!x.r.station&&!x.r.feature.parking&&Math.sign(ang(x.a-q.a))===signal&&Math.abs(ang(x.a-q.a))>.45&&Math.abs(ang(x.a-q.a))<2.7)
   .sort((a,b)=>Math.abs(Math.abs(ang(a.a-q.a))-Math.PI/2)-Math.abs(Math.abs(ang(b.a-q.a))-Math.PI/2))[0]||null;
 }
 function opposingTurnConflict(r,dir,d,v,actors,id,exit,now){
  const q=direct(r,dir),node=q.to,left=r.len-d,kind=rule(r,dir);
  if(!node.type||!exit||exit.from!==node||ang(exit.a-q.a)>=-.45||left<0||left>45||node.type==="roundabout")return false;
  if(kind==="light"&&light(node,now,r)!=="green")return false;
  const eta=Math.max(0,left-6)/Math.max(v,2.5);
  return actors.some(o=>{
   if(o.id===id)return false;
   const ap=junctionApproach(o,node);
   if(!ap||Math.abs(ang(ap.q.a-q.a))<2.7||ap.v<.35||ap.d>Math.max(16,ap.v*3.5+6))return false;
   if(kind==="light"&&light(node,now,ap.r)!=="green")return false;
   // A signed priority road retains priority over the minor approach.
   if((node.type==="stop"||node.type==="yield")&&kind===null&&ap.kind!==null)return false;
   if(o.n){
    const otherExit=plannedExit(o.n,ap.q,now);
    if(otherExit&&ang(otherExit.a-ap.q.a)<-.45)return false; // two opposing left turns
   }
   const otherEta=Math.max(0,ap.d-6)/Math.max(ap.v,1);
   return otherEta<=eta+3.2&&eta<=otherEta+4;
  });
 }
 // Art. 25 ust. 4 pkt 1: assess usable exit space, not just a stopped vehicle's centre.
 // Five metres of junction clearance, the lateral tolerance and the short prediction
 // horizon are conservative training-model parameters, not statutory distances.
 function exitQueueBlocked(exit,actors,id,length=4.5,width=1.85,eta=0,kind="car"){
  if(!exit)return false;
  const needed=5+length,segments=new Map();let current=exit,base=0;
  for(let i=0;i<16&&current&&base<needed+30;i++){
   const key=directedKey(current.r.id,current.dir);if(segments.has(key))break;
   segments.set(key,{...current,base});base+=current.r.len;current=followingContinuation(current.r,current.dir);
  }
  for(const o of actors){
   if(o.id===id||!Number.isFinite(o.x)||!Number.isFinite(o.y))continue;
   const segment=segments.get(directedKey(o.road,o.dir));if(!segment)continue;
   const {r,dir,base}=segment,offset=defaultOffset(r,{kind});
   const p=projection(r,o.x,o.y),along=base+(dir===1?p.t:r.len-p.t),otherLength=Number.isFinite(o.length)?o.length:actorLength(o.n||o),otherWidth=Number.isFinite(o.width)?o.width:actorWidth(o.n||o);
   if(along+otherLength/2<0||Math.abs(p.side*dir-offset)>=(width+otherWidth)/2+.25)continue;
   const rear=along-otherLength/2;
   if(rear>=needed)continue;
   // Do not assume a crawling queue will clear before arrival. Faster vehicles
   // may clear the short approach, but never extrapolate beyond 1.5 seconds.
   const speed=Math.max(0,o.v||0),projectedRear=rear+(speed>3?speed*clamp(eta,0,1.5):0);
   if(projectedRear<needed)return true;
  }
  return false;
 }

 // Player feedback uses real exit storage and observed movement. NPC queue
 // arbitration keeps the conservative exitQueueBlocked rule unchanged.
 function playerExitStorage(exit,actors,length=4.5,width=1.85,eta=0){
  if(!exit)return {blocked:false,moving:false,rear:Infinity,forecast:Infinity};
  const needed=5+length,segments=new Map(),cars=[];let current=exit,base=0;
  for(let i=0;i<16&&current&&base<needed+45;i++){
   const key=directedKey(current.r.id,current.dir);if(segments.has(key))break;
   segments.set(key,{...current,base});base+=current.r.len;current=followingContinuation(current.r,current.dir);
  }
  for(const o of actors){
   if(o.id==="player"||!Number.isFinite(o.x)||!Number.isFinite(o.y))continue;
   const seg=segments.get(directedKey(o.road,o.dir));if(!seg)continue;
   const {r,dir,base}=seg,p=projection(r,o.x,o.y),offset=defaultOffset(r,{kind:"car"});
   const L=Number.isFinite(o.length)?o.length:actorLength(o.n||o),W=Number.isFinite(o.width)?o.width:actorWidth(o.n||o);
   if(Math.abs(p.side*dir-offset)>=(width+W)/2+.25)continue;
   const along=base+(dir===1?p.t:r.len-p.t);if(along+L/2<0)continue;
   cars.push({rear:along-L/2,front:along+L/2,speed:Math.max(0,o.v||0)});
  }
  cars.sort((a,b)=>a.rear-b.rear);
  if(!cars.length)return {blocked:false,moving:false,rear:Infinity,forecast:Infinity};
  const horizon=clamp(eta,0,2.4);
  // Even a moving queue cannot be projected through a stopped car ahead.
  // Propagate space from the far end, not just a lead vehicle's speed.
  for(let i=cars.length-1;i>=0;i--){
   const a=cars[i],next=cars[i+1],travel=a.speed*horizon;
   const maxTravel=next?Math.max(0,next.future-a.front-1):Infinity;
   a.future=a.rear+Math.min(travel,maxTravel);
  }
  const lead=cars[0],rear=lead.rear,forecast=lead.future;
  const moving=lead.speed>.35&&(!cars[1]||cars[1].rear-lead.front>1.2||cars[1].speed>.35);
  return {blocked:forecast<needed-.08,moving,rear,forecast,needed};
 }
 function playerQueueAssess(g,old,cur,actors,dt){
  if(!old||!cur||old.propertyAccess||cur.propertyAccess||g.v<-.12){g.exitQueueState=null;return false;}
  const from=direct(old.r,old.dir),to=direct(cur.r,cur.dir),left=old.dir===1?old.r.len-old.u:old.u;
  let state=g.exitQueueState;
  // The state belongs to a genuine incoming approach, never the next junction
  // inferred from an overlapping outgoing centreline.
  if(state&&Math.hypot(g.x-nodes[state.node].x,g.y-nodes[state.node].y)>Math.max(45,playerLength(g)+18)){state=g.exitQueueState=null;}
  if(!state&&from.to.type&&from.to.type!=="roundabout"&&!old.r.feature.roundabout&&!old.r.station&&!old.r.ramp&&!old.r.motorway&&!old.r.expressway&&!Number.isInteger(old.r.feature.practicePad)&&left<=32&&left>2&&Math.abs(ang(g.a-from.a))<.55){
   state=g.exitQueueState={node:from.to.id,road:old.r.id,dir:old.dir,entered:false,charged:false,wait:0,seenMoving:false,entry:null};
  }
  if(!state)return false;
  const incoming=direct(roads[state.road],state.dir),node=incoming.to;
  const bodies=playerBodies(g),front=bodies[0],bumper=orientedPoint(front.x,front.y,front.a,front.length/2);
  const extent=Math.max(2,...node.edges.filter(r=>r!==incoming.r&&Math.abs(Math.sin(r.a-incoming.a))>.35).map(r=>r.width/2));
  const before=(node.x-bumper.x)*Math.cos(incoming.a)+(node.y-bumper.y)*Math.sin(incoming.a);
  const onExit=to.from===node&&to.r!==incoming.r&&Math.abs(ang(g.a-to.a))<.6;
  const confirmed=onExit&&(cur.dir===1?cur.u:cur.r.len-cur.u)>=.8;
  const assisted=g.turnAssist?.inRoad===incoming.r.id&&g.turnAssist.inDir===incoming.dir?direct(roads[g.turnAssist.outRoad],g.turnAssist.outDir):null;
  const exit=onExit?to:assisted||turnExit(incoming.r,incoming.dir,g.signal);
  if(!exit)return false;
  const storage=playerExitStorage(exit,actors,playerLength(g),vehicle(g.index).width,0);
  const exitKey=exit.r.id+":"+exit.dir;
  if(!state.entered&&(before<=extent||confirmed)){
   state.entered=true;state.entry={key:exitKey,blocked:storage.blocked,moving:storage.moving};
  }
  if(state.entered&&onExit){
   const last=bodies[bodies.length-1],rear=orientedPoint(last.x,last.y,last.a,-last.length/2);
   const outgoingClearance=(rear.x-node.x)*Math.cos(to.a)+(rear.y-node.y)*Math.sin(to.a);
   const exitExtent=Math.max(2,...node.edges.filter(r=>r!==to.r&&Math.abs(Math.sin(r.a-to.a))>.35).map(r=>r.width/2));
   if(outgoingClearance>exitExtent+.75){g.exitQueueState=null;return false;}
  }
  if(!state.entered||state.charged)return false;
  // If the driver selected another branch, only evaluate that actual branch.
  if(state.entry.key!==exitKey){state.entry={key:exitKey,blocked:storage.blocked,moving:storage.moving};state.wait=0;}
  if(storage.moving)state.seenMoving=true;
  const inside=Math.hypot(g.x-node.x,g.y-node.y)<extent+playerLength(g)*.5+3;
  const stationaryAtEntry=state.entry.blocked&&!state.entry.moving&&!state.seenMoving;
  if(inside&&storage.blocked&&!storage.moving&&Math.abs(g.v)<.3)state.wait+=dt;else state.wait=0;
  // A clean rolling passage behind a departing car never incurs this fault.
  // A genuinely blocked entry is scored on confirmed branch, or if the
  // vehicle actually comes to a sustained stop in the conflict area.
  if((confirmed&&stationaryAtEntry&&storage.blocked)||state.wait>=1.2){
   state.charged=true;fault(g,20,"Wjazd na skrzyżowanie bez miejsca do dalszej jazdy (art. 25 ust. 4 pkt 1 PoRD)","Poczekaj przed skrzyżowaniem, aż będzie miejsce na cały pojazd.");return true;
  }
  return false;
 }

 // If two NPCs have already entered and stopped, choose a clear straight
 // escape path instead of asking both to yield forever. Never grant against
 // the player, an actual moving cross-traffic vehicle, or a blocked footprint.
 function junctionEscapeOwner(node,actors,now){
  const inside=actors.map(o=>({o,ap:junctionApproach(o,node)})).filter(({ap})=>ap&&ap.d<4.5);
  if(inside.length<2||inside.some(({o})=>!o.n||o.n.turn||o.n.crashed||o.n.pass))return null;
  if(actors.some(o=>o.n?.turn?.node===node.id))return null;
  if(!inside.some((a,i)=>inside.slice(i+1).some(b=>Math.abs(Math.sin(a.ap.q.a-b.ap.q.a))>.35)))return null;
  const moving=inside.filter(({o})=>o.v>.35);
  if(moving.length>1)return null;
  const candidates=(moving.length?moving:inside).filter(({o,ap})=>{
   const out=plannedExit(o.n,ap.q,now);
   if(!out||Math.abs(ang(out.a-ap.q.a))>.12||exitQueueBlocked(out,actors,o.id,o.length,o.width,0,o.kind))return false;
   // Check the full oriented footprint along the short clearance path.
   const len=o.length||actorLength(o.n),width=o.width||actorWidth(o.n);
   return !actors.some(p=>{
    if(p.id===o.id)return false;
    if(Math.hypot(p.x-o.x,p.y-o.y)>28)return false;
    const pr=roads[p.road],pa=Number.isFinite(p.a)?p.a:pr?direct(pr,p.dir).a:null;
    if(pa===null)return true;
    const other={...p,a:pa,length:p.length||actorLength(p.n||p),width:p.width||actorWidth(p.n||p)};
    // A moving vehicle outside the conflict zone might reach the path.
    const apOther=junctionApproach(p,node);
    if(apOther&&apOther.d<Math.max(10,p.v*4+6)&&p.v>.45&&Math.abs(Math.sin(pa-ap.q.a))>.35)return true;
    for(let d=0;d<=14;d+=.75){const q=orientedPoint(o.x,o.y,ap.q.a,d,0);
     if(npcContact({...q,a:ap.q.a,length:len+.25,width:width+.20},other))return true;
    }
    return false;
   });
  });
  candidates.sort((a,b)=>Number(a.ap.kind!==null)-Number(b.ap.kind!==null)||String(a.o.id).localeCompare(String(b.o.id)));
  return candidates[0]?.o.id||null;
 }
 // Conflict windows below are simulation parameters. Check only a vehicle approaching
 // the same entrance, including a short continuation of its public road upstream.
 function entryConflict(q,left,speed,actors,id,exit,length,control){
  const node=q.to,arrival=Math.max(0,left-length/2)/Math.max(2.5,speed);
  for(const o of actors){
   if(o.id===id)continue;
   let road=roads[o.road];if(!road||!publicCarriageway(road))continue;
   if(control==="merge"){
    if(!fastRoad(road))continue;
    const side=projection(road,o.x,o.y).side*o.dir;
    if(Math.abs(side-road.width*.25)>((o.width||1.85)+2)/2+.35)continue;
   }else if(road.ramp)continue;
   if(o.n?.turn?.node===node.id)return true;
   if(![1,-1].includes(o.dir))continue;
   let route=direct(road,o.dir);
   const u=projection(road,o.x,o.y).u;
   let distance=o.dir===1?road.len-u:u;
   const half=(o.length||4.5)/2,look=Math.max(8,(o.v||0)*4+half);
   if(Math.hypot(o.x-node.x,o.y-node.y)>look+4)continue;
   while(route.to!==node&&distance<=look&&!route.to.type){
    const next=followingContinuation(route.r,route.dir);
    if(!next||!publicCarriageway(next.r))break;
    distance+=next.r.len;route=next;
   }
   if(route.to!==node||distance>look)continue;
   // A right turn can join the near lane while opposite traffic stays in its far lane.
   if(exit&&exit.r===route.r&&exit.dir!==route.dir&&ang(exit.a-q.a)>.35&&
      !o.signal&&!o.n?.pass&&exit.r.width>=7&&projection(road,o.x,o.y).side*o.dir>.3)continue;
   if(distance<=half+1)return true;
   if(o.v>.2&&Math.abs((distance-half)/o.v-arrival)<3.5)return true;
  }
  return false;
 }
 function junctionReason(r,dir,d,v,actors,id,exit=straightExit(r,dir),length=4.5,now=0,width=1.85){
  const q=direct(r,dir),node=q.to,kind=rule(r,dir),left=r.len-d;
  if(left>85||left<0)return null;
  const control=rampControl(r,node)||(node.propertyExit&&propertyRoad(r)&&node.type!=="light"?"entry":null);
  if(control&&(!exit||publicCarriageway(exit.r))){
   if(exitQueueBlocked(exit,actors,id,length,width,0))return "queue";
   return entryConflict(q,left,v,actors,id,exit,length,control)?control:null;
  }
  if(!node.type||r.station||r.ramp||r.motorway||r.expressway)return null;
  const others=actors.filter(o=>o.id!==id);
  if(node.type==="roundabout"){
   if(!r.feature.roundabout)return ringEntryReason(r,dir,d,v,others,id,length);
   return null; // ring traffic follows its lane leader along the arc.
  }
  // A vehicle traversing the junction has priority to clear the conflict area.
  if(others.some(o=>o.n?.turn?.node===node.id))return "occupied";
  // A student already leaving the node still occupies it until the rear clears.
  // Its road projection can switch to the outgoing segment before that happens.
  if(others.some(o=>o.kind==="player"&&!junctionApproach(o,node)&&
    Math.abs(Math.sin(o.a-q.a))>.35&&
    Math.hypot(o.x-node.x,o.y-node.y)<Math.max(8,(o.length||4.5)/2+r.width/2+1)))return "occupied";
  if(others.some(o=>o.n?.supportPass&&Math.hypot(o.x-node.x,o.y-node.y)<18))return "occupied";
  const own=actors.find(o=>o.id===id);
  const queueEta=Math.max(0,left-6)/Math.max(v,2.5);
  if(id==="player"?playerExitStorage(exit,others,length,width,queueEta).blocked:exitQueueBlocked(exit,others,id,length,width,queueEta,own?.kind||"car"))return "queue";
  if(opposingTurnConflict(r,dir,d,v,others,id,exit,now))return "oncoming";
  const eta=Math.max(0,left-6)/Math.max(v,2.5);
  for(const o of others){
   if(o.road===r.id)continue;
   const ap=junctionApproach(o,node);
   if(!ap)continue;
   if(node.propertyExit&&!propertyRoad(r)&&propertyRoad(ap.r)&&node.type!=="light"&&ap.d>(o.length||4.5)/2+1)continue;
   // Opposing straight movements in their own lanes can clear together.
   const otherExit=o.n?plannedExit(o.n,ap.q,now):turnExit(ap.r,ap.q.dir,o.signal||0);
   const ownLane=!own||projection(r,own.x,own.y).side*dir>.45;
   const oppositeStraight=Math.abs(ang(ap.q.a-q.a))>2.7&&exit&&otherExit&&Math.abs(ang(exit.a-q.a))<.30&&Math.abs(ang(otherExit.a-ap.q.a))<.30&&ownLane&&projection(ap.r,o.x,o.y).side*ap.q.dir>.45&&!own?.n?.pass&&!o.n?.pass;
   if(ap.d<4.5&&!oppositeStraight){
    if(!own?.n||left>=4.5||junctionEscapeOwner(node,actors,now)!==id)return "occupied";
    continue;
   }
   // A vehicle already inside can clear while the other approach is outside.
   if(own?.n&&left<4.5&&ap.d>=4.5)continue;
   // Yield to a ready NPC on the priority road, even before it accelerates.
   // A blocked exit is not a reason to hold all minor-road traffic.
   if(own?.n&&o.n&&(node.type==="stop"||node.type==="yield")&&kind!==null&&ap.kind===null&&ap.d<=10&&otherExit&&!exitQueueBlocked(otherExit,others,o.id,o.length||4.5,o.width||1.85,0,o.kind))return "priority";
   if(ap.v<.35||ap.d>Math.max(16,ap.v*3.5+6))continue;
   const otherEta=Math.max(0,ap.d-6)/Math.max(ap.v,1);
   if(otherEta>eta+3.2||eta>otherEta+4.0)continue;
   if(kind==="light"){
    if(light(node,now,ap.r)!=="green")continue;
    continue;
   }
   if(node.type==="roundabout"&&kind==="yield"&&ap.r.feature.roundabout)return "priority";
   if(node.type==="stop"||node.type==="yield"){
    if((kind==="stop"||kind==="yield")&&ap.kind===null)return "priority";
    if(kind!==ap.kind)continue;
   }
   // Canvas coordinates: an incoming heading from the right has a negative
   // cross product with our travel direction. Opposing traffic is not "right".
   const angle=ang(ap.q.a-q.a);
   if(angle<-.45&&angle>-2.7&&(kind==="equal"||kind===ap.kind&&["stop","yield"].includes(node.type)))return "right";

  }
  return null;
 }
 // Courtesy arbitration is a traffic-model mechanism, not a new right-of-way rule.
 // Only all-stopped NPCs on an equal junction participate. A moving approach,
 // occupied junction or blocked exit prevents a grant.
 function courtesyClaims(g,actors,now,dt){
  const claims=g.junctionClaims||(g.junctionClaims=Object.create(null));
  const byId=new Map(actors.map(o=>[o.id,o])),groups=new Map();
  for(const [key,claim] of Object.entries(claims)){
   const o=byId.get(claim.owner),node=nodes[Number(key)];
   if(!o||!o.n||!node){delete claims[key];continue;}
   const ap=junctionApproach(o,node),inside=!!(o.n.turn?.node===node.id),distance=Math.hypot(o.x-node.x,o.y-node.y);
   // Keep the grant through the actual crossing, including a curved connector.
   // A stalled owner still outside the conflict area can relinquish it.
   if(!inside&&!ap&&distance>12||ap&&ap.d>12||ap&&ap.d>=4.5&&o.v<.15&&now-claim.since>12)delete claims[key];
  }
  for(const o of actors){
   if(!o.n||o.n.turn)continue;
   const r=roads[o.road],q=direct(r,o.dir),ap=junctionApproach(o,q.to);
   if(!ap||q.to.type!=="equal"||ap.d<4.5||ap.d>9||o.v>.45){o.n.courtesyWait=0;continue;}
   o.n.courtesyWait=(o.n.courtesyWait||0)+dt;
   if(!groups.has(q.to.id))groups.set(q.to.id,[]);
   groups.get(q.to.id).push({...o,ap});
  }
  for(const [id,waiting] of groups){
   if(claims[id]||waiting.length<2)continue;
   const node=nodes[id],waitingIds=new Set(waiting.map(o=>o.id));
   if(actors.some(o=>{
    if(waitingIds.has(o.id))return false;
    if(o.n?.turn?.node===id)return true;
    const ap=junctionApproach(o,node);
    if(ap&&(ap.d<4.5||ap.d<Math.max(18,ap.v*4+6)&&ap.v>.45))return true;
    // Do not grant passage while a human-controlled vehicle is waiting at this junction.
    return o.id==="player"&&ap&&ap.d<12;
   }))continue;
   const ready=waiting.filter(o=>{
    const exit=plannedExit(o.n,o.ap.q,now);
    return exit&&!junctionReason(o.ap.r,o.dir,o.ap.r.len-o.ap.d,o.v,actors,o.id,exit,o.length||actorLength(o.n),now,o.width||actorWidth(o.n));
   });
   if(!ready.length)continue;
   // Preserve ordinary priority whenever there is a candidate without someone
   // waiting to its right. For a complete circular wait, model one driver's
   // courtesy with a stable oldest-waiting choice; the others remain stopped.
   const unopposed=ready.filter(o=>!waiting.some(p=>p.id!==o.id&&ang(p.ap.q.a-o.ap.q.a)<-.45&&ang(p.ap.q.a-o.ap.q.a)>-2.7));
   const pool=unopposed.length?unopposed:ready.length===waiting.length?ready:[];
   if(!pool.length)continue;
   pool.sort((a,b)=>b.n.courtesyWait-a.n.courtesyWait||(String(a.id)<String(b.id)?-1:1));
   claims[id]={owner:pool[0].id,since:now};
  }
  return claims;
 }
 function plannedExit(n,q,now){
  if(n.kind==="bus"){const route=busRoutes[n.route];if(route){const e=route.legs[(n.routeIndex+1)%route.legs.length];return direct(roads[e.road],e.dir);}}
  if(n.serviceType){const r=roads[n.serviceNext];return r&&(r.A===q.to||r.B===q.to)?direct(r,r.A===q.to?1:-1):null;}

  if(q.to.type==="roundabout"){
   const ring=ringNext(q.to);
   if(!q.r.feature.roundabout){n.ringEntry=q.r.id;n.ringSteps=0;return ring;}
   const exits=q.to.edges.flatMap(x=>x.feature.roundabout?[]:x.A===q.to?[direct(x,1)]:!x.oneway?[direct(x,-1)]:[])
    .filter(x=>!x.r.feature.closed&&!x.r.station&&!x.r.feature.parking&&x.to.edges.some(e=>e!==x.r));
   const exit=exits.find(x=>x.r.id!==n.ringEntry&&(n.ringSteps||0)>=3&&npcModelAllowed(n,x.r,x.dir));
   return exit||ring||exits.find(x=>npcModelAllowed(n,x.r,x.dir))||null;
  }
  if(n.kind==="garbage"){const route=housingRoutes[n.route],leg=route?.legs[(n.routeIndex+1)%route.legs.length];if(leg)return direct(roads[leg.road],leg.dir);}
  const cached=q.to.edges.find(r=>r.id===n.nextRoad);
  if(cached&&!(n.kind==="cycle"&&trackRoads.has(cached.id))){const d=cached.A===q.to?1:-1;if((d===1||!cached.oneway)&&npcModelAllowed(n,cached,d))return direct(cached,d);}
  const opts=q.to.edges.flatMap(x=>x===q.r?[]:x.A===q.to?[direct(x,1)]:!x.oneway?[direct(x,-1)]:[])
   .filter(x=>!x.r.station&&!x.r.feature.closed&&!x.r.feature.parking&&npcModelAllowed(n,x.r,x.dir)&&(n.kind!=="cycle"||!x.r.motorway&&!x.r.expressway&&!x.r.ramp&&!trackRoads.has(x.r.id)))
   .sort((a,b)=>Math.abs(ang(a.a-q.a))-Math.abs(ang(b.a-q.a)));
  const next=opts.length?opts[(q.r.id+Math.floor(now/17))%7===0&&opts.length>1?1:0]:null;
  n.nextRoad=next?.r.id??null;return next;
 }
 function passZone(r,dir,d){
  if(markingAhead(r,dir,d)===0)return false;
  if(r.station||r.ramp||r.feature.roundabout||r.feature.bridge||r.feature.underpass||r.feature.narrow||r.feature.school||r.feature.works||r.feature.parking||workZones.some(z=>z.r===r))return false;
  if(r.oneway&&!(r.motorway||r.expressway))return false;
  if(!r.motorway&&!r.expressway){
   if(d<25||r.len-d<35)return false;
   const p=lane(r,dir,d,0);if(nearby(p,38).some(c=>c.r===r&&((dir===1?c.d:r.len-c.d)-d)>-8&&((dir===1?c.d:r.len-c.d)-d)<35))return false;
   if(crossingsOnRoad(r).some(c=>Math.abs((dir===1?c.u:r.len-c.u)-d)<35))return false;
  }return true;
 }
 function clearLeft(r,dir,p,actors,exclude,range=90){
  const offset=-r.width*.25;
  return !actors.some(o=>o.id!==exclude&&o.road===r.id&&(()=>{
   const rel=relative(r,dir,p,o),side=projection(r,o.x,o.y).side*dir;
   return o.dir!==dir?rel.ahead>-15&&rel.ahead<range:side<-.45&&rel.ahead>-15&&rel.ahead<Math.max(25,range*.35);
  })());
 }
 // Art. 24(1): do not initiate a pass if the leader indicates a manoeuvre
 // or a following vehicle is already overtaking. Distances below are model
 // parameters, not statutory thresholds.
 function passStartBlocked(r,dir,p,actors,id,v,candidate){
  if(!candidate)return null;
  const indication=o=>o.signal??(o.n?.signal||o.n?.junctionSignal||0);
  if(indication(candidate))return "ahead-signal";
  for(const o of actors){
   if(o.id===id||o.id===candidate.id||o.road!==r.id||o.dir!==dir)continue;
   const rel=relative(r,dir,p,o),side=projection(r,o.x,o.y).side*dir;
   const closing=Math.max(0,(o.v||0)-v);
   if(rel.ahead>3||rel.ahead< -Math.max(35,15+closing*4))continue;
   const passing=(o.passTarget??o.n?.pass?.id)===id&&!(o.passReturning??o.n?.pass?.returning);
   if(passing||side<-.45||indication(o)===-1)return "rear-pass";
  }
  return null;
 }
 // Follow only an unambiguous continuation of the same two-way road.
 // Distances along its centreline also capture traffic approaching around bends.
 function passCorridor(r,dir,p){
  const u=projection(r,p.x,p.y).u,remaining=dir===1?r.len-u:u;
  const legs=new Map([[r.id,{r,dir,base:remaining-r.len}]]);
  let q=direct(r,dir),distance=remaining,bend=false;
  while(distance<650&&legs.size<5&&q.to.edges.length===2&&!q.to.type){
   const next=q.to.edges.find(e=>e!==q.r);
   if(!next||legs.has(next.id)||next.oneway||next.name!==r.name||next.station||next.ramp||next.feature.closed||next.feature.roundabout)break;
   const nd=next.A===q.to?1:-1,exit=direct(next,nd),angle=Math.abs(ang(exit.a-q.a));
   if(angle>.65)break;
   if(legs.size===1&&angle>.10)bend=true;
   legs.set(next.id,{r:next,dir:nd,base:distance});distance+=next.len;q=exit;
  }
  return {legs,remaining,bend};
 }
 function opposingDistance(c,o){
  const leg=c.legs.get(o.road);
  if(!leg||o.dir!==-leg.dir)return null;
  const proj=projection(leg.r,o.x,o.y);
  return {ahead:leg.base+(leg.dir===1?proj.u:leg.r.len-proj.u),side:proj.side*leg.dir};
 }
 // Art. 24(1)(1): estimate whether the entire manoeuvre fits before the
 // next graph vertex (conservative visibility on this piecewise-linear map).
 // Speeds in m/s, distances in m; margins are training parameters, not law.
 function passSpace(r,dir,p,actors,id,v,candidate,length=4.5){
  if(!candidate||r.oneway||r.motorway||r.expressway)return null;
  const gain=v-Math.max(0,candidate.v||0);
  if(gain<2)return "speed";
  const lead=relative(r,dir,p,candidate).ahead;
  const clearance=Math.max(0,lead)+(length+(candidate.length||actorLength(candidate.n||candidate)))/2+10;
  const duration=Math.max(4,clearance/gain+2.5);
  const u=projection(r,p.x,p.y).u,d=dir===1?u:r.len-u;
  if(markingAhead(r,dir,d)<=v*duration+15)return "marking";
  const corridor=passCorridor(r,dir,p),remaining=corridor.remaining;
  // Keep a larger training margin before a bend, not a statutory distance.
  if(remaining<v*duration+(corridor.bend?65:35))return "sight";
  for(const o of actors){
   if(o.id===id)continue;
   const rel=opposingDistance(corridor,o);if(!rel)continue;
   const ahead=rel.ahead;
   if(ahead>=-5&&ahead<(v+Math.max(0,o.v||0))*duration+15+(length+(o.length||actorLength(o.n||o)))/2)return "approach";
  }
  return null;
 }
 // A pass already under way may become unsafe when a new actor appears.
 // Closing speed and lane-change time are model parameters, not legal limits.
 function passThreat(r,dir,p,actors,id,v,length=4.5){
  if(r.oneway||r.motorway||r.expressway)return null;
  const side=projection(r,p.x,p.y).side*dir;
  const laneTime=Math.max(4.5,Math.max(0,r.width*.25-side)/1.65+1.5);
  let threat=null;const corridor=passCorridor(r,dir,p);
  for(const o of actors){
   if(o.id===id)continue;
   const rel=opposingDistance(corridor,o);if(!rel||rel.side>.45)continue;
   const ahead=rel.ahead,half=(length+(o.length||actorLength(o.n||o)))/2;
   if(ahead< -half)continue;
   const gap=Math.max(0,ahead-half),closing=Math.max(0,v)+Math.max(0,o.v||0);
   if(gap>12+closing*laneTime)continue;
   if(!threat||gap<threat.gap)threat={id:o.id,gap,time:closing>0?gap/closing:Infinity};
  }
  return threat;
 }
 // Check the destination lane before moving laterally: bumper clearance and
 // predicted closing distance during the merge, in metres and seconds.
 function returnLaneClear(r,dir,p,actors,id,v,length=4.5){
  const normal=r.width*.25;
  return !actors.some(o=>{
   if(o.id===id||!Number.isFinite(o.v))return false;
   // Vehicles straddling a map segment boundary still occupy the same lane.
   if(o.road===r.id){if(o.dir!==dir)return false;}
   else{
    const adjacent=roads[o.road];
    if(!adjacent||!o.dir||!(adjacent.A===r.A||adjacent.B===r.A||adjacent.A===r.B||adjacent.B===r.B)||
     Math.cos(direct(adjacent,o.dir).a-direct(r,dir).a)<.9)return false;
   }
   const side=projection(r,o.x,o.y).side*dir;
   if(Math.abs(side-normal)>2.1)return false;
   const rel=relative(r,dir,p,o),gap=Math.abs(rel.ahead)-(length+(o.length||actorLength(o.n||o)))/2;
   const front=rel.ahead>=0,closing=front?Math.max(0,v-o.v):Math.max(0,o.v-v);
   return gap<2.2+Math.max(0,front?v:o.v)*.8+closing*2.5;
  });
 }
 function busAt(route,t,which=0){let d=mod((t+route.phase)*8+which*route.total*.5,route.total),i=0;while(i<route.legs.length-1&&d>=roads[route.legs[i].road].len){d-=roads[route.legs[i].road].len;i++;}
  const leg=route.legs[i],r=roads[leg.road],stop=leg.stop!==undefined?busStops[leg.stop]:null;
  // A newly materialized local bus must be on the correct side of its stop's
  // service cycle. Otherwise it appears in the bay offset for the entire
  // downstream road and jumps sideways (up to 4 m) on the first physics tick.
  const served=!!stop&&d>stop.d;
  const n={id:"bus-"+route.id+"-"+which,kind:"bus",model:route.id%2?"autosan":"jelcz043",route:route.id,routeIndex:i,road:leg.road,dir:leg.dir,d,v:Math.min(6,(R.speedLimit(r.tag,vehicle(def))||50)/3.6),wait:0,dwell:0,served,signal:0,color:which?"#e5b64c":"#3c9aa0",line:route.name};
  if(stop){
   const pose=busBayPose(n,r),distance=d-stop.d;
   n.lateral=pose.lateral;
   if(served&&distance<pose.span){n.v=Math.min(n.v,Math.sqrt(2*.95*distance));n.signal=pose.lateral-defaultOffset(r,n)>.15?-1:0;}
   else if(!served&&distance>=-pose.span){n.v=Math.min(n.v,Math.sqrt(Math.max(0,4*(-distance-.15))));n.signal=distance<-1?1:0;}
  }
  return n;
 }
 function syncBuses(g){
  for(const route of busRoutes){if(g.x<route.left-900||g.x>route.right+900||g.y<route.top-900||g.y>route.bottom+900)continue;
   if(g.traffic.filter(n=>n.kind==="bus").length>=6)break;
   const id="bus-"+route.id+"-0";if(streetInUse(g,id)||recoveryControls(g,id)||g.traffic.some(n=>n.id===id))continue;
   const n=busAt(route,g.worldT);const p=npcPoint(n);if(Math.hypot(p.x-g.x,p.y-g.y)>22&&Math.hypot(p.x-g.x,p.y-g.y)<450&&!avatarOccupies(g,p,npcHeading(n),actorLength(n),actorWidth(n))&&!g.traffic.some(o=>Math.hypot(npcPoint(o).x-p.x,npcPoint(o).y-p.y)<14))g.traffic.push(n);
  }
 }
 // Timed training encounters, not a claim about actual emergency frequency.
 function maybeEmergency(g){
  if(g.done||g.t<(g.emergencyNext??600)||g.traffic.some(n=>n.kind==="emergency"))return null;
  const l=locate(g.x,g.y,g.a),r=l?.r,d=l?(l.dir===1?l.u:r.len-l.u):0;
  if(!r||r.width<7.5||r.station||r.ramp||r.feature.roundabout||r.feature.closed||r.feature.narrow||r.feature.bridge||r.feature.underpass||r.oneway&&l.dir!==1||d<55||r.len-d<25){g.emergencyNext=g.t+8;return null;}
  const seq=Math.max(0,Math.floor(g.emergencySeq||0)),service=seq%3,info=rescueServices[service];
  const n={id:"rescue-"+seq,kind:"emergency",service,color:info.color,road:r.id,dir:l.dir,d:Math.max(8,d-110),v:Math.min(16,Math.max(8,Math.abs(g.v)*.65+5)),wait:0,signal:0,lateral:r.width*.25};
  const p=npcPoint(n);
  if(Math.hypot(p.x-g.x,p.y-g.y)<42||avatarOccupies(g,p,npcHeading(n),actorLength(n),actorWidth(n))||g.traffic.some(o=>{const q=npcPoint(o);return Math.hypot(p.x-q.x,p.y-q.y)<Math.max(16,(actorLength(n)+actorLength(o))/2+8);})){g.emergencyNext=g.t+8;return null;}
  g.emergencySeq=seq+1;g.emergencyNext=g.t+600;g.traffic.push(n);return n;
 }
 function emergencyApproach(g,l=locate(g.x,g.y,g.a)){
  if(!l)return null;let best=null;
  for(const n of g.traffic){
   if(n.kind!=="emergency"||n.crashed||recoveryControls(g,n.id)||n.road!==l.r.id||n.turn)continue;
   const p=npcPoint(n),rel=relative(l.r,l.dir,g,p),same=n.dir===l.dir;
   const gap=same?-rel.ahead:rel.ahead;if(gap< -actorLength(n)-3||gap>155)continue;
   if(!best||Math.max(0,gap)<best.gap)best={actor:n,gap:Math.max(0,gap),same,label:rescueInfo(n).label,highway:l.r.motorway||l.r.expressway,side:l.side*l.dir};
  }return best;
 }
 // Art. 9: make space and stop when necessary, without forcing traffic off the road.
 function rescueYield(r,n,p,actors){
  const rescue=actors.find(o=>o.kind==="emergency"&&!o.crashed&&!o.n?.crashed&&o.road===r.id&&o.id!==n.id&&(()=>{const rel=relative(r,n.dir,p,o);return o.dir===n.dir?rel.ahead<4&&rel.ahead> -145:rel.ahead> -4&&rel.ahead<145;})());
  if(!rescue)return null;
  const gap=Math.abs(relative(r,n.dir,p,rescue).ahead),edge=Math.max(0,r.width/2-actorWidth(n)/2-.18);
  const desired=(r.motorway||r.expressway)&&n.lateral<0?-edge:edge;
  const occupied=actors.some(o=>o.id!==n.id&&o.id!==rescue.id&&o.road===r.id&&Math.abs(relative(r,n.dir,p,o).ahead)<(actorLength(n)+(o.length||4.5))/2+3&&Math.abs(projection(r,o.x,o.y).side*n.dir-desired)<(actorWidth(n)+actorWidth(o.n||o))/2+.35);
  return {desired:occupied?n.lateral:desired,target:gap<40?0:Math.min(5,Math.max(0,(gap-35)/12))};
 }
 function rescueCorridor(r,n,p,actors,left){
  if(r.width<7.5||left<22||r.ramp||r.feature.roundabout)return false;
  const gap=o=>relative(r,n.dir,p,o).ahead;
  const lead=actors.some(o=>o.id!==n.id&&o.road===r.id&&o.dir===n.dir&&gap(o)>-7&&gap(o)<95&&o.v<n.v+2);
  if(!lead&&Math.abs(n.lateral)>.2)return false;
  return !actors.some(o=>o.id!==n.id&&o.road===r.id&&gap(o)>-9&&gap(o)<Math.max(30,(n.v+Math.max(0,o.v||0))*2.6)&&Math.abs(projection(r,o.x,o.y).side*n.dir)<(actorWidth(n)+actorWidth(o.n||o))/2+.4);
 }
 // Local clock demand; 15-minute shoulders avoid abrupt traffic changes.
 function rushDemand(date){
  const m=date.getHours()*60+date.getMinutes()+date.getSeconds()/60;
  const pulse=(start,end)=>clamp(Math.min((m-start+15)/15,(end+15-m)/15),0,1);
  const weekday=date.getDay()>0&&date.getDay()<6;
  return Math.max(pulse(420,480),pulse(900,960))*(weekday?1:.35);
 }
 function trafficSpawnBand(radius){
  const r=Math.max(245,Math.min(1200,Number(radius)||245));
  return {min:r-30,max:r-5};
 }
 function trafficCapacity(now,r){
  // Unit tests and standalone simulations can use a relative world clock.
  const demand=Number.isFinite(now)&&now>=946684800?rushDemand(new Date(now*1000)):0;
  const extra=r?.urban?16:r?.feature?.bypass||r?.ramp?10:r?.motorway||r?.expressway?6:0;
  return 12+Math.round(extra*demand);
 }
 // Oriented vehicle footprints. Broad phase uses a conservative bounding circle;
 // four separating axes distinguish adjacent lanes and angled junction traffic.
 function npcContact(a,b){
  if(a.bodies)return a.bodies.some(p=>npcContact(p,b));if(b.bodies)return b.bodies.some(p=>npcContact(a,p));
  const dx=b.x-a.x,dy=b.y-a.y,al=a.length/2,aw=a.width/2,bl=b.length/2,bw=b.width/2;
  if(dx*dx+dy*dy>(Math.hypot(al,aw)+Math.hypot(bl,bw))**2)return false;
  const ax=Math.cos(a.a),ay=Math.sin(a.a),bx=Math.cos(b.a),by=Math.sin(b.a);
  const c=Math.abs(ax*bx+ay*by),s=Math.abs(ax*by-ay*bx),eps=.03;
  return Math.abs(dx*ax+dy*ay)<al+bl*c+bw*s-eps&&Math.abs(-dx*ay+dy*ax)<aw+bl*s+bw*c-eps&&
   Math.abs(dx*bx+dy*by)<bl+al*c+aw*s-eps&&Math.abs(-dx*by+dy*bx)<bw+al*s+aw*c-eps;
 }
 // Reconstruct the first physical contact, rather than freezing both
 // vehicles at the end of a tick that has already penetrated the other body.
 function contactBoundary(pa,pb,a,b,first=1){
  const sample=(p,q,t)=>{
   const body={...contactPoseAt(p,q,t),length:q.length+.06,width:q.width+.06};
   if(q.bodies&&p.bodies)body.bodies=q.bodies.map((b,i)=>sample(p.bodies[i],b,t));
   return body;
  };
  let lo=0,hi=first;
  for(let i=0;i<12;i++){
   const mid=(lo+hi)*.5;
   if(npcContact(sample(pa,a,mid),sample(pb,b,mid)))hi=mid;else lo=mid;
  }
  for(const [p,q] of [[pa,a],[pb,b]]){
   const {x,y,a:angle,bodies}=sample(p,q,lo);
   q.n.contactPose={x,y,a:angle};q.x=x;q.y=y;q.a=angle;
   if(bodies&&q.n.trailerState){
    q.n.trailerState={...q.n.trailerState,angle:bodies[1].a,pose:{x,y,a:angle}};
    q.bodies=trafficBody(q.n,q,angle).bodies;
   }
  }
 }
 function sameLaneBody(n){
  return !n.turn&&!n.parkingTrip&&!n.supportPass&&!n.crashed&&!n.serviceType&&
   (n.kind==="car"||n.kind==="pirate")&&n.learner===undefined&&!roads[n.road]?.ring;
 }
 function separateQueue(a,b,actors){
  const n=a.n;
  if(n.road!==b.n.road||n.dir!==b.n.dir||!sameLaneBody(n)||!sameLaneBody(b.n))return false;
  // Resolve a whole queue together. Moving just the second car back can
  // push its rear through the third, especially after restoring a save.
  const r=roads[n.road],laneCars=actors.filter(o=>sameLaneBody(o.n)&&o.n.road===n.road&&o.n.dir===n.dir&&
   Math.abs((o.n.lateral??defaultOffset(r,o.n))-(n.lateral??defaultOffset(r,n)))<.9).sort((p,q)=>q.n.d-p.n.d);
  if(!laneCars.includes(b))return false;
  const gap=i=>(laneCars[i-1].length+laneCars[i].length)*.5+.24;
  const positions=laneCars.map(o=>o.n.d);
  for(let i=1;i<positions.length;i++)positions[i]=Math.min(positions[i],positions[i-1]-gap(i));
  if(positions[positions.length-1]<0){
   positions[positions.length-1]=0;
   for(let i=positions.length-1;i>0;i--)positions[i-1]=Math.max(positions[i-1],positions[i]+gap(i));
  }
  if(positions[0]>r.len)return false;
  for(let i=0;i<positions.length;i++){
   const o=laneCars[i];if(positions[i]===o.n.d)continue;
   o.n.d=positions[i];o.n.v=0;o.n.braking=true;
   Object.assign(o,npcPoint(o.n),{v:0});
  }
  return true;
 }
 // Physical scenery used by traffic, including cars in private bays, daily
 // activities and objects off the lane graph. Cache only immutable geometry
 // by 32 m tiles. A towed or sold vehicle can vacate its bay on the next tick.
 const trafficTiles=new Map();
 function trafficScenery(g){
  const current=new Map(),wreck=g.accident?.wreck;
  const changes=[...(g.streetParked||[]),...(streetParking?.(g)||[])];
  if(wreck?.parked&&wreck.damage?.motion&&parkedById.has(wreck.id)&&!g.removedParked?.includes(wreck.id))changes.push(wreck);
  const local=changes.filter(p=>!recoveryControls(g,p.id)).map(p=>trafficBody(p,p,p.a));
  local.push(...streetSolids(g,90));
  // A crossing can be inferred from the road graph, but someone stepping
  // from a drive or walking round a van can also be in a vehicle's path.
  const crowd=pedestrianTrafficState.get(g);
  if(crowd&&Math.abs(crowd.at-(g.worldT??g.t))<.3){
   for(const group of [crowd.fixed,crowd.people.values()])for(const p of group){
    if(p.inCar||p.playerAvatar||p.z>.46||casualtyUnavailable(g,p.id))continue;
    const size=2*humanRadius(p);
    local.push({x:p.x,y:p.y,a:0,length:size,width:size,walker:p.id});
   }
  }
  return p=>{
   const i=Math.floor(p.x/32),j=Math.floor(p.y/32),key=i+":"+j;
   if(current.has(key))return current.get(key);
   const x=i*32+16,y=j*32+16,reach=64;
   const near=b=>Math.abs(b.x-x)<=reach+b.length/2&&Math.abs(b.y-y)<=reach+b.width/2;
   let tile=trafficTiles.get(key);
   if(!tile){
    const walls=[],cars=[];
    for(const b of around(homeBuildingCells,x,y,reach)){
     if(b.height<.3||!(b.w>0&&b.h>0))continue;
     const body={x:b.x+b.w/2,y:b.y+b.h/2,a:0,length:b.w,width:b.h};
     if(near(body))walls.push(body);
    }
    for(const item of around(parkedCells,x,y,reach+6)){
     const body=trafficBody(item,item,item.a);if(near(body))cars.push({item,body});
    }
    if(trafficTiles.size>=192)trafficTiles.delete(trafficTiles.keys().next().value);
    trafficTiles.set(key,tile={walls,cars});
   }
   const out=tile.walls.slice();
   for(const {item,body} of tile.cars){
    if(g.removedParked?.includes(item.id)||recoveryControls(g,item.id)||(item.id===wreck?.id&&wreck.damage?.motion))continue;
    const replacement=g.parkedOverrides?.[item.id];
    out.push(replacement?trafficBody({...item,...replacement},item,item.a):body);
   }
   for(const b of local)if(Math.abs(b.x-x)<=reach+b.length+b.width&&Math.abs(b.y-y)<=reach+b.length+b.width)out.push(b);
   current.set(key,out);return out;
  };
 }
 // Time of first contact between two moving articulated footprints. Check
 // the space between samples even when both final positions are clear.
 function trafficSweep(a0,a,b0,b){
  const margin=(a.length+a.width+b.length+b.width)*.5+(a.bodies||b.bodies?10:0);
  const x=a0.x-b0.x,y=a0.y-b0.y;
  if(x>margin&&a.x-b.x>margin||x< -margin&&a.x-b.x< -margin||
     y>margin&&a.y-b.y>margin||y< -margin&&a.y-b.y< -margin)return null;
  if(a.bodies||b.bodies){
   let first=null;
   for(const [i,p] of (a.bodies||[a]).entries())for(const [j,q] of (b.bodies||[b]).entries()){
    const t=trafficSweep(a0.bodies?.[i]||a0,p,b0.bodies?.[j]||b0,q);
    if(t!=null&&(first==null||t<first))first=t;
   }
   return first;
  }
  return personSweep(a0,a,b0,b);
 }
 // A restored pose or a third vehicle in a crash can start a tick with a
 // compressed bumper. Only release that contact on the original side.
 // Testing the final overlap alone would let a fast vehicle cross a wall.
 function closingContact(p,q,w,z=w){
  if(p.bodies||w.bodies){
   for(const [i,a] of (p.bodies||[p]).entries())for(const [j,b] of (w.bodies||[w]).entries())
    if(closingContact(a,q.bodies?.[i]||q,b,z.bodies?.[j]||z))return true;
   return false;
  }
  if(!npcContact(p,w))return trafficSweep(p,q,w,z)!=null;
  let best=-Infinity,next=-Infinity;
  function axis(x,y){
   const d=(w.x-p.x)*x+(w.y-p.y)*y;
   const gap=Math.abs(d)-impactSpan(p,x,y)-impactSpan(w,x,y);
   if(gap<best-1e-7)return;
   const e=(z.x-q.x)*x+(z.y-q.y)*y;
   const change=(d<0?-e:e)-impactSpan(q,x,y)-impactSpan(z,x,y)-gap;
   next=gap>best+1e-7?change:Math.max(change,next);best=Math.max(best,gap);
  }
  for(const o of [p,w]){
   const c=Math.cos(o.a),s=Math.sin(o.a);axis(c,s);axis(-s,c);
  }
  return next< -1e-7;
 }
 function motionBlocked(p,q,wall){
  const reach=(p.length+p.width+wall.length+wall.width)*.5+(p.bodies||wall.bodies?10:0);
  if(Math.abs(p.x-wall.x)<=reach&&Math.abs(p.y-wall.y)<=reach&&npcContact(p,wall))return closingContact(p,q,wall);
  return trafficSweep(p,q,wall,wall)!=null;
 }
 function sceneryBlocked(p,q,fixtures){
  for(const wall of fixtures)if(motionBlocked(p,q,wall))return true;
  return false;
 }
 // Restoring only the distance on the current road cannot undo a transition
 // across a junction or a side step. Preserve the actual pre-move path.
 function trafficCheckpoint(n){
  return {road:n.road,dir:n.dir,d:n.d,lateral:n.lateral,routeIndex:n.routeIndex,nextRoad:n.nextRoad,
   turn:n.turn&&{...n.turn},parkingTrip:n.parkingTrip&&{...n.parkingTrip},supportPass:n.supportPass&&{...n.supportPass},
   hornResponse:n.hornResponse&&{...n.hornResponse,shift:n.hornResponse.shift&&{...n.hornResponse.shift}},
   trailerState:n.trailerState,ringSteps:n.ringSteps,served:n.served};
 }
 function yieldInPlace(previous,body){
  const n=body.n;if(!previous.checkpoint||n.crashed)return;
  Object.assign(n,previous.checkpoint,{v:0,braking:true});
  Object.assign(body,trafficBody(n,npcPoint(n),npcHeading(n)),{v:0});
 }
 function npcCollisionStep(g,before,scenery=trafficScenery(g),fixed=[]){
  const previous=new Map(before.filter(o=>o.n).map(o=>[o.id,o]));
  const after=g.traffic.map(n=>({...trafficBody(n,npcPoint(n),npcHeading(n)),id:n.id,n,v:n.v}));
  // The lane speed controller cannot see the swept tail on a turn, a
  // parking manoeuvre, or a lane change. Reject a clipped move as a whole.
  for(const body of after){
   const prior=previous.get(body.id);
   if(!prior?.checkpoint||body.n.parkingFinished||body.x===prior.x&&body.y===prior.y&&body.a===prior.a)continue;
   if(sceneryBlocked(prior,body,scenery(prior))||sceneryBlocked(prior,body,fixed))yieldInPlace(prior,body);
  }
  for(let i=0;i<after.length;i++)for(let j=i+1;j<after.length;j++){
   const a=after[i],b=after[j];if(a.n.crashed&&b.n.crashed)continue;
   const pa=previous.get(a.id),pb=previous.get(b.id);if(!pa||!pb)continue;
   const first=trafficSweep(pa,a,pb,b);
   if(first==null&&(Math.abs(pa.x-pb.x)>32||Math.abs(pa.y-pb.y)>32||!npcContact(pa,pb)))continue;
   const slow=Math.max(pa.v,pb.v,a.v,b.v)<.7,existing=npcContact(pa,pb);
   if(slow||existing){
    if(separateQueue(a,b,after)||existing&&!closingContact(pa,a,pb,b))continue;
    // A slow manoeuvre must yield without inventing a crash.
    yieldInPlace(pa,a);yieldInPlace(pb,b);continue;
   }
   contactBoundary(pa,pb,a,b,first);
   const impact=impactRecord({...a,v:pa.v,massKg:impactMass(a.n)},{...b,v:pb.v,massKg:impactMass(b.n)});
   const bothFree=!a.n.crashed&&!b.n.crashed;
   for(const o of [a,b]){const other=o===a?b:a,kind=twoWheelKind(o.n),training=o.n.learner!==undefined?vehicle(o.n.trainingIndex):null;applyImpact(o.n,o===a?impact.a:impact.b,{...o,vx:impact.vx,vy:impact.vy},g.worldT);
    if(kind&&!o.n.riderFall)o.n.riderFall=makeTwoWheelFall({...o.n,x:o.x,y:o.y,a:o.a,kind,model:o.n.model||training?.model,height:training?.height,length:o.length,width:o.width,impactSpeed:impact.normal},[other],g.worldT);
    o.n.crashed=true;o.n.crashAt??=g.worldT;o.n.v=0;o.n.braking=true;o.n.signal=0;o.n.junctionSignal=0;o.n.pass=null;}
   if(bothFree){
    const ends=impactTravel(g,{...a,v:pa.v,actor:a.n},{...b,v:pb.v,actor:b.n},impact);
    if(ends)for(const [o,p] of [[a,ends[0]],[b,ends[1]]]){
     Object.assign(o,p);o.n.contactPose=p;
     if(o.bodies)o.bodies=trafficBody(o.n,p,p.a).bodies;
    }
   }
  }
 }
 function npcCrashAhead(g){
  const f=Math.cos(g.a),s=Math.sin(g.a);let gap=Infinity;
  for(const n of g.traffic){if(!n.crashed)continue;const p=npcPoint(n),dx=p.x-g.x,dy=p.y-g.y,along=dx*f+dy*s,side=-dx*s+dy*f;
   if(along>0&&along<100&&Math.abs(side)<8)gap=Math.min(gap,Math.max(0,along-actorLength(n)/2-playerLength(g)/2));
  }
  return Number.isFinite(gap)?gap:null;
 }
 const columnSurvey=surveyed.find(r=>{const source=regionalSplits.get(r.id)?.old||r;return source.name==="Droga Regionalna 1"&&!source.urban&&source.len>12000;});
 const columnRoute=(regionalSplits.get(columnSurvey.id)?.pieces||[{r:columnSurvey}]).map(p=>p.r);
 const columnRoad=columnRoute[0];
 function columnPosition(distance){
  for(const r of columnRoute){if(distance<=r.len)return {road:r.id,d:distance};distance-=r.len;}
  return {road:columnRoute.at(-1).id,d:columnRoute.at(-1).len};
 }
 const cycleColumn={road:columnRoad.id,dir:1,count:12,spacing:12,speed:5,start:190,duration:1800};
 function cycleColumnAt(now){
  if(!Number.isFinite(now)||now<946684800)return [];
  const date=new Date(now*1000),start=new Date(date.getFullYear(),date.getMonth(),date.getDate(),14,0,0).getTime()/1000,elapsed=now-start;
  if(elapsed<0||elapsed>=cycleColumn.duration)return [];
  const day=date.getFullYear()+"-"+(date.getMonth()+1)+"-"+date.getDate(),head=cycleColumn.start+elapsed*cycleColumn.speed;
  return Array.from({length:cycleColumn.count},(_,i)=>({id:"cycle-column-"+day+"-"+i,kind:"cycle",column:day,columnIndex:i,...columnPosition(head-i*cycleColumn.spacing),dir:1,v:cycleColumn.speed,wait:0,signal:0,color:["#e6b83e","#386d9f","#c34b47","#51a07a","#b6b9c2","#795a9d"][i%6]}));
 }
 function syncCycleColumn(g){
  const nominal=cycleColumnAt(g.worldT??g.t);if(!nominal.length)return;
  const ref=g.traffic.find(n=>n.column===nominal[0].column&&n.dir===1&&nominal.some(z=>z.road===n.road)),occupied=g.traffic.map(n=>npcPoint(n));
  for(const n of nominal){
   if(casualtyUnavailable(g,n.id)||g.traffic.some(a=>a.id===n.id))continue;
   if(ref&&ref.road===n.road)n.d=ref.d+(ref.columnIndex-n.columnIndex)*cycleColumn.spacing;
   if(n.d<9||n.d>roads[n.road].len-9)continue;
   const p=npcPoint(n),distance=Math.hypot(p.x-g.x,p.y-g.y);
   if(distance<26||distance>225||occupied.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<7))continue;
   g.traffic.push(n);occupied.push(p);
  }
 }
 // Wreck custody transfers to a persistent recovery scene; removal from the
 // traffic array is never a removal from the visible world.
 function clearNpcIncidents(g,now){
  if(g.npcRecovery?.length)scheduleWorkshop(g);
  g.npcRecovery=(g.npcRecovery||[]).filter(scene=>{
   if(scene.medical){
    if(!scene.victim)return false;
    const time=Math.max(0,now-scene.at),T=ambulanceTiming;
    const arrival=Math.min(time,T.ready),elapsed=Math.max(0,time-T.ready);
    if(scene.elapsed<T.end)guardAmbulance({...g,accident:scene},arrival,elapsed);
    scene.arrivalElapsed=arrival;scene.elapsed=elapsed;
    if(!scene.victim.collected&&elapsed>=T.loaded){
     scene.victim.collected=true;rememberMedicalRemoval(g,scene.id,now);
    }
    // Keep the detached machine in view after handover.
    if(elapsed>=T.end)scene.delivered=true;
    return !scene.delivered||Math.hypot(g.x-scene.x,g.y-scene.y)<115&&elapsed<115;
   }
   if(!scene.staged)recoveryTick(g,scene,Math.max(0,Math.min(.25,now-(scene.lastAt??now))));
   scene.lastAt=now;return !scene.finished;
  });
  g.traffic=g.traffic.filter(n=>{
   if(!n.crashed||g.accident?.wreck?.id===n.id||g.accident?.victim?.id===n.id)return true;
   if(!Number.isFinite(n.crashAt)||n.crashAt>now)n.crashAt=now;
   if(now-n.crashAt<5-1e-7||g.npcRecovery.filter(s=>!s.delivered&&!(s.departed>50)).length>=12)return true;
   if(n.learner!==undefined){n.repairAt=now;g.schoolIncidents=(g.schoolIncidents||0)+1;}
   if(n.serviceType)(g.serviceRepairs??={})[n.id]=now+600;
   const w=wreckSnapshot(n);
   if(twoWheelKind(n)){
    const victim=npcRiderFall(g,n);
    rememberMedicalRemoval(g,n.id,now);
    // Dispatch begins while the original rider is still in traffic. Only
    // ownership changes here. Never restart the fall or the elapsed clock.
    const scene={at:now-.63,arrivalElapsed:.63,elapsed:0,phase:"departure",id:n.id,kind:n.kind,
     medical:true,victim,x:w.x,y:w.y,a:w.a};
    scene.ambulance=ambulanceRoute({...g,accident:scene});
    g.npcRecovery.push(scene);return false;
   }
   const scene=createRecovery(g,w);g.npcRecovery.push(scene);return false;
  });
 }
 const npcMedicalFrames=new WeakMap();
 function npcMedicalRescues(g){
  const out=[];
  for(const r of g.npcRecovery||[])if(r.medical&&r.victim&&!r.delivered){
   const cached=npcMedicalFrames.get(r);
   if(cached&&cached.arrival===r.arrivalElapsed&&cached.t===r.elapsed){out.push(cached.view);continue;}
   const view=medicalRescue({...g,accident:r});if(!view)continue;
   view.n.id="medical-"+r.id;
   npcMedicalFrames.set(r,{arrival:r.arrivalElapsed,t:r.elapsed,view});
   out.push(view);
  }
  return out;
 }
 function activeRescueZones(g){
  let zones=g.accident?.victim?ambulanceZones(g):null;
  for(const r of g.npcRecovery||[])if(r.medical&&r.victim&&!r.delivered){
   (zones??=[]).push(...ambulanceZones({...g,accident:r}));
  }
  return zones;
 }
 function npcRecoveryVehicles(g){
  const out=(g.npcRecovery||[]).flatMap(scene=>scene.medical||scene.staged?[]:recoverySceneView(g,scene));
  for(const {n,p,visible,plan} of npcMedicalRescues(g))if(visible&&!plan.offScene)out.push({n,p});
  return out;
 }
 function streetWreck(n){
  if(!n.street||!Number.isInteger(n.trainingIndex)||!R.vehicles[n.trainingIndex])return {};
  return {street:true,trainingIndex:n.trainingIndex,trailerState:n.trailerState&&{...n.trailerState}};
 }
 function wreckSnapshot(n){
  return {id:n.id,kind:n.kind,model:n.model,serviceType:n.serviceType,trainingIndex:n.trainingIndex,learner:n.learner,combine:n.combine,container:n.container,line:n.line,parked:n.site!==undefined||!!n.parked||!!n.street,color:n.color||"#78909a",road:n.road,dir:n.dir,...npcPoint(n),a:npcHeading(n),length:actorLength(n),width:actorWidth(n),damage:n.damage};
 }
 function pendingWrecks(g){
  return g.traffic.filter(n=>n.crashed&&!twoWheelKind(n)&&n.id!==g.accident?.wreck?.id&&!recoveryControls(g,n.id)).map(wreckSnapshot);
 }
 function createRecovery(g,w){
  const wreck={...w,kind:w.kind||"car",color:w.color||"#82939b",length:w.length||actorLength(w),width:w.width||actorWidth(w),damage:w.damage||{severity:.35,side:1}};
  wreck.frontExtent=wreck.serviceType==="freight"?trailerGeometry(vehicle(truckIndex)).towLength/2:wreck.length/2;
  const scene={id:w.id,at:g.worldT??g.t,lastAt:g.worldT??g.t,elapsed:0,wreck,heavy:wreck.length>5.25||wreck.width>2.15,waiting:false,departed:0,crew:0};
  scene.plan=recoveryPlan(g,scene);return scene;
 }
 function recoveryPhase(scene){return !scene.plan?"waiting":scene.elapsed<4?"arrival":scene.elapsed<6?"ramps":scene.elapsed<14?"winching":scene.elapsed<17?"securing":"departure";}
 function recoveryScenes(g){return [...(g.npcRecovery||[]).filter(s=>!s.medical&&!s.staged),...(g.accident?.recovery?[g.accident.recovery]:[])];}
 function recoveryBody(scene,p){
  const w=scene.wreck;
  return {...orientedPoint(p.x,p.y,p.a,w.frontExtent-w.length/2,0),a:p.a,length:w.length,width:w.width};
 }
 function recoveryObstacles(g,scene,truckToIgnore=null){
  const w=scene.wreck;
  return [...playerBodies(g).map(b=>({...b,v:g.v||0})),...(activeRescueZones(g)||[]),...yardVehicles(g).map(({n,p})=>({...p,length:n.length,width:n.width})),...recoveryActors(g).filter(o=>o.id!==truckToIgnore&&o.id!==w.id&&o.id!=="recovery-truck-"+w.id),
   ...g.traffic.filter(n=>n.id!==w.id).flatMap(n=>{
    const p={...npcPoint(n),a:npcHeading(n),v:n.v||0},v=n.serviceType==="freight"?vehicle(truckIndex):n.learner!==undefined?vehicle(n.trainingIndex):null;
    return v?.trailer?combinationBodies(p,v,n.trailerState).map(o=>({...o,v:n.v||0})):[{...p,length:actorLength(n),width:actorWidth(n)}];
   })];
 }
 function recoveryClear(g,body,w,others,origin=null,onRoad=false){
  const near=parkedNear(body.x,body.y,body.length+6,g).filter(n=>n.id!==w.id).map(n=>({...n,length:actorLength(n),width:actorWidth(n)}));
  for(const o of [...others,...near]){
   if(!npcContact(body,o))continue;
   // A stopped crash pair can already touch. Only allow motion that separates
   // the two bodies along the pull axis, from the very first centimetre.
   if(origin&&npcContact(origin,o)&&(body.x-origin.x)*(origin.x-o.x)+(body.y-origin.y)*(origin.y-o.y)>=0)continue;
   return false;
  }
  const front=orientedPoint(body.x,body.y,body.a,body.length*.5,0),rear=orientedPoint(body.x,body.y,body.a,-body.length*.5,0);
  return (onRoad||[front,body,rear].every(p=>!railCorridor(p.x,p.y)&&landAt(p.x,p.y)!=="boundary"))&&propertySegmentClear(front,rear,null,body.width/2,onRoad);
 }
 function recoveryPlan(g,scene,availableTruck=null){
  const w=scene.wreck,r=roads[w.road]||locate(w.x,w.y,w.a)?.r;if(!r)return null;
  const others=recoveryObstacles(g,scene,availableTruck?.id),origin=recoveryBody(scene,w);
  // A rigid vehicle can be lifted from either end. An articulated vehicle
  // must be recovered from its towing unit so the trailer follows the truck.
  const articulated=w.serviceType==="freight"||w.trainingIndex!=null&&vehicle(w.trainingIndex).trailer;
  for(const flip of articulated?[0]:[0,Math.PI]){
   const a=ang(w.a+flip),dir=Math.cos(a-r.a)>=0?1:-1;
   if(r.oneway&&dir<0)continue;
   const nose=flip?w.length-w.frontExtent:w.frontExtent,gap=8.1+nose,dock=orientedPoint(w.x,w.y,a,gap,0);
   const pr=projection(r,dock.x,dock.y),center=dir===1?pr.u:r.len-pr.u;
   const target=scene.heavy?-4.6-nose:-1.2;
   let clear=true;
   for(let u=.35;u<gap+target+.35;u+=.35){
    const p=orientedPoint(w.x,w.y,a,Math.min(u,gap+target),0);
    if(!recoveryClear(g,recoveryBody(scene,{...p,a:w.a}),w,others,origin)){clear=false;break;}
   }
   if(!clear)continue;
   let approaches=[14,20,7,3];
   if(availableTruck){
    const dx=availableTruck.x-dock.x,dy=availableTruck.y-dock.y;
    if(Math.abs(ang(a-availableTruck.a))>.015||Math.abs(-dx*Math.sin(a)+dy*Math.cos(a))>.05)continue;
    const along=dx*Math.cos(a)+dy*Math.sin(a);
    if(Math.abs(along)>20)continue;approaches=[along];
   }
   const approachBodies=[...others,origin,...locationBodies(g,dock.x,dock.y,28)];
   for(const reverse of approaches){
    let fits=true;
    for(let u=0;u<=Math.ceil(Math.abs(reverse)*2);u++){
     const p=orientedPoint(dock.x,dock.y,a,Math.sign(reverse)*Math.min(Math.abs(reverse),u*.5),0);
     if(!recoveryClear(g,{...p,a,length:8,width:2.4},w,approachBodies)){fits=false;break;}
    }
    const plan={road:r.id,dir,center,offset:pr.side*dir,x:dock.x,y:dock.y,a,reverse,flip:!!flip};
    if(fits)return plan;
    if((reverse===14||reverse===20||availableTruck)&&recoveryClear(g,{...dock,a,length:8,width:2.4},w,approachBodies)){
     const pass=towFindPass(g,{...scene,plan},others,true);
     if(pass){scene.bypass=pass;return plan;}
    }
   }
  }return null;
 }
 // Build the route outside the saved state. Continue onto connected roads so
 // the truck does not disappear or stop at the end of the collision segment.
 const recoveryRoutes=new WeakMap();
 function recoveryRoute(plan){
  if(recoveryRoutes.has(plan))return recoveryRoutes.get(plan);
  const r=roads[plan.road],loc={r,dir:plan.dir,u:plan.dir===1?plan.center:r.len-plan.center};
  const target={...gpsSiteTarget(salvageYard.id),dir:1};
  const trip=gpsPlan(loc,target,def)||(!r.oneway&&gpsPlan({...loc,dir:-loc.dir},target,def));
  if(!trip){recoveryRoutes.set(plan,null);return null;}
  // Curve from the loading position into the correct lane, then use the
  // connected, directed road graph all the way to the unloading bay.
  const points=parkingPath(trip.legs,45),route=travelPath(points);
  if(route.points.length<2){recoveryRoutes.set(plan,null);return null;}
  const joinD=Math.min(18,route.length),end=travelPose(route,joinD),start={x:plan.x,y:plan.y},reach=Math.min(8,Math.hypot(end.x-start.x,end.y-start.y)*.4);
  const curve={p0:start,p1:orientedPoint(start.x,start.y,plan.a,reach,0),p2:orientedPoint(end.x,end.y,end.a,-reach,0),p3:end};
  const path=travelPath([...Array.from({length:21},(_,i)=>({...turnSample(curve,i/20),road:r.id,dir:plan.dir})),{...end},...points.filter((_,i)=>route.arc[i]>joinD+.01)]);
  recoveryRoutes.set(plan,path);return path;
 }
 // There is just one workshop and one ramp serving the whole map. Keep the
 // approach through Domowa clear by calling in one load at a time. Other
 // loaded runs wait off-road outside the visible world, retaining the wreck,
 // route and custody across saves. Never withdraw a visible truck in play.
 const workshopDispatch=new WeakMap();
 function scheduleWorkshop(g,restoring=false){
  const now=g.worldT??g.t,previous=workshopDispatch.get(g);
  if(!restoring&&now>=previous&&now-previous<.5)return;
  workshopDispatch.set(g,now);
  const runs=[];
  for(const scene of g.npcRecovery){
   if(scene.medical||scene.finished||!scene.plan||scene.elapsed<17||scene.delivered)continue;
   const path=recoveryRoute(scene.plan);if(!path)continue;
   const remaining=Math.max(0,path.length-scene.departed);
   if(remaining>1600&&!scene.staged)continue;
   runs.push({scene,path,remaining});
  }
  if(!runs.length||runs.length===1&&!runs[0].scene.staged)return;
  // A saved convoy may already occupy the ramp's entire unloading corridor.
  // Preserve the lead truck, including partially unloaded vehicles. Restage
  // only fully loaded followers before restoring the first frame.
  runs.sort((a,b)=>Number(!!a.scene.staged)-Number(!!b.scene.staged)||
   (b.scene.unload||0)-(a.scene.unload||0)||a.remaining-b.remaining);
  let occupied=false;
  for(const {scene} of runs){
   if(scene.staged)continue;
   if(occupied&&!scene.unload&&!scene.bypass&&scene.departed>0){
    const p=recoveryTruckPose(scene);
    if(restoring||scene.departed>50&&Math.hypot(p.x-g.x,p.y-g.y)>320){
     scene.staged=true;scene.motionSpeed=0;scene.waiting=true;continue;
    }
   }
   occupied=true;
  }
  if(occupied||g.yardStock?.some(w=>w.age<32))return;
  for(const {scene,path} of runs){
   // Resume on the previously travelled road. If the player is now close
   // to an old queue, enter from farther up that road, beyond both cameras.
   let d=Math.min(scene.departed,path.length);
   for(let i=0;d>0&&i<10;i++,d-=100){
    const p=travelPose(path,d);
    if(Math.hypot(p.x-g.x,p.y-g.y)<=320)continue;
    const others=recoveryObstacles(g,scene),previous=scene.departed;
    scene.departed=d;
    const cargo=recoveryBody(scene,recoveryWreckPose(scene));
    if(recoveryClear(g,{...p,length:12,width:2.5},scene.wreck,others,null,true)&&
       recoveryClear(g,cargo,scene.wreck,others,null,true)){
     delete scene.staged;scene.waiting=false;return;
    }
    scene.departed=previous;
   }
  }
 }
 // A blocked flatbed may need to pull back first. Drive the SAME rigid
 // truck past the obstruction, then straighten out before docking or
 // rejoining GPS. Keep only the manoeuvre parameters in a saved journey.
 const towPassCache=new WeakMap();
 function towPassPath(scene,spec){
  const cached=towPassCache.get(spec);if(cached)return cached;
  const {back,over,side,rise,fall,join}=spec;
  const loading=scene.elapsed<4,from=recoveryTruckPose(scene,scene.elapsed,true);
  const route=loading?null:recoveryRoute(scene.plan);
  if(!loading&&(!route||join>route.length||join<=scene.departed))return null;
  const to=loading?scene.plan:travelPose(route,join);
  const direction=loading&&scene.plan.reverse>0?-1:1;
  const c=Math.cos(from.a),s=Math.sin(from.a),dx=to.x-from.x,dy=to.y-from.y;
  const end=direction*(dx*c+dy*s),lat=-dx*s+dy*c,yaw=ang(to.a-from.a);
  if(end<.5||end>82||Math.abs(lat)>5||Math.abs(yaw)>.26||end+over+back<rise+fall)return null;
  const points=[{...from,at:0}],stops=[];
  // Cubic turns join the two parallel runs with matching tangents. Angle
  // follows the direction of each tyre path, also when driving in reverse.
  function span(a,b,y0,y1,exit=0){
   const length=b-a;if(Math.abs(length)<.005)return true;
   const count=Math.ceil(Math.abs(length)/.45),slope=direction*length*Math.tan(exit);
   let prev=points.at(-1);
   for(let i=1;i<=count;i++){
    const t=i/count,along=a+length*t;
    const y=y0+(y1-y0)*t*t*(3-2*t)+slope*t*t*(t-1);
    const v=((y1-y0)*6*t*(1-t)+slope*t*(3*t-2))/length;
    const p={x:from.x+direction*c*along-s*y,y:from.y+direction*s*along+c*y,
     a:ang(from.a+Math.atan(direction*v)),reverse:direction*length<0};
    const step=Math.hypot(p.x-prev.x,p.y-prev.y);
    if(Math.abs(ang(p.a-prev.a))>step/(scene.heavy&&!loading?8:5.25)+.0001)return false;
    p.at=prev.at+step;
    points.push(p);prev=p;
   }
   return true;
  }
  if(back){if(!span(0,-back,0,0))return null;stops.push(points.at(-1).at);}
  if(!span(-back,rise-back,0,side)||!span(rise-back,end+over-fall,side,side)||
     !span(end+over-fall,end+over,side,lat,yaw))return null;
  if(over){
   stops.push(points.at(-1).at);
   if(!span(end+over,end,lat,lat))return null;
  }
  const length=points.at(-1).at;stops.push(length);
  const path={points,length,stops,road:from.road??scene.plan.road,dir:from.dir??scene.plan.dir};
  towPassCache.set(spec,path);return path;
 }
 function towPassPose(path,d){
  let lo=1,hi=path.points.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(path.points[mid].at<d)lo=mid+1;else hi=mid;}
  const p=path.points[lo-1],q=path.points[lo],t=clamp((d-p.at)/(q.at-p.at),0,1);
  return {...contactPoseAt(p,q,t),road:path.road,dir:path.dir,reverse:q.reverse};
 }
 function towPassBodies(scene,p){
  const truck={...p,length:8,width:2.4};
  if(scene.elapsed<4||!scene.heavy)return [truck];
  // A fork-lifted bus or lorry extends well behind the rear bumper.
  const w=scene.wreck;
  return [truck,{...orientedPoint(p.x,p.y,p.a,-4.6-w.length/2,0),a:p.a,length:w.length,width:w.width}];
 }
 function towPassWorld(g,scene,p,others,radius){
  const w=scene.wreck,result=others.slice();
  if(scene.elapsed<4)result.push(recoveryBody(scene,w));
  for(const v of parkedNear(p.x,p.y,radius+8,g))if(v.id!==w.id)result.push({...v,length:actorLength(v),width:actorWidth(v)});
  const nearPlayer=Math.hypot(p.x-g.x,p.y-g.y)<radius+100;
  result.push(...locationBodies(g,p.x,p.y,radius,!nearPlayer));
  if(nearPlayer){
   if(g.playerAvatar?.outside)result.push({...g.playerAvatar,a:0,length:.76,width:.76});
   if(streetActors)for(const h of streetActors(g,radius+Math.hypot(p.x-g.x,p.y-g.y))||[]){
    if(Number.isFinite(h.x)&&Number.isFinite(h.y))result.push({x:h.x,y:h.y,a:0,length:.83,width:.83});
   }
  }
  for(const v of tramsNear({x:p.x,y:p.y,worldT:g.worldT??g.t},radius+12))result.push({...v,length:actorLength(v),width:actorWidth(v)});
  return result.filter(b=>Math.abs(b.x-p.x)<radius+b.length&&Math.abs(b.y-p.y)<radius+b.length);
 }
 function towPassFits(scene,path,obstacles,roadsHere){
  // First reject blocked lanes cheaply. Use extra mirror room on the
  // curves, but allow a close bumper at the point of a reversing start.
  let prev=null;
  for(const p of path.points){
   const bodies=towPassBodies(scene,p),margin=Math.min(.26,p.at*.38,(path.length-p.at)*.38);
   for(let j=0;j<bodies.length;j++){
    const u=bodies[j],b={...u,length:u.length+margin,width:u.width+margin};
    for(const obstacle of obstacles){
     if(Math.abs(b.x-obstacle.x)>b.length+obstacle.length+2||Math.abs(b.y-obstacle.y)>b.length+obstacle.length+2)continue;
     if(npcContact(b,obstacle)||prev&&trafficSweep(prev[j],u,obstacle,obstacle)!=null)return false;
    }
   }
   prev=bodies;
  }
  // Both bumpers must remain within a carriageway or its clear shoulder.
  // In particular no shortcuts across a bridge edge, track or building.
  for(let i=0;i<path.points.length;i++){
   const p=path.points[i];
   for(const b of towPassBodies(scene,p)){
    const front=orientedPoint(b.x,b.y,b.a,b.length/2,0),rear=orientedPoint(b.x,b.y,b.a,-b.length/2,0);
    for(const q of [front,rear]){
     if(q.x<0||q.y<0||q.x>SIZE||q.y>SIZE||railCorridor(q.x,q.y))return false;
     if(!roadsHere.some(r=>projection(r,q.x,q.y).dist+b.width/2<=r.width/2+
       (r.waterCrossings?.length||r.feature.bridge||r.motorway||r.expressway ? .1 : r.urban ? .95 : 1.45)))return false;
    }
    if(!propertySegmentClear(front,rear,null,b.width/2+.08))return false;
   }
  }
  return true;
 }
 function towFindPass(g,scene,others,forced=false){
  const loading=scene.elapsed<4;
  if(!loading&&scene.elapsed<17||scene.delivered||scene.unload||scene.bypass)return null;
  const from=recoveryTruckPose(scene),road=roads[from.road??scene.plan.road];
  if(!road||road.feature.roundabout||road.feature.closed)return null;
  const route=loading?null:recoveryRoute(scene.plan),at=scene.departed||0;
  if(!loading&&(!route||route.length-at<36))return null;
  const world=towPassWorld(g,scene,from,others,78);
  if(!loading&&!forced){
   let blocked=false;
   for(let d=2;d<=23;d+=2){
    const check={...travelPose(route,at+d),length:10.1,width:2.46};
    if(world.some(o=>Math.abs(o.v||0)<.5&&npcContact(check,o))){blocked=true;break;}
   }
   if(!blocked)return null;
  }
  // Do not send the flatbed head-on into a vehicle which will reach
  // the conflicting lane before the manoeuvre is complete.
  const obstacles=world.filter(o=>Math.hypot(from.x-o.x,from.y-o.y)<79);
  for(const n of g.traffic){
   if(n.id===scene.id||n.v<.65||n.crashed)continue;
   const p=npcPoint(n),a=npcHeading(n);
   if(Math.cos(a-from.a)>-.55||Math.hypot(p.x-from.x,p.y-from.y)>160)continue;
   const length=Math.min(125,n.v*9);
   obstacles.push({...orientedPoint(p.x,p.y,a,length/2,0),a,length:actorLength(n)+length,width:actorWidth(n)+.44});
  }
  const roadsHere=roadsNear(from.x,from.y,90).filter(r=>!r.feature.closed&&!r.feature.pedestrian);
  const rightSide=projection(road,from.x,from.y).side*Math.cos(from.a-road.a)>=0;
  const clearSide=rightSide?-1:1;
  const heavy=!loading&&scene.heavy;
  const ends=loading?[0]:heavy?[55,72]:[38,51,67];
  for(const distance of ends){
   const join=loading?0:at+distance;
   for(const gap of [2.92,3.56,4.36]){
    for(const flank of [clearSide,-clearSide]){
     const side=gap*flank,span=loading?Math.sqrt(35*gap):heavy?Math.sqrt(83*gap):Math.sqrt(52*gap);
     const fall=loading?span:span+1.9;
     for(const back of loading?[0,4,7.5,10.5,13.5]:heavy?[0,7.5,14]:[0,5,9,12]){
      for(const over of loading?[0,3.54]:[0]){
       const spec={back,over,side,rise:span,fall,join,progress:0,speed:0};
       const path=towPassPath(scene,spec);
       if(path&&towPassFits(scene,path,obstacles,roadsHere))return spec;
      }
     }
    }
   }
  }
  return null;
 }
 function towPassStep(g,scene,others,dt){
  const pass=scene.bypass,path=towPassPath(scene,pass);
  if(!path){scene.waiting=true;return;}
  // A lasting new obstruction can invalidate a previously clear corridor.
  // Retrace only the travelled portion, with fresh collision sweeps in both
  // directions. At the original pose a different flank can be selected.
  const d=pass.progress,retreat=pass.retreat===true,sign=retreat?-1:1;
  const stop=retreat?([...path.stops].reverse().find(end=>end<d-.00001)??0):
   (path.stops.find(end=>end>d+.00001)??path.length);
  const from=towPassPose(path,d),reverse=retreat!==towPassPose(path,clamp(d+sign*.001,0,path.length)).reverse;
  const cap=reverse?2.55:scene.heavy?3.35:4.6;
  const v=Math.min(cap,(pass.speed||0)+1.85*dt,Math.sqrt(4.8*Math.abs(stop-d)));
  const next=d+sign*Math.min(Math.abs(stop-d),v*dt),to=towPassPose(path,next);
  const world=towPassWorld(g,scene,from,others,scene.heavy?37:16);
  const before=towPassBodies(scene,from),after=towPassBodies(scene,to);
  if(after.some((body,i)=>world.some(o=>trafficSweep(before[i],body,o,o)!=null))){
   pass.speed=0;scene.waiting=true;pass.blocked=(pass.blocked||0)+dt;
   if(pass.blocked>2.6){pass.blocked=0;pass.retreat=!retreat;}
   return;
  }
  pass.blocked=0;pass.progress=next;pass.speed=Math.abs(next-stop)<.00001?0:v;
  scene.motionSpeed=(reverse?-1:1)*pass.speed;scene.waiting=false;
  if(retreat&&next<.00001){
   delete scene.bypass;scene.passRetry=.3;scene.waiting=true;
  }else if(!retreat&&next>=path.length-.00001){
   if(scene.elapsed<4)scene.elapsed=4;
   else {scene.departed=pass.join;scene.rejoinSpeed=0;}
   delete scene.bypass;scene.passRetry=.45;
  }
 }
 function restoreTowPass(scene,saved){
  if(!saved||scene.elapsed>=4&&scene.elapsed<17||scene.delivered||scene.unload)return;
  const {back,over,side,rise,fall,join,progress,speed}=saved;
  if(![back,over,side,rise,fall,join,progress,speed].every(Number.isFinite)||back<0||back>16||
   over<0||over>3.6||scene.elapsed>=17&&over||Math.abs(side)>4.5||rise<8||rise>25||fall<8||fall>25||
   progress<0||speed<0||speed>5||scene.elapsed>=17&&(join-scene.departed>75||join<=scene.departed))return;
  const spec={back,over,side,rise,fall,join,progress,speed},path=towPassPath(scene,spec);
  if(path&&progress<path.length){spec.retreat=saved.retreat===true;scene.bypass=spec;}
 }
 function recoveryTruckPose(scene,time=scene.elapsed,bare=false,departed=scene.departed){
  const p=scene.plan;if(!p)return null;
  if(!bare&&scene.bypass){
   const path=towPassPath(scene,scene.bypass);
   if(path)return towPassPose(path,scene.bypass.progress);
  }
  if(time>=17&&departed>0){
   const path=recoveryRoute(p);if(path){
    if(scene.delivered&&scene.returned>0)return travelPose(returnToRoad(),scene.returned);
    return travelPose(path,departed);
   }
  }
  return {...orientedPoint(p.x,p.y,p.a,time<4?p.reverse*(1-recoveryPull(time/4)):0,0),a:p.a,road:p.road,dir:p.dir};
 }
 // A short take-up and brake zone leave the middle of a pull at a
 // constant cable speed. Everything runs on the saved recovery clock,
 // including pauses for blocked lanes and the marshal's signal.
 function recoveryPull(t){
  t=clamp(t,0,1);
  const edge=.12;
  return (t<edge?t*t/(2*edge):t>1-edge?1-edge-(1-t)**2/(2*edge):t-edge/2)/(1-edge);
 }
 function recoveryGear(t){t=clamp(t,0,1);return t*t*(3-2*t);}
 function recoveryExtension(t,yard){
  return yard?recoveryGear(yard)*recoveryGear(8-yard):recoveryGear((t-4)/1.6)*recoveryGear((17-t)/1.7);
 }
 // Keep one collision body per truck. Extending the rear edge must not
 // move the front bumper, including when parked diagonally across a lane.
 function recoveryFootprint(scene,p,t=scene.elapsed){
  const extra=scene.heavy?0:Math.max(0,3.4*recoveryExtension(t,scene.unload)-.08);
  return {...p,...(extra?orientedPoint(p.x,p.y,p.a,-extra/2,0):{}),length:8+extra,width:2.4};
 }
 function recoverySpec(w){
  const v=Number.isInteger(w.trainingIndex)?vehicle(w.trainingIndex):null;
  const mesh=globalThis.DrivingAuthoredMesh,model=w.model||v?.model;
  return mesh?.models?.[model]?.spec||(!model&&v?.type==="motorcar"&&!v.trailer?mesh?.trainingSpec:null)||AUTHORED_DRIVING_SPECS[model];
 }
 function recoveryAxles(w){
  const spec=recoverySpec(w),scale=spec?.length?w.length/spec.length:1;
  const base=Math.min(w.length*.86,spec?.wheelbase*scale||w.length*.64);
  return {base,offset:spec?.frontOverhang!=null?(w.length-base)/2-spec.frontOverhang*scale:-w.length*.005,
   radius:spec?.tireRadius||.30,spec};
 }
 function recoveryLiftAxles(w,flip){
  const spec=recoverySpec(w);
  if(spec?.wheelbase){
   const {base,offset}=recoveryAxles(w),shift=flip?-offset:offset;
   return {lift:base/2+shift,pivot:base/2-shift,track:(flip?spec.rearTrack:spec.frontTrack)*w.width/(2*spec.width)};
  }
  // Match the two generic wheel layouts used by buses and lorries.
  // For a tractor and trailer the origin is the towing unit.
  const bus=w.kind==="bus",front=w.frontExtent*(bus?.63:.65),rear=w.frontExtent*(bus?.65:.63);
  return flip?{lift:rear,pivot:front}:{lift:front,pivot:rear};
 }
 function recoveryWreckPose(scene,time=scene.elapsed){
  const w=scene.wreck;if(time<=6||!scene.plan)return {x:w.x,y:w.y,a:w.a,z:0,pitch:0};
  const truck=recoveryTruckPose(scene,time),plan=scene.plan,nose=plan.flip?w.length-w.frontExtent:w.frontExtent;
  // At the yard the ramps must touch down and the restraints must be
  // released before either axle moves. Leave time to stow the gear.
  const unload=recoveryPull(((scene.unload||0)-1)/6),bed=scene.heavy?-4.6-nose:Math.min(-1.2,1.22-nose);
  const u=bed-(8.1+nose+bed)*unload,end=orientedPoint(truck.x,truck.y,truck.a,u,0),t=recoveryPull((time-6)/8);
  const x=w.x+(end.x-w.x)*t,y=w.y+(end.y-w.y)*t,a=t<1?w.a:ang(truck.a+(plan.flip?Math.PI:0)),sign=plan.flip?-1:1;
  if(scene.heavy){
   // Keep the trailing wheels on the road. The hydraulic underlift only
   // raises the near axle after the forks have slid under it.
   const {pivot,lift:axle}=recoveryLiftAxles(w,plan.flip);
   const lift=.34*recoveryGear((time-12.5)/1.5)*(1-recoveryGear(scene.unload||0));
   const tilt=Math.asin(Math.min(.22,lift/(pivot+axle)));
   return {x,y,a,z:pivot*Math.sin(tilt),pitch:sign*tilt};
  }
  // Solve the two wheel centres against the road, ramp and deck. At
  // the upper lip a tyre rolls around the corner on a circular arc.
  const {base,offset,radius}=recoveryAxles(w),local=(x-truck.x)*Math.cos(truck.a)+(y-truck.y)*Math.sin(truck.a);
  const slope=.86/3.4,normal=Math.sqrt(1+slope*slope);
  const surface=v=>v>=-3.92?.86+radius:v>-3.92-radius*slope/normal?
   .86+Math.sqrt(radius*radius-(v+3.92)**2):Math.max(radius,(v+7.32)*slope+radius*normal);
  let pitch=0,z=0;
  for(let i=0;i<5;i++){
   const q=sign*Math.cos(pitch),centre=local-sign*radius*Math.sin(pitch);
   const front=surface(centre+q*(offset+base/2)),rear=surface(centre+q*(offset-base/2));
   const tilt=Math.asin((front-rear)/base);
   z=(front+rear)/2-offset*Math.sin(tilt)-radius*Math.cos(tilt);
   if(Math.abs(tilt-pitch)<1e-8){pitch=tilt;break;}
   pitch=tilt;
  }
  return {x,y,a,z,pitch};
 }
 function recoveryEquipment(scene,truck,p){
  const w=scene.wreck,t=scene.elapsed,yard=scene.unload||0,heavy=scene.heavy;
  const extension=recoveryExtension(t,yard);
  const lock=yard?1-recoveryGear(yard):recoveryGear((t-14)/1.3);
  const payout=yard?recoveryGear((8-yard)/.9):recoveryGear((t-4)/1.6);
  const rig={extension,lock,working:!scene.delivered&&(t>=4&&t<17||yard>0)};
  if(!payout||scene.delivered)return {ramp:heavy?0:extension,winch:null,rig};
  const nose=scene.plan.flip?w.length-w.frontExtent:w.frontExtent,sign=scene.plan.flip?-1:1;
  const local=(p.x-truck.x)*Math.cos(truck.a)+(p.y-truck.y)*Math.sin(truck.a);
  const angle=p.pitch*sign,attach=heavy?.72:.40;
  const eye=local+nose*Math.cos(angle)-attach*Math.sin(angle),height=p.z+nose*Math.sin(angle)+attach*Math.cos(angle);
  // Feed the hook along the deck, over the fairlead and out to the eye.
  // The contact point is shared by the rendered hook and cable.
  const start=heavy?-3.65:1.47,hook=start+(eye-start)*payout;
  const blend=heavy?payout:recoveryGear((-3.92-hook)/4.18);
  const z=payout===1?height:heavy?1.86+(height-1.86)*blend:.94+(height-.94)*blend;
  const winch={...orientedPoint(truck.x,truck.y,truck.a,hook,0),z};
  rig.connected=yard?yard<=7.1:t>=5.6;
  // The renderer can place the eye on the same deformed bumper mesh
  // without changing the centreline used by collision checks.
  if(w.damage?.severity&&payout>.75){
   const height=classicProfile(w.model)?.height||w.height||(heavy?3.1:1.55);
   rig.bumper={nose,sign,attach,angle,length:w.length,width:w.width,height,damage:w.damage,weight:recoveryGear(payout*4-3)};
  }
  if(heavy){
   const {lift:axle,track}=recoveryLiftAxles(w,scene.plan.flip);
   rig.fork=-3.68+(local+axle*Math.cos(angle)+3.68)*recoveryGear((t-11.2)/1.3)*recoveryGear((1.85-yard)/.85);
   rig.lift=p.z+axle*Math.sin(angle);
   rig.track=Math.min(1.19,track||w.width*.455);
  }else if(lock>0){
   const {base,offset,spec}=recoveryAxles(w);
   const scale=spec?.width?w.width/spec.width:1;
   rig.axles=[1,-1].map(end=>({u:local+sign*(offset+end*base/2),track:((end===1?spec?.frontTrack:spec?.rearTrack)*scale||w.width*.90)/2}));
   rig.tire=spec?.tireWidth||.20;
  }
  return {ramp:heavy?0:extension,winch,rig};
 }
 let exitRoute;
 function returnToRoad(){
  if(exitRoute)return exitRoute;
  const dock=roads[salvageYard.dockRoad],lot=dealers[0],to=roads.find(r=>r.name==="Wyjazd · "+lot.label),street=to.B.edges.find(r=>r.feature.homeStreet),dir=street.A===to.B?1:-1;
  const target={road:street.id,dir,u:street.len/2},route=gpsPlan({r:dock,dir:1,u:projection(dock,salvageYard.targetX,salvageYard.targetY).u},target,def);
  exitRoute=travelPath(parkingPath(route.legs));return exitRoute;
 }
 // One service bay. The vehicle moves from unloading to the workshop door,
 // stands for repair, then goes on display until its buyer drives it out.
 const yardPaths=new WeakMap();
 function yardPath(item){
  if(yardPaths.has(item))return yardPaths.get(item);
  const s=salvageYard,exit=returnToRoad(),pickup=travelPose(exit,Math.min(30,exit.length));
  const side=item.slot??0,shop={x:s.x+35,y:s.y+39},stand={x:s.x+60+side*6,y:s.y+46};
  const delivery=travelPath([{x:item.x,y:item.y},{x:item.x,y:s.y+31},shop]);
  const display=travelPath([shop,{x:s.x+38,y:s.y+56},{x:stand.x,y:s.y+56},stand]);
  const leaving=travelPath([stand,{x:stand.x,y:s.y+69},pickup,...exit.points.filter((_,i)=>exit.arc[i]>30)]);
  const paths={delivery,display,leaving};yardPaths.set(item,paths);return paths;
 }
 function yardStage(age){return age<9?"Rozładunek":age<32?"Naprawa":age<42?"Przejazd na plac":age<74?"Na sprzedaż":"Odbiór przez klienta";}
 function yardPose(item){
  const p=yardPath(item),age=item.age;
  if(age<9){const q=travelPose(p.delivery,p.delivery.length*age/9);return {...q,a:ang(item.a+ang(q.a-item.a)*clamp(age/2,0,1))};}
  if(age<32)return travelPose(p.delivery,p.delivery.length);
  if(age<74)return travelPose(p.display,p.display.length*clamp((age-32)/10,0,1));
  return travelPose(p.leaving,p.leaving.length*clamp((age-74)/38,0,1));
 }
 function yardVehicles(g){return (g.yardStock||[]).map(row=>({n:{...row.wreck,id:"yard-"+row.wreck.id,recoveryBody:true,crashed:row.age<32,damage:row.age<32?row.wreck.damage:null,v:0},p:yardPose(row)}));}
 function yardTick(g,dt){
  if(!g.yardStock?.length)return;
  for(const row of [...g.yardStock]){
   if(!Number.isInteger(row.slot))row.slot=[0,1,2,3,4].find(i=>!g.yardStock.some(o=>o!==row&&o.slot===i));
   const old=row.age;row.age=Math.min(112,old+dt);const p=yardPose(row);
   if(old<9||old>=32&&old<42||old>=74){
    const body={...p,length:row.wreck.length,width:row.wreck.width};
    if(playerContact(g,p,p.a,body.length,body.width)||g.traffic.some(n=>npcContact(body,{...npcPoint(n),a:npcHeading(n),length:actorLength(n),width:actorWidth(n)}))||
     g.yardStock.some(o=>o!==row&&npcContact(body,{...yardPose(o),length:o.wreck.length,width:o.wreck.width}))){row.age=old;continue;}
   }
   if(row.age>=112){
    const end=returnToRoad().points.at(-1),w=row.wreck;
    const sold={id:"purchased-"+(++g.actorSeq),kind:"car",model:w.model,color:w.color,lateral:projection(roads[end.road],p.x,p.y).side*end.dir,road:end.road,dir:end.dir,d:end.d,v:3,wait:0,signal:0};
    g.traffic.push(sold);g.yardSales=(g.yardSales||0)+1;g.yardStock=g.yardStock.filter(o=>o!==row);
   }
  }
 }
 function crewStation(scene){
  const w=scene.wreck,p=scene.plan,r=roads[p.road],dir=w.dir===-1?-1:w.dir===1?1:Math.cos(w.a-r.a)>=0?1:-1;
  const a=direct(r,dir).a,pr=projection(r,w.x,w.y),d=dir===1?pr.t:r.len-pr.t;
  const warning=lane(r,dir,d-w.length/2-17,Math.min(r.width/2-.45,Math.max(.7,pr.side*dir+.5)));
  const side=dir===p.dir?1:-1,door=orientedPoint(p.x,p.y,p.a,2,side*1.7);
  const edge=Math.max(r.width/2+.8,pr.side*dir+w.width/2+.9),doorD=projection(r,door.x,door.y).t;
  const shoulder=lane(r,dir,dir===1?doorD:r.len-doorD,edge),post=lane(r,dir,d-w.length/2-17,edge);
  const path=travelPath([door,shoulder,post,{...warning,x:warning.x-Math.sin(a)*.65,y:warning.y+Math.cos(a)*.65}]);
  return {warning,path,a,dir,d};
 }
 const crewRoutes=new WeakMap();
 function crewRoute(scene){let c=crewRoutes.get(scene.plan);if(!c){c=crewStation(scene);crewRoutes.set(scene.plan,c);}return c;}
 // Only hand a cabin occupant to the street actor list at a clear
 // doorway. The incident clock does not advance while reading the quiz.
 function releaseCabin(g,scene){
  const w=scene.wreck;
  if(w.parked||scene.exited||scene.elapsed<.75||scene.elapsed>=6||!scene.plan||Math.hypot(w.x-g.x,w.y-g.y)>150)return;
  const bodies=pedestrianSceneBodies(g,w.x,w.y,10,[],g,true);
  const obstacles=[...bodies,...g.traffic.filter(n=>n.id!==w.id).map(n=>trafficBody(n,npcPoint(n),npcHeading(n))),
   ...recoveryActors(g).filter(b=>b.id!==w.id)];
  const clear=q=>!railCorridor(q.x,q.y)&&!["water","boundary"].includes(landAt(q.x,q.y))
    &&obstacles.every(b=>pedestrianClearance(q,b)>.39);
  const road=roads[w.road]||locate(w.x,w.y,w.a)?.r;
  const laneSide=road?projection(road,w.x,w.y).side:0;
  const outward=road?Math.sign(laneSide||w.dir||1):1;
  const shoulder=q=>road?outward*projection(road,q.x,q.y).side-road.width*.5:0;
  const exits=[];
  let hash=2166136261;for(const c of String(w.id))hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const passenger=(hash>>>0)%3!==0&&["car","pirate","learner"].includes(w.kind);
  for(const seat of passenger?[-1,1]:[-1]){
   let best;
   for(const sign of [seat,-seat])for(const u of [.08,-.22,.28]){
    const start=orientedPoint(w.x,w.y,w.a,u*w.length,sign*(w.width/2+.48));
    if(!clear(start)||exits.some(p=>Math.hypot(start.x-p.x,start.y-p.y)<.8))continue;
    // Use the curb-side doors if there is a live passing lane. Passengers
    // can leave through separate doors on that side. Never cross the centre.
    if(road&&shoulder(start)<shoulder(w)-.25)continue;
    const a=road?road.a+outward*Math.PI/2:w.a+sign*Math.PI/2;
    let goal=start,d=0;
    for(let i=1;i<=17;i++){
     const q=orientedPoint(start.x,start.y,a,i*.21,0);
     if(!clear(q)||exits.some(p=>Math.hypot(p.goal.x-q.x,p.goal.y-q.y)<.8))break;
     d=i*.21;goal=q;
     if(road&&shoulder(q)>1.35)break;
    }
    const score=3*Math.min(1,shoulder(goal))+Math.min(2.4,d)+(seat===sign?.7:0)-Math.abs(u);
    if(!best||score>best.score)best={...start,a,goal,score};
   }
   if(!best){if(scene.elapsed<5.8)return;continue;}
   const id="exit-"+w.id+"-"+seat;
   exits.push({...best,id,outfitId:seat===-1?w.id:id,role:"adult",age:0,walking:false,v:0,walkDistance:0});
  }
  if(!exits.length)return;
  scene.exited=true;scene.exits=exits;
  displacedDrivers.set(g,[...streetWitnesses(g),...exits]);
 }
 function recoveryTick(g,scene,dt){
  if(scene.finished||scene.staged||!(dt>0))return;
  if(dt>.101){while(dt>.101){recoveryTick(g,scene,.1);dt-=.1;}recoveryTick(g,scene,dt);return;}
  scene.motionSpeed=0;
  releaseCabin(g,scene);
  if(!scene.plan){scene.retry=(scene.retry||0)+dt;if(scene.retry>=1){scene.retry=0;scene.plan=recoveryPlan(g,scene);if(g.accident?.recovery===scene)g.accident.towPlan=scene.plan;}scene.waiting=true;return;}
  const others=recoveryObstacles(g,scene),old=scene.departed;
  scene.passRetry=Math.max(0,(scene.passRetry||0)-dt);
  if(scene.bypass){towPassStep(g,scene,others,dt);return;}
  const crew=crewRoute(scene),returning=scene.elapsed>=16;
  if(scene.elapsed>=4)scene.crew=clamp((scene.crew||0)+(returning?-1:1)*dt*2.8,0,crew.path.length);
  let next=scene.elapsed+dt;
  if(scene.elapsed<14&&scene.crew<crew.path.length)next=Math.min(next,Math.max(scene.elapsed,6));
  if(returning&&scene.crew>0)next=Math.min(next,Math.max(scene.elapsed,16));
  if(scene.elapsed>=17){
   const path=recoveryRoute(scene.plan);if(!path){scene.waiting=true;return;}
   if(scene.delivered){
    const route=returnToRoad(),next=Math.min(route.length,(scene.returned||0)+5*dt),p=travelPose(route,next);
    if(recoveryClear(g,{...p,length:8,width:2.4},scene.wreck,others)){scene.motionSpeed=(next-(scene.returned||0))/dt;scene.returned=next;scene.waiting=false;}
    if(next===route.length&&scene.returned===next){
     const road=roads[p.road],empty=!g.traffic.some(n=>n.id==="yard-truck-"+scene.id);
     if(empty)g.traffic.push({id:"yard-truck-"+scene.id,kind:"tow",color:"#d8a24b",road:road.id,dir:p.dir,d:p.d,v:4,signal:0,wait:0});
     scene.finished=true;
    }return;
   }
   if(scene.departed>=path.length){
    const previous=scene.unload||0;
    if((g.yardStock||[]).length>=5&&!previous){scene.waiting=true;return;}
    scene.unload=Math.min(8,previous+dt);
    const w=recoveryWreckPose(scene);
    if(!recoveryClear(g,recoveryBody(scene,w),scene.wreck,others)||
       !scene.heavy&&scene.unload<=1&&!recoveryClear(g,recoveryFootprint(scene,recoveryTruckPose(scene)),scene.wreck,others,null,true)){
     scene.unload=previous;scene.waiting=true;return;
    }
    if(scene.unload===8){
     (g.yardStock??=[]).push({wreck:{...scene.wreck},x:w.x,y:w.y,a:w.a,age:0});
     scene.delivered=true;scene.returned=0;
    }return;
   }
   const current=recoveryTruckPose(scene),road=roads[current.road??scene.plan.road];
   let speed=scene.departed<24?5:road.feature.parking?4:road.urban?9:16;
   if(road.feature.homeStreet)speed=Math.min(speed,20/3.6);
   // A deck unloads backwards, beyond the normal following gap. A second
   // local pickup in view must wait before the dock, not against the ramp.
   const remaining=path.length-scene.departed;
   if(remaining<90){
    for(const other of recoveryScenes(g)){
     if(other===scene||!other.plan||other.elapsed<17||other.delivered)continue;
     const arrival=recoveryRoute(other.plan);if(!arrival)continue;
     const ahead=arrival.length-other.departed;
     if(ahead<remaining&&ahead<55)speed=Math.min(speed,Math.max(0,(remaining-55)*.85));
    }
   }
   if(scene.departed>=24){
    // A loaded truck shares the carriageway with slower traffic. Reserve a
    // bumper gap before the physical overlap check, including angled bodies.
    const c=Math.cos(current.a),s=Math.sin(current.a);
    for(const body of others){
     const dx=body.x-current.x,dy=body.y-current.y,front=dx*c+dy*s;
     if(front<=0||front>60)continue;
     const along=Math.cos(body.a-current.a),across=Math.abs(Math.sin(body.a-current.a));
     if(along<.65)continue;
     const lateral=Math.abs(-dx*s+dy*c);
     if(lateral>1.2+(body.width*along+body.length*across)/2+.55)continue;
     const gap=front-4-(body.length*along+body.width*across)/2;
     speed=Math.min(speed,Math.max(0,(gap-2.5)*.75));
    }
   }
   if(scene.rejoinSpeed!=null){
    scene.rejoinSpeed=Math.min(speed,scene.rejoinSpeed+2.15*dt);
    if(scene.rejoinSpeed>=speed)delete scene.rejoinSpeed;
    else speed=scene.rejoinSpeed;
   }
   // At the incident, clear the obstruction straight away. On the way
   // to the workshop, first brake to the usual bumper gap. Give a stopped
   // driver time to move off instead of overtaking every slowing queue.
   const dispatched=scene.departed<24;
   scene.queueWait=!dispatched&&speed<.12?Math.min(6,(scene.queueWait||0)+dt):0;
   if(!scene.passRetry&&remaining>=36&&(dispatched||scene.queueWait>=5)){
    const pass=towFindPass(g,scene,others);
    scene.passRetry=pass ? .5 : .85;
    if(pass){scene.bypass=pass;towPassStep(g,scene,others,dt);return;}
   }
   if(speed<.025){scene.waiting=true;return;}
   scene.departed=Math.min(path.length,scene.departed+dt*speed);
  }
  const truck=recoveryTruckPose(scene,next),wreck=recoveryWreckPose(scene,next);
  const origin=scene.elapsed<14?recoveryBody(scene,scene.wreck):null;
  const onRoad=scene.departed>18;
  // Do not let a normal step go through a newly arrived obstacle when
  // neither side has enough room for the planned manoeuvre.
  let conflict=false;
  if((scene.elapsed<4||scene.elapsed>=17)&&Math.hypot(truck.x-g.x,truck.y-g.y)<160){
   const from=recoveryTruckPose(scene,scene.elapsed,true,old);
   const world=towPassWorld(g,scene,from,others,scene.heavy?35:16);
   const start=towPassBodies(scene,from),end=towPassBodies(scene,truck);
   conflict=end.some((b,i)=>world.some(o=>{
    // An old checkpoint or a shifted sign can put a fixed post inside
    // a stationary flatbed. Let it clear that existing overlap once.
    if(o.occluderKind==="fixture"&&!o.dailyProp&&npcContact(start[i],o))return false;
    return trafficSweep(start[i],b,o,o)!=null;
   }));
  }
  if(conflict||!recoveryClear(g,recoveryFootprint(scene,truck,next),scene.wreck,others,null,onRoad)||next>=6&&!recoveryClear(g,recoveryBody(scene,wreck),scene.wreck,others,origin,onRoad)){
   scene.departed=old;scene.waiting=true;
   if(!scene.passRetry&&(scene.elapsed<4||scene.elapsed>=17)){
    const pass=towFindPass(g,scene,others,true);
    scene.passRetry=1;
    if(pass){scene.bypass=pass;return;}
   }
   if(scene.elapsed<4){
    const donor={...recoveryTruckPose(scene),id:"recovery-truck-"+scene.id};
    for(const other of recoveryScenes(g)){
     if(other===scene||other.plan||Math.hypot(other.wreck.x-donor.x,other.wreck.y-donor.y)>24)continue;
     const plan=recoveryPlan(g,other,donor);
     if(plan){other.plan=plan;other.elapsed=0;scene.plan=null;scene.elapsed=0;break;}
    }
   }return;
  }
  scene.motionSpeed=(scene.departed-old)/dt;
  scene.waiting=false;scene.elapsed=Math.min(600,next);scene.wreck.loaded=next>=14;

 }
 function recoveryControls(g,id){return !!id&&((g.npcRecovery||[]).some(s=>!s.medical&&s.id===id)||g.accident?.recovery?.id===id);}
 function recoverySceneView(g,scene){
  const phase=recoveryPhase(scene),truck=recoveryTruckPose(scene),p=recoveryWreckPose(scene),w=scene.wreck;
  const out=scene.delivered?[]:[{n:{...streetWreck(w),recoveryBody:true,parked:w.parked,occupied:!w.parked&&!scene.exited&&scene.elapsed<6,id:w.id,kind:w.kind,model:w.model,serviceType:w.serviceType,trainingIndex:w.trainingIndex,learner:w.learner,combine:w.combine,container:w.container,line:w.line,color:w.color,crashed:true,damage:w.damage,onRecoveryBed:scene.elapsed>=14&&!scene.unload,towed:scene.elapsed>=14&&!scene.unload,loading:scene.elapsed>=6&&scene.elapsed<14,towZ:p.z,towPitch:p.pitch,v:0,length:w.length,width:w.width},p}];
  const speed=phase==="arrival"&&!scene.bypass&&!scene.waiting?-scene.plan.reverse*(recoveryPull((scene.elapsed+.01)/4)-recoveryPull(scene.elapsed/4))/.01:scene.motionSpeed||0;
  if(truck&&out.length&&scene.elapsed>6){
   // Distances in the load's frame, independent of FPS or save/reload.
   // Only the ground axle of a heavy vehicle turns during transport.
   const sign=scene.plan.flip?-1:1,nose=sign>0?w.frontExtent:w.length-w.frontExtent;
   const local=(p.x-truck.x)*Math.cos(truck.a)+(p.y-truck.y)*Math.sin(truck.a);
   const travel=local+8.1+nose;
   if(scene.heavy){
    const trailing=sign*(travel+(scene.departed||0));
    out[0].n.towRoll=sign>0?[trailing,travel]:[-travel,trailing];
   }else{
    const {base,offset,radius}=recoveryAxles(w);
    out[0].n.towRoll=[-1,1].map(end=>{
     const axle=offset+end*base/2,centre=local+sign*(axle*Math.cos(p.pitch)-radius*Math.sin(p.pitch));
     const incline=clamp(centre+7.32,0,3.4)*(Math.hypot(3.4,.86)/3.4-1);
     return sign*(centre+8.1+nose+incline)-axle;
    });
   }
  }
  if(truck)out.push({n:{id:"recovery-truck-"+w.id,kind:"tow",color:"#d8a24b",v:speed,braking:!speed,heavyRecovery:scene.heavy,recoveryPhase:phase,...recoveryEquipment(scene,truck,p),loaded:scene.elapsed>=14&&!scene.delivered,load:scene.elapsed>=14&&!scene.unload?out[0]:null},p:truck});
  return out;
 }
 function recoveryActors(g){
  return recoveryScenes(g).flatMap(scene=>{
   const p=recoveryTruckPose(scene),w=recoveryWreckPose(scene),road=p?.road??scene.wreck.road,dir=p?.dir??scene.wreck.dir;
   const speed=scene.motionSpeed||0,loaded=p&&scene.elapsed>=17&&!scene.unload;
   // A backwards-loaded wreck still travels with the truck. Keep its physical
   // centre and dimensions while reporting the direction of travel to traffic.
   const actors=scene.delivered?[]:[{...recoveryBody(scene,w),...(loaded?{a:p.a}:{}),id:scene.id,kind:scene.wreck.kind,crashed:true,road,dir,v:loaded?speed:0}];
   if(p)actors.push({...recoveryFootprint(scene,p),id:"recovery-truck-"+scene.id,kind:"tow",road,dir,v:speed});
   return actors;
  });
 }
 function recoveryDetails(g){
  const workers=[],cones=[],triangles=[],debris=[];
  for(const scene of recoveryScenes(g)){
   const truck=recoveryTruckPose(scene),w=scene.wreck;if(!truck)continue;const phase=recoveryPhase(scene),side=crewRoute(scene).dir===scene.plan.dir?1:-1;
   if(["ramps","winching","securing"].includes(phase)){
    const travel=phase==="ramps"?1-clamp((scene.elapsed-4)/2,0,1):phase==="securing"?clamp((scene.elapsed-14)/2,0,1):0,p=orientedPoint(truck.x,truck.y,truck.a,.7+travel*2,side*(1.8-travel*.6));
    workers.push({...p,id:"recovery-worker-"+w.id,a:truck.a,walking:travel>0&&travel<1,reflective:true,color:"#df9b3e"});
    const c=crewRoute(scene),pos=travelPose(c.path,scene.crew||0),placed=scene.crew>=c.path.length-.001;
    workers.push({...pos,id:"recovery-marshal-"+w.id,a:placed?ang(c.a+Math.PI):pos.a,walking:!placed,directing:placed,reflective:true,color:"#bcdb44"});
    triangles.push(placed?{...c.warning,a:c.a,z:0}:{...pos,a:c.a,z:.65});
    for(const u of [-6,5])cones.push({...orientedPoint(truck.x,truck.y,truck.a,u,side*2),id:w.id+"-cone-"+u,wreckId:w.id});
   }
   if(scene.elapsed<17)for(let i=0;i<(w.damage?.severity>.45?7:0);i++){const p=orientedPoint(w.x,w.y,w.a,Math.sin(i*2.7)*2.1,Math.cos(i*1.9)*1.3);debris.push({...p,angle:i*1.3});}
  }return {workers,cones,triangles,debris};
 }
 // Give approaching vehicles a stop line before the warning triangle. A
 // marshal releases a driver only when the neighbouring lane is clear.
 // A truck working beside a roundabout can extend across a different approach.
 // Reserve the full loading corridor there, even when its centre is on another road.
 function crossRoadRecoveryGap(n,r,p,zones){
  let gap=Infinity;
  const a=npcHeading(n),length=actorLength(n),width=actorWidth(n),q=direct(r,n.dir);
  for(const scene of zones){
   if(!scene.plan||scene.elapsed>=17||scene.plan.road===r.id||Math.hypot(p.x-scene.wreck.x,p.y-scene.wreck.y)>45)continue;
   const plan=scene.plan,w=scene.wreck;
   const rear=Math.hypot(plan.x-w.x,plan.y-w.y)+w.length/2+.5;
   const front=4+Math.max(0,scene.elapsed<4?plan.reverse*(1-recoveryPull(scene.elapsed/4)):0);
   const corridor={...orientedPoint(plan.x,plan.y,plan.a,(front-rear)/2),a:plan.a,length:front+rear,width:Math.max(2.4,w.width)+.45};
   const body={...p,a,length,width:width+.25};
   // An NPC already in the zone must retain its ordinary chance to leave.
   if(npcContact(body,corridor))continue;
   for(let d=.5;d<=Math.min(35,r.len-n.d);d+=.5){
    const point=ringPose(r,n.d+d,n.lateral)||lane(r,n.dir,n.d+d,n.lateral);
    if(npcContact({...body,...point,a:point.a??q.a},corridor)){gap=Math.min(gap,d-.5);break;}
   }
  }
  return gap;
 }
 function incidentControl(g,r,n,actors,zones){
  const following=n.incidentPass;
  if(following&&(following.road!==r.id||n.d>following.end+.1))delete n.incidentPass;
  const normal=defaultOffset(r,n);
  function passControl(pass){
   const entry=clamp((n.d-pass.start)/Math.max(.5,pass.entry-pass.start),0,1);
   const exit=clamp((pass.end-n.d)/Math.max(.5,pass.end-pass.exit),0,1);
   const blend=Math.min(entry,exit),lateral=normal+(pass.side-normal)*blend*blend*(3-2*blend);
   return {cap:3.5,lateral,signal:entry<1?-1:exit<1?1:0};
  }
  if(n.incidentPass)return passControl(n.incidentPass);
  const half=actorLength(n)/2,margin=actorWidth(n)/2+.45;
  let first=Infinity,last=-Infinity,warning=Infinity,ready=false;
  for(const z of zones){
   const w=z.wreck,rd=roads[z.plan?.road??w.road];if(!rd)continue;
   const dir=w.dir||((Math.cos(w.a-rd.a)>=0)?1:-1),ahead=projection(r,w.x,w.y);
   if(rd!==r&&(Math.abs(Math.cos(rd.a-r.a))<.94||ahead.dist>75||Math.abs(ahead.side)>r.width/2+2))continue;
   const d=n.dir===1?ahead.t:r.len-ahead.t;
   if(d<n.d-48||d>n.d+145)continue;
   const forward=Math.cos(direct(r,n.dir).a-direct(rd,dir).a)>0;
   if(!forward){
    // Allow oncoming traffic already inside the section to leave it.
    if(d-n.d>20+half&&g.traffic.some(o=>o.incidentPass&&o.dir!==n.dir&&o.road===r.id))return {cap:Math.sqrt(5*Math.max(0,d-n.d-23-half)),lateral:normal,signal:0};
    continue;
   }
   const bodySide=ahead.side*n.dir;
   if(Math.abs(bodySide-normal)>w.width/2+margin+1.4)continue;
   const extent=w.length/2,truck=z.plan?recoveryTruckPose(z):null;
   const t=truck?projection(r,truck.x,truck.y):null,td=t?(n.dir===1?t.t:r.len-t.t):d;
   const rear=Math.min(d-extent,td-4),front=Math.max(d+extent,td+4);
   if(n.d>front+half+3)continue;
   first=Math.min(first,rear);last=Math.max(last,front);
   warning=Math.min(warning,d-extent-17);
   if(z.plan&&z.crew>=crewRoute(z).path.length-.001)ready=true;
  }
  if(!Number.isFinite(first)||n.pass&&!n.incidentPass)return null;
  const gap=warning-n.d-half-4;
  const hold={cap:Math.sqrt(5*Math.max(0,gap)),lateral:normal,signal:0};
  if(!ready||gap>36||n.turn||n.parkingTrip)return hold;
  const side=-r.width/2+margin+.15,start=n.d,entry=Math.max(start+3,Math.min(warning-2,first-half-5)),exit=last+half+6,end=exit+13;
  if(first-n.d<half+2||entry>=first-half||end>r.len||r.feature.roundabout)return hold;
  // Check the entire bypass against vehicle widths, long wrecks, workers
  // and oncoming traffic before committing to the lateral movement.
  const pass={road:r.id,start,entry,exit,end,side};
  const obstacles=[...actors.filter(o=>o.id!==n.id),...parkedNear(npcPoint(n).x,npcPoint(n).y,135,g).map(o=>({...o,length:actorLength(o),width:actorWidth(o)})),...recoveryDetails(g).workers.map(o=>({...o,width:.8,length:.8}))];
  const oncoming=actors.some(o=>{
   if(o.id===n.id||o.road!==r.id||o.dir===n.dir)return false;
   const p=projection(r,o.x,o.y),d=n.dir===1?p.t:r.len-p.t;
   return d>start-half&&d<end+o.length/2+3+Math.max(0,o.v)*Math.min(16,(end-start)/3+2)&&Math.abs(p.side*n.dir-side)<margin+o.width/2;
  });
  if(oncoming)return hold;
  for(let d=start;d<=end;d+=1){
   const t=Math.min(clamp((d-start)/(entry-start),0,1),clamp((end-d)/(end-exit),0,1)),offset=normal+(side-normal)*t*t*(3-2*t);
   const p=lane(r,n.dir,d,offset),body={...p,a:direct(r,n.dir).a,length:2*half+.8,width:2*margin};
   if(obstacles.some(o=>npcContact(body,o)))return hold;
  }
  n.incidentPass=pass;n.pass=null;return passControl(pass);
 }
 function incidentZones(g){
  // Once the crew and triangle are aboard, traffic follows the loaded truck.
  const scenes=recoveryScenes(g).filter(s=>s.elapsed<17);
  for(const n of g.traffic)if(n.crashed&&!recoveryControls(g,n.id)&&n.kind!=="cycle")scenes.push({wreck:wreckSnapshot(n)});
  return scenes;
 }
 function savedRider(v,id){
  const m=v?.machine;
  if(!v||!m||v.id!==id||!["cyclist","motorcyclist"].includes(v.kind)||
   ![v.x,v.y,v.a,v.at,v.fallA,v.fallFromX,v.fallFromY,v.fallDuration,m.x,m.y,m.a,m.fromX,m.fromY,m.fromA,m.length,m.width,m.height,m.slideTime].every(Number.isFinite)
   ||v.x<0||v.y<0||v.x>SIZE||v.y>SIZE||Math.hypot(m.x-v.x,m.y-v.y)>14||Math.hypot(v.fallFromX-v.x,v.fallFromY-v.y)>16)return null;
  return {...v,arc:validFallArc(v.arc)?v.arc:undefined,seatedPose:validSeatedPose(v.seatedPose)?v.seatedPose:undefined,
   machine:{...m,damage:cleanDamage(m.damage)}};
 }
 function restoreRecoveryState(g,saved){
  g.npcRecovery=[];
  g.damage=cleanDamage(saved.damage);
  g.adrNear=Object.create(null);g.adrSeen=Object.create(null);g.adrNotice=null;g.adrHistory=[];
  for(const item of (Array.isArray(saved.adrHistory)?saved.adrHistory:[]).slice(0,5)){const cargo=adrLoads.find(c=>c.un===item.un&&c.hazard===item.hazard);if(!cargo||typeof item.id!=="string"||item.id.length>100||!Number.isFinite(item.at)||item.at>Math.max(g.worldT,Number.isFinite(saved.worldT)?saved.worldT:g.worldT)+1)continue;const notice={...cargo,id:item.id,at:Math.min(item.at,g.worldT),until:Math.min(item.at,g.worldT)+9,action:["Minęliście się","Wyprzedziła Cię cysterna","Minąłeś cysternę"].includes(item.action)?item.action:"Minęliście się"};g.adrHistory.push(notice);g.adrSeen[item.id]=Math.min(item.at,g.worldT);if(notice.until>g.worldT&&!g.adrNotice)g.adrNotice=notice;}
  const accidentScene=g.accident?.recovery;if(accidentScene)delete g.accident.recovery;
  const read=row=>{
   if(row?.medical){
    const v=savedRider(row.victim,row.id),p=row.ambulance,time=g.worldT-row.at;
    if(!v||!Number.isFinite(time)||time<0||time>125||![row.a,row.x,row.y].every(Number.isFinite))return null;
    const elapsed=Math.max(0,time-ambulanceTiming.ready);
    const scene={id:row.id,kind:row.kind,x:row.x,y:row.y,a:row.a,medical:true,at:row.at,victim:v,
     phase:"departure",arrivalElapsed:Math.min(time,ambulanceTiming.ready),elapsed,delivered:elapsed>=ambulanceTiming.end};
    if(p&&[p.x,p.y,p.a,p.exit,p.run].every(Number.isFinite)&&Math.hypot(p.x-v.x,p.y-v.y)<34&&Math.abs(p.run)<=35&&p.exit>=0&&p.exit<=35&&[-1,1].includes(p.side))scene.ambulance={...p};
    return scene;
   }
   const w=row?.wreck;if(!w||typeof w.id!=="string"||w.id.length>100||![w.x,w.y,w.a].every(Number.isFinite)||w.x<0||w.x>SIZE||w.y<0||w.y>SIZE||!["car","pirate","bus","garbage","emergency","tow","learner","truck","freight","farm"].includes(w.kind))return null;
   const clean={...w,damage:cleanDamage(w.damage)||{severity:.3,side:1},model:classicProfile(w.model)?.id,color:/^#[0-9a-f]{6}$/i.test(w.color)?w.color:"#83939a",length:clamp(Number(w.length)||4.5,2,24),width:clamp(Number(w.width)||1.85,.7,3.2)},scene=createRecovery(g,clean);
   const p=row.plan,elapsed=clamp(Number(row.elapsed)||0,0,600);
   if(p&&roads[p.road]&&[-1,1].includes(p.dir)&&Number.isFinite(p.center)&&p.center>=0&&p.center<=roads[p.road].len&&Number.isFinite(p.offset)&&Math.abs(p.offset)<100){
    if([p.x,p.y,p.a,p.reverse].every(Number.isFinite)&&Math.abs(p.reverse)<=20&&Math.hypot(w.x-p.x,w.y-p.y)<65){
     delete scene.bypass;
     scene.plan={road:p.road,dir:p.dir,center:p.center,offset:p.offset,x:p.x,y:p.y,a:p.a,reverse:p.reverse,flip:p.flip===true};
    }else if(Number.isFinite(p.start)){
     const r=roads[p.road],a=direct(r,p.dir).a;
     if(elapsed<14){
      if(elapsed>6){
       const truck=lane(r,p.dir,p.center,p.offset),w=scene.wreck,nose=w.frontExtent;
       const origin={x:w.x,y:w.y},at=u=>orientedPoint(truck.x,truck.y,a,u,0);
       const target=scene.heavy?at(-4.6-nose):at(-1.2);
       const path=travelPath([origin,scene.heavy?at(-8.3-nose):at(-7.3),scene.heavy?target:at(-3.9),target]);
       if(path.points.length>1){const pose=travelPose(path,path.length*(elapsed-6)/8);w.x=pose.x;w.y=pose.y;scene.plan=recoveryPlan(g,scene);}
      }
      return scene;
     }
     const center=clamp(p.center+(Number(row.departed)||0),0,r.len);
     scene.plan={road:r.id,dir:p.dir,center,offset:p.offset,...lane(r,p.dir,center,p.offset),a,reverse:0,flip:false};
     // The previous release saved distance along the shoulder, not a GPS route.
     scene.wreck.x=scene.plan.x;scene.wreck.y=scene.plan.y;
    }else return scene;
    scene.elapsed=elapsed;scene.departed=Number.isFinite(p.reverse)?clamp(Number(row.departed)||0,0,400000):0;
    scene.unload=clamp(Number(row.unload)||0,0,8);scene.delivered=row.delivered===true&&scene.unload===8;scene.returned=clamp(Number(row.returned)||0,0,2000);
    if(row.staged===true&&elapsed>=17&&scene.departed>0&&!scene.unload)scene.staged=true;
    if(!scene.staged)restoreTowPass(scene,row.bypass);
    scene.crew=clamp(Number.isFinite(row.crew)?row.crew:elapsed>=6&&elapsed<16?crewRoute(scene).path.length:0,0,crewRoute(scene).path.length);
   }
   if(row.exited){
    scene.exited=true;
    const exits=(Array.isArray(row.exits)?row.exits:[]).slice(0,2).filter(p=>p&&typeof p.id==="string"&&p.id.startsWith("exit-"+w.id+"-")&&
     [p.x,p.y,p.a,p.goal?.x,p.goal?.y,p.age,p.walkDistance].every(Number.isFinite)&&p.age>=0&&p.age<90&&Math.hypot(p.x-w.x,p.y-w.y)<10&&Math.hypot(p.x-g.x,p.y-g.y)<180);
    const old=streetWitnesses(g);
    scene.exits=exits.filter(p=>!old.some(q=>q.id===p.id));
    if(scene.exits.length)displacedDrivers.set(g,[...old,...scene.exits]);
   }
   scene.wreck.loaded=scene.elapsed>=14;return scene;
  };
  g.yardStock=[];g.yardSales=Math.max(0,Math.floor(Number(saved.yardSales)||0));
  for(const row of (Array.isArray(saved.yardStock)?saved.yardStock:[]).slice(0,5)){
   if(!row?.wreck||![row.x,row.y,row.a,row.age].every(Number.isFinite)||Math.hypot(row.x-salvageYard.targetX,row.y-salvageYard.targetY)>50)continue;
   const w=row.wreck;if(typeof w.id==="string"&&Number.isFinite(w.length)&&Number.isFinite(w.width))g.yardStock.push({...row,age:clamp(row.age,0,120)});
  }
  for(const row of (Array.isArray(saved.npcRecovery)?saved.npcRecovery:[])){const scene=read(row);if(scene&&!g.npcRecovery.some(s=>s.id===scene.id))g.npcRecovery.push(scene);}
  for(const w of (Array.isArray(saved.pendingWrecks)?saved.pendingWrecks:[])){
   if(g.traffic.some(n=>n.id===w?.id)||recoveryControls(g,w?.id)||g.accident?.wreck?.id===w?.id)continue;
   const scene=read({wreck:w});if(scene)g.npcRecovery.push(scene);
  }
  if(accidentScene){const scene=read(accidentScene);if(scene)g.accident.recovery=scene;}
  scheduleWorkshop(g,true);
  g.traffic=g.traffic.filter(n=>!recoveryControls(g,n.id));
 }
 // Timetables use elapsed seconds. Polish civil time is only used for the school bell.
 const truckIndex=R.vehicles.findIndex(v=>v.cat==="C+E"),fleetSize=50,headway=420,unloadWait=39*60;
 const fleetCycle=fleetSize*headway,slot=fleetCycle/warehouses.length,dockTime=unloadWait%headway;
 const cargoColors=["#ae583d","#346e7a","#d4a548","#536fa6","#418772","#9c6250","#658745"];
 const fleetPaint=Array.from({length:fleetSize},(_,i)=>{
  const base=["ad543f","327b89","c29842","5573a6","5f8254","795477","c16a39","668496","9e4246","466b76"][i%10],tint=Math.floor(i/10)*8;
  return "#"+base.match(/../g).map(hex=>(parseInt(hex,16)+tint).toString(16).padStart(2,"0")).join("");
 });
 const truckName=i=>"T-"+String(i+1).padStart(2,"0");
 // The depot circuit is fixed. Precompute directed road IDs from gpsPlan
 // (sign = direction, absolute value = road ID + 1). Revalidate at load and
 // use normal routing if a future map changes an edge, restriction or dock.
 const depotPaths=[
  [14420,14421,444,14628,14629,14630,445,14631,20292,20293,20294,20295,20296,20297,20298,20299,20300,230,456,14652,14653,14654,412,14543,14544,14545,14546,14431,19238,19239,19240,19241,468,14695,14696,14697,425,14583,14584,14585,14586,14587,44,45,46,20092,20093,20094,20095,20096,20097,20098,20099,20100,20101,20102,20103,20104,20105,20106,20107,20108,47,7422,7423,7424,7425,7426,7427,7428,7429,7430,7431,7432,7433,7434,7435,7436,7437,7438,7439,7440,7441,7442,7443,7444,7445,7446,7447,7448,7449,7450,7451,7452,7453,7454,7455,7456,7457,7458,7459,7460,7461,7462,7463,7464,7465,22032,7466,7467,7468,7469,7470,7471,7472,7473,7474,7475,7476,7477,7478,20511,20512,20513,20514,20515,20481,20482,20483,20484,20485,20486,20487,20488,20489,20490,20491,20492,20493,48,49,50,51,52,53,54,55,56,21907,57,58,20516,20517,20518,20519,20520,20521,20522,20523,20524,20525,20526,20527,20528,20529,20530,20531,20532,59,7479,7480,7481,7482,7483,7484,7485,7486,7487,7488,7489,7490,7491,7492,7493,7494,7495,7496,7497,7498,7499,7500,7501,7502,7503,7504,7505,7506,7507,7508,7509,7510,7511,7512,7513,7514,7515,7516,7517,7518,7519,7520,7521,7522,7523,7524,7525,7526,7527,7528,7529,7530,7531,7532,7533,7534,7535,7536,7537,7538,7539,22073,7540,7541,7542,7543,7544,7545,7546,7547,7548,7549,7550,7551,7552,7553,7554,20550,20551,20552,20553,20554,20555,20556,20557,20558,20559,20560,20561,20562,20563,20564,20565,20566,20567,60,61,62,63,64,65,66,67,68,69,70,20586,20587,20588,20589,20590,20591,20592,20593,20594,20595,20596,20597,20598,20599,20600,20601,20602,71,7555,7556,7557,7558,7559,7560,7561,22074,7562,7563,7564,7565,7566,7567,7568,7569,7570,7571,7572,7573,7574,7575,7576,7577,7578,7579,7580,7581,7582,7583,7584,7585,7586,7587,7588,7589,7590,7591,7592,7593,7594,7595,7596,7597,7598,7599,7600,7601,7602,7603,7604,7605,7606,7607,7608,7609,7610,7611,7612,7613,7614,7615,7616,7617,7618,20621,20622,20623,20624,20625,20626,20627,20628,20629,20630,20631,20632,20633,20634,20635,20636,20637,20638,72,-4360,-872,-15612,-15611,-15610,-15609,-15608,-15607,-15606,-871,935,15817,15818,15819,-15633,-15632,-15631,-15630,-15629,-15628,-15627,-876,14422,14423],
  [14423,14424,882,15650,15651,15652,15653,21934,937,889,15676,15677,15678,15679,15680,15681,890,4351,891,15682,15683,15684,15685,892,4348,4349,893,4346,978,4345,21583,21584,21585,21586,21587,21588,21589,21590,21591,328,9365,9366,9367,9368,9369,9370,9371,9372,9373,9374,9375,9376,9377,9378,9379,9380,9381,9382,9383,9384,9385,9386,9387,9388,9389,9390,9391,9392,9393,9394,9395,9396,9397,9398,9399,9400,9401,329,9402,9403,9404,9405,9406,9407,9408,9409,9410,9411,9412,9413,9414,9415,9416,9417,9418,9419,9420,9421,9422,9423,9424,9425,9426,9427,9428,9429,9430,9431,9432,9433,9434,9435,9436,9437,9438,9439,9440,9441,9442,9443,21637,21638,21639,21640,21641,21642,21643,21644,21645,21646,21647,21648,21649,21650,21651,21652,21653,21654,330,331,332,4418,333,334,4505,335,336,337,21682,21683,21684,21685,21686,21687,21688,21689,21690,21655,21656,21657,21658,21659,21660,21661,21662,21663,338,9444,9445,9446,9447,9448,9449,9450,9451,9452,9453,22496,22497,22498,22499,22500,-12773,9454,9455,9456,9457,9458,9459,9460,9461,9462,9463,9464,9465,9466,9467,9468,9469,9470,9471,9472,9473,9474,9475,9476,9477,9478,9479,9480,9481,9482,9483,339,9484,9485,9486,9487,9488,9489,9490,9491,9492,9493,9494,9495,9496,9497,9498,9499,9500,9501,9502,9503,9504,9505,22093,9506,9507,9508,9509,9510,9511,9512,9513,9514,9515,9516,9517,9518,9519,9520,9521,9522,9523,9524,9525,9526,9527,9528,21709,21710,21711,21712,21713,21714,21715,21716,21717,-18827,-18826,-18825,-2216,-18824,-18823,-18822,-18821,-2215,-2214,14425,14426],
  [14426,14427,2170,18667,18668,18669,18670,22000,-18856,-18855,-18854,-18853,-18852,-18851,-2224,2165,18649,18650,18651,18652,18653,18654,18655,-21998,-2233,-18884,-18883,-18882,-18881,-18880,-18879,-18878,-2232,2154,18599,18600,18601,18602,18603,18604,21070,21071,21072,21073,21074,21075,21076,21077,21078,21079,-8216,-8215,-8214,-8213,-8212,-8211,-8210,-8209,-8208,-8207,-8206,-8205,-8204,-8203,-8202,-8201,-8200,-8199,-8198,-8197,-8196,-8195,-8194,-8193,-8192,-8191,-8190,-8189,-8188,-8187,-8186,-8185,-8184,-8183,-8182,-8181,-8180,-8179,-22087,-8178,-8177,-8176,-8175,-8174,-8173,-8172,-8171,-22086,-8170,-8169,-8168,-8167,-8166,-8165,-8164,-8163,-8162,-22085,-8161,-8160,-8159,-8158,-8157,-8156,-8155,-8154,-179,21027,21028,21029,21030,21031,21032,21033,21034,21035,21036,21037,21038,21039,21040,21041,21042,21043,-178,-177,-176,-175,-174,-173,-172,-171,-170,-169,-168,20991,20992,20993,20994,20995,20996,20997,20998,20999,21000,21001,21002,21003,21004,21005,21006,21007,21008,-8153,-8152,-8151,-8150,-8149,-8148,-8147,-8146,-8145,-8144,-8143,-8142,-8141,-8140,-8139,-8138,-8137,-8136,-8135,-8134,-8133,-8132,-8131,-8130,-8129,-8128,-8127,-8126,-8125,-8124,-8123,-8122,-8121,-8120,-8119,-8118,-8117,-8116,-8115,-8114,-8113,-8112,-8111,-22084,-8110,-8109,-8108,-8107,-8106,-8105,-8104,-8103,-8102,-22083,-8101,-8100,-8099,-8098,-8097,-8096,-8095,-8094,-8093,-8092,-8091,-8090,-8089,-8088,-8087,-8086,-8085,-8084,-8083,-8082,-8081,-167,20956,20957,20958,20959,20960,20961,20962,20963,20964,20965,20966,20967,20968,20969,20970,20971,20972,-166,-165,-164,-163,-162,-161,-160,-159,-158,-157,-156,20921,20922,20923,20924,20925,20926,20927,20928,20929,20930,20931,20932,20933,20934,20935,20936,20937,20938,-8080,-8079,-8078,-8077,-8076,-8075,-8074,-8073,-8072,-8071,-8070,-8069,-8068,-8067,-8066,-8065,-8064,-8063,-8062,-8061,-8060,-8059,-8058,-8057,-8056,-8055,-8054,-8053,-8052,-8051,-8050,-8049,-8048,-8047,-8046,-8045,-8044,-8043,-8042,-8041,-8040,-8039,-8038,-8037,-8036,-8035,-8034,-8033,-8032,-8031,-8030,-8029,-8028,-8027,-8026,-8025,-8024,-8023,-8022,-8021,-8020,-8019,-8018,-8017,-8016,-8015,-8014,-8013,-8012,-8011,-155,20886,20887,20888,20889,20890,20891,20892,20893,20894,20895,20896,20897,20898,20899,20900,20901,20902,-154,-153,-152,-151,-150,-17624,-17623,-17622,-17621,-17620,-17619,-1701,-17787,-17786,-17785,-1754,-251,-1743,-1742,-17744,-17743,-17742,-17741,-17740,-17739,-1741,-17561,-17560,-17559,-17558,-17557,-17556,-1681,14428,14429],
  [14429,14430,1732,17715,17716,17717,17718,1733,17719,17720,21142,21143,21144,21145,21146,21147,21148,21149,21150,21115,21116,21117,21118,21119,21120,21121,21122,21123,21124,21125,21126,21127,21128,21129,21130,21131,21132,-8768,-8767,-8766,-8765,-8764,-8763,-8762,-8761,-8760,-8759,-8758,-8757,-8756,-8755,-8754,-8753,-8752,-8751,-8750,-8749,-8748,-8747,-8746,-8745,-8744,-8743,-8742,-8741,-8740,-8739,-8738,-8737,-8736,-8735,-8734,-8733,-8732,-8731,-8730,-8729,-8728,-8727,-249,-8726,-8725,-8724,-8723,-8722,-8721,-8720,-8719,-8718,-8717,-8716,-8715,-8714,-8713,-8712,-8711,-8710,-8709,-8708,-8707,-8706,-8705,-8704,-8703,-8702,-8701,-8700,-8699,-8698,-8697,-8696,-8695,-8694,-8693,-8692,-8691,-8690,-8689,-8688,-8687,-8686,-8685,-248,20382,20383,20384,20385,20386,20387,20388,20389,20390,20391,20392,20393,20394,20395,20396,20397,20398,20399,-247,-246,-245,-4502,-244,-243,-4368,-242,-241,-240,20337,20338,20339,20340,20341,20342,20343,20344,20345,20346,20347,20348,20349,20350,20351,20352,20353,20354,-8684,-8683,-8682,-8681,-8680,-8679,-8678,-8677,-8676,-22034,-8675,-8674,-8673,-8672,-8671,-8670,-8669,-8668,-8667,-8666,-8665,-8664,-8663,-8662,-8661,-8660,-8659,-8658,-8657,-239,-8656,-8655,-8654,-8653,-8652,-8651,-8650,-8649,-8648,-8647,-8646,-8645,-8644,-8643,-8642,-8641,-8640,-8639,-8638,-8637,-8636,-8635,-8634,-8633,-8632,-8631,-8630,-8629,-8628,-8627,-8626,-8625,-8624,-8623,-8622,-238,20310,20311,20312,20313,20314,20315,20316,20317,20318,20319,20320,20321,20322,20323,20324,20325,20326,20327,-237,-236,-235,-4498,-234,-233,-4300,-232,-231,-455,-21875,-405,-14630,-14629,-14628,-444,-443,14419,14420]
 ];
 function depotLegs(i,start,target){
  const route=depotPaths[i],legs=[];
  if(!route||route[0]!==start.id+1||Math.abs(route.at(-1))!==target.road+1)return null;
  let previous=null;
  for(let j=0;j<route.length;j++){
   const id=route[j],r=roads[Math.abs(id)-1],dir=id>0?1:-1;
   if(!gpsAllowed(r,dir,truckIndex))return null;
   const next=direct(r,dir);
   if(previous&&!gpsTransitionAllowed(previous,next))return null;
   const last=j===route.length-1;
   if(last&&(target.dir&&target.dir!==dir||!Number.isFinite(target.u)||target.u<0||target.u>r.len))return null;
   legs.push(gpsLeg(r,dir,j?0:r.len/2,last?(dir===1?target.u:r.len-target.u):r.len));
   previous=next;
  }
  return legs;
 }
 const freightRoutes=[];
 function timePath(legs,kind){
  const pieces=[],curves=legs.map((l,i)=>{
   const next=legs[i+1];return next&&l.end===roads[l.road].len&&next.start===0?turnConnector(roads[l.road],l.dir,direct(roads[next.road],next.dir),{kind}):null;
  });
  let duration=0;
  function append(leg,next,start,end,length,speed,curve=null){
   if(length<.0001)return;
   pieces.push({road:leg.road,dir:leg.dir,next:next?.road,start,end,begin:duration,until:duration+length/speed,speed,curve});duration+=length/speed;
  }
  legs.forEach((l,i)=>{
   const r=roads[l.road],start=curves[i-1]?.end??l.start,end=curves[i]?.start??l.end;
   const speed=Math.min(kind==="bus"?30:78,Number(r.tag.maxspeed)|| (r.urban?42:72),r.feature.parking?15:90)/3.6;
   append(l,legs[i+1],start,end,end-start,speed);
   if(curves[i])append(l,legs[i+1],end,r.len,curves[i].length,Math.min(speed,5),curves[i]);
  });
  return {pieces,duration};
 }
 function pathSample(path,sec){
  let lo=0,hi=path.pieces.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(path.pieces[mid].until<=sec)lo=mid+1;else hi=mid;}
  const p=path.pieces[lo],f=clamp((sec-p.begin)/(p.until-p.begin),0,1),d=p.start+(p.end-p.start)*f;
  return {road:p.road,dir:p.dir,d,serviceNext:p.next,v:p.speed,turn:p.curve?{...p.curve,s:p.curve.length*f}:null};
 }
 function freightRoute(i){
  if(!freightRoutes[i]){
   const a=warehouses[i],b=warehouses[(i+1)%4],r=roads[a.dockRoad],target=gpsSiteTarget(b.id,truckIndex);
   const legs=depotLegs(i,r,target)||gpsPlan({r,dir:1,u:r.len/2},target,truckIndex).legs;
   freightRoutes[i]=timePath(legs,"freight");
  }
  return freightRoutes[i];
 }
 // Five subsequent arrivals pass before collection. At the fourth depot the
 // arrival series wraps by fifty, giving seventy persistent container identities.
 const handoffLag=Math.floor(unloadWait/headway),containerCount=fleetSize+warehouses.length*handoffLag;
 const containerAt=(depot,arrival)=>1+mod(arrival-handoffLag*depot,containerCount);
 function nominalServiceTime(g,id,t){
  const record=g?.serviceLags?.[id];if(!record)return t;
  return t-Math.max(0,record[1]-Math.max(0,t-record[0])*.15);
 }
 function freightEventTime(g,i,planned){
  const id="freight-"+i,record=g?.serviceLags?.[id];if(!record)return planned;
  const [stamp,lag]=record;
  if(planned<=stamp-lag)return planned;
  // When out of sight the same vehicle catches up at 15%, never by teleporting.
  return planned+Math.max(0,(lag-(planned-stamp)*.15)/1.15);
 }
 function shipment(g,depot,n){
  const planned=depot*slot+n*headway,incoming=mod(n,fleetSize),collector=mod(n+handoffLag,fleetSize);
  const record=g?.freightLedger?.[depot+":"+planned];
  const at=record?.at??freightEventTime(g,incoming,planned);
  const pickup=record?.pickup??Math.max(at+unloadWait,freightEventTime(g,collector,planned+unloadWait));
  return {container:containerAt(depot,n),deliveredBy:incoming,pickupBy:collector,planned,at,pickup,bay:mod(n,6)};
 }
 function dockStock(depot,t,g){
  const offset=depot*slot,last=Math.floor((t-offset)/headway),stock=[];
  const candidates=new Set(Array.from({length:7},(_,i)=>last-i));
  for(const key of Object.keys(g?.freightLedger||{})){const [id,stamp]=key.split(":").map(Number);if(id!==depot)continue;const n=(stamp-offset)/headway;if(Number.isInteger(n))candidates.add(n);}
  for(const n of candidates){const lot=shipment(g,depot,n);if(lot.at<=t&&t<lot.pickup)stock.push(lot);}
  return stock.sort((a,b)=>b.pickup-a.pickup);
 }
 function freightClock(g,i,t,candidate){
  const leg=Math.floor((candidate-i*headway)/slot),depot=mod(leg,4),arrival=i*headway+leg*slot;
  const consign=arrival-handoffLag*headway,record=g?.freightLedger?.[depot+":"+consign],sender=mod(i-handoffLag,fleetSize),late=(record?.at??freightEventTime(g,sender,consign))-consign;
  if(!(late>0)||candidate<arrival+dockTime)return candidate;
  const sincePickup=t-(consign+unloadWait+late);
  if(sincePickup<0)return Math.min(candidate,arrival+dockTime-.0001);
  // A remote vehicle can gradually make up time after a delayed collection.
  return Math.min(candidate,arrival+dockTime+sincePickup*1.15);
 }
 function recordCargo(g,depot,planned,key,at){
  const ledger=g.freightLedger??={};(ledger[depot+":"+planned]??={})[key]=at;
  for(const id of Object.keys(ledger))if(Number(id.split(":")[1])<at-2*fleetCycle)delete ledger[id];
 }
 function truckAt(i,t){
  const phase=mod(t-i*headway,fleetCycle),depot=Math.min(3,Math.floor(phase/slot)),age=phase-depot*slot;
  const arrival=Math.round((t-age-depot*slot)/headway),r=roads[warehouses[depot].dockRoad],loading=age<dockTime;
  const path=loading?null:freightRoute(depot),ratio=path?path.duration/(slot-dockTime):0;
  const n=loading?{road:r.id,dir:1,d:r.len/2,v:0,turn:null}:pathSample(path,(age-dockTime)*ratio);
  n.v*=ratio;
  return {...n,id:"freight-"+i,serviceType:"freight",fleet:i,kind:"freight",line:truckName(i),color:fleetPaint[i],container:loading?null:containerAt(depot,arrival-handoffLag),depot,arrivalAt:t-age,nextDepot:(depot+1)%4,loading};
 }
 const polishClock=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Warsaw",hourCycle:"h23",weekday:"short",hour:"2-digit",minute:"2-digit"});
 // Keep an in-progress scene through a quick page/iframe reload. The compact
 // snapshot contains scalar actor state; turn geometry is rebuilt from the graph.
 function nearbyTrafficSave(g){
  return g.traffic.filter(n=>!n.serviceType&&n.learner===undefined&&n.kind!=="farm"&&!n.column).slice(0,56).map(n=>[
   n.id,n.kind,n.road,n.dir,n.d,n.v,n.lateral,n.model,n.color,n.nextRoad,n.wait,n.signal,n.crashed?1:0,n.crashAt,n.route,n.routeIndex,n.served?1:0,n.dwell,n.service,n.turn?[n.turn.road,n.turn.dir,n.turn.s,n.turn.start]:null,n.supportPass||null,n.parkingTrip?[n.parkingTrip.action,n.parkingTrip.slot,n.parkingTrip.s,n.parkingTrip.path.points.map(p=>[p.x,p.y,p.road,p.dir,p.d,p.reverse?1:0])]:null,n.damage||null,n.incidentPass||null,...(n.crashed&&n.riderFall?[n.contactPose||null,null,n.riderFall]:n.crashed&&n.contactPose?[n.contactPose]:n.hornResponse?[null,n.hornResponse]:[])
  ]);
 }
 function restoreNearbyTraffic(g,saved){
  g.actorSeq=Math.max(0,Math.floor(Number(saved.actorSeq)||0));
  if(!Array.isArray(saved.nearTraffic)||Math.abs(g.worldT-saved.worldT)>180)return;
  const ids=new Set();
  for(const row of saved.nearTraffic.slice(0,56)){
   if(!Array.isArray(row))continue;
   const [id,kind,road,dir,d,v,lateral,model,color,nextRoad,wait,signal,crashed,crashAt,route,index,served,dwell,service,turn]=row,r=roads[road];
   if(typeof id!=="string"||id.length>64||ids.has(id)||!["car","pirate","cycle","bus","garbage","emergency","tow"].includes(kind)||!r||![-1,1].includes(dir)||!Number.isFinite(d)||!Number.isFinite(v)||d<0||d>r.len+.01)continue;
   if(kind==="bus"&&busRoutes[route]?.legs[index]?.road!==road)continue;
   const n={id,kind,road,dir,d,v:clamp(v,0,65),model:classicProfile(model)?.id,color:/^#[0-9a-f]{6}$/i.test(color)?color:"#8094a3",wait:clamp(Number(wait)||0,0,120),signal:[1,-1].includes(signal)?signal:0};
   if(Number.isFinite(lateral))n.lateral=clamp(lateral,-r.width,r.width);
   if(!crashed&&r.feature.siteAisle&&Math.abs(n.lateral)>2.5)n.lateral=defaultOffset(r,n);
   const passZone=row[23];if(passZone?.road===road&&[passZone.start,passZone.entry,passZone.exit,passZone.end,passZone.side].every(Number.isFinite)&&passZone.start>=0&&passZone.entry>passZone.start&&passZone.exit>=passZone.entry&&passZone.end>passZone.exit&&passZone.end<=r.len&&Math.abs(passZone.side)<=r.width/2)n.incidentPass={...passZone};
   if(crashed&&row[26]&&twoWheelKind(n))n.riderFall=savedRider(row[26],id);
   const damage=row[22];if(damage&&Number.isFinite(damage.severity))n.damage=cleanDamage(damage);
   if(roads[nextRoad])n.nextRoad=nextRoad;if(crashed){n.crashed=true;n.crashAt=Number.isFinite(crashAt)?crashAt:g.worldT;}
   if(kind==="bus"||kind==="garbage")Object.assign(n,{route,routeIndex:index,served:!!served,dwell:clamp(Number(dwell)||0,0,60)});
   if(kind==="garbage"&&housingRoutes[route]?.legs[index]?.road!==road)continue;
   if(kind==="emergency")n.service=clamp(service||0,0,2);
   if(Array.isArray(turn)&&roads[turn[0]]&&[-1,1].includes(turn[1])&&Number.isFinite(turn[2])){
    n.turn=turnConnector(r,dir,direct(roads[turn[0]],turn[1]),{...n,d:Number.isFinite(turn[3])?clamp(turn[3],0,r.len):undefined});if(n.turn)n.turn.s=clamp(turn[2],0,n.turn.length);
   }
   const pass=row[20];
   if(pass?.path?.points&&pass.path.points.length<=120&&pass.path.points.length>=2&&pass.path.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&roads[p.road]&&[-1,1].includes(p.dir))){
    const path=travelPath(pass.path.points);n.supportPass={path,s:clamp(Number(pass.s)||0,0,path.length)};
   }
   const trip=row[21];
   if(Array.isArray(trip)&&["arrival","departure"].includes(trip[0])&&parkedById.has(trip[1])&&Array.isArray(trip[3])&&trip[3].length>=2&&trip[3].length<=800&&trip[3].every(p=>p&&p.slice(0,5).every(Number.isFinite)&&roads[p[2]]&&[-1,1].includes(p[3]))){
    const path=travelPath(trip[3].map(p=>({x:p[0],y:p[1],road:p[2],dir:p[3],d:p[4],reverse:!!p[5]})));
    n.parkingTrip={action:trip[0],slot:trip[1],s:clamp(Number(trip[2])||0,0,path.length),path};
   }
   // Keep a signalling driver on the same curve across a page reload.
   const h=row[25];
   if(h&&!n.crashed&&!n.parkingTrip&&!n.supportPass&&["car","pirate"].includes(kind)&&h.road===road&&h.dir===dir&&Number.isFinite(h.at)&&h.at<=g.worldT&&g.worldT-h.at<=190){
    const shift=h.shift;
    n.hornResponse={road,dir,at:h.at,pulling:!!h.pulling,alternate:!!h.alternate,yaw:clamp(Number(h.yaw)||0,-.4,.4)};
    if(Number.isFinite(h.mergeAt)&&h.mergeAt>=h.at&&h.mergeAt<=g.worldT)n.hornResponse.mergeAt=h.mergeAt;
    if(shift&&[shift.from,shift.run,shift.length].every(Number.isFinite)&&Math.abs(shift.from)<=r.width/2&&shift.run>=0&&shift.run<=shift.length&&shift.length>=3.6&&shift.length<=r.width*4)n.hornResponse.shift={from:shift.from,run:shift.run,length:shift.length};
    n.hazardLights=g.worldT-h.at<.68;n.hornReady=h.at+12;
   }
   const pose=row[24],base=npcPoint(n);
   if(n.crashed&&pose&&[pose.x,pose.y,pose.a].every(Number.isFinite)&&Math.hypot(pose.x-base.x,pose.y-base.y)<18)n.contactPose={x:pose.x,y:pose.y,a:pose.a};
   // Older saves can contain an oncoming vehicle already inside the
   // stationary player. Reposition only that NPC on its straight lane.
   if(sameLaneBody(n)&&!g.accident&&Math.hypot(base.x-g.x,base.y-g.y)<22&&
      playerContact(g,base,npcHeading(n),actorLength(n),actorWidth(n))){
    const gap=opposingPlayerGap(r,n,base,{x:g.x,y:g.y,a:g.a,bodies:playerBodies(g)});
    if(Number.isFinite(gap)){
     n.d=Math.max(0,n.d+gap-opposingSpace(playerLength(g)));n.v=0;n.braking=true;
     if(playerContact(g,npcPoint(n),npcHeading(n),actorLength(n),actorWidth(n)))continue;
    }
   }
   const p=npcPoint(n);if(Math.hypot(p.x-g.x,p.y-g.y)<=(n.parkingTrip?1200:480)){ids.add(id);g.traffic.push(n);}
  }
 }

 function restoreServiceState(g,saved){
  const t=g.worldT,validId=k=>/^(freight-([0-9]|[1-4][0-9])|school-bus-([0-9]|1[01]))$/.test(k);
  g.serviceLags={};g.freightLedger={};g.serviceRepairs={};
  for(const [id,v] of Object.entries(saved.serviceLags||{}))if(validId(id)&&Array.isArray(v)&&v.every(Number.isFinite)&&v.length===2&&v[0]<=t+1&&v[0]>t-86400&&v[1]>=0&&v[1]<=86400)g.serviceLags[id]=v;
  for(const [id,v] of Object.entries(saved.serviceRepairs||{}))if(validId(id)&&Number.isFinite(v)&&v>t&&v<=t+601)g.serviceRepairs[id]=v;
  for(const [key,v] of Object.entries(saved.freightLedger||{})){
   if(!/^[0-3]:[0-9]+$/.test(key)||!v)continue;const at=Number(key.split(":")[1]);
   if(at<t-2*fleetCycle||at>t+1)continue;
   const entry={};for(const k of ["at","pickup"])if(Number.isFinite(v[k])&&v[k]>=at-.1&&v[k]<=t+1)entry[k]=v[k];
   if(Object.keys(entry).length)g.freightLedger[key]=entry;
  }
 }
 let clockMinute=null,clockDay=null;
 function schoolClock(t){
  const minute=Math.floor(t/60);
  if(minute!==clockMinute){
   const parts=Object.fromEntries(polishClock.formatToParts(new Date(minute*60000)).map(p=>[p.type,p.value]));
   clockMinute=minute;clockDay={weekday:parts.weekday!=="Sat"&&parts.weekday!=="Sun",start:minute*60-(Number(parts.hour)*60+Number(parts.minute))*60};
  }
  return clockDay;
 }
 function schoolLinesForTown(town){
  const route=busRoutes.find(r=>r.town===town.id&&r.name===String(town.id+1)+"A");
  const school=urbanSites.find(s=>s.town===town.id&&s.kind==="school"),stops=route.legs.map((l,i)=>({i,stop:busStops[l.stop]})).filter(s=>s.stop);
  const terminal=stops.reduce((a,b)=>Math.hypot(a.stop.x-school.targetX,a.stop.y-school.targetY)<Math.hypot(b.stop.x-school.targetX,b.stop.y-school.targetY)?a:b);
  const at=stops.indexOf(terminal),ordered=[...stops.slice(at),...stops.slice(0,at)],homes=[1,2,3,4].map(j=>ordered[Math.floor(j*ordered.length/5)]);
  function between(a,b){
   const list=[];let i=a.i;
   for(let k=0;k<=route.legs.length;k++){
    const l=route.legs[i],r=roads[l.road];list.push({...l,start:k===0?a.stop.d:0,end:i===b.i?b.stop.d:r.len});
    if(i===b.i)break;i=(i+1)%route.legs.length;
   }
   return timePath(list,"bus");
  }
  function timetable(afternoon){
   const order=afternoon?[terminal,...homes]:[...homes,terminal],visits=[];
   let start=0;
   for(let i=0;i<order.length;i++){
    const s=order[i],path=i<order.length-1?between(s,order[i+1]):null,end=start+(s===terminal?48:27);
    visits.push({stop:s.stop,group:homes.indexOf(s),start,end,path});start=end+(path?.duration||0);
   }
   return {visits,duration:start};
  }
  return {town:town.id,school:school.id,morning:timetable(false),afternoon:timetable(true)};
 }
 const schoolLines=towns.map(schoolLinesForTown);
 function schoolRun(line,t){
  const clock=schoolClock(t);if(!clock.weekday)return null;
  const afternoon=t-clock.start>=14*3600,begin=clock.start+(afternoon?15:8)*3600,elapsed=t-begin,schedule=afternoon?line.afternoon:line.morning;
  if(elapsed< -90||elapsed>=schedule.duration+65)return null;
  // The same children make the outbound and return journey on a given day.
  const day=Math.floor((clock.start+43200)/86400),groups=[0,1,2,3].map(i=>3+mod(day*(i+1)+line.town*3+i*7,5));
  return {begin,elapsed,afternoon,schedule,groups,total:groups.reduce((a,b)=>a+b,0)};
 }
 function groupChange(run,visit){
  const count=visit.group<0?run.total:run.groups[visit.group];
  return (run.afternoon===(visit.group<0)?1:-1)*count;
 }
 function transferred(visit,elapsed,count){return Math.floor(count*clamp((elapsed-visit.start-2)/(visit.end-visit.start-5),0,1));}
 function schoolBusAt(i,t){
  const run=schoolRun(schoolLines[i],t);if(!run||run.elapsed<0||run.elapsed>=run.schedule.duration)return null;
  let aboard=0;
  for(const visit of run.schedule.visits){
   const {stop,start,end,path}=visit,change=groupChange(run,visit),r=roads[stop.road];
   if(run.elapsed<end){
    const moved=transferred(visit,run.elapsed,Math.abs(change));
    return schoolPose({road:r.id,dir:stop.dir,d:stop.d,lateral:r.width/2+1.35,v:0,turn:null},aboard+Math.sign(change)*moved,stop.id);
   }
   aboard+=change;
   if(path&&run.elapsed<end+path.duration){
    const n=pathSample(path,run.elapsed-end),next=run.schedule.visits[run.schedule.visits.indexOf(visit)+1].stop;
    for(const s of [stop,next])if(!n.turn&&n.road===s.road&&n.dir===s.dir&&Math.abs(n.d-s.d)<22){
     const road=roads[n.road],f=1-Math.abs(n.d-s.d)/22;n.lateral=defaultOffset(road,n)+(road.width/2+1.35-defaultOffset(road,n))*f*f*(3-2*f);
    }
    return schoolPose(n,aboard,null);
   }
  }
  function schoolPose(n,passengers,stop){
   return {...n,id:"school-bus-"+i,serviceType:"school",fleet:i,kind:"bus",line:"SZK "+(i+1),color:"#eaab37",passengers,stop,afternoon:run.afternoon};
  }
 }
 function schoolChildrenNear(g,x,y,radius){
  const out=[];
  for(const line of schoolLines){
   const town=towns[line.town];if(Math.hypot(town.x-x,town.y-y)>radius+1100)continue;
   const bus=g.traffic?.find(n=>n.id==="school-bus-"+line.town),run=schoolRun(line,bus?.serviceClock??nominalServiceTime(g,"school-bus-"+line.town,g.worldT));if(!run)continue;
   for(const visit of run.schedule.visits){
    const s=visit.stop;if(Math.hypot(s.x-x,s.y-y)>radius+35)continue;
    const delta=run.elapsed-visit.start,count=Math.abs(groupChange(run,visit)),boards=groupChange(run,visit)>0;
    if(delta< -90||run.elapsed>visit.end+65)continue;
    const geo=busStopGeometry(s),dwell=visit.end-visit.start;
    for(let j=0;j<count;j++){
     const transfer=2+(j+1)*(dwell-5)/count,age=delta-transfer;
     if(boards?age>=0:age<0||age>65)continue;
     const row=Math.floor(j/6),u=(j%6-2.5)*.85,v=.45+row*.55,side=j%2?1:-1;
     const away=boards?Math.max(0,-delta-j*1.3)*.48:Math.max(0,age-3)*.42;
     const walk=clamp(boards?(age+3)/3:1-age/3,0,1),p=geo.local(u*(1-walk)+side*away,v*(1-walk)-walk*.8);
     out.push({...p,id:"pupil-"+line.town+"-"+s.id+"-"+j,child:true,color:["#d66d54","#4e8aaf","#c1a438","#59a387","#a581b4"][j%5]});
    }
   }
  }
  return out;
 }
 function serviceFleet(t,g){
  const nearby=new Map((g?.traffic||[]).filter(n=>n.serviceType).map(n=>[n.id,n]));
  const all=[];
  for(let i=0;i<fleetSize;i++){
   const id="freight-"+i;if(g?.serviceRepairs?.[id]>t)continue;
   all.push(nearby.get(id)||truckAt(i,freightClock(g,i,t,nominalServiceTime(g,id,t))));
  }
  for(const line of schoolLines){
   const id="school-bus-"+line.town;if(g?.serviceRepairs?.[id]>t)continue;
   const n=nearby.get(id)||schoolBusAt(line.town,nominalServiceTime(g,id,t));if(n)all.push(n);
  }
  return all;
 }
 function syncServices(g,now,dt,scenery=trafficScenery(g)){
  if(options.population===false)return;
  const medical=activeRescueZones(g);
  if(g.serviceScan===undefined||now-g.serviceScan>=.6||now<g.serviceScan){
   g.serviceScan=now;
   for(const n of serviceFleet(now,g)){
    if(streetInUse(g,n.id)||recoveryControls(g,n.id)||g.traffic.some(a=>a.id===n.id)||g.serviceRepairs?.[n.id]>now)continue;
    const p=npcPoint(n);if(Math.hypot(p.x-g.x,p.y-g.y)>440)continue;
    // Newly streamed service vehicles must clear both physical player bodies,
    // not just the legacy short-car exclusion around the player centre.
    const heading=npcHeading(n),length=actorLength(n),width=actorWidth(n);
    const body=trafficBody(n,p,heading);
    if(medical?.some(o=>npcContact(body,o))||scenery(p).some(o=>npcContact(body,o)))continue;
    if(hitActor(g,p,heading,length,width)||playerContact(g,p,heading,length,width)||avatarOccupies(g,p,heading,length,width))continue;
    if(g.traffic.some(a=>npcContact(body,trafficBody(a,npcPoint(a),npcHeading(a)))))continue;
    g.traffic.push({...n,serviceClock:n.serviceType==="freight"?freightClock(g,n.fleet,now,nominalServiceTime(g,n.id,now)):nominalServiceTime(g,n.id,now),wait:0});
   }
  }
  const local=g.traffic.filter(n=>n.serviceType&&!n.crashed);if(!local.length)return;
  const actors=localActors(g),zones=incidentZones(g);
  for(const n of local){
   const r=roads[n.road],p=npcPoint(n),lead=followingLeader(r,n.dir,p,actors,n.id,actorLength(n)),left=r.len-n.d,red=rule(r,n.dir)==="light"&&light(direct(r,n.dir).to,now,r)!=="green";
   const desired=Math.min(1.15*dt,Math.max(0,now-n.serviceClock));
   const exit=n.serviceNext!==undefined?plannedExit(n,direct(r,n.dir),now):null;
   const conflict=!n.turn&&left<35&&junctionReason(r,n.dir,n.d,n.v,actors,n.id,exit,actorLength(n),now,actorWidth(n));
   const signalCap=(red||conflict)&&!n.turn?Math.sqrt(4*Math.max(0,left-actorLength(n)/2-4)):Infinity;
   const work=workControl(r,n.dir,n.d,now,actors,n.id,actorLength(n));
   const workCap=work?Math.min(work.limit/3.6,work.stop?Math.sqrt(4*Math.max(0,work.gap-.5)):Infinity):Infinity;
   const incident=incidentControl(g,r,n,actors,zones);
   const cap=Math.min(followingCap(n.v,lead),signalCap,workCap,incident?.cap??Infinity);
   const dwelling=n.loading||n.stop!=null;
   const advance=dwelling?desired:Math.min(desired,dt*Math.min(1.15,cap/Math.max(.1,n.scheduleSpeed||n.v||1)));
   const candidate=n.serviceClock+advance,at=n.serviceType==="freight"?Math.max(n.serviceClock,freightClock(g,n.fleet,now,candidate)):candidate;
   const pose=n.serviceType==="freight"?truckAt(n.fleet,at):schoolBusAt(n.fleet,at);
   if(!pose){n.serviceEnded=true;continue;}
   const nextWork=workControl(roads[pose.road],pose.dir,pose.d,now);
   if(nextWork&&nextWork.zone.kind!=="shoulder")pose.lateral=nextWork.lateral;
   if(incident){pose.lateral=incident.lateral;pose.signal=incident.signal;}
   const q=npcPoint(pose),dist=Math.hypot(q.x-p.x,q.y-p.y);
   const lags=g.serviceLags??={};
   const from=trafficBody(n,p,npcHeading(n)),to=trafficBody(pose,q,npcHeading(pose));
   if(from.bodies){
    const v=vehicle(truckIndex),articulation=trailerStep(n.trailerState?.pose||from,to,v,n.trailerState);
    to.bodies=combinationBodies(to,v,articulation);
   }
   if(sceneryBlocked(from,to,scenery(p))||medical&&sceneryBlocked(from,to,medical)||
      actors.some(o=>o.id!==n.id&&Number.isFinite(o.a)&&motionBlocked(from,to,o))){
    n.braking=true;n.v=0;lags[n.id]=[now,now-n.serviceClock];continue;
   }
   if(dist>.001&&actors.some(o=>o.id!==n.id&&Math.hypot(o.x-q.x,o.y-q.y)<actorLength(n)+o.length&&npcContact({...q,a:npcHeading(pose),length:actorLength(n)+1,width:actorWidth(n)},o)&&!npcContact({...p,a:npcHeading(n),length:actorLength(n)+1,width:actorWidth(n)},o))){n.braking=true;n.v=0;lags[n.id]=[now,now-n.serviceClock];continue;}
   if(n.serviceType==="freight"&&n.loading!==pose.loading){
    if(pose.loading)recordCargo(g,pose.depot,Math.round(pose.arrivalAt),"at",now);
    else recordCargo(g,n.depot,Math.round(n.arrivalAt)-handoffLag*headway,"pickup",now);
   }
   if(now-at>.08)lags[n.id]=[now,now-at];else delete lags[n.id];
   Object.assign(n,pose,{serviceClock:at,scheduleSpeed:pose.v,v:dist/Math.max(.001,dt),braking:advance<dt*.8||pose.v===0,lateral:pose.lateral});
  }
  g.traffic=g.traffic.filter(n=>!n.serviceEnded);
 }

 function syncGarbage(g){
  if(options.population===false)return;
  const now=g.worldT??g.t;
  for(const route of housingRoutes){
   const id="garbage-"+route.id;if(streetInUse(g,id)||recoveryControls(g,id)||g.traffic.some(n=>n.id===id))continue;
   const index=mod(Math.floor(now/19)+route.id*7,route.legs.length),leg=route.legs[index],r=roads[leg.road];
   const n={id,kind:"garbage",model:"refuse",color:"#d9a348",road:r.id,dir:leg.dir,d:r.len*.35,v:3,wait:0,route:route.id,routeIndex:index,served:false,dwell:0};
   const p=npcPoint(n),distance=Math.hypot(p.x-g.x,p.y-g.y);
   if(distance<28||distance>Math.max(230,g.trafficRadius||245)||g.traffic.some(o=>Math.hypot(npcPoint(o).x-p.x,npcPoint(o).y-p.y)<15))continue;
   g.traffic.push(n);
  }
 }
 function garbageBinPose(g,bin){
  const truck=g.traffic.find(n=>n.kind==="garbage"&&n.collecting!==null&&n.collecting!==undefined&&bin.id>=n.collecting&&bin.id<=n.collecting+1);
  if(!truck)return {...bin,height:0,lid:0};
  const p=npcPoint(truck),rear=orientedPoint(p.x,p.y,npcHeading(truck),-actorLength(truck)/2-.8,(bin.id-truck.collecting-.5)*1.0);
  const time=truck.dwell||0,travel=time<2?0:time<3.5?(time-2)/1.5:time<5.5?1:time<7?(7-time)/1.5:0;
  return {...bin,x:bin.x+(rear.x-bin.x)*travel,y:bin.y+(rear.y-bin.y)*travel,height:time>=3.5&&time<5.5?1.4*Math.sin((time-3.5)/2*Math.PI):0,lid:time>=3.5&&time<5.5?1:0};
 }
 function garbageWorkers(g){
  const out=[];
  for(const n of g.traffic){
   if(n.kind!=="garbage"||n.collecting===null||n.collecting===undefined)continue;
   const p=npcPoint(n),a=npcHeading(n),time=n.dwell||0;
   for(let i=0;i<2;i++){
    const bin=wasteBins[n.collecting+i];if(!bin)continue;
    const start=orientedPoint(p.x,p.y,a,-actorLength(n)/2-.8,(i-.5)*1.2);
    const binPose=garbageBinPose(g,bin),blend=time<2?time/2:time>=7?8-time:1;
    const destination=time>=2&&time<7?binPose:bin;
    const x=start.x+(destination.x-start.x)*clamp(blend,0,1),y=start.y+(destination.y-start.y)*clamp(blend,0,1);
    out.push({id:n.id+"-worker-"+i,x,y,a:Math.atan2(destination.y-start.y,destination.x-start.x),walking:time<3.5||time>5.5,reflective:true,color:"#e99432"});
   }
  }return out;
 }

 function travelPath(points){
  const clean=[];for(const p of points){if(clean.length&&Math.hypot(p.x-clean.at(-1).x,p.y-clean.at(-1).y)<1e-6)clean[clean.length-1]=p;else clean.push(p);}points=clean;
  const arc=[0];for(let i=1;i<points.length;i++)arc.push(arc.at(-1)+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  return {points,arc,length:arc.at(-1)};
 }
 function travelSegment(path,d){
  let lo=1,hi=path.arc.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(path.arc[mid]<d)lo=mid+1;else hi=mid;}
  return lo;
 }
 function travelPose(path,metres){
  const d=clamp(metres,0,path.length);
  return travelPoseAt(path,d,travelSegment(path,d));
 }
 function travelPoseAt(path,d,i){
  const a=path.points[i-1],b=path.points[i],t=(d-path.arc[i-1])/Math.max(.001,path.arc[i]-path.arc[i-1]);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,a:ang(Math.atan2(b.y-a.y,b.x-a.x)+(b.reverse?Math.PI:0)),reverse:!!b.reverse,road:b.road??a.road,dir:b.dir??a.dir,d:Number.isFinite(a.d)&&a.road===b.road?a.d+(b.d-a.d)*t:b.d};
 }
 function roadSupportLocation(g,x=g.x,y=g.y){
  const scene=g.roadSupport;if(scene?.phase!=="open")return null;
  let best=null;
  const path=scene.path;
  for(let i=1;i<path.points.length;i++){
   const a=path.points[i-1],b=path.points[i],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
   const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/Math.max(.001,den),0,1),distance=Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
   if(distance>1.7||best&&distance>=best.distance)continue;
   const r=roads[b.road??a.road],p=projection(r,x,y);
   best={r,...p,dir:b.dir??a.dir,w:distance,distance,detour:true,pathD:path.arc[i-1]+Math.sqrt(den)*t};
  }return best;
 }
 function drivableLocation(g){return roadSupportLocation(g)||locate(g.x,g.y,g.a);}
 function roadSupportPlan(g){
  const here=locate(g.x,g.y,g.a);
  if(!here||here.r.motorway||here.r.expressway||here.r.ramp||here.r.feature.parking||here.r.feature.roundabout)return null;
  let q=direct(here.r,here.dir),d=here.dir===1?here.u:here.r.len-here.u;
  const centre=[];
  for(let travelled=0,steps=0;travelled<=90&&steps<150;steps++){
   if(d>=q.r.len){const next=followingContinuation(q.r,q.dir);if(!next)break;q=next;d=0;}
   const p=lane(q.r,q.dir,d,0);centre.push({...p,road:q.r.id,dir:q.dir,d,width:q.r.width});d+=2;travelled+=2;
  }
  if(centre.length<28)return null;
  // The outside of an otherwise clear detour may contain a lamp or sign.
  // Try a wider smooth arc on the same side before crossing the centreline.
  const fixtures=streetSolids(g,100);
  for(const side of [1,-1])for(const edge of [4.5,7.4]){
   const points=centre.map((p,i)=>{
    const blend=Math.sin(Math.PI*i/(centre.length-1))**2,offset=p.width*.25*(1-blend)+side*(p.width/2+edge)*blend;
    return {...lane(roads[p.road],p.dir,p.d,offset),road:p.road,dir:p.dir,d:p.d};
   });
   const safe=points.every((p,i)=>i<4||i>points.length-5||
    !["water","boundary","airport","forest"].includes(landAt(p.x,p.y))&&!railCorridor(p.x,p.y)&&!urbanParcelAt(p.x,p.y,2));
   if(!safe)continue;
   if(fixtures.length&&points.some((p,i)=>{
    if(!i)return false;
    const prev=points[i-1],dx=p.x-prev.x,dy=p.y-prev.y;
    const area={x:p.x-dx/2,y:p.y-dy/2,a:Math.atan2(dy,dx),length:Math.hypot(dx,dy)+4.6,width:2.3};
    return fixtures.some(b=>npcContact(area,b));
   }))continue;
   return {path:travelPath(points),road:here.r.id,dir:here.dir,startD:here.dir===1?here.u:here.r.len-here.u,side};
  }return null;
 }
 function roadSupportTick(g,dt){
  let scene=g.roadSupport;
  if(!scene){
   if(recoveryScenes(g).some(s=>s.elapsed<17&&Math.hypot(s.wreck.x-g.x,s.wreck.y-g.y)<100)||Math.abs(g.v)>.3||g.traffic.some(n=>n.kind==="garbage"&&n.collecting!=null||n.kind==="bus"&&!n.served&&n.dwell>0)){g.gridlockStill=0;return;}
   const stuck=g.traffic.filter(n=>!n.crashed&&(n.blockedFor||0)>=.2&&Math.hypot(npcPoint(n).x-g.x,npcPoint(n).y-g.y)<95);
   const moving=g.traffic.some(n=>n.v>.45&&stuck.some(s=>Math.hypot(npcPoint(n).x-npcPoint(s).x,npcPoint(n).y-npcPoint(s).y)<35));
   if(stuck.length<2||moving){g.gridlockStill=0;return;}
   g.gridlockStill=(g.gridlockStill||0)+dt;
   if(g.gridlockStill<2||(g.roadSupportRetry||0)>(g.worldT??g.t))return;
   const plan=roadSupportPlan(g);if(!plan){g.roadSupportRetry=(g.worldT??g.t)+5;return;}
   scene=g.roadSupport={...plan,phase:"arrival",elapsed:0,owner:null,clearFor:0};
  }
  if(scene.owner&&!g.traffic.some(n=>n.id===scene.owner&&n.supportPass))scene.owner=null;
  scene.elapsed+=dt;
  if(scene.phase==="arrival"&&scene.elapsed>=3){scene.phase="cones";scene.elapsed=0;}
  if(scene.phase==="cones"&&scene.elapsed>=4){scene.phase="open";scene.elapsed=0;}
  if(scene.phase==="open"){
   const stale=g.traffic.some(n=>(n.blockedFor||0)>1&&Math.hypot(npcPoint(n).x-g.x,npcPoint(n).y-g.y)<100);
   scene.clearFor=stale?0:scene.clearFor+dt;
   if(!scene.owner){
    const path=scene.path;
    const origin=path.points[0],direction=direct(roads[scene.road],scene.dir).a;
    const candidates=g.traffic.filter(n=>{
     if(n.supportPass||n.parkingTrip||n.crashed||n.kind==="farm"||n.serviceType||n.kind==="garbage"||n.kind==="cycle"||(n.blockedFor||0)<1)return false;
     const p=npcPoint(n);return Math.hypot(p.x-origin.x,p.y-origin.y)<Math.min(65,path.length*.7)&&n.v<.5;
    });
    candidates.sort((a,b)=>{const p=npcPoint(a),q=npcPoint(b);return (q.x-p.x)*Math.cos(direction)+(q.y-p.y)*Math.sin(direction);});
    const candidate=candidates[0];
    if(candidate){
     const p=npcPoint(candidate),a=npcHeading(candidate);
     let nearest=0;for(let i=1;i<path.points.length;i++)if(Math.hypot(path.points[i].x-p.x,path.points[i].y-p.y)<Math.hypot(path.points[nearest].x-p.x,path.points[nearest].y-p.y))nearest=i;
     const joinD=Math.min(path.length-8,Math.max(18,path.arc[nearest]+14)),join=travelPose(path,joinD);
     let points=[{...p,road:candidate.road,dir:candidate.dir,d:candidate.d}];
     const reach=Math.hypot(join.x-p.x,join.y-p.y)*.42;
     const c={p0:p,p1:orientedPoint(p.x,p.y,a,reach,0),p2:orientedPoint(join.x,join.y,join.a,-reach,0),p3:join};
     for(let i=1;i<=10;i++)points.push({...turnSample(c,i/10),road:join.road,dir:join.dir,d:join.d});
     points.push(...path.points.filter((_,i)=>path.arc[i]>joinD));
     if(Math.abs(ang(a-direction))>.5){
      const clearing=clearancePath(candidate,g.worldT??g.t);if(clearing)points=clearing;
     }
     const planned=travelPath(points);
     if(planned.length>10){candidate.supportPass={path:planned,s:0};scene.owner=candidate.id;candidate.blockedFor=0;}
    }
   }
   if(scene.elapsed>20&&scene.clearFor>5&&!scene.owner&&!roadSupportLocation(g)){scene.phase="clearing";scene.elapsed=0;}
  }
  if(scene.phase==="clearing"&&scene.elapsed>=5){scene.phase="departure";scene.elapsed=0;}
  if(scene.phase==="departure"&&scene.elapsed>=5)g.roadSupport=null;
 }
 function clearancePath(n,now){
  const points=[{...npcPoint(n),road:n.road,dir:n.dir,d:n.d}];let r=roads[n.road],dir=n.dir,d=n.d;
  if(n.turn){
   const c=n.turn;
   for(let s=c.s+1;s<c.length;s+=1)points.push({...turnPoint(c,s),road:c.road,dir:c.dir,d:c.end});
   points.push({...turnPoint(c,c.length),road:c.road,dir:c.dir,d:c.end});r=roads[c.road];dir=c.dir;d=c.end;
  }
  const legs=[];let remaining=40;
  for(let i=0;i<8&&remaining>0;i++){
   const end=Math.min(r.len,d+remaining);legs.push({road:r.id,dir,start:d,end});remaining-=end-d;
   if(end<r.len)break;
   const next=plannedExit({...n,road:r.id,dir,d:end,nextRoad:null},direct(r,dir),now);
   if(!next||next.from!==direct(r,dir).to)break;r=next.r;dir=next.dir;d=0;
  }
  if(!legs.length)return null;
  const route=parkingPath(legs);route[0]=points.at(-1);points.push(...route);return points;
 }
 function supportMove(g,n,dt){
  const route=n.supportPass,p=travelPose(route.path,route.s),next=travelPose(route.path,route.s+3*dt);
  const blocked=localActors(g).some(o=>o.id!==n.id&&npcContact({...next,length:actorLength(n)+.3,width:actorWidth(n)+.3},o));
  n.v=blocked?0:Math.min(3,n.v+1.2*dt);n.braking=blocked;if(blocked)return;
  route.s=Math.min(route.path.length,route.s+n.v*dt);
  if(route.s>=route.path.length){
   const end=route.path.points.at(-1);n.road=end.road;n.dir=end.dir;n.d=end.d;n.lateral=defaultOffset(roads[n.road],n);n.supportPass=null;n.turn=null;n.blockedFor=0;n.wait=0;
   if(n.kind==="bus"&&busRoutes[n.route]){const index=busRoutes[n.route].legs.findIndex(l=>l.road===n.road&&l.dir===n.dir);if(index>=0)n.routeIndex=index;}
   if(g.roadSupport?.owner===n.id)g.roadSupport.owner=null;
  }
 }
 function restoreRoadSupport(g,scene){
  if(!scene||!["arrival","cones","open","clearing","departure"].includes(scene.phase)||!roads[scene.road]||![-1,1].includes(scene.dir)||![-1,1].includes(scene.side))return;
  const points=scene.path?.points;
  if(!Array.isArray(points)||points.length<2||points.length>100||!points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&roads[p.road]&&[-1,1].includes(p.dir)&&Number.isFinite(p.d)&&!["water","boundary","airport"].includes(landAt(p.x,p.y))))return;
  const path=travelPath(points);if(path.length<20||path.length>300)return;
  g.roadSupport={path,phase:scene.phase,road:scene.road,dir:scene.dir,side:scene.side,startD:clamp(Number(scene.startD)||0,0,roads[scene.road].len),elapsed:clamp(Number(scene.elapsed)||0,0,3600),clearFor:0,owner:typeof scene.owner==="string"?scene.owner:null};
 }
 function roadSupportView(g){
  const s=g.roadSupport;if(!s)return null;
  const r=roads[s.road],offset=s.side*(r.width/2+1.7),progress=s.phase==="arrival"?clamp(s.elapsed/3,0,1):s.phase==="departure"?1+clamp(s.elapsed/5,0,1):1;
  const d=s.startD-26+progress*26,p=lane(r,s.dir,clamp(d,0,r.len),offset),a=direct(r,s.dir).a;
  // Open the first taper promptly while the crew continues down the shoulder.
  // Workers need time to cover the full corridor instead of sprinting 80 m in 3 s.
  const deployed=clamp((s.phase==="cones"?s.elapsed:s.phase==="open"?4+s.elapsed:16)/16,0,1);
  const count=s.phase==="arrival"?0:s.phase==="clearing"?10-Math.floor(s.elapsed/5*10):s.phase==="departure"?0:Math.floor(deployed*10);
  const cones=[];
  for(let i=0;i<count;i++){
   const q=travelPose(s.path,12+i*(s.path.length-24)/10),side=s.side;
   cones.push(orientedPoint(q.x,q.y,q.a,0,-side*1.7));
  }
  const workers=[];
  if(!["arrival","departure"].includes(s.phase))for(let i=0;i<5;i++){
   const target=travelPose(s.path,14+i*(s.path.length-28)/5),q=orientedPoint(target.x,target.y,target.a,0,s.side*2.7),blend=s.phase==="cones"||s.phase==="open"?deployed:s.phase==="clearing"?1-clamp(s.elapsed/5,0,1):1;
   workers.push({id:"road-worker-"+i,x:p.x+(q.x-p.x)*blend,y:p.y+(q.y-p.y)*blend,a:Math.atan2(q.y-p.y,q.x-p.x),walking:blend>0&&blend<1,reflective:true,color:"#f39b3d"});
  }
  return {truck:{...p,a,kind:"tow",color:"#e3aa3e"},cones,workers,path:s.path,open:s.phase==="open",label:s.phase==="arrival"?"Pomoc drogowa dojeżdża do zatoru.":s.phase==="cones"?"Pracownicy rozstawiają pachołki.":s.phase==="open"?"Tymczasowy objazd po poboczu · do 20 km/h.":"Pomoc drogowa przywraca zwykły przejazd."};
 }

 function parkingPath(legs,spacing=3){
  const points=[];let carried=0;
  for(const [i,leg] of legs.entries()){
   const r=roads[leg.road],dir=leg.dir,a=direct(r,dir).a,next=legs[i+1],out=next&&direct(roads[next.road],next.dir);
   const angle=out?Math.abs(ang(out.a-a)):0,trim=out&&angle>.10?Math.min(4.5,r.len*.28,out.r.len*.28):0;
   const start=Math.max(leg.start,carried),end=Math.max(start,leg.end-trim),steps=Math.max(1,Math.ceil((end-start)/spacing));
   for(let j=0;j<=steps;j++){const d=start+(end-start)*j/steps;points.push({...lane(r,dir,d),road:r.id,dir,d});}
   carried=0;
   if(trim){
    const p0=lane(r,dir,end),p3=lane(out.r,out.dir,trim),reach=Math.hypot(p3.x-p0.x,p3.y-p0.y)*.45;
    const curve={p0,p1:orientedPoint(p0.x,p0.y,a,reach,0),p2:orientedPoint(p3.x,p3.y,out.a,-reach,0),p3};
    for(let j=1;j<=12;j++)points.push({...turnSample(curve,j/12),road:j<6?r.id:out.r.id,dir:j<6?dir:out.dir,d:j<6?end+(r.len-end)*j/6:trim*(j-6)/6});
    carried=trim;
   }
  }return points;
 }
 const parkingAisles=new Map();
 for(const r of roads){
  if(!r.feature.siteAisle||!Number.isInteger(r.feature.siteId))continue;
  const id=r.feature.siteId;
  if(!parkingAisles.has(id)||r.len>parkingAisles.get(id).len)parkingAisles.set(id,r);
 }
 function beginParkingDeparture(g,car){
  const site=car&&urbanSites[car.site],aisle=site&&parkingAisles.get(site.id);
  if(!aisle)return null;
  const along=projection(aisle,car.x,car.y).u,d=clamp(along+8,8,aisle.len-8),p3=lane(aisle,1,d),a=direct(aisle,1).a;
  const origin={r:aisle,dir:1,u:d};
  const candidates=roadsNear(site.x+site.w/2,site.y+site.h/2,180).filter(r=>!r.feature.parking&&!r.feature.closed&&!r.station&&r.len>65);
  let plan=null;
  for(const r of candidates.slice(0,8))for(const dir of r.oneway?[1]:[1,-1]){
   const u=dir===1?Math.min(45,r.len-5):Math.max(5,r.len-45),route=gpsPlan(origin,{road:r.id,dir,u},def,plan?.meters??240);
   if(route&&route.meters<240&&(!plan||route.meters<plan.meters))plan=route;
  }
  if(!plan)return null;
  const curve={p0:car,p1:orientedPoint(car.x,car.y,car.a,3,0),p2:orientedPoint(p3.x,p3.y,a,-3,0),p3},points=[];
  for(let i=0;i<=16;i++)points.push({...turnSample(curve,i/16),road:aisle.id,dir:1,d:along+(d-along)*i/16});
  points.push(...parkingPath(plan.legs));
  const path=travelPath(points);
  if(path.points.some(p=>!locate(p.x,p.y,0,1.5)))return null;
  const n={id:"customer-"+car.id+"-"+Math.floor(g.worldT||0),kind:"car",road:aisle.id,dir:1,d:along,v:0,color:g.parkedOverrides?.[car.id]?.color||car.color,model:classicProfile(g.parkedOverrides?.[car.id]?.model)?.cat==="B"?g.parkedOverrides[car.id].model:car.model,wait:0,parkingTrip:{path,s:0,action:"departure",slot:car.id}};
  const damage=cleanDamage(g.parkedOverrides?.[car.id]?.damage);
  if(damage)n.damage=damage;
  (g.removedParked??=[]).push(car.id);g.traffic.push(n);return n;
 }
 function beginParkingArrival(g,car){
  const site=urbanSites[car.site],aisle=parkingAisles.get(site.id);if(!aisle)return null;
  const u=projection(aisle,car.x,car.y).u;
  const candidates=g.traffic.filter(n=>n.kind==="car"&&!n.crashed&&!n.turn&&!n.parkingTrip&&!n.supportPass&&n.learner===undefined&&(!n.model||npcTrainingVehicle(n).type==="motorcar")&&Math.hypot(npcPoint(n).x-car.x,npcPoint(n).y-car.y)<160);
  for(const n of candidates){
   const current=npcPoint(n),r=roads[n.road],loc={r,dir:n.dir,u:n.dir===1?n.d:r.len-n.d};
   let plan=gpsPlan(loc,{road:aisle.id,u},def,1000.001);if(!plan||plan.meters>1000)continue;
   const dir=plan.legs.at(-1).dir,goal=clamp(u+dir*8,8,aisle.len-8);plan=gpsPlan(loc,{road:aisle.id,dir,u:goal},def);if(!plan)continue;
   const points=parkingPath(plan.legs),last=points.at(-1),heading=direct(aisle,dir).a;
   points[0]={...points[0],...current};
   const curve={p0:last,p1:orientedPoint(last.x,last.y,heading,-4,0),p2:orientedPoint(car.x,car.y,car.a,3,0),p3:car};
   for(let i=1;i<=20;i++)points.push({...turnSample(curve,i/20),road:aisle.id,dir,d:dir===1?goal+(u-goal)*i/20:aisle.len-(goal+(u-goal)*i/20),reverse:true});
   const path=travelPath(points);if(path.points.some(p=>!locate(p.x,p.y,0,1.5)))continue;
   n.parkingTrip={path,s:0,action:"arrival",slot:car.id};n.nextRoad=null;n.pass=null;return n;
  }return null;
 }
 function parkingMove(g,n,dt){
  const trip=n.parkingTrip,previous=travelPose(trip.path,trip.s),reverse=!!previous.reverse;
  const currentRoad=roads[previous.road],ahead=travelPose(trip.path,Math.min(trip.path.length,trip.s+18));
  const roadSpeed=currentRoad.feature.parking?2.8:roads[ahead.road].feature.parking?Math.sqrt(2.8**2+4*18):8.3;
  let target=Math.min(reverse?1.2:roadSpeed,Math.sqrt(3.6*Math.max(0,trip.path.length-trip.s)));
  const reverseIndex=trip.path.points.findIndex(p=>p.reverse),reverseAt=reverseIndex>0?trip.path.arc[reverseIndex-1]:null;
  if(reverseAt!==null&&!reverse&&trip.s<reverseAt){
   const remaining=reverseAt-trip.s;target=Math.min(target,Math.sqrt(5*Math.max(0,remaining-.03)));
   if(remaining<.10&&n.v<.2){
    n.v=0;trip.reversePause=(trip.reversePause||0)+dt;
    if(trip.reversePause>=.4)trip.s=reverseAt;
    return;
   }
  }
  const traffic=localActors(g),dir=previous.dir,q=direct(currentRoad,dir),left=currentRoad.len-previous.d,ruleKind=rule(currentRoad,dir),stopAt=Math.max(5,approachStopDistance(currentRoad,dir));
  if(trip.waitRoad!==currentRoad.id){trip.waitRoad=currentRoad.id;trip.waited=0;}
  const red=ruleKind==="light"&&light(q.to,g.worldT??g.t,currentRoad)!=="green",mustStop=ruleKind==="stop"&&(trip.waited||0)<1.2;
  const nextPoint=trip.path.points.find((p,i)=>trip.path.arc[i]>trip.s&&p.road!==currentRoad.id),exit=nextPoint&&direct(roads[nextPoint.road],nextPoint.dir);
  const exitRoad=exit?.from===q.to?exit:null;
  const conflict=left<35&&junctionReason(currentRoad,dir,previous.d,n.v,traffic,n.id,exitRoad,actorLength(n),g.worldT??g.t,actorWidth(n));
  if(left<85&&(red||mustStop||conflict))target=Math.min(target,Math.sqrt(6*Math.max(0,left-stopAt)));
  if(mustStop&&!red&&left<stopAt+.5&&n.v<.2)trip.waited=(trip.waited||0)+dt;
  const lead=followingLeader(currentRoad,dir,previous,traffic,n.id,actorLength(n));target=Math.min(target,followingCap(n.v,lead));
  const speed=target<n.v?Math.max(target,n.v-3*dt):Math.min(target,n.v+1.2*dt),next=travelPose(trip.path,Math.min(trip.path.length,trip.s+speed*dt));
  // No actor moves between followingLeader and this parking sweep.
  const body={...next,length:4.7,width:2.0};
  const blocked=traffic.some(o=>o.id!==n.id&&npcContact(body,o))||
   parkedNear(next.x,next.y,9,g).some(p=>p.id!==n.id&&npcContact(body,{...p,length:actorLength(p),width:actorWidth(p)}));
  n.braking=blocked;n.v=blocked?0:speed;n.reversing=reverse;if(blocked)return;
  trip.s=Math.min(trip.path.length,trip.s+n.v*dt);const at=travelPose(trip.path,trip.s);n.road=at.road;n.dir=at.dir;n.d=at.d;
  if(trip.s<trip.path.length-.015)return;
  trip.s=trip.path.length;
  if(trip.action==="arrival"){
   g.removedParked=(g.removedParked||[]).filter(id=>id!==trip.slot);
   const damage=cleanDamage(n.damage);
   (g.parkedOverrides??={})[trip.slot]={color:n.color,model:n.model,...(damage?{damage}:{})};n.parkingFinished=true;
  }else{n.parkingTrip=null;n.lateral=defaultOffset(roads[n.road],n);n.reversing=false;}
 }
 function parkingTick(g){
  if(options.population===false)return;
  const now=g.worldT??g.t;
  if(now<(g.parkingScan||0))return;g.parkingScan=now+4;g.parkingNext??={};
  const sites=urbanSitesNear(g.x,g.y,200).filter(s=>["market","mall","retail"].includes(s.kind));
  for(const site of sites){
   if((g.parkingNext[site.id]||0)>now||g.traffic.some(n=>n.parkingTrip&&parkedById.get(n.parkingTrip.slot)?.site===site.id))continue;
   const slots=parkedCars.filter(p=>p.site===site.id),empty=slots.find(p=>g.removedParked?.includes(p.id));
   const candidate=empty?beginParkingArrival(g,empty):beginParkingDeparture(g,slots.find(p=>!g.removedParked?.includes(p.id)));
   g.parkingNext[site.id]=now+(candidate?45:5);
  }
 }
 // A horn addresses the first obstruction in the driver's path. A parked
 // vehicle or a bus shields the queue behind it, even if it cannot move.
 function hornTraffic(g){
  streetHorn?.(g);
  const now=g.worldT??g.t;
  if(g.done||g.accident||g.roadQuiz||g.playerAvatar?.outside||g.v<-.1||g.v>5||now<g.hornReady)return false;
  g.hornReady=now+1.5;
  const x=Math.cos(g.a),y=Math.sin(g.a),car=playerBodies(g)[0];
  let nearest=null,best=17;
  for(const o of localActors(g).concat(parkedNear(g.x,g.y,30,g),tramsNear(g,35))){
   if(o.id==="player")continue;
   const u=o.x-car.x,v=o.y-car.y,ahead=u*x+v*y;
   if(ahead<=0||ahead>35)continue;
   const angle=(o.a??0)-g.a,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle)),length=o.length||actorLength(o),width=o.width||actorWidth(o);
   const gap=ahead-(car.length+length*c+width*s)/2;
   if(gap<best&&Math.abs(v*x-u*y)<(car.width+width*c+length*s)/2+.15){nearest=o;best=gap;}
  }
  const n=nearest?.n;
  if(!n||!["car","pirate"].includes(n.kind||"car")||n.serviceType||n.learner!==undefined||n.crashed||n.turn||n.parkingTrip||n.supportPass||n.pass||n.reckless||n.hornResponse||now<n.hornReady||n.v>2.5||Math.abs(Math.cos(nearest.a-g.a))<.78)return false;
  n.hornReady=now+12;
  n.hornResponse={at:now,road:n.road,dir:n.dir};
  n.braking=true;n.hazardLights=true;
  return true;
 }
 // Only build this local list while one driver is checking a manoeuvre.
 // Include sidewalk walkers, parked cars and bikes outside the lane graph.
 function hornSpace(g,n,actors,people,trams){
  const p=npcPoint(n),obstacles=[];
  for(const o of actors)if(o.id!==n.id&&Math.abs(o.x-p.x)<44&&Math.abs(o.y-p.y)<44){
   if(o.n&&(o.n.serviceType==="freight"||o.n.learner!==undefined))obstacles.push(trafficBody(o.n,o,o.a));
   else obstacles.push(o.length&&o.width&&Number.isFinite(o.a)?o:{...o,a:o.a||0,length:o.length||1.9,width:o.width||.8});
  }
  for(const o of parkedNear(p.x,p.y,40,g).concat(trams))obstacles.push(trafficBody(o,o,o.a));
  const pedestrians=pedestrianTrafficState.get(g)?.people.values()||walkersNear(g,60);
  for(const list of [people,pedestrians])for(const o of list){
   if(Math.abs(o.x-p.x)<40&&Math.abs(o.y-p.y)<40)obstacles.push({x:o.x,y:o.y,a:0,length:1.6,width:1.6});
  }
  return b=>!obstacles.some(o=>npcContact(b,o));
 }
 function hornTurnGap(n,curve,clear){
  const out=roads[curve.road],length=actorLength(n)+.8,width=actorWidth(n)+.55;
  for(let s=curve.s;s<curve.length+3.5;s+=.5){
   const p=s<=curve.length?turnPoint(curve,s):{...lane(out,curve.dir,curve.end+s-curve.length,defaultOffset(out,n)),a:direct(out,curve.dir).a};
   if(!clear({...p,length,width}))return Math.max(0,s-curve.s-1);
  }
  return Infinity;
 }
 function hornExit(n,q,exit,actors,now,clear){
  // Use only a regular connected public turn. The normal right-of-way,
  // signal and queue checks will still run on the new route at every tick.
  const choices=[];
  for(const r of q.to.edges){
   if(r===q.r||r===exit?.r||!publicCarriageway(r)||r.ramp||r.expressway||r.motorway||r.feature.roundabout||r.feature.homeDrive||r.feature.siteAisle||r.feature.pedestrian)continue;
   const dir=r.A===q.to?1:-1;
   if(dir===-1&&r.oneway||!npcModelAllowed(n,r,dir)||R.access(r.tag,npcTrainingVehicle(n),dir===-1))continue;
   const next=direct(r,dir),angle=ang(next.a-q.a);
   if(Math.abs(angle)<.45||Math.abs(angle)>2.4||!next.to.edges.some(e=>e!==r&&publicCarriageway(e)))continue;
   if(exitQueueBlocked(next,actors,n.id,actorLength(n),actorWidth(n))||junctionReason(q.r,n.dir,n.d,n.v,actors,n.id,next,actorLength(n),now,actorWidth(n)))continue;
   const curve=turnConnector(q.r,n.dir,next,n);
   if(curve&&hornTurnGap(n,curve,clear)===Infinity)choices.push(next);
  }
  return choices.find(o=>ang(o.a-q.a)>0)||choices[0];
 }
 function hornYield(n,q,now,actors,clear){
  const h=n.hornResponse,r=q.r,normal=defaultOffset(r,n),edge=r.width/2-actorWidth(n)/2-.32;
  if(!h.pulling){
   if(n.d<15||r.len-n.d<30||edge-normal<.48||Math.abs(n.lateral-normal)>.2||r.oneway||r.motorway||r.expressway||r.ramp||!publicCarriageway(r)||r.feature.roundabout||r.feature.narrow||r.feature.bridge||r.feature.school||crossingsOnRoad(r).some(c=>Math.abs((n.dir===1?c.u:r.len-c.u)-n.d)<20)||nearby(npcPoint(n),20).some(c=>c.r===r))return null;
   h.pulling=true;
  }
  const p=npcPoint(n),rel=relative(r,n.dir,p,actors.find(o=>o.id==="player"));
  if(!h.mergeAt&&(now-h.at>6||Math.abs(rel.ahead)>22)){h.mergeAt=now;h.shift=null;}
  const goal=h.mergeAt?normal:edge,delta=goal-n.lateral;
  if(h.mergeAt&&Math.abs(delta)<.001)return null;
  const signal=h.mergeAt?-1:1;
  const space={...lane(r,n.dir,n.d+.65,n.lateral+delta/2),a:q.a,length:actorLength(n)+2.3,width:actorWidth(n)+Math.abs(delta)+.85};
  const safe=clear(space)&&(!h.mergeAt||returnLaneClear(r,n.dir,p,actors,n.id,n.v,actorLength(n)));
  if(!safe&&!h.mergeAt&&Math.abs(n.lateral-normal)<.03)return null;
  const move=safe&&now>(h.mergeAt??h.at+.68)+.55;
  // The steering angle follows the tangent of a smooth lane change.
  // Delay its integration until the longitudinal collision limits are known.
  const shift=h.shift??={from:n.lateral,run:0,length:Math.max(3.6,4.05*Math.abs(delta))};
  const remaining=shift.length-shift.run;
  return {shift,goal,move,signal,cap:move?Math.min(2.3,Math.sqrt(4*remaining)):0,creep:move&&!h.mergeAt};
 }
 function hornSteer(n,move,travel){
  if(!move.move||travel<=0)return;
  const h=n.hornResponse,s=move.shift;
  s.run=Math.min(s.length,s.run+travel);
  const t=s.run/s.length,offset=move.goal-s.from;
  n.lateral=s.from+offset*t*t*(3-2*t);
  h.yaw=Math.atan(6*offset*t*(1-t)/s.length);
 }
 function traffic(g,dt,idle=false){
  const now=g.worldT??g.t,weatherTraction=weatherGrip(g),radius=Math.max(245,Math.min(1200,Number(g.trafficRadius)||245));
  yardTick(g,dt);syncRuralWorld(g,dt);
  clearNpcIncidents(g,now);
  g.traffic=g.traffic.filter(n=>{const p=npcPoint(n);return n.crashed||Math.hypot(p.x-g.x,p.y-g.y)<Math.max(radius,n.parkingTrip?1200:n.serviceType||n.kind==="bus"?460:245);});
  const scenery=trafficScenery(g);
  syncServices(g,now,dt,scenery);
  maybeEmergency(g);
  if(Math.floor(now*2)!==Math.floor((now-dt)*2)){
   syncBuses(g);syncCycleColumn(g);syncGarbage(g);parkingTick(g);
   // Feed background cars beyond the chase-camera and mirror reach.
   const band=trafficSpawnBand(radius),roadsLocal=roadsNear(g.x,g.y,band.max+18);
   const capacity=trafficCapacity(now,locate(g.x,g.y,g.a)?.r);
   let count=g.traffic.filter(n=>n.kind!=="bus").length,added=0;
   for(const r of roadsLocal){
    if(count>=capacity||capacity>12&&added>=3)break;
    if(r.station||r.feature.closed||r.feature.parking||r.feature.pedestrian||r.feature.roundabout||r.feature.raceTrack||r.feature.raceAccess||r.len<24)continue;
    const ux=(g.x-r.A.x)*r.dx+(g.y-r.A.y)*r.dy,perp=Math.abs((g.x-r.A.x)*r.dy-(g.y-r.A.y)*r.dx);
    if(perp>band.max+12)continue;
    const serial=(g.actorSeq||0)+1,kind=serial%5===0?"pirate":serial%3===0&&!r.motorway&&!r.expressway&&!r.ramp&&!trackRoads.has(r.id)?"cycle":"car";
    const candidates=[];
    for(const target of [band.min+8,band.max-8,(band.min+band.max)*.5]){
     const span=Math.sqrt(Math.max(0,target*target-perp*perp));
     for(const sign of [serial%2?1:-1,serial%2?-1:1]){
      const u=clamp(ux+sign*span,9,r.len-9);
      if(!candidates.some(v=>Math.abs(v-u)<2))candidates.push(u);
     }
    }
    for(const u of candidates){
     const dir=r.oneway?1:u<=ux?1:-1,d=dir===1?u:r.len-u;
     if(workZones.some(z=>z.r===r&&z.kind!=="shoulder"&&Math.abs(u-z.d)<z.length/2+110))continue;
     const model=classicModelForRoad(r,serial,kind),n={id:"npc-"+serial,kind,road:r.id,dir,d,v:kind==="cycle"?3:5,wait:0,signal:0,color:model?.id?.startsWith("lada")?[model.color,"#d9d1b9","#ad5040","#647d9c","#78866b","#dab45f"][Math.abs(serial)%6]:model?.color||(kind==="pirate"?"#b46b70":["#e5b452","#8cb9d6","#d6dbdf","#738baf"][serial%4]),reckless:kind==="pirate"&&serial%10===0};
     if(model){n.model=model.id;if(!npcModelAllowed(n,r,dir))delete n.model;}
     const pos=npcPoint(n),distance=Math.hypot(pos.x-g.x,pos.y-g.y);
     if(distance<band.min||distance>band.max)continue;
     const spawnBody=trafficBody(n,pos,npcHeading(n));
     if(scenery(pos).some(o=>npcContact(spawnBody,o)))continue;
     if(!avatarOccupies(g,pos,npcHeading(n),actorLength(n),actorWidth(n))&&!recoveryActors(g).some(a=>Math.hypot(a.x-pos.x,a.y-pos.y)<Math.max(13,(actorLength(n)+a.length)/2+6))&&!g.traffic.some(a=>Math.hypot(npcPoint(a).x-pos.x,npcPoint(a).y-pos.y)<Math.max(13,(actorLength(n)+actorLength(a))/2+6))){g.actorSeq=serial;g.traffic.push(n);count++;added++;break;}
    }
   }
  }
  const crossingRiders=cyclePathRidersNear(g,210).filter(p=>p.crossing||p.entering);
  const localHazards=hazardsNear(g.x,g.y,240),rough=localHazards.filter(h=>h.type==="rough"),people=crossingPeopleNear(g).concat(neighborhoodPlayNear(g,170).children.filter(p=>p.parkingFootball),playerPedestriansNear(g),staggerNear(g,185)),animals=localHazards.filter(h=>(h.type==="wildlife"||h.type==="pet")).map(h=>({h,animal:wildlife(h,now)})).filter(x=>x.animal.visible),trams=tramsNear(g,230),actors=localActors(g),claims=courtesyClaims(g,actors,now,dt);
  const zones=incidentZones(g);
  for(const p of actors)if(p.n&&!p.n.crashed&&!p.n.serviceType&&p.n.kind!=="farm")p.checkpoint=trafficCheckpoint(p.n);
  const turnObstacles=crossingRiders.length?actors.concat(crossingRiders):actors,player=actors.find(o=>o.id==="player");
  // During a menu, quiz or walk the simulator still moves traffic, but it
  // cannot open another collision. The unattended vehicle remains solid.
  const medical=activeRescueZones(g);
  const fixed=idle?[player]:[];
  if(medical)fixed.push(...medical);
  // A tow vehicle, wreck, police patrol and yard stock use separate
  // controllers and are absent from the moving NPC pair list.
  for(const o of actors)if(!o.n&&o!==player&&o.kind!=="pedestrian"&&Number.isFinite(o.a))fixed.push(o);
  const supportTruck=g.roadSupport&&roadSupportView(g)?.truck;
  if(supportTruck)fixed.push(trafficBody(supportTruck,supportTruck,supportTruck.a));
  for(const n of g.traffic){
   if(n.kind==="farm"||n.serviceType)continue;
   const horn=n.hornResponse;
   if(horn){
    n.hazardLights=now-horn.at<.68;
    if(n.crashed||n.road!==horn.road||n.dir!==horn.dir||n.pass||n.parkingTrip||n.supportPass){
     n.hornResponse=null;n.hazardLights=false;
    }
   }
   if(n.crashed){n.v=0;n.braking=true;continue;}
   if(n.parkingTrip){parkingMove(g,n,dt);continue;}
   if(n.supportPass){supportMove(g,n,dt);continue;}
   const p=npcPoint(n);
   const winter=snowCover(p.x,p.y)?winterAt(p.x,p.y,g.weather):null;
   const grip=winter?.grip??weatherTraction;
   if(n.turn){
    const gap=n.hornResponse?.alternate?hornTurnGap(n,n.turn,hornSpace(g,n,turnObstacles,people,trams)):Infinity;
    turnSpeed(n,turnObstacles,dt,grip,gap);n.blockedFor=n.v<.15?(n.blockedFor||0)+dt:0;continue;
   }
   const r=roads[n.road],q=direct(r,n.dir),left=r.len-n.d,kind=rule(r,n.dir),normal=defaultOffset(r,n),junctionAhead=!r.oneway&&(!!q.to.type||q.to.edges.length>2);
   if(!Number.isFinite(n.lateral))n.lateral=normal;
   const limit=R.speedLimit(r.tag,npcTrainingVehicle(n))||50;let target=(n.kind==="emergency"?Math.min(limit+18,r.urban?65:100):n.kind==="cycle"?19:n.kind==="bus"?Math.min(limit,32):n.kind==="pirate"?limit+18:Math.min(limit,r.motorway?105:r.expressway?95:r.ramp?45:r.urban?42:72))/3.6;
   if(n.kind==="cycle")target=Math.min(target,n.column?cycleColumn.speed:6.1);
   if(n.model||n.learner!==undefined)target=Math.min(target,npcTrainingVehicle(n).top/3.6);
   if(n.learner!==undefined)target=Math.min(target,(r.urban?30:55)/3.6);
   for(const machine of g.traffic)if(machine.kind==="farm"&&machine.crossing&&machine.road===r.id){const gap=(n.dir===1?machine.d:r.len-machine.d)-n.d-actorLength(n)/2-3;if(gap>-actorLength(n))target=Math.min(target,Math.sqrt(5*grip*Math.max(0,gap)));}
   target*=.80+.20*grip;
   let driveScale=1;
   if(winter){
    // Look down this vehicle's own lane, including the verge of the next
    // ice patch. The driver's surface can be entirely different.
    let aheadGrip=grip;
    for(const advance of [18,42,68]){
     if(advance>left)break;
     const pos=lane(r,n.dir,n.d+advance,n.lateral);
     aheadGrip=Math.min(aheadGrip,winterAt(pos.x,pos.y,g.weather,true).grip);
    }
    const slope=mountainGrade(winter,q.a)+roadSlope(r,n.dir===1?n.d:r.len-n.d,q.a);
    const blend=(1-weatherTraction)*(1-winter.snow),pace=Math.sqrt(aheadGrip+blend);
    target*=pace*(1-Math.min(.18,Math.abs(slope)*winter.snow*2.5));
    driveScale=clamp(Math.sqrt(grip+blend)-4*slope*winter.snow,.25,1.08);
   }
   const red=kind==="light"&&light(q.to,now,r)!=="green"&&!n.reckless,wait=kind==="stop"&&(n.wait||0)<.9&&!n.reckless;
   let exit=left<85?plannedExit(n,q,now):null;
   if(n.hornResponse&&!n.hazardLights&&!horn.pulling&&!horn.alternate&&left<30){
    const next=!red&&!wait&&left>2.5&&!zones.length&&!workControl(r,n.dir,n.d,now,actors,n.id,actorLength(n))&&publicCarriageway(r)&&!r.ramp&&!r.motorway&&!r.expressway&&!r.feature.roundabout&&q.to.edges.length>2&&hornExit(n,q,exit,actors,now,hornSpace(g,n,turnObstacles,people,trams));
    if(next){n.nextRoad=next.r.id;horn.alternate=true;exit=next;}
    else n.hornResponse=null;
   }
   if(r.feature.roundabout&&exit&&!exit.r.feature.roundabout){
    const occupied=exitQueueBlocked(exit,actors,n.id,actorLength(n),actorWidth(n),left/Math.max(n.v,2.5),n.kind);
    if(occupied)exit=ringNext(q.to)||exit;
   }
   const turnAngle=exit?ang(exit.a-q.a):0;
   n.junctionSignal=r.feature.roundabout?(exit&&!exit.r.feature.roundabout?1:0):exit?.r.feature.roundabout?0:left<45&&Math.abs(turnAngle)>.45&&Math.abs(turnAngle)<2.7?Math.sign(turnAngle):0;
   if(r.feature.roundabout)target=Math.min(target,5*Math.sqrt(grip));
   else if(exit?.r.feature.roundabout)target=Math.min(target,Math.sqrt(grip*(4.5*4.5+5*Math.max(0,left-6))));
   // Slow before turning, instead of carrying straight-road speed into a junction.
   if(n.junctionSignal){const corner=n.kind==="bus"?3.5:n.kind==="cycle"?3.8:4.5;target=Math.min(target,Math.sqrt(grip*(corner*corner+2*2.5*Math.max(0,left-6))));}
   const junction=left<85?junctionReason(r,n.dir,n.d,n.v,actors,n.id,exit,actorLength(n),now,actorWidth(n)):null;
   // Even a reckless driver will brake for a blocked exit or occupied junction.
   const courtesy=claims[q.to.id],courtesyHold=!!courtesy&&courtesy.owner!==n.id&&left<85;
   const conflict=courtesyHold||junction&&(!n.reckless||junction==="queue"||junction==="occupied"),stopAt=Math.max(approachStopDistance(r,n.dir),junction==="occupied"?actorLength(n)/2+Math.max(...q.to.edges.filter(e=>e!==r).map(e=>e.width/2),0)+.6:0);
   if(left<85&&(red||wait||conflict))target=Math.min(target,Math.sqrt(Math.max(0,6*grip*(left-stopAt))));
   if(wait&&!red&&left<=stopAt+.5&&n.v<.2)n.wait=(n.wait||0)+dt;
   for(const c of crossingsOnRoad(r)){
    const dist=(n.dir===1?c.u:r.len-c.u)-n.d;
    // Long buses need more than a car's seven metres to clear the
    // near rail. Once committed, keep driving out of the tram corridor.
    const stop=Math.max(7,actorLength(n)/2+4.2);
    if(dist>=stop-.4&&dist<60&&trams.some(t=>t.line===c.line&&Math.abs(t.y-c.y)<18+t.v*2.7)){
     target=Math.min(target,Math.sqrt(Math.max(0,6*grip*(dist-stop))));
    }
   }
   const busRoute=n.kind==="bus"?busRoutes[n.route]:null,leg=busRoute?.legs[n.routeIndex],stop=leg?.stop!==undefined?busStops[leg.stop]:null;
   let desired=normal,atBus=false;
   if(n.kind==="garbage"){
    target=Math.min(target,18/3.6);
    const collection=housingRoutes[n.route]?.stops.find(s=>s.road===r.id);
    if(collection&&!n.served){
     const gap=collection.d-n.d;
     if(gap>=-.7)target=Math.min(target,Math.sqrt(3*Math.max(0,gap)));
     if(Math.abs(gap)<.7&&n.v<.2){
      atBus=true;n.d=collection.d;n.dwell=(n.dwell||0)+dt;n.collecting=collection.bin;target=0;
      if(n.dwell>=8){g.binEmptied??={};for(const id of [collection.bin,collection.bin+1])g.binEmptied[id]=now;n.served=true;n.dwell=0;n.collecting=null;atBus=false;target=1;}
     }else if(gap<-.7){n.served=true;n.collecting=null;}
    }
   }
   if(stop&&!n.served){
    const dist=stop.d-n.d,bay=r.width/2+1.35;
    if(dist>=-1&&dist<36/grip){desired=busBayPose(n,r)?.lateral??normal;target=Math.min(target,Math.sqrt(Math.max(0,4*grip*(dist-.15))));if(dist>1&&dist<24)n.signal=1;}
    if(dist<=.7&&dist>=-1&&n.v<.35){atBus=true;n.d=stop.d;n.v=0;n.dwell=(n.dwell||0)+dt;desired=bay;target=0;n.signal=n.dwell>=9?-1:0;
     const mergeBlocked=busMergeBlocked(r,n,actors,grip);
     if(n.dwell>=12&&!mergeBlocked){n.served=true;n.dwell=0;desired=normal;target=5/3.6;atBus=false;}
    }else if(dist< -1)n.served=true;
   }
   if(n.kind==="bus"&&n.served){desired=busBayPose(n,r)?.lateral??normal;if(Math.abs(desired-normal)<.15)n.signal=0;else n.signal=-1;}
   const pedestrianStop=pedestrianYield(r,n.dir,n.d,actorLength(n),people,grip,actorWidth(n),n.lateral);
   target=Math.min(target,pedestrianStop.cap);
   const busYield=busYieldLeader(r,n,p,actors);
   if(busYield)target=Math.min(target,followingCap(n.v,busYield,false,false,grip));
   // Drivers may change lane and overtake; cautious drivers require a clear view and space.
   const incident=incidentControl(g,r,n,actors,zones);
   if(!incident&&n.learner===undefined&&n.kind!=="bus"&&n.kind!=="garbage"&&n.kind!=="cycle"&&n.kind!=="emergency"){
    const candidate=actors.filter(o=>o.id!==n.id&&o.road===r.id&&o.dir===n.dir&&(()=>{const rel=relative(r,n.dir,p,o);return rel.ahead>8&&rel.ahead<55&&Math.abs(projection(r,o.x,o.y).side*n.dir-normal)<r.width*.55&&o.v+1.7<target;})()).sort((a,b)=>relative(r,n.dir,p,a).ahead-relative(r,n.dir,p,b).ahead)[0];
    if(!n.hornResponse&&!n.pass&&!busYield&&!Number.isFinite(pedestrianStop.stop)&&!red&&!wait&&!conflict&&(!junctionAhead||left>Math.max(65,n.v*8+20))&&candidate&&!passStartBlocked(r,n.dir,p,actors,n.id,n.v,candidate)&&passZone(r,n.dir,n.d)&&!passSpace(r,n.dir,p,actors,n.id,n.v,candidate,actorLength(n))&&clearLeft(r,n.dir,p,actors,n.id,Math.max(95,target*6))){
     n.pass={id:candidate.id,age:0};n.signal=-1;
    }
    if(n.pass){
     n.pass.age+=dt;const o=actors.find(o=>o.id===n.pass.id),rel=o?relative(r,n.dir,p,o):null;
     if(Number.isFinite(pedestrianStop.stop)||red||wait||conflict||junctionAhead&&left<Math.max(50,n.v*6+20)||!passZone(r,n.dir,n.d)||n.pass.age>18||!o||o.road!==r.id||rel.ahead< -10)n.pass.returning=true;
     const danger=passThreat(r,n.dir,p,actors,n.id,n.v,actorLength(n));
     const marking=markingAhead(r,n.dir,n.d)<=Math.max(12,n.v*4);
     if(danger||marking){n.pass.returning=true;n.pass.aborting=true;}
     if(n.pass.returning){
      n.signal=1;const clear=returnLaneClear(r,n.dir,p,actors,n.id,n.v,actorLength(n));
      desired=clear?normal:n.lateral;
      // Do not cut into an occupied lane; brake rather than accelerate.
      if(danger||marking)target=Math.min(target,clear?n.v:0);
       // Finish the merge before the junction, even if the destination lane is occupied.
       if(junctionAhead&&Math.abs(n.lateral-normal)>.2)target=Math.min(target,Math.sqrt(Math.max(0,4*grip*(left-12))));
      if(clear&&Math.abs(n.lateral-normal)<.12){n.pass=null;n.signal=0;}
     }
     else{desired=-r.width*.25;/* Never override a red light, queue or pedestrian braking cap. */}
    }
   }
   if(n.kind==="emergency"){if(rescueCorridor(r,n,p,actors,left))desired=0;else if(Math.abs(n.lateral)<normal-.15&&!returnLaneClear(r,n.dir,p,actors,n.id,n.v,actorLength(n)))desired=n.lateral;}
   else if(!atBus){const yieldTo=rescueYield(r,n,p,actors);if(yieldTo){if(n.pass)n.pass.returning=true;else desired=yieldTo.desired;target=Math.min(target,yieldTo.target);}}
   // A stopped car angled slightly towards the centre can leave a rideable
   // strip at the edge. Keep the full rider on asphalt and yield to its users.
   if(n.kind==="cycle"&&!n.column&&!g.signal&&Math.abs(g.v)<.05&&!g.trailerState&&
      left>24&&n.d>24&&Math.hypot(p.x-g.x,p.y-g.y)<14&&Math.abs(ang(g.a-q.a))<.22){
    const carSide=projection(r,g.x,g.y).side*n.dir,theta=g.a-q.a;
    const span=(vehicle(g.index).width*Math.abs(Math.cos(theta))+playerLength(g)*Math.abs(Math.sin(theta)))/2;
    const outside=carSide+span+actorWidth(n)/2+.48;
    if(carSide>0&&n.lateral>carSide&&outside>desired&&outside<=r.width/2-actorWidth(n)/2-.15){
     const edge=lane(r,n.dir,n.d,outside);
     if(!actors.some(o=>o.id!==n.id&&o.id!=="player"&&Math.hypot(o.x-edge.x,o.y-edge.y)<(actorLength(n)+(o.length||4.5))/2+.5))desired=outside;
    }
   }
   const work=workControl(r,n.dir,n.d,now,actors,n.id,actorLength(n));
   if(work){target=Math.min(target,work.limit/3.6);if(work.stop)target=Math.min(target,Math.sqrt(Math.max(0,6*grip*(work.gap-.5))));else if(work.zone.kind!=="shoulder"&&!n.pass)desired=work.lateral;}
   if(incident){n.pass=null;desired=incident.lateral;target=Math.min(target,incident.cap);n.signal=incident.signal;}
   if(n.kind==="emergency"&&Math.abs(g.x-p.x)<95&&Math.abs(g.y-p.y)<95&&Math.cos(g.a-q.a)>.85){
    const rel=relative(r,n.dir,p,g),side=projection(r,g.x,g.y).side*n.dir;
    const halfWidth=(actorWidth(n)+vehicle(g.index).width)/2+.3;
    const length=(actorLength(n)+playerLength(g))/2,closing=Math.max(0,n.v-g.v);
    if(rel.ahead> -length-2&&rel.ahead<length+Math.max(10,closing*3+n.v*.8)&&Math.abs(side-desired)<halfWidth){
     if(Math.abs(side-n.lateral)>Math.abs(side-desired))desired=n.lateral;
     if(Math.abs(side-n.lateral)<halfWidth)target=Math.min(target,followingCap(n.v,{gap:rel.ahead-length,v:Math.max(0,g.v)},false,false,grip));
    }
   }
   let hornMove=null,hornStop=Infinity;
   if(n.hornResponse){
    if(work||incident||desired!==normal){n.hornResponse=null;n.hazardLights=false;}
    else if(n.hazardLights)target=0;
    else if(horn.alternate){
     const curve=exit&&left<11&&turnConnector(r,n.dir,exit,n);
     if(now-horn.at<1.25)target=0;
     if(curve&&Number.isFinite(hornTurnGap(n,curve,hornSpace(g,n,turnObstacles,people,trams))))hornStop=Math.max(0,curve.start-n.d-.25);
    }else{
     hornMove=hornYield(n,q,now,actors,hornSpace(g,n,turnObstacles,people,trams));
     if(hornMove){
      desired=n.lateral;n.junctionSignal=hornMove.signal;target=Math.min(target,hornMove.cap);
     }else n.hornResponse=null;
    }
   }
   const lateralStep=(n.kind==="bus"?1.1:1.65)*dt,oldLateral=n.lateral;
   n.lateral=(incident?null:busBayPose(n,r)?.lateral)??(n.lateral+clamp(desired-n.lateral,-lateralStep,lateralStep));
   if(n.lateral!==oldLateral&&Math.abs(g.x-p.x)<32&&Math.abs(g.y-p.y)<32){
    const playerSide=projection(r,g.x,g.y).side*n.dir;
    if(Math.abs(n.lateral-playerSide)<Math.abs(oldLateral-playerSide)){
     const next=lane(r,n.dir,n.d+n.v*dt,n.lateral);
     if(playerContact(g,next,q.a,actorLength(n)+.4,actorWidth(n)+.5))n.lateral=oldLateral;
    }
   }
   const lanePoint=npcPoint(n);
   // While emerging from the bay, watch the destination lane before the
   // actual lateral position reaches it.
   const merging=n.kind==="bus"&&n.served&&Math.abs(n.lateral-normal)>.15&&!!stop;
   const leader=followingLeader(r,n.dir,merging?lane(r,n.dir,n.d,normal):lanePoint,actors,n.id,actorLength(n),180,n.kind==="cycle"?n:null);
   if(n.kind==="cycle"&&actors.some(o=>o.id!==n.id&&o.v===0&&o.road===r.id&&Math.hypot(o.x-p.x,o.y-p.y)<17))target=Math.min(target,2);
   if(leader)target=Math.min(target,followingCap(n.v,leader,r.motorway||r.expressway,n.kind==="pirate",grip));
   function ahead(o){const rel=relative(r,n.dir,lanePoint,o),gap=(n.kind==="bus"?8:n.kind==="cycle"?2.8:5.5)+(o.kind==="bus"?3:0);if(rel.ahead>0&&Math.abs(rel.side)<(n.kind==="emergency"?(actorWidth(n)+actorWidth(o.n||o))/2+.35:n.kind==="cycle"?1.1:2.2))target=Math.min(target,Math.sqrt(Math.max(0,6*grip*(rel.ahead-gap))));}
   for(const o of actors)if(o.id!==n.id&&o.id!==leader?.id&&!(r.feature.roundabout&&roads[o.road]?.feature.roundabout))ahead(o);
   for(const c of people)if(c.crossing||c.entering)ahead(c);
   for(const rider of crossingRiders)ahead(rider);
   for(const h of rough)if(h.r===r){
    const delta=(n.dir===1?h.d:r.len-h.d)-n.d;
    if(delta>=-h.length/2&&delta<90)target=Math.min(target,Math.sqrt((35/3.6)**2+4*grip*Math.max(0,delta-h.length/2)));
   }
   for(const {h,animal} of animals)if(h.r===r)target=Math.min(target,animalYield(r,n.dir,n.d,actorLength(n),h,animal,grip));
   const recoveryGap=crossRoadRecoveryGap(n,r,lanePoint,zones);
   if(Number.isFinite(recoveryGap))target=Math.min(target,Math.sqrt(5*grip*Math.max(0,recoveryGap-1)));
   // Leave room for the student to steer out. Limit NPC travel as well
   // as speed on long idle ticks. The player's own motion can still crash.
   const opposing=opposingPlayerGap(r,n,lanePoint,player);
   const reserve=hornMove?.creep&&Math.abs(g.v)<.2?3:opposingSpace(player.length);
   let clearance=Math.min(hornStop,Math.max(0,opposing-reserve));
   const dispatch=g.accident?.dispatch;
   if(n.kind==="emergency"&&dispatch?.road===r.id&&dispatch.dir===n.dir&&Number.isFinite(dispatch.stop)&&Array.isArray(dispatch.units)){
    const slot=dispatch.units.indexOf(n.id);
    if(slot>=0)clearance=Math.min(clearance,Math.max(0,dispatch.stop-slot*11-n.d));
   }
   const barriers=scenery(lanePoint);
   let projected;
   for(const row of [fixed,barriers])for(const parked of row){
    const look=row===barriers?Math.min(34,4+n.v*n.v/(6*grip)):medical?.includes(parked)?12+n.v*n.v/8:6;
    const reach=actorLength(n)*.5+(parked.length+parked.width)*.5+Math.max(look,n.v*dt+1)+2;
    if(Math.abs(parked.x-lanePoint.x)>reach||Math.abs(parked.y-lanePoint.y)>reach)continue;
    const body=projected??=trafficBody(n,lanePoint,npcHeading(n)),heading=body.a;
    for(const b of body.bodies||[body])for(const wall of parked.bodies||[parked]){
     if(npcContact(b,wall))continue; // free an older save that is already touching
     const d=contactInterval(b,wall,-Math.cos(heading),-Math.sin(heading),reach);
     // Only plan braking within this lane. A wall beyond a bend may
     // align with the approach while remaining clear of the turn.
     if(d&&(row!==barriers||d.enter<=Math.min(look,left)))clearance=Math.min(clearance,Math.max(0,d.enter-.28));
    }
   }
   if(Number.isFinite(clearance))target=Math.min(target,Math.sqrt(5*grip*clearance));
   const braking=Math.max(followingBrake(n.v,leader),Number.isFinite(pedestrianStop.stop)?clamp(n.v*n.v/(2*Math.max(.15,pedestrianStop.stop-.25)),4.8,8.5):0);
   // Hold the pedal at a signal and in a stationary queue. Once stopped,
   // deceleration alone cannot distinguish holding the brake from release.
   n.braking=target<n.v-.15||target<.1&&(!!n.hornResponse||n.kind!=="cycle"&&n.v<.25);
   n.blockedFor=target<.15&&n.v<.2&&!red&&!wait&&!atBus&&!Number.isFinite(pedestrianStop.stop)?(n.blockedFor||0)+dt:0;
   n.v=target>n.v?Math.min(target,n.v+(n.kind==="cycle"?.8:n.kind==="bus"?.95:1.6)*driveScale*dt):Math.max(target,n.v-Math.min(braking,n.kind==="cycle"?6:n.kind==="bus"?7:8.5)*grip*dt);
   if(!atBus){
    const mustMerge=junctionAhead&&n.pass&&Math.abs(n.lateral-normal)>.2;
    const travel=Math.min(clearance,recoveryGap,Math.max(0,pedestrianStop.stop),mustMerge?Math.min(n.v*dt,Math.max(0,left-12)):n.v*dt);
    if(travel<n.v*dt)n.v=travel/dt;
    if(hornMove)hornSteer(n,hornMove,travel);
    const connector=exit&&left<10&&!red&&!wait&&!conflict&&!n.pass?turnConnector(r,n.dir,exit,n):null;
    if(connector&&n.d<=connector.start+1e-6&&n.d+travel>=connector.start){
     const remaining=Math.max(0,n.d+travel-connector.start);
     n.turn=connector;n.d=connector.start;n.junctionSignal=connector.signal;moveTurn(n,remaining);continue;
    }
    n.d+=travel;
   }
   if(n.d>=r.len){
    const next=exit||plannedExit(n,q,now);n.nextRoad=null;
    if(next){const remaining=Math.max(0,n.d-r.len);enterRoad(n,next,remaining);}
    else if(!r.oneway){n.dir=-n.dir;n.d=0;n.wait=0;n.pass=null;n.signal=0;n.lateral=defaultOffset(r,n);}else{n.d=r.len;n.v=0;}
   }
  }
  g.traffic=g.traffic.filter(n=>!n.parkingFinished);
  for(const n of g.traffic){
   const v=n.serviceType==="freight"?vehicle(truckIndex):n.learner!==undefined?vehicle(n.trainingIndex):null;
   if(!v?.trailer)continue;
   const p={...npcPoint(n),a:npcHeading(n)},prior=actors.find(o=>o.n===n);
   if(prior)prior.bodies=combinationBodies(prior,v,n.trailerState);
   n.trailerState=trailerStep(n.trailerState?.pose||prior||p,p,v,n.trailerState);
  }
  npcCollisionStep(g,actors,scenery,trams.length?fixed.concat(trams):fixed);roadSupportTick(g,dt);adrEncounterTick(g);
  return actors;
 }
 function advanceWorld(g,dt,tickAid=true){dt=clamp(dt,0,.25);g.worldT=(Number.isFinite(g.worldT)?g.worldT:g.t||0)+dt;tickSignal(g,dt);stepTraffic(g,dt,false,true);pedestrianTrafficTick(g,dt);if(tickAid)tickAccident(g,dt);tickPolice(g,dt);}
 function playerPass(g,cur,dt){
  if(Number.isInteger(cur.r.feature.practicePad)){g.wrong=0;g.wrongFlag=false;g.pass=null;g.passWarning="";g.passDanger="";return;}
  if(cur.detour){g.passWarning="Jedź wyznaczonym objazdem · do 20 km/h.";return;}
  const r=cur.r,dir=cur.dir,d=dir===1?cur.u:r.len-cur.u,side=cur.side*dir,onLeft=side<-.45,actors=localActors(g).filter(o=>o.id!=="player"),p={x:g.x,y:g.y};
  g.passWarning="";g.passDanger="";
  const work=workControl(r,dir,d,g.worldT);
  if(work&&work.zone.kind!=="shoulder"&&Math.abs(cur.u-work.zone.d)<work.zone.length/2+35&&Math.abs(side-work.lateral)<1.65){g.wrong=0;g.wrongFlag=false;g.pass=null;return;}
  const passingMe=actors.find(o=>o.road===r.id&&o.dir===dir&&o.n?.pass?.id==="player"&&!o.n.pass.returning);
  if(passingMe)g.passWarning="Uwaga: inny pojazd Cię wyprzedza. Nie zwiększaj prędkości.";
  const candidate=actors.filter(o=>o.road===r.id&&o.dir===dir&&o.v>.2&&o.v<Math.abs(g.v)+2&&relative(r,dir,p,o).ahead>=-5&&relative(r,dir,p,o).ahead<55).sort((a,b)=>relative(r,dir,p,a).ahead-relative(r,dir,p,b).ahead)[0];
  const signalled=signalEvidence(g)===-1;
  const blocked=candidate&&signalled&&!g.pass?(passStartBlocked(r,dir,p,actors,"player",Math.max(0,g.v),candidate)||passSpace(r,dir,p,actors,"player",Math.max(0,g.v),candidate,playerLength(g))):null;
  if(blocked==="ahead-signal")g.passWarning="Nie rozpoczynaj wyprzedzania — pojazd przed Tobą sygnalizuje manewr.";
  else if(blocked==="rear-pass")g.passWarning="Nie rozpoczynaj wyprzedzania — pojazd z tyłu już wyprzedza lub sygnalizuje manewr.";
  else if(blocked==="speed")g.passWarning="Nie rozpoczynaj wyprzedzania — zbyt mała różnica prędkości.";
  else if(blocked==="sight")g.passWarning="Nie rozpoczynaj wyprzedzania — zbyt krótki widoczny odcinek drogi.";
  else if(blocked==="marking")g.passWarning="Nie rozpoczynaj wyprzedzania — wzniesienie i linia podwójna ciągła P-4.";
  else if(blocked==="approach")g.passWarning="Nie rozpoczynaj wyprzedzania — pojazd z przeciwka zbliży się przed zakończeniem manewru.";
  if(onLeft&&!g.pass&&candidate&&signalled&&!blocked&&passZone(r,dir,d)&&clearLeft(r,dir,p,actors,"player",Math.max(90,Math.abs(g.v)*7)))g.pass={id:candidate.id,age:0,road:r.id,cleared:false};
  if(g.pass){g.pass.age+=dt;const o=actors.find(o=>o.id===g.pass.id);if(o&&relative(r,dir,p,o).ahead<-9)g.pass.cleared=true;
   if(g.pass.road===r.id&&onLeft&&passThreat(r,dir,p,actors,"player",Math.max(0,g.v),playerLength(g))){
    g.pass.aborting=true;
    const clear=returnLaneClear(r,dir,p,actors,"player",Math.max(0,g.v),playerLength(g));
    g.passDanger=clear?"Pojazd z przeciwka — przerwij wyprzedzanie i bezpiecznie wróć na prawy pas.":"Pojazd z przeciwka — zwolnij, prawy pas zajęty; nie zajeżdżaj drogi.";
    g.passWarning=g.passDanger;
   }
   if(g.pass.road===r.id&&onLeft&&!g.passDanger&&markingAhead(r,dir,d)<=Math.max(12,Math.max(0,g.v)*4)){
    g.pass.aborting=true;
    const clear=returnLaneClear(r,dir,p,actors,"player",Math.max(0,g.v),playerLength(g));
    g.passDanger=clear?"Wzniesienie / P-4 — zakończ manewr przed linią, wróć na prawy pas.":"Wzniesienie / P-4 — zwolnij, prawy pas zajęty; nie zajeżdżaj drogi.";
    g.passWarning=g.passDanger;
   }
   if(!onLeft&&(g.pass.cleared||g.pass.aborting)||g.pass.age>22||g.pass.road!==r.id)g.pass=null;
  }
  const valid=!!g.pass&&passZone(r,dir,d);
  if(onLeft&&g.pass&&!clearLeft(r,dir,p,actors,"player",35)){if(!g.passDanger)g.passWarning="Niebezpieczne wyprzedzanie — pojazd z przeciwka!";if(!g.wrongFlag){fault(g,25,"Wyprzedzanie bez dostatecznej przestrzeni (art. 24 PoRD)","Zaczekaj z wyprzedzaniem, aż przeciwny pas będzie wolny.");g.wrongFlag=true;}}
  for(const o of actors.filter(o=>o.kind==="cycle"&&o.road===r.id&&o.dir===dir&&Math.abs(g.v)>o.v+.3)){
   const rel=relative(r,dir,p,o),gap=Math.abs(rel.side)-(vehicle(g.index).width||1.85)/2-.325;
   if(Math.abs(rel.ahead)<3.4&&gap<1&&g.cycleGap!==o.id){fault(g,20,"Zbyt mały odstęp przy wyprzedzaniu rowerzysty (min. 1 m — art. 24 ust. 2 PoRD)","Zwiększ odstęp boczny od rowerzysty. Jeśli brakuje miejsca, jedź za nim.");g.cycleGap=o.id;}
   if(Math.abs(rel.ahead)>12&&g.cycleGap===o.id)g.cycleGap=null;
  }
  const bus=actors.find(o=>o.kind==="bus"&&r.urban&&o.road===r.id&&o.dir===dir&&busMergeIntent(o)&&relative(r,dir,p,o).ahead>0&&relative(r,dir,p,o).ahead<30);
  if(bus){g.passWarning="Autobus sygnalizuje włączenie się do ruchu — zwolnij.";if(relative(r,dir,p,bus).ahead<8&&Math.abs(g.v)>3&&g.mergeFlag!==bus.id){fault(g,15,"Brak umożliwienia włączenia się autobusu z przystanku (art. 18 PoRD)","Zwolnij i zostaw miejsce autobusowi, który sygnalizuje wyjazd.");g.mergeFlag=bus.id;}}
  else g.mergeFlag=null;
  if(!r.oneway&&!r.station&&!r.feature.siteAisle&&Math.min(cur.u,r.len-cur.u)>=8&&onLeft&&Math.abs(g.v)>1&&!valid){g.wrong+=dt;if(g.wrong>.65&&!g.wrongFlag){fault(g,25,"Jazda lewym pasem bez bezpiecznego wyprzedzania (art. 16 i 24 PoRD)","Wróć na prawy pas, gdy możesz to zrobić bezpiecznie.");g.wrongFlag=true;}}
  else if(!onLeft){g.wrong=0;g.wrongFlag=false;}
 }
 function hitActor(g,o,a,len,width){const dx=g.x-o.x,dy=g.y-o.y,long=dx*Math.cos(a)+dy*Math.sin(a),lat=-dx*Math.sin(a)+dy*Math.cos(a);return Math.abs(long)<len/2+1.6&&Math.abs(lat)<width/2+.85;}
 function atStation(g){return Math.abs(g.v)<.12&&!!locate(g.x,g.y,g.a)?.r.station&&!!stations.find(s=>Math.hypot(s.x-g.x,s.y-g.y)<10);}
 function refuel(g){if(g.fuelQuiz)return false;return F.refuel(g,atStation(g),Math.abs(g.v)<.12);}
 // Fuel reward is deliberately isolated from the game/bank point quizzes.
 // A complete set must be answered correctly; wrong or skipped answers
 // cannot buy fuel or earn points, and a failed set is not repeated.
 function fuelQuizAvailable(g){return !g.done&&!g.tow&&!g.gameWon&&!g.roadQuiz&&!g.practiceExam&&!accidentActive(g)&&!policeHold(g)&&g.mission?.phase!=="quiz"&&atStation(g)&&g.fuel<F.capacityOf(g)-.01;}
 function fuelQuizSet(g,random=Math.random,attempt=1,previous=[]){
  let seen=Array.isArray(g.fuelQuizSeen)?g.fuelQuizSeen.filter(i=>Number.isInteger(i)&&i>=0&&i<preparationOffset):[];
  let pool=Array.from({length:preparationOffset},(_,i)=>i).filter(i=>!seen.includes(i)&&!previous.includes(i));
  if(pool.length<3){seen=previous.slice();pool=Array.from({length:preparationOffset},(_,i)=>i).filter(i=>!previous.includes(i));}
  const take=arr=>arr.splice(clamp(Math.floor(random()*arr.length),0,arr.length-1),1)[0];
  const ids=Array.from({length:3},()=>take(pool)),orders=ids.map(()=>{const p=[0,1,2];return Array.from({length:3},()=>take(p));});
  g.fuelQuizSeen=[...new Set(seen.concat(ids))];g.fuelQuiz={ids,orders,index:0,correct:0,attempt,station:stations.find(s=>Math.hypot(s.x-g.x,s.y-g.y)<10)?.n};return true;
 }
 function fuelQuizStart(g,random=Math.random){if(g.fuelQuiz||!fuelQuizAvailable(g))return false;return fuelQuizSet(g,random);}
 function fuelQuizQuestion(g){
  const p=g.fuelQuiz,row=p&&roadQuizBank[p.ids[p.index]];if(!row)return null;
  const order=p.orders[p.index];return {number:p.index+1,total:3,attempt:p.attempt,correctCount:p.correct,text:row[0],options:order.map(i=>row[i+1]),correct:order.indexOf(0),explanation:row[1]+(row[5]?" "+row[5]:"")};
 }
 function fuelQuizCancel(g){g.fuelQuiz=null;}
 function fuelQuizAnswer(g,choice,random=Math.random){
  const p=g.fuelQuiz,q=fuelQuizQuestion(g);if(!p||!q||!Number.isInteger(choice)||choice< -1||choice>2)return null;
  if(!fuelQuizAvailable(g)||!stations.some(s=>s.n===p.station&&Math.hypot(s.x-g.x,s.y-g.y)<10)){fuelQuizCancel(g);return {cancelled:true};}
  const ok=choice===q.correct;p.correct+=Number(ok);p.index++;
  const result={ok,explanation:q.explanation,correct:p.correct,number:p.index,complete:p.index===3,retry:false,refueled:false};
  if(!result.complete)return result;
  if(p.correct===3){g.fuelQuiz=null;result.refueled=F.refuel(g,atStation(g),Math.abs(g.v)<.12,true);return result;}
  fuelQuizSet(g,random,p.attempt+1,p.ids);result.retry=true;return result;
 }
 function restoreFuelQuiz(g,s){g.fuelQuiz=null;g.fuelQuizSeen=Array.isArray(s?.fuelQuizSeen)?[...new Set(s.fuelQuizSeen.filter(i=>Number.isInteger(i)&&i>=0&&i<preparationOffset))]:[];}
 // Station layout derived from the existing connected forecourt lane.
 // Keep the clear lane, place pumps at its edge and choose the outward
 // side for the cashier without relocating the GPS/refuelling position.
 const cpnCache=new Map();
 function cpnGeometry(st){
  if(cpnCache.has(st.n))return cpnCache.get(st.n);
  const roadsHere=roadsNear(st.x,st.y,65),r=roadsHere.filter(r=>r.station&&r.name==="Stacja paliw "+st.n).sort((a,b)=>projection(a,st.x,st.y).dist-projection(b,st.x,st.y).dist)[0];
  if(!r)return null;
  const a=r.a,half=r.width/2,c=Math.cos(a),s=Math.sin(a),at=(u,v)=>({x:st.x+c*u-s*v,y:st.y+s*u+c*v});
  const clearance=(p)=>Math.min(...roadsHere.filter(q=>q!==r).map(q=>projection(q,p.x,p.y).dist-q.width/2),50);
  const sideScore=side=>{let score=0;for(const u of [-6,0,6])for(const v of [half+3,half+8,half+13]){const p=at(u,v*side);score+=Math.min(20,clearance(p));if(urbanParcelAt(p.x,p.y,2)||landAt(p.x,p.y)==="water")score-=40;}return score;};
  const side=sideScore(1)>sideScore(-1)?1:-1,geo={a,side,half,at,pumps:[-5,5],width:Math.min(24,r.len-6),roofHeight:4.9,shop:null};
  // The kiosk is an actual compact building off every carriageway.
  for(const offset of [half+8,half+11,half+14,half+17]){
   const pts=[[-5,-3],[-5,3],[5,-3],[5,3],[0,0]].map(([u,v])=>at(u,side*offset+v));
   if(pts.every(p=>clearance(p)>1&&projection(r,p.x,p.y).dist>half+.5&&!urbanParcelAt(p.x,p.y,1)&&landAt(p.x,p.y)!=="water")){geo.shop={u:0,v:side*offset,l:10,w:6};break;}
  }
  cpnCache.set(st.n,geo);return geo;
 }
 const SIGNAL_SECONDS=5,SIGNAL_GRACE=2;
 function signal(g,d){g.signal=g.signal===d?0:d;g.signalAt=g.t;g.signalElapsed=0;g.signalGrace=0;g.lastSignal=0;}
 function signalAge(g){return Number.isFinite(g.signalElapsed)?g.signalElapsed:Math.max(0,g.t-g.signalAt);}
 // Only automatic expiry gets a short assessment grace. Manual cancellation
 // or an opposite signal overrides it; the actual lamps turn off at 5 s.
 function signalEvidence(g){return g.signal||((g.signalGrace||0)>0?g.lastSignal||0:0);}
 function tickSignal(g,dt){
  if(!g.signal){g.signalGrace=Math.max(0,(g.signalGrace||0)-dt);if(g.signalGrace<1e-9){g.signalGrace=0;g.lastSignal=0;}return;}
  g.signalElapsed=signalAge(g)+dt;
  if(g.signalElapsed>=SIGNAL_SECONDS-1e-9){g.lastSignal=g.signal;g.signalGrace=Math.max(0,SIGNAL_GRACE-Math.max(0,g.signalElapsed-SIGNAL_SECONDS));g.signal=0;g.signalElapsed=0;}
 }
 function hazardLights(g){return !!g.accident;}
 function blink(g){return hazardLights(g)?(g.worldT%0.8<.4):!!g.signal&&signalAge(g)%0.8<.4;}
 // §86 ust. 5: P-4 prohibits driving over or onto either solid stripe.
 // Approximate tyre contact geometry in world metres; never treat the body overhang as a tyre.
 function p4Contact(r,g,previous){
  if(!r?.crest)return false;
  const v=vehicle(g.index),two=["moped","motorcycle"].includes(v.type),tire=two?.065:(v.physical?.tireWidth??.23)/2;
  // Slab intersection of swept wheel centre with each finite painted stripe expanded by tyre radius.
  function touches(a,b,offset){
   let lo=0,hi=1;
   for(const [start,end,min,max] of [[a[0],b[0],r.crest.start-tire,r.crest.end+tire],[a[1],b[1],offset-.065-tire,offset+.065+tire]]){
    const d=end-start;if(Math.abs(d)<1e-9){if(start<min||start>max)return false;continue;}
    const p=(min-start)/d,q=(max-start)/d;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));if(lo>hi)return false;
   }return true;
  }
  const before=combinationWheels(previous,v,previous.trailerState),after=combinationWheels(g,v,g.trailerState);
  for(let i=0;i<before.length;i++){
   const a=projection(r,before[i].x,before[i].y),b=projection(r,after[i].x,after[i].y);
   for(const offset of [-.12,.12])if(touches([a.t,a.side],[b.t,b.side],offset))return true;
  }return false;
 }
 function assessP4(g,previous,old,cur){
  if(cur?.propertyAccess){g.markingWarning="";g.markingContact=null;return;}
  if(cur&&worksByRoad.get(cur.r)?.some(z=>z.kind!=="shoulder"&&Math.abs(cur.u-z.d)<z.length/2+35)){g.markingWarning="";g.markingContact=null;return;}
  const moved=Math.hypot(g.x-previous.x,g.y-previous.y);
  g.markingWarning="";
  const candidates=[...new Set([old?.r,cur?.r].filter(r=>r?.crest))];
  if(!candidates.length){g.markingContact=null;return;}
  const hit=candidates.find(r=>p4Contact(r,g,previous));
  if(hit&&moved>1e-6){
   g.markingWarning="P-4: nie najeżdżaj na podwójną linię ciągłą ani jej nie przekraczaj.";
   if(g.markingContact!==hit.id){fault(g,15,"Najechanie lub przejechanie przez P-4 (podwójna linia ciągła)","Prowadź pojazd po swojej stronie podwójnej linii ciągłej.");g.markingContact=hit.id;}
  }
  // Keep the episode latched until the vehicle has cleared the painted zone;
  // avoid scoring again for the rear axle or while standing still.
  const latched=candidates.find(r=>r.id===g.markingContact);
  if(latched&&!hit&&moved>1e-6){
   const p=projection(latched,g.x,g.y),angle=g.a-latched.a,len=playerLength(g),v=vehicle(g.index);
   const lateral=Math.abs(Math.sin(angle))*len*.5+Math.abs(Math.cos(angle))*v.width*.5+.25;
   const longitudinal=Math.abs(Math.cos(angle))*len*.5+Math.abs(Math.sin(angle))*v.width*.5+.25;
   if(Math.abs(p.side)>lateral||p.t+longitudinal<latched.crest.start||p.t-longitudinal>latched.crest.end)g.markingContact=null;
  }
  if(!hit&&cur?.r.crest&&Math.abs(g.v)>.1){
   const d=cur.dir===1?cur.u:cur.r.len-cur.u,ahead=markingAhead(cur.r,cur.dir,d);
   if(ahead<=Math.max(25,Math.abs(g.v)*3)&&Math.abs(cur.side)<cur.r.width*.5)g.markingWarning=ahead>0?"Za "+Math.ceil(ahead)+" m P-4 — pozostań na swoim pasie.":"P-4 — pozostań na swoim pasie.";
  }
 }

 // Original training questions based on gov.pl/poradnikbezpieczenstwa/pierwsza-pomoc
 // and gov.pl/web/zdrowie/sposob-udzielania-pierwszej-pomocy-w-wybranych-naglych-wypadkach.
 const aidBank=[["Na jezdni leży ranny, a pojazdy nadal przejeżdżają blisko niego. Co robisz najpierw?",["Oceniam zagrożenie, zabezpieczam siebie i organizuję wezwanie pomocy.","Wbiegam na jezdnię, by zbadać oddech przed oceną ruchu.","Przenoszę rannego bez sprawdzania, czy mogę bezpiecznie podejść."],"Ratownik musi ocenić miejsce zdarzenia, aby sam nie stać się ofiarą."],["Na miejscu wypadku potrzebna jest pomoc medyczna i policja. Jaki numer wybierzesz, aby zgłosić całe zdarzenie?",["112.","999, a następnie osobno zgłoszę wszystkie pozostałe służby.","997, ponieważ zdarzenie dotyczy drogi."],"112 umożliwia skoordynowanie pomocy wszystkich potrzebnych służb; 999 to numer ratownictwa medycznego."],["Dzwonisz na 112 z drogi poza miastem. Nie znasz adresu, ale widzisz słupek kilometrowy. Jak zgłosisz wypadek?",["Podam numer drogi, kilometr, kierunek, rodzaj zdarzenia i stan rannych; odpowiem na pytania.","Podam najbliższe miasto i numer telefonu, resztę pozostawię lokalizacji automatycznej.","Najpierw podam dane pojazdów, a dokładną lokalizację dopiero po ich ustaleniu."],"Dokładne położenie i stan rannych pomagają szybko dobrać i skierować pomoc."],["Dorosły leży nieruchomo, nie widać reakcji na otoczenie. Jak oceniasz przytomność?",["Zwracam się do niego i delikatnie dotykam ramion; potem oceniam oddech.","Najpierw sprawdzam tętno przez dłuższy czas, a potem próbuję go obudzić.","Najpierw podnoszę go do pozycji siedzącej, by sprawdzić reakcję."],"Sprawdź reakcję, następnie prawidłowy oddech; nie przemieszczaj bez potrzeby."],["Dorosły nie reaguje i wykonuje tylko pojedyncze nieregularne westchnienia. Co robisz?",["Wzywam pomoc, rozpoczynam RKO i stosuję AED, gdy jest dostępne.","Uznaję westchnienia za prawidłowy oddech i czekam na ratowników.","Czekam na całkowite ustanie wszystkich ruchów oddechowych przed RKO."],"Nieregularne westchnienia mogą być oddechem agonalnym, nie prawidłowym oddechem."],["Wykonujesz uciski klatki piersiowej dorosłego podczas RKO. Jakie tempo utrzymujesz?",["100–120 na minutę.","80–90 na minutę.","130–140 na minutę."],"Zalecane tempo ucisków to 100–120/min, z pełnym odciążaniem klatki."],["Prowadzisz standardowe RKO dorosłego i możesz wykonywać oddechy ratownicze. Jaki cykl stosujesz?",["30 uciśnięć i 2 oddechy.","15 uciśnięć i 2 oddechy.","30 uciśnięć i 5 oddechów."],"Standardowy cykl dorosłego to 30:2; jeśli nie możesz wykonywać oddechów, kontynuuj uciski."],["Podczas ucisków klatki drugi świadek przynosi AED. Jak organizujecie jego użycie?",["Włączamy AED, przygotowujemy elektrody, ograniczamy przerwy i wykonujemy polecenia.","Przerywamy uciski przez cały czas przygotowania elektrod, niezależnie od poleceń.","Czekamy z podłączeniem AED do zakończenia kilku kolejnych cykli RKO."],"Użyj AED możliwie szybko; nie dotykaj osoby podczas analizy i wyładowania."],["Ranny ma silnie krwawiącą ranę bez wbitego przedmiotu. Jakie jest właściwe pierwsze działanie?",["Bezpośredni mocny ucisk rany odpowiednim materiałem, organizując pomoc.","Najpierw uniesienie kończyny bez ucisku, aby ocenić ilość krwi.","Najpierw dokładne płukanie rany, zanim założę opatrunek."],"Bezpośredni ucisk ogranicza utratę krwi; wzywaj pomoc i stosuj instrukcje dyspozytora."],["W ranie znajduje się wbity duży przedmiot, a wokół niego pojawia się krwawienie. Co robisz?",["Nie wyjmuję go, stabilizuję i uciskam wokół zgodnie z sytuacją, wzywam pomoc.","Wyjmuję go tylko częściowo, aby łatwiej założyć opatrunek.","Wyjmuję go, jeśli natychmiast mogę ucisnąć ranę."],"Usunięcie wbitego przedmiotu może nasilić krwawienie i uszkodzenia."],["Po wypadku podejrzewasz uraz kręgosłupa, ranny oddycha prawidłowo, a miejsce jest bezpieczne. Co robisz?",["Ograniczam przemieszczanie i monitoruję oddech, zapewniając wezwanie pomocy.","Od razu sadzam go, żeby ułatwić oddychanie mimo braku wskazań.","Przenoszę na inne podłoże przed oceną dalszego stanu."],"Nie przemieszczaj bez konieczności; bezpieczeństwo i drożność dróg oddechowych mają pierwszeństwo."],["Ranny po urazie jest przytomny, drży i marznie. Czeka na karetkę. Jak pomagasz?",["Chronię przed wychłodzeniem, okrywam i monitoruję stan.","Rozgrzewam przez wysiłek, jeśli nadal może samodzielnie się poruszać.","Podaję gorący napój bez oceny urazów i stanu."],"Uraz może sprzyjać wychłodzeniu; chroń rannego i obserwuj stan."],["Poszkodowany początkowo odpowiadał, teraz przestaje reagować. Co zrobisz?",["Ponownie ocenię reakcję i oddech, powiadomię dyspozytora i podejmę właściwe działania.","Pozostanę przy wcześniejszej ocenie, skoro karetka już jedzie.","Rozpocznę uciski bez sprawdzenia, czy oddech jest prawidłowy."],"Stan może się zmienić; ponowna ocena decyduje o dalszej pomocy."],["Przy wypadku stoi kilka osób, nikt nie rozpoczął wezwania służb. Jak podzielisz zadania?",["Wyznaczę konkretną osobę do 112, inną do AED lub zabezpieczenia, jeśli jest bezpieczne.","Poproszę wszystkich jednocześnie o wezwanie pomocy bez przydzielania innych zadań.","Najpierw sam wykonam wszystkie czynności, mimo dostępnych świadków."],"Jasny podział zadań ogranicza opóźnienie i powielanie pracy."],["Ranny z podejrzeniem urazu leży w aucie, a pojawia się bezpośrednie zagrożenie pożarem. Kiedy można go przemieścić?",["Gdy jest to konieczne dla bezpieczeństwa lub ratowania życia, bez narażania ratownika.","Dopiero po całkowitym potwierdzeniu braku urazu kręgosłupa.","Gdy przeszkadza w dojeździe innym autom, nawet bez zagrożenia dla życia."],"Bezpośrednie zagrożenie lub potrzeba RKO może uzasadniać przemieszczenie mimo ryzyka urazu."]];

 // Collision energy is measured from relative velocity along the contact
 // normal. Opposing speeds add, equal-speed traffic has no closing impact.

 // Local render inputs stay in world coordinates. Their identity never
 // depends on frame rate, camera detail or screen-space rounding.
 function visualMaterials(x,y,lamps=[],night=0){
  const lights=night>.001?lamps.map(l=>({id:l.id??l.road??l.x+':'+l.y,x:l.hx??l.x,y:l.hy??l.y,z:l.height||8,power:night,d:(l.hx??l.x)-x,e:(l.hy??l.y)-y}))
   .filter(l=>l.d*l.d+l.e*l.e<30*30).sort((a,b)=>a.d*a.d+a.e*a.e-b.d*b.d-b.e*b.e).slice(0,2):[];
  const nearby=[];
  for(const site of urbanSitesNear(x,y,78))for(const b of site.buildings){
   const dx=Math.max(b.x-x,0,x-b.x-b.w),dy=Math.max(b.y-y,0,y-b.y-b.h),d=dx*dx+dy*dy;
   if(d>=78*78||d<.25||b.height<2)continue;
   nearby.push({x:b.x,y:b.y,w:b.w,h:b.h,height:b.height,color:b.wall||'#adb6ae',d});
  }
  nearby.sort((a,b)=>a.d-b.d||a.x-b.x||a.y-b.y);
  const probes=nearby.slice(0,2),stamp=[...lights.flatMap(l=>[l.x,l.y,Math.round(l.power*32)]),...probes.flatMap(b=>[b.x,b.y,b.w,b.h,b.height,b.color])].join('|');
  return {lights,probes,stamp,sampleStamp:stamp?Math.round(x*2)+"|"+Math.round(y*2)+"|"+stamp:""};
 }
 function lampShadow(caster,lamp){
  const x=caster.x,y=caster.y,a=caster.a||0,L=caster.length||.5,W=caster.width||.48,H=Math.max(.15,caster.height||1.7),base=caster.z||0;
  const lx=lamp.hx??lamp.x,ly=lamp.hy??lamp.y,lz=lamp.height||lamp.z||8,dist=Math.hypot(x-lx,y-ly),power=clamp(lamp.power??1,0,1);
  if(dist>28||lz<=base+H+.5||!power)return null;
  const fade=(1-dist/28)**2,powerAt=power*fade/(1+dist*dist*.004);
  if(powerAt<.014)return null;
  const points=[],cx=Math.cos(a),sy=Math.sin(a);
  for(const z of [base,base+H])for(const u of [-L/2,L/2])for(const v of [-W/2,W/2]){
   const px=x+cx*u-sy*v,py=y+sy*u+cx*v,k=(lz-base)/(lz-z);
   points.push({x:lx+(px-lx)*k,y:ly+(py-ly)*k});
  }
  points.sort((a,b)=>a.x-b.x||a.y-b.y);
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),lower=[],upper=[];
  for(const p of points){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
  for(const p of points.slice().reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
  const polygon=lower.slice(0,-1).concat(upper.slice(0,-1));
  return {points:polygon.map(p=>[p.x,p.y,base+.015]),alpha:Math.min(.16,powerAt*.17),light:{x:lx,y:ly,z:lz}};
 }

 function impactMass(o){
  if(Number.isFinite(o.massKg))return clamp(o.massKg,o.movable ? .5 : 70,60000);
  // The same vehicle must carry the same inertia when parked, driven by
  // traffic or borrowed by the player. Visual profiles omit the mass.
  const v=o.street||o.learner!==undefined?vehicle(o.trainingIndex):o.serviceType==='freight'?vehicle(truckIndex):
   o.index!==undefined?vehicle(o.index):o.model?R.vehicles.find(v=>v.model===o.model):null;
  if(v)return clamp(v.mass*1000,70,60000);
  // Simulation weights for service actors without a selectable model.
  switch(o.kind){
   case 'tram':return 18000;
   case 'emergency':return [1650,3600,14500][o.service]||1650;
   case 'bus':return 10000;
   case 'freight':return 24000;
   case 'truck':case 'garbage':return 16000;
   case 'tow':return o.heavyRecovery?14500:4500;
   case 'farm':return o.combine?10500:6000;
   case 'cycle':return 100;
   case 'motorcycle':case 'motorcyclist':return 220;
   case 'moped':return 150;
   default:return 1200;
  }
 }
 function impactSpan(o,nx,ny){
  const f=Math.cos(o.a||0),s=Math.sin(o.a||0);
  return .5*((o.length||4.5)*Math.abs(nx*f+ny*s)+(o.width||1.85)*Math.abs(ny*f-nx*s));
 }
 function impactRecord(a,b,bearing=null){
  // Resolve the two actual contacting panels of an articulated vehicle.
  // A rectangle spanning the entire rig fills the open side of the hitch
  // and loses the outside rear corner on a turn. Keep the velocity in the
  // tractor's frame while measuring the collision in the panel's frame.
  if(a.bodies||b.bodies){
   let best=-Infinity,pa,pb;
   for(const p of a.bodies||[a])for(const q of b.bodies||[b]){
    let overlap=Infinity;
    for(const t of [p.a,p.a+Math.PI/2,q.a,q.a+Math.PI/2]){
     const nx=Math.cos(t),ny=Math.sin(t);
     overlap=Math.min(overlap,impactSpan(p,nx,ny)+impactSpan(q,nx,ny)-Math.abs((q.x-p.x)*nx+(q.y-p.y)*ny));
    }
    if(overlap>best){best=overlap;pa=p;pb=q;}
   }
   const panel=(o,p)=>({x:p.x,y:p.y,a:p.a,length:p.length,width:p.width,massKg:impactMass(o),
    v:o.v,driftSlip:p.a-o.a+(o.driftSlip||0)});
   const hit=impactRecord(panel(a,pa),panel(b,pb),bearing);
   hit.partA=pa.part;hit.partB=pb.part;
   for(const [p,d] of [[pa,hit.a],[pb,hit.b]])if(p.part){
    d.panel={part:p.part,x:p.x,y:p.y,a:ang(p.a),length:p.length,width:p.width};
   }
   return hit;
  }
  const aa=a.a||0,ba=b.a||0,dx=b.x-a.x,dy=b.y-a.y;
  let axis={x:Math.cos(aa),y:Math.sin(aa)},least=Infinity;
  for(const t of [aa,aa+Math.PI/2,ba,ba+Math.PI/2]){
   const x=Math.cos(t),y=Math.sin(t);
   const overlap=impactSpan(a,x,y)+impactSpan(b,x,y)-Math.abs(dx*x+dy*y);
   if(overlap<least){least=overlap;const sign=dx*x+dy*y<0?-1:1;axis={x:x*sign,y:y*sign};}
  }
  if(Number.isFinite(bearing))axis={x:Math.cos(bearing),y:Math.sin(bearing)};
  // A sliding car is still tested against its rotated footprint, while
  // the impulse depends on the velocity vector at the instant of contact.
  const va=aa-(a.driftSlip||0),vb=ba-(b.driftSlip||0);
  const avx=(a.v||0)*Math.cos(va),avy=(a.v||0)*Math.sin(va),bvx=(b.v||0)*Math.cos(vb),bvy=(b.v||0)*Math.sin(vb);
  const normal=Math.max(0,(avx-bvx)*axis.x+(avy-bvy)*axis.y),relative=Math.hypot(avx-bvx,avy-bvy);
  const ma=impactMass(a),mb=impactMass(b),reduced=ma*mb/(ma+mb),energy=.5*reduced*normal*normal;
  // Overlap of the two silhouettes on the contact tangent. Its midpoint is
  // a signed lever arm, so clipping a corner twists the chassis while a
  // centred head-on hit does not. The rigid body solver retains contact poses.
  const tx=-axis.y,ty=axis.x,offset=dx*tx+dy*ty;
  const ra=impactSpan(a,tx,ty),rb=impactSpan(b,tx,ty);
  // A slanted bumper meets the other panel at a corner. Use the vertex
  // supporting the normal there, and the overlap midpoint for flat faces.
  const corner=(o,t)=>{
   const c=Math.cos(t)*axis.x+Math.sin(t)*axis.y,s=Math.cos(t)*tx+Math.sin(t)*ty;
   return Math.min(Math.abs(c),Math.abs(s))<.025?null:
    .5*((o.length||4.5)*Math.sign(c)*s-(o.width||1.85)*Math.sign(s)*c);
  };
  const ca=corner(a,aa),cb=corner(b,ba),lo=Math.max(-ra,offset-rb),hi=Math.min(ra,offset+rb);
  const centre=clamp(ca??(cb==null?(lo+hi)/2:offset-cb),lo,hi);
  const damage=(o,m,other,nx,ny,lever)=>{
   const speed=normal*Math.sqrt(other/(m+other)),severity=clamp(1-Math.exp(-((speed/14)**2)),.008,.98);
   const inertiaPerKg=((o.length||4.5)**2+(o.width||1.85)**2)/12;
   const yawRate=clamp(normal*other/(m+other)*lever/inertiaPerKg,-2.6,2.6);
   return {severity,angle:ang(Math.atan2(ny,nx)-(o.a||0)),side:(-nx*Math.sin(o.a||0)+ny*Math.cos(o.a||0))<0?-1:1,
    yawRate,lever:clamp(lever,-12,12),impactKmh:relative*3.6,normalKmh:normal*3.6,deltaKmh:normal*other/(m+other)*3.6,energyKJ:energy/1000};
  };
  return {a:damage(a,ma,mb,axis.x,axis.y,clamp(centre,-ra,ra)),b:damage(b,mb,ma,-axis.x,-axis.y,clamp(offset-centre,-rb,rb)),normal,relative,energyKJ:energy/1000,
   x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,nx:axis.x,ny:axis.y,vx:(avx*ma+bvx*mb)/(ma+mb),vy:(avy*ma+bvy*mb)/(ma+mb)};
 }
 // Save contact in the car's local frame. Each strip covers the tangent
 // interval swept across the panel, so a scrape follows the car when it turns.
 function recordScuff(o,angle,lever,slide,normal,now,part){
  if(!o||![angle,lever,slide,normal,now].every(Number.isFinite)||Math.abs(slide)<.4)return;
  const d=o.damage??={severity:0,side:Math.sin(angle)<0?-1:1};
  const marks=d[part==="trailer"?"trailerScuffs":"scuffs"]??=[],prev=marks[marks.length-1],u=clamp(lever,-12,12);
  const radius=.095+Math.min(.72,Math.abs(slide)*.062+normal*.02);
  if(prev&&Math.abs(ang(angle-prev.angle))<.19&&Math.abs(u-prev.center)<prev.span+radius+.2&&now>=prev.at&&now-prev.at<.55){
   const lo=Math.min(prev.center-prev.span,u-radius),hi=Math.max(prev.center+prev.span,u+radius);
   prev.center=(hi+lo)/2;prev.span=Math.min(12,(hi-lo)/2);prev.at=now;
  }else{
   if(marks.length>=3)marks.shift();
   marks.push({angle:ang(angle),center:u,span:radius,at:now});
  }
 }
 function cleanDamage(raw){
  if(!raw||!Number.isFinite(raw.severity))return null;
  const d={severity:clamp(raw.severity,0,.98),side:raw.side===-1?-1:1};
  if(Number.isFinite(raw.yawRate))d.yawRate=clamp(raw.yawRate,-2.6,2.6);
  if(Number.isFinite(raw.lever))d.lever=clamp(raw.lever,-12,12);
  if(Number.isFinite(raw.hitLever))d.hitLever=clamp(raw.hitLever,-12,12);
  if(Number.isFinite(raw.priorSeverity))d.priorSeverity=clamp(raw.priorSeverity,0,d.severity);
  for(const [key,lo,hi] of [['angle',-Math.PI,Math.PI],['hitAngle',-Math.PI,Math.PI],['hitSeverity',0,.98],['impactKmh',0,600],['normalKmh',0,600],['deltaKmh',0,600],['energyKJ',0,200000],['at',0,1e12],['x',0,SIZE],['y',0,SIZE],['a',-Math.PI,Math.PI],['vx',-65,65],['vy',-65,65]])
   if(Number.isFinite(raw[key]))d[key]=clamp(raw[key],lo,hi);
  if(raw.skid===true)d.skid=true;
  const p=raw.panel;
  if(p&&["vehicle","trailer"].includes(p.part)&&[p.x,p.y,p.a,p.length,p.width].every(Number.isFinite)
   &&p.length>0&&p.length<=18&&p.width>0&&p.width<=4&&Math.hypot(p.x-d.x,p.y-d.y)<12)
   d.panel={part:p.part,x:p.x,y:p.y,a:p.a,length:p.length,width:p.width};
  for(const key of ["scuffs","trailerScuffs"])if(Array.isArray(raw[key])){
   const marks=raw[key].slice(-3).filter(s=>s&&[s.angle,s.center,s.span,s.at].every(Number.isFinite)&&s.span>0);
   if(marks.length)d[key]=marks.map(s=>({angle:clamp(s.angle,-Math.PI,Math.PI),center:clamp(s.center,-12,12),span:clamp(s.span,.05,12),at:clamp(s.at,0,1e12)}));
  }
  const m=raw.motion;
  if(m&&[m.x,m.y,m.a,m.seconds,d.x,d.y,d.a,d.at].every(Number.isFinite)&&Math.hypot(m.x,m.y)<=5&&Math.abs(m.a)<=.6&&m.seconds>0&&m.seconds<=1.25)d.motion={x:m.x,y:m.y,a:m.a,seconds:m.seconds};
  if(d.motion&&Number.isFinite(m.runUp)&&m.runUp>0&&m.runUp<m.seconds)d.motion.runUp=m.runUp;
  if(d.motion&&Number.isFinite(m.drag))d.motion.drag=clamp(m.drag,2,15);
  return d;
 }
 function applyImpact(o,record,point,now){
  const old=cleanDamage(o.damage),d={...record,hitSeverity:record.severity,hitAngle:record.angle,...(point.braking?{skid:true}:{}),at:now,x:point.x,y:point.y,a:point.a||0,vx:point.vx||0,vy:point.vy||0};
  // Keep earlier severe body damage when a later parking bump is weaker.
  if(old&&old.severity>d.severity){d.severity=old.severity;d.angle=old.angle??0;d.hitLever=d.lever||0;d.lever=old.lever||0;}
  if(old)d.priorSeverity=old.severity;
  if(old?.scuffs)d.scuffs=old.scuffs;
  if(old?.trailerScuffs)d.trailerScuffs=old.trailerScuffs;
  o.damage=d;
  const slide=Math.sqrt(Math.max(0,record.impactKmh**2-record.normalKmh**2))/3.6;
  if(slide>1&&slide>record.normalKmh/3.6*.7)recordScuff(o,record.angle,record.lever,slide,record.normalKmh/3.6,now,record.panel?.part);
  return d;
 }
 // Integrate a short two-body skid once at contact. Reserve the resting
 // footprints for traffic and recovery, and replay the SAME path at any FPS.
 // Rigs translate with their hitch angle intact. Riders retain their
 // separate fall solver anchor, while the struck car still moves.
 function impactTravel(g,a,b,hit,fixed=false){
  if(hit.relative<2.5)return null;
  const {nx,ny,normal}=hit,ma=impactMass(a.actor),mb=impactMass(b.actor);
  const velocity=o=>({x:o.v*Math.cos(o.a-(o.actor.driftSlip||0)),y:o.v*Math.sin(o.a-(o.actor.driftSlip||0))});
  const u=velocity(a),v=velocity(b),tangent=(u.y-v.y)*nx-(u.x-v.x)*ny;
  // In the contact frame each impulse changes both translation and yaw.
  // Include the inertia of both cars in the effective mass at the bumper.
  const prepare=(o,sign,part,share)=>{
   const n=o.actor,rig=n===g?vehicle(g.index):n.serviceType==="freight"?vehicle(truckIndex):
    n.street||n.learner!==undefined?vehicle(n.trainingIndex):null;
   const parts=rig?.trailer?combinationBodies(o,rig,n.trailerState):null;
   const panel=parts?.find(p=>p.part===(sign>0?hit.partA:hit.partB));
   const reach=panel?sign*((panel.x-o.x)*nx+(panel.y-o.y)*ny)+impactSpan(panel,nx,ny):impactSpan(o,nx,ny);
   const inverse=parts?0:12/(o.length**2+o.width**2);
   const anchored=n.riderFall||n===g&&["motorcycle","moped"].includes(rig?.type);
   return {o,parts,panel,reach,share,inverse,lever:part.lever,anchored};
  };
  // A wall absorbs impulse but cannot translate or spin. Keep its geometry
  // in the sweep and let the free end of the vehicle rotate away from it.
  const A=prepare(a,1,hit.a,fixed?1:mb/(ma+mb)),B=prepare(b,-1,hit.b,fixed?0:ma/(ma+mb));
  if(fixed)B.anchored=true;
  const gap=(b.x-a.x)*nx+(b.y-a.y)*ny-A.reach-B.reach;
  if(gap<-.45||gap>.6)return null;
  let kn=1,kt=1,cross=0;
  for(const {lever,share,inverse,reach} of [A,B]){
   kn+=share*inverse*lever*lever;kt+=share*inverse*reach*reach;cross-=share*inverse*lever*reach;
  }
  const rebound=.09+.23/(1+normal/6),closing=normal*(1+rebound);
  let friction=(tangent-cross*closing/kn)/(kt-cross*cross/kn);
  let j=(closing-cross*friction)/kn;
  if(Math.abs(friction)>.29*j){
   const ratio=.29*Math.sign(friction);
   j=closing/(kn+cross*ratio);friction=j*ratio;
  }
  const ix=nx*j-ny*friction,iy=ny*j+nx*friction;
  u.x-=ix*A.share;u.y-=iy*A.share;v.x+=ix*B.share;v.y+=iy*B.share;
  const speed=Math.max(Math.hypot(u.x,u.y),Math.hypot(v.x,v.y));
  if(!Number.isFinite(speed)||speed<.08)return null;
  const grip=winterAt((a.x+b.x)*.5,(a.y+b.y)*.5,g.weather,true).grip,seconds=clamp((speed+.06*normal)/(8*grip),.24,1.14);
  const travel=Math.min(.5*seconds,4.25/speed);
  const delta=(w,{o,share,inverse,lever,reach})=>{
   const yaw=clamp((j*lever-friction*reach)*share*inverse,-2.6,2.6)||0;
   if(share)o.actor.damage.yawRate=yaw;
   return {x:w.x*travel,y:w.y*travel,a:clamp(yaw*travel,-.55,.55)};
  };
  const da=delta(u,A),db=delta(v,B);
  // Reserve room for the rotating corners along the contact normal.
  // Use the same progress curve on both bodies, so this bound holds
  // throughout the skid, not just at the two final positions.
  const sweep=(o,d)=>Math.abs(d.a)*impactSpan(o,-ny,nx);
  const arc=sweep(a,da)+sweep(b,db),release=Math.min(arc,.28*normal*travel);
  if(arc>0){da.a*=release/arc;db.a*=release/arc;}
  const margin=Math.max(0,.035-gap),correction=margin+Math.max(0,release-(j-normal)*travel);
  da.x-=nx*correction*A.share;da.y-=ny*correction*A.share;
  db.x+=nx*correction*B.share;db.y+=ny*correction*B.share;
  const excluded=n=>n===a.actor||n===b.actor||n.id!=null&&(n.id===a.actor.id||n.id===b.actor.id);
  const others=[];
  if(fixed)others.push(...buildingBodies(a.x,a.y,playerLength(g)+8));
  if(a.actor!==g)others.push(...playerBodies(g));
  for(const n of g.traffic)if(!excluded(n)&&!recoveryControls(g,n.id)){
   const p=npcPoint(n);
   if(Math.hypot(a.x-p.x,a.y-p.y)<34)others.push(trafficBody(n,p,npcHeading(n)));
  }
  for(const n of parkedNear(a.x,a.y,30,g))if(!excluded(n))others.push(trafficBody(n,n,n.a));
  for(const n of recoveryActors(g))if(!excluded(n))others.push(n);
  for(const n of tramsNear(g,60))others.push({...n,length:actorLength(n),width:actorWidth(n)});
  for(const b of streetSolids(g,90)){
   if(Math.abs(a.x-b.x)<34&&Math.abs(a.y-b.y)<34)others.push(b);
  }
  for(const n of [...crossingPeopleNear(g,34),...walkersNear(g,34),...cyclePathRidersNear(g,34)])others.push({...n,a:n.a||0,length:1.4,width:.65});
  const at=(o,d,s)=>({x:o.x+s*d.x,y:o.y+s*d.y,a:ang(o.a+s*d.a)});
  const clear=p=>{
   if(p.x<0||p.y<0||p.x>SIZE||p.y>SIZE||others.some(n=>npcContact(p,n)))return false;
   // A rounded clearance probe would extend a full half-width beyond the
   // bumper and trap a vehicle at a wall. Here the exact boxes are present.
   if(fixed)return landAt(p.x,p.y)!=="water";
   const end=sign=>orientedPoint(p.x,p.y,p.a,sign*p.length*.5);
   return propertySegmentClear(end(-1),end(1),null,p.width*.5);
  };
  // Sweep each trajectory independently. A wall pinning one bumper must
  // not stop the other car rebounding into an empty lane.
  const clearance=({o,parts,anchored},d)=>{
   if(anchored)return 0;
   const distance=Math.hypot(d.x,d.y),limit=Math.min(1,4.95/Math.max(.01,distance));
   const steps=Math.max(2,Math.ceil((distance+Math.abs(d.a)*o.length*.5)*limit/.13));
   let s=0;
   for(let i=1;i<=steps;i++){
    const next=i*limit/steps;
    if(!(parts||[o]).every(p=>clear({...at(p,d,next),length:p.length,width:p.width})))break;
    s=next;
   }
   return s;
  };
  let sa=clearance(A,da),sb=clearance(B,db);
  const openA=-(da.x*nx+da.y*ny)-sweep(a,da)-margin*A.share;
  const openB=db.x*nx+db.y*ny-sweep(b,db)-margin*B.share;
  if(openA*sa+openB*sb< -1e-9){
   if(openA<0)sa=Math.max(0,-sb*openB/openA);
   else sb=Math.max(0,-sa*openA/openB);
  }
  // A vehicle sliding alongside the trailer can still meet the cab.
  // Sweep each remaining pair, shortening both paths at the same time.
  if(A.parts||B.parts){
   const moving=(p,d,s)=>({...at(p,d,s),length:p.length,width:p.width});
   const path=(o,d,s)=>s*(Math.hypot(d.x,d.y)+Math.abs(d.a)*o.length*.5);
   const steps=Math.max(2,Math.ceil((path(a,da,sa)+path(b,db,sb))/.09));
   sweepParts:for(let i=1;i<=steps;i++)for(const p of A.parts||[a])for(const q of B.parts||[b]){
    if(p===(A.panel||a)&&q===(B.panel||b))continue;
    if(npcContact(moving(p,da,sa*i/steps),moving(q,db,sb*i/steps))){
     sa*=(i-1)/steps;sb*=(i-1)/steps;break sweepParts;
    }
   }
  }
  const scale=Math.max(sa,sb);
  if(scale<1e-6)return null;
  const duration=seconds*Math.sqrt(scale),drag=clamp(duration/(travel*scale),2,15);
  return [[A,da,sa],[B,db,sb]].map(([{o,parts},d,s])=>{
   const p=at(o,d,s),actor=o.actor;
   if(fixed&&o===b)return p;
   actor.damage.motion={x:d.x*s||0,y:d.y*s||0,a:d.a*s||0,seconds:duration,drag};
   if(parts&&actor.trailerState)actor.trailerState.pose={...p};
   if(parts&&actor.street)actor.bodies=combinationBodies(p,vehicle(actor.trainingIndex),actor.trailerState);
   return p;
  });
 }
 function impactProgress(m,t){
  if(m.runUp){
   const u=clamp(t,0,m.seconds),d=m.runUp;
   return u<d?u*u/(d*m.seconds):1-(m.seconds-u)**2/((m.seconds-d)*m.seconds);
  }
  return 1-(1-clamp(t/m.seconds,0,1))**(m.drag||2);
 }
 function impactPose(p,d,now){
  if(!d||!Number.isFinite(d.at))return p;
  const t=now-d.at;if(t<0||t>1.4)return p;
  if(d.motion){
   const m=d.motion,s=impactProgress(m,t);
   if(s>=1||Math.hypot(p.x-d.x,p.y-d.y)>6)return p;
   return {...p,x:d.x+m.x*s,y:d.y+m.y*s,a:ang(d.a+m.a*s)};
  }
  // Bounded compliance and damped rebound around the authoritative contact
  // pose. Use this hit's change in velocity, never an older, deeper dent.
  const delta=Number.isFinite(d.deltaKmh)?d.deltaKmh/3.6:12*(d.hitSeverity??d.severity);
  if(t===0||delta<=0)return p;
  const fade=1-(t/1.4)**4;
  const pulse=.38*(1-Math.exp(-delta/8))*Math.sin(t*9)*Math.exp(-t*3.9)*fade;
  const twist=(d.yawRate||0)*Math.sin(t*6.8)/6.8*Math.exp(-t*3.45)*fade;
  const a=p.a+(d.hitAngle??d.angle??0);
  return {...p,x:p.x-Math.cos(a)*pulse,y:p.y-Math.sin(a)*pulse,a:p.a+twist};
 }
 // Wheel-contact strips live only in the current scene. They never
 // enlarge a player save or become part of the persistent road atlas.
 const slideTraces=new WeakMap();
 function recordSlide(g,v,loc){
  const prior=slideTraces.get(g);
  if(!loc||loc.r.feature.raceWet||roadGrip(g)<.8||Math.abs(g.driftSlip||0)<.075||g.v<4){
   if(prior)prior.wheels=null;return;
  }
  const trace=prior||{marks:[],wheels:null};
  if(!prior)slideTraces.set(g,trace);
  const wheels=combinationWheels(g,v);
  if(trace.wheels&&trace.index===g.index){
   const gap=Math.hypot(wheels[0].x-trace.wheels[0].x,wheels[0].y-trace.wheels[0].y);
   if(gap<.55)return;
   if(gap<3.2&&g.worldT-trace.at<.25){
    for(let i=0;i<2;i++)trace.marks.push({x:trace.wheels[i].x,y:trace.wheels[i].y,ex:wheels[i].x,ey:wheels[i].y,at:g.worldT});
    if(trace.marks.length>72)trace.marks.splice(0,2);
   }
  }
  trace.wheels=wheels;trace.at=g.worldT;trace.index=g.index;
 }
 // Bounded deterministic debris, only allocated around recent visible crashes.
 function impactEffects(g,now=g.worldT){
  const out={debris:[],steam:[],skids:[]},seen=new Set(),trace=slideTraces.get(g);
  if(trace&&now-trace.at<18)for(const mark of trace.marks)if(now-mark.at<18)out.skids.push(mark);
  const items=[{id:'player',damage:g.damage,length:playerLength(g),width:vehicle(g.index).width},
   ...g.traffic.filter(n=>n.damage).map(n=>({id:n.id,damage:n.damage,length:actorLength(n),width:actorWidth(n)})),g.accident?.wreck].filter(Boolean);
  for(const item of items){
   const raw=item.damage,age=now-(raw?.at??-1e8);if(!raw||seen.has(item.id)||age<0||age>25||!Number.isFinite(raw.x)||!Number.isFinite(raw.y))continue;seen.add(item.id);
   // Debris follows the struck member, not the centre of the whole rig.
   const d=raw.panel?{...raw,...raw.panel}:raw,body=raw.panel||item;
   const h=pedestrianIdentity(item.id+':'+d.at),theta=(d.a||0)+(d.hitAngle??d.angle??0),f=Math.cos(theta),s=Math.sin(theta),sev=d.hitSeverity??d.severity;
   const angle=d.hitAngle??d.angle??0;
   const reach=(Math.abs(Math.cos(angle))*(body.length||4.5)+Math.abs(Math.sin(angle))*(body.width||1.85))*.44;
   const lever=d.hitLever??d.lever??0;
   const x=d.x+f*reach-s*lever,y=d.y+s*reach+f*lever,rand=i=>((Math.imul(h+i*137,1664525)+1013904223)>>>0)/4294967296;
   const count=sev<.04?0:Math.min(36,Math.floor(3+sev*34));
   for(let i=0;i<count&&out.debris.length<90;i++){
    const r=rand(i+1),a=theta+(r-.5)*3.2,v=1+sev*(2+r*7),vz=.5+sev*(1+rand(i+72)*3.8),t=Math.min(age,1.8+sev*.9);
    // First contact starts at bumper height. The hop and frictional slide
    // both join continuously, with no jump from mid-air to the road.
    const hitSpeed=Math.sqrt(vz*vz+2*9.81*.44),flight=(vz+hitSpeed)/9.81,after=Math.max(0,t-flight);
    const slide=Math.min(.7,after),q=Math.min(t,flight)+.5*slide*(1-slide/1.4);
    const z=t<flight?.48+vz*t-4.905*t*t:.04+Math.max(0,hitSpeed*.28*after-4.905*after*after);
    out.debris.push({x:x+Math.cos(a)*v*q+(d.vx||0)*q*.1,y:y+Math.sin(a)*v*q+(d.vy||0)*q*.1,z:Math.max(.035,z),angle:a+t*(i%2?5:-4),size:i===0&&sev>.58?.8:.04+r*.10,kind:i===0&&sev>.58?'bumper':i%7===1&&sev>.25?(Math.cos(d.angle||0)<-.4?'tail-lens':'lens'):i%5===2&&sev>.42?'trim':i%3?'glass':'metal',fade:age>18?(25-age)/7:1});
   }
   const m=d.motion,q=m?impactProgress(m,age):0;
   if(m&&sev>.12&&q>.001&&Math.hypot(m.x,m.y)>.65&&winterAt(d.x,d.y,g.weather,true).grip>.75){
    // Follow actual axle paths around the rotating body. A scuff must
    // remain behind a tyre instead of extending to the eventual resting spot.
    const arc=Math.abs(m.a)>.12,span=arc?4:1;
    for(const side of [-1,1])for(const axle of arc?[-1,1]:[-1]){
     const off=side*(body.width||1.85)*.37,u=axle*(body.length||4.5)*.295;
     let p=orientedPoint(d.x,d.y,d.a,u,off);
     for(let i=1;i<=span;i++){
      const k=q*i/span,end=orientedPoint(d.x+k*m.x,d.y+k*m.y,d.a+m.a*k,u,off);
      out.skids.push({x:p.x,y:p.y,ex:end.x,ey:end.y});p=end;
     }
    }
   }
   if(sev>.48&&Math.abs(Math.cos(angle))>.5&&age<20){
    const source=m?orientedPoint(d.x+q*m.x,d.y+q*m.y,theta+m.a*q,reach,lever):{x,y};
    for(let i=0;i<5;i++){const t=(age*.63+i*.27)%1.9;out.steam.push({x:source.x+Math.sin(i*2.7+t)*.25+t*.14,y:source.y+Math.cos(i*1.9+t)*.25,z:.45+t*.8,size:.12+t*.25,alpha:(1-t/1.9)*.20*sev});}
   }
   if(sev>.12&&d.skid){const a=d.a||0,l=Math.min(17,(d.deltaKmh||0)**2/300),f=Math.cos(a),s=Math.sin(a);if(l>.25)for(const side of [-1,1])out.skids.push({x:d.x-s*side*(item.width||1.85)*.37,y:d.y+f*side*(item.width||1.85)*.37,ex:d.x-f*l-s*side*(item.width||1.85)*.37,ey:d.y-s*l+f*side*(item.width||1.85)*.37});}
  }
  return out;
 }

 function accidentActive(g){return !!g.accident&&["arrival","quiz","departure"].includes(g.accident.phase);}
 function recordRoadUserContact(g,victim,b,impact){
  g.accident.contact={v:g.v,other:victim.v||0,braking:!!g.braking,angle:impact.a.angle,normal:impact.normal,
   relativeAngle:ang((victim.a||0)-b.a+(g.driftSlip||0)),offset:impact.a.lever,trailer:b.part==="trailer",roadUser:victim.kind};
  g.accident.impact={speedKmh:Math.round(impact.relative*3.6),energyKJ:Math.round(impact.energyKJ),severity:Math.max(impact.a.severity,impact.b.severity)};
 }
 // Short braking run-out on pedestrian contact. Keep a gap for the
 // fallen body and sweep the whole car, including reversing and skids.
 function pedestrianRunout(g,v){
  const ride=vehicle(g.index),hit=g.accident.contact,speed=Math.abs(g.v);
  if(!v.arc||ride.trailer||["motorcycle","moped"].includes(ride.type)||speed<2.78||g.playerAvatar?.outside)return;
  const a=g.a-(g.driftSlip||0)+(g.v<0?Math.PI:0),c=Math.cos(a),s=Math.sin(a);
  const lead=(v.x-v.fallFromX)*c+(v.y-v.fallFromY)*s;
  const grip=winterAt(g.x,g.y,g.weather,true).grip;
  const distance=Math.min(3.95,speed*speed/(46*grip),lead-1.18);
  if(distance<.065||hit.normal<1.8)return;
  const body=playerBodies(g)[0],obstacles=pedestrianSceneBodies(g,g.x,g.y,19).slice(1);
  for(const p of [...crossingPeopleNear(g,18),...walkersNear(g,18),...cyclePathRidersNear(g,18)])
   if(p.id!==v.id)obstacles.push({...p,a:p.a||0,length:.74,width:.72});
  obstacles.push(...buildingBodies(g.x,g.y,16),...streetSolids(g,20));
  const at=d=>({...body,x:body.x+c*d,y:body.y+s*d}),steps=Math.ceil(distance/.09);
  let d=0;
  for(let i=1;i<=steps;i++){
   const next=i*distance/steps,p=at(next);
   if(obstacles.some(o=>npcContact(p,o))||["boundary","water"].includes(landAt(p.x,p.y)))break;
   d=next;
  }
  // A pole, second car or early contact with the falling actor can
  // shorten the available stroke. Keep the same limit at every FPS.
  const seconds=clamp(v.arc.contact+.17,.42,1.16),runUp=v.arc.delay;
  for(let i=1;i<=48&&d>.04;i++){
   const t=i*seconds/48,f=impactProgress({seconds,runUp},t),q=fallMotion(v,t);
   const room=(q.x-v.fallFromX)*c+(q.y-v.fallFromY)*s;
   d=Math.min(d,Math.max(0,room-.98*q.travel)/f);
  }
  if(d<.04)return;
  g.damage.motion={x:d*c,y:d*s,a:0,seconds,runUp};
  g.x+=d*c;g.y+=d*s;g.accident.x=g.x;g.accident.y=g.y;
 }
 function struckPedestrian(g,victim){
  const x=Number.isFinite(victim.x)?victim.x:g.x,y=Number.isFinite(victim.y)?victim.y:g.y;
  const actor=fallSnapshot(victim,g.worldT),origin={x,y},bodies=playerBodies(g);
  const body=bodies.slice().sort((a,b)=>pedestrianClearance(origin,a)-pedestrianClearance(origin,b))[0];
  const walk=victim.walking===false?0:clamp(victim.v??actor.gaitSpeed??0,0,3.5);
  const walker={...victim,x,y,v:walk,a:victim.a||0,length:.55,width:.55,massKg:victim.child?38:clamp(victim.massKg||75,45,135)};
  const car={...body,v:g.v,massKg:impactMass(g),driftSlip:g.driftSlip};
  // The nearest bumper, door or trailer edge supplies the outward normal.
  // At a corner, the contact direction blends both axes continuously.
  const c=Math.cos(body.a),s=Math.sin(body.a),u=(x-body.x)*c+(y-body.y)*s,w=-(x-body.x)*s+(y-body.y)*c;
  const du=u-clamp(u,-body.length*.5,body.length*.5),dw=w-clamp(w,-body.width*.5,body.width*.5);
  const dir=Math.hypot(du,dw)>.001?Math.atan2(dw,du):
   Math.abs(u)-body.length*.5>Math.abs(w)-body.width*.5?(u<0?Math.PI:0):(w<0?-1:1)*Math.PI/2;
  // Keep the pedestrian's walking velocity independent of the normal.
  const hit=impactRecord(car,walker,body.a+dir);
  recordRoadUserContact(g,victim,body,hit);
  const nx=hit.nx,ny=hit.ny,motion=g.a-(g.driftSlip||0),side=w<0?-1:1;
  const along=(Math.sin(motion)*nx-Math.cos(motion)*ny)*g.v;
  const carry=walk*Math.sin(walker.a-body.a-dir);
  const speed=Math.hypot(hit.normal,.22*along);
  const transfer=clamp(hit.b.deltaKmh/3.6,0,32);
  const horizontal=clamp(1.27+transfer*.237+Math.max(0,walk*Math.cos(walker.a-body.a-dir))*.38,1.27,6.35);
  const arc=fallArc(transfer,horizontal,actor.child?.39:.55,winterAt(x,y,g.weather,true).grip);
  const step=Math.min(5.9,arc.distance);
  const tangent=clamp((along*.148+carry*.69)*(arc.contact+arc.slide*.26),-2.35,2.35);
  applyImpact(g,hit.a,{...g,vx:hit.vx,vy:hit.vy},g.worldT);
  // Keep the patient off the vehicle and avoid sending them through a
  // parked car or a solid wall while the ambulance approaches.
  const obstacles=pedestrianSceneBodies(g,x,y,10).slice(bodies.length);
  const point=(normal,t)=>({x:x+nx*normal-ny*t,y:y+ny*normal+nx*t});
  const place=(n,t)=>{
   let p=point(n,t);
   for(let i=0;i<3;i++)for(const b of bodies)p=pedestrianOutside(p,b,.86);
   return p;
  };
  let landed=place(step,tangent);
  const clear=q=>obstacles.every(b=>pedestrianClearance(q,b)>.35);
  if(obstacles.length){
   const free=q=>{
    const steps=Math.ceil(Math.hypot(q.x-x,q.y-y)/.17);
    for(let i=1;i<=steps;i++)if(!clear({x:x+(q.x-x)*i/steps,y:y+(q.y-y)*i/steps}))return false;
    return true;
   };
   if(!free(landed)){
    outer:for(const scale of [.7,.4,.15,0])for(const offset of [0,.5,-.5,1,-1,1.65,-1.65]){
     const q=place(step*scale,tangent*scale+offset);
     if(free(q)){landed=q;break outer;}
    }
    if(!free(landed))landed=place(0,0);
   }
  }
  const fallA=Math.atan2(landed.y-y,landed.x-x);
  return {id:victim.id,kind:victim.kind,x:landed.x,y:landed.y,a:walker.a,fallA,fallFromX:x,fallFromY:y,...actor,
   impactSpeed:speed,arc,fallDuration:arc.contact+Math.max(.34,arc.slide),fallSide:side,at:g.worldT,collected:false};
 }
 function startAccident(g,safe,random=Math.random,hit=null,victim=null,fixture=null,noQuiz=false){
  if(accidentActive(g)||g.done)return false;
  g.turnAssist=null;g.turnHeld=0;
  const previous=new Set(g.aidPrevious||[]),pool=aidBank.map((_,i)=>i).filter(i=>!previous.has(i)),ids=[];
  if(g.freeDrive)noQuiz=true;
  // Rescue-only scenes retain the save schema, without drawing questions
  // or changing the previous training set. A deliberate drill is independent.
  if(noQuiz)ids.push(0,1,2);
  else for(let i=0;i<3;i++)ids.push(pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0]);
  const orders=ids.map(()=>{const a=[0,1,2];if(!noQuiz)for(let i=2;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[a[i],a[j]]=[a[j],a[i]];}return a;});
  if(!noQuiz)g.aidPrevious=ids.slice();
  g.accident={phase:noQuiz?"departure":"quiz",elapsed:0,arrivalElapsed:0,ids,orders,index:noQuiz?3:0,safe:{x:safe.x,y:safe.y,a:safe.a},x:g.x,y:g.y,a:g.a};
  if(noQuiz)g.accident.noQuiz=true;
  const ride=vehicle(g.index),riderKind=hit&&!hit.street&&!parkedById.has(hit.id)?twoWheelKind(hit):null;
  let struckBody=null;
  if(riderKind){
   const pose=npcPoint(hit),heading=npcHeading(hit),profile=classicProfile(hit.model),training=hit.learner!==undefined?vehicle(hit.trainingIndex):null;
   victim={...hit,...pose,id:hit.id,kind:riderKind,a:heading,model:hit.model||training?.model,length:actorLength(hit),width:actorWidth(hit),height:profile?.height||training?.height};
   hit.crashed=true;hit.crashAt=g.worldT;hit.v=0;hit.braking=true;hit=null;
  }
  if(victim&&["cyclist","motorcyclist"].includes(victim.kind)){
   const bike={...victim,x:Number.isFinite(victim.x)?victim.x:g.x,y:Number.isFinite(victim.y)?victim.y:g.y,
    length:victim.length||1.8,width:victim.width||.65,massKg:victim.kind==="cyclist"?95:220};
   const impact=impactRecord({...g,length:playerLength(g),width:ride.width,massKg:impactMass(g)},bike);
   recordRoadUserContact(g,bike,g,impact);
   applyImpact(g,impact.a,{...g,vx:impact.vx,vy:impact.vy},g.worldT);
   applyImpact(bike,impact.b,{...bike,vx:impact.vx,vy:impact.vy},g.worldT);
   bike.impactSpeed=Math.max(Math.abs(g.v),Math.abs(bike.v||0),impact.normal);
   g.accident.victim=makeTwoWheelFall(bike,playerBodies(g),g.worldT);
  }else if(victim?.kind==="pedestrian"){
   g.accident.victim=struckPedestrian(g,victim);
   pedestrianRunout(g,g.accident.victim);
  }
  if(hit||fixture){
   // A responder, a tram and a vehicle already on a tow truck belong to
   // their own controllers. Resolve the impact without spawning a duplicate
   // wreck or attempting to tow a moving service vehicle a second time.
   const stored=hit&&(hit.street||parkedById.has(hit.id));
   const hp=fixture||{...trafficBody(hit,stored?hit:npcPoint(hit),stored?hit.a:npcHeading(hit)),v:hit.v||0,massKg:impactMass(hit)};
   struckBody=hp;
   // Return the player's footprint to first contact, before body compression.
   if(!hp.static&&!playerContact({...g,...safe},hp,hp.a,hp.length,hp.width)){
    let lo=0,hi=1;for(let i=0;i<12;i++){const t=(lo+hi)/2,p={...g,x:safe.x+(g.x-safe.x)*t,y:safe.y+(g.y-safe.y)*t,a:safe.a+ang(g.a-safe.a)*t};if(playerContact(p,hp,hp.a,hp.length,hp.width))hi=t;else lo=t;}
    g.x=safe.x+(g.x-safe.x)*lo;g.y=safe.y+(g.y-safe.y)*lo;g.a=ang(safe.a+ang(g.a-safe.a)*lo);
   }
   const player={x:g.x,y:g.y,a:g.a,v:g.v,driftSlip:g.driftSlip,length:ride.length,width:ride.width,massKg:impactMass(g)};
   if(ride.trailer)player.bodies=playerBodies(g);
   const impact=impactRecord(player,hp);
   // Preserve measured pre-impact facts before both velocities are zeroed.
   g.accident.contact={v:g.v,other:hp.v,braking:!!g.braking,angle:impact.a.angle,normal:impact.normal,
    relativeAngle:ang(hp.a-g.a+(g.driftSlip||0)),offset:impact.a.lever,parked:!!stored||!!fixture?.parked,
    trailer:impact.partA==="trailer",otherTrailer:impact.partB==="trailer"};
   applyImpact(g,impact.a,{...g,vx:impact.vx,vy:impact.vy},g.worldT);
   g.accident.impact={speedKmh:Math.round(impact.relative*3.6),energyKJ:Math.round(impact.energyKJ),severity:Math.max(impact.a.severity,impact.b.severity)};
   Object.assign(g.accident,{x:g.x,y:g.y,a:g.a});
   if(hp.static){
    Object.assign(g.accident.contact,{static:true,object:hp.object,wall:!!hp.wall,material:hp.material});
    const ends=impactTravel(g,{...player,actor:g},{...hp,actor:hp},impact,true);
    if(ends){Object.assign(g,ends[0]);Object.assign(g.accident,ends[0]);}
   }
   if(hit){
    // Do not write session damage into the shared parking registry.
    if(parkedById.get(hit.id)===hit)hit={...hit};
    applyImpact(hit,impact.b,{...hp,vx:impact.vx,vy:impact.vy},g.worldT);
    const parked=hit.street?hit:parkedById.get(hit.id);
    const ends=impactTravel(g,{x:g.x,y:g.y,a:g.a,v:g.v,length:player.length,width:player.width,actor:g},{...hp,actor:hit},impact);
    if(ends){
     Object.assign(g,ends[0]);Object.assign(g.accident,ends[0]);
     if(!parked)hit.contactPose=ends[1];
     // A street car belongs to this save, unlike a shared parking bay.
     // Persist its new footprint before the restore overlap check.
     else if(hit.street)Object.assign(hit,ends[1]);
    }
    if(parked)g.accident.wreck={...streetWreck(hit),id:parked.id,kind:hit.kind,model:hit.model,color:hit.color,x:parked.x,y:parked.y,a:parked.a,...ends?.[1],damage:hit.damage,parked:true};
    else{hit.crashed=true;hit.v=0;hit.braking=true;g.accident.wreck=wreckSnapshot(hit);}
   }
  }
  // Keep the player's visual fall separate from the casualty and recovery
  // records. It cannot replace a pedestrian, create a second quiz or move
  // the saved vehicle. A walking-speed parking tap leaves the rider seated.
  if(!g.playerAvatar?.outside&&["motorcycle","moped"].includes(ride?.type)&&Math.max(Math.abs(g.v),g.accident.impact?.speedKmh/3.6||0)>2.5){
   const obstacles=struckBody?[struckBody]:[];
   if(victim&&Number.isFinite(victim.x)&&Number.isFinite(victim.y))obstacles.push({x:victim.x,y:victim.y,a:victim.a||0,length:victim.length||.65,width:victim.width||.55});
   const wall=homeBuildingContact(g);
   if(wall)obstacles.push({x:wall.x+wall.w/2,y:wall.y+wall.h/2,a:0,length:wall.w,width:wall.h});
   g.accident.playerFall=makeTwoWheelFall({id:"fallen-player",outfitId:"player-rider",outfit:g.outfit,kind:"motorcyclist",model:ride.model,damage:g.damage,impactSpeed:(g.accident.impact?.speedKmh||0)/3.6,x:g.x,y:g.y,a:g.a,v:g.v,length:ride.length,width:ride.width,height:ride.height,color:"#9c3842"},obstacles,g.worldT);
  }
  if(!g.accident.victim)dispatchRoadCrews(g);
  stopSlide(g);g.v=0;g.signal=0;g.signalGrace=0;g.lastSignal=0;g.braking=true;g.events.push({msg:"Kolizja — zabezpiecz miejsce. Symulacja wezwania 112 i pierwszej pomocy.",t:g.t});return true;
 }
 function accidentQuestion(g){const a=g.accident;if(a?.phase!=="quiz")return null;const q=aidBank[a.ids[a.index]];return {text:q[0],options:a.orders[a.index].map(i=>q[1][i]),number:a.index+1,result:a.answer||null};}
 function answerAccident(g,choice){
  const a=g.accident;if(a?.phase!=="quiz"||a.answer||!Number.isInteger(choice)||choice<0||choice>2)return false;
  const q=aidBank[a.ids[a.index]],correct=a.orders[a.index].indexOf(0);
  const ok=choice===correct,delta=ok?5:-1;
  a.answer={choice,correct,ok,delta,explanation:q[2]};
  g.bank=(Number.isFinite(g.bank)?g.bank:0)+delta;return ok;
 }
 function nextAccidentQuestion(g){
  const a=g.accident;if(a?.phase!=="quiz"||!a.answer)return false;
  // A wrong answer costs one training point, never a journey restart.
  delete a.answer;a.index++;if(a.index===3){a.phase="departure";a.elapsed=0;}return true;
 }
 function restoreAccidentQuiz(g){
  const a=g.accident;if(!a||g.tow||g.gameWon)return;
  for(const person of [a.victim,a.playerFall])if(person&&typeof person==="object"){
   if(!validFallArc(person.arc))delete person.arc;
   if(!validSeatedPose(person.seatedPose))delete person.seatedPose;
   if(!Number.isFinite(person.initialRoll))delete person.initialRoll;
   if(!Number.isFinite(person.poseTime))delete person.poseTime;
  }
  if(a.wreck&&twoWheelKind(a.wreck)&&!a.wreck.parked){const w=a.wreck;a.victim={...makeTwoWheelFall({...w,kind:twoWheelKind(w)},playerBodies(g),g.worldT),collected:!!w.loaded};delete a.wreck;delete a.towPlan;}
  if(a.victim){
   const p=a.ambulance;
   if(p&&(![p.x,p.y,p.a,p.exit,p.run].every(Number.isFinite)||Math.hypot(p.x-a.victim.x,p.y-a.victim.y)>34||p.limit!=null&&(!Number.isFinite(p.limit)||p.limit<0||p.limit>p.exit)||Math.abs(p.run)>35||p.exit<0||p.exit>35||![-1,1].includes(p.side)))delete a.ambulance;
   a.arrivalElapsed=clamp(Number.isFinite(a.arrivalElapsed)?a.arrivalElapsed:0,0,ambulanceTiming.ready);
   if(a.phase==="departure"&&a.victim.collected){
    a.arrivalElapsed=ambulanceTiming.ready;a.elapsed=Math.max(ambulanceTiming.loaded,a.elapsed);
   }
  }
  if(a.noQuiz){a.phase="departure";a.index=3;g.done=false;delete a.answer;delete a.feedback;}
  else if(a.phase==="failed"&&a.index<3){a.phase="quiz";delete a.answer;delete a.feedback;g.done=false;}
  else if(a.index===3&&["failed","clearing","departure"].includes(a.phase)){a.phase="departure";g.done=false;delete a.answer;delete a.feedback;}
 }
 // Intersect the four separating-axis time intervals for a relative motion
 // (vx,vy). The result is in seconds, metres or fractions of one step,
 // according to the supplied velocity. A single end sample misses grazing
 // corners and crossing two-wheelers even at 40 physics updates per second.
 function contactInterval(a,b,vx,vy,limit){
  const dx=b.x-a.x,dy=b.y-a.y,ax=Math.cos(a.a),ay=Math.sin(a.a),bx=Math.cos(b.a),by=Math.sin(b.a);
  const c=Math.abs(ax*bx+ay*by),s=Math.abs(ax*by-ay*bx);
  let enter=0,exit=limit;
  function clip(x,y,span){
   const p=dx*x+dy*y,v=vx*x+vy*y,r=span*.5-.03;
   if(Math.abs(v)<1e-9)return Math.abs(p)<r;
   const first=(-r-p)/v,last=(r-p)/v;
   enter=Math.max(enter,Math.min(first,last));exit=Math.min(exit,Math.max(first,last));
   return enter<exit;
  }
  if(clip(ax,ay,a.length+b.length*c+b.width*s)&&clip(-ay,ax,a.width+b.length*s+b.width*c)&&
     clip(bx,by,b.length+a.length*c+a.width*s)&&clip(-by,bx,b.width+a.length*s+a.width*c))return {enter,exit};
  return null;
 }
 function contactPoseAt(a,b,t){
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,a:a.a+ang(b.a-a.a)*t};
 }
 function touchDuringStep(a0,a,b0,b,end){
  const vx=(b.x-b0.x)-(a.x-a0.x),vy=(b.y-b0.y)-(a.y-a0.y);
  if(vx*vx+vy*vy<1e-8||npcContact(a0,b0))return end?1:null;
  const overlap=t=>npcContact({...a,...contactPoseAt(a0,a,t)},{...b,...contactPoseAt(b0,b,t)});
  let lo=0,hi=1;
  if(!end){
   const range=contactInterval(a0,b0,vx,vy,1);
   if(!range)return null;
   hi=(range.enter+range.exit)*.5;
   if(!overlap(hi))return null;
  }
  // Rewind BOTH moving bodies to the same instant. Rewinding only the
  // player's car fails when a fast oncoming car hits a stationary one.
  for(let i=0;i<12;i++){
   const t=(lo+hi)*.5;
   if(overlap(t))hi=t;else lo=t;
  }
  return hi;
 }
 // A walker can pass between two physics samples, or a rotating corner can
 // sweep past a shoulder without overlapping it at the end of the step.
 // Use the same time of contact as vehicles, including trailer articulation.
 const streetHistory=new WeakMap();
 function personSweep(a0,a,b0,b){
  const end=npcContact(a,b);
  if(!a0)return end?1:null;
  if(npcContact(a0,b0))return end?1:null;
  const t=touchDuringStep(a0,a,b0,b,end);
  if(t!=null)return t;
  const spin=Math.abs(ang(a.a-a0.a))*a.length+Math.abs(ang(b.a-b0.a))*b.length;
  if(spin<.018)return null;
  const hit=u=>npcContact({...a,...contactPoseAt(a0,a,u)},{...b,...contactPoseAt(b0,b,u)});
  const count=clamp(Math.ceil((spin+Math.hypot(a.x-a0.x,a.y-a0.y))/.09),3,36);
  for(let i=1;i<=count;i++)if(hit(i/count)){
   let lo=(i-1)/count,hi=i/count;
   for(let j=0;j<8;j++){const m=(lo+hi)/2;if(hit(m))hi=m;else lo=m;}
   return hi;
  }
  return null;
 }
 const quizCollisionSpeed=10/3.6;
 function staticImpact(g,from,obstruction,travel){
  const {b,t}=obstruction,ride=vehicle(g.index),speed=Math.abs(g.v);
  // Probes for route planning and pedestrians must never knock over props.
  const movable=b.movable??(b.onStrike&&[4,5,6,84,91,96].includes(b.type));
  const f=Math.max(0,t-.04/Math.max(.04,Math.abs(travel)));
  const q=contactPoseAt(from,g,f),rx=g.x-q.x,ry=g.y-q.y;
  Object.assign(g,q);
  if(ride.trailer)g.trailerState=f>0?trailerStep(from,q,ride,from.trailerState):from.trailerState;
  const id=String(b.id),object=b.object||b.label||(b.shelter?"wiata przystankowa":id.startsWith("lamp-")?"latarnia":
   id.startsWith("trunk-")?"drzewo":id.startsWith("post-")?"słupek":id.startsWith("sign-")?"znak drogowy":"przeszkoda");
  // While still attached, the foundation contributes to the effective mass
  // at the point of contact. Released pieces get their own impulse below.
  const support=supports[b.support],material=support?.material||b.material;
  const footing=b.support==='tree'?clamp(14500*((b.treeRadius||2.45)/1.55)**2,4500,60000):
   support?clamp(60*support.mass+Math.sqrt(support.work)*44,900,60000):
   b.anchored?clamp(b.massKg*(material==='concrete'?195:material==='wood'?48:86),900,60000):60000;
  const hp={...b,object,a:b.a||0,v:0,massKg:movable?(b.massKg||70):footing,material,movable,static:true};
  const a={...q,v:g.v,driftSlip:g.driftSlip,length:ride.length,width:ride.width,massKg:impactMass(g)};
  if(ride.trailer)a.bodies=playerBodies(g);
  const hit=impactRecord(a,hp),{nx,ny,normal}=hit;
  const response=b.support?strikeSupport(g,b,a,hit):b.onStrike?.(b,g,speed,hit);
  const released=(movable||response?.released)&&!response?.pinned;
  if(response?.pinned){
   hp.massKg=60000;hp.movable=false;
   Object.assign(hit.a,impactRecord(a,hp).a);
  }
  if(!released&&speed>=quizCollisionSpeed&&normal>=quizCollisionSpeed){
   startAccident(g,from,Math.random,null,null,hp);
   return;
  }
  // A glancing scrape removes only closing speed, with sliding friction.
  // A frontal tap comes to rest and can be reversed immediately.
  const slide=Math.sqrt(Math.max(0,speed**2-normal**2)),kind=slide>.45?"scrape":"touch";
  const now=g.worldT,same=g.scrape?.id===id&&now-g.scrape.last<.28;
  const panel=hit.a.panel||a,span=impactSpan(panel,nx,ny);
  g.scrape={id,at:same?g.scrape.at:now,last:now,kind,side:hit.a.side,angle:hit.a.angle,
   material:response?.material||material,broken:response?.broken,fallTime:response?.fallTime,
   x:panel.x+nx*span-ny*hit.a.lever,y:panel.y+ny*span+nx*hit.a.lever,speed,normal,slide};
  if(released){
   const m=a.massKg,ratio=m/(m+(response?.mass||hp.massKg));
   const loss=clamp(response?.absorbedJ??(.5*m*normal**2*(1-ratio**2)),0,.5*m*normal**2);
   const remaining=Math.sqrt(Math.max(0,normal**2-2*loss/m)),dv=normal-remaining;
   const inertia=(panel.width**2+panel.length**2)/12;
   const yawRate=clamp(dv*hit.a.lever/inertia,-1.8,1.8);
   Object.assign(hit.a,{severity:clamp(1-Math.exp(-2*loss/(m*196)),.002,.98),
    deltaKmh:dv*3.6,energyKJ:loss/1000,yawRate});
   g.v=Math.sign(g.v)*Math.hypot(slide,remaining);
   if(!same&&Math.abs(g.v)>1&&Math.abs(yawRate)>.006)
    g.driftYaw=clamp((g.driftYaw||0)+yawRate,-1.8,1.8);
  }
  if(!same&&normal>.45)applyImpact(g,hit.a,{...q,braking:g.braking},now);
  if(kind==="scrape")recordScuff(g,hit.a.angle,hit.a.lever,slide,normal,now,hit.partA);
  if(released)return;
  g.propertyWarning="Kontakt z przeszkodą · "+object+". Wycofaj lub omiń przeszkodę.";
  g.v=Math.sign(g.v)*Math.max(0,slide-.32*normal);
  if(Math.abs(g.v)<.2||kind==="touch"){stopSlide(g);g.v=0;g.braking=true;return;}
  // Project the remainder of the step along the wall. Recheck the whole
  // rig before sliding so that the next corner still stops it.
  const along=(ry*nx-rx*ny)*Math.min(1,Math.abs(g.v)/Math.max(.01,slide));
  const next={index:g.index,x:q.x-ny*along,y:q.y+nx*along,a:q.a};
  next.trailerState=trailerStep(q,next,ride,g.trailerState);
  if(next.trailerState?.blocked||streetImpact(next,g,true,g)){
   stopSlide(g);g.v=0;g.braking=true;
  }else Object.assign(g,next);
 }
 // Resolve light bodywork contact in the driving tick. Only a closing
 // velocity can stop the car. Sliding along the panel retains tangential
 // speed, with friction proportional to the normal load.
 function fenderContact(g,c,trams){
  const n=c.hit||c.fixture,b=c.body,car=vehicle(g.index);
  if(!n||n.crashed||!b||twoWheelKind(n)||["motorcycle","moped"].includes(car.type)||
    c.hit&&!["car","pirate","bus","learner","tow","freight","garbage","emergency","farm"].includes(n.kind))return false;
  const a={x:g.x,y:g.y,a:g.a,v:g.v,driftSlip:g.driftSlip,length:car.length,width:car.width,massKg:impactMass(g)};
  if(car.trailer)a.bodies=playerBodies(g);
  const hit=impactRecord(a,{...b,v:n.v||0,massKg:impactMass(n)}),{nx,ny,normal,relative}=hit;
  if(normal>=quizCollisionSpeed||relative>8||Math.abs(g.v)>10||Math.abs(n.v||0)>10)return false;
  // Translate the hitch and both axles together, using the panel that touched.
  const own=hit.a.panel||a,otherBody=hit.b.panel||b;
  const span=impactSpan(own,nx,ny),depth=span+impactSpan(otherBody,nx,ny)-(otherBody.x-own.x)*nx-(otherBody.y-own.y)*ny;
  if(depth<-.05||depth>.24)return false;
  const slide=Math.sqrt(Math.max(0,relative*relative-normal*normal)),now=g.worldT;
  const kind=slide>.45?'scrape':'touch',previous=g.scrape;
  // Let a compressed bumper rest just inside the SAT tolerance (.03 m).
  // Holding the accelerator then cannot bounce it back and replay the tap.
  const correction=Math.max(0,depth+(kind==='touch'?-.0299:.004));
  const pose={...g,x:g.x-nx*correction,y:g.y-ny*correction};
  if(homeBuildingContact(pose)||playerContacts(g,trams,pose).length)return false;
  const same=previous?.id===c.id&&previous.kind===kind&&now-previous.last<.28;
  g.scrape={id:c.id,at:same?previous.at:now,last:now,kind,side:hit.a.side,angle:hit.a.angle,
   x:own.x+nx*(span-correction)-ny*hit.a.lever,y:own.y+ny*(span-correction)+nx*hit.a.lever,speed:relative,normal,slide};
  if(kind==='scrape'||(!same&&normal>.45)){
   const parked=parkedById.has(n.id),other=parked?{...n,damage:cleanDamage(n.damage)}:n;
   if(!same&&normal>.45){
    applyImpact(g,hit.a,pose,now);
    applyImpact(other,hit.b,b,now);
   }
   if(kind==='scrape'){
    recordScuff(g,hit.a.angle,hit.a.lever,slide,normal,now,hit.partA);
    recordScuff(other,hit.b.angle,hit.b.lever,slide,normal,now,hit.partB);
   }
   if(parked)(g.parkedOverrides??={})[n.id]={color:n.color,model:n.model,damage:other.damage};
  }
  if(car.trailer&&g.trailerState)g.trailerState.pose={x:pose.x,y:pose.y,a:g.a};
  const heading=g.a-(g.driftSlip||0),along=Math.cos(heading)*nx+Math.sin(heading)*ny;
  const loss=Math.max(0,Math.sign(g.v)*along)*normal+Math.min(slide,.22*normal);
  g.x=pose.x;g.y=pose.y;g.v=Math.sign(g.v)*Math.max(0,Math.abs(g.v)-loss);
  if(Math.abs(g.v)<.08){g.v=0;g.braking=true;}
  return true;
 }
 function playerContacts(g,trams,bodyPose=g,prior=null){
  const contacts=[],v=vehicle(bodyPose.index),radius=19;
  const own={x:bodyPose.x,y:bodyPose.y,a:bodyPose.a,length:v.length,width:v.width};
  if(v.trailer)own.bodies=playerBodies(bodyPose);
  const oldBodies=prior&&v.trailer?combinationBodies(prior,v,prior.trailerState):null;
  // Physics reuses the start poses from the driving tick, never a mirror
  // or a previous rendered frame. The broad phase keeps distant AI cheap.
  function inspect(n,p,hit=null,moving=false){
   if(!p||Math.abs(p.x-own.x)>radius||Math.abs(p.y-own.y)>radius)return;
   const b=trafficBody(n,p,p.a??npcHeading(n));
   const end=npcContact(own,b);
   let t=1,prev=null;
   if((!end||moving||own.bodies||b.bodies)&&prior){
    prev=moving&&prior.actors?.find(o=>o.n===n)||b;
    if(Math.abs(b.x-prev.x)>8||Math.abs(b.y-prev.y)>8){if(!end)return;prev=b;}
    const max=(Math.hypot(own.length,own.width)+Math.hypot(b.length,b.width))*.5;
    if(Math.abs(b.x-own.x)>max+Math.abs(own.x-prior.x)+Math.abs(b.x-prev.x)||
       Math.abs(b.y-own.y)>max+Math.abs(own.y-prior.y)+Math.abs(b.y-prev.y))return;
    if(own.bodies||b.bodies){
     // Sweep the cab and tail independently. The open side of the hitch
     // stays passable even while the trailer swings across an adjacent lane.
     t=null;
     for(const [i,p] of (own.bodies||[own]).entries())for(const [j,q] of (b.bodies||[b]).entries()){
      const previousPanel=prev.bodies?.[j]||(b.bodies?q:prev);
      const when=personSweep(oldBodies?.[i]||prior,p,previousPanel,q);
      if(when!=null&&(t==null||when<t))t=when;
     }
    }else t=touchDuringStep(prior,own,prev,b,end);
    if(t==null)return;
   }else if(!end)return;
   const fixture=hit?null:{...b,v:n.v||0,massKg:impactMass(n),parked:!!n.parkedPatrol};
   contacts.push({id:n.id,hit,body:b,fixture,t,prev});
  }
  for(const {n,p} of yardVehicles(g))inspect(n,p);
  for(const n of recoveryActors(g))inspect({...n,recoveryBody:true},n);
  const patrol=pursuitActor(g);if(patrol)inspect(patrol,patrol);
  for(const n of parkedNear(own.x,own.y,radius,g))if(!recoveryControls(g,n.id))inspect(n,n,n.daily?null:n);
  for(const n of g.traffic)if(!recoveryControls(g,n.id))inspect(n,npcPoint(n),n,true);
  for(const n of trams)inspect(n,n);
  for(const s of around(laserCells,own.x,own.y,radius)){
   if(Math.abs(s.x-own.x)>radius||Math.abs(s.y-own.y)>radius||!enforcementActive(s,g.worldT)||streetInUse(g,"laser-"+s.id))continue;
   inspect({id:"laser-"+s.id,kind:"emergency",service:0,parkedPatrol:true},s);
  }
  const support=g.roadSupport&&roadSupportView(g);
  if(support){
   const truck=support.truck;
   inspect({...truck,id:"road-support",v:g.roadSupport.phase==="arrival"?26/3:g.roadSupport.phase==="departure"?26/5:0},truck);
  }
  // Harvesters at work are rendered in fields before joining lane traffic.
  for(const n of farmMachinesNear(g,own.x,own.y,90))if(!g.traffic.some(a=>a.id===n.id)&&!recoveryControls(g,n.id))inspect(n,n,n);
  for(const {n,p,visible,plan} of npcMedicalRescues(g))if(visible&&!plan.offScene)inspect(n,p);
  const reach=v.length+14,previous=prior&&streetHistory.get(g),next=prior&&bodyPose===g&&prior.dt>0?new Map():null;
  const step=prior?Math.hypot(prior.x-own.x,prior.y-own.y):0;
  const extras=(streetActors?.(g,reach)||[]).map(p=>p.daily!=null?p:pedestrianPose(g,p));
  const children=[...schoolChildrenNear(g,g.x,g.y,reach),...neighborhoodPlayNear(g,reach).children].filter(p=>!p.parkingFootball).map(p=>pedestrianPose(g,p));
  const people=[cyclePathRidersNear(g,reach),crossingPeopleNear(g,reach),walkersNear(g,reach),
   streetWitnesses(g),recoveryDetails(g).workers,garbageWorkers(g),support?.workers||[],extras,children];
  for(const group of people)for(const p of group){
   if(!p||p.seated||p.sunbathing||p.id==null||casualtyUnavailable(g,p.id))continue;
   const rider=p.kind==="cycle",size=rider?1.65:.55;
   if(Math.hypot(p.x-own.x,p.y-own.y)>v.length*.5+v.width+step+size+1)continue;
   const body={x:p.x,y:p.y,a:Number.isFinite(p.a)?p.a:0,length:size,width:rider?.65:.55};
   next?.set(p.id,body);
   const old=previous?.people.get(p.id),ago=(g.worldT??g.t)-previous?.time;
   // Never sweep an actor through a road when its procedural trip restarts.
   const from=old&&ago>=0&&ago<=.1&&Math.hypot(old.x-body.x,old.y-body.y)<.15+ago*8?old:body;
   let t=null;
   if(own.bodies){
    for(const [i,b] of own.bodies.entries()){
     const u=personSweep(oldBodies?.[i],b,from,body);
     if(u!=null&&(t==null||t>u))t=u;
    }
   }else t=personSweep(prior,own,from,body);
   if(t==null)continue;
   contacts.push({id:p.id,t,victim:{...p,...contactPoseAt(from,body,t),kind:rider?"cyclist":"pedestrian"}});
  }
  if(next)streetHistory.set(g,{time:g.worldT??g.t,people:next});
  if(prior&&contacts.length>1)contacts.sort((a,b)=>(a.t??1)-(b.t??1));
  return contacts;
 }
 const rescueDepartureSeconds=5;
 // All rescue participants share this clock, including a reload midway through
 // the lift. Time spent reading the questions never consumes transport time.
 const ambulanceTiming={park:3,ready:6.55,lift:1,atDoor:3.35,loaded:4.65,leave:5.5,end:8.8};
 function ambulanceStep(t,start,end){const u=clamp((t-start)/(end-start),0,1);return u*u*(3-2*u);}
 // A straight sweep is itself an oriented rectangle. Keep clearance on
 // both mirrors and bumpers, including between frames and on large ticks.
 function ambulanceSweep(p,from,to){
  return {...orientedPoint(p.x,p.y,p.a,(from+to)/2,0),a:p.a,length:6.4+Math.abs(to-from),width:2.56};
 }
 function ambulanceObstacles(g,v,planning){
  const traffic=g.traffic.filter(n=>n.id!==v.id&&!recoveryControls(g,n.id));
  const bodies=planning?pedestrianSceneBodies(g,v.x,v.y,50,[]):playerBodies(g);
  // Passing an explicit actor list suppresses street fixtures in the
  // pedestrian renderer. Keep physical posts and shelters in both the van
  // sweep and the crew's workspace, including displaced roadside signs.
  bodies.push(...locationBodies(g,v.x,v.y,50,true));
  for(const n of traffic){
   const p=npcPoint(n);if(Math.hypot(p.x-v.x,p.y-v.y)>72)continue;
   const b=trafficBody(n,p,npcHeading(n));bodies.push(...(b.bodies||[b]));
  }
  if(!planning)for(const n of parkedNear(v.x,v.y,50,g))if(!recoveryControls(g,n.id))bodies.push(trafficBody(n,n,n.a));
  for(const {n,p} of yardVehicles(g))bodies.push({...p,length:n.length,width:n.width});
  bodies.push(...recoveryActors(g));
  if(v.machine)bodies.push({...v.machine,length:2,width:1});
  for(const other of g.npcRecovery||[])if(other.medical&&other.ambulance&&!other.ambulance.offScene&&other.id!==v.id&&!other.delivered){
   const p=other.ambulance;
   bodies.push(ambulanceSweep(p,Math.min(0,-p.run),Math.max(0,-p.run)));
  }
  return bodies;
 }
 function ambulanceRoute(g){
  const a=g.accident,v=a.victim,obstacles=ambulanceObstacles(g,v,true);
  const road=locate(v.x,v.y,a.a)?.r||locate(a.x,a.y,a.a)?.r;
  const forward=road?road.a+(Math.cos(road.a-a.a)<0?Math.PI:0):a.a;
  const fall=v.fallA??v.a??forward;
  const patient={x:v.x,y:v.y,a:fall,length:2.15,width:.93};
  const blocked=b=>obstacles.some(o=>npcContact(b,o));
  const terrain=p=>["water","boundary"].includes(landAt(p.x,p.y))||railCorridor(p.x,p.y);
  let best=null,cost=Infinity;
  // Avoid crossing the patient on entry. Also budget for opening the
  // doors, rolling out a full-length stretcher and working beside it.
  function candidate(heading,side,offset,rearGap){
   const dir=road&&Math.cos(heading-road.a)<0?-1:1;
   const p={...orientedPoint(v.x,v.y,heading,3+rearGap,side*offset),a:heading};
   const body=ambulanceSweep(p,0,0);
   if(blocked(body)||terrain(p)||npcContact(body,patient))return;
   const dock={...orientedPoint(p.x,p.y,heading,-4.22,0),a:heading,length:2.48,width:2.54};
   const narrow=blocked({...dock,width:3.85});
   const clearance=sign=>{
    let d=0;
    for(;d<(sign>0?30:18);d+=2){
     const q=orientedPoint(p.x,p.y,heading,sign*(d+2),0);
     const sweep=ambulanceSweep(p,sign*d,sign*(d+2));
     if(blocked(sweep)||npcContact(sweep,patient)||terrain(q))break;
    }
    return d;
   };
   const back=clearance(-1),front=clearance(1),run=back>=8?back:-Math.min(front,10);
   const backOut=front<6&&back>front,exit=backOut?Math.min(back,10):front;
   const verge=road?Math.max(0,Math.abs(projection(road,p.x,p.y).side)+1.05-road.width*.5):0;
   const score=Math.hypot(rearGap,offset)+verge*2+(exit<8?10:0)+(run<=0?3:0)+Math.max(0,12-Math.abs(run))*.75+
    (Math.cos(heading-forward)<0?.7:0)+(blocked(dock)||npcContact(dock,patient)?32:0)+(narrow?7:0);
   if(score>=cost)return;
   // Turn the empty frame by at most 90 degrees. Its two ends are
   // interchangeable. Carry the patient head or feet first accordingly.
   const flip=Math.cos(fall-heading)<0?Math.PI:0;
   const swivel=ang(fall+flip-heading);
   for(const flank of [1,-1]){
    const beside=orientedPoint(v.x,v.y,fall,0,flank*.78);
    const distance=Math.hypot(dock.x-beside.x,dock.y-beside.y);
    let penalty=0,crossedPatient=false;
    const samples=Math.max(7,Math.ceil((distance+1.2*Math.abs(swivel))/.24));
    for(let i=0;i<=samples;i++){
     const u=i/samples,bed={x:dock.x+(beside.x-dock.x)*u,y:dock.y+(beside.y-dock.y)*u,a:heading+swivel*u,length:2.29,width:.82};
     // Reaching the patient's side is expected. Do not stop checking
     // the rest of the trolley sweep when the two footprints touch.
     if(blocked(bed)){penalty+=120;break;}
     if(!crossedPatient&&npcContact(bed,patient)){penalty+=18;crossedPatient=true;}
     if(blocked({...bed,width:1.95,length:2.57}))penalty+=7/(samples+1);
    }
    const total=score+penalty+distance*.72+Math.abs(swivel)*.42;
    if(total<cost){best={...p,side,flank,run,exit,backOut,narrow,road:road?.id??-1,dir};cost=total;}
   }
  }
  for(const reverse of [0,1]){
   const heading=ang(forward+reverse*Math.PI);
   for(const side of [1,-1])for(const offset of [2.4,3,3.85,5.15,.12])for(const gap of [2.2,3.65])candidate(heading,side,offset,gap);
  }
  // A narrow courtyard can require stopping on the crossing street.
  // Never replace a failed search with an unchecked path through cars.
  if(!best||cost>26)for(const gap of [3,5,8])for(let i=0;i<12;i++)candidate(ang(forward+i*Math.PI/6),1,2.6,gap);
  return best||{...orientedPoint(v.x,v.y,forward,9,0),a:forward,side:1,flank:1,run:0,exit:0,dir:1,road:-1,offScene:true};
 }
 function ambulanceZones(g){
  const a=g.accident,v=a?.victim;
  if(!v||!accidentActive(g))return [];
  const p=a.ambulance??=ambulanceRoute(g);
  if(p.offScene)return [];
  const arriving=(a.arrivalElapsed||0)<ambulanceTiming.park;
  // Reserve only the first few metres on departure while the user
  // reads, so traffic at a distant crossing is free to keep moving.
  const exit=(p.backOut?-1:1)*(a.phase==="departure"?p.exit:Math.min(p.exit,7));
  const areas=[ambulanceSweep(p,Math.min(0,arriving?-p.run:0,exit),Math.max(0,arriving?-p.run:0,exit))];
  const current=medicalRescue(g);
  if(current?.visible)areas.push(ambulanceSweep(current.p,0,0));
  if(!v.collected){
   const dock=orientedPoint(p.x,p.y,p.a,-4.22,0),dx=v.x-dock.x,dy=v.y-dock.y;
   areas.push({...dock,a:p.a,length:2.55,width:p.narrow?2.55:3.85});
   areas.push({x:dock.x+dx/2,y:dock.y+dy/2,a:Math.atan2(dy,dx),length:Math.hypot(dx,dy)+2.9,width:3.25});
  }
  return areas;
 }
 // Re-check moving hazards even after the route is picked. A late
 // obstruction should shorten the manoeuvre, never drag the van backwards
 // to a different point on its animation curve.
 function guardAmbulance(g,arrival,elapsed){
  const a=g.accident,v=a.victim,p=a.ambulance??=ambulanceRoute(g),T=ambulanceTiming;
  const time=a.arrivalElapsed||0,t=a.phase==="departure"?a.elapsed:0;
  if(p.offScene||((time>=T.park||arrival<=.62)&&elapsed<=T.leave))return;
  const obstacles=ambulanceObstacles(g,v,false);
  const clear=(from,to)=>!obstacles.some(o=>npcContact(ambulanceSweep(p,from,to),o));
  if(time<T.park&&arrival>.62){
   const here=-p.run*(1-clamp((time-.62)/(T.park-.62),0,1))**2;
   if(!clear(here,0)){
    if(time<=.62){a.ambulance=ambulanceRoute(g);return;}
    Object.assign(p,orientedPoint(p.x,p.y,p.a,here,0),{run:0,exit:Math.min(10,Math.abs(here)),backOut:here<0});
   }
  }
  if(elapsed<=T.leave||!p.exit)return;
  if(t<=T.leave&&!clear(0,p.backOut?-p.exit:p.exit)){
   let forward=0,back=0;
   for(;forward<p.exit&&clear(0,forward+1);forward++);
   // Only reverse over ground already swept during the approach.
   for(;back<Math.min(10,p.run)&&clear(0,-back-1);back++);
   p.backOut=forward<5&&back>forward;p.exit=p.backOut?back:forward;
  }
  const direction=p.backOut?-1:1,here=p.exit*clamp((t-T.leave)/(T.end-T.leave),0,1)**2;
  const target=p.exit*clamp((elapsed-T.leave)/(T.end-T.leave),0,1)**2;
  if(p.limit==null&&!clear(direction*here,direction*target))p.limit=here;
 }
 function medicalRescue(g){
  const a=g.accident,v=a?.victim;
  if(!v||!accidentActive(g)||![v.x,v.y].every(Number.isFinite))return null;
  const plan=a.ambulance??(a.ambulance=ambulanceRoute(g)),T=ambulanceTiming;
  const time=a.arrivalElapsed||0,t=a.phase==="departure"?a.elapsed:0;
  const incoming=clamp((time-.62)/(T.park-.62),0,1),depart=clamp((t-T.leave)/(T.end-T.leave),0,1);
  const travel=-plan.run*(1-incoming)**2+(plan.backOut?-1:1)*Math.min(plan.limit??Infinity,plan.exit*depart*depart);
  const p={...orientedPoint(plan.x,plan.y,plan.a,travel,0),a:plan.a};
  const speed=2*Math.abs(plan.run)*(1-incoming)/(T.park-.62)+(plan.limit==null?2*plan.exit*depart/(T.end-T.leave):0);
  const doors=ambulanceStep(time,T.park,T.park+.41)*(1-ambulanceStep(t,T.loaded+.2,T.leave));
  const n={kind:"emergency",service:1,id:"medical-ambulance",color:rescueServices[1].color,medical:true,v:speed,travel,hazardLights:true,
   braking:time>2.25&&t<T.leave||plan.limit!=null,reversing:incoming<1&&plan.run<0||depart>0&&!!plan.backOut,doors};
  const tail={...orientedPoint(plan.x,plan.y,plan.a,-3,0),a:plan.a};
  const dock=orientedPoint(tail.x,tail.y,plan.a,-1.22,0),inside=orientedPoint(tail.x,tail.y,plan.a,plan.offScene?6:1.22,0);
  const fall=v.fallA??v.a??plan.a,flip=Math.cos(fall-plan.a)<0?Math.PI:0;
  const beside=orientedPoint(v.x,v.y,fall,0,(plan.flank||1)*.78);
  const swivel=ang(fall+flip-plan.a),sign=flip?-1:1;
  // Ease the first and last quarter of the stroke. The trolley rolls at
  // constant speed in between, so the crew can walk it through the doors.
  function stroke(clock,start,end){
   const u=clamp((clock-start)/(end-start),0,1);
   return u<.25?u*u/.375:u>.75?1-(1-u)**2/.375:(u-.125)/.75;
  }
  function movement(clock){
   const t=clock-T.ready;
   // In a blocked courtyard the ambulance stays on the next street.
   // The crew walk the last metres with the wheels always deployed.
   const pull=stroke(clock,plan.offScene?.62:T.park+.4,T.park+1.51),reach=stroke(clock,T.park+1.51,T.ready-.16);
   const lower=ambulanceStep(clock,T.ready-.73,T.ready),lift=ambulanceStep(t,.65,T.lift+.29);
   const carry=stroke(t,T.lift+.13,T.atDoor),load=stroke(t,T.atDoor,plan.offScene?T.end:T.loaded);
   const toward=reach*(1-carry),onGround=lower*(1-lift),roll=pull*(1-load);
   const x=inside.x+(dock.x-inside.x)*roll+(beside.x-dock.x)*toward;
   const y=inside.y+(dock.y-inside.y)*roll+(beside.y-dock.y)*toward;
   const bed={x,y,a:plan.a+swivel*toward,z:.88-.635*onGround,head:sign};
   const out=ambulanceStep(clock,T.park+.28,T.park+.78),board=ambulanceStep(t,T.loaded-.39,T.loaded+.28);
   const handling=ambulanceStep(clock,T.ready-1.13,T.ready)*(1-ambulanceStep(t,.03,1.09));
   return {pull,reach,carry,load,toward,onGround,roll,bed,out,board,handling};
  }
  const clock=Math.min(time,T.ready)+t;
  const motion=movement(clock),{pull,reach,carry,load,roll,onGround,bed,toward,out,board,handling}=motion;
  const {x,y}=bed;
  // Kneel, raise clear of the ground, move laterally, then settle onto
  // the mattress before extending the undercarriage under the patient.
  const transfer=ambulanceStep(t,.15,.61);
  const patient={...v,x:v.x+(x-v.x)*transfer,y:v.y+(y-v.y)*transfer,
   z:.35*ambulanceStep(t,0,.26)+(bed.z-.35)*ambulanceStep(t,.43,.65),
   fallElapsed:time,onStretcher:ambulanceStep(t,.05,.6),a:(v.a??fall)+swivel*(toward-1)*transfer,fallA:fall+swivel*(toward-1)*transfer};
  const crew=[],unloading=plan.offScene?incoming>0&&depart<1:time>=T.park&&t<T.leave;
  // The rails, rear sill and the swinging doors define a single loading
  // corridor. Stand on the floor until clear of the bumper, then step
  // down. A blocked transfer must also clear parked and passing vehicles.
  const vehicles=unloading?ambulanceObstacles(g,v,false).filter(b=>Number.isFinite(b.a)&&Math.hypot(b.x-tail.x,b.y-tail.y)<Math.hypot(b.length,b.width)/2+13):[];
  const ca=Math.cos(plan.a),sa=Math.sin(plan.a);
  const bayPoint=(u,w)=>orientedPoint(tail.x,tail.y,plan.a,u,w);
  const baySpace=q=>[(q.x-tail.x)*ca+(q.y-tail.y)*sa,(q.y-tail.y)*ca-(q.x-tail.x)*sa];
  function clearCrew(point,side){
   const [u,b]=baySpace(point);
   // No lateral movement through the hinges. Do not let a shoulder
   // sweep out of the bay before the crew has cleared both open doors.
   const clear=(plan.narrow?1.42:1.16),gate=plan.offScene?1:ambulanceStep(-u,clear,clear+.6);
   if(gate<1)point=bayPoint(u,side*.618*(1-gate)+b*gate);
   if(!plan.offScene&&u>-.32)return point;
   for(let i=0;i<3;i++){
    let hit=false;
    for(const body of vehicles){
     if(pedestrianClearance(point,body)>=.409)continue;
     // Project radially to the same expanded rectangle on both sides
     // of a corner. A nearest-face snap makes the legs skip a frame.
     const c=Math.cos(body.a),s=Math.sin(body.a),dx=point.x-body.x,dy=point.y-body.y;
     const radius=Math.max(Math.abs(c*dx+s*dy)/(body.length/2+.42),Math.abs(c*dy-s*dx)/(body.width/2+.42));
     point=radius>.05?{x:body.x+dx/radius,y:body.y+dy/radius}:pedestrianOutside(point,body,.42);hit=true;
    }
    if(!hit)break;
    const [x,y]=baySpace(point);
    if(!plan.offScene&&x>-clear&&Math.abs(y)>.64&&Math.abs(y)<2.12)point=bayPoint(-clear,y);
   }
   return point;
  }
  // Evaluate the same continuous path on either side of this frame.
  // Even stepping round the foot of a stationary bed advances the gait.
  const before=unloading&&movement(clock-.0125),after=unloading&&movement(clock+.0125);
  if(unloading)for(const side of [-1,1]){
   const feet=side===(plan.flank||1)*sign,door=bayPoint(.59,side*.618);
   function anchor(m){
    const {bed,toward,out,board,handling}=m,walk=plan.offScene?1:out*(1-board);
    // Round the end before crossing the side rail. The medic at the
    // shoulders stays on the patient's side throughout the transfer.
    const along=-.85*(1-toward)+sign*toward*(feet?-.55-.715*Math.min(1,handling*1.29):.32);
    const round=feet?ambulanceStep(handling,.39,1):handling;
    const lateral=side*(.62+(feet?-.89:.8)*round);
    const q=orientedPoint(bed.x,bed.y,bed.a,along,lateral);
    return clearCrew({x:door.x+(q.x-door.x)*walk,y:door.y+(q.y-door.y)*walk},side);
   }
   const at=anchor(motion),prev=anchor(before),next=anchor(after);
   const [position]=baySpace(at),inBay=plan.offScene?0:ambulanceStep(position,-.62,-.01);
   const clearance=plan.offScene?0:ambulanceStep(position,-1.22,-.26);
   const vx=next.x-prev.x,vy=next.y-prev.y;
   const speed=Math.min(2.4,Math.hypot(vx,vy)/.025);
   const z=.725*inBay,hold=plan.offScene?1:out*(1-board)*(1-clearance);
   const crouch=Math.max(onGround,.34*clearance,.19*Math.sin(Math.PI*inBay));
   const bend=.08*hold+.19*onGround+.295*handling*(1-transfer);
   // Turn in mirrored arcs instead of wrapping the heading through pi
   // as the medics change from pulling backwards to pushing forwards.
   const faceRail=bed.a-side*Math.PI*.5;
   const a=faceRail+side*(feet?sign*1.12*handling:0)+side*(t>T.lift?1:-1)*Math.PI*.5*clearance;
   const ca=Math.cos(a),sa=Math.sin(a);
   const offset=(at.x-x)*Math.cos(bed.a)+(at.y-y)*Math.sin(bed.a);
   const contact=ambulanceStep(time,T.ready-.74,T.ready-.08)*(1-ambulanceStep(t,.41,.79));
   const gripZ=bed.z+.088-z;
   function grip(hand){
    // Two independent contacts on the near rail. Blend to the shoulder
    // blades or calves for the lift, then close back around the rail.
    const u=clamp(offset,-.76,.76)+side*hand*.142;
    const rail=orientedPoint(x,y,bed.a,u,side*.334);
    const support=orientedPoint(patient.x,patient.y,patient.fallA,feet?-.728:.315,sign*side*(feet?.048:.08));
    const dx=rail.x+(support.x-rail.x-sa*hand*.133)*contact-at.x;
    const dy=rail.y+(support.y-rail.y+ca*hand*.133)*contact-at.y;
    const h=gripZ+(patient.z+(feet?.119:.146)-z-gripZ)*contact;
    const rest=.944-.49*crouch;
    return [.1+(ca*dx+sa*dy-.1)*hold,hand*.223*(1-hold)+(ca*dy-sa*dx)*hold,rest+(h-rest)*hold];
   }
   const distance=(plan.offScene?0:(out+board)*.22)+(pull+load)*(plan.offScene?7.22:2.44)+(reach+carry)*Math.hypot(beside.x-dock.x,beside.y-dock.y)
    +(feet?1.24:.8)*(t===0?handling:2-handling);
   crew.push({id:"medic-"+side,x:at.x,y:at.y,a,z,inAmbulance:!plan.offScene&&position>0,role:"service",medic:true,reflective:true,
    color:"#f2602f",walking:speed>.015,gaitDistance:distance,gaitPhase:distance/1.29,gaitSpeed:speed,
    gaitAngle:speed>.015?ang(Math.atan2(vy,vx)-a):0,crouch,bend,kneel:onGround*handling,hold,gripZ,left:grip(-1),right:grip(1)});
  }
  const status=plan.offScene&&pull<1?"Ratownicy idą z noszami":plan.offScene&&carry===1?"Transport do karetki":time<T.park?"Karetka w drodze":pull<1?"Ratownicy wysuwają nosze":time<T.ready?"Ratownicy podjeżdżają z noszami":
   t<.65?"Ratownicy układają pacjenta na noszach":carry<1?"Transport do karetki":load<1?"Wprowadzanie noszy do karetki":"Odjazd karetki";
  return {n,p,plan,tail,doors,crew,patient,bed,status,strapped:ambulanceStep(t,.65,.94),standHeight:bed.z-.15,
   wheels:plan.offScene?1:ambulanceStep(roll,.33,.95),visible:incoming>0&&depart<1,showBed:unloading,
   siren:incoming>0&&incoming<1?.28+.53*incoming:depart>0?.68*(1-depart):0};
 }

 function beginWreckRecovery(g,a){
  a.recovery=createRecovery(g,a.wreck);a.towPlan=a.recovery.plan;
  // During the three first-aid questions the emergency services have
  // already secured this crash. The marshal is at the triangle before
  // the truck reverses in. Unattended roadside calls still start at the cab.
  if(a.towPlan)a.recovery.crew=crewRoute(a.recovery).path.length;
    if(/^(freight-|school-bus-)/.test(a.wreck.id))(g.serviceRepairs??={})[a.wreck.id]=g.worldT+600;
    g.traffic=g.traffic.filter(n=>n.id!==a.wreck.id);
    if(a.wreck.parked&&a.wreck.id.startsWith("street-"))g.streetParked=g.streetParked.filter(n=>n.id!==a.wreck.id);
    else if(a.wreck.parked){g.removedParked??=[];if(!g.removedParked.includes(a.wreck.id))g.removedParked.push(a.wreck.id);}
 }
 // This decision belongs to each vehicle, not to the fastest participant.
 function needsWorkshop(g){
  return !!g.damage&&(g.damage.severity>=.45||g.damage.deltaKmh>=32);
 }
 function workshopExit(g){
  const v=vehicle(g.index);
  for(const id of [salvageYard.exitRoad,salvageYard.returnRoad]){
   const r=roads[id];if(!r||R.access(r.tag,v,false))continue;
   const padding=Math.max(6,v.length*.5+1);
   for(let u=padding+2;u<r.len-padding;u+=4){
    const p=lane(r,1,u),candidate={...g,...p,a:r.a,v:0,accident:null,practice:null};
    restoreTrailer(candidate,{});
    if(homeBuildingContact(candidate)||playerContacts(candidate,tramsNear(candidate,90)).length)continue;
    // Leave a clear rolling gap too. A recovery lorry may occupy the yard.
    const next={...candidate,...lane(r,1,u+3)};
    restoreTrailer(next,{});
    if(homeBuildingContact(next)||playerContacts(next,tramsNear(next,90)).length)continue;
    return {...p,a:r.a,road:r.id};
   }
  }
  return null;
 }
 function returnFromWorkshop(g,exit){
  // Move the same vehicle. Keep the active assignment, points, penalties,
  // odometer, fuel, inventory and world state intact.
  Object.assign(g,{x:exit.x,y:exit.y,a:exit.a,v:0,damage:null,handbrake:false,braking:false,
   wheelDamage:Array(vehicle(g.index).trailer?6:4).fill(0),suspension:{heave:0,roll:0,pitch:0},surfaceContacts:[],surfaceWarning:"",articulationWarning:"",
   steering:0,touchTurn:0,laneAssist:false,bendAssist:null,turnAssist:null,turnHeld:0,practice:null,
   blocked:null,signal:0,pass:null,handoverContacts:[],roadQuiz:null});
  restoreTrailer(g,{});
 }
 function tickAccident(g,dt,observeLoading=false){
  const a=g.accident;if(!accidentActive(g))return;g.v=0;dt=Number.isFinite(dt)?Math.max(0,dt):0;
  const arrival=a.arrivalElapsed||0,ready=a.victim?ambulanceTiming.ready:4;
  // A very quick answer or an old save cannot make the ambulance leave
  // before it has actually arrived and the medics have reached the patient.
  const wait=a.victim&&a.phase==="departure"?Math.max(0,ready-arrival):0;
  const elapsed=Math.min(3600,(Number.isFinite(a.elapsed)?a.elapsed:0)+Math.max(0,dt-wait));
  if(a.victim)guardAmbulance(g,arrival+dt,a.phase==="departure"?elapsed:0);
  a.arrivalElapsed=Math.min(ready,arrival+dt);a.elapsed=elapsed;
  if(a.phase==="arrival"){a.phase=a.noQuiz?"departure":"quiz";a.elapsed=0;}
  if(a.phase==="departure"&&a.victim&&!a.victim.collected&&a.elapsed>=ambulanceTiming.loaded){
   a.victim.collected=true;rememberMedicalRemoval(g,a.victim.id,g.worldT??g.t);g.traffic=g.traffic.filter(n=>n.id!==a.victim.id);
  }
  if(a.phase==="departure"&&a.wreck){
   if(!a.recovery)beginWreckRecovery(g,a);
   recoveryTick(g,a.recovery,dt);a.wreck.loaded=a.recovery.elapsed>=14;
  }
  if(a.phase==="departure"&&a.elapsed>=(a.victim?ambulanceTiming.end:rescueDepartureSeconds)){
   // The driver can leave once the scene is secure. An open loading
   // view can keep tracking the same truck, up to a bounded handover.
   // Skipping the shot never fast-forwards the truck or clears the wreck.
   const tow=a.recovery;
   if(observeLoading&&tow?.plan&&!a.victim&&!a.skipLoading&&tow.elapsed<16&&a.elapsed<20&&(!tow.waiting||a.elapsed<7))return;
   const service=needsWorkshop(g),exit=service?workshopExit(g):null;
   if(service&&!exit){a.waitingForExit=true;return;}
   if(service)returnFromWorkshop(g,exit);
   else g.handoverContacts=playerContacts(g,tramsNear(g,90)).map(c=>c.id);
   if(a.recovery){g.npcRecovery??=[];if(!g.npcRecovery.some(s=>s.id===a.recovery.id))g.npcRecovery.push(a.recovery);a.recovery.lastAt=g.worldT??g.t;}
   g.v=0;g.done=false;g.accident=null;
   if(!g.freeDrive&&seriousCollision(a)){
    g.wordQuiz=wordExam(g);g.roadQuiz=null;
    g.events.push({msg:"Po ciężkim wypadku odpowiedz na 10 pytań przed powrotem na drogę.",t:g.t});
   }
   g.approach=null;g.pendingTurn=null;g.turnApproach=null;g.pass=null;g.off=false;g.steering=0;g.touchTurn=0;
   if(service)g.events.push({msg:"Warsztat w Owidzu · naprawa zakończona. Kontynuuj swoją trasę.",t:g.t});
   else g.events.push({msg:a.wreck?"Możesz bezpiecznie kontynuować jazdę. Pomoc drogowa zabezpiecza i zabiera uszkodzony pojazd.":"Ratownicy przejęli pacjenta. Służby zakończyły działania. Możesz kontynuować jazdę.",t:g.t});
  }
 }
 // Compressed rescue animation follows a clear shoulder corridor, never
 // the wreck's travel lane. Check the actual truck footprint against the
 // player, nearby traffic, parked vehicles, other carriageways and water.
 function towShoulderPlan(g,w){
  const nearby=roadsNear(w.x,w.y,95).filter(r=>r.len>=12&&!r.feature.roundabout&&!r.feature.closed);
  const ordered=[...nearby].sort((a,b)=>Number(b.id===w.road)-Number(a.id===w.road)||projection(a,w.x,w.y).dist-projection(b,w.x,w.y).dist);
  const actors=[...recoveryActors(g).filter(o=>o.id!==w.id&&o.id!=="recovery-truck-"+w.id),{x:g.x,y:g.y,a:g.a,length:playerLength(g),width:vehicle(g.index).width},...g.traffic.filter(n=>n.id!==w.id).map(n=>({...npcPoint(n),a:npcHeading(n),length:actorLength(n),width:actorWidth(n)})),...parkedNear(w.x,w.y,100,g).filter(n=>n.id!==w.id).map(n=>({...n,length:actorLength(n),width:actorWidth(n)}))];
  for(const r of ordered.slice(0,18)){
   const pr=projection(r,w.x,w.y);if(pr.dist>80)continue;
   const dir=Number.isInteger(w.dir)&&w.road===r.id?w.dir:Math.cos(w.a-r.a)>=0?1:-1,heading=direct(r,dir).a,at=dir===1?pr.u:r.len-pr.u,margin=5.5;
   for(const length of [36,20,10,0])for(const shift of [0,-12,12,-24,24]){
    const center=clamp(at+shift,margin,r.len-margin),start=clamp(center-length*.5,margin,r.len-margin),end=clamp(center+length*.5,margin,r.len-margin);
    if(length>0&&end-start<length*.55)continue;
    for(const side of [1,-1])for(const gap of [2.4,3.6,5.0,7.5]){
     const offset=side*(r.width/2+gap);
     let clear=true;
     for(let i=0;i<=Math.max(1,Math.ceil((end-start)/3));i++){
      const d=start+(end-start)*i/Math.max(1,Math.ceil((end-start)/3)),p=lane(r,dir,d,offset),pose={...p,a:heading,length:8,width:2.4};
      if(actors.some(o=>npcContact(pose,o))){clear=false;break;}
      for(const k of [-4,0,4]){
       const q=orientedPoint(p.x,p.y,heading,k,0);
       if(landAt(q.x,q.y)==="water"||railCorridor(q.x,q.y)||roadsNear(q.x,q.y,12).some(o=>o!==r&&projection(o,q.x,q.y).dist<o.width/2+1.5)){clear=false;break;}
      }
      if(!clear)break;
     }
     if(clear)return {road:r.id,dir,start,end,center:clamp(center,start,end),offset};
    }
   }
  }
  return null;
 }
 function towShoulderPose(plan,elapsed,loaded){
  if(!plan)return null;const r=roads[plan.road];if(!r||!Number.isFinite(plan.offset))return null;
  const d=loaded?plan.center+(plan.end-plan.center)*clamp((elapsed-5)/5,0,1):plan.start+(plan.center-plan.start)*clamp(elapsed/4,0,1);
  return {...lane(r,plan.dir,d,plan.offset),a:direct(r,plan.dir).a};
 }
 function safeTowVisual(g,p,w){
  if(!p)return false;const pose={...p,length:8,width:2.4};
  if(npcContact(pose,{x:g.x,y:g.y,a:g.a,length:playerLength(g),width:vehicle(g.index).width}))return false;
  return !g.traffic.some(n=>n.id!==w.id&&npcContact(pose,{...npcPoint(n),a:npcHeading(n),length:actorLength(n),width:actorWidth(n)}))&&!parkedNear(p.x,p.y,12,g).some(n=>n.id!==w.id&&npcContact(pose,{...n,length:actorLength(n),width:actorWidth(n)}));
 }
 // Ordinary crash crews use the road graph and the same collision solver
 // as every other vehicle. The old timed retreat drove the police car
 // backwards through the two trucks and removed all three at handover.
 function dispatchRoadCrews(g){
  const a=g.accident,l=locate(g.x,g.y,g.a,12),r=l?.r;
  if(!r||r.ring||r.ramp||r.station||r.width<5.6||r.feature.closed||r.feature.homeDrive||r.feature.parking||r.feature.pedestrian)return;
  const barriers=trafficScenery(g),blocked=[...playerBodies(g),...recoveryActors(g),...(activeRescueZones(g)||[]),...tramsNear(g,130)];
  if(a.wreck)blocked.push(trafficBody(a.wreck,a.wreck,a.wreck.a));
  for(const n of g.traffic)blocked.push(trafficBody(n,npcPoint(n),npcHeading(n)));
  for(const dir of r.oneway?[1]:[l.dir,-l.dir]){
   const stop=(dir===1?l.u:r.len-l.u)-16;
   if(stop<15)continue;
   let d=Math.max(7,stop-42);
   const units=[];
   for(let i=0;i<(a.noQuiz?1:3)&&d>=7;i++){
    const info=rescueServices[i],n={kind:"emergency",service:i,road:r.id,dir,d,v:Math.min(9,Math.sqrt(3*(stop-d))),color:info.color,wait:0,signal:0,lateral:r.width*.25};
    const p=npcPoint(n),body={...p,a:npcHeading(n),length:info.length+2.6,width:info.width+.44};
    if(blocked.some(o=>npcContact(body,o))||barriers(p).some(o=>npcContact(body,o)))break;
    const serial=(g.actorSeq||0)+1;g.actorSeq=serial;
    n.id="incident-"+serial;
    units.push(n.id);g.traffic.push(n);d-=16;
   }
   if(units.length){a.dispatch={units,road:r.id,dir,stop};break;}
  }
 }
 function accidentVehicles(g){const a=g.accident;if(!accidentActive(g))return [];const out=[];
  if(a.victim){const transport=medicalRescue(g);return transport?.visible&&!transport.plan.offScene?[{n:transport.n,p:transport.p}]:[];}
  if(Array.isArray(a.dispatch?.units))for(const n of g.traffic){
   if(n.kind==="emergency"&&!n.crashed&&a.dispatch.units.includes(n.id))out.push({n,p:{...npcPoint(n),a:npcHeading(n)}});
  }
  if(a.wreck&&a.phase==="departure"){
   if(!a.recovery)beginWreckRecovery(g,a);
   out.push(...recoverySceneView(g,a.recovery));
  }else if(a.wreck&&!a.wreck.loaded&&(a.wreck.parked||!g.traffic.some(n=>n.id===a.wreck.id))){const w=a.wreck;out.push({n:{...w,crashed:true,v:0},p:impactPose({x:w.x,y:w.y,a:w.a},w.damage,g.worldT)});}

  return out;
 }


 // Training enforcement only: statutory base amounts and points, separate from coaching.
 const speedBands=[[10,50,1],[15,100,2],[20,200,3],[25,300,5],[30,400,7],[40,800,9],[50,1000,11],[60,1500,13],[70,2000,14],[Infinity,2500,15]];
 function speedTicket(over){if(!Number.isFinite(over)||over<=0)return null;const excess=Math.floor(over+1e-7);if(excess<1)return null;const b=speedBands.find(b=>excess<=b[0]);return {excess,pln:b[1],points:b[2]};}
 // Fixed cameras and rotating roadside laser stations on authored road segments.
 const enforcementSites=roads.filter(r=>r.len>=120&&!r.station&&!r.ramp&&!r.feature.parking&&!r.feature.closed&&!r.feature.roundabout&&(r.urban||r.motorway||r.expressway||r.feature.bypass)).filter((r,i)=>i%7===0).map((r,i)=>{const dir=r.oneway?1:i%2?1:-1,d=r.len*.5,p=lane(r,dir,d,r.width/2+2);return {id:i,road:r.id,dir,d,kind:i%3===0?"laser":"radar",...p,a:direct(r,dir).a};});
 const enforcementByRoad=new Map(enforcementSites.map(s=>[s.road,s]));
 const laserCells=new Map();
 for(const s of enforcementSites)if(s.kind==="laser")indexItem(laserCells,s,[Math.floor(s.x/CELL)+":"+Math.floor(s.y/CELL)]);
 function enforcementActive(s,now){return s.kind==="radar"||Math.floor(now/300+s.id)%3===0;}
 function enforcementNear(g,radius=180,centre=g){return roadsNear(centre.x,centre.y,radius).map(r=>enforcementByRoad.get(r.id)).filter(s=>s&&Math.hypot(s.x-centre.x,s.y-centre.y)<radius&&enforcementActive(s,g.worldT)&&!streetInUse(g,"laser-"+s.id));}
 function enforceSpeed(g,old,cur,kmh,limit){
  if(!old||!cur||old.r!==cur.r||old.dir!==cur.dir||g.v<=0||!Number.isFinite(limit))return null;
  const s=enforcementByRoad.get(cur.r.id);if(!s||s.dir!==cur.dir||!enforcementActive(s,g.worldT)||streetInUse(g,"laser-"+s.id))return null;
  const before=s.dir===1?old.u:cur.r.len-old.u,after=s.dir===1?cur.u:cur.r.len-cur.u;
  if(!(before<s.d&&after>=s.d))return null;
  // Model an identified driver and accepted ticket, not real-world procedure or measurement tolerance.
  const ticket=speedTicket(kmh-limit);if(!ticket)return null;
  const entry={...ticket,kind:s.kind,site:s.id,limit,measured:Math.floor(kmh),t:g.t};
  g.legalPoints=(g.legalPoints||0)+entry.points;g.finesPLN=(g.finesPLN||0)+entry.pln;
  g.tickets=[...(g.tickets||[]),entry].slice(-50);g.lastTicket=entry;if(s.kind==="laser"&&!g.policeStop)g.policeStop={phase:"requested",site:s.id,entry,elapsed:0};
  g.events.push({msg:(s.kind==="radar"?"Fotoradar":"Pomiar laserowy policji")+" · "+entry.pln+" zł · "+entry.points+" pkt karnych",t:g.t});
  return entry;
 }
 // Local free-drive event. Keep the patrol separate from the road schedule:
 // a second theft retargets the same unit and cannot spawn another one.
 const patrolId="pursuit-patrol",patrolInfo=rescueServices[0];
 const pursuitTarget=g=>g.playerAvatar?.outside?g.playerAvatar:g;
 const pursuitGap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const pursuitPoint=p=>({x:p.x,y:p.y});
 const pursuitBlocked=g=>g.done||g.practiceExam||g.practicalExam||g.practicalExamActive||accidentActive(g);
 function pursuitActor(g){
  const b=g.pursuit?.patrol;
  if(!b||pursuitBlocked(g))return null;
  return {...b,...patrolInfo,id:patrolId,kind:"emergency",police:true,service:0,signal:0};
 }
 function patrolRoad(b){
  const l=locate(b.x,b.y,b.a);
  b.road=l?.r.id??-1;b.dir=l?.dir??1;
 }
 function patrolObstacles(g,p,radius){
  // Reuse real articulated bodies, building walls, recovery vehicles and trams.
  const bodies=pedestrianSceneBodies(g,p.x,p.y,radius).filter(o=>o.id!==patrolId);
  const avatar=playerAvatarBody(g);if(avatar)bodies.push(avatar);
  for(const n of streetWitnesses(g))bodies.push({...n,length:.68,width:.68});
  const scene={x:p.x,y:p.y,worldT:g.worldT??g.t,medicalRemoved:g.medicalRemoved};
  for(const n of [...crossingPeopleNear(scene,radius,true),...walkersNear(scene,radius,true),...cyclePathRidersNear(scene,radius)]){
   const q=pedestrianPose(g,n);
   bodies.push({x:q.x,y:q.y,a:q.a||0,length:n.kind==="cycle"?1.8:.7,width:.7});
  }
  return bodies;
 }
 // Trace the actual incoming lane backwards across connected edges, including
 // roundabouts. Never materialise in the player, on a roof or in another car.
 function dispatchPatrol(g,s,target){
  const l=locate(target.x,target.y,target.a,10);
  if(!l)return;
  let q=direct(l.r,l.r.oneway?1:l.dir),d=q.dir===1?l.u:q.r.len-l.u;
  const bodies=patrolObstacles(g,target,85),trail=[pursuitPoint(target)];
  let candidate=null;
  for(let i=0;i<25;i++){
   d-=3;
   for(let hop=0;d<0&&hop<12;hop++){
    const prev=q.from.edges.filter(r=>r!==q.r&&!r.feature.closed&&!r.feature.pedestrian&&(!r.oneway||r.B===q.from))
     .map(r=>direct(r,r.B===q.from?1:-1)).sort((a,b)=>Math.abs(ang(a.a-q.a))-Math.abs(ang(b.a-q.a)))[0];
    if(!prev)break;
    q=prev;d+=q.r.len;
   }
   if(d<0)break;
   const p=ringPose(q.r,d)||{...lane(q.r,q.dir,d),a:q.a};
   const distance=pursuitGap(p,target),body={...p,length:patrolInfo.length+3,width:patrolInfo.width+.5};
   if(distance>=15&&!bodies.some(o=>npcContact(body,o))){
    candidate={distance,patrol:{...p,road:q.r.id,dir:q.dir,v:Math.min(10,distance*.24),braking:false},trail:[...trail].reverse()};
    if(distance>=36)break;
   }
   trail.push(pursuitPoint(p));
  }
  if(candidate)Object.assign(s,candidate);
 }
 function startPursuit(g){
  if(pursuitBlocked(g)||policeHold(g))return false;
  const s=g.pursuit??={phase:"chase",patrol:null,trail:[],distance:null,retry:0};
  s.lost=0;s.held=0;s.stalled=0;
  const target=pursuitTarget(g);
  if(!s.patrol)dispatchPatrol(g,s,target);
  else s.distance=pursuitGap(s.patrol,target);
  return true;
 }
 function restorePursuit(g,s){
  g.pursuit=null;
  if(!s||g.done||!["chase","inspection"].includes(s.phase)||!Array.isArray(s.trail)||s.trail.length>256)return false;
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=SIZE&&p.y>=0&&p.y<=SIZE;
  const b=s.patrol,target=pursuitTarget(g),inspection=s.phase==="inspection";
  if(!s.trail.every(valid)||!b&&inspection||b&&(!valid(b)||![b.a,b.v].every(Number.isFinite)||b.v<0||b.v>24))return false;
  if(g.policeStop&&(inspection||g.policeStop.phase==="inspection"))return false;
  const timer=(n,max)=>Number.isFinite(n)?clamp(n,0,max):0;
  const patrol=b?{...pursuitPoint(b),a:ang(b.a),v:inspection?0:b.v,braking:!!b.braking}:null;
  if(patrol)patrolRoad(patrol);
  g.pursuit={phase:s.phase,patrol,trail:s.trail.map(pursuitPoint),distance:b?pursuitGap(b,target):null,
   retry:0,lost:timer(s.lost,8),held:timer(s.held,1.5),stalled:timer(s.stalled,4)};
  if(inspection){g.v=0;g.policeStop={phase:"inspection",entry:{kind:"theft"},elapsed:0};approachPlayer(g);}
  return true;
 }
 // Stay on the traced lane unless a stopped or slower vehicle occupies it.
 // On a straight, choose the smallest free offset within the carriageway.
 // Reserve extra space for opposing traffic, and brake if both sides are full.
 function patrolCourse(b,goal,target,bodies){
  const r=roads[b.road],dir=b.dir;
  if(!r||r.ring||r.ramp||r.width<5.6)return goal;
  const a=direct(r,dir).a,here=projection(r,b.x,b.y),next=projection(r,goal.x,goal.y);
  if(Math.abs(ang(a-b.a))>.65||next.dist>r.width*.5||(next.u-here.u)*dir<0)return goal;
  const before=next.side*dir,edge=r.width*.5-1.13,space=[];
  for(const o of bodies){
   if(o.occluderKind!=="vehicle"||pursuitGap(o,target)<.6)continue;
   const {ahead}=relative(r,dir,b,o),angle=o.a-a,c=Math.cos(angle),sn=Math.abs(Math.sin(angle));
   const reach=(o.length*Math.abs(c)+o.width*sn)/2+3.1;
   if(ahead< -reach||ahead>reach+Math.max(16,b.v*1.5)+Math.max(0,-o.v*c)*2)continue;
   const side=projection(r,o.x,o.y).side*dir,margin=(o.width*Math.abs(c)+o.length*sn)/2+1.4;
   space.push([side-margin,side+margin]);
  }
  const free=x=>Math.abs(x)<=edge&&space.every(([lo,hi])=>x<=lo||x>=hi);
  if(!space.length||free(before))return goal;
  const offset=space.flat().filter(free).sort((u,v)=>Math.abs(u-before)-Math.abs(v-before))[0];
  if(offset===undefined)return goal;
  return lane(r,dir,(dir===1?here.u:r.len-here.u)+6,offset);
 }
 function patrolSight(b,target,bodies){
  if(!propertySegmentClear(b,target,null,.1,true))return false;
  // Trace the windscreen sight line. A bus or truck can hide the player,
  // but the player's own cab, ordinary low cars and people cannot.
  const beam={x:(b.x+target.x)/2,y:(b.y+target.y)/2,a:Math.atan2(target.y-b.y,target.x-b.x),
   length:pursuitGap(b,target),width:.12};
  return !bodies.some(o=>o.occluderKind==="vehicle"&&o.height>1.95&&
   pedestrianClearance(target,o)>.1&&npcContact(beam,o));
 }
 function patrolBrakingSpeed(b,bodies,target,grip){
  // Brake before reaching a queue rather than letting the last collision
  // sweep cut the speed to zero. Match a leader rolling in the same lane.
  const c=Math.cos(b.a),s=Math.sin(b.a),range=5+b.v*.33+b.v*b.v/(10*grip);
  let limit=Infinity;
  for(const o of bodies){
   const dx=o.x-b.x,dy=o.y-b.y,advance=dx*c+dy*s;
   if(advance<=0||pedestrianClearance(target,o)<.05)continue;
   const ca=Math.abs(Math.cos(o.a-b.a)),sa=Math.abs(Math.sin(o.a-b.a));
   const gap=advance-(patrolInfo.length+ca*o.length+sa*o.width)/2;
   if(gap<-.2||gap>range||Math.abs(-dx*s+dy*c)>(patrolInfo.width+ca*o.width+sa*o.length)/2+.08)continue;
   const rolling=Math.max(0,(o.v||0)*Math.cos(o.a-b.a));
   limit=Math.min(limit,Math.sqrt(rolling*rolling+10*grip*Math.max(0,gap-1.5)));
  }
  return limit;
 }
 function movePatrol(g,s,target,dt){
  // Follow the path actually driven, not a straight line through a block.
  // Bounded distance samples are enough for the whole loss-of-contact window.
  const b=s.patrol,path=s.trail,dist=pursuitGap(b,target),grip=winterAt(b.x,b.y,g.weather,true).grip;
  if(!path.length||pursuitGap(path.at(-1),target)>=2)path.push(pursuitPoint(target));
  const look=clamp(2.4+.29*b.v,3,8);
  while(path.length>1&&(pursuitGap(b,path[0])<look||path.length>256))path.shift();
  const bodies=patrolObstacles(g,b,45),goal=patrolCourse(b,path[0],target,bodies);
  const heading=Math.atan2(goal.y-b.y,goal.x-b.x),turn=ang(heading-b.a);
  const stop=target===g?playerLength(g)*.5+4:4.6;
  const closing=Math.max(0,dist-stop),speed=Math.abs(target.v||0);
  const cap=Math.min((goal===path[0]?23:8)*Math.sqrt(grip),Math.sqrt(speed*speed+10*grip*closing),
   goal===path[0]&&Math.abs(turn)<.35?patrolBrakingSpeed(b,bodies,target,grip):Infinity,
   4+19*clamp(1-Math.abs(turn)*1.5,0,1));
  const v=clamp(cap,b.v-7*grip*dt,b.v+3*grip*dt),advance=Math.min(closing,v*dt);
  const steer=Math.min(advance*.25,dt*1.25,dt*7*grip/Math.max(1,v));
  const yaw=clamp(turn,-steer,steer);
  const steps=Math.max(1,Math.ceil(advance/.55));
  b.braking=v<b.v-.001||advance===0;b.v=0;
  for(let i=0;i<steps&&advance>0;i++){
   const a=ang(b.a+yaw/steps),p=orientedPoint(b.x,b.y,a,advance/steps);
   const body={...p,a,length:patrolInfo.length+.6,width:patrolInfo.width+.16};
   if(bodies.some(o=>npcContact(body,o))||!locate(p.x,p.y,a)&&["water","boundary","airport"].includes(landAt(p.x,p.y))){
    b.braking=true;b.v=0;break;
   }
   Object.assign(b,p,{a,v});
  }
  if(advance>0)patrolRoad(b);
  s.distance=pursuitGap(b,target);
  s.stalled=b.v<.2&&s.distance>stop+5?Math.min(4,s.stalled+dt):0;
  const visible=patrolSight(b,target,bodies);
  s.lost=s.distance>100||s.stalled>=4||!visible?s.lost+dt:0;
  s.held=visible&&s.distance<=stop+5&&(target!==g||speed<.6)?s.held+dt:0;
  if(s.held>=1.5&&!g.policeStop){
   b.v=0;b.braking=true;g.v=0;s.phase="inspection";
   g.policeStop={phase:"inspection",entry:{kind:"theft"},elapsed:0};
   approachPlayer(g);
  }
 }
 function tickPursuit(g,dt){
  const s=g.pursuit,target=pursuitTarget(g);
  if(!s||s.phase!=="chase"||pursuitBlocked(g)||!Number.isFinite(dt)||dt<=0)return;
  if(!s.patrol){
   s.retry-=dt;
   if(s.retry<=0){dispatchPatrol(g,s,target);s.retry=1;}
   if(!s.patrol)s.lost+=dt;
  }else movePatrol(g,s,target,dt);
  if(s.lost>=8-1e-8){
   g.pursuit=null;
   g.events.push({msg:"Radiowóz stracił Cię z oczu. Koniec pościgu.",t:g.t});
  }
 }
 function policeHold(g){return g.policeStop?.phase==="inspection";}
 function tickPolice(g,dt){
  if(displacedDrivers.has(g))moveStreetWitnesses(g,dt);
  const p=g.policeStop;
  if(!p){if(g.pursuit)tickPursuit(g,dt);return;}
  if(g.done||accidentActive(g))return;
  // A roadside laser inspection takes precedence, without erasing its ticket.
  if(g.pursuit&&p.phase==="requested"&&Math.abs(g.v)>=.12)tickPursuit(g,dt);
  if(p.phase==="requested"&&Math.abs(g.v)<.12){if(g.pursuit)g.pursuit=null;p.phase="inspection";p.elapsed=0;g.v=0;}
  else if(p.phase==="inspection"){g.v=0;p.elapsed+=dt;}
 }
 function releasePolice(g){
  if(!policeHold(g)||g.policeStop.elapsed<3)return false;
  if(g.pursuit?.phase==="inspection"){
   g.pursuit=null;
   if(displacedDrivers.has(g))displacedDrivers.set(g,streetWitnesses(g).filter(p=>!p.officer));
  }
  g.policeStop=null;g.events.push({msg:"Kontrola zakończona. Możesz kontynuować jazdę.",t:g.t});return true;
 }
 // Off-road home ranges: resident animals keep walking/grazing between
 // crossings. Whole loops are checked once; runtime only evaluates nearby homes.
 const faunaCells=new Map(),faunaHomes=[];
 function habitat(x,y,species,seed){
  const rx=species==="cow"||species==="sheep"?5:9,ry=rx*.65;
  for(let i=0;i<24;i++){const a=i*Math.PI/12,px=x+rx*Math.cos(a),py=y+ry*Math.sin(a);if(["water","boundary","airport"].includes(landAt(px,py))||railCorridor(px,py)||urbanParcelAt(px,py,2)||roadsNear(px,py,20).some(r=>projection(r,px,py).dist<r.width/2+3))return;}
  const h={id:faunaHomes.length,x,y,rx,ry,species,seed,speed:species==="cow"?.12:species==="sheep"?.18:.35};faunaHomes.push(h);indexItem(faunaCells,h,[Math.floor(x/CELL)+":"+Math.floor(y/CELL)]);
 }
 for(const h of hazards.filter(h=>h.type==="wildlife"&&!h.domestic))for(const side of [-1,1]){
  const q=lane(h.r,1,h.d,side*(h.r.width/2+45));if(landAt(q.x,q.y)==="forest")habitat(q.x,q.y,animalKinds[h.id%4],h.id*3+side);
 }
 for(const v of villages)for(let i=0;i<7;i++){const [x,y]=v.anchor;habitat(x+720+(i%3)*23,y+v.sign*(290+Math.floor(i/3)*22),i%3===0?"sheep":"cow",v.id*13+i);}
 // Deterministic local populations, loaded only in the visible area.
 // Stable identities and phases keep herds resident instead of respawning
 // every frame. A bounded cache avoids scanning the entire 100 km world.
 const localFaunaCache=new Map(),FAUNA_CELL=100;
 const domesticSpecies=new Set(["cow","sheep","horse","goat","dog","cat","chicken"]);
 function faunaHash(i,j,k=0){let h=Math.imul(i+271,73856093)^Math.imul(j+839,19349663)^Math.imul(k+1,83492791);h=Math.imul(h^(h>>>16),0x45d9f3b);return (h^(h>>>16))>>>0;}
 function localFaunaCell(i,j){
  const key=i+":"+j;if(localFaunaCache.has(key))return localFaunaCache.get(key);
  const seed=faunaHash(i,j),x=(i+.24+(seed%49)/100)*FAUNA_CELL,y=(j+.24+((seed>>>9)%49)/100)*FAUNA_CELL,land=landAt(x,y),out=[];
  const forest=land==="forest",farm=["field","meadow","village"].includes(land),nearRoads=roadsNear(x,y,60).filter(r=>projection(r,x,y).dist<75);
  const village=nearRoads.some(r=>Number.isInteger(r.feature?.village)||r.feature?.hamlet!==undefined);
  const settle=forest?seed%100<68:farm&&village?seed%100<64:land==="meadow"?seed%100<22:false;
  if(settle&&nearRoads.length){
   const wild=["roe","roe","deer","boar","fox","hare","hare","moose","badger","wolf"],dom=["cow","sheep","horse","goat","chicken","dog","cat"];
   const species=farm&&village?dom[(seed>>>14)%dom.length]:forest?wild[(seed>>>14)%wild.length]:["hare","roe","fox"][(seed>>>14)%3];
   const herd=["roe","deer","boar","cow","sheep","goat","horse","chicken"].includes(species),count=herd?2+seed%3:1,domestic=domesticSpecies.has(species);
   for(let n=0;n<count;n++){
    const phi=n*Math.PI*2/count+seed%31,spread=n===0?0:5+n*2.1,cx=x+Math.cos(phi)*spread,cy=y+Math.sin(phi)*spread;
    const rx=domestic?species==="cat"||species==="dog"?3.8:5.2:7.4,ry=rx*.64,margin=Math.max(...animalDimensions(species))*.55+1.0;
    let ok=true;
    for(let z=-1;z<12;z++){const a=z*Math.PI/6,px=cx+(z<0?0:rx*Math.cos(a)),py=cy+(z<0?0:ry*Math.sin(a)),area=landAt(px,py);
     if(["water","boundary","airport","beach","town"].includes(area)||forest&&area!=="forest"||railCorridor(px,py)||urbanParcelAt(px,py,margin)||nearRoads.some(r=>projection(r,px,py).dist<r.width/2+margin+2)){ok=false;break;}
    }
    if(ok)out.push({id:"local-"+key+"-"+n,x:cx,y:cy,rx,ry,species,seed:faunaHash(i,j,n),speed:domestic?.20:.35});
   }
  }
  if(localFaunaCache.size>=768)localFaunaCache.delete(localFaunaCache.keys().next().value);localFaunaCache.set(key,out);return out;
 }
 function faunaNear(x,y,radius,t){
  const homes=around(faunaCells,x,y,radius+15).filter(h=>Math.hypot(h.x-x,h.y-y)<radius+15);
  const x0=Math.floor((x-radius-15)/FAUNA_CELL),x1=Math.floor((x+radius+15)/FAUNA_CELL),y0=Math.floor((y-radius-15)/FAUNA_CELL),y1=Math.floor((y+radius+15)/FAUNA_CELL);
  for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++)for(const h of localFaunaCell(i,j))if(Math.hypot(h.x-x,h.y-y)<radius+15)homes.push(h);
  return homes.map(h=>{
   const domestic=domesticSpecies.has(h.species),clock=t+h.seed%997*3,period=31,phase=mod(clock,period);
   const walk=domestic?Math.max(.12,h.speed):.72,run=domestic?["dog","cat"].includes(h.species)?1.2:.55:Math.min(3.2,(animalSpeed[h.species]||3)*.7);
   // Integrate smooth acceleration ramps, not instantaneous speed jumps.
   const ramp=(p,a,b)=>{const u=clamp((p-a)/(b-a),0,1);return u*u*(3-2*u);};
   const integral=(p,a,b)=>{const u=clamp((p-a)/(b-a),0,1);return (b-a)*(u*u*u-.5*u*u*u*u)+Math.max(0,p-b);};
   const distance=p=>walk*integral(p,0,.8)+(run-walk)*integral(p,13.3,14.7)-run*integral(p,19.2,20);
   const cycleDistance=distance(period),travel=Math.floor(clock/period)*cycleDistance+distance(phase);
   const q=mod(travel/h.rx+h.seed%628/100,Math.PI*2),dx=-h.rx*Math.sin(q),dy=h.ry*Math.cos(q),speed=Math.max(0,walk*ramp(phase,0,.8)+(run-walk)*ramp(phase,13.3,14.7)-run*ramp(phase,19.2,20));
   const id=typeof h.id==="string"?h.id:"resident-"+h.id,herb=["cow","sheep","horse","goat","roe","deer","moose","hare","chicken"].includes(h.species);
   const smooth=x=>{const p=clamp(x,0,1);return p*p*(3-2*p);};
   const gaitStrength=clamp(speed/Math.max(.18,walk),0,1),runBlend=clamp((speed-walk)/Math.max(.01,run-walk),0,1);
   const grazeAmount=herb?smooth((phase-20)/1.4)*smooth((31-phase)/1.4):0;
   return {id,x:h.x+h.rx*Math.cos(q),y:h.y+h.ry*Math.sin(q),a:Math.atan2(dy,dx),species:h.species,seed:h.seed,domestic,visible:true,crossing:false,v:speed*Math.hypot(dx,dy)/h.rx,walkDistance:travel,gaitStrength,runBlend,grazeAmount,behavior:speed>0?phase<14?"walk":"run":herb?"graze":"watch"};
  });
 }
 function livingAnimalsNear(x,y,radius,t){
  const out=faunaNear(x,y,radius,t);
  for(const h of hazardsNear(x,y,radius+40))if(h.type==="wildlife"||h.type==="pet"){
   const a=wildlife(h,t);if(a.visible&&Math.hypot(a.x-x,a.y-y)<radius+12)out.push(a);
  }
  return out;
 }
 // Build a tangent arc between the two right-hand lanes. On an inside
 // corner the available kerb clearance limits the radius, especially at forks.
 function playerTurnChoices(q,sign,index){
  // Include shallow forks when deciding whether a direction is ambiguous.
  // GPS and a turn signal must never choose between several legal exits.
  return q.to.edges.flatMap(road=>{
   if(road===q.r||(!ordinaryApproach(road)&&!road.ramp))return [];
   const out=direct(road,road.A===q.to?1:-1),angle=ang(out.a-q.a);
   return sign*angle>.12&&sign*angle<2.6&&gpsAllowed(road,out.dir,index)?[{out,angle}]:[];
  });
 }
 function manualJunction(g,node){g.turnAssist=null;g.turnHeld=0;g.turnManualNode=node.id;g.bendAssist=null;g.laneManualUntil=g.t+.65;}
 // Show an eligible path before the driver steers. Signalling previews
 // the chosen exit. It must not engage the steering or select a fork.
 function junctionPreview(g){
  if(g.turnAssist)return [g.turnAssist];
  if(g.turnHelp===false||g.handbrake||g.driftSlip||g.v<0||g.pass||g.turnManualNode!=null||g.turnHeld||g.practice||g.accident)return [];
  const loc=drivableLocation(g);
  if(!loc||loc.detour||loc.propertyAccess||loc.r.feature.raceTrack||loc.r.feature.roundabout)return [];
  const left=loc.dir===1?loc.r.len-loc.u:loc.u;
  if(left>65||direct(loc.r,loc.dir).to.edges.length<2)return [];
  const result=[];
  for(const sign of g.signal?[g.signal]:[-1,1]){
   const guide=junctionGuide(g,{left:sign<0,right:sign>0},loc,g.a,true);
   if(guide)result.push(guide);
  }
  return result;
 }
 function junctionGuide(g,k,loc,heading,preview=false){
  const sign=Number(!!k.right)-Number(!!k.left);
  if(!sign||g.signal&&g.signal!==sign||!loc||(!ordinaryApproach(loc.r)&&!loc.r.ramp&&!loc.r.feature.roundabout)||!gpsAllowed(loc.r,loc.dir,g.index))return null;
  const q=direct(loc.r,loc.dir),node=q.to,d=loc.dir===1?loc.u:q.r.len-loc.u,left=q.r.len-d;
  const reach=g.signal===sign?clamp(12+g.v*.8+g.v*g.v/(7.4*roadGrip(g)),16,65):clamp(10+g.v*1.25,14,26);
  if(left>reach||node.edges.length<2||Math.abs(ang(heading-q.a))>.55)return null;
  const offset=loc.side*loc.dir;
  if(offset<(q.r.ramp?-q.r.width*.4:-.2)||offset>q.r.width/2+.2||rule(q.r,q.dir)==="light"&&light(node,g.worldT,q.r)!=="green")return null;
  if(node.type==="roundabout"&&!q.r.feature.roundabout){
   const out=ringNext(node);return out&&sign*ang(out.a-q.a)>.2?cubicJunctionGuide(g,loc,out,sign):null;
  }
  const choices=playerTurnChoices(q,sign,g.index);
  if(choices.length>1){if(!preview)manualJunction(g,node);return null;}
  if(!choices.length||Math.abs(choices[0].angle)<.33)return null;
  const branch=choices[0];
  const {out,angle}=branch,outOffset=out.r.ramp?0:out.r.width*.25,half=Math.abs(angle)/2,tangent=Math.tan(half);
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const inCross=(offset*cos-outOffset)/sin,outCross=(offset-outOffset*cos)/sin;
  const inClear=Math.max(.2,q.r.width/2-sign*offset-.18),outClear=Math.max(.2,out.r.width/2-sign*outOffset-.18);
  const preferred=clamp(6+playerLength(g)*.35,6.5,12);
  const minimum=Math.max(1.6,(inCross+.35)/tangent,(.35-outCross)/tangent);
  let radius=Math.min(Math.max(minimum,Math.min(preferred,Math.max(2.4,(left+inCross)/tangent))),
   (q.r.len*.82+inCross)/tangent,(out.r.len*.82-outCross)/tangent);
  // An arc is on the road if the angular portions covered by both carriageways
  // meet. This lets a narrow inlet open naturally into a much wider street.
  const covered=rad=>Math.acos(clamp(1-inClear/rad,-1,1))+Math.acos(clamp(1-outClear/rad,-1,1));
  if(radius>0&&covered(radius)<Math.abs(angle)){
   let lo=0,hi=radius;
   for(let i=0;i<8;i++){const mid=(lo+hi)/2;if(covered(mid)>=Math.abs(angle))lo=mid;else hi=mid;}
   radius=lo;
  }
  if(radius<1.6)return cubicJunctionGuide(g,loc,out,sign);
  // Tighten an arc until it reaches the selected outbound lane before
  // leaving the shared junction surface. Wide left turns otherwise clip the
  // opposing lane of an oblique exit.
  for(let attempt=0;attempt<16&&radius>=1.6;attempt++,radius*=.86){
   const start=q.r.len+inCross-radius*tangent,end=outCross+radius*tangent;
   if(start<0||end<0||end>=out.r.len-.4||d-start>Math.min(2,radius*.28))continue;
   const p=lane(q.r,q.dir,start,offset),length=radius*Math.abs(angle);
   const guide={sign,inRoad:q.r.id,inDir:q.dir,outRoad:out.r.id,outDir:out.dir,heading:q.a,exitHeading:out.a,
    x:p.x,y:p.y,radius,length,end,progress:d-start,runout:Math.min(out.r.len-end-.25,clamp(g.v*.7+4,5,12))};
   if(validJunctionGuide(guide))return guide;
  }
  return cubicJunctionGuide(g,loc,out,sign);
 }

 function validJunctionGuide(guide){
  const selected=[roads[guide.inRoad],roads[guide.outRoad]];
  for(let i=0;i<=24;i++){
   const p=junctionGuidePoint(guide,guide.length*i/24);
   if(!selected.some(r=>projection(r,p.x,p.y).dist<r.width/2-.3))return false;
   const out=selected[1],exit=projection(out,p.x,p.y),along=guide.outDir===1?exit.t:out.len-exit.t;
   if(!out.ramp&&along>Math.max(8,selected[0].width/2+2)&&Math.abs(ang(p.a-guide.exitHeading))<.7&&exit.side*guide.outDir<.25)return false;
  }return true;
 }
 function cubicJunctionGuide(g,loc,out,sign){
  const q=direct(loc.r,loc.dir),d=loc.dir===1?loc.u:loc.r.len-loc.u;
  const curve=turnConnector(q.r,q.dir,out,{kind:"car",learner:0,trainingIndex:g.index,d,lateral:loc.side*loc.dir,playerGuide:true});if(!curve)return null;
  const guide={sign,curve,inRoad:q.r.id,inDir:q.dir,outRoad:out.r.id,outDir:out.dir,heading:q.a,exitHeading:out.a,radius:Math.max(.65,curve.length/Math.max(.3,Math.abs(curve.angle))),length:curve.length,end:curve.end,progress:d-curve.start,runout:Math.max(.1,Math.min(6,out.r.len-curve.end-.25))};
  return validJunctionGuide(guide)?guide:null;
 }
 function junctionGuidePoint(a,s){
  if(a.curve){const p=turnPoint(a.curve,s),extra=s-clamp(s,0,a.length);return {...p,x:p.x+Math.cos(p.a)*extra,y:p.y+Math.sin(p.a)*extra};}
  const arc=clamp(s,0,a.length),angle=a.heading+a.sign*arc/a.radius,extra=s-arc;
  return {x:a.x+a.sign*a.radius*(Math.sin(angle)-Math.sin(a.heading))+extra*Math.cos(angle),
   y:a.y-a.sign*a.radius*(Math.cos(angle)-Math.cos(a.heading))+extra*Math.sin(angle),a:angle};
 }
 // Flats and short one-way access roads can overlap the middle of a junction.
 // Prefer the selected legal roads only while the vehicle is physically on them.
 function turnLocation(g,loc){
  const a=g.turnAssist;if(!a||loc?.propertyAccess)return loc;
  const outgoing=a.progress>=a.length*.5;
  for(const useExit of [outgoing,!outgoing]){
   const r=roads[useExit?a.outRoad:a.inRoad],dir=useExit?a.outDir:a.inDir;
   const p=projection(r,g.x,g.y);
   if(p.dist<=r.width/2)return {r,dir,...p,w:p.dist};
  }
  return loc;
 }
 function assistJunctionTurn(g,k,loc,dt,headingBefore=g.a,before=g.v){
  const sign=Number(!!k.right)-Number(!!k.left);
  if(g.turnManualNode!=null){
   const node=nodes[g.turnManualNode];
   if(!node||Math.hypot(g.x-node.x,g.y-node.y)>46||
    loc&&!loc.propertyAccess&&direct(loc.r,loc.dir).to!==node&&Math.hypot(g.x-node.x,g.y-node.y)>Math.max(12,loc.r.width*1.5))g.turnManualNode=null;
   else return false;
  }
  if(g.turnAssist){
   const active=g.turnAssist;
   if(!sign)active.released=true;
   // A fresh steering press or opposite input takes control back immediately.
   if(sign&&(sign!==active.sign||active.released)||g.signal&&g.signal!==active.sign){
    manualJunction(g,direct(roads[active.inRoad],active.inDir).to);return false;
   }
  }
  if(loc?.propertyAccess||loc?.detour||g.turnHelp===false||g.v<=0||k.reverse||k.brake||k.handbrake||g.pass){
   g.turnAssist=null;return false;
  }
  // A single lane correction in front of a distant junction is not
  // consent to take that exit. Signalling removes this short delay.
  if(!g.turnAssist&&!g.signal&&sign&&loc&&(loc.dir===1?loc.r.len-loc.u:loc.u)>14&&
     Math.abs(g.steering||0)<.34)return false;
  const a=g.turnAssist||(g.turnAssist=junctionGuide(g,k,loc,headingBefore));
  if(!a)return false;
  g.bendAssist=null;g.laneAssist=false;
  if(a.progress<0){
   const r=roads[a.inRoad],q=direct(r,a.inDir);
   if(rule(r,a.inDir)==="light"&&light(q.to,g.worldT,r)!=="green"){g.turnAssist=null;return false;}
  }
  // Advance by measured forward motion. Nearest-road identity can briefly
  // change in the middle of an intersection even for a perfectly aligned car.
  let p=junctionGuidePoint(a,a.progress);
  const forward=(g.x-p.x)*Math.cos(p.a)+(g.y-p.y)*Math.sin(p.a);
  a.progress+=clamp(forward,0,Math.max(1,g.v*dt*2));
  p=junctionGuidePoint(a,a.progress);
  const lateral=-(g.x-p.x)*Math.sin(p.a)+(g.y-p.y)*Math.cos(p.a);
  if(Math.hypot(g.x-p.x,g.y-p.y)>Math.max(7,roads[a.outRoad].width)){g.turnAssist=null;return false;}
  const grip=roadGrip(g);
  // At a roundabout exit the car is already cornering. Cap the guide
  // separately by comfort and adhesion, leaving grip for the exit throttle.
  const lateralLimit=roads[a.inRoad].ring?Math.min(4,4.8*grip):4*grip;
  const cornerSpeed=Math.sqrt(a.radius*lateralLimit);
  a.advisory=Math.floor(cornerSpeed*3.6);
  const target=Math.sqrt(cornerSpeed**2+2*3.45*grip*Math.max(0,-a.progress-Math.min(2,cornerSpeed*.24)));
  if(a.progress<a.length&&g.v>target){
   // Brake from the measured approach speed; subtracting from a fresh
   // throttle step used to let powerful engines overpower the guide.
   g.v=Math.min(g.v,Math.max(target,before-6.55*grip*dt));g.braking=true;
  }
  const s=a.progress+g.v*dt*.5;
  let tangent=junctionGuidePoint(a,s).a;
  // Integrate a smooth curvature ramp on either side of each tangent.
  // This gives zero curvature derivative at the straight and circular
  // sections and preserves both ends of the original lane-to-lane arc.
  const span=Math.min(g.v*.30,a.radius*.29,a.length*.28);
  if(span>0&&!a.curve){
   const entry=clamp((span-Math.abs(s))/(2*span),0,.5);
   const exit=clamp((span-Math.abs(s-a.length))/(2*span),0,.5);
   tangent+=a.sign*span*(entry**3*(2-entry)-exit**3*(2-exit))/a.radius;
  }else if(span>0){
   // Short connectors use their exact Bézier tangents with circular
   // averaging, so crossing +/-pi never reverses the turn.
   const d=span*.46;
   tangent+=.22*(ang(junctionGuidePoint(a,s-d).a-tangent)+ang(junctionGuidePoint(a,s+d).a-tangent));
  }
  const desired=tangent-Math.atan2(lateral,clamp(g.v*.45,1.7,4.5));
  // A short cubic connector can turn much more sharply at its entry than its
  // mean radius suggests. Follow its local tangent before drifting across the exit.
  const lookDist=Math.max(.25,g.v*dt),ahead=junctionGuidePoint(a,a.progress+lookDist);
  const curvature=Math.max(1/a.radius,Math.abs(ang(ahead.a-p.a))/lookDist);
  // Do not jump straight to a lane tangent when entering at an angle.
  // Only the curved section needs the full wheelbase-specific yaw.
  const approach=a.progress<-span;
  const cap=approach?clamp(5.1*grip/Math.max(2,g.v),.24,1.15):Math.max(1.12,g.v*curvature*1.38);
  g.a=ang(headingBefore+clamp(ang(desired-headingBefore),-cap*dt,cap*dt));g.steering=0;g.touchTurn=0;
  if(a.progress>=a.length+a.runout){
   g.turnAssist=null;g.turnHeld=sign===a.sign?sign:0;g.turnHeldNode=direct(roads[a.inRoad],a.inDir).to.id;
  }
  return true;
 }
 // Fit an arc to the right-hand lane on either side of a change in
 // bearing. The midpoint moves R * (1 - cos(angle / 2)) inward, so the
 // available width determines both the radius and the approach speed.
 function bendPath(g,q,b,offset,left){
  const angle=ang(b.a-q.a),half=Math.abs(angle)*.5,sign=Math.sign(angle);
  if(half<.018||half>.88||b.r.feature.raceTrack||q.r.feature.siteAisle||q.r.feature.homeDrive)return null;
  const width=Math.min(q.r.width,b.r.width),track=vehicle(g.index).width;
  const laneOffset=clamp(offset,width*.25-.30,width*.25+.30),tangent=Math.tan(half);
  const clearance=sign>0?width*.5-laneOffset:laneOffset;
  const allowance=clamp(clearance-track*.5-.18,.68,1.55);
  const radius=Math.min(allowance/(1-Math.cos(half)),Math.min(32,q.r.len*.47,b.r.len*.47)/tangent-sign*laneOffset);
  if(radius<2.65)return null;
  const lead=(radius+sign*laneOffset)*tangent;
  if(lead<0||left<lead-Math.min(lead*.45,3.5))return null;
  const grip=roadGrip(g),speed=Math.sqrt(radius*3.65*grip);
  const slowing=Math.max(0,(g.v*g.v-speed*speed)/(2*3.45*grip));
  if(left>lead+slowing+Math.max(5,g.v*.7))return null;
  const p=lane(q.r,q.dir,q.r.len-lead,laneOffset);
  return {inRoad:q.r.id,inDir:q.dir,outRoad:b.r.id,outDir:b.dir,sign,radius,
   x:p.x,y:p.y,heading:q.a,length:radius*Math.abs(angle),progress:lead-left,
   runout:clamp((b.r.len-lead)*.28,.8,6)};
 }
 // Steering only. Integrate the actual distance travelled on the arc
 // so the location lookup can switch roads at any point in the bend.
 function followBend(g,a,dt,before){
  let p=junctionGuidePoint(a,a.progress);
  const forward=(g.x-p.x)*Math.cos(p.a)+(g.y-p.y)*Math.sin(p.a);
  a.progress+=clamp(forward,0,Math.max(1,g.v*dt*2));
  p=junctionGuidePoint(a,a.progress);
  const lateral=(g.y-p.y)*Math.cos(p.a)-(g.x-p.x)*Math.sin(p.a);
  if(Math.abs(lateral)>2.5||a.progress>a.length+a.runout){g.bendAssist=null;return;}
  const grip=roadGrip(g),corner=Math.sqrt(a.radius*3.65*grip);
  a.advisory=Math.floor(corner*3.6);
  const entry=Math.max(0,-a.progress-Math.min(corner*.23,2));
  const target=Math.sqrt(corner*corner+2*3.45*grip*entry);
  if(a.progress<a.length&&g.v>target){
   g.v=Math.min(g.v,Math.max(target,before-5.1*grip*dt));g.braking=true;
  }
  const span=Math.min(g.v*.34,a.radius*.31,a.length*.28);
  const s=a.progress+g.v*dt*.5;
  const ramp=d=>{const t=clamp((span-Math.abs(d))/(2*span),0,.5);return t**3*(2-t);};
  const tangent=junctionGuidePoint(a,s).a+a.sign*span*(ramp(s)-ramp(s-a.length))/a.radius;
  const error=ang(tangent-Math.atan2(lateral,clamp(g.v*.65,2,12))-g.a);
  const cap=dt*Math.min(1.28,5.9*grip/Math.max(2,g.v));
  g.a=ang(g.a+clamp(error,-cap,cap));
 }
 // Only an unambiguous continuation of the same road can receive bend
 // assistance. Manual input always takes over, including at a junction.
 function assistRoadBend(g,k,loc,dt,before){
  if(g.turnHelp===false||g.turnManualNode!=null||k.left||k.right||k.reverse||k.brake||k.handbrake||g.pass||!loc||loc.propertyAccess||loc.detour||g.v<.8){g.bendAssist=null;g.bendManualUntil=g.t+.38;return;}
  if(g.t<(g.bendManualUntil||0)||Math.abs(g.steering||0)>.06){g.bendAssist=null;return;}
  const q=direct(loc.r,loc.dir);
  if(loc.r.ring){
   g.bendAssist=null;const ring=loc.r.ring.q,dx=g.x-ring.x,dy=g.y-ring.y,radius=Math.hypot(dx,dy),delta=ang(Math.atan2(dy,dx)-Math.PI/2-g.a);
   if(loc.dir===1&&g.v<=8.5&&Math.abs(radius-ring.r)<loc.r.width/2-.6&&Math.abs(delta)<.32){
    const correction=clamp(-g.v/radius+2.2*delta-.22*(radius-ring.r),-.72,.72);
    g.a=ang(g.a+correction*dt);
   }
   return;
  }
  let a=g.bendAssist;
  if(a&&!(loc.r.id===a.inRoad&&loc.dir===a.inDir||loc.r.id===a.outRoad&&loc.dir===a.outDir)){a=g.bendAssist=null;}
  if(!a){
   const b=bendContinuation(q),d=q.dir===1?loc.u:q.r.len-loc.u,left=q.r.len-d,offset=loc.side*q.dir;
   if(!b||!gpsAllowed(b.r,b.dir,g.index)||Math.abs(ang(g.a-q.a))>.20||offset<.3||offset>q.r.width/2-.4)return;
   if(left<=Math.min(170,38+g.v*g.v/4)){
    const path=bendPath(g,q,b,offset,left);
    if(path){g.bendAssist=path;return followBend(g,path,dt,before);}
   }
   const delta=Math.abs(ang(b.a-q.a)),look=clamp(g.v*.9,5,15);
   if(delta<.07||delta>.60||left>look||left<0||g.v*delta>5.5)return;
   a=g.bendAssist={inRoad:q.r.id,inDir:q.dir,outRoad:b.r.id,outDir:b.dir,offset:Math.min(offset,b.r.width/2-.5)};
  }
  if(a.radius)return followBend(g,a,dt,before);
  const out=roads[a.outRoad],dir=a.outDir;
  const d=loc.r===out?(dir===1?loc.u:out.len-loc.u):0;
  const look=clamp(g.v*.9,5,15),target=lane(out,dir,Math.min(out.len,d+look),a.offset);
  const angle=ang(Math.atan2(target.y-g.y,target.x-g.x)-g.a);
  if(Math.abs(angle)>1.0){g.bendAssist=null;return;}
  const cap=Math.min(.48,4.8/Math.max(5,g.v));
  g.a=ang(g.a+clamp(angle*1.9,-cap,cap)*dt);
  if(loc.r===out&&d>=look&&Math.abs(ang(g.a-direct(out,dir).a))<.055)g.bendAssist=null;
 }
 // Gentle straight-line stability: only assist while already aligned on
 // the correct lane. No teleport, no forced turn or crossing of the centreline.
 function assistStraightLane(g,k,loc,dt){
  g.laneAssist=false;
  if(loc?.propertyAccess)return;
  if(g.turnHelp===false||g.turnManualNode!=null||k.left||k.right||k.reverse||k.brake||k.handbrake||g.signal||g.turnAssist||g.pass){
   g.laneManualUntil=g.t+.24;return;
  }
  if(loc?.detour){
   const p=travelPose(g.roadSupport.path,loc.pathD+Math.max(4,g.v*.9)),target=Math.atan2(p.y-g.y,p.x-g.x);
   g.a=ang(g.a+clamp(ang(target-g.a)*2,-.65,.65)*dt);g.laneAssist=true;return;
  }
  if(!loc||g.bendAssist||g.v<.8||g.t<(g.laneManualUntil||0)||Math.abs(g.steering||0)>.06)return;
  const r=loc.r,dir=loc.dir,offset=loc.side*dir,heading=direct(r,dir).a,delta=ang(heading-g.a);
  const d=dir===1?loc.u:r.len-loc.u,wc=workControl(r,dir,d,g.worldT);
  if(g.turnHelp!==false&&wc&&wc.zone.kind!=="shoulder"&&(wc.green||wc.gap<0)&&Math.abs(delta)<.45){
   const p=workLane(r,dir,d+clamp(g.v*1.2,6,15)),error=ang(Math.atan2(p.y-g.y,p.x-g.x)-g.a);
   g.a=ang(g.a+clamp(error*2,-.32,.32)*dt);g.laneAssist=true;return;
  }
  if(r.oneway||r.ramp||r.station||r.feature.roundabout||r.feature.parking||r.feature.closed||r.feature.narrow||offset<.35||offset>r.width/2-.25||Math.abs(delta)>(g.v<14?.30:.22))return;
  // Do not recenter in the overlap of a junction. Resume once on the road.
  const margin=Math.max(8,g.v*.65);
  if(Math.min(loc.u,r.len-loc.u)<margin)return;
  const centre=r.width*.25,desired=clamp(offset,centre-.24,centre+.24);
  const look=clamp(g.v*1.12,7,28),targetAngle=heading+Math.atan2(desired-offset,look);
  const error=ang(targetAngle-g.a);
  if(Math.abs(error)<.0005)return;
  const cap=Math.min(.36,3.4*roadGrip(g)/Math.max(5,g.v));
  g.a=ang(g.a+clamp(error*2.55,-cap,cap)*dt);g.laneAssist=true;
 }
 // Distant AI can use the world's coarser clock on slow devices. Contacts,
 // player controls and the trailer stay on the original 25 ms clock. As soon
 // as another vehicle is close, flush any remainder and return to full rate.
 const deferredTraffic=new WeakMap();
 function stepTraffic(g,dt,constrained,idle=false){
  const pending=deferredTraffic.get(g)||0;
  if(!constrained&&!pending)return traffic(g,dt,idle);
  const seconds=pending+dt;
  if(constrained&&seconds<.1-1e-8&&!g.accident&&!g.policeStop&&!g.practice&&Math.abs(g.v)<18){
   let clear=true;
   for(const n of g.traffic){
    const p=npcPoint(n);
    if(Math.abs(p.x-g.x)<45&&Math.abs(p.y-g.y)<45){clear=false;break;}
   }
   if(clear){deferredTraffic.set(g,seconds);return;}
  }
  deferredTraffic.delete(g);
  return traffic(g,seconds,idle);
 }
 // A nearby moving bus or lorry first pushes air aside at its nose,
 // then draws the rider back toward its wake. Apply only a bounded
 // roll demand, never a scripted lane change or lateral displacement.
 function bikeWake(g){
  if(g.v<2.5||g.practice||!g.traffic.length)return 0;
  const f=Math.cos(g.a),s=Math.sin(g.a);
  let roll=0;
  for(const n of g.traffic){
   if(n.crashed||!(n.v>3)||!(n.kind==="bus"||n.kind==="freight"||n.serviceType==="freight"||n.kind==="garbage"||n.learner!==undefined&&vehicle(n.trainingIndex).type==="hgv"))continue;
   const p=npcPoint(n),dx=p.x-g.x,dy=p.y-g.y;
   if(Math.abs(dx)>22||Math.abs(dy)>22)continue;
   const side=dy*f-dx*s,gap=Math.abs(side)-actorWidth(n)*.5;
   if(gap<.45||gap>=5.75)continue;
   const alignment=Math.cos(npcHeading(n)-g.a);
   if(Math.abs(alignment)<.86)continue;
   const speed=Math.abs(g.v-n.v*alignment);
   if(speed<4)continue;
   const along=dx*f+dy*s,half=alignment*actorLength(n)*.5;
   const nose=Math.max(0,1-Math.abs(along+half)/4.6);
   const tail=Math.max(0,1-Math.abs(along-half)/6);
   roll+=Math.sign(side)*(.052*tail-.077*nose)*clamp((speed-4)/18,0,1)*(5.75-gap)/5.3;
  }
  return clamp(roll,-.063,.063);
 }
 function step(g,k,dt,withTraffic=true,constrained=false){
  if(g.done)return;if(g.wordQuiz){g.v=0;return;}if(g.fuelQuiz||accidentActive(g)||policeHold(g)||g.practiceExam||g.roadQuiz?.kind==="start"||g.mission?.phase==="quiz"){advanceWorld(g,dt);return;}dt=clamp(dt,0,.05);const old=turnLocation(g,drivableLocation(g)),ox=g.x,oy=g.y,oa=g.a,oldTrailer=g.trailerState?{...g.trailerState}:null,v=vehicle(g.index);if(withTraffic&&!pedestrianTrafficState.has(g))pedestrianTrafficTick(g,dt);g.t+=dt;g.worldT=(Number.isFinite(g.worldT)?g.worldT:0)+dt;tickSignal(g,dt);
  // A held button finishes one turn. Its release or an opposite press restores free steering.
  if(g.turnHeld){
   const same=g.turnHeld===1?"right":"left",other=g.turnHeld===1?"left":"right";
   const next=old&&!old.propertyAccess?direct(old.r,old.dir):null,nearNext=next&&next.to.id!==g.turnHeldNode&&next.to.edges.length>2&&Math.hypot(g.x-next.to.x,g.y-next.to.y)<Math.max(14,Math.min(26,g.v*1.25+10));
   if(!k[same]||k[other]||g.turnHelp===false||k.reverse||k.brake||k.handbrake||nearNext)g.turnHeld=0;
   else k={...k,[same]:false};
  }
  if(old?.r.feature.raceWet&&Number.isFinite(g.raceMotion)&&!g.driftSlip&&k.handbrake&&g.v>4.2&&v.type==="motorcar"&&!v.trailer)
   g.driftSlip=clamp(ang(g.a-g.raceMotion),-.95,.95);
  if(k.handbrake&&g.turnAssist&&g.v>4.2&&v.type==="motorcar"&&!v.trailer)g.steering=g.visualSteering||0;
  const winter=snowCover(g.x,g.y)?winterAt(g.x,g.y,g.weather):null;
  const beforeSlopeSpeed=g.v,previousSlip=g.driftSlip||0,rackYaw=steer(g,k,dt,old?drivingLimit(old,g.index):null,winter);
  const practiceSlope=practiceGradient(g.x,g.y,g.a);
  if(practiceSlope&&!k.brake&&!k.handbrake){
   // The normal drivetrain first brakes an opposite rolling direction. On an
   // incline, once that braking reaches zero the selected drive must engage in
   // the same tick, or gravity would trap the car at a tiny reverse velocity.
   if(Math.abs(g.v)<1e-8&&k.gas&&!k.reverse&&beforeSlopeSpeed<0)g.v=(authoredAcceleration(v,0)??v.acceleration??(["hgv","bus","agricultural"].includes(v.type)?1.25:2.1))*dt;
   if(Math.abs(g.v)<1e-8&&k.reverse&&!k.gas&&beforeSlopeSpeed>0)g.v=-1.1*dt;
   g.v=clamp(g.v-9.81*practiceSlope*dt,-3.8,v.top/3.6);
  }
  // A corner entered on the handbrake remains manual while the rear axle
  // is still settling, even if a lane or junction guide is under the car.
  if(g.driftSlip||g.driftYaw||old?.r.feature.raceTrack||Number.isInteger(old?.r.feature.practicePad)){g.turnAssist=null;g.turnHeld=0;g.bendAssist=null;g.laneAssist=false;}else if(!assistJunctionTurn(g,k,old,dt,oa,beforeSlopeSpeed)){assistRoadBend(g,k,old,dt,beforeSlopeSpeed);assistStraightLane(g,k,old,dt);}
  // The rendered rack also follows a guided turn. For a rolling tyre,
  // steering is set by wheelbase and curvature rather than raw key travel.
  // While sliding the driver can visibly countersteer against the yaw.
  const singleTrack=v.type==="motorcycle"||v.type==="moped";
  const axles=rollingAxles(v);
  const spin=g.driftSlip||g.driftYaw,rollTurn=spin?rackYaw*dt:ang(g.a-oa);
  const slideWeight=spin?Math.min(1,Math.abs(g.driftSlip)*6+Math.abs(g.driftYaw)*.35):0;
  // Trailer wheels do not steer. Use the tractor wheelbase and actual
  // change of heading, including when a junction guide controls the rack.
  const curvature=dt>0&&Math.abs(g.v)>.04?2*Math.sin(rollTurn*.5)/(g.v*dt):0;
  const along=Math.sqrt(Math.max(0,1-(axles.rear*curvature)**2));
  const rolling=clamp(Math.atan2(axles.base*curvature,along)/(singleTrack?.33:.62),-1,1);
  const demand=rolling+(g.steering-rolling)*slideWeight;
  const rack=g.visualSteering||0;
  g.visualSteering=Math.abs(g.v)<.04?0:rack+clamp(demand-rack,-8*dt,8*dt);
  // Lateral acceleration sets equilibrium lean, but roll has inertia.
  // A short opposite steering input initiates a change of bank at speed.
  if(singleTrack){
   const lateral=g.v*ang(g.a-oa)/Math.max(.001,dt);
   const target=g.v>.5?clamp(Math.atan2(lateral,9.81)+bikeWake(g),-.72,.72):0;
   let bank=g.bikeBank||0,rate=g.bikeRollRate||0;
   const freq=g.v<.6?20:clamp(17-v.mass*13-g.v*.1,10,16);
   const n=Math.ceil(dt/.0125);
   for(let i=0;i<n;i++){
    rate+=((target-bank)*freq*freq-1.62*freq*rate)*dt/n;
    bank=clamp(bank+rate*dt/n,-.72,.72);
   }
   g.bikeRollRate=rate;
   g.bikeBank=bank;
   g.bikeCounter=clamp(-.085*rate,-.22,.22)*clamp((g.v-3)/6,0,1);
  }else if(g.bikeBank||g.bikeRollRate||g.bikeCounter){
   g.bikeBank=g.bikeRollRate=g.bikeCounter=0;
  }
  // On southern passes gravity affects the braking distance too. Blend
  // from the original release brake at the snow line. A stopped vehicle
  // stays on its brakes, including when steering or reversing on a hill.
  const powered=(k.gas||k.reverse)&&!k.brake&&!k.handbrake&&Math.abs(g.v)>.08;
  if(!practiceSlope&&g.v!==0&&(winter||powered&&old?.r&&!old.propertyAccess)){
   const undulation=old?.r&&!old.propertyAccess?roadSlope(old.r,old.u,g.a):0;
   const slope=undulation*(powered?1:winter.snow)+(winter?mountainGrade(winter,g.a)+(!old?bankGrade(g.x,g.y,g.a):0):0);
   if(slope){
    const cap=k.gas&&!k.brake&&!k.handbrake&&!g.gasManual&&g.gasLimit>0?Math.min(v.top,g.gasLimit)/3.6:null;
    // Speed assistance compensates the grade at the setpoint, including
    // the transition into a downhill section. Manual throttle stays free.
    if(cap===null||g.v<cap-1e-7){
     const adjusted=g.v-9.81*slope*dt;
     g.v=g.v*adjusted<0?0:clamp(adjusted,-3.8,cap??v.top/3.6);
    }
   }
  }
  const travel=Math.min(Math.abs(g.v)*dt,F.available(g))*Math.sign(g.v),travelA=raceTravelHeading(g,old,k,dt,oa,previousSlip,rollTurn,slideWeight);g.x+=Math.cos(travelA)*travel;g.y+=Math.sin(travelA)*travel;
  let trailer=trailerStep({x:ox,y:oy,a:oa},g,v,g.trailerState);
  if(trailer?.blocked&&g.v>0&&g.turnAssist){
   // A late steering assist must not force the tow vehicle through its trailer.
   // Limit the tractor's real yaw, retaining forward distance and drawbar length.
   const requested=ang(g.a-oa);let lo=0,hi=1;
   for(let i=0;i<12;i++){const f=(lo+hi)/2,a=ang(oa+requested*f),p={x:ox+Math.cos(a)*travel,y:oy+Math.sin(a)*travel,a};if(trailerStep({x:ox,y:oy,a:oa},p,v,g.trailerState).blocked)hi=f;else lo=f;}
   g.a=ang(oa+requested*lo);g.x=ox+Math.cos(g.a)*travel;g.y=oy+Math.sin(g.a)*travel;
   trailer=trailerStep({x:ox,y:oy,a:oa},g,v,g.trailerState);
  }
  if(trailer){g.trailerState=trailer;if(trailer.blocked){g.x=ox;g.y=oy;g.a=oa;g.v=0;g.braking=true;g.articulationWarning="Zestaw mocno złamany — podjedź do przodu i wyprostuj przyczepę.";}else g.articulationWarning=Math.abs(ang(g.a-trailer.angle))>1.0?"Duży kąt przyczepy — cofaj powoli, w razie potrzeby podjedź do przodu.":"";}else{g.trailerState=null;g.articulationWarning="";}
  g.propertyWarning="";
  const playing=neighborhoodPlayNear(g,24).children.filter(p=>p.parkingFootball);
  if(playing.length){g.propertyWarning="Dzieci grają w piłkę na parkingu — zwolnij, obserwuj i bądź gotowy do zatrzymania.";
   if(Math.abs(travel)>1e-7&&playing.some(p=>playerContact(g,p,0,.9,.9))){g.x=ox;g.y=oy;g.a=oa;g.v=0;g.braking=true;if(trailer)g.trailerState=oldTrailer;if(!g.playgroundStop)fault(g,10,"Zbyt mały odstęp od dzieci na parkingu","Zatrzymaj się i poczekaj, aż tor jazdy będzie wolny.");g.playgroundStop=true;}
  }else g.playgroundStop=false;
  if(Math.abs(travel)>1e-7&&g.v){
   const from={index:g.index,x:ox,y:oy,a:oa,trailerState:oldTrailer};
   const obstruction=streetImpact(g,from,true);
   if(obstruction)staticImpact(g,from,obstruction,travel);
   if(accidentActive(g))return;
  }
  let cur=turnLocation(g,drivableLocation(g));
  if(cur){const a=R.access(cur.r.tag,v,cur.r.oneway&&cur.dir===-1);if(a?.code&&(!old||old.r!==cur.r||cur.r.oneway&&cur.dir===-1)){if(g.blocked!==cur.r.id)fault(g,30,a.reason,"Wybierz dozwolony wjazd dla swojego pojazdu.");g.blocked=cur.r.id;g.x=ox;g.y=oy;g.a=oa;g.v=0;cur=old;if(trailer)g.trailerState=trailerStep({x:ox,y:oy,a:oa},{x:ox,y:oy,a:oa},v,g.trailerState);}else g.blocked=null;}
  // Do not allow off-road shortcuts through rivers, lakes or sea.
  if(!cur&&Math.abs(travel)>1e-7&&g.x>=0&&g.x<=SIZE&&g.y>=0&&g.y<=SIZE&&landAt(g.x,g.y)==="water"){fault(g,100,"Wjazd do wody — przejazd przerwany.","Skorzystaj z drogi prowadzącej przez most.");g.done=true;g.v=0;return;}
  const distBefore=g.dist,fuelBefore=g.fuel,earnedBefore=g.earned;
  const moved=Math.hypot(g.x-ox,g.y-oy);if(cur)F.advance(g,moved);else{g.fuel=Math.max(0,g.fuel-moved*g.consumption/100000);if(!g.off){if(!old?.r.feature.raceTrack)fault(g,10,"Zjazd z jezdni","Zwolnij i wróć na jezdnię, gdy będzie wolna.");g.off=true;}const terrain=landAt(g.x,g.y),cap=terrain==="forest"?3:5;g.v=Math.sign(g.v)*Math.max(0,Math.min(Math.abs(g.v),Math.max(cap,Math.abs(g.v)-7*dt)));}
  if(cur?.propertyAccess){g.off=false;g.pass=null;g.passDanger="";g.wrong=0;g.wrongFlag=false;g.approach=null;g.pendingTurn=null;g.turnApproach=null;g.follow=null;g.followWarning="";g.passWarning="Podjazd · manewruj powoli; przed wyjazdem sprawdź chodnik, drogę rowerową i jezdnię.";}
  if(cur?.r.feature.raceTrack){g.off=false;g.wrong=0;g.wrongFlag=false;g.pass=null;g.passWarning="";g.passDanger="";g.approach=null;g.pendingTurn=null;g.turnApproach=null;g.follow=null;g.followWarning="";}
  if(cur&&!cur.propertyAccess&&!cur.r.feature.raceTrack){
   g.off=false;const r=cur.r,dir=cur.dir,q=direct(r,dir),left=dir===1?r.len-cur.u:cur.u,kmh=Math.abs(g.v)*3.6,limit=drivingLimit(cur,g.index);
   R.assess(g,kmh,limit,dt);if(withTraffic)enforceSpeed(g,old,cur,kmh,limit);
   playerPass(g,cur,dt);
   if(withTraffic&&!Number.isInteger(r.feature.practicePad))playerFollowing(g,cur,dt);else{g.follow=null;g.followWarning="";}
   const kind=rule(r,dir),key=r.id+":"+dir;
   const playerExit=g.turnAssist?.inRoad===r.id&&g.turnAssist.inDir===dir?direct(roads[g.turnAssist.outRoad],g.turnAssist.outDir):
    g.signal&&playerTurnChoices(q,g.signal,g.index).length>1?null:turnExit(r,dir,g.signal);
   const junction=withTraffic&&left<32&&left>0?junctionReason(r,dir,r.len-left,Math.abs(g.v),localActors(g),"player",playerExit,playerLength(g),g.worldT,vehicle(g.index).width||1.85):null;
   if(junction==="queue")g.passWarning="Nie wjeżdżaj na skrzyżowanie — poczekaj, aż za nim będzie miejsce na cały Twój pojazd.";
   else if(junction==="merge")g.passWarning="Przed zmianą pasa ustąp pojazdom jadącym pasem, na który wjeżdżasz.";
   else if(junction==="rampYield")g.passWarning="Zjazd z łącznicy. Ustąp pierwszeństwa na drodze poprzecznej.";
   else if(junction==="entry")g.passWarning="Włączasz się do ruchu. Ustąp uczestnikom ruchu na drodze.";
   else if(junction==="right")g.passWarning="Skrzyżowanie: pojazd nadjeżdża z prawej strony.";
   else if(junction==="priority")g.passWarning=q.to.type==="roundabout"?"Ustąp pojazdom jadącym po rondzie.":"Ustąp pojazdowi na drodze z pierwszeństwem.";
   else if(junction==="oncoming")g.passWarning="Skręt w lewo: ustąp pojazdowi z przeciwka.";
   else if(junction==="occupied")g.passWarning="Poczekaj, aż skrzyżowanie będzie wolne.";
   const stopAt=approachStopDistance(r,dir);
   if(q.to.type&&left<Math.max(24,stopAt+15)&&left>0){
    if(g.approach?.key!==key)g.approach={key,stopped:false,checked:false};
    if(Math.abs(g.v)<.12&&left>=stopAt-1&&left<=stopAt+9)g.approach.stopped=true;
    const previous=old?.r===r?(dir===1?r.len-old.u:old.u):left;
    if(left<stopAt&&previous>=stopAt&&!g.approach.checked){g.approach.checked=true;
     if(kind==="stop"&&!g.approach.stopped)fault(g,20,"Brak zatrzymania przed STOP","Przed wjazdem zatrzymaj pojazd do zera w miejscu zatrzymania.");
     if(kind==="light"&&!darkSignal(g,cur)&&["red","redyellow"].includes(light(q.to,g.worldT,r)))fault(g,30,"Wjazd na czerwonym świetle","Zatrzymaj się przed sygnalizatorem i poczekaj na zielone.");
     // Exit storage is assessed at the real conflict zone, not at the stop line.
     if(junction==="right"||junction==="priority")fault(g,25,junction==="right"?"Nieustąpienie pierwszeństwa pojazdowi z prawej strony (art. 25 PoRD)":"Nieustąpienie pierwszeństwa na skrzyżowaniu","Przed wjazdem przepuść pojazd mający pierwszeństwo.");
    }
   }else g.approach=null;
   if(withTraffic&&old&&old.r!==r&&(propertyRoad(old.r)||old.r.ramp)&&publicCarriageway(r)&&!r.ramp&&g.v>0){
    const from=direct(old.r,old.dir);
    const control=rampControl(old.r,from.to)||(from.to.propertyExit&&propertyRoad(old.r)&&from.to.type!=="light"?"entry":null);
    if(control&&from.to===q.from&&entryConflict(from,0,g.v,localActors(g),"player",q,playerLength(g),control)){
     if(control==="merge")fault(g,25,"Wymuszenie przy zmianie pasa (art. 22 ust. 4 PoRD)","Przed zmianą pasa oceń odstęp i prędkość pojazdów na pasie docelowym.");
     else if(control==="rampYield")fault(g,25,"Nieustąpienie pierwszeństwa przy wyjeździe z łącznicy","Przed znakiem A-7 sprawdź, czy możesz wjechać bez wymuszenia.");
     else fault(g,25,"Nieustąpienie pierwszeństwa przy włączaniu się do ruchu (art. 17 PoRD)","Przed wyjazdem oceń ruch na drodze i poczekaj na bezpieczną lukę.");
    }
   }
   const maneuver=old?.r.feature.raceTrack&&r.feature.raceAccess?null:playerJunctionManeuver(g,old,cur,oa);
   if(maneuver){
    if(maneuver.signal!==maneuver.required)fault(g,5,"Brak odpowiedniego kierunkowskazu","Przed tym manewrem włącz "+(maneuver.required===1?"prawy":"lewy")+" kierunkowskaz.");
    // Priority is assessed against the actual committed left turn, not a transient projection.
    if(withTraffic&&maneuver.kind==="left"&&opposingTurnConflict(roads[maneuver.fromRoad],maneuver.fromDir,maneuver.fromD,Math.abs(g.v),localActors(g),"player",q,g.worldT))fault(g,25,"Nieustąpienie pojazdowi z przeciwka przy skręcie w lewo (art. 25 ust. 1 PoRD)","Przed skrętem w lewo przepuść nadjeżdżający pojazd.");
   }
   for(const c of nearby(g,30)){if(c.r!==r||casualtyUnavailable(g,c.id))continue;const p=ped(c,g.worldT);if((p.crossing||p.entering)&&Math.hypot(g.x-c.x,g.y-c.y)<5&&Math.abs(g.v)>.3&&g.pedFlag!==c.id){fault(g,40,"Nieustąpienie pieszemu","Zwolnij przed przejściem i pozwól pieszemu przejść.");g.pedFlag=c.id;g.pedestrianProtest={id:p.id,x:g.x,y:g.y,until:g.worldT+2.4};}if(Math.hypot(g.x-c.x,g.y-c.y)>12&&g.pedFlag===c.id)g.pedFlag=null;}
  }
  if(withTraffic&&(g.exitQueueState||old&&old.r.len-(old.dir===1?old.u:old.r.len-old.u)<33))playerQueueAssess(g,old,cur,localActors(g),dt);
  surfaceTick(g,{x:ox,y:oy,a:oa,trailerState:oldTrailer},dt,cur);
  chassisMotion(g.suspension,g.v,beforeSlopeSpeed,g.a-oa+previousSlip-(g.driftSlip||0),dt,v);
  if(g.driftSlip||previousSlip)recordSlide(g,v,cur);
  recordTerrainTracks(g,{x:ox,y:oy,a:oa,trailerState:oldTrailer},dt,old,cur);
  g.raceWarning=cur?.r.feature.raceWet?(g.raceSlip>.08?"POŚLIZG · zmniejsz gaz i skoryguj tor jazdy":"Mokry sektor toru · przyczepność 1/3 · bez limitu prędkości"):cur?.r.feature.raceTrack?"Tor zamknięty · sektor suchy · bez limitu prędkości":"";
  g.workWarning="";
  if(cur&&worksByRoad.has(cur.r)){const wc=workControl(cur.r,cur.dir,cur.dir===1?cur.u:cur.r.len-cur.u,g.worldT,localActors(g),"player",playerLength(g));if(wc){g.workWarning=wc.zone.kind==="shoulder"?"Roboty na poboczu · zwolnij i zachowaj odstęp":wc.green?"Roboty drogowe · zielone · jedź żółtym torem do 30 km/h":"Roboty drogowe · czerwone · czekaj przed sygnalizatorem";if(old?.r===cur.r&&wc.zone.kind!=="shoulder"&&!wc.green){const entry=wc.zone.d-cur.dir*(wc.zone.length/2+47),before=(entry-old.u)*cur.dir-playerLength(g)/2;if(before>=0&&wc.gap<0&&g.workViolation!==wc.zone.id){fault(g,15,"Wjazd na czerwonym świetle przed robotami","Poczekaj przed sygnalizatorem tymczasowym.");g.workViolation=wc.zone.id;}}}}
  assessP4(g,{x:ox,y:oy,a:oa,trailerState:oldTrailer},old,cur);
  if(!cur){g.pendingTurn=null;g.turnApproach=null;g.follow=null;g.followWarning="";g.passDanger="";}
  g.roughWarning="";g.animalWarning="";
  for(const hazard of hazardsNear(g.x,g.y,100)){
   const distance=Math.hypot(g.x-hazard.x,g.y-hazard.y);
   if(hazard.type==="rough"&&cur?.r===hazard.r&&Math.abs(cur.u-hazard.d)<=hazard.length/2){
    g.roughWarning="Nierówna nawierzchnia · dostosuj prędkość";
    if(Math.abs(g.v)>35/3.6)g.v*=Math.exp(-.32*dt);
   }
   if(hazard.type==="bump"&&distance<2.2&&Math.abs(g.v)*3.6>20&&g.hazardSeen!==hazard.id){fault(g,10,"Za szybki przejazd przez próg zwalniający","Zwolnij przed progiem. W tym zadaniu przejedź go z prędkością do 20 km/h.");g.v*=.55;g.hazardSeen=hazard.id;}
   if(distance>12&&g.hazardSeen===hazard.id)g.hazardSeen=null;
   if(withTraffic&&(hazard.type==="wildlife"||hazard.type==="pet")){
    const animal=wildlife(hazard,g.worldT),name=animal.species==="cat"?"Kot":animal.species==="dog"?"Pies":hazard.domestic?"Zwierzę gospodarskie":"Dzikie zwierzę";
    if(cur?.r===hazard.r&&Number.isFinite(animalYield(cur.r,cur.dir,cur.dir===1?cur.u:cur.r.len-cur.u,playerLength(g),hazard,animal,roadGrip(g))))g.animalWarning=name+" przy jezdni — zwolnij i zachowaj odstęp.";
    if((v.trailer?playerBodies(g).some(b=>animalContact(b,b.length,b.width,animal)):animalContact(g,playerLength(g),v.width||1.85,animal))){fault(g,100,hazard.type==="pet"?"Kolizja ze zwierzęciem domowym.":hazard.domestic?"Kolizja ze zwierzęciem gospodarskim.":"Kolizja z dzikim zwierzęciem.","Obserwuj pobocze i zwolnij, gdy zwierzę zbliża się do drogi.");g.done=true;g.v=0;return;}
   }
  }
  if(withTraffic){
   const priorTraffic=stepTraffic(g,dt,constrained);
   const trams=tramsNear(g,90);
   if(cur)for(const c of crossingsOnRoad(cur.r)){
    const oldSide=ox-c.x,newSide=g.x-c.x;
    if(Math.abs(newSide)<7&&Math.abs(oldSide)>=7&&Math.abs(g.y-c.y)<7&&trams.some(t=>t.line===c.line&&Math.abs(t.y-c.y)<12+t.v*2)&&g.railFlag!==c.id){fault(g,30,"Nieustąpienie pierwszeństwa tramwajowi na przejeździe (art. 25 PoRD)","Poczekaj przed torowiskiem, aż tramwaj przejedzie.");g.railFlag=c.id;}
    if(Math.abs(newSide)>18&&g.railFlag===c.id)g.railFlag=null;
   }
   const prior={x:ox,y:oy,a:oa,length:v.length,width:v.width,actors:priorTraffic,dt,trailerState:oldTrailer};
   const contacts=playerContacts(g,trams,g,prior);
   if(g.handoverContacts?.length){
    g.handoverContacts=g.handoverContacts.filter(id=>contacts.some(c=>c.id===id));
    // After first aid, an existing contact must let the player back out
    // without repeating the quiz. It cannot grant a pass through the wreck.
    for(const c of contacts)if(c.body&&g.handoverContacts.includes(c.id)){
     const b=c.body;
     if((g.x-ox)*(b.x-ox)+(g.y-oy)*(b.y-oy)>1e-8){
      g.x=ox;g.y=oy;g.a=oa;g.trailerState=oldTrailer;g.v=0;g.braking=true;
      g.dist=distBefore;g.fuel=fuelBefore;g.earned=earnedBefore;
      g.propertyWarning="Pojazd blokuje przejazd. Wycofaj lub odjedź w przeciwną stronę.";
      return;
     }
    }
   }
   const contact=contacts.find(c=>!g.handoverContacts?.includes(c.id)&&(!c.victim||c.victim.kind!=="pedestrian"||moved>.0001));
   if(contact&&contacts.length===1&&fenderContact(g,contact,trams)){
    // Count only the distance actually travelled after resolving the panel.
    const covered=Math.min(moved,Math.hypot(g.x-ox,g.y-oy));
    if(covered<moved&&cur){
     g.dist=distBefore;g.fuel=fuelBefore;g.earned=earnedBefore;
     if(covered>1e-7)F.advance(g,covered);
    }
   }else if(contact){
    if(contact.t<1){
     Object.assign(g,contactPoseAt(prior,g,contact.t));
     if(oldTrailer&&g.trailerState){
      g.trailerState={...g.trailerState,angle:ang(oldTrailer.angle+ang(g.trailerState.angle-oldTrailer.angle)*contact.t),pose:{x:g.x,y:g.y,a:g.a}};
     }
     if(contact.hit&&contact.prev!==contact.body){
      contact.hit.contactPose=contactPoseAt(contact.prev,contact.body,contact.t);
      if(contact.hit.trailerState&&contact.prev?.bodies&&contact.body.bodies){
       const tail=contactPoseAt(contact.prev.bodies[1],contact.body.bodies[1],contact.t);
       contact.hit.trailerState={...contact.hit.trailerState,angle:tail.a,pose:{...contact.hit.contactPose}};
      }
      contact.hit.crashed=true;
     }
    }
    if(contact.hit?.kind==="farm"&&!g.traffic.includes(contact.hit)){
     g.farmRetired??=[];g.farmRetired.push(Number(contact.id.slice(5)));
    }
    // A fast vehicle can hit a stopped player. Use actual pre-impact
    // velocities and the closing component, never a rounded speedometer.
    const other=contact.hit||contact.fixture||contact.victim;
    const slow=Math.max(Math.abs(g.v),Math.abs(other?.v||0))<quizCollisionSpeed;
    const own={x:g.x,y:g.y,a:g.a,v:g.v,driftSlip:g.driftSlip,length:v.length,width:v.width};
    if(v.trailer)own.bodies=playerBodies(g);
    const light=slow||!!contact.body&&impactRecord(own,{...contact.body,v:other?.v||0}).normal<quizCollisionSpeed;
    startAccident(g,{x:ox,y:oy,a:oa},Math.random,contact.hit,contact.victim,contact.fixture,light);return;
   }
   pedestrianTrafficTick(g,dt);

  }
  tickPolice(g,dt);
  if(g.x<0||g.x>SIZE||g.y<0||g.y>SIZE){fault(g,100,"Opuszczenie mapy.","Na skraju mapy wybierz drogę powrotną.");g.done=true;g.v=0;return;}
  if(practicePadAt(g.x,g.y)||g.practice)practiceGuide(g);
  missionObserve(g,old,cur,dt);const outcome=F.outcome(g);if(outcome){g.done=true;g.v=0;if(outcome==="win")g.bank+=F.points(g);}
 }
 // Collision footprints use the same species dimensions as the visible bodies.
 function animalDimensions(species){return ({cat:[.65,.30],dog:[1.1,.42],moose:[2.8,.86],cow:[2.5,.86],boar:[1.45,.62],sheep:[1.25,.62],roe:[1.4,.62],deer:[2.1,.62],fox:[.95,.32],hare:[.60,.28],wolf:[1.55,.45],badger:[.87,.34],horse:[2.65,.82],goat:[1.18,.49],chicken:[.46,.23]})[species]||[1.4,.62];}
 function animalContact(pose,length,width,animal){
  if(!animal.visible)return false;
  const [al,aw]=animalDimensions(animal.species),dx=animal.x-pose.x,dy=animal.y-pose.y,pa=pose.a,aa=animal.a;
  return [pa,pa+Math.PI/2,aa,aa+Math.PI/2].every(a=>{
   const distance=Math.abs(dx*Math.cos(a)+dy*Math.sin(a));
   const pr=length/2*Math.abs(Math.cos(pa-a))+width/2*Math.abs(Math.sin(pa-a));
   const ar=al/2*Math.abs(Math.cos(aa-a))+aw/2*Math.abs(Math.sin(aa-a));
   return distance<=pr+ar;
  });
 }
 function animalYield(r,dir,d,length,h,animal,grip=1){
  if(h.r!==r||!animal.visible)return Infinity;
  const [al,aw]=animalDimensions(animal.species),p=projection(r,animal.x,animal.y),toward=p.side*Math.sin(animal.a-r.a)<0;
  const edge=r.width/2+Math.max(al,aw)/2;
  if(!animal.crossing&&!(animal.v>0&&toward&&Math.abs(p.side)<=edge+6))return Infinity;
  const delta=(dir===1?h.d:r.len-h.d)-d;
  if(delta < -length/2-Math.max(al,aw)/2||delta>100)return Infinity;
  return Math.sqrt(Math.max(0,2*3.1*grip*(delta-length/2-Math.max(al,aw)/2-1.5)));
 }
 function wildlife(h,t){
  const species=h.species||"deer",speed=animalSpeed[species]||3,period=h.period||90,span=h.r.width+(h.domestic?14:64),duration=span/speed;
  const clock=t+h.phase,cycle=Math.floor(clock/period),p=mod(clock,period),start=13+(h.id%7)*2;
  const ratio=clamp((p-start)/duration,0,1),dir=(cycle+h.id)%2===0?1:-1,s=(ratio-.5)*span*dir;
  const moving=p>=start&&p<start+duration;return {id:"crossing-"+h.id,seed:h.id*31+17,x:h.x-h.r.dy*s,y:h.y+h.r.dx*s,a:h.r.a+dir*Math.PI/2,species,domestic:!!h.domestic,v:moving?speed:0,walkDistance:Math.max(0,ratio*span),gaitStrength:clamp(Math.min(p-start,start+duration-p)/.55,0,1)*Math.min(1,speed/2),grazeAmount:0,behavior:moving?speed>2?"run":"walk":"watch",visible:p>=start-4&&p<=start+duration+2,crossing:moving&&Math.abs(s)<=h.r.width/2+1};
 }
 function daylight(date=new Date()){
  const day=Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,1))/86400000)+1;
  const dec=.409*Math.sin((day-81)*2*Math.PI/365),lat=52*Math.PI/180,half=Math.acos(clamp(-Math.tan(lat)*Math.tan(dec),-1,1))*12/Math.PI;
  const noon=12+(date.getMonth()>=3&&date.getMonth()<=8?1:0),sunrise=noon-half,sunset=noon+half,hour=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;
  const level=clamp(Math.min((hour-sunrise+.55)/1.1,(sunset+.55-hour)/1.1),0,1);
  return {hour,sunrise,sunset,level,night:level<.35,label:level<.35?"Noc":level<.85?"Zmierzch / świt":"Dzień",clock:String(date.getHours()).padStart(2,"0")+":"+String(date.getMinutes()).padStart(2,"0")};
 }

 const crops=[
  {id:"wheat",label:"Pszenica",color:"#bdae70",row:"#9e8c53",height:.7},
  {id:"rye",label:"Żyto",color:"#b7ab6b",row:"#8c8e4b",height:.9},
  {id:"barley",label:"Jęczmień",color:"#c8c087",row:"#9b9e52",height:.6},
  {id:"maize",label:"Kukurydza",color:"#608548",row:"#3f6538",height:1.9},
  {id:"rape",label:"Rzepak",color:"#c1bd61",row:"#929b4b",height:1.1},
  {id:"potato",label:"Ziemniaki",color:"#858158",row:"#46693e",height:.4},
  {id:"beet",label:"Buraki",color:"#6c874e",row:"#426235",height:.5},
  {id:"ploughed",label:"Zaorane pole",color:"#927151",row:"#6d5039",height:0}
 ];
 const farmDistricts=new Map();
 function farmHash(x,y){
  let h=Math.imul(x+91,73856093)^Math.imul(y+73,19349663);
  h=Math.imul(h^(h>>>16),0x45d9f3b);return (h^(h>>>16))>>>0;
 }
 function cropAt(x,y){
  // Long field strips share a bearing around each farm. Adjacent estates
  // meet along irregular boundaries and cultivate independently.
  const bx=Math.floor(x/4800),by=Math.floor(y/4800);let nearest=null,best=Infinity;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const ix=bx+dx,iy=by+dy,key=ix*101+iy;let estate=farmDistricts.get(key);
   if(!estate){const h=farmHash(ix,iy),a=(h%180)*Math.PI/180;estate={x:(ix+.23+((h>>>8)%53)/100)*4800,y:(iy+.23+((h>>>16)%53)/100)*4800,c:Math.cos(a),s:Math.sin(a),key};farmDistricts.set(key,estate);}
   const dist=(x-estate.x)**2+(y-estate.y)**2;if(dist<best){best=dist;nearest=estate;}
  }
  const u=x-nearest.x,v=y-nearest.y,east=u*nearest.c+v*nearest.s+65*Math.sin(v/710),north=v*nearest.c-u*nearest.s+80*Math.sin(u/1050);
  const row=Math.floor(north/610),col=Math.floor((east+row*71)/(190+farmHash(row,nearest.key)%145)),seed=farmHash(col+nearest.key,row);
  return {...crops[seed%crops.length],vertical:!!(seed&16),parcel:nearest.key+":"+col+":"+row};
 }
 const trainingCategories=[...new Set(R.vehicles.map(v=>v.cat))];
 const learnerRoads=roads.filter(r=>r.len>160&&!r.station&&!r.feature.parking&&!r.feature.closed&&!r.feature.roundabout&&!r.ramp).sort((a,b)=>a.A.y-b.A.y||a.A.x-b.A.x);
 const learnerCatalog=trainingCategories.flatMap((cat,c)=>{
  const trainingIndex=R.vehicles.findIndex(v=>v.cat===cat),v=vehicle(trainingIndex);
  const eligible=learnerRoads.filter(r=>r.width>=v.width+1&&!R.access(r.tag,v,false));
  return Array.from({length:10},(_,i)=>{const r=eligible[Math.floor((i+.15+c*.037)%10/10*eligible.length)];return {id:"learner-"+c+"-"+i,learner:c*10+i,trainingIndex,kind:"learner",road:r.id,dir:1,d:r.len*(.25+(c%5)*.12),v:0,wait:0,color:["#e3cd67","#77accb","#d4dfdf","#c78b76"][c%4]};});
 });
 function initLearners(g){
  // All distant learners begin with one compact object layout. Additional
  // fields are still free to change when they join local traffic.
  if(!Array.isArray(g.learners)||g.learners.length!==learnerCatalog.length)g.learners=learnerCatalog.map(n=>({
   id:n.id,learner:n.learner,trainingIndex:n.trainingIndex,kind:n.kind,road:n.road,
   dir:n.dir,d:n.d,v:n.v,wait:n.wait,color:n.color
  }));
  return g.learners;
 }
 function worldPopulationSave(g){return initLearners(g).map(n=>[n.road,n.dir,Math.round(n.d*100)/100,Math.round(n.v*100)/100,n.nextRoad??null,n.crashed?1:0]);}
 function restoreWorldPopulation(g,data){const list=initLearners(g);if(!Array.isArray(data)||data.length!==list.length)return;for(let i=0;i<list.length;i++){const z=data[i],n=list[i],r=Array.isArray(z)&&roads[z[0]];if(!r||![-1,1].includes(z[1])||!Number.isFinite(z[2])||z[2]<0||z[2]>r.len+.011||!npcModelAllowed(n,r,z[1]))continue;Object.assign(n,{road:r.id,dir:z[1],d:clamp(z[2],0,r.len),v:clamp(Number(z[3])||0,0,25),nextRoad:roads[z[4]]?z[4]:null,crashed:z[5]===1,...(z[5]===1?{repairAt:g.worldT||0}:{})});}}
 // Keep the map immutable. A vehicle taken from the street is a session
 // vehicle, never a purchase, even when the same model is in the showroom.
 const streetLimit=24;
 const streetColour=(colour,index)=>/^#[0-9a-f]{6}$/i.test(colour||"")?colour:classicProfile(vehicle(index).model)?.color||"#e3e7e9";
 function streetIndex(n){
  if(n.street||n.learner!==undefined)return n.trainingIndex;
  if(n.serviceType==="freight")return truckIndex;
  const named=n.model&&R.vehicles.findIndex(v=>v.model===n.model);
  if(Number.isInteger(named)&&named>=0)return named;
  const cat=n.kind==="bus"?"D":n.kind==="farm"?"T":n.kind==="tow"||n.kind==="garbage"?"C":n.kind==="emergency"&&n.service? n.service===1?"D1":"C":"B";
  return R.vehicles.findIndex(v=>v.cat===cat&&!v.trailer);
 }
 function streetInUse(g,id){
  return g.streetCar?.sourceId===id||!!g.streetParked?.some(n=>n.sourceId===id);
 }
 function streetIdentity(n,index){
  if(!n||!Number.isInteger(index)||!R.vehicles[index]||!/^street-[1-9]\d{0,8}$/.test(n.id)||typeof n.sourceId!=="string"||!/^[\w-]{1,120}$/.test(n.sourceId))return null;
  return {id:n.id,sourceId:n.sourceId,color:streetColour(n.color,index),borrowed:n.borrowed!==false,
   ...([0,1,2].includes(n.serviceMark)?{serviceMark:n.serviceMark}:{})};
 }
 function streetRow(data,index,identity){
  const v=vehicle(index),wheels=Array.from({length:v.trailer?6:4},(_,i)=>clamp(Number(data.wheelDamage?.[i])||0,0,1));
  // null is a parked vehicle without a commercial parking-site id. The
  // software and GPU renderers both use undefined to identify occupied cars.
  const row={...identity,street:true,site:null,trainingIndex:index,model:v.model,kind:"car",x:data.x,y:data.y,a:data.a,
   wheelDamage:wheels,damage:cleanDamage(data.damage),fuel:clamp(Number.isFinite(data.fuel)?data.fuel:F.capacity(v),0,F.capacity(v))};
  if(v.trailer){restoreTrailer(Object.assign(row,{index}),data);row.bodies=combinationBodies(row,v,row.trailerState);}
  return row;
 }
 function restoreStreet(g,data){
  const current=data?.streetCar;
  g.streetCar=current&&current.index===g.index?streetIdentity(current,g.index):null;
  if(g.streetCar){g.streetCar.index=g.index;g.streetCar.borrowed=true;g.off=!drivableLocation(g);}
  const seen=new Set([g.streetCar?.id]),list=[];
  for(const n of Array.isArray(data?.streetParked)?data.streetParked.slice(-streetLimit):[]){
   const index=n?.trainingIndex,identity=streetIdentity(n,index);
   if(!identity||seen.has(n.id)||![n.x,n.y,n.a].every(Number.isFinite)||n.x<0||n.x>SIZE||n.y<0||n.y>SIZE)continue;
   identity.borrowed=n.borrowed!==false||!ownsVehicle(g,index);
   const row=streetRow(n,index,identity);
   if(playerContact(g,row,row.a,actorLength(row),actorWidth(row)))continue;
   seen.add(row.id);list.push(row);
  }
  g.streetParked=list;
  g.streetSeq=Math.max(0,...[...seen].filter(Boolean).map(id=>Number(id.slice(7))));
 }
 // A displaced driver remains a person in the scene, with the same outfit
 // as in the cab. These are local traffic actors, never garage/save records.
 const displacedDrivers=new WeakMap(),noDrivers=Object.freeze([]);
 function streetWitnesses(g){return displacedDrivers.get(g)||noDrivers;}
 function approachPlayer(g){
  const b=g.pursuit?.patrol,person=playerAvatarBody(g);
  if(!b)return;
  const target=person||playerBodies(g)[0],bodies=pedestrianSceneBodies(g,b.x,b.y,25);
  if(person)bodies.push(person);
  const others=streetWitnesses(g).filter(p=>!p.officer);
  bodies.push(...others.map(p=>({...p,length:.68,width:.68})));
  // Keep a clear footpath beside both cars. If the inspection is in a
  // narrow junction, the officer can approach from either side or stay in.
  let best=null;
  for(const side of [-1,1]){
   const start=orientedPoint(b.x,b.y,b.a,.68,side*(patrolInfo.width/2+.65));
   const goals=person?[orientedPoint(person.x,person.y,Math.atan2(start.y-person.y,start.x-person.x),1.5)]:
    [.11,-.12,-.33].map(k=>orientedPoint(target.x,target.y,target.a,k*target.length,side*(target.width/2+.70)));
   for(const goal of goals){
    const length=pursuitGap(start,goal);
    if(length>14||!propertySegmentClear(start,goal,null,.4))continue;
    const steps=Math.max(1,Math.ceil(length/.22));
    let safe=true;
    for(let i=0;i<=steps;i++){
     const p={x:start.x+(goal.x-start.x)*i/steps,y:start.y+(goal.y-start.y)*i/steps};
     if(railCorridor(p.x,p.y)||bodies.some(o=>pedestrianClearance(p,o)<.42)){safe=false;break;}
    }
    if(!safe)continue;
    const score=length*.1+(side<0?0:.6)+goals.indexOf(goal);
    if(!best||score<best.score)best={start,goal,score};
   }
  }
  if(!best)return;
  const {start,goal}=best;
  displacedDrivers.set(g,[...others,{id:"police-inspector",officer:true,role:"service",
   ...start,goal,color:"#233f65",a:Math.atan2(goal.y-start.y,goal.x-start.x),walkDistance:0,
   v:0,walking:false,age:0}]);
 }
 function leaveDriver(g,n,approach){
  const cab=playerBodies(g)[0],v=vehicle(g.index),road=locate(cab.x,cab.y,cab.a,2);
  const bodies=pedestrianSceneBodies(g,cab.x,cab.y,20);
  const safe=p=>p.x>.4&&p.x<SIZE-.4&&p.y>.4&&p.y<SIZE-.4&&!railCorridor(p.x,p.y)&&
   !["water","boundary"].includes(landAt(p.x,p.y))&&bodies.every(b=>pedestrianClearance(p,b)>=.4);
  const right=approach&&((approach.y-cab.y)*Math.cos(cab.a)-(approach.x-cab.x)*Math.sin(cab.a))>0;
  const front=cab.length*(v.type==="bus"||v.type==="hgv"?.33:.12);
  let best=null;
  // Compare both doors. Favour a short, clear route to the closest verge
  // without crossing the median. Check every 20 cm, including the first step.
  for(const side of [-1,1])for(const u of [front,0,-.10*cab.length]){
   const start=orientedPoint(cab.x,cab.y,cab.a,u,side*(cab.width/2+.62));
   if(!safe(start))continue;
   for(const drift of [0,-.58,.58,-1.03,1.03]){
    const a=cab.a+side*Math.PI/2+drift;
    let goal=start,dist=0;
    for(let j=1;j<=26;j++){
     const q=orientedPoint(start.x,start.y,a,j*.2);
     if(!safe(q))break;
     const offset=road&&projection(road.r,q.x,q.y);
     if(road&&!road.r.oneway&&road.side*offset.side<0)break;
     goal=q;dist=j*.2;
     if(road?offset.dist>road.r.width/2+.85:dist>2)break;
    }
    const edge=road?projection(road.r,goal.x,goal.y).dist-road.r.width/2:dist-2;
    const score=Math.min(.8,edge)*3-dist*.15-Math.abs(drift)*.32-
     (u===front?0:.25)-(right===(side>0)?0:.5);
    if(!best||score>best.score)best={start,goal,a,score};
   }
  }
  if(!best)return;
  const officer=n.kind==="emergency"&&!n.service;
  const p={id:"driver-"+g.streetSeq+"-"+n.id,outfitId:String(n.id),role:officer?"service":"adult",
   color:officer?"#274568":undefined,...best.start,goal:best.goal,a:best.a,v:0,
   walkDistance:0,walking:false,age:0,helmet:!!twoWheelKind(n)};
  displacedDrivers.set(g,[...streetWitnesses(g).slice(-3),p]);
 }
 function moveStreetWitnesses(g,dt){
  if(!Number.isFinite(dt)||dt<=0)return;
  const people=streetWitnesses(g);
  for(let i=people.length-1;i>=0;i--){
   const p=people[i];p.age+=dt;
   if(!p.officer&&(p.age>90||Math.hypot(p.x-g.x,p.y-g.y)>180||casualtyUnavailable(g,p.id))){people.splice(i,1);continue;}
   const distance=Math.hypot(p.goal.x-p.x,p.goal.y-p.y);
   if(distance>.02&&p.age<6){
    const a=Math.atan2(p.goal.y-p.y,p.goal.x-p.x),v=Math.min(p.officer?2.35:2.1,p.age*7,distance/dt);
    const q=orientedPoint(p.x,p.y,a,v*dt);
    const bodies=pedestrianSceneBodies(g,p.x,p.y,6);
    if(bodies.every(b=>pedestrianClearance(q,b)>=.38)){
     p.x=q.x;p.y=q.y;p.a=a;p.walkDistance+=v*dt;p.walking=true;p.v=v;
     continue;
    }
   }
   p.walking=false;p.v=0;
   if(p.age<=8){
    const target=p.officer?pursuitTarget(g):g;
    p.a=Math.atan2(target.y-p.y,target.x-p.x);
    p.gesture=!p.officer&&p.age>.35&&p.age<4.2?"protest":null;
   }
  }
  if(!people.length)displacedDrivers.delete(g);
 }
 function takeStreetVehicle(g,n,pose,source){
  const index=streetIndex(n),v=R.vehicles[index],old=vehicle(g.index);
  const approach=g.playerAvatar;
  const nextId=()=>"street-"+(g.streetSeq=(g.streetSeq||0)%999999999+1);
  const before=g.streetCar||{id:nextId(),sourceId:"garage-"+g.index,color:streetColour(null,g.index),borrowed:false};
  const stored=streetRow(g,g.index,before),list=(g.streetParked||[]).filter(item=>item.id!==n.id);
  list.push(stored);
  if(list.length>streetLimit)list.splice(Math.max(0,list.findIndex(item=>item.borrowed)),1);
  g.streetParked=list;
  if(source==="parking"&&!n.street){if(!g.removedParked.includes(n.id))g.removedParked.push(n.id);}
  if(n.id.startsWith("yard-"))g.yardStock=g.yardStock.filter(item=>"yard-"+item.wreck.id!==n.id);
  if(source==="traffic"){
   g.traffic=g.traffic.filter(item=>item.id!==n.id);
   if(n.kind==="farm"){const key=Number(n.id.slice(5));if(g.farmActive)delete g.farmActive[key];}
  }
  const identity=n.street?streetIdentity(n,index):{id:nextId(),sourceId:n.id,color:streetColour(n.color,index),borrowed:true};
  if(n.kind==="emergency"&&[0,1,2].includes(n.service))identity.serviceMark=n.service;
  g.streetCar=n.street&&!n.borrowed&&ownsVehicle(g,index)?null:{...identity,index};
  if(old.cat!==v.cat)changeMissionCategory(g,old.cat,v.cat);
  if(old.cat===v.cat||source==="traffic"||g.pursuit)pauseMission(g);
  F.setVehicleFuel(g,v);
  stopSlide(g);if(n.street)g.fuel=n.fuel;
  Object.assign(g,{index,x:pose.x,y:pose.y,a:pose.a,playerAvatar:null,v:0,handbrake:false,braking:false,
   damage:cleanDamage(n.damage),wheelDamage:n.street?[...n.wheelDamage]:Array(v.trailer?6:4).fill(0),
   pass:null,turnAssist:null,turnNode:null,turnHeld:0,bendAssist:null,steering:0,touchTurn:0,signal:0,approach:null,
   blocked:null,follow:null,articulationWarning:"",surfaceWarning:"",surfaceContacts:[],suspension:{heave:0,pitch:0,roll:0},terrainAnchors:[]});
  restoreTrailer(g,n);
  // A bay on private ground does not count as leaving a road.
  g.off=!drivableLocation(g);
  if(source==="traffic"){
   if(n.police)g.pursuit=null;
   leaveDriver(g,n,approach);
   startPursuit(g);
  }
 }
 function garageBalance(g){return g.bank+(g.gameWon?0:F.points(g));}
 function ownsVehicle(g,index){const v=R.vehicles[index];return !!v&&(!v.price||!!g.ownedModels?.includes(v.model));}
 function dealerAt(g){return dealers.find(s=>g.x>s.x+2&&g.x<s.x+s.w-2&&g.y>s.y+2&&g.y<s.y+s.h-2)||null;}
 function buyVehicle(g,index){
  const v=R.vehicles[index];if(!v?.price||ownsVehicle(g,index)||!dealerAt(g)||garageBalance(g)<v.price)return false;
  g.bank-=v.price;(g.ownedModels??=[]).push(v.model);return true;
 }
 function sellVehicle(g,index){
  const v=R.vehicles[index];if(!v?.price||!ownsVehicle(g,index))return false;
  if(g.index===index&&!switchVehicle(g,R.vehicles.findIndex(base=>base.cat===v.cat)))return false;
  g.ownedModels=g.ownedModels.filter(id=>id!==v.model);g.bank+=1000;return true;
 }
 function restoreGarage(g,data){
  g.ownedModels=shopModels.filter(m=>Array.isArray(data?.ownedModels)&&data.ownedModels.includes(m.id)).map(m=>m.id);
  if(!ownsVehicle(g,g.index)&&!(data?.streetCar?.index===g.index&&streetIdentity(data.streetCar,g.index))){g.index=def;F.setVehicleFuel(g,vehicle(def));}
 }
 function switchVehicle(g,index){
  if(g.pursuit||!Number.isInteger(index)||!ownsVehicle(g,index)||accidentActive(g)||policeHold(g)||g.practiceExam||g.roadQuiz?.kind==="start"||g.mission?.phase==="quiz")return false;
  const l=locate(g.x,g.y,g.a),v=vehicle(index);if(l&&R.access(l.r.tag,v,l.dir===-1))return false;
  // Check prospective bodies against the actual current scene before swapping.
  // A larger vehicle must not materialize on a pedestrian or another actor.
  const candidate={...g,index,trailerState:null};
  if(index!==g.index){
   if(homeBuildingContact(candidate)||playerContacts(g,tramsNear(g,90),candidate).length)return false;
   // Keep the live observer when testing a prospective vehicle. Cloning
   // the world would discard active props and restart the neighbourhood.
   const bodies=playerBodies(candidate);
   if(streetSolids(g,v.length+4).some(b=>bodies.some(part=>npcContact(part,b))))return false;
  }
  if(vehicle(g.index).cat!==v.cat)changeMissionCategory(g,vehicle(g.index).cat,v.cat);
  else if(index!==g.index)pauseMission(g);
  if(g.streetParked)g.streetParked=g.streetParked.filter(n=>n.borrowed||n.trainingIndex!==index);
  g.streetCar=null;
  stopSlide(g);F.setVehicleFuel(g,v);g.index=index;g.trailerState=null;g.articulationWarning="";g.v=0;g.braking=false;g.handbrake=false;g.pass=null;g.turnAssist=null;g.turnHeld=0;g.bendAssist=null;g.steering=0;g.touchTurn=0;
  return true;
 }
 const farmSites=[];
 for(const r of roads){
  if(r.len<650||r.urban||r.oneway||r.motorway||r.expressway||r.ramp||r.station||r.feature.closed||r.feature.roundabout||r.width>12)continue;
  const d=r.len*.51,p=lane(r,1,d,0),off=r.width/2+35;
  if([-1,1].some(side=>landAt(p.x-r.dy*off*side,p.y+r.dx*off*side)!=="field"))continue;
  if(farmSites.some(s=>Math.hypot(s.x-p.x,s.y-p.y)<1300))continue;
  let clear=true;
  for(const side of [-1,1])for(const u of [-25,0,25])for(const v of [15,35,55]){const x=p.x+r.dx*u-r.dy*(r.width/2+v)*side,y=p.y+r.dy*u+r.dx*(r.width/2+v)*side;if(landAt(x,y)!=="field"||railCorridor(x,y)||urbanParcelAt(x,y,5)||roadsNear(x,y,8).some(o=>o!==r&&projection(o,x,y).dist<o.width/2+6))clear=false;}
  if(clear)farmSites.push({id:farmSites.length,road:r.id,d,x:p.x,y:p.y,combine:farmSites.length%3===0});
 }
 const farmCells=new Map();
 for(const s of farmSites)indexItem(farmCells,s,[Math.floor(s.x/CELL)+":"+Math.floor(s.y/CELL)]);
 function localFarmSites(x,y,d){
  // Preserve the authored iteration order for crossings and saved ids.
  return around(farmCells,x,y,d).sort((a,b)=>a.id-b.id);
 }
 function farmPose(site,now,side=1){
  const r=roads[site.road],path=[[-24,18],[24,18],[24,29],[-24,29],[-24,40],[24,40],[24,51],[-24,51],[-24,18]];
  let length=0;for(let i=1;i<path.length;i++)length+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
  let d=mod(now*1.8+site.id*19,length),u=0,v=0,a=0;
  for(let i=1;i<path.length;i++){const p=path[i-1],q=path[i],len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<=len){u=p[0]+(q[0]-p[0])*d/len;v=(r.width/2+p[1]+(q[1]-p[1])*d/len)*side;a=r.a+Math.atan2((q[1]-p[1])*side,q[0]-p[0]);break;}d-=len;}
  return {id:"farm-"+site.id,kind:"farm",road:site.road,dir:1,d:site.d,x:site.x+r.dx*u-r.dy*v,y:site.y+r.dy*u+r.dx*v,a,v:1.8,combine:site.combine,color:site.combine?"#c8af4a":"#c45a39"};
 }
 function farmMachinesNear(g,x=g.x,y=g.y,radius=250){const active=g.farmActive||{};return localFarmSites(x,y,radius).filter(s=>!g.farmRetired?.includes(s.id)&&!streetInUse(g,"farm-"+s.id)&&Math.hypot(s.x-x,s.y-y)<radius).map(s=>active[s.id]||farmPose(s,g.worldT)).filter(n=>!n.crashed);}
 function syncRuralWorld(g,dt){
  if(options.population===false)return;
  const now=g.worldT||0,radius=Math.max(230,Math.min(1185,(Number(g.trafficRadius)||245)-15)),list=initLearners(g),near=new Set(g.traffic.filter(n=>n.learner!==undefined).map(n=>n.id));
  const wholeSecond=Math.floor(now)!==Math.floor(now-dt);
  for(const n of list){
   if(n.crashed&&Number.isFinite(n.repairAt)&&now-n.repairAt>60){const original=learnerCatalog[n.learner],p=npcPoint(original);if(Math.hypot(p.x-g.x,p.y-g.y)>300){for(const k of Object.keys(n))delete n[k];Object.assign(n,original);}}
   // Between whole-second updates distant learners do not move. A straight
   // segment plus its full lateral excursion bounds the same precise pose.
   // Never cull a turn, a circular road, a damaged or special motion path.
   if(!wholeSecond&&!n.turn&&!n.crashed&&!n.parkingTrip&&!n.supportPass&&n.kind==="learner"){
    const r=roads[n.road];
    if(r&&!r.ring&&n.d>=0&&n.d<=r.len){
     const margin=radius+Math.max(r.width,Math.abs(n.lateral||0))+1;
     if(g.x<Math.min(r.A.x,r.B.x)-margin||g.x>Math.max(r.A.x,r.B.x)+margin||
        g.y<Math.min(r.A.y,r.B.y)-margin||g.y>Math.max(r.A.y,r.B.y)+margin)continue;
    }
   }
   if(near.has(n.id)||recoveryControls(g,n.id)||streetInUse(g,n.id))continue;
   let p=npcPoint(n),distance=Math.hypot(p.x-g.x,p.y-g.y);
   if(distance<radius){
    if(!n.crashed&&distance>15&&!g.traffic.some(o=>Math.hypot(npcPoint(o).x-p.x,npcPoint(o).y-p.y)<(actorLength(n)+actorLength(o))/2+5))g.traffic.push(n);
   }else if(wholeSecond&&!n.crashed){
    // Far-away learners use a coarse road-graph step; nearby learners use the full
    // same signals, yielding, braking, pedestrian and collision physics as traffic.
    if(n.turn){moveTurn(n,Math.min(4.5,n.v||3));continue;}
    const r=roads[n.road],q=direct(r,n.dir),stop=rule(r,n.dir),red=stop==="light"&&light(q.to,now,r)!=="green";
    n.v=Math.min(vehicle(n.trainingIndex).top,R.speedLimit(r.tag,vehicle(n.trainingIndex))||50,r.urban?30:55)/3.6;
    if(r.len-n.d<15&&(red||stop==="stop"&&(n.wait||0)<2)){n.wait=(n.wait||0)+1;n.v=0;continue;}
    n.d+=n.v;if(n.d>=r.len){const next=plannedExit(n,q,now);if(next){enterRoad(n,next,n.d-r.len);g.schoolTransitions=(g.schoolTransitions||0)+1;}else if(!r.oneway&&npcModelAllowed(n,r,-n.dir)){n.dir=-n.dir;n.d=0;n.wait=0;n.lateral=defaultOffset(r,n);g.schoolTurnarounds=(g.schoolTurnarounds||0)+1;}else{n.d=r.len;n.v=0;g.schoolBlocked??=[];const key=r.id+":"+n.dir;if(!g.schoolBlocked.includes(key))g.schoolBlocked.push(key);g.schoolDeadEnds=g.schoolBlocked.length;}}
   }
  }
  g.farmWarning="";
  g.farmActive??={};
  for(const site of localFarmSites(g.x,g.y,260)){
   if(g.farmRetired?.includes(site.id)||streetInUse(g,"farm-"+site.id))continue;
   if(Math.hypot(site.x-g.x,site.y-g.y)>260)continue;
   const r=roads[site.road],key=site.id,cycle=Math.floor((now+key*23)/180);
   let n=g.farmActive[key];
   if(n?.crashed){n.v=0;n.braking=true;g.farmRetired??=[];if(!g.farmRetired.includes(key))g.farmRetired.push(key);continue;}
   if(!n){n={...farmPose(site,now),cycle,state:"work",elapsed:0,side:1};g.farmActive[key]=n;}
   if(n.state==="work"){
    const pose=farmPose(site,now,n.side),dx=pose.x-n.x,dy=pose.y-n.y,dist=Math.hypot(dx,dy),step=Math.min(dist,dt*2.4);if(dist>.001){n.x+=dx/dist*step;n.y+=dy/dist*step;n.a=Math.atan2(dy,dx);}n.v=step/dt;
    if(cycle!==n.cycle){n.cycle=cycle;n.state="approach";n.elapsed=0;n.offset=(-(n.x-site.x)*r.dy+(n.y-site.y)*r.dx)*n.side;n.forward=(n.x-site.x)*r.dx+(n.y-site.y)*r.dy;}
   }else{
    if(n.state==="approach"){const du=-n.forward,dv=r.width/2+6-n.offset,dist=Math.hypot(du,dv),step=Math.min(dist,dt*1.8);if(dist>.001){n.forward+=du/dist*step;n.offset+=dv/dist*step;}if(dist<=step+.001)n.state="wait";}
    if(n.state==="wait"){
     const playerGap=Math.hypot(g.x-site.x,g.y-site.y),clear=playerGap>Math.max(85,Math.abs(g.v)*12)&&!g.traffic.some(o=>o.id!==n.id&&Math.hypot(npcPoint(o).x-site.x,npcPoint(o).y-site.y)<Math.max(80,(o.v||0)*12));
     if(clear){n.state="cross";n.crossing=true;}
    }
    if(n.state==="cross"){n.offset-=dt*1.8;if(n.offset< -r.width/2-10){n.state="work";n.crossing=false;n.side=-n.side;n.offset=Math.abs(n.offset);g.farmCrossings=(g.farmCrossings||0)+1;}}
    n.x=site.x+r.dx*(n.forward||0)-r.dy*n.offset*n.side;n.y=site.y+r.dy*(n.forward||0)+r.dx*n.offset*n.side;n.a=r.a-n.side*Math.PI/2;n.v=n.state==="wait"?0:1.8;
    if(Math.hypot(g.x-site.x,g.y-site.y)<100)g.farmWarning=(site.combine?"Kombajn":"Ciągnik")+" przy wyjeździe z pola — obserwuj pobocze i zachowaj odstęp.";
    if(!g.traffic.some(o=>o.id===n.id))g.traffic.push(n);
   }
  }
 }
 function farmSave(g){return Object.entries(g.farmActive||{}).filter(([,n])=>n.state!=="work"&&!n.crashed).map(([id,n])=>[Number(id),n.state,n.cycle,n.side,n.offset,n.forward||0,n.x,n.y,n.a]);}
 function restoreFarms(g,data,retired=[]){g.farmRetired=Array.isArray(retired)?[...new Set(retired.filter(id=>Number.isInteger(id)&&farmSites[id]))].slice(0,farmSites.length):[];if(!Array.isArray(data))return;g.farmActive={};for(const z of data.slice(0,farmSites.length)){const site=Array.isArray(z)&&farmSites[z[0]],r=site&&roads[site.road];if(!site||!["approach","wait","cross"].includes(z[1])||![-1,1].includes(z[3])||!z.slice(2).every(Number.isFinite)||Math.hypot(z[6]-site.x,z[7]-site.y)>100||Math.abs(z[4])>70||Math.abs(z[5])>30)continue;g.farmActive[site.id]={...farmPose(site,g.worldT),state:z[1],cycle:z[2],side:z[3],offset:z[4],forward:z[5],x:z[6],y:z[7],a:z[8],crossing:z[1]==="cross"};}}
 // Authored local recreation sites. Keep all road and checkpoint IDs stable.
 const neighborhoodPlaygrounds=[],parkingFootball=[];
 const playPlots=[
 [16313,22563,0],[16683,22713,0],[38593,26133,1],[39023,26193,1],[66723,19433,2],[66983,19413,2],[86573,24913,3],[86993,24853,3],
 [16233,50683,4],[16653,50683,4],[40333,50593,5],[40683,50733,5],[66923,53923,6],[67223,53933,6],[86423,47493,7],[86883,47413,7],
 [18933,80923,8],[19283,80813,8],[38113,75173,9],[38563,75313,9],[62113,81843,10],[62523,81973,10],[90413,76153,11],[90903,76313,11],
 [12533,23383,24],[12833,23383,24],[34833,26883,25],[35133,26883,25],[63033,20083,26],[63333,20083,26],[82833,25483,27],[83133,25483,27],
 [12533,51383,28],[12833,51383,28],[36533,51383,29],[36833,51383,29],[63033,54583,30],[63333,54583,30],[82833,48083,31],[83033,48083,31],
 [15133,81483,32],[15433,81483,32],[34433,75983,33],[34733,75983,33],[58333,82683,34],[58633,82683,34],[86733,76983,35],[87033,76983,35],
 [16213,22913,0],[38483,26053,1]];
 // Keep the authored 40 x 32 m parcel clear of existing road, building,
 // driveway and footpath meshes. No new roads or drivable shortcuts.
 for(const [i,[x,y,district]] of playPlots.entries()){
  const id="estate-play-"+(i+1),court={id,x,y,w:40,h:32,kind:"playground",neighborhood:true,variant:i%5};
  const site={id,kind:"estate-playground",label:"Plac zabaw "+(i+1)+" · "+districts[district].name,short:"Plac zabaw",icon:"Z",color:"#78ad78",x,y,w:40,h:32,targetX:x+20,targetY:y+16,district,scenery:true,buildings:[],spaces:[],courts:[court]};
  neighborhoodPlaygrounds.push(site);
  indexItem(urbanSiteCells,site,boundsKeys(x,y,x+40,y+32,CELL));
 }
 // Eight different existing estate parking areas. Play in the open end of
 // the driving aisle, away from occupied/marked bays and junction mouths.
 for(const site of urbanSites.filter(s=>s.kind==="estate"&&[0,1,3,4,6,7,9,11].includes(s.town))){
  const r=roads.find(r=>r.feature.siteAisle&&r.feature.siteId===site.id),d=site.town%2?16:r.len-16,p=lane(r,1,d,0);
  parkingFootball.push({id:"estate-ball-"+site.town,site:site.id,town:site.town,road:r.id,d,x:p.x,y:p.y,a:r.a});
 }
 function neighborhoodPlayActive(t){
  const date=new Date(t*1000),m=date.getHours()*60+date.getMinutes();
  return Number.isFinite(m)&&m>=15*60&&m<19*60+30;
 }
 function playgroundGeometry(c,t){
  const lines=[],surfaces=[],pt=(u,v,z=0)=>[c.x+u,c.y+v,z],seg=(a,b,color,width=.13)=>lines.push({a:pt(...a),b:pt(...b),color,width}),quad=(a,color)=>surfaces.push({points:a.map(p=>pt(...p)),color});
  const active=neighborhoodPlayActive(t),phase=t*.95+c.variant;
  quad([[0,0],[40,0],[40,32],[0,32]],["#aac68b","#b5cba1","#a3bf95","#b8c394","#a9c7a6"][c.variant]);
  quad([[3,3],[21,3],[21,15],[3,15]],["#bc9d78","#b7b3a4","#c49e76","#a5b7b4","#c1aa87"][c.variant]);
  quad([[25,18],[36,18],[36,28],[25,28]],"#d5bb87");
  // Low open fence and a clear 4 m entrance, sandpit, benches.
  for(const [a,b] of [[[1,1],[18,1]],[[22,1],[39,1]],[[39,1],[39,31]],[[39,31],[1,31]],[[1,31],[1,1]]]){
   for(const z of [.35,.95])seg([...a,z],[...b,z],"#70856e",.09);
   const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/3);
   for(let i=0;i<=n;i++){const u=a[0]+(b[0]-a[0])*i/n,v=a[1]+(b[1]-a[1])*i/n;seg([u,v,0],[u,v,1.12],"#627663",.12);}
  }
  for(const v of [5,27]){
   quad([[27,v,.46],[31,v,.46],[31,v+.65,.46],[27,v+.65,.46]],"#96744d");
   for(const u of [27.3,30.7])seg([u,v+.3,0],[u,v+.3,.46],"#52646a",.12);
  }
  // A real swing frame: seat and suspension share the moving child's position.
  for(const u of [5,19])for(const v of [5,13])seg([u,v,0],[u,9,3.4],"#7a6e5b",.20);
  seg([5,9,3.4],[19,9,3.4],"#427d83",.22);
  for(const u of [9,15]){
   const angle=active?.43*Math.sin(phase+u):0,seatV=9+2.55*Math.sin(angle),seatZ=3.4-2.55*Math.cos(angle);
   for(const dx of [-.42,.42])seg([u+dx,9,3.4],[u+dx,seatV,seatZ],"#e2dfcb",.07);
   quad([[u-.5,seatV-.23,seatZ],[u+.5,seatV-.23,seatZ],[u+.5,seatV+.23,seatZ],[u-.5,seatV+.23,seatZ]],"#d69048");
  }
  // Vary tower/slide colours and equipment between neighborhoods.
  const tower=["#bd694e","#d9b24f","#5298a1","#8d80b0","#719957"][c.variant];
  for(const u of [7,12])for(const v of [21,25])seg([u,v,0],[u,v,2.45],tower,.19);
  quad([[7,21,2.45],[12,21,2.45],[12,25,2.45],[7,25,2.45]],"#c9a46d");
  quad([[8,25,2.45],[10,25,2.45],[10,30,.20],[8,30,.20]],tower);
  for(let i=0;i<6;i++)seg([7,21-i*.43,2.45-i*.43],[9,21-i*.43,2.45-i*.43],"#728185",.13);
  if(c.variant%2===0){
   const tilt=active?.38*Math.sin(phase*.83):0;
   seg([17,23,0],[17,23,.68],"#667b84",.22);seg([13.5,23,.68-tilt],[20.5,23,.68+tilt],tower,.25);
  }else{
   for(const u of [16,20])for(const v of [20,24])seg([u,v,0],[u,v,1.8],tower,.16);
   for(let i=0;i<5;i++)seg([16+i,20,1.8],[16+i,24,1.8],"#ddc66e",.11);
  }
  return {lines,surfaces};
 }
 const playColors=["#df674b","#4e91b9","#d8b748","#63a584","#9878b5","#e78eab"];
 function neighborhoodPlayNear(g,radius=180,clock=g.worldT??g.t){
  if(!Number.isFinite(clock)||!neighborhoodPlayActive(clock))return {children:[],balls:[]};
  const children=[],balls=[],colors=playColors;
  const add=(p,id,i,extra={})=>{if(Math.hypot(p.x-g.x,p.y-g.y)<=radius+2)children.push({...p,id,child:true,walking:true,color:colors[i%colors.length],...extra});};
  for(const site of neighborhoodPlaygrounds){
   const c=site.courts[0];if(Math.hypot(c.x+20-g.x,c.y+16-g.y)>radius+28)continue;
   const phase=clock*.95+c.variant;
   for(let i=0;i<2;i++){
    const u=9+6*i,angle=.43*Math.sin(phase+u);
    add({x:c.x+u,y:c.y+9+2.55*Math.sin(angle),z:3.4-2.55*Math.cos(angle)-.45},site.id+"-swing-"+i,i,{walking:false,playing:"swing"});
   }
   // Children run around the sandpit and take turns on the slide.
   for(let i=0;i<3+c.variant%2;i++){
    const a=clock*(.27+i*.025)+i*2.3+c.variant;
    add({x:c.x+29.5+(2.3+i*.45)*Math.cos(a),y:c.y+23+(1.7+i*.2)*Math.sin(a),a:a+Math.PI/2},site.id+"-sand-"+i,i+2,{playing:"run",jogging:i%2===0});
   }
   const phase2=mod(clock+c.variant*2,12)/12;
   // Loop through a ladder climb, platform and slide, then walk back.
   const path=[[8,17,0],[8,21,2.45],[9,25,2.45],[9,30,.20],[13,30,0],[13,17,0],[8,17,0]];
   const u=phase2*(path.length-1),i=Math.min(path.length-2,Math.floor(u)),f=u-i,a=path[i],b=path[i+1];
   add({x:c.x+a[0]+(b[0]-a[0])*f,y:c.y+a[1]+(b[1]-a[1])*f,z:a[2]+(b[2]-a[2])*f},site.id+"-slide",4,{playing:"slide"});
  }
  for(const scene of parkingFootball){
   if(Math.hypot(scene.x-g.x,scene.y-g.y)>radius+12)continue;
   const r=roads[scene.road],local=(u,v)=>lane(r,1,scene.d+u,v),base=[[-6,-3],[0,-3],[6,-3],[6,3],[0,3],[-6,3]],phase=clock+scene.town*4;
   const players=base.map(([u,v],i)=>local(u+.60*Math.sin(phase*.65+i),v+.52*Math.cos(phase*.59+i*2)));
   for(const [i,p] of players.entries())add(p,scene.id+"-child-"+i,i,{playing:"football",jogging:true,road:r.id,d:projection(r,p.x,p.y).u,crossing:true,entering:true,parkingFootball:true});
   const beat=mod(phase,18)/3,i=Math.floor(beat),f=beat-i,a=players[i],b=players[(i+1)%6],ease=f*f*(3-2*f);
   const ball={id:scene.id+"-ball",x:a.x+(b.x-a.x)*ease,y:a.y+(b.y-a.y)*ease,z:.12+.42*Math.sin(Math.PI*f)};
   if(Math.hypot(ball.x-g.x,ball.y-g.y)<=radius+2)balls.push(ball);
  }
  return {children,balls};
 }
 // Closed training circuit, appended after the existing atlas so legacy road,
 // node, service and checkpoint identifiers remain unchanged. A symmetric
 // figure eight has exactly two 2 km lobes; the center is a real at-grade node.
 const raceTrack={name:"Tor Ósemka · 4 km",short:"Tor Ósemka",key:"race-eight",roads:[],access:[],sprinklers:[],length:0,wetLength:0};
 const raceAnchor=roads[12572],raceAxis={x:raceAnchor.dx,y:raceAnchor.dy},raceNormal={x:-raceAxis.y,y:raceAxis.x};
 raceTrack.x=(raceAnchor.A.x+raceAnchor.B.x)/2-raceNormal.x*650;
 raceTrack.y=(raceAnchor.A.y+raceAnchor.B.y)/2-raceNormal.y*650;
 const raceRaw=Array.from({length:161},(_,i)=>[Math.sin(i*Math.PI/80),.4*Math.sin(i*Math.PI/40)]);
 const raceScale=4000/raceRaw.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-raceRaw[i][0],q[1]-raceRaw[i][1]),0);
 const raceNodes=raceRaw.map(([x,y],i)=>i===0||i===80||i===160?node(raceTrack.x,raceTrack.y):node(raceTrack.x+raceScale*(raceAxis.x*x+raceNormal.x*y),raceTrack.y+raceScale*(raceAxis.y*x+raceNormal.y*y)));
 function addRaceRoad(A,B,track,wet,start,venue=raceTrack){
  const feature={raceTrack:track,raceAccess:!track,raceWet:wet,width:(track?16:12)/1.2,siteId:venue.siteId,siteDestination:true};
  const r={id:roads.length,name:track?venue.short+" · "+(wet?"sektor mokry":"sektor suchy"):"Dojazd · "+venue.short,width:feature.width*1.2,urban:false,station:false,oneway:false,motorway:false,expressway:false,ramp:false,feature,tag:track?{highway:"raceway",training_zone:"track",surface:"asphalt",maxspeed:"none"}:{highway:"service",training_zone:"rural",surface:"asphalt",maxspeed:"30"}};
  const length=Math.hypot(B.x-A.x,B.y-A.y);
  regeometry(r,A,B,{key:track?venue.key:venue.key==="race-eight"?"race-access":venue.key+"-access",ref:null,kind:"local",start,end:start+length});
  r.markingRange={start:0,end:r.len};r.stopMarks=[6,6];
  roads.push(r);A.edges.push(r);B.edges.push(r);
  indexItem(roadCells,r,boundsKeys(Math.min(A.x,B.x)-20,Math.min(A.y,B.y)-20,Math.max(A.x,B.x)+20,Math.max(A.y,B.y)+20,CELL));
  return r;
 }
 raceTrack.siteId=urbanSites.length;
 for(let i=0;i<160;i++){
  const r=addRaceRoad(raceNodes[i],raceNodes[i+1],true,i<80,raceTrack.length);
  raceTrack.roads.push(r);raceTrack.length+=r.len;if(r.feature.raceWet)raceTrack.wetLength+=r.len;
 }
 for(const [A,B] of [[raceAnchor.A,raceNodes[100]],[raceAnchor.B,raceNodes[20]]]){
  const r=addRaceRoad(A,B,false,false,0);raceTrack.access.push(r);
 }
 // Fixed water cannons spaced every 50 m along the entire wet lobe.
 for(let at=25;at<raceTrack.wetLength;at+=50){
  const r=raceTrack.roads.find(r=>r.feature.raceWet&&at>=r.chain.start&&at<r.chain.end),d=at-r.chain.start,side=Math.floor(at/50)%2?1:-1;
  const p=lane(r,1,d,side*(r.width/2+2.5)),q=lane(r,1,d,-side*(r.width/2-.4));
  raceTrack.sprinklers.push({id:raceTrack.sprinklers.length,x:p.x,y:p.y,tx:q.x,ty:q.y,road:r.id,at});
 }
 const raceEntrance=lane(raceTrack.access[0],1,raceTrack.access[0].len*.72,0);
 urbanSites.push({id:raceTrack.siteId,town:null,kind:"raceway",label:raceTrack.name,short:"Tor Ósemka",icon:"8",color:"#e8a64f",x:raceTrack.x-800,y:raceTrack.y-430,w:1600,h:860,targetX:raceEntrance.x,targetY:raceEntrance.y,buildings:[],courts:[],spaces:[]});
 // Second figure eight on the southern coast, twice the dimensions.
 const coastalRaceTrack={name:"Tor Ósemka Nadmorska · 8 km",short:"Tor Ósemka Nadmorska",key:"race-eight-coastal",roads:[],access:[],sprinklers:[],length:0,wetLength:0,siteId:urbanSites.length};
 const coastalAnchor=roads[211],coastalAxis={x:coastalAnchor.dx,y:coastalAnchor.dy},coastalNormal={x:-coastalAxis.y,y:coastalAxis.x};
 coastalRaceTrack.x=(coastalAnchor.A.x+coastalAnchor.B.x)/2-coastalNormal.x*1250;
 coastalRaceTrack.y=(coastalAnchor.A.y+coastalAnchor.B.y)/2-coastalNormal.y*1250;
 const coastalRaw=Array.from({length:321},(_,i)=>[Math.sin(i*Math.PI/160),.4*Math.sin(i*Math.PI/80)]),coastalScale=8000/coastalRaw.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-coastalRaw[i][0],q[1]-coastalRaw[i][1]),0);
 const coastalNodes=coastalRaw.map(([x,y],i)=>i===0||i===160||i===320?node(coastalRaceTrack.x,coastalRaceTrack.y):node(coastalRaceTrack.x+coastalScale*(coastalAxis.x*x+coastalNormal.x*y),coastalRaceTrack.y+coastalScale*(coastalAxis.y*x+coastalNormal.y*y)));
 for(let i=0;i<320;i++){
  const r=addRaceRoad(coastalNodes[i],coastalNodes[i+1],true,i<160,coastalRaceTrack.length,coastalRaceTrack);
  coastalRaceTrack.roads.push(r);coastalRaceTrack.length+=r.len;if(r.feature.raceWet)coastalRaceTrack.wetLength+=r.len;
 }
 for(const [A,B] of [[coastalAnchor.A,coastalNodes[200]],[coastalAnchor.B,coastalNodes[40]]])coastalRaceTrack.access.push(addRaceRoad(A,B,false,false,0,coastalRaceTrack));
 for(let at=25;at<coastalRaceTrack.wetLength;at+=50){
  const r=coastalRaceTrack.roads.find(r=>r.feature.raceWet&&at>=r.chain.start&&at<r.chain.end),d=at-r.chain.start,side=Math.floor(at/50)%2?1:-1;
  const p=lane(r,1,d,side*(r.width/2+2.5)),q=lane(r,1,d,-side*(r.width/2-.4));
  coastalRaceTrack.sprinklers.push({id:raceTrack.sprinklers.length+coastalRaceTrack.sprinklers.length,x:p.x,y:p.y,tx:q.x,ty:q.y,road:r.id,at});
 }
 const coastalEntrance=lane(coastalRaceTrack.access[0],1,coastalRaceTrack.access[0].len*.72,0);
 urbanSites.push({id:coastalRaceTrack.siteId,town:null,kind:"raceway",label:coastalRaceTrack.name,short:"Tor nadmorski 8 km",icon:"8",color:"#e8a64f",x:coastalRaceTrack.x-1600,y:coastalRaceTrack.y-860,w:3200,h:1720,targetX:coastalEntrance.x,targetY:coastalEntrance.y,buildings:[],courts:[],spaces:[]});
 const raceTracks=[raceTrack,coastalRaceTrack];
 coastalCircuitSand={x:coastalRaceTrack.x,y:coastalRaceTrack.y};
 function raceSprinklersNear(x,y,radius=180){return raceTracks.flatMap(t=>t.sprinklers.filter(p=>Math.hypot(p.x-x,p.y-y)<radius+20));}
 // Five new connected coastal parking loops and marked swimming areas.
 const bathingSites=[],beachResorts=[];
 function addBeachRoad(A,B,site,aisle=false){
  const r={id:roads.length,name:(aisle?"Parking · ":"Dojazd · ")+site.label,width:aisle?18:12,urban:false,station:false,oneway:false,motorway:false,expressway:false,ramp:false,feature:{coast:true,parking:true,siteId:site.id,siteAisle:aisle,siteDestination:aisle,width:aisle?18:12/1.2},tag:{highway:"service",training_zone:"rural",maxspeed:"20",surface:"asphalt"}};
  regeometry(r,A,B,{key:"coastal-parking-"+site.id,ref:null,kind:"local",start:0,end:Math.hypot(B.x-A.x,B.y-A.y)});
  r.markingRange={start:0,end:r.len};r.stopMarks=[6,6];roads.push(r);A.edges.push(r);B.edges.push(r);
  indexItem(roadCells,r,boundsKeys(Math.min(A.x,B.x)-20,Math.min(A.y,B.y)-20,Math.max(A.x,B.x)+20,Math.max(A.y,B.y)+20,CELL));
  return r;
 }
 for(const [i,[side,anchorId,title]] of [["north",4583,"Bursztynowa"],["east",53,"Mewia"],["south",3149,"Ósemka Nadmorska"],["west",16,"Wydmowa"],["south",3200,"Słoneczna"]].entries()){
  const anchor=nodes[anchorId],u=coastUV(side,anchor.x,anchor.y)[0],target=coastPoint(side,u,620),a=coastPoint(side,u-65,588),b=coastPoint(side,u+65,735);
  const site={id:urbanSites.length,town:null,kind:"coastal-bathing",label:"Kąpielisko "+title+" · parking",short:"Kąpielisko "+title,icon:"P",color:"#e3cb83",x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y),targetX:target.x,targetY:target.y,buildings:[],spaces:[],courts:[],side,u};
  urbanSites.push(site);indexItem(urbanSiteCells,site,boundsKeys(site.x,site.y,site.x+site.w,site.y+site.h,CELL));
  const pts=[anchor,...[[-55,690],[-55,620],[55,620],[55,690]].map(([du,d])=>{const q=coastPoint(side,u+du,d);return node(q.x,q.y);}),anchor];
  const access=[];for(let j=1;j<pts.length;j++)access.push(addBeachRoad(pts[j-1],pts[j],site,j===3));
  for(let j=0;j<25;j++){
   const along=u-42+j*3.5,q=coastPoint(side,along,607),a=coastPoint(side,along-1.5,604),b=coastPoint(side,along+1.5,610),occupied=(i+j*3)%7<2;
   const space={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y),occupied};site.spaces.push(space);
   if(occupied){const car={id:"park-coast-new-"+i+"-"+j,site:site.id,x:q.x,y:q.y,a:side==="north"?Math.PI/2:side==="south"?-Math.PI/2:side==="east"?0:Math.PI,kind:"car",color:["#ced8d9","#7d98b4","#b66e63","#d4bf80"][j%4]};parkedCars.push(car);parkedById.set(car.id,car);indexItem(parkedCells,car,[Math.floor(q.x/CELL)+":"+Math.floor(q.y/CELL)]);}
  }
  const resort={id:"bath-"+i,site:site.id,name:"Kąpielisko "+title,side,u,parkingRoad:access[2].id,roads:access.map(r=>r.id),official:true};
  bathingSites.push(resort);beachResorts.push(resort);
 }
 for(const site of urbanSites.filter(s=>s.kind==="beach")){
  const side=site.x<SIZE/2?"west":"east",u=site.y+145;
  beachResorts.push({id:"beach-existing-"+site.id,site:site.id,name:site.label,side,u,official:false});
 }
 // Append cemetery destinations after the existing raceway/coastal IDs.
 for(const c of cemeteries){
  const parent=c.parentSite==null?null:urbanSites.find(s=>s.id===c.parentSite),target=parent?{x:parent.targetX,y:parent.targetY}:gpsTarget(c.x+c.w/2,c.y);
  const site=newSite("cemetery",c.label,"Cmentarz","+", "#718477",c.x,c.y,c.w,c.h,[target?.x??c.x+c.w/2,target?.y??c.y],{cemeteryId:c.id,cemeteryTown:c.town,parentSite:c.parentSite});
  c.site=site.id;indexItem(urbanSiteCells,site,boundsKeys(site.x,site.y,site.x+site.w,site.y+site.h,CELL));
 }
 function beachActive(t){const d=new Date(t*1000),m=d.getHours()*60+d.getMinutes();return Number.isFinite(m)&&m>=600&&m<900;}
 function beachPopulationNear(g,radius=180,t=g.worldT??g.t){
  if(!Number.isFinite(t)||!beachActive(t))return {people:[],swimmers:[]};
  const people=[],swimmers=[],date=new Date(t*1000),day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  for(const [i,b] of beachResorts.entries()){
   const center=coastPoint(b.side,b.u,coastDepth(b.side,b.u).water);
   if(Math.hypot(center.x-g.x,center.y-g.y)>radius+140)continue;
   const landCount=10+((day*7+i*3)%11+11)%11,waterCount=2+((day*5+i*4)%9+9)%9;
   for(let j=0;j<landCount;j++){
    const phase=t*(.16+j%3*.035)+j*1.7+i,along=b.u-65+(j%7)*20+Math.sin(phase)*3,water=coastDepth(b.side,along).water;
    const d=water+18+Math.floor(j/7)*9+Math.cos(phase)*2,q=coastPoint(b.side,along,d);
    if(Math.hypot(q.x-g.x,q.y-g.y)<=radius+2)people.push({...q,id:b.id+"-person-"+j,beach:b.id,walking:j%3===0,sunbathing:j%3!==0,a:phase*.25,color:playColors[(i+j)%playColors.length]});
   }
   for(let j=0;j<waterCount;j++){
    const phase=t*.32+j*1.4+i,along=b.u-48+(j%5)*24+6*Math.sin(phase),water=coastDepth(b.side,along).water,d=water-28-Math.floor(j/5)*24+5*Math.cos(phase),q=coastPoint(b.side,along,d);
    if(Math.hypot(q.x-g.x,q.y-g.y)<=radius+2)swimmers.push({...q,id:b.id+"-swimmer-"+j,beach:b.id,swimming:true,a:phase*.35,color:playColors[(i+j)%playColors.length]});
   }
  }
  return {people,swimmers};
 }
 function beachBuoysNear(x,y,radius=180){
  const buoys=[];for(const b of bathingSites){
   for(let i=0;i<=12;i++){
    const along=b.u-72+i*12,q=coastPoint(b.side,along,coastDepth(b.side,along).water-80);
    if(Math.hypot(q.x-x,q.y-y)<radius+5)buoys.push({...q,id:b.id+"-buoy-"+i});
   }
  }return buoys;
 }
 // Preserve the concurrent junction-marking fix, also recalculating new coastal connections.
 const addedRoads=raceTracks.flatMap(t=>t.roads.concat(t.access)).concat(bathingSites.flatMap(b=>b.roads.map(id=>roads[id])));
 for(const r of new Set(addedRoads.flatMap(r=>[...r.A.edges,...r.B.edges]))){
  r.markingRange={start:markingTrim(r,r.A),end:r.len-markingTrim(r,r.B)};
  const offsets=r.oneway?[-r.width*.48,0,r.width*.48]:[-r.width*.48,0];
  r.stopMarks=[r.B,r.A].map(n=>Math.max(6,Math.round((markingTrim(r,n,offsets)+.1)*100)/100));
 }
 enhancedCoast=true;
 function wetRaceAt(g){
  if(!Number.isFinite(g.x)||!Number.isFinite(g.y)||!raceTracks.some(t=>Math.hypot(g.x-t.x,g.y-t.y)<t.length/4+100))return false;
  return !!locate(g.x,g.y,g.a||0)?.r.feature.raceWet;
 }
 // Heading of the body is distinct from the velocity direction when tyres
 // lose traction. The wet sector limits lateral acceleration to one third.
 function raceTravelHeading(g,old,k,dt,previousHeading,previousSlip,rollTurn,slideWeight){
  const slide=previousSlip||g.driftSlip||g.driftYaw;
  if(slide||!old?.r.feature.raceTrack||!old.r.feature.raceWet&&g.raceMotion==null){
   // Integrate the velocity at the midpoint of this fixed step. The guide
   // already supplies that tangent, and a skid on wet asphalt must only
   // pass through the tyre model once.
   const v=vehicle(g.index),end=g.a-(g.driftSlip||0);
   g.raceMotion=slide&&old?.r.feature.raceWet?end:null;
   g.raceSlip=old?.r.feature.raceTrack?Math.abs(g.driftSlip||0):0;
   if(g.turnAssist||!dt||Math.abs(g.v)<.04)return g.a;
   if(!g.steering&&!slide&&(v.type!=="motorcar"||v.trailer))return g.a;
   const start=previousHeading-previousSlip,mid=start+.5*ang(end-start);
   if(!g.steering||!rollTurn||slideWeight===1)return mid;
   // A rolling rear axle follows its tangent. The centre of the car
   // sweeps a wider arc, also in reverse. Gradually restore this constraint
   // after a skid to avoid a lateral jolt with the wheel still turned.
   const rear=rollingAxles(v).rear;
   return mid-(1-slideWeight)*Math.asin(clamp(2*rear*Math.sin(rollTurn*.5)/(g.v*dt),-.44,.44));
  }
  if(Math.abs(g.v)<.12){g.raceMotion=null;g.raceSlip=0;return g.a;}
  let motion=Number.isFinite(g.raceMotion)?g.raceMotion:previousHeading;
  const grip=roadGrip(g),maxYaw=(4.8*grip/Math.max(.5,Math.abs(g.v)))*(k.handbrake?.45:k.brake?.78:1);
  motion=ang(motion+clamp(ang(g.a-motion),-maxYaw*dt,maxYaw*dt));
  g.raceSlip=Math.abs(ang(g.a-motion));
  g.raceMotion=old.r.feature.raceWet||g.raceSlip>.015?motion:null;
  return motion;
 }
 // Ground marks are actual tyre contact paths, not a camera overlay. Bound
 // their memory cost; repeated passes deepen ruts. A session keeps the last
 // 2,400 tyre strips without enlarging cloud checkpoints.
 function looseSurface(x,y,a){
  if(locate(x,y,a)||railCorridor(x,y)||footpathAt(x,y,.1)||urbanParcelAt(x,y,0))return null;
  const kind=landAt(x,y);return ["field","meadow","forest","town","village","beach"].includes(kind)?kind:null;
 }
 function recordTerrainTracks(g,previous,dt,prior=locate(previous.x,previous.y,previous.a),loc=locate(g.x,g.y,g.a)){
  const v=vehicle(g.index),moved=Math.hypot(g.x-previous.x,g.y-previous.y);
  if(moved<.005)return;
  // Keep the dry asphalt fast path. Compress snow under the driven path,
  // including the displaced axle of a trailer on a bend.
  const packed=snowCover(g.x,g.y)>.35;
  const onRoad=loc&&prior&&loc.r===prior.r&&!loc.propertyAccess&&loc.r.width/2-Math.abs(loc.side)>v.width/2+.5&&prior.r.width/2-Math.abs(prior.side)>v.width/2+.5;
  if(onRoad&&!packed){g.terrainAnchors=null;return;}
  const before=combinationWheels(previous,v,previous.trailerState),after=combinationWheels(g,v,g.trailerState);
  g.terrainMarks??=[];g.terrainAnchors??=[];g.terrainWear??=new Map();
  for(let i=0;i<after.length;i++){
   // The front pair is overprinted almost immediately. Bikes have one
   // rear wheel, rigid vehicles indices 0/1 and combinations 2/3 + 4/5.
   if(packed&&(v.trailer?i<2:i>=(after.length===2?1:2))){g.terrainAnchors[i]=null;continue;}
   const b=after[i],a=g.terrainAnchors[i]||before[i];
   const kind=packed&&(onRoad||loc||looseSurface(b.x,b.y,g.a))?"snow":looseSurface(b.x,b.y,g.a);
   if(!kind){g.terrainAnchors[i]=null;continue;}
   if(!packed&&!looseSurface(a.x,a.y,g.a)){g.terrainAnchors[i]=b;continue;}
   const d=Math.hypot(b.x-a.x,b.y-a.y);if(d<(packed?2.3:.85)){g.terrainAnchors[i]=a;continue;}
   if(d>6||!packed&&!looseSurface((a.x+b.x)/2,(a.y+b.y)/2,g.a)){g.terrainAnchors[i]=b;continue;}
   const key=Math.round((a.x+b.x)/2)+":"+Math.round((a.y+b.y)/2);
   const depth=Math.min(4,(g.terrainWear.get(key)||0)+1);g.terrainWear.set(key,depth);
   if(g.terrainWear.size>2400)g.terrainWear.delete(g.terrainWear.keys().next().value);
   g.terrainMarks.push({x:a.x,y:a.y,tx:b.x,ty:b.y,width:Math.max(.13,Math.min(.65,v.width*.15)),kind,depth});
   g.terrainAnchors[i]=b;
  }
  if(g.terrainMarks.length>2400)g.terrainMarks.splice(0,g.terrainMarks.length-2400);
 }
 function terrainTracksNear(g,x,y,radius=180){
  const limit=(radius+4)**2;
  return (g.terrainMarks||[]).filter(m=>((m.x+m.tx)*.5-x)**2+((m.y+m.ty)*.5-y)**2<limit);
 }
 // Every permanent parked vehicle has a stable, authored period model.
 // The same ID is used by the map register and the physical parked car.
 const parkedModels=["126p","125p","polonez","syrena","warszawa","lada2103","lada2104","lada2105","lada2106","lada2107"];
 function parkedModel(id){let n=2166136261;for(const c of String(id))n=Math.imul(n^c.charCodeAt(0),16777619);return parkedModels[(n>>>0)%parkedModels.length];}
 for(const p of parkedCars)if(!classicProfile(p.model))p.model=parkedModel(p.id);

 // TRENERKI original, deterministic scenery in real world metres.
 const settlementDetails=[],settlementDetailCells=new Map();
 const detailModels={
  bench:[2.1,.75,1,"Ławka"],planter:[1.55,1.25,.85,"Donica"],notice:[1.8,.65,2.15,"Tablica lokalna"],
  rack:[2.8,1,.85,"Stojak rowerowy"],waste:[.85,.75,1.05,"Kosz"],lamp:[.48,.48,3.6,"Latarnia"],
  utility:[1.35,.85,1.6,"Szafka techniczna"],well:[1.9,1.9,2.15,"Studnia"],wood:[2.3,1.05,1.25,"Drewutnia"],
  tank:[1.85,1.85,2.55,"Zbiornik wody"],fence:[3.3,.4,1.1,"Ogrodzenie"],mail:[.6,.6,1.2,"Skrzynka pocztowa"],
  cart:[2.4,1.5,1.15,"Wózek gospodarczy"],pallets:[2.4,1.4,1.05,"Palety"],score:[2.8,.85,2.5,"Tablica boiska"],
  shed:[4.2,3.1,2.65,"Szopa"],greenhouse:[4.2,2.8,2.2,"Szklarnia"],shelter:[3.8,2.2,2.4,"Wiata"],
  kiosk:[3.4,2.7,2.65,"Pawilon"],garage:[5.8,3.4,2.6,"Garaż"],picnic:[2.2,1.5,.85,"Stół piknikowy"],
  clothes:[2.3,1.5,1.65,"Suszarka ogrodowa"],sandbox:[3.2,2.8,.25,"Piaskownica"],stack:[2.2,2.2,1.3,"Bele słomy"]
 };
 const detailPalettes={
  centre:["bench","planter","notice","rack","waste","lamp","utility","kiosk","picnic"],
  village:["well","wood","tank","notice","utility","bench","fence","mail","greenhouse","cart","shed","stack","shelter"],
  estate:["bench","rack","planter","waste","notice","utility","garage","clothes","sandbox","picnic","shelter"],
  home:["mail","wood","planter","utility","clothes","greenhouse","shed"],farmstead:["wood","well","tank","cart","fence","mail","shed","stack","greenhouse"],
  market:["rack","planter","notice","waste","bench","utility","kiosk","shelter"],mall:["rack","planter","notice","waste","bench","utility","kiosk","shelter"],
  retail:["rack","planter","notice","waste","bench","utility","kiosk","shelter"],school:["rack","notice","bench","waste","score","planter","shelter"],
  clinic:["bench","rack","notice","planter","waste","utility","shelter"],church:["bench","planter","notice","lamp","waste"],
  community:["notice","bench","rack","planter","lamp","waste","picnic"],playground:["bench","waste","notice","rack","picnic"],
  warehouse:["pallets","utility","tank","waste","fence","shed","shelter"],beach:["bench","notice","waste","rack","planter","picnic","shelter"],
  dealer:["notice","utility","rack","waste"],salvage:["pallets","utility","tank","fence"]
 };
 function settlementHash(value){let h=2166136261;for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
 function detailRectDistance(b,x,y){if(![b.x,b.y,b.w,b.h].every(Number.isFinite))return Infinity;return Math.hypot(Math.max(b.x-x,0,x-b.x-b.w),Math.max(b.y-y,0,y-b.y-b.h));}
 function settlementDetailClear(x,y,w,h,roadside=false){
  const radius=Math.hypot(w,h)/2,margin=radius+2.4;
  if(x<12||x>SIZE-12||y<12||y>SIZE-12||["water","boundary","airport","beach"].includes(landAt(x,y)))return false;
  if(roadsNear(x,y,margin+42).some(r=>projection(r,x,y).dist<r.width/2+margin+5))return false;
  if(cycleFixtureConflict(x,y,radius))return false;
  if(footpathAt(x,y,margin)||homeAccessLocation(x,y,0,margin))return false;
  if(homeAccessNear(x,y,margin+14).some(a=>a.segments.some(s=>{const q=projection(s,x,y);return q.dist<homeAccessWidth(a,s,q.u)/2+margin;})))return false;
  if(around(homeBuildingCells,x,y,margin+8).some(b=>detailRectDistance(b,x,y)<margin))return false;
  if(around(settlementDetailCells,x,y,margin+6).some(b=>detailRectDistance(b,x,y)<margin))return false;
  if(parkedNear(x,y,margin+6).some(p=>Math.hypot(p.x-x,p.y-y)<margin+3.4))return false;
  if(railNear({x,y},margin+5).length)return false;
  for(const s of urbanSitesNear(x,y,margin+4)){
   if(roadside&&detailRectDistance(s,x,y)<margin)return false;
   if((s.courts||[]).some(c=>detailRectDistance(c,x,y)<margin)||(s.spaces||[]).some(p=>detailRectDistance(p,x,y)<margin))return false;
  }
  return true;
 }
 function addSettlementDetail(id,site,type,x,y,seed,roadside=false){
  const spec=detailModels[type],w=spec[0],h=spec[1],rad=Math.hypot(w,h)/2;
  if(site&&(x-rad<site.x+1||x+rad>site.x+site.w-1||y-rad<site.y+1||y+rad>site.y+site.h-1))return false;
  if(!settlementDetailClear(x,y,w,h,roadside))return false;
  const d={id,site:site?.id??null,type,label:spec[3],x:x-w/2,y:y-h/2,w,h,height:spec[2],variant:seed%6,settlementDetail:true};
  settlementDetails.push(d);indexItem(settlementDetailCells,d,boundsKeys(d.x-3,d.y-3,d.x+w+3,d.y+h+3,CELL));
  if(site)site.details.push(d);return true;
 }
 for(const s of [...urbanSites,...frontages]){
  const seed=settlementHash(s.id),palette=detailPalettes[s.kind];
  for(const [i,b] of s.buildings.entries())if(["gable","apartments","store","mall"].includes(b.shape))b.settlementStyle={variant:(seed+i*13)%6,kind:s.kind};
  if(!palette||s.w<8||s.h<8)continue;
  const residential=s.kind==="home"||s.kind==="farmstead";
  if(s.scenery&&residential&&seed%3!==0)continue;
  const limit=s.kind==="centre"?24:s.kind==="village"?34:s.kind==="estate"?28:residential?2:s.w*s.h>15000?14:8,candidates=[];
  for(const b of s.buildings){const cx=b.x+b.w/2,cy=b.y+b.h/2;for(const d of [5.2,8,12.8])for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])candidates.push([cx+dx*(b.w/2+d),cy+dy*(b.h/2+d)]);}
  for(const c of s.courts)for(const d of [5,9])for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])candidates.push([c.x+c.w/2+dx*(c.w/2+d),c.y+c.h/2+dy*(c.h/2+d)]);
  const step=s.kind==="village"?16:s.kind==="centre"?8:Math.max(5,Math.min(12,Math.sqrt(s.w*s.h)/12));
  for(let x=s.x+4.5;x<s.x+s.w-4.5;x+=step)for(let y=s.y+4.5;y<s.y+s.h-4.5;y+=step)candidates.push([x,y]);
  const order=candidates.map(([x,y],i)=>({x,y,rank:settlementHash(seed+":"+i)})).sort((a,b)=>a.rank-b.rank);
  s.details=[];
  for(const p of order.slice(0,Math.max(120,limit*36))){if(s.details.length>=limit)break;const i=s.details.length,type=palette[(i+seed%palette.length)%palette.length];addSettlementDetail("detail:"+s.id+":"+i,s,type,p.x,p.y,seed+i*7);}
 }
 const scenicCells=new Set();
 for(const r of roads){
  if(r.feature.closed||r.feature.parking||r.motorway||r.expressway||r.ramp||r.station||r.urban||r.len<100||r.feature.roundabout||r.waterCrossings?.length)continue;
  const seed=settlementHash(r.id),palette=["stack","shed","shelter","picnic","utility","tank","notice","fence","wood"];
  if(seed%3!==0)continue;
  const p=lane(r,1,r.len*.5,(seed%2?1:-1)*(r.width/2+25+seed%12)),cell=Math.floor(p.x/500)+":"+Math.floor(p.y/500);
  if(scenicCells.has(cell)||!["field","meadow"].includes(landAt(p.x,p.y)))continue;
  if(addSettlementDetail("detail:road:"+r.id,null,palette[seed%palette.length],p.x,p.y,seed,true))scenicCells.add(cell);
 }
 function settlementDetailsNear(x,y,radius=180){return around(settlementDetailCells,x,y,radius).filter(d=>Math.abs(d.x+d.w/2-x)<=radius+d.w&&Math.abs(d.y+d.h/2-y)<=radius+d.h);}
 for(const d of settlementDetails)indexItem(homeBuildingCells,d,boundsKeys(d.x-5,d.y-5,d.x+d.w+5,d.y+d.h+5,CELL));

 // A versioned inventory, not the per-client traffic window. Never expose
 // account or live real-player data here. The authored IDs remain unchanged.
 function worldRegistry(){
  const entries=[],ids=new Set(),round=v=>Number.isFinite(v)?Math.round(v*1000)/1000:null;
  const append=(id,kind,label,x,y,road=null,number=null,town=null,data={})=>{
   id=String(id);if(ids.has(id))throw Error("Duplicate world object "+id);ids.add(id);
   entries.push({object_id:id,kind,label:String(label||id),x:round(x),y:round(y),road_id:Number.isInteger(road)?road:null,street:Number.isInteger(road)?roads[road]?.name??null:null,house_number:number==null?null:String(number),town:town==null?null:String(town),data});
  };
  const homeRoads=new Map(homeAccesses.map(a=>[a.building,a.road]));
  const nearestRoad=(x,y,preferPublic=true)=>{
   for(const radius of [140,400,1200]){
    const list=roadsNear(x,y,radius),publicRoads=list.filter(r=>!r.feature.closed&&!r.feature.parking&&!r.feature.pedestrian&&!r.station&&!r.motorway&&!r.expressway&&!r.ramp&&!Number.isInteger(r.feature.practicePad));
    const candidates=preferPublic&&publicRoads.length?publicRoads:list.filter(r=>!r.feature.closed);
    let best=null,dist=Infinity;for(const r of candidates){const d=projection(r,x,y).dist;if(d<dist){dist=d;best=r;}}if(best)return best.id;
   }const best=gpsTarget(x,y);return best?.road??null;
  };
  const locality=(site,x,y)=>{
   const t=site?.town??site?.centreTown??site?.cemeteryTown??site?.depotTown;
   if(Number.isInteger(t)&&towns[t])return towns[t].name;
   if(Number.isInteger(site?.village)&&villages[site.village])return villages[site.village].name;
   const local=towns.find(t=>x>=t.left&&x<=t.right&&y>=t.top&&y<=t.bottom)||villages.find(t=>x>=t.left&&x<=t.right&&y>=t.top&&y<=t.bottom);
   if(local)return local.name;
   const h=hamlets.find(t=>Math.hypot(t.x-x,t.y-y)<500);return h?.name??null;
  };
  for(const r of roads)append("road:"+r.id,"road",r.name,(r.A.x+r.B.x)/2,(r.A.y+r.B.y)/2,r.id,null,null,{a:[round(r.A.x),round(r.A.y)],b:[round(r.B.x),round(r.B.y)],length:round(r.len),width:round(r.width),chain:r.chain?.key??null,oneway:!!r.oneway});
  for(const site of [...urbanSites,...frontages,...neighborhoodPlaygrounds]){
   const sx=site.x+site.w/2,sy=site.y+site.h/2,town=locality(site,sx,sy),road=nearestRoad(sx,sy);
   append("site:"+site.id,site.kind==="cemetery"?"cemetery":site.kind==="church"?"church":"parcel",site.label||site.kind,sx,sy,road,null,town,{site_kind:site.kind,w:round(site.w),h:round(site.h),target:[round(site.targetX),round(site.targetY)],cemetery_id:site.cemeteryId??null});
   for(const [i,b] of (site.buildings||[]).entries()){
    const x=b.x+b.w/2,y=b.y+b.h/2,street=homeRoads.get(b)??nearestRoad(x,y);
    const kind=b.shape==="container"?"container":"building";
    append("building:"+site.id+":"+i,kind,b.label||site.label||site.kind,x,y,street,b.houseNumber??null,town,{site_id:"site:"+site.id,legacy_address_id:b.addressId??null,w:round(b.w),h:round(b.h),height:round(b.height),shape:b.shape??null,...(b.sourceModel?{source_model:b.sourceModel,source_asset:b.sourceAsset,rotation:b.rotation,estate:site.group}:{})});
   }
  }
  append("building:kiosk-wierzbica","building","Kiosk RUCH",wierzbicaKiosk.x+wierzbicaKiosk.w/2,wierzbicaKiosk.y+wierzbicaKiosk.h/2,nearestRoad(wierzbicaKiosk.x,wierzbicaKiosk.y),wierzbicaKiosk.houseNumber,"Wierzbica",{w:round(wierzbicaKiosk.w),h:round(wierzbicaKiosk.h),height:round(wierzbicaKiosk.height)});
  for(const st of stations)append("station:"+st.n,"fuel_station","CPN "+st.n,st.x,st.y,nearestRoad(st.x,st.y),null,locality(null,st.x,st.y),{number:st.n});
  for(const p of parkedCars)append("vehicle:"+p.id,"parked_vehicle","Zaparkowany pojazd "+p.id,p.x,p.y,nearestRoad(p.x,p.y),null,locality(null,p.x,p.y),{site_id:"site:"+p.site,heading:round(p.a),color:p.color,model:p.model??null});
  for(const n of learnerCatalog){const p=npcPoint(n),v=vehicle(n.trainingIndex);append("vehicle:"+n.id,"learner_vehicle",v.label,p.x,p.y,n.road,null,locality(null,p.x,p.y),{training_index:n.trainingIndex,model:v.model??null,category:v.cat,initial_distance:round(n.d),direction:n.dir});}
  for(const f of farmSites)append("vehicle:farm-"+f.id,"farm_vehicle",f.combine?"Kombajn":"Ciągnik",f.x,f.y,f.road,null,locality(null,f.x,f.y),{farm_id:f.id,combine:!!f.combine});
  for(const route of busRoutes)append("bus-route:"+route.id,"bus_route",route.name,(route.left+route.right)/2,(route.top+route.bottom)/2,null,null,towns[route.town]?.name??null,{length:round(route.total)});
  for(const line of tramLines)append("tram-line:"+line.id,"tram_line",line.name,line.x,(line.y0+line.y1)/2,null,null,towns[line.town]?.name??null,{length:round(Math.abs(line.y1-line.y0))});
  // Scheduled vehicles are counted separately from routes. Their positions
  // are deterministic reference positions at world epoch zero, not live telemetry.
  for(const route of busRoutes){const n=busAt(route,0),p=npcPoint(n);append("vehicle:"+n.id,"bus_vehicle","Autobus "+route.name,p.x,p.y,n.road,null,towns[route.town]?.name??null,{route_id:route.id,model:n.model,reference_time:0,scheduled:true});}
  for(const line of tramLines)for(const offset of [0,line.cycle/2]){const n=tramAt(line,0,offset);if(n)append("vehicle:"+n.id,"tram_vehicle","Tramwaj "+line.name,n.x,n.y,null,null,towns[line.town]?.name??null,{line_id:line.id,model:n.model,track_only:true,length:n.length,width:n.width,height:n.height,reference_time:0,scheduled:true});}
  for(const line of schoolLines){const site=urbanSites[line.school];append("vehicle:school-bus-"+line.town,"school_bus","Autobus szkolny · "+towns[line.town].name,site.targetX,site.targetY,nearestRoad(site.targetX,site.targetY),null,towns[line.town].name,{school_id:line.school,reference_position:"school",scheduled:true});}
  for(const route of housingRoutes){const leg=route.legs[0],r=roads[leg.road],p=lane(r,leg.dir,r.len*.35,0);append("vehicle:garbage-"+route.id,"garbage_vehicle","Śmieciarka · "+towns[route.town].name,p.x,p.y,r.id,null,towns[route.town].name,{route_id:route.id,model:"refuse",reference_position:"route_start",scheduled:true});}
  for(let i=0;i<fleetSize;i++){const n=truckAt(i,0),p=npcPoint(n);append("vehicle:"+n.id,"freight_vehicle",n.line,p.x,p.y,n.road,null,locality(null,p.x,p.y),{fleet:i,reference_time:0,scheduled:true});}
  for(const t of towns)append("town:"+t.id,"town",t.name,t.x,t.y,null,null,t.name,{bounds:[t.left,t.top,t.right,t.bottom]});
  for(const v of villages)append("village:"+v.id,"village",v.name,v.x,v.y,null,null,v.name,{bounds:[v.left,v.top,v.right,v.bottom]});
  for(const [i,v] of hamlets.entries())append("hamlet:"+i,"hamlet",v.name,v.x,v.y,nearestRoad(v.x,v.y),null,v.name,{road_name:v.road});
  for(const [i,v] of lakes.entries())append("lake:"+i,"lake","Jezioro "+(i+1),v.x,v.y,null,null,null,{rx:round(v.rx),ry:round(v.ry)});
  for(const [i,v] of forests.entries())append("forest:"+i,"forest","Obszar lasu "+(i+1),v.x,v.y,null,null,null,{rx:round(v.rx),ry:round(v.ry),overlapping_area:true});
  for(const v of bridgeSpans)append("bridge:"+v.id,"bridge",v.kind==="viaduct"?"Wiadukt":"Most",v.x,v.y,v.road,null,locality(null,v.x,v.y),{length:round(v.end-v.start),river:v.river});
  for(const v of enforcementSites)append("enforcement:"+v.id,"enforcement",v.kind==="radar"?"Fotoradar":"Kontrola radarowa",v.x,v.y,v.road,null,locality(null,v.x,v.y),{direction:v.dir,type:v.kind});
  for(const v of workZones)append("work-zone:"+v.id,"work_zone","Roboty drogowe",v.x,v.y,v.r.id,null,locality(null,v.x,v.y),{type:v.kind,length:round(v.length)});
  for(const v of surfaceSites)append("surface:"+v.id,"surface_hazard",v.type,v.x,v.y,v.r.id,null,locality(null,v.x,v.y),{type:v.type,length:round(v.length)});
  for(const v of practicePads)append("practice-pad:"+v.id,"practice_pad","Plac manewrowy "+v.cat,v.x+v.w/2,v.y+v.h/2,v.road,null,locality(null,v.x,v.y),{category:v.cat,w:v.w,h:v.h});
  for(const v of raceTracks)append("race-track:"+v.key,"race_track",v.name,v.x,v.y,null,null,null,{length:round(v.length),wet_length:round(v.wetLength)});
  for(const stop of busStops)append("bus-stop:"+stop.id,"bus_stop",stop.name,stop.x,stop.y,stop.road,null,locality(null,stop.x,stop.y),{direction:stop.dir});
  for(const c of crossings)append("crossing:"+c.id,"crossing","Przejście dla pieszych",c.x,c.y,c.r.id,null,locality(null,c.x,c.y),{school:!!c.school});
  for(const r of roundabouts)append("roundabout:"+r.id,"roundabout",r.name,r.x,r.y,null,null,towns[r.town]?.name??null,{radius:round(r.r)});
  const signKeys=new Map();for(const sign of signs){const base="sign:"+sign.r.id+":"+sign.dir+":"+sign.code+":"+Math.round(sign.distance*1000),i=signKeys.get(base)||0;signKeys.set(base,i+1);append(base+(i?":"+i:""),"sign",sign.code,sign.x,sign.y,sign.r.id,null,null,{direction:sign.dir,distance:round(sign.distance),value:sign.value??null});}
  return entries;
 }
 function trainingWorldReport(g){const list=initLearners(g);return {total:list.length,categories:trainingCategories.map(cat=>({category:cat,count:list.filter(n=>vehicle(n.trainingIndex).cat===cat).length})),local:g.traffic.filter(n=>n.learner!==undefined).length,transitions:g.schoolTransitions||0,deadEnds:g.schoolDeadEnds||0,turnarounds:g.schoolTurnarounds||0,collisions:g.schoolIncidents||0,awaitingRecovery:list.filter(n=>n.crashed).length,farmCrossings:g.farmCrossings||0};}
 // Polish five-storey residential estates. Main view and mirrors share geometry.
 const panelHouseSpec=Object.freeze({asset:"procedural:trenerki-prl-five-storey",length:98.81645617676,depth:18.65218896484,height:15.83554345704,scale:1,author:"TRENERKI",license:"project-original"});
 const panelEstateCatalog=[],panelEstateGroups=[];
 // Surveyed lots are anchored by road ID, chainage and side. No candidate
 // search or reordering of existing addresses is performed at game startup.
 function buildPanelCatalog(){
  const groups=[
   [0,"large","Osiedle Słoneczne",[[230,110,-1],[230,110,1],[229,98,1],[229,86,-1],[232,74,-1],[232,74,1],[38,122,-1],[38,134,1],[457,74,1]]],
   [1,"large","Osiedle Słoneczne",[[260,122,-1],[260,122,1],[259,98,1],[259,86,-1],[262,74,-1],[262,74,1],[50,134,-1],[50,134,1],[618,62,1]]],
   [2,"large","Osiedle Słoneczne",[[290,110,-1],[290,110,1],[289,98,1],[289,86,-1],[292,74,-1],[292,74,1],[62,122,-1],[62,134,1],[779,74,1]]],
   [3,"large","Osiedle Słoneczne",[[74,74,-1],[74,74,1],[322,74,1],[322,98,-1],[320,122,1],[320,134,-1],[319,98,1],[71,98,1],[71,86,-1]]],
   [4,"large","Osiedle Słoneczne",[[240,110,-1],[240,110,1],[239,98,1],[239,86,-1],[242,74,-1],[242,74,1],[92,122,-1],[92,134,1],[1101,74,1]]],
   [5,"large","Osiedle Słoneczne",[[270,110,-1],[270,110,1],[269,98,1],[269,86,-1],[272,74,-1],[272,74,1],[104,122,-1],[104,134,1],[1262,74,1]]],
   [6,"large","Osiedle Słoneczne",[[300,110,-1],[300,110,1],[299,98,1],[299,86,-1],[302,74,-1],[302,74,1],[116,134,-1],[116,134,1],[1423,74,1]]],
   [7,"large","Osiedle Słoneczne",[[330,110,-1],[330,110,1],[329,98,1],[329,86,-1],[332,74,1],[332,98,-1],[128,134,-1],[128,134,1],[1584,74,1]]],
   [8,"large","Osiedle Słoneczne",[[250,110,-1],[250,110,1],[249,98,1],[249,86,-1],[252,74,-1],[252,74,1],[146,122,-1],[146,134,1],[1745,74,1]]],
   [9,"large","Osiedle Słoneczne",[[280,110,-1],[280,110,1],[279,98,1],[279,86,-1],[282,74,-1],[282,74,1],[158,122,-1],[158,134,1],[1906,74,1]]],
   [4,"medium","Osiedle Parkowe",[[97,134,1],[97,110,-1],[98,74,1],[98,74,-1]]],
   [5,"medium","Osiedle Parkowe",[[109,98,-1],[109,74,1],[110,74,-1],[110,74,1]]],
   [6,"medium","Osiedle Parkowe",[[121,134,1],[121,98,-1],[122,74,1],[122,74,-1]]],
   [7,"medium","Osiedle Parkowe",[[133,134,1],[133,98,-1],[134,74,1],[134,86,-1]]],
   [8,"medium","Osiedle Parkowe",[[151,74,1],[151,86,-1],[152,74,1],[152,74,-1],[1775,122,-1]]],
   [9,"medium","Osiedle Parkowe",[[163,62,1],[163,74,-1],[164,74,1],[164,74,-1],[1936,122,-1]]],
   [10,"medium","Osiedle Parkowe",[[312,74,-1],[312,74,1],[170,134,1],[170,134,-1],[310,134,-1]]],
   [11,"medium","Osiedle Parkowe",[[182,134,-1],[182,134,1],[342,74,1],[342,98,-1],[340,122,1]]],
   [0,"small","Osiedle Brzozowe",[[43,134,1],[43,110,-1],[44,74,1]]],
   [1,"small","Osiedle Brzozowe",[[55,110,1],[55,98,-1],[56,74,1]]],
   [2,"small","Osiedle Brzozowe",[[67,134,1],[67,110,-1],[68,74,1]]],
   [3,"small","Osiedle Brzozowe",[[79,134,1],[79,110,-1],[80,74,1]]],
   [4,"small","Osiedle Brzozowe",[[1131,74,-1],[1131,74,1],[1101,74,-1]]],
   [5,"small","Osiedle Brzozowe",[[1292,74,-1],[1292,74,1],[1262,74,-1]]],
   [10,"small","Osiedle Brzozowe",[[309,98,1],[309,86,-1],[310,74,1]]],
   [11,"small","Osiedle Brzozowe",[[187,134,1],[187,110,-1],[188,74,1]]]
  ];
  for(const [town,type,label,plots] of groups){
   const id="panel-estate-"+(panelEstateGroups.length+1),centres=[];
   for(const [road,u,side] of plots){
    const r=roads[road],horizontal=Math.abs(r.dx)>.99,p=lane(r,1,u,side*(r.width/2+27));
    centres.push(p);
    panelEstateCatalog.push({road,u,side,horizontal,x:p.x-(horizontal?54:23),y:p.y-(horizontal?23:54),
     w:horizontal?108:46,h:horizontal?46:108,group:id,town,number:panelEstateCatalog.length+1});
   }
   const {x,y}=centres[0],radius=Math.max(...centres.map(p=>Math.hypot(p.x-x,p.y-y)));
   panelEstateGroups.push({id,town,name:label+" · "+towns[town].name,type,count:plots.length,x,y,radius});
  }
 }
 function installPanelEstates(){
  for(const row of panelEstateCatalog){
   const r=roads[row.road],side=row.side,edge=r.width/2+4,pt=(a,d)=>lane(r,1,row.u+a,side*(edge+d)),rect=(a,d,l,w)=>{
    const A=pt(a,d),B=pt(a+l,d+w);return {x:Math.min(A.x,B.x),y:Math.min(A.y,B.y),w:Math.abs(A.x-B.x),h:Math.abs(A.y-B.y)};
   };
   const group=panelEstateGroups.find(g=>g.id===row.group),id="panel-block-"+String(row.number).padStart(3,"0"),target=pt(0,12);
   const site={...row,id,kind:"panel-estate",label:group.name+" · blok "+row.number,short:"Blok "+row.number,icon:"O",color:"#aab1a8",scenery:true,buildings:[],spaces:[],courts:[],targetX:target.x,targetY:target.y};
   const center=pt(0,25+panelHouseSpec.depth/2),w=row.horizontal?panelHouseSpec.length:panelHouseSpec.depth,h=row.horizontal?panelHouseSpec.depth:panelHouseSpec.length;
   const nx=-r.dy*side,ny=r.dx*side,frontFace=Math.abs(nx)>.9?(nx>0?3:1):(ny>0?0:2);
   const b={x:center.x-w/2,y:center.y-h/2,w,h,height:panelHouseSpec.height,shape:"apartments",wall:["#c6c3b4","#bfc5ba","#c9b8a8","#c2c5c8"][row.town%4],roof:"#777f82",label:"",flip:false,frontFace,sourceModel:"panel-house",sourceAsset:panelHouseSpec.asset,rotation:r.a,houseNumber:addressNumber(addressBuildings.length+row.number-1),addressId:addressBuildings.length+row.number};site.buildings.push(b);
   // Two rows of marked bays and a 7 m access aisle. Stable IDs in world registry.
   for(let j=0;j<2;j++)for(let k=0;k<12;k++){
    const a=-37+k*6.35,d=j?15.5:3,space=rect(a,d,3.1,5.5);space.occupied=(row.number*7+k*3+j)%7<3;site.spaces.push(space);
    if(space.occupied){const p=pt(a+1.55,d+2.75),car={id:"park-panel-"+row.number+"-"+j+"-"+k,site:id,x:p.x,y:p.y,a:r.a+(j?side:-side)*Math.PI/2,kind:"car",color:["#bcc6ca","#879eaa","#d7d1bb","#a65443","#566d89"][(row.number+k+j)%5]};car.model=parkedModel(car.id);parkedCars.push(car);parkedById.set(car.id,car);indexItem(parkedCells,car,[Math.floor(car.x/CELL)+":"+Math.floor(car.y/CELL)]);}
   }
   site.courts.push({...rect(-49,3,98,18),kind:"panel-parking"},{...rect(-52,21.2,104,3.5),kind:"panel-paving"},{...rect(-52,44,104,1.8),kind:"panel-paving"});
   const A=lane(r,1,row.u-49,0),B=pt(-49,12),C=pt(49,12),points=[A,B,C],length=Math.hypot(B.x-A.x,B.y-A.y)+98;
   const access={id:homeAccesses.length,site:id,building:b,road:r.id,entryU:row.u-49,points,width:7,parkingWidth:18,length,gateD:Math.min(length-3,r.width/2+1.8),number:row.number,address:b.houseNumber,segments:[],target:C,parkingBays:site.spaces};
   for(let i=1;i<points.length;i++){const A=points[i-1],B=points[i],len=Math.hypot(B.x-A.x,B.y-A.y);access.segments.push({A,B,len,dx:(B.x-A.x)/len,dy:(B.y-A.y)/len,width:access.width,access});}
   homeAccesses.push(access);site.homeAccesses=[access.id];
   for(const seg of access.segments)indexItem(homeAccessCells,access,boundsKeys(Math.min(seg.A.x,seg.B.x)-11,Math.min(seg.A.y,seg.B.y)-11,Math.max(seg.A.x,seg.B.x)+11,Math.max(seg.A.y,seg.B.y)+11,CELL));
   indexItem(homeBuildingCells,b,boundsKeys(b.x-5,b.y-5,b.x+b.w+5,b.y+b.h+5,CELL));
   frontages.push(site);siteBounds.set(site,{x:site.x,y:site.y,right:site.x+site.w,bottom:site.y+site.h});indexItem(urbanSiteCells,site,boundsKeys(site.x,site.y,site.x+site.w,site.y+site.h,CELL));
   addFootpath("panel-walk-"+row.number,"property",[pt(48,-2.5),pt(48,23),pt(-44,23)],1.4);
   addFootpath("panel-back-walk-"+row.number,"property",[pt(52,23),pt(52,45.2),pt(-48,45.2)],1.1);
  }
 }
 if(options.panelEstates!==false){buildPanelCatalog();installPanelEstates();}
 return {GAME_LICENCE_POINTS,drivingLicence,hasDrivingLicence,drivingLicenceLabel,restoreDrivingLicences,awardDrivingLicence,panelHouseSpec,panelEstateCatalog,panelEstateGroups,worldRegistry,buildingLayoutRepairs,wordCentres,wordBay,wordTarget,wordExam,wordQuestion,wordScore,wordTiming,wordAdvance,restoreWord,seriousCollision,settlementDetails,settlementDetailsNear,pedestrianSceneBodies,pedestrianGroundPose,fixedStreetBodies,streetSolids,streetImpact,walkingBodies,cemeteries,playerExitStorage,playerQueueAssess,cpnGeometry,fuelQuizStart,fuelQuizQuestion,fuelQuizAnswer,fuelQuizCancel,restoreFuelQuiz,fuelQuizAvailable,practiceElevation,practiceGradient,raceTrack,raceTracks,coastalRaceTrack,coastalCircuitSand,coastPoint,coastDepth,coastBands,coastWaves,bathingSites,beachResorts,beachActive,beachPopulationNear,beachBuoysNear,raceSprinklersNear,wetRaceAt,terrainTracksNear,recordTerrainTracks,neighborhoodPlaygrounds,parkingFootball,neighborhoodPlayActive,neighborhoodPlayNear,playgroundGeometry,roadQuizBank,aidBank,missionGeneral,missionCategoryChallenges,legacyPreparationLessons,pineHive,borkiTrailMap,oldRoadStone,hillsCemetery,wierzbicaKiosk,junctionWorks,junctionChanges,bypassGeometry,owidzPhone,owidzFootway,garageBalance,yardVehicles,yardStage,dealers,salvageYard,ownsVehicle,buyVehicle,sellVehicle,restoreGarage,dealerAt,pendingWrecks,signSiteClear,cycleRoutes,cyclePoint,cycleSegmentsNear,recoveryDetails,createRecovery,recoveryTick,recoveryPhase,recoveryTruckPose,recoveryWreckPose,recoverySceneView,recoveryControls,recoveryActors,restoreRecoveryState,adrLoads,tankerLoad,adrCargo,adrMarkings,adrEncounterTick,adrNotice,footpaths,footpathsNear,footpathAt,footpathWalkers,staggerRoutes,staggerPose,staggerNear,homeAccesses,homeAccessWidth,homeAccessMesh,homeAccessNear,homeAccessLocation,inaccessibleHomes,propertySegmentClear,roadDashPhase,dashIntervals,vehicleLighting,roadSurfaceDetails,roadSurfaceMesh,preparationLessons,preparationPool,combinationSelfContact,bikeWheelbase,trailerGeometry,combinationBodies,trailerStep,restoreTrailer,playerBodies,playerContact,combinationWheels,registerStreetActors,playerContacts,drivingLimit,workLane,groundRibbon,sideMirror,workZones,surfaceSites,workPhase,workControl,surfaceTick,repairWheels,missionMarker,missionDistance,pauseMission,carryMissions,missionStage,missionStageHint,missionInteract,missionCanInteract,missionAtTarget,OVERVIEW_MAX_ZOOM,nearbyTrafficSave,restoreNearbyTraffic,restoreServiceState,warehouses,wasteBins,housingRoutes,beginParkingDeparture,beginParkingArrival,parkingMove,garbageWorkers,garbageBinPose,drivableLocation,roadSupportView,roadSupportLocation,roadSupportTick,restoreRoadSupport,travelPose,truckIndex,serviceFleet,dockStock,cargoColors,truckAt,schoolLines,schoolRun,schoolBusAt,schoolChildrenNear,rescueDepartureSeconds,medicalRescue,ambulanceTiming,hamlets,farmSave,restoreFarms,syncRuralWorld,crops,cropAt,learnerCatalog,initLearners,worldPopulationSave,restoreWorldPopulation,switchVehicle,farmSites,farmPose,farmMachinesNear,trainingWorldReport,npcTrainingVehicle,pedestrianStreets,frontages,settlementLayouts,districts,settlementSplits,urbanSplits,junctionGuidePoint,junctionPreview,assistJunctionTurn,playerTurnChoices,faunaNear,livingAnimalsNear,forestPlants,animalDimensions,animalContact,animalYield,roadQuizBank,cameraView,cameraFollow,classicModels:CLASSIC_MODELS,classicProfile,classicModelForRoad,npcModelAllowed,vehicleSilhouette,vegetationVariant,signWorldUnit,signFacePixels,planarArtMesh,drivingOverview,overviewGesture,overviewLabelLayout,ROAD_GEOMETRY_REVISION,migrateRoadGeometry,signalEvidence,busMergeBlocked,busYieldLeader,roadMarkingRange,approachStopDistance,roundaboutGeometry,ringPose,accessChanges,orientedPoint,roadFace,signBoardView,signBoardLayout,guidePostView,busStopGeometry,addedSignCodes,bendContinuation,signBoardSize,signOutline,fixturePose,restoreFixtureDamage,winterAt,bankStep,mountainBank,bankGrade,mountainHeight,weatherAt,roadGrip,headlightAlpha,lowBeamGeometry,beamAt,roadLit,roadChainage,guideSpacing,roadsideNear,guideReflectorColor,reflectorLight,renderPixelRatio,gpsAllowed,gpsTarget,gpsSiteTarget,gpsRoadTarget,gpsPlan,gpsProgress,gpsTransitionAllowed,junctionManeuver,playerJunctionManeuver,villages,bypasses,fastCorridors,bridgeSpans,rivers,riverSegments,riverAt,coastAt,coastRoutes,airport,busStopsNear,urbanSites,urbanSitesNear,urbanParcelAt,parkedCars,parkedNear,streetIndex,takeStreetVehicle,streetInUse,parkedCollision,restoreParkedDamage,R,F,SIZE,WORLD_VERSION,towns,lakes,forests,roundabouts,parkingAreas,landAt,roads,nodes,stations,crossings,signs,hazards,ruralScenarios,roadsNear,signsNear,hazardsNear,signCoverage,warningRange,warningTarget,practiceSite,practicePads,practicePadFor,practicePadAt,practiceGuide,practiceExamTick,practiceExamBank,cycleColumn,cycleColumnAt,syncCycleColumn,signsAhead,signsPassed,maybeEmergency,emergencyApproach,rescueInfo,rescueYield,rescueCorridor,rushDemand,trafficCapacity,trafficSpawnBand,npcContact,npcCrashAhead,npcMedicalRescues,npcRecoveryVehicles,speedTicket,enforcementSites,enforcementActive,enforcementNear,enforceSpeed,streetWitnesses,startPursuit,pursuitActor,restorePursuit,policeHold,tickPolice,releasePolice,accidentActive,startAccident,restoreAccidentQuiz,accidentQuestion,answerAccident,nextAccidentQuestion,tickAccident,accidentVehicles,towShoulderPlan,towShoulderPose,daylight,wildlife,defaultVehicle:def,vehicle,missions,nextMission,startMission,missionPlan,missionRouteCovers,restoreMissionState,missionObserve,missionQuestion,answerMission,restoreRoadQuiz,offerRoadQuiz,roadQuizQuestion,roadQuizTick,answerRoadQuiz,redQuizApproach,fresh,junctionFillets,locate,projection,lane,direct,rule,light,ped,nearby,crossingPeopleNear,pedestrianYield,casualtyUnavailable,medicalCasualty,twoWheelKind,makeTwoWheelFall,fallenPlayerBike,fallenTwoWheelers,fallMotion,fallenRiders,pedestrianPose,pedestrianVisualPose,gaitFoot,gaitJoint,pedestrianAvoidance,pedestrianTrafficTick,pedestrianClearance,npcPoint,step,atStation,refuel,signal,blink,hazardLights,ang,busRoutes,busStops,busAt,tramLines,tramCrossings,tramAt,tramsNear,railNear,railCorridor,roadsideProfile,roadsideRanges,roadsideClearRanges,cyclePathRidersNear,walkersNear,advanceWorld,passZone,playerPass,actorLength,actorWidth,junctionReason,exitQueueBlocked,straightExit,followingLeader,followingCap,followingBrake,followingContinuation,playerFollowing,playerLength,legalGap,turnExit,opposingTurnConflict,turnConnector,turnPoint,npcHeading,busBayPose,moveTurn,courtesyClaims,ringDistance,ringEntryReason,ringLeader,plannedExit,hornTraffic,returnLaneClear,passStartBlocked,passSpace,passThreat,passCorridor,markingAhead,p4Contact,assessP4,roadTerrain,roadHeight,roadSlope,impactRecord,needsWorkshop,workshopExit,cleanDamage,impactPose,impactEffects,visualMaterials,lampShadow,chassisMotion};
}

if(typeof module!=='undefined'&&module.exports)module.exports=worldEngine;

