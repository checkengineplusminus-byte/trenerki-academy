
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),B=E.defaultVehicle,details=E.settlementDetails;
assert.ok(details.length>=3000,'substantial furnishing');
assert.equal(new Set(details.map(d=>d.id)).size,details.length);
const types=new Set(details.map(d=>d.type));assert.ok(types.size>=24);
const places=E.urbanSites.filter(s=>['centre','village','estate'].includes(s.kind));
assert.equal(places.length,36);
for(const s of places)assert.ok(s.details.length>=20,'missing details '+s.label);
const sites=new Map([...E.urbanSites,...E.frontages].map(s=>[s.id,s]));
for(const d of details){
 if(d.site!==null){const s=sites.get(d.site);assert.ok(s&&s.details.includes(d));assert.ok(d.x>=s.x&&d.y>=s.y&&d.x+d.w<=s.x+s.w&&d.y+d.h<=s.y+s.h);}
 assert.ok([d.x,d.y,d.w,d.h,d.height].every(Number.isFinite));
 const x=d.x+d.w/2,y=d.y+d.h/2,radius=Math.hypot(d.w,d.h)/2;
 assert.ok(!['water','boundary','airport','beach'].includes(E.landAt(x,y)),d.id);
 assert.ok(!E.roadsNear(x,y,radius+44).some(r=>E.projection(r,x,y).dist<r.width/2+radius+7.39),d.id+' obstructs road');
 assert.ok(!E.footpathAt(x,y,radius+2.39),d.id+' obstructs footpath');
 assert.ok(!E.homeAccessLocation(x,y,0,radius+2.39),d.id+' obstructs driveway');
 assert.ok(E.settlementDetailsNear(x,y,5).includes(d),d.id+' missing spatial index');
 for(const a of E.settlementDetailsNear(x,y,10)){if(a===d)continue;assert.ok(Math.hypot(Math.max(a.x-x,0,x-a.x-a.w),Math.max(a.y-y,0,y-a.y-a.h))>=radius-0.001,d.id+' overlapping fixture');}
}
assert.ok(E.roads.every(r=>typeof r.name==='string'&&r.name.trim().length>0));
const visited=new Set([E.nodes[0]]),nodes=[E.nodes[0]];
for(let i=0;i<nodes.length;i++)for(const r of nodes[i].edges){const n=r.A===nodes[i]?r.B:r.A;if(!visited.has(n)){visited.add(n);nodes.push(n);}}
assert.equal(visited.size,E.nodes.length,'physical road graph disconnected');
const g=E.fresh(B),loc=E.locate(g.x,g.y,g.a),seed=E.direct(loc.r,loc.dir),key=(r,d)=>2*r.id+(d===-1?1:0);
function traversal(reverse,index,origin){const found=new Set([key(origin.r,origin.dir)]),q=[origin];for(let i=0;i<q.length;i++){const a=q[i],n=reverse?a.from:a.to;for(const r of n.edges){const d=reverse?(r.B===n?1:-1):(r.A===n?1:-1);if(!E.gpsAllowed(r,d,index))continue;const b=E.direct(r,d);if(!(reverse?E.gpsTransitionAllowed(b,a):E.gpsTransitionAllowed(a,b)))continue;const k=key(r,d);if(!found.has(k)){found.add(k);q.push(b);}}}return found;}
const outbound=traversal(false,B,seed),inbound=traversal(true,B,seed),legal=E.roads.filter(r=>E.gpsAllowed(r,1,B)||E.gpsAllowed(r,-1,B));
for(const r of legal){assert.ok(outbound.has(key(r,1))||outbound.has(key(r,-1)),'GPS entry '+r.name);assert.ok(inbound.has(key(r,1))||inbound.has(key(r,-1)),'GPS exit '+r.name);}
for(const s of places){const t=E.gpsSiteTarget(s.id,B),p=t&&E.gpsPlan(loc,t,B);assert.ok(p&&p.legs.length,s.label+' GPS');for(const l of p.legs)assert.ok(E.gpsAllowed(E.roads[l.road],l.dir,B));for(let i=1;i<p.legs.length;i++){const a=p.legs[i-1],b=p.legs[i];assert.ok(E.gpsTransitionAllowed(E.direct(E.roads[a.road],a.dir),E.direct(E.roads[b.road],b.dir)),s.label);}}
const html=fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
for(const x of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(x[1]);
const rs=html.indexOf('  function settlementFixture(d){'),re=html.indexOf('  function urbanCourt(c){',rs);
assert.ok(rs>=0&&re>rs);
const renderer=html.slice(rs,re);
let draws=0;
for(const d of details.filter((d,i,list)=>list.findIndex(v=>v.type===d.type)===i)){
 for(const [oblique,scale] of [[false,1],[true,.6],[true,2]]){
  const render=new Function('d','oblique','camera','box','queueObject','solid','polygon','shade','ambient','bush',renderer+'\nsettlementFixture(d);');
  const args=(...v)=>{draws++;assert.ok(v.slice(0,5).every(x=>typeof x!=='number'||Number.isFinite(x)),'invalid fixture coordinate');};
  render(d,oblique,{scaleAt:()=>scale,groundPolygon:p=>p.map(x=>x.slice(0,2))},args,(x,y,cb)=>cb(),(...v)=>{assert.ok(v[4]>=(v[6]??0),'inverted solid');args(...v)},(p,c)=>{assert.ok(p.every(v=>v.every(Number.isFinite)),'invalid polygon');draws++},c=>c,1,args);
 }
}
console.log(JSON.stringify({details:details.length,types:types.size,roadside:details.filter(d=>d.site===null).length,places:places.length,roads:E.roads.length,nodes:visited.size,legalRoads:legal.length,streetNames:new Set(legal.map(r=>r.name)).size,facades:[...E.urbanSites,...E.frontages].flatMap(s=>s.buildings).filter(b=>b.settlementStyle).length,fixtureDrawCalls:draws},null,2));
