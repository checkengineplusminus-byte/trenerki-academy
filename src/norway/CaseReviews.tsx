import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,Text,TextInput,View} from 'react-native';
import {supabase} from '../supabase';

type Review={slug:string;title:string;assignment:string;answer:string;homework:string;status:'pending'|'accepted'|'revise';revision:string;feedback:string|null};
const status={pending:'Czeka na ocenę',accepted:'Praca przyjęta',revise:'Do poprawy'};
const box={padding:12,borderWidth:1,borderColor:'#bacdd0',borderRadius:8,backgroundColor:'#fff'} as const;
export default function CaseReviews(){
 const [rows,setRows]=useState<Review[]>([]);
 const [selected,setSelected]=useState<string|null>(null);
 const [feedback,setFeedback]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const [loading,setLoading]=useState(true);
 const saving=useRef(false);
 const current=rows.find(row=>row.slug===selected);
 useEffect(()=>{
  let active=true;
  setLoading(true);setError('');
  supabase.rpc('ta_no_case_review').then(({data,error:problem})=>{
   if(active){if(problem)setError('Nie udało się otworzyć prac do recenzji.');else setRows(data||[]);setLoading(false)}
  },()=>{if(active){setError('Nie udało się połączyć.');setLoading(false)}});
  return ()=>{active=false};
 },[refresh]);
 async function decide(decision:'accepted'|'revise'){
  if(!current||saving.current||feedback.trim().length<10)return;
  saving.current=true;setBusy(true);setError('');
  try{
   const {data,error:problem}=await supabase.rpc('ta_no_case_review',{p_course:current.slug,p_revision:current.revision,p_decision:decision,p_feedback:feedback});
   if(problem||!data?.[0])throw new Error(problem?.code==='40001'?'Praca zmieniła się podczas oceny. Odśwież listę i porównaj wersje.':'Nie udało się zapisać oceny.');
   setRows(prev=>prev.map(r=>r.slug===current.slug?data[0]:r));
  }catch(e){setError(e instanceof Error?e.message:'Nie udało się zapisać oceny.')}
  finally{saving.current=false;setBusy(false)}
 }
 return <View style={{gap:10,marginBottom:24}}>
  <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'800',color:'#163446'}}>Prace testowe do recenzji</Text>
  <Text style={{lineHeight:21}}>Rozwiązania końcowych studiów przypadku ośmiu kursów. Ocena tutaj dotyczy pracy próbnej i nie wydaje dyplomu kursanta.</Text>
  {loading?<ActivityIndicator/>:rows.map(row=><Pressable key={row.slug} accessibilityRole="button" disabled={busy} style={box} onPress={()=>{setSelected(row.slug);setFeedback(row.feedback??'');setError('')}}>
    <Text style={{fontWeight:'700'}}>{row.title}</Text><Text>{status[row.status]}</Text></Pressable>)}
  {!!error&&<View><Text accessibilityRole="alert">{error}</Text><Pressable accessibilityRole="button" disabled={busy} style={box} onPress={()=>{setSelected(null);setRefresh(v=>v+1)}}><Text>Odśwież listę</Text></Pressable></View>}
  {current&&<View style={{gap:10,padding:14,backgroundColor:'#eef5f3',borderRadius:10}}>
   <Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700'}}>{current.title}</Text>
   {([['Polecenie',current.assignment],['Praca próbna',current.answer],['Praca domowa i wnioski',current.homework]] as const).map(([title,value])=><View key={title}><Text style={{fontWeight:'700'}}>{title}</Text><Text selectable style={{lineHeight:23}}>{value}</Text></View>)}
   <Text>{status[current.status]}</Text>
   <TextInput multiline accessibilityLabel="Uzasadnienie oceny" placeholder="Uzasadnienie oceny (minimum 10 znaków)" maxLength={4000} editable={!busy} style={[box,{minHeight:80}]} value={feedback} onChangeText={setFeedback}/>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['accepted','revise'] as const).map(d=><Pressable key={d} accessibilityRole="button" disabled={busy||feedback.trim().length<10} style={[box,{opacity:(busy || feedback.trim().length < 10) ? 0.5 : 1}]} onPress={()=>void decide(d)}><Text>{d==='accepted'?'Przyjmij pracę':'Przekaż do poprawy'}</Text></Pressable>)}</View>
  </View>}
 </View>;
}
