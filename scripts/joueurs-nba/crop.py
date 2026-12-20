# Recadrage visage des photos Commons (raw/<Nom>.jpg -> out/<slug>.webp 320x320) avec YuNet (face_detection_yunet_2023mar.onnx d'opencv_zoo).
# manual.json : [cx, cy, côté] en pixels pour les photos sans visage détecté.
import cv2,os,re,unicodedata,json,sys
from PIL import Image, ImageDraw
det=cv2.FaceDetectorYN.create('yunet.onnx','',(320,320),0.6)
DISPLAY={"Ron Artest":"Metta World Peace"}
def slug(n):
    s=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower();return re.sub(r'[^a-z0-9]+','-',s).strip('-')
M=json.load(open('manual.json')) if os.path.exists('manual.json') else {}
nof=[];names=sorted(f[:-4] for f in os.listdir('raw'))
for name in names:
    im=cv2.imread('raw/'+name+'.jpg');h,w=im.shape[:2]
    if name in M:
        cx,cy,side=M[name];side=min(side,w,h)
    else:
        det.setInputSize((w,h));_,fs=det.detect(im)
        if fs is not None and len(fs):
            x,y,fw,fh=max(fs,key=lambda r:r[2]*r[3]*r[14])[:4];cx,cy=x+fw/2,y+fh/2
            side=min(w,h,max(fw*2.4,min(w,h)*0.3))
        else:
            nof.append(name);cx=w/2;side=min(w,h);cy=side/2 if h>w else h/2
    x0=int(max(0,min(w-side,cx-side/2)));y0=int(max(0,min(h-side,cy-side*0.45)))
    Image.open('raw/'+name+'.jpg').convert('RGB').crop((x0,y0,x0+int(side),y0+int(side))).resize((320,320),Image.LANCZOS).save('out/'+slug(DISPLAY.get(name,name))+'.webp','WEBP',quality=82)
print('noface',nof)
for p in range(0,len(names),60):
    sheet=Image.new('RGB',(10*130,6*145),'white');d=ImageDraw.Draw(sheet)
    for i,n in enumerate(names[p:p+60]):
        x=(i%10)*130;y=(i//10)*145
        sheet.paste(Image.open('out/'+slug(DISPLAY.get(n,n))+'.webp').resize((120,120)),(x+5,y+3));d.text((x+5,y+126),n[:21],fill='black')
    sheet.save(f'sheet{p//60}.jpg',quality=80)
