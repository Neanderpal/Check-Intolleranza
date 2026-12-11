// Esegui con: node tests/rules.test.js
const assert = require('assert');
const Rules = require('../rules.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\n      ', e.message); }
}
const P = (f, l, g, c) => ({ fruttosio: f, lattosio: l, glutine: g, celiachia: !!c });
const A = (text, profile) => Rules.analyze(text, profile);

// soglie
t('soglie 24/25/50/51', () => {
  assert.strictEqual(Rules.levelOf(24), 'off');
  assert.strictEqual(Rules.levelOf(25), 'mild');
  assert.strictEqual(Rules.levelOf(50), 'mild');
  assert.strictEqual(Rules.levelOf(51), 'strict');
});

// incrocio profili: yogurt naturale
t('yogurt naturale: fruttosio verde ma lattosio rosso => rosso', () => {
  const r = A('Ingredienti: latte intero, fermenti lattici vivi.', P(60, 60, 0));
  assert.strictEqual(r.byIntol.fruttosio.color, 'G');
  assert.strictEqual(r.byIntol.lattosio.color, 'R');
  assert.strictEqual(r.overall, 'R');
});

t('yogurt con lattosio ignorato (<25) => verde per fruttosio', () => {
  const r = A('Ingredienti: yogurt intero, fermenti lattici', P(60, 10, 0));
  assert.strictEqual(r.overall, 'G');
  assert.ok(!r.byIntol.lattosio);
});

// frutta e verdura
t('pomodoro, cipolla: stretto rosso, blando giallo', () => {
  const s = 'Ingredienti: pomodoro, cipolla, sale.';
  assert.strictEqual(A(s, P(80, 0, 0)).overall, 'R');
  assert.strictEqual(A(s, P(40, 0, 0)).overall, 'Y');
});
t('zucchine, spinaci, riso: verdi', () => {
  assert.strictEqual(A('Ingredienti: zucchine, spinaci, riso, olio extravergine di oliva, sale', P(80, 0, 0)).byIntol.fruttosio.color, 'R'); // zucchine = col 2
  assert.strictEqual(A('Ingredienti: spinaci, riso, olio extravergine di oliva, sale', P(80, 0, 0)).byIntol.fruttosio.color, 'G');
});
t('mela: rosso sempre; ananas: giallo nel blando', () => {
  assert.strictEqual(A('Ingredienti: mela', P(40, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: ananas', P(40, 0, 0)).overall, 'Y');
  assert.strictEqual(A('Ingredienti: ananas', P(80, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: avocado', P(80, 0, 0)).overall, 'G');
});
t('melanzana non e\' mela', () => {
  const r = A('Ingredienti: melanzane', P(40, 0, 0));
  assert.strictEqual(r.byIntol.fruttosio.color, 'Y'); // colonna 2
});
t('concentrati: succo di limone e concentrato di pomodoro rossi', () => {
  assert.strictEqual(A('Ingredienti: succo di limone', P(40, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: concentrato di pomodoro', P(40, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: pomodori disidratati', P(40, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: pomodoro', P(40, 0, 0)).overall, 'Y');
});
t('ogni forma concentrata ha il motivo', () => {
  const r = A('Ingredienti: succo di mela concentrato', P(80, 0, 0));
  assert.ok(/concentrata/.test(r.byIntol.fruttosio.items[0].reason));
});

// dolcificanti
t('zucchero: stretto rosso, blando giallo', () => {
  assert.strictEqual(A('Ingredienti: farina, zucchero', P(80, 0, 0)).byIntol.fruttosio.color, 'R');
  assert.strictEqual(A('Ingredienti: riso, zucchero', P(40, 0, 0)).byIntol.fruttosio.color, 'Y');
});
t('sciroppo di glucosio-fruttosio: rosso in entrambi', () => {
  assert.strictEqual(A('Ingredienti: sciroppo di glucosio-fruttosio', P(40, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: sciroppo di glucosio-fruttosio', P(80, 0, 0)).overall, 'R');
});
t('sorbitolo come ingrediente: segnalato e rosso', () => {
  const r = A('Ingredienti: acqua, sorbitolo (E420), aroma', P(40, 0, 0));
  assert.strictEqual(r.byIntol.fruttosio.color, 'R');
  assert.ok(r.alerts.indexOf('sorbitolo') >= 0);
});
t('avocado (con sorbitolo in tabella) resta verde e senza avviso', () => {
  const r = A('Ingredienti: avocado', P(80, 0, 0));
  assert.strictEqual(r.overall, 'G'); assert.strictEqual(r.alerts.length, 0);
});
t('xilitolo/eritritolo: stretto verde, blando rosso/giallo', () => {
  assert.strictEqual(A('Ingredienti: xilitolo', P(80, 0, 0)).overall, 'G');
  assert.strictEqual(A('Ingredienti: xilitolo', P(40, 0, 0)).overall, 'R');
  assert.strictEqual(A('Ingredienti: eritritolo', P(40, 0, 0)).overall, 'Y');
});
t('dolcificanti ammessi verdi', () => {
  assert.strictEqual(A('Ingredienti: acqua, aspartame (E951), acesulfame K', P(80, 0, 0)).overall, 'G');
});
t('miele rosso', () => { assert.strictEqual(A('Ingredienti: farina, miele', P(40, 0, 0)).overall, 'R'); });

// spezie morbide
t('spezie: cannella gialla nello stretto, verde nel blando; pepe verde', () => {
  assert.strictEqual(A('Ingredienti: cannella', P(80, 0, 0)).overall, 'Y');
  assert.strictEqual(A('Ingredienti: cannella', P(40, 0, 0)).overall, 'G');
  assert.strictEqual(A('Ingredienti: pepe', P(80, 0, 0)).overall, 'G');
  assert.strictEqual(A('Ingredienti: paprika', P(80, 0, 0)).overall, 'Y');
  assert.strictEqual(A('Ingredienti: cipolla in polvere', P(80, 0, 0)).overall, 'Y');
});

// lattosio
t('burro: giallo stretto, verde blando; burro di cacao non e\' latteria', () => {
  assert.strictEqual(A('Ingredienti: burro', P(0, 80, 0)).overall, 'Y');
  assert.strictEqual(A('Ingredienti: burro', P(0, 40, 0)).overall, 'G');
  assert.strictEqual(A('Ingredienti: burro di cacao, zucchero', P(0, 80, 0)).overall, 'G');
});
t('latte di mandorla non e\' latte', () => {
  assert.strictEqual(A('Ingredienti: latte di mandorla', P(0, 80, 0)).overall, 'G');
  assert.strictEqual(A('Ingredienti: latte di cocco', P(0, 80, 0)).overall, 'G');
});
t('yogurt: blando giallo; formaggi stagionati: verde nel blando', () => {
  assert.strictEqual(A('Ingredienti: yogurt', P(0, 40, 0)).overall, 'Y');
  assert.strictEqual(A('Ingredienti: parmigiano reggiano', P(0, 40, 0)).overall, 'G');
  assert.strictEqual(A('Ingredienti: parmigiano reggiano', P(0, 80, 0)).overall, 'Y');
});
t('senza lattosio: latticini verdi', () => {
  const r = A('Latte senza lattosio. Ingredienti: latte parzialmente scremato, lattasi', P(0, 80, 0));
  assert.strictEqual(r.byIntol.lattosio.color, 'G');
});
t('tracce di latte', () => {
  const r = A('Ingredienti: farina di riso, sale. Può contenere tracce di latte.', P(0, 80, 0));
  assert.strictEqual(r.byIntol.lattosio.color, 'Y');
  assert.strictEqual(A('Ingredienti: farina di riso, sale. Può contenere tracce di latte.', P(0, 40, 0)).byIntol.lattosio.color, 'G');
});
t('siero di latte rosso', () => {
  assert.strictEqual(A('Ingredienti: farina, siero di latte in polvere', P(0, 40, 0)).overall, 'R');
});

// glutine
t('frumento rosso, riso verde', () => {
  assert.strictEqual(A('Ingredienti: farina di frumento, acqua', P(0, 0, 80)).overall, 'R');
  assert.strictEqual(A('Ingredienti: farina di riso, acqua', P(0, 0, 80)).overall, 'G');
  assert.strictEqual(A('Ingredienti: grano saraceno', P(0, 0, 80)).overall, 'G');
});
t('avena: rosso stretto, giallo blando', () => {
  assert.strictEqual(A('Ingredienti: fiocchi di avena', P(0, 0, 80)).overall, 'R');
  assert.strictEqual(A('Ingredienti: fiocchi di avena', P(0, 0, 40)).overall, 'Y');
});
t('celiachia forza lo stretto anche con termometro basso', () => {
  assert.strictEqual(A('Ingredienti: fiocchi di avena', P(0, 0, 0, true)).overall, 'R');
});
t('pasta di pomodoro non e\' pasta (glutine)', () => {
  assert.strictEqual(A('Ingredienti: pasta di pomodoro', P(0, 0, 80)).overall, 'G');
  assert.strictEqual(A('Ingredienti: pasta di semola', P(0, 0, 80)).overall, 'R');
});
t('senza glutine', () => {
  const r = A('SENZA GLUTINE. Ingredienti: farina di mais, amido di frumento deglutinato', P(0, 0, 80));
  assert.strictEqual(r.overall, 'G');
});
t('amido generico giallo stretto', () => {
  assert.strictEqual(A('Ingredienti: amido, sale', P(0, 0, 80)).overall, 'Y');
  assert.strictEqual(A('Ingredienti: amido di mais, sale', P(0, 0, 80)).overall, 'G');
});

// profilo completo dell'utente: fruttosio + lattosio + glutine
t('prodotto reale: biscotto', () => {
  const txt = 'INGREDIENTI: farina di frumento, zucchero, burro (latte), olio di palma, uova, sale, aromi. Può contenere tracce di frutta a guscio. Valori nutrizionali medi per 100 g: energia 1900 kJ';
  const r = A(txt, P(80, 80, 80));
  assert.strictEqual(r.overall, 'R');
  assert.strictEqual(r.byIntol.glutine.color, 'R');
  assert.strictEqual(r.byIntol.fruttosio.color, 'R');
  assert.ok(r.ingredients.length >= 7, 'ingredienti letti: ' + r.ingredients.length);
});
t('prodotto verde per tutti', () => {
  const r = A('Ingredienti: riso, olio extravergine di oliva, sale, prezzemolo', P(80, 80, 80));
  assert.strictEqual(r.overall, 'G');
});
t('nessuna intolleranza attiva', () => {
  assert.strictEqual(A('Ingredienti: latte', P(0, 0, 0)).overall, 'N');
});
t('testo illeggibile', () => {
  assert.strictEqual(A('  ', P(80, 80, 80)).overall, 'U');
  assert.strictEqual(A('x . . 1 2', P(80, 80, 80)).overall, 'U');
});
t('testo OCR su piu\' righe con trattino a capo', () => {
  const txt = 'Ingredienti: farina di frumento, zuc-\nchero, latte in\npolvere.';
  const r = A(txt, P(80, 80, 80));
  assert.ok(r.byIntol.fruttosio.items.some(i => /zucchero/.test(i.ingredient)));
  assert.strictEqual(r.byIntol.lattosio.color, 'R');
});
t('parentesi: ingredienti composti', () => {
  const r = A('Ingredienti: cioccolato (zucchero, burro di cacao, latte intero in polvere)', P(80, 80, 0));
  assert.strictEqual(r.byIntol.lattosio.color, 'R');
  assert.strictEqual(r.byIntol.fruttosio.color, 'R');
});
t('ingrediente non classificato (fruttosio) => giallo', () => {
  const r = A('Ingredienti: acqua, xyzzyfrutta', P(80, 0, 0));
  assert.strictEqual(r.byIntol.fruttosio.color, 'Y');
  assert.deepStrictEqual(r.unclassified, ['xyzzyfrutta']);
});
t('additivi non vanno tra i non classificati', () => {
  const r = A('Ingredienti: acqua, sale, conservante: E202, acidificante: acido citrico, lecitina di soia', P(80, 0, 0));
  assert.strictEqual(r.unclassified.length, 0, JSON.stringify(r.unclassified));
});

console.log('\n' + pass + ' ok, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
