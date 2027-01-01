import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// Publish an immutable HTML URL as well as the content-addressed engine.
// A fixed iframe URL can otherwise retain an old HTML/engine pair in Safari.
export function publishDrivingPage(academy,manifestPath,sourceHash){
 const world=join(academy,'driving-world.html');
 const html=readFileSync(world,'utf8');
 const refs=[...html.matchAll(/src="\.\/(driving-world-engine\.([a-f0-9]{12})\.js)"/g)];
 if(refs.length!==1||!existsSync(join(academy,refs[0][1])))throw Error('Missing versioned driving engine');
 const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,12);
 if(hash(readFileSync(join(academy,refs[0][1])))!==refs[0][2])throw Error('Driving engine fingerprint mismatch');
 // A world-GPU reference is optional for older releases, but never mutable.
 const gpuRefs=[...html.matchAll(/src="\.\/(driving-world-gpu[^"]*\.js(?:\?[^"]*)?)"/g)];
 if(gpuRefs.length){
  if(gpuRefs.length!==1)throw Error('Duplicate world GPU module');
  const gpu=gpuRefs[0][1].match(/^driving-world-gpu\.([a-f0-9]{12})\.js$/);
  if(!gpu||!existsSync(join(academy,gpuRefs[0][1])))throw Error('Missing versioned world GPU module');
  if(hash(readFileSync(join(academy,gpuRefs[0][1])))!==gpu[1])throw Error('World GPU fingerprint mismatch');
 }
 // Progression modules belong to the immutable release just like the engine.
 for(const stem of ['driving-player','driving-careers','driving-dispatch','driving-street-visuals','driving-wheel','driving-activities','driving-shifts','driving-shift-ui','driving-paint','driving-junior','driving-needs','driving-roadside-visuals','driving-atlas','driving-residents','driving-life-ui','driving-audio','driving-practical-exam','driving-practical-routes','driving-practical-visuals']){
  const refs=[...html.matchAll(new RegExp('src="\\./('+stem+'[^"/]*\\.js(?:\\?[^\"]*)?)"','g'))];
  if(!refs.length)continue; // Allow verification of historical releases.
  const version=refs[0][1].match(new RegExp('^'+stem+'\\.([a-f0-9]{12})\\.js$'));
  if(refs.length!==1||!version||!existsSync(join(academy,refs[0][1])))throw Error('Missing versioned progression module '+stem);
  if(hash(readFileSync(join(academy,refs[0][1])))!==version[1])throw Error('Progression module fingerprint mismatch '+stem);
 }
 const marker=/<small id="release-version">Wersja: [^<]*<\/small>/g;
 if([...html.matchAll(marker)].length!==1)throw Error('Missing driving release marker');
 const normalized=html.replace(marker,'<small id="release-version">Wersja: lokalna</small>');
 const version=hash(normalized),filename='driving-world.'+version+'.html';
 const output=normalized.replace(marker,'<small id="release-version">Wersja: '+version+'</small>');
 writeFileSync(join(academy,filename),output);
 writeFileSync(world,output);
 const manifest={path:'/academy/'+filename,version,...(sourceHash?{sourceHash}:{})};
 const manifestJSON=JSON.stringify(manifest,null,2)+'\n';
 writeFileSync(manifestPath,manifestJSON);
 writeFileSync(join(academy,'driving-release.json'),manifestJSON);
 return manifest;
}
