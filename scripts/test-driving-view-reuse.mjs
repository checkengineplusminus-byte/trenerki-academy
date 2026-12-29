import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
function testCode(start,end){
 const i=html.indexOf(start),j=html.indexOf(end,i+1);
 assert.ok(i>=0&&j>i);
 return html.slice(i,j);
}
const sample=new Function(testCode(' function rearViewSample(', ' const ownMirrorLayers=')+';return rearViewSample;')();
const fixture={stamp:'wall',sampleStamp:'wall@0',lights:[],probes:[{d:1600}]};
const key=(x,t,mirror=false,opts={})=>sample({...fixture,sampleStamp:'wall@'+x,...opts},x,0,t*8,t,.723,1,0,0,true,mirror);
assert.deepEqual(key(0,0),key(.7,.1),'retain straight view within a narrow sample');
assert.notDeepEqual(key(0,0),key(.7,.2),'still refresh wheel phase');
assert.deepEqual(key(0,0,true),key(.7,.2,true),'own mirror quarter has no wheel in view');
assert.notDeepEqual(key(0,0,true),key(3,.2,true),'distant reflection moves');
for(const opts of [{probes:[{d:4}]},{lights:[{power:.71}]}]){
 assert.notDeepEqual(key(0,0,false,opts),key(.7,.1,false,opts),'near lights or walls must track the original sample');
}
assert.notDeepEqual(key(0,0),key(0,0,false,{stamp:'wall2'}));
for(const distance of [0,.32,1.4,40]){
 const k=sample(fixture,0,0,distance,0,.8,.9,0,0,false,false);
 assert.deepEqual(k,['wall@0',Math.floor((distance/.32)%(Math.PI*2)*8/(Math.PI*2)),.8,.9,0,0]);
}
let creations=0;
const brush=new Function('document',testCode(' const citizenRasterPool=', ' function citizenOccluderFaces(')+';return spriteBrush;')({
 createElement:()=>({getContext(){creations++;return {canvas:this,createImageData(){}}}})
});
for(let i=1;i<=768;i++){
 const w=i,h=1+(i*7)%768,c=brush(w,h);
 assert.ok(c.canvas.width>w&&c.canvas.height>h,'sample border');
 assert.strictEqual(c,brush(h,w));
}
assert.ok(creations<=6);
assert.ok(brush(12,28).canvas.width<=33);
assert.ok(brush(168,63).canvas.width<=321);
console.log('PASS retained rear view, near reflection updates, full-quality phases and bounded pedestrian upload surfaces.');

const renderer=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
const transfers=renderer.slice(renderer.indexOf('let costlyCopies='),renderer.indexOf('function draw(env,x,y,a,m,L,W,H,color,player,actor)'));
const {preferRaster,recordTransfer}=new Function(transfers+';return {preferRaster,recordTransfer};')();
const drive={pressure:2,g:{v:9}};
for(const cost of [75,1,1,19,21])recordTransfer(drive,true,cost,100);
assert.equal(preferRaster(drive,true,110),false,'a shader compile does not disable the GPU');
recordTransfer({...drive,mirror:true},true,30,140);
assert.equal(preferRaster(drive,true,150),false);
recordTransfer(drive,true,17,180);
assert.equal(preferRaster(drive,true,190),true);
assert.equal(preferRaster({...drive,preview:true},true,200),false);
assert.equal(preferRaster({...drive,pressure:0},true,210),false);
assert.equal(preferRaster(drive,true,60000),true,'keep smooth presentation on the road');
assert.equal(preferRaster({...drive,g:{v:0}},true,60100),false);
for(let i=0;i<4;i++)recordTransfer(drive,false,2,61000);
assert.equal(preferRaster(drive,false,61005),true);
assert.equal(preferRaster(drive,true,61005),false);
assert.equal(preferRaster(drive,false,90000),false);
console.log('PASS isolated transfer budgets for player and traffic, stationary retry, garage and recovery.');
