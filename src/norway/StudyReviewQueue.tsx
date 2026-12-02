import React, {useEffect, useState} from 'react';
import {View, Text, TextInput, Pressable} from 'react-native';
import {supabase} from '../supabase';

type Target = {user:string;slug:string;title:string;position:number;number?:number};
const field = {padding:12, borderWidth:1, borderColor:'#b7c7c8', borderRadius:8, backgroundColor:'#fff'} as const;
const marks = {recognition:'Rozpoznanie problemu',decision:'Decyzja',verification:'Weryfikacja'};
function Pair({label,value}:{label:string;value?:unknown}){
 if(typeof value!=='string'||!value)return null;
 return <View><Text style={{fontWeight:'700'}}>{label}</Text><Text selectable style={{lineHeight:23}}>{value}</Text></View>;
}
function Button({label,fn,disabled}:{label:string;fn:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={[field,{opacity:disabled?.55:1}]}><Text>{label}</Text></Pressable>;
}
async function rpc(action:string,t?:Target,arg:Record<string,unknown>={}){
 const {data,error}=await supabase.rpc('ta_no_study',{p_action:action,p_target:t?.user??null,p_course:t?.slug??null,p_arg:arg});
 if(error)throw Error(error.message==='stale_work'?'Ta praca zmieniła się. Otwórz ją ponownie.':'Operacja nie powiodła się. Sprawdź kolejkę i spróbuj ponownie.');
 return data;
}
export default function StudyReviewQueue(){
 const [queue,setQueue]=useState<Target[]>([]);
 const [selected,setSelected]=useState<{t:Target;data:any}|null>(null);
 const [feedback,setFeedback]=useState('');
 const [grades,setGrades]=useState<Record<string,Record<string,number>>>({});
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=React.useRef(false);
 useEffect(()=>{let alive=true;rpc('queue').then(v=>{if(alive)setQueue(v)}).catch(e=>{if(alive)setMessage(e.message)});return()=>{alive=false}},[]);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{await fn()}catch(e){setMessage((e as Error).message)}finally{lock.current=false;setBusy(false)}}
 async function refresh(){setSelected(null);setQueue(await rpc('queue'))}
 async function open(t:Target){const data=await rpc('review',t);setSelected({t,data});setFeedback('');setGrades({})}
 async function decide(decision:string){
  if(!selected)return;
  const result=await rpc('decide',selected.t,{revision:selected.data.revision,decision,marks:grades,caseMarks:grades.capstone,feedback});
  await refresh();setMessage(({accepted:'Etap zaliczony.',revise:'Odesłano etap do poprawy.',passed:'Egzamin pilotażowy zaliczony.',failed:'Egzamin wymaga ponownego podejścia.'} as Record<string,string>)[result.status]);
 }
 const d=selected?.data;
 const completeExam=d?.kind==='exam'&&d.items.every((q:any)=>Object.keys(grades[q.id]??{}).length===3);
 return <View style={{gap:10,marginBottom:24}}>
  <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'800'}}>Norwegia · etapy i egzaminy uczestników</Text>
  <Button label={'Odśwież kolejkę ('+queue.length+')'} fn={()=>void run(refresh)} disabled={busy}/>
  {queue.map((q,i)=><Button key={q.user+q.slug} label={q.title+' · '+(q.position===39?'Egzamin':'Etap '+q.number)+' · praca '+(i+1)} fn={()=>void run(()=>open(q))} disabled={busy}/>)}
  {!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}
  {d&&<View style={{padding:14,gap:12,backgroundColor:'#eff5f3'}}>
   <Text style={{fontSize:18,fontWeight:'700'}}>{selected?.t.title}</Text>
   {d.stageWork?.map((l:any,i:number)=><View key={i} style={{gap:6,borderBottomWidth:1,borderColor:'#bbccca',paddingBottom:12}}>
    <Text style={{fontWeight:'800'}}>{l.title}</Text><Pair label="Ćwiczenie" value={l.exercise}/><Pair label="Praca uczestnika" value={l.submitted.exercise}/>
    <Pair label="Praca domowa" value={l.homework}/><Pair label="Rozwiązanie" value={l.submitted.homework}/>
    <Pair label="Pytanie" value={l.question}/><Pair label="Odpowiedź" value={l.submitted.answer}/><Pair label="Wskazówki do oceny" value={l.reference}/>
   </View>)}
   <Pair label="Zadanie etapowe" value={d.exercise}/><Pair label="Odpowiedź uczestnika" value={d.submission?.answer}/><Pair label="Kryteria" value={d.reference}/>
   {d.capstone&&<View style={{gap:8}}>
    <Pair label={d.capstone.scenario.title} value={d.capstone.scenario.description}/><Pair label="Decyzja kursanta" value={d.submission.decision==='hold'?'Wstrzymać do wyjaśnienia':d.submission.decision}/>
    {d.capstone.fields.map((f:string,i:number)=><Pair key={i} label={f} value={d.submission.sections[i]}/>)}
    {d.submission.risks.map((v:string,i:number)=><Pair key={i} label={'Zagrożenie '+(i+1)} value={v}/>)}
    {d.capstone.criteria.map((c:any)=><View key={c.id}><Text>{c.label} · {c.weight}%{c.critical?' · krytyczne':''}</Text><Text>{c.description}</Text><View style={{flexDirection:'row',gap:6}}>{[0,1,2].map(n=><Button key={n} label={(grades.capstone?.[c.id]===n?'● ':'')+n+'/2'} disabled={busy} fn={()=>setGrades(old=>({...old,capstone:{...old.capstone,[c.id]:n}}))}/>)}</View></View>)}
   </View>}
   {d.items?.map((q:any,i:number)=><View key={q.id} style={{gap:6}}>
    <Pair label={'Pytanie '+(i+1)} value={q.item.question}/><Pair label="Odpowiedź" value={d.answers[q.id]}/><Pair label="Odniesienie merytoryczne" value={q.item.technicalReference}/><Pair label="Kryteria" value={q.item.rubric}/>
    {Object.entries(marks).map(([k,v])=><View key={k}><Text>{v}</Text><View style={{flexDirection:'row',gap:6}}>{[0,1,2].map(n=><Button key={n} label={(grades[q.id]?.[k]===n?'● ':'')+n+'/2'} disabled={busy} fn={()=>setGrades(old=>({...old,[q.id]:{...old[q.id],[k]:n}}))}/>)}</View></View>)}
   </View>)}
   <TextInput accessibilityLabel="Informacja zwrotna" placeholder="Informacja zwrotna dla uczestnika (minimum 20 znaków)" multiline maxLength={4000} style={[field,{minHeight:76}]} value={feedback} editable={!busy} onChangeText={setFeedback}/>
   {d.kind==='exam'?<Button label="Zapisz ocenę egzaminu" disabled={busy||!completeExam||feedback.trim().length<20} fn={()=>void run(()=>decide('graded'))}/>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Button label="Zalicz etap" disabled={busy||feedback.trim().length<20||(d.capstone&&d.capstone.criteria.some((c:any)=>grades.capstone?.[c.id]===undefined||(c.critical&&grades.capstone[c.id]!==2)))} fn={()=>void run(()=>decide('accepted'))}/>
    <Button label="Zwróć etap do poprawy" disabled={busy||feedback.trim().length<20} fn={()=>void run(()=>decide('revise'))}/>
   </View>}
  </View>}
 </View>;
}
