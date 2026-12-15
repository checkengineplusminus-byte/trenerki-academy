// The assessed assignment determines which learning material can be opened.
// The backend independently enforces the same progression on every content RPC.
export function lessonAllowed(state, lesson) {
  if (!state || !lesson || lesson.locked || !Number.isInteger(lesson.n) || !Number.isInteger(lesson.stage)) return false;
  if (state.kind === 'exam') return true;
  if (state.kind === 'checkpoint') return lesson.stage <= state.stage;
  if (state.kind === 'lesson' || state.kind === 'capstone') return lesson.stage <= state.stage && lesson.n <= state.number;
  return false;
}
