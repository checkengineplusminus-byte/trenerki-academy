import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import {courses,read,startExam,submit,sja,riskKeys,planKeys,type Locale} from '../src/norway/studyClient';
import {labels} from '../src/norway/studyLabels';

const box={padding:12,borderRadius:8,borderWidth:1,borderColor:'#b6c6c9',backgroundColor:'#fff'} as const;
function Action({label,fn,disabled=false,selected=false}:{label:string;fn:()=>void;disabled?:boolean;selected?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled,selected}} disabled={disabled} onPress={fn} style={[box,{opacity:disabled?.55:1,backgroundColor:selected?'#154a45':'white'}]}><Text style={{fontWeight:'600',color:selected?'white':'#163a3b'}}>{label}</Text></Pressable>;
}
function Block({label,value}:{label?:string;value:unknown}){
 const content=typeof value==='string'?value:Array.isArray(value)?value.filter(v=>typeof v==='string').join('\n'):null;
 if(!content)return null;
 return <View style={{gap:4}}>{!!label&&<Text style={{fontWeight:'700',fontSize:16}}>{label}</Text>}<Text selectable style={{fontSize:16,lineHeight:25}}>{content}</Text></View>;
}
export default function Pilot(){
 const params=useLocalSearchParams<{lang?:string}>(), router=useRouter();
 const [locale,setLocale]=useState<Locale>(params.lang==='pl'||params.lang==='en'?params.lang:'nb');
 const [user,setUser]=useState<string|null|undefined>();const [course,setCourse]=useState('');
 const [catalogue,setCatalogue]=useState<{slug:string;title:string}[]>([]);
 const [state,setState]=useState<any>(null);const [form,setForm]=useState<Record<string,string>>({});
 const [rows,setRows]=useState(5);const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);
 const [error,setError]=useState(''); const [success,setSuccess]=useState(false);
 const [refresh,setRefresh]=useState(0);const lock=useRef(false);const scroller=useRef<React.ComponentRef<typeof ScrollView>>(null);
 const [dirty,setDirty]=useState(false);
 const t=labels[locale];
 useEffect(()=>{const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user.id??null));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{
  let alive=true;
  setState(null);setLoading(true);setForm({});setRows(5);setDirty(false);setError('');
  if(!user){setCatalogue([]);setLoading(false);return}
  async function load(){
   try{if(!course){const list=await courses(locale);if(alive)setCatalogue(list)}else{
    const v=await read(locale,course);if(alive){setState(v);const response=v.response||{};setForm(Object.fromEntries(['exercise','homework','answer'].filter(k=>typeof response[k]==='string').map(k=>[k,response[k]])))}
   }}catch{if(alive)setError(t.error)}finally{if(alive){setLoading(false);scroller.current?.scrollTo({y:0,animated:false})}}
  }
  void load();return()=>{alive=false};
 },[user,course,locale,refresh]);
 const m=state?.material||{};
 function change(fn:()=>void){if(dirty){setError(t.draft);return}setSuccess(false);fn()}
 function update(k:string,v:string){setForm(old=>({...old,[k]:v}));setDirty(true);setSuccess(false)}
 async function save(start=false){
  if(lock.current||!state)return;lock.current=true;setBusy(true);setError('');setSuccess(false);
  try{if(start)await startExam(locale,course);else await submit(locale,course,state,form,rows);setSuccess(!start);setDirty(false);setRefresh(x=>x+1)}
  catch(e){const msg=(e as Error).message;setError(msg==='self_check_incorrect'?t.incorrect:/required|incomplete|invalid|distinct|five_rows|duplicate|scenario_or_decision/.test(msg)?t.invalid:t.error)}
  finally{lock.current=false;setBusy(false)}
 }
 function input(key:string,label:string,max=6000){
  return <View key={key} style={{gap:5}}><Text style={{fontWeight:'600'}}>{label}</Text><TextInput accessibilityLabel={label} multiline editable={!busy} value={form[key]??''} onChangeText={v=>update(key,v)} style={[box,{minHeight:82,textAlignVertical:'top'}]} maxLength={max}/></View>;
 }
 function choices(key:string,options:{id:string;text:string}[]){return <View style={{gap:6}}>{options.map(o=><Action key={o.id} label={o.text} selected={form[key]===o.id} disabled={busy} fn={()=>update(key,o.id)}/>)}</View>}
 const writing=state&&['open','revise'].includes(state.status);
 return <ScrollView ref={scroller} contentContainerStyle={{padding:20,alignItems:'center',backgroundColor:'#f5f8f7',flexGrow:1}}><View style={{width:'100%',maxWidth:820,gap:14,paddingVertical:12}}>
  <Text accessibilityRole="header" style={{fontSize:28,fontWeight:'800'}}>{t.title}</Text>
  <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{(['nb','pl','en'] as const).map((l,i)=><Action key={l} label={['Norsk','Polski','English'][i]} selected={l===locale} disabled={busy} fn={()=>change(()=>setLocale(l))}/>)}</View>
  <Text>{t.intro}</Text>
  {!!course&&<Action label={t.back} disabled={busy} fn={()=>change(()=>setCourse(''))}/>}
  {!!error&&<Text accessibilityRole="alert" style={{color:'#802523'}}>{error}</Text>}
  {success&&<Text accessibilityLiveRegion="polite">{t.saved}</Text>}
  {dirty&&error===t.draft&&<Action label={t.discard} fn={()=>{setDirty(false);setRefresh(x=>x+1)}}/>}
  {user===undefined||loading?<ActivityIndicator/>:!user?<Action label={t.login} fn={()=>router.push({pathname:'/konto',params:{next:'norge-pilot',lang:locale}})}/>:!course?<View style={{gap:8}}>
   {!catalogue.length&&!error&&<Text>{t.empty}</Text>}{catalogue.map(c=><Action key={c.slug} label={c.title} fn={()=>change(()=>setCourse(c.slug))}/>)}
  </View>:state&&<View style={{gap:14}}>
   <Text style={{fontSize:20,fontWeight:'800'}}>{catalogue.find(c=>c.slug===course)?.title}</Text>
   <Text style={{fontWeight:'700'}}>{state.stage?t.stage+' '+state.stage+' / 8 · ':''}{({lesson:t.lesson,checkpoint:t.checkpoint,capstone:t.capstone,exam:t.exam} as Record<string,string>)[state.kind]} {state.number??''}</Text>
   <Block value={m.title}/><Block label={t.goal} value={m.goal}/><Block value={m.body}/>
   {m.illustration?.svg&&<Image accessibilityLabel={m.illustration.alt} resizeMode="contain" style={{height:240,width:'100%'}} source={{uri:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(m.illustration.svg)}}/>}
   <Block label={t.scenario} value={m.body?.startsWith((m.scenario??'')+'\n')?null:m.scenario}/>
   {(state.cases||[]).map((v:any,i:number)=><Block key={i} label={v.title} value={v.brief??v.description}/>)}
   <Block label={t.steps} value={m.steps}/><Block label={t.tips} value={m.tips}/><Block label={t.fact} value={m.curiosity}/><Block label={t.mistakes} value={m.commonMistakes}/><Block label={t.fields} value={m.fields}/>
   <Block label={t.feedback} value={state.feedback}/>
   {state.status==='pending'&&<Text style={{fontWeight:'700'}}>{t.pending}</Text>}
   {writing&&state.kind==='lesson'&&<><Block label={t.exercise} value={m.exercise}/>{input('exercise',t.exercise,course===sja?5000:6000)}<Block label={t.homework} value={m.homework}/>{input('homework',t.homework,course===sja?5000:6000)}
    <Block value={state.question}/>{course===sja&&state.options?.length?choices('answer',state.options.map((text:string,i:number)=>({id:String(i),text}))):<><Block value={state.options}/>{input('answer',t.answer,course===sja?2500:6000)}</>}</>}
   {writing&&state.kind==='checkpoint'&&<><Block label={t.task} value={m.task}/>{input('answer',t.answer,course===sja?10000:6000)}</>}
   {writing&&state.caseForm&&<><Block label={state.caseForm.scenario.title} value={state.caseForm.scenario.description}/>{state.caseForm.fields.map((f:string,i:number)=>input('section-'+i,f,3000))}{Array.from({length:6},(_,i)=>input('risk-'+i,t.risk+' '+(i+1),3000))}<Text>{t.decision}</Text>{choices('decision',[{id:'hold',text:t.hold},{id:'start',text:t.go}])}</>}
   {writing&&state.kind==='capstone'&&<>{planKeys.map((k,i)=>input(k,t.plan[i],650))}{Array.from({length:rows},(_,i)=><View key={i} style={{gap:8}}><Text style={{fontWeight:'800'}}>{t.risk} {i+1}</Text>{riskKeys.map((k,j)=>input(i+'-'+k,t.row[j],650))}</View>)}
    {rows<12&&<Action label={t.add} fn={()=>setRows(x=>x+1)}/>}{rows>5&&<Action label={t.remove} fn={()=>setRows(x=>x-1)}/>}
    <Text>{t.decision}</Text>{choices('decision',[{id:'hold',text:t.hold},{id:'start',text:t.go}])}</>}
   {writing&&state.kind==='exam'&&state.questions.map((q:any,i:number)=><View key={q.id} style={{gap:8}}><Block label={String(i+1)} value={q.question}/>{q.options?choices(q.id,q.options):input(q.id,t.answer,4000)}</View>)}
   {writing&&<Action label={t.send} disabled={busy||!dirty||(course===sja&&state.kind==='lesson'&&state.options?.length&&form.answer===undefined)} fn={()=>void save()}/>}
   {state.status==='passed'&&<Text>{t.passed}</Text>}{state.status==='failed'&&<Text>{t.failed}</Text>}
   {typeof state.score==='number'&&state.total>0&&<Text>{t.feedbackScore} {state.score}/{state.total}</Text>}
   {state.kind==='exam'&&['ready','failed'].includes(state.status)&&<Action label={t.ready} disabled={busy} fn={()=>void save(true)}/>}
  </View>}
  {!!user&&!loading&&<Action label={t.refresh} disabled={busy} fn={()=>change(()=>setRefresh(x=>x+1))}/>}
 </View></ScrollView>;
}
