import assert from 'node:assert/strict';
import test from 'node:test';
import {submittedWork,editableAssignment} from '../src/norway/submittedWork.ts';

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

test('an instructor can return a stage for corrections without locking its previous lessons', () => {
  const previous = {kind:'lesson', status:'submitted', feedback:'Revisit your reasoning.', revision:'current',
    response:{exercise:'My previous work', homework:'My own reflection', answer:'Previous decision'}};
  const current = editableAssignment(previous);
  assert.equal(current.status,'revise');
  assert.equal(current.revision,'current');
  assert.equal(previous.status,'submitted');
  assert.deepEqual(submittedWork(current).form,previous.response);
  for(const override of [{status:'pending'},{kind:'exam'},{kind:'checkpoint'},{feedback:null},{feedback:'  '},{status:'accepted'}]) {
    const other={...previous,...override};
    assert.equal(editableAssignment(other),other);
  }
});

test('the manager case keeps only its editable sections, six risk rows and selected decision', () => {
  const response={sections:['Scope','People','Obsolete'],risks:['R1','R2','R3','R4','R5','R6','R7'],
    answer:'Written explanation',decision:'hold',caseMarks:{private:1},reviewer:'private'};
  const current={kind:'checkpoint',caseForm:{fields:['A','B']},response};
  assert.deepEqual(submittedWork(current).form,{'section-0':'Scope','section-1':'People',answer:'Written explanation',
    'risk-0':'R1','risk-1':'R2','risk-2':'R3','risk-3':'R4','risk-4':'R5','risk-5':'R6',decision:'hold'});
  assert.deepEqual(submittedWork({...current,caseForm:undefined}).form,{answer:'Written explanation'});
});
