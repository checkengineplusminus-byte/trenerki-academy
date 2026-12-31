import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false});
const time=Date.parse('2026-12-31T00:02:00Z')/1000;
const street=E.roads.find(r=>r.name==='ul. Domowa · Owidz'&&r.len>100);
const player=()=>Object.assign(E.fresh(),{worldT:time,emergencyNext:time+1e6,traffic:[],npcRecovery:[],actorSeq:0});
const exemplar=player();
const scene=E.createRecovery(exemplar,{id:'load-0',kind:'car',model:'125p',color:'#365445',road:street.id,
 dir:1,a:street.a,...E.lane(street,1,5),length:4.4,width:1.85});
assert.ok(scene.plan);
exemplar.npcRecovery.push(scene);
for(let i=0;i<4000&&!(scene.unload>=2);i++){
 exemplar.worldT+=.1;
 E.recoveryTick(exemplar,scene,.1);
}
assert.ok(scene.unload>=2&&scene.unload<2.11,'truck arrives at the single ramp');
const toDock=scene.departed;
const load=(id,back)=>{
 const copy=structuredClone(scene);
 copy.wreck.id=copy.id='load-'+id;copy.departed=toDock-back;
 copy.unload=0;copy.lastAt=copy.at=time;
 return copy;
};
const trucks=g=>E.npcRecoveryVehicles(g).filter(a=>a.n.kind==='tow');
const here=E.lane(street,1,street.len-10,-4);

// Two local tows already on camera must remain visible. The follower has
// to leave space for the whole vehicle sliding backwards off the platform.
{
 const g=player();Object.assign(g,{x:E.salvageYard.x+100,y:E.salvageYard.y-50});
 const first=load(1,80),second=load(2,93);g.npcRecovery=[first,second];
 let stopped=false;
 for(let i=0;i<350&&!second.delivered;i++){
  E.advanceWorld(g,.25);
  assert.ok(!first.staged&&!second.staged,'visible trucks never disappear into dispatch');
  if(first.unload&&!first.delivered){
   assert.ok(toDock-second.departed>=54.9,'keep the unloading apron clear');
   const truck=trucks(g).find(t=>t.n.id==='recovery-truck-'+second.id);
   if(truck?.n.v===0&&truck.n.braking)stopped=true;
  }
 }
 assert.ok(stopped&&first.delivered&&second.delivered,'both unload in order');
}

// A legacy save can already have a following flatbed jammed against the
// partially unloaded lead vehicle. Preserve custody while restoring the road.
{
 const g=player();Object.assign(g,here);
 const rows=Array.from({length:11},(_,i)=>load(i+1,9+i*10.6)).reverse();
 rows.push(scene);
 E.restoreRecoveryState(g,{npcRecovery:rows});
 assert.equal(g.npcRecovery.length,12);
 assert.equal(trucks(g).length,1);
 assert.equal(trucks(g)[0].n.id,'recovery-truck-load-0');
 assert.equal(g.npcRecovery.find(s=>s.id===scene.id).unload,scene.unload);
 assert.equal(E.recoveryActors(g).length,2,'no invisible collision bodies in the access lane');
 for(const row of rows)assert.ok(E.recoveryControls(g,row.id),'unique wreck remains in custody');
 const again=player();Object.assign(again,here);
 E.restoreRecoveryState(again,JSON.parse(JSON.stringify(g)));
 assert.equal(trucks(again).length,1);assert.equal(again.npcRecovery.length,12);
 for(let i=0;i<36;i++)E.advanceWorld(again,.25);
 assert.equal(again.yardStock.length,1,'blocked unloading resumes even on a second reload');
 assert.equal(again.yardStock[0].wreck.id,scene.id);
}

// Live approach from the network, beyond camera range. Isolate the twelve
// deliveries from unrelated crashes in other towns during the long run.
{
 const g=player(),count=12;
 g.npcRecovery=Array.from({length:count},(_,i)=>load(i,285+i*12));
 const sold=new Set();let peak=0;
 for(let i=0;i<8400&&g.yardSales!==count;i++){
  E.advanceWorld(g,.25);
  g.traffic=g.traffic.filter(n=>n.id.startsWith('yard-truck-')||n.id.startsWith('purchased-'));
  const live=trucks(g);
  peak=Math.max(peak,live.filter(t=>t.n.loaded).length);
  assert.ok(live.length<=2,'at most one inbound and one outbound truck');
  for(const t of live)if(E.roads[t.p.road]?.feature.homeStreet)assert.ok(t.n.v<=20/3.6+1e-5);
  for(const w of g.yardStock||[])sold.add(w.wreck.id);
 }
 assert.equal(peak,1);
 assert.equal(sold.size,count);assert.equal(g.yardSales,count);
 assert.equal(g.npcRecovery.length,0);
}
console.log('PASS Owidz at 01:02, local ramp clearance, interrupted unloading, double reload, twelve unique transfers, repairs and sales');
