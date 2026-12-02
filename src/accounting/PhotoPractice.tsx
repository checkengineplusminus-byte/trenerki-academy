import React,{useState} from 'react';
import {Image,Pressable,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import {accountingPhotos} from './original-photo-files';

type Card={id:string;title:string;alt:string;question:string;answer:string};

export function PhotoPractice({cards}:{cards:unknown}){
 const [index,setIndex]=useState(0),[revealed,setRevealed]=useState(false),[open,setOpen]=useState(false);
 const wide=useWindowDimensions().width>=900;
 if(!Array.isArray(cards))return null;
 const items:Card[]=cards.filter((card):card is Card=>!!card&&typeof card.id==='string'&&Object.prototype.hasOwnProperty.call(accountingPhotos,card.id)&&[card.title,card.alt,card.question,card.answer].every(x=>typeof x==='string'&&x.trim().length>0));
 const current=items[index];
 if(!current)return null;
 function go(next:number){setIndex(next);setRevealed(false);}
 return <View style={s.card} testID="accounting-photo-practice">
  <Pressable style={s.toggle} accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)}>
   <Text style={s.heading}>Dokumenty w praktyce</Text><Text style={s.link}>{open?'Zwiń ćwiczenie':'Otwórz ćwiczenie ze zdjęciami'}</Text>
  </Pressable>
  {open&&<View style={[s.layout,wide&&s.wide]}>
   <View style={[s.figure,wide&&s.column]}><View style={s.frame}><Image key={current.id} source={accountingPhotos[current.id]} resizeMode="contain" accessible accessibilityLabel={current.alt} style={s.image}/></View></View>
   <View style={[s.copy,wide&&s.column]}>
    <Text accessibilityLiveRegion="polite" style={s.count}>Zdjęcie {index+1} z {items.length}</Text>
    <Text accessibilityRole="header" style={s.title}>{current.title}</Text>
    <Text selectable style={s.prompt}>{current.question}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:revealed}} onPress={()=>setRevealed(!revealed)} style={s.answerButton}>
     <Text style={s.link}>{revealed?'Schowaj wyjaśnienie':'Porównaj swoją odpowiedź'}</Text>
    </Pressable>
    {revealed&&<Text accessibilityLiveRegion="polite" selectable style={s.answer}>{current.answer}</Text>}
    <View style={s.nav}>
     <Pressable accessibilityRole="button" disabled={!index} accessibilityState={{disabled:!index}} onPress={()=>go(index-1)} style={[s.button,!index&&s.disabled]}><Text style={s.link}>Poprzednie zdjęcie</Text></Pressable>
     <Pressable accessibilityRole="button" disabled={index===items.length-1} accessibilityState={{disabled:index===items.length-1}} onPress={()=>go(index+1)} style={[s.button,index===items.length-1&&s.disabled]}><Text style={s.link}>Następne zdjęcie</Text></Pressable>
    </View>
   </View>
  </View>}
 </View>;
}

const s=StyleSheet.create({
 card:{backgroundColor:'#f8faf8',borderColor:'#bfcfc8',borderWidth:1,borderRadius:14,padding:16,gap:12},
 toggle:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:44},
 heading:{fontSize:18,fontWeight:'700',color:'#183326'},link:{fontSize:15,fontWeight:'600',color:'#18583e'},
 layout:{gap:16},column:{flexBasis:0,flexGrow:1},wide:{flexDirection:'row',alignItems:'center'},figure:{flexBasis:'auto',flexGrow:1,flexShrink:1,minWidth:0},
 frame:{width:'100%',aspectRatio:1.5,overflow:'hidden',borderRadius:9,backgroundColor:'#ebeee9'},image:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},copy:{flexGrow:1,flexShrink:1,flexBasis:'auto',minWidth:0,gap:8},
 count:{fontSize:13,color:'#476551'},title:{fontSize:20,fontWeight:'700',color:'#183326'},prompt:{fontSize:17,lineHeight:25,color:'#233a2d'},
 answerButton:{minHeight:44,alignSelf:'flex-start',justifyContent:'center'},answer:{fontSize:16,lineHeight:24,borderLeftColor:'#668a71',borderLeftWidth:3,paddingLeft:11,color:'#243f30'},
 nav:{flexDirection:'row',flexWrap:'wrap',gap:8},button:{minHeight:44,paddingHorizontal:10,justifyContent:'center',borderWidth:1,borderColor:'#aec1b2',borderRadius:8},disabled:{opacity:0.45}
});
