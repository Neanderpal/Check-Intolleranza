/* Check Intolleranza - interfaccia, fotocamera e lettura OCR */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var STORE_KEY = 'ci.profile.v2';
  var LANGS = ['spa+ita', 'spa', 'ita'];
  var INTOLS = [
    { key: 'fruttosio', name: 'Fruttosio' },
    { key: 'lattosio', name: 'Lattosio' },
    { key: 'glutine', name: 'Glutine' }
  ];
  var LEVEL_NAMES = Rules.LEVEL_NAMES;
  var LEVEL_HINT = [
    'Non controllo questa intolleranza.',
    'Evito solo gli ingredienti più problematici.',
    'Evito gli ingredienti problematici, tollero i casi limite.',
    'Evito anche i casi dubbi. Le tracce ("può contenere") sono un giallo.',
    'Evito tutto, comprese le tracce ("può contenere"), che diventano rosse.'
  ];

  /* ---------- profilo ---------- */
  var profile = { fruttosio: 0, lattosio: 0, glutine: 0, lang: 'spa+ita', guideW: 85, guideH: 40 };
  var hadSaved = false;

  function loadProfile() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { applyProfile(JSON.parse(raw)); hadSaved = true; }
    } catch (e) { /* senza storage: si parte da zero */ }
  }
  function applyProfile(p) {
    INTOLS.forEach(function (i) {
      var v = Number(p && p[i.key]);
      if (!isFinite(v)) v = 0;
      if (v > 4) v = v < 25 ? 0 : (v <= 50 ? 2 : 3);       // profilo vecchio, in percentuale
      profile[i.key] = Math.max(0, Math.min(4, Math.round(v)));
    });
    if (p && p.celiachia) profile.glutine = 4;                // vecchio "celiachia diagnosticata"
    delete profile.celiachia;
    profile.lang = (p && LANGS.indexOf(p.lang) >= 0) ? p.lang : 'spa+ita';
    var gw = Number(p && p.guideW), gh = Number(p && p.guideH);
    profile.guideW = isFinite(gw) && gw >= 30 && gw <= 100 ? gw : 85;
    profile.guideH = isFinite(gh) && gh >= 15 && gh <= 90 ? gh : 40;
  }
  // pizzico con due dita sul mirino: in orizzontale cambia la larghezza del riquadro, in verticale l'altezza
  function setupPinch() {
    var vf = $('viewfinder'), pts = {}, start = null;
    function list() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
    function span() {
      var a = list();
      return { dx: Math.abs(a[0].x - a[1].x), dy: Math.abs(a[0].y - a[1].y) };
    }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    vf.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { vf.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      if (list().length === 2) { var s0 = span(); start = { dx: s0.dx, dy: s0.dy, w: profile.guideW, h: profile.guideH }; }
    });
    vf.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (!start || list().length !== 2) return;
      var s1 = span();
      if (start.dx >= 40) profile.guideW = Math.round(clamp(start.w * s1.dx / start.dx, 30, 100));
      if (start.dy >= 40) profile.guideH = Math.round(clamp(start.h * s1.dy / start.dy, 15, 90));
      applyGuide();
    });
    function end(e) {
      delete pts[e.pointerId];
      if (start && list().length < 2) { start = null; saveProfile(); }
    }
    ['pointerup', 'pointercancel'].forEach(function (n) { vf.addEventListener(n, end); });
  }

  function applyGuide() {
    var vf = $('viewfinder');
    vf.style.setProperty('--gw', profile.guideW + '%'); vf.style.setProperty('--gh', profile.guideH + '%');
  }
  function saveProfile() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(profile)); hadSaved = true; } catch (e) { /* ignora */ }
  }

  function buildThermos() {
    var host = $('thermos');
    host.textContent = '';
    INTOLS.forEach(function (i) {
      var box = document.createElement('div'); box.className = 'thermo';
      var row = document.createElement('div'); row.className = 'row';
      var h = document.createElement('h2'); h.textContent = i.name;
      var val = document.createElement('span'); val.className = 'val'; val.id = 'val-' + i.key;
      row.appendChild(h); row.appendChild(val);
      var lvl = document.createElement('span'); lvl.id = 'lvl-' + i.key;
      var hint = document.createElement('p'); hint.className = 'small hint'; hint.id = 'hint-' + i.key;
      var rng = document.createElement('input');
      rng.type = 'range'; rng.min = 0; rng.max = 4; rng.step = 1; rng.id = 'rng-' + i.key;
      rng.setAttribute('aria-label', 'Livello di intolleranza al ' + i.key.toLowerCase());
      var scale = document.createElement('div'); scale.className = 'scale';
      ['neutrale', 'leggero', 'intollerante', 'molto', 'allergico'].forEach(function (t) { var s = document.createElement('span'); s.textContent = t; scale.appendChild(s); });
      box.appendChild(row); box.appendChild(lvl); box.appendChild(hint); box.appendChild(rng); box.appendChild(scale);
      host.appendChild(box);
      rng.addEventListener('input', function () {
        profile[i.key] = Number(rng.value); refreshThermos(); saveProfile(); onProfileChanged();
      });
    });
  }
  function refreshThermos() {
    INTOLS.forEach(function (i) {
      var level = Rules.levelOf(profile[i.key]);
      $('rng-' + i.key).value = level;
      $('val-' + i.key).textContent = '';
      var el = $('lvl-' + i.key);
      el.textContent = LEVEL_NAMES[level];
      el.className = 'lvl lv' + level;
      $('hint-' + i.key).textContent = LEVEL_HINT[level];
    });
    $('lang').value = profile.lang;
  }
  function onProfileChanged() { if (lastText !== null) showResult(lastText, lastRaw); }

  /* ---------- schede ---------- */
  function showTab(name) {
    var scan = name === 'scan';
    $('view-scan').hidden = !scan; $('view-profile').hidden = scan;
    $('tab-scan').setAttribute('aria-selected', String(scan));
    $('tab-profile').setAttribute('aria-selected', String(!scan));
    if (!scan) stopCamera();
    window.scrollTo(0, 0);
  }

  /* ---------- fotocamera ---------- */
  var stream = null, loopTimer = null, busy = false;
  var prevSmall = null, avgMotion = 99, stillSince = 0, lastCaptureAt = 0;
  // soglie dello scatto automatico (con la mano che trema serve un po' di tolleranza)
  var HOLD_MS = 800, MOTION_MAX = 10, SHARP_MIN = 25;

  function setStatus(t) { $('status').textContent = t; }
  function setDiag(t) { $('diag').textContent = t || ''; }

  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('Questo browser non permette di usare la fotocamera qui. Usa “Scegli una foto”.'); return;
    }
    setStatus('Chiedo l\'accesso alla fotocamera…');
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
    }).then(function (s) {
      stream = s;
      var v = $('video'); v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = s;
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      $('viewfinder').className = 'viewfinder live';
      $('btn-start').hidden = true; $('btn-shot').hidden = false; $('btn-stop').hidden = false;
      prevSmall = null; avgMotion = 99; stillSince = 0;
      setStatus('Inquadra la lista degli ingredienti dentro il riquadro e tieni fermo il telefono. Oppure premi “Scatta ora”.');
      loopTimer = setInterval(watch, 200);
    }).catch(function (err) {
      var denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      setStatus(denied
        ? 'Accesso alla fotocamera negato. Abilitalo nelle impostazioni di Safari per questo sito, oppure usa “Scegli una foto”.'
        : 'Non riesco ad aprire la fotocamera (' + (err && err.name || 'errore') + '). Usa “Scegli una foto”.');
    });
  }
  function stopCamera() {
    if (loopTimer) { clearInterval(loopTimer); loopTimer = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    var v = $('video'); v.srcObject = null;
    $('viewfinder').className = 'viewfinder';
    $('btn-start').hidden = false; $('btn-shot').hidden = true; $('btn-stop').hidden = true;
    $('hold').className = 'hold'; $('hold-bar').style.width = '0';
    setDiag('');
  }

  // porzione del video che si vede dentro il riquadro tratteggiato (il video e' ritagliato con "cover")
  function guideRect(v) {
    var box = $('viewfinder').getBoundingClientRect(), cw = box.width, ch = box.height;
    var vw = v.videoWidth, vh = v.videoHeight;
    var sc = Math.max(cw / vw, ch / vh), ox = (vw * sc - cw) / 2, oy = (vh * sc - ch) / 2;
    var gw = cw * profile.guideW / 100, gh = ch * profile.guideH / 100, gx = (cw - gw) / 2, gy = (ch - gh) / 2;
    var r = { sx: (gx + ox) / sc, sy: (gy + oy) / sc, sw: gw / sc, sh: gh / sc };
    r.sx = Math.max(0, r.sx); r.sy = Math.max(0, r.sy);
    r.sw = Math.min(vw - r.sx, r.sw); r.sh = Math.min(vh - r.sy, r.sh);
    return r;
  }

  var small = document.createElement('canvas'); small.width = 48; small.height = 36;
  var sctx = small.getContext('2d', { willReadFrequently: true });
  var mid = document.createElement('canvas'); mid.width = 320; mid.height = 240;
  var mctx = mid.getContext('2d', { willReadFrequently: true });

  function sharpness(vid, g) { // varianza del laplaciano sul riquadro
    mctx.drawImage(vid, g.sx, g.sy, g.sw, g.sh, 0, 0, mid.width, mid.height);
    var w = mid.width, h = mid.height, d = mctx.getImageData(0, 0, w, h).data;
    var gr = new Float32Array(w * h), i;
    for (i = 0; i < w * h; i++) gr[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    var sum = 0, sum2 = 0, n = 0, x, y, lap;
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
      lap = 4 * gr[y * w + x] - gr[y * w + x - 1] - gr[y * w + x + 1] - gr[(y - 1) * w + x] - gr[(y + 1) * w + x];
      sum += lap; sum2 += lap * lap; n++;
    }
    var mean = sum / n; return sum2 / n - mean * mean;
  }

  function watch() {
    var vid = $('video');
    if (busy || !stream || vid.readyState < 2 || !vid.videoWidth) return;
    var g = guideRect(vid);
    sctx.drawImage(vid, g.sx, g.sy, g.sw, g.sh, 0, 0, small.width, small.height);
    var d = sctx.getImageData(0, 0, small.width, small.height).data;
    var cur = new Uint8Array(small.width * small.height), i;
    for (i = 0; i < cur.length; i++) cur[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0;
    var motion = 30;
    if (prevSmall) { var s = 0; for (i = 0; i < cur.length; i++) s += Math.abs(cur[i] - prevSmall[i]); motion = s / cur.length; }
    prevSmall = cur;
    avgMotion = avgMotion > 90 ? motion : avgMotion * 0.5 + motion * 0.5; // media mobile: un tremolio isolato non azzera tutto
    var sharp = sharpness(vid, g);
    var now = Date.now();
    setDiag('movimento ' + avgMotion.toFixed(1) + ' (max ' + MOTION_MAX + ') · nitidezza ' + Math.round(sharp) + ' (min ' + SHARP_MIN + ')');
    if (now - lastCaptureAt < 2500) return;
    if (avgMotion >= MOTION_MAX) { stillSince = 0; setHold(0); setStatus('Tieni il telefono più fermo, oppure premi “Scatta ora”.'); return; }
    if (sharp < SHARP_MIN) { stillSince = 0; setHold(0); setStatus('Avvicinati all\'etichetta o aspetta che si metta a fuoco. Oppure premi “Scatta ora”.'); return; }
    if (!stillSince) stillSince = now;
    var p = Math.min(1, (now - stillSince) / HOLD_MS);
    setHold(p);
    setStatus('Tieni fermo…');
    if (p >= 1) { stillSince = 0; setHold(0); capture(); }
  }
  function setHold(p) {
    $('hold').className = 'hold' + (p > 0 ? ' on' : '');
    $('hold-bar').style.width = Math.round(p * 100) + '%';
  }

  /* ---------- acquisizione e pre-elaborazione ---------- */
  var work = $('work');
  // ritaglia la zona (sx,sy,sw,sh), la porta a una risoluzione adatta alla lettura e aumenta il contrasto
  // opt: { mode: 'lum' | 'min' | 'blue', rel: moltiplicatore della scala }
  function prepare(src, sx, sy, sw, sh, opt) {
    opt = opt || {};
    var k = sw < 1600 ? Math.min(2, 1600 / sw) : (sw > 2400 ? 2400 / sw : 1);
    if (opt.rel) k = Math.min(k * opt.rel, 2600 / sw);   // piccole variazioni di scala cambiano la segmentazione del lettore
    work.width = Math.max(1, Math.round(sw * k)); work.height = Math.max(1, Math.round(sh * k));
    var c = work.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(src, sx, sy, sw, sh, 0, 0, work.width, work.height);
    var img = c.getImageData(0, 0, work.width, work.height), d = img.data, n = d.length / 4, i;
    var hist = new Uint32Array(256);
    var mode = opt.mode || 'lum';
    for (i = 0; i < n; i++) {
      var r0 = d[i * 4], g0 = d[i * 4 + 1], b0 = d[i * 4 + 2];
      var gr = mode === 'min' ? Math.min(r0, g0, b0) : (mode === 'blue' ? b0 : ((r0 * 0.299 + g0 * 0.587 + b0 * 0.114) | 0));
      d[i * 4] = gr; hist[gr]++;
    }
    var lo = 0, hi = 255, acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.02) { lo = i; break; } }
    acc = 0;
    for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.02) { hi = i; break; } }
    var span = Math.max(40, hi - lo);
    for (i = 0; i < n; i++) {
      var v = Math.max(0, Math.min(255, ((d[i * 4] - lo) * 255) / span));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return work;
  }
  function capture() {
    var v = $('video');
    if (!v.videoWidth || busy) return;
    $('viewfinder').className = 'viewfinder live frozen';
    var g = guideRect(v);
    var snap = document.createElement('canvas'); snap.width = Math.round(g.sw); snap.height = Math.round(g.sh);
    snap.getContext('2d').drawImage(v, g.sx, g.sy, g.sw, g.sh, 0, 0, snap.width, snap.height);
    lastCaptureAt = Date.now();
    readImage(snap, '3');
  }

  /* ---------- OCR ---------- */
  var workerPromise = null, workerLang = null;
  function base(p) { return new URL(p, location.href).href; }
  function getWorker() {
    var lang = profile.lang || 'spa+ita';
    if (workerPromise && workerLang === lang) return workerPromise;
    if (workerPromise) { workerPromise.then(function (w) { return w.terminate(); }).catch(function () {}); }
    workerLang = lang;
    var p = Tesseract.createWorker(lang, 1, {
      workerPath: base('vendor/worker.min.js'),
      corePath: base('vendor/'),
      langPath: base('vendor/lang'),
      logger: function (m) {
        if (!m) return;
        if (m.status === 'recognizing text') { setProgress(0.15 + 0.85 * (m.progress || 0), curPass ? 'Sto rileggendo l\'etichetta (tentativo ' + (curPass + 1) + ')…' : 'Sto leggendo l\'etichetta…'); }
        else if (/load|init/.test(m.status || '')) { setProgress(0.05 + 0.1 * (m.progress || 0), 'Preparo il lettore (la prima volta ci mette un po\')…'); }
      }
    });
    workerPromise = p;
    p.catch(function () { if (workerPromise === p) workerPromise = null; });
    return p;
  }
  function setProgress(p, text) {
    $('progress-bar').style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%';
    if (text) $('progress-text').textContent = text;
  }

  // legge la foto fino a 3 volte con scale e canali diversi (il lettore e' sensibile a piccoli cambi)
  // e tiene quello in cui riconosco piu' ingredienti
  var PASSES = [{ mode: 'lum' }, { mode: 'min', rel: 1.5 }, { mode: 'lum', rel: 1.2 }];
  var curPass = 0;
  function quality(p) {
    var sc = Rules.scoreText(p.text || '');
    return { known: sc.known, total: sc.total, q: sc.known * (p.mode === 'intestazione' ? 1.5 : 1) - (sc.total - sc.known) * 0.3 };
  }
  function good(p, q) { return p.mode === 'intestazione' && q.known >= 5 && q.known / Math.max(1, q.total) >= 0.7; }
  // due candidati per ogni lettura: il paragrafo scelto dal layout e tutto il testo (cerca "Ingredientes:" da solo)
  function candidates(picked) {
    var arr = [picked], raw = picked.raw || '';
    if (raw && raw !== picked.text) arr.push({ text: raw, mode: Rules.sectionize(raw).header ? 'intestazione' : 'tutto', raw: raw });
    return arr;
  }

  function readImage(source, psm) {
    if (busy) return;
    busy = true;
    $('scan-input').hidden = true; $('result').hidden = true; $('progress').hidden = false;
    setProgress(0.02, 'Preparo il lettore…');
    var best = null;
    function pass(n, w) {
      curPass = n;
      var cv = prepare(source, 0, 0, source.naturalWidth || source.width, source.naturalHeight || source.height, PASSES[n]);
      return w.recognize(cv, {}, { text: true, blocks: true }).then(function (res) {
        var picked = Layout.pick((res && res.data) || {}, Rules), top = null;
        candidates(picked).forEach(function (c) {
          var q = quality(c);
          if (!top || q.q > top.q.q) top = { picked: c, q: q };
        });
        if (window.CI_DEBUG) console.log('pass', n, JSON.stringify(PASSES[n]), JSON.stringify(top.q), top.picked.mode, 'RAW:', (picked.raw || '').slice(0, 400).replace(/\n/g, ' / '), 'DIM', cv.width, cv.height);
        if (!best || top.q.q > best.q.q) best = top;
        if (!good(top.picked, top.q) && n + 1 < PASSES.length) {
          setProgress(0.15, 'Lettura difficile: provo un altro trattamento della foto…');
          return pass(n + 1, w);
        }
      });
    }
    getWorker().then(function (w) {
      return w.setParameters({ tessedit_pageseg_mode: psm || '3', preserve_interword_spaces: '1' }).then(function () { return pass(0, w); });
    }).then(function () {
      busy = false; $('progress').hidden = true;
      showResult(best.picked.text || '', best.picked.raw);
    }).catch(function (err) {
      busy = false; $('progress').hidden = true; $('scan-input').hidden = false;
      $('viewfinder').className = stream ? 'viewfinder live' : 'viewfinder';
      setStatus('La lettura non è riuscita (' + (err && (err.message || err)) + '). Riprova o usa “Scrivi gli ingredienti”.');
    });
  }

  function readFile(file) {
    if (!file) return;
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      readImage(img, '3');
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    };
    img.onerror = function () { URL.revokeObjectURL(url); setStatus('Non riesco ad aprire questa immagine.'); };
    img.src = url;
  }

  /* ---------- risultato ---------- */
  var lastText = null, lastRaw = null;
  var VERDICT = {
    G: { sym: '✓', title: 'Verde', sub: 'Non ho trovato ingredienti problematici per il tuo profilo.' },
    Y: { sym: '!', title: 'Giallo: da valutare', sub: 'C\'è qualcosa che dipende dalla tua tolleranza o che non riesco a classificare.' },
    R: { sym: '✕', title: 'Rosso: da evitare', sub: 'Contiene ingredienti problematici per il tuo profilo.' },
    N: { sym: '–', title: 'Nessuna intolleranza attiva', sub: 'Imposta almeno un livello diverso da "Neutrale" nella scheda Profilo.' },
    D: { sym: '?', title: 'Lettura dubbia', sub: 'Ho letto troppe parole poco chiare: non trovo problemi, ma non posso fidarmi. Correggi il testo qui sotto o rifai la foto da più vicino.' },
    U: { sym: '?', title: 'Non riesco a leggere', sub: 'Riprova con più luce, avvicinati e inquadra la lista degli ingredienti. Puoi anche correggere il testo qui sotto.' }
  };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function showResult(text, raw) {
    lastText = text; lastRaw = raw == null ? null : raw;
    stopCamera();
    $('scan-input').hidden = true; $('progress').hidden = true;
    var res = Rules.analyze(text, profile);
    var host = $('result'); host.textContent = '';
    host.hidden = false;

    var v = VERDICT[res.overall];
    var verdict = el('div', 'verdict v-' + res.overall);
    verdict.appendChild(el('div', 'dot', v.sym));
    var vt = el('div'); vt.appendChild(el('h2', null, v.title)); vt.appendChild(el('p', null, v.sub));
    verdict.appendChild(vt); host.appendChild(verdict);

    if (res.alerts.indexOf('sorbitolo') >= 0) host.appendChild(el('div', 'alert', '⚠ Contiene sorbitolo (E420) come ingrediente a parte.'));

    res.active.forEach(function (key) {
      var b = res.byIntol[key], name = INTOLS.filter(function (i) { return i.key === key; })[0].name;
      var card = el('div', 'card');
      var h = el('h3'); h.appendChild(el('span', 'pill ' + b.color)); h.appendChild(document.createTextNode(name));
      h.appendChild(el('span', 'lv', LEVEL_NAMES[b.level].toLowerCase()));
      card.appendChild(h);
      if (!b.items.length) card.appendChild(el('p', 'ok', res.overall === 'U' ? 'Nessun dato letto.' : (res.overall === 'D' ? 'Nessun problema trovato, ma la lettura è incerta.' : 'Nessun ingrediente problematico trovato.')));
      else {
        var ul = el('ul');
        b.items.sort(function (a, c) { return (c.color === 'R') - (a.color === 'R') || a.pos - c.pos; }).forEach(function (it) {
          var li = el('li');
          var head = (it.color === 'R' ? 'Rosso' : 'Giallo') + ' — ' + it.ingredient + (it.pos ? ' (ingrediente n. ' + it.pos + ')' : '');
          li.appendChild(el('b', null, head)); li.appendChild(el('span', null, it.reason));
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }
      host.appendChild(card);
    });

    if (res.ingredients.length) {
      var ic = el('div', 'card'); ic.appendChild(el('h3', null, 'Ingredienti letti'));
      var chips = el('div', 'chips');
      res.ingredients.forEach(function (g) {
        var c = el('span', 'chip ' + g.color); c.appendChild(el('i', null, g.pos + '.')); c.appendChild(document.createTextNode(g.text)); chips.appendChild(c);
      });
      ic.appendChild(chips);
      ic.appendChild(el('p', 'small', 'I colori mostrano il peggiore tra le tue intolleranze. L\'ordine è quello dell\'etichetta: più un ingrediente è in alto, più ce n\'è.'));
      host.appendChild(ic);
    }
    if (res.notes.length) {
      var nc = el('div', 'card'); var nl = el('ul', 'notes');
      res.notes.forEach(function (n) { nl.appendChild(el('li', null, n)); });
      nc.appendChild(nl); host.appendChild(nc);
    }

    var det = el('details', 'box'); det.open = res.overall === 'U' || res.overall === 'D';
    det.appendChild(el('summary', null, 'Testo letto (puoi correggerlo)'));
    var ta = el('textarea'); ta.rows = 7; ta.value = text; ta.id = 'edit-text'; ta.spellcheck = false;
    det.appendChild(ta);
    var b2 = el('button', 'secondary', 'Ricalcola'); b2.addEventListener('click', function () { showResult(ta.value, lastRaw); });
    det.appendChild(b2); host.appendChild(det);
    if (lastRaw && lastRaw.trim() && lastRaw.trim() !== text.trim()) {
      var det2 = el('details', 'box'); det2.appendChild(el('summary', null, 'Tutto il testo letto dalla foto'));
      var ta2 = el('textarea'); ta2.rows = 7; ta2.value = lastRaw; ta2.readOnly = true; det2.appendChild(ta2);
      var b3 = el('button', 'secondary', 'Usa questo testo'); b3.addEventListener('click', function () { showResult(lastRaw, lastRaw); });
      det2.appendChild(b3); host.appendChild(det2);
    }

    var again = el('div', 'actions'); var nb = el('button', 'primary', 'Nuova scansione');
    nb.addEventListener('click', newScan); again.appendChild(nb); host.appendChild(again);
    window.scrollTo(0, 0);
  }

  function newScan() {
    lastText = null; lastRaw = null;
    $('result').hidden = true; $('result').textContent = '';
    $('scan-input').hidden = false; $('paste-box').hidden = true;
    $('viewfinder').className = 'viewfinder';
    setStatus('');
    window.scrollTo(0, 0);
  }

  /* ---------- eventi ---------- */
  function init() {
    loadProfile(); buildThermos(); refreshThermos(); applyGuide();

    $('tab-scan').addEventListener('click', function () { showTab('scan'); });
    $('tab-profile').addEventListener('click', function () { showTab('profile'); });
    $('btn-start').addEventListener('click', startCamera);
    $('btn-stop').addEventListener('click', function () { stopCamera(); setStatus('Fotocamera spenta.'); });
    $('btn-shot').addEventListener('click', function () { if (!busy) capture(); });
    function onFile(e) { var f = e.target.files && e.target.files[0]; e.target.value = ''; readFile(f); }
    $('file').addEventListener('change', onFile);
    $('file-cam').addEventListener('change', onFile);
    setupPinch();
    $('btn-paste').addEventListener('click', function () { $('paste-box').hidden = !$('paste-box').hidden; });
    $('btn-paste-go').addEventListener('click', function () { showResult($('paste-text').value); });
    $('lang').addEventListener('change', function (e) { profile.lang = e.target.value; saveProfile(); });

    document.addEventListener('visibilitychange', function () { if (document.hidden) stopCamera(); });
    if (!hadSaved) showTab('profile');

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }
  init();
})();
