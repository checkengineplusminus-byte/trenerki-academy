#!/usr/bin/env node
// Verify the actual Expo export contains the Academy, all five icon sprites,
// and the interactive assets referenced from the catalog. Run AFTER expo export.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, existsSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {runInNewContext} from 'node:vm';
const root=resolve(process.argv[2]||'dist');
function required(relative){
 const file=join(root,relative);
 assert(existsSync(file),'Missing exported asset: '+relative);
 const data=readFileSync(file,'utf8');
 assert(data.length>100,'Empty exported asset: '+relative);
 return data;
}
const academy=required('academy/index.html');
required('academy/anielka-search.js');
const accountingOffer=required('academy/ksiegowosc-od-podstaw.html');
assert.match(accountingOffer,/<h1>Księgowość od podstaw<\/h1>/i);
assert.match(accountingOffer,/Faktury bez zgadywania/);
assert.match(accountingOffer,/CIEKAWOSTKA/);
assert.match(accountingOffer,/Kup kurs online/i);
assert.doesNotMatch(accountingOffer,/wczesny dostęp|wersja rozwojowa|w trakcie recenzji/i);
assert(!academy.includes('acct-feature-title'),'Accounting must not appear as a large homepage promotion');
assert(academy.includes('const ACCOUNTING_CATALOG='),'Accounting must be included as a regular category-only course card');
assert(required('academy/kategorie/biznes-i-praca.html').includes('/academy/ksiegowosc-od-podstaw.html'),'Accounting must be listed in the business course group');
required('academy/anielka-search.css');
required('academy/footer.css');
required('academy/app-footer.css');
const catalog=JSON.parse(academy.split('const COURSES=')[1].split('];')[0]+']');
assert.equal(catalog.length,81,'Expected 81 exported courses');
assert(academy.includes('class="course-icon-art"'),'Catalog does not preserve topic-specific fallback icons');
const photoManifest=JSON.parse(required('academy/course-photo-manifest.json'));
assert.equal(photoManifest.version,1,'Unsupported course photo manifest version');
const standaloneDefinitions=academy.slice(academy.indexOf('const ACCOUNTING_CATALOG='),academy.indexOf('const $='));
assert(standaloneDefinitions.includes('function publicCatalogCourses()'),'Missing public catalogue definitions');
const publicCourses=JSON.parse(runInNewContext('const COURSES='+JSON.stringify(catalog)+';'+standaloneDefinitions+';JSON.stringify(publicCatalogCourses())',{window:{}}));
const photographedCourses=publicCourses.filter(course=>course.id!=='driving-academy');
assert.equal(publicCourses.length,84,'Expected all public course cards, including Driving Academy, AI and accounting');
assert.deepEqual(Object.keys(photoManifest.courses).sort(),photographedCourses.map(course=>course.id).sort(),
 'Every regular public course, including AI and accounting, must have its own photo entry');
const photoDigests=new Set();
for(const course of photographedCourses){
 const photo=photoManifest.courses[course.id];
 if(course.iconBundle!==undefined)assert.equal(photo.iconBundle,course.iconBundle,'Incorrect fallback icon bundle for '+course.id);
 assert(typeof photo.alt==='string'&&photo.alt.trim(),'Missing photo description for '+course.id);
 assert(['generated_inhouse','illustrated_inhouse'].includes(photo.origin),'Only in-house cover artwork is allowed: '+course.id);
 assert(!photo.source&&!photo.license&&!photo.credits,'Remove obsolete external cover references: '+course.id);
 assert.equal(photo.file,course.id+'.webp','Unexpected photo filename for '+course.id);
 const image=readFileSync(join(root,'academy/photos',photo.file));
 assert(image.length>100&&image.toString('ascii',0,4)==='RIFF'&&image.toString('ascii',8,12)==='WEBP','Invalid WebP photo for '+course.id);
 const digest=createHash('sha256').update(image).digest('hex');
 assert.equal(photo.visual_review?.sha256,digest,'Cover differs from its visually reviewed file: '+course.id);
 assert.equal(photo.visual_review?.faces_visible,false,'Cover has no recorded review without visible faces: '+course.id);
 assert(!photoDigests.has(digest),'The same photo is used on more than one course: '+course.id);
 photoDigests.add(digest);
}
// Accounting is a separate official course card, not one of the original 81.
// Require its OWN generated image, never a reused stock photo or external URL.
const accountingPhoto=photoManifest.courses['ksiegowosc-od-podstaw'];
assert.equal(accountingPhoto.file,'ksiegowosc-od-podstaw.webp','Missing accounting photo filename');
assert.equal(accountingPhoto.origin,'generated_inhouse','Accounting thumbnail must be generated in-house');
assert(typeof accountingPhoto.alt==='string'&&/kalkulator/i.test(accountingPhoto.alt),
 'Accounting photo must have a descriptive alt');
assert(!('license' in accountingPhoto||'source_page' in accountingPhoto||'photographer' in accountingPhoto),
 'Accounting thumbnail must not depend on stock-photo metadata');
const accountingImage=readFileSync(join(root,'academy/photos',accountingPhoto.file));
assert(accountingImage.length>100&&accountingImage.toString('ascii',0,4)==='RIFF'&&
 accountingImage.toString('ascii',8,12)==='WEBP','Missing/broken generated accounting WebP');
const accountingDigest=createHash('sha256').update(accountingImage).digest('hex');
assert(photoDigests.has(accountingDigest),'Accounting thumbnail must be checked with every regular public course');
assert(!/^https?:\/\//.test(accountingPhoto.file),'Accounting thumbnail must not be an external URL');

assert(!academy.includes('<span class="card-emoji" role="img"'),'Obsolete emoji icons are still in use');
for(let i=1;i<=5;i++){
 const sprite=required('academy/course-icons-'+i+'.svg');
 const ids=[...sprite.matchAll(/<symbol id="course-([^"]+)"/g)];
 const courses=catalog.filter(c=>c.iconBundle===i);
 assert.equal(ids.length,courses.length,'Icon count in exported bundle '+i);
 for(const {id} of courses){
   assert(sprite.includes('id="course-'+id+'"'),'Course icon missing from exported bundle: '+id);
 }
}
required('academy/assets/craft-kolodziej.svg');
required('academy/assets/ciesla-dach.svg');
// The real AutoCAD training files and original-screen extracts must survive Expo export.
for(const file of ['autocad-triangle-lines.dxf','autocad-room-4000x3000.dxf','autocad-panel-A.dxf']){
 const dxf=required('academy/assets/'+file);
 assert(dxf.includes('9\n$INSUNITS\n70\n4\n'),'AutoCAD training DXF must use millimetres: '+file);
 assert(dxf.endsWith('0\nEOF\n'),'AutoCAD training DXF appears truncated: '+file);
}
for(const file of ['autocad-original-ribbon.png','autocad-original-tabs.png','autocad-original-command.png']){
 const path=join(root,'academy/assets',file);
 assert(existsSync(path),'Missing original Autodesk program screenshot: '+file);
 const png=readFileSync(path);
 assert(png.length>200&&png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'Broken original AutoCAD PNG: '+file);
}

const volunteerLanding=required('academy/kursy/zaufany-wolontariusz.html');
const volunteerLegacy=required('academy/kursy/zaufany-wolontariusz-nauka.html');
assert(!volunteerLanding.includes('bez konta'),'Volunteer landing promises access without an account');
assert(volunteerLegacy.includes('/materialy-wolontariusza'),'Legacy material URL must lead to authenticated materials');
assert(volunteerLegacy.length<4000&&!/<fieldset|data-answer|data-view|<textarea/.test(volunteerLegacy),
 'Private volunteer lessons and answers must not be shipped as public HTML');
console.log('✓ Expo export includes the academy catalog, search assets and course visuals');
console.log('✓ '+photoDigests.size+' distinct local course photos including the originally generated accounting image, with in-house SVG fallbacks');
console.log('✓ Reference illustrations for wooden wheel and timber roof included');
console.log('✓ All 3 real AutoCAD DXF drawings and 3 original interface screenshots are included in Expo export');
