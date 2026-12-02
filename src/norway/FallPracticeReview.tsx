import {workplaceCourses,workplaceCourse} from '../../public/academy/norge-practice.mjs';
import React,{useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {PracticeButton} from './FallPractice';
import {practice,downloadSigned} from './practiceClient';

const fields={name:'Imię i nazwisko uczestnika z formularza',company:'Pracodawca i miejsce',trainer:'Prowadzący praktykę',date:'Data praktyki (RRRR-MM-DD)',scope:'Sprzęt i zakres potwierdzonych prób'};
export default function FallPracticeReview(){
 const [items,setItems]=useState<any[]|null>(null),[doc,setDoc]=useState<any>(null),[form,setForm]=useState<Record<string,string>>({}),[checked,setChecked]=useState(false);
 const [feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=React.useRef(false);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn()}catch{setError('Nie udało się wykonać operacji. Odśwież kolejkę.')}finally{lock.current=false;setBusy(false)}}
 async function refresh(){setItems((await Promise.all(Object.keys(workplaceCourses).map(async course=>(await practice('queue','pl',{course})).map((item:any)=>({...item,course}))))).flat());setDoc(null)}
 async function inspect(ref:string,course:string){const d=await practice('inspect','pl',{ref,course});downloadSigned(d);setDoc({ref,course,version:d.version});setChecked(false);setForm({});setFeedback('')}
 async function decide(decision:string){await practice('decide','pl',{...doc,decision,details:form,checked,feedback});await refresh()}
 return <View style={{gap:10,marginBottom:22}}><Text accessibilityRole="header" style={{fontWeight:'800',fontSize:20}}>Praktyki u pracodawcy · dokumenty do sprawdzenia</Text>
 <PracticeButton label="Sprawdź zgłoszenia praktyki" disabled={busy} fn={()=>void run(refresh)}/>
 {items?.length===0&&<Text>Brak dokumentów do sprawdzenia.</Text>}
 {items?.map(r=><PracticeButton key={r.ref} label={workplaceCourse(r.course).pl.name+' · '+r.ref} disabled={busy} fn={()=>void run(()=>inspect(r.ref,r.course))}/>)}
 {doc&&<View style={{gap:7}}><Text selectable>{workplaceCourse(doc.course).pl.name} · {doc.ref}</Text>{Object.entries(fields).map(([k,v])=><View key={k}><Text>{v}</Text><TextInput accessibilityLabel={v} maxLength={700} value={form[k]||''} onChangeText={s=>setForm({...form,[k]:s})} style={{borderWidth:1,padding:7}}/></View>)}
 <PracticeButton label={(checked?'✓ ':'')+'Sprawdzono uczestnika, numer, podpis, kompetencje prowadzącego, opis prób i pozytywną ocenę.'} disabled={busy} fn={()=>setChecked(!checked)}/>
 <PracticeButton label="Potwierdź praktykę" disabled={busy||!checked||Object.keys(fields).some(k=>!form[k]?.trim())} fn={()=>void run(()=>decide('verified'))}/>
 <Text>Powód zwrotu do poprawy</Text><TextInput accessibilityLabel="Powód zwrotu" value={feedback} maxLength={1000} onChangeText={setFeedback} style={{borderWidth:1,padding:7}}/>
 <PracticeButton label="Zwróć formularz" disabled={busy||feedback.trim().length<5} fn={()=>void run(()=>decide('revise'))}/></View>}
 {!!error&&<Text accessibilityRole="alert">{error}</Text>}</View>;
}
