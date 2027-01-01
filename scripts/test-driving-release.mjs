import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {publishDrivingPage} from './driving-release-page.mjs';
import {ensureAcademyHelpLink} from './academy-help-links.mjs';
const root=mkdtempSync(join(tmpdir(),'driving-release-'));
try{
 const page=join(root,'driving-world.html'),manifest=join(root,'manifest.json');
 const engine=code=>{const name='driving-world-engine.'+createHash('sha256').update(code).digest('hex').slice(0,12)+'.js';writeFileSync(join(root,name),code);return name;};
 const html=(name,ui='')=>'<script src="./'+name+'"></script><small id="release-version">Wersja: lokalna</small>'+ui;
 const firstEngine=engine('first');writeFileSync(page,html(firstEngine));
 const a=publishDrivingPage(root,manifest),first=readFileSync(join(root,a.path.split('/').at(-1)),'utf8');
 assert.match(a.path,/^\/academy\/driving-world\.[a-f0-9]{12}\.html$/);
 assert.equal(JSON.parse(readFileSync(manifest,'utf8')).path,a.path);
 assert.deepEqual(JSON.parse(readFileSync(join(root,'driving-release.json'),'utf8')),a);
 assert.ok(first.includes('Wersja: '+a.version)&&first.includes(firstEngine));
 assert.equal(readFileSync(page,'utf8'),first);
 assert.deepEqual(publishDrivingPage(root,manifest),a);
 const secondEngine=engine('second');writeFileSync(page,html(secondEngine));
 const b=publishDrivingPage(root,manifest);assert.notEqual(b.path,a.path);
 assert.equal(readFileSync(join(root,a.path.split('/').at(-1)),'utf8'),first);
 writeFileSync(page,html(secondEngine,'changed UI'));const sourceHash='a'.repeat(64),c=publishDrivingPage(root,manifest,sourceHash);assert.notEqual(c.path,b.path);
 assert.equal(JSON.parse(readFileSync(join(root,'driving-release.json'),'utf8')).sourceHash,sourceHash);
 assert.deepEqual(JSON.parse(readFileSync(manifest,'utf8')),JSON.parse(readFileSync(join(root,'driving-release.json'),'utf8')));
 // Changing only the world GPU bytes must change the immutable HTML URL.
 const gpuModule=code=>{const name='driving-world-gpu.'+createHash('sha256').update(code).digest('hex').slice(0,12)+'.js';writeFileSync(join(root,name),code);return '<script src="./'+name+'"></script>';};
 const gpuA=gpuModule('first GPU'),gpuB=gpuModule('second GPU');
 writeFileSync(page,html(secondEngine,gpuA));const gpuReleaseA=publishDrivingPage(root,manifest);
 writeFileSync(page,html(secondEngine,gpuB));const gpuReleaseB=publishDrivingPage(root,manifest);
 assert.notEqual(gpuReleaseA.path,gpuReleaseB.path);
 assert.ok(readFileSync(join(root,gpuReleaseA.path.split('/').at(-1)),'utf8').includes(gpuA));
 const gpuFile=gpuB.match(/src="\.\/([^"]+)"/)[1];
 writeFileSync(join(root,gpuFile),'corrupted GPU');assert.throws(()=>publishDrivingPage(root,manifest),/World GPU fingerprint mismatch/);
 writeFileSync(page,html(secondEngine,'<script src="./driving-world-gpu.js?v=old"></script>'));assert.throws(()=>publishDrivingPage(root,manifest),/Missing versioned world GPU module/);
 writeFileSync(page,html(secondEngine));
 console.log('PASS: GPU-only release version change, old immutable page, rejection of corrupted and unversioned GPU assets.');
 for(const stem of ['driving-player','driving-careers','driving-dispatch','driving-street-visuals','driving-wheel','driving-activities','driving-shifts','driving-shift-ui','driving-paint','driving-junior','driving-needs','driving-roadside-visuals','driving-atlas','driving-residents','driving-life-ui','driving-audio','driving-practical-exam','driving-practical-routes','driving-practical-visuals']){
  const content='module '+stem,name=stem+'.'+createHash('sha256').update(content).digest('hex').slice(0,12)+'.js';
  writeFileSync(join(root,name),content);writeFileSync(page,html(secondEngine,'<script src="./'+name+'"></script>'));
  const released=publishDrivingPage(root,manifest);assert.ok(readFileSync(join(root,released.path.split('/').at(-1)),'utf8').includes(name));
  writeFileSync(join(root,name),content+' corrupted');assert.throws(()=>publishDrivingPage(root,manifest),/Progression module fingerprint mismatch/);
  writeFileSync(page,html(secondEngine,'<script src="./'+stem+'.js"></script>'));assert.throws(()=>publishDrivingPage(root,manifest),/Missing versioned progression module/);
 }
 console.log('PASS: progression modules reject stale, mutable and corrupt release assets.');
 writeFileSync(page,html(secondEngine));
 writeFileSync(join(root,secondEngine),'corrupted');assert.throws(()=>publishDrivingPage(root,manifest),/fingerprint mismatch/);
 console.log('PASS: immutable driving HTML, manifest, visible release, engine and UI changes, idempotence, integrity (9 assertions).');
}finally{rmSync(root,{recursive:true,force:true});}

// Help links survive packaging without adding a footer to the driving canvas.
for(const [html,path] of [["<html lang=\"pl\"><body><footer>© Test</footer></body></html>","test.html"],["<html lang=\"nb\"><body><main>Test</main></body></html>","norge/nb.html"],["<html><body><section id=\"settings-panel\"><small id=\"release-version\">Wersja: lokalna</small></section></body></html>","driving-world.html"],["<html lang=\"en\"><body><footer><a href=\"/pomoc\">Help</a></footer></body></html>","en.html"]]){
 const out=ensureAcademyHelpLink(html,path);
 assert.match(out,/<footer\b[^>]*>.*href="\/pomoc"/s);
 assert.equal(ensureAcademyHelpLink(out,path),out);
 if(path==='driving-world.html')assert.match(out,/<section id="settings-panel"><footer[^>]*>.*?<\/footer><small id="release-version">/s);
}
console.log('PASS: static support links and fullscreen settings placement, idempotent.');
