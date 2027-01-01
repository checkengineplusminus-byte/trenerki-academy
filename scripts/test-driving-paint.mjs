import assert from "node:assert/strict";
import engine from "../public/academy/driving-world-engine.js";
import paint from "../public/academy/driving-paint.js";
import careers from "../public/academy/driving-careers.js";

const E=engine({population:false}), g=E.fresh();
careers.state(g);
g.career.balance=761;
const all=paint.shops(E);
E.registerStreetActors(()=>[],null,null,null,null,(x,y,reach)=>all.map(s=>s.building).filter(b=>Math.hypot(x-b.x,y-b.y)<reach+14),[],all);
assert.equal(all.length,20);
assert.ok(all.some(s=>s.road===19302&&s.u===60),"Domowa workshop must be usable");
assert.equal(new Set(all.map(s=>s.road)).size,20);
assert.ok(paint.apply(E,g,"#884412"),"Distant garage refused");
for(const s of all){
 const route=E.gpsPlan(E.locate(g.x,g.y,g.a),paint.target(E,g,s.id),g.index);
 assert.ok(route?.legs.length,s.label);
 const r=E.roads[s.road],dir=route.legs.at(-1).dir;
 const passing={...g,...E.lane(r,dir,dir===1?s.u:r.len-s.u),a:E.direct(r,dir).a};
 assert.equal(paint.here(E,passing),null,"Passing traffic is outside the service bay");
 assert.ok(paint.apply(E,passing,"#555555"));
 const p={...g,x:s.x,y:s.y,a:s.building.a+Math.PI/2};
 const walk={...p,playerAvatar:{...s.door,outside:true}};
 assert.equal(paint.here(E,walk),s);
 assert.ok(paint.apply(E,{...passing,playerAvatar:walk.playerAvatar},"#555555"),"Remote car cannot be resprayed on foot");
 assert.equal(paint.apply(E,walk,"#555555"),"");
 assert.ok(s.building.width>=12&&s.building.length>=20&&s.building.height>=6);
 assert.ok(s.apron.width>=14&&s.apron.length>=20);
 const centre=E.lane(r,1,s.u,0);
 const car=E.fresh();
 Object.assign(car,centre,{a:p.a,v:2,worldT:1798801200,turnHelp:false,roadQuiz:null});
 for(let step=0;step<800&&Math.hypot(car.x-p.x,car.y-p.y)>.14;step++){
  E.step(car,{gas:car.v<1.9},.025,false);
  assert.ok(!car.off&&!car.accident&&!car.done,s.name+" obstructed apron "+JSON.stringify([car.x,car.y,car.events.slice(-1),car.accident?.contact?.object]));
 }
 assert.ok(Math.hypot(car.x-p.x,car.y-p.y)<=.14,s.name+" unreachable bay");
 assert.equal(E.locate(car.x,car.y,car.a)?.propertyAccess,s);
 assert.equal(paint.here(E,car),s);
 assert.equal(paint.here(E,p),s);
 assert.ok(!E.parkedCollision(p));
 assert.ok(E.roadsNear(s.building.x,s.building.y,20).every(q=>E.projection(q,s.building.x,s.building.y).dist>q.width/2+s.building.width/2));
 const before={...p};
 assert.equal(E.streetImpact({...before,x:s.building.x,y:s.building.y},before)?.b.id,s.id);
 assert.equal(paint.apply(E,p,paint.palette[s.shop%paint.palette.length][1]),"");
 assert.equal(p.career.balance,761);
 assert.deepEqual(p.career.history,[]);
 const faces=[];
 paint.ground(s,q=>faces.push(q),c=>c,.8);
 assert.ok(faces.length>40&&faces.flat(2).every(Number.isFinite));faces.length=0;
 paint.draw(s,q=>faces.push(q),c=>c,.8,p);
 assert.ok(faces.length>22&&faces.flat(2).every(Number.isFinite));
}
const shop=all[0],r=E.roads[shop.road];
Object.assign(g,{x:shop.x,y:shop.y,a:r.a});
for(const data of [{streetCar:{}},{playerAvatar:{outside:true}},{v:2},{pursuit:{}}]){
 assert.ok(paint.apply(E,{...g,...data},"#456123"));
}
assert.ok(paint.apply(E,g,"url(...)"));
assert.equal(paint.apply(E,g,"#aC2345"),"");
const original=g.index,second=E.R.vehicles.findIndex(v=>!!v.price&&v.type==="motorcar");
assert.ok(second>=0);
g.ownedModels=[E.vehicle(second).model];
g.index=second;
assert.equal(paint.color(g),null);
assert.equal(paint.apply(E,g,"#123abc"),"");
careers.captureVehicle(E,g);
const restored=E.fresh(second);
restored.ownedModels=[...g.ownedModels];
const raw=JSON.parse(JSON.stringify(g.career));
raw.paint[999]="#abcdef";raw.paint[0]="invalid";
careers.restore(E,restored,raw);
assert.deepEqual(restored.career.paint,{[original]:"#ac2345",[second]:"#123abc"});
assert.equal(paint.color(restored),"#123abc");
assert.equal(paint.color({...restored,streetCar:{}}),null);
assert.equal(paint.apply(E,g,null),"");
assert.equal(paint.color(g),null);
assert.equal(paint.color(g,original),"#ac2345");
assert.equal(g.career.balance,761);
console.log("PASS 20 routed full-size paint shops, 20 drive-in manoeuvres, door access, stationary and ownership checks, 0 TR, individual garage colours, save/restore and factory reset");
