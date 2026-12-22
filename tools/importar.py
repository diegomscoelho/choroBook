#!/usr/bin/env python3
"""Importa uma música a partir dos arquivos de um artefato do player.

    python3 tools/importar.py PASTA_DO_ARTEFATO slug-da-musica

A pasta precisa ter index.html, w.svg (partitura larga) e n.svg (estreita).
Cria musicas/<slug>/ e refaz musicas/index.json.
Só para refazer o índice: python3 tools/importar.py --indice
"""
import base64, html, json, re, shutil, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MUSICAS, SONS = RAIZ / "musicas", RAIZ / "sons"
CAMPOS = "m b c hm hb ch bars bt off pos pbar sec len rw rn bpm".split()
META = ("titulo", "compositor", "genero", "fonte", "bpm")
GERAIS = ("Repetir trecho", "Pré-tempo", "Som")  # já explicados em index.html


def gravar(p, dados, **kw):
    p.write_text(json.dumps(dados, ensure_ascii=False, **kw) + "\n", encoding="utf-8")


def texto(s):
    s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def achar(padrao, s, oque):
    m = re.search(padrao, s, re.S)
    if not m:
        sys.exit(f"Não achei {oque} no index.html: o formato deste artefato é diferente.")
    return m.group(1)


def indice():
    itens = []
    for p in sorted(MUSICAS.glob("*/musica.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        itens.append({"slug": p.parent.name, **{k: d[k] for k in META}})
    gravar(MUSICAS / "index.json", itens, indent=2)
    print(f"musicas/index.json: {len(itens)} música(s)")


def instrumentos(pag, pasta):
    novos = json.loads(achar(r"const INST=(\{.*?\});", pag, "a tabela de instrumentos"))
    arq = SONS / "instrumentos.json"
    atuais = json.loads(arq.read_text()) if arq.exists() else {}
    for nome, tabela in novos.items():
        origem, destino = pasta / f"{nome}.mp3", SONS / f"{nome}.mp3"
        if nome not in atuais:
            shutil.copyfile(origem, destino)
            atuais[nome] = tabela
            print(f"instrumento novo: {nome} (confira a lista de instrumentos em musica.html e o ganho MG em js/player.js)")
        elif tabela != atuais[nome] or (origem.exists() and origem.read_bytes() != destino.read_bytes()):
            print(f"AVISO: {nome} difere do que está em sons/; mantive o atual")
    gravar(arq, atuais, separators=(",", ":"))


def importar(pasta, slug):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
        sys.exit("O slug só pode ter letras minúsculas sem acento, números e hífens.")
    pag = (pasta / "index.html").read_text(encoding="utf-8")
    d = json.loads(achar(r'id="data">(.*?)</script>', pag, "os dados da música"))
    if falta := [k for k in CAMPOS if k not in d]:
        sys.exit(f"Faltam campos nos dados: {falta}")
    partes = texto(achar(r"</h1><p>(.*?)</p>", pag, "a linha do compositor")).split(" · ", 2)
    partes += [""] * (3 - len(partes))
    notas = []
    for p in re.findall(r"<p>(<b>.*?)</p>", achar(r"<section>(.*?)</section>", pag, "as notas"), re.S):
        t = texto(p)
        if not t.startswith(tuple(f"**{g}:" for g in GERAIS)):
            notas.append(t.split(" No teclado,")[0])
    saida = {
        "titulo": texto(achar(r"<h1>(.*?)</h1>", pag, "o título")),
        "compositor": partes[0], "genero": partes[1], "fonte": partes[2],
        "notas": notas, **{k: d[k] for k in CAMPOS},
    }
    if "tempos" in d:  # tempos por compasso; sem o campo, o player usa 2
        saida["tempos"] = d["tempos"]
    destino = MUSICAS / slug
    destino.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(pasta / "w.svg", destino / "larga.svg")
    shutil.copyfile(pasta / "n.svg", destino / "estreita.svg")
    (destino / "musica.mid").write_bytes(base64.b64decode(d["midi"]))
    gravar(destino / "musica.json", saida, separators=(",", ":"))
    instrumentos(pag, pasta)
    print(f"musicas/{slug}/ pronto: {saida['titulo']}")


if __name__ == "__main__":
    if sys.argv[1:] != ["--indice"]:
        if len(sys.argv) != 3:
            sys.exit(__doc__)
        importar(Path(sys.argv[1]), sys.argv[2])
    indice()
