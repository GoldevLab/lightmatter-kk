#!/usr/bin/env python3
"""Auditoría de la tesis con el propio motor (dogfooding).

Lee el volcado que escribe `spectrum_bench` sobre R1.DAT y comprueba, de forma
independiente del código Rust, las identidades que el Seminario I deduce a mano:

  1. ε₁ = n² − k²  y  ε₂ = 2nk        (n, k despejados con las fórmulas de la tesis)
  2. R = ((n−1)² + k²) / ((n+1)² + k²) (Fresnel a incidencia normal) frente a la R del motor
  3. ε₁ = ε∞ + (2/π) P∫ x ε₂(x)/(x² − ω²) dx, con la integral hecha aquí en forma cerrada
     sobre el ε₂ lineal a trozos del motor, más sus dos colas
  4. el ajuste: R medida frente al modelo

Escribe data/r1.js (los datos que dibujan las diapositivas) y data/audit.json.

Uso:
  cargo run --release --example spectrum_bench -- r \
      test-data/reffit-tutorial/Tutorial/Part1/R1.DAT 2000 full auto 100 /tmp/r1-sem.tsv tails
  python3 docs/seminario1/tools/audit_r1.py /tmp/r1-sem.tsv
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "data"
EPS_INF = 4.8087  # impreso por el motor (ε∞ = n² del extremo alto, k ≈ 0)


def load(path):
    a = np.loadtxt(path, skiprows=1)
    return a[:, 0], a[:, 1], a[:, 2], a[:, 3]


def nk_from_eps(e1, e2):
    mod = np.hypot(e1, e2)
    n = np.sqrt((mod + e1) / 2)
    k = np.sqrt((mod - e1) / 2)
    return n, np.where(e2 >= 0, k, -k)


def reflectivity(n, k):
    return ((n - 1) ** 2 + k**2) / ((n + 1) ** 2 + k**2)


def kk_eps1(w, e2, om):
    """ε₁(ω) = ε∞ + (2/π) P∫₀^∞ x ε₂(x)/(x²−ω²) dx para ε₂ lineal a trozos con colas del motor."""
    x0, x1 = w[:-1], w[1:]
    b = (e2[1:] - e2[:-1]) / (x1 - x0)
    a = e2[:-1] - b * x0
    out = np.empty_like(om)
    for i, o in enumerate(om):
        o = o * (1 + 1e-9)  # el valor principal es continuo; evita ln|0| exacto
        lg = lambda x: np.log(np.abs(x * x - o * o))
        lr = lambda x: np.log(np.abs((x - o) / (x + o)))
        seg = 0.5 * a * (lg(x1) - lg(x0)) + b * ((x1 - x0) + 0.5 * o * (lr(x1) - lr(x0)))
        s = seg.sum()
        a1, aN = w[0], w[-1]
        A1 = e2[0] * 1.0  # ε₂(a1) = A·a/a1 = A → A = ε₂ en la primera ancla
        # cola baja: ε₂ = A a1/x para x < a1
        s += e2[0] * a1 / (2 * o) * np.log(abs((a1 - o) / (a1 + o)))
        # cola alta: ε₂ = A (aN/x)³ para x > aN
        s += e2[-1] * aN**3 / o**2 * (-(1 / (2 * o)) * np.log(abs((aN - o) / (aN + o))) - 1 / aN)
        out[i] = EPS_INF + (2 / np.pi) * s
    return out


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/r1-sem.tsv"
    w, e1, e2, r_engine = load(path)
    fit = np.loadtxt(path + ".fit", skiprows=1)
    wd, yd, ym = fit[:, 0], fit[:, 1], fit[:, 2]

    n, k = nk_from_eps(e1, e2)
    d_e1 = np.max(np.abs(e1 - (n**2 - k**2)))
    d_e2 = np.max(np.abs(e2 - 2 * n * k))
    d_r = np.max(np.abs(reflectivity(n, k) - r_engine))

    probe = np.arange(5, len(w) - 5, 20)
    e1_kk = kk_eps1(w, e2, w[probe])
    d_kk = np.abs(e1_kk - e1[probe])
    audit = {
        "puntos_datos": int(len(wd)),
        "anclas": int(len(w)),
        "eps_inf": EPS_INF,
        "max_abs_eps1_vs_n2_menos_k2": float(d_e1),
        "max_abs_eps2_vs_2nk": float(d_e2),
        "max_abs_R_fresnel_vs_motor": float(d_r),
        "kk_sondas": int(len(probe)),
        "kk_max_abs_eps1": float(d_kk.max()),
        "kk_media_abs_eps1": float(d_kk.mean()),
        # La diferencia es casi constante: es el redondeo a 4 decimales del ε∞ que imprime el motor.
        "kk_desplazamiento": float((e1_kk - e1[probe]).mean()),
        "kk_dispersion": float((e1_kk - e1[probe]).std()),
        "kk_max_rel": float(np.max(d_kk / np.maximum(1.0, np.abs(e1[probe])))),
        "kk_rel_p95": float(np.percentile(d_kk / np.maximum(1.0, np.abs(e1[probe])), 95)),
        "rmse_R": float(np.sqrt(np.mean((yd - ym) ** 2))),
        "max_residuo_R": float(np.max(np.abs(yd - ym))),
        "eps2_max": float(e2.max()),
        "omega_eps2_max": float(w[int(np.argmax(e2))]),
        "n_min": float(n.min()),
        "n_max": float(n.max()),
        "k_max": float(k.max()),
        "eps1_min": float(e1.min()),
        "eps1_max": float(e1.max()),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "audit.json").write_text(json.dumps(audit, indent=2, ensure_ascii=False))

    # Datos para las diapositivas: el espectro completo, con pocas cifras.
    xd, yd_d, ym_d = wd, yd, ym
    xa, e1_d, e2_d, n_d, k_d, r_d = w, e1, e2, n, k, r_engine

    def arr(v, nd=5):
        return [round(float(t), nd) for t in v]

    js = {
        "fit": {"w": arr(xd, 3), "data": arr(yd_d, 5), "model": arr(ym_d, 5)},
        "eps": {"w": arr(xa, 3), "e1": arr(e1_d, 4), "e2": arr(e2_d, 4), "n": arr(n_d, 4), "k": arr(k_d, 4), "R": arr(r_d, 5)},
        "audit": audit,
    }
    (OUT / "r1.js").write_text("window.LM_R1 = " + json.dumps(js, separators=(",", ":")) + ";\n")
    print(json.dumps(audit, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
