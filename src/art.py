from PIL import Image
P=dict(k='#231726',h='#3d2125',m='#5c3227',l='#7f4a30',n='#a96c40',f='#f8c79b',p='#e0a079',e='#2b1a2c',w='#fffaf0',t='#c9c3d6',s='#62c6ef',b='#2f8acb',d='#1d5490',a='#66733a',v='#8f9a55',u='#454f2b',g='#ffd24a',r='#f29a86',o='#b4484a')
FH="""
.........kkk
.......kkmll
......kmmlnn
.....kmmlnnl
....khmllllm
....khmllmmm
...khmmlmmmm
...khmmmmmhf
...khmmmhfff
...khmmhffff
...khmhfeeff
...khmhfeeff
...khmgfeeff
...khmgrffff
...khmhkpffo
...khmmhkppp
...khmmhhkpf
...khmlhsbpf
...khmlhssbp
...khmlhssss
...khmlhsbss
...kkhmhsbss
...kfkhksbss
...kfpkkbbss
...kfpkkdbbb
....kkkuuaaa
......kuaavv
......kuaavu
......kuavak
......kuavak
......kuaauk
......kkwwtk
.....kwwwttk
.....kkkkkkk""".split()
BH="""
.........kkk
.......kkmll
......kmmlll
.....kmmllnn
....khmllnnn
....khmlnnll
...khmmlllll
...khmmllmll
...khmmlmmlm
...khmmlmmlm
...khmmlmmlm
...khhmlmmlm
...khhmmlmmm
...khhmmlmmh
...khhmmlmmh
...khhmmlmmh
....khmmmlmh
..kkkhmmmlmh
..kbskhmmlmh
..kssbkhmlmm
..kfkskhmmlm
..kfkbskhmmm
..kfpkbbkhhm
...kfpkbbkkh
....kkkdbbdk
......kuuakk
......kuaavv
......kuaavu
......kuavak
......kuavak
......kuaauk
......kkwwtk
.....kwwtttk
.....kkkkkkk""".split()
S="""
........kkkkkkk.........
......kkmmmmmmmkk.......
.....kmmlllllllmmk......
....kmmlnnnnllllmmk.....
....khmlnnlllllmmmhk....
...khmmlllllmmmmmmhk....
...khmmllmmmmmmmmffk....
...khmmlmmmmmmmhfffk....
...khmmlmmmmmmhffffk....
...khmmlmmlmmhfffffk....
...khmmlmmlmmhffeeffk...
...khmmlmmlmhfffeeffk...
...khmmlmmlmhpgfeeffk...
...khhmlmmlmhpgfrrfk....
...khhmmlmmlmhkpfffk....
...khhmmlmmlmhhkppok....
....khmmlmmlmmhkkkk.....
....khmmmlmmlmhkpfk.....
.....khmmlmmlmhsbpsk....
.....khmmmlmmhssbssk....
......khmmlmmhssbsssk...
......khmmmlmhkssbssk...
.......khmmlhkkffbssk...
.......kkhmmhkpffbssk...
........kkhhkkkpfdbbk...
.........kkk.kukkaavk...
.............kuaaavvk...
.............kuaaavk....
.............kuaaavk....
.............kuaaavk....
.............kuaaauk....
.............kkwwwwk....
.............kwwwtttk...
.............kkkkkkkk...""".split()
SW="""
.........kkk.kukkaavk...
............kuaaaavvk...
...........kuaaukaavk...
..........kuaauk.kaavk..
.........kuaauk...kaavk.
........kwwauk....kaauk.
........kwwwk.....kwwwk.
.........ktwk.....kwwttk
..........kk......kkkkkk""".split()
def mir(h):return [r+r[::-1] for r in h]
def put(g,y,x,s):
    r=g[y];g[y]=r[:x]+s+r[x+len(s):]
front=mir(FH); 
# frangia laterale: riga a sinistra, ciuffo che scende verso destra
for y,x,s in [(4,9,'llnnllm'),(5,9,'mhllllm'),(6,8,'mhfmmlll'),(7,8,'hfffhmml'),(8,8,'fffffhmm'),(9,8,'ffffffhm'),(14,10,'foof')]: put(front,y,x,s)
back=mir(BH)
for y in range(8,23):  # ciocche non speculari
    r=back[y]; back[y]=r[:12]+{'l':'m','m':'m'}.get(r[12],r[12])+r[13:]
for y,x,s in [(5,14,'lnnm'),(9,13,'lmmm'),(13,14,'mlm')]: put(back,y,x,s)
side=S[:]
for n,g in(('front',front),('back',back),('side',side)):
    assert len(g)==34 and all(len(r)==24 for r in g),(n,len(g),[(i,len(r)) for i,r in enumerate(g) if len(r)!=24])
def lift(g,left):  # un piede alzato
    o=g[:]; c=(0,12) if left else (12,24)
    for y in range(28,34):
        src=g[y+2][c[0]:c[1]] if y+2<34 else '.'*12
        o[y]=(src+g[y][12:]) if left else (g[y][:12]+src)
    return o
side1=side[:25]+SW; side2=side[:25]+[r for r in SW]
assert all(len(r)==24 for r in side1) and len(side1)==34
fr=[[front,lift(front,True),lift(front,False)],[side,side1,side],[back,lift(back,True),lift(back,False)]]
# in groppa: gambe larghe
RB="""
.....kuuaakkkkaauuk.....
....kuaavvuuuuvvaauk....
...kuaavuk....kuvaauk...
...kuavuk......kuvauk...
...kuavk........kvauk...
...kwwk..........kwwk...
..kwwtk..........ktwwk..
..kkkk............kkkk..
........................""".split()
RS="""
.........kkk.kukkaaavk..
............kuaaaaaavvk.
............kkuaaaaavvk.
..............kkkkuavvk.
.................kuavk..
.................kuavk..
.................kwwwk..
.................kwwttk.
.................kkkkkk.""".split()
ride=[back[:25]+RB,side[:25]+RS]
assert all(len(r)==24 for g in ride for r in g)
