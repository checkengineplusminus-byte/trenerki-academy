// Read only public production resources. Keep served HTML and covers for independent parsing.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const official = 'https://trenerki.com';
const site = process.argv[3] || official;
const output = process.argv[2];
assert(output, 'A temporary output directory is required');
const root = fileURLToPath(new URL('../public', import.meta.url));
const manifest = JSON.parse(await readFile(join(root, 'academy/course-photo-manifest.json'))).courses;
const resources = [];
for (const [slug, cover] of Object.entries(manifest)) {
  const folder = slug === 'ksiegowosc-od-podstaw' ? '/academy/' : '/academy/kursy/';
  resources.push({path:folder + slug + '.html', type:'text/html', save:true});
  resources.push({path:'/academy/photos/' + cover.file, query:'?v=' + cover.visual_review.sha256.slice(0, 12), type:'image/webp', save:true});
}
const imageTypes = {'.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png'};
const norwegian = JSON.parse(await readFile(new URL('../content/norway-programme-cover-alt.json', import.meta.url)));
const assets = [];
for (const [slug, descriptions] of Object.entries(norwegian)) {
  for (const locale of Object.keys(descriptions)) resources.push({path:'/academy/norge/' + slug + '/' + locale + '.html', type:'text/html', save:true});
  for (const size of [800,1600]) assets.push({path:'/academy/covers/norge/' + slug + '-' + size + '.webp', type:'image/webp'});
}
for (const item of await readdir(join(root, 'academy/assets'), {withFileTypes:true})) {
  const ext = item.name.match(/\.(svg|webp|png)$/)?.[0];
  if (item.isFile() && ext) assets.push({path:'/academy/assets/' + item.name, type:imageTypes[ext]});
}
const signature = data => createHash('sha256').update(data).digest('hex');
async function get(resource) {
  const dest = site + resource.path + (resource.query || '');
  const response = await fetch(dest, {
    headers:{accept:resource.type, 'cache-control':'no-cache', 'user-agent':'Trenerki-Public-ReadOnly-Release-Audit/1.0'},
    signal:AbortSignal.timeout(30000), redirect:'error'
  });
  assert.equal(response.status, 200, resource.path + ' HTTP ' + response.status);
  assert.equal(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase(), resource.type, resource.path);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (resource.save) {
    const file = join(output, resource.path);
    await mkdir(dirname(file), {recursive:true});
    await writeFile(file, bytes);
  } else {
    assert.equal(signature(bytes), signature(await readFile(join(root, resource.path))), resource.path + ' content differs');
  }
}
const queue = [...resources, ...assets];
let next = 0;
await Promise.all(Array.from({length:8}, async () => {
  while (next < queue.length) await get(queue[next++]);
}));
console.log(resources.length + ' programme/cover resources and ' + assets.length + ' lesson and cover image files verified at ' + site);
