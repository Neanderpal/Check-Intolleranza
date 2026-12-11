const assert = require('assert');
const Rules = require('../rules.js');
const Layout = require('../layout.js');
let pass = 0, fail = 0;
function t(n, f) { try { f(); pass++; console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n      ', e.message); } }
const P = (text, x0, y0, x1, y1, lines) => ({ text, bbox: { x0, y0, x1, y1 }, lines: new Array(lines || 3).fill({}) });
const D = (...paras) => ({ text: paras.map(p => p.text).join('\n\n'), blocks: paras.map(p => ({ paragraphs: [p] })) });

t('sceglie la colonna spagnola e ignora quella inglese e la tabella', () => {
  const es = P('INGREDIENTES: Harina de trigo, azúcar, leche desnatada en polvo, sal, aroma.', 20, 20, 300, 100, 4);
  const en = P('INGREDIENTS: Wheat flour, sugar, skimmed milk powder, salt, flavouring.', 330, 20, 610, 100, 4);
  const nut = P('Información nutricional por 100 g: energía 1800 kJ grasas 12 g', 20, 130, 300, 200, 3);
  const r = Layout.pick(D(en, es, nut), Rules);
  assert.ok(/harina de trigo/i.test(r.text) && !/wheat/i.test(r.text) && !/nutricional/i.test(r.text), r.text);
});
t('continua nei paragrafi sotto la stessa colonna', () => {
  const a = P('INGREDIENTES: Harina de trigo, azúcar, aceite de girasol,', 20, 20, 300, 80, 3);
  const b = P('huevo, leche en polvo, sal, levadura, aroma.', 20, 84, 300, 120, 2);
  const other = P('Elaborado en España por Empresa S.A.', 330, 20, 600, 60, 2);
  const r = Layout.pick(D(a, other, b), Rules);
  assert.ok(/levadura/.test(r.text) && !/Empresa/.test(r.text), r.text);
});
t('due lingue nello stesso paragrafo', () => {
  const p = P('INGREDIENTS: Wheat flour, sugar, salt. INGREDIENTES: Harina de trigo, azúcar, leche, sal.', 20, 20, 500, 100, 5);
  const r = Layout.pick(D(p), Rules);
  assert.ok(/harina de trigo/i.test(r.text) && !/wheat/i.test(r.text), r.text);
});
t('senza intestazione sceglie il paragrafo che sembra ingredienti', () => {
  const junk = P('Mantener en lugar fresco y seco. Consumir preferentemente antes del fin de', 20, 20, 300, 60, 2);
  const ing = P('Harina de trigo, azúcar, aceite de girasol, huevo, sal, levadura, aroma', 20, 100, 300, 160, 3);
  const r = Layout.pick(D(junk, ing), Rules);
  assert.strictEqual(r.mode, 'paragrafo'); assert.ok(/harina/i.test(r.text));
});
t('senza blocchi usa tutto il testo', () => {
  const r = Layout.pick({ text: 'Ingredientes: sal, agua' }, Rules);
  assert.strictEqual(r.mode, 'tutto');
});
console.log('\n' + pass + ' ok, ' + fail + ' falliti'); process.exit(fail ? 1 : 0);
