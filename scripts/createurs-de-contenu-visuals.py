#!/usr/bin/env python3
"""Logo, bannière et fond de l'univers mix « Créateurs de contenu » (générés à partir des photos des
3 univers sources : YouTubeurs, Streamers, Influenceurs français ; aucune image externe)."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/universes/createurs-de-contenu"
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
YT, TW, TT, IG = (255, 0, 51), (145, 70, 255), (37, 244, 238), (253, 141, 50)
COLORS = {"YouTube": YT, "Twitch": TW, "TikTok": TT, "Instagram": IG}
BG = (14, 14, 19)

# Bannière : plusieurs créateurs alignés, toutes plateformes (photo, plateforme affichée).
BANNER = [
    ("youtubeurs-francais", "squeezie", "YouTube"),
    ("influenceurs-francais", "lea-elui", "TikTok"),
    ("streamers-francais", "kamet0", "Twitch"),
    ("youtubeurs-francais", "tibo-inshape", "YouTube"),
    ("influenceurs-francais", "just-riadh", "TikTok"),
    ("streamers-francais", "domingo", "Twitch"),
    ("youtubeurs-francais", "cyprien", "YouTube"),
    ("influenceurs-francais", "matos", "TikTok"),
    ("youtubeurs-francais", "michou", "YouTube"),
]


def gradient(w, h, stops):
    g = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(g)
    n = len(stops) - 1
    for x in range(w):
        t = x / max(1, w - 1) * n
        k = min(int(t), n - 1)
        f = t - k
        a, b = stops[k], stops[k + 1]
        d.line([(x, 0), (x, h)], fill=tuple(int(a[j] + (b[j] - a[j]) * f) for j in range(3)))
    return g


def stripe(w, h):
    s = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(s)
    for i, c in enumerate((YT, TW, TT, IG)):
        d.rectangle([i * w // 4, 0, (i + 1) * w // 4, h], fill=c)
    return s


def cover(im, w, h):
    im = im.convert("RGB")
    r = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    x, y = (im.width - w) // 2, max(0, int((im.height - h) * 0.3))
    return im.crop((x, y, x + w, y + h))


def banner():
    W, H, n, slant = 1920, 600, len(BANNER), 70
    step = (W + slant) / n
    out = Image.new("RGB", (W, H), BG)
    font = ImageFont.truetype(FONT, 24)
    for i, (u, cid, plat) in enumerate(BANNER):
        photo = Image.open(ROOT / f"public/universes/{u}/characters/{cid}.webp")
        x0 = round(i * step - slant)
        tile_w = round(step + slant)
        tile = cover(photo, tile_w, H)
        mask = Image.new("L", (tile_w, H), 0)
        gap = 6
        ImageDraw.Draw(mask).polygon(
            [(slant + gap, 0), (tile_w, 0), (tile_w - slant, H), (gap, H)], fill=255
        )
        # léger voile coloré de la plateforme en bas
        col = COLORS[plat]
        shade = Image.new("RGB", (tile_w, H), col)
        fade = Image.linear_gradient("L").resize((tile_w, H)).point(lambda v: max(0, v - 150) * 0.9)
        tile = Image.composite(shade, tile, fade.convert("L"))
        out.paste(tile, (x0, 0), mask)
        # étiquette plateforme
        d = ImageDraw.Draw(out)
        tw = d.textlength(plat.upper(), font=font)
        cx = x0 + tile_w / 2 - slant / 2
        bx, by = min(max(cx - tw / 2 - 14, 16), W - tw - 44), H - 62
        d.rounded_rectangle([bx, by, bx + tw + 28, by + 38], radius=8, fill=col)
        ink = (10, 10, 14) if plat in ("TikTok", "Instagram") else (255, 255, 255)
        d.text((bx + 14, by + 6), plat.upper(), font=font, fill=ink)
    out.paste(stripe(W, 8), (0, H - 8))
    out.save(OUT / "banner.jpg", quality=88)


def background():
    W, H = 1920, 1080
    q = Image.new("RGB", (W // 4, H // 4), BG)
    glow = Image.new("RGB", q.size, (0, 0, 0))
    d = ImageDraw.Draw(glow)
    w, h = q.size
    for (cx, cy), c in zip(((0.08, 0.1), (0.92, 0.1), (0.1, 0.95), (0.9, 0.95)), (YT, TW, TT, IG)):
        r = 0.36 * w
        d.ellipse([cx * w - r, cy * h - r * 0.7, cx * w + r, cy * h + r * 0.7], fill=tuple(int(v * 0.24) for v in c))
    glow = glow.filter(ImageFilter.GaussianBlur(40))
    base = ImageChops.add(q, glow).resize((W, H), Image.BICUBIC)
    d = ImageDraw.Draw(base)
    # grille de points
    for y in range(12, H, 28):
        for x in range(12, W, 28):
            d.point((x, y), fill=(42, 42, 52))
    # ring light au centre
    ring = Image.new("L", (W, H), 0)
    rd = ImageDraw.Draw(ring)
    cx, cy, r = W // 2, H // 2, 300
    rd.ellipse([cx - r, cy - r, cx + r, cy + r], outline=255, width=18)
    halo = ring.resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(14)).resize((W, H), Image.BICUBIC)
    base = Image.composite(Image.new("RGB", (W, H), (255, 255, 255)), base, Image.eval(halo, lambda v: int(v * 0.55)))
    base = Image.composite(Image.new("RGB", (W, H), (236, 236, 245)), base, ring)
    d = ImageDraw.Draw(base)
    font = ImageFont.truetype(FONT, 34)
    d.ellipse([64, 62, 92, 90], fill=YT)
    d.text((106, 56), "REC", font=font, fill=(235, 235, 240))
    base.paste(stripe(W, 10), (0, H - 10))
    base.save(OUT / "background.jpg", quality=88)


def logo():
    lines = ["CRÉATEURS", "DE CONTENU"]
    font = ImageFont.truetype(FONT, 150)
    boxes = [font.getbbox(t) for t in lines]
    lh = 168
    text_w = max(b[2] - b[0] for b in boxes)
    pad, icon, gapx = 20, 300, 44
    W, H = pad * 2 + icon + gapx + text_w, pad * 2 + max(icon, lh * 2 + 30)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    # icône : bouton lecture dans un anneau aux 4 couleurs
    ring = gradient(icon, icon, [YT, TW, TT, IG]).convert("RGBA")
    m = Image.new("L", (icon, icon), 0)
    md = ImageDraw.Draw(m)
    md.ellipse([0, 0, icon - 1, icon - 1], fill=255)
    md.ellipse([32, 32, icon - 33, icon - 33], fill=0)
    md.polygon([(icon * 0.4, icon * 0.3), (icon * 0.4, icon * 0.7), (icon * 0.73, icon * 0.5)], fill=255)
    out.paste(ring, (pad, (H - icon) // 2), m)
    tx = pad + icon + gapx
    top = (H - (lh * 2 + 30)) // 2
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    for k, (t, b) in enumerate(zip(lines, boxes)):
        md.text((tx - b[0], top + k * lh - b[1] + 8), t, font=font, fill=255)
    out.paste(Image.new("RGBA", (W, H), (255, 255, 255, 255)), (0, 0), mask)
    # soulignement 4 couleurs
    out.paste(stripe(text_w, 14).convert("RGBA"), (tx, top + lh * 2 + 12))
    out = out.crop(out.getbbox())
    out.save(OUT / "logo.png")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    banner()
    background()
    logo()
    print("ok", OUT)
