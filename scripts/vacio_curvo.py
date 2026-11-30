#!/usr/bin/env python3
"""Verificaciones numéricas y figuras del documento docs/proyecto-vacio-curvo.

Cada resultado que el texto afirma como "verificado" sale de aquí.
Escribe figuras en docs/proyecto-vacio-curvo/figs/ y los números que cita el
texto en docs/proyecto-vacio-curvo/numeros.tex (macros \\newcommand).

Uso:  python3 scripts/vacio_curvo.py
Requiere numpy, scipy, sympy y matplotlib.
"""
import itertools
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import sympy as sp
from scipy.integrate import quad, solve_ivp

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "proyecto-vacio-curvo"
FIGS = OUT / "figs"
FIGS.mkdir(parents=True, exist_ok=True)

plt.rcParams.update({
    "font.size": 11, "axes.grid": True, "grid.alpha": 0.25, "figure.dpi": 140,
    "axes.spines.top": False, "axes.spines.right": False, "savefig.bbox": "tight",
})
C1, C2, C3, C4 = "#1b6ca8", "#d1495b", "#2a9d8f", "#e9a03b"
NUM = {}  # nombre -> texto para numeros.tex


def put(name, value, fmt="{:.3g}"):
    NUM[name] = fmt.format(value) if not isinstance(value, str) else value


def tex_sci(x, digits=2):
    if x == 0:
        return "0"
    e = int(np.floor(np.log10(abs(x))))
    m = x / 10**e
    return rf"{m:.{digits}f}\times10^{{{e}}}"


# ---------------------------------------------------------------------------
# 1. Medio de Lorentz: n(w), velocidades
# ---------------------------------------------------------------------------
W0, WP, GAM = 1.0, 0.6, 0.1


def eps_lorentz(w):
    return 1 + WP**2 / (W0**2 - w**2 - 1j * GAM * w)


def n_lorentz(w):
    return np.sqrt(eps_lorentz(w))


def fig_lorentz():
    w = np.linspace(1e-3, 3.0, 4000)
    n = n_lorentz(w)
    dn = np.gradient(n.real, w)
    ng = n.real + w * dn  # índice de grupo
    fig, ax = plt.subplots(1, 3, figsize=(13, 3.6))
    ax[0].plot(w, n.real, color=C1, label=r"$\mathrm{Re}\,n$")
    ax[0].plot(w, n.imag, color=C2, label=r"$\mathrm{Im}\,n$")
    ax[0].axhline(1, color="k", lw=0.6)
    ax[0].set(xlabel=r"$\omega/\omega_0$", title="Índice de refracción complejo")
    ax[0].legend()
    ax[1].plot(w, 1 / n.real, color=C1)
    ax[1].axhline(1, color="k", lw=0.6)
    ax[1].set(xlabel=r"$\omega/\omega_0$", ylabel=r"$v_\mathrm{fase}/c$", title="Velocidad de fase")
    ax[2].plot(w, np.clip(1 / ng, -3, 6), color=C3)
    ax[2].axhline(1, color="k", lw=0.6)
    ax[2].set(xlabel=r"$\omega/\omega_0$", ylabel=r"$v_\mathrm{grupo}/c$ (recortada)", title="Velocidad de grupo")
    fig.tight_layout()
    fig.savefig(FIGS / "lorentz_indice.pdf")
    plt.close(fig)
    put("nCero", n_lorentz(1e-9).real, "{:.4f}")
    put("nCeroMenosUno", n_lorentz(1e-9).real - 1, "{:.4f}")
    # ¿Hay fase superluminal y grupo superluminal en este medio?
    vph_max = (1 / n.real).max()
    vg_max = np.clip(1 / ng, -50, 50).max()
    put("vphMax", vph_max, "{:.3f}")
    put("vgMax", vg_max, "{:.1f}")


# ---------------------------------------------------------------------------
# 2. Propagación de un frente abrupto: el frente viaja a c
# ---------------------------------------------------------------------------
def fig_front():
    dt = 0.02
    N = 2**17
    t = np.arange(N) * dt
    wc = 1.5
    x = np.where(t >= 0, np.sin(wc * t), 0.0)
    w = 2 * np.pi * np.fft.fftfreq(N, d=dt)
    Ew = N * dt * np.fft.ifft(x)  # e^{+i w t}
    n = n_lorentz(np.abs(w)).astype(complex)
    n = np.where(w < 0, np.conj(n), n)  # n(-w) = n(w)*
    zs = [10.0, 40.0, 100.0]
    fig, axes = plt.subplots(len(zs), 1, figsize=(10, 7), sharex=False)
    worst = 0.0
    for ax, z in zip(axes, zs):
        out = np.fft.fft(Ew * np.exp(1j * n * w * z)).real / (N * dt)
        # frente en t = z (c = 1)
        mask = (t > 0) & (t < z - 1.0)
        pre = np.abs(out[mask]).max() if mask.any() else 0.0
        peak = np.abs(out[(t >= z) & (t < z + 60)]).max()
        worst = max(worst, pre / peak)
        sel = (t > z - 15) & (t < z + 60)
        ax.plot(t[sel] - z, out[sel], color=C1, lw=1.0, label=f"salida, $z={z:g}\\,c/\\omega_0$")
        ax.plot(t[sel] - z, np.where(t[sel] >= z, np.sin(wc * (t[sel] - z)), 0.0), color=C2, lw=0.8, alpha=0.7,
                label="entrada retrasada $z/c$ (vacío)")
        ax.axvline(0, color="k", lw=0.8, ls="--")
        ax.set_ylabel(r"$E$")
        ax.legend(loc="upper right", fontsize=8)
    axes[-1].set_xlabel(r"$c\,t - z$  (el frente está en 0)")
    fig.tight_layout()
    fig.savefig(FIGS / "frente_onda.pdf")
    plt.close(fig)
    put("preFrente", worst, "{:.1e}")


# ---------------------------------------------------------------------------
# 3. KK numérico: Lorentz cumple KK estándar, regla de suma
# ---------------------------------------------------------------------------
def kk_re_from_im(im_func, w, Wmax=4000.0):
    """Re h(w) = (1/pi) P∫0^∞ Im h(s) [1/(s-w) + 1/(s+w)] ds."""
    a = quad(im_func, 0, Wmax, weight="cauchy", wvar=w, limit=500)[0]
    b = quad(lambda s: im_func(s) / (s + w), 0, Wmax, limit=500)[0]
    return (a + b) / np.pi


def fig_kk_lorentz():
    h = lambda w: eps_lorentz(w) - 1
    ws = np.linspace(0.05, 3.0, 60)
    true = np.array([h(w).real for w in ws])
    rec = np.array([kk_re_from_im(lambda s: h(s).imag, w) for w in ws])
    err = np.abs(true - rec).max()
    put("kkLorentzErr", err, "{:.1e}")
    # regla de suma  h(0) = (2/pi)∫ Im h / w dw
    sm = quad(lambda s: h(s).imag / s, 1e-9, 4000, limit=500)[0] * 2 / np.pi
    put("sumaIzq", h(1e-9).real, "{:.4f}")
    put("sumaDer", sm, "{:.4f}")
    fig, ax = plt.subplots(1, 2, figsize=(10, 3.6))
    ax[0].plot(ws, true, color=C1, label=r"$\mathrm{Re}\,h$ (directa)")
    ax[0].plot(ws, rec, "o", ms=3.5, color=C2, label="KK a partir de Im $h$")
    ax[0].set(xlabel=r"$\omega/\omega_0$", title=r"Medio de Lorentz: $h=\varepsilon-1$")
    ax[0].legend()
    ax[1].semilogy(ws, np.abs(true - rec) + 1e-18, color=C3)
    ax[1].set(xlabel=r"$\omega/\omega_0$", title="Error de la reconstrucción")
    fig.tight_layout()
    fig.savefig(FIGS / "kk_lorentz.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# 4. Parte anómala: ejemplo exacto u^3 y fórmula del residuo
# ---------------------------------------------------------------------------
GA = 0.5


def u3(w):
    return (GA / (w + 1j * GA)) ** 3


def fig_anomalous():
    ws = np.linspace(0.02, 6.0, 300)
    true = u3(ws).real
    rec = np.array([kk_re_from_im(lambda s: u3(s).imag, w, Wmax=20000.0) for w in ws])
    resid = true - rec
    # Fórmula de la proposición: residuo = -(2/pi) ∫0^∞ Im h_a(s)/(s+w) ds,
    # con Im h_a(s) = [Im h(s) + Im h(-s)]/2 ; h(-s) = h(-s + i0)
    def im_a(s):
        return 0.5 * (u3(s).imag + u3(-s + 0j).imag)

    pred = np.array([-(2 / np.pi) * quad(lambda s: im_a(s) / (s + w), 0, 20000.0, limit=500)[0] for w in ws])
    put("residuoFormulaErr", np.abs(resid - pred).max(), "{:.1e}")
    put("residuoMax", np.abs(resid).max(), "{:.3f}")
    put("reMax", np.abs(true).max(), "{:.3f}")
    # el ejemplo de potencia 1: g = 1/(w+i g): comprobación analítica
    g = 0.5
    wsa = np.linspace(0.05, 6, 120)
    re_true = wsa / (wsa**2 + g**2)
    kk_closed = (2 * g / np.pi) * np.log(wsa / g) / (wsa**2 + g**2)
    kk_num = np.array([kk_re_from_im(lambda s: -g / (s**2 + g**2), w, Wmax=1e5) for w in wsa])
    put("cerradaErr", np.abs(kk_num - kk_closed).max(), "{:.1e}")
    fig, ax = plt.subplots(1, 2, figsize=(11, 3.8))
    ax[0].plot(wsa, re_true, color=C1, label=r"$\mathrm{Re}\,g$ verdadera")
    ax[0].plot(wsa, kk_closed, color=C2, label="KK estándar de $\\mathrm{Im}\\,g$")
    ax[0].plot(wsa, kk_num, "k.", ms=3, label="KK numérica")
    ax[0].set(xlabel=r"$\omega/\gamma$ (con $\gamma=0.5$)", title=r"$g(\omega)=1/(\omega+i\gamma)$")
    ax[0].legend()
    ax[1].plot(ws, true, color=C1, label=r"$\mathrm{Re}\,u^3$ verdadera")
    ax[1].plot(ws, rec, color=C2, label="KK estándar de $\\mathrm{Im}\\,u^3$")
    ax[1].plot(ws, resid, color=C3, label="residuo")
    ax[1].plot(ws, pred, "k--", lw=1, label="fórmula de la proposición")
    ax[1].set(xlabel=r"$\omega$", title=r"$u^3$, con $u=\gamma/(\omega+i\gamma)$")
    ax[1].legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(FIGS / "parte_anomala.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# 5. Ajuste con base triangular (como el laboratorio) a datos con parte anómala
# ---------------------------------------------------------------------------
def G(x, y):
    return (x + y) * np.log(np.abs(x + y)) - np.where(np.abs(x - y) > 0, (x - y) * np.log(np.abs(x - y) + 1e-300), 0.0)


def tri_basis_eps1(w, anchors):
    """Matriz K[i,k] = KK de la hat k evaluada en w_i (anclas con ceros a los lados)."""
    a = np.asarray(anchors)
    K = np.zeros((len(w), len(a) - 2))
    for k in range(1, len(a) - 1):
        d1, d2 = a[k] - a[k - 1], a[k + 1] - a[k]
        K[:, k - 1] = (G(w, a[k - 1]) / d1 - (a[k + 1] - a[k - 1]) * G(w, a[k]) / (d1 * d2) + G(w, a[k + 1]) / d2) / np.pi
    return K


def tri_basis_eps2(w, anchors):
    a = np.asarray(anchors)
    L = np.zeros((len(w), len(a) - 2))
    for k in range(1, len(a) - 1):
        L[:, k - 1] = np.interp(w, a, np.eye(len(a))[k])
    return L


def check_tri_basis():
    """Comprueba la forma cerrada de la hat contra cuadratura directa."""
    a = np.array([0.5, 1.0, 1.7, 2.4])
    w = np.array([0.3, 0.8, 1.2, 2.0, 3.0])
    K = tri_basis_eps1(w, a)[:, 0]
    # hat en a[1]=1.0 con vecinos 0.5 y 1.7
    def hat(s):
        if 0.5 <= s <= 1.0:
            return (s - 0.5) / 0.5
        if 1.0 < s <= 1.7:
            return (1.7 - s) / 0.7
        return 0.0

    ref = []
    for x in w:
        f = lambda s: hat(s) * s
        v1 = quad(f, 0.5, 1.7, weight="cauchy", wvar=x, points=[1.0], limit=200)[0] if 0.5 < x < 1.7 else None
        if v1 is None:
            v1 = quad(lambda s: hat(s) * s / (s**2 - x**2), 0.5, 1.7, points=[1.0], limit=200)[0]
            ref.append(2 / np.pi * v1)
        else:
            # P∫ hat s/(s^2-x^2) = P∫ hat * s/((s-x)(s+x)): usar descomposición 1/2[1/(s-x)+1/(s+x)]
            p1 = quad(lambda s: hat(s), 0.5, 1.7, weight="cauchy", wvar=x, points=[1.0], limit=200)[0]
            p2 = quad(lambda s: hat(s) / (s + x), 0.5, 1.7, points=[1.0], limit=200)[0]
            ref.append(2 / np.pi * 0.5 * (p1 + p2))
    err = np.abs(K - np.array(ref)).max()
    put("hatCerradaErr", err, "{:.1e}")


def fig_fit_detect():
    rng_w = np.geomspace(0.02, 300, 2200)
    anchors = np.concatenate([[rng_w[0] * 0.5], np.geomspace(0.03, 250, 140), [400.0]])
    L = tri_basis_eps2(rng_w, anchors)
    K = tri_basis_eps1(rng_w, anchors)
    betas = [0.0, 0.01, 0.03, 0.1]
    fig, ax = plt.subplots(1, 2, figsize=(11, 3.9))
    res_rows = []
    for beta, col in zip(betas, [C1, C3, C4, C2]):
        eps = eps_lorentz(rng_w) + beta * u3(rng_w)
        A, *_ = np.linalg.lstsq(L, eps.imag, rcond=None)  # ajuste a ε2 (lo "medido")
        e2_fit = L @ A
        e1_pred = 1.0 + K @ A  # ε∞ = 1 conocido
        r2 = np.sqrt(np.mean((e2_fit - eps.imag) ** 2))
        r1 = e1_pred - eps.real
        # excluir bordes de la ventana donde domina la cola truncada
        m = (rng_w > 0.1) & (rng_w < 20)
        res_rows.append((beta, r2, np.abs(r1[m]).max(), np.sqrt(np.mean(r1[m] ** 2))))
        ax[0].semilogx(rng_w, eps.real, color=col, lw=1.0, label=rf"$\beta={beta}$")
        ax[1].semilogx(rng_w[m], r1[m], color=col, lw=1.0, label=rf"$\beta={beta}$")
    ax[0].set(xlabel=r"$\omega/\omega_0$", title=r"$\varepsilon_1$ verdadero")
    ax[0].legend(fontsize=8)
    ax[1].set(xlabel=r"$\omega/\omega_0$", title=r"$\varepsilon_1^{\rm KK}-\varepsilon_1^{\rm verdad}$ (ajuste a $\varepsilon_2$)")
    ax[1].legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(FIGS / "ajuste_detecta.pdf")
    plt.close(fig)
    for beta, r2, mx, rm in res_rows:
        tag = {0.0: "A", 0.01: "B", 0.03: "C", 0.1: "D"}[beta]
        put(f"fitRmsEdos{tag}", r2, "{:.1e}")
        put(f"fitMaxUno{tag}", mx, "{:.1e}")
        put(f"fitRmsUno{tag}", rm, "{:.1e}")
    return res_rows


# ---------------------------------------------------------------------------
# 6. La gravedad como medio: desviación, retraso de Shapiro
# ---------------------------------------------------------------------------
def fig_gravity_rays():
    # unidades GM/c^2 = 1;  n(r) = 1 + 2/r
    def n_of(x, y):
        r = np.hypot(x, y)
        return 1 + 2 / r

    def grad(x, y):
        r = np.hypot(x, y)
        return np.array([-2 * x / r**3, -2 * y / r**3])

    def rhs(s, v):
        x, y, px, py = v
        n = n_of(x, y)
        g = grad(x, y)
        return [px / n, py / n, g[0], g[1]]

    def deflection(b, L=4e4):
        n0 = n_of(-L, b)
        v0 = [-L, b, n0, 0.0]
        sol = solve_ivp(rhs, [0, 2.2 * L], v0, rtol=1e-12, atol=1e-12, method="DOP853", dense_output=True,
                        max_step=L / 200)
        # tomar el último punto lejos
        x, y, px, py = sol.y[:, -1]
        return np.arctan2(-(py), px) if False else -np.arctan2(py, px), sol

    bs = np.array([30, 60, 120, 240, 480, 960], float)
    defl = []
    for b in bs:
        d, _ = deflection(b)
        defl.append(d)
    defl = np.array(defl)
    ratio = defl * bs / 4.0
    put("defl30", ratio[0], "{:.3f}")
    put("defl960", ratio[-1], "{:.4f}")
    # camino para dibujar
    fig, ax = plt.subplots(1, 2, figsize=(11, 4.0))
    for b, col in zip([30, 60, 120], [C2, C4, C1]):
        _, sol = deflection(b, L=600)
        ax[0].plot(sol.y[0], sol.y[1], color=col, lw=1.2, label=f"$b={b}$")
    ax[0].add_patch(plt.Circle((0, 0), 2.0, color="k"))
    ax[0].set(xlim=(-600, 600), ylim=(-150, 220), xlabel=r"$x\;[GM/c^2]$", ylabel=r"$y\;[GM/c^2]$",
              title=r"Rayos en $n(r)=1+2GM/(rc^2)$")
    ax[0].legend()
    ax[1].loglog(bs, defl, "o-", color=C1, label="numérico")
    ax[1].loglog(bs, 4 / bs, "k--", label=r"$4GM/(c^2 b)$")
    ax[1].loglog(bs, 2 / bs, color=C2, ls=":", label=r"$2GM/(c^2 b)$ (solo la parte temporal)")
    ax[1].set(xlabel=r"$b\;[GM/c^2]$", ylabel="ángulo de desviación [rad]", title="Desviación contra parámetro de impacto")
    ax[1].legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(FIGS / "gravedad_rayos.pdf")
    plt.close(fig)
    # Shapiro: retraso extra sobre recta, recta y=b, de -L a L
    b, L = 100.0, 1e5
    delay = quad(lambda l: 2 / np.hypot(l, b), -L, L, limit=500)[0]
    ana = 4 * np.log(2 * L / b)
    put("shapiroNum", delay, "{:.3f}")
    put("shapiroAna", ana, "{:.3f}")


# ---------------------------------------------------------------------------
# 7. Curvatura de Schwarzschild (sympy)
# ---------------------------------------------------------------------------
def schwarzschild_curvature():
    t, r, th, ph, M = sp.symbols("t r theta phi M", positive=True)
    x = [t, r, th, ph]
    f = 1 - 2 * M / r
    g = sp.diag(-f, 1 / f, r**2, r**2 * sp.sin(th) ** 2)
    ginv = g.inv()
    Gam = [[[sum(ginv[a, d] * (sp.diff(g[d, b], x[c]) + sp.diff(g[d, c], x[b]) - sp.diff(g[b, c], x[d])) for d in range(4)) / 2
             for c in range(4)] for b in range(4)] for a in range(4)]
    Gam = [[[sp.simplify(Gam[a][b][c]) for c in range(4)] for b in range(4)] for a in range(4)]

    def Riem_up(a, b, c, d):  # R^a_{bcd}
        e = sp.diff(Gam[a][b][d], x[c]) - sp.diff(Gam[a][b][c], x[d])
        e += sum(Gam[a][c][k] * Gam[k][b][d] - Gam[a][d][k] * Gam[k][b][c] for k in range(4))
        return sp.simplify(e)

    Rup = {}
    for a, b, c, d in itertools.product(range(4), repeat=4):
        Rup[(a, b, c, d)] = Riem_up(a, b, c, d)
    Rdn = lambda a, b, c, d: sp.simplify(sum(g[a, k] * Rup[(k, b, c, d)] for k in range(4)))
    ricci = sp.Matrix(4, 4, lambda b, d: sp.simplify(sum(Rup[(a, b, a, d)] for a in range(4))))
    ricci_zero = ricci == sp.zeros(4, 4)
    # base ortonormal
    e = [1 / sp.sqrt(f), sp.sqrt(f), 1 / r, 1 / (r * sp.sin(th))]  # factores 1/h para cada índice
    comp = {}
    for (a, b, c, d) in [(0, 1, 0, 1), (0, 2, 0, 2), (0, 3, 0, 3), (1, 2, 1, 2), (1, 3, 1, 3), (2, 3, 2, 3)]:
        comp[(a, b, c, d)] = sp.simplify(Rdn(a, b, c, d) * e[a] * e[b] * e[c] * e[d])
    K = sp.simplify(sum(Rdn(a, b, c, d) * sum(ginv[a, a2] * ginv[b, b2] * ginv[c, c2] * ginv[d, d2] * Rdn(a2, b2, c2, d2)
                                              for a2, b2, c2, d2 in [(a, b, c, d)])
                        for a, b, c, d in itertools.product(range(4), repeat=4)
                        if g[a, a] != 0))
    return comp, ricci_zero, K, (t, r, th, ph, M)


def numeric_schwarzschild_frame(Mv=1.0, rv=10.0):
    """Riemann en base ortonormal (-+++) en r, como arreglo 4x4x4x4 numérico."""
    comp, _, _, (t, r, th, ph, M) = SCHW
    R = np.zeros((4, 4, 4, 4))
    for (a, b, c, d), val in comp.items():
        v = float(val.subs({M: Mv, r: rv, th: sp.pi / 2}))
        R[a, b, c, d] = v
        R[b, a, c, d] = -v
        R[a, b, d, c] = -v
        R[b, a, d, c] = v
        R[c, d, a, b] = v
        R[d, c, a, b] = -v
        R[c, d, b, a] = -v
        R[d, c, b, a] = v
    return R


# ---------------------------------------------------------------------------
# 8. Cono de luz de Drummond–Hathrell: derivación numérica
# ---------------------------------------------------------------------------
ETA = np.diag([-1.0, 1, 1, 1])


def kulkarni_nomizu(A, B):
    return (np.einsum("ac,bd->abcd", A, B) + np.einsum("bd,ac->abcd", A, B)
            - np.einsum("ad,bc->abcd", A, B) - np.einsum("bc,ad->abcd", A, B))


def random_riemann(rng):
    R = np.zeros((4, 4, 4, 4))
    for _ in range(3):
        A = rng.normal(size=(4, 4))
        B = rng.normal(size=(4, 4))
        R += kulkarni_nomizu((A + A.T) / 2, (B + B.T) / 2)
    return R


def bianchi_residual(R):
    return max(np.abs(R + np.einsum("abcd->acdb", R) + np.einsum("abcd->adbc", R)).max(),
               np.abs(R + np.einsum("abcd->bacd", R)).max(), np.abs(R - np.einsum("abcd->cdab", R)).max())


def raise_all(R):
    Ei = ETA  # inversa = ETA para esta métrica
    return np.einsum("ae,bf,cg,dh,efgh->abcd", Ei, Ei, Ei, Ei, R)


def quadratic_form(Rdn, bcoef, ccoef):
    """Tensor Q[l,r,m,n] con L = F_{lr} Q^{lrmn} F_{mn}, ε=1 (1/m^2 absorbido)."""
    Ei = ETA
    Rup = raise_all(Rdn)
    ric = np.einsum("ac,abcd->bd", Ei, Rdn)  # R_{bd}
    ricup = np.einsum("ab,cd,bd->ac", Ei, Ei, ric)
    Q = -0.25 * np.einsum("lm,rn->lrmn", Ei, Ei)
    Q = Q + bcoef * np.einsum("lm,rn->lrmn", ricup, Ei)
    Q = Q + ccoef * Rup
    # antisimetrizar cada par y simetrizar los pares
    Q = 0.25 * (Q - np.einsum("lrmn->rlmn", Q) - np.einsum("lrmn->lrnm", Q) + np.einsum("lrmn->rlnm", Q))
    Q = 0.5 * (Q + np.einsum("lrmn->mnlr", Q))
    return Q


def dispersion_shifts(Rdn, bcoef, ccoef, k, e_list):
    """k² predicho (desde la forma cuadrática) por polarización; usa teoría de perturbaciones."""
    Q = quadratic_form(Rdn, bcoef, ccoef)
    Q0 = quadratic_form(np.zeros((4, 4, 4, 4)), 0, 0)
    M = lambda QQ: np.einsum("m,l,lrmn->nr", k, k, QQ)
    dM = M(Q) - M(Q0)
    # bloque transversal (índices bajos) en la base e_list
    es = np.array(e_list)
    dMT = np.einsum("in,nr,jr->ij", es, dM, es)
    dMT = 0.5 * (dMT + dMT.T)
    vals, vecs = np.linalg.eigh(dMT)
    return 8.0 * vals, vecs  # k² = 8 λ  (porque M0_T = -(1/8) k² 1)


def formula_k2(Rdn, bcoef, ccoef, k, a):
    """k² = 2 b R_kk + 8 c R_{kaka}   (signatura -+++)."""
    ric = np.einsum("ac,abcd->bd", ETA, Rdn)
    kl = ETA @ k
    al = ETA @ a
    Rkk = ric @ k @ k
    Rkaka = np.einsum("abcd,a,b,c,d->", Rdn, k, a, k, a)
    return 2 * bcoef * Rkk + 8 * ccoef * Rkaka


def verify_dh_cone():
    rng = np.random.default_rng(1)
    worst = 0.0
    worst_sym = 0.0
    for _ in range(25):
        R = random_riemann(rng)
        worst_sym = max(worst_sym, bianchi_residual(R))
        b, c = rng.normal(size=2)
        k = np.array([1.0, 0, 0, 1.0])  # nulo a orden cero
        ex, ey = np.array([0, 1.0, 0, 0]), np.array([0, 0, 1.0, 0])
        k2s, vecs = dispersion_shifts(R, b, c, k, [ex, ey])
        # polarizaciones propias (combinaciones de ex, ey)
        preds = []
        for j in range(2):
            a = vecs[0, j] * ex + vecs[1, j] * ey
            preds.append(formula_k2(R, b, c, k, a))
        worst = max(worst, np.abs(np.sort(preds) - np.sort(k2s)).max() / (np.abs(k2s).max() + 1e-12))
    put("bianchiRes", worst_sym, "{:.1e}")
    put("conoErrRel", worst, "{:.1e}")
    # término a: el cono no cambia (solo reescala F^2): comprobación algebraica abstracta en el texto
    return worst


def schwarzschild_shifts(Mv=1.0, rv=10.0):
    R = numeric_schwarzschild_frame(Mv, rv)
    ric = np.einsum("ac,abcd->bd", ETA, R)
    ric_max = np.abs(ric).max()
    out = {}
    # fotón radial (x^1) y tangencial (x^3), base: (t,r,theta,phi)
    cases = {
        "radial": (np.array([1.0, 1, 0, 0]), [np.array([0, 0, 1.0, 0]), np.array([0, 0, 0, 1.0])]),
        "tangencial": (np.array([1.0, 0, 0, 1.0]), [np.array([0, 1.0, 0, 0]), np.array([0, 0, 1.0, 0])]),
    }
    b, c = 0.0, 1.0  # solo el término de Weyl (Ricci=0 de todos modos)
    for name, (k, es) in cases.items():
        k2s, vecs = dispersion_shifts(R, b, c, k, es)
        out[name] = (k2s, vecs)
    return out, ric_max, R


def fig_dh_schwarz():
    # speed shift  δ = k²/(2ω²)  con k² = 8 c R_kaka (en unidades c_coef/ m²)
    # R_kaka ∝ ω² M/r³ → δ ∝ M/r³
    out, ric_max, R = schwarzschild_shifts(1.0, 10.0)
    put("ricMax", ric_max, "{:.1e}")
    rad = out["radial"][0]
    tan = out["tangencial"][0]
    put("radialShift", np.abs(rad).max(), "{:.1e}")
    put("tanShiftA", tan[0], "{:.4f}")
    put("tanShiftB", tan[1], "{:.4f}")
    put("tanSumaCero", abs(tan.sum()), "{:.1e}")
    # coeficiente analítico: R_kaka = ∓ 3 M ω²/r³  ->  k² = 8 c (∓3 M/r³) ω² ;  δ = k²/(2ω²) = ∓ 12 c M/r³
    r = 10.0
    put("coefTan", 12.0 / r**3, "{:.4f}")
    rr = np.geomspace(3, 100, 100)
    fig, ax = plt.subplots(figsize=(6.2, 4))
    ax.loglog(rr, 12 / rr**3, color=C1, label=r"fotón tangencial, $|\delta v|\propto 12\,|c|\,GM/(m^2r^3)$")
    ax.axhline(1e-12, alpha=0)  # keep layout
    ax.set(xlabel=r"$r\;[GM/c^2]$", ylabel=r"$|\delta v|\,/\,(|c|\,\lambda_C^2\,c)$ (adim.)",
           title="Cambio de velocidad en Schwarzschild")
    ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(FIGS / "schwarzschild_shift.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# 9. Enfoque de geodésicas nulas: onda plana  x'' = -s² x
# ---------------------------------------------------------------------------
def fig_focusing():
    s = 1.0
    u = np.linspace(0, 2.2 * np.pi / s, 600)
    fig, ax = plt.subplots(1, 2, figsize=(11, 3.8))
    for slope in np.linspace(-1.2, 1.2, 9):
        x = slope / s * np.sin(s * u)  # sale de x=0 con pendiente
        ax[0].plot(u, x, color=C1, lw=1.0)
    for n in (1, 2):
        ax[0].axvline(n * np.pi / s, color=C2, ls="--", lw=1.0)
        ax[0].text(n * np.pi / s + 0.05, 1.15, rf"$u={n}\pi/\sigma$", color=C2, fontsize=9)
    ax[0].set(xlabel=r"$u$ (parámetro afín)", ylabel=r"desviación transversal $x$",
              title=r"Haz de geodésicas desde un punto, $\ddot{x}=-\sigma^2 x$")
    # expansión θ = x'/x para un haz paralelo-> tan
    uu = np.linspace(0.05, 0.98 * np.pi / s, 400)
    theta = -s / np.tan(s * uu) * 1.0
    # haz que parte de un punto: x ~ sin(s u), θ = x'/x = s cot(s u)
    th = s / np.tan(s * uu)
    ax[1].plot(uu, th, color=C3)
    ax[1].set(ylim=(-8, 8), xlabel=r"$u$", ylabel=r"expansión $\theta=\dot x/x$",
              title=r"$\theta\to-\infty$ en el punto conjugado")
    ax[1].axvline(np.pi / s, color=C2, ls="--", lw=1.0)
    fig.tight_layout()
    fig.savefig(FIGS / "enfoque_geodesicas.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
# 10. Contorno de integración (esquema)
# ---------------------------------------------------------------------------
def fig_contour():
    fig, ax = plt.subplots(figsize=(6.6, 4.4))
    R = 3.0
    w0 = 0.6
    eps = 0.22
    th = np.linspace(0, np.pi, 300)
    ax.plot(R * np.cos(th), R * np.sin(th), color=C1, lw=2)
    ax.plot([-R, w0 - eps], [0, 0], color=C1, lw=2)
    ax.plot([w0 + eps, R], [0, 0], color=C1, lw=2)
    t2 = np.linspace(np.pi, 0, 100)
    ax.plot(w0 + eps * np.cos(t2), eps * np.sin(t2), color=C2, lw=2)
    ax.annotate("", xy=(0.4, R * np.sin(1.3)), xytext=(0.9, R * np.sin(1.25)), arrowprops=dict(arrowstyle="<-", color=C1))
    ax.plot([w0], [0], "ko")
    ax.text(w0, -0.28, r"$\omega$", ha="center")
    ax.text(-2.6, 2.4, "semicírculo en $\\infty$\n$h\\to0$: aporta 0", color=C1, fontsize=9)
    ax.text(1.0, 0.33, "semicírculo\nchico $\\to i\\pi\\,h(\\omega)$", color=C2, fontsize=9)
    ax.fill_between([-R, R], -R, 0, color="0.9")
    ax.text(0.0, -1.6, "semiplano inferior:\npueden vivir polos y cortes", ha="center", color="0.35")
    ax.text(0.0, 1.0, "semiplano superior:\n$h$ analítica\n(causalidad)", ha="center", color=C3)
    ax.set(xlim=(-3.4, 3.4), ylim=(-2.6, 3.4), xlabel=r"$\mathrm{Re}\,\omega'$", ylabel=r"$\mathrm{Im}\,\omega'$", aspect="equal")
    ax.grid(False)
    fig.tight_layout()
    fig.savefig(FIGS / "contorno_kk.pdf")
    plt.close(fig)


# ---------------------------------------------------------------------------
def write_numbers():
    lines = ["% generado por scripts/vacio_curvo.py -- no editar a mano"]
    for k, v in sorted(NUM.items()):
        lines.append(rf"\newcommand{{\num{k}}}{{{v}}}")
    (OUT / "numeros.tex").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (OUT / "numeros.json").write_text(json.dumps(NUM, indent=1, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    print("1 lorentz"); fig_lorentz()
    print("2 frente"); fig_front()
    print("3 kk"); fig_kk_lorentz()
    print("4 anomala"); fig_anomalous()
    print("5 base"); check_tri_basis()
    print("5b ajuste"); fig_fit_detect()
    print("6 gravedad"); fig_gravity_rays()
    print("7 schwarzschild"); SCHW = schwarzschild_curvature()
    _, ricci_zero, Kret, (t_, r_, th_, ph_, M_) = SCHW
    put("ricciCero", "sí" if ricci_zero else "no")
    put("kretschmann", str(Kret))
    print("   Ricci=0:", ricci_zero, " Kretschmann:", Kret)
    print("8 cono DH"); print("   err rel:", verify_dh_cone())
    fig_dh_schwarz()
    print("9 enfoque"); fig_focusing()
    print("10 contorno"); fig_contour()
    write_numbers()
    print(json.dumps(NUM, indent=1, ensure_ascii=False))
