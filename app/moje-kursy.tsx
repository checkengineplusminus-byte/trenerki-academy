import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ScrollView,View,Text,Pressable,ActivityIndicator,useWindowDimensions,Platform,Linking} from 'react-native';
import {useRouter,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {supabase} from '../src/supabase';
import {myNorwayLearning,learningLabels,type NorwayPurchase} from '../src/norway/myLearning';
import {academyAction} from '../src/academyApi';
// @ts-ignore — pomocniki bez zależności, sprawdzane testami Node.
import {isAccountingCourse,courseDestination,courseFinished} from '../src/accounting/course-entry.js';
// @ts-ignore — pagination and current-curriculum counts covered by Node tests.
import {loadCourseProgress} from '../src/learning/course-progress.js';
import {accountingCardProgress,readAccountingRecords} from '../src/accounting/program-records.js';
import {AcademyGrid,courseColumns} from '../src/AcademyGrid';
type Enrollment={course_slug:string,expires_at:string,status:string,ta_courses:{title_pl:string}|null};
type Diploma={course_slug:string;certificate_no:string;is_demo:boolean;issued_at:string};
type CourseRow=Enrollment&{progress:number;completedCount:number;lessonCount:number;progressAvailable:boolean;programTopics?:number|null;started?:boolean};
export default function MyCourses(){
 const [norway,setNorway]=useState<NorwayPurchase[]>([]);
 const {width}=useWindowDimensions();
 const columns=courseColumns(width);
 const [visibleSections,setVisibleSections]=useState<Record<string,number>>({});
 const {checkout,session_id:sessionId,market,lang}=useLocalSearchParams<{checkout?:string;session_id?:string;market?:string;lang?:string}>();
 const noMarket=market==='no', ui=noMarket?(lang==='pl'||lang==='en'?lang:'nb'):'pl';
 const local=(pl:string,nb:string,en:string)=>ui==='nb'?nb:ui==='en'?en:pl;
 const marketArgs={market:'no',lang:ui};
 const openCatalog=()=>noMarket?void Linking.openURL('https://trenerki.com/academy/norge.html?lang='+ui):router.push('/');
 const diplomas=()=>router.push(noMarket?{pathname:'/moje-dyplomy',params:marketArgs}:'/moje-dyplomy');
 // Reklamy: dopiero potwierdzony webhook płatności, nigdy sam powrót z checkout.
 useEffect(()=>{
  if(Platform.OS!=='web'||checkout!=='success'||!/^cs_live_[A-Za-z0-9]+$/.test(sessionId))return;
  let mounted=true,queryAttempts=0,sendAttempts=0;
  let timer:ReturnType<typeof setTimeout>|undefined;
  function publish(order:{stripe_checkout_session_id:string;amount_grosze:number;currency:string}){
   if(!mounted)return;
   const ads=(window as any).TrenerkiAds;
   if(ads&&typeof ads.recordPurchase==='function'){
    ads.recordPurchase({transaction_id:order.stripe_checkout_session_id,amount_grosze:order.amount_grosze,currency:'PLN'});
   }else if(sendAttempts++<30){timer=setTimeout(()=>publish(order),500);}
  }
  async function confirmPaid(){
   if(!mounted)return;
   try{
    const {data:{user}}=await supabase.auth.getUser();
    if(user){
     const {data:order,error:orderError}=await supabase.from('ta_enrollments')
      .select('stripe_checkout_session_id,stripe_payment_intent_id,amount_grosze,currency,status')
      .eq('user_id',user.id).eq('stripe_checkout_session_id',sessionId).maybeSingle();
     if(!orderError&&order){
      if(order.status==='active'&&typeof order.stripe_payment_intent_id==='string'&&order.stripe_payment_intent_id.startsWith('pi_')&&
       Number.isSafeInteger(order.amount_grosze)&&order.amount_grosze>0&&String(order.currency).trim().toUpperCase()==='PLN')publish(order);
      return;
     }
    }
   }catch{}
   if(mounted&&queryAttempts++<30)timer=setTimeout(()=>void confirmPaid(),2000);
  }
  void confirmPaid();return()=>{mounted=false;if(timer)clearTimeout(timer)};
 },[checkout,sessionId]);
 const router=useRouter(),[creditBalance,setCreditBalance]=useState(0),[creditHistory,setCreditHistory]=useState<any[]>([]),[showCreditHistory,setShowCreditHistory]=useState(false),[certificates,setCertificates]=useState<Record<string,Diploma>>({}),[items,setItems]=useState<CourseRow[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(true),[isAdmin,setAdmin]=useState(false);
 const readVersion=useRef(0);
 useFocusEffect(useCallback(()=>{void load();return()=>{++readVersion.current;};},[router]));
 async function load(){
  const run=++readVersion.current;
  setBusy(true);setError('');
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(run!==readVersion.current)return;
   if(authError)throw new Error('Chwilowo nie można potwierdzić sesji. Spróbuj ponownie — nie wylogowaliśmy Cię.');
   if(!user){router.replace('/konto');return;}
   void supabase.functions.invoke('ta-credit',{body:{action:'balance'}}).then(({data,error})=>{
    if(run===readVersion.current&&!error&&data?.ok){setCreditBalance(Number(data.balance_grosze||0));setCreditHistory(data.history||[])}
   }).catch(()=>{});
   void academyAction('whoami').then(info=>{if(run===readVersion.current)setAdmin(!!info.is_admin);}).catch(()=>{if(run===readVersion.current)setAdmin(false);});
   const {data:rows,error:e}=await supabase.from('ta_enrollments').select('course_slug,expires_at,status,ta_courses(title_pl)').eq('user_id',user.id);
   if(e)throw e;
   const norwegian=await myNorwayLearning().catch(()=>null);
   if(run!==readVersion.current)return;
   setNorway(norwegian?.courses??[]);
   if(!norwegian)setError('Nie udało się pobrać norweskich kursów.');
   const enrolled=(rows||[]) as unknown as Enrollment[];
   // Księgowość zapisuje ćwiczenia i prace domowe w odrębnym programie.
   const slugs=[...new Set(enrolled.map(r=>r.course_slug))].filter(slug=>!isAccountingCourse(slug));
   const progressByCourse=await loadCourseProgress(supabase,user.id,slugs);
   let accountingRow={lessonCount:100,completedCount:0,progress:0,progressAvailable:false,programTopics:null as number|null,started:false};
   if(enrolled.some(r=>isAccountingCourse(r.course_slug)&&r.status==='active'&&new Date(r.expires_at)>new Date())){
    accountingRow=accountingCardProgress(await readAccountingRecords(supabase,user.id));
   }
   const {data:diplomas,error:de}=await supabase.from('ta_certificates')
    .select('course_slug,certificate_no,is_demo,issued_at').eq('user_id',user.id).is('revoked_at',null).order('is_demo',{ascending:true});
   if(run!==readVersion.current)return;
   if(de)throw de;
   setCertificates(Object.fromEntries([...(diplomas||[])].reverse().map(d=>[d.course_slug,d as Diploma])));
   setItems(enrolled.map(row=>{
    if(isAccountingCourse(row.course_slug))return {...row,...accountingRow};
    return {...row,...(progressByCourse.get(row.course_slug)||{lessonCount:0,completedCount:0,progress:0,progressAvailable:false})};
   }));
  }catch(e:any){if(run===readVersion.current)setError(e.message||'Nie udało się wczytać kursów.');}finally{if(run===readVersion.current)setBusy(false);}
 }
 const valid=(row:CourseRow)=>row.status==='active'&&new Date(row.expires_at)>new Date();
 const finished=(row:CourseRow)=>courseFinished(row.course_slug,row.lessonCount,row.completedCount,!!certificates[row.course_slug]&&!certificates[row.course_slug].is_demo);
 const sections=[
  {title:'W trakcie',description:'Kontynuuj naukę od ostatniej zapisanej lekcji.',rows:items.filter(row=>valid(row)&&!finished(row)&&(row.completedCount>0||row.started))},
  {title:'Do rozpoczęcia',description:'Kursy czekające na pierwszą lekcję.',rows:items.filter(row=>valid(row)&&!finished(row)&&row.completedCount===0&&!row.started)},
  {title:'Ukończone',description:'Kursy z ukończonymi lekcjami — po egzaminie możesz odebrać dyplom.',rows:items.filter(row=>valid(row)&&finished(row))},
  {title:'Dostęp zakończony',description:'Kursy, do których dostęp wygasł.',rows:items.filter(row=>!valid(row))}
 ];
 const courseCard=(row:CourseRow)=>{
  const accounting=isAccountingCourse(row.course_slug),cert=certificates[row.course_slug],hasDiploma=!!cert&&!cert.is_demo,active=valid(row),done=finished(row);
  return <View key={row.course_slug} style={{minWidth:0,backgroundColor:'white',borderRadius:15,borderWidth:1,borderColor:'#DDE4EC',padding:10,minHeight:192,justifyContent:'space-between',gap:9}}>
   <View style={{gap:7}}>
    <View style={{width:31,height:31,backgroundColor:done?'#FFF2D4':'#F2F6FA',borderRadius:11,justifyContent:'center',alignItems:'center'}}><Text style={{fontSize:15,fontWeight:'900',color:'#14263B'}}>{done?'✓':'T.'}</Text></View>
    <Text style={{fontSize:columns===2?13:15,lineHeight:columns===2?18:21,color:'#14263B',fontWeight:'800',minHeight:columns===2?54:44}} numberOfLines={3}>{row.ta_courses?.title_pl||row.course_slug}</Text>
    {accounting&&row.programTopics!=null&&<Text style={{fontSize:13,color:'#14263B',fontWeight:'700'}}>Dostępne tematy programu · {row.programTopics}</Text>}
    <Text style={{fontSize:11,color:'#63768A'}}>{row.progressAvailable?(accounting?'Tematy z ćwiczeniami i oddaną pracą · ':'')+String(row.completedCount)+' / '+String(row.lessonCount)+(accounting?'':' lekcji'):'Postęp niedostępny'}</Text>
    {row.progressAvailable&&<View style={{height:7,borderRadius:8,backgroundColor:'#F2F6FA',overflow:'hidden'}} accessibilityLabel={(accounting?'Postęp tematów księgowości ':'Postęp ')+row.progress+'%'}><View style={{height:7,backgroundColor:'#D5A447',width:row.progress+'%'}}/></View>}
    <Text style={{fontSize:11,fontWeight:done?'800':'500',color:done?'#9A7028':'#63768A'}}>{accounting?(done?'Egzamin zdany':'Po tematach i praktyce w biurze czeka egzamin.'):done?'Lekcje ukończone':row.progress+'% ukończono'}</Text>
   </View>
   <View style={{gap:6}}>
    {active?<Pressable onPress={()=>{
      if(Platform.OS==='web'&&typeof window!=='undefined'){
       if(isAccountingCourse(row.course_slug)){window.location.assign('/program-ksiegowosci');return;}
       window.location.assign('/nauka?course='+encodeURIComponent(row.course_slug));return;
      }
      router.push(courseDestination(row.course_slug));
     }} accessibilityRole="button" style={{backgroundColor:'#14263B',paddingVertical:10,paddingHorizontal:5,borderRadius:9}}><Text style={{textAlign:'center',fontSize:12,color:'white',fontWeight:'800'}}>{done?'Otwórz kurs':'Kontynuuj naukę'}</Text></Pressable>:<Text style={{fontSize:12,color:'#956532'}}>Dostęp wygasł</Text>}
    {active&&!accounting&&<Pressable testID={'restart-course-'+row.course_slug} accessibilityRole="button" accessibilityLabel={'Zacznij od początku: '+(row.ta_courses?.title_pl||row.course_slug)}
      onPress={()=>router.push({pathname:'/nauka',params:{course:row.course_slug,lesson:'1',review:'1'}})}
      style={{backgroundColor:'#F2F6F9',borderWidth:1,borderColor:'#C8D5E4',borderRadius:9,padding:10}}>
      <Text style={{color:'#344B61',fontWeight:'800',fontSize:12,textAlign:'center'}}>↺ Zacznij od początku</Text>
    </Pressable>}
    {hasDiploma&&<Pressable onPress={()=>router.push({pathname:'/dyplom',params:{course:row.course_slug}})} accessibilityRole="button" style={{backgroundColor:'#F1F5F9',padding:9,borderRadius:9}}><Text style={{textAlign:'center',fontSize:11,color:'#AC7923',fontWeight:'800'}}>Zobacz dyplom</Text></Pressable>}
    {hasDiploma&&!done&&row.progressAvailable&&<Text style={{fontSize:10,lineHeight:15,color:'#63768A'}}>Dyplom z wcześniejszego zaliczenia pozostaje dostępny. Dokończ aktualne lekcje.</Text>}
    {done&&!hasDiploma&&<Text style={{fontSize:10,lineHeight:15,color:'#63768A'}}>Egzamin i dyplom w kursie</Text>}
   </View>
  </View>;
 };
 return <ScrollView style={{flex:1,backgroundColor:'#F7F9FC'}} contentContainerStyle={{padding:20,maxWidth:1920,alignSelf:'center',width:'100%',paddingBottom:55}}>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap',marginBottom:15}}>
   <Pressable onPress={openCatalog}><Text style={{color:'#2C587B',fontWeight:'800'}}>{local("← Katalog kursów","← Kurskatalog","← Course catalogue")}</Text></Pressable>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Pressable accessibilityRole="link" onPress={()=>router.push(noMarket?{pathname:'/konto',params:marketArgs}:'/konto')} style={{paddingVertical:10,paddingHorizontal:13,borderRadius:9,backgroundColor:'#F1F5F9'}}><Text style={{color:'#344B61',fontWeight:'800',fontSize:12}}>{local("Mój profil","Min profil","My profile")}</Text></Pressable>
     <Pressable accessibilityRole="link" onPress={()=>router.push('/ustawienia')} style={{paddingVertical:10,paddingHorizontal:13,borderRadius:9,backgroundColor:'#F1F5F9'}}><Text style={{color:'#344B61',fontWeight:'800',fontSize:12}}>{local("Ustawienia konta","Kontoinnstillinger","Account settings")}</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={async()=>{const {error}=await supabase.auth.signOut({scope:'local'});if(!error)router.replace('/konto');}} style={{paddingVertical:10,paddingHorizontal:13,borderRadius:9,backgroundColor:'#F1F5F9'}}>{ui==='pl'?<Text style={{color:'#344B61',fontWeight:'800',fontSize:12}}>Wyloguj się</Text>:<Text style={{color:'#344B61',fontWeight:'800',fontSize:12}}>{ui==='nb'?'Logg ut':'Sign out'}</Text>}</Pressable>
   </View>
  </View>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:9}}>
   <Text style={{fontSize:width<500?28:33,fontWeight:'900',color:'#14263B'}}>{local("Moje kursy","Mine kurs","My courses")}</Text>
   <Pressable accessibilityRole="button" onPress={diplomas} style={{backgroundColor:'#EFF3F8',borderRadius:10,paddingVertical:11,paddingHorizontal:14}}><Text style={{color:'#2C587B',fontWeight:'900'}}>{local("Moje dyplomy","Mine kursbevis","My certificates")}</Text></Pressable>
  </View>
  <Text style={{color:'#63768A',fontSize:14,lineHeight:21,marginBottom:15}}>{local("Kursy, zapisane postępy i dyplomy w jednym miejscu.","Her finner du kursene dine, fremdrift og kursbevis.","Your courses, saved progress and certificates.")}</Text>
  {!!error&&<View style={{padding:15,marginBottom:14,backgroundColor:'#fff2e8',borderRadius:12,gap:8}}>
   <Text accessibilityRole="alert" style={{color:'#88422d',fontSize:14}}>{error}</Text>
   <Pressable accessibilityRole="button" onPress={()=>void load()} style={{minHeight:44,justifyContent:'center',alignSelf:'flex-start',paddingHorizontal:15,backgroundColor:'#142F49',borderRadius:9}}><Text style={{color:'white',fontWeight:'800'}}>{local("Spróbuj ponownie","Prøv igjen","Try again")}</Text></Pressable>
  </View>}
  {!noMarket&&<View style={{flexDirection:width>=1024?'row':'column',gap:12,alignItems:'stretch',marginBottom:12}}>
  {isAdmin&&<View style={{flex:width>=1024?1:undefined,backgroundColor:'#F1F5F9',padding:16,borderRadius:13,gap:8}}><Text style={{color:'#14263B',fontWeight:'800'}}>Panel właściciela — księgowość</Text><Text style={{color:'#63768A',fontSize:12}}>Podgląd administracyjny pozwala sprawdzać kurs bez nadawania dostępu innym kontom. Uprawnienia sprawdza serwer.</Text><Pressable accessibilityRole="button" onPress={()=>router.push('/program-ksiegowosci')} style={{padding:10}}><Text style={{color:'#AC7923',fontWeight:'800'}}>Otwórz kurs księgowości →</Text></Pressable></View>}
  <View style={{flex:width>=1024?1:undefined,backgroundColor:'#F1F5F9',padding:16,borderRadius:13,gap:10}}>
   <Text style={{color:'#516D86',fontWeight:'700',fontSize:12}}>Saldo kart podarunkowych</Text>
   <Text style={{fontSize:29,color:'#14263B',fontWeight:'900'}}>{(creditBalance/100).toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2})} zł</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12}}>
    <Pressable onPress={()=>router.push('/prezent')} style={{backgroundColor:'#14263B',borderRadius:10,padding:11}}><Text style={{color:'white',fontWeight:'800'}}>Odbierz kartę / wpisz kod</Text></Pressable>
    {!!creditHistory.length&&<Pressable onPress={()=>setShowCreditHistory(v=>!v)} style={{padding:9}}><Text style={{color:'#2C587B',fontWeight:'800'}}>{showCreditHistory?'Ukryj historię':'Historia salda'}</Text></Pressable>}
   </View>
   {showCreditHistory&&creditHistory.slice(0,10).map((h:any,i:number)=><View key={String(i)} style={{borderTopWidth:1,borderColor:'#DDE6EF',paddingVertical:7,gap:3}}><Text style={{color:'#14263B',fontSize:12,fontWeight:'700'}}>{h.kind==='redeemed_card'?'Doładowanie karty':h.kind==='paid_course'?'Zakup kursu':h.kind==='refunded_course'?'Zwrot za kurs':'Operacja na saldzie'} · {(Number(h.amount_grosze)/100).toLocaleString('pl-PL',{minimumFractionDigits:2})} zł</Text><Text style={{color:'#63768A',fontSize:11}}>{new Date(h.created_at).toLocaleDateString('pl-PL')}</Text></View>)}
  </View>
  </View>}
  {!busy&&<View style={{flexDirection:'row',gap:8,flexWrap:'wrap',marginBottom:18}}>
   <Text style={{backgroundColor:'#F1F5F9',borderRadius:9,padding:10,color:'#14263B',fontSize:12,fontWeight:'800'}}>{local("Kursy","Kurs","Courses")}: {items.length+norway.length}</Text>
   <Text style={{backgroundColor:'#F1F5F9',borderRadius:9,padding:10,color:'#14263B',fontSize:12,fontWeight:'800'}}>{local("Zaliczone lekcje","Fullførte leksjoner","Completed lessons")}: {items.filter(row=>!isAccountingCourse(row.course_slug)).reduce((sum,row)=>sum+row.completedCount,0)+norway.reduce((sum,row)=>sum+(row.lessons??0),0)}</Text>
   <Text style={{backgroundColor:'#F1F5F9',borderRadius:9,padding:10,color:'#14263B',fontSize:12,fontWeight:'800'}}>{local("Ukończone kursy","Fullførte kurs","Completed courses")}: {items.filter(row=>valid(row)&&finished(row)).length+norway.filter(row=>row.hasRecord).length}</Text>
  </View>}
  {norway.map(row=>{
   const t=learningLabels[row.lang]??learningLabels.nb;
   const params={kurs:row.slug,lang:row.lang};
   const progress=typeof row.lessons==='number'?Math.round(100*row.lessons/30):null;
   return <View key={row.slug} style={{backgroundColor:'white',padding:18,borderRadius:12,marginBottom:12,gap:10}}>
    <Text style={{fontSize:19,fontWeight:'800',color:'#14263B'}}>{row.title}</Text>
    <Text style={{color:'#53677D'}}>Trenerki Norge · {t.until} {new Date(row.until).toLocaleDateString(row.lang,{timeZone:'Europe/Oslo'})}</Text>
    {progress!==null&&<>
     <Text style={{color:'#344B61'}}>{t.lessons} {row.lessons} / 30 · {t.stages} {row.stages} / 8</Text>
     <View accessibilityRole="progressbar" accessibilityLabel={t.lessons} accessibilityValue={{min:0,now:row.lessons,max:30}} style={{height:7,backgroundColor:'#F2F6FA',borderRadius:8,overflow:'hidden'}}>
      <View style={{height:7,backgroundColor:'#D5A447',width:`${progress}%`}}/>
     </View>
    </>}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
     <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/norge-pilot',params})} style={{backgroundColor:'#14263B',padding:13,borderRadius:9}}>
      <Text style={{color:'white',fontWeight:'800'}}>{row.lessons&&!row.hasRecord?t.resume:t.open}</Text>
     </Pressable>
     {!!row.lessons&&<Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/norge-pilot',params:{...params,lekcja:'1',biblioteka:'1'}})} style={{backgroundColor:'#EFF3F8',padding:13,borderRadius:9}}>
      <Text style={{color:'#344B61',fontWeight:'700'}}>{t.review}</Text>
     </Pressable>}
     {row.hasRecord&&<Pressable accessibilityRole="button" onPress={diplomas} style={{backgroundColor:'#F8E5B9',padding:13,borderRadius:9}}>
      <Text style={{color:'#14263B',fontWeight:'700'}}>{t.record}</Text>
     </Pressable>}
    </View>
   </View>;
  })}
  {busy&&<ActivityIndicator/>}
  {!busy&&!error&&!items.length&&!norway.length&&<View style={{backgroundColor:'#EDF3F8',borderRadius:15,padding:23,gap:12}}><Text style={{fontSize:22,color:'#14263B',fontWeight:'900'}}>{local("Zacznij od pierwszego kursu","Start ditt første kurs","Start your first course")}</Text><Text style={{color:'#63768A'}}>{local("Po zapisaniu się na kurs znajdziesz go tutaj wraz z postępem nauki.","Når du har meldt deg på, kan du følge fremdriften din her.","After you enrol, you can follow your progress here.")}</Text><Pressable onPress={openCatalog} style={{backgroundColor:'#14263B',padding:13,borderRadius:10}}><Text style={{color:'white',fontWeight:'800',textAlign:'center'}}>{local("Przeglądaj kursy","Se alle kurs","Browse courses")}</Text></Pressable></View>}
  {sections.filter(section=>section.rows.length>0).map(section=>{
   const limit=visibleSections[section.title]||columns,subset=section.rows.slice(0,limit),remaining=section.rows.length-subset.length;
   return <View key={section.title} style={{marginVertical:14,gap:11}}><Text style={{fontSize:21,fontWeight:'900',color:'#14263B'}}>{section.title} ({section.rows.length})</Text><Text style={{color:'#63768A',fontSize:12,lineHeight:19}}>{section.description}</Text><AcademyGrid>{subset.map(courseCard)}</AcademyGrid>{remaining>0&&<Pressable onPress={()=>setVisibleSections(prev=>({...prev,[section.title]:(prev[section.title]||columns)+columns}))} accessibilityRole="button" style={{alignSelf:'center',backgroundColor:'#F1F5F9',borderRadius:12,paddingHorizontal:18,paddingVertical:11,marginTop:2}}><Text style={{color:'#14263B',fontSize:13,fontWeight:'800'}}>Pokaż kolejne {Math.min(columns,remaining)} • pozostało {remaining}</Text></Pressable>}</View>;
  })}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:20}}>{!noMarket&&<Pressable onPress={()=>router.push('/prezent')} style={{backgroundColor:'#F1F5F9',padding:13,borderRadius:11}}><Text style={{color:'#14263B',fontWeight:'800'}}>🎁 Karty podarunkowe</Text></Pressable>}<Pressable onPress={()=>noMarket?openCatalog():router.replace('/')} style={{backgroundColor:'#F1F5F9',padding:13,borderRadius:11}}><Text style={{color:'#14263B',fontWeight:'800'}}>{local("Przeglądaj kursy","Se alle kurs","Browse courses")}</Text></Pressable></View>
  {isAdmin&&<Pressable accessibilityRole="button" onPress={()=>router.push('/admin')} style={{alignSelf:'center',padding:11,marginTop:17}}><Text style={{fontSize:11,color:'#63768A'}}>Staff</Text></Pressable>}
  
 </ScrollView>;
}
