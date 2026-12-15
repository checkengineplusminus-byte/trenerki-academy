// Restore only the learner's editable fields. Reviewers and grading metadata stay out of the form.
const plan = ['scope', 'participants', 'uncertainty', 'stop', 'emergency'];
const risk = ['step', 'hazard', 'people', 'before', 'control', 'owner', 'verify', 'after'];
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

// A returned stage moves the server cursor back to a lesson with a saved submission.
// Only the current assignment returned by 'read' is editable. The server checks its revision.
export function editableAssignment<T extends {kind?:string;status?:string;feedback?:unknown}>(state:T) {
  return state.kind === 'lesson' && state.status === 'submitted' &&
    typeof state.feedback === 'string' && state.feedback.trim()
      ? {...state, status:'revise' as const} : state;
}

export function submittedWork(state: {kind?: string; response?: unknown; stageQuestions?: {id: string}[]; caseForm?: {fields?: unknown[]}}) {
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
    if (Array.isArray(state.caseForm?.fields)) {
      const sections = Array.isArray(response.sections) ? response.sections : [];
      const risks = Array.isArray(response.risks) ? response.risks : [];
      state.caseForm.fields.forEach((_, i) => text('section-' + i, sections[i]));
      risks.slice(0, 6).forEach((v, i) => text('risk-' + i, v));
      if (response.decision === 'hold' || response.decision === 'start') text('decision', response.decision);
    }
    const answers = object(response.stageAnswers);
    for (const question of state.stageQuestions ?? []) text('stage-' + question.id, answers[question.id]);
  }
  return {form, rows: 5};
}
