#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../public/academy/',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const manifest=JSON.parse(read('course-photo-manifest.json'));
const html=read('index.html').toString('utf8');
const intro=readFileSync(new URL('../src/CourseIntroPhoto.tsx',import.meta.url),'utf8');
const version=html.match(/coursePhotoSrc=file=>[^\n]*\?v=([^'"]+)/)?.[1];
assert(version&&intro.includes('?v='+version+"'"),'Cache versions must agree');
const hash=b=>createHash('sha256').update(b).digest('hex');
function dimensions(b){
 assert(b.length>=30&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP','Not WebP');
 assert.equal(b.readUInt32LE(4)+8,b.length,'Malformed or truncated RIFF');
 let frame=null,canvas=null;
 for(let p=12;p+8<=b.length;){
  const k=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4),s=p+8,e=s+n;
  assert(e<=b.length,'Truncated chunk');
  if(k==='VP8X'){assert(n>=10&&!(b[s]&2),'Invalid or animated VP8X');canvas=[1+b.readUIntLE(s+4,3),1+b.readUIntLE(s+7,3)]}
  if(k==='VP8 '){assert(n>=10&&b[s+3]===157&&b[s+4]===1&&b[s+5]===42,'Invalid VP8 frame');frame=[b.readUInt16LE(s+6)&16383,b.readUInt16LE(s+8)&16383]}
  if(k==='VP8L'){assert(n>=5&&b[s]===47,'Invalid VP8L frame');const bits=b.readUInt32LE(s+1);frame=[1+(bits&16383),1+((bits>>>14)&16383)]}
  p=e+(n&1);assert(p<=b.length,'Invalid padding');
 }
 assert(frame&&frame.every(x=>x>0),'Missing still frame');
 if(canvas)assert.deepEqual(canvas,frame,'Canvas/frame mismatch');
 return frame;
}
const records=[],backlog=[],errors=[],seen=new Map();
for(const [slug,p] of Object.entries(manifest.courses)){
 try{
  assert.equal(p.file,slug+'.webp','Invalid filename');
  assert(typeof p.alt==='string'&&p.alt.trim(),'Missing alt text');
  assert(['illustrated_inhouse','generated_inhouse'].includes(p.origin),'Unknown origin');
  const bytes=read('photos/'+p.file),[w,h]=dimensions(bytes),sha=hash(bytes);
  assert.equal(p.origin,'generated_inhouse','Course cover must be a generated photograph');
  assert.equal(p.visual_review?.faces_visible,false,'Missing no-faces visual review');
  assert.equal(p.visual_review?.sha256,sha,'Image changed after its visual review');
  assert.deepEqual([p.width,p.height],[w,h],'Incorrect manifest dimensions');
  assert(Math.abs(w/h-16/9)<0.025,'Non-16:9 cover');
  assert(!seen.has(sha),'Duplicate bytes: '+seen.get(sha));seen.set(sha,slug);
  const reasons=[];if(w<1200||h<675)reasons.push('below 1200x675');if(p.origin==='illustrated_inhouse')reasons.push('illustration awaiting photo');
  if(reasons.length)backlog.push({slug,width:w,height:h,origin:p.origin,reasons});
  records.push({slug,file:p.file,url:'photos/'+p.file,w,h,sha,bytes:bytes.length});
 }catch(e){errors.push(slug+': '+e.message)}
}
for(const [path,p] of Object.entries(manifest.supplemental||{})){
 try{
  assert.match(path,/^(?:covers\/norge\/no-[a-z0-9-]+-(800|1600)|assets\/driving-theory\/firstaid-nofaces)\.webp$/,'Invalid reviewed image path');
  const bytes=read(path),[w,h]=dimensions(bytes),sha=hash(bytes);
  assert.equal(p.visual_review?.faces_visible,false,'Missing no-faces visual review');
  assert.equal(p.visual_review?.sha256,sha,'Image changed after its visual review');
  assert.equal(w*9,h*16,'Reviewed image ratio');
  records.push({slug:path,file:path,url:path,w,h,sha,bytes:bytes.length});
 }catch(e){errors.push(path+': '+e.message)}
}
console.log(JSON.stringify({total:Object.keys(manifest.courses).length+Object.keys(manifest.supplemental||{}).length,courseCovers:Object.keys(manifest.courses).length,valid:records.length,remaining:backlog.length,lowResolution:backlog.filter(x=>x.width<1200||x.height<675).length,backlog,errors},null,2));
assert.equal(errors.length,0,'Cover integrity errors: '+errors.join('; '));
// The low-resolution legacy accounting cover is explicit debt, not HD.
assert(!backlog.some(x=>x.origin==='generated_inhouse'&&x.slug!=='ksiegowosc-od-podstaw'&&(x.width<1200||x.height<675)),'Generated cover below minimum');
if(process.argv.includes('--live')){
 const base='https://trenerki.com/academy/',sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const get=async url=>{const r=await fetch(url,{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,url+' HTTP '+r.status);return r};
 let current=false;
 for(let attempt=0;attempt<30;attempt++){
  try{const [mr,hr]=await Promise.all([get(base+'course-photo-manifest.json'),get(base+'index.html')]);const remote=await mr.json(),page=await hr.text();if(JSON.stringify(remote)===JSON.stringify(manifest)&&page.includes('?v='+version)){current=true;break}}catch(e){console.log(e.message)}
  console.log('Awaiting matching production deployment, attempt '+(attempt+1));if(attempt<29)await sleep(15000);
 }
 assert(current,'Production deployment for this manifest/cache version NOT confirmed');
 const bad=[];
 for(let i=0;i<records.length;i+=6)await Promise.all(records.slice(i,i+6).map(async p=>{
  try{const r=await get(base+p.url+'?v='+encodeURIComponent(version));assert.match(r.headers.get('content-type')||'',/^image\/webp\b/i,'Wrong MIME');const b=Buffer.from(await r.arrayBuffer());assert.equal(hash(b),p.sha,'Public bytes differ');assert.deepEqual(dimensions(b),[p.w,p.h])}catch(e){bad.push(p.slug+': '+e.message)}
 }));
 assert.equal(bad.length,0,'Public cover errors: '+bad.join('; '));
 console.log('Production verified: '+records.length+' public WebP files match repository bytes.');
}
