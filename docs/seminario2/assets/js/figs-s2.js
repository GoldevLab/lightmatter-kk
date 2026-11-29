/* Figuras del Seminario II: base triangular con KK cerrada, comprobación del núcleo, Levenberg–Marquardt en vivo,
 * mallas, colas, valle de χ² y continuación de mallas con datos reales de R1.DAT. */
(() => {
  'use strict';
  const { el, html, clamp, lerp, fmt, sci, svgPoint, box, slider, chips, chart } = window.LMU;
  const S = window.S2M;
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = (n) => String(n).replace('-', '⁻').replace(/\d/g, (c) => SUP[c]);
  const pow10 = (v) => `10${sup(Math.round(v))}`;

  /* ═════════ ε₂ = Σ A_k Λ_k y ε₁ = ε∞ + Σ A_k K_k, con alturas arrastrables ═════════ */
  LM.fig('tri', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    view.style.display = 'grid'; view.style.gridTemplateRows = '1fr 1fr'; view.style.rowGap = '8px';
    const cell = () => html('div', { style: 'position:relative;min-height:0' }, view);
    const cA = cell(), cB = cell();
    const nodes = [0, 1, 2.1, 3.1, 4.3, 5.3, 6.4, 7.6, 8.8, 10];     // ancla 0 y última: nodos de borde con altura 0
    const M = nodes.length - 2;
    const xt = [0, 2, 4, 6, 8, 10];
    const A = chart(cA, { x: [0, 10], y: [0, 8], xticks: xt, yticks: [0, 4, 8], m: { t: 44, b: 14, l: 76 }, xfmt: () => '' });
    const B = chart(cB, { x: [0, 10], y: [-6, 10], xticks: xt, yticks: [-5, 0, 5, 10], m: { t: 40, b: 58, l: 76 }, xlabel: 'ω  (unidades arbitrarias)' });
    A.text(78, 24, 'ε₂(ω) = Σ Aₖ Λₖ(ω): arrastra las alturas', 'lbl lbl-2');
    B.text(78, 20, 'ε₁(ω) = ε∞ + Σ Aₖ Kₖ(ω): sin ningún parámetro propio', 'lbl lbl-1');
    let h = new Array(M).fill(0), einf = 2;
    const presets = [
      { label: 'un pico', h: [0, 0.3, 1.4, 5.6, 2.2, 0.4, 0.1, 0] },
      { label: 'dos picos', h: [0.2, 3.8, 0.8, 0.2, 0.3, 3.0, 0.5, 0.1] },
      { label: 'banda ancha', h: [0.4, 1.8, 2.5, 2.6, 2.6, 2.4, 1.2, 0.4] },
      { label: 'borde', h: [0, 0, 0.1, 0.6, 2.0, 3.2, 3.6, 3.7] },
    ];
    const om = Array.from({ length: 561 }, (_, i) => 0.03 + (i / 560) * 9.94);
    const trisP = Array.from({ length: M }, () => el('path', { class: 'ln', stroke: 'rgba(255,180,79,.38)', 'stroke-width': 2, 'stroke-dasharray': '3 6' }, A.gData));
    const area = el('path', { fill: 'rgba(255,180,79,.13)', stroke: 'none' }, A.gData);
    const pE2 = A.line([0], [0], 'l2', 4.5);
    const parts = Array.from({ length: M }, () => el('path', { class: 'ln', stroke: 'rgba(98,192,255,.28)', 'stroke-width': 2, 'stroke-dasharray': '3 6' }, B.gData));
    const pE1 = B.line([0], [0], 'l1', 4.5);
    const handles = [];
    for (let j = 0; j < M; j++) {
      const c = el('circle', { r: 12, fill: '#ffb44f', stroke: '#080b0f', 'stroke-width': 4, class: 'drag', 'data-drag': 1 }, A.svg);
      c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); e.preventDefault(); });
      c.addEventListener('pointermove', (e) => {
        if (!c.hasPointerCapture(e.pointerId)) return;
        h[j] = clamp(((A.m.t + A.ph - svgPoint(A.svg, e).y) / A.ph) * 8, 0, 8);
        render();
      });
      handles.push(c);
    }
    const path = (fn) => om.map((w, i) => `${i ? 'L' : 'M'}${B.sx(w).toFixed(1)} ${B.sy(fn(w)).toFixed(1)}`).join('');
    function render() {
      const e2 = om.map((w) => S.eps2(nodes, h, w)), e1 = om.map((w) => S.eps1(nodes, h, w, einf));
      A.update(pE2, om, e2); B.update(pE1, om, e1);
      let d = `M ${A.sx(0)} ${A.sy(0)}`; for (let j = 0; j < M + 2; j++) d += `L${A.sx(nodes[j])} ${A.sy(j === 0 || j === M + 1 ? 0 : h[j - 1])}`; d += `L ${A.sx(10)} ${A.sy(0)} Z`;
      area.setAttribute('d', d);
      trisP.forEach((t, k) => t.setAttribute('d', `M ${A.sx(nodes[k])} ${A.sy(0)} L ${A.sx(nodes[k + 1])} ${A.sy(h[k])} L ${A.sx(nodes[k + 2])} ${A.sy(0)}`));
      handles.forEach((c, k) => { c.setAttribute('cx', A.sx(nodes[k + 1])); c.setAttribute('cy', A.sy(h[k])); });
      parts.forEach((p, k) => {
        if (h[k] < 0.05) { p.setAttribute('d', ''); return; }
        p.setAttribute('d', path((w) => einf + h[k] * S.kernel(w, nodes[k], nodes[k + 1], nodes[k + 2])));
      });
      const lo = Math.min(...e1), hi = Math.max(...e1);
      if (lo < -6 || hi > 10) { const a = Math.floor(Math.min(lo, -6) / 5) * 5, b = Math.ceil(Math.max(hi, 10) / 5) * 5; B.setY(a, b, [a, 0, b].filter((v, i, ar) => ar.indexOf(v) === i)); }
      else B.setY(-6, 10, [-5, 0, 5, 10]);
    }
    let tw = 0;
    function go(target, ms = 650) {
      cancelAnimationFrame(tw);
      const from = h.slice(), t0 = performance.now();
      if (PRINT || LM.REDUCE) { h = target.slice(); render(); return; }
      const f = (t) => { const u = clamp((t - t0) / ms, 0, 1), e = 1 - Math.pow(1 - u, 3); h = from.map((v, i) => lerp(v, target[i], e)); render(); if (u < 1) tw = requestAnimationFrame(f); };
      tw = requestAnimationFrame(f);
    }
    const cps = chips(ctrls, presets, (p) => go(p.h));
    slider(ctrls, { label: 'ε∞', min: 1, max: 6, step: 0.1, value: einf, color: 'var(--e1)', fmtv: (v) => fmt(v, 1), onInput: (v) => { einf = v; render(); } });
    h = presets[1].h.slice(); render();
    return { enter() { h = new Array(M).fill(0); render(); cps.pick(1); } };
  });

  /* ═════════ Núcleo K_k: forma cerrada frente a la integral numérica ═════════ */
  LM.fig('kernel', (host, { PRINT }) => {
    host.style.display = 'grid'; host.style.gridTemplateRows = '2fr 3fr'; host.style.rowGap = '10px';
    const cell = () => html('div', { style: 'position:relative;min-height:0' }, host);
    const cA = cell(), cB = cell();
    const [wm, wj, wp] = [3, 5, 8];
    const xt = [0, 2, 4, 6, 8, 10, 12];
    const A = chart(cA, { x: [0, 12], y: [0, 1.2], xticks: xt, yticks: [0, 1], m: { t: 40, b: 14, l: 76 }, xfmt: () => '' });
    const B = chart(cB, { x: [0, 12], y: [-0.7, 1.0], xticks: xt, yticks: [-0.5, 0, 0.5, 1], yfmt: (v) => fmt(v, 1), m: { t: 40, b: 58, l: 76 }, xlabel: 'ω  (unidades arbitrarias)' });
    A.text(78, 24, 'triángulo unitario Λₖ  (vértices en 3, 5 y 8)', 'lbl lbl-2');
    B.text(78, 22, 'su pareja Kₖ(ω): línea = fórmula cerrada · puntos = integral numérica', 'lbl lbl-1');
    const om = Array.from({ length: 601 }, (_, i) => 0.02 + (i / 600) * 11.96);
    A.line([0, wm, wj, wp, 12], [0, 0, 1, 0, 0], 'l2', 4.5);
    B.line(om, om.map((w) => S.kernel(w, wm, wj, wp)), 'l1', 4);
    const pts = []; let mx = 0;
    for (let w = 0.37; w < 11.9; w += 0.29) {
      const a = S.kernel(w, wm, wj, wp), b = S.kernelNumeric(w, wm, wj, wp);
      mx = Math.max(mx, Math.abs(a - b)); pts.push([w, b]);
    }
    pts.forEach(([w, b]) => el('circle', { cx: B.sx(w), cy: B.sy(b), r: 5.5, fill: '#080b0f', stroke: '#eaf0f4', 'stroke-width': 2.2 }, B.gData));
    B.text(B.sx(11.8), B.sy(0.9), `máx |fórmula − integral| = ${sci(mx, 1)}`, 'lbl lbl-lm', 'end');
    return {};
  });

  /* ═════════ Levenberg–Marquardt en vivo sobre un espectro sintético (el de la Prueba F) ═════════ */
  LM.fig('lmdemo', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    view.style.display = 'grid'; view.style.gridTemplateColumns = '1fr 1fr'; view.style.gridTemplateRows = '1fr 1fr'; view.style.gap = '6px 40px';
    const cell = () => html('div', { style: 'position:relative;min-height:0' }, view);
    const cR = cell(), cE2 = cell(), cE1 = cell(), cX = cell();
    const N = 120, omega = Array.from({ length: N }, (_, i) => 100 + (i * 900) / (N - 1));
    const osc = [[300, 400, 30], [600, 300, 60]], EINF = 2.5;
    const truth = omega.map((w) => S.lorentz(w, EINF, osc));
    const xt = [100, 300, 500, 700, 900];
    const cr = chart(cR, { x: [100, 1000], y: [0, 0.8], xticks: xt, yticks: [0, 0.4, 0.8], yfmt: (v) => fmt(v, 1), m: { t: 40, b: 14, l: 76 }, xfmt: () => '' });
    const c2 = chart(cE2, { x: [100, 1000], y: [0, 20], xticks: xt, yticks: [0, 10, 20], m: { t: 40, b: 14, l: 76 }, xfmt: () => '' });
    const c1 = chart(cE1, { x: [100, 1000], y: [-10, 18], xticks: xt, yticks: [-10, 0, 10], m: { t: 40, b: 58, l: 76 }, xlabel: 'ω  (cm⁻¹)' });
    const cx = chart(cX, { x: [0, 40], y: [-0.5, 4], xticks: [0, 10, 20, 30, 40], yticks: [0, 1, 2, 3, 4], yfmt: pow10, m: { t: 40, b: 58, l: 76 }, xlabel: 'iteración' });
    cr.text(78, 24, 'R medida (puntos) y modelo (verde)', 'lbl');
    c2.text(78, 24, 'ε₂: verdad (rayas) y alturas de los triángulos', 'lbl lbl-2');
    c1.text(78, 20, 'ε₁ = ε∞ + Σ Aₖ Kₖ: sale solo', 'lbl lbl-1');
    cx.text(78, 20, 'χ²/N  (en escala log; 1 = ruido)', 'lbl lbl-lm');
    // referencias fijas
    c2.line(omega, truth.map((t) => t[1]), 'l2', 2, { 'stroke-dasharray': '2 8', opacity: 0.7 });
    c1.line(omega, truth.map((t) => t[0]), 'l1', 2, { 'stroke-dasharray': '2 8', opacity: 0.7 });
    cx.line([0, 40], [0, 0], 'lw', 1.6, { 'stroke-dasharray': '2 8', opacity: 0.6 });
    const dots = omega.map(() => el('circle', { r: 3.6, fill: '#eaf0f4', opacity: 0.9 }, cr.gData));
    const pM = cr.line([0], [0], 'llm', 3.4), pT2 = c2.line([0], [0], 'l2', 3.6), pT1 = c1.line([0], [0], 'l1', 3.6), pX = cx.line([0], [0], 'llm', 3.4);
    const anch = [];
    const info = html('div', { class: 'readout', style: 'margin-left:auto' }, ctrls);
    const out = {}; for (const k of ['it', 'lam', 'chi', 'ok']) { const s = html('span', {}, info); html('b', { style: 'color:var(--mute);font-weight:400' }, s, { it: 'iteración ', lam: 'λ ', chi: 'χ²/N ', ok: 'paso ' }[k]); out[k] = html('span', { class: 'v', style: k === 'ok' ? 'min-width:8ch' : '' }, s, '—'); }

    let fit = null, y = null, mesh = 2, noise = 0, timer = null, k = 0;
    const SIG = 0.002;
    let seedN = 7; const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    function reset() {
      stop(); k = 0; seedN = 7;
      y = truth.map((t) => S.Rof(t[0], t[1]) + noise * gauss());
      fit = new S.Fit({ omega, y, sigma: omega.map(() => SIG), anchors: S.midAnchors(omega, mesh), einf: EINF, seed: 'kk', lambda0: 0.1 });
      dots.forEach((d, i) => { d.setAttribute('cx', cr.sx(omega[i])); d.setAttribute('cy', cr.sy(y[i])); });
      anch.forEach((a) => a.remove()); anch.length = 0;
      fit.anchors.slice(1, -1).forEach(() => anch.push(el('circle', { r: 5.5, fill: '#ffb44f', stroke: '#080b0f', 'stroke-width': 2 }, c2.gTop)));
      draw();
    }
    function draw() {
      const m = fit.model(fit.A);
      cr.update(pM, omega, m.Q); c2.update(pT2, fit.anchors.slice(1, -1), fit.A);
      c1.update(pT1, omega, m.e1);
      anch.forEach((a, i) => { a.setAttribute('cx', c2.sx(fit.anchors[i + 1])); a.setAttribute('cy', c2.sy(Math.min(fit.A[i], 20))); });
      const hx = fit.history.map((_, i) => i), hy = fit.history.map((v) => Math.log10(Math.max(v / N, 1e-3)));
      cx.update(pX, hx, hy);
      out.it.textContent = fit.iter; out.lam.textContent = sci(fit.lam, 0); out.chi.textContent = fmt(fit.chi / N, fit.chi / N < 10 ? 2 : 0);
      const ok = fit.last.accepted;
      out.ok.textContent = ok === null ? '—' : ok ? 'aceptado ✓' : 'rechazado ✗';
      out.ok.style.color = ok === null ? '' : ok ? 'var(--lm)' : 'var(--k)';
    }
    function once() { if (fit.iter >= 40) { stop(); return false; } fit.step(); draw(); return true; }
    function play() { if (timer) return; timer = setInterval(() => { if (!once()) stop(); }, 380); bPlay.textContent = '❚❚ pausa'; }
    function stop() { clearInterval(timer); timer = null; if (bPlay) bPlay.textContent = '▶ reproducir'; }
    const row = html('div', { class: 'chips row interactive', style: 'gap:12px' }, ctrls);
    const bStep = html('button', { class: 'chip', type: 'button' }, row, 'paso');
    const bPlay = html('button', { class: 'chip', type: 'button' }, row, '▶ reproducir');
    const bReset = html('button', { class: 'chip', type: 'button' }, row, 'reiniciar');
    bStep.addEventListener('click', () => { stop(); once(); });
    bPlay.addEventListener('click', () => (timer ? stop() : play()));
    bReset.addEventListener('click', reset);
    chips(ctrls, [{ label: '40 anclas', s: 3 }, { label: '60 anclas', s: 2 }, { label: '119 anclas', s: 1 }], (it) => { mesh = it.s; reset(); }).pick(1);
    chips(ctrls, [{ label: 'sin ruido', v: 0 }, { label: 'ruido 0.002', v: SIG }], (it) => { noise = it.v; reset(); }).pick(1);
    return {
      enter() { reset(); if (PRINT || LM.REDUCE) { while (fit.iter < 30) fit.step(); draw(); } },
      leave() { stop(); },
    };
  });

  /* ═════════ Modos de malla: dónde se ponen las anclas ═════════ */
  LM.fig('mesh', (host, { PRINT }) => {
    const N = 120, omega = Array.from({ length: N }, (_, i) => 100 + (i * 900) / (N - 1));
    const R = omega.map((w) => { const t = S.lorentz(w, 2.5, [[300, 400, 30], [600, 300, 60]]); return S.Rof(t[0], t[1]); });
    const W = host.clientWidth || 1000, H = host.clientHeight || 600;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' }, host);
    const L = 210, Rm = 30, pw = W - L - Rm, sx = (w) => L + ((w - 100) / 900) * pw;
    const mid = (i) => 0.5 * (omega[i] + omega[i + 1]);
    const full = omega.slice(0, -1).map((_, i) => mid(i));
    const half = full.filter((_, i) => i % 2 === 0);
    // adaptativa: malla gruesa (cada 8) y se añaden anclas donde interpolar R linealmente deja un error mayor que el ruido
    const noise = 0.004; const coarse = new Set(); for (let i = 0; i < N - 1; i += 8) coarse.add(i);
    const idx = [...coarse]; const adapt = new Set(idx);
    for (let pass = 0; pass < 4; pass++) {
      const s = [...adapt].sort((a, b) => a - b);
      for (let q = 0; q < s.length - 1; q++) {
        const a = s[q], b = s[q + 1]; if (b - a < 2) continue;
        let bad = 0; for (let i = a + 1; i < b; i++) { const t = (omega[i] - omega[a]) / (omega[b] - omega[a]); bad = Math.max(bad, Math.abs(R[a] + t * (R[b] - R[a]) - R[i])); }
        if (bad > noise) adapt.add(Math.round((a + b) / 2));
      }
    }
    const adaptive = [...adapt].sort((a, b) => a - b).map((i) => mid(i));
    const lanes = [
      { name: 'completa', sub: `${full.length} anclas`, a: full, c: '#3ee0c5' },
      { name: 'N/2', sub: `${half.length} anclas`, a: half, c: '#62c0ff' },
      { name: 'adaptativa', sub: `${adaptive.length} anclas`, a: adaptive, c: '#ffb44f' },
    ];
    // curva R arriba
    const top = 24, hR = 190, y0 = top + hR;
    const sy = (r) => y0 - r * (hR / 0.8);
    el('line', { class: 'ax', x1: L, x2: L + pw, y1: y0, y2: y0 }, svg);
    const t0 = el('text', { x: L - 18, y: top + 52, 'text-anchor': 'end', class: 'lbl' }, svg); t0.textContent = 'R medida';
    el('path', { d: omega.map((w, i) => `${i ? 'L' : 'M'}${sx(w).toFixed(1)} ${sy(R[i]).toFixed(1)}`).join(''), class: 'ln lw', 'stroke-width': 3, fill: 'none' }, svg);
    omega.forEach((w, i) => el('circle', { cx: sx(w), cy: sy(R[i]), r: 3, fill: '#eaf0f4', opacity: 0.8 }, svg));
    lanes.forEach((ln, i) => {
      const y = y0 + 70 + i * 92;
      const a = el('text', { x: L - 18, y: y + 6, 'text-anchor': 'end', class: 'lbl' }, svg); a.textContent = ln.name;
      const b = el('text', { x: L - 18, y: y + 38, 'text-anchor': 'end' }, svg); b.textContent = ln.sub;
      el('line', { class: 'ax', x1: L, x2: L + pw, y1: y + 14, y2: y + 14 }, svg);
      ln.a.forEach((w) => el('line', { x1: sx(w), x2: sx(w), y1: y - 14, y2: y + 14, stroke: ln.c, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg));
    });
    [100, 300, 500, 700, 900].forEach((w) => { el('line', { class: 'tick', x1: sx(w), x2: sx(w), y1: H - 38, y2: H - 28 }, svg); const t = el('text', { x: sx(w), y: H - 4, 'text-anchor': 'middle' }, svg); t.textContent = w; });
    return {};
  });

  /* ═════════ Colas: qué se supone fuera de la ventana (sobre ε₂ de R1.DAT) ═════════ */
  LM.fig('tails', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    const D = window.LM_R1;
    const w = D.eps.w, e2 = D.eps.e2;
    const lg = (v) => Math.log10(Math.max(v, 1e-3));
    const c = chart(view, { x: [3, 20000], logx: true, xticks: [3, 10, 20, 100, 1000, 4000, 20000], xfmt: String, y: [-2, 3], yticks: [-2, -1, 0, 1, 2, 3], yfmt: pow10, xlabel: 'número de onda  ν̃  (cm⁻¹)', ylabel: 'ε₂', m: { b: 66, l: 96 } });
    const inside = c.line(w, e2.map(lg), 'l2', 3.6);
    const lo = w[0], hi = w[w.length - 1], eLo = e2[0], eHi = e2[e2.length - 1];
    c.line([20, 20], [-2, 3], 'lw', 1.6, { 'stroke-dasharray': '2 8', opacity: 0.5 });
    c.line([4000, 4000], [-2, 3], 'lw', 1.6, { 'stroke-dasharray': '2 8', opacity: 0.5 });
    c.text(c.sx(21), c.sy(2.8), 'ventana de datos', 'lbl');
    const tailsLo = c.line([3, lo], [lg(eLo * (lo / 3)), lg(eLo)], 'llm', 4.2), tailsHi = c.line([hi, 20000], [lg(eHi), lg(eHi * Math.pow(hi / 20000, 3))], 'llm', 4.2);
    const zeroLo = c.line([3, lo * 0.9, lo], [-2, -2, lg(eLo)], 'lk', 4.2, { 'stroke-dasharray': '10 8' }), zeroHi = c.line([hi, hi * 1.1, 20000], [lg(eHi), -2, -2], 'lk', 4.2, { 'stroke-dasharray': '10 8' });
    const lab1 = c.text(c.sx(3.4), c.sy(1.55), 'σ₁ constante: ε₂ ∝ 1/ω', 'lbl lbl-lm');
    const lab2 = c.text(c.sx(20000), c.sy(-0.55), 'ε₂ ∝ ω⁻³', 'lbl lbl-lm', 'end');
    const lab3 = c.text(c.sx(3.4), c.sy(-1.4), 'ε₂ → 0 en el nodo de borde', 'lbl lbl-k');
    const set = (soft) => { [tailsLo, tailsHi, lab1, lab2].forEach((e) => e.setAttribute('opacity', soft ? 1 : 0)); [zeroLo, zeroHi, lab3].forEach((e) => e.setAttribute('opacity', soft ? 0 : 1)); };
    const ch = chips(ctrls, [{ label: 'colas suaves (conductor / no transparente)', soft: true }, { label: 'ε₂ → 0 en los bordes (aislante transparente)', soft: false }], (it) => set(it.soft));
    ch.pick(1);
    return { enter() { ch.pick(1); c.showAll(); } };
  });

  /* ═════════ Valle de χ²: un dato fija una suma, no cada parámetro ═════════ */
  LM.fig('valley', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    const svg = el('svg', { viewBox: '0 0 1000 700', class: 'chart' }, view);
    const off = document.createElement('canvas'); off.width = 1000; off.height = 700;
    let second = false;
    const X = (p) => 90 + ((p + 0.4) / 2.4) * 860, Y = (p) => 640 - ((p + 0.4) / 2.4) * 580;
    function paint() {
      const W = 1000, H = 700, g = off.getContext('2d'), img = g.createImageData(W, H);
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const p1 = ((px - 90) / 860) * 2.4 - 0.4, p2 = ((640 - py) / 580) * 2.4 - 0.4;
        let c2 = Math.pow(1 - p1 - p2, 2) / 0.06;
        if (second) c2 += Math.pow(0.2 - (p1 - p2), 2) / 0.06;
        const v = Math.exp(-Math.sqrt(c2) * 0.55), i = (py * W + px) * 4;
        img.data[i] = 62 * v + 8; img.data[i + 1] = 224 * v + 11; img.data[i + 2] = 197 * v + 15; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }
    function overlay() {
      svg.innerHTML = '';
      const im = el('image', { x: 0, y: 0, width: 1000, height: 700, preserveAspectRatio: 'none' }, svg);
      im.setAttribute('href', off.toDataURL());
      el('line', { class: 'ax', x1: X(-0.4), x2: X(2), y1: Y(-0.4), y2: Y(-0.4) }, svg); el('line', { class: 'ax', x1: X(-0.4), x2: X(-0.4), y1: Y(-0.4), y2: Y(2) }, svg);
      const tx = el('text', { x: X(2), y: 690, 'text-anchor': 'end', class: 'lbl' }, svg); tx.textContent = 'p₁';
      const ty = el('text', { x: 100, y: 40, class: 'lbl' }, svg); ty.textContent = 'p₂';
      el('line', { x1: X(-0.4), y1: Y(1.4), x2: X(1.4), y2: Y(-0.4), stroke: '#ffb44f', 'stroke-width': 3, 'stroke-dasharray': '2 8', 'stroke-linecap': 'round' }, svg);
      const l = el('text', { x: X(1.02), y: Y(0.28) - 12, class: 'lbl lbl-2' }, svg); l.textContent = 'p₁ + p₂ = 1';
      if (second) {
        el('line', { x1: X(-0.2), y1: Y(-0.4), x2: X(1.4), y2: Y(1.2), stroke: '#62c0ff', 'stroke-width': 3, 'stroke-dasharray': '2 8', 'stroke-linecap': 'round' }, svg);
        const m = el('text', { x: X(1.1), y: Y(1.45), class: 'lbl lbl-1' }, svg); m.textContent = 'p₁ − p₂ = 0.2';
        el('circle', { cx: X(0.6), cy: Y(0.4), r: 12, fill: '#eaf0f4', stroke: '#080b0f', 'stroke-width': 4 }, svg);
        const t = el('text', { x: X(0.6) + 22, y: Y(0.4) + 8, class: 't-ink lbl' }, svg); t.textContent = '(0.6, 0.4)';
      }
    }
    const ch = chips(ctrls, [{ label: 'un dato: y = p₁ + p₂ = 1', v: false }, { label: 'con un segundo dato independiente', v: true }], (it) => { second = it.v; paint(); overlay(); });
    ch.pick(0);
    return { enter() { ch.pick(second ? 1 : 0); } };
  });

  /* ═════════ Continuación de mallas: de gruesa a fina, con el ε₂ real de R1.DAT ═════════ */
  LM.fig('levels', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    const D = window.LM_R1, w = D.eps.w, e2 = D.eps.e2;
    const lo = 205, hi = 270;
    const idx = []; for (let i = 0; i < w.length; i++) if (w[i] >= lo && w[i] <= hi) idx.push(i);
    const xs = idx.map((i) => w[i]), ys = idx.map((i) => e2[i]);
    const c = chart(view, { x: [lo, hi], y: [0, 450], xticks: [210, 220, 230, 240, 250, 260, 270], yticks: [0, 100, 200, 300, 400], xlabel: 'número de onda  ν̃  (cm⁻¹)', ylabel: 'ε₂', m: { b: 66, l: 96 } });
    c.line(xs, ys, 'l2', 5, { opacity: 0.35 });
    const lines = [16, 8, 4, 2, 1].map(() => c.line([lo], [0], 'llm', 3.6));
    const dotsG = el('g', {}, c.gData);
    const txt = c.text(c.sx(hi) - 8, c.sy(430), '', 'lbl lbl-lm', 'end');
    const strides = [64, 24, 8, 3, 1];
    function show(lv) {
      const s = strides[lv];
      const pick = []; for (let i = 0; i < w.length; i += s) pick.push(i);
      const px = pick.map((i) => w[i]), py = pick.map((i) => e2[i]);
      const m = px.map((x, i) => (x >= lo - 20 && x <= hi + 20 ? i : -1)).filter((i) => i >= 0);
      lines.forEach((l, k) => l.setAttribute('opacity', k === 0 ? 1 : 0));
      c.update(lines[0], m.map((i) => px[i]), m.map((i) => py[i]));
      dotsG.innerHTML = '';
      m.forEach((i) => { if (px[i] >= lo && px[i] <= hi) el('circle', { cx: c.sx(px[i]), cy: c.sy(py[i]), r: s > 8 ? 7 : s > 2 ? 5 : 3, fill: '#3ee0c5', stroke: '#080b0f', 'stroke-width': 2 }, dotsG); });
      const inWin = m.filter((i) => px[i] >= lo && px[i] <= hi);
      txt.textContent = `nivel ${lv + 1}/5 · ${inWin.length} anclas en esta ventana · pico = ${fmt(Math.max(...inWin.map((i) => py[i])), 1)}`;
    }
    const ch = chips(ctrls, strides.map((s, i) => ({ label: `nivel ${i + 1}  (paso ${s === 1 ? 1 : s})` })), (_, i) => show(i));
    ch.pick(4);
    return { enter() { ch.pick(0); if (!PRINT && !LM.REDUCE) { let k = 0; const t = setInterval(() => { k++; ch.pick(Math.min(k, 4)); if (k >= 4) clearInterval(t); }, 1100); } else ch.pick(4); } };
  });
})();
