import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanOnlinePose,cleanOnlineResponse,installDrivingOnlineBridge,ONLINE_INTERVAL_MS} from '../src/drivingOnline.mjs';

const self='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const origin='https://trenerki.com',epoch=1797240000000;
const pose={world:'3-8',x:14002,y:22450,a:1.1,v:8,vehicle:7,onFoot:false};
const peer={id:other,name:'Kierowca-A3B4C5',x:14012,y:22450,a:0,v:5,vehicle:8,onFoot:false,seenAt:epoch/1000};
const response=(peers=[peer])=>({ok:true,serverTime:epoch/1000,selfId:self,peers});
assert.deepEqual(cleanOnlinePose({...pose,email:'secret@example.invalid',points:999}),pose);
for(const bad of [null,{},...['x','y','a','v','vehicle'].flatMap(k=>[NaN,Infinity,'3',null].map(v=>({...pose,[k]:v}))),{...pose,x:-1},{...pose,y:100001},{...pose,world:'../users'},{...pose,vehicle:256},{...pose,onFoot:true,v:8},{...pose,onFoot:'false'}])assert.equal(cleanOnlinePose(bad),null);
assert.ok(Math.abs(cleanOnlinePose({...pose,a:7}).a)<Math.PI);
const clean=cleanOnlineResponse(response([null,peer,{...peer,id:self},{...peer,id:'bad'},{...peer,id:'33333333-3333-4333-8333-333333333333',name:'<script>alert(1)</script>'},{...peer,id:'44444444-4444-4444-8444-444444444444',x:pose.x+1001},{...peer,id:'55555555-5555-4555-8555-555555555555',seenAt:epoch/1000-16},{...peer,token:'secret'}]),pose);
assert.deepEqual(clean.peers,[peer],'filter null/duplicate/self/distant/stale/hostile rows and strip unexpected fields');
assert.equal(cleanOnlineResponse({...response(),serverTime:NaN},pose),null);

function rig(answer=()=>({data:response(),error:null})){
 let time=epoch,timer=null;
 const events=new Map(),visibility=new Map(),sent=[],calls=[],states=[];
 const frame={contentWindow:{postMessage:(data,to)=>sent.push({data,to})}};
 const host={addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
 const document={hidden:false,addEventListener:(k,f)=>visibility.set(k,f),removeEventListener:k=>visibility.delete(k)};
 const client={rpc:(name,args)=>{calls.push({name,args});return answer(name,args,calls.length);}};
 const cleanup=installDrivingOnlineBridge({client,host,document,getFrame:()=>frame,origin,onStatus:s=>states.push(s),now:()=>time,setInterval:(f,ms)=>{assert.equal(ms,ONLINE_INTERVAL_MS);timer=f;return 1;},clearInterval:()=>{timer=null;},sessionId:self});
 const receive=(p=pose,extra={})=>events.get('message')?.({origin,source:frame.contentWindow,data:{type:'trenerki-driving-online-pose',mode:'journey',pose:p},...extra});
 const tick=async(ms=2000)=>{time+=ms;timer?.();await new Promise(resolve=>setImmediate(resolve));};
 return {host,document,events,visibility,frame,sent,calls,states,cleanup,receive,tick,setTime:t=>{time=t;}};
}

const a=rig();
a.receive(pose,{origin:'https://attacker.invalid'});await a.tick();assert.equal(a.calls.length,0);
a.receive(pose,{source:{}});await a.tick();assert.equal(a.calls.length,0);
a.receive(null);await a.tick();assert.equal(a.calls.length,0);
a.receive({...pose,authToken:'never',bank:9999});await a.tick();
assert.equal(a.calls.length,1);assert.equal(a.calls[0].name,'ta_drive_session_sync');
assert.deepEqual(Object.keys(a.calls[0].args).sort(),['p_session','p_sequence','p_world','p_x','p_y','p_a','p_v','p_vehicle','p_on_foot'].sort());
assert.equal(a.sent.at(-1).data.state,'online');assert.deepEqual(a.sent.at(-1).data.peers,[peer]);assert.ok(a.sent.every(x=>x.to===origin));
for(let i=0;i<200;i++)a.receive({...pose,x:pose.x+i/100});assert.equal(a.calls.length,1,'200 render frames must not write to the database');
await a.tick(10);assert.equal(a.calls.length,1,'no heartbeat below interval');
a.receive();await a.tick(2000);assert.equal(a.calls.at(-1).args.p_sequence,2);
a.document.hidden=true;a.visibility.get('visibilitychange')();assert.equal(a.calls.at(-1).name,'ta_drive_session_leave');assert.equal(a.sent.at(-1).data.state,'paused');
await a.tick();assert.equal(a.calls.filter(c=>c.name==='ta_drive_session_leave').length,1,'leave once rather than every timer');
a.document.hidden=false;a.receive();a.visibility.get('visibilitychange')();await new Promise(resolve=>setImmediate(resolve));assert.equal(a.sent.at(-1).data.state,'online');
a.cleanup();assert.equal(a.events.size,0);assert.equal(a.visibility.size,0);assert.deepEqual(a.sent.at(-1).data.peers,[]);assert.equal(a.sent.at(-1).data.state,'offline');

const stale=rig();stale.receive();await stale.tick();await stale.tick(6000);assert.equal(stale.sent.at(-1).data.state,'offline');assert.equal(stale.calls.at(-1).name,'ta_drive_session_leave');stale.cleanup();
const unavailable=rig(()=>({error:{code:'PGRST202'}}));unavailable.receive();await unavailable.tick();assert.equal(unavailable.sent.at(-1).data.state,'unavailable');unavailable.receive();await unavailable.tick(2000);assert.equal(unavailable.calls.length,1,'missing schema backs off without disturbing the journey');unavailable.cleanup();
const conflict=rig(()=>({data:{ok:false,error:'another-session'}}));conflict.receive();await conflict.tick();assert.equal(conflict.sent.at(-1).data.state,'another-session');conflict.receive();await conflict.tick(2000);assert.equal(conflict.calls.length,1);conflict.cleanup();

let finish;const pending=rig(()=>new Promise(resolve=>{finish=resolve;}));pending.receive();await pending.tick();pending.receive();await pending.tick();assert.equal(pending.calls.length,1,'no overlapping network requests');pending.cleanup();finish?.({data:response(),error:null});await new Promise(resolve=>setImmediate(resolve));assert.equal(pending.sent.at(-1).data.state,'offline','late account response cannot repopulate peers');
const changed=rig((name)=>name==='ta_drive_session_sync'?{data:{ok:false,error:'movement-bound'}}:{data:null});changed.receive();await changed.tick();assert.equal(changed.calls.at(-1).name,'ta_drive_session_leave','travel relocation clears cosmetic lease before rejoining');changed.cleanup();

const sql=readFileSync(new URL('../database/patches/20261214_drive_nearby_sessions.sql',import.meta.url),'utf8');
assert.match(sql,/enable row level security/i);assert.match(sql,/revoke all on public\.ta_drive_sessions from public, anon, authenticated/i);
assert.equal((sql.match(/security definer set search_path = ''/g)||[]).length,2);
assert.match(sql,/caller uuid := auth\.uid\(\)/);assert.doesNotMatch(sql,/grant.+ta_drive_sessions.+authenticated/i);
assert.match(sql,/s\.user_id <> caller/);assert.match(sql,/limit 32/);
assert.doesNotMatch(sql,/'user_id'\s*,|'email'\s*,|ta_driving_wallet|ta_driving_progress|ta_driving_movements/i);
console.log('PASS nearby-player transport: guarded iframe, bounded data, no frame writes, auth-only schema, reconnect, stale peers, unavailable backend, two-tab lease, cleanup and late responses');
