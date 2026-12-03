import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'driving-theory-package-'));
try{
 fs.cpSync('public',path.join(root,'public'),{recursive:true});fs.mkdirSync(path.join(root,'scripts'));fs.mkdirSync(path.join(root,'src'));
 fs.copyFileSync('scripts/version-public-navigation-assets.mjs',path.join(root,'scripts/version-public-navigation-assets.mjs'));
 const run=spawnSync(process.execPath,['scripts/version-public-navigation-assets.mjs'],{cwd:root,encoding:'utf8'});assert.equal(run.status,0,run.stderr);
 const page=fs.readFileSync(path.join(root,'public/academy/driving-theory.html'),'utf8');
 for(const id of ['menu-toggle','exam-open','next-lesson','credits-open'])assert.match(page,new RegExp('<button\\b[^>]*id="'+id+'"'),'publication must retain functional theory control '+id);
 assert.match(page,/<div class="theory-header"/);assert.ok(!page.includes('class="ta-course-header"'),'lesson controls must not be replaced by a global marketing header');
 console.log('PASS production navigation preparation preserves the theory header, curriculum and exam controls');
 if(process.env.DRIVING_THEORY_RELEASE_FIXTURE)fs.cpSync(path.join(root,'public'),process.env.DRIVING_THEORY_RELEASE_FIXTURE,{recursive:true});
}finally{fs.rmSync(root,{recursive:true,force:true});}
