function list(value) {
  return Array.isArray(value) ? value : [];
}

function clean(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

function key(value) {
  return clean(value).toLocaleLowerCase('pl').replace(/[.!?]+$/, '');
}

function lines(value) {
  return (Array.isArray(value) ? value : [value]).map(clean).filter(Boolean);
}

export function accountingSupplements(material) {
  const m = material || {};
  const workshops = [];
  const signatures = new Set();
  const signature = steps => steps.map(step => key(step.replace(/^\d+[.)]\s+/, ''))).join('\n');
  for (const example of list(m.examples)) {
    const steps = lines(example?.steps);
    if (steps.length) signatures.add(signature(steps));
  }
  for (const w of list(m.workshops)) {
    const steps = lines(w?.steps);
    const title = clean(w?.title);
    if (!title || !steps.length || signatures.has(signature(steps))) continue;
    signatures.add(signature(steps));
    workshops.push({title, steps, result:clean(w.result)});
  }

  const homework = [];
  const tasks = new Map();
  const combine = (...values) => [...new Set(values.flatMap(lines))].join(' ');
  for (const h of [...list(m.practice?.homework), ...list(m.homework)]) {
    const task = clean(h?.task || h?.description);
    const items = lines(h?.instructions);
    // Some authors store the same instructions both as a paragraph and as individual steps.
    const repeatsSteps = items.length > 0 && key(items.join(' ')) === key(task);
    const paragraphs = repeatsSteps ? items : [...new Set([task, ...items].filter(Boolean))];
    if (!paragraphs.length) continue;
    const signature = key(paragraphs.join(' '));
    const existing = tasks.get(signature);
    const entry = existing || {title:clean(h.title || h.format), paragraphs,
      deliverable:'', hint:'', criteria:'', answer:''};
    entry.deliverable = combine(entry.deliverable, h.deliverable, h.required_output, h.required_outputs);
    entry.hint = combine(entry.hint, h.hint, h.review_hint);
    entry.criteria = combine(entry.criteria, h.rubric, h.success_criteria);
    entry.answer = combine(entry.answer, h.expected_output, h.self_check);
    if (!existing) { tasks.set(signature, entry); homework.push(entry); }
  }

  const visible = new Set();
  for (const section of list(m.sections)) {
    visible.add(key(section?.curiosity?.text));
    for (const paragraph of lines(section?.paragraphs)) {
      visible.add(key(paragraph.replace(/^Ciekawostka:\s*/i, '')));
    }
  }
  const facts = [];
  for (const f of list(m.facts)) {
    const text = clean(f?.text);
    if (!text || visible.has(key(text))) continue;
    visible.add(key(text));
    facts.push({title:clean(f.title), text, source:clean(f.source_url),
      sourceTitle:clean(f.source_title), checked:clean(f.checked_at)});
  }
  return {workshops, homework, facts};
}
