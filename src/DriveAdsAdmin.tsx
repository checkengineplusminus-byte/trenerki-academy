import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image as RNImage,Platform,Pressable,ScrollView,Switch,Text,TextInput,View} from 'react-native';
import {supabase} from './supabase';

type Kind='text'|'logo'|'banner';
type Slot={id:number;road:string;road_id:number;x:number;y:number;heading:number;active:boolean;kind:Kind;title:string;subtitle:string;updated_at:string};
type Ad=Slot&{image_data:string|null};
const table='ta_drive_billboards';
const fields='id,road,road_id,x,y,heading,active,kind,title,subtitle,updated_at';
const navy='#14263B',gold='#BC8D44',muted='#607287';
const frame={backgroundColor:'#fff',borderRadius:14,borderWidth:1,borderColor:'#DDE4EB',padding:16,gap:12} as const;
const input={backgroundColor:'#F5F7FA',borderWidth:1,borderColor:'#D5DFEA',padding:12,borderRadius:8,color:navy} as const;
const slotName=(n:number)=>'DA-'+String(n).padStart(3,'0');
const kinds:Kind[]=['text','logo','banner'];
const label={text:'Tekst',logo:'Logo firmy',banner:'Baner graficzny'};
const emptyText='Miejsce na reklamę',email='trenerki.pl@gmail.com';
function Button({title,onPress,selected=false,disabled=false}:{title:string;onPress:()=>void;selected?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} style={{padding:11,borderRadius:8,backgroundColor:selected?navy:'#E9EFF5',opacity:disabled?.5:1}}><Text style={{color:selected?'#fff':navy,fontWeight:'700'}}>{title}</Text></Pressable>;
}
async function normalizeImage(file:File):Promise<string>{
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Wybierz plik PNG, JPEG lub WebP do 12 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new window.Image();await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error('Nie można odczytać grafiki.'));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>60000000)throw Error('Nieprawidłowa lub zbyt duża grafika.');
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');if(!ctx)throw Error('Nie można przygotować obrazu.');
  const ratio=Math.min(1,1100/img.naturalWidth,600/img.naturalHeight);
  for(const shrink of [1,.8,.6,.45]){
   canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio*shrink));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio*shrink));
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#EEE2C8';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.9,.76,.6,.45]){
    const data=canvas.toDataURL('image/jpeg',quality);
    if(data.length<=390000)return data;
   }
  }throw Error('Nie udało się zmniejszyć grafiki do limitu reklamy.');
 }finally{URL.revokeObjectURL(url);}
}
export default function DriveAdsAdmin(){
 const [slots,setSlots]=useState<Slot[]>([]),[selected,setSelected]=useState<number|null>(null),[ad,setAd]=useState<Ad|null>(null);
 const [query,setQuery]=useState(''),[onlyFree,setOnlyFree]=useState(false),[night,setNight]=useState(false);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const generation=useRef(0);
 async function refresh(){
  setLoading(true);setError('');
  try{
   const {data,error}=await supabase.from(table).select(fields).order('id');
   if(error)throw error;const rows=(data||[]) as Slot[];
   if(rows.length!==100)throw Error('Brak pełnego dostępu do 100 miejsc reklamowych. Sprawdź konto właściciela.');
   setSlots(rows);setSelected(current=>current??rows[0]?.id??null);
  }catch(e:any){setError(e?.message||'Nie udało się pobrać tablic.');}finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 useEffect(()=>{
  const version=++generation.current;setAd(null);setNotice('');setError('');
  if(selected===null)return;
  void (async()=>{
   const {data,error}=await supabase.from(table).select(fields+',image_data').eq('id',selected).single();
   if(version!==generation.current)return;
   if(error||!data){setError(error?.message||'Nie udało się pobrać reklamy.');return;}
   setAd(data as unknown as Ad);
  })();
  return()=>{generation.current++;};
 },[selected]);
 function patch(p:Partial<Ad>){setAd(a=>a?{...a,...p}:a);}
 function pickImage(){
  if(Platform.OS!=='web'||typeof document==='undefined'){setError('Wgraj grafikę w przeglądarce na trenerki.com/admin.');return;}
  const version=generation.current,el=document.createElement('input');
  el.type='file';el.accept='image/png,image/jpeg,image/webp';el.style.position='fixed';el.style.opacity='0';el.style.pointerEvents='none';document.body.appendChild(el);
  el.oncancel=()=>el.remove();
  el.onchange=()=>{const file=el.files?.[0];el.remove();if(!file)return;setSaving(true);setError('');
   void normalizeImage(file).then(data=>{if(generation.current===version)patch({image_data:data});}).catch(e=>setError(e?.message||'Błąd grafiki.')).finally(()=>setSaving(false));
  };el.click();
 }
 async function save(clear=false){
  if(!ad||saving)return;
  const current=ad,version=generation.current;
  const payload={active:clear?false:current.active,kind:clear?'text':current.kind,title:clear?'':current.title.trim(),subtitle:clear?'':current.subtitle.trim(),image_data:clear||current.kind==='text'?null:current.image_data,updated_at:new Date().toISOString()};
  if(payload.active&&(payload.kind==='text'?!payload.title:!payload.image_data)){setError('Dodaj treść albo grafikę przed aktywacją reklamy.');return;}
  setSaving(true);setError('');setNotice('');
  try{
   const {data,error}=await supabase.from(table).update(payload).eq('id',current.id).select('id').single();
   if(error||!data)throw Error(error?.message||'Zapis nie został potwierdzony.');
   setSlots(list=>list.map(s=>s.id===current.id?{...s,...payload}:s));
   if(generation.current===version){setAd({...current,...payload} as Ad);setNotice(clear?'Usunięto reklamę. Tablica pokazuje ofertę TRENERKI.':'Reklama zapisana. Gracze zobaczą ją przy najbliższym odświeżeniu tablicy.');}
  }catch(e:any){setError(e?.message||'Nie udało się zapisać reklamy.');}finally{setSaving(false);}
 }
 const found=slots.filter(s=>(!onlyFree||!s.active)&&((slotName(s.id)+' '+s.road+' '+s.title).toLowerCase().includes(query.trim().toLowerCase()))),used=slots.filter(s=>s.active).length;
 return <View style={{gap:16}}>
  <View style={frame}>
   <Text style={{color:navy,fontSize:24,fontWeight:'900'}}>Drive Academy · Reklamy na mapie</Text>
   <Text style={{color:muted}}>100 stałych, dwustronnych billboardów retro, rozmieszczonych 50 m od krawędzi dróg. Zmieniaj dowolną reklamę bez ponownej publikacji gry.</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[['Wszystkie',slots.length],['Aktywne',used],['Wolne',slots.length-used]].map(([name,n])=><View key={name} style={{padding:12,minWidth:100,borderRadius:9,backgroundColor:'#EEF3F8'}}><Text style={{color:muted}}>{name}</Text><Text style={{fontSize:24,color:navy,fontWeight:'800'}}>{n}</Text></View>)}</View>
   <Text style={{color:muted}}>Mapa świata 100 × 100 km · dotknij punktu, aby wybrać tablicę.</Text>
   <View style={{height:230,backgroundColor:'#DCE8D7',borderRadius:10,borderWidth:1,borderColor:'#B8C9B5',position:'relative',overflow:'hidden'}}>
    {[1,2,3,4,5,6,7,8,9].map(n=><React.Fragment key={n}><View style={{position:'absolute',left:(n*10+'%') as any,top:0,bottom:0,width:1,backgroundColor:'#BDCEB8'}}/><View style={{position:'absolute',top:(n*10+'%') as any,left:0,right:0,height:1,backgroundColor:'#BDCEB8'}}/></React.Fragment>)}
    {slots.map(s=><Pressable key={s.id} accessibilityRole="button" accessibilityLabel={slotName(s.id)+' '+s.road} disabled={saving} onPress={()=>setSelected(s.id)} hitSlop={5} style={{position:'absolute',left:(s.x/1000+'%') as any,top:(s.y/1000+'%') as any,width:selected===s.id?12:7,height:selected===s.id?12:7,borderRadius:8,marginLeft:-4,marginTop:-4,backgroundColor:selected===s.id?'#E0802D':s.active?'#287A52':'#496C83',borderWidth:1,borderColor:'#fff',zIndex:selected===s.id?5:1}}/>)}
   </View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}}><View style={{flexGrow:1,minWidth:180}}><TextInput value={query} onChangeText={setQuery} placeholder="Szukaj numeru, drogi lub firmy" style={input}/></View><Button title={onlyFree?'Wolne ✓':'Tylko wolne'} selected={onlyFree} onPress={()=>setOnlyFree(v=>!v)}/><Button title="Odśwież" onPress={()=>void refresh()} disabled={loading||saving}/></View>
   {loading&&<ActivityIndicator/>}
   <ScrollView style={{maxHeight:230}} nestedScrollEnabled contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
    {found.map(s=><Pressable key={s.id} accessibilityRole="button" accessibilityState={{selected:selected===s.id}} disabled={saving} onPress={()=>setSelected(s.id)} style={{minWidth:92,padding:10,borderRadius:8,backgroundColor:selected===s.id?navy:s.active?'#D9EFE2':'#EEF3F8'}}><Text style={{fontWeight:'800',color:selected===s.id?'#fff':navy}}>{slotName(s.id)}</Text><Text style={{fontSize:11,color:selected===s.id?'#fff':muted}}>{s.active?'Aktywna':'Wolna'}</Text></Pressable>)}
   </ScrollView>
   <Text style={{fontSize:12,color:muted}}>Wyniki: {found.length} / {slots.length}</Text>
  </View>
  {!!error&&<Text accessibilityRole="alert" style={{padding:12,borderRadius:8,backgroundColor:'#FFF0E5',color:'#9B3E24'}}>{error}</Text>}
  {ad?<View style={frame}>
   <Text style={{fontSize:20,color:navy,fontWeight:'800'}}>{slotName(ad.id)} · {ad.road}</Text>
   <Text style={{color:muted}}>Pozycja: {(ad.x/1000).toFixed(2)} km / {(ad.y/1000).toFixed(2)} km</Text>
   <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Text style={{color:navy,fontWeight:'700'}}>Reklama aktywna</Text><Switch value={ad.active} disabled={saving} onValueChange={active=>patch({active})}/></View>
   <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{kinds.map(k=><Button key={k} title={label[k]} selected={k===ad.kind} disabled={saving} onPress={()=>patch({kind:k})}/>)}</View>
   <Text style={{color:navy,fontWeight:'700'}}>Nazwa firmy / nagłówek</Text>
   <TextInput value={ad.title} onChangeText={title=>patch({title})} maxLength={90} placeholder={emptyText} style={input} editable={!saving}/>
   <Text style={{color:navy,fontWeight:'700'}}>Slogan, telefon, adres lub e-mail</Text>
   <TextInput value={ad.subtitle} onChangeText={subtitle=>patch({subtitle})} maxLength={120} placeholder={email} style={input} editable={!saving}/>
   {ad.kind!=='text'&&<View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Button title={ad.image_data?'Zmień grafikę':'Wgraj logo / baner'} onPress={pickImage} disabled={saving}/><Button title="Usuń grafikę" disabled={saving||!ad.image_data} onPress={()=>patch({image_data:null})}/></View>}
   <Text style={{fontSize:12,color:muted}}>PNG, JPEG lub WebP. Obraz jest automatycznie zmniejszany, aby nie obciążać gry.</Text>
   <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Text style={{color:navy,fontWeight:'800'}}>Podgląd</Text><Button title="Dzień" selected={!night} onPress={()=>setNight(false)}/><Button title="Noc" selected={night} onPress={()=>setNight(true)}/></View>
   <View style={{backgroundColor:night?'#18252F':'#A8C5D0',padding:12,borderRadius:10}}>
    <View style={{backgroundColor:'#91734C',padding:8,borderRadius:3}}>
     {[0,1].map(r=>r===0?<View key={r} style={{flexDirection:'row',justifyContent:'space-between',marginBottom:5}}>{Array.from({length:19},(_,i)=><View key={i} style={{width:5,height:5,borderRadius:3,backgroundColor:night?'#FFE4A5':'#C7B894'}}/>)}</View>:null)}
     <View style={{aspectRatio:2.5,backgroundColor:'#EEE2C8',borderWidth:3,borderColor:'#9B4639',justifyContent:'center',alignItems:'center',padding:8}}>
      {ad.active&&ad.kind!=='text'&&ad.image_data?<RNImage source={{uri:ad.image_data}} resizeMode="contain" style={{width:'100%',height:ad.title||ad.subtitle?'66%':'100%'}}/>:null}
      {(!ad.active||ad.kind==='text'||!ad.image_data||!!ad.title)&&<Text numberOfLines={2} adjustsFontSizeToFit style={{textAlign:'center',fontWeight:'900',fontSize:20,color:'#552E2A'}}>{ad.active?ad.title||emptyText:emptyText}</Text>}
      {(!ad.active||ad.kind==='text'||!!ad.subtitle)&&<Text numberOfLines={2} adjustsFontSizeToFit style={{textAlign:'center',fontSize:14,color:'#333E42'}}>{ad.active?ad.subtitle:email}</Text>}
     </View>
     <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:5}}>{Array.from({length:19},(_,i)=><View key={i} style={{width:5,height:5,borderRadius:3,backgroundColor:night?'#FFE4A5':'#C7B894'}}/>)}</View>
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:'20%'}}><View style={{height:26,width:8,backgroundColor:'#777267'}}/><View style={{height:26,width:8,backgroundColor:'#777267'}}/></View>
   </View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button title={saving?'Zapisywanie…':'Zapisz reklamę'} selected disabled={saving} onPress={()=>void save()}/><Button title="Przywróć wolną tablicę" disabled={saving} onPress={()=>{patch({active:false,kind:'text',title:'',subtitle:'',image_data:null});setNotice('Przywracanie przygotowane. Kliknij Zapisz reklamę.');}}/></View>
   {!!notice&&<Text style={{color:'#256647',fontWeight:'700'}}>{notice}</Text>}
  </View>:selected!==null&&!error?<ActivityIndicator/>:null}
 </View>;
}
