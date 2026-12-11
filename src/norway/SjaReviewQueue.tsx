import React,{useEffect,useRef,useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import {supabase} from '../supabase';

type QueueItem={user_id:string;next_lesson:number;passed_stage:number};
type Kind='lesson'|'checkpoint'|'capstone';
type Target={user_id:string;kind:Kind;number:number};
type Ticket={target:Target;submission:Record<string,any>;reviewMaterial:Record<string,any>};
const stageEnds=[3,5,8,11,15,20,25,30];
const labels:Record<Kind,string>={lesson:'Lekcja',checkpoint:'Zadanie etapowe',capstone:'Końcowa SJA'};
const button={padding:11,borderRadius:8,borderWidth:1,borderColor:'#b4c9cd',backgroundColor:'white'} as const;
function getTarget(row:QueueItem):Target{
 const stage=row.passed_stage+1;
 if(stage<=8&&row.next_lesson>stageEnds[stage-1])return {user_id:row.user_id,kind:'checkpoint',number:stage};
 return {user_id:row.user_id,kind:row.next_lesson===30?'capstone':'lesson',number:row.next_lesson};
}
async function call(action:string,payload:Record<string,unknown>={}){
 const {data,error}=await supabase.functions.invoke('ta-sja-pilot',{body:{action,locale:'pl',payload}});
 if(error||!data?.ok)throw new Error('Nie udało się pobrać lub zapisać oceny. Odśwież kolejkę i sprawdź aktualny stan pracy.');
 return data;
}
export default function SjaReviewQueue(){
 const [queue,setQueue]=useState<QueueItem[]>([]);
 const [selected,setSelected]=useState<Ticket|null>(null);
 const [feedback,setFeedback]=useState('');
 const [levels,setLevels]=useState<Record<string,number>>({});
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let alive=true;call('review_queue').then(d=>{if(alive)setQueue(d.items)}).catch(e=>{if(alive)setMessage(e.message)});return()=>{alive=false}},[]);
 async function perform(fn:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setMessage('');
  try{await fn()}catch(e){setMessage(e instanceof Error?e.message:'Spróbuj ponownie.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function refresh(){setSelected(null);setQueue((await call('review_queue')).items)}
 async function read(target:Target){
  const {submission,reviewMaterial}=await call('review_read',target);
  setSelected({target,submission,reviewMaterial});setFeedback('');setLevels({});
 }
 async function decide(decision:'accepted'|'revise'){
  if(!selected)return;
  await call('review_decide',{...selected.target,submissionId:selected.submission.submissionId,decision,feedback,levels});
  await refresh();setMessage(decision==='accepted'?'Zaliczono tę pracę uczestnika.':'Przekazano informację do poprawy.');
 }
 const criteria=selected?.reviewMaterial.criteria;
 const s=selected?.submission;
 const m=selected?.reviewMaterial;
 const render=(title:string,value:unknown)=>typeof value==='string'&&value.length>0?<View key={title}><Text style={{fontWeight:'700'}}>{title}</Text><Text selectable style={{lineHeight:23}}>{value}</Text></View>:null;
 return <View style={{gap:10,marginBottom:22}}>
  <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'800'}}>SJA · prace uczestników</Text>
  <Pressable accessibilityRole="button" style={button} disabled={busy} onPress={()=>void perform(refresh)}><Text>Odśwież kolejkę ({queue.length})</Text></Pressable>
  {queue.map((row,i)=>{const target=getTarget(row);return <Pressable key={row.user_id} accessibilityRole="button" style={button} disabled={busy} onPress={()=>void perform(()=>read(target))}><Text>Praca {i+1} · {labels[target.kind]} {target.number}</Text></Pressable>})}
  {!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}
  {selected&&s&&m&&<View style={{gap:10,padding:14,backgroundColor:'#f1f6f4'}}>
   {render('Polecenie',m.exercise||m.task||m.scenario?.brief)}{render('Zadanie domowe',m.homework)}
   {render('Ćwiczenie kursanta',s.exercise)}{render('Praca domowa kursanta',s.homework)}
   {render('Pytanie',m.assessment?.question)}
   {render('Odpowiedź kursanta',typeof s.answer==='number'?m.assessment?.options?.[s.answer]:s.answer)}
   {render('Wskazówki do oceny',m.rubric||m.assessment?.feedback||m.assessment?.answer)}
   {m.stageWork?.map((work:{number:number;title:string;exercise:string;homework:string;question:string;answer:string})=><View key={work.number} style={{gap:5}}>
    <Text style={{fontWeight:'700'}}>Lekcja {work.number} · {work.title}</Text>
    {render('Ćwiczenie',work.exercise)}{render('Praca domowa',work.homework)}{render(work.question,work.answer)}
   </View>)}
   {s.general&&Object.entries(s.general).map(([k,v])=>render(k,v))}
   {Array.isArray(s.rows)&&s.rows.map((r:Record<string,string>,i:number)=><View key={i}><Text style={{fontWeight:'700'}}>{i+1}. {r.step}</Text>{Object.entries(r).filter(([k])=>k!=='step').map(([k,v])=>render(k,v))}</View>)}
   {Array.isArray(criteria)&&criteria.map((c:{id:string;description:string;weight:number;critical:boolean})=><View key={c.id}><Text>{c.description} · {c.weight}%{c.critical?' · krytyczne':''}</Text><View style={{flexDirection:'row',gap:8}}>{[0,1,2].map(v=><Pressable key={v} style={button} accessibilityRole="radio" accessibilityState={{checked:levels[c.id]===v}} disabled={busy} onPress={()=>setLevels(old=>({...old,[c.id]:v}))}><Text>{levels[c.id]===v?'● ':''}{v}/2</Text></Pressable>)}</View></View>)}
   <TextInput accessibilityLabel="Informacja zwrotna dla kursanta" placeholder="Informacja zwrotna dla kursanta (minimum 20 znaków)" multiline maxLength={5000} editable={!busy} value={feedback} onChangeText={setFeedback} style={[button,{minHeight:80}]}/>
   <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{(['accepted','revise'] as const).map(d=><Pressable key={d} style={button} accessibilityRole="button" disabled={busy||feedback.trim().length<20||(d==='accepted'&&Array.isArray(criteria)&&criteria.some((c:{id:string})=>levels[c.id]===undefined))} onPress={()=>void perform(()=>decide(d))}><Text>{d==='accepted'?'Zalicz pracę uczestnika':'Zwróć do poprawy'}</Text></Pressable>)}</View>
  </View>}
 </View>;
}
