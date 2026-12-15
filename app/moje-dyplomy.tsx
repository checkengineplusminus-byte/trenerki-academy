import React,{useEffect,useState} from 'react';
import {ScrollView,View,Text,Pressable,ActivityIndicator,Platform,Linking} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import {downloadDiploma,type Diploma} from '../src/diplomaApi';

import {AcademyGrid} from '../src/AcademyGrid';

import {downloadPilotRecord} from '../src/norway/pilotRecord';
import {myNorwayLearning,learningLabels,type TheoryRecord} from '../src/norway/myLearning';
import {workplaceAwards,downloadPracticePdf} from '../src/norway/practiceClient';
import {combinedRecord} from '../src/norway/fallPracticePdf.mjs';
import {workplaceCourse,formLanguages} from '../public/academy/norge-practice.mjs';
const ink='#14263B',muted='#53677D';
type StoredDiploma=Diploma&{course_slug:string;revoked_at?:string|null};
export default function MyDiplomas(){
 const router=useRouter();
 const {market,lang}=useLocalSearchParams<{market?:string;lang?:string}>();
 const noMarket=market==='no', ui=noMarket?(lang==='pl'||lang==='en'?lang:'nb'):'pl';
 const local=(pl:string,nb:string,en:string)=>ui==='nb'?nb:ui==='en'?en:pl;
 const marketArgs={market:'no',lang:ui};
 const myCourses=()=>router.push(noMarket?{pathname:'/moje-kursy',params:marketArgs}:'/moje-kursy');
 const [norway,setNorway]=useState<Awaited<ReturnType<typeof workplaceAwards>>>([]);
 const [theory,setTheory]=useState<TheoryRecord[]>([]);
 const [items,setItems]=useState<StoredDiploma[]>([]);
 const [busy,setBusy]=useState(true),[error,setError]=useState(''),[downloading,setDownloading]=useState<string|null>(null);
 useEffect(()=>{let active=true;(async()=>{
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError||!user){router.replace('/konto');return;}
   const {data,error:dbError}=await supabase.from('ta_certificates')
    .select('id,course_slug,certificate_no,holder_name,title_pl,title_en,issued_at,is_demo,revoked_at')
    .eq('user_id',user.id).eq('is_demo',false).is('revoked_at',null)
    .order('issued_at',{ascending:false}).limit(250);
   if(dbError)throw dbError;
   if(active)setItems((data||[]) as StoredDiploma[]);
   const [issued,overview]=await Promise.all([workplaceAwards().catch(()=>null),myNorwayLearning().catch(()=>null)]);
   if(!active)return;
   if(issued)setNorway(issued);
   if(overview?.records)setTheory(overview.records);
   if(!issued||!overview||(!overview.records&&overview.courses.length))setError('Nie udało się pobrać wszystkich norweskich dokumentów. Otwórz kurs lub odśwież stronę.');
  }catch(e:any){if(active)setError(e.message||'Nie można pobrać dyplomów.');}
  finally{if(active)setBusy(false);}
 })();return()=>{active=false};},[]);
 async function getFile(d:StoredDiploma,lang:'pl'|'en'){
  if(downloading)return;
  setDownloading(d.id+lang);setError('');
  try{await downloadDiploma(d.id,lang);}catch(e:any){setError(e.message||'Nie można pobrać PDF.');}
  finally{setDownloading(null);}
 }
 return <ScrollView style={{flex:1,backgroundColor:'#F7F9FC'}} contentContainerStyle={{padding:20,paddingBottom:80,maxWidth:1920,alignSelf:'center',width:'100%',gap:15}}>
  <Pressable onPress={myCourses} accessibilityRole="button">
   <Text style={{color:'#2C587B',fontWeight:'800'}}>{local("← Moje kursy","← Mine kurs","← My courses")}</Text>
  </Pressable>
  <Text style={{fontSize:31,fontWeight:'900',color:ink}}>{local("Moje dyplomy","Mine kursbevis","My certificates")}</Text>
  {busy&&<ActivityIndicator color={ink}/>}
  {!!error&&<Text style={{backgroundColor:'#fff1e7',color:'#9b4430',padding:12,borderRadius:9}}>{error}</Text>}
  {!busy&&!error&&!items.length&&!norway.length&&!theory.length&&<View style={{backgroundColor:'white',borderWidth:1,borderColor:'#DCE4ED',borderRadius:14,padding:23,gap:11}}>
   <Text style={{fontSize:19,fontWeight:'800',color:ink}}>{local("Nie masz jeszcze dyplomów","Du har ingen kursbevis ennå","No certificates yet")}</Text>
   <Text style={{color:muted,lineHeight:22}}>{local("Po ukończeniu kursu i zaliczeniu egzaminu dyplom pojawi się tutaj. Na kursach z praktyką wymagane jest również potwierdzenie ćwiczeń u pracodawcy.","Når du har bestått prøven, finner du teoribekreftelsen her. For samlet dokumentasjon må praksis på arbeidsplassen også godkjennes.","Your theory record appears here after you pass the exam. Combined certificates also require approved workplace practice.")}</Text>
   <Pressable onPress={myCourses} style={{backgroundColor:'#F8E5B9',padding:12,borderRadius:10}}>
    <Text style={{color:ink,fontWeight:'800',textAlign:'center'}}>{local("Wróć do moich kursów","Tilbake til mine kurs","Back to my courses")}</Text>
   </Pressable>
  </View>}
  {theory.map(record=>{
   const t=learningLabels[record.lang]??learningLabels.nb;
   return <View key={record.id} style={{backgroundColor:'white',borderRadius:14,padding:18,gap:10}}>
    <Text style={{fontSize:19,fontWeight:'800',color:ink}}>{record.title}</Text>
    <Text style={{color:muted}}>{t.record} · {new Date(record.completedAt).toLocaleDateString(record.lang,{timeZone:'Europe/Oslo'})}</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
     {Platform.OS==='web'?(['nb','pl','en'] as const).map(lang=><Pressable key={lang} accessibilityRole="button" disabled={!!downloading} onPress={async()=>{
      if(downloading)return;
      setDownloading(record.id+lang);setError('');
      try{await downloadPilotRecord(record.slug,lang,record.id)}catch{setError(t.error)}finally{setDownloading(null)}
     }} style={{backgroundColor:'#EFF3F8',borderRadius:10,padding:13}}>
      <Text style={{color:ink,fontWeight:'700'}}>{formLanguages[lang]} (PDF){downloading===record.id+lang?' …':''}</Text>
     </Pressable>):<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL('https://trenerki.com/moje-dyplomy').catch(()=>setError(t.error))} style={{backgroundColor:'#EFF3F8',borderRadius:10,padding:13}}>
      <Text style={{color:ink,fontWeight:'700'}}>Trenerki.com · PDF ↗</Text>
     </Pressable>}
    </View>
   </View>;
  })}
  {norway.map(award=><View key={award.id} style={{backgroundColor:'white',borderRadius:14,padding:18,gap:10}}>
   <Text style={{fontSize:19,fontWeight:'800',color:ink}}>{workplaceCourse(award.course)?.[ui].name}</Text>
   <Text>{award.practice.name} · {award.issuedAt.slice(0,10)}</Text><Text>{award.id}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{(['pl','nb','en'] as const).map(lang=><Pressable key={lang} accessibilityRole="button" disabled={!!downloading} onPress={async()=>{
    if(Platform.OS!=='web'){router.push({pathname:'/norge-pilot',params:{kurs:award.course,lang,praktyka:'1'}});return}
    setDownloading(award.id+lang);setError('');
    try{await downloadPracticePdf(combinedRecord(lang,award),'Trenerki-'+award.id+'-'+lang)}catch{setError('Nie udało się pobrać dyplomu.')}finally{setDownloading(null)}
   }} style={{backgroundColor:'#EFF3F8',borderRadius:10,padding:11}}><Text>{formLanguages[lang]} (PDF)</Text></Pressable>)}</View>
  </View>)}
  <AcademyGrid>{items.map(item=><View key={item.id} style={{backgroundColor:'white',borderWidth:1,borderColor:'#DCE4ED',borderRadius:14,padding:17,gap:9}}>
   <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:8,flexWrap:'wrap'}}>
    <Text style={{fontSize:19,fontWeight:'900',color:ink,flexShrink:1}}>{item.title_pl}</Text>
    <Text style={{fontWeight:'800',fontSize:11,color:'#8e7039'}}>{item.certificate_no}</Text>
   </View>
   <Text style={{color:muted,fontSize:13}}>{new Date(item.issued_at).toLocaleDateString('pl-PL',{timeZone:'Europe/Warsaw'})} · {item.holder_name}</Text>
   <Text style={{fontSize:13,color:muted}}>{item.title_en}</Text>
   <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
    <Pressable onPress={()=>router.push({pathname:'/dyplom',params:{course:item.course_slug}})} style={{backgroundColor:ink,borderRadius:10,padding:11}}>
     <Text style={{color:'white',fontWeight:'800'}}>Zobacz dyplom</Text>
    </Pressable>
    {Platform.OS==='web'&&(['pl','en'] as const).map(lang=><Pressable key={lang} disabled={!!downloading} accessibilityRole="button"
      onPress={()=>void getFile(item,lang)} style={{backgroundColor:'#EFF3F8',borderRadius:10,padding:11,opacity:!!downloading?.6:1}}>
      <Text style={{color:ink,fontWeight:'800'}}>{downloading===item.id+lang?'Przygotowuję…':'PDF '+lang.toUpperCase()}</Text>
    </Pressable>)}
   </View>
  </View>)}</AcademyGrid>
 </ScrollView>;
}
