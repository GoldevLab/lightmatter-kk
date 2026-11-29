# Seminario III · Lightmatter

Presentación editable (HTML/CSS/JS, sin build) de la defensa final:
*¿Cuánto puede creerse el resultado? Validación, comparación con Kuzmenko y defensa final*.
Golfredo Pérez Fernández · Tutor: Juan Martín · ULA, Mérida.

## Presentar

```bash
cd docs/seminario3
python3 -m http.server 4412      # y abrir http://127.0.0.1:4412/index.html
```

Teclas: `→`/espacio avanza, `←` retrocede, `O` lista, `P` vista de presentador, `F` pantalla completa.
URL: `?print`, `?allsteps`, `?presenter`.

## Contenido

33 diapositivas: qué significa validar, pruebas A–F (con ε∞, suavidad y recuperación), el caso R1.DAT,
la prueba G frente a Kuzmenko (R1.DAT/Model3 y SrTiO₃/Speqqle), el análisis de la diferencia de alturas
(ajuste de R, barrido de ε∞, recuperación, ruido), lo que se demuestra, lo que no, trabajo futuro y reproducción.

## Datos y figuras

`data/kuz.js` lo genera `tools/make_kuz_data.py` (usa `scripts/compare_kuzmenko.py` y
`docs/thesis/andes/{comparison,prueba_e}.json`; necesita `cargo build --release --example spectrum_bench`).
Las figuras propias están en `assets/js/figs-s3.js`.

## Exportar

`tools/export_pdf.sh seminario3.pdf` (Chromium) · `python3 tools/export_notes.py` genera `GUION.md`.
