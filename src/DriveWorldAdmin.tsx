import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {supabase} from './supabase';

type Snapshot={git_commit:string;expected_count:number;status:string;completed_at:string|null};
type Count={kind:string;count:number};
type WorldObject={object_id:string;kind:string;label:string;x:number;y:number;road_id:number|null;street:string|null;house_number:string|null;town:string|null;data:Record<string,unknown>};
const pageSize=40;
const ink='#14263B',muted='#607287';
const labels:Record<string,string>={road:'Odcinki dróg',parcel:'Parcele i obiekty',building:'Budynki',church:'Kościoły',cemetery:'Cmentarze',fuel_station:'Stacje paliw',parked_vehicle:'Pojazdy parkowane',learner_vehicle:'Pojazdy szkoleniowe',farm_vehicle:'Maszyny rolnicze',bus_route:'Trasy autobusowe',tram_line:'Linie tramwajowe',bus_stop:'Przystanki',crossing:'Przejścia dla pieszych',roundabout:'Ronda',sign:'Znaki drogowe',container:'Kontenery',traffic_vehicle:'Pojazdy ruchu',forest:'Obszary lasów',lake:'Jeziora',town:'Miasta',village:'Wsie',hamlet:'Przysiółki',bus_vehicle:'Autobusy liniowe',tram_vehicle:'Tramwaje',school_bus:'Autobusy szkolne',garbage_vehicle:'Śmieciarki',freight_vehicle:'Ciężarówki transportowe',bridge:'Mosty i wiadukty',enforcement:'Punkty kontroli',work_zone:'Roboty drogowe',surface_hazard:'Uszkodzenia nawierzchni',practice_pad:'Place manewrowe',race_track:'Tory'};
const label=(s:string)=>labels[s]||s;
const num=(v:number)=>v.toLocaleString('pl-PL');
const card={padding:16,borderRadius:12,borderWidth:1,borderColor:'#DDE4EB',backgroundColor:'#fff',gap:12} as const;
const field={padding:12,borderWidth:1,borderRadius:8,borderColor:'#D5DFEA',backgroundColor:'#F5F7FA',color:ink} as const;
function Btn({title,onPress,selected=false,disabled=false}:{title:string;onPress:()=>void;selected?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={{paddingHorizontal:12,paddingVertical:10,borderRadius:8,backgroundColor:selected?ink:'#E9EFF5',opacity:disabled?.45:1}}><Text style={{color:selected?'white':ink,fontWeight:'700'}}>{title}</Text></Pressable>;
}
export default function DriveWorldAdmin(){
 const [versions,setVersions]=useState<Snapshot[]>([]),[version,setVersion]=useState(''),[counts,setCounts]=useState<Count[]>([]);
 const [rows,setRows]=useState<WorldObject[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(0),[kind,setKind]=useState('building');
 const [draft,setDraft]=useState(''),[query,setQuery]=useState(''),[townDraft,setTownDraft]=useState(''),[town,setTown]=useState('');
 const [loading,setLoading]=useState(true),[listLoading,setListLoading]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState<WorldObject|null>(null);
 const generation=useRef(0),listGeneration=useRef(0);
 async function refresh(){
  const n=++generation.current;setLoading(true);setError('');
  try{
   const {data,error}=await supabase.from('ta_drive_world_snapshots').select('git_commit,expected_count,status,completed_at').eq('status','complete').order('completed_at',{ascending:false}).limit(20);
   if(error)throw error;if(n!==generation.current)return;
   const v=(data||[]) as Snapshot[];setVersions(v);setVersion(old=>v.some(s=>s.git_commit===old)?old:v[0]?.git_commit||'');
   if(!v.length)setError('Brak zatwierdzonych wersji świata lub brak uprawnień właściciela.');
  }catch(e:any){if(n===generation.current)setError(e?.message||'Nie udało się pobrać rejestru.');}
  finally{if(n===generation.current)setLoading(false);}
 }
 useEffect(()=>{void refresh();return()=>{generation.current++;listGeneration.current++;};},[]);
 useEffect(()=>{
  let live=true;setCounts([]);if(!version)return;
  void (async()=>{const {data,error}=await supabase.from('ta_drive_world_counts').select('kind,count').eq('git_commit',version).order('kind');if(!live)return;if(error)setError(error.message);else setCounts((data||[]) as Count[]);})();
  return()=>{live=false;};
 },[version]);
 useEffect(()=>{
  if(!version)return;const n=++listGeneration.current;setListLoading(true);setSelected(null);setRows([]);
  // Search terms are used as single literal filters, not as raw PostgREST OR syntax.
  const term=query.trim().replace(/[%_\\]/g,'').slice(0,100),local=town.trim().replace(/[%_\\]/g,'').slice(0,100);
  void(async()=>{
   try{
    let req=supabase.from('ta_drive_world_objects').select('object_id,kind,label,x,y,road_id,street,house_number,town,data',{count:'exact'}).eq('git_commit',version);
    if(kind!=='all')req=req.eq('kind',kind);
    if(local)req=req.ilike('town','%'+local+'%');
    if(term){
     if(/^(?:site|building|road|vehicle|station|sign|crossing|bus-stop|bus-route|tram-line|roundabout):/.test(term))req=req.eq('object_id',term);
     else if(/^\d+[A-Za-z]*$/.test(term))req=req.ilike('house_number',term);
     else req=req.or('street.ilike."%'+term.replace(/["(),]/g,'')+'%",label.ilike."%'+term.replace(/["(),]/g,'')+'%"');
    }
    const {data,error,count}=await req.order('object_id').range(page*pageSize,page*pageSize+pageSize-1);
    if(error)throw error;if(n!==listGeneration.current)return;setRows((data||[]) as WorldObject[]);setTotal(count||0);
   }catch(e:any){if(n===listGeneration.current){setTotal(0);setError(e?.message||'Nie udało się odczytać obiektów.');}}
   finally{if(n===listGeneration.current)setListLoading(false);}
  })();
  return()=>{listGeneration.current++;};
 },[version,kind,query,town,page]);
 const selectedSnapshot=versions.find(s=>s.git_commit===version),sum=counts.reduce((a,b)=>a+Number(b.count),0),fleet=counts.filter(c=>c.kind.endsWith('_vehicle')||c.kind==='school_bus').reduce((a,b)=>a+Number(b.count),0);
 return <View style={{gap:14}}>
  <View style={card}>
   <Text style={{fontSize:24,fontWeight:'900',color:ink}}>Drive Academy · Ewidencja świata</Text>
   <Text style={{color:muted}}>Autorska mapa 100 × 100 km. Stan katalogu zapisany w Supabase, nie licznik chwilowo widocznych obiektów.</Text>
   {error!==''&&<Text style={{color:'#A04328'}}>{error}</Text>}
   {loading&&<ActivityIndicator/>}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Btn title="Odśwież rejestr" onPress={()=>void refresh()} disabled={loading}/>
    {versions.map(v=><Btn key={v.git_commit} selected={v.git_commit===version} title={v.git_commit.slice(0,8)} onPress={()=>{setVersion(v.git_commit);setPage(0);}}/>)}
   </View>
   {selectedSnapshot&&<Text style={{color:muted}}>Wersja {version.slice(0,12)} · zapis {selectedSnapshot.completed_at?new Date(selectedSnapshot.completed_at).toLocaleString('pl-PL'):'—'} · {num(sum)} / {num(selectedSnapshot.expected_count)} rekordów</Text>}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {[{kind:'all',count:sum},...counts].map(c=><Pressable key={c.kind} accessibilityRole="button" accessibilityState={{selected:kind===c.kind}} onPress={()=>{setKind(c.kind);setPage(0);}} style={{minWidth:110,flexGrow:1,padding:12,borderRadius:8,backgroundColor:kind===c.kind?'#DCE9DE':'#EEF3F8'}}><Text style={{color:muted,fontSize:12}}>{c.kind==='all'?'Wszystkie rekordy':label(c.kind)}</Text><Text style={{fontSize:23,fontWeight:'900',color:ink}}>{num(c.count)}</Text></Pressable>)}
   </View>
   <Text style={{color:muted}}>Zarejestrowane pojazdy i maszyny: {num(fleet)}. Trasy autobusowe i tramwajowe to trasy, nie liczba pojazdów. Pozycje pojazdów w tym rejestrze są pozycjami odniesienia. Dynamiczny ruch lokalny oraz prawdziwi gracze online nie są jeszcze liczeni jako stała flota.</Text>
  </View>
  <View style={card}>
   <Text style={{fontSize:20,color:ink,fontWeight:'800'}}>Wyszukiwarka · {kind==='all'?'wszystkie typy':label(kind)}</Text>
   <TextInput accessibilityLabel="Ulica, numer, nazwa lub ID" placeholder="Ulica, numer, nazwa lub ID" value={draft} onChangeText={setDraft} onSubmitEditing={()=>{setQuery(draft);setTown(townDraft);setPage(0);}} style={field}/>
   <TextInput accessibilityLabel="Miejscowość" placeholder="Miejscowość (opcjonalnie)" value={townDraft} onChangeText={setTownDraft} onSubmitEditing={()=>{setQuery(draft);setTown(townDraft);setPage(0);}} style={field}/>
   <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Btn title="Szukaj" onPress={()=>{setError('');setQuery(draft);setTown(townDraft);setPage(0);}} selected/><Btn title="Wyczyść" onPress={()=>{setDraft('');setQuery('');setTownDraft('');setTown('');setPage(0);}}/></View>
   <Text style={{color:muted}}>{num(total)} wyników · strona {page+1} / {Math.max(1,Math.ceil(total/pageSize))}</Text>
   {listLoading&&<ActivityIndicator/>}
   {!listLoading&&rows.length===0&&<Text style={{color:muted}}>Nie znaleziono obiektów.</Text>}
   <ScrollView style={{maxHeight:460}} nestedScrollEnabled>
    {rows.map(o=><Pressable key={o.object_id} accessibilityRole="button" onPress={()=>setSelected(o)} style={{padding:12,borderBottomWidth:1,borderColor:'#E6EBEF',backgroundColor:selected?.object_id===o.object_id?'#E8F0E6':'white'}}><Text style={{fontWeight:'800',color:ink}}>{o.label} {o.house_number?'· '+o.house_number:''}</Text><Text style={{color:muted}}>{[o.town,o.street].filter(Boolean).join(' · ')||'Brak przypisanej ulicy'} · {o.object_id}</Text></Pressable>)}
   </ScrollView>
   <View style={{flexDirection:'row',gap:8}}><Btn title="← Poprzednia" disabled={page===0||listLoading} onPress={()=>setPage(p=>p-1)}/><Btn title="Następna →" disabled={(page+1)*pageSize>=total||listLoading} onPress={()=>setPage(p=>p+1)}/></View>
  </View>
  {selected&&<View style={card}>
   <Text style={{fontSize:20,fontWeight:'900',color:ink}}>{selected.label}</Text>
   <Text style={{color:muted}}>{selected.object_id} · {label(selected.kind)}</Text>
   <Text style={{color:ink}}>Adres: {[selected.town,[selected.street,selected.house_number].filter(Boolean).join(' ')].filter(Boolean).join(', ')||'—'}</Text>
   <Text style={{color:ink}}>Droga: {selected.road_id??'—'} · X: {selected.x.toFixed(2)} m · Y: {selected.y.toFixed(2)} m</Text>
   <View style={{height:170,backgroundColor:'#DCE8D7',position:'relative',borderRadius:8,overflow:'hidden'}}>
    {[1,2,3,4,5,6,7,8,9].map(i=><React.Fragment key={i}><View style={{position:'absolute',left:(i*10+'%') as any,top:0,bottom:0,width:1,backgroundColor:'#B7CAB4'}}/><View style={{position:'absolute',top:(i*10+'%') as any,left:0,right:0,height:1,backgroundColor:'#B7CAB4'}}/></React.Fragment>)}
    <View style={{position:'absolute',left:(selected.x/1000+'%') as any,top:(selected.y/1000+'%') as any,width:12,height:12,marginLeft:-6,marginTop:-6,borderRadius:6,backgroundColor:'#A54126',borderWidth:2,borderColor:'white'}}/>
   </View>
   <Text style={{color:muted}}>Dane techniczne obiektu</Text><Text selectable style={{color:ink,fontFamily:'monospace'}}>{JSON.stringify(selected.data,null,2)}</Text>
  </View>}
 </View>;
}
