/* Figuras del Seminario III: comparación de Lightmatter con los modelos de Kuzmenko y de Speqqle, recuperación,
 * sensibilidad a ε∞, ruido y regularización. Los datos vienen de data/kuz.js (generado con tools/make_kuz_data.py). */
(() => {
  'use strict';
  const { el, html, clamp, fmt, sci, box, chips, chart } = window.LMU;
  const K = window.LM_KUZ;
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = (n) => String(n).replace('-', '⁻').replace(/\d/g, (c) => SUP[c]);
  const pow10 = (v) => `10${sup(Math.round(v))}`;
  const AMB = '#ffb44f', TEAL = '#3ee0c5';

  /** Marcas "bonitas" para un intervalo. */
  function nice(lo, hi, n = 5) {
    const span = hi - lo || 1, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    const st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
    const ticks = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-9; v += st) ticks.push(+v.toPrecision(10));
    return { ticks, lo: Math.floor(lo / st + 1e-9) * st, hi: Math.ceil(hi / st - 1e-9) * st };
  }
  const lossOf = (e1, e2) => e1.map((a, i) => e2[i] / (a * a + e2[i] * e2[i]));
  const rng = (a, lo, hi, w) => { let mn = Infinity, mx = -Infinity; for (let i = 0; i < a.length; i++) if (w[i] >= lo && w[i] <= hi) { if (a[i] < mn) mn = a[i]; if (a[i] > mx) mx = a[i]; } return [mn, mx]; };

  /* ═════════ Superposición Lightmatter / referencia (ε₂, ε₁, pérdida) ═════════ */
  const CASES = {
    r1: {
      w: () => K.r1.w, lm: () => [K.r1.lm_e1, K.r1.lm_e2], ref: () => [K.r1.ref_e1, K.r1.ref_e2],
      x: [20, 4000], xt: [20, 50, 100, 200, 500, 1000, 2000, 4000], lmName: 'Lightmatter (triángulos)', refName: 'Model3 · Kuzmenko (osciladores)',
      log2: false, win: [100, 800],
      notes: {
        e2: [{ x: 250, y: 391.5, t: '391.5', cls: 'lbl lbl-lm', a: 'start', dx: 14, dy: 36 }, { x: 250, y: 559, t: '559', cls: 'lbl lbl-2', a: 'start', dx: 14, dy: 10 }],
        e1: [],
        loss: [{ x: 589, y: 1.08, t: '589.6 / 588.7 cm⁻¹', cls: 'lbl t-ink', a: 'start', dx: 16, dy: -4 }],
      },
    },
    sto: {
      w: () => K.sto.w, lm: () => [K.sto.lm_e1, K.sto.lm_e2], ref: () => [K.sto.ref_e1, K.sto.ref_e2],
      x: [27, 7000], xt: [30, 100, 300, 1000, 3000, 7000], lmName: 'Lightmatter (tres detectores unidos)', refName: 'Speqqle (Drude–Lorentz, 3 fonones)',
      log2: true, win: [27, 7000],
      notes: { e2: [], e1: [], loss: [{ x: 790, y: 9.2, t: 'LO: 799 (LM) · 788 (ref)', cls: 'lbl t-ink', a: 'start', dx: -40, dy: -14 }] },
    },
    rt1: {
      w: () => K.rt1.w, lm: () => [K.rt1.lm_e1, K.rt1.lm_e2], ref: () => [K.rt1.truth_e1, K.rt1.truth_e2],
      x: [20, 4000], xt: [20, 50, 100, 200, 500, 1000, 2000, 4000], lmName: 'recuperado por Lightmatter desde R', refName: 'ε̂ conocido (Model3)',
      log2: false, win: [100, 800],
      notes: { e2: [{ x: 238, y: 559, t: '559 / 554.5', cls: 'lbl t-ink', a: 'start', dx: 16, dy: 10 }], e1: [], loss: [] },
    },
    rt2: {
      w: () => K.rt2.w, lm: () => [K.rt2.lm_e1, K.rt2.lm_e2], ref: () => [K.rt2.truth_e1, K.rt2.truth_e2],
      x: [27, 7000], xt: [30, 100, 300, 1000, 3000, 7000], lmName: 'recuperado por Lightmatter desde R', refName: 'ε̂ conocido (Speqqle)',
      log2: true, win: [27, 7000],
      notes: { e2: [], e1: [], loss: [] },
    },
  };

  LM.fig('cmp', (host, { PRINT }) => {
    const spec = CASES[host.dataset.case || 'r1'];
    const start = host.dataset.q || 'e2';
    const { view, ctrls } = box(host);
    const w = spec.w();
    const [l1, l2] = spec.lm(), [r1, r2] = spec.ref();
    const Q = [
      { id: 'e2', label: 'ε₂ · absorción', lm: l2, ref: r2, log: false, ylab: 'ε₂', zero: false },
      ...(spec.log2 ? [{ id: 'e2log', label: 'ε₂ (escala log)', lm: l2, ref: r2, log: true, ylab: 'ε₂', zero: false }] : []),
      { id: 'e1', label: 'ε₁ · polarización', lm: l1, ref: r1, log: false, ylab: 'ε₁', zero: true },
      { id: 'loss', label: 'pérdida −Im(1/ε)', lm: lossOf(l1, l2), ref: lossOf(r1, r2), log: false, ylab: '−Im(1/ε̂)', zero: false },
    ];
    let cur = null;
    function draw(q) {
      cur = q;
      view.innerHTML = '';
      const lg = (v) => Math.log10(Math.max(v, 1e-3));
      let ylo, yhi, yt, yfmt;
      if (q.log) { ylo = -2; yhi = 3.6; yt = [-2, -1, 0, 1, 2, 3]; yfmt = pow10; }
      else {
        const [a1, b1] = rng(q.lm, spec.win[0], spec.win[1], w), [a2, b2] = rng(q.ref, spec.win[0], spec.win[1], w);
        let lo = Math.min(a1, a2), hi = Math.max(b1, b2);
        if (q.id === 'e2' || q.id === 'loss') lo = 0;
        const pad = (hi - lo) * 0.08; hi += pad; if (q.id !== 'e2' && q.id !== 'loss') lo -= pad;
        const n = nice(lo, hi, 5); ylo = n.lo; yhi = n.hi; yt = n.ticks; yfmt = (v) => fmt(v, Math.abs(yhi) < 12 ? 1 : 0);
      }
      const c = chart(view, { x: spec.x, logx: true, xticks: spec.xt, xfmt: String, y: [ylo, yhi], yticks: yt, yfmt, xlabel: 'número de onda  ν̃  (cm⁻¹)', ylabel: q.ylab, m: { b: 66, l: 112 } });
      const T = (a) => (q.log ? a.map(lg) : a);
      c.line(w, T(q.ref), 'l2', 4, { 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
      c.line(w, T(q.lm), 'llm', 3.4);
      c.text(c.m.l + 18, c.m.t + 32, '━ ' + spec.lmName, 'lbl lbl-lm');
      c.text(c.m.l + 18, c.m.t + 66, '··· ' + spec.refName, 'lbl lbl-2');
      const nk = spec.notes[q.id === 'e2log' ? 'e2' : q.id] || [];
      nk.forEach((n) => c.text(c.sx(n.x) + n.dx, c.sy(q.log ? lg(n.y) : n.y) + n.dy, n.t, n.cls, n.a));
      c.hover([{ xs: w, ys: T(q.lm), name: 'LM', color: TEAL, fmt: (v) => (q.log ? fmt(Math.pow(10, v), 2) : fmt(v, 2)) }, { xs: w, ys: T(q.ref), name: 'ref', color: AMB, fmt: (v) => (q.log ? fmt(Math.pow(10, v), 2) : fmt(v, 2)) }], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
      c.showAll();
    }
    const ch = chips(ctrls, Q.map((q) => ({ label: q.label, q })), (it) => draw(it.q));
    const i0 = Math.max(0, Q.findIndex((q) => q.id === start));
    ch.pick(i0);
    return { enter() { ch.pick(Q.findIndex((q) => q === cur)); } };
  });

  /* ═════════ Zoom al pico dominante de R1.DAT: datos, Lightmatter y Model3 ═════════ */
  LM.fig('peakR', (host) => {
    const { view, ctrls } = box(host);
    const D = K.r1;
    const win = [205, 275];
    let which = 'R';
    function draw() {
      view.innerHTML = '';
      if (which === 'R') {
        const idx = []; D.dw.forEach((x, i) => { if (x >= win[0] && x <= win[1]) idx.push(i); });
        const xs = idx.map((i) => D.dw[i]), yd = idx.map((i) => D.dR[i]), ym = idx.map((i) => D.lm_R[i]), yr = idx.map((i) => D.ref_R[i]);
        const n = nice(Math.min(...yd, ...yr) - 0.03, Math.max(...yd, ...yr) + 0.03, 5);
        const c = chart(view, { x: win, xticks: [210, 220, 230, 240, 250, 260, 270], xfmt: String, y: [Math.max(0, n.lo), 1.12], yticks: n.ticks.filter((v) => v >= 0 && v <= 1), yfmt: (v) => fmt(v, 2), xlabel: 'número de onda  ν̃  (cm⁻¹)', ylabel: 'R(ν̃)', m: { b: 66, l: 100 } });
        c.line(xs, yd, 'lw', 7, { opacity: 0.4 });
        c.line(xs, yr, 'l2', 4, { 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
        c.line(xs, ym, 'llm', 3);
        c.text(c.m.l + 18, c.m.t + 32, '━ datos de R1.DAT', 'lbl t-ink');
        c.text(c.m.l + 18, c.m.t + 66, '━ Lightmatter  (RMS 1.2×10⁻⁶)', 'lbl lbl-lm');
        c.text(c.m.l + 18, c.m.t + 100, '··· Model3  (RMS 8.1×10⁻³ global)', 'lbl lbl-2');
        c.showAll();
      } else {
        const idx = []; D.w.forEach((x, i) => { if (x >= win[0] && x <= win[1]) idx.push(i); });
        const xs = idx.map((i) => D.w[i]), a = idx.map((i) => D.lm_e2[i]), b = idx.map((i) => D.ref_e2[i]);
        const c = chart(view, { x: win, xticks: [210, 220, 230, 240, 250, 260, 270], xfmt: String, y: [0, 600], yticks: [0, 100, 200, 300, 400, 500, 600], yfmt: (v) => fmt(v, 0), xlabel: 'número de onda  ν̃  (cm⁻¹)', ylabel: 'ε₂', m: { b: 66, l: 100 } });
        c.line(xs, b, 'l2', 4, { 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
        c.line(xs, a, 'llm', 3.4);
        xs.forEach((x, i) => el('circle', { cx: c.sx(x), cy: c.sy(a[i]), r: 4.5, fill: TEAL }, c.gData));
        c.text(c.m.l + 18, c.m.t + 32, '━ Lightmatter: 391.5', 'lbl lbl-lm');
        c.text(c.m.l + 18, c.m.t + 66, '··· Model3: 559', 'lbl lbl-2');
        c.showAll();
      }
    }
    const ch = chips(ctrls, [{ label: 'reflectividad R (lo medido)', v: 'R' }, { label: 'ε₂ resultante', v: 'e2' }], (it) => { which = it.v; draw(); });
    ch.pick(0);
    return { enter() { ch.pick(which === 'R' ? 0 : 1); } };
  });

  /* ═════════ Barrido de ε∞: pico de ε₂ y calidad del ajuste ═════════ */
  LM.fig('sweep', (host) => {
    const { view } = box(host);
    const S = K.sweep;
    const c = chart(view, { x: [3.7, 6.3], xticks: [4, 4.5, 5, 5.5, 6], xfmt: (v) => fmt(v, 1), y: [300, 620], yticks: [300, 350, 400, 450, 500, 550, 600], yfmt: (v) => fmt(v, 0), xlabel: 'ε∞ impuesto  (el ajuste de R se rehace en cada punto)', ylabel: 'pico de ε₂ cerca de 237 cm⁻¹', m: { b: 70, l: 100, t: 44 } });
    c.line([3.7, 6.3], [559.1, 559.1], 'l2', 3, { 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
    c.text(c.m.l + 18, c.sy(559.1) - 14, 'pico de Model3 (Kuzmenko): 559', 'lbl lbl-2');
    c.line([4.993, 4.993], [300, 620], 'lw', 1.6, { 'stroke-dasharray': '2 8', opacity: 0.5 });
    c.text(c.sx(4.993) + 10, c.m.t + 28, 'ε∞ de Model3 = 4.993', 'lbl');
    c.line(S.map((s) => s.einf), S.map((s) => s.pico), 'llm', 3.6);
    S.forEach((s, i) => {
      const bad = s.rmse > 1e-3, below = s.einf > 5 || i === 2;
      el('circle', { cx: c.sx(s.einf), cy: c.sy(s.pico), r: s.auto ? 13 : 9, fill: s.auto ? TEAL : '#080b0f', stroke: bad ? '#ff7f6e' : TEAL, 'stroke-width': 4 }, c.gTop);
      c.text(c.sx(s.einf), c.sy(s.pico) + (below ? 50 : -24), `${fmt(s.pico, 0)}`, 'lbl t-ink', 'middle');
      if (bad) c.text(c.sx(s.einf), c.sy(s.pico) + 84, `RMS(R) ${sci(s.rmse, 1)}`, 'lbl lbl-k', 'middle');
    });
    c.text(c.sx(4.0) - 20, c.sy(325), 'con ε∞ ≤ 5, RMS(R) entre 10⁻⁶ y 10⁻⁴', 'lbl lbl-lm');
    c.showAll();
    return { enter() { c.reveal(1400); } };
  });

  /* ═════════ Prueba E: efecto de la suavidad ═════════ */
  LM.fig('pruebaE', (host) => {
    const { view, ctrls } = box(host);
    const P = K.prueba_e;
    const labs = P.map((p) => (p.suavidad === 0 ? '0' : p.suavidad >= 1 ? '1' : pow10(Math.log10(p.suavidad))));
    const M = [
      { label: 'pico de ε₂', y: [0, 450], yt: [0, 100, 200, 300, 400], yf: (v) => fmt(v, 0), val: (p) => p.pico_eps2, txt: (p) => fmt(p.pico_eps2, 1), ylab: 'pico de ε₂' },
      { label: 'RMS de R', y: [-6.5, -1.5], yt: [-6, -5, -4, -3, -2], yf: pow10, val: (p) => Math.log10(p.rmse_R), txt: (p) => sci(p.rmse_R, 1), ylab: 'RMS(R_modelo − R_dato)' },
      { label: 'rugosidad de ε₂', y: [0, 0.03], yt: [0, 0.01, 0.02, 0.03], yf: (v) => fmt(v, 2), val: (p) => p.rugosidad_eps2, txt: (p) => sci(p.rugosidad_eps2, 1), ylab: 'media de |Δ²ε₂|' },
    ];
    function draw(m) {
      view.innerHTML = '';
      const c = chart(view, { x: [-0.5, 5.5], xticks: [0, 1, 2, 3, 4, 5], xfmt: (v) => labs[v] || '', y: m.y, yticks: m.yt, yfmt: m.yf, xlabel: 'penalización de suavidad  λₛ', ylabel: m.ylab, m: { b: 70, l: 110, t: 40 } });
      c.line(P.map((_, i) => i), P.map(m.val), 'llm', 3.6);
      P.forEach((p, i) => {
        el('circle', { cx: c.sx(i), cy: c.sy(m.val(p)), r: 10, fill: '#080b0f', stroke: TEAL, 'stroke-width': 4 }, c.gTop);
        c.text(c.sx(i), c.sy(m.val(p)) - 24, m.txt(p), 'lbl t-ink', 'middle');
      });
      c.showAll();
    }
    const ch = chips(ctrls, M.map((m) => ({ label: m.label, m })), (it) => draw(it.m));
    ch.pick(0);
    return { enter() { ch.pick(0); } };
  });

  /* ═════════ Ruido: la altura del pico es lo más frágil ═════════ */
  LM.fig('noise', (host) => {
    const { view } = box(host);
    const N = K.noise;
    const labs = ['0', '1×10⁻³', '3×10⁻³', '8×10⁻³'];
    const c = chart(view, { x: [-0.5, 3.5], xticks: [0, 1, 2, 3], xfmt: (v) => labs[v] || '', y: [480, 760], yticks: [500, 550, 600, 650, 700, 750], yfmt: (v) => fmt(v, 0), xlabel: 'ruido gaussiano σ añadido a la R de Model3', ylabel: 'pico recuperado de ε₂', m: { b: 70, l: 100, t: 44 } });
    c.line([-0.5, 3.5], [K.truth_model3_peak, K.truth_model3_peak], 'l2', 3, { 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
    c.text(c.m.l + c.pw - 12, c.sy(K.truth_model3_peak) + 40, `verdad (Model3): ${K.truth_model3_peak}`, 'lbl lbl-2', 'end');
    N.forEach((n, i) => {
      if (n.sd) el('line', { x1: c.sx(i), x2: c.sx(i), y1: c.sy(n.pico - n.sd), y2: c.sy(n.pico + n.sd), stroke: TEAL, 'stroke-width': 4, 'stroke-linecap': 'round' }, c.gTop);
      el('circle', { cx: c.sx(i), cy: c.sy(n.pico), r: 11, fill: TEAL, stroke: '#080b0f', 'stroke-width': 4 }, c.gTop);
      c.text(c.sx(i) + 24, c.sy(n.pico) + 8, n.sd ? `${n.pico} ± ${n.sd}` : `${n.pico}`, 'lbl t-ink');
    });
    c.showAll();
    return { enter() {} };
  });
})();
