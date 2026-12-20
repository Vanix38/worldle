import cv2,os,json,unicodedata,re
from PIL import Image
casc=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
def slug(n):
    n=re.sub(r' \(.*\)','',n)
    s=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
nof=[]
for f in sorted(os.listdir('raw')):
    name=f[:-4];im=cv2.imread('raw/'+f);h,w=im.shape[:2]
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
    fs=casc.detectMultiScale(g,1.1,5,minSize=(int(w*0.08),int(w*0.08)))
    if not len(fs): fs=casc.detectMultiScale(g,1.05,3,minSize=(int(w*0.05),int(w*0.05)))
    if len(fs):
        x,y,fw,fh=max(fs,key=lambda r:r[2]*r[3]);cx,cy=x+fw/2,y+fh/2
        side=min(w,h,max(fw*2.6,min(w,h)*0.55))
    else:
        nof.append(name);cx=w/2;side=min(w,h);cy=side/2 if h>w else h/2
    x0=int(max(0,min(w-side,cx-side/2)));y0=int(max(0,min(h-side,cy-side*0.45)))
    crop=Image.open('raw/'+f).convert('RGB').crop((x0,y0,x0+int(side),y0+int(side))).resize((320,320),Image.LANCZOS)
    crop.save('out/'+slug(name)+'.webp','WEBP',quality=82)
print(len(os.listdir('out')),'noface',nof)
