# Ricava i 90 disegni al tratto (assets/emoji-bn/) dal font Noto Emoji monocromatico
# e svuota le zone nere piene, che consumerebbero inchiostro inutilmente.
# Serve solo per rigenerarli:  pip install fonttools shapely
#   python scripts/extract-line-emoji.py NotoEmoji[wght].ttf
# Font: https://github.com/google/fonts/tree/main/ofl/notoemoji (SIL OFL 1.1)
import re, sys
from pathlib import Path
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
LINE = 0.017       # spessore massimo delle linee, rispetto alla dimensione della figura
SMALL = 0.0010     # aree piene più piccole restano nere (occhi, puntini)

font = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": 300})
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
out = ROOT / "assets/emoji-bn"
out.mkdir(exist_ok=True)


def contours(glyph):
    pen = DecomposingRecordingPen(glyphs)
    glyph.draw(pen)
    current = []
    for op, args in pen.value:
        if op == "moveTo":
            current = [args[0]]
        elif op == "lineTo":
            current.append(args[0])
        elif op == "qCurveTo":
            points = list(args)
            p0 = current[-1]
            for i, control in enumerate(points[:-1]):
                last = i == len(points) - 2
                end = points[-1] if last else tuple((a + b) / 2 for a, b in zip(control, points[i + 1]))
                for k in range(1, 9):
                    t = k / 8
                    current.append(tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b for a, c, b in zip(p0, control, end)))
                p0 = end
        elif op == "closePath":
            yield current
        else:
            raise ValueError(op)


def shape(glyph):
    # Dal contorno più grande al più piccolo: quelli con lo stesso verso del primo riempiono, gli altri svuotano.
    rings = sorted((Polygon(c) for c in contours(glyph) if len(c) > 2), key=lambda p: -p.area)
    filled = rings[0].exterior.is_ccw
    figure = Polygon()
    for ring in rings:
        area = ring.buffer(0)
        figure = figure.union(area) if ring.exterior.is_ccw == filled else figure.difference(area)
    return figure


def polygons(geometry):
    if geometry.is_empty:
        return []
    return list(geometry.geoms) if isinstance(geometry, MultiPolygon) else [geometry]


for n, emoji in re.findall(r"n: (\d+), e: '([^']+)'", (ROOT / "js/data.js").read_text("utf8")):
    figure = shape(glyphs[cmap[ord(emoji[0])]])
    x0, y0, x1, y1 = figure.bounds
    size = max(x1 - x0, y1 - y0)
    hollow = [p for p in polygons(figure.buffer(-size * LINE)) if p.area > size * size * SMALL]
    figure = figure.difference(unary_union(hollow)).simplify(size * .0008)
    ring = lambda r: "M" + "L".join(f"{x:.0f} {-y:.0f}" for x, y in r.coords[:-1]) + "Z"
    path = "".join(ring(r) for p in polygons(figure) for r in (p.exterior, *p.interiors))
    size *= 1.06
    box = f"{(x0 + x1 - size) / 2:.0f} {-(y0 + y1 + size) / 2:.0f} {size:.0f} {size:.0f}"
    (out / f"{n}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}"><path fill-rule="evenodd" d="{path}"/></svg>\n', "utf8")
