// The database owns session identity and time. Only these in-game coordinates
// cross the iframe boundary; account IDs, credentials and browser location do not.
export const ONLINE_INTERVAL_MS=2000;
export const ONLINE_LEASE_SECONDS=15;
export const ONLINE_PEER_SECONDS=6;
export const ONLINE_RADIUS=1000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v));

export function cleanOnlinePose(value){
 if(!value||typeof value!=='object'||typeof value.world!=='string'||!/^[a-zA-Z0-9._-]{1,40}$/.test(value.world))return null;
 if(!finite(value.x,0,100000)||!finite(value.y,0,100000)||!finite(value.a,-1e6,1e6)||!finite(value.v,-60,90)||!Number.isInteger(value.vehicle)||value.vehicle<0||value.vehicle>255||typeof value.onFoot!=='boolean')return null;
 if(value.onFoot&&Math.abs(value.v)>3.2)return null;
 return {world:value.world,x:value.x,y:value.y,a:angle(value.a),v:value.v,vehicle:value.vehicle,onFoot:value.onFoot};
}

export function cleanOnlineResponse(value,pose){
 if(!value||value.ok!==true||!finite(value.serverTime,1e9,4102444800)||!uuid.test(value.selfId)||!Array.isArray(value.peers))return null;
 const peers=[],ids=new Set([value.selfId]);
 for(const row of value.peers.slice(0,32)){
  if(!row||typeof row!=='object')continue;
  const p=cleanOnlinePose({...row,world:pose.world});
  if(!p||!uuid.test(row.id)||ids.has(row.id)||!/^Kierowca-[A-F0-9]{6}$/.test(row.name)||!finite(row.seenAt,value.serverTime-ONLINE_PEER_SECONDS,value.serverTime+1)||Math.hypot(p.x-pose.x,p.y-pose.y)>ONLINE_RADIUS+.01)continue;
  ids.add(row.id);peers.push({id:row.id,name:row.name,x:p.x,y:p.y,a:p.a,v:p.v,vehicle:p.vehicle,onFoot:p.onFoot,seenAt:row.seenAt});
 }
 return {serverTime:value.serverTime,selfId:value.selfId,peers};
}

export function installDrivingOnlineBridge({client,host,document,getFrame,origin,onStatus=()=>{},now=()=>Date.now(),setInterval=globalThis.setInterval,clearInterval=globalThis.clearInterval,sessionId=globalThis.crypto?.randomUUID?.()}){
 if(!uuid.test(sessionId||''))return ()=>{};
 let live=true,latest=null,seenAt=0,sequence=0,busy=false,lastSuccess=0,lastAttempt=-Infinity,retryAt=0,joined=false,abort=null;
 const send=(state,data={})=>{
  if(!live)return;
  getFrame()?.contentWindow?.postMessage({type:'trenerki-driving-online-peers',mode:'journey',state,peers:[],...data},origin);
  onStatus({state,count:data.peers?.length||0});
 };
 const leave=()=>{
  if(!joined)return;joined=false;
  // Ending a view never changes its persistent journey, wallet or licence.
  try{Promise.resolve(client.rpc('ta_drive_session_leave',{p_session:sessionId})).catch(()=>{});}catch{}
 };
 const listener=event=>{
  if(event.origin!==origin||event.source!==getFrame()?.contentWindow||event.data?.type!=='trenerki-driving-online-pose'||event.data.mode!=='journey')return;
  const pose=cleanOnlinePose(event.data.pose);if(!pose)return;
  latest=pose;seenAt=now();
 };
 async function tick(){
  if(!live||busy)return;
  const t=now();
  if(document.hidden||!latest||t-seenAt>5000){leave();send(document.hidden?'paused':'offline');return;}
  if(t<retryAt||t-lastAttempt<ONLINE_INTERVAL_MS)return;
  lastAttempt=t;busy=true;abort=new AbortController();
  const sentPose=latest;
  try{
   let request=client.rpc('ta_drive_session_sync',{p_session:sessionId,p_sequence:++sequence,p_world:sentPose.world,p_x:sentPose.x,p_y:sentPose.y,p_a:sentPose.a,p_v:sentPose.v,p_vehicle:sentPose.vehicle,p_on_foot:sentPose.onFoot});
   if(typeof request?.abortSignal==='function')request=request.abortSignal(abort.signal);
   // A timed out request must not hold the game or accumulate more requests.
   const timeout=new Promise((_,reject)=>{abort.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});});
   const timeoutId=globalThis.setTimeout(()=>abort?.abort(),8000);
   let response;try{response=await Promise.race([request,timeout]);}finally{globalThis.clearTimeout(timeoutId);}
   if(!live)return;
   if(response.error){
    retryAt=t+(['PGRST202','42883','42501'].includes(response.error.code)?60000:5000);
    send(['PGRST202','42883','42501'].includes(response.error.code)?'unavailable':'offline');return;
   }
   if(!response.data?.ok){
    const reason=response.data?.error;
    if(['movement-bound','world-changed'].includes(reason)){joined=true;leave();}
    retryAt=t+(reason==='another-session'?15000:reason==='rate-limit'?2000:5000);
    send(reason==='another-session'?'another-session':'offline');return;
   }
   const data=cleanOnlineResponse(response.data,sentPose);
   if(!data){send('offline');return;}
   joined=true;lastSuccess=now();
   if(document.hidden||now()-seenAt>5000){leave();send('paused');return;}
   send('online',data);
  }catch{
   if(live){retryAt=now()+5000;send('offline');}
  }finally{busy=false;abort=null;}
 }
 const visibility=()=>{if(document.hidden){leave();send('paused');}else void tick();};
 const stale=()=>{
  if(lastSuccess&&now()-lastSuccess>6000)send('offline');
  void tick();
 };
 host.addEventListener('message',listener);document.addEventListener('visibilitychange',visibility);
 const interval=setInterval(stale,ONLINE_INTERVAL_MS);send('offline');
 return ()=>{
  leave();live=false;abort?.abort();clearInterval(interval);
  host.removeEventListener('message',listener);document.removeEventListener('visibilitychange',visibility);
  getFrame()?.contentWindow?.postMessage({type:'trenerki-driving-online-peers',mode:'journey',state:'offline',peers:[]},origin);
 };
}
