import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import dispatch from '../public/academy/driving-dispatch.js';
import player from '../public/academy/driving-player.js';
import '../public/academy/driving-street-visuals.js';

const E=engine({population:false}),P=player.create(E),spawn=E.fresh();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pose=(r,dir,u)=>({...E.lane(r,dir,dir===1?u:r.len-u),a:E.direct(r,dir).a});
const start=(site,dir)=>{
  const t=E.gpsSiteTarget(site,spawn.index);
  return {...spawn,...pose(E.roads[t.road],dir,t.u)};
};
const tested=new Set(),lengths=[];

// Stop next to the customer and use the regular collision and walking model.
function walk(t) {
  const key=[t.road,t.u,t.dir].join('/');
  if(tested.has(key))return;
  tested.add(key);
  const r=E.roads[t.road],goal=globalThis.DrivingStreetVisuals.point(E,t);
  for(const offset of [0,4,-4,8,-8,12,-12,16,-16]){
    if(t.u+offset<4||t.u+offset>r.len-4)continue;
    const g=Object.assign(E.fresh(),pose(r,t.dir,t.u+offset));
    if(E.parkedCollision(g)||!P.exit(g).ok)continue;
    const p=g.playerAvatar;
    for(let i=0;i<140&&distance(p,goal)>2.65;i++){
      const viewYaw=Math.atan2(goal.y-p.y,goal.x-p.x);
      if(!P.step(g,{viewYaw,forward:true,run:true},.1))break;
    }
    if(distance(p,goal)<=2.65&&E.propertySegmentClear(p,goal,null,.14,false))return;
  }
  assert.fail('No safe walk to '+JSON.stringify(t));
}
function check(g,prefs,seed) {
  const route=dispatch.neighbourhood(E,g,prefs,seed);
  assert.equal(route?.length,prefs.length,JSON.stringify([g.x,g.y,prefs,seed]));
  let p=g;
  for(const [i,t] of route.entries()){
    assert.ok(dispatch.valid(E,JSON.parse(JSON.stringify(t)),g.index));
    assert.ok(!dispatch.valid(E,{...t,label:'Inne miejsce'},g.index));
    assert.ok(!dispatch.valid(E,{...t,x:t.x+1},g.index));
    const loc=E.locate(p.x,p.y,p.a),path=E.gpsPlan(loc,t,g.index,t.meters+1);
    assert.ok(path,t.label);
    assert.equal(Math.round(path.meters),t.meters);
    assert.equal(path.legs.at(-1).dir,t.dir);
    assert.ok(t.meters<=2000);
    if(i){
      assert.ok(route.slice(0,i).every(q=>distance(q,t)>=75&&q.label!==t.label));
      assert.ok(t.meters>=85);
      lengths.push(t.meters);
    }
    walk(t);
    p=pose(E.roads[t.road],t.dir,t.u);
  }
  return route;
}
const themes=['home','park','market','school','clinic','cafe','lake','library','garden','station','workshop','stage','shelter','sports','picnic'];
const varied=new Set();
for(const seed of [0,1,2]){
  const prefs=['meet','cafe','home'];
  const route=check(spawn,prefs,seed);
  assert.deepEqual(dispatch.neighbourhood(E,spawn,prefs,seed),route);
  assert.ok(route[0].meters<=30);
  assert.ok(E.busStopsNear(route[0].x,route[0].y,16).every(s=>distance(route[0],s)>16));
  varied.add(route[1].label);
}
assert.equal(varied.size,3);
assert.equal(check(start(1,1),['meet','school'],0)[0].meters,0);
assert.equal(check(spawn,['meet','market'],0)[1].kind,'market');
assert.equal(check(spawn,['meet','home'],0)[1].kind,'home');
assert.equal(check(spawn,['meet','clinic'],0)[1].kind,'clinic');
assert.equal(check(spawn,['meet','school'],0)[1].kind,'school');
check(start(E.urbanSites.find(s=>s.kind==='shop').id,1),['meet','market','home'],0);
for(const index of [E.R.vehicles.findIndex(v=>v.type==='moped'),E.R.vehicles.findIndex(v=>v.cat==='D')]){
  const g={...start(E.villages[0].site,1),index};
  const route=dispatch.neighbourhood(E,g,['meet','home','market','workshop'],3);
  assert.equal(route?.length,4);
  assert.ok(route.every(t=>dispatch.valid(E,t,index)));
}
assert.equal(dispatch.neighbourhood(E,spawn,['meet','bad']),null);
assert.equal(dispatch.neighbourhood(E,spawn,[]),null);
for(const [i,s] of E.urbanSites.filter(s=>['centre','village'].includes(s.kind)).entries()){
  for(const dir of [1,-1]){
    const prefs=['meet',themes[i%themes.length],themes[(i+5)%themes.length],themes[(i+9)%themes.length]];
    check(start(s.id,dir),prefs,i+dir);
  }
}
lengths.sort((a,b)=>a-b);
console.log('Neighbourhood routing:',tested.size,'walkable contacts,',lengths.length,'legs, median',lengths[Math.floor(lengths.length/2)],'m, maximum',lengths.at(-1),'m.');
