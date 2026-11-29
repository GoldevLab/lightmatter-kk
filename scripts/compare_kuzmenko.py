#!/usr/bin/env python3
"""Compara Lightmatter con las referencias de Kuzmenko que hay en el repo.

Referencias (no se usan como entrada del ajuste, solo para comparar):
  * R1.DAT del tutorial de RefFIT frente al modelo guardado MODEL3.RFM del mismo tutorial
    (Drude + 2 Lorentz, escrito por A. B. Kuzmenko; lo carga su macro KK.rfs).
  * Reflectividad de SrTiO3 de tres detectores (unida) frente al modelo Drude-Lorentz guardado
    en la sesión de Speqqle (ver test-data/sto-speqqle/README.md).

Uso, desde la raíz del repo:
    cargo build --release --example spectrum_bench
    python3 scripts/compare_kuzmenko.py [directorio_de_salida]

Escribe comparison.json, comparacion-r1.png y comparacion-sto.png en el directorio de salida
(por defecto docs/thesis/andes/).
"""
import json
import pathlib
import struct
import subprocess
import sys
import tempfile

import numpy as np
from scipy.signal import find_peaks

ROOT = pathlib.Path(__file__).resolve().parent.parent
BENCH = ROOT / "target/release/examples/spectrum_bench"
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/thesis/andes"
R1 = ROOT / "test-data/reffit-tutorial/Tutorial/Part1/R1.DAT"
MODEL3 = ROOT / "test-data/reffit-tutorial/Tutorial/Part1/Model3.rfm"
STO = [ROOT / f"test-data/sto-speqqle/STO_Detector{i}.dat" for i in (1, 2, 3)]
CUTS = (82.6864, 642.181)  # cortes de unión de los detectores (README de sto-speqqle)


# ───────────────────────── modelos de Kuzmenko ─────────────────────────
def read_rfm(path):
    """Lee ε∞ y los osciladores (ω0, ωp, γ) de un .rfm de RefFIT.

    Formato (deducido de los archivos del tutorial): registros de 218 bytes con un double al
    principio; el primero (ε∞) ocupa 222. Cada oscilador son tres registros: frecuencia TO,
    frecuencia de plasma y anchura. Con ω0 = 0 el oscilador es un Drude.
    """
    raw = path.read_bytes()
    offsets = [0] + list(range(222, len(raw) - 7, 218))
    vals = [struct.unpack_from("<d", raw, o)[0] for o in offsets]
    einf, rest = vals[0], vals[1:]
    return einf, [tuple(rest[3 * i : 3 * i + 3]) for i in range(len(rest) // 3)]


def lorentz(w, einf, osc):
    """ε = ε∞ + Σ ωp²/(ω0² − ω² − iγω), con la convención e^{-iωt} (ε₂ ≥ 0)."""
    eps = np.full(w.shape, einf, dtype=complex)
    for w0, wp, g in osc:
        eps += wp**2 / (w0**2 - w**2 - 1j * g * w)
    return eps


def reflectivity(eps):
    n = np.sqrt(eps)
    return np.abs((1 - n) / (1 + n)) ** 2


# ───────────────────────── Lightmatter ─────────────────────────
def run_lightmatter(files, mesh, edges, tmp, tag):
    tsv = tmp / f"{tag}.tsv"
    arg = ",".join(str(f) for f in files)
    cmd = [str(BENCH), "r", arg, "2000", mesh, "auto", "100", str(tsv), edges]
    proc = subprocess.run(cmd, check=True, capture_output=True, text=True, cwd=ROOT)
    summary = next(l for l in proc.stdout.splitlines() if l.startswith("file="))
    fields = dict(p.split("=", 1) for p in summary.split() if "=" in p)
    head = next(l for l in proc.stdout.splitlines() if l.startswith("mesh="))
    hf = dict(p.split("=", 1) for p in head.split() if "=" in p)
    grid = np.loadtxt(tsv, skiprows=1)
    fit = np.loadtxt(str(tsv) + ".fit", skiprows=1)
    return {
        "w": grid[:, 0],
        "eps1": grid[:, 1],
        "eps2": grid[:, 2],
        "R": grid[:, 3],
        "fit_w": fit[:, 0],
        "fit_data": fit[:, 1],
        "fit_model": fit[:, 2],
        "info": {
            "puntos": int(fields["points"]),
            "anclas_interiores": int(fields["mfit"]),
            "iteraciones": int(fields["iterations"]),
            "convergio": fields["converged"] == "true",
            "chi2": float(fields["chi2"]),
            "rmse_R": float(fields["rmse"]),
            "eps_inf": float(hf["eps_inf"]),
            "eps2_negativos": int(hf["eps2_negative"]),
            "malla": hf["mesh"],
            "solver": hf["solver"],
        },
    }


# ───────────────────────── métricas ─────────────────────────
def rms(a):
    return float(np.sqrt(np.mean(np.square(a))))


def loss(eps):
    return -np.imag(1.0 / eps)


def peaks(w, y, lo, hi, prominence):
    """Máximos locales de y en [lo, hi], de mayor a menor altura: [(ω, y), …]."""
    m = (w >= lo) & (w <= hi)
    ww, yy = w[m], y[m]
    idx, _ = find_peaks(yy, prominence=prominence)
    out = sorted(((float(ww[i]), float(yy[i])) for i in idx), key=lambda p: -p[1])
    return out


def nearest_peak(w, y, center, half_width):
    m = (w >= center - half_width) & (w <= center + half_width)
    i = np.argmax(np.where(m, y, -np.inf))
    return float(w[i]), float(y[i])


def zero_crossings(w, y):
    s = np.sign(y)
    idx = np.where(s[:-1] * s[1:] < 0)[0]
    return [float(w[i] - y[i] * (w[i + 1] - w[i]) / (y[i + 1] - y[i])) for i in idx]


def band_metrics(w, a, b, lo, hi):
    m = (w >= lo) & (w <= hi)
    return {
        "rms": rms(a[m] - b[m]),
        "rel_L2": float(np.linalg.norm(a[m] - b[m]) / np.linalg.norm(b[m])),
    }


# ───────────────────────── caso 1: R1.DAT frente a MODEL3.RFM ─────────────────────────
def case_r1(tmp):
    data = np.loadtxt(R1)
    lm = run_lightmatter([R1], "full", "tails", tmp, "r1")
    einf, osc = read_rfm(MODEL3)
    w = lm["w"]
    ref = lorentz(w, einf, osc)
    ref_data = reflectivity(lorentz(data[:, 0], einf, osc))
    e2_lm, e2_ref = lm["eps2"], ref.imag
    e1_lm, e1_ref = lm["eps1"], ref.real
    eps_lm = e1_lm + 1j * e2_lm
    res = {
        "referencia": {"archivo": "Part1/Model3.rfm", "eps_inf": einf, "osciladores": osc},
        "lightmatter": lm["info"],
        "R_rmse_frente_a_datos": {
            "lightmatter": rms(lm["fit_model"] - lm["fit_data"]),
            "referencia": rms(ref_data - data[:, 1]),
        },
        "eps2_picos_150_700": {
            "lightmatter": peaks(w, e2_lm, 150, 700, 5.0)[:3],
            "referencia": peaks(w, e2_ref, 150, 700, 5.0)[:3],
        },
        "eps1_minimo_150_700": {
            "lightmatter": float(e1_lm[(w > 150) & (w < 700)].min()),
            "referencia": float(e1_ref[(w > 150) & (w < 700)].min()),
        },
        "eps1_ceros": {
            "lightmatter": [z for z in zero_crossings(w, e1_lm) if 100 < z < 800],
            "referencia": [z for z in zero_crossings(w, e1_ref) if 100 < z < 800],
        },
        "perdida_picos": {
            "lightmatter": peaks(w, loss(eps_lm), 100, 800, 0.5)[:2],
            "referencia": peaks(w, loss(ref), 100, 800, 0.5)[:2],
        },
        "diferencia_eps1": {
            "toda_la_ventana": band_metrics(w, e1_lm, e1_ref, 20, 4000),
            "banda_150_700": band_metrics(w, e1_lm, e1_ref, 150, 700),
            "alta_700_4000": band_metrics(w, e1_lm, e1_ref, 700, 4000),
        },
        "diferencia_eps2": {
            "toda_la_ventana": band_metrics(w, e2_lm, e2_ref, 20, 4000),
            "banda_150_700": band_metrics(w, e2_lm, e2_ref, 150, 700),
            "alta_700_4000": band_metrics(w, e2_lm, e2_ref, 700, 4000),
        },
        "eps1_en_4000": {"lightmatter": float(e1_lm[-1]), "referencia": float(e1_ref[-1])},
        "eps1_en_30": {
            "lightmatter": float(np.interp(30, w, e1_lm)),
            "referencia": float(np.interp(30, w, e1_ref)),
        },
    }
    return res, (data, lm, ref, ref_data)


# ───────────────────────── caso 2: STO frente a Speqqle ─────────────────────────
SPEQQLE = (
    5.314487644981076,
    [(92.75504, 1540.54173, 8.61431), (175.86257, 347.74989, 3.12830), (544.89361, 637.51976, 19.78288)],
)


def case_sto(tmp):
    lm = run_lightmatter(STO, "half", "auto", tmp, "sto")
    einf, osc = SPEQQLE
    w = lm["w"]
    ref = lorentz(w, einf, osc)
    eps_lm = lm["eps1"] + 1j * lm["eps2"]
    fw, fd, fm = lm["fit_w"], lm["fit_data"], lm["fit_model"]
    r_sp = reflectivity(lorentz(fw, einf, osc))
    bands = {"detector_1": (0, CUTS[0]), "detector_2": (CUTS[0], CUTS[1]), "detector_3": (CUTS[1], 1e9)}

    def per_band(model):
        return {k: rms(model[(fw > a) & (fw <= b)] - fd[(fw > a) & (fw <= b)]) for k, (a, b) in bands.items()}

    # datos sin escalar, tal como los entrega cada detector
    raw = [np.loadtxt(f) for f in STO]
    raw_lm, raw_sp = [], []
    for d, (a, b) in zip(raw, bands.values()):
        m = (d[:, 0] > a) & (d[:, 0] <= b)
        raw_lm.append(np.interp(d[m, 0], lm["w"], lm["R"]) - d[m, 1])
        raw_sp.append(reflectivity(lorentz(d[m, 0], einf, osc)) - d[m, 1])
    res = {
        "referencia": {"fuente": "sesión Speqqle (Reflectivity analysis STO)", "eps_inf": einf, "osciladores": osc},
        "lightmatter": lm["info"],
        "escalas_de_union": {"detector_2": 1.0054, "detector_3": 1.0333},
        "R_rmse_global_datos_unidos": {"lightmatter": rms(fm - fd), "referencia": rms(r_sp - fd)},
        "R_rmse_por_detector_datos_unidos": {"lightmatter": per_band(fm), "referencia": per_band(r_sp)},
        "R_rmse_por_detector_sin_escalar": {
            "lightmatter": {f"detector_{i+1}": rms(r) for i, r in enumerate(raw_lm)},
            "referencia": {f"detector_{i+1}": rms(r) for i, r in enumerate(raw_sp)},
        },
        "fonones_TO": [],
        "perdida_picos": {
            "lightmatter": peaks(w, loss(eps_lm), 30, 1000, 0.5)[:4],
            "referencia": peaks(w, loss(ref), 30, 1000, 0.5)[:4],
        },
        "eps1_en_28": {"lightmatter": float(np.interp(28, w, lm["eps1"])), "referencia": float(np.interp(28, w, ref.real))},
        "eps1_en_7000": {"lightmatter": float(lm["eps1"][-1]), "referencia": float(ref.real[-1])},
        "eps2_negativos": lm["info"]["eps2_negativos"],
        "diferencia_eps1_banda_100_700": band_metrics(w, lm["eps1"], ref.real, 100, 700),
        "diferencia_eps2_banda_100_700": band_metrics(w, lm["eps2"], ref.imag, 100, 700),
    }
    for w0, wp, g in osc:
        pl = nearest_peak(w, lm["eps2"], w0, 12.0)
        res["fonones_TO"].append(
            {
                "omega0_referencia": w0,
                "pico_eps2_referencia": float(np.max(np.where(abs(w - w0) < 12, ref.imag, -np.inf))),
                "pico_eps2_lightmatter_omega": pl[0],
                "pico_eps2_lightmatter_altura": pl[1],
                "diferencia_omega": pl[0] - w0,
            }
        )
    return res, (lm, ref, r_sp)



# ───────────────── recuperación: ε conocido de Kuzmenko → R → Lightmatter ─────────────────
def roundtrip(name, w_data, einf, osc, mesh, edges, tmp, window):
    """Genera R a partir del modelo de referencia, la ajusta con Lightmatter y compara con ε conocido."""
    r = reflectivity(lorentz(w_data, einf, osc))
    path = tmp / f"{name}_sintetico.dat"
    np.savetxt(path, np.c_[w_data, r], fmt="%.12e")
    lm = run_lightmatter([path], mesh, edges, tmp, name)
    w = lm["w"]
    truth = lorentz(w, einf, osc)
    lo, hi = window
    out = {
        "lightmatter": lm["info"],
        "eps_inf_modelo": einf,
        "R_rmse": rms(lm["fit_model"] - lm["fit_data"]),
        "diferencia_eps1": band_metrics(w, lm["eps1"], truth.real, lo, hi),
        "diferencia_eps2": band_metrics(w, lm["eps2"], truth.imag, lo, hi),
        "picos_eps2": {
            "modelo": peaks(w, truth.imag, lo, hi, 2.0)[:3],
            "lightmatter": peaks(w, lm["eps2"], lo, hi, 2.0)[:3],
        },
        "eps1_minimo": {
            "modelo": float(truth.real[(w > lo) & (w < hi)].min()),
            "lightmatter": float(lm["eps1"][(w > lo) & (w < hi)].min()),
        },
        "perdida_picos": {
            "modelo": peaks(w, loss(truth), lo, hi, 0.3)[:3],
            "lightmatter": peaks(w, loss(lm["eps1"] + 1j * lm["eps2"]), lo, hi, 0.3)[:3],
        },
    }
    return out, (w, lm, truth)


# ───────────────────────── figuras ─────────────────────────
def tidy_logx(ax_list, ticks):
    from matplotlib.ticker import FixedLocator, NullFormatter, ScalarFormatter

    for a in ax_list:
        a.set_xscale("log")
        a.xaxis.set_major_locator(FixedLocator(ticks))
        a.xaxis.set_major_formatter(ScalarFormatter())
        a.xaxis.set_minor_formatter(NullFormatter())


def figures(r1, sto):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.rcParams.update({"font.size": 8.5, "axes.grid": True, "grid.alpha": 0.25, "figure.dpi": 200})
    data, lm, ref, ref_data = r1
    w = lm["w"]
    fig, ax = plt.subplots(2, 2, figsize=(7.4, 5.4))
    a = ax[0, 0]
    a.plot(data[:, 0], data[:, 1], color="0.55", lw=2.2, label="dato (R1.DAT)")
    a.plot(lm["fit_w"], lm["fit_model"], color="#0a8f7a", lw=1.0, label="Lightmatter")
    a.plot(data[:, 0], ref_data, color="#c0392b", lw=1.0, ls="--", label="MODEL3.RFM")
    a.set(xscale="log", xlim=(20, 4000), ylabel="R", title="(a) reflectividad")
    a.legend(loc="center right", fontsize=7)
    a = ax[0, 1]
    a.plot(w, lm["eps2"], color="#0a8f7a", lw=1.2, label="Lightmatter")
    a.plot(w, ref.imag, color="#c0392b", lw=1.0, ls="--", label="MODEL3.RFM")
    a.set(xscale="log", xlim=(20, 4000), ylabel=r"$\varepsilon_2$", title=r"(b) $\varepsilon_2$")
    a.legend(fontsize=7)
    a = ax[1, 0]
    a.plot(w, lm["eps1"], color="#0a8f7a", lw=1.2)
    a.plot(w, ref.real, color="#c0392b", lw=1.0, ls="--")
    a.set(xscale="log", xlim=(100, 1000), ylim=(-160, 160), xlabel=r"$\tilde\nu$ (cm$^{-1}$)", ylabel=r"$\varepsilon_1$", title=r"(c) $\varepsilon_1$ (ampliada)")
    a = ax[1, 1]
    a.plot(w, loss(lm["eps1"] + 1j * lm["eps2"]), color="#0a8f7a", lw=1.2)
    a.plot(w, loss(ref), color="#c0392b", lw=1.0, ls="--")
    a.set(xscale="log", xlim=(100, 1000), xlabel=r"$\tilde\nu$ (cm$^{-1}$)", ylabel=r"$-\mathrm{Im}(1/\hat\varepsilon)$", title="(d) función de pérdida")
    tidy_logx(list(ax.flat)[:2], [20, 50, 100, 200, 500, 1000, 2000, 4000])
    tidy_logx(list(ax.flat)[2:], [100, 200, 300, 500, 700, 1000])
    fig.tight_layout()
    fig.savefig(OUT / "comparacion-r1.png")
    plt.close(fig)

    lm, ref, r_sp = sto
    w = lm["w"]
    fig, ax = plt.subplots(2, 2, figsize=(7.4, 5.4))
    a = ax[0, 0]
    a.plot(lm["fit_w"], lm["fit_data"], color="0.55", lw=2.2, label="datos unidos")
    a.plot(lm["fit_w"], lm["fit_model"], color="#0a8f7a", lw=0.9, label="Lightmatter")
    a.plot(lm["fit_w"], r_sp, color="#c0392b", lw=0.9, ls="--", label="Speqqle")
    a.set(xscale="log", xlim=(27, 7000), ylabel="R", title="(a) reflectividad")
    a.legend(loc="center right", fontsize=7)
    a = ax[0, 1]
    a.plot(w, np.maximum(lm["eps2"], 0.1), color="#0a8f7a", lw=1.2, label="Lightmatter")
    a.plot(w, np.maximum(ref.imag, 0.1), color="#c0392b", lw=1.0, ls="--", label="Speqqle")
    a.set(yscale="log", xlim=(27, 1000), ylim=(0.1, 6000), ylabel=r"$\varepsilon_2$ (piso 0.1)", title=r"(b) $\varepsilon_2$")
    a.legend(fontsize=7)
    a = ax[1, 0]
    a.plot(w, lm["eps1"], color="#0a8f7a", lw=1.2)
    a.plot(w, ref.real, color="#c0392b", lw=1.0, ls="--")
    a.set(xscale="log", xlim=(27, 1000), ylim=(-200, 400), xlabel=r"$\tilde\nu$ (cm$^{-1}$)", ylabel=r"$\varepsilon_1$", title=r"(c) $\varepsilon_1$")
    a = ax[1, 1]
    a.plot(w, loss(lm["eps1"] + 1j * lm["eps2"]), color="#0a8f7a", lw=1.2)
    a.plot(w, loss(ref), color="#c0392b", lw=1.0, ls="--")
    a.set(xscale="log", xlim=(27, 1000), xlabel=r"$\tilde\nu$ (cm$^{-1}$)", ylabel=r"$-\mathrm{Im}(1/\hat\varepsilon)$", title="(d) función de pérdida")
    tidy_logx([ax[0, 0]], [30, 100, 300, 1000, 3000, 7000])
    tidy_logx(list(ax.flat)[1:], [30, 50, 100, 200, 500, 1000])
    fig.tight_layout()
    fig.savefig(OUT / "comparacion-sto.png")
    plt.close(fig)



def figure_roundtrip(rt1, rt2):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.rcParams.update({"font.size": 8.5, "axes.grid": True, "grid.alpha": 0.25, "figure.dpi": 200})
    fig, ax = plt.subplots(2, 2, figsize=(7.4, 5.4))
    for col, (title, (w, lm, truth), xlim, e1lim) in enumerate(
        [("R1: modelo de RefFIT", rt1, (20, 4000), (-300, 300)), ("STO: modelo de Speqqle", rt2, (27, 1000), (-200, 400))]
    ):
        a = ax[0, col]
        floor = 0.1 if col == 1 else -1e9
        a.plot(w, np.maximum(truth.imag, floor), color="#c0392b", lw=1.8, ls="--", label="modelo (verdad)")
        a.plot(w, np.maximum(lm["eps2"], floor), color="#0a8f7a", lw=1.0, label="recuperado")
        a.set(xscale="log", xlim=xlim, ylabel=r"$\varepsilon_2$", title=f"{title}: " + r"$\varepsilon_2$")
        if col == 1:
            a.set(yscale="log", ylim=(0.1, 6000))
        a.legend(fontsize=7)
        a = ax[1, col]
        a.plot(w, truth.real, color="#c0392b", lw=1.8, ls="--")
        a.plot(w, lm["eps1"], color="#0a8f7a", lw=1.0)
        a.set(xscale="log", xlim=xlim, ylim=e1lim, xlabel=r"$\tilde\nu$ (cm$^{-1}$)", ylabel=r"$\varepsilon_1$")
    tidy_logx([ax[0, 0], ax[1, 0]], [20, 50, 100, 200, 500, 1000, 4000])
    tidy_logx([ax[0, 1], ax[1, 1]], [30, 50, 100, 200, 500, 1000])
    fig.tight_layout()
    fig.savefig(OUT / "comparacion-recuperacion.png")
    plt.close(fig)


def main():
    if not BENCH.exists():
        sys.exit("falta el ejemplo: cargo build --release --example spectrum_bench")
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        tmp = pathlib.Path(t)
        r1_res, r1_plot = case_r1(tmp)
        sto_res, sto_plot = case_sto(tmp)
        d1 = np.loadtxt(R1)[:, 0]
        einf1, osc1 = read_rfm(MODEL3)
        rt1, rt1_plot = roundtrip("rt_r1", d1, einf1, osc1, "full", "tails", tmp, (20, 4000))
        dsto = sto_plot[0]["fit_w"]  # frecuencias de los datos unidos
        rt2, rt2_plot = roundtrip("rt_sto", dsto, SPEQQLE[0], SPEQQLE[1], "half", "auto", tmp, (27, 7000))
    (OUT / "comparison.json").write_text(json.dumps({"r1_vs_model3_reffit": r1_res, "sto_vs_speqqle": sto_res, "recuperacion_model3": rt1, "recuperacion_speqqle": rt2}, indent=2, ensure_ascii=False))
    figures(r1_plot, sto_plot)
    figure_roundtrip(rt1_plot, rt2_plot)
    print(json.dumps({"r1_vs_model3_reffit": r1_res, "sto_vs_speqqle": sto_res, "recuperacion_model3": rt1, "recuperacion_speqqle": rt2}, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
