import React,{useEffect,useRef,useState} from 'react';
import {Linking,Platform,Pressable,Text,View} from 'react-native';
import {practice,downloadPracticePdf,downloadSigned} from './practiceClient';
import {practiceForm,combinedRecord} from './fallPracticePdf.mjs';
import type {Locale} from './studyClient';
const copy={
 pl:{title:'Praktyka u pracodawcy',intro:'Pobierz formularz z numerem swojego kursu. Prowadzący wyznaczony przez pracodawcę pokazuje używany sprzęt, obserwuje Twoje próby i podpisuje ich wynik. Wgraj podpisany PDF lub zdjęcie wszystkich wymaganych pól.',form:'Pobierz formularz dla prowadzącego',send:'Wgraj podpisany formularz',file:'Pobierz przesłany dokument',pending:'Dokument wpłynął. Trenerki sprawdza podpis, numer formularza i zakres ćwiczeń.',revise:'Dokument wymaga poprawy',verified:'Praktyka potwierdzona.',theory:'Do wspólnego dokumentu potrzebne jest także zaliczenie teorii.',combined:'Pobierz dokument teorii i praktyki',types:'PDF, JPG lub PNG, maks. 4 MB. Wielostronicowy formularz prześlij jako jeden PDF.',error:'Nie udało się wykonać operacji. Spróbuj ponownie.',bad:'Wybierz PDF, JPG lub PNG o rozmiarze do 4 MB.',retry:'Odśwież',web:'Otwórz dokumenty w przeglądarce'},
 nb:{title:'Praksis hos arbeidsgiver',intro:'Last ned skjemaet med din referanse. Instruktøren som arbeidsgiver har utpekt, viser det aktuelle utstyret, observerer øvelsene dine og signerer resultatet. Last opp en signert PDF eller et bilde med alle nødvendige felt.',form:'Last ned instruktørens skjema',send:'Last opp signert skjema',file:'Last ned innsendt dokument',pending:'Dokumentet er mottatt. Trenerki kontrollerer signatur, skjemareferanse og øvelser.',revise:'Dokumentet må rettes',verified:'Praksis er bekreftet.',theory:'Bestått teori kreves også for samlet dokumentasjon.',combined:'Last ned dokumentasjon for teori og praksis',types:'PDF, JPG eller PNG, maks 4 MB. Send flere sider som én PDF.',error:'Handlingen kunne ikke fullføres. Prøv igjen.',bad:'Velg en PDF, JPG eller PNG på inntil 4 MB.',retry:'Oppdater',web:'Åpne dokumentene i nettleseren'},
 en:{title:'Practical training with your employer',intro:'Download the form with your reference. The instructor appointed by your employer demonstrates the actual equipment, observes you practising and signs the outcome. Upload the signed PDF or a photo showing all required fields.',form:'Download instructor form',send:'Upload signed form',file:'Download submitted document',pending:'Document received. Trenerki will check the signature, form reference and exercises.',revise:'Please correct the document',verified:'Practical training verified.',theory:'Passing theory is also required for the combined record.',combined:'Download theory and practice record',types:'PDF, JPG or PNG, up to 4 MB. Send multiple pages as one PDF.',error:'Could not complete the operation. Please try again.',bad:'Select a PDF, JPG or PNG up to 4 MB.',retry:'Refresh',web:'Open documents in your browser'}
};
export function PracticeButton({label,fn,disabled=false}:{label:string;fn:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={fn} style={{alignSelf:'flex-start',paddingVertical:9,paddingHorizontal:14,borderWidth:1,borderColor:'#91b4a5',borderRadius:7,opacity:disabled?.5:1}}><Text style={{fontWeight:'700',color:'#174c3e'}}>{label}</Text></Pressable>;
}
export default function FallPractice({locale,initiallyOpen=false}:{locale:Locale;initiallyOpen?:boolean}){
 const t=copy[locale], [open,setOpen]=useState(initiallyOpen),[state,setState]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 useEffect(()=>{let active=true;if(open&&Platform.OS==='web')practice('state',locale).then(s=>{if(active)setState(s)}).catch(()=>{if(active)setError(t.error)});return()=>{active=false}},[open,locale]);
 async function act(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn()}catch(e){setError((e as Error).message==='invalid_file'?t.bad:t.error)}finally{lock.current=false;setBusy(false)}}
 async function form(){const s=await practice('form',locale);setState(s);await downloadPracticePdf(practiceForm(locale,s.ref),'Trenerki-fallsikring-'+s.ref)}
 async function upload(f:File){
  if(!f.size||f.size>4194304)throw Error('invalid_file');
  const mime=({'pdf':'application/pdf','jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png'} as Record<string,string>)[(f.name.split('.').pop()||'').toLowerCase()]||f.type;
  if(!['application/pdf','image/jpeg','image/png'].includes(mime))throw Error('invalid_file');
  const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(f)});
  await practice('upload',locale,{ref:state.ref,version:state.version,mime,data});setState(await practice('state',locale));
 }
 return <View style={{borderWidth:1,borderColor:'#c7d9cf',backgroundColor:'#f4f8f5',padding:14,borderRadius:10,gap:10}}>
  <Pressable onPress={()=>setOpen(!open)} accessibilityRole="button" accessibilityState={{expanded:open}}><Text style={{fontSize:18,fontWeight:'700',color:'#19493d'}}>{open?'−': '+'}  {t.title}</Text></Pressable>
  {open&&<><Text style={{lineHeight:22}}>{t.intro}</Text>
  {Platform.OS!=='web'?<PracticeButton label={t.web} fn={()=>void Linking.openURL('https://trenerki.com/norge-pilot?kurs=no-fallsikring-teori&lang='+locale)}/>:<>
   <PracticeButton label={t.form} disabled={busy||!state} fn={()=>void act(form)}/>
   {state?.ref&&['form','revise'].includes(state.status)&&<><Text>{t.types}</Text><Text style={{fontWeight:'700'}}>{t.send}</Text>{React.createElement('input',{type:'file',accept:'.pdf,.jpg,.jpeg,.png','aria-label':t.send,disabled:busy,style:{maxWidth:'100%'},onChange:(e:React.ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];e.target.value='';if(f)void act(()=>upload(f))}})}</>}
   {state?.status==='pending'&&<Text>{t.pending}</Text>}{state?.status==='revise'&&<Text>{t.revise} · {state.feedback}</Text>}
   {state?.status==='verified'&&<Text>{t.verified} {!state.theory&&t.theory}</Text>}
   {state&&state.status!=='form'&&<PracticeButton label={t.file} disabled={busy} fn={()=>void act(async()=>downloadSigned(await practice('file',locale)))}/>}
   {state?.complete&&<PracticeButton label={t.combined} disabled={busy} fn={()=>void act(async()=>{const r=await practice('combined',locale);await downloadPracticePdf(combinedRecord(locale,r),'Trenerki-fallsikring-'+r.ref+'-'+locale)})}/>}
   <PracticeButton label={t.retry} disabled={busy} fn={()=>void act(async()=>setState(await practice('state',locale)))}/>
  </>}{!!error&&<Text accessibilityRole="alert">{error}</Text>}</>}
 </View>;
}
