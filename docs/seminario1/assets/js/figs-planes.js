/* Planos complejos (N̂ ↔ ε̂, círculo de fase), ley de Beer y lámina con reflexiones múltiples. */
(() => {
  'use strict';
  const { el, html, clamp, lerp, fmt, loop, svgPoint, box, slider, chips, chart, TAU } = window.LMU;

  /* ═════════ Dos planos: N̂ = n + ik  y  ε̂ = N̂² ═════════ */
  LM.fig('argand', (host, { PRINT }) => {
    const mode = host.dataset.mode || 'drag';      // 'drag' | 'circle'
    const { view, ctrls } = box(host);
    const W = 1000, H = 640;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' }, view);
    const defs = el('defs', {}, svg);
    const cl = el('clipPath', { id: `cl-${mode}-${Math.random().toString(36).slice(2, 6)}` }, defs);
    const cid = cl.id;

    const circle = mode === 'circle';
    // rangos de cada plano
    const NR = circle ? { x: [0, 4], y: [0, 4.3] } : { x: [0, 4], y: [0, 3] };
    const ER = circle ? { x: [-4, 14], y: [0, 19.3] } : { x: [-9, 16], y: [0, 25] };
    const pl = { w: 410, h: 440, y0: 70 };
    const L = { x: 40, ...pl }, Rr = { x: 560, ...pl };
    const mapN = { sx: (v) => L.x + ((v - NR.x[0]) / (NR.x[1] - NR.x[0])) * L.w, sy: (v) => L.y0 + L.h - ((v - NR.y[0]) / (NR.y[1] - NR.y[0])) * L.h };
    const mapE = { sx: (v) => Rr.x + ((v - ER.x[0]) / (ER.x[1] - ER.x[0])) * Rr.w, sy: (v) => Rr.y0 + Rr.h - ((v - ER.y[0]) / (ER.y[1] - ER.y[0])) * Rr.h };
    el('rect', { x: L.x, y: L.y0, width: L.w, height: L.h }, cl);
    const cl2 = el('clipPath', { id: cid + 'e' }, defs); el('rect', { x: Rr.x, y: Rr.y0, width: Rr.w, height: Rr.h }, cl2);

    const frame = (P, m, R, xl, yl, tx, ty) => {
      el('rect', { x: P.x, y: P.y0, width: P.w, height: P.h, fill: '#0d1218', stroke: '#243040', 'stroke-width': 1.5 }, svg);
      const gs = (R.x[1] - R.x[0]) > 30 ? 10 : (R.x[1] - R.x[0]) > 12 ? 5 : 1;
      for (let v = Math.ceil(R.x[0] / gs) * gs; v <= R.x[1]; v += gs) el('line', { class: 'gr', x1: m.sx(v), x2: m.sx(v), y1: P.y0, y2: P.y0 + P.h }, svg);
      const gy = R.y[1] > 40 ? 10 : R.y[1] > 12 ? 5 : 1;
      for (let v = 0; v <= R.y[1]; v += gy) el('line', { class: 'gr', x1: P.x, x2: P.x + P.w, y1: m.sy(v), y2: m.sy(v) }, svg);
      if (R.x[0] < 0) el('line', { class: 'ax', x1: m.sx(0), x2: m.sx(0), y1: P.y0, y2: P.y0 + P.h }, svg);
      el('line', { class: 'ax', x1: P.x, x2: P.x + P.w, y1: m.sy(0), y2: m.sy(0) }, svg);
      el('text', { x: P.x, y: P.y0 - 20, class: 'lbl t-ink', style: 'font-size:27px' }, svg).textContent = tx;
      el('text', { x: P.x + P.w, y: P.y0 + P.h + 34, class: 'lbl', 'text-anchor': 'end' }, svg).textContent = xl;
      el('text', { x: P.x + 8, y: P.y0 + 24, class: 'lbl' }, svg).textContent = yl;
    };
    frame(L, mapN, NR, 'n', 'k', 'N̂ = n + ik', 0);
    frame(Rr, mapE, ER, 'ε₁', 'ε₂', 'ε̂ = N̂²', 0);
    // flecha de elevación al cuadrado
    el('text', { x: 505, y: 320, 'text-anchor': 'middle', style: 'font-size:36px;fill:#3ee0c5;font-family:var(--mono)' }, svg).textContent = '→';
    el('text', { x: 505, y: 358, 'text-anchor': 'middle', class: 'lbl', style: 'fill:#3ee0c5' }, svg).textContent = '( )²';

    const gL = el('g', { 'clip-path': `url(#${cid})` }, svg), gR = el('g', { 'clip-path': `url(#${cid}e)` }, svg);
    const radL = el('circle', { fill: 'none', stroke: '#354557', 'stroke-dasharray': '4 8', 'stroke-width': 2 }, gL);
    const radR = el('circle', { fill: 'none', stroke: '#354557', 'stroke-dasharray': '4 8', 'stroke-width': 2 }, gR);
    const vecL = el('line', { stroke: '#62c0ff', 'stroke-width': 4 }, gL), vecR = el('line', { stroke: '#ffb44f', 'stroke-width': 4 }, gR);
    const arcL = el('path', { fill: 'none', stroke: '#62c0ff', 'stroke-width': 3 }, gL), arcR = el('path', { fill: 'none', stroke: '#ffb44f', 'stroke-width': 3 }, gR);
    const curveL = el('path', { class: 'ln', stroke: '#3ee0c5', 'stroke-width': 4, fill: 'none' }, gL), curveR = el('path', { class: 'ln', stroke: '#3ee0c5', 'stroke-width': 4, fill: 'none' }, gR);
    const dotL = el('circle', { r: 15, fill: '#62c0ff', stroke: '#080b0f', 'stroke-width': 4, class: mode === 'drag' ? 'drag' : '', 'data-drag': 1 }, svg);
    const dotR = el('circle', { r: 15, fill: '#ffb44f', stroke: '#080b0f', 'stroke-width': 4, class: mode === 'drag' ? 'drag' : '', 'data-drag': 1 }, svg);
    const tL = el('text', { class: 'lbl t-ink', 'text-anchor': 'start', style: 'font-size:23px' }, svg);
    const tR = el('text', { class: 'lbl t-ink', 'text-anchor': 'start', style: 'font-size:23px' }, svg);
    const tkL = circle ? el('g', {}, svg) : null;

    const S = { n: 2.2, k: 1.1, th: 1.0 };
    let Rv = 0.14;
    const readout = html('div', { class: 'readout', style: 'position:absolute;left:0;right:0;bottom:0' }, view);

    const arcPath = (m, R, cx, cy, a, rad) => {
      const x0 = m.sx(cx) + rad, y0 = m.sy(cy);
      const x1 = m.sx(cx) + rad * Math.cos(a), y1 = m.sy(cy) - rad * Math.sin(a);
      return `M ${x0} ${y0} A ${rad} ${rad} 0 ${a > Math.PI ? 1 : 0} 0 ${x1} ${y1}`;
    };

    function circlePoints() {
      const c = (1 + Rv) / (1 - Rv), r = (2 * Math.sqrt(Rv)) / (1 - Rv);
      const ptsN = [], ptsE = [];
      for (let i = 0; i <= 240; i++) {
        const th = (i / 240) * Math.PI;
        const n = c + r * Math.cos(th), k = r * Math.sin(th);
        ptsN.push([n, k]); ptsE.push([n * n - k * k, 2 * n * k]);
      }
      return { c, r, ptsN, ptsE };
    }
    const toPath = (pts, m) => pts.map((p, i) => (i ? 'L' : 'M') + m.sx(p[0]).toFixed(1) + ' ' + m.sy(p[1]).toFixed(1)).join('');

    function render() {
      let n, k;
      if (circle) {
        const { c, r, ptsN, ptsE } = circlePoints();
        n = c + r * Math.cos(S.th); k = r * Math.sin(S.th);
        curveL.setAttribute('d', toPath(ptsN, mapN)); curveR.setAttribute('d', toPath(ptsE, mapE));
        tkL.innerHTML = '';
        // punto transparente (k = 0)
        const nt = c + r;
        el('circle', { cx: mapN.sx(nt), cy: mapN.sy(0), r: 7, fill: 'none', stroke: '#eaf0f4', 'stroke-width': 2.5 }, tkL);
        el('text', { x: mapN.sx(nt) - 12, y: mapN.sy(0) - 18, class: 'lbl', 'text-anchor': 'end', style: 'font-size:21px' }, tkL).textContent = `k=0 → n=${fmt(nt, 2)}`;
      } else { n = S.n; k = S.k; }
      const e1 = n * n - k * k, e2 = 2 * n * k, mod = Math.hypot(e1, e2);
      dotL.setAttribute('cx', mapN.sx(n)); dotL.setAttribute('cy', mapN.sy(k));
      dotR.setAttribute('cx', mapE.sx(e1)); dotR.setAttribute('cy', mapE.sy(e2));
      vecL.setAttribute('x1', mapN.sx(0)); vecL.setAttribute('y1', mapN.sy(0)); vecL.setAttribute('x2', mapN.sx(n)); vecL.setAttribute('y2', mapN.sy(k));
      vecR.setAttribute('x1', mapE.sx(0)); vecR.setAttribute('y1', mapE.sy(0)); vecR.setAttribute('x2', mapE.sx(e1)); vecR.setAttribute('y2', mapE.sy(e2));
      const th = Math.atan2(k, n), ph = Math.atan2(e2, e1);
      if (!circle) {
        radL.setAttribute('cx', mapN.sx(0)); radL.setAttribute('cy', mapN.sy(0)); radL.setAttribute('r', Math.hypot(n, k) / (NR.x[1] - NR.x[0]) * L.w);
        radR.setAttribute('cx', mapE.sx(0)); radR.setAttribute('cy', mapE.sy(0)); radR.setAttribute('r', mod / (ER.x[1] - ER.x[0]) * Rr.w);
        arcL.setAttribute('d', arcPath(mapN, NR, 0, 0, Math.max(th, 0.01), 78));
        arcR.setAttribute('d', arcPath(mapE, ER, 0, 0, Math.max(ph, 0.01), 78));
      }
      tL.setAttribute('x', clamp(mapN.sx(n) + 22, L.x + 6, L.x + L.w - 190)); tL.setAttribute('y', clamp(mapN.sy(k) - 22, L.y0 + 34, L.y0 + L.h - 10));
      tL.textContent = `(${fmt(n, 2)}, ${fmt(k, 2)})`;
      tR.setAttribute('x', clamp(mapE.sx(e1) + 22, Rr.x + 6, Rr.x + Rr.w - 190)); tR.setAttribute('y', clamp(mapE.sy(e2) - 22, Rr.y0 + 34, Rr.y0 + Rr.h - 10));
      tR.textContent = `(${fmt(e1, 1)}, ${fmt(e2, 1)})`;
      readout.innerHTML = circle
        ? `<span><b class="clm">R</b> <span class="v">${fmt(Rv, 3)}</span></span><span><b class="c1">n</b> <span class="v">${fmt(n, 2)}</span></span><span><b class="ck">k</b> <span class="v">${fmt(k, 2)}</span></span><span><b class="c1">ε₁</b> <span class="v">${fmt(e1, 2)}</span></span><span><b class="c2">ε₂</b> <span class="v">${fmt(e2, 2)}</span></span>`
        : `<span><b class="c1">n</b> <span class="v">${fmt(n, 2)}</span></span><span><b class="ck">k</b> <span class="v">${fmt(k, 2)}</span></span><span><b class="c1">ε₁=n²−k²</b> <span class="v">${fmt(e1, 2)}</span></span><span><b class="c2">ε₂=2nk</b> <span class="v">${fmt(e2, 2)}</span></span><span><b class="mute">arg ε̂ = 2·arg N̂</b> <span class="v">${fmt(ph * 180 / Math.PI, 0)}° = 2·${fmt(th * 180 / Math.PI, 0)}°</span></span>`;
    }

    // arrastre
    const clampN = (n, k) => [clamp(n, 0.02, NR.x[1]), clamp(k, 0, NR.y[1])];
    const unN = (p) => [NR.x[0] + ((p.x - L.x) / L.w) * (NR.x[1] - NR.x[0]), NR.y[0] + ((L.y0 + L.h - p.y) / L.h) * (NR.y[1] - NR.y[0])];
    const unE = (p) => [ER.x[0] + ((p.x - Rr.x) / Rr.w) * (ER.x[1] - ER.x[0]), ER.y[0] + ((Rr.y0 + Rr.h - p.y) / Rr.h) * (ER.y[1] - ER.y[0])];
    if (!circle) {
      const drag = (dot, fn) => {
        dot.addEventListener('pointerdown', (e) => { dot.setPointerCapture(e.pointerId); e.preventDefault(); });
        dot.addEventListener('pointermove', (e) => { if (!dot.hasPointerCapture(e.pointerId)) return; fn(svgPoint(svg, e)); render(); });
      };
      drag(dotL, (p) => { const [n, k] = unN(p); [S.n, S.k] = clampN(n, k); });
      drag(dotR, (p) => {
        const [e1, e2] = unE(p); const e2c = Math.max(e2, 0), mod = Math.hypot(e1, e2c);
        S.n = Math.sqrt((mod + e1) / 2); S.k = Math.sqrt(Math.max(0, (mod - e1) / 2));
        [S.n, S.k] = clampN(S.n, S.k);
      });
    } else {
      const pick = (p) => {
        const { c, r } = circlePoints();
        const [n, k] = unN(p);
        S.th = clamp(Math.atan2(Math.max(k, 0), n - c), 0.001, Math.PI - 0.001);
        auto = false; render();
      };
      svg.addEventListener('pointerdown', (e) => { if (svgPoint(svg, e).x < L.x + L.w + 10) { svg.setPointerCapture(e.pointerId); pick(svgPoint(svg, e)); } });
      svg.addEventListener('pointermove', (e) => { if (svg.hasPointerCapture(e.pointerId)) pick(svgPoint(svg, e)); });
    }

    let auto = true, tween = null;
    if (circle) {
      slider(ctrls, { label: 'R', min: 0.03, max: 0.7, step: 0.005, value: Rv, color: 'var(--lm)', fmtv: (v) => fmt(v, 3), onInput: (v) => { Rv = v; render(); } });
      chips(ctrls, [{ label: 'vidrio R≈0.04', r: 0.04 }, { label: 'R1 (extremo alto) R=0.14', r: 0.1396 }, { label: 'semiconductor R≈0.30', r: 0.3 }], (p) => { Rv = p.r; ctrls.querySelector('input').value = p.r; ctrls.querySelector('output').textContent = fmt(p.r, 3); render(); });
      const b = html('button', { class: 'chip', type: 'button' }, ctrls, 'recorrer'); b.addEventListener('click', () => { auto = true; });
    } else {
      chips(ctrls, [{ label: 'transparente', n: 2.2, k: 0.05 }, { label: 'absorbente', n: 2.2, k: 1.1 }, { label: 'cerca del metal', n: 0.6, k: 2.4 }], (p) => { S.n = p.n; S.k = p.k; render(); });
    }
    render();
    const lp = loop((t) => { if (circle && auto) { S.th = Math.PI * (0.5 - 0.5 * Math.cos(t * 0.5)); render(); } });
    return {
      enter() { render(); if (circle && !PRINT && !LM.REDUCE) lp.start(); },
      leave() { lp.stop(); },
    };
  });

  /* ═════════ Ley de Beer: α = 4π ν̃ k ═════════ */
  LM.fig('beer', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    const ro = html('div', { class: 'readout', style: 'position:absolute;right:0;top:0' }, view);
    const ch = chart(view, { x: [0, 100], y: [0, 1], xticks: [0, 20, 40, 60, 80, 100], yticks: [0, 0.5, 1], xfmt: (v) => v, xlabel: 'profundidad z  (µm)', ylabel: 'I(z) / I₀', m: { t: 56 } });
    const xs = Array.from({ length: 201 }, (_, i) => i * 0.5);
    const path = ch.line(xs, xs.map(() => 1), 'llm', 5);
    const mark = el('line', { class: 'hoverline', stroke: '#ffb44f', 'stroke-width': 2 }, ch.gTop);
    const mt = el('text', { class: 'lbl lbl-2' }, ch.gTop);
    const dot = el('circle', { r: 8, fill: '#ffb44f' }, ch.gTop);
    let nu = 1000, k = 0.05;
    function upd() {
      const a = 4 * Math.PI * nu * k;            // cm⁻¹
      const am = a / 1e4;                        // µm⁻¹
      ch.update(path, xs, xs.map((z) => Math.exp(-am * z)));
      const d = 1 / am;
      const vis = d <= 100;
      mark.setAttribute('opacity', vis ? 1 : 0); dot.setAttribute('opacity', vis ? 1 : 0); mt.setAttribute('opacity', vis ? 1 : 0);
      if (vis) {
        mark.setAttribute('x1', ch.sx(d)); mark.setAttribute('x2', ch.sx(d)); mark.setAttribute('y1', ch.sy(Math.exp(-1))); mark.setAttribute('y2', ch.sy(0));
        dot.setAttribute('cx', ch.sx(d)); dot.setAttribute('cy', ch.sy(Math.exp(-1)));
        mt.setAttribute('x', ch.sx(d) + 14); mt.setAttribute('y', ch.sy(Math.exp(-1)) - 14); mt.textContent = `1/α = ${fmt(d, d < 10 ? 2 : 1)} µm`;
      }
      ro.innerHTML = `<span><b class="clm">α</b> <span class="v">${a < 100 ? fmt(a, 1) : Math.round(a)}</span> cm⁻¹</span><span><b class="c2">1/α</b> <span class="v">${d < 1000 ? fmt(d, d < 10 ? 2 : 1) : Math.round(d)}</span> µm</span>`;
    }
    const lg = (v) => Math.pow(10, v);
    slider(ctrls, { label: 'ν̃', min: 1.7, max: 3.7, step: 0.01, value: Math.log10(nu), color: 'var(--vio)', fmtv: (v) => `${Math.round(lg(v))} cm⁻¹`, onInput: (v) => { nu = lg(v); upd(); } });
    slider(ctrls, { label: 'k', min: -3, max: 0.4, step: 0.01, value: Math.log10(k), color: 'var(--k)', fmtv: (v) => fmt(lg(v), lg(v) < 0.1 ? 3 : 2), onInput: (v) => { k = lg(v); upd(); } });
    upd();
    return { enter() { ch.reveal(900); if (PRINT) ch.showAll(); } };
  });

  /* ═════════ Lámina: suma geométrica de reflexiones incoherentes ═════════ */
  LM.fig('slab', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    const W = 1000, H = 620;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' }, view);
    const defs = el('defs', {}, svg);
    const mk = el('marker', { id: 'ah-s', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, defs); el('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#3ee0c5' }, mk);
    // lámina y rayos
    const sx0 = 70, sx1 = 330, top = 120, bot = 440;
    el('rect', { x: sx0, y: top, width: sx1 - sx0, height: bot - top, fill: 'rgba(98,192,255,.07)', stroke: '#354557', 'stroke-width': 2 }, svg);
    el('text', { x: sx0 + 130, y: bot + 40, 'text-anchor': 'middle', class: 'lbl' }, svg).textContent = 'lámina de espesor d';
    const ray = (x1, y1, x2, y2, col, w, mk2) => el('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': w, 'marker-end': mk2 ? 'url(#ah-s)' : '' }, svg);
    ray(0, 200, sx0, 200, '#eaf0f4', 4);
    ray(sx0, 200, sx1, 290, '#62c0ff', 3.5); ray(sx1, 290, sx0, 380, '#62c0ff', 2.6); ray(sx0, 380, sx1, 430, '#62c0ff', 1.8);
    ray(sx1, 290, 450, 320, '#3ee0c5', 4.5, true);
    ray(sx0, 200, 8, 150, '#ffb44f', 3, true);
    el('text', { x: 8, y: 118, class: 'lbl lbl-2' }, svg).textContent = 'R';
    el('text', { x: 392, y: 300, class: 'lbl lbl-lm', style: 'font-size:23px' }, svg).textContent = '(1−R)² x';
    el('text', { x: 400, y: 360, class: 'lbl', style: 'font-size:21px' }, svg).textContent = '+ (1−R)² x · R²x² + …';
    // barras
    const bx = 560, bw = 70, gap = 18, by = 440, hs = 380;
    el('text', { x: bx - 2, y: 58, class: 'lbl' }, svg).textContent = 'aportes a T';
    el('line', { class: 'ax', x1: bx - 10, x2: bx + 6 * (bw + gap), y1: by, y2: by }, svg);
    const bars = [], dots = [];
    for (let m = 0; m < 6; m++) bars.push(el('rect', { x: bx + m * (bw + gap), width: bw, fill: '#3ee0c5', opacity: 0.85 }, svg));
    const cum = el('path', { class: 'ln', stroke: '#ffb44f', 'stroke-width': 3.5, 'stroke-dasharray': '1 9', 'stroke-linecap': 'round' }, svg);
    const tline = el('line', { class: 'hoverline', stroke: '#ffb44f', x1: bx - 10, x2: bx + 6 * (bw + gap) }, svg);
    const ttxt = el('text', { x: bx + 6 * (bw + gap), 'text-anchor': 'end', class: 'lbl lbl-2', style: 'font-size:23px' }, svg);
    for (let m = 0; m < 6; m++) el('text', { x: bx + m * (bw + gap) + bw / 2, y: by + 34, 'text-anchor': 'middle', class: '' }, svg).textContent = `m=${m}`;
    const ro = html('div', { class: 'readout', style: 'position:absolute;left:0;right:0;bottom:0' }, view);
    let R = 0.3, ad = 0.5;
    function upd() {
      const x = Math.exp(-ad), q = R * R * x * x, t0 = (1 - R) * (1 - R) * x;
      const T = t0 / (1 - q);
      let acc = 0, d = '';
      for (let m = 0; m < 6; m++) {
        const v = t0 * Math.pow(q, m);
        const h = v * hs;
        bars[m].setAttribute('y', by - h); bars[m].setAttribute('height', Math.max(h, 0));
        acc += v;
        d += (m ? 'L' : 'M') + (bx + m * (bw + gap) + bw / 2) + ' ' + (by - acc * hs);
      }
      cum.setAttribute('d', d);
      const ty = by - T * hs;
      tline.setAttribute('y1', ty); tline.setAttribute('y2', ty);
      ttxt.setAttribute('y', ty - 12); ttxt.textContent = `T = ${fmt(T, 3)}`;
      ro.innerHTML = `<span><b class="lbl-2 c2">x = e^(−αd)</b> <span class="v">${fmt(x, 3)}</span></span><span><b class="clm">(1−R)²x</b> <span class="v">${fmt(t0, 3)}</span></span><span><b class="c2">R²x²</b> <span class="v">${fmt(q, 3)}</span></span><span><b class="clm">T</b> <span class="v">${fmt(T, 3)}</span></span>`;
    }
    slider(ctrls, { label: 'R', min: 0, max: 0.8, step: 0.01, value: R, color: 'var(--e2)', onInput: (v) => { R = v; upd(); } });
    slider(ctrls, { label: 'αd', min: 0, max: 3, step: 0.02, value: ad, color: 'var(--k)', onInput: (v) => { ad = v; upd(); } });
    upd();
    return {};
  });
})();
