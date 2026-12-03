// Keep the canonical answer ID across review, saved drafts and translations.
export function lessonChoices(texts, learner, lesson) {
  const choices = texts.map((text, index) => ({ id: String(index), text }));
  let seed = 2166136261;
  for (const character of learner + '/' + lesson) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  for (let i = choices.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const next = Math.floor((seed / 4294967296) * (i + 1));
    [choices[i], choices[next]] = [choices[next], choices[i]];
  }
  return choices;
}
