"""Hides names in esport team logos (voitures rule). Usage: mask-esport-logos.py <raw dir> <out dir>"""
import numpy as np,sys
CX,CY,RIN,ROUT=300,345,103,152
GX,GY,GRX,GRY=302,325,140,92;from PIL import Image;from scipy import ndimage
R=sys.argv[1].rstrip('/')+'/';O=sys.argv[2].rstrip('/')+'/'
def load(n): return np.array(Image.open(R+n+'.webp').convert('RGBA'))
def save(a,n): Image.fromarray(a).save(O+n+'.png')
def comps(a):
    lab,k=ndimage.label(a[...,3]>40);return lab
def recolor(a,x0,y0,x1,y1,pred,color):
    s=a[y0:y1,x0:x1];m=pred(s);s[m,:3]=color;return a
def sample(a,x,y): return a[y,x,:3].copy()
light=lambda s:(s[...,:3].astype(int).sum(-1)>500)&(s[...,3]>40)
dark=lambda s:(s[...,:3].astype(int).sum(-1)<250)&(s[...,3]>40)
# T1: remove the "1"
a=load('t1');lab=comps(a);a[lab==2,3]=0;save(a,'t1')
# KOI: remove K and O (keep the Movistar M and the I)
a=load('movistar-koi');lab=comps(a);a[(lab==3)|(lab==4),3]=0;a[125:490,150:450,3]=0;save(a,'movistar-koi')
yy,xx=np.mgrid[:600,:600]
# EDG: remove EDWARD GAMING + INTERNATIONAL (paint circle color)
a=load('edward-gaming');c=sample(a,300,470)
a[143:222,192:408,:3]=c;a[382:438,105:495,:3]=c;save(a,'edward-gaming')
# Flash Wolves: erase text band
a=load('flash-wolves');a[383:490,40:560,3]=0;save(a,'flash-wolves')
# GAM: paint banner letters with banner color
a=load('gam-esports');c=sample(a,170,500)

for x in range(205,396):
    col=np.where(a[440:560,x,3]>200)[0]
    if len(col): a[440+col[0]:440+col[-1]+1,x,:3]=c; a[440+col[0]:440+col[-1]+1,x,3]=255;save(a,'gam-esports')
# LNG: keep L, paint N,G and ESPORTS navy
a=load('lng-esports');c=sample(a,300,470)
a[350:450,248:538,:3]=c;a[472:510,200:420,:3]=c;save(a,'lng-esports')
# PSG Talon: paint ring text navy
a=load('psg-talon');c=sample(a,150,330)
cx,cy=CX,CY
d=np.hypot(xx-cx,yy-cy);m=(d>RIN)&(d<ROUT)
# only text: exclude inner white circle line near r~95 handled by range
a[m,:3]=c;save(a,'psg-talon')
# Splyce: paint text with circle dark
a=load('splyce');c=sample(a,80,300)
s2=a[190:450,45:560];mm=ndimage.binary_dilation(light(s2),iterations=3);s2[mm,:3]=c;save(a,'splyce')
# Taipei Assassins: cut text
a=load('taipei-assassins');a[(yy>352)|((yy>295)&(xx>425))|((yy>320)&(xx<70)),3]=0;save(a,'taipei-assassins')
# Gentle Mates: erase M8
a=load('gentle-mates');a[((xx-GX)/GRX)**2+((yy-GY)/GRY)**2<1,3]=0;save(a,'gentle-mates')
