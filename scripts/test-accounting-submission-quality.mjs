import assert from 'node:assert/strict';
import {test} from 'node:test';
import {submissionIssue} from '../src/accounting/submission-quality.js';

export const instruction='Napisz własny przykład zamówienia. Zapisz datę, podaj liczbę produktów i ich ceny, a następnie pokaż, jak sprawdzisz kwotę należności po częściowej wpłacie.';
export const good=[
 'W notatce do przykładu rozdzielam termin wykonania zadania od terminu odbioru. W dokumentacji brakuje potwierdzenia, kiedy odbiorca zaakceptował pracę.',
 'Dokument | Strona Wn | Strona Ma | Kwota\nAA-01 | 123 | 234 | 102,20\nBB-02 | 123 | 345 | 55,22\nCC-03 | 345 | 456 | 55,22\nKontrola | 212,64 | 212,64 | zgodne',
 'A=11 B=22 C=33 D=44 E=55\nF=66 G=77 H=88 I=99 J=100\nK=101 L=102 M=103 N=104 O=105\nP=106 Q=107 R=108 S=109 T=110 U=111 V=112 W=113 X=114 Y=115 Z=116',
 'Najpierw porównuję kwoty, następnie daty. Kwota zgadza się z zestawieniem, ale inne oznaczenie kontrahenta wymaga sprawdzenia. Odkładam sprawę do wyjaśnienia.',
 'Różnica w zadaniu to piętnaście. Na dokumencie mam trzydzieści, na wyciągu piętnaście. Poprosiłam drugą stronę o potwierdzenie salda i numeru zlecenia.',
 '2026-10-01;F1;402-01;300;12,34;VAT;2,84\n2026-10-02;F2;402-01;300;21,34;VAT;4,91\n2026-10-03;F3;402-02;300;31,34;VAT;7,21\nRazem;65,02;14,96',
 'Operacja 1. Kontrahent ma wpłacić 250 zł.\nOperacja 2. Kontrahent ma wpłacić 250 zł.\nOperacja 3. Kontrahent ma wpłacić 250 zł.\nSuma kwot to 750 zł.'
];
export const bad=[
 ...['x','ó',' ','\u200b','★','12345','-+','0,00 ','- ; - ','1234 zł ','ab cd ', '12 a 3 ', 'abc abc abc ', '°¬•', 'jedno słowo ', '   5 + 5 = 10. '].map(word=>word.repeat(Math.ceil(120/word.length))),
 ...['Moja analiza dokumentów i obliczeń. ','Wszystkie podane zadania i ćwiczenia zostały sprawdzone. ','Przygotowuję osobny opis błędu dla każdego z dokumentów. ','Załączam rozwiązanie i przekazuję wniosek do dalszej oceny. ','Proszę o uznanie tego zadania. ','Pracuję nad zadaniem. Sprawdzam kolejne pozycje. '].flatMap(word=>[5,6,7,10].map(n=>word.repeat(n))),
 ...['   ','.','\n','\t','\u00A0','\u200B'].flatMap(space=>['A','1','Szkic','-','😎'].map(w=>w+space.repeat(150)+w)),
 instruction,instruction.toUpperCase(),instruction.replaceAll(' ','\n\n').replaceAll('.','')
];
test('Accept complete examples, prose, tables and arithmetic without forcing a catchphrase',()=>{
 for(const answer of good)assert.equal(submissionIssue(answer,instruction),null);
});
test('Reject filler, repeated blocks, copied instructions and hidden whitespace',()=>{
 for(const answer of bad)assert.equal(typeof submissionIssue(answer,instruction),'string',answer.slice(0,55));
});
