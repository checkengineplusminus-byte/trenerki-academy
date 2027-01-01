import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const hash=content=>createHash('sha256').update(content).digest('hex');
const authoredFiles=['driving-authored-mesh','driving-authored-renderer','driving-world-gpu','driving-practical-exam','driving-practical-routes','driving-practical-visuals','driving-player','driving-careers','driving-dispatch','driving-street-visuals','driving-wheel','driving-activities','driving-shifts','driving-shift-ui','driving-paint','driving-junior','driving-needs','driving-roadside-visuals','driving-atlas','driving-residents','driving-life-ui','driving-audio'];
const digest=createHash('sha256').update(readFileSync(new URL('../public/academy/driving-world.html',import.meta.url))).update('\0').update(readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url)));
for(const name of authoredFiles)digest.update('\0').update(readFileSync(new URL('../public/academy/'+name+'.js',import.meta.url)));
const expected=digest.digest('hex');
const origin='https://trenerki.com';
const get=async path=>{
 const res=await fetch(origin+path+(path.includes('?')?'&':'?')+'release-check='+Date.now(),{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(20000),redirect:'error'});
 assert.equal(res.status,200,path+' HTTP '+res.status);
 return res;
};
const attempts=Number(process.env.RELEASE_CHECK_ATTEMPTS||24);
let last;
for(let i=0;i<attempts;i++){
 try{
  const manifest=await (await get('/academy/driving-release.json')).json();
  assert.equal(manifest.sourceHash,expected,'Production still serves a different driving source version');
  assert.match(manifest.version,/^[a-f0-9]{12}$/);
  assert.equal(manifest.path,'/academy/driving-world.'+manifest.version+'.html');
  const html=await (await get(manifest.path)).text();
  assert.ok(html.includes('id="driving-minimap"')&&html.includes('WRÓĆ DO JAZDY')&&html.includes('200 m')&&html.includes('Wersja: '+manifest.version),'Production HTML missing expected navigation UI');
  const normalized=html.replace(/<small id="release-version">Wersja: [^<]*<\/small>/,'<small id="release-version">Wersja: lokalna</small>');
  assert.equal(hash(normalized).slice(0,12),manifest.version,'HTML fingerprint mismatch');
  const engine=html.match(/src="\.\/(driving-world-engine\.([a-f0-9]{12})\.js)"/);
  assert.ok(engine,'Versioned driving engine missing');
  const bytes=Buffer.from(await (await get('/academy/'+engine[1])).arrayBuffer());
  assert.equal(hash(bytes).slice(0,12),engine[2],'Production engine fingerprint mismatch');
  for(const name of authoredFiles){
   const asset=html.match(new RegExp('src="\\./('+name+'\\.([a-f0-9]{12})\\.js)"'));
   assert.ok(asset,'Production driving module missing '+name);
   const data=Buffer.from(await (await get('/academy/'+asset[1])).arrayBuffer());
   assert.equal(hash(data).slice(0,12),asset[2],'Driving module fingerprint mismatch');
  }
  console.log('LIVE PASS: '+origin+manifest.path+' source '+expected+'; exact release HTML, engine, vehicle and world GPU modules verified.');
  process.exit(0);
 }catch(error){
  last=error;console.log('Production check '+(i+1)+'/'+attempts+': '+error.message);
  if(i+1<attempts)await new Promise(resolve=>setTimeout(resolve,20000));
 }
}
throw last;
