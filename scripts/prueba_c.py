#!/usr/bin/env python3
"""Prueba C: Kramers–Kronig numérica independiente sobre el informe de R1.DAT.

Se toma la ε₂ reportada (alturas en las anclas interiores, lineal entre ellas, con las colas suaves del
motor fuera de la malla) y se calcula ε₁ con una cuadratura numérica de valor principal que NO usa la
función cerrada G del motor: Gauss–Legendre en cada tramo, con sustracción de la singularidad. Después se
compara con la ε₁ que reporta Lightmatter. ε∞ se estima como la constante que mejor casa y se compara con
la del informe.

Uso (raíz del repo):  cargo build --release --example spectrum_bench && python3 scripts/prueba_c.py
Escribe docs/thesis/andes/prueba_c.json
"""
import json, pathlib, subprocess, tempfile
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
BENCH = ROOT / "target/release/examples/spectrum_bench"
R1 = ROOT / "test-data/reffit-tutorial/Tutorial/Part1/R1.DAT"

with tempfile.TemporaryDirectory() as t:
    tsv = pathlib.Path(t) / "r1.tsv"
    p = subprocess.run([str(BENCH), "r", str(R1), "2000", "full", "auto", "100", str(tsv), "tails"],
                       capture_output=True, text=True, check=True, cwd=ROOT)
    head = dict(x.split("=", 1) for x in next(l for l in p.stdout.splitlines() if l.startswith("mesh=")).split() if "=" in x)
    g = np.loadtxt(tsv, skiprows=1)
w, e1, e2 = g[:, 0], g[:, 1], g[:, 2]
einf_rep = float(head["eps_inf"])
h = w * e2                                   # h(x) = x ε₂(x)
GX, GW = np.polynomial.legendre.leggauss(12)

def seg_plain(a, b, om):
    """∫_a^b h(x)/(x²−ω²) dx, ω fuera de [a,b] (h lineal en ε₂ dentro del tramo), Gauss–Legendre."""
    x = 0.5 * (b - a) * GX[:, None] + 0.5 * (b + a)
    f = np.interp(x, w, e2) * x / (x**2 - om**2)
    return 0.5 * (b - a) * np.sum(GW[:, None] * f, axis=0)

def pv_node(k):
    om = w[k]
    total = 0.0
    lo, hi = max(k - 1, 0), min(k + 1, len(w) - 1)
    # tramos lejanos: cuadratura directa (vectorizada)
    a = w[:lo]; b = w[1:lo + 1]
    if len(a):
        x = 0.5 * (b - a)[None, :] * GX[:, None] + 0.5 * (b + a)[None, :]
        ee = e2[:lo][None, :] + (e2[1:lo + 1] - e2[:lo])[None, :] * (x - a[None, :]) / (b - a)[None, :]
        total += np.sum(0.5 * (b - a) * np.sum(GW[:, None] * ee * x / (x**2 - om**2), axis=0))
    a = w[hi:-1]; b = w[hi + 1:]
    if len(a):
        x = 0.5 * (b - a)[None, :] * GX[:, None] + 0.5 * (b + a)[None, :]
        ee = e2[hi:-1][None, :] + (e2[hi + 1:] - e2[hi:-1])[None, :] * (x - a[None, :]) / (b - a)[None, :]
        total += np.sum(0.5 * (b - a) * np.sum(GW[:, None] * ee * x / (x**2 - om**2), axis=0))
    # entorno de ω: sustracción de la singularidad, h(ω) constante con su logaritmo analítico
    A, B = w[lo], w[hi]
    for a_, b_ in ((A, om), (om, B)):
        if b_ > a_:
            x = 0.5 * (b_ - a_) * GX + 0.5 * (b_ + a_)
            hx = np.interp(x, w, e2) * x
            total += 0.5 * (b_ - a_) * np.sum(GW * (hx - h[k]) / (x**2 - om**2))
    if hi > lo and A < om < B:
        total += h[k] / (2 * om) * np.log(abs((B - om) * (A + om) / ((B + om) * (A - om))))
    # colas del motor: ε₂ = A·a/ω bajo la primera ancla, ε₂ = A·(a/ω)³ sobre la última
    a1, aN = w[0], w[-1]
    total += e2[0] * a1 * (1 / (2 * om)) * np.log(abs((a1 - om) / (a1 + om)))
    total += e2[-1] * aN**3 / om**2 * ((1 / (2 * om)) * np.log(abs((aN + om) / (aN - om))) - 1 / aN)
    return 2 / np.pi * total

idx = np.arange(5, len(w) - 5, 7)
num = np.array([pv_node(k) for k in idx])
off = float(np.mean(e1[idx] - num))                  # ε∞ implícita
res = e1[idx] - num - off
band = (w[idx] > 100) & (w[idx] < 2000)
span = float(e1.max() - e1.min())
out = {
    "nodos_comparados": int(len(idx)),
    "eps_inf_informe": einf_rep,
    "eps_inf_implicita": off,
    "max_abs_residuo": float(np.abs(res).max()),
    "rms_residuo": float(np.sqrt(np.mean(res**2))),
    "max_abs_residuo_100_2000": float(np.abs(res[band]).max()),
    "rango_eps1": span,
    "max_relativo_al_rango": float(np.abs(res).max() / span),
}
dest = ROOT / "docs/thesis/andes/prueba_c.json"
dest.write_text(json.dumps(out, indent=2, ensure_ascii=False))
print(json.dumps(out, indent=2, ensure_ascii=False))
