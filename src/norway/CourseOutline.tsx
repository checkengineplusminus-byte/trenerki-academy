import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Book } from './StudyLibrary';
import type { Locale } from './studyClient';

export type AssessmentProgress = {
  activeLesson?: number;
  passedStages: number;
  currentExam?: number;
  finalOpen: boolean;
  finalPassed: boolean;
};

type Props = {
  book: Book;
  locale: Locale;
  lesson?: number;
  progress: AssessmentProgress;
  onLesson: (lesson: number) => void;
  onAssessment: () => void;
  inline?: boolean;
  busy?: boolean;
};

const copy = {
  pl: { plan: 'Plan kursu', stage: 'Dział', lesson: 'Lekcja', locked:'Zablokowane', done:'Zaliczone', exam:'Egzamin działu', final:'Egzamin końcowy' },
  nb: { plan: 'Kursoversikt', stage: 'Trinn', lesson: 'Leksjon', locked:'Låst', done:'Fullført', exam:'Prøve for trinn', final:'Sluttprøve' },
  en: { plan: 'Course outline', stage: 'Stage', lesson: 'Lesson', locked:'Locked', done:'Completed', exam:'Stage exam', final:'Final exam' },
};

export default function CourseOutline({book, locale, lesson, progress, onLesson, onAssessment, inline=false, busy=false}: Props) {
  const t = copy[locale];
  const {width} = useWindowDimensions();
  const active = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (inline) return;
    const node = active.current as unknown as { scrollIntoView?: (options: object) => void };
    node?.scrollIntoView?.({ block: 'nearest' });
  }, [inline,lesson,progress.currentExam,progress.finalOpen]);

  function row(id:string, title:string, label:string, selected:boolean, locked:boolean, done:boolean, choose?:()=>void) {
    const disabled = locked || busy || !choose;
    return <View key={id} ref={selected ? active : undefined}>
      <Pressable testID={'norway-'+id} accessibilityRole="button" accessibilityState={{selected,disabled}}
        accessibilityLabel={label+(locked?' · '+t.locked:done?' · '+t.done:'')}
        aria-current={selected?'page':undefined} disabled={disabled} onPress={choose}
        style={[styles.item,selected&&styles.current]}>
        <Text style={[styles.title,locked&&styles.locked,selected&&styles.currentText]}>
          {done?'✓ ':locked?'🔒 ':''}{title}
        </Text>
      </Pressable>
    </View>;
  }
  const content=<>
    <Text accessibilityRole="header" style={styles.heading}>{t.plan}</Text>
    <Text style={styles.course}>{book.title}</Text>
    {book.stages.map((title,i)=>{
      const stage=i+1;
      const ready=progress.currentExam===stage;
      const passed=stage<=progress.passedStages;
      return <React.Fragment key={stage}>
        <Text style={styles.stage}>{t.stage} {stage} · {title}</Text>
        {book.lessons.filter(unit=>unit.stage===stage).map(unit=>{
          const locked=unit.locked===true;
          const done=!locked && (progress.activeLesson!==undefined ? unit.n<progress.activeLesson : stage<=progress.passedStages+1);
          const name=unit.n+'. '+unit.title;
          return row('lesson-'+unit.n,name,t.lesson+' '+name,!locked&&unit.n===lesson,locked,done,()=>onLesson(unit.n));
        })}
        {row('stage-exam-'+stage,t.exam+' '+stage,t.exam+' '+stage,ready&&!lesson,!passed&&!ready,passed,ready?onAssessment:undefined)}
      </React.Fragment>;
    })}
    {row('final-exam',t.final,t.final,progress.finalOpen&&!lesson,!progress.finalOpen,progress.finalPassed,progress.finalOpen?onAssessment:undefined)}
  </>;
  if(inline)return <View testID="norway-mobile-outline" style={[styles.rail,styles.content,{borderRadius:12}]}>{content}</View>;
  return <ScrollView testID="norway-course-outline" accessibilityLabel={t.plan}
    style={[styles.rail,{width:width>=1280?300:252,flexGrow:0,flexShrink:0}]} contentContainerStyle={styles.content}>
    {content}
  </ScrollView>;
}
const styles=StyleSheet.create({
  rail:{backgroundColor:'#102B42',borderRightColor:'#253F56',borderRightWidth:1},
  content:{padding:16,gap:6,paddingBottom:32},
  heading:{fontSize:20,fontWeight:'900',color:'#FFFFFF'},
  course:{fontSize:14,lineHeight:20,color:'#D0DBE6',marginBottom:4},
  stage:{fontSize:13,lineHeight:19,fontWeight:'700',color:'#D0DBE6',marginTop:9,marginBottom:2},
  item:{minHeight:44,justifyContent:'center',padding:10,borderRadius:8,backgroundColor:'#193950'},
  title:{fontSize:13,lineHeight:19,color:'#FFFFFF',fontWeight:'500'},
  locked:{color:'#C4D0DA'},
  current:{backgroundColor:'#F1CF8D'},
  currentText:{fontWeight:'800',color:'#14283B'},
});
