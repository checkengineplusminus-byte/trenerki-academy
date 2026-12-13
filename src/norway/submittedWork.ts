// Restore only the learner's editable fields. Reviewers and grading metadata stay out of the form.
const plan = ['scope', 'participants', 'uncertainty', 'stop', 'emergency'];
const risk = ['step', 'hazard', 'people', 'before', 'control', 'owner', 'verify', 'after'];
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

export function submittedWork(state: {kind?: string; response?: unknown; stageQuestions?: {id: string}[]}) {
  const response = object(state.response), form: Record<string, string> = {};
  const text = (key: string, value: unknown) => { if (typeof value === 'string') form[key] = value; };
  if (state.kind === 'capstone') {
    const general = object(response.general);
    for (const key of plan) text(key, general[key]);
    const rows = Array.isArray(response.rows) ? response.rows.slice(0, 12) : [];
    rows.forEach((row, index) => {
      const entry = object(row);
      for (const key of risk) text(index + '-' + key, entry[key]);
    });
    if (response.decision === 'hold' || response.decision === 'start') text('decision', response.decision);
    return {form, rows: Math.max(5, rows.length)};
  }
  for (const key of ['exercise', 'homework', 'answer']) text(key, response[key]);
  // A valid choice numbered zero must survive a reload as well.
  if (state.kind === 'lesson' && Number.isInteger(response.answer) && Number(response.answer) >= 0)
    form.answer = String(response.answer);
  if (state.kind === 'checkpoint') {
    const answers = object(response.stageAnswers);
    for (const question of state.stageQuestions ?? []) text('stage-' + question.id, answers[question.id]);
  }
  return {form, rows: 5};
}
