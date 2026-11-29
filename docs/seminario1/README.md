# Seminario I · Lightmatter

Presentación editable (HTML/CSS/JS, sin build) del Seminario I de tesis:
*Del reflejo a la función dieléctrica*. Golfredo Pérez Fernández · Tutor: Juan Martín · ULA, Mérida.

## Presentar

```bash
cd docs/seminario1
python3 -m http.server 4410      # y abrir http://127.0.0.1:4410/index.html
```

Teclas: `→`/espacio avanza (pasos y diapositivas), `←` retrocede, `O` lista de diapositivas,
`P` abre la vista de presentador (notas + siguiente diapositiva), `F` pantalla completa.
Parámetros de URL: `?print` (todo visible, para PDF), `?allsteps` (revisión), `?presenter`.

## Editar

- `index.html`: las 42 diapositivas. Cada `<section class="slide">` tiene su texto, sus ecuaciones
  (KaTeX, `$...$` y `$$...$$`) y un `<aside class="notes">` con el guion hablado.
  Los elementos con clase `step` aparecen de uno en uno.
- `assets/css/deck.css`: diseño (colores, tipografía, escenario 1920×1080).
- `assets/js/deck.js`: motor (navegación, pasos, presentador). `figs-*.js`: figuras animadas e
  interactivas (se registran con `LM.fig('nombre', fábrica)` y se usan con `data-fig="nombre"`).
- `data/r1.js` y `data/audit.json`: salida de Lightmatter sobre R1.DAT y auditoría independiente.
  Se regeneran con `python3 tools/audit_r1.py <volcado.tsv>`.

## Exportar a PDF

```bash
tools/export_pdf.sh seminario1.pdf
```

Necesita Chromium o Chrome (usa `CHROMIUM=/ruta` si no está en el PATH).

## Ensayar

`python3 tools/export_notes.py` genera `GUION.md` con el guion hablado de todas las diapositivas.
