import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Linking,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import {hasCheckoutAccess} from '../src/norway/studyClient';
import {noTerms,offerText,practicalSlugs,type NoLang} from '../supabase/functions/_shared/norway-order';

const text={
 nb:{back:'Til kursprogrammet',title:'Kjøp kurs',closed:'Påmeldingen til dette kurset er stengt.',login:'Logg inn eller opprett konto',total:'Totalpris',terms:'Jeg godtar kjøpsvilkårene.',immediate:'Jeg ber om tilgang straks og forstår at angreretten kan gå tapt når vilkårene for det er oppfylt.',pay:'Betal',conditions:'Les vilkår og informasjon om angrerett',waiting:'Vi venter på betalingsbekreftelsen. Kurset åpnes når betalingen er registrert.',error:'Vi fikk ikke hentet bestillingen. Prøv igjen.',retry:'Oppdater',already:'Du har tilgang. Åpne kurset',change:'Tilbudet er endret. Oppdater før du kjøper.'},
 pl:{back:'Wróć do programu',title:'Zakup kursu',closed:'Zapisy na ten kurs są zamknięte.',login:'Zaloguj się lub załóż konto',total:'Cena brutto',terms:'Akceptuję warunki zakupu.',immediate:'Proszę o natychmiastowe udostępnienie kursu i przyjmuję do wiadomości możliwość utraty prawa odstąpienia po spełnieniu ustawowych warunków.',pay:'Zapłać',conditions:'Przeczytaj warunki zakupu i zasady odstąpienia',waiting:'Czekamy na potwierdzenie płatności. Kurs otworzy się po jej zaksięgowaniu.',error:'Nie udało się pobrać zamówienia. Spróbuj ponownie.',retry:'Odśwież',already:'Masz dostęp. Otwórz kurs',change:'Oferta się zmieniła. Odśwież ją przed zakupem.'},
 en:{back:'Back to the course programme',title:'Buy a course',closed:'Enrolment for this course is closed.',login:'Sign in or create an account',total:'Total price',terms:'I accept the purchase terms.',immediate:'I request immediate access and acknowledge that I may lose my right of withdrawal when the legal conditions are met.',pay:'Pay',conditions:'Read purchase terms and withdrawal information',waiting:'Waiting for payment confirmation. The course opens once your payment is recorded.',error:'Could not retrieve this order. Please try again.',retry:'Refresh',already:'You have access. Open course',change:'The offer has changed. Refresh it before paying.'}
};
type Quote={title:Record<NoLang,string>;slug:string;amount:number;currency:'NOK'};
type Offer=Quote & {mode:'released'};
function validQuote(row:Quote|null,slug:string,lang:NoLang):row is Quote{
 return !!row&&row.slug===slug&&row.currency==='NOK'&&Number.isSafeInteger(row.amount)&&row.amount>0
  &&typeof row.title?.[lang]==='string'&&row.title[lang].trim().length>0;
}
const details={
 nb:{contents:'30 leksjoner, 8 trinnprøver og en avsluttende prøve med 16 spørsmål. Du kan laste ned en bekreftelse på fullført teori som PDF. Dokumentet bekrefter ikke antall opplæringstimer eller yrkeskompetanse.',review:'En kursansvarlig vurderer den skriftlige oppgaven din før du kan fullføre kurset.',access:'Mine kurs',expires:'Vi har ennå ikke mottatt betalingsbekreftelsen. Sjekk Mine kurs før du prøver igjen.'},
 pl:{contents:'30 lekcji, 8 testów działowych i egzamin końcowy z 16 pytaniami. Po zaliczeniu pobierzesz potwierdzenie ukończenia teorii w PDF. Dokument nie poświadcza liczby godzin ani uprawnień zawodowych.',review:'Przed ukończeniem kursu prowadzący musi ocenić Twoją pracę pisemną.',access:'Moje kursy',expires:'Nadal czekamy na potwierdzenie płatności. Przed ponowieniem zakupu sprawdź zakładkę Moje kursy.'},
 en:{contents:'30 lessons, 8 stage tests and a 16-question final exam. After you pass, you can download a PDF confirming completion of the theory course. It does not certify training hours or professional qualifications.',review:'An instructor must assess your written assignment before you can complete the course.',access:'My courses',expires:'We have not received payment confirmation yet. Check My courses before trying to buy again.'}
};
const button={padding:14,backgroundColor:'#e2eee7',borderRadius:8,alignSelf:'flex-start' as const};
// Keep the payment controls scrollable above the optional consent banner.
function useCheckoutInset(){
 const [inset,setInset]=useState(0);
 useEffect(()=>{
  if(Platform.OS!=='web'||typeof document==='undefined')return;
  const measure=()=>{
   const banner=document.getElementById('trenerki-ads-banner');
   setInset(banner?Math.min(window.innerHeight/2,Math.ceil(banner.getBoundingClientRect().height)+12):0);
  };
  const observer=new MutationObserver(measure);
  observer.observe(document.body,{childList:true});
  window.addEventListener('resize',measure);
  measure();
  return ()=>{observer.disconnect();window.removeEventListener('resize',measure)};
 },[]);
 return inset;
}
export default function NorwayPurchase(){
 const route=useLocalSearchParams<{kurs?:string;lang?:string;paid?:string}>();
 const slug=typeof route.kurs==='string'&&/^no-[a-z0-9-]{2,72}$/.test(route.kurs)?route.kurs:'';
 const lang:NoLang=route.lang==='pl'||route.lang==='en'?route.lang:'nb';
 const [account,setAccount]=useState<string|null|undefined>();
 useEffect(()=>{
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setAccount(session?.user.id??null));
  return ()=>subscription.unsubscribe();
 },[]);
 if(account===undefined)return <ActivityIndicator/>;
 // A new identity or course must never inherit another checkout's consent or status.
 return <Checkout key={[account,slug,lang,route.paid].join(':')} account={account} slug={slug} lang={lang} returned={route.paid==='1'}/>;
}
function Checkout({account,slug,lang,returned}:{account:string|null;slug:string;lang:NoLang;returned:boolean}){
 const router=useRouter(),t=text[lang],terms=offerText[lang];
 const inset=useCheckoutInset();
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const [offer,setOffer]=useState<Offer|null>(null),[owned,setOwned]=useState(false),[loading,setLoading]=useState(true);
 const [delayed,setDelayed]=useState(false);
 const [granted,setGranted]=useState(false);
 const grantLabel={
  pl:'Dostęp do tego kursu przyznano Ci wcześniej. Nie dokonano nowego zakupu ani nie pobrano opłaty. Wróć do katalogu kursów norweskich i wybierz „Wejście dla uczestników”.',
  nb:'Du har allerede fått tilgang til dette kurset. Det er ikke registrert noe nytt kjøp eller trukket noe beløp. Gå tilbake til den norske kursoversikten og velg «Innlogging for deltakere».',
  en:'You were previously granted access to this course. No new purchase or charge was made. Go back to the Norwegian course catalogue and select “Participant sign-in”.'
 }[lang];
 const [catalogue,setCatalogue]=useState<Quote|null>(null);
 const [accepted,setAccepted]=useState(false),[immediate,setImmediate]=useState(false),[error,setError]=useState(''),[paying,setPaying]=useState(false),[reload,setReload]=useState(0);
 const courseURL='/academy/norge/'+encodeURIComponent(slug)+'/'+lang+'.html';
 const open=()=>router.replace({pathname:'/norge-pilot',params:{kurs:slug,lang}});
 useEffect(()=>{
  let alive=true;
  setDelayed(false);setGranted(false);setOffer(null);setCatalogue(null);setLoading(true);setError('');setAccepted(false);setImmediate(false);setOwned(false);
  async function load(){
   const [{data:offers,error:offerError},{data:{session:s},error:sessionError},{data:quote,error:quoteError}]=await Promise.all([supabase.rpc('ta_no_sale_offers'),supabase.auth.getSession(),supabase.rpc('ta_no_catalogue_quote',{p_slug:slug})]);
   if(offerError||sessionError||quoteError||(s?.user.id??null)!==account)throw Error();
   let has=false;
   if(s){const {data:p,error:e}=await supabase.rpc('ta_no_my_purchases');if(e)throw Error();has=(p||[]).some((row:{slug:string})=>row.slug===slug)}
   const assigned=!!s&&!has&&!!slug&&await hasCheckoutAccess(lang,slug);
   const matches:Offer[]=Array.isArray(offers)?offers.filter(o=>o?.slug===slug):[];
   const candidate=matches[0]??null;
   const current=validQuote(quote,slug,lang)?quote:null;
   const conflict=!Array.isArray(offers)||matches.length>1||(quote!=null&&!current)
    ||(candidate!==null&&(!current||!validQuote(candidate,slug,lang)
      ||candidate.mode!=='released'||candidate.amount!==current.amount));
   if(alive){
    setGranted(assigned);setOwned(has);setLoading(false);
    setCatalogue(conflict?null:current);setOffer(conflict?null:candidate);
    if(conflict&&!has&&!assigned&&!returned)setError(t.change);
   }
   return has||assigned;
  }
  let timer:ReturnType<typeof setTimeout>;let tries=0;
  async function refresh(){try{const has=await load();if(alive&&account&&returned&&!has){if(tries++<25)timer=setTimeout(refresh,2400);else setDelayed(true)}}catch{if(alive){setError(t.error);setLoading(false)}}}
  void refresh();return()=>{alive=false;clearTimeout(timer)};
 },[account,slug,lang,reload,returned]);
 async function pay(){
  if(!account||!offer||!accepted||!immediate||paying||granted||owned||returned)return;
  setPaying(true);setError('');
  try{
   const {data:{session},error:authError}=await supabase.auth.getSession();
   if(!mounted.current)return;
   if(authError||!session||session.user.id!==account)throw Error(t.error);
   const {data,error:e}=await supabase.functions.invoke('ta-no-checkout',{headers:{Authorization:'Bearer '+session.access_token},body:{slug,lang,amount:offer.amount,mode:offer.mode,accepted,immediate,terms:noTerms}});
   if(!mounted.current)return;
   if(e){let code='';try{code=(await e.context.json()).error}catch{}
    if(code==='already_owned'){setReload(x=>x+1);return}
    if(code==='sales_closed'){setOffer(null);return}
    if(code==='quote_changed'){
     setOffer(null);setCatalogue(null);setAccepted(false);setImmediate(false);setError(t.change);return;
    }
    throw Error(t.error)}
   if(typeof data?.url!=='string'||new URL(data.url).origin!=='https://checkout.stripe.com')throw Error(t.error);
   if(Platform.OS==='web')window.location.assign(data.url);else await Linking.openURL(data.url);
  }catch(e){setError(e instanceof Error?e.message:t.error)}finally{setPaying(false)}
 }
 function check(label:string,value:boolean,set:(v:boolean)=>void){
  return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:value}} aria-checked={value}
   onKeyDown={Platform.OS!=='web'?undefined:e=>{
    if(e.nativeEvent.key!==' '||e.defaultPrevented)return;
    e.preventDefault();
    if(!e.nativeEvent.repeat)set(!value);
   }}
   onPress={()=>set(!value)} style={{paddingVertical:9}}><Text style={{fontSize:16,lineHeight:23}}>{value?'☑':'☐'}  {label}</Text></Pressable>
 }
 const btn=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={[button,{opacity:disabled?.55:1}]}><Text style={{color:'#194638',fontSize:16,fontWeight:'700'}}>{label}</Text></Pressable>;
 const quoted=offer||catalogue;
 const price=quoted?new Intl.NumberFormat(lang,{style:'currency',currency:'NOK'}).format(quoted.amount/100):'';
 return <ScrollView style={{marginBottom:inset}} contentContainerStyle={{alignItems:'center',padding:24}}><View style={{width:'100%',maxWidth:820,gap:16}}>
 {slug&&btn('‹ '+t.back,()=>void Linking.openURL('https://trenerki.com'+courseURL))}
 <Text style={{fontSize:30,fontWeight:'800'}}>{t.title}</Text>
 {!loading&&quoted&&<><Text style={{fontSize:21,fontWeight:'700'}}>{quoted.title[lang]}</Text><Text style={{fontSize:20,fontWeight:'700'}}>{t.total} · {price}</Text></>}
 {loading?<ActivityIndicator/>:owned?btn(t.already,open):granted?<Text testID="norway-granted-info" accessibilityLiveRegion="polite" style={{fontSize:16,lineHeight:24}}>{grantLabel}</Text>:account&&returned?<>
 <Text accessibilityLiveRegion="polite">{delayed?details[lang].expires:t.waiting}</Text>
 {btn(details[lang].access,()=>router.push({pathname:'/moje-kursy',params:{market:'no',lang}}))}
 </>:offer?<>
 <Text style={{lineHeight:22}}>{details[lang].contents}</Text>
 {['no-hms-for-ledere','no-sja-risikovurdering'].includes(slug)&&<Text style={{lineHeight:22}}>{details[lang].review}</Text>}
 <Text>{terms.period}</Text>{practicalSlugs.includes(slug)&&<Text>{terms.practical}</Text>}
 {btn(t.conditions,()=>void Linking.openURL('https://trenerki.com/academy/regulamin.html#norway'))}
 {!account?btn(t.login,()=>router.push({pathname:'/konto',params:{course:slug,next:'norge-kjop',lang}})):<>
 {check(t.terms,accepted,setAccepted)}{check(t.immediate,immediate,setImmediate)}{btn(t.pay+' '+price,()=>void pay(),!accepted||!immediate||paying)}</>}
 </>:!error&&<Text>{t.closed}</Text>}
 {!!error&&<Text accessibilityRole="alert">{error}</Text>}{(error||delayed)&&!owned&&btn(t.retry,()=>setReload(v=>v+1))}
 </View></ScrollView>
}
