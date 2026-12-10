"""Écusson Porsche du pack Icônes Cyberpunk 2077.

Source : SVG officiel de l'écusson + wordmark (cdn.worldvectorlogo.com/logos/porsche-2.svg,
récupéré via le navigateur, le CDN est bloqué depuis le cloud) passé en argument.
- porsche.webp      : écusson seul, sans « PORSCHE » (lettres noires, relief doré et
                      texture du bandeau retirés), sans « STUTTGART », sans ®.
- porsche-full.webp : écusson + wordmark PORSCHE (sans ®).
Usage : python3 scripts/cyberpunk/build-porsche-crest.py porsche-2.svg
"""
import io, re, sys
import xml.etree.ElementTree as ET
from pathlib import Path as P
import cairosvg
from PIL import Image
from svgelements import Path

SRC = sys.argv[1]
OUT = P(__file__).resolve().parents[2] / "public/logo-quiz/cyberpunk-2077/logos"
ET.register_namespace("", "http://www.w3.org/2000/svg")
ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")

BLACK = 1636  # chemin noir composé : wordmark, lettres, cheval, bandes, ®
EMBOSS = (1634, 1635)  # relief doré des lettres du bandeau
WORDMARK, CREST_TXT, STUTTGART, REG = range(0, 10), range(10, 20), range(20, 31), range(46, 50)


def banner_dot(c):
    """Points de texture du bandeau (au-dessus de l'arc qui le sépare des quartiers)."""
    if not c.tag.endswith("use"):
        return False
    m = re.search(r"matrix\(([^)]*)\)", c.attrib.get("transform", ""))
    if not m:
        return False
    v = [float(x) for x in m.group(1).replace(",", " ").split()]
    return v[5] < 96 + 54 * ((v[4] - 1117.5) / 312.5) ** 2 + 4


def render(remove, viewbox, drop_banner, out, width):
    t = ET.parse(SRC)
    r = t.getroot()
    g = r[3]
    kids = list(g)
    subs = list(Path(kids[BLACK].attrib["d"]).as_subpaths())
    kids[BLACK].attrib["d"] = " ".join(Path(s).d() for i, s in enumerate(subs) if i not in remove)
    if drop_banner:
        for i, c in enumerate(kids):
            if i in EMBOSS or banner_dot(c):
                g.remove(c)
    r.attrib["viewBox"] = viewbox
    for a in ("x", "y", "style"):
        r.attrib.pop(a, None)
    b = io.BytesIO()
    t.write(b)
    im = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=b.getvalue(), output_width=width)))
    im.crop(im.getbbox()).save(OUT / out, "WEBP", quality=90, method=6)


quiz_rm = set(WORDMARK) | set(CREST_TXT) | set(STUTTGART) | set(REG)
render(quiz_rm, "790 -6 655 840", True, "porsche.webp", 700)
render(set(REG), "0 -6 2214 1125", False, "porsche-full.webp", 1400)
