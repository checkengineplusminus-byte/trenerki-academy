/* Trenerki Drive • physical stop, delivery and discovery cues.
   The journey owns the money and job state. This layer may be dropped at any time. */
(function(root){
 "use strict";
 const frames=new WeakMap(),anchors=new WeakMap();
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
 const clamp=t=>Math.max(0,Math.min(1,t));
 const ease=t=>clamp(t)**2*(3-2*clamp(t));
 const count=n=>Number.isInteger(n)?Math.max(0,Math.min(12,n)):0;
 const at=(p,u,v)=>({x:p.x+Math.cos(p.a)*u-Math.sin(p.a)*v,y:p.y+Math.sin(p.a)*u+Math.cos(p.a)*v});
 const lineOf=job=>String(job.target.line??job.line??"").replace(/[^0-9A-Za-z-]/g,"").slice(0,6);
 function stopOf(E,t){
  const index=t.busId??t.stop;
  return Number.isInteger(index)?E.busStops?.[index]:null;
 }
 // One deterministic curb contact for the interaction test, NPC and marker.
 // The driver's approach direction never flips a customer's side of the road.
 function point(E,t){
  if(!E||!valid(t))return null;
  const stop=stopOf(E,t);
  if(stop)return {x:stop.x,y:stop.y,a:E.busStopGeometry(stop).heading};
  const r=E.roads?.[t.road];
  if(!r||!Number.isFinite(t.u))return {x:t.x,y:t.y,a:0};
  const side=(t.side||t.dir)===-1?-1:1;
  const key=r.id+"/"+t.u+"/"+side;
  let cache=anchors.get(E);
  if(!cache){cache=new Map();anchors.set(E,cache);}
  if(cache.has(key))return cache.get(key);
  const base=r.width*.5,walk=E.roadsideProfile(r)?.walkOffset??(base+1.1);
  const fixed=E.fixedStreetBodies(t.x,t.y,23),tracks=E.cycleSegmentsNear(t.x,t.y,23);
  const blocks=E.urbanSitesNear(t.x,t.y,24).flatMap(o=>o.buildings||[]);
  const candidate=(u,d)=>({...E.lane(r,1,u,d*side),a:r.a-side*Math.PI/2});
  function clear(p){
   if(fixed.some(b=>E.pedestrianClearance(p,b)<.6))return false;
   if(blocks.some(b=>p.x>=b.x-.6&&p.x<=b.x+b.w+.6&&p.y>=b.y-.6&&p.y<=b.y+b.h+.6))return false;
   if(tracks.some(seg=>E.projection(seg,p.x,p.y).dist<1.95))return false;
   if(["water","boundary"].includes(E.landAt(p.x,p.y)))return false;
   const loc=E.locate(p.x,p.y,p.a,.45);
   return !loc||loc.propertyAccess||loc.dist>loc.r.width*.5+.45;
  }
  let spot=null;
  search:for(const d of [walk,base+1.25,base+.88,base+2])for(const du of [0,1,-1,2,-2,3,-3,4,-4]){
   const p=candidate(Math.max(0,Math.min(r.len,t.u+du)),d);
   if(clear(p)){spot=p;break search;}
  }
  if(!spot)spot=candidate(t.u,base+1.25);
  if(cache.size>=96)cache.clear();
  cache.set(key,spot);
  return spot;
 }

 // Use the actor's normal skeletal hand targets. The boxes are emitted by
 // citizenMesh, sorted with fingers, jacket and sleeves instead of a HUD sprite.
 function carry(person,n){
  if(!person||person.flashlight||person.falling||!n)return;
  person.left=[.335,-.164,1.045];person.right=[.335,.164,1.045];person.streetBoxes=n;
 }
 function tray(person,emit){
  const n=Math.min(3,count(person.streetBoxes));
  for(let i=0;i<n;i++){
   const z=1.06+i*.063,s=.186,x=.351;
   const top=[[x-s,-s,z+.059],[x+s,-s,z+.059],[x+s,s,z+.059],[x-s,s,z+.059]];
   for(let j=0;j<4;j++){
    const a=top[j],b=top[(j+1)%4];
    const low=(p,h)=>[p[0],p[1],z+h];
    emit([low(a,0),low(b,0),b,a],"#dab587",.77+j%2*.18);
    emit([low(a,.033),low(b,.033),b,a],"#bc3521",.96);
   }
   emit(top,"#fff1cb",1.05);
   if(i===n-1){
    const at=(u,v)=>[x+u,v,z+.061];
    emit([at(.09,-.09),at(.09,.09),at(-.09,.09),at(-.09,-.09)],"#b52921");
    emit([at(.064,-.055),at(.064,.055),at(.034,.055),at(.034,-.055)],"#fff1c8");
    emit([at(.035,.055),at(.035,.018),at(-.067,-.034),at(-.067,.003)],"#fff1c8");
   }
  }
 }

 // Two disjoint queues. The door centres match the commercial bus mesh.
 // The renderer uses the same pedestrian contacts as the traffic solver.
 function passengers(env,job,record,progress){
  const {g,E}=env,v=E.vehicle(g.index),t=job.target,stop=stopOf(E,t);
  const geo=stop&&E.busStopGeometry(stop);
  const a=geo?.heading??((E.roads[t.road]?.a||0)+(t.dir===-1?Math.PI:0));
  const platform={...(geo?.shelter||at({...t,a},0,2.5)),a};
  const bus={x:g.x,y:g.y,a:g.a},out=[];
  const offset=(platform.y-g.y)*Math.cos(g.a)-(platform.x-g.x)*Math.sin(g.a);
  const dir=offset<0?-1:1;
  const doors=[at(bus,v.length*.365,dir*(v.width/2+.37)),at(bus,-v.length*.005,dir*(v.width/2+.37))];
  const first=record.base;
  record.occupancy=record.departures.length;
  for(const entering of [true,false]){
   const n=count(entering?job.boarding:job.alighting);
   for(let i=0;i<n;i++){
    const row=Math.floor(i/6),col=i%6;
    const along=entering?2.65-.72*col:-2.68-.74*(n-i-1);
    const curb=at(platform,along,-.53+row*1.03);
    const door=doors[entering?0:1];
    const begin=.10+i*.57/Math.max(1,n);
    const end=.91-(n-1-i)*.57/Math.max(1,n);
    const travel=clamp((progress-begin)/(end-begin));
    if(entering&&travel>=1)record.occupancy++;
    if(!entering&&travel>0)record.occupancy=Math.max(0,record.occupancy-1);
    if(entering?travel>=1:travel<=0)continue;
    const weight=entering?travel:1-travel;
    const x=curb.x+(door.x-curb.x)*weight,y=curb.y+(door.y-curb.y)*weight;
    const move=weight>0&&weight<1;
    const facing=entering?Math.atan2(door.y-curb.y,door.x-curb.x):Math.atan2(curb.y-door.y,curb.x-door.x);
    const id="stop-"+first+(entering?"-in-":"-out-")+i;
    const outfitId=entering?id:record.departures[i]||id;
    const p={x,y,id,outfitId,a:move?facing:a+(entering?-1:1)*1.63,
     z:.17*ease((weight-.68)/.32),walking:move,v:move?Math.min(2.1,dist(door,curb)/((end-begin)*(2.2+.5*n))):0,
     role:"adult",backpack:outfitId.endsWith("-1"),phone:!move&&i===2};
    out.push(p);
   }
  }
  record.side=dir;
  return out;
 }
 function people(g,reach){
  const contacts=frames.get(g)?.contacts;
  if(!contacts?.length)return [];
  return contacts.filter(p=>Math.abs(p.x-g.x)<=reach&&Math.abs(p.y-g.y)<=reach);
 }
 function solids(g,reach){
  const frame=frames.get(g);
  if(!frame?.fixtures.length)return [];
  return frame.fixtures.filter(p=>Math.abs(p.x-g.x)<=reach&&Math.abs(p.y-g.y)<=reach);
 }

 // A narrow, physical display attached to a plane. Clip the lettering at
 // grazing angles and behind the near plane, just like the parent panel.
 function panel(env,mid,width,height,title,accent,progress=0){
  const {camera,ctx,polygon}=env;
  const left=at(mid,0,-width/2),right=at(mid,0,width/2);
  const plane=(p,z)=>[p.x,p.y,mid.z+height*z];
  const corners=[plane(left,.5),plane(right,.5),plane(right,-.5),plane(left,-.5)];
  polygon(camera.groundPolygon(corners),"#13262b");
  if(corners.some(v=>camera.viewDepth(...v)<camera.near))return;
  const [a,b,,d]=corners.map(v=>camera.project(...v));
  const dx=b[0]-a[0],dy=b[1]-a[1],ex=d[0]-a[0],ey=d[1]-a[1];
  if(Math.abs(dx*ey-dy*ex)<15||Math.abs(dx)<3)return;
  const flip=dx<0;
  ctx.save();
  ctx.transform((flip?-dx:dx)/160,(flip?-dy:dy)/160,ex/52,ey/52,...(flip?b:a));
  ctx.fillStyle=accent;ctx.fillRect(0,0,160,3);
  if(progress){ctx.fillRect(3,46,154*progress,4);}
  ctx.font="900 36px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(title,80,25,145);
  ctx.restore();
 }
 function vehicle(env){
  const {g,E,pose,camera,polygon,shade,ambient}=env;
  const rec=frames.get(g)?.current;
  if(!rec||g.streetCar||g.accident||g.damage?.severity>.55||!valid(pose))return;
  const v=E.vehicle(g.index),W=v.width,H=v.height,L=v.length;
  const eye=camera.eye,back=(eye.x-pose.x)*Math.cos(pose.a)+(eye.y-pose.y)*Math.sin(pose.a);
  if(rec.kind==="bus"&&v.type==="bus"){
   if(back< -L*.5&&rec.line){
    // Headrests and silhouettes seen through the tinted rear window.
    const load=rec.occupancy??rec.departures.length;
    for(let i=0;i<Math.min(3,load);i++){
     const corner=(u,z)=>{const p=at(pose,-L*.5-.021,[.20,-.20,0][i]*W+u);return [p.x,p.y,H*.51+z];};
     polygon(camera.groundPolygon([corner(-.195,0),corner(-.16,.157),corner(0,.211),corner(.16,.157),corner(.195,0)]),"#202e37");
     polygon(camera.groundPolygon(Array.from({length:9},(_,j)=>corner(.092*Math.sin(j*.698),.229+i*.016+.118*Math.cos(j*.698)))),"#1d2930");
    }
    panel(env,{...at(pose,-L*.5-.025,0),a:pose.a,z:H*.741},W*.41,.39,rec.line,"#ffbf49");
   }
   const side=rec.side||1;
   const view=((eye.y-pose.y)*Math.cos(pose.a)-(eye.x-pose.x)*Math.sin(pose.a))*side;
   if(view<W/2||rec.progress<=0||rec.progress>=1)return;
   const open=ease(rec.progress/.11)*ease((1-rec.progress)/.09);
   for(const center of [L*.365,-L*.005]){
    function sheet(a,b,lo,hi,color){
     const pt=(x,z)=>{const p=at(pose,center+x,side*W*(.505-Math.max(0,z/H-.52)*.465*.11));return [p.x,p.y,z];};
     polygon(camera.groundPolygon([pt(a,lo),pt(b,lo),pt(b,hi),pt(a,hi)]),color);
    }
    sheet(-.4,.4,.37,.82*H,"#162427");
    for(let i=0;i<3;i++)sheet(-.36,.36,.4+.13*i,.44+.13*i,"#edb955");
    for(const s of [-1,1]){
     const edge=.36*open*s;
     sheet(.4*s,edge,.4,.808*H,shade("#426976",ambient));
     sheet(.37*s,edge+.02*s,.48*H,.79*H,"#203740");
     sheet(edge,edge+.034*s,.45,.80*H,"#e4ae49");
    }
   }
  }else if(rec.kind==="pizza"&&v.type==="motorcar"&&!v.trailer&&!v.model){
   // A removable illuminated roof magnet on the standard delivery car.
   const corner=(u,l,h)=>{const p=at(pose,u,l);return [p.x,p.y,h];};
   const z=H*.99;
   for(const sign of [-1,1]){
    polygon(camera.groundPolygon([corner(-.22,.39*sign,z-.12),corner(.19,.39*sign,z-.12),corner(.10,.39*sign,z+.24),corner(-.13,.39*sign,z+.24)]),"#b13223");
   }
   polygon(camera.groundPolygon([corner(-.13,-.39,z+.24),corner(-.13,.39,z+.24),corner(.1,.39,z+.24),corner(.1,-.39,z+.24)]),"#ffa24b");
   panel(env,{...at(pose,back<0?-.19:.15,0),a:pose.a,z:z+.075},.79,.315,"PIEC 7","#ffcd73");
  }
 }

 // The cache is a small lockbox with brass hardware. Its glint is depth
 // sorted with the box, never drawn on top of a foreground car or wall.
 function cacheBox(env,item){
  const {ctx,camera,shade,ambient,polygon,visualT,reduce,E}=env;
  const p={...item,a:(E.roads[item.road]?.a||0)+.17},scale=camera.scaleAt(p.x,p.y);
  const vertex=(u,v,z)=>{const q=at(p,u,v);return [q.x,q.y,z];};
  const face=(points,col,k=1)=>polygon(camera.groundPolygon(points),shade(col,k*ambient));
  const color=["#38514f","#834334","#35495c"][Math.abs(Number(item.id)||0)%3]||"#38514f";
  const rect=(u,v,z)=>[vertex(-u,-v,z),vertex(u,-v,z),vertex(u,v,z),vertex(-u,v,z)];
  polygon(camera.groundPolygon(rect(.37,.236,.016)),"rgba(19,21,20,.30)");
  const box=(u,v,z,h,col)=>{
   const foot=rect(u,v,z),lid=rect(u,v,z+h);
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face([foot[i],foot[j],lid[j],lid[i]],col,i%2?.64:.82);
   }
   face(lid,col,1.14);
  };
  box(.298,.184,.02,.239,color);
  box(.307,.194,.252,.023,"#e9af52");
  box(.306,.193,.276,.058,color);
  if(scale>10){
   for(const sign of [-1,1]){
    const l=sign*.198;
    face([vertex(l-.023,-.193,.336),vertex(l+.023,-.193,.336),vertex(l+.023,.193,.336),vertex(l-.023,.193,.336)],"#f3bd65");
    for(const v of [-.196,.196])face([vertex(l-.024,v,.19),vertex(l+.024,v,.19),vertex(l+.024,v,.33),vertex(l-.024,v,.33)],"#db9940");
    const v=sign*.093;
    face([vertex(-.092,v,.332),vertex(-.092,v,.396),vertex(.092,v,.396),vertex(.092,v,.332)],"#252825");
   }
   face(rect(.092,.093,.396),"#654935");
  }
  const mark=vertex(.194,.12,.35);
  if(camera.viewDepth(...mark)<=camera.near)return;
  const [x,y]=camera.project(...mark);
  const flash=reduce?.53:Math.max(0,Math.sin((visualT%11)*1.78+(Number(item.id)||0)))**6;
  const r=Math.min(12,Math.max(2,scale*.115))*(.7+flash);
  ctx.save();
  ctx.globalAlpha*=.52+flash*.47;
  ctx.fillStyle="#ffe997";ctx.beginPath();ctx.arc(x,y,r*.56,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#fffbe4";ctx.beginPath();
  for(let i=0;i<8;i++){const h=i*Math.PI*.25,k=i%2?.25:1.44;ctx.lineTo(x+r*k*Math.sin(h),y+r*k*Math.cos(h));}
  ctx.fill();ctx.restore();
 }
 // A chapter can ask for an object instead of another person. Keep the
 // numbered locker and the radio tied to the same curb point as the action.
 function evidence(env,p,locker){
  const {camera,polygon,shade,ambient}=env;
  const vertex=(u,v,z)=>{const q=at(p,u,v);return [q.x,q.y,z];};
  const plane=(corners,color,k=1)=>polygon(camera.groundPolygon(corners),shade(color,ambient*k));
  const h=locker?1.64:1.09,w=.405;
  const front=(l,r,b,t,c)=>plane([vertex(.26,l,b),vertex(.26,r,b),vertex(.26,r,t),vertex(.26,l,t)],c);
  const eye=(camera.eye.y-p.y)*Math.cos(p.a)-(camera.eye.x-p.x)*Math.sin(p.a);
  const side=eye>0?w:-w;
  plane([vertex(-.24,side,0),vertex(.26,side,0),vertex(.26,side,h),vertex(-.24,side,h)],"#4c6168");
  const forward=(camera.eye.x-p.x)*Math.cos(p.a)+(camera.eye.y-p.y)*Math.sin(p.a);
  if(forward>0){
   front(-w,w,0,h,"#324049");
   front(-.377,.377,.09,h-.03,"#54747b");
   if(locker){
    front(-.365,.365,.55,.575,"#263c43");
    for(let i=0;i<4;i++)front(-.26,.26,.965+i*.045,.99+i*.045,"#213640");
    front(.205,.303,.69,.855,"#24353d");front(.23,.275,.74,.8,"#eeab42");
    panel(env,{...at(p,.26,0),a:p.a,z:1.37},.45,.208,"317","#ffda92");
   }else{
    front(-.36,.36,.21,.64,"#19333d");
    for(let i=0;i<7;i++)front(-.31,.31,.25+i*.053,.27+i*.053,"#41525b");
    panel(env,{...at(p,.26,0),a:p.a,z:.846},.53,.195,"RADIO","#bce6cb");
   }
  }else plane([vertex(-.24,-w,0),vertex(-.24,w,0),vertex(-.24,w,h),vertex(-.24,-w,h)],"#334850");
  plane([vertex(-.24,-w,h),vertex(.26,-w,h),vertex(.26,w,h),vertex(-.24,w,h)],"#91a4a5");
  if(!locker)plane([vertex(0,-.29,h),vertex(0,-.27,h),vertex(0,-.18,1.96),vertex(0,-.19,1.96)],"#434f52");
 }
 function marker(env,p,record){
  const {ctx,camera,polygon}=env,bus=record.kind==="bus",pizza=record.kind==="pizza";
  const color=bus?"#76e0ce":pizza?"#ffb05b":"#ffdc75";
  if(bus){
   // The two-sided route box sits on the leading fascia of the glazed shelter.
   const a=p.a;
   const pt=(u,v,z)=>{const q=at(p,u,v);return [q.x,q.y,z];};
   polygon(camera.groundPolygon([pt(0,-.84,2.46),pt(.14,-.84,2.46),pt(.14,-.84,3.06),pt(0,-.84,3.06)]),"#314749");
   polygon(camera.groundPolygon([pt(0,-.84,3.06),pt(.14,-.84,3.06),pt(.14,.84,3.06),pt(0,.84,3.06)]),"#799898");
   const toward=(camera.eye.x-p.x)*Math.cos(a)+(camera.eye.y-p.y)*Math.sin(a);
   panel(env,{...at(p,toward>0?.14:0,0),a,z:2.76},1.68,.60,record.line||"BUS",color,record.progress);
  }
  // A small enamel pin above the contact, with an elapsed-time arc.
  const z=bus?3.55:2.42;
  if(camera.viewDepth(p.x,p.y,z)<camera.near)return;
  const [x,y]=camera.project(p.x,p.y,z),r=Math.max(6,Math.min(16,camera.scaleAt(p.x,p.y)*.355));
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);
  ctx.fillStyle="#10252a";ctx.strokeStyle=color;ctx.lineWidth=.115;
  ctx.beginPath();ctx.moveTo(-.45,.76);ctx.lineTo(0,1.42);ctx.lineTo(.45,.76);ctx.fill();
  ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=color;ctx.lineWidth=.105;ctx.lineJoin="round";
  if(bus){
   ctx.fillRect(-.53,-.58,1.06,1.03);ctx.fillRect(-.42,.39,.2,.22);ctx.fillRect(.22,.39,.2,.22);
   ctx.fillStyle="#10252a";ctx.fillRect(-.42,-.39,.84,.41);
   ctx.fillRect(-.42,.16,.19,.13);ctx.fillRect(.23,.16,.19,.13);
  }else if(pizza){
   ctx.beginPath();ctx.moveTo(0,.68);ctx.lineTo(-.62,-.4);ctx.quadraticCurveTo(0,-.79,.62,-.4);ctx.closePath();ctx.fill();
   ctx.fillStyle="#a03923";for(const [u,v] of [[-.21,-.21],[.16,-.16],[0,.18]]){ctx.beginPath();ctx.arc(u,v,.096,0,Math.PI*2);ctx.fill();}
  }else if(record.locker){
   ctx.fillRect(-.49,-.13,.98,.73);ctx.beginPath();ctx.arc(0,-.13,.34,Math.PI,2*Math.PI);ctx.stroke();
   ctx.fillStyle="#10252a";ctx.fillRect(-.064,.014,.128,.4);
  }else if(record.radio){
   for(const side of [-1,1])for(let i=1;i<=2;i++){
    const a=side===1?0:Math.PI;
    ctx.beginPath();ctx.arc(0,-.1,i*.33,a-.83,a+.83);ctx.stroke();
   }
   ctx.fillRect(-.068,-.17,.136,.84);
  }else{
   ctx.strokeRect(-.59,-.38,1.18,.76);ctx.beginPath();ctx.moveTo(-.58,-.37);ctx.lineTo(0,.04);ctx.lineTo(.58,-.37);ctx.stroke();
  }
  if(record.progress>0){
   ctx.strokeStyle="#fffbe8";ctx.lineWidth=.15;
   ctx.beginPath();ctx.arc(0,0,1.205,-Math.PI/2,Math.PI*(2*record.progress-.5));ctx.stroke();
  }
  ctx.restore();
 }
 function draw(env,job,caches){
  const {E,g,pose,queueObject,visibleVolume,pedestrian}=env;
  if(!E||!g||!valid(pose))return;
  if(Array.isArray(caches))for(const c of caches){
   if(!valid(c)||dist(c,pose)>36||!visibleVolume(c.x,c.y,.45,.45,0,.65))continue;
   queueObject(c.x,c.y,()=>cacheBox(env,c),36);
  }
  const t=job?.target,active=valid(t)&&["bus","pizza","story"].includes(job.kind);
  let frame=frames.get(g);
  if(!frame&&!active)return;
  if(!frame){frame={current:null,retired:[],contacts:[],aboard:[],fixtures:[]};frames.set(g,frame);}
  const base=active?[job.kind,job.id,t.road,t.u,t.x,t.y].join("/"):"";
  const prev=frame.current;
  if(prev&&prev.base!==base){
   // Continue to show customers and disembarked passengers after the GPS
   // advances. Never teleport them away while the old stop is still in shot.
   const done=active&&job.kind===prev.kind||g.career?.history?.some(row=>row.type==="job"&&row.id===prev.instance);
   if(prev.kind==="bus"&&done){
    frame.aboard.splice(0,count(prev.job.alighting));
    for(let i=0;i<count(prev.job.boarding);i++)frame.aboard.push("stop-"+prev.base+"-in-"+i);
    prev.people=passengers(env,prev.job,prev,1);
   }else if((prev.kind==="pizza"||prev.job.chapter===0)&&done&&prev.people.length){
    const person=prev.people[0];
    delete person.left;delete person.right;delete person.streetBoxes;
    if(!prev.pickup&&prev.job.action!=="horn")carry(person,1);
   }
   if(prev.people.length||prev.fixture)frame.retired.push(prev);
   frame.current=null;
  }
  frame.retired=frame.retired.filter(rec=>dist(rec.job.target,pose)<174&&rec.base!==base).slice(-4);
  frame.contacts=frame.retired.flatMap(rec=>rec.people);
  frame.fixtures.length=0;
  function showFixture(rec){
   const p=rec.fixture;
   frame.fixtures.push(p);
   if(visibleVolume(p.x,p.y,1,1,0,2))queueObject(p.x,p.y,()=>evidence(env,p,rec.locker),138);
  }
  for(const rec of frame.retired)if(rec.fixture)showFixture(rec);
  if(active){
   if(!frame.current)frame.current={base,kind:job.kind,line:lineOf(job),departures:frame.aboard.slice(),people:[],instance:g.career?.active?.instance};
   const rec=frame.current,progress=Number.isFinite(job.progress)?clamp(job.progress):0;
   rec.progress=progress;rec.job=job;rec.pickup=!!(job.pickup||t.food);
   if((job.kind==="pizza"&&!rec.pickup||job.chapter===0&&job.action==="walk")&&progress<.78&&dist(pose,t)<30)carry(env.walker,1);
   if(dist(pose,t)<174){
    const p=point(E,t),bus=job.kind==="bus";
    let pin=p;
    if(bus){
     const stop=stopOf(E,t);
     const geo=stop&&E.busStopGeometry(stop);
     if(geo)pin={...geo.local(-3.19,.31),a:geo.heading};
     rec.people=passengers(env,job,rec,progress);
    }else if(job.action==="code"||job.chapter===2&&job.step===0||job.action==="listen"){
     rec.locker=job.action!=="listen";rec.radio=!rec.locker;rec.people=[];
     rec.fixture??={...p,id:"evidence-"+base,object:rec.locker?"szafka":"nadajnik",length:.5,width:.81,height:rec.locker?1.64:1.09,v:0,occluderKind:"fixture"};
     showFixture(rec);
    }else{
     const person={...p,id:"client-"+base,role:"adult",walking:false,v:0};
     if(env.walker&&dist(p,pose)<7)person.a=Math.atan2(pose.y-p.y,pose.x-p.x);
     if(job.kind==="pizza"||job.chapter===0&&rec.pickup){
      if(rec.pickup){person.role="service";person.color="#bd3924";person.outfitId="Piec-7-Lena";person.sex="female";}
      if(rec.pickup?progress<.78:progress>=.78)carry(person,rec.pickup&&job.kind==="pizza"?3:1);
      if(rec.pickup&&progress>=.78)carry(env.walker,3);
     }else{
      if(job.chapter===0&&job.step===2){person.outfitId="Iga";person.sex="female";}
      if(job.chapter===5&&job.step===0){person.outfitId="Bartek";person.sex="male";}
      if(job.chapter===5&&job.step===2)person.sex="female";
      person.phone=true;
     }
     rec.people=[person];
    }
    frame.contacts.push(...rec.people);
    if(visibleVolume(pin.x,pin.y,1,1,0,4.5))queueObject(pin.x,pin.y,()=>marker(env,pin,rec),154);
   }
  }else frame.aboard.length=0;
  for(const p of frame.contacts)pedestrian(p,p.color);
  if(!active&&!frame.retired.length)frames.delete(g);
 }
 root.DrivingStreetVisuals={point,people,solids,draw,vehicle,tray};
})(globalThis);
