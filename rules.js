/*
 * Check Intolleranza - motore di regole (italiano + spagnolo)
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
  function fold(s) { // minuscolo, senza accenti (ñ -> n), stessa lunghezza dell'originale (NFC)
    return String(s).normalize('NFC').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’‘`´]/g, "'");
  }
  function norm(s) { return fold(s).replace(/\s+/g, ' ').trim(); }

  /* ---------- livelli dai termometri ---------- */
  // 0 neutrale (ignorata), 1 leggermente intollerante, 2 intollerante, 3 molto intollerante, 4 allergico
  var LEVEL_NAMES = ['Neutrale', 'Leggermente intollerante', 'Intollerante', 'Molto intollerante', 'Allergico'];
  function levelOf(v) {
    v = Math.round(Number(v));
    if (!(v >= 1)) return 0;
    return v > 4 ? 4 : v;
  }
  // colore di una regola al livello lvl (1..4)
  function colorAt(rule, lvl) {
    if (rule.lv) return rule.lv[lvl - 1];
    if (lvl === 4) return rule.strict;
    if (lvl === 1 && rule.light) return rule.light;
    return rule.mild;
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
  // tabella "alimentos ricos en fructosa": colonna 1 verde; stretto: tutto il resto rosso;
  // blando: colonna 2 gialla, colonne 3-4 rosse. Le espressioni sono in italiano | spagnolo.
  // colori per livello 1..4 (leggero, intollerante, molto intollerante, allergico)
  var COLLV = { 1: ['G', 'G', 'G', 'G'], 2: ['G', 'G', 'Y', 'R'], 3: ['Y', 'R', 'R', 'R'], 4: ['R', 'R', 'R', 'R'] };
  function tab(cat, col, re, opts) {
    var lv = COLLV[col];
    return R('fr-' + cat + '-' + col + '-' + re.slice(0, 14), 'fruttosio', re, lv[3], lv[2],
      NAMES[cat] + ': ' + COL_TXT[col],
      Object.assign({ lv: lv, produce: cat === 'frutta' || cat === 'verdura' || cat === 'legumi' }, opts || {}));
  }
  // spezie: profilo morbido (un livello piu' verde della tabella)
  function spice(col, re) {
    var lv = col === 2 ? ['G', 'G', 'G', 'Y'] : ['G', 'Y', 'Y', 'Y'];
    return R('fr-spezie-' + col + '-' + re.slice(0, 14), 'fruttosio', re, lv[3], lv[2],
      'Spezie: ' + COL_TXT[col] + ' (valutazione morbida per le spezie)', { lv: lv });
  }

  var FRUCT = [
    /* ----- FRUTTA / FRUTA ----- */
    tab('frutta', 1, 'avocado|aguacates?', { sorb: true }),
    tab('frutta', 1, 'albicocc(?:a|he)|albaricoques?', { sorb: true }),
    tab('frutta', 1, 'mirtill[oi]|arandanos?'),
    tab('frutta', 1, 'cocco|coco'),
    tab('frutta', 1, 'limon[ei]|limon(?:es)?|lime|limas?'),
    tab('frutta', 2, 'prugn[ae]|susin[ae]|ciruelas?'),
    tab('frutta', 2, 'fragol[ae]|fresas?|fresones?'),
    tab('frutta', 2, 'mandarin[oi]|clementin[ae]|mandarinas?|clementinas?'),
    tab('frutta', 2, 'pesc(?:a|he)|melocoton(?:es)?'),
    tab('frutta', 2, 'aranc(?:ia|e)|naranjas?'),
    tab('frutta', 2, 'nettarin[ae]|nectarinas?'),
    tab('frutta', 2, 'ananas|pinas?'),
    tab('frutta', 2, 'pompelm[oi]|pomelos?'),
    tab('frutta', 2, 'angur(?:ia|ie)|cocomer[oi]|sandias?'),
    tab('frutta', 2, 'melon(?:e|i|es)?'),
    tab('frutta', 3, 'ribes|uva spina|uvaspina|grosellas?'),
    tab('frutta', 3, 'lampon[ei]|frambuesas?'),
    tab('frutta', 3, 'papayas?'),
    tab('frutta', 3, 'mango|manghi|mangos?'),
    tab('frutta', 3, 'mor[ae]s?|gels[oi]'),
    tab('frutta', 3, 'banan[ae]s?|platanos?|bananos?'),
    tab('frutta', 3, 'kiwis?'),
    tab('frutta', 4, 'cherimoya|anona|chirimoyas?'),
    tab('frutta', 4, 'cachi|kaki|diospir[oi]|caquis?'),
    tab('frutta', 4, 'melagran[ae]|granadas?'),
    tab('frutta', 4, 'ciliegi(?:a|e)|amarena|amarene|cerezas?|guindas?'),
    tab('frutta', 4, 'mel[ae]|manzanas?'),
    tab('frutta', 4, 'cotogn[ae]|membrillos?'),
    tab('frutta', 4, 'per[ae]s?'),
    tab('frutta', 4, 'dattero|datteri|datil(?:es)?'),
    tab('frutta', 4, 'uvas?|uvett[ae]|uva passa|uva sultanina|sultanin[ae]|pasas(?: de uva)?|pasa'),
    tab('frutta', 4, 'orejones?|albicocc(?:a|he) (?:second?[ae]|secch[ei]|essiccat[ae])'),
    tab('frutta', 4, '(?:ananas|pinas?|pesc(?:a|he)|melocoton(?:es)?|frutta|fruta|albicocc(?:a|he)) (?:in |en |y melocoton en )?(?:sciroppat[ae]|sciroppo|almibar)'),
    tab('frutta', 4, 'litchi|lychee|lichis?'),
    // frutta non specificata: non e' in tabella -> giallo
    R('fr-frutta-generica', 'fruttosio', 'frutta|frutti|frutti di bosco|agrumi|frutas?|frutos rojos|frutos del bosque|citricos', 'Y', 'Y',
      'Frutta non specificata: non posso classificarla nella tabella', { produce: true }),

    /* ----- VERDURA ----- */
    tab('verdura', 1, 'bietol[ae]|acelgas?'),
    tab('verdura', 1, 'sedano|apio', { sorb: true }),
    tab('verdura', 1, 'carciof[io]|alcachofas?'),
    tab('verdura', 1, 'agli?o|agli|ajos?'),
    tab('verdura', 1, 'broccol[io]|brocolis?'),
    tab('verdura', 1, 'cavolini di bruxelles|cavolo di bruxelles|coles? de bruselas|col de bruselas'),
    tab('verdura', 1, 'cavolfior[ei]|coliflor(?:es)?', { sorb: true }),
    tab('verdura', 1, 'cavolo cinese|pak ?choi|pak ?choy|col china'),
    tab('verdura', 1, 'champignon|funghi champignon|champinon(?:es)?|funghi', { sorb: true }),
    tab('verdura', 1, 'asparag[io]|esparragos?'),
    tab('verdura', 1, 'indivia(?: belga)?|endivias?'),
    tab('verdura', 1, 'scarola|escarola'),
    tab('verdura', 1, 'spinac[ie]|espinacas?'),
    tab('verdura', 1, 'finocch[io]|hinojos?'),
    tab('verdura', 1, 'fagiolini|fagiolino|judias? verdes?|habichuelas?'),
    tab('verdura', 1, 'lattuga|insalata|lechugas?|ensalada'),
    tab('verdura', 1, 'mais(?: cotto| dolce)?|granturco|maiz(?: cocido| dulce)?'),
    tab('verdura', 1, 'rucola|ruchetta|rucula'),
    tab('verdura', 2, 'zucca|calabaza'),
    tab('verdura', 2, 'zucchin[ae]|zucchin[ie]|calabacin(?:es)?'),
    tab('verdura', 2, 'cipoll[ae]|cebollas?'),
    tab('verdura', 2, 'cipollin[io]|cipollott[oi]|cebollinos?|cebolletas?'),
    tab('verdura', 2, 'cetriol[oi]|pepinos?'),
    tab('verdura', 2, 'porr[oi]|puerros?'),
    tab('verdura', 2, 'barbabietol[ae]|remolachas?'),
    tab('verdura', 2, 'peperon[ei]|pimientos?'),
    tab('verdura', 2, 'melanzan[ae]|berenjenas?'),
    tab('verdura', 2, 'pomodor[oi]|pomodorin[oi]|datterin[oi]|ciliegin[oi]|tomates?'),
    tab('verdura', 2, 'carot[ae]|zanahorias?'),
    tab('verdura', 4, 'cetriolini(?: sott\\w+)?|sottaceti|pepinillos?(?: en vinagre)?|encurtidos?'),
    // pasta di pomodoro = concentrato: sempre rosso
    R('fr-pasta-pomodoro', 'fruttosio', 'pasta di pomodoro|doppio concentrato(?: di pomodoro)?|triplo concentrato(?: di pomodoro)?|pasta de tomate|doble concentrado(?: de tomate)?|triple concentrado(?: de tomate)?',
      'R', 'R', 'Verdura: pomodoro in forma concentrata', {}),

    /* ----- LEGUMI / LEGUMBRES ----- */
    tab('legumi', 1, 'arachid[ei]|noccioline americane|cacahuetes?|cacahuates?|amendoins?'),
    tab('legumi', 1, 'fagiol[io]|frijoles?|judias?|alubias?|feijao|feijoes'),
    tab('legumi', 1, 'lenticchi[ae]|lentejas?|lentilhas?'),
    tab('legumi', 1, 'cec[ei]|garbanzos?|grao de bico|graos de bico'),
    tab('legumi', 1, 'pisell[io]|guisantes?|ervilhas?|petit pois', { sorb: true }),
    tab('legumi', 1, 'soia(?: texturizzat[ae])?|proteine di soia|farina di soia|soja(?: texturizada)?|proteina de soja|harina de soja'),
    tab('legumi', 1, 'tofu'),
    tab('legumi', 1, 'habas de soja|habas de soya|semillas de soja|semillas de soya|sementes de soja|semi di soia|fave di soia|granos de soja|soja en grano|soia in grani|soja\\b'),
    tab('legumi', 1, 'tempeh'),
    tab('legumi', 2, 'fagioli bianchi|fagioli cannellini|cannellini|judias blancas|alubias blancas'),
    tab('legumi', 2, 'fav[ae]|habas?|favas?'),
    tab('legumi', 3, 'fagioli (?:in|con) (?:salsa|scatola)|legumi in scatola con salsa|fagioli in scatola con salsa|(?:frijoles|judias|alubias|legumbres) (?:en lata )?con salsa'),
    tab('legumi', 4, 'miso'),

    /* ----- FRUTTA A GUSCIO / FRUTOS SECOS (tutta in colonna 1) ----- */
    tab('guscio', 1, 'noc[ei]|nuez|nueces|mandorl[ae]|almendras?|nocciol[ae]|avellanas?|avelas?|amendoas?|nozes|castanhas?|pistacios?|caju|frutos de casca rija|pistacch[io]|pistachos?|anacard[io]|anacardos?|pinoli|pinones?|castagn[ae]|castanas?|frutta secca|frutta a guscio|frutos secos|noci pecan|noci macadamia|noci brasiliane'),

    /* ----- CEREALI E TUBERI / FARINACEOS (tutti in colonna 1) ----- */
    tab('cereali', 1, 'patat[ae]|fecola(?: di patate)?|patatas?'),
    tab('cereali', 1, 'batata|patate dolci|patata dolce|boniatos?|batatas?', { sorb: true }),
    tab('cereali', 1, 'manioca|yuca|tapioca'),
    tab('cereali', 1, 'frumento|grano|semola|semolino|farro|spelta|kamut|segale|avena|couscous|cuscus|bulgur|trigo|espelta|centeno|aveia|cevada|centeio'),
    tab('cereali', 1, 'riso|farina di riso|arroz|quinoa|miglio|mijo|orzo|cebada|malto d\'orzo|grano saraceno|trigo sarraceno|alforfon'),
    tab('cereali', 1, 'pane|pan|pangrattato|pane grattugiato|pan rallado|pan molido|farina|harinas?|farinhas?|amido|almidon(?:es)?|pasta|crusca|salvado|polenta|galletas?|biscott[oi]|fiocchi di (?:mais|avena|riso)|copos de (?:maiz|avena|arroz)|cereali|cereales', { mask: ['pasta (?:di|de) (?:pomodoro|tomate|olive|aceitunas|acciughe|anchoas|mandorl[ae]|almendras?|nocciol[ae]|avellanas?|peperoncino|zucchero|azucar|sesamo|datteri|dátiles|datiles|cacao|cacahuete)'] }),

    /* ----- LATTICINI / LACTEOS (colonna 1, senza zuccheri aggiunti) ----- */
    tab('latticini', 1, 'latte|formagg\\w+|yogurt|yoghurt|burro|panna|ricotta|mozzarella|mascarpone|parmigiano|grana|pecorino|kefir|siero(?: di latte)?|caseina|caseinat\\w+|proteine del latte|lattosio|stracchino|crescenza|robiola|provolone|emmental\\w*|gorgonzola|fontina|asiago|latticini|leche|quesos?|yogures?|yogur|mantequilla|nata|requeson|parmesano|manchego|suero(?: de leche)?|lactosuero|caseinatos?|proteinas de la leche|lactosa|cuajada|lacteos?|lacticos?'),

    /* ----- PROTEINE / PROTEICOS ----- */
    tab('proteine', 1, 'uov[oa]|albume|tuorlo|pesce|tonno|salmone|merluzzo|acciughe?|alici|sgombro|carne|manzo|bovin[oi]|suin[oi]|maiale|pollo|tacchino|agnello|prosciutto|vitello|huevos?|clara|yema|pescado|atun|salmon|merluza|bacalao|anchoas?|boquerones?|caballa|ternera|vacuno|cerdo|porcino|pavo|cordero|jamon'),

    /* ----- ALTRO (colonna 1) ----- */
    tab('altro', 1, 'gordura(?: \\w+){0,2}|oleos?(?: \\w+){0,3}|olio(?: \\w+){0,3}|olii|oli vegetali|grass[oi] vegetal[ei]|grasso vegetale|strutto|margarina|aceites?(?: \\w+){0,3}|grasas? vegetales?|grasa vegetal|manteca de cerdo|manteca'),
    tab('altro', 1, 'prezzemolo|pepe(?: nero| bianco)?|curcuma|curry|basilico|senape|semi di senape|salsa di soia|perejil|pimienta(?: negra| blanca)?|albahaca|mostaza|semillas de mostaza|azafran|salsa de soja|salsa de soya'),
    R('fr-aceto', 'fruttosio', 'aceto(?: di (?:vino|mele|alcool|riso))?|aceto (?:bianco|rosso)|vinagre(?: de (?:vino|manzana|alcohol|arroz))?|vinagre (?:blanco|tinto)', 'G', 'G',
      'Aceto non balsamico: non in tabella, considerato neutro', {}),
    R('fr-aceto-balsamico', 'fruttosio', 'aceto balsamico(?: di modena)?|glassa balsamica|crema balsamica|vinagre balsamico(?: de modena)?|glaseado balsamico', 'R', 'R',
      'Condimenti: ' + COL_TXT[4], {}),

    /* ----- SPEZIE: profilo morbido ----- */
    spice(2, 'cannella|chiodi? di garofano|zenzero|cipolla in polvere|origano|canela|clavo(?: de olor)?|jengibre|cebolla en polvo|oregano'),
    spice(3, 'peperoncino(?: in polvere| macinato)?|chili(?: in polvere)?|paprika|paprica|chile(?: en polvo)?|guindilla|cayena|pimenton(?: dulce| picante| ahumado)?'),

    /* ----- DOLCIFICANTI E ZUCCHERI ----- */
    R('fr-fruttosio', 'fruttosio', 'fruttosio|sciroppo di fruttosio|fruttosio cristallino|fructosa|jarabe de fructosa|frutose|xarope de frutose', 'R', 'R', 'Dolcificante: contiene fruttosio', {}),
    R('fr-hfcs', 'fruttosio', 'sciroppo di glucosio[ -]?fruttosio|glucosio[ -]?fruttosio|glucosio e fruttosio|fruttosio[ -]?glucosio|sciroppo di mais ad alto (?:contenuto di )?fruttosio|isoglucosio|hfcs|sciroppo di fruttosio e glucosio|jarabe de glucosa[ -]?fructosa|jarabe de glucosa y fructosa|glucosa[ -]?fructosa|fructosa[ -]?glucosa|jarabe de maiz (?:de|con) alta fructosa|jarabe de maiz alto en fructosa|jarabe de fructosa y glucosa|isoglucosa|sirope de glucosa[ -]?fructosa', 'R', 'R', 'Dolcificante: sciroppo ricco di fruttosio', {}),
    R('fr-agave', 'fruttosio', 'sciroppo d.agave|sciroppo di agave|agave|jarabe de agave|sirope de agave', 'R', 'R', 'Dolcificante: ricco di fruttosio (agave)', {}),
    R('fr-miele', 'fruttosio', 'miele|miel|mel', 'R', 'R', 'Dolcificante: ' + COL_TXT[4] + ' (miele)', {}),
    R('fr-melassa', 'fruttosio', 'melassa|melasso|melazas?', 'R', 'R', 'Dolcificante: ' + COL_TXT[4] + ' (melassa)', {}),
    R('fr-marmellata', 'fruttosio', 'marmellat[ae]|confettur[ae]|composta di frutta|mermeladas?|confituras?|compota de fruta', 'R', 'R', 'Prodotto zuccherato di frutta: ' + COL_TXT[4], {}),
    R('fr-invertito', 'fruttosio', 'zucchero invertito|sciroppo invertito|sciroppo di zucchero invertito|sciroppo di zucchero|azucar invertido|jarabe de azucar invertido|jarabe invertido|sirope de azucar invertido|jarabe de azucar|sirope de azucar', 'R', 'R', 'Dolcificante: zucchero invertito, contiene fruttosio libero', {}),
    R('fr-inulina', 'fruttosio', 'inulina|oligofruttosio|fruttoligosaccaridi|fruttooligosaccaridi|fos|fibra di cicoria|oligofructosa|fructooligosacaridos?|fructo-oligosacaridos?|fibra de achicoria', 'R', 'R', 'Fibra/dolcificante: fruttani (fruttosio legato)', {}),
    R('fr-sucromalt', 'fruttosio', 'sucromalt|tagatosio|tagatose|tagatosa', 'R', 'R', 'Dolcificante controindicato nel fruttosio', {}),
    R('fr-cocco-zucchero', 'fruttosio', 'zucchero di cocco|azucar de coco', 'R', 'R', 'Dolcificante: zucchero di cocco (saccarosio)', { light: 'G' }),
    R('fr-sorbitolo', 'fruttosio', 'sorbitol(?:o)?|sciroppo di sorbitolo|jarabe de sorbitol|e[ -]?420(?:\\(?[ivx]+\\)?)?', 'R', 'R',
      'Contiene sorbitolo (E420): poliolo che il fruttosio rende problematico', { alert: 'sorbitolo', lv: ['G', 'Y', 'R', 'R'] }),
    R('fr-mannitolo', 'fruttosio', 'mannitolo|manitol|mannitol|e[ -]?421', 'R', 'R', 'Poliolo (mannitolo, E421)', {}),
    R('fr-isomalto', 'fruttosio', 'isomalto|isomaltitolo|isomalt|isomaltitol|e[ -]?953', 'R', 'R', 'Poliolo (isomalto, E953)', {}),
    R('fr-maltitolo', 'fruttosio', 'maltitolo|sciroppo di maltitolo|maltitol|jarabe de maltitol|e[ -]?965', 'R', 'R', 'Poliolo (maltitolo, E965)', {}),
    R('fr-lattitolo', 'fruttosio', 'lattitolo|lactitolo|lactitol|e[ -]?966', 'R', 'R', 'Poliolo (lattitolo, E966)', {}),
    R('fr-xilitolo', 'fruttosio', 'xilitolo|xilitol|e[ -]?967', 'G', 'R', 'Poliolo (xilitolo): ammesso nell\'IHF, problematico nel malassorbimento', {}),
    R('fr-eritritolo', 'fruttosio', 'eritritolo|eritritol|e[ -]?968', 'G', 'Y', 'Poliolo (eritritolo): ammesso nell\'IHF, da valutare nel malassorbimento', {}),
    R('fr-zucchero', 'fruttosio', 'zucchero|saccarosio|zucchero di canna|zucchero semolato|zucchero a velo|zucchero grezzo|zucchero integrale|muscovado|zucchero di barbabietola|azucar|acucar|sacarosa|azucar de cana|azucar moreno|azucar glas|azucar integral|azucar de remolacha|panela', 'R', 'Y', 'Zucchero (saccarosio): contiene fruttosio', { lv: ['G', 'Y', 'R', 'R'] }),
    R('fr-acero', 'fruttosio', 'sciroppo d.acero|sciroppo di acero|jarabe de arce|sirope de arce', 'R', 'Y', 'Dolcificante: sciroppo d\'acero (saccarosio)', { light: 'G' }),
    R('fr-sciroppo-riso', 'fruttosio', 'sciroppo di riso(?: in polvere)?|jarabe de arroz(?: en polvo)?|sirope de arroz(?: en polvo)?|xarope de arroz(?: em po)?', 'Y', 'Y', 'Sciroppo di riso: zuccheri semplici (glucosio), da valutare', {}),
    R('fr-sciroppo-glu', 'fruttosio', 'sciroppo di glucosio(?: di mais)?|sciroppo di mais|sciroppo di glucosio e sciroppo|jarabe de glucosa(?: de maiz)?|jarabe de maiz|sirope de glucosa|sirope de maiz|xarope de glucose|xarope de milho', 'Y', 'Y', 'Sciroppo di glucosio/mais: può contenere fruttosio o saccarosio in piccola quantità', {}),
    R('fr-zuccheri', 'fruttosio', 'zuccheri|azucares', 'Y', 'G', 'Zuccheri non specificati', {}),
    R('fr-sucralosio', 'fruttosio', 'sucralosio|sucralosa|e[ -]?955', 'Y', 'G', 'Sucralosio: può contenere tracce di fruttosio o saccarosio', {}),
    R('fr-glucosio', 'fruttosio', 'glucosio|destrosio|destrinomaltosio|maltodestrin\\w+|zucchero di mais|glucosa|dextrosa|dextrinomaltosa|maltodextrinas?|azucar de maiz', 'G', 'G', 'Glucosio: ammesso (giallo solo per il livello Allergico)', { lv: ['G', 'G', 'G', 'Y'] }),
    R('fr-permessi', 'fruttosio', 'acesulfam\\w*(?: k| potasico)?|e[ -]?950|aspartam\\w*|e[ -]?951|ciclamat\\w+|e[ -]?952|saccarin\\w+|sacarina|e[ -]?954|alitam\\w*|e[ -]?956|taumatina|e[ -]?957|neoesperidina\\w*|neohesperidina\\w*|e[ -]?959|glicosidi steviolici|glucosidos de esteviol|glucosidos de steviol|stevia|estevia|e[ -]?960', 'G', 'G', 'Dolcificante ammesso', {}),
    R('fr-dolcificanti', 'fruttosio', 'dolcificant[ei]|edulcorantes?', 'Y', 'G', 'Dolcificante non specificato', {}),
    R('fr-aromi', 'fruttosio', 'aromi|aroma|aromi naturali|aroma naturale|aromatizzant[ei]|aromas?|aromatizantes?', 'Y', 'G', 'Aromi non specificati (possono contenere zuccheri)', {})
  ];

  /* ---------- LATTOSIO ---------- */
  // lv = colori per i livelli [1 leggermente, 2 intollerante, 3 molto intollerante, 4 allergico]
  function L(id, intol, re, lv, why, opts) {
    return R(id, intol, re, lv[3], lv[2], why, Object.assign({ lv: lv }, opts || {}));
  }
  var LATTE_VEG = 'latte di (?:cocco|mandorl[ae]|soia|riso|avena|nocciol[ae]|canapa|farro|anacardi|pistacchi)|latte vegetale|bevanda (?:di|a base di) \\w+|leche de (?:coco|almendras?|soja|soya|arroz|avena|avellanas?|anacardos?|pistachos?|canamo|espelta)|bebida (?:de|vegetal de) \\w+|bebida vegetal';
  var BURRO_VEG = 'burro di (?:cacao|karite|arachidi|mandorl[ae]|cocco|soia|nocciol[ae]|anacardi|shea)|burro vegetale|manteca de (?:cacao|karite|cerdo|coco)|mantequilla de (?:cacahuete|cacao|almendras?|karite|coco|soja|avellanas?)';
  var LACT = [
    L('lat-lattosio', 'lattosio', 'lattosio|lactosa', ['R', 'R', 'R', 'R'], 'Contiene lattosio', {}),
    L('lat-latte', 'lattosio', '(?:latte|leche|leite)(?: (?:desnatado|em po|gordo|meio gordo|intero|scremato|parzialmente scremato|magro|fresco|in polvere|scremato in polvere|intero in polvere|condensato|concentrato|evaporato|vaccino|di capra|di pecora|di bufala|uht|entera|desnatada|semidesnatada|en polvo|desnatada en polvo|entera en polvo|condensada|evaporada|concentrada|de vaca|de cabra|de oveja|de bufala))*|cioccolato al latte|chocolate con leche',
      ['R', 'R', 'R', 'R'], 'Contiene latte', { mask: [LATTE_VEG] }),
    L('lat-siero', 'lattosio', 'siero(?: di latte)?(?: in polvere)?|latticello|lattosiero|suero(?: de leche)?(?: en polvo)?|lactosuero|suero lacteo|suero de mantequilla|soro de leite(?: em po)?', ['R', 'R', 'R', 'R'], 'Contiene siero di latte (ricco di lattosio)', {}),
    L('lat-panna', 'lattosio', 'panna|crema di latte|panna da montare|panna fresca|nata(?: para montar| fresca)?|natas|crema de leche|creme de leite', ['R', 'R', 'R', 'R'], 'Contiene panna', {}),
    L('lat-bianco', 'lattosio', 'cioccolato bianco|chocolate blanco', ['Y', 'Y', 'R', 'R'], 'Cioccolato bianco: contiene latte', {}),
    L('lat-yogurt', 'lattosio', 'yogurt|yoghurt|kefir|yogures?|yogur|iogurtes?', ['Y', 'R', 'R', 'R'], 'Contiene yogurt/kefir', {}),
    L('lat-freschi', 'lattosio', 'ricotta|mascarpone|mozzarella|stracchino|crescenza|robiola|quark|formaggio fresco|formaggi freschi|formaggio spalmabile|formaggio cremoso|fiocchi di latte|cottage|philadelphia|primo sale|feta|burrata|caprino|squacquerone|panna acida|crema di formaggio|formaggio fuso|formaggini|requeson|queso fresco|quesos frescos|queso crema|queso para untar|queso cremoso|queso batido|cuajada|queso de untar|queso en crema|queijo fresco|requeijao',
      ['Y', 'R', 'R', 'R'], 'Contiene formaggio fresco', {}),
    L('lat-whey', 'lattosio', 'proteine del siero(?: di latte)?|whey|proteine di siero|proteinas? del suero(?: de leche)?|proteinas? de suero|proteinas? do soro', ['Y', 'Y', 'Y', 'R'], 'Proteine del siero: possono contenere lattosio', {}),
    L('lat-proteine', 'lattosio', 'proteine del latte|lattoproteine|caseinat\\w+|caseina|lattoalbumina|lattoglobulina|proteine lattiche|proteinas? de la leche|proteinas? de leche|proteinas lacteas|proteinas? do leite|lactoalbumina|lactoglobulina', ['G', 'G', 'Y', 'R'], 'Proteine del latte (poco lattosio)', {}),
    L('lat-stagionati', 'lattosio', 'parmigiano(?: reggiano)?|grana(?: padano)?|pecorino|emmental\\w*|gouda|asiago|provolone|fontina|gorgonzola|cheddar|groviera|montasio|taleggio|edam|comte|formaggio stagionato|formaggi stagionati|formaggio grattugiato|parmesano|manchego|queso curado|quesos curados|queso semicurado|queso rallado|gruyere|queso azul|roquefort|cabrales|idiazabal|queso de cabra',
      ['G', 'G', 'Y', 'R'], 'Formaggio stagionato (poco lattosio)', {}),
    L('lat-formaggio', 'lattosio', 'formaggio|formaggi|latticini|derivati del latte|prodotti lattiero[ -]caseari|quesos?|queijos?|lacticinios|derivados do leite|lacteos|derivados lacteos|derivados de la leche|productos lacteos', ['Y', 'Y', 'Y', 'R'], 'Formaggio/latticino non specificato', {}),
    L('lat-burro', 'lattosio', 'burro(?: chiarificato| concentrato| anidro)?|ghee|grasso del latte|materia grassa del latte|grasso butirrico|mantequilla(?: concentrada)?|grasa lactea|grasa de leche|materia grasa de la leche|manteca de vaca|manteiga',
      ['G', 'G', 'Y', 'R'], 'Burro (pochissimo lattosio)', { mask: [BURRO_VEG] })
  ];
  // tracce ("puede contener..."): rosso solo per l'allergico, giallo per il molto intollerante
  var TRACE_LV = ['G', 'G', 'Y', 'R'];
  var LACT_TRACE = L('lat-tracce', 'lattosio', 'latte|lattosio|latticini|derivati del latte|leche|lactosa|lacteos|derivados lacteos|derivados de la leche|leite|lactose', TRACE_LV, 'Possibili tracce di latte', {});

  /* ---------- GLUTINE ---------- */
  var FARINA_NO = 'farina di (?:riso|mais|ceci|mandorl[ae]|castagn[ae]|patat[ae]|grano saraceno|quinoa|tapioca|manioca|soia|lupini|miglio|sorgo|amaranto|cocco|nocciol[ae]|carrube|teff|lenticchie|piselli|fave)|harina de (?:arroz|maiz|garbanzos?|almendras?|castanas?|patatas?|trigo sarraceno|quinoa|tapioca|mandioca|yuca|soja|altramuz|mijo|sorgo|amaranto|coco|avellanas?|algarroba|teff|lentejas?|guisantes?|habas?)';
  var GLU = [
    L('glu-grano', 'glutine', 'frumento|grano tenero|grano duro|grano|farina di (?:frumento|grano)(?: tenero| duro| integrale)?|semola(?: di grano duro)?|semolino|germe di grano|crusca|fibra di frumento|glutine di frumento|proteine del frumento|farina integrale|trigo(?: duro| blando)?|harina de trigo(?: integral)?|farinha de trigo|candeal|germen de trigo|salvado(?: de trigo)?|fibra de trigo|gluten de trigo|proteina de trigo|harina integral',
      ['R', 'R', 'R', 'R'], 'Contiene frumento', { mask: ['grano saraceno', 'trigo sarraceno', 'semola di (?:mais|riso)', 'semola de maiz', FARINA_NO] }),
    L('glu-cereali', 'glutine', 'farro|spelta|kamut|khorasan|orzo|segale|triticale|glutine|seitan|couscous|cuscus|bulgur|malto d.orzo|estratto di malto d.orzo|espelta|cebada|centeno|cevada|centeio|gluten|malta de cebada|extracto de malta de cebada',
      ['R', 'R', 'R', 'R'], 'Contiene cereali con glutine', {}),
    L('glu-pane', 'glutine', 'pane|pasta|biscott[oi]|cracker|grissini|fette biscottate|panko|pangrattato|pane grattugiato|pan|pan rallado|pan molido|galletas?|bolachas?|crackers?|picos|biscotes|rebozador|rebozado',
      ['R', 'R', 'R', 'R'], 'Contiene prodotti da forno/pasta (con glutine)',
      { mask: ['pasta (?:di|de) (?:pomodoro|tomate|olive|aceitunas|acciughe|anchoas|mandorl[ae]|almendras?|nocciol[ae]|avellanas?|peperoncino|zucchero|azucar|sesamo|datteri|datiles|arachidi|cacahuete|pistacchi|pistachos?|cacao|curry|guindilla|pimiento)', 'pasta d.(?:acciughe|olive)', 'pane di zucchero', 'pan de azucar'] }),
    L('glu-amido-fr', 'glutine', 'amido di (?:frumento|grano)|fecola di grano|almidon de trigo|fecula de trigo', ['Y', 'Y', 'R', 'R'], 'Amido di frumento (può contenere glutine)', {}),
    L('glu-avena', 'glutine', 'avena|fiocchi di avena|farina di avena|crusca di avena|copos de avena|harina de avena|salvado de avena|aveia|farinha de aveia|flocos de aveia', ['Y', 'Y', 'R', 'R'], 'Avena (contaminazione con glutine)', {}),
    L('glu-malto', 'glutine', 'malto|estratto di malto|malto di frumento|sciroppo di malto|malta|malte|extracto de malta|jarabe de malta|extrato de malte', ['Y', 'Y', 'Y', 'R'], 'Malto non specificato', {}),
    L('glu-amido', 'glutine', 'amido|amido modificato|amido alimentare modificato|fecola|almidon(?:es)?(?: modificados?)?|fecula', ['G', 'G', 'Y', 'R'], 'Amido non specificato', { mask: ['(?:amido|fecola) di (?:mais|patat[ae]|riso|tapioca|manioca|piselli)', '(?:almidon|fecula) de (?:maiz|patata|arroz|tapioca|mandioca|yuca|guisantes)'] }),
    L('glu-farina', 'glutine', 'farina|farine|harinas?|farinhas?', ['Y', 'Y', 'Y', 'R'], 'Farina non specificata', { mask: [FARINA_NO] }),
    L('glu-cereali-gen', 'glutine', 'cereali|cereali glutinosi|cereali contenenti glutine|cereales(?: con gluten| que contienen gluten)?', ['Y', 'Y', 'Y', 'R'], 'Cereali non specificati', {}),
    L('glu-idrolizzate', 'glutine', 'proteine vegetali idrolizzate|proteine idrolizzate|proteine vegetali|proteinas? vegetales? hidrolizadas?|proteinas? hidrolizadas?|proteinas? vegetales?', ['G', 'G', 'Y', 'Y'], 'Proteine vegetali (possono derivare da frumento)', {}),
    L('glu-soia', 'glutine', 'salsa di soia|shoyu|salsa de soja|salsa de soya', ['G', 'G', 'Y', 'R'], 'Salsa di soia: spesso contiene frumento', {}),
    L('glu-aromi', 'glutine', 'aromi|aroma|aromi naturali|aroma naturale|aromas?', ['G', 'G', 'Y', 'Y'], 'Aromi non specificati', {})
  ];
  var GLU_TRACE = L('glu-tracce', 'glutine', 'glutine|cereali|frumento|grano|orzo|segale|avena|farro|kamut|spelta|gluten|cereales|trigo|cebada|centeno|espelta', TRACE_LV, 'Possibili tracce di glutine', {});

  var RULES = { fruttosio: FRUCT, lattosio: LACT, glutine: GLU };
  var TRACE_RULES = { lattosio: LACT_TRACE, glutine: GLU_TRACE };
  var INTOLS = ['fruttosio', 'lattosio', 'glutine'];

  /* ---------- compilazione ---------- */
  function compile(rule) {
    if (rule._rx) return;
    rule._rx = new RegExp('(^|[^a-z0-9])(' + fold(rule.re) + ')(?![a-z0-9])', 'g');
    rule._mask = (rule.mask || []).map(function (m) { return new RegExp(fold(m), 'g'); });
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
  var MOD = /(^|[^a-z0-9])(concentrat\w*|concentrad\w*|succo|succhi|zumos?|jugos?|essiccat\w*|disidratat\w*|deshidratad\w*|desecad\w*|liofilizzat\w*|liofilizad\w*|sciroppat\w*|almibar|in polvere|en polvo|secch[ie]|secco|seccat\w*|secos?|secas?|candit\w*|confitad\w*|marmellat\w*|mermelada|confettur\w*|confitura)(?![a-z0-9])/;

  /* ---------- ingredienti neutri (non servono nella tabella del fruttosio) ---------- */
  var NEUTRAL = new RegExp('^(?:acqua|agua|sale|sal|sale marino|sal marina|sale iodato|sal yodada|lievit\\w+|levadur\\w+|agenti lievitanti|gasificante|bicarbonato\\w*|carbonat\\w+|acid[oi] \\w+|acido \\w+|acidificant\\w*|acidulante|conservant\\w*|conservador\\w*|antiossidant\\w*|antioxidante|colorant\\w*|stabilizzant\\w*|estabilizant\\w*|estabilizador\\w*|emulsionant\\w*|emulgent\\w*|addensant\\w*|espesant\\w*|gelificant\\w*|gelificante|regolator\\w*|regulador\\w*|correttor\\w*|corrector\\w*|esaltator\\w*|potenciador\\w*|antiagglomerant\\w*|antiaglomerante|lecitin\\w*|e[ -]?\\d{3}[a-z]?|vitamin\\w*|minerali|minerales|enzim\\w*|fermenti\\w*|fermentos\\w*|sali \\w+|sales \\w+|cloruro \\w+|citrat\\w+|lattato \\w+|lactato \\w+|pectina|gomma \\w+|goma \\w+|agar|carragenina|farina di carrube|harina de algarroba|gelatina|colla di pesce|agente \\w+|e|ed|y|con|da|di|il|la|lo|le|dei|del|della|delle|in|per|su|de|el|los|las|totale|ingredient\\w*|contiene|contiene|cioccolato|chocolate|italia|spagna|espana|francia|germania|portogallo|ue|non ue|unione europea|paesi ue|origen\\b.*|origine\\b.*|origem\\b.*|ascorb\\w+|nitrat\\w+|nitrit\\w+|sorbat\\w+|benzoat\\w+|propionat\\w+|solfit\\w+|sulfit\\w+|citrat\\w+|fosfat\\w+|carbonat\\w+|tartrat\\w+|lattato \\w+|lactato \\w+|glutammat\\w+|glutamat\\w+|sodio|potassio|espessant\\w*|cultura(?: \\w+)?|cacau|yodo|iodo|iodio|calcio|hierro|zinc|magnesio|potasio|cultivos?(?: \\w+)?|cacao|burro di cacao|manteca de cacao|massa di cacao|masa de cacao|vaniglia|vainilla|vanillina|(?:extracto|estratto|extrait|extract)(?: natural)?(?: de| di)? (?:vainilla|vaniglia|vanilla)|gluten|glutine|tiamina|riboflavina|niacina|biotina|piridossina|piridoxina|cobalamina|folato|folatos|retinol|tocoferol\w*|spezie|especias?|erbe aromatiche|hierbas?|noce moscata|nuez moscada|alloro|laurel|rosmarino|romero|salvia|timo|tomillo|maggiorana|menta|sesamo|semi di \\w+|semillas?|semi|olive|aceitunas?|capperi|alcaparras?|alghe|algas?)(?: .*)?$');

  /* ---------- estrazione del testo ---------- */
  // fine dell'elenco ingredienti: valori nutrizionali, scadenza, conservazione, garanzie del produttore, avvertenze
  var STOP = /(valori nutrizional\w*|valores? nutricional\w*|dichiarazione nutrizionale|declaracion nutricional|informazioni nutrizional\w*|informacion nutricional|valori medi|valores medios|per 100 ?g|por 100 ?g|por cada 100|energia\b|da consumars\w*|da consumare|consumare (?:preferibilmente )?entro|consumir (?:preferentemente )?(?:antes|ates)|consumir preferentemente|consumir de preferencia|fecha de caducidad|caducidad|conservar\w*|modalita di conservazione|conservacion|mantener|lotto\b|lote\b|scadenza|tmc\b|peso netto|peso neto|puo contenere|puede contener|potrebbe contenere|podria contener|pode conter|tracce|trazas|stabilimento|instalacion|instalaciones|istruzioni|instrucciones|modo de empleo|preparazione|preparacion|allergeni|alergenos|contiene:|contiene :|producto garantizad\w*|prodotto garantit\w*|produto garantid\w*|garantizad\w+|garantit\w+)/;
  // frasi di garanzia subito dopo un punto: "Sin gluten.", "Producto sin lactosa", "Vegana"...
  // voci che chiudono l'elenco solo FUORI dalle parentesi: "(prodotto in Italia)" resta ingrediente
  var STOP_SOFT = /(prodotto (?:in|da|per)\b|confezionato|envasado|elaborado (?:en|por)|fabricado|lotto\b|lote\b)/g;
  var STOP2 = /[.;]\s*(?:producto |prodotto |produto |alimento )?(?:origine|origen|origem|paese di origine|pais de origen|sin gluten|senza glutine|sem gluten|isento de gluten|sin lactosa|senza lattosio|sem lactose|apto para|adatto a|vegan[oa]?\b|naturalmente (?:sin|senza|sem)|libre de|exento de|puede contener|puo contenere|pode conter)/;
  var TRACE_MARK = /(puo contenere|puede contener|potrebbe contenere|podria contener|pode conter|tracce di|trazas de|trazas|stabilimento che (?:utilizza|lavora|trasforma)|prodotto in (?:uno )?stabilimento|elaborado en (?:una )?(?:instalacion|fabrica)|fabricado en (?:una )?(?:instalacion|fabrica)|producido en|puo contenere tracce)/;
  // frasi cercate "a occhio" (con errori di lettura): le prime annunciano l'allergene subito dopo, le seconde lo precedono
  var CLAIM_FUZZY = ['sin gluten', 'sem gluten', 'senza glutine', 'sin lactosa', 'producto garantizado'];
  var TRACE_FUZZY_AFTER = ['puede contener', 'pode conter', 'puo contenere', 'podria contener', 'trazas de', 'tracce di'];
  var TRACE_FUZZY_AROUND = ['debido a que este', 'porque este produto', 'en un establecimiento', 'se fabrica en un', 'num local que utiliza', 'stabilimento che utilizza'];

  // ricerca approssimata di una frase in un testo (distanza di Levenshtein sulla sottostringa)
  function approx(text, pat, maxD) {
    var m = pat.length, prev = new Array(m + 1), cur = new Array(m + 1), i, j, best = null;
    for (i = 0; i <= m; i++) prev[i] = i;
    for (j = 1; j <= text.length; j++) {
      cur[0] = 0;
      var tc = text.charCodeAt(j - 1);
      for (i = 1; i <= m; i++) {
        var c = prev[i - 1] + (pat.charCodeAt(i - 1) === tc ? 0 : 1);
        var a = prev[i] + 1, b = cur[i - 1] + 1;
        cur[i] = c < a ? (c < b ? c : b) : (a < b ? a : b);
      }
      if (cur[m] <= maxD && (!best || cur[m] < best.d)) best = { d: cur[m], end: j };
      var tmp = prev; prev = cur; cur = tmp; prev[0] = 0;
    }
    return best;
  }
  function findTraceMarker(tl, minPos) {
    var tm = TRACE_MARK.exec(tl.slice(minPos));
    if (tm) return { idx: minPos + tm.index, len: tm[0].length, around: false };
    var best = null, k;
    for (k = 0; k < TRACE_FUZZY_AFTER.length; k++) {
      var p = TRACE_FUZZY_AFTER[k], a = approx(tl.slice(minPos), p, Math.floor(p.length * 0.25));
      if (a && (!best || a.d < best.d)) best = { d: a.d, idx: minPos + a.end - p.length, len: p.length, around: false };
    }
    if (best) return best;
    for (k = 0; k < TRACE_FUZZY_AROUND.length; k++) {
      var q = TRACE_FUZZY_AROUND[k], b = approx(tl.slice(minPos), q, Math.floor(q.length * 0.2));
      if (b && (!best || b.d < best.d)) best = { d: b.d, idx: minPos + b.end - q.length, len: q.length, around: true };
    }
    return best;
  }

  function sectionize(text) {
    var t = String(text || '').normalize('NFC').replace(/\r/g, '\n')
      .replace(/-\s*\n\s*/g, '').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ');
    var tl = fold(t);
    var hrx = /[il1]ngred[il1]ent(?:[il1e]s?|s)?\s*([:;.\-]?)\s*/ig, hm, h = null, hAlt = null;
    while ((hm = hrx.exec(tl)) !== null) {
      if (hm[1] === ':' || hm[1] === ';') { h = hm; break; }                    // "Ingredientes:" vince
      if (!hAlt && !/^(?:de |di |d')/.test(tl.slice(hm.index + hm[0].length, hm.index + hm[0].length + 3))) hAlt = hm; // evita "ingredientes de origen vegetal"
    }
    h = h || hAlt;
    var start = 0, header = false;
    if (h) { start = h.index + h[0].length; header = true; }
    var rest = tl.slice(start);
    var cuts = [];
    var s1 = STOP.exec(rest); if (s1) cuts.push(s1.index);
    STOP_SOFT.lastIndex = 0;
    var sm;
    while ((sm = STOP_SOFT.exec(rest)) !== null) {
      var before0 = rest.slice(0, sm.index);
      var depth0 = (before0.match(/[(\[]/g) || []).length - (before0.match(/[)\]]/g) || []).length;
      if (depth0 <= 0) { cuts.push(sm.index); break; }
    }
    var s2 = STOP2.exec(rest); if (s2) cuts.push(s2.index + 1);
    CLAIM_FUZZY.forEach(function (p) {
      var a = approx(rest, p, Math.floor(p.length * 0.22));
      if (a) {
        var ci = a.end - p.length, before = rest.slice(0, Math.max(0, ci)).replace(/\s+$/, '');
        if (ci > 3 && /[.;:]$/.test(before)) cuts.push(before.length);
      }
    });
    var tmk = findTraceMarker(tl, start);
    if (tmk) {
      var tcut = tmk.idx - start;
      if (tmk.around) {   // l'allergene viene PRIMA della frase: taglia all'ultimo separatore che lo precede
        var seg = rest.slice(Math.max(0, tcut - 60), Math.max(0, tcut)), sp = Math.max(seg.lastIndexOf('.'), seg.lastIndexOf(';'), seg.lastIndexOf(':'));
        tcut = sp >= 0 ? Math.max(0, tcut - 60) + sp : Math.max(0, tcut - 12);
      }
      cuts.push(Math.max(0, tcut));
    }
    var end = cuts.length ? start + Math.min.apply(null, cuts) : t.length;
    var traces = '';
    if (tmk) {
      var from = tmk.around ? Math.max(start, tmk.idx - 45) : tmk.idx;
      var after = tl.slice(from, from + 240);
      var dot = after.search(/\.(?!\d)/);
      traces = (dot > 10 ? after.slice(0, dot) : after);
    }
    return { ingredients: t.slice(start, end), traces: traces, header: header, full: tl };
  }

  /* ---------- tokenizzazione degli ingredienti ---------- */
  var JUNK = /(^origin[ei]\b|^origen\b|^origem\b|^prodotto in\b|^producido en\b|^elaborado en\b|contener|contenere|conter\b|otros frutos|consumir|consumo|preferen|antes de|antes del|caducid|conservar|refriger|lote\b|envas|reciclar|www|\.com|\.es\b|garantiz|garantid|garantit|fecha de|ver tapa|ver tampa|ver la tapa)/;
  function cleanToken(tk) {
    return tk.replace(/\d+(?:[.,]\d+)?\s*%/g, ' ').replace(/[*†=_~|<>«»"]/g, ' ')
      .replace(/\b(?:(?:procedente|proveniente|provenienti|procedentes|obtenid[oa]s?|ottenut[oa])\s+)?(?:da|de|d)\s+agricoltura\s+biologica|(?:(?:procedente|proveniente|provenienti|procedentes|obtenid[oa]s?)\s+)?de\s+agricultura\s+ecol[oó]gica|(?:procedente|proveniente)\s+de\s+cultivo\s+ecol[oó]gico|biologic[oa]|ecol[oó]gic[oa]|bio\b/gi, ' ')
      .replace(/^[^a-zA-ZÀ-ſ0-9]+|[^a-zA-ZÀ-ſ0-9]+$/g, '').replace(/\s+/g, ' ').trim();
  }
  function tokenize(seg) {
    var out = [], buf = '', depth = 0, pos = 1, parentPos = [];
    function push(p) {
      var c = cleanToken(buf); buf = '';
      var letters = (c.match(/[a-zA-ZÀ-ſ]/g) || []).length;
      if (letters >= 3 && letters / Math.max(c.length, 1) > 0.6 && !JUNK.test(fold(c))) out.push({ text: c, pos: p });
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
    return out.filter(function (t) { return !/^(?:ingredienti|ingredientes|contiene|di cui|de los cuales)$/i.test(t.text); });
  }

  /* ---------- correzione di piccoli errori di lettura ---------- */
  var VOCAB = null;
  function vocab() {
    if (VOCAB) return VOCAB;
    VOCAB = {};
    function add(src) { fold(src).split(/[^a-z]+/).forEach(function (w) { if (w.length >= 5) VOCAB[w] = 1; }); }
    INTOLS.forEach(function (i) { RULES[i].forEach(function (r) { add(r.re); }); });
    add(NEUTRAL.source);
    ['leche', 'lactosa', 'gluten', 'avena', 'harina', 'azucar', 'aceite', 'almendra', 'almendras', 'avellanas', 'garbanzos', 'lecitinas', 'aromas', 'pectina', 'estabilizante', 'proteina', 'cultivo', 'vegano', 'emulgentes', 'emulsionantes', 'espesante', 'vitaminas', 'jarabe', 'manteca', 'cacao', 'desgrasado', 'sal de calcio'].forEach(function (w) { VOCAB[w] = 1; });
    return VOCAB;
  }
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i; var rowMin = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      var t = prev; prev = cur; cur = t;
    }
    return prev[b.length];
  }
  function repairWord(w) {
    var V = vocab();
    if (w.length < 5 || V[w]) return w;
    var max = w.length >= 10 ? 2 : 1, best = null, tie = false, k;
    for (k in V) {
      if (Math.abs(k.length - w.length) > max) continue;
      var d = lev(w, k, max);
      if (d <= max) {
        if (!best || d < best.d) { best = { w: k, d: d }; tie = false; }
        else if (d === best.d && k !== best.w) tie = true;
      }
    }
    return best && !tie ? best.w : w;
  }
  function repairText(s, fixes) {
    return s.replace(/[a-z]{5,}/g, function (w) {
      var r = repairWord(w);
      if (r !== w && fixes) fixes.push([w, r]);
      return r;
    });
  }
  function recognized(s) {
    return NEUTRAL.test(s) || INTOLS.some(function (i) { return findMatches(RULES[i], s).length > 0; });
  }
  function garbledToken(s) {
    var words = s.split(' ').filter(Boolean);
    return words.some(function (w) { return (w.length >= 4 && !/[aeiouy]/.test(w)) || /[a-z][0-9]|[0-9][a-z]/.test(w); }) ||
      (words.length >= 4 && words.filter(function (w) { return w.length <= 2; }).length >= words.length / 2);
  }

  /* ---------- analisi ---------- */
  var LAC_FREE = /senza lattosio|sin lactosa|ni lactosa|e senza lattosio|sem lactose|delattosat\w*|lactose[ -]?free|privo di lattosio|libre de lactosa|exento de lactosa|0 ?% (?:di )?(?:lattosio|lactosa)|a ridotto contenuto di lattosio|bajo en lactosa|ad alta digeribilita/;
  var GLU_FREE = /senza glutine|sin gluten|sem gluten|gluten[ -]?free|privo di glutine|libre de gluten|exento de gluten|isento de gluten|naturalmente privo di glutine|naturalmente sin gluten|spiga barrata|espiga barrada/;

  function analyze(text, profile) {
    profile = profile || {};
    var levels = {
      fruttosio: levelOf(profile.fruttosio),
      lattosio: levelOf(profile.lattosio),
      glutine: profile.celiachia ? 4 : levelOf(profile.glutine)   // "celiachia" = vecchio profilo: equivale ad allergico
    };
    var active = INTOLS.filter(function (i) { return levels[i] > 0; });
    var sec = sectionize(text);
    var tokens = tokenize(sec.ingredients);
    var notes = [], alerts = [], fixes = [];
    var lacFree = LAC_FREE.test(sec.full), gluFree = GLU_FREE.test(sec.full);

    var result = { levels: levels, active: active, notes: notes, alerts: alerts, ingredients: [], byIntol: {}, unclassified: [], garbled: [], traces: [], overall: 'N', doubtful: false, textUsed: sec.ingredients };
    active.forEach(function (i) { result.byIntol[i] = { level: levels[i], color: 'G', items: [] }; });

    if (!tokens.length) { result.overall = active.length ? 'U' : 'N'; notes.push('Non sono riuscito a leggere una lista di ingredienti.'); return result; }
    var after = sec.full ? sec.full.slice(0, 600) : '';
    var cutShort = sec.header && tokens.length <= 2 && (after.slice(after.search(/ingred/) >= 0 ? after.search(/ingred/) : 0, 400).match(/,/g) || []).length >= 4;
    if (cutShort) notes.push('Attenzione: la lista sembra più lunga di quanto ho letto. Controlla "Testo letto" e correggilo se serve.');
    if (!sec.header) notes.push('Non ho trovato la parola "Ingredienti": ho analizzato tutto il testo letto.');
    if (lacFree && levels.lattosio > 0 && levels.lattosio < 4) notes.push('L\'etichetta dichiara "senza lattosio": i latticini sono considerati verdi. Controlla la dicitura sulla confezione.');
    if (lacFree && levels.lattosio === 4) notes.push('L\'etichetta dichiara "senza lattosio", ma per un profilo allergico questo non basta: conta il latte e le sue proteine.');
    if (gluFree && levels.glutine > 0) notes.push('L\'etichetta dichiara "senza glutine": gli ingredienti con glutine sono considerati verdi. Controlla il simbolo della spiga barrata.');

    tokens.forEach(function (tk) {
      var s = norm(tk.text);
      if (!recognized(s)) {
        var s2 = repairText(s, fixes);
        if (s2 !== s && recognized(s2)) s = s2;
      }
      var ing = { pos: tk.pos, text: tk.text, color: 'G', items: [] };
      var garbled = !recognized(s) && garbledToken(s);
      if (garbled) { result.garbled.push(tk.text); ing.garbled = true; }
      active.forEach(function (intol) {
        var lvl = levels[intol];
        var ms = findMatches(RULES[intol], s);
        if (!ms.length) {
          if (intol === 'fruttosio' && !garbled && !NEUTRAL.test(s) && s.length > 3) {
            ing.items.push({ intol: intol, color: 'Y', reason: 'Ingrediente non classificato nella tabella del fruttosio', unclassified: true });
            if (result.unclassified.indexOf(tk.text) < 0) result.unclassified.push(tk.text);
          }
          return;
        }
        ms.forEach(function (m) {
          var color = colorAt(m.rule, lvl), reason = m.rule.why;
          if (intol === 'fruttosio' && m.rule.produce) {
            var mod = MOD.exec(s);
            if (mod) { color = 'R'; reason = NAMES[(/^fr-(\w+)-/.exec(m.rule.id) || [0, 'frutta'])[1]] + ' in forma concentrata/trasformata ("' + mod[2] + '"): fruttosio molto più concentrato'; }
          }
          if (intol === 'fruttosio' && m.rule.sorb && lvl >= 3) {
            var sc = lvl === 4 ? 'R' : worst(color, 'Y');
            if (sc !== color) { color = sc; reason += ' — contiene sorbitolo (*): da valutare con questo profilo'; }
          }
          if (intol === 'lattosio' && lacFree && lvl < 4 && m.rule.id !== 'lat-lattosio') { color = 'G'; reason = 'Dichiarato "senza lattosio"'; }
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
      var trn = repairText(norm(sec.traces), null);
      active.forEach(function (intol) {
        var tr = TRACE_RULES[intol];
        if (!tr) return;
        var lvl = levels[intol];
        if (matchRule(tr, trn).length) {
          var color = colorAt(tr, lvl);
          if (intol === 'lattosio' && lacFree && lvl < 4) color = 'G';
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

    if (fixes.length) notes.push('Ho corretto piccoli errori di lettura (' + fixes.slice(0, 3).map(function (f) { return f[0] + ' → ' + f[1]; }).join(', ') + ').');
    // lettura dubbia: troppe parole senza senso o non classificabili
    var bad = result.garbled.length + (levels.fruttosio > 0 ? result.unclassified.length : 0);
    result.doubtful = cutShort || (tokens.length < 4 && !sec.header) || (tokens.length >= 3 && (result.garbled.length / tokens.length > 0.25 || bad / tokens.length > 0.4));
    if (result.garbled.length) notes.push('Non riesco a leggere: ' + result.garbled.slice(0, 4).join(', ') + '. Correggi il testo qui sotto o rifai la foto.');

    var overall = 'G';
    if (!active.length) overall = 'N';
    active.forEach(function (i) { overall = worst(overall, result.byIntol[i].color); });
    if (result.doubtful && overall !== 'R' && overall !== 'N') overall = 'D';
    result.overall = overall;
    return result;
  }

  // quanta parte del testo e' fatta di ingredienti che conosco (serve a scegliere il paragrafo giusto)
  function scoreText(text) {
    var toks = tokenize(sectionize(text).ingredients), known = 0;
    toks.forEach(function (tk) {
      var s = norm(tk.text);
      if (recognized(s) || recognized(repairText(s, null))) known++;
    });
    return { total: toks.length, known: known };
  }

  return { analyze: analyze, levelOf: levelOf, LEVEL_NAMES: LEVEL_NAMES, sectionize: sectionize, tokenize: tokenize, norm: norm, scoreText: scoreText, RULES: RULES };
});
