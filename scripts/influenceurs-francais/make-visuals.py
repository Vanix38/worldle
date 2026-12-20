#!/usr/bin/env python3
"""Logo, bannière et fond de l'univers Influenceurs français (générés, pas d'image externe)."""
import glob, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/universes/influenceurs-francais"
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
RING = [(254, 218, 117), (250, 126, 30), (214, 41, 118), (150, 47, 191), (79, 91, 213)]
CYAN, PINK = (37, 244, 238), (254, 44, 85)


def gradient(w, h, stops, horizontal=True):
    g = Image.new("RGB", (w, h))
    px = g.load()
    n = len(stops) - 1
    L = w if horizontal else h
    line = []
    for i in range(L):
        t = i / max(1, L - 1) * n
        k = min(int(t), n - 1); f = t - k
        a, b = stops[k], stops[k + 1]
        line.append(tuple(int(a[j] + (b[j] - a[j]) * f) for j in range(3)))
    d = ImageDraw.Draw(g)
    for i, c in enumerate(line):
        d.line([(i, 0), (i, h)] if horizontal else [(0, i), (w, i)], fill=c)
    return g


def glitch_text(text, size, pad=30):
    font = ImageFont.truetype(FONT, size)
    l, t, r, b = font.getbbox(text)
    w, h = r - l + 2 * pad, b - t + 2 * pad
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((pad - l, pad - t), text, font=font, fill=255)
    off = max(3, size // 28)
    for col, dx, dy in ((CYAN, -off, -off // 2), (PINK, off, off // 2)):
        layer = Image.new("RGBA", (w, h), col + (255,))
        m = Image.new("L", (w, h), 0); m.paste(mask, (dx, dy))
        out = Image.alpha_composite(out, Image.composite(layer, Image.new("RGBA", (w, h), (0, 0, 0, 0)), m))
    white = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    out = Image.alpha_composite(out, Image.composite(white, Image.new("RGBA", (w, h), (0, 0, 0, 0)), mask))
    return out


def story(img, d):
    """Avatar rond entouré de l'anneau dégradé des stories."""
    ring = gradient(d, d, RING).convert("RGBA")
    m = Image.new("L", (d, d), 0); ImageDraw.Draw(m).ellipse((0, 0, d - 1, d - 1), fill=255)
    out = Image.new("RGBA", (d, d), (0, 0, 0, 0)); out.paste(ring, (0, 0), m)
    b = int(d * 0.06)
    ImageDraw.Draw(out).ellipse((b, b, d - 1 - b, d - 1 - b), fill=(11, 11, 15, 255))
    s = d - 2 * int(d * 0.1)
    face = img.convert("RGB").resize((s, int(s * 1.25))).crop((0, int(s * 0.06), s, int(s * 0.06) + s))
    fm = Image.new("L", (s, s), 0); ImageDraw.Draw(fm).ellipse((0, 0, s - 1, s - 1), fill=255)
    out.paste(face, (int(d * 0.1), int(d * 0.1)), fm)
    return out


def background(w, h):
    bg = Image.new("RGB", (w, h), (11, 11, 15))
    glow = Image.new("RGB", (w // 4, h // 4), (11, 11, 15))
    d = ImageDraw.Draw(glow)
    for (x, y, r, c) in ((0.12, 0.0, 0.35, (20, 120, 125)), (0.88, 0.1, 0.4, (120, 25, 70)), (0.5, 1.05, 0.45, (40, 45, 110))):
        cx, cy, rr = x * w / 4, y * h / 4, r * w / 4
        d.ellipse((cx - rr, cy - rr * 0.6, cx + rr, cy + rr * 0.6), fill=c)
    glow = glow.filter(ImageFilter.GaussianBlur(w / 4 * 0.08)).resize((w, h), Image.BILINEAR)
    return Image.blend(bg, glow, 0.85)


random.seed(7)
faces = sorted(glob.glob(str(OUT / "characters/*.webp")))

# Fond 1920×1080 : lueurs cyan / rose / bleu, quelques cœurs discrets.
bg = background(1920, 1080).convert("RGBA")
d = ImageDraw.Draw(bg)
heart = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 40)
for _ in range(26):
    x, y = random.randint(0, 1900), random.randint(0, 1060)
    d.text((x, y), "♥", font=heart, fill=random.choice([CYAN, PINK, (214, 41, 118)]) + (38,))
bg.convert("RGB").save(OUT / "background.jpg", quality=85)

# Bannière 1920×600 : rangées de stories + titre glitch.
ban = background(1920, 600).convert("RGBA")
pick = random.sample(faces, min(len(faces), 21))
D = 150
for i, f in enumerate(pick):
    row, col = divmod(i, 11)
    x = 30 + col * 172 + (86 if row else 0)
    y = 40 + row * 400
    ban.alpha_composite(story(Image.open(f), D), (x, y))
title = glitch_text("INFLUENCEURS FRANÇAIS", 112)
title.thumbnail((1700, 200))
ban.alpha_composite(title, ((1920 - title.width) // 2, (600 - title.height) // 2))
ban.convert("RGB").save(OUT / "banner.jpg", quality=88)

# Logo 1544×368 transparent.
logo = Image.new("RGBA", (1544, 368), (0, 0, 0, 0))
t1 = glitch_text("INFLUENCEURS", 190)
t1.thumbnail((1500, 260))
logo.alpha_composite(t1, ((1544 - t1.width) // 2, 0))
bar = gradient(900, 14, RING).convert("RGBA")
logo.alpha_composite(bar, ((1544 - 900) // 2, t1.height + 4))
t2 = ImageFont.truetype(FONT, 64)
dl = ImageDraw.Draw(logo)
tw = dl.textlength("FRANÇAIS", font=t2)
dl.text(((1544 - tw) / 2, t1.height + 26), "FRANÇAIS", font=t2, fill=(255, 255, 255, 255))
logo.save(OUT / "logo.png")
print("ok")
