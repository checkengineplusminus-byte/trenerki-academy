import React,{useEffect,useState} from 'react';
import {AccessibilityInfo,Pressable,StyleSheet,Text,useWindowDimensions,View} from 'react-native';

type Field={label:string;value:string|number};
type Demo={title:string;document:string;fields:[Field,Field];op:string;result:string;unit:string;note:string;expected:number};
const formulas:Record<string,string>={add:'=B1+B2',sub:'=B1-B2',mul:'=B1*B2',pct:'=B1*B2/100',ratio:'=B1/B2*100',div:'=B1/B2',distinct:'=JEŻELI(B1=B2;1;2)'};
const format=(v:string|number)=>typeof v==='number'?v.toLocaleString('pl-PL',{maximumFractionDigits:2}):v;
const phases=['Otwórz dokument','Wprowadź pierwszą wartość','Wprowadź drugą wartość','Wpisz formułę','Sprawdź wynik'];

function resultOf(d:Demo){
 const [a,b]=d.fields.map(f=>f.value);
 if(d.op==='distinct')return new Set([a,b]).size;
 if(typeof a!=='number'||typeof b!=='number')return NaN;
 switch(d.op){
  case 'add':return a+b;
  case 'sub':return a-b;
  case 'mul':return a*b;
  case 'pct':return a*b/100;
  case 'ratio':return b===0?NaN:a/b*100;
  case 'div':return b===0?NaN:a/b;
  default:return NaN;
 }
}

function usable(v:any):v is Demo{
 return !!v&&typeof v.title==='string'&&typeof v.document==='string'&&typeof v.result==='string'&&typeof v.unit==='string'&&typeof v.note==='string'
  &&Array.isArray(v.fields)&&v.fields.length===2&&v.fields.every((f:any)=>f&&typeof f.label==='string'&&['number','string'].includes(typeof f.value))
  &&Object.prototype.hasOwnProperty.call(formulas,v.op)&&Number.isFinite(v.expected)&&Math.abs(resultOf(v)-v.expected)<0.005;
}

export function WorksheetDemo({value}:{value:unknown}){
 const [open,setOpen]=useState(false),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true);
 const [tick,setTick]=useState(0);
 const wide=useWindowDimensions().width>=880;
 const duration=24;
 const end=4*duration;
 const phase=Math.min(4,Math.floor(tick/duration));
 useEffect(()=>{
  let live=true,changed=false;
  const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>{changed=true;setReduced(v);});
  AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live&&!changed)setReduced(v);}).catch(()=>{});
  return ()=>{live=false;sub.remove();};
 },[]);
 useEffect(()=>{
  if(!playing||!open)return;
  const id=setInterval(()=>setTick(t=>Math.min(end,t+1)),125);
  return ()=>clearInterval(id);
 },[playing,open,end]);
 useEffect(()=>{if(tick===end)setPlaying(false);},[tick,end]);
 if(!usable(value))return null;
 const d=value, typed=(str:string,at:number)=>{
  if(phase<at)return '';
  if(phase>at||reduced)return str;
  return str.slice(0,Math.min(str.length,Math.ceil(str.length*(tick%duration+1)/14)));
 };
 function advance(by:number){setPlaying(false);setTick(Math.max(0,Math.min(end,(phase+by)*duration)));}
 function play(){if(playing){setPlaying(false);return;}if(tick>=end)setTick(0);setPlaying(true);}
 return <View style={s.card} testID="accounting-worksheet-demo">
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>{setPlaying(false);setOpen(v=>!v);}} style={s.toggle}>
   <Text style={s.heading}>Pokaz na arkuszu</Text><Text style={s.action}>{open?'Zwiń':'Otwórz pokaz'}</Text>
  </Pressable>
  {open&&<>
   <Text accessibilityRole="header" style={s.title}>{d.title}</Text>
   <View style={[s.panels,wide&&s.sideBySide]}>
    <View style={s.document}><Text style={s.kicker}>DOKUMENT ĆWICZENIOWY</Text><Text style={s.docTitle}>{d.document}</Text>
     {d.fields.map((f,i)=><View key={i} style={[s.line,phase===i+1&&s.selected]}><Text style={s.caption}>{f.label}</Text><Text selectable style={s.cellValue}>{format(f.value)}</Text></View>)}
    </View>
    <View style={s.sheet}><Text style={s.kicker}>ARKUSZ ROBOCZY</Text>
     <View style={s.bar}><Text style={s.fx}>ƒx</Text><Text style={s.formula}>{typed(formulas[d.op],3)||' '}</Text></View>
     {[...d.fields,{label:d.result,value:''}].map((f,i)=><View key={i} style={[s.row,(phase===i+1||phase===4&&i===2)&&s.focus]}>
      <Text style={s.reference}>{'B'+(i+1)}</Text><View style={s.entry}><Text style={s.caption}>{f.label}</Text>
      <Text style={s.cellValue}>{i<2?typed(format(f.value),i+1)||' ':phase===4?format(Math.round(resultOf(d)*100)/100)+' '+d.unit:' '}</Text></View>
     </View>)}
    </View>
   </View>
   <Text accessibilityLiveRegion="polite" style={s.docTitle}>{phase+1} z 5 · {phases[phase]}</Text>
   {phase===4&&<Text selectable style={s.note}>{d.note}</Text>}
   <View style={s.controls}>
    <Pressable accessibilityRole="button" onPress={play} style={s.primary}><Text style={s.white}>{playing?'Pauza':tick===end?'Odtwórz ponownie':tick===0?'Odtwórz pokaz':'Wznów pokaz'}</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={!phase} accessibilityState={{disabled:!phase}} onPress={()=>advance(-1)} style={[s.secondary,!phase&&s.off]}><Text style={s.action}>Poprzedni krok</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={phase===4} accessibilityState={{disabled:phase===4}} onPress={()=>advance(1)} style={[s.secondary,phase===4&&s.off]}><Text style={s.action}>Następny krok pokazu</Text></Pressable>
   </View>
  </>}
 </View>;
}
const s=StyleSheet.create({
 card:{borderWidth:1,borderColor:'#bfcfc8',backgroundColor:'#f7faf8',borderRadius:14,padding:16,gap:12},toggle:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
 heading:{fontSize:18,fontWeight:'700',color:'#193b2e'},title:{fontSize:21,fontWeight:'700',color:'#183326'},action:{fontSize:15,fontWeight:'600',color:'#18583e'},
 panels:{gap:12},sideBySide:{flexDirection:'row'},document:{flex:1,minWidth:0,borderColor:'#d8cdb5',borderWidth:1,backgroundColor:'#fffdf6',padding:14,gap:9,borderRadius:8},
 kicker:{fontSize:11,fontWeight:'700',letterSpacing:1.2,color:'#53655b'},docTitle:{fontSize:15,fontWeight:'700',color:'#263e35'},line:{padding:8,borderRadius:5,borderWidth:1,borderColor:'transparent'},selected:{backgroundColor:'#fff0c6',borderColor:'#c6a356'},
 caption:{fontSize:13,lineHeight:18,color:'#394b43'},cellValue:{fontSize:17,fontWeight:'600',lineHeight:23,color:'#112e23'},sheet:{flex:1,minWidth:0,gap:4,backgroundColor:'#fff',borderWidth:1,borderColor:'#c9d4cf',borderRadius:8,padding:12},
 bar:{flexDirection:'row',alignItems:'center',minHeight:34,gap:9,paddingHorizontal:6,borderBottomWidth:1,borderColor:'#cdd6d0'},fx:{fontStyle:'italic',color:'#506558'},formula:{fontSize:14,color:'#173f2c'},row:{flexDirection:'row',borderWidth:1,borderColor:'#e2e7e1',borderRadius:4,minHeight:49},focus:{borderColor:'#427656',backgroundColor:'#eef7ef'},
 reference:{width:35,textAlign:'center',paddingTop:7,color:'#587060',fontSize:12},entry:{flex:1,padding:5},note:{fontSize:15,lineHeight:22,color:'#264935'},controls:{flexDirection:'row',flexWrap:'wrap',gap:8},primary:{minHeight:44,justifyContent:'center',paddingHorizontal:14,borderRadius:8,backgroundColor:'#21573b'},white:{color:'white',fontWeight:'700'},secondary:{minHeight:44,justifyContent:'center',paddingHorizontal:10,borderRadius:8,borderWidth:1,borderColor:'#b5c6ba'},off:{opacity:0.45}
});
