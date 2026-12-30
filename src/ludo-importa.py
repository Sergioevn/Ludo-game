# Trasforma la tavola di Chat (7 colonne x 4 righe) in art/ludo.png: celle 132x108, piedi e busto allineati.
# Uso: python3 ludo-importa.py tavola.png ludo.png
import sys, math
import numpy as np
from scipy import ndimage as nd
from PIL import Image
CW,CH,BASE=264,216,212
src=Image.open(sys.argv[1]).convert('RGBA'); a=np.array(src); l,n=nd.label(a[...,3]>90); size=nd.sum(a[...,3]>90,l,range(1,n+1)); ob=nd.find_objects(l)
big=[k for k in range(n) if size[k]>5000]; assert len(big)==28,len(big)
big.sort(key=lambda k:((ob[k][0].start+ob[k][0].stop)/2//237,ob[k][1].start+ob[k][1].stop))
cells=[]
for r in range(4):
    ks=big[r*7:r*7+7]; base=max(ob[k][0].stop for k in ks); row=[]
    for k in ks:
        grow=nd.binary_dilation(l==k+1,iterations=2); m=a.copy(); m[~grow]=0; y,x=ob[k]; sub=m[y,x].astype(int)
        blue=(sub[...,2]>sub[...,0]+45)&(sub[...,3]>200); cx=x.start+np.nonzero(blue)[1].mean() if r<2 else (x.start+x.stop)/2
        if r>=2 and k==ks[6]: cx+=8
        c=np.zeros((CH,CW,4),np.uint8); X0=round(cx)-CW//2; Y0=base-BASE
        for yy in range(CH):
            sy=yy+Y0
            if 0<=sy<a.shape[0]:
                x0=max(0,X0); x1=min(a.shape[1],X0+CW); c[yy,x0-X0:x1-X0]=m[sy,x0:x1]
        assert x.start>=X0 and x.stop<=X0+CW,(r,x,X0)
        row.append(Image.fromarray(c))
    cells.append(row)
def wind(im,amp,ymax,xmax=None):  # secondo fotogramma: ciocche mosse
    s=np.array(im); o=s.copy()
    if xmax is None:
        for y in range(60,ymax):
            d=round(amp*math.sin((y-60)/(ymax-60)*math.pi)); o[y]=np.roll(s[y],d,0)
    else:
        for x in range(0,xmax):
            d=round(amp*math.sin((xmax-x)/14)*min(1,(xmax-x)/45)); o[:,x]=np.roll(s[:,x],d,0)
    return Image.fromarray(o)
# in groppa di spalle: gambe della posa ferma, aperte ai lati
B=np.array(cells[2][0]); belt=141; top=B.copy(); top[belt+7:]=0
ride=Image.new('RGBA',(CW,CH))
for m in(-1,1):
    leg=B.copy(); leg[:belt]=0; leg[:, (132 if m<0 else 0):(CW if m<0 else 132)]=0
    leg[:belt+14,:98]=0; leg[:belt+14,166:]=0; hip=(132+m*12,belt+6); L=Image.fromarray(leg).rotate(m*34,resample=Image.BICUBIC,center=hip)
    ride.alpha_composite(L)
ride.alpha_composite(Image.fromarray(top))
# in groppa di lato: la gamba avanti della corsa, senza quella dietro
s=np.array(cells[1][5]).copy()
def finish(im): return im.resize((CW//2,CH//2),Image.LANCZOS)
yy,xx=np.mgrid[0:CH,0:CW]; back=(yy>147)&(xx<130); gone=back&(s[...,3]>90); s[back]=0
edge=nd.binary_dilation(gone,iterations=2)&(s[...,3]>90); s[edge]=(35,23,38,255)
sr=Image.fromarray(s)
cells[3]=[ride,wind(ride,3,120),sr,wind(sr,3,0,104)]
out=Image.new('RGBA',(CW//2*7,CH//2*4))
for r,row in enumerate(cells):
    for i,c in enumerate(row):
        f=finish(c); q=np.array(f); q[q[...,3]<14]=0; out.paste(Image.fromarray(q),(i*CW//2,r*CH//2))
out.save(sys.argv[2],optimize=True)
