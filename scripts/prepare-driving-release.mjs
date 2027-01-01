import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {publishDrivingPage} from './driving-release-page.mjs';
import {ensureAcademyHelpLink} from './academy-help-links.mjs';

const require = createRequire(import.meta.url);
const academy = path.resolve('public/academy');
const files = ['driving-academy.html','driving.html','driving-world.html'];
function minifier() {
  try {return require('terser');} catch {}
  try {return createRequire(require.resolve('metro-minify-terser/package.json'))('terser');} catch {}
  return null;
}

async function prepareCode() {
  const terser=minifier();
  const ts=terser?null:require('typescript');
  for(const filename of files){
    const p=path.join(academy,filename);
    const html=fs.readFileSync(p,'utf8');
    const matches=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    if(!matches.length)throw Error('Missing inline game script: '+filename);
    let output=html;
    for(const match of matches){
      new vm.Script(match[1]);
      let js;
      if(terser){
        const result=await terser.minify(match[1],{ecma:2020,compress:{passes:1},mangle:true,sourceMap:false,format:{comments:false,inline_script:true}});
        js=result.code;
      }else{
        js=ts.transpileModule(match[1],{compilerOptions:{target:ts.ScriptTarget.ES2022,removeComments:true,sourceMap:false,inlineSourceMap:false,module:ts.ModuleKind.None}}).outputText;
      }
      // A minifier may remove a side-effect-free inline script completely.
      // Preserve an explicit no-op, but still reject missing or unsafe output.
      if(typeof js!=='string'||/<\/script/i.test(js)||/sourceMappingURL\s*=/.test(js))throw Error('Unsafe release JS: '+filename);
      if(js.trim()===''){console.log(filename+': empty optimized script preserved as a no-op');js=';';}
      new vm.Script(js);
      output=output.replace(match[0],()=>'<script>'+js+'</script>');
    }
    if(/raw\.githubusercontent\.com\/checkengineplusminus-byte\/trenerki-academy/.test(output))throw Error('Public source repository URL: '+filename);
    fs.writeFileSync(p,output);
    console.log(filename,terser?'minified (no source maps)':'comments stripped (no source maps; minifier unavailable)');
  }
}
// Restore links before versioning the immutable game page. The homepage has
// its own existing header shortcut, so do not add a second footer link there.
function addHelpLinks(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory())addHelpLinks(file);
  else if(entry.isFile()&&entry.name.endsWith('.html')&&file!==path.join(academy,'index.html')){
   const html=fs.readFileSync(file,'utf8'),next=ensureAcademyHelpLink(html,file);
   if(next!==html)fs.writeFileSync(file,next);
  }
 }
}
// Source fingerprint is independent of minification and can be compared against GitHub.
const authoredFiles=['driving-authored-mesh.js','driving-authored-renderer.js','driving-world-gpu.js','driving-practical-exam.js','driving-practical-routes.js','driving-practical-visuals.js','driving-player.js','driving-careers.js','driving-dispatch.js','driving-street-visuals.js','driving-wheel.js','driving-activities.js','driving-shifts.js','driving-shift-ui.js','driving-paint.js','driving-junior.js','driving-needs.js','driving-roadside-visuals.js','driving-atlas.js','driving-residents.js','driving-life-ui.js','driving-audio.js'];
const sourceDigest=createHash('sha256').update(fs.readFileSync(path.join(academy,'driving-world.html'))).update('\0').update(fs.readFileSync(path.join(academy,'driving-world-engine.js')));
for(const name of authoredFiles)sourceDigest.update('\0').update(fs.readFileSync(path.join(academy,name)));
const sourceHash=sourceDigest.digest('hex');
addHelpLinks(academy);
await prepareCode();
// This external script defines worldEngine for the game page. Preserve its
// global name while minifying its implementation. No external map imports.
const enginePath=path.join(academy,'driving-world-engine.js');
const engine=fs.readFileSync(enginePath,'utf8');
new vm.Script(engine);
const terser=minifier();
if(terser){
 const result=await terser.minify(engine,{ecma:2020,compress:{passes:1},mangle:{toplevel:false},sourceMap:false,format:{comments:false}});
 if(!result.code||/sourceMappingURL\s*=/.test(result.code))throw Error('Unsafe engine output');
 new vm.Script(result.code);
 fs.writeFileSync(enginePath,'/* © 2026 TRENERKI */\n'+result.code);
}else{
 const ts=require('typescript');
 const code=ts.transpileModule(engine,{compilerOptions:{target:ts.ScriptTarget.ES2022,removeComments:true,sourceMap:false,inlineSourceMap:false,module:ts.ModuleKind.None}}).outputText;
 new vm.Script(code);
 fs.writeFileSync(enginePath,'/* © 2026 TRENERKI */\n'+code);
}
// A hashed engine URL prevents an old cached engine from blanking the new HTML.
const packed=fs.readFileSync(enginePath),hash=createHash('sha256').update(packed).digest('hex').slice(0,12);
const versioned='driving-world-engine.'+hash+'.js';
fs.writeFileSync(path.join(academy,versioned),packed);
const worldPage=path.join(academy,'driving-world.html'),worldHTML=fs.readFileSync(worldPage,'utf8');
const engineRef=/src="\.\/driving-world-engine(?:\.[a-f0-9]{12})?\.js(?:\?[^"]*)?"/g;
if([...worldHTML.matchAll(engineRef)].length!==1)throw Error('Expected exactly one driving engine script');
let publishedHTML=worldHTML.replace(engineRef,'src="./'+versioned+'"');
for(const name of authoredFiles){
 const original=fs.readFileSync(path.join(academy,name),'utf8');new vm.Script(original);
 const packed=terser?(await terser.minify(original,{ecma:2020,compress:{passes:1},mangle:{toplevel:false},sourceMap:false,format:{comments:false}})).code:original;
 if(!packed)throw Error('Empty driving module '+name);new vm.Script(packed);
 const assetHash=createHash('sha256').update(packed).digest('hex').slice(0,12),stem=name.slice(0,-3),asset=stem+'.'+assetHash+'.js';
 fs.writeFileSync(path.join(academy,asset),packed);
 const ref=new RegExp('src="\\./'+stem+'(?:\\.[a-f0-9]{12})?\\.js(?:\\?[^"]*)?"','g');
 if([...publishedHTML.matchAll(ref)].length!==1)throw Error('Missing driving module reference '+name);
 publishedHTML=publishedHTML.replace(ref,'src="./'+asset+'"');
}
fs.writeFileSync(worldPage,publishedHTML);
const release=publishDrivingPage(academy,path.resolve('src/drivingRelease.json'),sourceHash);
console.log('Driving world ready: authored map; no external maps requested; engine '+hash+'; page '+release.path);

// Preserve old links, but never ship the obsolete network-dependent map game.
fs.writeFileSync(path.join(academy,'driving-poland.html'),'<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=/academy/driving-world.html"><title>Driving Academy</title></head><body><a href="/academy/driving-world.html">Otwórz nową autorską mapę</a><footer><a href="/pomoc">Pomoc</a></footer></body></html>');
