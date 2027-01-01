import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),s=E.bankStep;
let checks=0,high=0;
for(const id of [8165,8351,8168,9043]){
 const road=E.roads[id];
 for(let d=0;d<road.len;d+=4){
  for(const offset of [-1,0,1]){
   const p=E.lane(road,1,d,offset*(road.width*.5+1));
   assert.equal(E.mountainBank(p.x,p.y),0);
   checks++;
  }
  const p=E.lane(road,1,d,60);
  const x=Math.floor(p.x/s)*s,y=Math.floor(p.y/s)*s;
  const a=E.mountainBank(x+s,y),b=E.mountainBank(x,y+s);
  assert.ok(Math.abs(E.mountainBank(x+s/2,y+s/2)-(a+b)/2)<1e-8);
  high=Math.max(high,a,b);
 }
}
assert.ok(high>5 && E.mountainBank(14000,17000)===0);
console.log('PASS road and shoulder clearance',checks,'highest sampled bank',high);
