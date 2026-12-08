# Copie l'image retenue de chaque perso (zips mha.zip + mha-2.zip extraits) vers un dossier <id>.<ext>
# Usage : python3 -I prepare-images.py <mha.zip extrait> <mha-2.zip extrait> <pages.json> <wiki-dump.json> <sortie>
import sys,os,re,json,shutil,unicodedata
z1,z2,pages,dump,out=sys.argv[1:6]
IM=json.load(open(pages))['images']
safe=lambda f:re.sub(r'[^A-Za-z0-9._()-]+','_',f)
def slug(s):
    s=unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
os.makedirs(out,exist_ok=True)
have1=set(os.listdir(os.path.join(z1,'images')));have2={f.rsplit('.',1)[0]:f for f in os.listdir(os.path.join(z2,'images'))}
roster={l.split('|')[0]:l.split('|')[1] for l in open(os.path.join(os.path.dirname(__file__),'roster.txt')) if l.strip() and not l.startswith('#')}
n=0
for t,name in roster.items():
    src=None
    if safe(t) in have2: src=os.path.join(z2,'images',have2[safe(t)])
    else:
        for f in IM.get(t,[]):
            if safe(f) in have1: src=os.path.join(z1,'images',safe(f));break
    if not src: print('sans image:',t);continue
    shutil.copy(src,os.path.join(out,slug(name)+'.'+src.rsplit('.',1)[1].lower()));n+=1
print(n)
