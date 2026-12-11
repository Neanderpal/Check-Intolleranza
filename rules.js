/*
 * Check Intolleranza - motore di regole
 * Legge il testo di un'etichetta, separa gli ingredienti e assegna un colore
 * (G verde, Y giallo, R rosso) per fruttosio, lattosio e glutine,
 * secondo il livello scelto dall'utente (off / mild / strict).
 *
 * NON e' una consulenza medica: le liste vanno validate con un medico o un dietista.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RANK = { G: 0, Y: 1, R: 2 };
  function worst(a, b) { return RANK[a] >= RANK[b] ? a : b; }

  /* ---------- normalizzazione ---------- */
  function fold(s) { // minuscolo, senza accenti, stessa lunghezza dell'originale (NFC)
    return String(s).normalize('NFC').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’‘`´]/g, "'");
  }
  function norm(s) { return fold(s).replace(/\s+/g, ' ').trim(); }

  /* ---------- livelli dai termometri ---------- */
  function levelOf(v) {
    v = Number(v);
    if (!(v >= 25)) return 'off';   // sotto il 25% si ignora
    if (v <= 50) return 'mild';     // 25-50% regole blande
    return 'strict';                // sopra il 50% regole strette
  }

  /* ---------- definizione regole ---------- */
  function R(id, intol, re, strict, mild, why, opts) {
    var r = { id: id, intol: intol, re: re, strict: strict, mild: mild, why: why };
    if (opts) for (var k in opts) r[k] = opts[k];
    return r;
  }

  var COL_TXT = {
    1: 'contenuto di fruttosio molto basso (meno di 1 g per 100 g)',
    2: 'contenuto di fruttosio basso (1-3 g per 100 g)',
    3: 'contenuto di fruttosio medio (3-5 g per 100 g)',
    4: 'contenuto di fruttosio alto (oltre 5 g per 100 g)'
  };
  var NAMES = {
    frutta: 'Frutta', verdura: 'Verdura', legumi: 'Legumi', guscio: 'Frutta a guscio',
    cereali: 'Cereali e tuberi', latticini: 'Latticini', proteine: 'Proteine animali',
    altro: 'Condimenti', spezie: 'Spezie', dolc: 'Dolcificante'
  };
  // tabella "alimenti ricchi in fruttosio": colonna 1 verde; stretto: tutto il resto rosso;
  // blando: colonna 2 gialla, colonne 3-4 rosse
  function tab(cat, col, re, opts) {
    var strict = col === 1 ? 'G' : 'R';
    var mild = col === 1 ? 'G' : (col === 2 ? 'Y' : 'R');
    return R('fr-' + cat + '-' + col + '-' + re.slice(0, 14), 'fruttosio', re, strict, mild,
      NAMES[cat] + ': ' + COL_TXT[col],
      Object.assign({ produce: cat === 'frutta' || cat === 'verdura' || cat === 'legumi' }, opts || {}));
  }
  // spezie: profilo morbido (un livello piu' verde della tabella)
  function spice(col, re) {
    var strict = col === 2 ? 'Y' : 'Y';
    var mild = col === 2 ? 'G' : 'Y';
    return R('fr-spezie-' + col + '-' + re.slice(0, 14), 'fruttosio', re, strict, mild,
      'Spezie: ' + COL_TXT[col] + ' (valutazione morbida per le spezie)', {});
  }

  var FRUCT = [
    /* ----- FRUTTA ----- */
    tab('frutta', 1, 'avocado'),
    tab('frutta', 1, 'albicocc(?:a|he)'),
    tab('frutta', 1, 'mirtill[oi]'),
    tab('frutta', 1, 'cocco'),
    tab('frutta', 1, 'limon[ei]|lime'),
    tab('frutta', 2, 'prugn[ae]|susin[ae]'),
    tab('frutta', 2, 'fragol[ae]'),
    tab('frutta', 2, 'mandarin[oi]|clementin[ae]'),
    tab('frutta', 2, 'pesc(?:a|he)'),
    tab('frutta', 2, 'aranc(?:ia|e)'),
    tab('frutta', 2, 'nettarin[ae]'),
    tab('frutta', 2, 'ananas'),
    tab('frutta', 2, 'pompelm[oi]|pomelo'),
    tab('frutta', 2, 'angur(?:ia|ie)|cocomer[oi]'),
    tab('frutta', 2, 'melon[ei]'),
    tab('frutta', 3, 'ribes|uva spina|uvaspina'),
    tab('frutta', 3, 'lampon[ei]'),
    tab('frutta', 3, 'papaya'),
    tab('frutta', 3, 'mango|manghi'),
    tab('frutta', 3, 'mor[ae]|gels[oi]'),
    tab('frutta', 3, 'banan[ae]'),
    tab('frutta', 3, 'kiwi'),
    tab('frutta', 4, 'cherimoya|anona'),
    tab('frutta', 4, 'cachi|kaki|diospir[oi]'),
    tab('frutta', 4, 'melagran[ae]'),
    tab('frutta', 4, 'ciliegi(?:a|e)|amarena|amarene'),
    tab('frutta', 4, 'mel[ae]'),
    tab('frutta', 4, 'cotogn[ae]'),
    tab('frutta', 4, 'per[ae]'),
    tab('frutta', 4, 'dattero|datteri'),
    tab('frutta', 4, 'uva|uvett[ae]|uva passa|uva sultanina|sultanin[ae]'),
    tab('frutta', 4, 'albicocc(?:a|he) (?:second?[ae]|secch[ei]|essiccat[ae])'),
    tab('frutta', 4, '(?:ananas|pesc(?:a|he)|frutta|albicocc(?:a|he)) (?:in )?(?:sciroppat[ae]|sciroppo|almibar)'),
    tab('frutta', 4, 'litchi|lychee'),
    // frutta non specificata: non e' in tabella -> giallo
    R('fr-frutta-generica', 'fruttosio', 'frutta|frutti|frutti di bosco|agrumi', 'Y', 'Y',
      'Frutta non specificata: non posso classificarla nella tabella', { produce: true }),

    /* ----- VERDURA ----- */
    tab('verdura', 1, 'bietol[ae]|acelg[ae]'),
    tab('verdura', 1, 'sedano'),
    tab('verdura', 1, 'carciof[io]'),
    tab('verdura', 1, 'agli?o|agli'),
    tab('verdura', 1, 'broccol[io]'),
    tab('verdura', 1, 'cavolini di bruxelles|cavolo di bruxelles'),
    tab('verdura', 1, 'cavolfior[ei]'),
    tab('verdura', 1, 'cavolo cinese|pak ?choi|pak ?choy'),
    tab('verdura', 1, 'champignon|funghi champignon'),
    tab('verdura', 1, 'asparag[io]'),
    tab('verdura', 1, 'indivia(?: belga)?|endivia'),
    tab('verdura', 1, 'scarola'),
    tab('verdura', 1, 'spinac[ie]'),
    tab('verdura', 1, 'finocch[io]'),
    tab('verdura', 1, 'fagiolini|fagiolino'),
    tab('verdura', 1, 'lattuga|insalata'),
    tab('verdura', 1, 'mais(?: cotto| dolce)?|granturco'),
    tab('verdura', 1, 'rucola|ruchetta'),
    tab('verdura', 2, 'zucca'),
    tab('verdura', 2, 'zucchin[ae]|zucchin[ie]'),
    tab('verdura', 2, 'cipoll[ae]'),
    tab('verdura', 2, 'cipollin[io]|cipollott[oi]'),
    tab('verdura', 2, 'cetriol[oi]'),
    tab('verdura', 2, 'porr[oi]'),
    tab('verdura', 2, 'barbabietol[ae]'),
    tab('verdura', 2, 'peperon[ei]'),
    tab('verdura', 2, 'melanzan[ae]'),
    tab('verdura', 2, 'pomodor[oi]|pomodorin[oi]|datterin[oi]|ciliegin[oi]'),
    tab('verdura', 2, 'carot[ae]'),
    tab('verdura', 4, 'cetriolini(?: sott\\w+)?|sottaceti'),
    // pasta di pomodoro = concentrato: sempre rosso
    R('fr-pasta-pomodoro', 'fruttosio', 'pasta di pomodoro|doppio concentrato(?: di pomodoro)?|triplo concentrato(?: di pomodoro)?',
      'R', 'R', 'Verdura: pomodoro in forma concentrata', {}),
    // patata e simili rientrano tra i cereali/tuberi (colonna 1)

    /* ----- LEGUMI ----- */
    tab('legumi', 1, 'arachid[ei]|noccioline americane'),
    tab('legumi', 1, 'fagiol[io]'),
    tab('legumi', 1, 'lenticchi[ae]'),
    tab('legumi', 1, 'cec[ei]'),
    tab('legumi', 1, 'pisell[io]'),
    tab('legumi', 1, 'soia(?: texturizzat[ae])?|proteine di soia|farina di soia'),
    tab('legumi', 1, 'tofu'),
    tab('legumi', 1, 'tempeh'),
    tab('legumi', 2, 'fagioli bianchi|fagioli cannellini|cannellini'),
    tab('legumi', 2, 'fav[ae]'),
    tab('legumi', 3, 'fagioli (?:in|con) (?:salsa|scatola)|legumi in scatola con salsa|fagioli in scatola con salsa'),
    tab('legumi', 4, 'miso'),

    /* ----- FRUTTA A GUSCIO (tutta in colonna 1) ----- */
    tab('guscio', 1, 'noc[ei]|mandorl[ae]|nocciol[ae]|pistacch[io]|anacard[io]|pinoli|castagn[ae]|frutta secca|frutta a guscio|noci pecan|noci macadamia|noci brasiliane'),

    /* ----- CEREALI E TUBERI (tutti in colonna 1) ----- */
    tab('cereali', 1, 'patat[ae]|fecola(?: di patate)?|batata|patate dolci|patata dolce'),
    tab('cereali', 1, 'manioca|yuca|tapioca'),
    tab('cereali', 1, 'frumento|grano|semola|semolino|farro|spelta|kamut|segale|avena|couscous|cuscus|bulgur'),
    tab('cereali', 1, 'riso|farina di riso|quinoa|miglio|orzo|malto d\'orzo|grano saraceno'),
    tab('cereali', 1, 'pane|pangrattato|pane grattugiato|farina|amido|pasta|crusca|polenta|fiocchi di (?:mais|avena|riso)|cereali', { mask: ['pasta di (?:pomodoro|olive|acciughe|mandorl[ae]|nocciol[ae]|peperoncino|zucchero|sesamo|datteri)'] }),

    /* ----- LATTICINI (colonna 1, senza zuccheri aggiunti) ----- */
    tab('latticini', 1, 'latte|formagg\\w+|yogurt|yoghurt|burro|panna|ricotta|mozzarella|mascarpone|parmigiano|grana|pecorino|kefir|siero(?: di latte)?|caseina|caseinat\\w+|proteine del latte|lattosio|stracchino|crescenza|robiola|provolone|emmental\\w*|gorgonzola|fontina|asiago|latticini'),

    /* ----- PROTEINE ----- */
    tab('proteine', 1, 'uov[oa]|albume|tuorlo|pesce|tonno|salmone|merluzzo|acciughe?|alici|sgombro|carne|manzo|bovin[oi]|suin[oi]|maiale|pollo|tacchino|agnello|prosciutto|vitello'),

    /* ----- ALTRO (colonna 1) ----- */
    tab('altro', 1, 'olio(?: \\w+){0,3}|olii|oli vegetali|grass[oi] vegetal[ei]|grasso vegetale|strutto|margarina'),
    tab('altro', 1, 'prezzemolo|pepe(?: nero| bianco)?|curcuma|curry|basilico|senape|semi di senape|salsa di soia'),
    R('fr-aceto', 'fruttosio', 'aceto(?: di (?:vino|mele|alcool|riso))?|aceto (?:bianco|rosso)', 'G', 'G',
      'Aceto non balsamico: non in tabella, considerato neutro', {}),
    R('fr-aceto-balsamico', 'fruttosio', 'aceto balsamico(?: di modena)?|glassa balsamica|crema balsamica', 'R', 'R',
      'Condimenti: ' + COL_TXT[4], {}),

    /* ----- SPEZIE: profilo morbido ----- */
    spice(2, 'cannella|chiodi? di garofano|zenzero|cipolla in polvere|origano'),
    spice(3, 'peperoncino(?: in polvere| macinato)?|chili(?: in polvere)?|paprika|paprica'),

    /* ----- DOLCIFICANTI E ZUCCHERI ----- */
    R('fr-fruttosio', 'fruttosio', 'fruttosio|sciroppo di fruttosio|fruttosio cristallino', 'R', 'R', 'Dolcificante: contiene fruttosio', {}),
    R('fr-hfcs', 'fruttosio', 'sciroppo di glucosio[ -]?fruttosio|glucosio[ -]?fruttosio|glucosio e fruttosio|fruttosio[ -]?glucosio|sciroppo di mais ad alto (?:contenuto di )?fruttosio|isoglucosio|hfcs|sciroppo di fruttosio e glucosio', 'R', 'R', 'Dolcificante: sciroppo ricco di fruttosio', {}),
    R('fr-agave', 'fruttosio', 'sciroppo d.agave|sciroppo di agave|agave', 'R', 'R', 'Dolcificante: ricco di fruttosio (agave)', {}),
    R('fr-miele', 'fruttosio', 'miele', 'R', 'R', 'Dolcificante: ' + COL_TXT[4] + ' (miele)', {}),
    R('fr-melassa', 'fruttosio', 'melassa|melasso', 'R', 'R', 'Dolcificante: ' + COL_TXT[4] + ' (melassa)', {}),
    R('fr-marmellata', 'fruttosio', 'marmellat[ae]|confettur[ae]|composta di frutta', 'R', 'R', 'Prodotto zuccherato di frutta: ' + COL_TXT[4], {}),
    R('fr-invertito', 'fruttosio', 'zucchero invertito|sciroppo invertito|sciroppo di zucchero invertito|sciroppo di zucchero', 'R', 'R', 'Dolcificante: zucchero invertito, contiene fruttosio libero', {}),
    R('fr-inulina', 'fruttosio', 'inulina|oligofruttosio|fruttoligosaccaridi|fruttooligosaccaridi|fos|fibra di cicoria', 'R', 'R', 'Fibra/dolcificante: fruttani (fruttosio legato)', {}),
    R('fr-sucromalt', 'fruttosio', 'sucromalt|tagatosio|tagatose', 'R', 'R', 'Dolcificante controindicato nel fruttosio', {}),
    R('fr-cocco-zucchero', 'fruttosio', 'zucchero di cocco', 'R', 'R', 'Dolcificante: zucchero di cocco (saccarosio)', {}),
    R('fr-sorbitolo', 'fruttosio', 'sorbitolo|sciroppo di sorbitolo|e ?420(?:\\(?[ivx]+\\)?)?', 'R', 'R',
      'Contiene sorbitolo (E420): poliolo che il fruttosio rende problematico', { alert: 'sorbitolo' }),
    R('fr-mannitolo', 'fruttosio', 'mannitolo|e ?421', 'R', 'R', 'Poliolo (mannitolo, E421)', {}),
    R('fr-isomalto', 'fruttosio', 'isomalto|isomaltitolo|e ?953', 'R', 'R', 'Poliolo (isomalto, E953)', {}),
    R('fr-maltitolo', 'fruttosio', 'maltitolo|sciroppo di maltitolo|e ?965', 'R', 'R', 'Poliolo (maltitolo, E965)', {}),
    R('fr-lattitolo', 'fruttosio', 'lattitolo|lactitolo|e ?966', 'R', 'R', 'Poliolo (lattitolo, E966)', {}),
    R('fr-xilitolo', 'fruttosio', 'xilitolo|e ?967', 'G', 'R', 'Poliolo (xilitolo): ammesso nell\'IHF, problematico nel malassorbimento', {}),
    R('fr-eritritolo', 'fruttosio', 'eritritolo|e ?968', 'G', 'Y', 'Poliolo (eritritolo): ammesso nell\'IHF, da valutare nel malassorbimento', {}),
    R('fr-zucchero', 'fruttosio', 'zucchero|saccarosio|zucchero di canna|zucchero semolato|zucchero a velo|zucchero grezzo|zucchero integrale|muscovado|zucchero di barbabietola', 'R', 'Y', 'Zucchero (saccarosio): contiene fruttosio', {}),
    R('fr-acero', 'fruttosio', 'sciroppo d.acero|sciroppo di acero', 'R', 'Y', 'Dolcificante: sciroppo d\'acero (saccarosio)', {}),
    R('fr-sciroppo-glu', 'fruttosio', 'sciroppo di glucosio(?: di mais)?|sciroppo di mais|sciroppo di glucosio e sciroppo', 'Y', 'Y', 'Sciroppo di glucosio: può contenere fruttosio o saccarosio in piccola quantità', {}),
    R('fr-zuccheri', 'fruttosio', 'zuccheri', 'Y', 'G', 'Zuccheri non specificati', {}),
    R('fr-sucralosio', 'fruttosio', 'sucralosio|e ?955', 'Y', 'G', 'Sucralosio: può contenere tracce di fruttosio o saccarosio', {}),
    R('fr-glucosio', 'fruttosio', 'glucosio|destrosio|destrinomaltosio|maltodestrin\\w+|zucchero di mais', 'G', 'G', 'Glucosio: ammesso', {}),
    R('fr-permessi', 'fruttosio', 'acesulfame\\w*|e ?950|aspartame|e ?951|ciclamat\\w+|e ?952|saccarin\\w+|e ?954|alitame|e ?956|taumatina|e ?957|neoesperidina\\w*|e ?959|glicosidi steviolici|stevia|e ?960', 'G', 'G', 'Dolcificante ammesso', {}),
    R('fr-dolcificanti', 'fruttosio', 'dolcificant[ei]', 'Y', 'G', 'Dolcificante non specificato', {}),
    R('fr-aromi', 'fruttosio', 'aromi|aroma|aromi naturali|aroma naturale|aromatizzant[ei]', 'Y', 'G', 'Aromi non specificati (possono contenere zuccheri)', {})
  ];

  /* ---------- LATTOSIO ---------- */
  var LATTE_VEG = 'latte di (?:cocco|mandorl[ae]|soia|riso|avena|nocciol[ae]|canapa|farro|anacardi|pistacchi)|latte vegetale|bevanda (?:di|a base di) \\w+';
  var BURRO_VEG = 'burro di (?:cacao|karite|arachidi|mandorl[ae]|cocco|soia|nocciol[ae]|anacardi|shea)|burro vegetale';
  var LACT = [
    R('lat-lattosio', 'lattosio', 'lattosio', 'R', 'R', 'Contiene lattosio', {}),
    R('lat-latte', 'lattosio', 'latte(?: (?:intero|scremato|parzialmente scremato|magro|fresco|in polvere|scremato in polvere|intero in polvere|condensato|concentrato|evaporato|vaccino|di capra|di pecora|di bufala|uht))*|cioccolato al latte',
      'R', 'R', 'Contiene latte', { mask: [LATTE_VEG] }),
    R('lat-siero', 'lattosio', 'siero(?: di latte)?(?: in polvere)?|latticello|lattosiero', 'R', 'R', 'Contiene siero di latte (ricco di lattosio)', {}),
    R('lat-panna', 'lattosio', 'panna|crema di latte|panna da montare|panna fresca', 'R', 'R', 'Contiene panna', {}),
    R('lat-bianco', 'lattosio', 'cioccolato bianco', 'R', 'Y', 'Cioccolato bianco: contiene latte', {}),
    R('lat-yogurt', 'lattosio', 'yogurt|yoghurt|kefir', 'R', 'Y', 'Contiene yogurt/kefir', {}),
    R('lat-freschi', 'lattosio', 'ricotta|mascarpone|mozzarella|stracchino|crescenza|robiola|quark|formaggio fresco|formaggi freschi|formaggio spalmabile|formaggio cremoso|fiocchi di latte|cottage|philadelphia|primo sale|feta|burrata|caprino|squacquerone|panna acida|crema di formaggio|formaggio fuso|formaggini',
      'R', 'Y', 'Contiene formaggio fresco', {}),
    R('lat-whey', 'lattosio', 'proteine del siero(?: di latte)?|whey|proteine di siero', 'Y', 'Y', 'Proteine del siero: possono contenere lattosio', {}),
    R('lat-proteine', 'lattosio', 'proteine del latte|lattoproteine|caseinat\\w+|caseina|lattoalbumina|lattoglobulina|proteine lattiche', 'Y', 'G', 'Proteine del latte (poco lattosio)', {}),
    R('lat-stagionati', 'lattosio', 'parmigiano(?: reggiano)?|grana(?: padano)?|pecorino|emmental\\w*|gouda|asiago|provolone|fontina|gorgonzola|cheddar|groviera|montasio|taleggio|edam|comte|formaggio stagionato|formaggi stagionati|formaggio grattugiato',
      'Y', 'G', 'Formaggio stagionato (poco lattosio)', {}),
    R('lat-formaggio', 'lattosio', 'formaggio|formaggi|latticini|derivati del latte|prodotti lattiero[ -]caseari', 'Y', 'Y', 'Formaggio/latticino non specificato', {}),
    R('lat-burro', 'lattosio', 'burro(?: chiarificato| concentrato| anidro)?|ghee|grasso del latte|materia grassa del latte|grasso butirrico',
      'Y', 'G', 'Burro (pochissimo lattosio)', { mask: [BURRO_VEG] })
  ];
  var LACT_TRACE = R('lat-tracce', 'lattosio', 'latte|lattosio|latticini|derivati del latte', 'Y', 'G', 'Possibili tracce di latte', {});

  /* ---------- GLUTINE ---------- */
  var FARINA_NO = 'farina di (?:riso|mais|ceci|mandorl[ae]|castagn[ae]|patat[ae]|grano saraceno|quinoa|tapioca|manioca|soia|lupini|miglio|sorgo|amaranto|cocco|nocciol[ae]|carrube|teff|lenticchie|piselli|fave)';
  var GLU = [
    R('glu-grano', 'glutine', 'frumento|grano tenero|grano duro|grano|farina di (?:frumento|grano)(?: tenero| duro| integrale)?|semola(?: di grano duro)?|semolino|germe di grano|crusca|fibra di frumento|glutine di frumento|proteine del frumento|farina integrale',
      'R', 'R', 'Contiene frumento', { mask: ['grano saraceno', 'semola di (?:mais|riso)', FARINA_NO] }),
    R('glu-cereali', 'glutine', 'farro|spelta|kamut|khorasan|orzo|segale|triticale|glutine|seitan|couscous|cuscus|bulgur|malto d.orzo|estratto di malto d.orzo',
      'R', 'R', 'Contiene cereali con glutine', {}),
    R('glu-pane', 'glutine', 'pane|pangrattato|pane grattugiato|pasta|biscott[oi]|cracker|grissini|fette biscottate|panko',
      'R', 'R', 'Contiene prodotti da forno/pasta (con glutine)',
      { mask: ['pasta di (?:pomodoro|olive|acciughe|mandorl[ae]|nocciol[ae]|peperoncino|zucchero|sesamo|datteri|arachidi|pistacchi)', 'pasta d.(?:acciughe|olive)', 'pane di zucchero'] }),
    R('glu-amido-fr', 'glutine', 'amido di (?:frumento|grano)|fecola di grano', 'R', 'Y', 'Amido di frumento (può contenere glutine)', {}),
    R('glu-avena', 'glutine', 'avena|fiocchi di avena|farina di avena|crusca di avena', 'R', 'Y', 'Avena (contaminazione con glutine)', {}),
    R('glu-malto', 'glutine', 'malto|estratto di malto|malto di frumento|sciroppo di malto', 'Y', 'Y', 'Malto non specificato', {}),
    R('glu-amido', 'glutine', 'amido|amido modificato|amido alimentare modificato|fecola', 'Y', 'G', 'Amido non specificato', { mask: ['(?:amido|fecola) di (?:mais|patat[ae]|riso|tapioca|manioca|piselli)'] }),
    R('glu-farina', 'glutine', 'farina|farine', 'Y', 'Y', 'Farina non specificata', { mask: [FARINA_NO] }),
    R('glu-cereali-gen', 'glutine', 'cereali|cereali glutinosi|cereali contenenti glutine', 'Y', 'Y', 'Cereali non specificati', {}),
    R('glu-idrolizzate', 'glutine', 'proteine vegetali idrolizzate|proteine idrolizzate|proteine vegetali', 'Y', 'G', 'Proteine vegetali (possono derivare da frumento)', {}),
    R('glu-soia', 'glutine', 'salsa di soia|shoyu', 'Y', 'G', 'Salsa di soia: spesso contiene frumento', {}),
    R('glu-aromi', 'glutine', 'aromi|aroma|aromi naturali|aroma naturale', 'Y', 'G', 'Aromi non specificati', {})
  ];
  var GLU_TRACE = R('glu-tracce', 'glutine', 'glutine|cereali|frumento|grano|orzo|segale|avena|farro|kamut|spelta', 'Y', 'G', 'Possibili tracce di glutine', {});

  var RULES = { fruttosio: FRUCT, lattosio: LACT, glutine: GLU };
  var TRACE_RULES = { lattosio: LACT_TRACE, glutine: GLU_TRACE };
  var INTOLS = ['fruttosio', 'lattosio', 'glutine'];

  /* ---------- compilazione ---------- */
  function compile(rule) {
    if (rule._rx) return;
    rule._rx = new RegExp('(^|[^a-z0-9])(' + rule.re + ')(?![a-z0-9])', 'g');
    rule._mask = (rule.mask || []).map(function (m) { return new RegExp(m, 'g'); });
  }
  Object.keys(RULES).forEach(function (k) { RULES[k].forEach(compile); });
  Object.keys(TRACE_RULES).forEach(function (k) { compile(TRACE_RULES[k]); });

  function blank(s, rx) { return s.replace(rx, function (m) { return new Array(m.length + 1).join(' '); }); }

  function matchRule(rule, s) {
    var t = s;
    for (var i = 0; i < rule._mask.length; i++) { rule._mask[i].lastIndex = 0; t = blank(t, rule._mask[i]); }
    var out = [], m;
    rule._rx.lastIndex = 0;
    while ((m = rule._rx.exec(t)) !== null) {
      var start = m.index + m[1].length;
      var text = m[2];
      if (!text.length) { rule._rx.lastIndex++; continue; }
      out.push({ rule: rule, start: start, end: start + text.length, text: text });
      rule._rx.lastIndex = m.index + m[0].length;
    }
    return out;
  }

  // trova tutte le corrispondenze di un gruppo di regole; scarta quelle contenute in una piu' lunga
  function findMatches(rules, s) {
    var all = [];
    rules.forEach(function (r) { all = all.concat(matchRule(r, s)); });
    return all.filter(function (a) {
      return !all.some(function (b) {
        return b !== a && b.start <= a.start && b.end >= a.end && (b.end - b.start) > (a.end - a.start);
      });
    });
  }

  /* ---------- forme concentrate / trasformate ---------- */
  var MOD = /(^|[^a-z0-9])(concentrat\w*|succo|succhi|essiccat\w*|disidratat\w*|liofilizzat\w*|sciroppat\w*|in polvere|secch[ie]|secco|seccat\w*|candit\w*|marmellat\w*|confettur\w*)(?![a-z0-9])/;

  /* ---------- ingredienti neutri (non servono nella tabella del fruttosio) ---------- */
  var NEUTRAL = new RegExp('^(?:acqua|sale|sale marino|sale iodato|lievit\\w+|agenti lievitanti|bicarbonato\\w*|carbonat\\w+|acid[oi] \\w+|acidificant\\w*|conservant\\w*|antiossidant\\w*|colorant\\w*|coloranti?|stabilizzant\\w*|emulsionant\\w*|addensant\\w*|gelificant\\w*|regolator\\w*|correttor\\w*|esaltator\\w*|antiagglomerant\\w*|lecitin\\w*|e ?\\d{3}[a-z]?|vitamin\\w*|minerali|enzim\\w*|fermenti\\w*|sali \\w+|cloruro \\w+|citrat\\w+|lattato \\w+|pectina|gomma \\w+|agar|carragenina|farina di carrube|gelatina|colla di pesce|agente \\w+|e|ed|con|da|di|il|la|lo|le|dei|del|della|delle|in|per|su|totale|ingredient\\w*|contiene|cioccolato|cacao|burro di cacao|massa di cacao|vaniglia|vanillina|spezie|erbe aromatiche|noce moscata|alloro|rosmarino|salvia|timo|maggiorana|menta|sesamo|semi di \\w+|semi|olive|capperi|alghe)(?: .*)?$');

  /* ---------- estrazione del testo ---------- */
  var STOP = /(valori nutrizional\w*|dichiarazione nutrizionale|informazioni nutrizional\w*|valori medi|per 100 ?g|energia\b|da consumars\w*|da consumare|consumare (?:preferibilmente )?entro|conservar\w*|modalita di conservazione|prodotto (?:in|da|per)\b|confezionato|lotto\b|scadenza|tmc\b|peso netto|puo contenere|potrebbe contenere|tracce|stabilimento|istruzioni|preparazione|origine\b|allergeni|contiene:)/;
  var TRACE_MARK = /(puo contenere|potrebbe contenere|puo contenere tracce|tracce di|stabilimento che (?:utilizza|lavora|trasforma)|prodotto in (?:uno )?stabilimento)/;

  function sectionize(text) {
    var t = String(text || '').normalize('NFC').replace(/\r/g, '\n')
      .replace(/-\s*\n\s*/g, '').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ');
    var tl = fold(t);
    var h = /[il1]ngred[il1]ent[il1]\s*[:;.\-]?\s*/.exec(tl);
    var start = 0, header = false;
    if (h) { start = h.index + h[0].length; header = true; }
    var rest = tl.slice(start);
    var s = STOP.exec(rest);
    var end = s ? start + s.index : t.length;
    var tm = TRACE_MARK.exec(tl);
    var traces = '';
    if (tm) {
      var after = tl.slice(tm.index, tm.index + 220);
      var dot = after.search(/\.(?!\d)/);
      traces = (dot > 10 ? after.slice(0, dot) : after);
    }
    return { ingredients: t.slice(start, end), traces: traces, header: header, full: tl };
  }

  /* ---------- tokenizzazione degli ingredienti ---------- */
  function cleanToken(tk) {
    return tk.replace(/\d+(?:[.,]\d+)?\s*%/g, ' ').replace(/[*†]/g, ' ')
      .replace(/\b(?:da agricoltura biologica|biologic[oa]|bio)\b/gi, ' ')
      .replace(/^\W+|\W+$/g, '').replace(/\s+/g, ' ').trim();
  }
  function tokenize(seg) {
    var out = [], buf = '', depth = 0, pos = 1, parentPos = [];
    function push(p) {
      var c = cleanToken(buf); buf = '';
      var letters = (c.match(/[a-zA-ZÀ-ſ]/g) || []).length;
      if (letters >= 3 && letters / Math.max(c.length, 1) > 0.5) out.push({ text: c, pos: p });
    }
    for (var i = 0; i < seg.length; i++) {
      var ch = seg[i];
      if (ch === '(' || ch === '[') { push(depth ? parentPos[depth - 1] : pos); parentPos[depth] = depth ? parentPos[depth - 1] : pos; depth++; }
      else if (ch === ')' || ch === ']') { push(parentPos[Math.max(depth - 1, 0)] || pos); depth = Math.max(0, depth - 1); }
      else if (ch === ',' || ch === ';' || ch === '•' || ch === '|' || (ch === '.' && !/\d/.test(seg[i + 1] || '') && !/\d/.test(seg[i - 1] || '')) || ch === ':') {
        if (depth) push(parentPos[depth - 1]); else { push(pos); pos++; }
      } else buf += ch;
    }
    push(depth ? parentPos[depth - 1] : pos);
    // il token "ingredienti" o simili non conta
    return out.filter(function (t) { return !/^(?:ingredienti|contiene|di cui)$/i.test(t.text); });
  }

  /* ---------- analisi ---------- */
  var LAC_FREE = /senza lattosio|delattosat\w*|lactose[ -]?free|privo di lattosio|0 ?% di lattosio|a ridotto contenuto di lattosio|ad alta digeribilita/;
  var GLU_FREE = /senza glutine|gluten[ -]?free|privo di glutine|naturalmente privo di glutine|spiga barrata/;

  function analyze(text, profile) {
    profile = profile || {};
    var levels = {
      fruttosio: levelOf(profile.fruttosio),
      lattosio: levelOf(profile.lattosio),
      glutine: profile.celiachia ? 'strict' : levelOf(profile.glutine)
    };
    var active = INTOLS.filter(function (i) { return levels[i] !== 'off'; });
    var sec = sectionize(text);
    var tokens = tokenize(sec.ingredients);
    var notes = [], alerts = [];
    var lacFree = LAC_FREE.test(sec.full), gluFree = GLU_FREE.test(sec.full);

    var result = { levels: levels, active: active, notes: notes, alerts: alerts, ingredients: [], byIntol: {}, unclassified: [], traces: [], overall: 'N', textUsed: sec.ingredients };
    active.forEach(function (i) { result.byIntol[i] = { level: levels[i], color: 'G', items: [] }; });

    if (!tokens.length) { result.overall = 'U'; notes.push('Non sono riuscito a leggere una lista di ingredienti.'); return result; }
    if (!sec.header) notes.push('Non ho trovato la parola "Ingredienti": ho analizzato tutto il testo letto.');
    if (lacFree && active.indexOf('lattosio') >= 0) notes.push('L\'etichetta dichiara "senza lattosio": i latticini sono considerati verdi. Controlla la dicitura sulla confezione.');
    if (gluFree && active.indexOf('glutine') >= 0) notes.push('L\'etichetta dichiara "senza glutine": gli ingredienti con glutine sono considerati verdi. Controlla il simbolo della spiga barrata.');

    tokens.forEach(function (tk) {
      var s = norm(tk.text);
      var ing = { pos: tk.pos, text: tk.text, color: 'G', items: [] };
      active.forEach(function (intol) {
        var lvl = levels[intol];
        var ms = findMatches(RULES[intol], s);
        if (!ms.length) {
          if (intol === 'fruttosio' && !NEUTRAL.test(s) && s.length > 3) {
            var it = { intol: intol, color: 'Y', reason: 'Ingrediente non classificato nella tabella del fruttosio', unclassified: true };
            ing.items.push(it); result.unclassified.push(tk.text);
          }
          return;
        }
        ms.forEach(function (m) {
          var color = m.rule[lvl], reason = m.rule.why;
          if (intol === 'fruttosio' && m.rule.produce) {
            var mod = MOD.exec(s);
            if (mod) { color = 'R'; reason = NAMES[(/^fr-(\w+)-/.exec(m.rule.id) || [0, 'frutta'])[1]] + ' in forma concentrata/trasformata ("' + mod[2] + '"): fruttosio molto più concentrato'; }
          }
          if (intol === 'lattosio' && lacFree && m.rule.id !== 'lat-lattosio') { color = 'G'; reason = 'Dichiarato "senza lattosio"'; }
          if (intol === 'glutine' && gluFree) { color = 'G'; reason = 'Dichiarato "senza glutine"'; }
          if (m.rule.alert && alerts.indexOf(m.rule.alert) < 0) alerts.push(m.rule.alert);
          ing.items.push({ intol: intol, color: color, reason: reason, matched: m.text });
        });
      });
      ing.items.forEach(function (it) { ing.color = worst(ing.color, it.color); });
      result.ingredients.push(ing);
      ing.items.forEach(function (it) {
        var b = result.byIntol[it.intol];
        b.color = worst(b.color, it.color);
        if (it.color !== 'G') b.items.push({ ingredient: tk.text, pos: tk.pos, color: it.color, reason: it.reason, matched: it.matched, unclassified: !!it.unclassified });
      });
    });

    // tracce
    if (sec.traces) {
      active.forEach(function (intol) {
        var tr = TRACE_RULES[intol];
        if (!tr) return;
        if (matchRule(tr, norm(sec.traces)).length) {
          var color = tr[levels[intol]];
          if (intol === 'lattosio' && lacFree) color = 'G';
          if (intol === 'glutine' && gluFree) color = 'G';
          result.traces.push({ intol: intol, color: color, reason: tr.why });
          if (color !== 'G') {
            var b = result.byIntol[intol];
            b.color = worst(b.color, color);
            b.items.push({ ingredient: 'Avvertenza "può contenere"', pos: 0, color: color, reason: tr.why, trace: true });
          }
        }
      });
    }

    var overall = 'G';
    if (!active.length) overall = 'N';
    active.forEach(function (i) { overall = worst(overall, result.byIntol[i].color); });
    result.overall = overall;
    return result;
  }

  return { analyze: analyze, levelOf: levelOf, sectionize: sectionize, tokenize: tokenize, norm: norm, RULES: RULES };
});
