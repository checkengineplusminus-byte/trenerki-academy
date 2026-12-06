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
