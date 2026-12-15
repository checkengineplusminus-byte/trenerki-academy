import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Linking,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {supabase} from '../src/supabase';
import {courses} from '../src/norway/studyClient';
import {noTerms,offerText,practicalSlugs,type NoLang} from '../supabase/functions/_shared/norway-order';

const text={
 nb:{back:'Til kursprogrammet',title:'Kjøp kurs',closed:'Påmeldingen til dette kurset er stengt.',login:'Logg inn eller opprett konto',total:'Totalpris',terms:'Jeg godtar kjøpsvilkårene.',immediate:'Jeg ber om tilgang straks og forstår at angreretten kan gå tapt når vilkårene for det er oppfylt.',pay:'Betal',conditions:'Les vilkår og informasjon om angrerett',waiting:'Vi venter på betalingsbekreftelsen. Kurset åpnes når betalingen er registrert.',error:'Vi fikk ikke hentet bestillingen. Prøv igjen.',retry:'Oppdater',already:'Du har tilgang. Åpne kurset',change:'Tilbudet er endret. Oppdater før du kjøper.'},
 pl:{back:'Wróć do programu',title:'Zakup kursu',closed:'Zapisy na ten kurs są zamknięte.',login:'Zaloguj się lub załóż konto',total:'Cena brutto',terms:'Akceptuję warunki zakupu.',immediate:'Proszę o natychmiastowe udostępnienie kursu i przyjmuję do wiadomości możliwość utraty prawa odstąpienia po spełnieniu ustawowych warunków.',pay:'Zapłać',conditions:'Przeczytaj warunki zakupu i zasady odstąpienia',waiting:'Czekamy na potwierdzenie płatności. Kurs otworzy się po jej zaksięgowaniu.',error:'Nie udało się pobrać zamówienia. Spróbuj ponownie.',retry:'Odśwież',already:'Masz dostęp. Otwórz kurs',change:'Oferta się zmieniła. Odśwież ją przed zakupem.'},
 en:{back:'Back to the course programme',title:'Buy a course',closed:'Enrolment for this course is closed.',login:'Sign in or create an account',total:'Total price',terms:'I accept the purchase terms.',immediate:'I request immediate access and acknowledge that I may lose my right of withdrawal when the legal conditions are met.',pay:'Pay',conditions:'Read purchase terms and withdrawal information',waiting:'Waiting for payment confirmation. The course opens once your payment is recorded.',error:'Could not retrieve this order. Please try again.',retry:'Refresh',already:'You have access. Open course',change:'The offer has changed. Refresh it before paying.'}
};
type Quote={title:Record<NoLang,string>;slug:string;amount:number;currency:'NOK'};
type Offer=Quote & {mode:'released'};
const details={
 nb:{contents:'30 leksjoner, 8 trinnprøver og en avsluttende prøve med 16 spørsmål. Du kan laste ned en bekreftelse på fullført teori som PDF. Dokumentet bekrefter ikke antall opplæringstimer eller yrkeskompetanse.',review:'En kursansvarlig vurderer den skriftlige oppgaven din før du kan fullføre kurset.',access:'Mine kurs',expires:'Vi har ennå ikke mottatt betalingsbekreftelsen. Sjekk Mine kurs før du prøver igjen.'},
 pl:{contents:'30 lekcji, 8 testów działowych i egzamin końcowy z 16 pytaniami. Po zaliczeniu pobierzesz potwierdzenie ukończenia teorii w PDF. Dokument nie poświadcza liczby godzin ani uprawnień zawodowych.',review:'Przed ukończeniem kursu prowadzący musi ocenić Twoją pracę pisemną.',access:'Moje kursy',expires:'Nadal czekamy na potwierdzenie płatności. Przed ponowieniem zakupu sprawdź zakładkę Moje kursy.'},
 en:{contents:'30 lessons, 8 stage tests and a 16-question final exam. After you pass, you can download a PDF confirming completion of the theory course. It does not certify training hours or professional qualifications.',review:'An instructor must assess your written assignment before you can complete the course.',access:'My courses',expires:'We have not received payment confirmation yet. Check My courses before trying to buy again.'}
};
const button={padding:14,backgroundColor:'#e2eee7',borderRadius:8,alignSelf:'flex-start' as const};
export default function NorwayPurchase(){
 const route=useLocalSearchParams<{kurs?:string;lang?:string;paid?:string}>(),router=useRouter();
 const slug=typeof route.kurs==='string'&&/^no-[a-z0-9-]{2,72}$/.test(route.kurs)?route.kurs:'';
 const lang:NoLang=route.lang==='pl'||route.lang==='en'?route.lang:'nb',t=text[lang],terms=offerText[lang];
 const [offer,setOffer]=useState<Offer|null>(null),[session,setSession]=useState(false),[owned,setOwned]=useState(false),[loading,setLoading]=useState(true);
 const [delayed,setDelayed]=useState(false);
 const [granted,setGranted]=useState(false);
 const grantLabel={pl:'Masz już wcześniej przyznany dostęp (nie jest to nowa płatność).',nb:'Du har allerede fått tilgang (ingen ny betaling).',en:'You already have granted access (not a new payment).'}[lang];
 const [catalogue,setCatalogue]=useState<Quote|null>(null);
 const [accepted,setAccepted]=useState(false),[immediate,setImmediate]=useState(false),[error,setError]=useState(''),[paying,setPaying]=useState(false),[reload,setReload]=useState(0);
 const courseURL='/academy/norge/'+encodeURIComponent(slug)+'/'+lang+'.html';
 const open=()=>router.replace({pathname:'/norge-pilot',params:{kurs:slug,lang}});
 useEffect(()=>{
  let alive=true;
  setDelayed(false);setGranted(false);setOffer(null);setCatalogue(null);setLoading(true);setError('');setAccepted(false);setImmediate(false);setOwned(false);
  async function load(){
   const [{data:offers,error:offerError},{data:{session:s},error:sessionError},{data:quote,error:quoteError}]=await Promise.all([supabase.rpc('ta_no_sale_offers'),supabase.auth.getSession(),supabase.rpc('ta_no_catalogue_quote',{p_slug:slug})]);
   if(offerError||sessionError||quoteError)throw Error();
   let has=false;
   if(s){const {data:p,error:e}=await supabase.rpc('ta_no_my_purchases');if(e)throw Error();has=(p||[]).some((row:{slug:string})=>row.slug===slug)}
   const assigned=!!s&&!has&&(await courses(lang).catch(()=>[])).some(row=>row.slug===slug);
   if(alive){setGranted(assigned);setCatalogue(quote);setOffer((offers||[]).find((o:Offer)=>o.slug===slug)||null);setSession(!!s);setOwned(has);setLoading(false)}
   return has||assigned;
  }
  let timer:ReturnType<typeof setTimeout>;let tries=0;
  async function refresh(){try{const has=await load();if(alive&&route.paid==='1'&&!has){if(tries++<25)timer=setTimeout(refresh,2400);else setDelayed(true)}}catch{if(alive){setError(t.error);setLoading(false)}}}
  void refresh();return()=>{alive=false;clearTimeout(timer)};
 },[slug,lang,reload,route.paid]);
 async function pay(){
  if(!offer||!accepted||!immediate||paying)return;
  setPaying(true);setError('');
  try{
   const {data,error:e}=await supabase.functions.invoke('ta-no-checkout',{body:{slug,lang,amount:offer.amount,mode:offer.mode,accepted,immediate,terms:noTerms}});
   if(e){let code='';try{code=(await e.context.json()).error}catch{}
    if(code==='already_owned'){setReload(x=>x+1);return}
    if(code==='sales_closed'){setOffer(null);return}
    throw Error(code==='quote_changed'?t.change:t.error)}
   if(typeof data?.url!=='string'||new URL(data.url).origin!=='https://checkout.stripe.com')throw Error(t.error);
   if(Platform.OS==='web')window.location.assign(data.url);else await Linking.openURL(data.url);
  }catch(e){setError(e instanceof Error?e.message:t.error)}finally{setPaying(false)}
 }
 function check(label:string,value:boolean,set:(v:boolean)=>void){return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:value}} onPress={()=>set(!value)} style={{paddingVertical:9}}><Text style={{fontSize:16,lineHeight:23}}>{value?'☑':'☐'}  {label}</Text></Pressable>}
 const btn=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={[button,{opacity:disabled?.55:1}]}><Text style={{color:'#194638',fontSize:16,fontWeight:'700'}}>{label}</Text></Pressable>;
 const quoted=offer||catalogue;
 const price=quoted?new Intl.NumberFormat(lang,{style:'currency',currency:'NOK'}).format(quoted.amount/100):'';
 return <ScrollView contentContainerStyle={{alignItems:'center',padding:24}}><View style={{width:'100%',maxWidth:820,gap:16}}>
 {slug&&btn('‹ '+t.back,()=>void Linking.openURL('https://trenerki.com'+courseURL))}
 <Text style={{fontSize:30,fontWeight:'800'}}>{t.title}</Text>
 {!loading&&quoted&&<><Text style={{fontSize:21,fontWeight:'700'}}>{quoted.title[lang]}</Text><Text style={{fontSize:20,fontWeight:'700'}}>{t.total} · {price}</Text></>}
 {loading?<ActivityIndicator/>:owned?btn(t.already,open):granted?<><Text>{grantLabel}</Text>{btn(t.already,open)}</>:route.paid==='1'?<>
 <Text accessibilityLiveRegion="polite">{delayed?details[lang].expires:t.waiting}</Text>
 {btn(details[lang].access,()=>router.push({pathname:'/moje-kursy',params:{market:'no',lang}}))}
 </>:offer?<>
 <Text style={{lineHeight:22}}>{details[lang].contents}</Text>
 {['no-hms-for-ledere','no-sja-risikovurdering'].includes(slug)&&<Text style={{lineHeight:22}}>{details[lang].review}</Text>}
 <Text>{terms.period}</Text>{practicalSlugs.includes(slug)&&<Text>{terms.practical}</Text>}
 {btn(t.conditions,()=>void Linking.openURL('https://trenerki.com/academy/regulamin.html#norway'))}
 {!session?btn(t.login,()=>router.push({pathname:'/konto',params:{course:slug,next:'norge-kjop',lang}})):<>
 {check(t.terms,accepted,setAccepted)}{check(t.immediate,immediate,setImmediate)}{btn(t.pay+' '+price,()=>void pay(),!accepted||!immediate||paying)}</>}
 </>:!error&&<Text>{t.closed}</Text>}
 {!!error&&<Text accessibilityRole="alert">{error}</Text>}{(error||delayed)&&!owned&&btn(t.retry,()=>setReload(v=>v+1))}
 </View></ScrollView>
}
