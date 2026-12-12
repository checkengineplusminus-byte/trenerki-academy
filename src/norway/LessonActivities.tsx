import React,{useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import type {Locale} from './studyClient';
import {usePracticeAnswer} from './usePracticeAnswer';

type Option={id:string;text:string};
type Point={id:string;x:number;y:number;title:string;body:string};
export type LearningActivity={id:string;kind:'choice'|'order'|'explore'|'table';title:string;intro?:string;
 options?:Option[];correct?:string[];multiple?:boolean;explanation?:string;
 illustration?:{svg:string;alt:string};points?:Point[];columns?:string[];rows?:string[][]};
const labels={
 pl:{submit:'Sprawdź odpowiedź',again:'Spróbuj ponownie',right:'Poprawna odpowiedź.',wrong:'Sprawdź tok rozumowania.',many:'Wybierz wszystkie właściwe odpowiedzi.',one:'Wybierz jedną odpowiedź.',order:'Wybieraj czynności w kolejności wykonania. Naciśnij wybraną ponownie, aby ją usunąć.',explore:'Wybierz punkt na schemacie lub na liście.',selected:'Twoja kolejność',point:'Punkt'},
 nb:{submit:'Sjekk svaret',again:'Prøv igjen',right:'Riktig svar.',wrong:'Se gjennom resonnementet.',many:'Velg alle riktige svar.',one:'Velg ett svar.',order:'Velg handlingene i riktig rekkefølge. Trykk på et valgt punkt for å fjerne det.',explore:'Velg et punkt i figuren eller listen.',selected:'Din rekkefølge',point:'Punkt'},
 en:{submit:'Check answer',again:'Try again',right:'Correct answer.',wrong:'Review your reasoning.',many:'Select all correct answers.',one:'Select one answer.',order:'Select actions in the order to perform them. Select a chosen action again to remove it.',explore:'Select a point on the diagram or in the list.',selected:'Your sequence',point:'Point'}
};
function shuffled<T,>(values:T[]){const out=values.slice();for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function Activity({activity:a,locale}:{activity:LearningActivity;locale:Locale}){
 const [answer,setAnswer,ready]=usePracticeAnswer('activity:'+a.id,JSON.stringify(a),{selected:[] as string[],done:false,point:''},(value):value is {selected:string[];done:boolean;point:string}=>{
  if(!value||typeof value!=='object')return false;
  const v=value as {selected:unknown;done:unknown;point:unknown};
  return Array.isArray(v.selected)&&new Set(v.selected).size===v.selected.length&&v.selected.every(id=>typeof id==='string'&&a.options?.some(o=>o.id===id))&&typeof v.done==='boolean'&&typeof v.point==='string'&&(!v.point||!!a.points?.some(p=>p.id===v.point))&&(!v.done||(v.selected.length>0&&(a.kind!=='order'||v.selected.length===a.options?.length)));
 });
 const t=labels[locale],{selected,done,point}=answer;
 const [options]=useState(()=>shuffled(a.options||[]));
 const valid=a.kind==='order'?selected.join('|')===(a.correct||[]).join('|'):
  selected.length===(a.correct||[]).length&&selected.every(id=>a.correct?.includes(id));
 const active=a.points?.find(p=>p.id===point);
 function choose(id:string){if(done||!ready)return;setAnswer(current=>({...current,selected:current.selected.includes(id)?current.selected.filter(x=>x!==id):a.kind==='order'||a.multiple?[...current.selected,id]:[id]}));}
 function setPoint(point:string){setAnswer(current=>({...current,point}));}
 const art=a.illustration;
 return <View style={s.card} testID={'learning-activity-'+a.id}>
  <Text accessibilityRole="header" style={s.title}>{a.title}</Text>
  {!!a.intro&&<Text selectable style={s.prose}>{a.intro}</Text>}
  {art&&<View style={s.diagram}>
   <Image accessibilityLabel={art.alt} resizeMode="contain" style={s.image} source={{uri:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(art.svg)}}/>
   {a.kind==='explore'&&a.points?.map((p,i)=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={t.point+' '+(i+1)+': '+p.title} disabled={!ready} accessibilityState={{selected:point===p.id,disabled:!ready}} onPress={()=>setPoint(p.id)} style={[s.marker,{left:(p.x*100)+'%',top:(p.y*100)+'%'},point===p.id&&s.active]}><Text style={s.markerText}>{i+1}</Text></Pressable>)}
  </View>}
  {a.kind==='table'&&a.rows?.map((row,i)=><View key={i} style={s.tableRow}>{row.map((value,j)=><View key={j} style={s.cell}><Text style={s.small}>{a.columns?.[j]}</Text><Text selectable style={s.prose}>{value}</Text></View>)}</View>)}
  {a.kind==='explore'?<>
   <Text style={s.small}>{t.explore}</Text>
   {a.points?.map((p,i)=><Pressable key={p.id} accessibilityRole="button" disabled={!ready} accessibilityState={{selected:point===p.id,expanded:point===p.id,disabled:!ready}} onPress={()=>setPoint(p.id)} style={[s.button,point===p.id&&s.selected]}><Text style={s.option}>{i+1}. {p.title}</Text></Pressable>)}
   {active&&<View accessibilityLiveRegion="polite" style={s.feedback}><Text style={s.title}>{active.title}</Text><Text selectable style={s.prose}>{active.body}</Text></View>}
  </>:a.kind!=='table'?<>
   <Text style={s.small}>{a.kind==='order'?t.order:a.multiple?t.many:t.one}</Text>
   {options.map(o=><Pressable key={o.id} accessibilityRole={a.kind==='order'?'button':a.multiple?'checkbox':'radio'} accessibilityState={{checked:a.kind==='order'?undefined:selected.includes(o.id),selected:selected.includes(o.id),disabled:done||!ready}} disabled={done||!ready} onPress={()=>choose(o.id)} style={[s.button,selected.includes(o.id)&&s.selected]}><Text style={s.option}>{a.kind==='order'&&selected.includes(o.id)?(selected.indexOf(o.id)+1)+'. ':''}{o.text}</Text></Pressable>)}
   {a.kind==='order'&&selected.length>0&&<Text selectable style={s.prose}>{t.selected}{'\n'}{selected.map((id,i)=>(i+1)+'. '+a.options?.find(o=>o.id===id)?.text).join('\n')}</Text>}
   {done?<><View accessibilityLiveRegion="polite" style={s.feedback}><Text style={s.title}>{valid?t.right:t.wrong}</Text><Text selectable style={s.prose}>{a.explanation}</Text>{!valid&&<Text selectable style={s.prose}>{a.correct?.map(id=>a.options?.find(o=>o.id===id)?.text).filter(Boolean).join('\n')}</Text>}</View><Pressable accessibilityRole="button" onPress={()=>setAnswer({selected:[],done:false,point:''})} style={s.button}><Text style={s.option}>{t.again}</Text></Pressable></>:
    <Pressable accessibilityRole="button" accessibilityState={{disabled:!ready||!selected.length||(a.kind==='order'&&selected.length!==options.length)}} disabled={!ready||!selected.length||(a.kind==='order'&&selected.length!==options.length)} onPress={()=>setAnswer(current=>({...current,done:true}))} style={[s.button,s.submit,(!ready||!selected.length||(a.kind==='order'&&selected.length!==options.length))&&s.disabled]}><Text style={s.markerText}>{t.submit}</Text></Pressable>}
  </>:null}
 </View>;
}
export default function LessonActivities({activities,locale}:{activities?:LearningActivity[];locale:Locale}){
 return <View style={s.group}>{activities?.map(a=><Activity key={a.id+JSON.stringify(a)} activity={a} locale={locale}/>)}</View>;
}
const s=StyleSheet.create({group:{gap:20},card:{gap:12,padding:16,backgroundColor:'#f4f8f5',borderWidth:1,borderColor:'#b8cfc3',borderRadius:12},title:{fontSize:19,lineHeight:27,fontWeight:'700',color:'#163d33'},prose:{fontSize:17,lineHeight:27,color:'#243b33'},small:{fontSize:14,lineHeight:22,color:'#466356'},diagram:{width:'100%',position:'relative'},image:{width:'100%',aspectRatio:1.5},marker:{position:'absolute',marginLeft:-22,marginTop:-22,width:44,height:44,borderRadius:22,borderWidth:2,borderColor:'white',backgroundColor:'#174e41',alignItems:'center',justifyContent:'center'},markerText:{color:'white',fontSize:16,fontWeight:'700'},active:{backgroundColor:'#8b4d10'},button:{minHeight:48,justifyContent:'center',padding:12,borderWidth:1,borderColor:'#688d7c',borderRadius:8,backgroundColor:'white'},selected:{backgroundColor:'#d7ebde',borderColor:'#215942',borderWidth:2},option:{fontSize:16,lineHeight:24,color:'#183d2e'},feedback:{padding:12,gap:8,borderLeftWidth:4,borderColor:'#47795d',backgroundColor:'#e4eee6'},submit:{backgroundColor:'#174e41'},disabled:{opacity:.55},tableRow:{flexDirection:'row',flexWrap:'wrap',borderBottomWidth:1,borderColor:'#b8cfc3',gap:12,paddingVertical:9},cell:{flexGrow:1,flexBasis:90,gap:3}});
