#!/usr/bin/env python3
"""Importa músicas de um .zip com pastas NN_<slug>/ (musica.txt e musica.json) para musicas/<slug>/.

    python3 tools/importar.py sources/arquivo.zip

Músicas que já existem em musicas/ (mesma pasta, ou mesmo título e autor) ficam como estão. As novas saem de musicas/catalogo.json;
depois rode tools/indice.py. O musica.txt do zip é "número | cifra | melodia | baixo", com a duração
antes das notas; aqui vira o formato explicado em js/gravura.js.
"""
import json, re, sys, zipfile
from pathlib import Path

MUSICAS = Path(__file__).resolve().parent.parent / "musicas"
NOTA = r"[A-G](?:##|bb|#|b)?\d"
TEXTOS = {"D.C. ao coda": "D.C._al_Coda", "D.S. ao coda": "D.S._al_Coda",
          "D.C. ao sinal ✽": "D.C.,_depois_✻", "D.S. ao sinal ✽": "D.S.,_depois_✻"}


def voz(txt, onde):
    """'e. G2 s D3 { e r E2 G2 }' -> ['G2e.', 'D3s', 're3', ...]"""
    out, dur, tri = [], None, False
    for tok in txt.split():
        if tok in "{}":
            tri = tok == "{"
        elif re.fullmatch(r"[whqest]\.{0,2}", tok):
            dur = tok
        elif (m := re.fullmatch(rf"(r|x|{NOTA}|<{NOTA}(?:,{NOTA})*>)(!?)(~?)", tok)) and dur:
            out.append(m[1].strip("<>").replace(",", "+") + dur + "3" * tri + m[2] + m[3])
        else:
            sys.exit(f"{onde}: não entendi {tok!r}")
    return out


def pauta(txt, onde):
    if txt == "/":
        return "/"
    ritmo = txt.startswith("X ")
    vozes = [voz(v, onde) for v in re.split(r";|//", txt[2:] if ritmo else txt)]
    if len(vozes) == 1 and all(n.startswith("r") and "!" not in n for n in vozes[0]):
        return "R"
    return " ; ".join(" ".join(v) for v in vozes)


def cifra(txt, tempos):
    """Sem @, os acordes dividem o compasso por igual."""
    if txt == "-":
        return "-"
    acordes = txt.split()
    if not any("@" in a for a in acordes):
        acordes = [f"{a}@{i * tempos / len(acordes):g}" for i, a in enumerate(acordes)]
    return " ".join(a.removesuffix("@0") if i == 0 else a.removesuffix("@1") if i == 1 and tempos == 2 else a
                    for i, a in enumerate(acordes))


def trechos(ns):
    """[1, 2, 3, 5] -> '1-3 5'"""
    out = []
    for n in ns:
        if out and n == out[-1][1] + 1:
            out[-1][1] = n
        else:
            out.append([n, n])
    return " ".join(f"{a}-{b}" if a != b else str(a) for a, b in out)


def armadura(txt):
    n, *tipo = txt.split()
    return 0 if n == "nenhum" else int(n) * (-1 if tipo[0].startswith("bem") else 1)


def converter(txt, dados):
    cab = {m[1]: m[2].strip() for m in re.finditer(r"^([^:\n|]+):(.*)$", txt.split("COMO LER")[0], re.M)}
    num, den = map(int, cab["Compasso"].split("/"))
    base = tempos = num * 4 // den
    marcas = {k: [] for k in ("abre", "fecha", "dupla", "casa1", "casa2", "segno", "paracoda", "paraestrela", "estrela", "coda")}
    arm, mudas, letras, textos, linhas = [], [], [], [], []
    casa = None      # 1ª ou 2ª vez em andamento
    espera = []      # marcas que valem para o próximo compasso
    n = None
    salto = {"coda": "ao coda" in txt, "sinal ✽": "ao sinal ✽" in txt}
    visto = set()
    for l in txt.split("COMO LER", 1)[1].splitlines():
        if m := re.fullmatch(r"\[(.*)\]", l.strip()):
            for x in map(str.strip, m[1].split(";")):
                if x == "fim da repetição":
                    marcas["fecha"].append(n)
                    casa = None
                elif x in TEXTOS:
                    textos.append(f"{n}={TEXTOS[x]}")
                    marcas["dupla"].append(n)
                    casa = None
                elif salto.get(x) and x not in visto:  # 1ª vez que aparece: de onde se pula
                    visto.add(x)
                    marcas["paracoda" if x == "coda" else "paraestrela"].append(n)
                    marcas["dupla"].append(n)
                else:
                    espera.append(x)
        elif m := re.match(r"(\d+) \| ([^|]*) \| ([^|]*) \| ([^|]*)$", l.rstrip()):
            ant, n = n, int(m[1])
            if ant is None:
                arm.append(f"{n}={armadura(cab['Armadura'])}")
            for x in espera:
                if x.startswith("PARTE ") or x.startswith("armadura"):
                    casa = None
                    if ant:
                        marcas["dupla"].append(ant)
                if x.startswith("PARTE "):
                    letras.append(f"{n}={x[6:]}")
                elif x.startswith("armadura: "):
                    arm.append(f"{n}={armadura(x[10:])}")
                elif x.startswith("compasso "):
                    a, b = map(int, x[9:].split("/"))
                    tempos = a * 4 // b
                    mudas.append(f"{n}={tempos}")
                elif x == "início da repetição":
                    marcas["abre"].append(n)
                    casa = None
                elif x == "segno":
                    marcas["segno"].append(n)
                elif x == "coda":
                    marcas["coda"].append(n)
                elif x == "sinal ✽":
                    marcas["estrela"].append(n)
                elif x in ("rall.", "accel.", "fade out"):
                    textos.append(f"{n}={x.replace(' ', '_')}")
                elif x not in ("1ª vez", "2ª vez"):
                    sys.exit(f"compasso {n}: marca desconhecida {x!r}")
            for x in espera:
                if x in ("1ª vez", "2ª vez"):
                    casa = "casa1" if x[0] == "1" else "casa2"
            espera = []
            if casa:
                marcas[casa].append(n)
            onde = f"compasso {n}"
            linhas.append(f"{n} | {pauta(m[3], onde)} | {pauta(m[4], onde)} | {cifra(m[2], tempos)}")
        elif re.match(r"\d", l):
            sys.exit(f"linha não entendida: {l}")
    marcas["dupla"] = [x for x in marcas["dupla"] if x not in marcas["fecha"]]
    if marcas["paraestrela"] == marcas["paracoda"]:
        marcas["paraestrela"] = []  # é o normal, não precisa dizer

    # a ordem vem dos compassos tocados e das seções do json
    secoes = []
    for i, (t, nome) in enumerate(dados["sec"]):
        fim = dados["sec"][i + 1][0] if i + 1 < len(dados["sec"]) else float("inf")
        secoes.append([nome, [b for b, u in zip(dados["bars"], dados["bt"]) if t <= u < fim]])
    for a, b in zip(secoes, secoes[1:]):  # coda repetida: a 1ª passagem também é coda
        if b[0] == "Coda" and b[1][0] in a[1]:
            i = a[1].index(b[1][0])
            a[1], b[1] = a[1][:i], a[1][i:] + b[1]
    ordem = [f"{nome} {trechos(ns)}" for nome, ns in secoes]
    campos = [("compasso", " ".join([str(base)] + mudas) if base != 2 or mudas else ""), ("armadura", " ".join(arm))]
    campos += [(k, " ".join(map(str, sorted(set(marcas[k]))))) for k in ("abre", "fecha", "dupla")]
    campos += [(k, trechos(marcas[k])) for k in ("casa1", "casa2")]
    campos.append(("letras", " ".join(letras)))
    campos += [(k, " ".join(map(str, marcas[k]))) for k in ("segno", "paracoda", "paraestrela", "estrela", "coda")]
    campos += [("textos", " ".join(textos)), ("ordem", " | ".join(ordem))]
    cabecalho = "\n".join(f"{k}: {v}" for k, v in campos if v)
    return f"# Transcrição: o formato está explicado em js/gravura.js\n{cabecalho}\n\n" + "\n".join(linhas) + "\n"


def main(arquivo, destino=MUSICAS):
    catalogo = MUSICAS / "catalogo.json"
    livro = json.loads(catalogo.read_text(encoding="utf-8"))
    novas = []
    with zipfile.ZipFile(arquivo) as z:
        for nome in sorted(z.namelist()):
            if not (m := re.fullmatch(r"(?:\d+_)?([a-z0-9-]+)/musica\.txt", nome)):
                continue
            pasta = destino / m[1]
            if pasta.exists():
                print(f"{m[1]}: já existe, fica como está")
                continue
            dados = json.loads(z.read(nome[:-3] + "json"))
            titulo = re.sub(r" \((dueto|\d+ª versão)\)$", "", dados["titulo"])
            if igual := next((x for x in destino.glob("*/musica.json") if (j := json.loads(x.read_text(encoding="utf-8")))["titulo"].lower() == titulo.lower() and j["compositor"] == dados["compositor"]), None):
                print(f"{m[1]}: {titulo} já existe em {igual.parent.name}; junte à mão, como variação")
                continue
            texto = converter(z.read(nome).decode("utf-8"), dados)
            meta = {k: dados[k] for k in ("titulo", "compositor", "genero", "fonte", "tom", "bpm")}
            if leitura := [x for x in dados.get("notas", []) if x.startswith("**Leitura:**")]:
                meta["notas"] = leitura
            pasta.mkdir(parents=True)
            (pasta / "musica.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            (pasta / "transcricao.txt").write_text(texto, encoding="utf-8")
            novas.append(meta["titulo"])
            print(f"{m[1]}: importada")
    if destino == MUSICAS and novas:
        resto = [x for x in livro if x["titulo"] not in novas]
        faltou = set(novas) - {x["titulo"] for x in livro}
        catalogo.write_text("[\n" + ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in resto) + "\n]\n", encoding="utf-8")
        if faltou:
            print("não estavam no catálogo:", ", ".join(sorted(faltou)))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
