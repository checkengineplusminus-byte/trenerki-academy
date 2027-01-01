import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import careers from '../public/academy/driving-careers.js';
import dispatch from '../public/academy/driving-dispatch.js';
import jobs from '../public/academy/driving-shifts.js';
import '../public/academy/driving-street-visuals.js';

const E=engine({population:false});
const S=careers.shifts=jobs.attach(E,careers,dispatch,globalThis.DrivingStreetVisuals);
const copy=v=>JSON.parse(JSON.stringify(v));
const fresh=()=>Object.assign(E.fresh(),{career:careers.initial(),kidsMode:true,freeDrive:true,worldT:2000});
const album=g=>jobs.memories(jobs.city(g));
const visited=new Set(),widgets=new Set();
let samples=0,rounds=0,reloads=0,paid=0;

function reload(g){
  const raw=copy(g.career);
  careers.restore(E,g,raw);
  assert.equal(g.career.balance,raw.balance);
  assert.deepEqual(album(g),raw.city?.memories||{});
  const j=jobs.live(g);
  assert.equal(Boolean(j),Boolean(raw.active));
  if(j){
    for(const k of ['kind','index','theme','reply','round','step','seed','leg','comfort','pay','stops']){
      assert.deepEqual(j[k],raw.active[k],raw.active.theme+' · '+k);
    }
  }
  reloads++;
}
function tick(g){
  g.worldT+=.1;
  S.tick(g,.1,false);
}
// Replay actual directed GPS legs. The companion routing suite tests walking
// around parked vehicles. Here the avatar meets each actor at its render point.
function drive(g){
  const {t,j}=S.inspect(g);
  const path=E.gpsPlan(E.locate(g.x,g.y,g.a),t,g.index);
  assert.ok(path,t.label);
  assert.ok(path.meters<2001);
  assert.equal(path.legs.at(-1).dir,t.dir);
  const midway=Math.floor(path.meters/2);
  let count=0;
  for(const l of path.legs){
    const r=E.roads[l.road],a=E.direct(r,l.dir).a;
    for(let d=l.start;d<l.end;d++){
      const p=E.lane(r,l.dir,d);
      g.dist+=Math.hypot(p.x-g.x,p.y-g.y);
      Object.assign(g,p,{a,v:10});
      tick(g);samples++;
      if(count++===midway)reload(g);
    }
  }
  Object.assign(g,{x:t.x,y:t.y,a:E.direct(E.roads[t.road],t.dir).a,v:0});
  tick(g);
  // An extra series of sharp stops should cost the picnic bonus only.
  if(j.theme==='picnic'&&j.reply===1&&j.step===1){
    for(let n=0;n<3;n++){g.v=9;tick(g);g.v=0;tick(g);}
  }
  assert.ok(S.inspect(g).at,t.label);
  assert.ok(!S.inspect(g).ready);
  assert.ok(!S.act(g).ok);
  reload(g);
}
function meet(g){
  const {mark,t}=S.inspect(g);
  g.playerAvatar={outside:true,x:mark.x+4,y:mark.y};
  assert.equal(S.inspect(g).ready,false);
  assert.equal(S.act(g).ok,false);
  Object.assign(g.playerAvatar,mark);
  for(let attempt=0;attempt<5;attempt++){
    const {s,j,ready}=S.inspect(g);
    assert.ok(ready,j.title+' · '+t.label);
    assert.equal(S.visual(g).person,s.person);
    assert.equal(S.visual(g).theme,s.prop||j.theme);
    const before=copy(g.career);
    let action,arg;
    if(s.r){
      const incorrect=(s.r.correct+1)%s.r.options.length;
      assert.equal(S.act(g,'reply',incorrect).reason,s.r.hint);
      assert.equal(S.act(g,'reply',-1).ok,false);
      assert.equal(S.act(g).ok,false);
      action='reply';arg=s.r.correct;rounds++;
    }else if(s.activity){
      assert.equal(S.act(g,'activity','wrong').ok,false);
      assert.equal(S.act(g).ok,false);
      action='activity';arg=s.activity;widgets.add(arg);
    }else{
      assert.equal(S.act(g,'reply',0).ok,false);
      action='interact';
    }
    assert.deepEqual(copy(g.career),before,'A failed attempt must not alter progress or balance');
    const result=S.act(g,action,arg);
    assert.ok(result.ok,result.reason);
    if(result.continue){
      assert.equal(j.round,before.active.round+1);
      reload(g);
      continue;
    }
    if(!result.finished){
      assert.ok(result.target);
      assert.equal(j.step,before.active.step+1);
      assert.equal(j.round,0);
      assert.ok(!S.act(g).ok);
    }
    g.playerAvatar=null;
    return result;
  }
  assert.fail('Conversation did not end');
}

const g=fresh();
const stories=jobs.neighbours;
assert.equal(stories.length,14);
assert.equal(stories.length,new Set(stories.map(h=>h.id)).size);
careers.welcome(g);
assert.equal(g.career.balance,1000);
assert.equal(S.start(g,'help:missing',0).ok,false);
assert.equal(S.start(g,'help:dog',2).ok,false);
g.v=3;
assert.equal(S.start(g,'help:bike',1).ok,false);
g.v=0;
for(const reply of [0,1]){
  for(const h of stories){
    const prior=jobs.postcard(jobs.city(g),h.id);
    const before=g.career.balance,mode='help:'+h.id;
    const start=S.start(g,mode,reply);
    assert.ok(start.ok,mode+' · '+reply+' · '+start.reason);
    const raw=copy(g.career.active);
    assert.equal(raw.stops.length,h.routes[reply].length);
    assert.equal(S.start(g,mode,reply).ok,false);
    assert.equal(careers.settle(E,g).ok,false);
    reload(g);
    let result;
    for(let step=0;step<raw.stops.length;step++){
      assert.equal(jobs.live(g).step,step);
      drive(g);
      result=meet(g);
      reload(g);
    }
    assert.ok(result.finished);
    assert.equal(result.first,reply===0);
    assert.equal(result.theme,h.id);
    assert.equal(result.bonus,h.id==='picnic'&&reply===0?40:0);
    assert.equal(result.receipt.amount,h.pay+result.bonus);
    assert.equal(g.career.balance,before+result.receipt.amount);
    assert.equal(g.career.history.filter(row=>row.id===raw.instance).length,1);
    assert.ok(!jobs.live(g)&&!S.act(g).ok&&!careers.settle(E,g).ok);
    assert.equal(careers.welcome(g),false);
    const stamp=album(g)[h.id];
    assert.ok(h.stamp);
    assert.equal(stamp.runs,reply+1);
    assert.equal(stamp.reply,reply);
    assert.equal(jobs.postcard(jobs.city(g),h.id),result.note);
    assert.notEqual(result.note,prior);
    if(h.id==='festival'){
      assert.equal(stamp.guests.length,Object.keys(album(g)).length-1);
      assert.match(result.note,/Biszkopt/);
    }
    // Replaying a saved active job after its receipt exists cannot pay twice.
    careers.restore(E,g,{...copy(g.career),active:raw});
    assert.equal(jobs.live(g),null);
    assert.equal(g.career.balance,before+result.receipt.amount);
    visited.add(mode+'-'+reply);
    paid+=result.receipt.amount;
  }
}
assert.equal(visited.size,stories.length*2);
assert.equal(new Set(stories.map(h=>h.stamp)).size,stories.length);
assert.equal(Object.keys(album(g)).length,stories.length);
assert.equal(g.career.balance,1000+paid);
assert.equal(jobs.city(g).chapter,0);
assert.deepEqual([...widgets].sort(),['bike','cake','flowers','music','star']);

const bad=fresh();
assert.ok(S.start(bad,'help:dog',0).ok);
drive(bad);
assert.ok(meet(bad).target);
const saved=copy(bad.career),destination=S.inspect(bad).t;
Object.assign(bad,{x:destination.x,y:destination.y,dist:bad.dist+5000});
tick(bad);
bad.playerAvatar={outside:true,...S.inspect(bad).mark};
assert.equal(S.inspect(bad).progress,false);
assert.equal(S.act(bad).ok,false);
for(const change of [
  j=>j.stops[1].label='Nieistniejące miejsce',j=>j.stops[0].x+=80,
  j=>j.theme='missing',j=>j.round=100,j=>j.reply=7,j=>j.step=-1
]){
  const raw=copy(saved);
  change(raw.active);
  careers.restore(E,bad,raw);
  assert.equal(jobs.live(bad),null);
  assert.equal(bad.career.balance,0);
  assert.equal(Object.keys(album(bad)).length,0);
}
careers.restore(E,bad,saved);
assert.ok(careers.cancel(E,bad).ok);
reload(bad);
assert.equal(bad.career.balance,0);
assert.equal(Object.keys(album(bad)).length,0);

// Preserve a half-finished junior outing while playing as an adult, and
// restore the correct GPS target, branch and wallet in both directions.
{
  const swap=fresh();
  careers.welcome(swap);
  assert.ok(!S.start(swap,'story').ok);
  assert.ok(!S.start(swap,'help:return',0).ok);
  assert.ok(S.start(swap,'help:dog',1).ok);
  drive(swap);
  const next=meet(swap).target;
  assert.ok(next);
  swap.kidsMode=false;
  assert.equal(S.inspect(swap).eligible,false);
  assert.equal(S.syncAge(swap),true);
  assert.equal(jobs.live(swap),null);
  reload(swap);
  assert.ok(!S.start(swap,'help:bike',0).ok);
  assert.ok(S.start(swap,'help:return',0).ok);
  const adultTarget=S.inspect(swap).t;
  for(const junior of [true,false,true]){
    swap.kidsMode=junior;
    assert.equal(S.syncAge(swap),true);
    assert.equal(S.syncAge(swap),false);
    reload(swap);
    const {j,t}=S.inspect(swap);
    assert.equal(j.theme,junior?'dog':'return');
    assert.equal(j.reply,junior?1:0);
    assert.equal(j.step,junior?1:0);
    assert.deepEqual(t,junior?next:adultTarget);
    assert.equal(swap.career.balance,1000);
  }
  drive(swap);
  const result=meet(swap);
  assert.ok(result.finished);
  swap.kidsMode=false;
  assert.ok(S.syncAge(swap));
  reload(swap);
  assert.equal(jobs.live(swap).theme,'return');
  assert.equal(swap.career.balance,1000+result.receipt.amount);
  assert.deepEqual(Object.keys(album(swap)),['dog']);
}
// Ordinary courier and construction contracts live in the same wallet,
// but use a different target, stop timer, settlement and restore path.
function serveContract(g){
  const t=careers.target(E,g),route=E.gpsPlan(E.locate(g.x,g.y,g.a),t,g.index);
  assert.ok(route,t.label);
  const advance=()=>{g.worldT+=.2;careers.tick(E,g,.2);};
  g.handbrake=false;
  for(const leg of route.legs){
    const r=E.roads[leg.road];
    for(let d=leg.start;d<leg.end;d+=2){
      const p=E.lane(r,leg.dir,d);
      g.dist+=Math.hypot(p.x-g.x,p.y-g.y);
      Object.assign(g,p,{a:E.direct(r,leg.dir).a,v:10});
      advance();
    }
  }
  const leg=route.legs.at(-1);
  Object.assign(g,E.lane(E.roads[leg.road],leg.dir,leg.end),{v:0,handbrake:true});
  for(let n=0;n<13;n++)advance();
}
for(const builder of [false,true]){
  const swap=fresh();
  swap.kidsMode=false;
  careers.welcome(swap);
  const offer=careers.offers(E,swap)[0];
  assert.ok(offer);
  const start=builder?careers.dispatchConstruction(E,swap,0):careers.accept(E,swap,offer.id);
  assert.ok(start.ok,start.reason);
  const contract=start.job;
  assert.equal(contract.role,builder?'builder':'courier');
  serveContract(swap);
  assert.equal(swap.career.active.phase,'delivery');
  swap.kidsMode=true;
  assert.ok(S.syncAge(swap));
  reload(swap);
  assert.equal(swap.career.city.held.adults.id,contract.id);
  assert.equal(careers.target(E,swap),null);
  assert.deepEqual(careers.offers(E,swap),[]);
  assert.equal(careers.accept(E,swap,offer.id).ok,false);
  assert.equal(careers.dispatchConstruction(E,swap,0).ok,false);
  assert.equal(careers.settle(E,swap).ok,false);
  assert.equal(swap.career.balance,1000);
  assert.ok(S.start(swap,'help:bike',0).ok);
  reload(swap);
  drive(swap);
  const bike=meet(swap);
  assert.ok(bike.finished);
  reload(swap);
  const afterBike=1000+bike.receipt.amount;
  assert.equal(swap.career.balance,afterBike);
  swap.kidsMode=false;
  assert.ok(S.syncAge(swap));
  careers.restore(E,swap,copy(swap.career));
  const active=swap.career.active;
  assert.equal(active.id,contract.id);
  assert.equal(active.phase,'delivery');
  assert.notEqual(active.instance,contract.instance);
  assert.deepEqual(careers.target(E,swap),contract.delivery);
  assert.equal(swap.career.balance,afterBike);
  serveContract(swap);
  assert.equal(active.phase,'ready');
  // Loading an adult save into a junior session must hide both the
  // delivery and its unclaimed payment before the first frame.
  swap.kidsMode=true;
  careers.restore(E,swap,copy(swap.career));
  assert.equal(swap.career.active,null);
  assert.equal(careers.settle(E,swap).ok,false);
  assert.equal(swap.career.city.held.adults.phase,'ready');
  assert.equal(swap.career.balance,afterBike);
  swap.kidsMode=false;
  assert.ok(S.syncAge(swap));
  assert.ok(careers.settle(E,swap).ok);
  assert.equal(careers.settle(E,swap).ok,false);
  assert.equal(S.start(swap,'help:bike',0).ok,false);
  if(builder)assert.equal(careers.projects(swap)[0].stage,1);
  for(const junior of [true,false]){
    swap.kidsMode=junior;
    S.syncAge(swap);
    reload(swap);
    assert.equal(swap.career.active,null);
    assert.equal(swap.career.balance,afterBike+contract.pay);
    assert.equal(swap.career.history.filter(row=>row.type==='job').length,2);
    assert.equal(careers.welcome(swap),false);
    assert.equal(careers.offers(E,swap).length>0,!junior);
  }
}
console.log('Junior neighbourhood shifts:',visited.size,'paths,',widgets.size,'activities,',rounds,'answers,',samples,'GPS samples,',reloads,'reloads,',paid,'TR,',stories.length,'stamps.');
