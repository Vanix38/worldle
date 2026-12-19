from PIL import Image
import re,unicodedata
def slug(n):
    n=re.sub(r' \(.*\)','',n);s=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower();return re.sub(r'[^a-z0-9]+','-',s).strip('-')
M={"Alizé Cornet":(.75,125,80,170),"Caroline Garcia":(.66,110,55,140),"Ciryl Gane":(.71,90,75,160),"Eduardo Camavinga":(.69,85,90,160),"Florence Arthaud":(.82,130,90,170),"Gaël Monfils":(.67,75,85,140),"Hugo Ekitike":(.53,85,50,70),"Guy Forget":(.49,88,50,60),"Frédéric Michalak":(.67,100,65,70),"Céline Boutier":(.75,55,40,120),"Jean Tigana":(.75,110,120,150),"Justine Braisaz-Bouchet":(.70,115,95,150),"Kadidiatou Diani":(.87,145,60,150),"Kristina Mladenovic":(.75,110,65,140),"Marielle Goitschel":(.75,125,65,110),"Mélina Robert-Michon":(.67,120,55,100),"Philippe Quintais":(.67,105,55,90),"Sandrine Bailly":(.91,150,140,150),"Stéphane Peterhansel":(.67,100,90,190),"Uini Atonio":(.56,95,45,110),"Sébastien Chabal":(.74,120,60,90),"Stéphane Diagana":(1,210,130,255),"Thibaut Pinot":(.91,115,90,150),"Tony Estanguet":(.67,90,90,110),"Romain Bardet":(1,230,105,150)}
for n,(s,cx,cy,sd) in M.items():
    im=Image.open('raw/'+n+'.jpg').convert('RGB');w,h=im.size
    cx,cy,sd=cx/s,cy/s,min(sd/s,w,h)
    x0=max(0,min(w-sd,cx-sd/2));y0=max(0,min(h-sd,cy-sd/2))
    im.crop((int(x0),int(y0),int(x0+sd),int(y0+sd))).resize((320,320),Image.LANCZOS).save('out/'+slug(n)+'.webp','WEBP',quality=82)
from PIL import ImageDraw
sheet=Image.new('RGB',(9*130,3*150),'white');d=ImageDraw.Draw(sheet)
for i,n in enumerate(M):
    im=Image.open('out/'+slug(n)+'.webp').resize((120,120));x=(i%9)*130;y=(i//9)*150;sheet.paste(im,(x+5,y+5));d.text((x+5,y+128),slug(n)[:20],fill='black')
sheet.save('fixed.jpg')
