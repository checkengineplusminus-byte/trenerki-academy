import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const academy = path.resolve('public/academy');
const files = ['driving-academy.html','driving.html','driving-poland.html'];
const catalog = JSON.parse(fs.readFileSync(path.join(academy,'driving-exam-cities.json'),'utf8'));
const known = new Set(catalog.cities.map(c=>c.id));
const dest = path.join(academy,'driving-maps');
const env = {...process.env,GIT_TERMINAL_PROMPT:'0'};

function validateMaps(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  if (m.version!==1 || !Array.isArray(m.packs) || !m.packs.length) throw Error('No validated map packs');
  const used = new Set();
  for (const p of m.packs) {
    if (!known.has(p.id) || !/^[a-z0-9-]+$/.test(p.id) || used.has(p.id) || !Array.isArray(p.tiles) || !p.tiles.length) throw Error('Invalid city pack');
    used.add(p.id);
    for (const t of p.tiles) {
      if (typeof t.path!=='string' || !t.path.startsWith(p.id+'/') || !/^[a-z0-9-]+\/[0-2]-[0-2]\.json$/.test(t.path)) throw Error('Invalid tile path');
      const file = path.join(dir,t.path);
      if (!fs.lstatSync(file).isFile()) throw Error('Invalid tile file');
      const tile = JSON.parse(fs.readFileSync(file,'utf8'));
      if (!Array.isArray(tile.elements) || !tile.elements.some(e=>e.type==='way'&&Array.isArray(e.nodes)&&e.nodes.length>1)) throw Error('No roads in tile');
    }
  }
  if (!fs.readFileSync(path.join(dir,'LICENSE.txt'),'utf8').includes('OpenStreetMap')) throw Error('Missing ODbL attribution');
  return m;
}

function prepareMaps() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'driving-release-'));
  try {
    // Build-only git access. Never send a repository URL or credential to the browser.
    execFileSync('git',['fetch','--depth=1','origin','refs/heads/driving-map-packs'],{env,stdio:'pipe',timeout:180000});
    execFileSync('git',['archive','--format=tar','-o',path.join(tmp,'maps.tar'),'FETCH_HEAD','maps'],{env,stdio:'pipe',timeout:180000});
    execFileSync('tar',['-xf',path.join(tmp,'maps.tar'),'-C',tmp],{stdio:'pipe',timeout:180000});
    const src=path.join(tmp,'maps');
    const manifest=validateMaps(src);
    const stage=path.join(tmp,'publish');
    fs.mkdirSync(stage);
    for(const pack of manifest.packs) for(const tile of pack.tiles) {
      const target=path.join(stage,tile.path);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.copyFileSync(path.join(src,tile.path),target);
    }
    fs.writeFileSync(path.join(stage,'manifest.json'),JSON.stringify({version:1,created_utc:manifest.created_utc,attribution:manifest.attribution,license:'ODbL 1.0',pilot:true,packs:manifest.packs}));
    fs.copyFileSync(path.join(src,'LICENSE.txt'),path.join(stage,'LICENSE.txt'));
    validateMaps(stage);
    fs.rmSync(dest,{recursive:true,force:true});
    fs.cpSync(stage,dest,{recursive:true});
    console.log('Driving map packs ready:',manifest.packs.length,'/',known.size);
  } catch(err) {
    try {
      const m=validateMaps(dest);
      console.warn('Map branch unavailable; keeping validated local packs:',m.packs.length);
    } catch {
      fs.mkdirSync(dest,{recursive:true});
      fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({version:1,attribution:'© OpenStreetMap contributors — ODbL 1.0',license:'ODbL 1.0',packs:[],pilot:true}));
      fs.writeFileSync(path.join(dest,'LICENSE.txt'),'© OpenStreetMap contributors — ODbL 1.0\nhttps://www.openstreetmap.org/copyright\n');
      console.warn('No validated driving map packs available; training remains available.');
    }
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
}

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
      if(!js||/<\/script/i.test(js)||/sourceMappingURL\s*=/.test(js))throw Error('Unsafe release JS: '+filename);
      new vm.Script(js);
      output=output.replace(match[0],()=>'<script>'+js+'</script>');
    }
    if(/raw\.githubusercontent\.com\/checkengineplusminus-byte\/trenerki-academy/.test(output))throw Error('Public source repository URL: '+filename);
    fs.writeFileSync(p,output);
    console.log(filename,terser?'minified (no source maps)':'comments stripped (no source maps; minifier unavailable)');
  }
}
prepareMaps();
await prepareCode();
