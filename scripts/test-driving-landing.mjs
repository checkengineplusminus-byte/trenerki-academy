import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const landing=read('public/academy/driving-academy.html');
const index=read('public/academy/index.html');
const art=fs.readFileSync(new URL('../public/academy/assets/driving-owidz-rain-20261202.webp',import.meta.url));
assert.ok(landing.includes('href="/driving?mode=journey"'));
assert.ok(landing.includes('src="/academy/assets/driving-owidz-rain-20261202.webp?v=08699c41"'));
assert.ok(!index.includes('class="driving-feature-card"')&&index.includes("id:'driving-academy',title:'Driving Academy'")&&index.includes('src="/academy/assets/driving-owidz-rain-20261202.webp?v=08699c41"'));
assert.ok(landing.includes('grid-template-columns:minmax(270px,.83fr) minmax(0,1.35fr)'));
assert.ok(landing.includes('@media(max-width:760px)')&&landing.includes('grid-template-columns:1fr'));
assert.ok(!landing.includes('class="details"')&&!landing.includes('<svg viewBox="0 0 360 144"'));
assert.ok(landing.includes('weryfikacji serwerowej')&&landing.includes('nie jest jeszcze aktywne'));
assert.equal(art.toString('ascii',0,4),'RIFF');
assert.equal(art.toString('ascii',8,12),'WEBP');
assert.equal(art.readUInt32LE(4)+8,art.length);
assert.equal(art.toString('ascii',12,16),'VP8 ');
assert.equal(art.readUInt16LE(26)&16383,1600);
assert.equal(art.readUInt16LE(28)&16383,900);
assert.ok(landing.includes('width="1600" height="900"')&&index.includes('width="1600" height="900"'));
assert.ok(landing.includes('https://trenerki.com/academy/assets/driving-owidz-rain-20261202.webp'));
assert.ok(landing.includes('przy znaku Owidz w deszczu i mgle'));
for(const m of landing.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
console.log('PASS: Driving Academy landing, desktop/mobile layout, shared high-resolution photo, entry link and reward disclosure.');
assert.match(index, /data-course-photo="driving-academy"[^>]+loading="lazy"/);
assert.match(landing, /<img src="\/academy\/assets\/driving-owidz-rain-20261202\.webp\?v=08699c41"[^>]*loading="eager"/);
if(process.argv.includes('--live')){
 const base='https://trenerki.com',asset='/academy/assets/driving-owidz-rain-20261202.webp?v=08699c41',expected=createHash('sha256').update(art).digest('hex');
 const get=async path=>{const res=await fetch(base+path,{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(20000)});assert.equal(res.status,200,path+' HTTP '+res.status);return res;};
 let verified=false,last;
 for(let attempt=0;attempt<24;attempt++){
  try{
   const [i,l,p]=await Promise.all([get('/academy/index.html'),get('/academy/driving-academy.html'),get(asset)]);
   const catalogue=await i.text();
   assert(catalogue.includes('data-course-photo="driving-academy"')&&catalogue.includes('src="'+asset+'"'));
   for(const [name,html] of [['landing',await l.text()]]){
    assert(html.includes('src="'+asset+'"'),name+' still serving the previous image');
    assert.match(html,/<img src="\/academy\/assets\/driving-owidz-rain-20261202\.webp\?v=08699c41"[^>]*loading="eager"/,name+' eager image missing');
   }
   assert.match(p.headers.get('content-type')||'',/^image\/webp\b/i);
   assert.equal(createHash('sha256').update(Buffer.from(await p.arrayBuffer())).digest('hex'),expected,'Public image bytes differ');
   console.log('LIVE PASS: catalogue and Driving Academy serve the approved 1600x900 image; exact public image bytes verified.');
   verified=true;break;
  }catch(error){last=error;console.log('LIVE attempt '+(attempt+1)+': '+error.message);if(attempt<23)await new Promise(r=>setTimeout(r,10000));}
 }
 if(!verified)throw last;
}
