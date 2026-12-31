// Drive into real roadside geometry. Never call the damage routine directly
// or mutate the shared registry to arrange a hit.
import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false});
const car=E.R.vehicles.findIndex(v=>v.model==='125p'),light=E.R.vehicles.findIndex(v=>v.model==='126p'),truck=E.R.vehicles.findIndex(v=>v.cat==='C'&&!v.model);
const spawn=E.fresh(car,false,'city');
const signId=s=>'sign-'+s.x+'-'+s.y;
const point=(p,a,f,l=0)=>E.orientedPoint(p.x,p.y,a,f,l);
function body(p,id=p.id){
 return E.streetSolids({...spawn,x:p.x,y:p.y},13).find(b=>b.id===id);
}
function isolated(p,id){
 const g={...spawn,x:p.x,y:p.y};
 return E.streetSolids(g,13).every(o=>o.id===id||Math.hypot(o.x-p.x,o.y-p.y)>11)&&
   E.pedestrianSceneBodies(g,p.x,p.y,13,[]).slice(1).every(o=>Math.hypot(o.x-p.x,o.y-p.y)>9+Math.hypot(o.width,o.length)/2);
}
function sign(code){
 const s=E.signs.find(s=>s.code===code&&!s.visualOnly&&s.y>10000&&s.y<65000&&isolated(s,signId(s))&&body(s,signId(s)));
 assert.ok(s,'no clear approach to '+code);
 return body(s,signId(s));
}
const roadside=E.roadsideNear(spawn.x,spawn.y,350);
const lamp=body(roadside.lamps.find(p=>isolated(p,p.id)&&body(p))),post=body(roadside.posts.find(p=>!p.barrier&&isolated(p,p.id)&&body(p)));
const ordinary=sign('B-33'),signal=sign('S-1'),wide=sign('E-2a');
function approach(b,kmh,{index=car,side=0,yaw=0,offset=0,gap=.005}={}){
 const g=E.fresh(index,false,'city'),v=E.vehicle(index);
 const p=side?point(b,yaw,-.2,-side*(v.width/2+b.width/2+gap)):point(b,yaw,-Math.sign(kmh)*(v.length/2+b.length/2+gap),offset);
 Object.assign(g,p,{a:yaw,v:kmh/3.6,driftSlip:-side*.56,t:10,worldT:50,roadQuiz:null,turnHelp:false,traffic:[],emergencyNext:1e10});
 E.restoreTrailer(g,{});
 return g;
}
function run(b,kmh,opts={}){
 const g=approach(b,kmh,opts),dt=opts.dt??.025;
 for(let i=0;i<8&&!g.accident&&!g.scrape&&!g.fixtureDamage?.[b.id];i++)E.step(g,{},dt,false);
 return g;
}
const geo=E.busStopGeometry(E.busStops[0]);
const pane=body(geo.shelter,'shelter-'+E.busStops[0].id+'-pane-1');
const pose=(g,b,age=0)=>E.fixturePose(g,b.id,g.worldT+age);
const close=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<=tolerance,a+' != '+b);
function top(g,b,age=0){
 const p=pose(g,b,age);
 assert.ok(p,'missing fixture '+b.id);
 assert.ok([p.x,p.y,p.dx,p.dy,p.angle,p.twist,p.age].every(Number.isFinite));
 const head=p.point([b.x,b.y,b.height]);
 assert.ok(head.length===3&&head.every(Number.isFinite)&&head[2]>=-.001);
 return head;
}

// Cache lookup, pedestrian avoidance and a sweep alone cannot damage a pole.
assert.equal(new Set(E.signs.map(signId)).size,E.signs.length);
for(const b of [ordinary,signal,wide,lamp,post]){
 const g=approach(b,70),end={...g,...point(g,g.a,12)};
 assert.equal(pose(g,b),null);
 const hit=E.streetImpact(end,g,true);
 assert.ok(hit&&hit.t>0&&hit.t<1);
 assert.equal(hit.b.id,b.id);
 E.pedestrianSceneBodies(g,g.x,g.y,20);
 assert.equal(pose(g,b),null);
}
// A small car clears the lower edge of a wide direction board. A high
// truck strikes the panel on the very same track relative to the mirror.
{
 const yaw=E.signs.find(s=>signId(s)===wide.id).heading;
 for(const index of [light,truck]){
  const offset=E.vehicle(index).width/2+.4;
  const g=run(wide,42,{index,yaw,offset});
  if(index===light)assert.ok(!g.accident&&!g.scrape&&!pose(g,wide));
  else assert.ok(pose(g,wide,.45),'high body passed through the sign plate');
 }
}
console.log('PASS atlas identifiers, swept geometry and board clearance by vehicle height');

// Taps below 10 km/h are simulated without opening a first aid quiz.
// A flexible support rings down after a weak impact.
for(const b of [ordinary,post,lamp]){
 // The car coasts to approximately 1.2 km/h before contact.
 const g=run(b,2.15,{gap:.001});
 assert.ok(!E.accidentQuestion(g)&&!g.wordQuiz);
 assert.ok(pose(g,b,.1)&&!pose(g,b,.1).broken,b.id);
 const peak=Math.max(...[.04,.09,.18,.3].map(t=>Math.abs(pose(g,b,t)?.angle||0)));
 assert.ok(peak>0&&Math.abs(pose(g,b,10)?.angle||0)<peak*.1,'no spring recovery '+b.id);
}
{
 const g=run(ordinary,5.6),rest=pose(g,ordinary,6);
 assert.ok(rest.angle>.1&&rest.angle<1&&!rest.fallen);
 assert.ok(!g.accident&&!g.wordQuiz&&g.v===0);
 const current=E.streetSolids(g,10).find(o=>o.id===ordinary.id);
 assert.ok(current.x>ordinary.x&&current.height<ordinary.height);
}
const bent=run(ordinary,74),steel=run(lamp,74),plastic=run(post,74);
assert.ok(pose(bent,ordinary,6).fallen&&pose(plastic,post,6).fallen);
assert.ok(pose(steel,lamp,6).broken);
assert.ok(steel.damage.severity>bent.damage.severity);
assert.ok(steel.v===0&&bent.v>0&&plastic.v>bent.v);
assert.notEqual(pose(bent,ordinary).material,pose(plastic,post).material);
const glass=run(pane,46,{yaw:geo.heading,offset:-.25});
assert.ok(pose(glass,pane,3)?.broken,'impact must break the struck pane');
assert.notEqual(pose(glass,pane).material,pose(steel,lamp).material);
assert.equal(E.fixturePose(glass,pane.id.replace('pane-1','pane1')),null);
assert.ok(pose(run(signal,80),signal,3)?.broken,'traffic signal still lit after collapse');
console.log('PASS weak and severe strikes, lamp, marker, traffic light and individual shelter pane');

// The same speed does not mean the same collision energy. A heavier
// vehicle transfers more energy, losing less speed to a yielding post.
{
 const smallTap=run(ordinary,5.6,{index:light}),largeTap=run(ordinary,5.6,{index:truck});
 assert.ok(!pose(smallTap,ordinary,4).fallen&&pose(largeTap,ordinary,4).fallen);
 assert.ok(!smallTap.accident&&!largeTap.accident);
 const small=run(ordinary,30,{index:light}),large=run(ordinary,30,{index:truck});
 assert.ok(small.damage.deltaKmh>large.damage.deltaKmh);
 for(const g of [small,large]){
  const d=g.damage,v0=d.normalKmh/3.6,v1=(d.normalKmh-d.deltaKmh)/3.6;
  assert.ok(v1>0&&v1<v0);
  close(d.energyKJ,.5*E.vehicle(g.index).mass*(v0*v0-v1*v1));
 }
}
for(const side of [-1,1]){
 const g=run(ordinary,54,{side}),[x,y]=top(g,ordinary,3);
 assert.ok(side*(y-ordinary.y)>.15,'side hit bent toward the car');
 assert.ok(g.damage.normalKmh>0&&g.damage.normalKmh<40);
}
{
 const g=run(ordinary,-12);
 assert.ok(top(g,ordinary,3)[0]<ordinary.x,'reverse contact must bend away from the rear bumper');
}
// The same atlas entry must remain independent for each drive. Four
// bearings catch world-axis errors in the impulse and the fall transform.
let cases=0;
for(const index of [light,truck])for(const dt of [.025,.05])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 for(const kmh of [13,34,60,92]){
  const g=run(ordinary,kmh,{index,dt,yaw,offset:.3});
  const [x,y]=top(g,ordinary,.3);
  assert.ok((x-ordinary.x)*Math.cos(yaw)+(y-ordinary.y)*Math.sin(yaw)>0,'pole bent against travel');
  cases++;
 }
}
console.log('PASS impact mass, lateral velocity, reverse direction and',cases,'bearing and timing combinations');

// The saved object follows its impact clock after reload. No physics or
// renderer query may modify the pristine map seen by another journey.
{
 const saved=JSON.parse(JSON.stringify(bent)),reloaded=E.fresh(car);
 reloaded.worldT=bent.worldT;
 E.restoreParkedDamage(reloaded,saved);
 let previous=top(bent,ordinary,0);
 for(let i=1;i<=720;i++){
  const now=i/240,q=top(bent,ordinary,now),again=top(reloaded,ordinary,now);
  q.forEach((n,j)=>close(n,again[j]));
  assert.ok(Math.hypot(...q.map((n,j)=>n-previous[j]))<.6,'discontinuous pole animation');
  previous=q;
 }
 const atRest=top(bent,ordinary,6);
 top(bent,ordinary,20).forEach((n,j)=>close(n,atRest[j],.002));
 assert.ok(atRest[2]<ordinary.height*.5);
 const settled={...reloaded,x:ordinary.x,y:ordinary.y,worldT:reloaded.worldT+10};
 assert.ok(!E.streetSolids(settled,8).some(b=>b.id===ordinary.id&&b.height>1.5));
 assert.ok(body(ordinary));
 assert.equal(pose(spawn,ordinary),null);
 E.restoreFixtureDamage(reloaded,{});
 assert.equal(pose(reloaded,ordinary),null);
 const valid=saved.fixtureDamage[ordinary.id];
 for(const invalid of [{time:0},{spin:NaN},{x:Infinity},{dx:0,dy:0},{at:bent.worldT+1},{kind:'invalid'}]){
  E.restoreFixtureDamage(reloaded,{fixtureDamage:{[ordinary.id]:{...valid,...invalid}}});
  assert.equal(pose(reloaded,ordinary),null);
 }
}
console.log('PASS frame-independent fall, settled collision geometry, save compatibility and isolation');
