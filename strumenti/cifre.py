# Disegna il 6 e il 9 del gioco: in Jersey 15 si confondono con l'8. Stessa griglia (50 unità), stesso peso.
# python3 strumenti/cifre.py   (serve: pip install fonttools brotli)
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
SEI = '''
....#####.
...######.
..#######.
..####....
.####.....
.###......
#######...
#########.
##########
####..####
###....###
####..####
##########
.########.
..######..
'''.split()
def glifo(righe):
    p = TTGlyphPen(None)
    for i, r in enumerate(righe):
        y = (len(righe) - 1 - i) * 50; x = 0
        while x < len(r):
            if r[x] == '#':
                z = x
                while z < len(r) and r[z] == '#': z += 1
                a, b = 50 + x * 50, 50 + z * 50
                p.moveTo((a, y)); p.lineTo((a, y + 50)); p.lineTo((b, y + 50)); p.lineTo((b, y)); p.closePath(); x = z
            else: x += 1
    return p.glyph()
f = FontBuilder(1350, isTTF=True); f.setupGlyphOrder(['.notdef', 'sei', 'nove']); f.setupCharacterMap({54: 'sei', 57: 'nove'})
f.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), 'sei': glifo(SEI), 'nove': glifo([r[::-1] for r in SEI[::-1]])})
f.setupHorizontalMetrics({'.notdef': (600, 0), 'sei': (600, 50), 'nove': (600, 50)}); f.setupHorizontalHeader(ascent=1050, descent=-300)
f.setupNameTable({'familyName': 'Dendo Cifre', 'styleName': 'Regular'}); f.setupOS2(sTypoAscender=1050, sTypoDescender=-300, usWinAscent=1050, usWinDescent=300); f.setupPost()
f.font.flavor = 'woff2'; f.save('www/font/dendo-cifre.woff2')
