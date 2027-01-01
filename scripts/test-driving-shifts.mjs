import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import C from '../public/academy/driving-careers.js';
import D from '../public/academy/driving-dispatch.js';
import M from '../public/academy/driving-shifts.js';
import '../public/academy/driving-street-visuals.js';
const E=engine({population:false}),V=globalThis.DrivingStreetVisuals,S=C.shifts=M.attach(E,C,D,V);
const fresh=()=>Object.assign(E.fresh(),{career:C.initial(),freeDrive:true,worldT:2000});
const reload=g=>{
 const raw=JSON.parse(JSON.stringify(g.career)),j=g.career.active;
 C.restore(E,g,raw);assert.equal(g.career.balance,raw.balance);
 assert.equal(g.career.active?.step,j?.step,"step survives reload");
 assert.deepEqual(g.career.active?.stops,j?.stops);
};
let samples=0,metres=0,rewards=0;
function tick(g,dt=.1,frozen=false){g.worldT+=dt;return S.tick(g,dt,frozen);}
function drive(g){
 const {t}=S.inspect(g);
 const route=E.gpsPlan(E.locate(g.x,g.y,g.a),t,g.index);
 assert.ok(route,"route to "+t.label);
 // Replay road geometry at 10 m/s. Traffic is tested separately.
 for(const l of route.legs){
  const r=E.roads[l.road];
  for(let d=l.start;d<l.end;d+=1){
   const q=E.lane(r,l.dir,d),dx=Math.hypot(q.x-g.x,q.y-g.y);
   Object.assign(g,q,{a:E.direct(r,l.dir).a,v:10});g.dist+=dx;tick(g);samples++;metres+=dx;
  }
 }
 Object.assign(g,{x:t.x,y:t.y,a:E.direct(E.roads[t.road],t.dir).a,v:0});tick(g);
}
function doStep(g,branch){
 const {s,t,mark,j}=S.inspect(g);let r;
 assert.ok(S.inspect(g).at,t.label);
 if(s.action==='walk'){
  assert.ok(!S.act(g).ok);
  g.playerAvatar={outside:true,x:mark.x,y:mark.y};
 }
 assert.ok(S.inspect(g).ready,t.label+" · "+s.action);
 if(s.action==='horn'){
  assert.ok(!S.act(g).ok);assert.ok(S.act(g,'horn').ok);r=S.act(g,'horn');
 }else if(s.action==='code'){
  assert.ok(!S.act(g,'code','1234').ok);r=S.act(g,'code','2317');
 }else if(s.action==='choice'){
  assert.ok(!S.act(g,'choice',23).ok);r=S.act(g,'choice',branch);
 }else r=S.act(g);
 if(s.action==='doors'||s.action==='listen'){
  assert.ok(j.open);assert.ok(!S.act(g).ok);
  tick(g,.1,true);assert.equal(j.dwell,0);
  for(let n=0;n<120&&j.open&&M.live(g);n++)r=tick(g);
 }
  assert.ok(r?.ok,r?.reason||s.action);
 g.playerAvatar=null;
 if(r.finished){
  assert.equal(g.career.active,null);
  assert.equal(M.live(g),null);
  assert.ok(!S.act(g).ok&&!C.settle(E,g).ok);
  assert.equal(r.receipt.amount,j.pay+r.bonus);rewards++;
 }else assert.ok(r.target);
 return r;
}
for(const branch of [0,1]){
 const g=fresh();
 assert.ok(E.startMission(g,1));
 const a=M.city(g);
 for(const mode of ['bus','pizza',...M.chapters.map(()=>'story')]){
  const before=g.career.balance;
  const start=S.start(g,mode);
  assert.ok(start.ok,start.reason+' · '+mode+' '+g.career.city.chapter);
  assert.ok(!S.start(g,mode).ok);
  assert.equal(g.mission?.paused??true,true);
  assert.ok(!C.settle(E,g).ok);
  for(let n=0;M.live(g);n++){
   assert.ok(n<6);reload(g);
   drive(g);reload(g);
   const r=doStep(g,branch);
   if(r.finished)assert.equal(before+r.receipt.amount,g.career.balance);
  }
  reload(g);
 }
 const c=g.career.city;assert.equal(c.chapter,6);assert.equal(c.ally,branch);assert.equal(c.ending,branch);
 assert.equal(c.bus,2);assert.equal(c.pizza,2);assert.ok(c.riders>0);assert.equal(g.career.history.length,8);
 assert.ok(!S.start(g,'story').ok);assert.deepEqual(g.missionCompleted?.B||[],[]);
 console.log("Full story ending",branch,M.ending(c).slice(0,34),g.career.balance,"TR");
}
const g=fresh();assert.ok(!M.buy(g,'bag').ok);
for(const t of S.cacheList()){
 g.playerAvatar={outside:true,x:t.x,y:t.y};const result=S.search(g);
 assert.ok(result?.changed,t.label);const b=g.career.balance;
 reload(g);assert.ok(!S.search(g)?.changed);assert.equal(g.career.balance,b);
}
assert.equal(g.career.city.found.length,40);
for(const [key,,price] of M.extras){
 const b=g.career.balance;assert.ok(M.buy(g,key).ok);reload(g);assert.ok(!M.buy(g,key).ok);assert.equal(g.career.balance,b-price);
}
g.playerAvatar=null;
assert.ok(S.start(g,'pizza').ok);const b=g.career.balance;
drive(g);doStep(g,0);
const j=M.live(g),t=j.stops[1];Object.assign(g,{x:t.x,y:t.y,dist:g.dist+2000,v:0,playerAvatar:{outside:true,...V.point(E,t)}});tick(g);
assert.equal(j.leg,0);assert.ok(!S.act(g).ok);
const raw=JSON.parse(JSON.stringify(g.career));raw.active.stops[0].road=9999999;C.restore(E,g,raw);
assert.equal(g.career.active,null);assert.equal(g.career.balance,b);
const kid=Object.assign(fresh(),{kidsMode:true,freeDrive:false});
assert.ok(S.start(kid,'bus').ok);assert.ok(!E.hasDrivingLicence(kid));assert.ok(S.inspect(kid).ready);
const h=fresh();h.freeDrive=false;assert.ok(!S.start(h,'bus').ok);h.freeDrive=true;
assert.ok(S.start(h,'bus').ok);drive(h);assert.ok(S.act(h).ok);
tick(h);h.v=1;tick(h);assert.equal(h.career.active.open,false);assert.equal(h.career.active.step,0);
assert.ok(C.cancel(E,h).ok);assert.equal(h.career.balance,0);
console.log("PASS",samples,"GPS samples,",Math.round(metres),"m,",rewards,"payouts, 40 unique caches, 3 upgrades, invalid saves, pause, cancellation, no teleport credit");

// Separate the recurring shift cast, dialogue and counters on both sides
// of the age threshold. Drive each advertised itinerary, including return trips.
const tripNames=new Set();
for(const kidsMode of [true,false]){
 const rider=Object.assign(fresh(),{kidsMode});
 if(kidsMode)assert.ok(!S.start(rider,'story').ok);
 for(const kind of ['bus','pizza']){
  const count=kidsMode?2:3;
  for(let n=0;n<count;n++){
   const name=S.profile(rider,kind).title;
   assert.ok(!tripNames.has(name));tripNames.add(name);
   const start=S.start(rider,kind);
   assert.ok(start.ok,name+' · '+start.reason);
   let end;
   while(M.live(rider)){
    reload(rider);
    drive(rider);
    end=doStep(rider,0);
   }
   assert.ok(end.finished&&end.note.length>40,name);
  }
  assert.equal(M.city(rider)[kidsMode?'kids'+kind:kind],count);
 }
}
assert.equal(tripNames.size,10);
console.log('PASS',tripNames.size,'distinct age-specific bus and pizza shifts');
