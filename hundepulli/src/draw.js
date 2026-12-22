/* Drawings for the pattern, all as inline SVG strings, computed from Pattern.compute() so they follow
 * the user's measurements:
 *   schematic(r)      sweater seen from above (back) and from below (belly), with cm and stitch counts
 *   map(r, cur, opt)  "Rundenkarte": every round unrolled, viewed from the outside, current round marked
 *   band(r, i)        division of one round into its parts, in knitting order, with stitch markers
 *   chart(r, row)     herringbone chart in standard notation (read right to left, row 1 at the bottom)
 *   rounding(r)       stepped bind-offs of the rounded tail end
 * Conventions follow printed patterns: empty square = knit, dash = purl. */
const Draw = (() => {
  'use strict';
  const COL = {
    collar: '#d8cfc2', S: '#c9d8e3', W: '#e7b394', G: '#e3cf8a', B: '#eee6da', P: '#c9d8e3', X: '#efe0ad',
    off: '#c0392b', panel: '#b5a38d', line: '#8c7f72', ink: '#3b3530', muted: '#857a70', cur: '#b45f3c',
  };
  const SHORT = { S: 'Bauch', W: 'Keil', G: 'Seite', B: 'Rücken', P: 'Bauch', X: 'neu', F: 'Fischgrät' };
  const NAME = { collar: 'Kragen', S: 'Bauchseite', W: 'Brustkeil', G: 'Seitenkeil', B: 'Rücken', P: 'Bauchteil', X: 'neu angeschlagen' };
  const f1 = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Shared SVG defs: arrow heads and the two diagonal hatchings of the herringbone strips.
  const DEFS = '<defs>' +
    '<marker id="ar" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L6,3 L0,6 Z" fill="' + COL.cur + '"/></marker>' +
    '<pattern id="hA" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#efe7da"/><path d="M-1,7 L7,-1" stroke="' + COL.panel + '" stroke-width="1.6"/></pattern>' +
    '<pattern id="hB" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#efe7da"/><path d="M-1,-1 L7,7" stroke="' + COL.panel + '" stroke-width="1.6"/></pattern>' +
    '<pattern id="offh" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#f7d9d4"/><path d="M0,5 L5,0" stroke="' + COL.off + '" stroke-width="1"/></pattern>' +
    '</defs>';

  /** Dimension line with arrow heads and a label. vertical: label rotated beside the line. */
  function dim(x1, y1, x2, y2, label, vertical) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const t = vertical
      ? '<text x="' + (mx - 5) + '" y="' + my + '" transform="rotate(-90 ' + (mx - 5) + ' ' + my + ')" text-anchor="middle">' + esc(label) + '</text>'
      : '<text x="' + mx + '" y="' + (my - 4) + '" text-anchor="middle">' + esc(label) + '</text>';
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + COL.cur + '" stroke-width="1" marker-start="url(#ar)" marker-end="url(#ar)"/>' + t;
  }

  /** Herringbone panel as strips with alternating hatching (A and B), clipped to a rectangle. */
  function panelRect(x, y, w, h, strips) {
    let out = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#efe7da" stroke="' + COL.panel + '"/>';
    const sw = w / strips;
    for (let k = 0; k < strips; k++) {
      out += '<rect x="' + (x + k * sw + 1) + '" y="' + (y + 1) + '" width="' + (sw - 2) + '" height="' + (h - 2) + '" fill="url(#' + (k % 2 ? 'hB' : 'hA') + ')"/>';
    }
    return out;
  }

  // ---------- 1. schematic: top and bottom view ----------
  function schematic(r) {
    const { v, n } = r;
    const sc = v.stitches10 / 10, rc = v.rows10 / 10;
    const s = Math.min(6, 150 / (v.chest / 2), 300 / (v.collar + v.back));   // px per cm
    const top = 40, y1 = top + v.collar * s, y2 = y1 + v.neckToLeg * s;
    const yB = y2 + v.legToBellyEnd * s;                                       // end of belly panel
    const roundLen = (n.Er + 1) / rc + 2.5;                                    // rounding + rear rib edge
    const yR = y1 + (v.back - roundLen) * s, yE = y1 + v.back * s;
    const hn = v.neck / 4 * s, hc = v.chest / 4 * s;                          // half widths (flat = half circumference)
    const yi = i => y1 + i / rc * s;                                           // y of round i after the collar

    /** Outline of the body below the collar; full = with the rounded back end. */
    const outline = (cx, toY) => {
      const p = 'M' + (cx - hn) + ',' + y1 + ' C' + (cx - hn) + ',' + (y1 + (y2 - y1) * 0.6) + ' ' + (cx - hc) + ',' + (y2 - (y2 - y1) * 0.3) + ' ' + (cx - hc) + ',' + y2;
      if (toY) return p + ' L' + (cx - hc) + ',' + toY + ' L' + (cx + hc) + ',' + toY + ' L' + (cx + hc) + ',' + y2 +
        ' C' + (cx + hc) + ',' + (y2 - (y2 - y1) * 0.3) + ' ' + (cx + hn) + ',' + (y1 + (y2 - y1) * 0.6) + ' ' + (cx + hn) + ',' + y1 + ' Z';
      return p + ' L' + (cx - hc) + ',' + yR + ' C' + (cx - hc) + ',' + (yE - (yE - yR) * 0.05) + ' ' + (cx - hc * 0.55) + ',' + yE + ' ' + cx + ',' + yE +
        ' C' + (cx + hc * 0.55) + ',' + yE + ' ' + (cx + hc) + ',' + (yE - (yE - yR) * 0.05) + ' ' + (cx + hc) + ',' + yR +
        ' L' + (cx + hc) + ',' + y2 + ' C' + (cx + hc) + ',' + (y2 - (y2 - y1) * 0.3) + ' ' + (cx + hn) + ',' + (y1 + (y2 - y1) * 0.6) + ' ' + (cx + hn) + ',' + y1 + ' Z';
    };
    const collar = cx => '<rect x="' + (cx - hn) + '" y="' + top + '" width="' + (2 * hn) + '" height="' + (y1 - top) + '" fill="' + COL.collar + '" stroke="' + COL.line + '"/>' +
      ribLines(cx - hn, top, 2 * hn, y1 - top);

    const ax = 34 + hc, bx = ax + 2 * hc + 46;                                 // centres of the two figures
    const W = bx + hc + 30, H = yE + 34;
    let o = '<svg class="schema" viewBox="0 0 ' + W + ' ' + H + '" font-size="10" fill="' + COL.ink + '">';

    // --- top view (back) ---
    o += '<text x="' + ax + '" y="14" text-anchor="middle" font-weight="700" font-size="12">Oberseite (Rücken)</text>';
    o += collar(ax) + '<path d="' + outline(ax) + '" fill="' + COL.B + '" stroke="' + COL.line + '"/>';
    const pw = Math.min(n.Pw / sc * s / 2 * 1.15, hc * 1.6);                   // panel width as seen from above
    o += panelRect(ax - pw / 2, yi(n.fs), pw, yi(n.fe) - yi(n.fs), n.strips);
    o += '<circle cx="' + ax + '" cy="' + yi(n.hIdx) + '" r="' + Math.max(4, n.H / sc * s / 4) + '" fill="#fff" stroke="' + COL.line + '" stroke-width="1.5"/>';
    o += '<text x="' + ax + '" y="' + (yi(n.hIdx) - 9) + '" text-anchor="middle" font-size="9">Leinenloch</text>';
    o += '<text x="' + ax + '" y="' + (yi(n.fe) + 11) + '" text-anchor="middle" font-size="9">Fischgrät-Feld</text>';
    o += '<text x="' + ax + '" y="' + (yE - 6) + '" text-anchor="middle" font-size="9">Blende 2,5 cm</text>';
    o += dim(ax - hc, yE + 22, ax + hc, yE + 22, 'Brust ' + f1(v.chest) + ' cm · ' + n.C + ' M');
    o += dim(ax - hn, top - 8, ax + hn, top - 8, 'Hals ' + f1(v.neck) + ' cm · ' + n.N + ' M');
    o += dim(ax + hc + 14, y1, ax + hc + 14, yE, 'Rückenlänge ' + f1(v.back) + ' cm', true);
    o += dim(ax - hc - 12, top, ax - hc - 12, y1, 'Kragen ' + f1(v.collar), true);

    // --- bottom view (belly) ---
    o += '<text x="' + bx + '" y="14" text-anchor="middle" font-weight="700" font-size="12">Unterseite (Bauch)</text>';
    o += '<path d="' + outline(bx) + '" fill="' + COL.collar + '" stroke="' + COL.line + '" stroke-dasharray="4 3"/>';   // back seen from inside
    o += '<text x="' + bx + '" y="' + ((yB + yE) / 2 + 10) + '" text-anchor="middle" font-size="9" fill="' + COL.muted + '">offen: Rücken von innen</text>';
    o += collar(bx) + '<path d="' + outline(bx, yB) + '" fill="' + COL.P + '" stroke="' + COL.line + '"/>';
    const halfP = n.P / sc * s / 2, halfW = n.W / sc * s / 2;
    o += '<path d="M' + bx + ',' + y1 + ' L' + (bx - halfW) + ',' + y2 + ' L' + (bx + halfW) + ',' + y2 + ' Z" fill="' + COL.W + '" stroke="' + COL.line + '"/>';
    o += '<text x="' + bx + '" y="' + (y2 - 6) + '" text-anchor="middle" font-size="9">Brustkeil</text>';
    // leg holes: horizontal slits at the leg line, at the sides of the belly panel
    const lw = Math.min(n.L / sc * s, hc - halfP), lcx = halfP + lw / 2;
    for (const sg of [-1, 1]) {
      o += '<ellipse cx="' + (bx + sg * lcx) + '" cy="' + (y2 + 6) + '" rx="' + (lw / 2) + '" ry="7" fill="#fff" stroke="' + COL.ink + '" stroke-width="2"/>';
    }
    o += '<text x="' + (bx + lcx) + '" y="' + (y2 + 24) + '" text-anchor="middle" font-size="9">Beinloch</text>';
    o += '<text x="' + bx + '" y="' + ((y2 + yB) / 2 + 2) + '" text-anchor="middle" font-size="9">Bauchteil</text>';
    o += '<line x1="' + (bx - hc) + '" y1="' + yB + '" x2="' + (bx + hc) + '" y2="' + yB + '" stroke="' + COL.ink + '" stroke-width="2"/>';
    o += '<text x="' + bx + '" y="' + (yB - 5) + '" text-anchor="middle" font-size="9">Bauchende (mit Blende)</text>';
    o += dim(bx - halfP, (y2 + yB) / 2 + 14, bx + halfP, (y2 + yB) / 2 + 14, f1(v.chestWidth) + ' cm');
    o += dim(bx + hc + 14, y1, bx + hc + 14, y2, f1(v.neckToLeg) + ' cm', true);
    o += dim(bx + hc + 14, y2, bx + hc + 14, yB, f1(v.legToBellyEnd) + ' cm', true);
    return o + '</svg>';
  }

  /** Thin vertical lines that suggest 2x2 rib. */
  function ribLines(x, y, w, h) {
    let o = '';
    for (let k = 4; k < w; k += 4) o += '<line x1="' + (x + k) + '" y1="' + (y + 1) + '" x2="' + (x + k) + '" y2="' + (y + h - 1) + '" stroke="#bcb0a1" stroke-width=".6"/>';
    return o;
  }

  // ---------- 2. round map: every round unrolled, seen from the outside ----------
  /** Positions of the parts of row i, centred on the middle of the back, mirrored (view from outside,
   *  knitting runs from right to left). Returns [{key, a, b, off}] in stitches, a < b. */
  function rowSpans(r, i) {
    const l = r.layout(i);
    const total = l.parts.reduce((a, x) => a + x.n, 0);
    let pos = 0, c0 = 0;
    const segs = [];
    for (const p of l.parts) {
      if (p.key === 'B' && !c0) c0 = pos + p.n / 2;
      segs.push({ key: p.key, a: pos, b: pos + p.n, off: !!p.off });
      pos += p.n;
    }
    if (l.parts[0].key === 'collar') c0 = total / 2;
    const out = [];
    for (const sg of segs) {
      let a = sg.a - c0, b = sg.b - c0;
      // wrap the parts before the back half-way round so that the cut runs through the belly centre
      if (b <= -total / 2) { a += total; b += total; }
      else if (a < -total / 2) { out.push({ key: sg.key, a: a + total, b: total / 2, off: sg.off }); a = -total / 2; }
      out.push({ key: sg.key, a, b, off: sg.off });
    }
    // rounding: bind-offs from the start (cutA) and the end (cutB) of the flat row
    if (l.flat && (l.cutA || l.cutB)) {
      const lo = -total / 2 + l.cutA, hi = total / 2 - l.cutB;
      return out.map(sg => ({ ...sg, a: Math.max(sg.a, lo), b: Math.min(sg.b, hi) })).filter(sg => sg.b > sg.a)
        .map(sg => ({ key: sg.key, a: -sg.b, b: -sg.a, off: sg.off }));
    }
    return out.map(sg => ({ key: sg.key, a: -sg.b, b: -sg.a, off: sg.off }));
  }

  function map(r, cur, opt) {
    opt = opt || {};
    const { v, n } = r;
    const cw = 100 / v.stitches10, rh = 100 / v.rows10;          // size of a stitch in mm
    const rows = [];                                              // [index, spans] for every collar round and body row
    for (let k = 1; k <= n.K; k++) rows.push([k - n.K - 1, rowSpans(r, 0)]);
    for (let i = 1; i <= n.T; i++) rows.push([i, rowSpans(r, i)]);
    const maxHalf = Math.max(...rows.map(([, sp]) => Math.max(...sp.map(s => Math.max(-s.a, s.b)))));
    const left = opt.small ? 8 : 92, cx = left + maxHalf * cw + 4;
    const W = cx + maxHalf * cw + (opt.small ? 8 : 70), H = rows.length * rh + 30;
    const y = k => 20 + k * rh;                                   // k = position in rows[]
    let o = '<svg class="' + (opt.small ? 'map small' : 'map') + '" viewBox="0 0 ' + W + ' ' + H + '" font-size="' + (opt.small ? 14 : 10) + '" fill="' + COL.ink + '">';

    // Merge rows with identical geometry into one rectangle per part.
    let k = 0;
    while (k < rows.length) {
      const sig = JSON.stringify(rows[k][1]);
      let e = k + 1;
      while (e < rows.length && JSON.stringify(rows[e][1]) === sig && !rows[e][1].some(s => s.off)) e++;
      for (const s of rows[k][1]) {
        const fill = s.off ? 'url(#offh)' : COL[s.key];
        o += '<rect x="' + (cx + s.a * cw) + '" y="' + y(k) + '" width="' + ((s.b - s.a) * cw) + '" height="' + ((e - k) * rh + 0.3) + '" fill="' + fill + '"' +
          (s.off ? ' stroke="' + COL.off + '" stroke-width=".8"' : '') + '/>';
      }
      k = e;
    }
    // part borders = stitch markers: draw a thin line between neighbouring parts for every body row
    let marks = '';
    rows.forEach(([i, sp], kk) => {
      if (i < 1) return;
      sp.forEach((s, j) => { if (j) marks += 'M' + (cx + s.a * cw) + ',' + y(kk) + 'v' + rh; });
    });
    o += '<path d="' + marks + '" stroke="' + COL.line + '" stroke-width=".5" fill="none"/>';
    // herringbone panel and leash hole
    const row = i => n.K + i - 1;                                  // rows[] position of body index i
    const pa = n.Pw / 2;
    o += panelRect(cx - pa * cw, y(row(n.fs)), n.Pw * cw, (n.fe - n.fs + 1) * rh, n.strips);
    o += '<ellipse cx="' + cx + '" cy="' + y(row(n.hIdx) + 1) + '" rx="' + (n.H * cw / 2) + '" ry="' + (rh * 1.2) + '" fill="#fff" stroke="' + COL.ink + '" stroke-width=".8"/>';
    o += '<line x1="' + cx + '" y1="' + y(0) + '" x2="' + cx + '" y2="' + y(rows.length) + '" stroke="' + COL.muted + '" stroke-width=".5" stroke-dasharray="2 3"/>';

    if (!opt.small) {
      // section labels on the left, with their round numbers
      const secs = [[0, n.K, 'Kragen', 'Rd 1–' + n.K], [row(1), row(n.Ar) + 1, 'Schulter', 'Rd 1–' + n.Ar], [row(n.legOff), row(n.legOn) + 1, 'Beinlöcher', 'Rd ' + n.legOff + '–' + n.legOn],
        [row(n.legOn) + 1, row(n.flat1), 'Körper', 'bis Rd ' + (n.flat1 - 1)], [row(n.flat1), row(n.rStart), 'Rücken in Reihen', 'R 1–' + (n.rStart - n.flat1)],
        [row(n.rStart), row(n.T) + 1, 'Rundung', 'R ' + (n.rStart - n.flat1 + 1) + '–' + (n.T - n.flat1 + 1)]];
      for (const [a, b, name, sub] of secs) {
        const ym = (y(a) + y(b)) / 2;
        o += '<line x1="4" y1="' + y(a) + '" x2="' + (left - 6) + '" y2="' + y(a) + '" stroke="' + COL.line + '" stroke-width=".5"/>';
        o += '<text x="6" y="' + (ym - 1) + '" font-weight="700">' + esc(name) + '</text><text x="6" y="' + (ym + 10) + '" fill="' + COL.muted + '" font-size="9">' + esc(sub) + '</text>';
      }
      o += '<text x="' + cx + '" y="12" text-anchor="middle" font-size="9" fill="' + COL.muted + '">Rückenmitte</text>';
      o += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9" fill="' + COL.muted + '">← Strickrichtung</text>';
      o += '<text x="' + (cx - maxHalf * cw) + '" y="' + (H - 6) + '" font-size="9" fill="' + COL.muted + '">Bauchmitte</text>';
      o += '<text x="' + (cx + maxHalf * cw) + '" y="' + (H - 6) + '" text-anchor="end" font-size="9" fill="' + COL.muted + '">Bauchmitte</text>';
    }
    // current round
    if (cur !== undefined && cur !== null) {
      const kk = cur < 1 ? n.K + cur : row(cur);                  // collar rounds are passed as -K..-1
      const yy = y(kk) + rh / 2;
      o += '<line x1="' + (opt.small ? 0 : left - 4) + '" y1="' + yy + '" x2="' + W + '" y2="' + yy + '" stroke="' + COL.cur + '" stroke-width="' + (opt.small ? 4 : 2) + '"/>';
      if (!opt.small) o += '<text x="' + (W - 4) + '" y="' + (yy - 4) + '" text-anchor="end" fill="' + COL.cur + '" font-weight="700">du bist hier</text>';
    }
    return o + '</svg>';
  }

  /** Legend for the map and the band. */
  function legend() {
    const item = (fill, t) => '<span class="lg"><i style="background:' + fill + '"></i>' + t + '</span>';
    return '<div class="legend">' + item(COL.collar, 'Kragen') + item(COL.S, 'Bauch') + item(COL.W, 'Brustkeil') + item(COL.G, 'Seitenkeil') +
      item(COL.B, 'Rücken') + item(COL.X, 'neu angeschlagen') + item('repeating-linear-gradient(45deg,#efe7da 0 3px,#b5a38d 3px 5px)', 'Fischgrät') +
      item('repeating-linear-gradient(45deg,#f7d9d4 0 3px,#c0392b 3px 4px)', 'abketten') + '</div>';
  }

  // ---------- 3. band: one round in knitting order ----------
  function band(r, i) {
    const { n } = r;
    const l = r.layout(i);
    const parts = [];
    for (const p of l.parts) {
      if (p.key === 'B' && i >= n.fs && i <= n.fe) {      // show the herringbone panel inside the back
        parts.push({ key: 'B', n: n.pl, label: 'Rücken' }, { key: 'F', n: n.Pw, label: 'Fischgrät' }, { key: 'B', n: n.pr, label: 'Rücken' });
      } else parts.push({ key: p.key, n: p.n, off: p.off, label: p.key === 'collar' ? 'Kragen 2 re, 2 li' : NAME[p.key] });
    }
    if (l.flat && (l.cutA || l.cutB)) { parts[0] = { ...parts[0], n: parts[0].n - l.cutA }; parts[parts.length - 1] = { ...parts[parts.length - 1], n: parts[parts.length - 1].n - l.cutB }; }
    const live = parts.filter(p => p.n > 0);
    // Width: proportional, but every part at least 34 px so the numbers stay readable.
    const total = 340, minW = 34;
    const raw = live.map(p => p.n), sum = raw.reduce((a, b) => a + b, 0);
    let ws = raw.map(x => Math.max(minW, x / sum * total));
    const k = total / ws.reduce((a, b) => a + b, 0); ws = ws.map(x => x * k);
    let o = '<svg class="band" viewBox="0 0 ' + (total + 8) + ' 66" font-size="10" fill="' + COL.ink + '">';
    o += '<text x="4" y="9" font-size="8.5" fill="' + COL.muted + '">' + (l.flat ? 'Reihenanfang (Hinreihe)' : 'Rundenbeginn') + ' → Strickrichtung →</text>';
    let x = 4;
    live.forEach((p, j) => {
      const fill = p.off ? 'url(#offh)' : p.key === 'F' ? 'url(#hA)' : COL[p.key];
      o += '<rect x="' + x + '" y="20" width="' + ws[j] + '" height="26" fill="' + fill + '" stroke="' + COL.line + '" stroke-width=".6"/>';
      o += '<text x="' + (x + ws[j] / 2) + '" y="37" text-anchor="middle" font-weight="700">' + p.n + '</text>';
      const name = p.off ? (ws[j] < 50 ? 'abk.' : 'abketten') : ws[j] < 60 ? (SHORT[p.key] || p.label) : p.label;
      o += '<text x="' + (x + ws[j] / 2) + '" y="58" text-anchor="middle" font-size="8.5">' + esc(name) + '</text>';
      if (j) o += '<path d="M' + x + ',19 l-3,-5 h6 Z" fill="' + COL.cur + '"/>';   // stitch marker
      x += ws[j];
    });
    return o + '</svg>';
  }

  // ---------- 4. herringbone chart (standard notation) ----------
  function chart(r, hlRow) {
    const rows = r.chart, cols = rows[0].length, c = 13, left = 4, top = 26;
    const W = left + cols * c + 26, H = top + 8 * c + 30;
    let o = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" width="' + (W * 1.15) + '" font-size="9" fill="' + COL.ink + '">';
    // strip labels: chart column x shows stitch (cols-1-x) in knitting order
    for (let s = 0; s < r.n.strips; s++) {
      const firstK = 1 + s * 9, xRight = left + (cols - 1 - firstK) * c + c, xLeft = xRight - 8 * c;
      o += '<path d="M' + (xLeft + 1) + ',' + (top - 4) + ' v-4 h' + (8 * c - 2) + ' v4" fill="none" stroke="' + COL.muted + '"/>';
      o += '<text x="' + (xLeft + 4 * c) + '" y="' + (top - 11) + '" text-anchor="middle" font-weight="700">Streifen ' + (s % 2 ? 'B' : 'A') + '</text>';
    }
    rows.forEach((row, ri) => {
      const y = top + (7 - ri) * c;
      row.forEach((st, k) => {
        const x = left + (cols - 1 - k) * c;
        const sep = (k % 9) === 0;
        o += '<rect x="' + x + '" y="' + y + '" width="' + c + '" height="' + c + '" fill="' + (sep ? '#f3ede3' : '#fff') + '" stroke="#9c9084" stroke-width=".6"/>';
        if (st === 'p') o += '<line x1="' + (x + 3) + '" y1="' + (y + c / 2) + '" x2="' + (x + c - 3) + '" y2="' + (y + c / 2) + '" stroke="' + COL.ink + '" stroke-width="1.6"/>';
      });
      if (hlRow === ri + 1) o += '<rect x="' + (left - 1) + '" y="' + (y - 1) + '" width="' + (cols * c + 2) + '" height="' + (c + 2) + '" fill="rgba(180,95,60,.22)" stroke="' + COL.cur + '" stroke-width="2"/>';
      o += '<text x="' + (left + cols * c + 5) + '" y="' + (y + 9.5) + '"' + (hlRow === ri + 1 ? ' fill="' + COL.cur + '" font-weight="700"' : '') + '>' + (ri + 1) + '</text>';
    });
    // repeat bracket of 8 rows on the right side and the reading direction
    o += '<text x="' + left + '" y="' + (top + 8 * c + 13) + '" fill="' + COL.muted + '">← jede Runde von rechts nach links lesen · Rundenbeginn des Felds rechts</text>';
    o += '<text x="' + left + '" y="' + (top + 8 * c + 25) + '" fill="' + COL.muted + '">Reihe 1–8 wiederholen · grau hinterlegt = Trennmasche</text>';
    return o + '</svg>';
  }

  function chartLegend() {
    return '<div class="legend"><span class="lg"><i class="sym"></i>rechte M</span><span class="lg"><i class="sym p"></i>linke M</span>' +
      '<span class="lg">Rückreihen: stricken, wie die M erscheinen</span></div>';
  }

  // ---------- 5. rounding: stepped bind-offs at the tail end ----------
  function rounding(r) {
    const { n } = r;
    const before = 3, rowsN = n.Er + 1 + before, cw = 3.2, rh = 9, top = 16, cx = 200;
    const W = 400, H = top + rowsN * rh + 22;
    let o = '<svg class="round" viewBox="0 0 ' + W + ' ' + H + '" font-size="8.5" fill="' + COL.ink + '">';
    let cutA = 0, cutB = 0;
    for (let j = -before; j <= n.Er; j++) {
      const off = j >= 0 ? n.rounding[j] : 0, rs = (n.rStart + j - n.flat1) % 2 === 0;   // right-side rows start at the right edge (view from outside)
      const left = cx - (n.F / 2 - cutB) * cw, right = cx + (n.F / 2 - cutA) * cw;
      const y = top + (j + before) * rh, last = j === n.Er;
      o += '<rect x="' + left + '" y="' + y + '" width="' + (right - left) + '" height="' + rh + '" fill="' + (last ? '#f7d9d4' : COL.B) + '" stroke="' + COL.line + '" stroke-width=".4"/>';
      if (off && !last) {
        const xa = rs ? right - off * cw : left;
        o += '<rect x="' + xa + '" y="' + y + '" width="' + (off * cw) + '" height="' + rh + '" fill="url(#offh)" stroke="' + COL.off + '" stroke-width=".6"/>';
        o += '<text x="' + (rs ? right + 4 : left - 4) + '" y="' + (y + 7) + '" text-anchor="' + (rs ? 'start' : 'end') + '" fill="' + COL.off + '">' + off + '</text>';
        if (rs) cutA += off; else cutB += off;
      }
      if (last) o += '<text x="' + cx + '" y="' + (y + 7) + '" text-anchor="middle" fill="' + COL.off + '">letzte Reihe: alle ' + off + ' M abketten</text>';
      o += '<text x="4" y="' + (y + 7) + '" fill="' + COL.muted + '">R ' + (n.rStart + j - n.flat1 + 1) + '</text>';
    }
    o += '<text x="' + cx + '" y="10" text-anchor="middle" fill="' + COL.muted + '">Ansicht von außen · rot = am Reihenanfang abketten (Zahl = Maschen)</text>';
    o += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle" fill="' + COL.muted + '">Hinreihen beginnen rechts, Rückreihen links</text>';
    return o + '</svg>';
  }

  /** One hidden SVG with the shared defs; must be in the page once (not display:none, or patterns break). */
  const defs = () => '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + DEFS + '</svg>';

  return { defs, schematic, map, band, chart, chartLegend, legend, rounding, rowSpans };
})();
if (typeof module !== 'undefined') module.exports = Draw;
