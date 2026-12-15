import React,{useEffect,useRef,useState} from 'react';
import {Platform,View,Text,Pressable,ActivityIndicator,Linking} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {supabase} from '../src/supabase';
import drivingRelease from '../src/drivingRelease.json';
import {installDrivingKeyboardBridge} from '../src/drivingKeyboardBridge.mjs';
import {installDrivingOnlineBridge} from '../src/drivingOnline.mjs';

// Keep production single-player until the optional presence backend is provisioned.
const nearbyAvailable=process.env.EXPO_PUBLIC_DRIVE_NEARBY==='1';
type Mode='journey'|'exercises';
type Course={slug:string;title_pl:string;price_grosze:number};
const ink='#173228';
type DrivingRelease={path:string;version:string};
const modePath=(m:Mode,release:DrivingRelease)=>m==='journey'?release.path:'/academy/driving.html';
function validRelease(value:unknown):value is DrivingRelease{
 if(!value||typeof value!=='object')return false;
 const release=value as DrivingRelease;
 return typeof release.version==='string'&&/^[a-f0-9]{12}$/.test(release.version)&&release.path==='/academy/driving-world.'+release.version+'.html';
}
const cost=10000;
export default function DrivingAccount(){
 const {mode:requested}=useLocalSearchParams<{mode?:string}>();
 const [mode,setMode]=useState<Mode>(requested==='exercises'?'exercises':'journey');
 const [uid,setUid]=useState<string|null>(null),[loadedUid,setLoadedUid]=useState<string|null>(null),[ready,setReady]=useState(false),[loading,setLoading]=useState(true);
 const [saved,setSaved]=useState<Record<Mode,any>>({journey:null,exercises:null}),[balance,setBalance]=useState(0),[status,setStatus]=useState(''),[courses,setCourses]=useState<Course[]>([]),[course,setCourse]=useState(''),[busy,setBusy]=useState(false);
 const [accountOpen,setAccountOpen]=useState(false);
 const [onlineEnabled,setOnlineEnabled]=useState(()=>{try{return nearbyAvailable&&Platform.OS==='web'&&window.localStorage.getItem('trenerki-drive-online')==='on';}catch{return false;}});
 const [online,setOnline]=useState({state:'offline',count:0});
 const [release,setRelease]=useState<DrivingRelease>(drivingRelease),[releaseReady,setReleaseReady]=useState(Platform.OS!=='web');
 // Resolve the deployed game independently of the cached application bundle.
 // Before first iframe mount only; never interrupt an active journey.
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  let live=true;const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),5000);
  void(async()=>{
   try{
    const response=await fetch('/academy/driving-release.json?t='+Date.now(),{cache:'no-store',signal:abort.signal,headers:{Accept:'application/json'}});
    if(!response.ok)throw Error('Driving release HTTP '+response.status);
    const latest:unknown=await response.json();
    if(!validRelease(latest))throw Error('Invalid driving release manifest');
    if(live)setRelease(latest);
   }catch{/* The bundled immutable release remains the offline fallback. */}
   finally{clearTimeout(timer);if(live)setReleaseReady(true);}
  })();
  return()=>{live=false;clearTimeout(timer);abort.abort();};
 },[]);
 const accountDialog=useRef<HTMLDialogElement|null>(null);
 const frame=useRef<HTMLIFrameElement|null>(null),stateRef=useRef({uid:null as string|null,mode:'journey' as Mode}),savedRef=useRef<Record<Mode,any>>({journey:null,exercises:null}),pending=useRef<Promise<unknown>>(Promise.resolve()),request=useRef<{course:string;id:string}|null>(null);
 stateRef.current={uid,mode};
 useEffect(()=>{
  const dialog=accountDialog.current;
  if(!dialog)return;
  if(accountOpen&&!dialog.open)dialog.showModal();
  if(!accountOpen&&dialog.open)dialog.close();
 },[accountOpen]);
 function go(url:string){if(Platform.OS==='web')window.location.assign(url);else void Linking.openURL('https://trenerki.com'+url);}
 useEffect(()=>{
  let live=true;
  async function refresh(){try{const {data,error}=await supabase.auth.getUser();if(!live)return;setUid(error?null:data.user?.id||null);}catch{if(live)setUid(null);}finally{if(live)setReady(true)}}
  void refresh();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){if(live){setUid(null);setReady(true);}}else if(event==='SIGNED_IN'||event==='INITIAL_SESSION')setTimeout(()=>{if(live)void refresh()},0)});
  return()=>{live=false;subscription.unsubscribe()};
 },[]);
 useEffect(()=>{
  let live=true;setLoading(true);setLoadedUid(null);setAccountOpen(false);setBalance(0);setCourse('');request.current=null;savedRef.current={journey:null,exercises:null};setSaved(savedRef.current);
  if(!uid){setLoading(false);return;}
  void(async()=>{
   try{
    const [progress,wallet,available]=await Promise.all([
     supabase.from('ta_driving_progress').select('mode,snapshot').eq('user_id',uid),
     supabase.from('ta_driving_wallets').select('balance').eq('user_id',uid).maybeSingle(),
     supabase.from('ta_courses').select('slug,title_pl,price_grosze').eq('published',true).gt('price_grosze',0).order('title_pl').limit(500)
    ]);
    if(!live)return;
    if(progress.error||wallet.error)throw Error('Nie udało się odczytać postępu.');
    const next:Record<Mode,any>={journey:null,exercises:null};for(const row of progress.data||[])if(row.mode==='journey'||row.mode==='exercises')next[row.mode as Mode]=row.snapshot;
    savedRef.current=next;setSaved(next);setBalance(Number(wallet.data?.balance||0));setCourses(available.error?[]:available.data||[]);setStatus('Postęp wczytany z konta.');
    setLoadedUid(uid);setLoading(false);
   }catch{if(live){setStatus('Nie udało się wczytać zapisów. Odśwież stronę, aby nie nadpisać poprzedniej jazdy.');}}
  })();return()=>{live=false};
 },[uid]);
 useEffect(()=>{
  if(Platform.OS!=='web'||!uid||loading||loadedUid!==uid||!releaseReady)return;
  const send=()=>frame.current?.contentWindow?.postMessage({type:'trenerki-driving-restore',mode,snapshot:savedRef.current[mode]},window.location.origin);
  const listener=(event:MessageEvent)=>{
   if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow||!event.data||event.data.mode!==mode)return;
   if(event.data.type==='trenerki-driving-ready'){send();return;}
   if(event.data.type==='trenerki-driving-account'){setAccountOpen(true);return;}
   if(event.data.type!=='trenerki-driving-save'||event.data.snapshot?.version!==1)return;
   const snap=event.data.snapshot;
   try{if(JSON.stringify(snap).length>60000)return;}catch{return;}
   savedRef.current={...savedRef.current,[mode]:snap};setSaved(savedRef.current);
   const owner=uid,saveMode=mode;
   pending.current=pending.current.catch(()=>{}).then(async()=>{
    if(stateRef.current.uid!==owner)return;
    const {error}=await supabase.from('ta_driving_progress').upsert({user_id:owner,mode:saveMode,snapshot:snap,updated_at:new Date().toISOString()},{onConflict:'user_id,mode'});
    if(stateRef.current.uid===owner)setStatus(error?'Nie udało się zapisać. Spróbuj ponownie.':'Zapisano na koncie · '+new Date().toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}));
   });
  };
  window.addEventListener('message',listener);return()=>window.removeEventListener('message',listener);
 },[uid,mode,loading,loadedUid,releaseReady]);
 useEffect(()=>{
  if(Platform.OS!=='web'||!uid||loading||loadedUid!==uid||mode!=='journey'||accountOpen)return;
  return installDrivingKeyboardBridge({host:window,document,getFrame:()=>frame.current,origin:window.location.origin});
 },[uid,mode,loading,loadedUid,accountOpen]);
 useEffect(()=>{
  if(Platform.OS!=='web'||!uid||loading||loadedUid!==uid||mode!=='journey'||!releaseReady||!onlineEnabled){setOnline({state:'offline',count:0});return;}
  return installDrivingOnlineBridge({client:supabase,host:window,document,getFrame:()=>frame.current,origin:window.location.origin,onStatus:setOnline});
 },[uid,mode,loading,loadedUid,releaseReady,onlineEnabled]);
 function changeOnline(enabled:boolean){setOnlineEnabled(enabled);try{window.localStorage.setItem('trenerki-drive-online',enabled?'on':'off');}catch{}}
 function restoreFrame(){if(Platform.OS==='web'&&uid&&!loading&&loadedUid===uid)frame.current?.contentWindow?.postMessage({type:'trenerki-driving-restore',mode,snapshot:savedRef.current[mode]},window.location.origin);}
 function save(){if(Platform.OS==='web')frame.current?.contentWindow?.postMessage({type:'trenerki-driving-save-now',mode},window.location.origin);}
 async function changeMode(next:Mode){if(next===mode)return;save();await new Promise(r=>setTimeout(r,250));await pending.current;setMode(next);}
 async function redeem(){
  if(!uid||busy||balance<cost||!course)return;
  const selected=courses.find(c=>c.slug===course);if(!selected)return;
  if(Platform.OS!=='web'||!window.confirm('Wymienić 10 000 punktów na kurs „'+selected.title_pl+'”?'))return;
  if(!request.current||request.current.course!==course)request.current={course,id:crypto.randomUUID()};
  setBusy(true);
  try{const {data,error}=await supabase.rpc('ta_driving_redeem',{p_course:course,p_request:request.current.id});
   if(error)throw error;
   if(data?.ok){setBalance(Number(data.balance));setStatus('Kurs odblokowany. Znajdziesz go w Moich kursach.');request.current=null;setCourse('');}
   else setStatus(data?.error==='course_already_active'?'Masz już dostęp do tego kursu.':data?.error==='insufficient_points'?'Za mało zweryfikowanych punktów.':'Nie udało się odebrać kursu.');
  }catch{setStatus('Nie udało się odebrać kursu. Ponowienie tego samego żądania nie pobierze punktów drugi raz.');}finally{setBusy(false);}
 }
 if(Platform.OS!=='web')return <View style={{flex:1,padding:24}}><Text>Driving Academy działa w przeglądarce.</Text><Pressable onPress={()=>go('/driving')}><Text>Otwórz grę →</Text></Pressable></View>;
 if(!ready)return <ActivityIndicator style={{flex:1}}/>;
 if(!uid)return <View style={{flex:1,padding:24,justifyContent:'center',alignItems:'center',gap:12,backgroundColor:'#F7F9FC'}}><Text style={{fontSize:25,color:ink}}>Driving Academy · 0 zł</Text><Text style={{textAlign:'center',maxWidth:550}}>Zaloguj się na darmowe konto TRENERKI, aby zapisywać jazdę i punkty. Nie potrzebujesz subskrypcji ani zakupu.</Text><Pressable onPress={()=>go('/konto?next=driving')} style={{padding:14,backgroundColor:ink,borderRadius:9}}><Text style={{color:'white'}}>Zaloguj się / załóż konto</Text></Pressable><Pressable onPress={()=>go('/academy/driving-academy.html')}><Text>Powrót do opisu kursu</Text></Pressable></View>;
 if(!releaseReady&&mode==='journey')return <ActivityIndicator style={{flex:1}}/>;
 if(loading||loadedUid!==uid)return <View style={{flex:1,justifyContent:'center',alignItems:'center',padding:24,gap:12}}><Text>{status||'Wczytuję Twoją jazdę…'}</Text><Pressable onPress={()=>window.location.reload()}><Text>Odśwież</Text></Pressable></View>;
 const practice=Number(saved.journey?.bank||0)+Number(saved.journey?.roundPoints||0);
 const accountControls=<div style={{padding:'4px 7px',display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',fontSize:13}}>
   <span title="Punkty treningowe zapisane na koncie">TRENERKI · {Number.isFinite(practice)?Math.max(0,Math.floor(practice)):0} pkt</span>
   <span title="Punkty nagród zweryfikowane przez serwer">Nagrody: {balance.toLocaleString('pl-PL')} / 10 000</span>
   <button onClick={save}>Zapisz</button>
   <a href="/moje-kursy" style={{color:'#f1ce82'}}>Moje kursy</a>
   <span role="status" title="Premie i punkty treningowe nie są jeszcze wymienialne na kursy." style={{color:'#c2d3df',fontSize:11}}>{status}</span>
   {balance>=cost&&<div style={{flexBasis:'100%',display:'flex',gap:6,flexWrap:'wrap'}}><select aria-label="Wybierz darmowy kurs" value={course} onChange={e=>setCourse(e.target.value)}><option value="">Wybierz dowolny płatny kurs</option>{courses.map(c=><option key={c.slug} value={c.slug}>{c.title_pl}</option>)}</select><button disabled={!course||busy} onClick={()=>void redeem()}>Odbierz za 10 000 pkt</button></div>}
  </div>;
 return <div style={{display:'flex',flexDirection:'column',minHeight:0,height:'100dvh',maxHeight:'100dvh',overflow:'hidden',userSelect:'none',WebkitUserSelect:'none',background:'#14212d',color:'#edf3f7',fontFamily:'system-ui,sans-serif'}}>
  {mode==='exercises'&&accountControls}
  <style>{'#driving-account-dialog::backdrop{background:#07131bc9}#driving-account-dialog button,#driving-account-dialog select{font:inherit;padding:8px;border-radius:7px;max-width:100%}#driving-account-dialog a{padding:8px 0}#driving-account-dialog :focus-visible{outline:2px solid #f1ce82;outline-offset:2px}'}</style>
  <dialog id="driving-account-dialog" ref={accountDialog} aria-labelledby="driving-account-title" onCancel={()=>setAccountOpen(false)} onClose={()=>{setAccountOpen(false);frame.current?.focus();}} style={{width:'min(460px,calc(100vw - 24px))',maxHeight:'calc(100dvh - 24px)',boxSizing:'border-box',overflowY:'auto',padding:14,border:'1px solid #708b9b',borderRadius:10,background:'#14212d',color:'#edf3f7',fontFamily:'system-ui,sans-serif'}}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,marginBottom:10}}><strong id="driving-account-title">Konto i zapis</strong><button onClick={()=>setAccountOpen(false)} aria-label="Zamknij konto i zapis">×</button></div>
   {accountControls}
   {nearbyAvailable&&mode==='journey'&&<div style={{padding:'9px 7px',fontSize:13,borderTop:'1px solid #40596b'}}><label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={onlineEnabled} onChange={e=>changeOnline(e.target.checked)}/>Pokazuj moją postać na wspólnej mapie</label><p role="status" style={{fontSize:12,margin:'8px 0 0',color:'#c2d3df'}}>{!onlineEnabled?'Jazda samodzielna.':online.state==='online'?'Wspólna mapa · gracze w pobliżu: '+online.count:online.state==='another-session'?'Wspólna mapa jest otwarta w innej karcie.':online.state==='unavailable'?'Wspólna mapa jest chwilowo niedostępna. Twoja jazda nadal się zapisuje.':online.state==='paused'?'Udostępnianie pozycji wstrzymane.':'Łączenie ze wspólną mapą…'}</p></div>}
  </dialog>
  <iframe key={uid+'-'+mode} ref={frame} onLoad={restoreFrame} title="Symulator Driving Academy" src={modePath(mode,release)+'?account=1'+(mode==='journey'?'&v='+encodeURIComponent(release.version):'')} style={{flex:1,minHeight:0,width:'100%',border:0,background:'#14212d'}} allow="fullscreen; web-share; clipboard-write"/>
 </div>;
}
