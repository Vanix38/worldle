"""Génère logo.png et banner.jpg de l'univers Personnalités télé françaises.
Bannière = vignettes des photos de personnalités (public/universes/personnalites-tele/characters/).
Usage : python3 scripts/tv-france/make-visuals.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/universes/personnalites-tele"
CH = OUT / "characters"
FONT = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
if not Path(FONT).exists():
    FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
BLUE, WHITE, RED, NAVY = (31, 79, 216), (244, 246, 255), (227, 25, 43), (11, 22, 64)

# ---- Bannière 1920x600 : 8 visages alignés, séparés par des filets tricolores
faces = ["michel-drucker", "jean-pierre-foucault", "nagui", "dorothee", "cyril-hanouna",
         "patrick-poivre-d-arvor", "karine-le-marchand", "stephane-bern"]
W, H, n = 1920, 600, len(faces)
tile = W // n
banner = Image.new("RGB", (W, H), NAVY)
for i, fid in enumerate(faces):
    im = Image.open(CH / f"{fid}.webp").convert("RGB").resize((H, H), Image.LANCZOS)
    x0 = (H - tile) // 2
    banner.paste(im.crop((x0, 0, x0 + tile, H)), (i * tile, 0))
d = ImageDraw.Draw(banner)
for i in range(1, n):
    x = i * tile
    for j, c in enumerate((BLUE, WHITE, RED)):
        d.rectangle((x - 3 + j * 2, 0, x - 2 + j * 2, H), fill=c)
grad = Image.new("L", (1, H))
for y in range(H):
    grad.putpixel((0, y), int(max(0, (y - H * 0.55) / (H * 0.45)) * 200))
shade = Image.new("RGB", (W, H), NAVY)
banner = Image.composite(shade, banner, grad.resize((W, H)))
d = ImageDraw.Draw(banner)
for j, c in enumerate((BLUE, WHITE, RED)):
    d.rectangle((j * W // 3, H - 10, (j + 1) * W // 3, H), fill=c)
banner.save(OUT / "banner.jpg", quality=86)

# ---- Logo : écran de télé arrondi + « TÉLÉ » + sous-titre
L = Image.new("RGBA", (1200, 640), (0, 0, 0, 0))
d = ImageDraw.Draw(L)
d.line((470, 40, 560, 120), fill=WHITE, width=14)
d.line((730, 40, 640, 120), fill=WHITE, width=14)
d.rounded_rectangle((90, 110, 1110, 520), radius=70, fill=NAVY, outline=WHITE, width=16)
d.rounded_rectangle((130, 150, 1070, 480), radius=48, fill=BLUE)
f = ImageFont.truetype(FONT, 230)
txt = "TÉLÉ"
bb = d.textbbox((0, 0), txt, font=f)
tx, ty = (1200 - (bb[2] - bb[0])) // 2 - bb[0], 315 - (bb[3] - bb[1]) // 2 - bb[1]
d.text((tx + 8, ty + 8), txt, font=f, fill=NAVY)
d.text((tx, ty), txt, font=f, fill=WHITE)
d.ellipse((990, 175, 1040, 225), fill=RED)
f2 = ImageFont.truetype(FONT, 62)
sub = "PERSONNALITÉS FRANÇAISES"
bb = d.textbbox((0, 0), sub, font=f2)
sx = (1200 - (bb[2] - bb[0])) // 2 - bb[0]
d.rounded_rectangle((sx - 30, 540, sx + bb[2] - bb[0] + 30, 630), radius=14, fill=RED)
d.text((sx, 547), sub, font=f2, fill=WHITE)
L.save(OUT / "logo.png")
print("ok")
