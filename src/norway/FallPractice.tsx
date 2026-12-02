import {workplaceCourse,formLanguages,reviewNotice} from '../../public/academy/norge-practice.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {Linking,Platform,Pressable,Text,View} from 'react-native';
import {practice,workplaceAwards,createInstructorLink,downloadPracticePdf,downloadSigned} from './practiceClient';
import {practiceForm,combinedRecord} from './fallPracticePdf.mjs';
import type {Locale} from './studyClient';
const copy={
 pl:{title:'Praktyka u pracodawcy',intro:'Pobierz formularz z numerem swojego kursu. Prowadzący wyznaczony przez pracodawcę pokazuje używany sprzęt, obserwuje Twoje próby i podpisuje ich wynik. Wgraj podpisany dokument samodzielnie albo przekaż prowadzącemu link do przesłania formularza.',form:'Pobierz formularz dla prowadzącego',send:'Wgraj podpisany formularz',file:'Pobierz przesłany dokument',pending:'Dokument wpłynął. Trenerki sprawdza podpis, numer formularza i zakres ćwiczeń.',revise:'Dokument wymaga poprawy',verified:'Praktyka potwierdzona.',theory:'Do wspólnego dokumentu potrzebne jest także zaliczenie teorii.',combined:'Pobierz dyplom ukończenia kursu',types:'PDF, JPG lub PNG, maks. 4 MB. Wielostronicowy formularz prześlij jako jeden PDF.',error:'Nie udało się wykonać operacji. Spróbuj ponownie.',bad:'Wybierz PDF, JPG lub PNG o rozmiarze do 4 MB.',retry:'Odśwież',web:'Otwórz dokumenty w przeglądarce'},
 nb:{title:'Praksis hos arbeidsgiver',intro:'Last ned skjemaet med din referanse. Instruktøren som arbeidsgiver har utpekt, viser det aktuelle utstyret, observerer øvelsene dine og signerer resultatet. Last opp det signerte skjemaet selv, eller del en opplastingslenke med instruktøren.',form:'Last ned instruktørens skjema',send:'Last opp signert skjema',file:'Last ned innsendt dokument',pending:'Dokumentet er mottatt. Trenerki kontrollerer signatur, skjemareferanse og øvelser.',revise:'Dokumentet må rettes',verified:'Praksis er bekreftet.',theory:'Bestått teori kreves også for samlet dokumentasjon.',combined:'Last ned kursbevis',types:'PDF, JPG eller PNG, maks 4 MB. Send flere sider som én PDF.',error:'Handlingen kunne ikke fullføres. Prøv igjen.',bad:'Velg en PDF, JPG eller PNG på inntil 4 MB.',retry:'Oppdater',web:'Åpne dokumentene i nettleseren'},
 en:{title:'Practical training with your employer',intro:'Download the form with your reference. The instructor appointed by your employer demonstrates the actual equipment, observes you practising and signs the outcome. Upload the signed form yourself or share an upload link with the instructor.',form:'Download instructor form',send:'Upload signed form',file:'Download submitted document',pending:'Document received. Trenerki will check the signature, form reference and exercises.',revise:'Please correct the document',verified:'Practical training verified.',theory:'Passing theory is also required for the combined record.',combined:'Download course certificate',types:'PDF, JPG or PNG, up to 4 MB. Send multiple pages as one PDF.',error:'Could not complete the operation. Please try again.',bad:'Select a PDF, JPG or PNG up to 4 MB.',retry:'Refresh',web:'Open documents in your browser'}
};
const feedbackMessages:Record<string,Record<Locale,string>>={
 'form.signature':{pl:'Poproś prowadzącego o podpis i datę w polu dla prowadzącego. Prześlij ponownie cały formularz.',nb:'Be instruktøren signere og datere feltet for instruktøren. Last opp hele skjemaet på nytt.',en:'Ask your instructor to sign and date the instructor field. Upload the complete form again.'},
 'form.outcome':{pl:'Poproś prowadzącego o zaznaczenie wyniku ćwiczeń i wgraj formularz ponownie.',nb:'Be instruktøren markere resultatet av øvelsene og last opp skjemaet på nytt.',en:'Ask your instructor to mark the outcome of the exercises, then upload the form again.'}
};
const sharing={
 pl:{create:'Utwórz link dla prowadzącego',renew:'Utwórz nowy link',help:'Przekaż link prowadzącemu praktykę. Może wgrać podpisany formularz bez konta. Link działa przez 7 dni. Nowy link zastępuje poprzedni.',copy:'Kopiuj link',copied:'Skopiowano link',select:'Zaznacz i skopiuj adres z pola poniżej.'},
 nb:{create:'Lag lenke til instruktøren',renew:'Lag ny lenke',help:'Del lenken med instruktøren, som kan levere signert skjema uten konto. Lenken varer i 7 dager. En ny lenke erstatter den forrige.',copy:'Kopier lenke',copied:'Lenken er kopiert',select:'Marker og kopier adressen i feltet nedenfor.'},
 en:{create:'Create instructor link',renew:'Create new link',help:'Share the link with the instructor, who can upload the signed form without an account. It lasts 7 days. A new link replaces the previous one.',copy:'Copy link',copied:'Link copied',select:'Select and copy the address in the field below.'}
};
export function PracticeButton({label,fn,disabled=false}:{label:string;fn:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={fn} style={{alignSelf:'flex-start',paddingVertical:9,paddingHorizontal:14,borderWidth:1,borderColor:'#91b4a5',borderRadius:7,opacity:disabled?.5:1}}><Text style={{fontWeight:'700',color:'#174c3e'}}>{label}</Text></Pressable>;
}
export default function FallPractice({course,locale,initiallyOpen=false}:{course:string;locale:Locale;initiallyOpen?:boolean}){
 const t=copy[locale], [open,setOpen]=useState(initiallyOpen),[state,setState]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [instructorLink,setInstructorLink]=useState(''),[copyMessage,setCopyMessage]=useState('');
 const share=sharing[locale];
 const lock=useRef(false);
 const topic=workplaceCourse(course);
 const request=(action:string,details:Record<string,unknown>={})=>practice(action,locale,{...details,course});
 async function invite(){const url=await createInstructorLink(locale,course);setInstructorLink(url);setCopyMessage('');setState(await request('state'))}
 async function copyLink(){try{await navigator.clipboard.writeText(instructorLink);setCopyMessage(share.copied)}catch{setCopyMessage(share.select)}}
 useEffect(()=>{let active=true;if(open&&Platform.OS==='web')request('state').then(s=>{if(active)setState(s)}).catch(()=>{if(active)setError(t.error)});return()=>{active=false}},[course,open,locale]);
 useEffect(()=>{
  if(!open||state?.status!=='pending'||Platform.OS!=='web')return;
  let active=true;
  const timer=setInterval(()=>{if(document.visibilityState==='visible')request('state').then(s=>{if(active)setState(s)}).catch(()=>{});},15000);
  return ()=>{active=false;clearInterval(timer)};
 },[open,state?.status,course,locale]);
 async function act(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn()}catch(e){setError((e as Error).message==='invalid_file'?t.bad:t.error)}finally{lock.current=false;setBusy(false)}}
 async function form(language:Locale){const s=await request('form');setState(s);await downloadPracticePdf(practiceForm(language,s.ref,course),'Trenerki-'+topic.form+'-'+s.ref+'-'+language)}
 async function upload(f:File){
  if(!f.size||f.size>4194304)throw Error('invalid_file');
  const mime=({'pdf':'application/pdf','jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png'} as Record<string,string>)[(f.name.split('.').pop()||'').toLowerCase()]||f.type;
  if(!['application/pdf','image/jpeg','image/png'].includes(mime))throw Error('invalid_file');
  const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(f)});
  await request('upload',{ref:state.ref,version:state.version,mime,data});setState(await request('state'));
 }
 return <View style={{borderWidth:1,borderColor:'#c7d9cf',backgroundColor:'#f4f8f5',padding:14,borderRadius:10,gap:10}}>
  <Pressable onPress={()=>setOpen(!open)} accessibilityRole="button" accessibilityState={{expanded:open}}><Text style={{fontSize:18,fontWeight:'700',color:'#19493d'}}>{open?'−': '+'}  {t.title}</Text></Pressable>
  {open&&<><Text style={{lineHeight:22}}>{topic[locale].rule}</Text><Text style={{lineHeight:22}}>{t.intro}</Text>
  {Platform.OS!=='web'?<PracticeButton label={t.web} fn={()=>void Linking.openURL('https://trenerki.com/norge-pilot?kurs='+encodeURIComponent(course)+'&praktyka=1&lang='+locale)}/>:<>
   <Text style={{fontWeight:'700'}}>{t.form}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {(Object.keys(formLanguages) as Locale[]).map(language=><PracticeButton key={language} label={formLanguages[language]+' (PDF)'} disabled={busy||!state} fn={()=>void act(()=>form(language))}/>)}
   </View>
   {state&&['form','revise'].includes(state.status)&&<View style={{gap:7}}>
    <PracticeButton label={instructorLink?share.renew:share.create} disabled={busy} fn={()=>void act(invite)}/>
    {!!instructorLink&&<><Text>{share.help}</Text>{React.createElement('input',{type:'text',readOnly:true,value:instructorLink,'aria-label':share.copy,onFocus:(e:React.FocusEvent<HTMLInputElement>)=>e.target.select(),style:{width:'100%',maxWidth:650,padding:8,boxSizing:'border-box'}})}<PracticeButton label={share.copy} fn={()=>void copyLink()}/>{!!copyMessage&&<Text accessibilityLiveRegion="polite">{copyMessage}</Text>}</>}
   </View>}
   {state?.ref&&['form','revise'].includes(state.status)&&<><Text>{t.types}</Text>{React.createElement('a',{href:'/academy/prywatnosc.html#praksis',target:'_blank',rel:'noreferrer'},reviewNotice[locale])}<Text style={{fontWeight:'700'}}>{t.send}</Text>{React.createElement('input',{type:'file',accept:'.pdf,.jpg,.jpeg,.png','aria-label':t.send,disabled:busy,style:{maxWidth:'100%'},onChange:(e:React.ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];e.target.value='';if(f)void act(()=>upload(f))}})}</>}
   {state?.status==='pending'&&<Text>{t.pending}</Text>}{state?.status==='revise'&&<Text>{t.revise} · {feedbackMessages[state.feedback]?.[locale]||state.feedback}</Text>}
   {state?.status==='verified'&&<Text>{t.verified} {!state.theory&&t.theory}</Text>}
   {state&&state.status!=='form'&&<PracticeButton label={t.file} disabled={busy} fn={()=>void act(async()=>downloadSigned(await request('file')))}/>}
   {state?.complete&&<PracticeButton label={t.combined} disabled={busy} fn={()=>void act(async()=>{const r=(await workplaceAwards()).find(item=>item.course===course);if(!r)throw Error('pending');await downloadPracticePdf(combinedRecord(locale,r),'Trenerki-'+topic.form+'-'+r.ref+'-'+locale)})}/>}
   <PracticeButton label={t.retry} disabled={busy} fn={()=>void act(async()=>setState(await request('state')))}/>
  </>}{!!error&&<Text accessibilityRole="alert">{error}</Text>}</>}
 </View>;
}
