import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../public/academy/driving-'+name,import.meta.url),'utf8');
const engine=source('world-engine.js'),renderer=source('authored-renderer.js');
const clip='const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));';
const motion=new Function(clip+'const ang=a=>Math.atan2(Math.sin(a),Math.cos(a));'+engine.slice(engine.indexOf(' function chassisMotion('),engine.indexOf(' function surfaceTick('))+'return chassisMotion;')();
const matrix=new Function(clip+renderer.slice(renderer.indexOf('function chassisMatrix('),renderer.indexOf('function projection('))+'return chassisMatrix;')();
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
let cases=0;
for(const type of ['motorcar','bus','hgv','quad'])for(const hz of [20,40,60,120])for(const direction of [-1,1])for(const speed of [6,17]){
 const body={},dt=1/hz,turn=direction*4*dt/speed;
 for(let i=0;i<hz;i++)motion(body,speed,speed,turn,dt,{type});
 assert.ok(direction*body.cornerRoll>.027&&Math.abs(body.cornerRoll)<.05);
 const B=matrix(I,body);
 assert.ok(B!==I&&B[6]*direction>0,'outer side compresses');
 assert.ok(Math.abs(B[9]*.38+B[13])<1e-6,'roll axis stays fixed');
 assert.equal(I[6],0,'wheel transform untouched');
 motion(body,speed,speed,-turn,dt,{type});
 assert.ok(body.cornerRoll*direction>0,'no instantaneous flip');
 for(let i=0;i<hz;i++)motion(body,speed,speed+4*dt,0,dt,{type});
 assert.ok(body.loadPitch<0&&Math.abs(body.cornerRoll)<.001);
 for(let i=0;i<2*hz;i++)motion(body,0,0,0,dt,{type});
 assert.equal(matrix(I,body),I);
 cases++;
}
for(const type of ['motorcycle','moped']){
 const body={};motion(body,12,10,.03,.025,{type});assert.equal(matrix(I,body),I);
}
console.log('PASS',cases,'cornering, reversal, braking and settling tests, plus motorcycle isolation');
