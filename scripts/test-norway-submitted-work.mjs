import assert from 'node:assert/strict';
import test from 'node:test';
import {submittedWork} from '../src/norway/submittedWork.ts';

test('an SJA returned for correction retains every field and all added risk rows', () => {
  const general = Object.fromEntries(['scope','participants','uncertainty','stop','emergency'].map(k => [k, 'Saved ' + k]));
  const keys = ['step','hazard','people','before','control','owner','verify','after'];
  const rows = Array.from({length: 7}, (_, i) => Object.fromEntries(keys.map(k => [k, i + ' saved ' + k])));
  const {form, rows: count} = submittedWork({kind: 'capstone', response: {general, rows, decision: 'hold', reviewer: 'private', levels: {}}});
  assert.equal(count, 7);
  assert.equal(Object.keys(form).length, 5 + 7 * 8 + 1);
  for (const [k, v] of Object.entries(general)) assert.equal(form[k], v);
  rows.forEach((row, i) => { for (const k of keys) assert.equal(form[i + '-' + k], row[k]); });
  assert.equal(form.decision, 'hold');
  assert(!('reviewer' in form)); assert(!('levels' in form));
});

test('lesson responses retain the choice numbered zero and independent written assignments', () => {
  assert.deepEqual(submittedWork({kind: 'lesson', response: {exercise: 'Saved exercise', homework: 'Saved homework', answer: 0}}),
    {form: {exercise: 'Saved exercise', homework: 'Saved homework', answer: '0'}, rows: 5});
});

test('saved stage choices are limited to the current questions', () => {
  assert.deepEqual(submittedWork({kind: 'checkpoint', response: {answer: 'Reason', stageAnswers: {'1.1': 'choice', obsolete: 'old'}}, stageQuestions: [{id: '1.1'}]}),
    {form: {answer: 'Reason', 'stage-1.1': 'choice'}, rows: 5});
});

test('malformed responses do not create fields or an unbounded form', () => {
  for (const response of [null, [], 'text', {general: [], rows: 'text', decision: {}}])
    assert.deepEqual(submittedWork({kind: 'capstone', response}), {form: {}, rows: 5});
  assert.equal(submittedWork({kind: 'capstone', response: {rows: Array(100).fill({hazard: 'Saved'})}}).rows, 12);
  assert.deepEqual(submittedWork({kind: 'lesson', response: {exercise: {}, homework: [], answer: -1}}), {form: {}, rows: 5});
});
