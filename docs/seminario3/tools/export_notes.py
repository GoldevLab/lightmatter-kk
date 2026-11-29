#!/usr/bin/env python3
"""Extrae el guion hablado (<aside class="notes">) de cada diapositiva a GUION.md.
Uso: python3 tools/export_notes.py  →  docs/seminario3/GUION.md"""
import re, html, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "index.html").read_text(encoding="utf-8")
out = ["# Guion del Seminario III\n"]
for i, m in enumerate(re.finditer(r'<section class="slide[^"]*" data-title="([^"]*)">(.*?)</section>', src, re.S), 1):
    title, body = html.unescape(m.group(1)), m.group(2)
    notes = re.search(r'<aside class="notes">(.*?)</aside>', body, re.S)
    paras = re.findall(r"<p>(.*?)</p>", notes.group(1), re.S) if notes else []
    out.append(f"\n## {i}. {title}\n")
    for p in paras:
        out.append(html.unescape(re.sub(r"<[^>]+>", "", p)).strip() + "\n")
(root / "GUION.md").write_text("\n".join(out), encoding="utf-8")
print(f"GUION.md: {i} diapositivas")
