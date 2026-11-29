/* Utilidades compartidas y las primeras figuras: portada, onda en el medio (n, k) y desfase P–E. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;

  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const html = (tag, attrs = {}, parent, text) => {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fmt = (x, d = 2) => (Math.abs(x) < 0.5 * Math.pow(10, -d) ? 0 : x).toFixed(d).replace('-', '−');
  const sci = (x, d = 2) => {
    if (x === 0) return '0';
    const e = Math.floor(Math.log10(Math.abs(x)));
    return `${(x / Math.pow(10, e)).toFixed(d)}×10${String(e).replace('-', '⁻').replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])}`;
  };
  let uid = 0;
  const nextId = (p) => `${p}${++uid}`;

  /** Bucle de animación que se detiene al salir de la diapositiva. */
  function loop(fn) {
    let id = 0, run = false, t0 = 0;
    const frame = (t) => { if (!run) return; fn((t - t0) / 1000); id = requestAnimationFrame(frame); };
    return {
      start() { if (run) return; run = true; t0 = performance.now(); id = requestAnimationFrame(frame); },
      stop() { run = false; cancelAnimationFrame(id); },
    };
  }

  /** Convierte un evento de puntero a coordenadas del SVG (válido con el escenario escalado). */
  function svgPoint(svg, ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  /** Estructura estándar de una figura: zona de dibujo + fila de controles. */
  function box(host) {
    host.classList.add('figbox');
    const view = html('div', { class: 'view' }, host);
    const ctrls = html('div', { class: 'ctrl-row interactive' }, host);
    return { view, ctrls };
  }
  function slider(parent, { label, min, max, step, value, color, fmtv = (v) => fmt(v, 2), onInput }) {
    const w = html('div', { class: 'ctrl' }, parent);
    html('label', {}, w, label);
    const r = html('input', { type: 'range', min, max, step, value }, w);
    if (color) r.style.setProperty('--c', color);
    const o = html('output', {}, w);
    const upd = () => { o.textContent = fmtv(+r.value); };
    r.addEventListener('input', () => { upd(); onInput(+r.value); });
    upd();
    return { input: r, set(v) { r.value = v; upd(); }, get: () => +r.value };
  }
  function chips(parent, items, onPick) {
    const w = html('div', { class: 'chips row interactive', style: 'gap:12px' }, parent);
    const bs = items.map((it, i) => {
      const b = html('button', { class: 'chip', type: 'button' }, w, it.label);
      b.addEventListener('click', () => { bs.forEach((x) => x.classList.remove('on')); b.classList.add('on'); onPick(it, i); });
      return b;
    });
    return { buttons: bs, pick(i) { bs[i].click(); } };
  }

  /* ───────── Gráfico de líneas con ejes ───────── */
  function chart(host, o) {
    const W = host.clientWidth || 800, H = host.clientHeight || 400;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' }, host);
    const m = Object.assign({ l: 92, r: 26, t: 22, b: 66 }, o.m);
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const lx = (v) => (o.logx ? Math.log(v) : v);
    const x0 = lx(o.x[0]), x1 = lx(o.x[1]);
    const sx = (v) => m.l + ((lx(v) - x0) / (x1 - x0)) * pw;
    let ylo = o.y[0], yhi = o.y[1];
    const sy = (v) => m.t + ph - ((v - ylo) / (yhi - ylo)) * ph;
    const cid = nextId('clip');
    const defs = el('defs', {}, svg);
    const cp = el('clipPath', { id: cid }, defs);
    const crect = el('rect', { x: m.l - 1, y: m.t - 6, width: pw + 2, height: ph + 12 }, cp);
    const gAxes = el('g', {}, svg);
    const gData = el('g', { 'clip-path': `url(#${cid})` }, svg);
    const gTop = el('g', {}, svg);

    function axes() {
      gAxes.innerHTML = '';
      const xt = o.xticks || [], yt = o.yticks || [];
      yt.forEach((v) => {
        if (o.grid !== false) el('line', { class: 'gr', x1: m.l, x2: m.l + pw, y1: sy(v), y2: sy(v) }, gAxes);
        const t = el('text', { x: m.l - 14, y: sy(v) + 7, 'text-anchor': 'end' }, gAxes);
        t.textContent = (o.yfmt || ((q) => String(q).replace('-', '−')))(v);
      });
      xt.forEach((v) => {
        el('line', { class: 'tick', x1: sx(v), x2: sx(v), y1: m.t + ph, y2: m.t + ph + 9 }, gAxes);
        const t = el('text', { x: sx(v), y: m.t + ph + 34, 'text-anchor': 'middle' }, gAxes);
        t.textContent = (o.xfmt || String)(v);
      });
      el('line', { class: 'ax', x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph }, gAxes);
      el('line', { class: 'ax', x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph }, gAxes);
      if (o.xlabel) { const t = el('text', { class: 'lbl', x: m.l + pw, y: H - 8, 'text-anchor': 'end' }, gAxes); t.textContent = o.xlabel; }
      if (o.ylabel) { const t = el('text', { class: 'lbl', x: m.l, y: 14, 'text-anchor': 'start' }, gAxes); t.textContent = o.ylabel; }
      if (o.zero !== false && ylo < 0 && yhi > 0) el('line', { class: 'ax', x1: m.l, x2: m.l + pw, y1: sy(0), y2: sy(0), 'stroke-dasharray': '2 7' }, gAxes);
    }
    axes();

    const api = {
      svg, W, H, m, pw, ph, sx, sy, gData, gTop,
      setY(a, b, ticks) { ylo = a; yhi = b; if (ticks) o.yticks = ticks; axes(); },
      line(xs, ys, cls, width = 3, extra = {}) {
        let d = '';
        for (let i = 0; i < xs.length; i++) d += (i ? 'L' : 'M') + sx(xs[i]).toFixed(1) + ' ' + sy(ys[i]).toFixed(1);
        return el('path', Object.assign({ d, class: `ln ${cls}`, 'stroke-width': width }, extra), gData);
      },
      update(path, xs, ys) {
        let d = '';
        for (let i = 0; i < xs.length; i++) d += (i ? 'L' : 'M') + sx(xs[i]).toFixed(1) + ' ' + sy(ys[i]).toFixed(1);
        path.setAttribute('d', d);
      },
      /** Revela el área de datos de izquierda a derecha. */
      reveal(ms = 1600) {
        crect.setAttribute('width', 0);
        const t0 = performance.now();
        const f = (t) => {
          const u = clamp((t - t0) / ms, 0, 1), e = 1 - Math.pow(1 - u, 3);
          crect.setAttribute('width', (pw + 2) * e);
          if (u < 1) requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      },
      showAll() { crect.setAttribute('width', pw + 2); },
      text(x, y, s, cls = 'lbl', anchor = 'start') { const t = el('text', { x, y, class: cls, 'text-anchor': anchor }, gTop); t.textContent = s; return t; },
      /** Cursor con valores al pasar el ratón. series: [{xs, ys, name, cls, fmt}] */
      hover(series, xfmt = (v) => fmt(v, 1)) {
        const line = el('line', { class: 'hoverline', y1: m.t, y2: m.t + ph, opacity: 0 }, gTop);
        const dots = series.map((s) => el('circle', { r: 6, class: 'dot', fill: s.color, stroke: '#080b0f', 'stroke-width': 2.5, opacity: 0 }, gTop));
        const tx = el('text', { x: m.l + 14, y: m.t + 30, class: 'lbl t-ink' }, gTop);
        const hit = el('rect', { x: m.l, y: m.t, width: pw, height: ph, fill: 'transparent' }, svg);
        const find = (xs, v) => { let a = 0, b = xs.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (xs[c] <= v) a = c; else b = c; } return Math.abs(xs[a] - v) < Math.abs(xs[b] - v) ? a : b; };
        hit.addEventListener('pointermove', (ev) => {
          const p = svgPoint(svg, ev);
          const u = (p.x - m.l) / pw;
          const xv = o.logx ? Math.exp(x0 + u * (x1 - x0)) : o.x[0] + u * (o.x[1] - o.x[0]);
          line.setAttribute('x1', sx(xv)); line.setAttribute('x2', sx(xv)); line.setAttribute('opacity', 1);
          let s = `${xfmt(xv)}  `;
          series.forEach((se, i) => {
            const j = find(se.xs, xv);
            dots[i].setAttribute('cx', sx(se.xs[j])); dots[i].setAttribute('cy', sy(se.ys[j])); dots[i].setAttribute('opacity', 1);
            s += ` ${se.name} ${se.fmt ? se.fmt(se.ys[j]) : fmt(se.ys[j], 2)}`;
          });
          tx.textContent = s;
        });
        hit.addEventListener('pointerleave', () => { line.setAttribute('opacity', 0); dots.forEach((d) => d.setAttribute('opacity', 0)); tx.textContent = ''; });
      },
    };
    return api;
  }

  window.LMU = { NS, TAU, el, html, clamp, lerp, smooth, fmt, sci, nextId, loop, svgPoint, box, slider, chips, chart };

  /* ═════════ Portada: la luz se abre en espectro y una banda se apaga ═════════ */
  LM.fig('hero', (host, { PRINT }) => {
    const cv = html('canvas', { class: 'hero' }, host);
    const W = 1920, H = 1080;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const N = 46;
    const lines = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1);
      return { u, hue: lerp(272, 14, u), lam: 150 + u * 150, sp: 0.55 + u * 0.7, ph: j * 0.9, y: H * 0.5 + (u - 0.5) * 330 };
    });
    const draw = (t) => {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (const L of lines) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 6) {
          const rise = smooth(0.18 * W, 0.62 * W, x);
          const notch = 1 - 0.82 * Math.exp(-Math.pow((x - 0.78 * W) / 70, 2)) * (0.45 + 0.55 * L.u);
          const a = 62 * rise * notch * (0.5 + 0.5 * Math.sin(TAU * (x / 900) + L.ph * 0.2));
          const y = L.y + a * Math.sin((TAU * x) / L.lam - t * L.sp * 2.1 + L.ph);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `hsla(${L.hue}, 88%, 62%, 0.5)`;
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    };
    const lp = loop((t) => draw(t));
    if (PRINT) draw(3.1); else if (LM.REDUCE) draw(3.1);
    return { enter() { if (!PRINT && !LM.REDUCE) lp.start(); }, leave() { lp.stop(); } };
  });

  /* ═════════ Onda en un medio: N = n + ik, atenuación y Fresnel ═════════ */
  LM.fig('medium', (host, { PRINT }) => {
    const mode = host.dataset.mode || 'nk';
    const { view, ctrls } = box(host);
    const cv = html('canvas', {}, view);
    const ro = html('div', { class: 'readout', style: 'position:absolute;left:0;top:0;right:0' }, view);
    const ctx = cv.getContext('2d');
    const dpr = 2;
    let W = 0, H = 0;
    const size = () => { W = view.clientWidth; H = view.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size();
    const S = { n: +host.dataset.n || 2.2, k: +host.dataset.k || 0.45 };
    const T = { n: S.n, k: S.k };
    const sN = slider(ctrls, { label: 'n', min: 0.2, max: 6, step: 0.05, value: S.n, color: 'var(--e1)', onInput: (v) => { T.n = v; mark(-1); } });
    const sK = slider(ctrls, { label: 'k', min: 0, max: 3, step: 0.05, value: S.k, color: 'var(--k)', onInput: (v) => { T.k = v; mark(-1); } });
    const presets = [
      { label: 'vidrio', n: 1.5, k: 0 },
      { label: 'semiconductor', n: 3.4, k: 0.15 },
      { label: 'absorbente', n: 2.2, k: 0.9 },
      { label: 'metal', n: 0.3, k: 2.6 },
    ];
    const cps = chips(ctrls, presets, (p) => { T.n = p.n; T.k = p.k; sN.set(p.n); sK.set(p.k); });
    const mark = (i) => cps.buttons.forEach((b, j) => b.classList.toggle('on', j === i));
    const spans = {};
    const mk = (key, label, cls) => { const s = html('span', {}, ro); s.innerHTML = `<b class="${cls}">${label}</b> <span class="v" data-k="${key}"></span>`; spans[key] = s.querySelector('.v'); };
    mk('n', 'n', 'c1'); mk('k', 'k', 'ck'); mk('e1', 'ε₁=n²−k²', 'c1'); mk('e2', 'ε₂=2nk', 'c2');
    if (mode === 'fresnel') { mk('R', 'R=|r|²', 'clm'); } else { mk('d', 'δ/λ₀', 'mute'); }

    const lam = 250;                         // longitud de onda en el vacío, px
    const draw = (t) => {
      const { n, k } = S;
      const x0 = W * (mode === 'fresnel' ? 0.38 : 0.3), cy = H * 0.58, A = Math.min(H * 0.27, 150);
      const phi = t * TAU * 0.32;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // medio
      ctx.fillStyle = 'rgba(98,192,255,0.055)'; ctx.fillRect(x0, 0, W - x0, H);
      ctx.strokeStyle = '#354557'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, 56); ctx.lineTo(x0, H - 12); ctx.stroke();
      ctx.fillStyle = '#8493a1'; ctx.font = '500 21px "JetBrains Mono", monospace';
      ctx.fillText('vacío  N = 1', 16, H - 20); ctx.fillText('sólido  N̂ = n + ik', x0 + 18, H - 20);
      // coeficientes de Fresnel (incidencia normal)
      const dn = (1 + n) * (1 + n) + k * k;
      const rr = ((1 - n) * (1 + n) - k * k) / dn, ri = (-2 * k) / dn;            // r = (1−N)/(1+N)
      const tr = (2 * (1 + n)) / dn, ti = (-2 * k) / dn;                             // τ = 2/(1+N)
      const rmod = Math.hypot(rr, ri), rph = Math.atan2(ri, rr), tmod = Math.hypot(tr, ti), tph = Math.atan2(ti, tr);
      const R = rmod * rmod;
      // vacío: incidente + reflejada
      const inc = (z) => Math.cos((TAU * z) / lam - phi);
      const ref = (z) => rmod * Math.cos((-TAU * z) / lam - phi + rph);
      const path = (f, x1, x2, col, w, dash) => {
        ctx.beginPath();
        for (let x = x1; x <= x2; x += 3) { const y = cy - A * f(x - x0); if (x === x1) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
      };
      if (mode === 'fresnel') {
        path(inc, 0, x0, 'rgba(98,192,255,0.75)', 2.2, [8, 7]);
        path(ref, 0, x0, 'rgba(255,180,79,0.85)', 2.2, [3, 6]);
        ctx.fillStyle = '#62c0ff'; ctx.fillText('incidente', 16, 90);
        ctx.fillStyle = '#ffb44f'; ctx.fillText(`reflejada  |r| = ${fmt(rmod, 2)}`, 16, 122);
      }
      path((z) => inc(z) + ref(z), 0, x0, '#eaf0f4', 3.4);
      // sólido: onda transmitida con envolvente
      const kz = (TAU * k) / lam;
      const tra = (z) => tmod * Math.exp(-kz * z) * Math.cos((TAU * n * z) / lam - phi + tph);
      path(tra, x0, W, '#3ee0c5', 3.6);
      ctx.beginPath(); for (let x = x0; x <= W; x += 4) { const y = cy - A * tmod * Math.exp(-kz * (x - x0)); if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(255,127,110,0.9)'; ctx.lineWidth = 1.8; ctx.setLineDash([2, 7]); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); for (let x = x0; x <= W; x += 4) { const y = cy + A * tmod * Math.exp(-kz * (x - x0)); if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      if (k > 0.03) { ctx.fillStyle = '#ff7f6e'; ctx.fillText('envolvente  e^(−ωkz/c)', x0 + 18, 90 + (mode === 'fresnel' ? 0 : 0)); }
      // lecturas
      spans.n.textContent = fmt(n, 2); spans.k.textContent = fmt(k, 2);
      spans.e1.textContent = fmt(n * n - k * k, 2); spans.e2.textContent = fmt(2 * n * k, 2);
      if (spans.R) spans.R.textContent = fmt(R, 3);
      if (spans.d) spans.d.textContent = k > 0.001 ? fmt(1 / (TAU * k), 2) : '∞';
    };
    const lp = loop((t) => {
      S.n = lerp(S.n, T.n, 0.14); S.k = lerp(S.k, T.k, 0.14);
      draw(t);
    });
    if (PRINT || LM.REDUCE) { draw(0.55); host._static = true; }
    return {
      enter() { size(); if (PRINT || LM.REDUCE) { draw(0.55); return; } lp.start(); },
      leave() { lp.stop(); },
    };
  });

  /* ═════════ P retrasada respecto a E: ε₁ en fase, ε₂ en cuadratura ═════════ */
  LM.fig('lag', (host, { PRINT }) => {
    const { view, ctrls } = box(host);
    const W = 1000, H = 720;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' }, view);
    let delta = (+host.dataset.delta || 55) * Math.PI / 180;
    // átomo
    const ax = 230, ay = 175;
    el('text', { x: 0, y: 24, class: 'lbl' }, svg).textContent = 'un átomo en el campo';
    const g = el('g', {}, svg);
    const cloud = el('circle', { cx: ax, cy: ay + 20, r: 82, fill: 'rgba(98,192,255,.16)', stroke: '#62c0ff', 'stroke-width': 3 }, g);
    const eminus = el('text', { x: ax, y: ay + 30, 'text-anchor': 'middle', class: 't-ink', style: 'font-size:30px;fill:#62c0ff' }, g); eminus.textContent = '−';
    el('circle', { cx: ax, cy: ay + 20, r: 15, fill: '#eaf0f4' }, g);
    const plus = el('text', { x: ax, y: ay + 31, 'text-anchor': 'middle', style: 'font-size:28px;fill:#080b0f;font-weight:500' }, g); plus.textContent = '+';
    const arrowE = el('line', { x1: ax, x2: ax, y1: 62, y2: 62, stroke: '#eaf0f4', 'stroke-width': 5, 'marker-end': 'url(#ah-w)' }, svg);
    const arrowP = el('line', { x1: ax, x2: ax, y1: ay + 130, y2: ay + 130, stroke: '#b79cff', 'stroke-width': 5, 'marker-end': 'url(#ah-v)' }, svg);
    const defs = el('defs', {}, svg);
    [['ah-w', '#eaf0f4'], ['ah-v', '#b79cff'], ['ah-1', '#62c0ff'], ['ah-2', '#ffb44f'], ['ah-lm', '#3ee0c5']].forEach(([id, c]) => {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0 0 L10 5 L0 10 z', fill: c }, m);
    });
    el('text', { x: 36, y: 66, class: 'lbl t-ink' }, svg).textContent = 'E';
    el('text', { x: 36, y: ay + 136, class: 'lbl', style: 'fill:#b79cff' }, svg).textContent = 'P';
    // fasor
    const ox = 640, oy = 250, L = 190;
    el('text', { x: 520, y: 24, class: 'lbl' }, svg).textContent = 'χ̂ en el plano complejo';
    el('line', { class: 'ax', x1: ox - 40, x2: ox + 300, y1: oy, y2: oy }, svg);
    el('line', { class: 'ax', x1: ox, x2: ox, y1: oy + 14, y2: oy - 220 }, svg);
    el('text', { x: ox + 300, y: oy + 32, class: 'lbl-1', 'text-anchor': 'end' }, svg).textContent = 'ε₁ − 1  (en fase)';
    el('text', { x: ox + 14, y: oy - 206, class: 'lbl-2' }, svg).textContent = 'ε₂  (cuadratura)';
    const pc1 = el('line', { stroke: '#62c0ff', 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
    const pc2 = el('line', { stroke: '#ffb44f', 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
    const pv = el('line', { x1: ox, y1: oy, stroke: '#3ee0c5', 'stroke-width': 6, 'marker-end': 'url(#ah-lm)' }, svg);
    const parc = el('path', { fill: 'none', stroke: '#3ee0c5', 'stroke-width': 2.5 }, svg);
    const ptxt = el('text', { class: 'lbl', style: 'fill:#3ee0c5;font-size:24px' }, svg);
    // formas de onda
    const px = 20, pw = 960, py = 520, pa = 120;
    el('text', { x: 0, y: 372, class: 'lbl' }, svg).textContent = 'campo y polarización en el tiempo';
    el('line', { class: 'ax', x1: px, x2: px + pw, y1: py, y2: py }, svg);
    const wf = (f) => { let d = ''; for (let i = 0; i <= 200; i++) { const ph = (i / 200) * 4 * Math.PI; d += (i ? 'L' : 'M') + (px + (ph / (4 * Math.PI)) * pw).toFixed(1) + ' ' + (py - pa * f(ph)).toFixed(1); } return d; };
    const wE = el('path', { class: 'ln', stroke: '#eaf0f4', 'stroke-width': 3 }, svg);
    const wP = el('path', { class: 'ln', stroke: '#b79cff', 'stroke-width': 5 }, svg);
    wE.setAttribute('d', wf((p) => Math.cos(p)));
    const cursor = el('line', { class: 'hoverline', y1: 392, y2: 650 }, svg);
    const lagA = el('line', { stroke: '#3ee0c5', 'stroke-width': 3, 'marker-start': 'url(#ah-lm)', 'marker-end': 'url(#ah-lm)' }, svg);
    const lagT = el('text', { 'text-anchor': 'middle', class: 'lbl', style: 'fill:#3ee0c5;font-size:24px' }, svg);
    el('text', { x: px + pw, y: 700, class: 'lbl', 'text-anchor': 'end' }, svg).textContent = 'fase  ωt →';
    el('text', { x: px, y: 416, class: 'lbl t-ink' }, svg).textContent = 'E(t)';
    el('text', { x: px + 100, y: 416, class: 'lbl', style: 'fill:#b79cff' }, svg).textContent = 'P(t) = |χ| cos(ωt − δ)';
        const readout = html('div', { class: 'readout' }, ctrls);
    const rs = html('span', {}, readout);
    const sl = slider(ctrls, { label: 'δ', min: 0, max: 180, step: 1, value: Math.round(delta * 180 / Math.PI), color: 'var(--lm)', fmtv: (v) => `${Math.round(v)}°`, onInput: (v) => { delta = v * Math.PI / 180; layout(); } });
    chips(ctrls, [{ label: 'transparente', d: 0 }, { label: 'absorción máxima', d: 90 }, { label: 'sobre la resonancia', d: 165 }], (p) => { delta = p.d * Math.PI / 180; sl.set(p.d); layout(); });

    function layout() {
      const c1 = Math.cos(delta), s1 = Math.sin(delta);
      pc1.setAttribute('x1', ox); pc1.setAttribute('y1', oy); pc1.setAttribute('x2', ox + L * c1); pc1.setAttribute('y2', oy);
      pc2.setAttribute('x1', ox + L * c1); pc2.setAttribute('y1', oy); pc2.setAttribute('x2', ox + L * c1); pc2.setAttribute('y2', oy - L * s1);
      pv.setAttribute('x2', ox + L * c1); pv.setAttribute('y2', oy - L * s1);
      const r = 62; parc.setAttribute('d', `M ${ox + r} ${oy} A ${r} ${r} 0 0 0 ${ox + r * c1} ${oy - r * s1}`);
      ptxt.setAttribute('x', ox + 82); ptxt.setAttribute('y', oy - 16 - 20 * s1); ptxt.textContent = `δ = ${Math.round(delta * 180 / Math.PI)}°`;
      wP.setAttribute('d', wf((p) => Math.cos(p - delta)));
      // retraso: del pico de E en 2π al pico de P en 2π+δ
      const x1 = px + (2 * Math.PI) / (4 * Math.PI) * pw, x2 = px + ((2 * Math.PI + delta) / (4 * Math.PI)) * pw, yy = py - pa - 26;
      lagA.setAttribute('x1', x1); lagA.setAttribute('x2', Math.max(x2, x1 + 0.1)); lagA.setAttribute('y1', yy); lagA.setAttribute('y2', yy);
      lagA.setAttribute('opacity', delta < 0.02 ? 0 : 1);
      lagT.setAttribute('x', (x1 + x2) / 2); lagT.setAttribute('y', yy - 12); lagT.textContent = delta < 0.02 ? '' : 'retraso';
      rs.innerHTML = `<b class="c1">cos δ</b> <span class="v">${fmt(c1, 2)}</span> <b class="c2">sin δ</b> <span class="v">${fmt(s1, 2)}</span>`;
    }
    const frame = (t) => {
      const phi = t * TAU * 0.28;
      draw(phi);
    };
    function draw(phi) {
      const Ev = Math.cos(phi), Pv = Math.cos(phi - delta);
      arrowE.setAttribute('x2', ax + 110 * Ev);
      arrowP.setAttribute('x1', ax - 62 * Pv); arrowP.setAttribute('x2', ax + 0);
      const off = -62 * Pv;
      cloud.setAttribute('cx', ax + off); eminus.setAttribute('x', ax + off);
      const ph = ((phi % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI);
      cursor.setAttribute('x1', px + (ph / (4 * Math.PI)) * pw); cursor.setAttribute('x2', px + (ph / (4 * Math.PI)) * pw);
    }
    layout();
    const lp = loop(frame);
    if (PRINT || LM.REDUCE) draw(Math.PI * 1.0 + 0.5);
    return { enter() { if (PRINT || LM.REDUCE) { draw(Math.PI + 0.5); return; } lp.start(); }, leave() { lp.stop(); } };
  });
})();
