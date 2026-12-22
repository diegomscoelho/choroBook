#!/usr/bin/env python3
"""Grava uma música a partir de uma transcrição em texto.

    python3 tools/gravar.py slug        lê musicas/<slug>/transcricao.txt e gera o resto da pasta

Notas: nome + oitava + duração, na altura que soa (E3s, C#5e, A4e.):
s = semicolcheia, e = colcheia, q = semínima, "." = pontuada, g = apojatura, r = pausa.
Só compasso 2/4. Os acidentes são calculados pela armadura (nº de sustenidos).
Com dois acordes no compasso, cada um vale um tempo.
O baixo é escrito em clave de sol com 8 embaixo (uma oitava acima do que soa).
"""
import json, re, sys
from pathlib import Path
from importar import RAIZ, MUSICAS, gravar as salvar, indice

GL = json.loads((RAIZ / "tools/glifos.json").read_text(encoding="utf-8"))
SP0 = 4.23                      # espaço da pauta em que os glifos foram desenhados
DUR = {"s": .25, "e": .5, "q": 1}
IDX = {c: i for i, c in enumerate("CDEFGAB")}
SEMI = dict(zip("CDEFGAB", (0, 2, 4, 5, 7, 9, 11)))
ALT = {"": 0, "#": 1, "b": -1}
ACORDES = {  # abertura das três vozes de cima
    "Am": (57, 60, 64), "E7": (62, 64, 68), "Dm": (57, 62, 65), "B7": (57, 59, 63), "A": (57, 61, 64),
    "F#7": (58, 64, 66), "Bm": (59, 62, 66), "D": (57, 62, 66), "D#°": (57, 60, 66), "Eb°": (57, 60, 66),
    "C": (55, 60, 64), "G7": (59, 65, 67), "F": (57, 60, 65), "F#°": (57, 63, 66), "A7": (57, 61, 67),
    "D7": (60, 62, 66), "Gm": (58, 62, 67), "Dm7": (60, 62, 65), "C7": (58, 60, 64), "Em": (59, 64, 67),
    "Bm7": (57, 59, 62), "Em7": (62, 64, 67), "Gm7": (58, 65, 67), "Bb7": (58, 62, 68), "Bb": (58, 62, 65),
}


def caixa(nome):
    n = [float(v) for v in re.findall(r"-?[\d.]+", GL[nome])]
    return min(n[::2]) / SP0, max(n[::2]) / SP0


LARG = {k: caixa(k) for k in GL}
CAB = LARG["cabeca"][1]


def notas(txt):
    out, t = [], 0.0
    for tok in txt.split():
        m = re.fullmatch(r"(r|([A-G])([#b]?)(\d))([seqg])(\.?)", tok)
        if not m:
            sys.exit(f"nota inválida: {tok}")
        n = {"t": t, "graca": m[5] == "g", "f": m[5], "p": bool(m[6])}
        n["d"] = 0 if n["graca"] else DUR[m[5]] * (1.5 if m[6] else 1)
        if m[1] != "r":
            n |= {"nome": m[2], "alt": m[3], "oit": int(m[4]), "midi": 12 * (int(m[4]) + 1) + SEMI[m[2]] + ALT[m[3]]}
        t += n["d"]
        out.append(n)
    if out and abs(t - 2) > 1e-6:
        sys.exit(f"compasso com {t} tempos: {txt}")
    return out


def ler(slug):
    cab, notas_txt, comp = {}, [], {}
    for l in (MUSICAS / slug / "transcricao.txt").read_text(encoding="utf-8").splitlines():
        if not l.strip() or l.startswith("#"):
            continue
        if re.match(r"\d+\s*\|", l):
            p = [x.strip() for x in l.split("|")] + [""]
            baixo = p[2] if p[2] in ("/", "x", "-") else notas(p[2])
            ac = p[3].split()
            if len(ac) > 2:
                sys.exit(f"mais de dois acordes: {l}")
            comp[int(p[0])] = {"m": notas(p[1]), "b": baixo, "c": [(float(i), a) for i, a in enumerate(ac)]}
        else:
            k, v = l.split(":", 1)
            notas_txt.append(v.strip()) if k == "nota" else cab.__setitem__(k, v.strip())
    if list(comp) != list(range(1, len(comp) + 1)):
        sys.exit("a numeração dos compassos tem falhas")
    return cab, notas_txt, comp


# ---------------------------------------------------------------- partitura
class Desenho:
    def __init__(s, cab, comp, largura, sp, quebras):
        s.cab, s.comp, s.W, s.sp, s.o, s.pos = cab, comp, largura / sp, sp, [], {}
        s.set = lambda k: {int(x) for x in cab.get(k, "").split()}
        s.mapa = lambda k: dict((int(a), b) for a, b in (x.split("=") for x in cab.get(k, "").split()))
        fim = quebras[1:] + [len(comp) + 1]
        s.y = 1.0
        for a, b in zip(quebras, fim):
            s.sistema(list(range(a, b)))
        s.H = s.y + 1

    def g(s, nome, x, y, e=1):
        s.o.append(f'<path transform="translate({x*s.sp:.2f},{y*s.sp:.2f}) scale({e*s.sp/SP0:.4f})" d="{GL[nome]}"/>')

    def ret(s, x, y, w, h):
        s.o.append(f'<path d="M{x*s.sp:.2f} {y*s.sp:.2f}h{w*s.sp:.2f}v{h*s.sp:.2f}h{-w*s.sp:.2f}z"/>')

    def pol(s, pts):
        s.o.append('<path d="M' + "L".join(f"{x*s.sp:.2f} {y*s.sp:.2f}" for x, y in pts) + 'z"/>')

    def curva(s, d, w=.12):
        nums = re.sub(r"-?[\d.]+", lambda m: f"{float(m[0])*s.sp:.2f}", d)
        s.o.append(f'<path fill="none" stroke="#000" stroke-linecap="round" stroke-width="{w*s.sp:.2f}" d="{nums}"/>')

    def texto(s, t, x, y, anc="end"):
        s.o.append(f'<text x="{x*s.sp:.2f}" y="{y*s.sp:.2f}" text-anchor="{anc}" font-family="serif" font-style="italic" font-size="{2.1*s.sp:.2f}">{t}</text>')

    def armadura(s, n):
        return int([v for k, v in sorted(s.mapa("armadura").items()) if k <= n][-1])

    def colunas(s, n):
        """posições rítmicas do compasso, com a largura natural de cada uma"""
        c = s.comp[n]
        vozes = [c["m"]] + ([c["b"]] if isinstance(c["b"], list) else [])
        ts = sorted({x["t"] for v in vozes for x in v} | {t for t, _ in c["c"]} | ({0., .75, 1.} if c["b"] == "x" else set()) | ({0., 1.} if c["b"] in ("/", "-") else set()))
        cols = []
        for t, prox in zip(ts, ts[1:] + [2.0]):
            ac = any(x.get("mostra") for v in vozes for x in v if x["t"] == t and not x["graca"])
            gr = [x for v in vozes for x in v if x["t"] == t and x["graca"]]
            antes = (1.25 if ac else .1) + (1.7 + (1. if any(x.get("mostra") for x in gr) else 0) if gr else 0)
            cols.append([t, antes, 1.3 + 1.0 * ((prox - t) / .25) ** .55])
        return cols

    def acidentes(s, n):
        arm = "FCGDAEB"[:s.armadura(n)]
        for v in (s.comp[n]["m"], s.comp[n]["b"]):
            if isinstance(v, list):
                est = {}
                for x in v:
                    if "nome" in x:
                        k = (x["nome"], x["oit"])
                        x["mostra"] = x["alt"] != est.get(k, "#" if x["nome"] in arm else "")
                        est[k] = x["alt"]

    def sistema(s, ns):
        L, R = 1.8, s.W - .6
        for n in ns:
            s.acidentes(n)
        marcas = any(n in s.set(k) for n in ns for k in ("casa1", "casa2", "segno", "paracoda", "estrela", "coda")) or any(n in s.mapa(k) for n in ns for k in ("letras", "textos"))
        T = s.y + (6.3 if marcas else 3.6)     # linha de cima da melodia
        B = T + 4 + 7.2                        # linha de cima do baixo
        for y0 in (T, B):
            for i in range(5):
                s.ret(L, y0 + i - .055, R - L, .11)
        s.ret(L - .7, T - .3, .45, B + 4.6 - T)
        s.g("ponta_cima", L - .7, T - .3); s.g("ponta_baixo", L - .7, B + 4.3)
        s.ret(L - .08, T, .16, B + 4 - T)
        if ns[0] > 1:
            x = L - .2
            for d in str(ns[0]):
                nome = "n" + d
                if nome in GL: s.g(nome, x, T - 1.9)
                else: s.texto(d, x, T - 1.9, "start")
                x += 1.15
        x = L + .8
        for y0 in (T, B): s.g("clave", x, y0 + 3)
        s.g("oito", x + 1, B + 7.2)
        x += 3.3
        k, ant = s.armadura(ns[0]), s.armadura(ns[0] - 1) if ns[0] > 1 else s.armadura(1)
        for i in range(k or ant):
            for y0 in (T, B): s.g("#" if k else "n", x, y0 + (0, 1.5, -.5, 1, 2.5, .5, 2)[i])
            x += 1.05
        if k or ant: x += .5
        if ns[0] == 1:
            for y0 in (T, B): s.g("t2", x, y0 + 2); s.g("t4", x, y0 + 4)
            x += 2.6
        # justificação: as folgas esticam até a margem
        cols = {n: s.colunas(n) for n in ns}
        ini = {n: 2.3 if n in s.set("abre") else .9 for n in ns}
        fim = {n: 1.7 if n in s.set("fecha") else .5 for n in ns}
        fixo = sum(ini[n] + fim[n] + sum(c[1] for c in cols[n]) for n in ns)
        elast = sum(c[2] for n in ns for c in cols[n])
        f = (R - x - fixo) / elast
        if f < .72: print(f"  aviso: linha do compasso {ns[0]} apertada ({f:.2f})")
        for n in ns:
            x0, xs = x, {}
            x += ini[n]
            for t, antes, w in cols[n]:
                x += antes; xs[t] = x; x += w * f
            x += fim[n]
            if n == ns[-1]: x = R
            s.compasso(n, x0, x, xs, T, B, n == ns[0])
        s.y = B + 4 + 3.6

    def compasso(s, n, x0, x1, xs, T, B, primeiro):
        c, alto = s.comp[n], B + 4 - T
        if n in s.set("abre"):
            a = x0 + (.1 if primeiro else 0)
            s.ret(a, T, .5, alto); s.ret(a + .8, T, .16, alto)
            for y0 in (T, B): s.g("ponto", a + 1.25, y0 + 1.5); s.g("ponto", a + 1.25, y0 + 2.5)
        if n in s.set("fecha"):
            s.ret(x1 - .5, T, .5, alto); s.ret(x1 - .96, T, .16, alto)
            for y0 in (T, B): s.g("ponto", x1 - 1.65, y0 + 1.5); s.g("ponto", x1 - 1.65, y0 + 2.5)
        elif n == len(s.comp):
            s.ret(x1 - .5, T, .5, alto); s.ret(x1 - .96, T, .16, alto)
        else:
            s.ret(x1 - .16, T, .16, alto)
            if n in s.set("dupla"): s.ret(x1 - .6, T, .16, alto)
        ym = T - 3.1
        for k, d in (("casa1", "v1"), ("casa2", "v2")):
            if n in s.set(k):
                s.ret(x0 + .15, ym - 2, x1 - x0 - .5, .12); s.ret(x0 + .15, ym - 2, .12, 1.7)
                s.g(d, x0 + .7, ym - .2); s.g("v.", x0 + 1.9, ym - .2)
        mx = x0 + .2
        if n in s.set("segno"):
            a, b = mx + 1, ym - 1
            s.curva(f"M{a+.7} {b-.75}C{a+.3} {b-1.4} {a-.9} {b-1.2} {a-.65} {b-.45}C{a-.4} {b+.1} {a+.5} {b-.1} {a+.65} {b+.5}C{a+.8} {b+1.2} {a-.4} {b+1.4} {a-.7} {b+.75}", .3)
            s.curva(f"M{a+.9} {b-1.2}L{a-.9} {b+1.2}", .14)
            s.g("ponto", a - 1.15, b + .1); s.g("ponto", a + .75, b - .1)
            mx += 2.9
        if n in s.mapa("letras"):
            l = "s" + s.mapa("letras")[n]; w = LARG[l][1]
            s.g(l, mx + .4, ym)
            a, b, e, h = mx, ym - 2.4, w + .8, 2.8
            s.curva(f"M{a} {b}L{a+e} {b}L{a+e} {b+h}L{a} {b+h}L{a} {b}")
        if n in s.set("coda"): s.g("coda", mx + 1.4, ym - .9)
        if n in s.set("estrela"): s.g("estrela", mx, ym)
        if n in s.set("paracoda"):
            s.g("coda", x1 - 4.6, ym - .9); s.g("estrela", x1 - 2.4, ym)
        if n in s.mapa("textos"):
            s.texto(s.mapa("textos")[n].replace("_", " "), x1 - .4, B + 7.4)
        s.voz(c["m"], xs, T, ("m", n), 0)
        if isinstance(c["b"], list): s.voz(c["b"], xs, B, ("b", n), 1)
        elif c["b"] == "x":
            xx = [xs[0.], xs[.75]]
            for i, a in enumerate(xx):
                s.g("x", a, B + 2); s.ret(a, B + 2.1, .13, 3.2)
            s.g("ponto", xx[0] + 1.7, B + 1.5)
            s.ret(xx[0], B + 5.0, xx[1] - xx[0] + .13, .5); s.ret(xx[1] - 1, B + 4.25, 1.13, .5)
            s.g("p4", xs[1.], B + 2)
        else:
            for t in (0., 1.): s.g("barra", xs[t], B + 2)
        for t, a in c["c"]:
            s.pos["c", n, t] = s.cifra(a, xs[t], T + 4 + 5.3)

    def cifra(s, a, x, y):
        x0 = x
        for ch in a:
            nome = "c" + ch
            dy = {"°": -.75, "#": -.75, "b": -.45}.get(ch, 0)
            s.g(nome, x - LARG[nome][0], y + dy)
            x += LARG[nome][1] - LARG[nome][0] + .22
        w = x - .22 - x0
        return (x0 + w / 2, y - .85, w)

    def voz(s, v, xs, Y, chave, oit):
        def yn(x): return Y + 4 - (7 * (x["oit"] + oit) + IDX[x["nome"]] - 30) / 2
        for i, x in enumerate(v):
            X = xs[x["t"]]
            if "nome" not in x:
                s.g({"s": "p16", "e": "p8", "q": "p4"}[x["f"]], X, Y + 2)
                if x["p"]: s.g("ponto", X + 1.5, Y + 1.5)
                continue
            y = yn(x)
            prox = next((z for z in v if z["t"] == x["t"] and not z["graca"]), None)
            if x["graca"]:
                X -= 1.75 + (1.2 if prox.get("mostra") else 0)
                s.g("cabeca", X, y, .62)
                s.ret(X + CAB * .62 - .1, y - 2.2, .1, 2.1); s.g("bandeira_cima", X + CAB * .62 - .1, y - 2.2, .62)
                if x["mostra"]: s.g({"#": "#", "b": "b", "": "n"}[x["alt"]], X - .85, y, .65)
                s.curva(f"M{X+.3} {y+.7}C{X+.8} {y+1.2} {X+1.5} {y+1.2} {X+2} {y+.9}", .1)
            else:
                s.g("cabeca", X, y)
                if x["mostra"]: s.g({"#": "#", "b": "b", "": "n"}[x["alt"]], X - 1.2, y)
                if x["p"]: s.g("ponto", X + CAB + .4, y - (0 if (y - Y) % 1 else .5))
                l = Y + 5
                while l <= y + .01: s.ret(X - .35, l - .06, CAB + .7, .12); l += 1
                l = Y - 1
                while l >= y - .01: s.ret(X - .35, l - .06, CAB + .7, .12); l -= 1
            x["X"], x["Y"] = X, y
            s.pos[(*chave, i)] = (X + CAB / 2, y, CAB)
        # hastes: um grupo por tempo; quatro colcheias seguidas ficam juntas
        reais = [x for x in v if not x["graca"]]
        so8 = all("nome" in x and x["f"] == "e" and not x["p"] for x in reais)
        grupos = {}
        for x in reais:
            if "nome" in x: grupos.setdefault((0 if so8 else int(x["t"])) if x["f"] != "q" else ("q", x["t"]), []).append(x)
        for gr in grupos.values():
            ys = [x["Y"] for x in gr]
            meio = Y + 2
            cima = max(ys) - meio > meio - min(ys)
            sg = -1 if cima else 1
            hx = [x["X"] + (CAB - .13 if cima else 0) for x in gr]
            if len(gr) == 1:
                x = gr[0]
                ponta = x["Y"] + sg * 3.4
                ponta = min(ponta, meio) if cima else max(ponta, meio)
                s.ret(hx[0], min(ponta, x["Y"]), .13, abs(ponta - x["Y"]))
                fl = "bandeira_cima" if cima else "bandeira_baixo"
                if x["f"] != "q": s.g(fl, hx[0], ponta)
                if x["f"] == "s": s.g(fl, hx[0], ponta - sg * .85)
                continue
            d = max(-1., min(1., (ys[-1] - ys[0]) * .45))
            inc = d / (hx[-1] - hx[0])
            base = [y + sg * 3.1 - inc * (h - hx[0]) for y, h in zip(ys, hx)]
            y0 = min(base) if cima else max(base)
            linha = lambda h: y0 + inc * (h - hx[0])
            def viga(a, b, k):
                q = -sg * .78 * k
                e = -sg * .48
                s.pol([(a, linha(a) + q), (b, linha(b) + q), (b, linha(b) + q + e), (a, linha(a) + q + e)])
            for x, h in zip(gr, hx):
                p = linha(h); s.ret(h, min(p, x["Y"]), .13, abs(p - x["Y"]))
            viga(hx[0], hx[-1] + .13, 0)
            i = 0
            while i < len(gr):
                if gr[i]["f"] == "s":
                    j = i
                    while j + 1 < len(gr) and gr[j + 1]["f"] == "s": j += 1
                    if j > i: viga(hx[i], hx[j] + .13, 1)
                    elif i == 0: viga(hx[i], hx[i] + 1.1, 1)
                    else: viga(hx[i] - 1, hx[i] + .13, 1)
                    i = j
                i += 1

    def svg(s):
        w, h = s.W * s.sp, s.H * s.sp
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.2f}" height="{h:.2f}" viewBox="0 0 {w:.2f} {h:.2f}">\n' + "\n".join(s.o) + "\n</svg>\n"


# ---------------------------------------------------------------- som e dados
def baixo_de(a):
    m = re.search(r"/([A-G])([#b]?)$", a) or re.match(r"([A-G])([#b]?)", a)
    r = 36 + SEMI[m[1]] + ALT[m[2]]
    return r + 12 if r < 40 else r


def vel(t):
    return .8 if t == 0 else .74 if t == 1 else .66


def midi(faixas, bpm):
    def vlq(n):
        b = [n & 127]
        while n := n >> 7: b.insert(0, n & 127 | 128)
        return bytes(b)
    def bloco(ev):
        d, ant = b"", 0
        for t, _, e in sorted(ev): d += vlq(t - ant) + e; ant = t
        d += b"\0\xff\x2f\0"
        return b"MTrk" + len(d).to_bytes(4, "big") + d
    out = [bloco([(0, 0, b"\xff\x51\x03" + round(6e7 / bpm).to_bytes(3, "big")), (0, 0, b"\xff\x58\x04\x02\x02\x18\x08")])]
    for ch, (nome, prog, ns) in enumerate(faixas):
        ev = [(0, 0, b"\xff\x03" + bytes([len(nome)]) + nome.encode()), (0, 0, bytes([0xc0 | ch, prog]))]
        for t, d, m, v, *_ in ns:
            ev += [(round(t * 480), 2, bytes([0x90 | ch, m, round(v * 120)])), (max(round(t * 480) + 1, round((t + d) * 480) - 8), 1, bytes([0x80 | ch, m, 0]))]
        out.append(bloco(ev))
    return b"MThd\0\0\0\6\0\1" + len(out).to_bytes(2, "big") + b"\1\xe0" + b"".join(out)


def main(slug):
    cab, txt, comp = ler(slug)
    linhas = [int(x) for x in cab["linhas"].split()]   # primeiro compasso de cada linha
    for a, b in zip(linhas, linhas[1:] + [len(comp) + 1]):
        if b - a < 4: print(f"  aviso: a linha do compasso {a} tem só {b - a} compasso(s); o mínimo é 4")
    A = Desenho(cab, comp, 538.58, 4.23, linhas)
    E = Desenho(cab, comp, 306.14, 3.4, linhas)
    chaves = [k for o in "mbc" for k in A.pos if k[0] == o]
    num = {k: i for i, k in enumerate(chaves)}
    pos = [[round(v, 4) for D in (A, E) for v in (D.pos[k][0] / D.W, D.pos[k][1] / D.H, D.pos[k][2] / D.W)] for k in chaves]
    for i, k in enumerate(chaves):         # nas notas, o player espera meia largura
        if k[0] != "c": pos[i][2], pos[i][5] = .0102, .0164
    D = {k: [] for k in "m b c hm hb ch bars bt sec".split()}
    acorde, T = None, 0.0
    for parte in cab["ordem"].split("|"):
        nome, *trechos = parte.split()
        D["sec"].append([T, nome])
        for tr in trechos:
            a, _, b = tr.partition("-")
            for n in range(int(a), int(b or a) + 1):
                c = comp[n]
                D["bars"].append(n); D["bt"].append(T)
                for voz in "mb":
                    if not isinstance(c[voz], list): continue
                    for i, x in enumerate(c[voz]):
                        if "nome" not in x: continue
                        k = num[voz, n, i]
                        if x["graca"]: D[voz].append([round(T + x["t"] - .1, 4), .1, x["midi"], .5, k])
                        else:
                            D[voz].append([T + x["t"], x["d"], x["midi"], vel(x["t"]), k]); D["h" + voz].append([T + x["t"], k])
                for t, a_ in c["c"]: D["ch"].append([T + t, a_, num["c", n, t]])
                ac = dict(c["c"])
                for tempo in (0., 1.):
                    acorde = ac.get(tempo, acorde)
                    if not acorde: continue
                    voz3 = ACORDES[acorde.split("/")[0]]
                    r = baixo_de(acorde)
                    if tempo == 1. and 1. not in ac: r = r + 7 if r + 7 <= 47 else r - 5
                    if c["b"] == "x": golpes, b = ([(0, .5), (.75, .25)] if tempo == 0 else []), .5
                    elif n == len(comp): golpes, b = [(0, .5)], .5
                    else: golpes, b = [(0, .25), (.25, .25), (.75, .25)], .875
                    if golpes and c["b"] in ("/", "x"): D["c"].append([T + tempo, b, r, .6, 0])
                    for g, d in golpes:
                        D["c"] += [[T + tempo + g, d, m, .46 if g == 0 else .38, i] for i, m in enumerate(voz3)]
                T += 2
    for v in "mbc": D[v].sort(key=lambda x: x[0])
    saida = {"titulo": cab["titulo"], "compositor": cab["compositor"], "genero": cab["genero"], "fonte": cab["fonte"], "notas": txt,
             **D, "off": 0, "pos": pos, "pbar": [k[1] - 1 for k in chaves], "len": T,
             "rw": round(A.W / A.H, 5), "rn": round(E.W / E.H, 5), "bpm": int(cab["bpm"])}
    dest = MUSICAS / slug
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "larga.svg").write_text(A.svg(), encoding="utf-8")
    (dest / "estreita.svg").write_text(E.svg(), encoding="utf-8")
    (dest / "musica.mid").write_bytes(midi([("Melodia", 71, D["m"]), ("Violao 7 cordas", 24, D["b"]), ("Cifra", 24, D["c"])], saida["bpm"]))
    salvar(dest / "musica.json", saida, separators=(",", ":"))
    print(f"musicas/{slug}/: {len(comp)} compassos escritos, {len(D['bars'])} tocados")
    indice()


if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
