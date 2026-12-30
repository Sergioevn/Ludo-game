# Ludo in azione: disegna art/ludo.png (celle 40x40). Colonne: 0-1 ferma, 2-5 corsa, 6 posa. Righe: fronte, lato, spalle, in groppa (0-1 spalle, 2-3 lato).
import math
from PIL import Image
from art import P,front,back,side,RB,RS
N=40
class C:
    def __init__(s): s.p={}
    def part(s,q):
        for (x,y) in q:
            for a,b in((1,0),(-1,0),(0,1),(0,-1)):
                if (x+a,y+b) not in q: s.p[x+a,y+b]='k'
        s.p.update(q)
    def blit(s,g,ox,oy,ok=lambda x,y:True):
        for y,r in enumerate(g):
            for x,c in enumerate(r):
                if c!='.' and ok(x,y): s.p[x+ox,y+oy]=c
    def img(s):
        i=Image.new('RGBA',(N,N))
        for (x,y),c in s.p.items():
            if 0<=x<N and 0<=y<N: i.putpixel((x,y),tuple(int(P[c][j:j+2],16) for j in(1,3,5))+(255,))
        return i
def limb(pts,w,col):
    # col(f, lato) -> colore; f da 0 a 1 lungo l'arto
    q={}; L=[math.dist(a,b) for a,b in zip(pts,pts[1:])]; T=sum(L) or 1; d=0
    for (a,b),l in zip(zip(pts,pts[1:]),L):
        n=max(2,int(l*3))
        for i in range(n+1):
            u=i/n; f=(d+l*u)/T; ww=w(f) if callable(w) else w; cx=a[0]+(b[0]-a[0])*u; cy=a[1]+(b[1]-a[1])*u; h=(ww-1)/2
            k=0
            while k<ww:
                j=0
                while j<ww:
                    x=round(cx-h+k); y=round(cy-h+j); q[x,y]=col(f,(k+j)/(2*max(1,ww-1))); j+=1
                k+=1
        d+=l
    return q
leg=lambda f,s:'v' if s<.3 else 'u' if s>.75 else 'a'
legB=lambda f,s:'a' if s<.35 else 'u'
arm=lambda f,s:('s' if s<.6 else 'b') if f<.36 else ('f' if s<.7 else 'p')
armB=lambda f,s:'b' if f<.36 else 'p'
hair=lambda f,s:'l' if .2<s<.45 else 'h' if s>.8 or f>.93 else 'm'
def shoe(c,x,y,w=5,h=2,d=0):
    q={}
    for j in range(h):
        for i in range(w): q[round(x)+i-w//2,round(y)+j]='t' if j==h-1 or i==(w-1 if d>=0 else 0) else 'w'
    c.part(q)
def rect(c,x,y,w,h,f):
    c.part({(round(x)+i,round(y)+j):f(i,j) for j in range(h) for i in range(w)})
def faced(rowname,pose,ph=0,k=0):
    """fronte e spalle"""
    c=C(); B=rowname=='back'; X=19.5; run=pose=='run'; s=math.sin(ph); co=math.cos(ph)
    bob=round(-1.4*abs(co)) if run else (k if pose=='idle' else -1); sway=(round(1.7*co) if run else (1 if k else 0))
    fist=pose=='fist'
    if not B:  # ciocche lunghe dietro alle spalle
        for m in(-1,1): c.part(limb([(X+m*7.6,18+bob),(X+m*8+sway*.5,24+bob),(X+m*7.4+sway,28+bob-(1 if run else 0))],lambda f:3.4-1.6*f,hair))
    # gambe
    for m in(-1,1):
        if run:
            u=max(0,s*m); y=37-6*u; x=X+m*(3-1.0*u); c.part(limb([(X+m*2.2,30+bob),(x+m*.6*u,33.5-2*u),(x,y-1)],3,leg if m<0 else legB)); shoe(c,x+.5,y,5 if not u else 4,2 if u<.5 or not B else 3,m)
        elif fist and m>0: c.part(limb([(X+2,30+bob),(X+5,32),(X+2.5,35)],3,legB)); shoe(c,X+3,35,4,2,1)
        else: c.part(limb([(X+m*2.4,30+(bob if fist else 0)),(X+m*(4.2),33.5),(X+m*5,36)],3,leg if m<0 else legB)); shoe(c,X+m*5.6+.5,37,5,2,m)
    # busto e bacino
    rect(c,16,28+min(0,bob),8,3,lambda i,j:'v' if j==0 and 1<i<6 else 'a' if i<5 else 'u')
    rect(c,16,22+bob,8,7,lambda i,j:'b' if i>5 or (B and j>4) else 's')
    if not B: 
        for x,y in((18,22),(19,22),(20,22),(21,22),(19,23),(20,23)): c.p[x,y+bob]='f'
    # braccia
    for m in(-1,1):
        sh=(X+m*5,23.5+bob)
        if run:
            u=-s*m; el=(X+m*8,26.5+bob-1.2*u); ha=(X+m*(6.6-1.4*max(0,u)),28.5+bob-6*max(0,u)+1.6*max(0,-u))
        elif fist and m>0: el=(X+8.5,20); ha=(X+10.5,12)
        else: el=(X+m*9.2,26.5+bob); ha=(X+m*5.6,29.3+bob)
        c.part(limb([sh,el,ha],2,arm if m<0 else (arm if fist else armB)))
        if fist and m>0: rect(c,X+9.5,10,4,3,lambda i,j:'p' if i==3 or j==2 else 'f')
    g=back if B else front
    if B:
        for y in range(23,14,-1):
            o=round(sway*(y-15)/6); 
            for x in range(5,19):
                ch=g[y][x] 
                if ch in'hmln' : c.p[x+8+o,y+6+bob]=ch
        # contorno della parte bassa dei capelli
        low={q for q,v in c.p.items() if v in'hmln' and q[1]>=21+bob}
        for x,y in low:
            for a,b in((1,0),(-1,0),(0,1)):
                if (x+a,y+b) not in low and c.p.get((x+a,y+b)) not in('h','m','l','n'): c.p[x+a,y+b]='k'
    c.blit(g,8,5+bob+(1 if not fist else 1),lambda x,y:y<=15)
    if not B: c.part({(18+i,22+bob):'p' for i in range(1,3)}) if False else None
    return c
def lateral(pose,ph=0,k=0):
    c=C(); run=pose=='run'; kick=pose=='kick'; ride=pose=='ride'; lean=3 if run else 2 if ride else -1 if kick else 0
    bob=round(-1.6*abs(math.sin(ph))) if run else (k if pose=='idle' else -5 if kick else 0)
    hip=(18,30+bob if (run or kick) else 30); sh=(18.5+lean*.7,23+bob); hx=6+lean; hy=5+bob
    def legp(a,front_):
        th=a; fl=max(0,-math.sin(a-.55))*1.5+.18; kn=(hip[0]+4.6*math.sin(th),hip[1]+4.2*math.cos(th)); an=(kn[0]+4.4*math.sin(th-fl),kn[1]+4.0*math.cos(th-fl)); return kn,an
    # capelli al vento
    w=math.sin(ph*1+1)*1.6 if (run) else (1.4 if k else -.6)
    r=(hx+7,hy+12)
    if run or kick or ride:
        st=[(0,0),(-5,3.4+w*.3),(-9.5,3.2-w*.7),(-13.5,4.6+w)] if not kick else [(0,0),(-5,1),(-9,-2),(-12,-3)]
        if ride: st=[(0,1),(-4.5,4+w*.3),(-8,4.2-w*.7),(-11.5,6+w)]
        c.part(limb([(r[0]+a,r[1]+b) for a,b in st],lambda f:8.5-6.8*f**.8,hair))
        c.part(limb([(r[0]-1+a*.72,r[1]+3+b*1.25) for a,b in st],lambda f:4.5-3.4*f,hair))
    else: c.part(limb([(r[0]+1,r[1]),(r[0]-.5-w*.4,r[1]+6),(r[0]+.5-w,r[1]+11.5)],lambda f:9-5.6*f**1.6,hair))
    # braccio lontano
    def armp(a,flex,sty): el=(sh[0]+4*math.sin(a),sh[1]+4*math.cos(a)); ha=(el[0]+4.2*math.sin(a+flex),el[1]+4.2*math.cos(a+flex)); c.part(limb([sh,el,ha],2.6,sty))
    A=1.0*math.sin(ph)
    if run: armp(A,1.5,armB)
    elif kick: armp(1.5,.9,armB)
    if ride: c.part(limb([(19,31),(24,32),(24.5,36)],3.2,legB)); shoe(c,25.5,37,5,2,1)
    elif kick:
        c.part(limb([hip,(21,33+bob),(17,34.5+bob)],3,legB)); shoe(c,15,34+bob,3,3,-1)
    elif run:
        kn,an=legp(-A*1.05,0); c.part(limb([hip,kn,an],3,legB)); shoe(c,an[0]+1.2,min(37,an[1]+.8),5,2,1)
    else: c.part(limb([(17,30),(15.5,33),(14.5,36)],3,legB)); shoe(c,15.5,37,5,2,1)
    # gamba vicina
    if run: kn,an=legp(A*1.05,1); c.part(limb([hip,kn,an],3.2,leg)); shoe(c,an[0]+1.2,min(37,an[1]+.8),5,2,1)
    elif kick: c.part(limb([hip,(24,29.5+bob),(31,27+bob)],3.2,leg)); rect(c,33,24+bob,2,5,lambda i,j:'w' if i==0 else 't')
    elif not ride: c.part(limb([(19,30),(21.5,33),(22,36)],3.2,leg)); shoe(c,23.2,37,5,2,1)
    c.part(limb([(sh[0]-.3,sh[1]+.5),(hip[0]+.3,hip[1]-2)],5,lambda f,s:'s' if s<.62 else 'b')); 
    if not ride: c.part(limb([(hip[0]-.5,hip[1]),(hip[0]+1,hip[1])],3.4,leg))
    # testa: volto e calotta
    c.blit(side,hx,hy,lambda x,y:(y<=13) or (y<=16 and x>=13))
    for y in range(9,14):  # raccordo con i capelli che volano
        for x in range(3,7):
            if (run or kick or ride) and c.p.get((hx+x,hy+y))=='k': c.p[hx+x,hy+y]='h'
    if run: armp(-A,1.5,arm)
    elif kick: armp(-1.0,-.5,arm)
    elif ride: c.part(limb([sh,(sh[0]+2,27),(26,28)],2,arm))
    else: c.part(limb([(sh[0],sh[1]+.5),(14.6,27+k),(18.4,29.6)],2,arm))
    return c
def ride_back(k):
    c=faced('back','idle',0,k); 
    for q in [q for q in c.p if q[1]>=31]: del c.p[q]
    c.blit(RB,8,31); return c
def sheet():
    s=Image.new('RGBA',(N*7,N*4)); q=[i*math.pi/2+.55 for i in range(4)]
    rows=[[faced('front','idle',0,0),faced('front','idle',0,1),*[faced('front','run',a) for a in q],faced('front','fist')],
     [lateral('idle',0,0),lateral('idle',0,1),*[lateral('run',a) for a in q],lateral('kick')],
     [faced('back','idle',0,0),faced('back','idle',0,1),*[faced('back','run',a) for a in q],faced('back','fist')],
     [ride_back(0),ride_back(1),lateral('ride',0,0),lateral('ride',0,1)]]
    for j,r in enumerate(rows):
        for i,c in enumerate(r): s.paste(c.img(),(i*N,j*N))
    return s
if __name__=='__main__':
    s=sheet(); s.save('ludo.png')
