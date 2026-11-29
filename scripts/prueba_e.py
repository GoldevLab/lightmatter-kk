#!/usr/bin/env python3
"""Prueba E (regularización) sobre R1.DAT: barre la suavidad λ_s y mide qué pasa con el ajuste y con el pico de ε2.

Uso, desde la raíz del repo (tarda unos dos minutos):
    cargo build --release --example spectrum_bench && python3 scripts/prueba_e.py [salida.json]
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
BENCH = ROOT / "target/release/examples/spectrum_bench"
R1 = ROOT / "test-data/reffit-tutorial/Tutorial/Part1/R1.DAT"
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/thesis/andes/prueba_e.json"
tmp = pathlib.Path(tempfile.mkdtemp())
rows = []
for lam in [0, 1e-8, 1e-6, 1e-4, 1e-2, 1]:
    tsv = tmp / f"e_{lam}.tsv"
    cmd = [str(BENCH), "r", str(R1), "2000", "full", "auto", "100", str(tsv), "tails", "-", str(lam)]
    out = subprocess.run(cmd, check=True, capture_output=True, text=True, cwd=ROOT).stdout
    summary = dict(p.split("=", 1) for p in next(l for l in out.splitlines() if l.startswith("file=")).split() if "=" in p)
    head = dict(p.split("=", 1) for p in next(l for l in out.splitlines() if l.startswith("mesh=")).split() if "=" in p)
    g = np.loadtxt(tsv, skiprows=1)
    w, e2 = g[:, 0], g[:, 2]
    pk = (w > 200) & (w < 280)
    rows.append({
        "suavidad": lam,
        "rmse_R": float(summary["rmse"]),
        "residuo_maximo_R": float(head["max_residual"].split("@")[0]),
        "iteraciones": int(summary["iterations"]),
        "pico_eps2": float(e2[pk].max()),
        "omega_pico": float(w[pk][e2[pk].argmax()]),
        "rugosidad_eps2": float(head["eps2_roughness"]),
        "eps2_negativos": int(head["eps2_negative"]),
    })
    print(rows[-1])
OUT.write_text(json.dumps(rows, indent=2, ensure_ascii=False))
print("escrito", OUT)
