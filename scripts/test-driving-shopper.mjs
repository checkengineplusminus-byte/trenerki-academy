// Real sidewalk activity 54. Hold the camera on the walker across the
// empty time slot and the next resident assignment at the same address.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/academy/driving-residents.js';
import worldEngine from '../public/academy/driving-world-engine.js';
const D=globalThis.DrivingDaily,E=worldEngine({population:false});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {citizenProfile,citizenMesh,visualCitizen}=new Function('E',
 part(' function citizenHash(',' function uniqueCitizens(')+part(' function citizenMesh(',' function citizenProjectedFaces(')+
 'return {citizenProfile,citizenMesh,visualCitizen};')(E);
const g=E.fresh(),weather={rain:0,wet:0};
Object.assign(g,{x:14012.54,y:22264.99994,a:3.8123889803846898,v:0});
const place=D.placesNear(E,g.x,g.y,98).find(p=>p.key==='r233-2--1');
assert.ok(place);
process.env.TZ='Europe/Oslo';
const now=Date.parse('2027-01-01T11:45:00Z')/1000;
let end;
for(let sec=0;sec<720;sec+=8){
 const job=D.schedule(place,now+sec,weather);
 if(job?.id===54){end=now+sec+job.duration*(1-job.u);break;}
}
assert.ok(Number.isFinite(end));
const daily=D.create(E,citizenProfile,true),id='daily-'+place.key+'-0';
let prior,look,continued=0,maxStep=0;
for(let i=-56;i<=80;i++){
 g.worldT=end+i/20;
 const frame=daily.snapshot(g,weather),person=frame.people.filter(q=>q.id===id);
 assert.equal(person.length,1,'lost or duplicated walker at '+i);
 const p=person[0],visual=visualCitizen(p,g.worldT);
 assert.deepEqual(p.bags,[-1,1]);
 assert.equal(p.daily,54);
 if(i>0){
  assert.ok(frame.jobs.get(place.key)?.job.u>1);
  continued++;
 }
 const outfit=JSON.stringify([p.residentId,p.outfitId,citizenProfile(p)]);
 if(look)assert.equal(outfit,look);
 look=outfit;
 if(prior){
  const step=Math.hypot(p.x-prior.x,p.y-prior.y);
  assert.ok(step<.14,'discontinuous root movement '+step+' at '+i);
  maxStep=Math.max(maxStep,step);
 }
 prior=p;
 const colors=new Set();
 citizenMesh(visual,g.worldT,[6,18,36,72][(i+56)%4],(x,y,z)=>x-z,(_,c)=>colors.add(c),c=>c,1);
 for(const c of ['#be9959','#779b8a','#dbcaa3',citizenProfile(p).cloth])assert.ok(colors.has(c),'lost garment or handle '+c);
}
assert.equal(continued,80);
assert.notEqual(D.schedule(place,g.worldT,weather)?.id,54);
console.log('PASS 137 shopper frames, same two bags and clothes across schedule boundary',{end,maxStep,continued});
