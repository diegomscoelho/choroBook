#!/usr/bin/env python3
"""Prepara o que o PDF usa: fontes/*.ttf (EB Garamond só com as letras do português e vizinhas), fontes/fontes.json (larguras e medidas)
e as letras da cifra do PDF (Patrick Hand, chaves k* de js/glifos.json). Só precisa rodar se trocar de fonte.
Uso: python3 tools/fontes.py PASTA   (PASTA com EBGaramond_700Bold.ttf, EBGaramond_400Regular.ttf, EBGaramond_400Regular_Italic.ttf e PatrickHand_400Regular.ttf; precisa de fonttools)
Licença das duas: SIL Open Font License 1.1, ver fontes/OFL.txt."""
import json, sys
from pathlib import Path
from fontTools import subset
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

RAIZ, PASTA = Path(__file__).resolve().parent.parent, Path(sys.argv[1])
acha = lambda nome: next(PASTA.rglob(nome))
CODIGOS = range(32, 256)
letra = lambda c: bytes([c]).decode('cp1252', 'ignore')

medidas = {}
for k, nome in dict(B='EBGaramond_700Bold', R='EBGaramond_400Regular', I='EBGaramond_400Regular_Italic').items():
    f = TTFont(acha(nome + '.ttf'))
    op = subset.Options(); op.layout_features = []; op.hinting = False; op.notdef_outline = True; op.name_IDs = [1, 2, 6, 13, 14]
    s = subset.Subsetter(op); s.populate(unicodes=[ord(letra(c)) for c in CODIGOS if letra(c)]); s.subset(f)
    f.save(RAIZ / 'fontes' / f'garamond-{k}.ttf')
    e, cm, h = 1000 / f['head'].unitsPerEm, f.getBestCmap(), f['hhea']
    b = f['head']
    medidas[k] = dict(nome='EBGaramond-' + dict(B='Bold', R='Regular', I='Italic')[k],
        larguras=[round(f['hmtx'][cm[ord(letra(c))]][0] * e) if letra(c) and ord(letra(c)) in cm else 0 for c in CODIGOS],
        caixa=[round(v * e) for v in (b.xMin, b.yMin, b.xMax, b.yMax)], sobe=round(h.ascent * e), desce=round(h.descent * e),
        maiuscula=round(f['OS/2'].sCapHeight * e), angulo=round(f['post'].italicAngle), haste=140 if k == 'B' else 80)
(RAIZ / 'fontes/fontes.json').write_text(json.dumps(medidas, separators=(',', ':')) + '\n')

class Caneta(BasePen):
    """caminho só com M, L, C e Z, em coordenadas absolutas e y para baixo, como os outros glifos"""
    def __init__(self, gs, e): super().__init__(gs); self.e, self.o = e, []
    def p(self, *pts): return ' '.join(f'{round(x * self.e, 2):g} {round(-y * self.e, 2):g}' for x, y in pts)
    def _moveTo(self, a): self.o.append('M ' + self.p(a))
    def _lineTo(self, a): self.o.append('L ' + self.p(a))
    def _curveToOne(self, *a): self.o.append('C ' + self.p(*a))
    def _closePath(self): self.o.append('Z')

f = TTFont(acha('PatrickHand_400Regular.ttf')); gs, cm = f.getGlyphSet(), f.getBestCmap()
ALTURA = 2.15 * 4.23  # altura das maiúsculas: 2,15 espaços da pauta (SP0 = 4,23)
def caminho(ch, e=None):
    c = Caneta(gs, e or ALTURA / alto); gs[cm[ord(ch)]].draw(c); return ' '.join(c.o)
from fontTools.pens.boundsPen import BoundsPen
bp = BoundsPen(gs); gs[cm[ord('E')]].draw(bp); alto = bp.bounds[3]
arq = RAIZ / 'js/glifos.json'
g = {k: v for k, v in json.loads(arq.read_text()).items() if not k.startswith('k')}
for ch in '0123456789ABCDEFGMadeijlmnorsu(),-/+°': g['k' + ch] = caminho(ch)
arq.write_text('{\n' + ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}: {json.dumps(v)}' for k, v in g.items()) + '\n}\n')
