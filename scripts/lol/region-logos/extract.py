# Symboles des régions de Runeterra pour le pack Logo Quiz LoL.
# Source : icônes officielles des défis « Harmonie » par région (303501-303513,
# Data Dragon, miroir GitHub InFinity54/LoL_DDragon, img/challenges-images/<id>-CHALLENGER.png).
# Le cadre circulaire commun aux 13 icônes est retiré, il ne reste que le symbole.
# Usage : python3 extract.py <LoL_DDragon> <travail>  puis  node trace.js <travail> <logos>
from PIL import Image, ImageFilter
import numpy as np, sys
SRC, OUT = sys.argv[1], sys.argv[2]  # SRC = clone of github.com/InFinity54/LoL_DDragon, OUT = dossier de travail
from collections import deque
ids=list(range(303501,303514))
names=['bandle','bilgewater','demacia','freljord','ionia','ixtal','noxus','piltover','iles-obscures','shurima','targon','neant','zaun']
B=np.stack([np.asarray(Image.open(f'{SRC}/img/challenges-images/{i}-CHALLENGER.png').convert('RGB')).astype(float).max(-1) for i in ids])
mn=np.sort(B,0)[1]
yy,xx=np.mgrid[0:256,0:256]; R=np.hypot(yy-127.5,xx-127.5)
def comps(m):
    lab=np.zeros(m.shape,int); n=0; out=[]
    for y,x in zip(*np.nonzero(m)):
        if lab[y,x]: continue
        n+=1; q=deque([(y,x)]); lab[y,x]=n; pts=[]
        while q:
            a,b=q.popleft(); pts.append((a,b))
            for da,db in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
                c,d=a+da,b+db
                if 0<=c<256 and 0<=d<256 and m[c,d] and not lab[c,d]:
                    lab[c,d]=n; q.append((c,d))
        out.append(np.array(pts))
    return lab,out
for k,n in enumerate(names):
    a=np.clip((B[k]-mn-25)/50,0,1)
    m=a>0.5
    # opening to cut thin ring lines
    im=Image.fromarray((m*255).astype('uint8'))
    op=np.asarray(im.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)))>127
    lab,cs=comps(op)
    keep=np.zeros_like(op)
    for i,p in enumerate(cs,1):
        r=R[p[:,0],p[:,1]]
        lim=70 if n in ('shurima','targon') else 80
        if len(p)>=40 and np.median(r)<lim: keep|=lab==i
    # grow keep back slightly and use soft alpha within it
    g=np.asarray(Image.fromarray((keep*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>127
    alpha=np.where(g,a,0)
    ring=mn>120
    A=Image.fromarray((alpha*255).astype('uint8'))
    cl=np.asarray(A.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))).astype(float)/255
    ringz=np.asarray(Image.fromarray((ring*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)))>127
    alpha=np.where(ringz,np.maximum(alpha,cl),alpha)
    print(n,[ (len(p),int(np.median(R[p[:,0],p[:,1]]))) for p in cs])
    a8=Image.fromarray((alpha*255).astype('uint8'))
    arr=np.asarray(a8); ys,xs=np.nonzero(arr>20)
    cy=(ys.min()+ys.max())/2; cx=(xs.min()+xs.max())/2; h=max(ys.max()-ys.min(),xs.max()-xs.min())+12
    c=a8.crop((int(cx-h/2),int(cy-h/2),int(cx+h/2),int(cy+h/2))).resize((800,800),Image.BICUBIC)
    Image.fromarray(255-np.asarray(c)).save(f'{OUT}/{n}-trace.png')
