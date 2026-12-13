import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

// Private inputs, photographs, SQL payloads and learner text stay outside git.
// This command prepares files; it never connects to or changes a database.
const fixture = path.resolve(process.argv[2] || '');
assert(process.argv[2], 'Usage: node scripts/build-norway-photo-workpack.mjs /absolute/private-fixture');
const repository = path.resolve(import.meta.dirname, '..');
assert(fixture !== repository && !fixture.startsWith(repository + path.sep), 'Private fixture must be outside the repository');
const read = name => JSON.parse(fs.readFileSync(path.join(fixture, name), 'utf8'));
const write = (name, value) => fs.writeFileSync(path.join(fixture, name), typeof value === 'string' ? value : JSON.stringify(value));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const q = value => "'" + String(value).replaceAll("'", "''") + "'";
const json = value => q(JSON.stringify(value)) + '::jsonb';
const c = read('config.json');
assert.match(c.course_slug, /^no-[a-z0-9-]+$/);
assert(Number.isInteger(c.lesson_no) && c.lesson_no >= 1 && c.lesson_no <= 30);
assert.match(c.revision, /^[a-z0-9-]+$/);
assert.match(c.created, /^\d{4}-\d{2}-\d{2}$/);
const slug = q(c.course_slug), lesson = c.lesson_no;
const oldInput = read('old-meta.json'), old = Array.isArray(oldInput) ? oldInput[0] : oldInput;
const preserved = Array.isArray(oldInput) ? oldInput : [oldInput];
const firstNew = preserved.length + 1;
assert.deepEqual(preserved.map(p => p.photo_no), Array.from({length: preserved.length}, (_, i) => i + 1));
assert.equal(old.photo_no, 1);
for (const p of preserved) assert.equal(sha(Buffer.from(p.image_b64, 'base64')), p.served_sha256, 'Preserved photo hash');
const materials = read('materials.json');
const tasks = read('tasks.json');
const accepted = read('generation-results.json').sort((a, b) => a.n - b.n);
const reviews = read('visual-review.json');
assert.deepEqual(accepted.map(x => x.n), Array.from({length: 20 - preserved.length}, (_, i) => i + firstNew));
assert.equal(new Set(accepted.map(x => path.resolve(x.path))).size, accepted.length, 'Each photo requires its own source');
assert.deepEqual(materials.map(x => x.locale).sort(), ['en', 'nb', 'pl']);
const ready = path.join(fixture, 'ready');
fs.mkdirSync(ready, {recursive: true});
const labels = {}, photos = preserved.map(p => ({n: p.photo_no, width: p.width_px, height: p.height_px, labels: p.labels, image: p.image_b64.replace(/\s/g, '')}));
const sourceHashes = new Set(preserved.map(p => p.source_sha256));
for (const x of accepted) {
  const review = reviews.find(r => r.n === x.n);
  assert(review && review.source_full_size_viewed === true && review.accepted === true, 'Full source review required for photo ' + x.n);
  assert(review.no_visible_faces === true, 'Face review required');
  assert(x.prompt && x.goal && x.path, 'Exact generation prompt, purpose and source required');
  const source = fs.readFileSync(x.path), sourceSha = sha(source);
  assert(!sourceHashes.has(sourceSha), 'Duplicate source content');
  sourceHashes.add(sourceSha);
  const output = path.join(ready, x.n + '.webp');
  execFileSync('convert', [x.path, '-quality', '85', output]);
  const dimensions = execFileSync('identify', ['-format', '%w %h', output], {encoding: 'utf8'}).trim().split(' ').map(Number);
  assert(dimensions[0] >= 1024 && dimensions[1] >= 576, 'Image too small');
  labels[x.n] = {};
  for (const lang of ['pl', 'nb', 'en']) {
    assert.equal(tasks[lang].length, accepted.length);
    const [title, alt, question, answer, wrong, why] = tasks[lang][x.n - firstNew];
    for (const value of [title, alt, question, answer, why]) assert(value?.trim(), 'Missing localized task');
    if (x.n % 2 === 0) assert(wrong?.trim() && answer !== wrong, 'Choice alternatives');
    labels[x.n][lang] = {title, alt, check: x.n % 2 === 0 ? {q: question, yes: answer, no: wrong, why} : {q: question, answer, why}};
  }
  const bytes = fs.readFileSync(output);
  labels[x.n]._editorial = {generator: 'OpenAI ChatGPT image_gen', created: c.created, revision: c.revision,
    learning_goal: x.goal, prompt: x.prompt, source_file: path.basename(x.path), source_sha256: sourceSha,
    served_sha256: sha(bytes), visual_review: review, source_refs: c.source_refs};
  photos.push({n: x.n, width: dimensions[0], height: dimensions[1], labels: labels[x.n], image: bytes.toString('base64')});
}
const base = JSON.parse(fs.readFileSync(c.base_seed, 'utf8'));
const books = base.books.map(({lang, book}) => {
  const material = materials.find(x => x.locale === lang).material;
  assert.equal(book.lessons.length, 30);
  assert(book.lessons.some(x => x.n === lesson), 'Target lesson missing');
  const item = {n: lesson, stage: material.stage, title: material.title, body: material.body, goal: material.goal,
    scenario: material.scenario, steps: material.steps, tips: material.tips, facts: material.curiosity,
    mistakes: material.commonMistakes, exercise: material.exercise, homework: material.homework,
    checks: material.studyChecks, selfCheck: material.assessment, activities: material.activities,
    source: material.source, illustration: material.illustration, photoCount: 20};
  return {lang, book: {...book, lessons: book.lessons.map(x => x.n === lesson ? item : x)}};
});
assert.deepEqual(books.map(x => x.lang).sort(), ['en', 'nb', 'pl']);
const responses = {};
for (const lang of ['pl', 'nb', 'en']) {
  responses[lang] = {};
  for (const p of photos) if (p.n >= firstNew && p.n % 2 === 1) {
    responses[lang][p.n] = 'Synthetic reader persistence check: lesson ' + lesson + ', photo ' + p.n + ', locale ' + lang + '. No learning result is claimed.';
  }
}
write('photos.json', photos); write('labels.json', labels); write('responses.json', responses);
for (const {lang, book} of books) write('book-' + lang + '.json', book);
write('seed.json', {labels, old, books, responses});

// All preserved images act as optimistic concurrency guards. Existing
// conflicting rows prevent the entire batch; retries never overwrite a photo.
const lockName = q(c.course_slug + ':' + lesson + ':photos');
const guard = `p.course_slug=${slug} and p.lesson_no=${lesson} and (` + preserved.map(p => `(p.photo_no=${p.photo_no} and p.source_sha256=${q(p.source_sha256)} and encode(digest(p.image_webp,'sha256'),'hex')=${q(p.served_sha256)} and p.labels=${json(p.labels)} and p.width_px=${p.width_px} and p.height_px=${p.height_px} and p.motion_mp4 is null)`).join(' or ') + ')';
function batchSql(batch) {
  const payload = batch.map(p => ({photo_no: p.n, source_sha256: p.labels._editorial.source_sha256, labels: p.labels, image: p.image, width_px: p.width, height_px: p.height}));
  return `with locked as materialized (select pg_advisory_xact_lock(hashtextextended(${lockName},0))),
guard as materialized (select 1 from ta_norway_private.lesson_photos p,locked where ${guard} having count(*)=${preserved.length}),
incoming as materialized (select x.*,decode(x.image,'base64') bytes from jsonb_to_recordset(${json(payload)}) as x(photo_no int,source_sha256 text,labels jsonb,image text,width_px int,height_px int)),
mismatch as materialized (select i.photo_no from incoming i join ta_norway_private.lesson_photos p on p.course_slug=${slug} and p.lesson_no=${lesson} and p.photo_no=i.photo_no where p.source_sha256 is distinct from i.source_sha256 or p.labels is distinct from i.labels or p.image_webp is distinct from i.bytes or p.width_px is distinct from i.width_px or p.height_px is distinct from i.height_px or p.motion_mp4 is not null),
ins as (insert into ta_norway_private.lesson_photos(course_slug,lesson_no,photo_no,source_sha256,labels,image_webp,width_px,height_px,motion_mp4)
select ${slug},${lesson},i.photo_no,i.source_sha256,i.labels,i.bytes,i.width_px,i.height_px,null::bytea from incoming i,guard where not exists(select 1 from mismatch) on conflict do nothing returning photo_no)
select ${batch[0].n} batch_start,${batch.at(-1).n} batch_end,(select count(*) from guard)=1 guard_ok,(select count(*) from mismatch) conflicts,(select count(*) from ins) inserted;`;
}
const batches = []; let current = [];
for (const photo of photos.slice(preserved.length)) {
  const candidate = [...current, photo];
  // Shell transport caps a single result at 1 MiB before the SQL connector.
  if (current.length && Buffer.byteLength(batchSql(candidate)) > 800000) {batches.push(current); current = [photo];}
  else current = candidate;
}
if (current.length) batches.push(current);
for (let i = 0; i < batches.length; i++) {
  const sql = batchSql(batches[i]);
  assert(Buffer.byteLength(sql) < 950000, 'Batch exceeds transport limit');
  write('batch-' + (i + 1) + '.sql', sql);
}
write('batches.json', batches.map((b, i) => ({file: 'batch-' + (i + 1) + '.sql', first: b[0].n, last: b.at(-1).n, count: b.length, bytes: Buffer.byteLength(batchSql(b))})));
const expected = photos.map(p => `(${p.n},${q(p.labels._editorial?.source_sha256 || preserved.find(o => o.photo_no === p.n).source_sha256)},${q(p.labels._editorial?.served_sha256 || preserved.find(o => o.photo_no === p.n).served_sha256)},${json(p.labels)},${p.width},${p.height})`).join(',');
write('verify.sql', `with expected(photo_no,source_sha,served_sha,labels,w,h) as (values ${expected}), actual as (select * from ta_norway_private.lesson_photos where course_slug=${slug} and lesson_no=${lesson})
select (select count(*) from actual) photo_count,
(select count(*) from expected e left join actual a using(photo_no) where a.photo_no is null or a.source_sha256 is distinct from e.source_sha or encode(digest(a.image_webp,'sha256'),'hex') is distinct from e.served_sha or a.labels is distinct from e.labels or a.width_px is distinct from e.w or a.height_px is distinct from e.h) mismatches,
(select encode(digest(string_agg(source_sha256||encode(digest(image_webp,'sha256'),'hex')||labels::text,'' order by photo_no),'sha256'),'hex') from actual) lesson_digest,
(select count(*) from ta_norway_private.lesson_photos) total_photos,
(select count(*) from ta_norway_private.lesson_photos where course_slug=${slug}) course_photos,
(select count(*) from (select course_slug,lesson_no from ta_norway_private.lesson_photos group by 1,2 having count(*)>=20) z) lessons_at_20,
(select encode(digest(string_agg(course_slug||':'||lesson_no||':'||photo_no||':'||source_sha256||':'||encode(digest(image_webp,'sha256'),'hex'),'' order by course_slug,lesson_no,photo_no),'sha256'),'hex') from ta_norway_private.lesson_photos) global_digest;`);
const metadataRows = [];
for (const lang of ['pl', 'nb', 'en']) for (const p of photos) metadataRows.push(`(${q(lang)},${p.n},${json(p.labels[lang])},${p.width},${p.height},${q(p.labels._editorial?.served_sha256 || preserved.find(o => o.photo_no === p.n).served_sha256)})`);
write('reader.sql', `begin;
select set_config('request.jwt.claim.sub',(select user_id::text from public.ta_admins where role='owner' limit 1),true);
set local role authenticated;
with expected(lang,n,label,w,h,hash) as (values ${metadataRows.join(',')}),
metadata as (select l.lang,j from (values ('pl'),('nb'),('en')) l(lang) cross join lateral jsonb_array_elements(public.ta_no_library_photos(${slug},${lesson},l.lang,null)) j),
files as (select e.lang,e.n,encode(digest(decode(public.ta_no_library_photos(${slug},${lesson},e.lang,e.n)#>>'{}','base64'),'sha256'),'hex') hash from expected e),
books as (select l.lang,public.ta_no_course_library(${slug},l.lang) b from (values ('pl'),('nb'),('en')) l(lang))
select (select count(*) from metadata) metadata_count,
(select count(*) from metadata m join expected e on e.lang=m.lang and e.n=(m.j->>'n')::int where m.j->>'title'=e.label->>'title' and m.j->>'alt'=e.label->>'alt' and coalesce(m.j->'check','null'::jsonb)=coalesce(e.label->'check','null'::jsonb) and (m.j->>'width')::int=e.w and (m.j->>'height')::int=e.h) matching_metadata,
(select count(*) from files f join expected e using(lang,n) where f.hash=e.hash) matching_files,
(select count(*) from books where jsonb_array_length(b->'lessons')=30 and (jsonb_path_query_first(b,'$.lessons[*] ? (@.n == ${lesson})')->>'photoCount')::int=20) matching_books,
has_function_privilege('anon','public.ta_no_library_photos(text,integer,text,integer)','EXECUTE') anon_photo_execute,
has_function_privilege('anon','public.ta_no_course_library(text,text)','EXECUTE') anon_library_execute;
rollback;`);
write('editorial.json', {type: 'photo_editorial_record', course_slug: c.course_slug, lesson_no: lesson, revision: c.revision, created: c.created,
  generator: 'OpenAI ChatGPT image_gen', source_refs: c.source_refs, preserved: preserved.map(({image_b64, ...p}) => p), accepted: photos.slice(preserved.length).map(p => ({photo_no: p.n, ...p.labels._editorial})),
  rejected: read('rejections-input.json'), human_acceptance: 'open', physical_device_acceptance: 'open'});
console.log(JSON.stringify({course: c.course_slug, lesson, photos: photos.length, preserved: preserved.length, new_photos: accepted.length, languages: 3, choice: accepted.filter(p => p.n % 2 === 0).length, written: accepted.filter(p => p.n % 2 === 1).length, batches: batches.length}));
