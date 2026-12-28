// Esegui con: node tests/rules.test.js
// Livelli: 0 neutrale, 1 leggermente intollerante, 2 intollerante, 3 molto intollerante, 4 allergico
const assert = require('assert');
const Rules = require('../rules.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('ok   ', name); }
  catch (e) { fail++; console.log('FAIL ', name, '\n      ', e.message); }
}
const P = (f, l, g) => ({ fruttosio: f, lattosio: l, glutine: g });
const A = (text, profile) => Rules.analyze(text, profile);
const FR = (text, lvl) => A(text, P(lvl, 0, 0)).byIntol.fruttosio.color;
const LA = (text, lvl) => A(text, P(0, lvl, 0)).byIntol.lattosio.color;
const GL = (text, lvl) => A(text, P(0, 0, lvl)).byIntol.glutine.color;
const seq = (fn, text) => [1, 2, 3, 4].map(l => fn(text, l)).join('');

// livelli
t('livelli 0-4 (e vecchi valori ignorati/limitati)', () => {
  assert.deepStrictEqual([0, 1, 2, 3, 4, 9, -1, 'x'].map(Rules.levelOf), [0, 1, 2, 3, 4, 4, 0, 0]);
  assert.strictEqual(Rules.LEVEL_NAMES.length, 5);
});

// incrocio profili
t('yogurt naturale: fruttosio verde ma lattosio rosso => rosso', () => {
  const r = A('Ingredienti: latte intero, fermenti lattici vivi.', P(4, 4, 0));
  assert.strictEqual(r.byIntol.fruttosio.color, 'G');
  assert.strictEqual(r.byIntol.lattosio.color, 'R');
  assert.strictEqual(r.overall, 'R');
});
t('lattosio neutrale: i latticini non contano', () => {
  const r = A('Ingredienti: yogurt intero, fermenti lattici', P(4, 0, 0));
  assert.strictEqual(r.overall, 'G');
  assert.ok(!r.byIntol.lattosio);
});
t('nessuna intolleranza attiva', () => { assert.strictEqual(A('Ingredienti: latte', P(0, 0, 0)).overall, 'N'); });

// fruttosio: tabella per livello (leggero, intollerante, molto, allergico)
t('colonna 1 verde sempre: spinaci, riso, olio', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: spinaci, riso, olio extravergine di oliva, sale'), 'GGGG');
});
t('colonna 2 (pomodoro, cipolla): G G Y R', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: pomodoro, cipolla, sale.'), 'GGYR');
  assert.strictEqual(seq(FR, 'Ingredienti: ananas'), 'GGYR');
  assert.strictEqual(seq(FR, 'Ingredienti: melanzane'), 'GGYR');
});
t('colonna 3 (kiwi, banana): Y R R R', () => { assert.strictEqual(seq(FR, 'Ingredienti: kiwi'), 'YRRR'); });
t('colonna 4 (mela): rosso sempre', () => { assert.strictEqual(seq(FR, 'Ingredienti: mela'), 'RRRR'); });
t('voci con sorbitolo della colonna 1: verdi fino a intollerante, giallo molto intollerante, rosso allergico', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: avocado'), 'GGYR');
  assert.strictEqual(seq(FR, 'Ingredienti: albaricoque'), 'GGYR');
  assert.strictEqual(seq(FR, 'Ingredienti: coliflor, champiñones, apio, guisantes, boniato'), 'GGYR');
  assert.ok(/sorbitolo/.test(A('Ingredienti: avocado', P(3, 0, 0)).byIntol.fruttosio.items[0].reason));
  assert.strictEqual(A('Ingredienti: avocado', P(3, 0, 0)).alerts.length, 0); // non e' il sorbitolo come ingrediente
});
t('concentrati: succo di limone e concentrato di pomodoro rossi', () => {
  assert.strictEqual(FR('Ingredienti: succo di limone', 3), 'R');
  assert.strictEqual(FR('Ingredienti: concentrato di pomodoro', 3), 'R');
  assert.strictEqual(FR('Ingredienti: pomodori disidratati', 3), 'R');
  assert.strictEqual(FR('Ingredienti: pomodoro', 3), 'Y');
});
t('ogni forma concentrata ha il motivo', () => {
  const r = A('Ingredienti: succo di mela concentrato', P(0, 0, 0).fruttosio ? P(4, 0, 0) : P(4, 0, 0));
  assert.ok(/concentrata/.test(r.byIntol.fruttosio.items[0].reason));
});
t('zucchero: G Y R R (rosso da molto intollerante)', () => { assert.strictEqual(seq(FR, 'Ingredienti: farina, zucchero'), 'GYRR'); });
t('sciroppo glucosio-fruttosio e miele: rossi sempre', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: sciroppo di glucosio-fruttosio'), 'RRRR');
  assert.strictEqual(seq(FR, 'Ingredienti: farina, miele'), 'RRRR');
});
t('sorbitolo come ingrediente: segnalato; G Y R R', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: acqua, sorbitolo (E420), aroma'), 'GYRR');
  assert.ok(A('Ingredienti: acqua, sorbitolo (E420), aroma', P(1, 0, 0)).alerts.indexOf('sorbitolo') >= 0);
});
t('sciroppo di riso: giallo', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: jarabe de arroz en polvo'), 'YYYY');
  assert.strictEqual(seq(FR, 'Ingredienti: sciroppo di riso'), 'YYYY');
});
t('xilitolo/eritritolo', () => {
  assert.strictEqual(FR('Ingredienti: xilitolo', 4), 'G');
  assert.strictEqual(FR('Ingredienti: xilitolo', 3), 'R');
  assert.strictEqual(FR('Ingredienti: eritritolo', 3), 'Y');
});
t('dolcificanti ammessi verdi', () => { assert.strictEqual(seq(FR, 'Ingredienti: acqua, aspartame (E951), acesulfame K'), 'GGGG'); });
t('spezie morbide', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: cannella'), 'GGGY');
  assert.strictEqual(seq(FR, 'Ingredienti: paprika'), 'GYYY');
  assert.strictEqual(seq(FR, 'Ingredienti: pepe'), 'GGGG');
});
t('habas de soja = soia (verde), habas = fave (colonna 2)', () => {
  assert.strictEqual(seq(FR, 'Ingredientes: agua, habas de soja ** 12 %'), 'GGGG');
  assert.strictEqual(seq(FR, 'Ingredientes: habas'), 'GGYR');
});

// lattosio
t('latte, siero, panna: rosso a tutti i livelli', () => {
  assert.strictEqual(seq(LA, 'Ingredienti: latte intero'), 'RRRR');
  assert.strictEqual(seq(LA, 'Ingredienti: farina, siero di latte in polvere'), 'RRRR');
  assert.strictEqual(seq(LA, 'Ingredientes: nata'), 'RRRR');
});
t('yogurt/kefir e formaggi freschi: Y R R R', () => {
  assert.strictEqual(seq(LA, 'Ingredienti: yogurt'), 'YRRR');
  assert.strictEqual(seq(LA, 'Ingredienti: ricotta'), 'YRRR');
  assert.strictEqual(seq(LA, 'Ingredientes: queso fresco'), 'YRRR');
});
t('burro, formaggi stagionati, caseinati: G G Y R', () => {
  assert.strictEqual(seq(LA, 'Ingredienti: burro'), 'GGYR');
  assert.strictEqual(seq(LA, 'Ingredienti: parmigiano reggiano'), 'GGYR');
  assert.strictEqual(seq(LA, 'Ingredienti: caseinato di sodio'), 'GGYR');
});
t('proteine del siero: Y Y Y R', () => { assert.strictEqual(seq(LA, 'Ingredienti: proteine del siero'), 'YYYR'); });
t('burro di cacao e latte vegetale non sono latticini', () => {
  assert.strictEqual(seq(LA, 'Ingredienti: burro di cacao, zucchero'), 'GGGG');
  assert.strictEqual(seq(LA, 'Ingredienti: latte di mandorla, leche de coco, manteca de cacao, bebida vegetal'), 'GGGG');
});
t('senza lattosio: latticini verdi tranne per l\'allergico', () => {
  const txt = 'Latte senza lattosio. Ingredienti: latte parzialmente scremato, lattasi';
  assert.strictEqual(LA(txt, 3), 'G');
  assert.strictEqual(LA(txt, 4), 'R');
});
t('tracce di latte: G G Y R', () => {
  assert.strictEqual(seq(LA, 'Ingredienti: farina di riso, sale. Può contenere tracce di latte.'), 'GGYR');
  assert.strictEqual(seq(LA, 'Ingredientes: harina de arroz, sal. Puede contener trazas de leche.'), 'GGYR');
});
t('tracce: stesso schema per il glutine', () => {
  assert.strictEqual(seq(GL, 'Ingredientes: harina de arroz, sal. Puede contener trazas de gluten.'), 'GGYR');
});

// glutine
t('frumento rosso, riso e grano saraceno verdi', () => {
  assert.strictEqual(seq(GL, 'Ingredienti: farina di frumento, acqua'), 'RRRR');
  assert.strictEqual(seq(GL, 'Ingredienti: farina di riso, acqua'), 'GGGG');
  assert.strictEqual(seq(GL, 'Ingredienti: grano saraceno'), 'GGGG');
});
t('avena: Y Y R R', () => { assert.strictEqual(seq(GL, 'Ingredienti: fiocchi di avena'), 'YYRR'); });
t('amido generico: G G Y R; amido di mais verde', () => {
  assert.strictEqual(seq(GL, 'Ingredienti: amido, sale'), 'GGYR');
  assert.strictEqual(seq(GL, 'Ingredienti: amido di mais, sale'), 'GGGG');
});
t('pasta di pomodoro non e\' pasta', () => {
  assert.strictEqual(GL('Ingredienti: pasta di pomodoro', 4), 'G');
  assert.strictEqual(GL('Ingredienti: pasta di semola', 4), 'R');
});
t('senza glutine (anche con avena): verde', () => {
  assert.strictEqual(GL('SENZA GLUTINE. Ingredienti: farina di mais, amido di frumento deglutinato', 4), 'G');
  assert.strictEqual(GL('Ingredientes: harina de avena. SIN GLUTEN.', 4), 'G');
});
t('vecchio profilo "celiachia" = allergico', () => {
  assert.strictEqual(A('Ingredienti: fiocchi di avena', { glutine: 0, celiachia: true }).overall, 'R');
});

// prodotti e etichette
t('prodotto reale: biscotto', () => {
  const txt = 'INGREDIENTI: farina di frumento, zucchero, burro (latte), olio di palma, uova, sale, aromi. Può contenere tracce di frutta a guscio. Valori nutrizionali medi per 100 g: energia 1900 kJ';
  const r = A(txt, P(4, 3, 3));
  assert.strictEqual(r.overall, 'R');
  assert.strictEqual(r.byIntol.glutine.color, 'R');
  assert.strictEqual(r.byIntol.fruttosio.color, 'R');
  assert.ok(r.ingredients.length >= 7, 'ingredienti letti: ' + r.ingredients.length);
});
t('prodotto verde per tutti', () => {
  assert.strictEqual(A('Ingredienti: riso, olio extravergine di oliva, sale, prezzemolo', P(4, 4, 4)).overall, 'G');
});
t('testo illeggibile', () => {
  assert.strictEqual(A('  ', P(4, 4, 4)).overall, 'U');
  assert.strictEqual(A('x . . 1 2', P(4, 4, 4)).overall, 'U');
});
t('OCR su piu\' righe con trattino a capo', () => {
  const r = A('Ingredienti: farina di frumento, zuc-\nchero, latte in\npolvere.', P(4, 4, 4));
  assert.ok(r.byIntol.fruttosio.items.some(i => /zucchero/.test(i.ingredient)));
  assert.strictEqual(r.byIntol.lattosio.color, 'R');
});
t('parentesi: ingredienti composti', () => {
  const r = A('Ingredienti: cioccolato (zucchero, burro di cacao, latte intero in polvere)', P(4, 4, 0));
  assert.strictEqual(r.byIntol.lattosio.color, 'R');
  assert.strictEqual(r.byIntol.fruttosio.color, 'R');
});
t('ingrediente non classificato (fruttosio) => giallo', () => {
  const r = A('Ingredienti: acqua, xyzzyfrutta', P(4, 0, 0));
  assert.strictEqual(r.byIntol.fruttosio.color, 'Y');
  assert.deepStrictEqual(r.unclassified, ['xyzzyfrutta']);
});
t('additivi, minerali e vitamine non vanno tra i non classificati', () => {
  const r = A('Ingredienti: acqua, sale, conservante: E202, acidificante: acido citrico, lecitina di soia, emulgentes, estabilizante, yodo, vitamina D, cultivo vegano', P(4, 0, 0));
  assert.strictEqual(r.unclassified.length, 0, JSON.stringify(r.unclassified));
});

// ---------- le tre etichette reali (testo come dovrebbe essere letto) ----------
const SOJA = 'ESPECIALIDAD FERMENTADA A BASE DE SOJA, NATURAL. Ingredientes: agua, habas de soja ** 12 %, espesante: pectina, sal de calcio, yodo, vitamina D, fermentos, vitamina B12. Producto garantizado sin gluten ni lactosa naturalmente. ** Soja no modificada genéticamente. Fecha de caducidad: ver tapa.';
t('etichetta 1 (yogurt di soia): verde a ogni livello, senza ingredienti spuri', () => {
  [P(3, 3, 2), P(4, 4, 4), P(1, 1, 1)].forEach(p => {
    const r = A(SOJA, p);
    assert.strictEqual(r.overall, 'G', JSON.stringify(p));
    assert.strictEqual(r.ingredients.length, 9, r.ingredients.map(i => i.text).join('|'));
  });
});
const CREMA = 'Crema para untar con almendras y avena, vegana. Ingredientes: agua, aceite de coco, proteína de almendra (6 %), harina de avena (3 %), sal, estabilizante (E410), cultivo vegano. PUEDE CONTENER OTROS FRUTOS DE CÁSCARA. SIN GLUTEN.';
t('etichetta 2 (crema di mandorle): verde, avena resta verde perche\' "sin gluten"', () => {
  [P(4, 4, 4), P(3, 3, 3), P(1, 1, 1)].forEach(p => assert.strictEqual(A(CREMA, p).overall, 'G', JSON.stringify(p)));
  assert.ok(A(CREMA, P(0, 0, 4)).notes.some(n => /senza glutine/.test(n)));
});
const NUT = 'Ingredientes: azúcar, manteca de palma, AVELLANAS (13%), garbanzos, cacao desgrasado (7,4%), jarabe de arroz en polvo, emulgentes: lecitinas (SOJA), sal, aromas. Sin gluten. Puede contener LECHE debido a que este producto se fabrica en un establecimiento que utiliza leche. Ingredientes: açúcar, gordura de palma';
t('etichetta 3 (Nutella plant-based): fruttosio rosso (azucar), tracce di latte per livello', () => {
  assert.strictEqual(A(NUT, P(4, 0, 0)).overall, 'R');
  assert.strictEqual(A(NUT, P(3, 0, 0)).overall, 'R');             // azucar rosso da molto intollerante
  assert.strictEqual(A(NUT, P(0, 4, 0)).byIntol.lattosio.color, 'R');
  assert.strictEqual(A(NUT, P(0, 3, 0)).byIntol.lattosio.color, 'Y');
  assert.strictEqual(A(NUT, P(0, 2, 0)).byIntol.lattosio.color, 'G');
  assert.strictEqual(A(NUT, P(0, 0, 4)).byIntol.glutine.color, 'G');
  assert.strictEqual(A(NUT, P(1, 1, 1)).overall, 'Y');             // solo lo sciroppo di riso (giallo)
  assert.strictEqual(A(NUT, P(0, 1, 1)).overall, 'G');
});
t('etichetta 3 con "Puede contener" illeggibile: il latte non diventa un ingrediente', () => {
  const sporco = 'Ingredientes: azúcar, manteca de palma; AVELLANAS (13%), garbanzos, jarabe de arroz, lecitinas (SOJA); sal; aromas; Sin guien: Pue0e cont LEGHE debido aque este producto se fabrica en un establecimiento';
  const r = A(sporco, P(0, 3, 0));
  assert.strictEqual(r.byIntol.lattosio.color, 'Y');
  assert.ok(r.byIntol.lattosio.items.every(i => i.trace), JSON.stringify(r.byIntol.lattosio.items));
});
t('lettura troppo sporca: giallo di dubbio, non un verde finto', () => {
  const r = A('Ingredientes: xr qpw, bnm kjh, tfd 3rt, vcx zzq, mnb 5tg', P(4, 4, 4));
  assert.strictEqual(r.overall, 'D');
});
t('frasi di scadenza non sono ingredienti', () => {
  const r = A('Ingredientes: sal, agua, azúcar. Consumir de preferencia antes de: ver tapa', P(4, 0, 0));
  assert.ok(r.ingredients.every(i => !/consumir/i.test(i.text)));
});
t('errori di lettura piccoli vengono corretti', () => {
  const r = A('Ingredientes: agua, hrina de tr1go, sal', P(0, 0, 4));
  assert.strictEqual(r.byIntol.glutine.color, 'R');
});


// ---------- guanciale: "(origine Italia)" dentro l'elenco non lo chiude ----------
const GUANCIALE = 'Prodotto e confezionato sottovuoto da: Fumagalli Industria Alimentari S.p.A. GUANCIALE STAGIONATO Ingredienti: Guanciale di suino (origine Italia), sale, destrosio, antiossidante: ascorbato di sodio, aromi, conservanti: nitrato di potassio e nitrito di sodio, aglio. Dichiarazione Nutrizionale Valori medi per 100g';
t('guanciale: legge tutti i 9 ingredienti, verde per i livelli bassi', () => {
  [P(1, 1, 1), P(2, 2, 2)].forEach(p => {
    const r = A(GUANCIALE, p);
    assert.strictEqual(r.overall, 'G', JSON.stringify(p));
    assert.strictEqual(r.ingredients.length, 9, r.ingredients.map(i => i.text).join('|'));
    assert.strictEqual(r.unclassified.length, 0, JSON.stringify(r.unclassified));
  });
});
t('destrosio: verde per tutti, giallo per l\'allergico', () => {
  assert.strictEqual(seq(FR, 'Ingredienti: destrosio'), 'GGGY');
  assert.strictEqual(seq(FR, 'Ingredientes: dextrosa'), 'GGGY');
});
t('"origine" fuori dalle parentesi chiude la lista; "(prodotto in ...)" no', () => {
  assert.strictEqual(Rules.sectionize('Ingredienti: farina, zucchero. Origine: Italia. Valori nutrizionali per 100 g').ingredients.trim(), 'farina, zucchero.');
  assert.ok(/sale/.test(Rules.sectionize('Ingredienti: pomodoro (prodotto in Italia), sale. Prodotto in Spagna da XY').ingredients));
});
t('lista troncata a un solo ingrediente: avviso e lettura dubbia', () => {
  const r = A('Ingredienti: Guanciale di suino confezionato, sale, destrosio, aglio, pepe, aromi', P(3, 3, 3));
  assert.ok(r.notes.some(n => /più lunga/.test(n)) && r.doubtful, JSON.stringify(r.notes));
});

// ---------- SPAGNOLO ----------
t('ES: harina de trigo = fruttosio verde (trigo col.1), glutine rosso', () => {
  const r = A('Ingredientes: harina de trigo, agua, sal', P(4, 0, 4));
  assert.strictEqual(r.byIntol.fruttosio.color, 'G');
  assert.strictEqual(r.byIntol.glutine.color, 'R');
  assert.strictEqual(r.unclassified.length, 0, JSON.stringify(r.unclassified));
});
t('ES: jarabe de maiz riconosciuto (giallo, non "non classificato")', () => {
  const r = A('Ingredientes: azúcar, jarabe de maíz, sal', P(4, 0, 0));
  const it = r.byIntol.fruttosio.items.filter(i => /jarabe/.test(i.ingredient))[0];
  assert.ok(it && !it.unclassified && it.color === 'Y', JSON.stringify(it));
});
t('ES: leche, mantequilla, queso', () => {
  assert.strictEqual(seq(LA, 'Ingredientes: leche desnatada en polvo'), 'RRRR');
  assert.strictEqual(seq(LA, 'Ingredientes: mantequilla'), 'GGYR');
  assert.strictEqual(seq(LA, 'Ingredientes: queso curado'), 'GGYR');
});
t('ES: etiqueta completa', () => {
  const txt = 'INGREDIENTES: Harina de trigo, azúcar, aceite de girasol, huevo, jarabe de glucosa-fructosa, sal, levadura, aroma. Puede contener trazas de frutos secos y leche. Información nutricional por 100 g: energía 1800 kJ';
  const r = A(txt, P(4, 3, 3));
  assert.strictEqual(r.overall, 'R');
  assert.ok(r.byIntol.fruttosio.items.some(i => /glucosa/.test(i.ingredient) && i.color === 'R'));
  assert.ok(r.ingredients.length >= 8, 'ingredienti: ' + r.ingredients.length);
  assert.strictEqual(r.byIntol.lattosio.color, 'Y');
});
t('ES: sorbitol y edulcorantes', () => {
  const r = A('Ingredientes: agua, edulcorantes (sorbitol, aspartamo, acesulfamo K)', P(3, 0, 0));
  assert.ok(r.alerts.indexOf('sorbitolo') >= 0);
  assert.strictEqual(r.byIntol.fruttosio.color, 'R');
});
t('PT: etichette bilingui', () => {
  const r = A('Ingredientes: água, sementes de soja ** 12%, espessante: pectina, sal de cálcio, iodo, vitamina D, fermentos, vitamina B12.', P(3, 3, 3));
  assert.strictEqual(r.overall, 'G');
});
t('header "Ingredientes" (anche OCR con 1) e slogan "ingredientes de origen vegetal"', () => {
  assert.strictEqual(Rules.sectionize('Ingredientes: sal, agua').header, true);
  assert.strictEqual(Rules.sectionize('lngredientes: sal, agua').header, true);
  assert.strictEqual(Rules.sectionize('INGREDIENTS: salt').header, true);
  const s = Rules.sectionize('La experiencia, ahora con ingredientes de origen vegetal. Ingredientes: azúcar, sal.');
  assert.ok(/^azucar|^azúcar/.test(s.ingredients), s.ingredients);
});

console.log('\n' + pass + ' ok, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
t('fruttosio: gluten, tiamina, vainilla, dicitura bio non sono "non classificati"', () => {
  const r = Rules.analyze('Ingredientes: harina de trigo, gluten, extracto natural de vainilla, tiamina, Procedente de agricultura ecológica', { fruttosio: 3, lattosio: 0, glutine: 0 });
  assert.ok(!r.byIntol.fruttosio.items.some(i => i.unclassified), JSON.stringify(r.byIntol.fruttosio.items));
});
