import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false});
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' / '+b);
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const nodes=new Set(E.roads.flatMap(r=>[r.A,r.B]));
let bends=0,sharp=0,motorways=0,matched=0;
for(const node of nodes){
 const c=E.roadBend(node);
 if(node.type||node.edges.length!==2)assert.equal(c,null);
 if(!c)continue;
 const {first:r,last:b}=c,dir=r.B===node?1:-1,out=b.A===node?1:-1;
 bends++;
 if(c.half>Math.PI/6)sharp++;
 if(r.motorway||r.expressway||r.ramp)motorways++;
 assert.ok(c.lead<Math.min(r.len,b.len)*.5&&c.radius>r.width/2);
 for(const fraction of [-.5,-.25,0,.25,.5]){
  const offset=r.width*fraction;
  const p=E.roadPose(r,dir===1?r.len:0,dir*offset);
  const q=E.roadPose(b,out===1?0:b.len,out*offset);
  near(dist(p,q),0,'disconnected edges at node '+node.id);
  near(E.ang(q.a-p.a+(out-dir)*Math.PI/2),0,'heading at node '+node.id);
  const u=dir===1?r.len-c.lead:c.lead;
  near(dist(E.roadPose(r,u,offset*dir),E.lane(r,dir,r.len-c.lead,offset)),0,'entry tangent');
  const arcU=dir===1?r.len-c.lead*.4:c.lead*.4;
  const z=E.roadPose(r,arcU,offset*dir),loc=E.roadProjection(r,z.x,z.y);
  near(loc.u,arcU,'position along bend');
  near(loc.side,offset*dir,'lane offset');
  near(dist(c,z),c.radius-c.sign*offset,'lane radius');
  matched++;
 }
}
assert.ok(bends>10000&&sharp>100&&motorways>100);
for(const r of E.roads){
 const forward=E.roadPath(r),backward=E.roadPath(r,r.len,0);
 assert.deepEqual(forward.reverse(),backward);
 near(backward[0].u,r.len,'path end');
 near(backward.at(-1).u,0,'path start');
 for(let i=1;i<backward.length;i++){
  assert.ok(backward[i-1].u>backward[i].u);
  assert.ok(Math.abs(E.ang(backward[i-1].a-backward[i].a))<.066);
 }
}

// Drive in both directions, including streets whose name changes at the
// corner. Neither driver may cut across the verge or jump to the next leg.
let runs=0,frames=0;
for(const [id,dir] of [[520,1],[521,-1],[522,1],[523,-1],[537,1],[538,-1],[219,-1],[434,-1]]){
 const r=E.roads[id],q=E.direct(r,dir),next=q.to.edges.find(t=>t!==r),c=E.roadBend(q.to);
 assert.ok(c&&c.half>.7);
 for(const npc of [false,true]){
  const g=E.fresh(E.defaultVehicle);
  Object.assign(g,E.lane(r,dir,r.len-(npc?50:33)),{a:q.a,v:npc?0:5,t:33,worldT:1400,roadQuiz:null,turnHelp:true,emergencyNext:1e9});
  const n={kind:'car',id:'probe',road:id,dir,d:r.len-33,v:5,wait:0,lateral:r.width/4,nextRoad:next.id};
  if(npc)g.traffic=[n];
  let assisted=false,prev=null,arrived=false;
  for(let j=0;j<450;j++){
   if(npc)E.advanceWorld(g,.025);else E.step(g,{gas:true},.025,false);
   const p=npc?{...E.npcPoint(n),a:E.npcHeading(n),v:n.v}:g;
   if(prev){
    assert.ok(dist(prev,p)<=p.v*.025+1e-5,'teleport at '+id);
    assert.ok(Math.abs(E.ang(p.a-prev.a))<.034,'heading jump at '+id);
   }
   frames++;prev={x:p.x,y:p.y,a:p.a};
   const loc=E.locate(p.x,p.y,p.a);
   assert.ok(loc&&Math.abs(loc.side*loc.dir-r.width*.25)<.15,'lane departure at '+id);
   assert.ok(!n.crashed&&!g.accident);
   assisted||=!!g.bendAssist;
   if(loc.r===next&&(loc.dir===1?loc.u:next.len-loc.u)>c.lead+4){arrived=true;break;}
  }
  assert.ok(arrived&&(npc||assisted));runs++;
 }
}
console.log('PASS continuous road bends', {bends,sharp,motorways,matched,runs,frames});
