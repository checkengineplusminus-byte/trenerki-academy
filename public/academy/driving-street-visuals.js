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
 function tray(person,emit,scale=60){
  if(person.neighbourGift)return keepsake(person.neighbourGift,emit,scale);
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

 // All coordinates are metres relative to the point between the palms.
 // Keep props on the citizen mesh so fingers, coats and vehicle windows
 // occlude them in the same depth pass. No separate sidewalk obstacles.
 function keepsake({theme,x,z,time,seed,kids},emit,scale){
  if(scale<4)return;
  const fine=scale>=24,N=fine?10:6;
  const pt=(u,v,h)=>[x+u,v,z+h];
  const ring=(u,v,h,w,d,n=N,front=false)=>Array.from({length:n},(_,i)=>{
   const a=i*2*Math.PI/n,b=w*Math.cos(a),c=d*Math.sin(a);
   return front?pt(u,v+b,h+c):pt(u+b,v+c,h);
  });
  function join(lo,hi,color){
   for(let i=0;i<lo.length;i++){
    const j=(i+1)%lo.length;
    emit([lo[i],lo[j],hi[j],hi[i]],color,.84+.19*Math.cos(2*Math.PI*i/lo.length+.45));
   }
  }
  function solid(lo,hi,color){
   emit(lo,color,.68);join(lo,hi,color);emit(hi,color,1.09);
  }
  function box(u,v,h,l,w,d,color){
   const layer=a=>[pt(u-l/2,v-w/2,a),pt(u+l/2,v-w/2,a),pt(u+l/2,v+w/2,a),pt(u-l/2,v+w/2,a)];
   solid(layer(h),layer(h+d),color);
  }
  function bead(u,v,h,l,w,d,color,n=6){
   const layer=(a,k)=>ring(u,v,h+a*d,k*l,k*w,n);
   const mid=layer(0,1),lo=layer(-.84,.56),hi=layer(.84,.56);
   emit(lo,color,.66);join(lo,mid,color);join(mid,hi,color);emit(hi,color,1.1);
  }
  const spot=(u,v,h,w,d,color)=>emit(ring(u,v,h,w,d,8,true),color);
  const dark="#242c35",milk="#fff1cf",red="#d13546",gold="#ffc145";
  const sway=Math.sin(time*2.8);
  if(theme==="dog"||theme==="kitten"){
   const cat=theme==="kitten",fur=cat?"#e68837":"#ad6434",patch=cat?"#ad5120":"#633720";
   // A little animal peeking out of a padded carrier. The head follows
   // the same beat as its ears and nose, independently of the basket.
   solid(ring(0,0,.004,.13,.163),ring(0,0,.144,.147,.197),"#348986");
   solid(ring(0,0,.14,.151,.203),ring(0,0,.16,.151,.203),gold);
   const y=.026*sway,h=.238+.008*Math.sin(time*4.1);
   bead(.021,y,h,.105,.118,.109,fur,N);
   for(const s of [-1,1]){
    const v=y+s*.084;
    if(cat){
     const tip=pt(.044,v+s*.029,h+.136);
     emit([pt(.069,v-s*.055,h+.065),pt(.058,v+s*.03,h+.018),tip],fur);
     emit([pt(-.064,v,h+.026),pt(.058,v+s*.03,h+.018),tip],patch);
     emit([pt(.073,v-s*.029,h+.065),pt(.067,v+s*.018,h+.044),pt(.058,v+s*.021,h+.109)],"#faab86");
    }else bead(.026,v+s*.029,h+.008,.06,.046,.105,s<0?dark:fur);
    bead(.139,s*.074,.159,.033,.039,.04,milk);
    if(fine){
     spot(.126,y+s*.049,h+.013,.014,.019,dark);
     spot(.127,y+s*.048,h+.02,.005,.005,milk);
    }
   }
   bead(.123,y,h-.028,.047,.059,.04,milk);
   spot(.172,y,h-.015,.018,.013,cat?"#af4f4c":dark);
   if(!cat){
    // Biszkopt's left ear and silver sail are the two clues on the call.
    emit([pt(.159,-.04,.07),pt(.159,.04,.07),pt(.159,0,.133)],"#d1e9f4");
    box(.158,0,.049,.01,.085,.015,"#d1e9f4");
   }
  }else if(theme==="sail"){
   // The dog stays with Iga. Its owner has the matching sail key ring.
   const ringAt=r=>ring(.006,0,.199,r,r,12,true);
   join(ringAt(.043),ringAt(.052),"#b7cbd7");
   box(.004,0,.04,.021,.012,.119,"#cadbe2");
   emit([pt(.01,-.008,.062),pt(.01,-.084,.062),pt(.01,-.008,.145)],milk);
   emit([pt(.01,.008,.062),pt(.01,.084,.062),pt(.01,.008,.13)],"#73a4c7");
   box(0,0,.025,.035,.181,.024,"#99b5ca");
  }else if(theme==="cake"){
   // The customer can recognise the flavour and fruit from the bakery.
   const icing=[milk,"#f998b0","#86503c"][seed%3],topping=["#85a851","#4a458d",red][(seed+Math.floor(seed/3)+1)%3];
   const layer=(radius,h,d,c)=>solid(ring(0,0,h,radius,radius),ring(0,0,h+d,radius,radius),c);
   layer(.193,0,.014,"#7bced4");layer(.159,.014,.121,"#efb962");
   layer(.16,.058,.018,red);layer(.163,.115,.036,icing);
   if(fine)for(let i=0;i<7;i++)bead(.117*Math.cos(i*.898),.117*Math.sin(i*.898),.158,.023,.023,.026,topping,5);
   for(const i of [-1,0,1])box(0,i*.05,.15,.015,.015,.073,i?gold:"#47a9bb");
  }else if(theme==="bike"){
   // Detached wheel, including hollow rim, crossed spokes and a reflector.
   const n=fine?20:12,rim=(u,r)=>ring(u,0,.058,r,r,n,true);
   const a=rim(-.022,.258),b=rim(.022,.258),c=rim(-.022,.222),d=rim(.022,.222);
   join(a,b,dark);join(a,c,dark);join(b,d,dark);join(c,d,"#8f9898");
   join(d,rim(.023,.21),"#dbd6b9");join(c,rim(-.023,.21),"#dbd6b9");
   for(let i=0;i<n;i+=2){
    const j=(i+1)%n,k=(i+2)%n;
    emit([c[i],d[i],pt(.009,.02,.058),pt(-.009,.02,.058)],"#8a9096");
    emit([c[j],d[j],pt(.009,-.02,.058),pt(-.009,-.02,.058)],"#a5b1b6");
    if(i===0)emit([c[i],c[j],c[k]],gold);
   }
   solid(rim(-.046,.03),rim(.046,.03),"#929f9e");
   spot(.047,0,.058,.015,.015,dark);
  }else if(theme==="picnic"){
   box(0,0,0,.255,.373,.163,"#b06e38");
   for(let i=0;i<4;i++)box(0,0,.015+i*.043,.26,.381,.013,"#e2a258");
   box(0,0,.147,.273,.395,.047,milk);
   for(let i=-3;i<=3;i+=2)box(0,i*.05,.146,.275,.049,.049,red);
   const outer=ring(0,0,.173,.182,.176,16,true),inner=ring(0,0,.173,.165,.158,16,true);
   for(let i=0;i<8;i++)emit([outer[i],outer[i+1],inner[i+1],inner[i]],"#b37a40");
   for(const sign of [-1,1]){
    const jar=(h,r)=>ring(0,sign*.086,h,r,r);
    solid(jar(.194,.059),jar(.275,.059),"#9d3650");
    solid(jar(.275,.059),jar(.291,.05),"#cdf1d6");
    solid(jar(.291,.053),jar(.305,.053),gold);
    box(.056,sign*.086,.215,.009,.06,.032,milk);
   }
  }else if(theme==="music"){
   // Small accordion with concertina folds, pearl bass buttons and ivory keys.
   const spread=.018*sway;
   box(0,0,0,.171,.264+2*spread,.237,dark);
   for(const s of [-1,1])box(0,s*(.168+spread),0,.196,.1,.239,red);
   for(let i=-3;i<=3;i++)box(0,i*(.032+spread*.25),.005,.181,.01,.237,"#c7a163");
   for(let i=0;i<10;i++){
    const h=.013+i*.021;
    box(.1,.17+spread,h,.011,.071,.018,milk);
    if(i%3)box(.111,.15+spread,h+.013,.012,.039,.011,dark);
    if(fine)spot(.1,-.18-spread+i%2*.021,h,.009,.009,milk);
   }
  }else if(theme==="flowers"){
   solid(ring(0,0,-.048,.048,.055),ring(0,0,.226,.121,.17),"#f0ca92");
   solid(ring(0,0,.059,.081,.102),ring(0,0,.085,.09,.11),red);
   const first=seed%3,second=(first+1+Math.floor(seed/3)%2)%3;
   const n=(kids?2:4)+seed%2;
   for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n+Math.PI/2,u=.078*Math.cos(a),v=.104*Math.sin(a),h=.247+.028*(i%2);
    const species=i%2?second:first;
    const tip=pt(1.8*u,1.7*v,h+.058);
    emit([pt(.8*u,v-.046,h-.08),pt(.8*u,v+.046,h-.08),tip],"#4e9864");
    bead(u,v,h,.06,.062,.071,["#f17e9a",milk,"#ff6748"][species]);
    if(fine&&species)emit(ring(u,v,h+.061,.026,.026,6),species===1?gold:dark);
   }
  }else if(theme==="library"){
   for(let i=0;i<3;i++){
    const color=["#246668","#b33747","#30669f"][i],h=i*.068,v=.026*(i%2);
    box(0,v,h,.238,.343,.067,color);
    box(.007,v,h+.009,.232,.327,.047,milk);
    if(fine){
     box(0,v-.173,h+.017,.15,.004,.024,gold);
     box(.13,v-.066,h+.025,.046,.024,.005,red);
    }
   }
   box(0,.01,.205,.146,.226,.004,gold);
   box(0,.01,.21,.127,.207,.004,"#30669f");
  }else if(theme==="star"){
   // Refractor with a brass drawtube, objective lens and night-sky motif.
   const section=(v,r)=>Array.from({length:N},(_,i)=>{
    const a=i*2*Math.PI/N;
    return pt(r*Math.cos(a),v,.089+v*.135+r*Math.sin(a));
   });
   const tube=(a,b,r,c)=>solid(section(a,r),section(b,r),c);
   tube(-.256,-.174,.034,gold);tube(-.286,-.235,.047,dark);tube(-.18,.238,.087,"#244780");
   for(const v of [-.183,.159,.212])tube(v,v+.026,.093,gold);
   tube(.237,.246,.076,"#4fa1c5");
   const star=Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5,r=i%2?.021:.049;
    return pt(.09,r*Math.sin(a),.09+r*Math.cos(a));
   });
   for(let i=0;i<10;i++)emit([pt(.093,0,.09),star[i],star[(i+1)%10]],milk);
  }else if(theme==="festival"){
   // Decorated lanterns on a short stand with a string of pennants.
   box(0,0,0,.164,.43,.05,"#286761");
   for(const s of [-1,1])box(0,s*.192,.05,.024,.017,.302,"#aa713a");
   box(0,0,.334,.032,.433,.019,gold);
   for(let i=-1;i<=1;i++){
    const v=i*.126,c=[red,gold,"#3bc3ae"][i+1],u=(i+1)*.006;
    box(0,v,.233,.007,.009,.11,dark);
    bead(u,v,.191,.057,.061,.095,c);
    for(const h of [.099,.265])box(u,v,h,.064,.062,.016,gold);
    emit([pt(.017,v-.055,.341),pt(.017,v+.055,.341),pt(.021+.01*sway,v,.277)],c);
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
 function heart(ctx){
  ctx.fillStyle="#ff8e91";ctx.beginPath();ctx.moveTo(0,.6);
  ctx.quadraticCurveTo(-.63,.132,-.63,-.202);ctx.quadraticCurveTo(-.58,-.74,0,-.332);
  ctx.quadraticCurveTo(.58,-.74,.63,-.202);ctx.quadraticCurveTo(.63,.132,0,.6);ctx.fill();
 }
 function marker(env,p,record){
  const {ctx,camera,polygon}=env,bus=record.kind==="bus",pizza=record.kind==="pizza",help=record.kind==="help";
  const color=bus?"#76e0ce":pizza?"#ffb05b":help?"#a1f7d5":"#ffdc75";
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
  if(help){
   heart(ctx);
  }else if(bus){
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
  if(help&&record.job.person&&dist(p,env.pose)<29){
   const name=String(record.job.person).slice(0,22);
   const h=Math.max(env.g.kidsMode?16:13,Math.min(20,(camera.width||960)/61));
   const w=Math.min(name.length*.66+1.1,10)*h;
   ctx.save();ctx.translate(x,y-r*1.36-h*.84);
   ctx.fillStyle="#10252a";ctx.beginPath();
   ctx.arc(w/2-.77*h,0,.77*h,-Math.PI/2,Math.PI/2);
   ctx.arc(.77*h-w/2,0,.77*h,Math.PI/2,Math.PI*1.5);ctx.fill();
   ctx.fillStyle=color;ctx.font="750 "+h+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
   ctx.fillText(name,0,0,w-.5*h);ctx.restore();
  }
 }
 function holdGift(person,job,time,reach,kids){
  if(!person||person.flashlight||person.falling||person.streetBoxes)return;
  const theme=job.theme==="dog"&&job.final?"sail":
   job.theme==="festival"&&job.person==="Tomek"?"music":job.theme==="festival"&&job.person==="Ewa"?"library":job.theme;
  const wheel=theme==="bike",flowers=theme==="flowers";
  const width=wheel?.243:flowers?.058:theme==="sail"?.064:theme==="music"?.17+.018*Math.sin(time*2.8):.134;
  const x=.311+.068*reach,z=1.074+.058*reach+.009*Math.sin(time*2);
  const h=z+(wheel?.006:flowers?.058:theme==="music"?.09:-.014);
  person.left=[x,-width,h];person.right=[x,width,h];
  person.neighbourGift={theme,x,z,time,kids,seed:Math.abs(Math.trunc(job.seed||0))};
 }
 function neighbour(env,rec,retired=false){
  const {E,pose,walker,visualT=0,reduce}=env,{job,base}=rec;
  const p=point(E,job.target),distance=dist(p,pose);
  const name=String(job.person||job.theme||"Sąsiad"),seed=name.charCodeAt(0)+name.length;
  const time=reduce?0:visualT+seed;
  const elapsed=retired?Math.max(0,visualT-rec.departedAt):0;
  const facing=distance<12?Math.atan2(pose.y-p.y,pose.x-p.x):p.a;
  const role=name==="Stefan"?"elder":name==="Pola"||name==="Leon"?"teen":"adult";
  const person={...p,id:"neighbour-"+base,outfitId:"neighbour-"+name,anonymous:true,role,sex:job.sex,
   a:facing,walking:false,v:0,color:["#298e83","#b64443","#cd8041","#545b97","#a94465"][seed%5]};
  const completed=retired||rec.progress>=.8;
  const approach=walker?ease((3.8-distance)/2.3):0;
  const thank=retired?Math.sin(Math.PI*clamp(elapsed/1.75)):0;
  const reach=reduce?0:retired?thank:approach;
  const pickup=job.gift==="pickup",deliver=job.gift==="deliver";
  const holding=job.gift==="show"||pickup&&!completed||deliver&&completed;
  if(holding)holdGift(person,job,time,reach,env.g.kidsMode);
  else{
   // Greet the driver, offer both hands at the kerb, then wave goodbye.
   const beat=retired?Math.max(0,1-elapsed/2):(.5+.5*Math.sin(time*1.34));
   const wave=reduce?.45:ease(beat*1.5);
   const take=retired?0:approach;
   person.right=[.12+.22*take,.28+wave*(.112+.087*Math.sin(time*8))*(1-take),
    1.01+.68*wave*(1-take)+.072*take];
   if(take>0)person.left=[.12+.22*take,-.25+.11*take,.95+.129*take];
  }
  if(!retired&&distance<31&&!holding&&(pickup||deliver))holdGift(walker,job,time,reach,env.g.kidsMode);
  // Walking back to the car after a pickup is part of the handoff too.
  if(retired&&pickup&&walker&&distance<31&&env.g.career?.active?.instance===rec.instance)
   holdGift(walker,job,time,0,env.g.kidsMode);
  if(retired&&elapsed<1.75&&distance<22&&env.visibleVolume(p.x,p.y,.6,.6,0,3)){
   const {camera,ctx}=env;
   env.queueObject(p.x,p.y,()=>{
    const h=2.18+(reduce?0:.55*elapsed/1.75);
    if(camera.viewDepth(p.x,p.y,h)<camera.near)return;
    const [x,y]=camera.project(p.x,p.y,h),r=reduce?15:10+9*thank;
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);ctx.globalAlpha*=1-ease((elapsed-1.2)/.55);heart(ctx);ctx.restore();
   },24);
  }
  rec.people=[person];
 }
 function draw(env,job,caches){
  const {E,g,pose,queueObject,visibleVolume,pedestrian}=env;
  if(!E||!g||!valid(pose))return;
  if(env.walker?.neighbourGift){
   delete env.walker.neighbourGift;delete env.walker.left;delete env.walker.right;
  }
  if(Array.isArray(caches))for(const c of caches){
   if(!valid(c)||dist(c,pose)>36||!visibleVolume(c.x,c.y,.45,.45,0,.65))continue;
   queueObject(c.x,c.y,()=>cacheBox(env,c),36);
  }
  const t=job?.target,active=valid(t)&&(["bus","pizza","story"].includes(job.kind)||job.kind==="help"&&job.action!=="phone");
  let frame=frames.get(g);
  if(!frame&&!active)return;
  if(!frame){frame={current:null,retired:[],contacts:[],aboard:[],fixtures:[]};frames.set(g,frame);}
  const base=active?[job.kind,job.id,t.road,t.u,t.x,t.y].join("/")+(job.kind==="help"?"/"+job.step:""):"";
  const prev=frame.current;
  if(prev&&prev.base!==base){
   // Continue to show customers and disembarked passengers after the GPS
   // advances. Never teleport them away while the old stop is still in shot.
   const continued=active&&job.kind===prev.kind&&(job.kind!=="help"||prev.instance===g.career?.active?.instance);
   const done=continued||g.career?.history?.some(row=>row.type==="job"&&row.id===prev.instance);
   if(prev.kind==="help"){
    if(done)prev.departedAt=env.visualT||0;
    else prev.people=[];
   }else if(prev.kind==="bus"&&done){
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
  if(active&&job.kind==="help"){
   // Back-to-back actions can share a corner. Keep only one physical actor.
   frame.retired=frame.retired.filter(rec=>rec.kind!=="help"||dist(point(E,t),point(E,rec.job.target))>1);
  }
  for(const rec of frame.retired)if(rec.kind==="help")neighbour(env,rec,true);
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
   if((job.kind==="pizza"&&!rec.pickup||job.kind==="story"&&job.chapter===0&&job.action==="walk")&&progress<.78&&dist(pose,t)<30)carry(env.walker,1);
   if(dist(pose,t)<174){
    const p=point(E,t),bus=job.kind==="bus";
    let pin=p;
    if(bus){
     const stop=stopOf(E,t);
     const geo=stop&&E.busStopGeometry(stop);
     if(geo)pin={...geo.local(-3.19,.31),a:geo.heading};
     rec.people=passengers(env,job,rec,progress);
    }else if(job.kind==="help"){
     neighbour(env,rec);
    }else if(job.action==="code"||job.chapter===2&&job.step===0||job.action==="listen"){
     rec.locker=job.action!=="listen";rec.radio=!rec.locker;rec.people=[];
     rec.fixture??={...p,id:"evidence-"+base,object:rec.locker?"szafka":"nadajnik",length:.5,width:.81,height:rec.locker?1.64:1.09,v:0,occluderKind:"fixture"};
     showFixture(rec);
    }else{
     const person={...p,id:"client-"+base,role:"adult",walking:false,v:0};
     if(env.walker&&dist(p,pose)<7)person.a=Math.atan2(pose.y-p.y,pose.x-p.x);
     if(job.kind==="pizza"||job.chapter===0&&rec.pickup){
      if(job.person&&!rec.pickup){
       person.outfitId="neighbour-"+job.person;person.anonymous=true;
       person.sex=["Julian","Leon","Tomek","Olek","Adam","Kuba"].includes(job.person)?"male":"female";
       if(job.person==="Pola"||job.person==="Leon")person.role="teen";
      }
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
