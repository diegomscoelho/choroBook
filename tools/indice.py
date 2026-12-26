#!/usr/bin/env python3
"""Refaz musicas/index.json, a lista das músicas com partitura, a partir de cada musicas/<slug>/musica.json.

    python3 tools/indice.py
"""
import json, re, sys, unicodedata
from pathlib import Path

MUSICAS = Path(__file__).resolve().parent.parent / "musicas"
itens, vistas = [], {}


def chave(t):
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in t if not unicodedata.combining(c))).strip()


for p in sorted(MUSICAS.glob("*/musica.json")):
    d = json.loads(p.read_text(encoding="utf-8"))
    if falta := [k for k in ("titulo", "compositor", "genero", "fonte", "tom", "bpm") if k not in d]:
        sys.exit(f"{p}: falta {falta}")
    if not (p.parent / "transcricao.txt").exists():
        sys.exit(f"{p.parent}: falta transcricao.txt")
    for v in d.get("variacoes", []):
        if not v.get("nome") or not v.get("pautas") or set(v["pautas"]) - {"melodia", "baixo", "cifra"} or not (p.parent / "variacoes" / f"{v.get('id')}.txt").exists():
            sys.exit(f"{p}: variação incompleta ou sem arquivo: {v}")
    # uma entrada por música: outra versão da mesma obra entra como variação
    if vistas.setdefault((chave(d["titulo"]), chave(d["compositor"])), p.parent.name) != p.parent.name:
        sys.exit(f"{p.parent.name}: já existe música com este título e autor ({vistas[chave(d['titulo']), chave(d['compositor'])]}); junte como variação")
    itens.append({"slug": p.parent.name, **{k: v for k, v in d.items() if k not in ("notas", "fonte", "versao", "variacoes", "semBase")}})
(MUSICAS / "index.json").write_text(json.dumps(itens, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"musicas/index.json: {len(itens)} música(s)")
