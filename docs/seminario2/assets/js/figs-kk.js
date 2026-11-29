/* Kramers–Kronig con triángulos (interactivo), gráficos con datos reales de R1.DAT y cifras de la auditoría. */
(() => {
  'use strict';
  const { el, html, clamp, lerp, fmt, sci, loop, svgPoint, box, slider, chips, chart, TAU } = window.LMU;

  /* ═════════ KK con la base triangular: el núcleo del método ═════════ */
  LM.fig('kk', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    view.style.display = 'grid';
    view.style.gridTemplateColumns = '1fr 1fr';
    view.style.gridTemplateRows = '1fr 1fr';
    view.style.columnGap = '40px';
    const cell = () => html('div', { style: 'position:relative;min-height:0' }, view);
    const cA = cell(), cC = cell(), cB = cell(), cD = cell();
    const X = [0, 10], xt = [0, 2, 4, 6, 8, 10];
    const mA = { t: 50, b: 56, l: 76 };
    const A = chart(cA, { x: X, y: [0, 8], xticks: xt, yticks: [0, 4, 8], m: { ...mA, b: 20 }, xfmt: () => '' });
    const B = chart(cB, { x: X, y: [-6, 10], xticks: xt, yticks: [-5, 0, 5, 10], m: { t: 36, b: 58, l: 76 }, xlabel: 'ω  (unidades arbitrarias)' });
    const C = chart(cC, { x: X, y: [0, 1], xticks: xt, yticks: [0, 0.5, 1], m: { ...mA, b: 20 }, xfmt: () => '' });
    const D = chart(cD, { x: X, y: [0, 4], xticks: xt, yticks: [0, 2, 4], m: { t: 36, b: 58, l: 76 }, xlabel: 'ω  (unidades arbitrarias)' });
    A.text(78, 24, 'ε₂(ω): triángulos que tú mueves', 'lbl lbl-2');
    B.text(78, 20, 'ε₁(ω) = ε∞ + KK[ε₂]: no se toca, se calcula', 'lbl lbl-1');
    C.text(78, 24, 'R(ω) que mediría el detector', 'lbl t-ink');
    D.text(78, 20, 'n (azul) y k (coral)', 'lbl');

    const N = 11;                                     // nodos en ω = 0…10
    const h = new Array(N).fill(0);
    let einf = 2;
    const presets = [
      { label: 'un pico', h: [0, 0, 0.2, 1, 3.6, 6, 3.2, 1, 0.2, 0, 0] },
      { label: 'dos picos', h: [0, 0.2, 3.8, 0.6, 0.2, 0.2, 0.8, 2.8, 0.6, 0.1, 0] },
      { label: 'banda ancha', h: [0, 0.6, 1.8, 2.4, 2.6, 2.6, 2.6, 2.4, 1.8, 0.6, 0] },
      { label: 'borde de absorción', h: [0, 0, 0, 0, 0.2, 1.6, 2.6, 3.2, 3.5, 3.6, 0] },
    ];

    const om = Array.from({ length: 481 }, (_, i) => 0.04 + (i / 480) * 9.92);
    const lg = (x, w) => Math.log(Math.abs(x * x - w * w));
    const lr = (x, w) => Math.log(Math.abs((x - w) / (x + w)));
    const eps1At = (w0) => {
      let w = w0; if (Math.abs(w - Math.round(w)) < 1e-6) w += 1e-6;
      let s = 0;
      for (let j = 0; j < N - 1; j++) {
        const x0 = j, x1 = j + 1, b = h[j + 1] - h[j], a = h[j] - b * x0;
        s += 0.5 * a * (lg(x1, w) - lg(x0, w)) + b * ((x1 - x0) + 0.5 * w * (lr(x1, w) - lr(x0, w)));
      }
      return einf + (2 / Math.PI) * s;
    };
    const eps2At = (w) => { const j = Math.min(N - 2, Math.floor(w)); return h[j] + (h[j + 1] - h[j]) * (w - j); };

    // triángulos individuales (tenues) + suma
    const tris = Array.from({ length: N - 2 }, () => el('path', { class: 'ln', stroke: 'rgba(255,180,79,.35)', 'stroke-width': 2, 'stroke-dasharray': '3 6' }, A.gData));
    const area = el('path', { fill: 'rgba(255,180,79,.13)', stroke: 'none' }, A.gData);
    const pE2 = A.line([0], [0], 'l2', 4.5);
    const pE1 = B.line([0], [0], 'l1', 4.5);
    const pR = C.line([0], [0], 'lw', 4);
    const pN = D.line([0], [0], 'l1', 4);
    const pK = D.line([0], [0], 'lk', 4);
    const handles = [];
    for (let j = 1; j < N - 1; j++) {
      const c = el('circle', { r: 12, fill: '#ffb44f', stroke: '#080b0f', 'stroke-width': 4, class: 'drag', 'data-drag': 1 }, A.svg);
      c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); e.preventDefault(); });
      c.addEventListener('pointermove', (e) => {
        if (!c.hasPointerCapture(e.pointerId)) return;
        const p = svgPoint(A.svg, e);
        h[j] = clamp(((A.m.t + A.ph - p.y) / A.ph) * 8, 0, 8);
        render();
      });
      handles.push(c);
    }

    function render() {
      const e2 = om.map(eps2At), e1 = om.map(eps1At);
      const nk = om.map((_, i) => { const mod = Math.hypot(e1[i], e2[i]); return [Math.sqrt((mod + e1[i]) / 2), Math.sqrt(Math.max(0, (mod - e1[i]) / 2))]; });
      const R = nk.map(([n, k]) => ((n - 1) * (n - 1) + k * k) / ((n + 1) * (n + 1) + k * k));
      A.update(pE2, om, e2); B.update(pE1, om, e1); C.update(pR, om, R);
      D.update(pN, om, nk.map((q) => q[0])); D.update(pK, om, nk.map((q) => q[1]));
      // área y triángulos
      let d = `M ${A.sx(0)} ${A.sy(0)}`; for (let j = 0; j < N; j++) d += `L${A.sx(j)} ${A.sy(h[j])}`; d += `L ${A.sx(N - 1)} ${A.sy(0)} Z`;
      area.setAttribute('d', d);
      tris.forEach((t, i) => { const j = i + 1; t.setAttribute('d', `M ${A.sx(j - 1)} ${A.sy(0)} L ${A.sx(j)} ${A.sy(h[j])} L ${A.sx(j + 1)} ${A.sy(0)}`); });
      handles.forEach((c, i) => { c.setAttribute('cx', A.sx(i + 1)); c.setAttribute('cy', A.sy(h[i + 1])); });
      // ε₁ puede salir del rango: ajustar el eje
      const lo = Math.min(...e1), hi = Math.max(...e1);
      if (lo < -6 || hi > 10) { const a = Math.floor(Math.min(lo, -6) / 5) * 5, b = Math.ceil(Math.max(hi, 10) / 5) * 5; B.setY(a, b, [a, 0, b].filter((v, i, ar) => ar.indexOf(v) === i)); }
      else B.setY(-6, 10, [-5, 0, 5, 10]);
      const nm = Math.max(4, Math.ceil(Math.max(...nk.map((q) => Math.max(q[0], q[1]))) / 2) * 2);
      D.setY(0, nm, [0, nm / 2, nm]);
    }
    let tw = 0;
    function go(target, ms = 650) {
      cancelAnimationFrame(tw);
      const from = h.slice(), t0 = performance.now();
      if (PRINT || LM.REDUCE) { target.forEach((v, i) => { h[i] = v; }); render(); return; }
      const f = (t) => {
        const u = clamp((t - t0) / ms, 0, 1), e = 1 - Math.pow(1 - u, 3);
        for (let i = 0; i < N; i++) h[i] = lerp(from[i], target[i], e);
        render();
        if (u < 1) tw = requestAnimationFrame(f);
      };
      tw = requestAnimationFrame(f);
    }
    const cps = chips(ctrls, presets, (p) => go(p.h));
    const rnd = html('button', { class: 'chip', type: 'button' }, ctrls.querySelector('.chips'), 'azar');
    rnd.addEventListener('click', () => { cps.buttons.forEach((b) => b.classList.remove('on')); const t = [0]; let v = 1.2; for (let j = 1; j < N - 1; j++) { v = clamp(v + (Math.random() - 0.45) * 3.2, 0, 6.5); t.push(v); } t.push(0); go(t); });
    slider(ctrls, { label: 'ε∞', min: 1, max: 6, step: 0.1, value: einf, color: 'var(--e1)', fmtv: (v) => fmt(v, 1), onInput: (v) => { einf = v; render(); } });

    render();
    return {
      enter() {
        h.fill(0); render();
        cps.pick(0);
      },
    };
  });

  /* ═════════ Datos reales: R1.DAT analizado con el motor de Lightmatter ═════════ */
  LM.fig('r1', (host, { PRINT }) => {
    const D = window.LM_R1;
    const kind = host.dataset.kind || 'fit';
    const X = [20, 4000], xticks = [20, 50, 100, 200, 500, 1000, 2000, 4000];
    const base = { x: X, logx: true, xticks, xlabel: 'número de onda  ν̃  (cm⁻¹)', xfmt: (v) => v };
    const w = D.eps.w, e1 = D.eps.e1, e2 = D.eps.e2, n = D.eps.n, k = D.eps.k;
    let charts = [], extra = null;

    if (kind === 'raw' || kind === 'fit') {
      const wrap = html('div', { style: 'display:flex;flex-direction:column;height:100%' }, host);
      const top = html('div', { style: `flex:${kind === 'fit' ? 7 : 1};min-height:0;position:relative` }, wrap);
      const c = chart(top, { ...base, y: [0, 1], yticks: [0, 0.25, 0.5, 0.75, 1], yfmt: (v) => fmt(v, 2), ylabel: 'R(ν̃)  reflectividad', m: { b: kind === 'fit' ? 12 : 66 }, xfmt: kind === 'fit' ? () => '' : base.xfmt, xlabel: kind === 'fit' ? '' : base.xlabel });
      c.line(D.fit.w, D.fit.data, 'lw', kind === 'fit' ? 6 : 3.4, { opacity: kind === 'fit' ? 0.42 : 0.95 });
      if (kind === 'fit') c.line(D.fit.w, D.fit.model, 'llm', 2.6);
      c.hover([{ xs: D.fit.w, ys: D.fit.data, name: 'R medida', color: '#eaf0f4', fmt: (v) => fmt(v, 5) }, ...(kind === 'fit' ? [{ xs: D.fit.w, ys: D.fit.model, name: 'modelo', color: '#3ee0c5', fmt: (v) => fmt(v, 5) }] : [])], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
      charts.push(c);
      if (kind === 'fit') {
        c.text(c.sx(25), c.sy(0.08), 'medida (gris) y modelo causal (verde): no se distinguen', 'lbl');
        const bot = html('div', { style: 'flex:3;min-height:0;position:relative' }, wrap);
        const res = D.fit.w.map((_, i) => (D.fit.data[i] - D.fit.model[i]) * 1e5);
        const c2 = chart(bot, { ...base, y: [-6, 6], yticks: [-5, 0, 5], ylabel: 'residuo  (R medida − modelo) × 10⁵', m: { t: 38, b: 66 } });
        c2.line(D.fit.w, res, 'lk', 1.6);
        c2.hover([{ xs: D.fit.w, ys: res, name: 'residuo ×10⁵', color: '#ff7f6e', fmt: (v) => fmt(v, 2) }], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
        charts.push(c2);
      } else {
        const i236 = D.fit.w.findIndex((x) => x > 236);
        charts[0].text(charts[0].sx(250), charts[0].sy(0.5), 'banda de reststrahlen', 'lbl lbl-2');
        charts[0].text(charts[0].sx(3900), charts[0].sy(0.26), 'R ≈ 0.14: sin absorción', 'lbl', 'end');
      }
    } else if (kind === 'eps') {
      const c = chart(host, { ...base, y: [-160, 420], yticks: [-100, 0, 100, 200, 300, 400], ylabel: 'ε₁ (azul) · ε₂ (ámbar)', m: { b: 66 } });
      c.line(w, e1, 'l1', 3.4); c.line(w, e2, 'l2', 3.4);
      c.hover([{ xs: w, ys: e1, name: 'ε₁', color: '#62c0ff' }, { xs: w, ys: e2, name: 'ε₂', color: '#ffb44f' }], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
      c.text(c.sx(250), c.sy(405), 'ε₂ máx = 391.5 en 236.5 cm⁻¹', 'lbl lbl-2');
      c.text(c.sx(2100), c.sy(24), 'ε∞ = 4.81', 'lbl lbl-1');
      charts.push(c);
    } else if (kind === 'nk') {
      const c = chart(host, { ...base, y: [0, 17], yticks: [0, 4, 8, 12, 16], ylabel: 'n (azul) · k (coral)', m: { b: 66 } });
      c.line(w, n, 'l1', 3.4); c.line(w, k, 'lk', 3.4);
      c.hover([{ xs: w, ys: n, name: 'n', color: '#62c0ff' }, { xs: w, ys: k, name: 'k', color: '#ff7f6e' }], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
      charts.push(c);
    } else if (kind === 'loss') {
      const loss = w.map((_, i) => e2[i] / (e1[i] * e1[i] + e2[i] * e2[i]));
      const ymax = Math.max(...loss) * 1.12;
      const c = chart(host, { ...base, y: [0, Math.ceil(ymax * 10) / 10], yticks: [0, 0.2, 0.4, 0.6, 0.8, 1.0].filter((v) => v <= ymax * 1.1), ylabel: '−Im(1/ε̂)  función de pérdida', m: { b: 66 } });
      c.line(w, loss, 'lv', 3.4);
      c.hover([{ xs: w, ys: loss, name: '−Im(1/ε̂)', color: '#b79cff', fmt: (v) => fmt(v, 3) }], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
      const im = loss.indexOf(Math.max(...loss));
      c.text(c.sx(w[im]) + 16, c.sy(loss[im]) + 10, `máximo en ${fmt(w[im], 0)} cm⁻¹`, 'lbl lbl-v');
      charts.push(c);
    } else if (kind === 'sigma') {
      const s1 = w.map((x, i) => (x * e2[i]) / 60);
      const ymax = Math.max(...s1) * 1.1;
      const top = Math.ceil(ymax / 500) * 500;
      const c = chart(host, { ...base, y: [0, top], yticks: Array.from({ length: top / 500 + 1 }, (_, i) => i * 500), ylabel: 'σ₁ = ν̃ ε₂ / 60   (Ω⁻¹ cm⁻¹)', m: { b: 66 } });
      c.line(w, s1, 'lv', 3.4);
      c.hover([{ xs: w, ys: s1, name: 'σ₁', color: '#b79cff', fmt: (v) => fmt(v, 0) }], (v) => `${fmt(v, 1)} cm⁻¹ ·`);
      charts.push(c);
    } else if (kind === 'tail') {
      const idx = D.fit.w.map((x, i) => (x >= 3000 ? i : -1)).filter((i) => i >= 0);
      const xs = idx.map((i) => D.fit.w[i]), ys = idx.map((i) => D.fit.data[i]);
      const last = D.fit.data.slice(-24), Rm = last.reduce((a, b) => a + b, 0) / last.length;
      const nn = (1 + Math.sqrt(Rm)) / (1 - Math.sqrt(Rm));
      const c = chart(host, { x: [3000, 4000], xticks: [3000, 3250, 3500, 3750, 4000], xlabel: 'número de onda  ν̃  (cm⁻¹)', xfmt: (v) => v, y: [0.13, 0.15], yticks: [0.13, 0.14, 0.15], yfmt: (v) => fmt(v, 2), ylabel: 'R(ν̃) medida', m: { b: 66, l: 100 } });
      c.line(xs, ys, 'lw', 3);
      const L = c.line([3000, 4000], [Rm, Rm], 'l2', 2.6, { 'stroke-dasharray': '2 9' });
      c.text(c.sx(3030), c.sy(Rm) - 16, `R̄ (últimos 24 puntos) = ${fmt(Rm, 4)}`, 'lbl lbl-2');
      c.text(c.sx(3030), c.sy(0.1325), `n = (1+√R̄)/(1−√R̄) = ${fmt(nn, 3)}   →   ε∞ = n² = ${fmt(nn * nn, 3)}`, 'lbl lbl-lm');
      charts.push(c);
    }
    return {
      enter() { charts.forEach((c) => (PRINT || LM.REDUCE ? c.showAll() : c.reveal(kind === 'tail' ? 600 : 1700))); },
    };
  });

  /* ═════════ Respuesta causal: χ(τ) = 0 antes del pulso ═════════ */
  LM.fig('impulse', (host, { PRINT }) => {
    const c = chart(host, { x: [-3, 10], y: [-1.1, 1.1], xticks: [-2, 0, 2, 4, 6, 8, 10], yticks: [-1, 0, 1], xlabel: 'retardo  τ = t − t′', ylabel: 'χ(τ)', m: { b: 66 }, zero: true, xfmt: (v) => String(v).replace('-', '−') });
    const xs = Array.from({ length: 261 }, (_, i) => -3 + (i / 260) * 13);
    const ys = xs.map((t) => (t < 0 ? 0 : Math.exp(-t / 3) * Math.sin(2.4 * t)));
    c.line(xs, ys, 'llm', 4.5);
    el('rect', { x: c.sx(-3), y: c.m.t, width: c.sx(0) - c.sx(-3), height: c.ph, fill: 'rgba(255,127,110,.08)' }, c.gData);
    c.text(c.sx(-2.8), c.sy(0.62), 'τ < 0', 'lbl lbl-k');
    c.text(c.sx(-2.8), c.sy(0.42), 'nada responde', 'lbl lbl-k');
    c.text(c.sx(-2.8), c.sy(0.26), 'antes del campo', 'lbl lbl-k');
    return { enter() { PRINT || LM.REDUCE ? c.showAll() : c.reveal(1400); } };
  });

  /* ═════════ Escala de energías (SVG con datos propios) ═════════ */
  /* La escala está escrita a mano en index.html; aquí solo rellenamos cifras de la auditoría. */
  function fillAudit() {
    const D = window.LM_R1; if (!D) return;
    document.querySelectorAll('[data-audit]').forEach((n) => {
      const v = D.audit[n.dataset.audit];
      if (v === undefined) return;
      const f = n.dataset.fmt || 'sci';
      n.textContent = f === 'sci' ? sci(v, 1) : f === 'int' ? String(Math.round(v)) : f === 'f1' ? fmt(v, 1) : f === 'f3' ? fmt(v, 3) : fmt(v, +f.slice(1) || 2);
    });
  }
  fillAudit();
})();
