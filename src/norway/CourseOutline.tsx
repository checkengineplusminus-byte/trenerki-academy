import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Book } from './StudyLibrary';
import type { Locale } from './studyClient';

type Props = {
  book: Book;
  locale: Locale;
  lesson?: number;
  stage?: number;
  onLesson: (lesson: number) => void;
};

const copy = {
  pl: { plan: 'Plan kursu', stage: 'Etap', lesson: 'Lekcja', locked:'Zablokowana' },
  nb: { plan: 'Kursoversikt', stage: 'Trinn', lesson: 'Leksjon', locked:'Låst' },
  en: { plan: 'Course outline', stage: 'Stage', lesson: 'Lesson', locked:'Locked' },
};

export default function CourseOutline({
  book,
  locale,
  lesson,
  stage,
  onLesson,
}: Props) {
  const t = copy[locale];
  const active = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    const node = active.current as unknown as {
      scrollIntoView?: (options: object) => void;
    };
    node?.scrollIntoView?.({ block: 'nearest' });
  }, [lesson, stage]);

  return (
    <ScrollView
      testID="norway-course-outline"
      accessibilityLabel={t.plan}
      style={styles.rail}
      contentContainerStyle={styles.content}
    >
      <Text accessibilityRole="header" style={styles.heading}>
        {t.plan}
      </Text>
      <Text style={styles.course}>{book.title}</Text>
      {book.stages.map((title, index) => (
        <View key={index} style={styles.stage}>
          <Text
            accessibilityRole="header"
            style={[
              styles.stageTitle,
              stage === index + 1 && styles.currentStage,
            ]}
          >
            {t.stage} {index + 1} · {title}
          </Text>
          {book.lessons
            .filter((item) => item.stage === index + 1)
            .map((item) => {
              const locked = item.locked===true;
              const selected = item.n === lesson&&!locked;
              return (
                <View key={item.n} ref={selected ? active : undefined}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled:locked }}
                    disabled={locked}
                    aria-current={selected ? 'page' : undefined}
                    accessibilityLabel={
                      t.lesson + ' ' + item.n + '. ' + item.title+(locked?' · '+t.locked:'')
                    }
                    onPress={() => onLesson(item.n)}
                    style={[styles.button, selected && styles.selected, locked&&{opacity:.55}]}
                  >
                    <Text
                      style={[styles.number, selected && styles.selectedText]}
                    >
                      {locked?'🔒':item.n}
                    </Text>
                    <Text
                      style={[styles.title, selected && styles.selectedText]}
                    >
                      {item.title}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: 268,
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: '#102b42',
    borderRightWidth: 1,
    borderColor: '#253f56',
  },
  content: { padding: 18, gap: 12, paddingBottom: 40 },
  heading: { fontSize: 22, fontWeight: '800', color: '#fff' },
  course: { fontSize: 14, lineHeight: 21, color: '#d0dbe6', marginBottom: 4 },
  stage: { gap: 5, marginTop: 9 },
  stageTitle: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    color: '#c4d5e3',
    paddingVertical: 7,
  },
  currentStage: { color: '#f1cf8d' },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 8,
    backgroundColor: '#193950',
  },
  selected: { backgroundColor: '#f1cf8d' },
  number: { width: 22, fontSize: 13, fontWeight: '700', color: '#d0dbe6' },
  title: { flex: 1, fontSize: 14, lineHeight: 21, color: '#fff' },
  selectedText: { color: '#14283b', fontWeight: '700' },
});
