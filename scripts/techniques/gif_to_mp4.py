"""Convert GIF/animated WebP (or mp4) to a light looping mp4 (h264, no audio)."""
import sys, subprocess
from PIL import Image, ImageSequence
src, dst = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 360
MAXS = 12.0
if src.lower().endswith('.mp4'):
    # Tenor : déjà en vidéo, on réduit seulement (largeur W, 24 i/s, 12 s max, sans son)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-t', str(MAXS), '-vf', f'scale={W}:-2:flags=lanczos,fps=24',
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '32', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', dst], check=True)
    print(f'{src}\tmp4')
    sys.exit(0)
im = Image.open(src)
import struct
def webp_durations(path):
    b = open(path, 'rb').read()
    if b[:4] != b'RIFF':
        return None
    i, out = 12, []
    while i < len(b) - 8:
        tag, n = b[i:i + 4], struct.unpack('<I', b[i + 4:i + 8])[0]
        if tag == b'ANMF':
            out.append(int.from_bytes(b[i + 20:i + 23], 'little'))
        i += 8 + n + (n & 1)
    return out
WD = webp_durations(src)
frames, durs = [], []
total = 0.0
for idx, fr in enumerate(ImageSequence.Iterator(im)):
    d = ((WD[idx] if WD and idx < len(WD) else fr.info.get('duration')) or 100) / 1000.0
    if d < 0.02: d = 0.1
    frames.append(fr.convert('RGB')); durs.append(d); total += d
    if total >= MAXS: break
w, h = frames[0].size
nh = round(h * W / w / 2) * 2
fps = 24
# expand to constant fps
out = []
t = 0.0; acc = 0.0; i = 0
n = max(1, round(total * fps))
cum = []
s = 0
for d in durs: s += d; cum.append(s)
j = 0
p = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(fps),'-i','-',
  '-vf',f'scale={W}:{nh}:flags=lanczos','-c:v','libx264','-preset','slow','-crf','32','-pix_fmt','yuv420p','-movflags','+faststart','-an',dst], stdin=subprocess.PIPE)
for k in range(n):
    tt = (k + 0.5) / fps
    while j < len(cum) - 1 and cum[j] < tt: j += 1
    p.stdin.write(frames[j].tobytes())
p.stdin.close(); p.wait()
print(f'{src}\t{len(frames)}f\t{total:.1f}s\t{w}x{h}')
