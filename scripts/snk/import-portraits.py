# Copie les portraits du zip (telecharger-snk-portraits.html) dans public/universes/attack-on-titan/characters/<id>.webp
# Choix : image « (850) » si elle existe (look des saisons 1-3), sinon l'image principale du wiki.
# Usage : python3 scripts/snk/import-portraits.py <dossier portraits extrait>
import sys,os,re
from PIL import Image
src=sys.argv[1]
root=os.path.join(os.path.dirname(__file__),'..','..')
dst=os.path.join(root,'public','universes','attack-on-titan','characters');os.makedirs(dst,exist_ok=True)
safe=lambda s:re.sub(r'[^A-Za-z0-9._()-]+','_',s)
n=0;miss=[]
for line in open(os.path.join(os.path.dirname(__file__),'roster.tsv'),encoding='utf8'):
    if line.startswith('#') or not line.strip(): continue
    title,id=line.split('\t')[:2]
    d=os.path.join(src,safe(title))
    if not os.path.isdir(d): miss.append(title);continue
    fs=os.listdir(d)
    c=[f for f in fs if '(850)' in f] or [f for f in fs if f.endswith('_character_image.webp') or f.endswith('_character_image.jpg')] or fs
    im=Image.open(os.path.join(d,c[0])).convert('RGB');w,h=im.size;s=min(w,h)
    im=im.crop(((w-s)//2,0,(w-s)//2+s,s)).resize((400,400),Image.LANCZOS)
    im.save(os.path.join(dst,id+'.webp'),'WEBP',quality=82);n+=1
print(n,'portraits ;',len(miss),'sans image :',', '.join(miss))
