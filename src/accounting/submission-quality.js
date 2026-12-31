// Apply only to new submissions. Historical grades, saved work and drafts stay readable.
// The checks catch empty filler and verbatim copies. They do not grade the accounting.
const words = raw => (typeof raw === 'string' ? raw : '').toLowerCase()
 .replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/gu, '')
 .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function submissionIssue(text, task = '') {
 const clean = words(text);
 if (clean && clean === words(task)) {
  return 'To treść polecenia. Pokaż własne rozwiązanie. Wybierz jedną pozycję z zadania i wyjaśnij, co z niej wynika.';
 }
 const tokens = clean.split(' ');
 if (clean.replace(/ /g, '').length < 24 || tokens.length < 6) {
  return 'Brakuje konkretnych danych. Podaj przykład z zadania, pokaż swoje obliczenie lub decyzję i dodaj wniosek.';
 }
 const block = clean + ' ';
 if (new Set(tokens).size < 4 || (block + block).indexOf(block, 1) < block.length) {
  return 'Odpowiedź się powtarza. Zostaw jeden opis, a potem dopisz, jak sprawdzisz swój wynik lub decyzję.';
 }
 return null;
}
