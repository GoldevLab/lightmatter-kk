#!/usr/bin/env python3
"""Genera data/kuz.js (datos de las figuras del Seminario III).

Usa scripts/compare_kuzmenko.py (mismos ajustes que la tesis, cap. 13). Desde la raíz del repo:
    cargo build --release --example spectrum_bench
    python3 docs/seminario3/tools/make_kuz_data.py
"""
import json, pathlib, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parents[3]
sys.argv = ["x", "/tmp/unused"]
sys.path.insert(0, str(ROOT / "scripts"))
import numpy as np
import compare_kuzmenko as C

def r(a, nd=5):
    a = np.asarray(a, dtype=float)
    return [float(f"{x:.{nd}g}") for x in a]

with tempfile.TemporaryDirectory() as t:
    tmp = pathlib.Path(t)
    r1_res, (data, lm, ref, ref_data) = C.case_r1(tmp)
    sto_res, (lms, refs, r_sp) = C.case_sto(tmp)
    d1 = np.loadtxt(C.R1)[:, 0]
    einf1, osc1 = C.read_rfm(C.MODEL3)
    rt1, (w1, lm1, truth1) = C.roundtrip("rt_r1", d1, einf1, osc1, "full", "tails", tmp, (20, 4000))
    rt2, (w2, lm2, truth2) = C.roundtrip("rt_sto", lms["fit_w"], C.SPEQQLE[0], C.SPEQQLE[1], "half", "auto", tmp, (27, 7000))

def sweep_point(eps, tmp):
    import subprocess
    tsv = tmp / "sw.tsv"
    cmd = [str(C.BENCH), "r", str(C.R1), "2000", "full", "auto", "100", str(tsv), "tails"] + ([str(eps)] if eps is not None else [])
    p = subprocess.run(cmd, capture_output=True, text=True, cwd=C.ROOT, check=True)
    hf = dict(x.split("=", 1) for x in next(l for l in p.stdout.splitlines() if l.startswith("mesh=")).split() if "=" in x)
    g = np.loadtxt(tsv, skiprows=1); f = np.loadtxt(str(tsv) + ".fit", skiprows=1)
    m = (g[:, 0] > 200) & (g[:, 0] < 280)
    return {"einf": float(hf["eps_inf"]), "pico": float(g[m, 2].max()), "rmse": float(np.sqrt(np.mean((f[:, 1] - f[:, 2]) ** 2))), "auto": eps is None}

with tempfile.TemporaryDirectory() as t:
    sweep = [sweep_point(e, pathlib.Path(t)) for e in (4.0, 4.5, None, 4.993, 5.5, 6.0)]

cmp = json.loads((ROOT / "docs/thesis/andes/comparison.json").read_text())
pe = json.loads((ROOT / "docs/thesis/andes/prueba_e.json").read_text())

out = {
    "r1": {
        "w": r(lm["w"]), "lm_e1": r(lm["eps1"]), "lm_e2": r(lm["eps2"]),
        "ref_e1": r(ref.real), "ref_e2": r(ref.imag),
        "lm_loss": r(C.loss(lm["eps1"] + 1j * lm["eps2"])), "ref_loss": r(C.loss(ref)),
        "dw": r(data[:, 0]), "dR": r(data[:, 1], 5), "ref_R": r(ref_data, 5),
        "lm_R": r(lm["fit_model"], 5),
        "einf_lm": r1_res["lightmatter"]["eps_inf"], "einf_ref": einf1,
    },
    "sto": {
        "w": r(lms["w"]), "lm_e1": r(lms["eps1"]), "lm_e2": r(lms["eps2"]),
        "ref_e1": r(refs.real), "ref_e2": r(refs.imag),
        "lm_loss": r(C.loss(lms["eps1"] + 1j * lms["eps2"])), "ref_loss": r(C.loss(refs)),
        "dw": r(lms["fit_w"]), "dR": r(lms["fit_data"]), "ref_R": r(r_sp), "lm_R": r(lms["fit_model"]),
        "einf_lm": sto_res["lightmatter"]["eps_inf"], "einf_ref": C.SPEQQLE[0],
    },
    "rt1": {"w": r(w1), "truth_e2": r(truth1.imag), "lm_e2": r(lm1["eps2"]), "truth_e1": r(truth1.real), "lm_e1": r(lm1["eps1"])},
    "rt2": {"w": r(w2), "truth_e2": r(truth2.imag), "lm_e2": r(lm2["eps2"]), "truth_e1": r(truth2.real), "lm_e1": r(lm2["eps1"])},
    "cmp": cmp,
    "prueba_e": pe,
    "sweep": sweep,
    # scripts/sensibilidad_r1.py (R1.DAT regenerado con ruido gaussiano sobre la R de Model3, 6 réplicas)
    "noise": [
        {"sigma": 0, "pico": 554.5, "sd": 0}, {"sigma": 1e-3, "pico": 557, "sd": 6},
        {"sigma": 3e-3, "pico": 569, "sd": 16}, {"sigma": 8e-3, "pico": 674, "sd": 34},
    ],
    "truth_model3_peak": 556.7,
}
dest = ROOT / "docs/seminario3/data/kuz.js"
dest.write_text("window.LM_KUZ = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(dest, dest.stat().st_size // 1024, "KB")
