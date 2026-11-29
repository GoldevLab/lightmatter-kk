/* Figuras de apoyo: onda en el vacío, sólido con cargas ligadas y libres, y respuesta de Drude. */
(() => {
  'use strict';
  const { el, html, clamp, lerp, smooth, fmt, loop, chart, TAU } = window.LMU;

  /* ═════════ Onda plana en el vacío: E y B en fase, perpendiculares, velocidad c ═════════ */
  LM.fig('vacwave', (host, { PRINT, slide }) => {
    const cv = html('canvas', {}, host);
    const ctx = cv.getContext('2d');
    const dpr = 2;
    let W = 0, H = 0;
    const size = () => { W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size();
    let stepNow = PRINT ? 99 : 0;
    slide.addEventListener('step', (e) => { stepNow = e.detail.step; });
    const lam = 360;
    const draw = (t) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const cy = H * 0.5, A = H * 0.25, phi = t * TAU * 0.3;
      ctx.strokeStyle = '#354557'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
      const wave = (amp, col, w, dash, off) => {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 3) { const y = cy - amp * Math.cos((TAU * x) / lam - phi + off); if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
      };
      wave(A, '#62c0ff', 4, [], 0);
      const bAlpha = stepNow >= 3 ? 1 : 0;
      if (bAlpha > 0) { ctx.globalAlpha = bAlpha; wave(A * 0.7, '#ffb44f', 3, [10, 8], 0); ctx.globalAlpha = 1; }
      ctx.font = '500 25px "JetBrains Mono", monospace';
      ctx.fillStyle = '#62c0ff'; ctx.fillText('E', 18, cy - A - 18);
      if (bAlpha > 0) { ctx.globalAlpha = bAlpha; ctx.fillStyle = '#ffb44f'; ctx.fillText('B  (⟂ E)', 66, cy - A - 18); ctx.globalAlpha = 1; }
      // cresta que viaja
      const xc = ((phi * lam) / TAU) % lam;
      for (let x0 = xc; x0 < W; x0 += lam) {
        if (x0 < 60 || x0 > W - 40) continue;
        ctx.fillStyle = '#eaf0f4'; ctx.beginPath(); ctx.arc(x0, cy - A, 8, 0, TAU); ctx.fill();
      }
      if (stepNow >= 7) {
        ctx.fillStyle = '#3ee0c5'; ctx.font = '500 28px "JetBrains Mono", monospace';
        ctx.fillText('v = c   ·   q = ω/c   ·   N = 1', W - 560, H - 30);
      }
    };
    const lp = loop((t) => draw(t));
    if (PRINT || LM.REDUCE) draw(0.9);
    slide.addEventListener('step', () => { if (PRINT || LM.REDUCE) draw(0.9); });
    return { enter() { size(); if (PRINT || LM.REDUCE) draw(0.9); else lp.start(); }, leave() { lp.stop(); } };
  });

  /* ═════════ Un sólido: cargas ligadas (P) y cargas libres (J) bajo E(t) ═════════ */
  LM.fig('solid', (host, { PRINT, slide }) => {
    const cv = html('canvas', {}, host);
    const ctx = cv.getContext('2d');
    const dpr = 2;
    let W = 0, H = 0;
    const size = () => { W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size();
    let stepNow = PRINT ? 99 : 0;
    slide.addEventListener('step', (e) => { stepNow = e.detail.step; if (PRINT || LM.REDUCE) draw(1.1); });
    const cols = 6, rows = 4;
    const seeds = Array.from({ length: 30 }, (_, i) => ({ x: (i * 0.618 * 977) % 1, y: (i * 0.414 * 653) % 1, a: i * 1.7, b: i * 0.9 }));
    let focusP = 1, focusJ = 0;
    function draw(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const phi = t * TAU * 0.3, E = Math.cos(phi);
      const gx = W / (cols + 0.6), gy = (H - 190) / (rows + 0.2);
      const targetP = stepNow >= 2 ? 0.28 : 1, targetJ = stepNow >= 2 ? 1 : 0;
      focusP = lerp(focusP, targetP, 0.12); focusJ = lerp(focusJ, targetJ, 0.12);
      // campo E
      ctx.strokeStyle = '#eaf0f4'; ctx.fillStyle = '#eaf0f4'; ctx.lineWidth = 5;
      const ex = W / 2, ey = 48;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + 130 * E, ey); ctx.stroke();
      if (Math.abs(E) > 0.08) { const s = Math.sign(E); ctx.beginPath(); ctx.moveTo(ex + 130 * E, ey); ctx.lineTo(ex + 130 * E - 18 * s, ey - 11); ctx.lineTo(ex + 130 * E - 18 * s, ey + 11); ctx.closePath(); ctx.fill(); }
      ctx.font = '500 24px "JetBrains Mono", monospace'; ctx.fillText('E(t)', ex - 230, ey + 8);
      // átomos
      ctx.globalAlpha = 0.25 + 0.75 * focusP;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = gx * (c + 0.8), y = 120 + gy * (r + 0.6);
        const off = -15 * E;
        ctx.fillStyle = 'rgba(98,192,255,.16)'; ctx.strokeStyle = '#62c0ff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x + off, y, 38, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#eaf0f4'; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // electrones libres
      ctx.globalAlpha = 0.12 + 0.88 * focusJ;
      seeds.forEach((s) => {
        const x = 30 + s.x * (W - 60) + (-40 * E) + 9 * Math.sin(t * 2.2 + s.a);
        const y = 110 + s.y * (H - 300) + 9 * Math.cos(t * 1.9 + s.b);
        ctx.fillStyle = '#3ee0c5'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
      // pie
      ctx.font = '500 25px "JetBrains Mono", monospace';
      ctx.globalAlpha = 0.35 + 0.65 * focusP; ctx.fillStyle = '#62c0ff'; ctx.fillText('ligados  →  P', 8, H - 22); ctx.globalAlpha = 1;
      ctx.globalAlpha = 0.25 + 0.75 * focusJ; ctx.fillStyle = '#3ee0c5'; ctx.fillText('libres  →  J = σ₁E', W - 300, H - 22); ctx.globalAlpha = 1;
    }
    const lp = loop((t) => draw(t));
    if (PRINT || LM.REDUCE) draw(1.1);
    return { enter() { size(); if (PRINT || LM.REDUCE) draw(1.1); else lp.start(); }, leave() { lp.stop(); } };
  });

  /* ═════════ Drude: ε₁ cruza cero en el borde de plasma ═════════ */
  LM.fig('drude', (host, { PRINT }) => {
    const wp = 1.5, g = 0.12, einf = 1;
    const c = chart(host, { x: [0, 3], y: [-6, 12], xticks: [0, 0.5, 1, 1.5, 2, 2.5, 3], yticks: [-5, 0, 5, 10], xlabel: 'ω  (ω_p = 1.5, γ = 0.12, ε∞ = 1)', ylabel: 'ε_D', m: { b: 66 }, xfmt: (v) => v });
    const xs = Array.from({ length: 600 }, (_, i) => 0.06 + (i / 599) * 2.94);
    const e2 = xs.map((w) => Math.min(12, (wp * wp * g * w) / (w ** 4 + g * g * w * w)));
    const e1 = xs.map((w) => einf - (wp * wp * w * w) / (w ** 4 + g * g * w * w));
    c.line(xs, e1, 'l1', 4.2); c.line(xs, e2, 'l2', 4.2);
    c.text(c.sx(1.62), c.sy(4.4), 'ε₁: negativa bajo ω_p/√ε∞', 'lbl lbl-1');
    c.text(c.sx(0.3), c.sy(10.5), 'ε₂: crece hacia ω → 0', 'lbl lbl-2');
    return { enter() { PRINT || LM.REDUCE ? c.showAll() : c.reveal(1200); } };
  });
})();
