"""Build the local Poppins Vietnamese webfonts from Google Fonts' ofl/poppins.
Usage: uv run --with fonttools --with brotli tools/poppins-vi.py <source-folder>
"""
import sys
from pathlib import Path
from unicodedata import normalize
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen

source = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'src' / 'fonts'
output.mkdir(exist_ok=True)
styles = ['Regular', 'SemiBold', 'Bold', 'ExtraBold', 'Black',
          'BoldItalic', 'ExtraBoldItalic', 'BlackItalic']
vowels = 'aăâeêioôơuưyAĂÂEÊIOÔƠUƯY'
required = set('đĐ') | {normalize('NFC', v + mark) for v in vowels
                         for mark in ('', '\u0300', '\u0301', '\u0303', '\u0309', '\u0323')}


def build(style):
    font = TTFont(source / f'Poppins-{style}.ttf', recalcTimestamp=False)
    glyf, metrics, cmap = font['glyf'], font['hmtx'], font.getBestCmap()
    weight = font['OS/2'].usWeightClass
    boldness = (weight - 400) / 500
    slope = .176 if 'Italic' in style else 0
    glyphs = font.getGlyphSet()

    # Each accented letter keeps its Poppins base outline. Use the native
    # accent components and slant, drawing the Vietnamese hook and horn here.
    for char in sorted(required):
        if ord(char) in cmap:
            continue
        base, *accents = normalize('NFD', char)
        marks = set(map(ord, accents))
        letter = cmap[ord(base)]
        width = metrics[letter][0]
        height = font['OS/2'].sCapHeight if base.isupper() else font['OS/2'].sxHeight
        cx = width / 2 + slope * (height - 300)
        pen = TTGlyphPen(None)

        def draw(name, x, y, w, h):
            g = glyf[name]
            sx, sy = w / (g.xMax - g.xMin), h / (g.yMax - g.yMin)
            shear = slope * (sy - sx)
            tx = x - sx * (g.xMax + g.xMin) / 2 - shear * g.yMin
            glyphs[name].draw(TransformPen(pen, (sx, 0, shear, sy, tx, y - sy * g.yMin)))

        if base == 'i' and 0x309 in marks:
            # Use the same stem and bearings as í, with the dot removed.
            component = glyf[cmap[ord('í')]].components[0]
            name, transform = component.getComponentInfo()
            glyphs[name].draw(TransformPen(pen, transform))
        else:
            glyphs[letter].draw(pen)
        if 0x31b in marks:
            attach = glyf[letter].xMax - (86 if base.lower() == 'o' else 34)
            stroke = 58 + 36 * boldness
            horn = TransformPen(pen, (1, 0, slope, 1, attach, height))
            horn.moveTo((-58, -101))
            horn.lineTo((-58, -30))
            horn.qCurveTo((98 - stroke, -21), (118 - stroke, 146))
            horn.lineTo((118, 146))
            horn.qCurveTo((146, -95), (-58, -101))
            horn.closePath()
            width = max(width, round(attach + 153))
            cx -= 25

        if 0x323 in marks:
            size = 108 + 56 * boldness
            dot = width * (.795 if base == 'y' else .5) - slope * 410
            draw('period', dot, -size - 56, size, size)

        stacked = bool(marks & {0x302, 0x306})
        high_tone = marks & {0x300, 0x301, 0x303, 0x309}
        y = height + 61
        if stacked:
            hat = 0x302 in marks
            h = 111 + 14 * boldness if high_tone else 147 + 23 * boldness
            draw('circumflex' if hat else 'breve', cx, y, 350 + 64 * boldness, h)
            if hat and high_tone and 0x303 not in marks:
                cx += 182
                y += 112
            else:
                y += h + 30
        if high_tone:
            tone = high_tone.pop()
            x = cx + slope * (y - height)
            if tone == 0x309:
                # Open hook above with a heavier terminal in the display cuts.
                scale = .67 if stacked else .94
                hook = TransformPen(pen, (scale, 0, slope * scale, scale, x, y))
                thick = 49 + 25 * boldness
                hook.moveTo((-29, 0))
                hook.qCurveTo((-32, 68), (33, 72), (33, 112))
                hook.qCurveTo((33, 146), (-35, 146), (-35, 102))
                hook.lineTo((-35 - thick, 102))
                hook.qCurveTo((-35 - thick, 141 + thick), (33 + thick, 141 + thick), (33 + thick, 112))
                hook.qCurveTo((33 + thick, 44), (33, 55), (33, 0))
                hook.closePath()
            elif tone == 0x303:
                draw('tilde', x, y, 331 + 70 * boldness, 89 + 27 * boldness)
            else:
                direction = 1 if tone == 0x301 else -1
                draw('acute' if direction > 0 else 'grave', x + direction * 24, y,
                     162 if stacked else 215, 118 if stacked else 165 + boldness * 25)

        key = f'uni{ord(char):04X}'
        glyph = pen.glyph()
        glyph.recalcBounds(glyf)
        glyf[key] = glyph
        metrics[key] = width, glyph.xMin
        for table in font['cmap'].tables:
            if table.isUnicode():
                table.cmap[ord(char)] = key

    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16):
            name = 'PoppinsVI' if record.nameID == 6 else 'Poppins VI'
            record.string = record.toUnicode().replace('Poppins', name).encode(record.getEncoding())
    options = subset.Options()
    options.hinting = False
    options.name_IDs += [13, 14, 16, 17]
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes=[k for k in font.getBestCmap() if k < 0x900 or k >= 0x1e00])
    sub.subset(font)
    assert all(ord(c) in font.getBestCmap() for c in required)
    font.flavor = 'woff2'
    font.save(output / f'PoppinsVI-{style}.woff2')


for style in styles:
    build(style)
license_text = (source / 'OFL.txt').read_text(encoding='utf8')
(output.parents[1] / 'public' / 'PoppinsVI-OFL.txt').write_text(
    'Poppins VI is a modified version of Poppins with Vietnamese glyphs for Apex Rush.\n'
    'Source: https://github.com/google/fonts/tree/main/ofl/poppins\n\n' + license_text,
    encoding='utf8', newline='\n')
