# Recadre les images (prepare-images.py) en carrés 400px webp.
# Usage : python3 -I crop-images.py <dossier images> <sortie> <planche.png> crop-overrides.json
import sys,os,json
from PIL import Image,ImageDraw
src,dst,sheet=sys.argv[1:4]
ov=json.load(open(sys.argv[4])) if len(sys.argv)>4 and os.path.exists(sys.argv[4]) else {}
os.makedirs(dst,exist_ok=True)
files=sorted(f for f in os.listdir(src) if f!='erreurs.txt' and (not os.environ.get('ONLY') or f.rsplit('.',1)[0] in os.environ['ONLY'].split(',')))
thumbs=[]
for f in files:
    id=f.rsplit('.',1)[0]
    im=Image.open(os.path.join(src,f)).convert('RGB')
    w,h=im.size;s=min(w,h)
    if id in ov:
        cx,ty,z=ov[id]; s=int(s*z)
        x=max(0,min(w-s,int(cx*w-s/2))); y=max(0,min(h-s,int(ty*h)))
    elif h>1.15*w:
        # portrait en pied : on garde le haut (tête + buste), d'autant plus serré que l'image est haute
        r=h/w; s=int(w*max(0.4,min(1.0,1.05/r))); x=(w-s)//2; y=int(h*0.01)
    else:
        x=(w-s)//2; y=0
    c=im.crop((x,y,x+s,y+s)).resize((400,400),Image.LANCZOS)
    c.save(os.path.join(dst,id+'.webp'),'WEBP',quality=82)
    t=c.resize((120,120));d=ImageDraw.Draw(t);d.rectangle((0,105,120,120),fill=(0,0,0));d.text((2,106),id[:20],fill=(255,255,0))
    thumbs.append(t)
cols=15;rows=(len(thumbs)+cols-1)//cols
sh=Image.new('RGB',(cols*120,rows*120))
for i,t in enumerate(thumbs): sh.paste(t,((i%cols)*120,(i//cols)*120))
sh.save(sheet)
print(len(thumbs))
