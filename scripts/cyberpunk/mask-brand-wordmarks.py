"""Masque les logos « wordmark » du pack Icônes Cyberpunk 2077 (règle voitures).

Nom court (<= 3 lettres) = 1 lettre, sinon première + dernière lettre ; le canevas
et la place des lettres sont gardés. Le logo d'origine est copié en <id>-full.png.
Usage : python3 scripts/cyberpunk/mask-brand-wordmarks.py
"""
from pathlib import Path
import shutil
import numpy as np
from PIL import Image
from scipy import ndimage

LOGOS = Path(__file__).resolve().parents[2] / "public/logo-quiz/cyberpunk-2077/logos"
# id -> (lettres claires sur fond sombre ?, zones x (px) des lettres gardées)
WORDMARKS = {
    "quadra": (True, [(0, 100), (488, 589)]),  # Q…A
    "yaiba": (False, [(0, 150), (380, 551)]),  # Y…A
    "ural-kombinat": (True, [(0, 45), (476, 510)]),  # U…T
}
MIN_GLYPH = 200  # px : en dessous = taches de texture, laissées telles quelles


def mask(logo_id: str, light_ink: bool, keep_x: list) -> None:
    src = LOGOS / f"{logo_id}.png"
    full = LOGOS / f"{logo_id}-full.png"
    if not full.exists():
        shutil.copyfile(src, full)
    img = np.array(Image.open(full).convert("RGBA"))
    lum = img[..., :3].astype(int).mean(-1)
    ink = lum > 128 if light_ink else lum < 128
    lab, _ = ndimage.label(ink)
    keep = np.zeros(ink.shape, bool)
    for i, sl in enumerate(ndimage.find_objects(lab)):
        comp = lab == i + 1
        if comp.sum() < MIN_GLYPH:
            continue
        cx = (sl[1].start + sl[1].stop) / 2
        if any(a <= cx <= b for a, b in keep_x):
            keep |= comp
    # fond uni partout sauf autour des lettres gardées (retire aussi liserés et artefacts JPEG)
    area = ~ndimage.binary_dilation(keep, iterations=2)
    bg = np.array([0, 0, 0, 255] if light_ink else [255, 255, 255, 255], dtype=np.uint8)
    img[area] = bg
    Image.fromarray(img).save(src)
    print(logo_id, "ok")


for k, (light, keep_x) in WORDMARKS.items():
    mask(k, light, keep_x)
