import assert from "node:assert/strict";
import world from "../public/academy/driving-world-engine.js";
import "../public/academy/driving-residents.js";
import "../public/academy/driving-roadside-visuals.js";
const E=world({population:false}),V=globalThis.DrivingRoadsideVisuals;
const labels=[],keys=[],doors=[];
let faces=0,boards=0;
const noop=()=>{},brush={fillText:t=>labels.push(t),save:noop,restore:noop,scale:noop,translate:noop,
 beginPath:noop,moveTo:noop,lineTo:noop,quadraticCurveTo:noop,bezierCurveTo:noop,closePath:noop,
 stroke:noop,arc:noop,ellipse:noop,fill:noop,strokeRect:noop,fillRect:noop,rotate:noop};
function view(s,p,a,kind,g={},back=false){
 labels.length=keys.length=doors.length=0;
 const pose={...E.orientedPoint(p.x,p.y,a,back?14:-14),a};
 const camera={...pose,eye:{...pose,z:4.1},scaleAt:()=>42,radius:130,groundPolygon:points=>points};
 const frame=V.frame({E,pose,camera,g,ambient:.94,shade:c=>c,visibleVolume:()=>true,
  queueObject:(x,y,fn)=>{assert.ok(Number.isFinite(x+y));fn();},
  polygon:(points,color)=>{
   assert.ok(points.length>=3&&points.every(v=>v.length===3&&v.every(Number.isFinite)));
   if(color==="#b7c9be")doors.push(points[0][1]);
   faces++;
  },
  art:(point,w,h,paint,key)=>{
   assert.ok(w>0&&h>0&&[point(0,0),point(1,1)].every(v=>v.every(Number.isFinite)));
   if(key.startsWith("roadside:sign:")){
    const [x,y]=point(0,0),[u,v]=point(1,0);
    assert.ok((v-y)*Math.cos(a)-(u-x)*Math.sin(a)>0,"sign must read left to right from the travel lane");
   }
   keys.push(key);paint(brush);
  }
 });
 frame.items=frame.items.filter(o=>o.s===s&&o.type===kind&&o.p===p);
 assert.equal(frame.items.length,1);
 V.ground(frame);V.markings(frame);V.draw(frame);
}
assert.equal(E.roadsideSites.length,310);
for(const s of E.roadsideSites){
 const before=faces;
 view(s,s.lot,s.lot.a-Math.PI/2,"lot");
 assert.ok(faces-before>=40,s.label);
 if(s.kind==="fuel")assert.ok(labels.includes("CPN   •   KASA")&&labels.includes("0,00 L"));
 else assert.ok(labels.includes(s.short.toLocaleUpperCase("pl")),s.label);
 for(const b of s.signs){
  view(s,b,b.a,"sign");
  assert.ok(labels.includes(Math.round(b.d)+" m")&&labels.includes(s.short.toLocaleUpperCase("pl")));
  assert.equal(Math.sign(Math.sin(s.entry.a-b.a)),b.side);
  view(s,b,b.a,"sign",{},true);assert.equal(keys.length,0);
  boards++;
 }
 view(s,s.pylon,s.pylon.a,"pylon");
 assert.ok(labels.includes("P"));
}
console.log("PASS real forecourts, fascia artwork, arrows, distances, sign backs and pylons",{boards,faces});
const shop=E.frogShops[0],p=shop.facade,g={worldT:10,playerAvatar:{outside:false}};
const draw=()=>{view(shop,p,p.a-Math.PI/2,"frog",g);assert.equal(doors.length,2);return Math.abs(doors[1]-doors[0]);};
const closed=draw();
assert.ok(labels.includes(shop.short)&&labels.includes("WEJŚCIE"));
g.playerAvatar={...shop.door,outside:true};g.worldT+=.21;
const opening=draw();g.worldT+=.26;const open=draw();
assert.ok(closed<opening&&opening<open&&open-closed>1.98);
g.playerAvatar.x-=6;g.worldT+=.54;assert.ok(Math.abs(draw()-closed)<.0001);
const old=DrivingDaily.polandSites(E).places[80];
assert.ok(!DrivingDaily.scene(old,{active:false,u:0,duration:2},true,true).solids.some(b=>b.length>7));
for(const s of E.roadsideSites.filter(s=>s.number===1)){
 const decor=DriveHabitat.placeSet(E,s.lot.x,s.lot.y,48);
 assert.ok(!decor.some(o=>E.npcContact(o,s.lot)),s.label);
}
console.log("PASS automatic door travel, entry marker, replacement shop and clear parking");
