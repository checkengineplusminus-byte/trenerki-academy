import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
import City from '../public/academy/driving-city-economy.js';
const DAY=86400000,now=20000*DAY,s=City.seed(now);
const money=s=>Object.values(s.actors).reduce((n,a)=>n+a.cash,0)+s.households.reduce((n,h)=>n+h.cash,0)+s.treasury+s.projects.reduce((n,p)=>n+p.escrow,0);
const total=money(s);
assert.equal(City.firms.length,5);assert.equal(s.projects.length,5);assert.ok(City.catalog.length>=250);
assert.equal(new Set(City.catalog.map(c=>c.id)).size,City.catalog.length);
assert.equal(City.advance(s,now+30*DAY,30),30);assert.equal(money(s),total);
assert.ok(s.projects.every(p=>p.duration>=30));assert.equal(City.residents(s,now).length,1000);assert.equal(new Set(City.residents(s,now).map(p=>p.id)).size,1000);assert.equal(Object.keys(City.production).length,70);assert.equal(Object.keys(City.prices).length,63);assert.ok(s.shipments.length>0);assert.ok(s.households.every(h=>h.cash>=0));
for(const a of Object.values(s.actors)){assert.ok(a.cash>=0);assert.ok(Object.values(a.stock).every(n=>n>=0));}
assert.deepEqual(City.restore(JSON.parse(JSON.stringify(s)),now+30*DAY),s);
assert.equal(City.advance(s,now+365*DAY,335),335);assert.equal(money(s),total);assert.ok(s.projects.slice(0,5).every(City.done));assert.ok(City.actorSpecs(s).length>City.catalog.length);for(const a of Object.values(s.actors)){assert.ok(a.cash>=0);assert.ok(Object.values(a.stock).every(n=>n>=0));}
const p=City.seed(now),beforePlayer=money(p),shop=City.catalog.find(c=>c.name==="Supermarket").id;
City.playerAction(p,"enable",null,null,now);City.playerAction(p,"job",shop,null,now);City.playerAction(p,"start",shop,null,now);City.playerAction(p,"finish",shop,null,now+8*3600000);City.playerAction(p,"buy",shop,"bread",now+8*3600000);
assert.equal(p.player.goods.bread,1);assert.equal(p.player.started,null);assert.equal(money(p),beforePlayer);
const E=worldEngine({population:false}),baseline=E.roads.length,memory=new Map();
const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const city=City.install(E,storage,now);
assert.equal(city.summary().placed,City.catalog.length,'every catalog type needs a real parcel');
assert.equal(E.roads.length,baseline,'existing road IDs must remain intact');
for(const spec of City.catalog){const site=city.placed.get(spec.id);assert.ok(site.buildings.length&&E.urbanSitesNear(site.x+site.w/2,site.y+site.h/2,10).includes(site));assert.ok(E.gpsSiteTarget(site.id,E.defaultVehicle));}
const first=city.placed.get(City.catalog[0].id);
const same=City.install(E,storage,now);assert.equal(same.placed.get(City.catalog[0].id),first,'idempotent map placement');
console.log('PASS '+City.catalog.length+' unique parcels, five contractors, conserved cash, nonnegative inventory and GPS targets');

const KEY='trenerki-city-economy-v1',BACKUP=KEY+'-backup',journal=new Map(),disk={getItem:k=>journal.get(k)??null,setItem:(k,v)=>journal.set(k,v)};
let live=City.install(E,disk,now);
const geometry=s=>[...s.placed].map(([id,p])=>[id,p.x,p.y,p.w,p.h,p.economyRoad,p.economyU]);
const initialGeometry=geometry(live);
live.action("enable",null,null,now);
for(let day=1;day<=30;day++){const at=now+day*DAY;live.update(at);const expected=JSON.parse(JSON.stringify(live.state)),savedGeometry=geometry(live);const next=City.install(E,disk,at);assert.deepEqual(geometry(next),savedGeometry);assert.deepEqual({...next.state,saveRevision:expected.saveRevision},expected);assert.equal(next.state.player.active,true);assert.equal(next.summary().placed,313);live=next;}
assert.deepEqual(geometry(live).slice(0,initialGeometry.length),initialGeometry);
const old=live,newer=City.install(E,disk,now+30*DAY),beforeConflict=journal.get(KEY);old.action("enable",null,null,now+30*DAY);assert.equal(old.saveStatus(),"conflict");assert.equal(journal.get(KEY),beforeConflict);
const good=JSON.parse(journal.get(KEY));journal.set(KEY,"{broken");const recovered=City.install(E,disk,now+30*DAY);assert.equal(recovered.state.day,good.day);assert.equal(recovered.state.player.active,true);assert.deepEqual(recovered.state.projects,good.projects);assert.equal(JSON.parse(journal.get(KEY)).saveRevision,JSON.parse(journal.get(BACKUP)).saveRevision);
journal.set(KEY,"bad");journal.set(BACKUP,"bad");assert.throws(()=>City.install(E,disk,now+30*DAY));assert.equal(journal.get(KEY),"bad");assert.equal(journal.get(BACKUP),"bad");
console.log('PASS 30 reloads, same locations, financial state, stale tab and damaged save protection');
