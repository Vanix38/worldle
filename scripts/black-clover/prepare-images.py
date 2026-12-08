# Copie l'image d'infobox (version anime de préférence) de chaque perso du roster vers <sortie>/<id>.jpg
# Usage : python3 -I prepare-images.py <dossier zip extrait> roster.tsv <sortie>
import sys,os,json,re,shutil
src,roster,dst=sys.argv[1:4]
d=json.load(open(os.path.join(src,'pages.json')))
os.makedirs(dst,exist_ok=True)
safe=lambda f:re.sub(r'[^A-Za-z0-9._()-]+','_',f).rsplit('.',1)[0]+'.jpg'
ov={'Kaiser Granvorka':'Kaiser anime profile.png','Yami Sukehiro':None,'Noelle Silva':None,'Secre Swallowtail':None}
n=0
for line in open(roster):
    if line.startswith('#') or not line.strip(): continue
    c=line.rstrip('\n').split('\t');t,id=c[0],c[1]
    imgs=[f for f in d['images'].get(t,[]) if os.path.exists(os.path.join(src,'images',safe(f)))]
    # préfère "anime profile", puis "anime", puis "profile", évite concept/movie/after-timeskip
    def score(f):
        s=0;l=f.lower()
        if 'anime profile' in l: s+=10
        elif 'anime' in l: s+=6
        if 'profile' in l: s+=3
        if 'square' in l: s+=2
        if re.search(r'concept|movie|after|timeskip|training',l): s-=8
        return -s
    imgs.sort(key=score)
    if not imgs: print('SANS IMAGE',t);continue
    shutil.copy(os.path.join(src,'images',safe(imgs[0])),os.path.join(dst,id+'.jpg'));n+=1
print(n)
