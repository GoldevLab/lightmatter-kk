/* Matemática pura del Seminario II (sin DOM): base triangular, núcleo de Kramers–Kronig en forma cerrada,
 * proyección R de Fresnel y un Levenberg–Marquardt pequeño que sigue el mismo esquema que el motor en Rust.
 * Se carga en el navegador (window.S2M) y también con Node para las pruebas (module.exports). */
(() => {
  'use strict';
  const PI = Math.PI;

  /** G(x,y) = (x+y) ln|x+y| − (x−y) ln|x−y|, con 0·ln 0 = 0 (ecuación 2.8 de la tesis; kuzmenko_g en dense.rs). */
  function G(x, y) {
    const sp = x + y, sm = x - y;
    const a = sp === 0 ? 0 : sp * Math.log(Math.abs(sp));
    const b = sm === 0 ? 0 : sm * Math.log(Math.abs(sm));
    return a - b;
  }

  /** Núcleo K_k(ω): ε₁ de un triángulo unitario con vértices (wm, wj, wp). */
  function kernel(om, wm, wj, wp) {
    const dm = wj - wm, dp = wp - wj;
    return (1 / PI) * (G(om, wm) / dm - ((dm + dp) / (dm * dp)) * G(om, wj) + G(om, wp) / dp);
  }

  /** Triángulo Λ_k(ω). */
  function tri(om, wm, wj, wp) {
    if (om <= wm || om >= wp) return 0;
    return om <= wj ? (om - wm) / (wj - wm) : (wp - om) / (wp - wj);
  }

  /** Mallas: anchors incluye los dos nodos de borde (amplitud 0); A tiene una altura por ancla interior. */
  function eps2(anchors, A, om) {
    let s = 0;
    for (let j = 1; j < anchors.length - 1; j++) s += A[j - 1] * tri(om, anchors[j - 1], anchors[j], anchors[j + 1]);
    return s;
  }
  function eps1(anchors, A, om, einf) {
    let s = einf;
    for (let j = 1; j < anchors.length - 1; j++) if (A[j - 1] !== 0) s += A[j - 1] * kernel(om, anchors[j - 1], anchors[j], anchors[j + 1]);
    return s;
  }

  /** Parte principal numérica de (2/π) P∫ x ε₂(x)/(x²−ω²) dx para un triángulo: comprobación independiente. */
  function kernelNumeric(om, wm, wj, wp, n = 6000) {
    // x/(x²−ω²) = ½ [1/(x−ω) + 1/(x+ω)]; la parte singular se resta y se integra a mano.
    const lam = (x) => tri(x, wm, wj, wp);
    const pieces = [[wm, wj], [wj, wp]];
    let total = 0;
    for (const [a, b] of pieces) {
      // ∫_a^b λ(x) x/(x²−ω²) dx. Si ω cae dentro, se separa el polo: g(x)=λ(x) x/(x+ω), integrando g/(x−ω).
      const g = (x) => (lam(x) * x) / (x + om);
      const inside = om > a && om < b;
      const h = (b - a) / n;
      let s = 0;
      for (let i = 0; i < n; i++) {
        const x = a + (i + 0.5) * h;
        s += inside ? (g(x) - g(om)) / (x - om) : g(x) / (x - om);
      }
      s *= h;
      if (inside) s += g(om) * Math.log(Math.abs((b - om) / (a - om)));
      total += s;
    }
    return (2 / PI) * total;
  }

  /** Lorentz con convención e^{−iωt}: ε = ε∞ + Σ ωp²/(ω0² − ω² − iγω). Devuelve [ε₁, ε₂]. */
  function lorentz(w, einf, osc) {
    let re = einf, im = 0;
    for (const [w0, wp, g] of osc) {
      const dr = w0 * w0 - w * w, di = -g * w, den = dr * dr + di * di;
      re += (wp * wp * dr) / den;
      im += (wp * wp * g * w) / den;
    }
    return [re, im];
  }

  /** n, k y R de Fresnel a incidencia normal desde el vacío. */
  function nkR(e1, e2) {
    const mod = Math.hypot(e1, e2);
    const n = Math.sqrt((mod + e1) / 2), k = Math.sqrt(Math.max(0, (mod - e1) / 2));
    const R = ((n - 1) * (n - 1) + k * k) / ((n + 1) * (n + 1) + k * k);
    return { n, k, R };
  }
  const Rof = (e1, e2) => nkR(e1, e2).R;

  /** Derivadas de R respecto de ε₁ y ε₂ por diferencias centrales, como quantity_grad de measure.rs. */
  function dR(e1, e2) {
    const h1 = 1e-6 * (1 + Math.abs(e1)), h2 = 1e-6 * (1 + Math.abs(e2));
    return [(Rof(e1 + h1, e2) - Rof(e1 - h1, e2)) / (2 * h1), (Rof(e1, e2 + h2) - Rof(e1, e2 - h2)) / (2 * h2)];
  }

  /** Resuelve (α + λ diag α) δ = β con eliminación gaussiana con pivote. */
  function solve(alpha, beta, lam) {
    const n = beta.length;
    const m = alpha.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lam) : v)).concat(beta[i]));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
      if (Math.abs(m[p][c]) < 1e-300) return null;
      [m[c], m[p]] = [m[p], m[c]];
      for (let r = c + 1; r < n; r++) {
        const f = m[r][c] / m[c][c];
        if (f !== 0) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
      }
    }
    const x = new Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = m[r][n];
      for (let k = r + 1; k < n; k++) s -= m[r][k] * x[k];
      x[r] = s / m[r][r];
    }
    return x;
  }

  /**
   * Ajuste LM de R con la base triangular. Cada paso: Jacobiano, ecuaciones normales amortiguadas,
   * aceptar si Φ baja (λ ← λ/10) o rechazar (λ ← 10 λ). La cota ε₂ ≥ 0 recorta las alturas.
   */
  class Fit {
    constructor({ omega, y, sigma, anchors, einf, seed = 'kk', lambda0 = 1e-3 }) {
      Object.assign(this, { omega, y, sigma, anchors, einf });
      this.M = anchors.length - 2;
      // Precalcula Λ_k y K_k en cada dato (no dependen de las alturas).
      const N = omega.length;
      this.T = Array.from({ length: N }, (_, i) => Array.from({ length: this.M }, (_, k) => tri(omega[i], anchors[k], anchors[k + 1], anchors[k + 2])));
      this.K = Array.from({ length: N }, (_, i) => Array.from({ length: this.M }, (_, k) => kernel(omega[i], anchors[k], anchors[k + 1], anchors[k + 2])));
      this.A = seed === 'kk' ? seedEps2(omega, y, anchors) : new Array(this.M).fill(seed);
      this.A0 = this.A.slice();
      this.lam = lambda0;
      this.iter = 0;
      this.history = [];
      this.chi = this.chi2(this.A);
      this.history.push(this.chi);
      this.last = { accepted: null };
    }
    model(A) {
      const N = this.omega.length, e1 = new Array(N), e2 = new Array(N), Q = new Array(N);
      for (let i = 0; i < N; i++) {
        let a = this.einf, b = 0;
        for (let k = 0; k < this.M; k++) { a += A[k] * this.K[i][k]; b += A[k] * this.T[i][k]; }
        e1[i] = a; e2[i] = b; Q[i] = Rof(a, b);
      }
      return { e1, e2, Q };
    }
    chi2(A) {
      const { Q } = this.model(A);
      let s = 0;
      for (let i = 0; i < Q.length; i++) { const r = (this.y[i] - Q[i]) / this.sigma[i]; s += r * r; }
      return s;
    }
    step() {
      const { M, omega, y, sigma } = this, N = omega.length;
      const { e1, e2, Q } = this.model(this.A);
      const alpha = Array.from({ length: M }, () => new Array(M).fill(0)), beta = new Array(M).fill(0);
      const row = new Array(M);
      for (let i = 0; i < N; i++) {
        const [d1, d2] = dR(e1[i], e2[i]);
        const w = 1 / (sigma[i] * sigma[i]), r = y[i] - Q[i];
        for (let k = 0; k < M; k++) row[k] = d1 * this.K[i][k] + d2 * this.T[i][k];
        for (let j = 0; j < M; j++) {
          if (row[j] === 0) continue;
          beta[j] += w * r * row[j];
          for (let k = 0; k <= j; k++) alpha[j][k] += w * row[j] * row[k];
        }
      }
      for (let j = 0; j < M; j++) for (let k = j + 1; k < M; k++) alpha[j][k] = alpha[k][j];
      const d = solve(alpha, beta, this.lam);
      this.iter++;
      let accepted = false;
      if (d) {
        const trial = this.A.map((a, k) => Math.max(0, a + d[k]));
        const c = this.chi2(trial);
        if (Number.isFinite(c) && c < this.chi) {
          this.A = trial; this.chi = c; this.lam = Math.max(this.lam / 10, 1e-12); accepted = true;
        }
      }
      if (!accepted) this.lam = Math.min(this.lam * 10, 1e12);
      this.history.push(this.chi);
      this.last = { accepted, lambda: this.lam, chi2: this.chi };
      return this.last;
    }
  }

  /** Mallas de anclas para el demo: puntos medios entre datos con stride, más dos nodos de borde. */
  function midAnchors(omega, stride) {
    const mid = [];
    for (let i = 0; i < omega.length - 1; i += stride) mid.push(0.5 * (omega[i] + omega[Math.min(i + 1, omega.length - 1)]));
    const a0 = omega[0] - (omega[1] - omega[0]), a1 = omega[omega.length - 1] + (omega[omega.length - 1] - omega[omega.length - 2]);
    return [a0, ...mid, a1];
  }

  /**
   * Semilla de ε₂ desde R por la fase de Kramers–Kronig (ruta clásica; seed_eps2 de measure.rs):
   * θ(ω) = (2ω/π) P∫ ln√R(x)/(x²−ω²) dx (con r = √R e^{−iθ}), N = (1−r)/(1+r), ε₂ = 2nk. Devuelve ε₂ en cada ancla.
   */
  function seedEps2(omega, y, anchors) {
    const f = y.map((r) => 0.5 * Math.log(Math.max(r, 1e-12)));
    const at = (w) => {                                   // interpolación lineal de f y R en ω
      let lo = 0, hi = omega.length - 1;
      if (w <= omega[0]) return [f[0], y[0]];
      if (w >= omega[hi]) return [f[hi], y[hi]];
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (omega[m] <= w) lo = m; else hi = m; }
      const t = (w - omega[lo]) / (omega[hi] - omega[lo]);
      return [f[lo] + t * (f[hi] - f[lo]), y[lo] + t * (y[hi] - y[lo])];
    };
    return anchors.slice(1, -1).map((w) => {
      const [fw, Rw] = at(w);
      let s = 0;
      for (let i = 0; i < omega.length; i++) {
        const x = omega[i];
        if (Math.abs(x - w) < 1e-9) continue;
        const dx = i === 0 ? omega[1] - omega[0] : i === omega.length - 1 ? omega[i] - omega[i - 1] : 0.5 * (omega[i + 1] - omega[i - 1]);
        s += ((f[i] - fw) / (x * x - w * w)) * dx;
      }
      const th = (2 * w / PI) * s, sr = Math.sqrt(Rw), den = 1 + Rw + 2 * sr * Math.cos(th);
      const n = (1 - Rw) / den, k = (-2 * sr * Math.sin(th)) / den;
      return Math.max(0, 2 * n * k);
    });
  }

  const api = { seedEps2, G, kernel, tri, eps2, eps1, kernelNumeric, lorentz, nkR, Rof, dR, solve, Fit, midAnchors };
  if (typeof window !== 'undefined') window.S2M = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
