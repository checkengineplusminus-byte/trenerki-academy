import assert from 'node:assert/strict';
import test from 'node:test';
import {displayChoices, nearbyTerms, readingBlocks, retryTip} from '../src/accounting/study-support.js';
import {checkExercise} from '../src/accounting/reader-core.js';

test('Visual order changes, previously saved answer keeps its meaning',()=>{
 const e=Object.freeze({type:'choice',choices:Object.freeze(['foo','bar','baz']),correctIndex:1});
 const a=displayChoices(e,()=>0),b=displayChoices(e,()=>0.99);
 assert.notDeepEqual(a,b);
 for(const order of [a,b]){
  assert.equal(order.length,3);
  assert.equal(new Set(order).size,3);
  assert.equal(order.filter(i=>checkExercise(e,String(i)).correct).length,1);
  assert.equal(e.choices[order.find(i=>checkExercise(e,String(i)).correct)],'bar');
 }
 assert.deepEqual(displayChoices({}),[]);
});
test('Reading groups keep original content, decimal values and abbreviations',()=>{
 const p=('Dnia 12.03.2026 r. spółka z o.o. przelała 25,75 zł na konto dostawcy. ').repeat(23).trim();
 const section={paragraphs:['Przed',p,'Ciekawostka: Treść osobna','Po'],curiosity:{text:'Treść osobna'}};
 const groups=readingBlocks(section);
 assert(groups.length>2);
 assert.equal(groups.flat().join(' '),'Przed '+p+' Po');
 assert(groups.slice(1).every(group=>!group[0].startsWith('spółka')));
 assert.deepEqual(readingBlocks({}),[]);
});
test('Glossary matches Polish letters, mixed case and whole abbreviations',()=>{
 const entries=['VAT','KRS','PIT','spółka','KPiR','spółka jawna','ZUS'].map(term=>({term}));
 assert.deepEqual(nearbyTerms(entries,'Kapitał. (krs) i SPÓŁKA.').map(x=>x.term),['KRS','spółka']);
 assert.equal(nearbyTerms(entries,'KRS VAT PIT spółka KPiR ZUS').length,4);
});
test('Hints distinguish the calculation and do not echo the solution',()=>{
 const q={type:'number',expected:3567,explanation:'Wynik 3567.'};
 for (const prompt of ['Jaki procent?','Jaka marża?','Ile brutto z netto przy VAT?','Saldo?','Policz.']){
  const tip=retryTip({...q,prompt});
  assert(tip.length>40);
  assert(!tip.includes('3567'));
 }
 assert.equal(retryTip({type:'choice',prompt:'Kto?',explanation:'Tajne'},{hint:'Poszukaj danych.'}),'Poszukaj danych.');
});
