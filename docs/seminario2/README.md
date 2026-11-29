# Seminario II · Lightmatter

Presentación editable (HTML/CSS/JS, sin build) del Seminario II de tesis:
*Del espectro al par (ε₁, ε₂): análisis variacional Kramers–Kronig, Levenberg–Marquardt y la implementación en Rust*.
Golfredo Pérez Fernández · Tutor: Juan Martín · ULA, Mérida.

## Presentar

```bash
cd docs/seminario2
python3 -m http.server 4411      # y abrir http://127.0.0.1:4411/index.html
```

Teclas: `→`/espacio avanza (pasos y diapositivas), `←` retrocede, `O` lista, `P` vista de presentador,
`F` pantalla completa. URL: `?print`, `?allsteps`, `?presenter`.

## Contenido

38 diapositivas: base triangular y núcleo de Kramers–Kronig (con figuras interactivas), medida
`Q(ε₁, ε₂)`, funcional Φ, mallas y colas, Levenberg–Marquardt (demo en vivo con la matemática
reimplementada en `assets/js/s2-math.js`), parada e incertidumbre, arquitectura Rust, `run_fit` paso a paso,
del papel al código, pruebas y límites.

## Editar y exportar

- `index.html`: diapositivas y guion (`<aside class="notes">`).
- `assets/js/figs-s2.js`: figuras propias de este seminario; `figs-core.js` y `figs-kk.js` son comunes.
- `tools/export_pdf.sh seminario2.pdf` (Chromium) · `python3 tools/export_notes.py` genera `GUION.md`.
