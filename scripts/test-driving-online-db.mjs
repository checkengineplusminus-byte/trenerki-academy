// Isolated PostgreSQL/WASM security test. No network or production credentials.
// npm install --prefix /tmp/drive-online-qa @electric-sql/pglite@0.3.14
// DRIVE_PGLITE_PATH=/tmp/drive-online-qa/node_modules/@electric-sql/pglite node scripts/test-driving-online-db.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {PGlite}=require(process.env.DRIVE_PGLITE_PATH||'@electric-sql/pglite');
const db=new PGlite();
const alice='11111111-1111-4111-8111-111111111111',bob='22222222-2222-4222-8222-222222222222';
const sa='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sb='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
 await db.exec(readFileSync(new URL('../database/patches/20261214_drive_nearby_sessions.sql',import.meta.url),'utf8'));
 await db.query('insert into auth.users(id) values ($1),($2)',[alice,bob]);
 const as=async(id,role='authenticated')=>{await db.exec('reset role;set role '+role);await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);};
 const owner=()=>db.exec('reset role');
 const age=async(id,seconds=2)=>{await owner();await db.query("update public.ta_drive_sessions set updated_at=clock_timestamp()-($2::text||' seconds')::interval where user_id=$1",[id,String(seconds)]);await as(id);};
 const sync=async(session,seq=1,opts={})=>(await db.query('select public.ta_drive_session_sync($1,$2,$3,$4,$5,$6,$7,$8,$9) as data',[session,seq,opts.world??'3-8',opts.x??14000,opts.y??22450,opts.a??0,opts.v??5,opts.vehicle??7,opts.onFoot??false])).rows[0].data;
 const denied=async(fn,label)=>{await assert.rejects(fn,e=>e.code==='42501',label);};

 await as(null,'anon');await denied(()=>sync(sa),'anonymous RPC denied');
 await as(null);await denied(()=>sync(sa),'missing JWT denied even with authenticated role');
 await as(alice);
 for(const query of ['select * from public.ta_drive_sessions','insert into public.ta_drive_sessions(user_id) values (auth.uid())','update public.ta_drive_sessions set x=0','delete from public.ta_drive_sessions'])await denied(()=>db.query(query),'direct table access denied');
 for(const bad of [{x:-1},{y:100001},{a:10},{v:91},{onFoot:true,v:8},{vehicle:256},{world:'<script>'},{x:NaN},{y:Infinity}])assert.equal((await sync(sa,1,bad)).error,'invalid-pose');
 const initial=await sync(sa);assert.equal(initial.ok,true);assert.equal(initial.selfId,sa);assert.deepEqual(initial.peers,[]);assert.ok(initial.serverTime>1e9);
 assert.equal((await sync(sa)).error,'stale-sequence');
 assert.equal((await sync(sa,2)).error,'rate-limit');
 assert.equal((await sync(sb,2)).error,'another-session');
 await age(alice);assert.equal((await sync(sa,2,{x:99999})).error,'movement-bound');
 assert.equal((await sync(sa,2,{world:'different'})).error,'world-changed');
 assert.equal((await sync(sa,2,{x:14005})).ok,true);
 await as(bob);await assert.rejects(()=>sync(sa),e=>e.code==='23505','cannot copy another session identity');
 const joined=await sync(sb,1,{x:14030});assert.equal(joined.ok,true);assert.equal(joined.peers.length,1);assert.equal(joined.peers[0].id,sa);assert.match(joined.peers[0].name,/^Kierowca-[A-F0-9]{6}$/);
 assert.ok(!JSON.stringify(joined).includes(alice)&&!JSON.stringify(joined).includes(bob),'auth IDs are absent from response');
 await age(bob);assert.equal((await sync(sb,2,{x:14040})).peers.length,1);
 await age(bob,20);assert.equal((await sync(sb,3,{x:17000})).peers.length,0,'distance bound filters players');
 await age(bob,20);assert.equal((await sync(sb,4,{world:'3-9',x:14030})).peers.length,0,'different worlds do not share presence');
 await as(alice);await db.query('select public.ta_drive_session_leave($1)',[sb]);
 await owner();assert.equal((await db.query('select count(*)::int as n from public.ta_drive_sessions')).rows[0].n,2,'cannot leave another account session');
 await age(alice,20);assert.equal((await sync('cccccccc-cccc-4ccc-8ccc-cccccccccccc',1)).ok,true,'expired tab can be replaced');
 await db.query('select public.ta_drive_session_leave($1)',['cccccccc-cccc-4ccc-8ccc-cccccccccccc']);
 await owner();assert.equal((await db.query('select count(*)::int as n from public.ta_drive_sessions where user_id=$1',[alice])).rows[0].n,0);

 // Many real sessions still return a deterministic, bounded nearby set.
 for(let i=1;i<=40;i++){
  const suffix=String(i).padStart(12,'0'),id='33333333-3333-4333-8333-'+suffix,session='dddddddd-dddd-4ddd-8ddd-'+suffix;
  await owner();await db.query('insert into auth.users(id) values ($1)',[id]);await as(id);
  assert.equal((await sync(session,1,{x:14000+i})).ok,true);
 }
 await as(alice);const many=await sync(sa);assert.equal(many.peers.length,32);assert.equal(new Set(many.peers.map(p=>p.id)).size,32);assert.ok(many.peers.every(p=>Math.hypot(p.x-14000,p.y-22450)<=1000));
 const grants=await db.query("select has_table_privilege('authenticated','public.ta_drive_sessions','select') as can_select,has_function_privilege('anon','public.ta_drive_session_leave(uuid)','execute') as anon_execute");
 assert.deepEqual(grants.rows[0],{can_select:false,anon_execute:false});
 console.log('PASS isolated PostgreSQL: anonymous/JWT denial, RLS/privileges, 2 authenticated users, finite bounds, frequency, sequence, tab ownership, identity spoof rejection, proximity/world isolation, expiry, leave and 32-peer cap');
}finally{await db.close();}
