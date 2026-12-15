/*
 * Check Intolleranza - scelta del paragrafo degli ingredienti
 * Usa la posizione dei paragrafi letti dall'OCR per isolare la lista ingredienti:
 * ignora tabelle nutrizionali, altre colonne e altre lingue.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Layout = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HEADER = /(?:[il1]ngr[eé]d[il1]ent(?:[il1e]s?|s)?|zutaten)\s*[:;.\-]?/ig;
  var OTHER = /(informacion nutricional|valores? nutricional|valori nutrizional|informazioni nutrizional|por 100 ?g|per 100 ?g|energia|energy|conservar|consumir|caducidad|lote\b|elaborado|envasado|fabricado|alergenos|allergeni|puede contener|puo contenere)/;

  function fold(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function lineH(p) {
    var n = Math.max(1, (p.lines && p.lines.length) || 1);
    return Math.max(8, (p.bbox.y1 - p.bbox.y0) / n);
  }
  function overlapX(a, b) {
    var o = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    return o / Math.max(1, Math.min(a.x1 - a.x0, b.x1 - b.x0));
  }
  // q continua p (stessa colonna, subito sotto)?
  function follows(p, q) {
    if (!p.bbox || !q.bbox) return false;
    var gap = q.bbox.y0 - p.bbox.y1;
    return overlapX(p.bbox, q.bbox) > 0.5 && gap > -6 && gap < lineH(p) * 2.2;
  }

  function pick(data, Rules) {
    var raw = (data && data.text) || '';
    var paras = [];
    ((data && data.blocks) || []).forEach(function (b) {
      (b.paragraphs || []).forEach(function (p) {
        var t = (p.text || '').replace(/\s+/g, ' ').trim();
        if (t && p.bbox) paras.push({ text: t, bbox: p.bbox, lines: p.lines || [], used: false });
      });
    });
    if (!paras.length) return { text: raw, mode: 'tutto', raw: raw };

    var cands = [];
    paras.forEach(function (p) {
      var heads = [], m;
      HEADER.lastIndex = 0;
      while ((m = HEADER.exec(p.text)) !== null) heads.push(m.index);
      heads.forEach(function (start, hi) {
        var end = hi + 1 < heads.length ? heads[hi + 1] : p.text.length;
        var text = p.text.slice(start, end);
        // se questa intestazione e' l'ultima del paragrafo, il testo continua nei paragrafi sotto
        if (hi === heads.length - 1) {
          var last = p, guard = 0, found = true;
          while (found && guard++ < 12) {
            found = false;
            for (var k = 0; k < paras.length; k++) {
              var q = paras[k];
              if (q === p || q.used || q === last) continue;
              HEADER.lastIndex = 0;
              if (HEADER.test(q.text) || OTHER.test(fold(q.text).slice(0, 40))) continue;
              if (follows(last, q)) { text += ' ' + q.text; last = q; found = true; break; }
            }
          }
        }
        if (/^\S+\s+d[ei]\s+orig/i.test(fold(text))) return;   // slogan tipo "ingredientes de origen vegetal"
        cands.push({ text: text });
      });
    });

    function score(t) {
      var s = Rules.scoreText(t);
      return { ratio: s.total ? s.known / s.total : 0, total: s.total };
    }
    var best = null;
    cands.forEach(function (c) {
      var s = score(c.text); c.ratio = s.ratio; c.total = s.total;
      if (c.total >= 2 && (!best || c.ratio > best.ratio + 0.05 || (Math.abs(c.ratio - best.ratio) <= 0.05 && c.total > best.total))) best = c;
    });
    if (best) return { text: best.text, mode: 'intestazione', raw: raw, ratio: best.ratio };

    // nessuna intestazione: il paragrafo che sembra piu' una lista di ingredienti
    var bp = null;
    paras.forEach(function (p) {
      var s = score(p.text); p.ratio = s.ratio; p.total = s.total;
      if (p.total >= 3 && p.ratio >= 0.5 && (!bp || p.ratio * p.total > bp.ratio * bp.total)) bp = p;
    });
    if (bp) return { text: bp.text, mode: 'paragrafo', raw: raw, ratio: bp.ratio };
    return { text: raw, mode: 'tutto', raw: raw };
  }

  return { pick: pick };
});
