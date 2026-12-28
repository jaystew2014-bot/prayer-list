import numpy as np, cv2, sys
OUT='/home/claude/pp/site/art/'
rng=np.random.default_rng(27)
def noise(h,w,scales,seed=None):
    r=np.random.default_rng(seed) if seed is not None else rng
    o=np.zeros((h,w),np.float32);t=0
    for s,a in scales:
        n=r.random((max(2,int(h/s)+2),max(2,int(w/s)+2))).astype(np.float32)
        o+=a*cv2.resize(n,(w,h),interpolation=cv2.INTER_CUBIC);t+=a
    return o/t
def deform(p,var,depth):
    for _ in range(depth):
        q=np.roll(p,-1,0);d=q-p;L=np.hypot(d[:,0],d[:,1])
        m=p+d*np.clip(rng.normal(.5,.15,len(p)),.1,.9)[:,None]
        m+=rng.normal(0,1,(len(p),2))*(L*var)[:,None]
        p=np.stack([p,m],1).reshape(-1,2);var*=.88
    return p
def wash(w,h,cx,cy,rx,ry,layers=46,var=.33):
    """layered-polygon watercolour bloom -> 0..1 pigment"""
    a=np.linspace(0,2*np.pi,11)[:-1]
    base=np.stack([cx+rx*np.cos(a)*rng.uniform(.75,1.1,10),cy+ry*np.sin(a)*rng.uniform(.75,1.1,10)],1)
    base=deform(base,var,3)
    acc=np.zeros((h,w),np.float32)
    for i in range(layers):
        m=np.zeros((h,w),np.uint8)
        cv2.fillPoly(m,[deform(base,.30,4).astype(np.int32)],255,cv2.LINE_AA)
        acc+=(1-acc)*(m.astype(np.float32)/255)*.055
    acc/=max(acc.max(),1e-3)
    soft=cv2.GaussianBlur(acc,(0,0),9)
    edge=np.clip(cv2.GaussianBlur(acc,(0,0),2.2)-soft,0,1)*1.5   # pigment pooling at edges
    g=noise(h,w,[(3,.25),(70,1),(190,1.3)])
    out=np.clip(acc*(.38+.75*g)+edge,0,1)
    return out
def stroke(w,h,seed,dry=.5):
    r=np.random.default_rng(seed)
    y=np.arange(h)[:,None]/h; x=np.arange(w)[None,:]/w
    bend=(noise(1,w,[(w/2.2,1)],seed)[0]-.5)*.10
    thick=.40+.035*(noise(1,w,[(w/4,1)],seed+1)[0]-.5)
    yy=y-.5-bend[None,:]
    # bristles: per-row streaks stretched along x
    br=cv2.resize(r.random((h//3,14)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
    fine=cv2.resize(r.random((h//2,40)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
    ends=r.random((h//5+1,1)).astype(np.float32); ends=cv2.resize(ends,(1,h),interpolation=cv2.INTER_CUBIC)
    ends2=r.random((h//6+1,1)).astype(np.float32); ends2=cv2.resize(ends2,(1,h),interpolation=cv2.INTER_CUBIC)
    start=.012+.028*ends2; stop=.93+.06*ends
    edgew=thick+(br-.5)*.10
    body=np.clip((edgew-np.abs(yy))/.012,0,1)
    body*=np.clip((x-start)/.004,0,1)*np.clip((stop-x)/.006,0,1)
    dryness=np.clip((x-.50)/.5,0,1)**1.7*dry
    near=np.clip((np.abs(yy)/edgew-.72)/.28,0,1)*.55*dry
    gaps=.55*br+.45*fine
    ink=np.clip((gaps-(dryness*.62+near*.5))/.10+.25,0,1)
    a=body*ink
    a*=.90+.10*fine
    return cv2.GaussianBlur(a.astype(np.float32),(0,0),.7)
def splat(s,seed):
    r=np.random.default_rng(seed); m=np.zeros((s,s),np.uint8);c=s/2
    n=220;a=np.linspace(0,2*np.pi,n,endpoint=False)
    rad=np.full(n,s*.23)
    for _ in range(13):
        k=r.uniform(0,2*np.pi);wd=r.uniform(.05,.13);ht=r.uniform(.05,.21)*s
        d=np.angle(np.exp(1j*(a-k)));rad+=ht*np.exp(-(d/wd)**2)
    rad+=s*.012*np.sin(a*9+r.uniform(0,6))
    pts=np.stack([c+rad*np.cos(a),c+rad*np.sin(a)],1)
    cv2.fillPoly(m,[pts.astype(np.int32)],255,cv2.LINE_AA)
    for _ in range(75):
        k=r.uniform(0,2*np.pi);d=s*(.27+.22*r.random()**.8);q=max(1.5,s*.021*r.random()**2.2)
        p=(int(c+d*np.cos(k)),int(c+d*np.sin(k)))
        cv2.ellipse(m,p,(int(q*r.uniform(1,2))+1,int(q)+1),np.degrees(k),0,360,255,-1,cv2.LINE_AA)
    f=cv2.GaussianBlur(m,(0,0),s/190).astype(np.float32)/255
    return np.clip((f-.42)/.16,0,1)
def save_mask(name,a,q=80):
    im=np.full((*a.shape,4),255,np.uint8);im[...,3]=(np.clip(a,0,1)*255).astype(np.uint8)
    cv2.imwrite(OUT+name+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,q])
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(5,3,1)],np.float32)/255  # BGR
PLUM,ROSE,GOLD,TEAL,IVORY=map(hexc,['#432B55','#B85C78','#D9AC57','#467E76','#F8F1E5'])
W,H=1920,1080
def weave():
    y,x=np.mgrid[0:H,0:W].astype(np.float32)
    n=noise(H,W,[(2,1),(5,.6)],5)
    return (np.sin(x*np.pi/2.5)*np.sin(y*np.pi/2.5))*.012+(n-.5)*.045
WV=weave()
def paint(base,spots):
    im=np.ones((H,W,3),np.float32)*base
    for col,cx,cy,rx,ry,st in spots:
        hh,ww=H//2,W//2
        m=wash(ww,hh,cx*ww,cy*hh,rx*ww,ry*ww)
        m=cv2.resize(m,(W,H),interpolation=cv2.INTER_CUBIC)[...,None]*st
        im*=1-m*(1-col)            # multiply: pigment on paper
    return im
def paintdark(base,spots):
    im=np.ones((H,W,3),np.float32)*base
    for col,cx,cy,rx,ry,st in spots:
        hh,ww=H//2,W//2
        m=cv2.resize(wash(ww,hh,cx*ww,cy*hh,rx*ww,ry*ww),(W,H),interpolation=cv2.INTER_CUBIC)[...,None]*st
        im=im*(1-m)+col*m
    return im
def spatter(im,cols,zone,n,seed):
    r=np.random.default_rng(seed); u=(np.clip(im,0,1)*255).astype(np.uint8)
    for _ in range(n):
        zx0,zy0,zx1,zy1=zone[r.integers(len(zone))]
        c=(cols[r.integers(len(cols))]*255).tolist();q=int(2+13*r.random()**4)
        cv2.circle(u,(int(W*r.uniform(zx0,zx1)),int(H*r.uniform(zy0,zy1))),q,c,-1,cv2.LINE_AA)
    return u
def save(name,im,q=84):
    if im.dtype!=np.uint8: im=(np.clip(im,0,1)*255).astype(np.uint8)
    f=im.astype(np.float32)/255+WV[...,None]
    cv2.imwrite(OUT+name+'.jpg',(np.clip(f,0,1)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,q])
what=sys.argv[1:] or ['m','b']
if 'm' in what:
    for i in range(4): save_mask(f'stroke{i+1}',stroke(1400,300,40+i*7,dry=[.55,.75,.45,.9][i]))
    for i in range(3): save_mask(f'splat{i+1}',splat(1000,70+i))
    for i in range(3): save_mask(f'wash{i+1}',wash(900,700,450,350,250,190))
if 'b' in what:
    edge=[(0,0,.2,.2),(.84,0,1,.28),(0,.82,.2,1),(.82,.82,1,1)]
    im=paint(IVORY,[(ROSE,.03,.10,.17,.15,.85),(GOLD,.20,-.02,.15,.09,.9),(PLUM,-.02,.62,.10,.17,.8),(TEAL,.10,1.0,.17,.11,.85),(TEAL,.99,.08,.12,.13,.8),(GOLD,.99,.42,.08,.13,.8),(ROSE,.99,.92,.15,.15,.85),(PLUM,.80,1.05,.16,.09,.8)])
    save('bg-hero',spatter(im,[ROSE,GOLD,TEAL,PLUM],edge,90,3))
    im=paint(IVORY,[(GOLD,.99,.04,.15,.12,.8),(ROSE,1.0,.30,.09,.12,.7),(TEAL,-.01,1.0,.15,.12,.7)])
    save('bg-a',spatter(im,[GOLD,ROSE,TEAL],[(.82,0,1,.35),(0,.8,.16,1)],40,4))
    im=paint(IVORY,[(TEAL,.0,.02,.14,.12,.75),(PLUM,1.0,1.0,.16,.13,.75),(ROSE,.82,1.04,.12,.08,.7)])
    save('bg-b',spatter(im,[TEAL,PLUM,ROSE],[(0,0,.18,.25),(.8,.82,1,1)],40,5))
    D=PLUM*.72
    im=paintdark(D,[(ROSE,.02,.05,.19,.15,.55),(GOLD,.99,1.0,.17,.13,.6),(TEAL,.0,1.0,.16,.12,.5),(ROSE*.8,.98,.04,.15,.12,.45)])
    save('bg-dark',spatter(im,[GOLD,ROSE],[(0,0,.2,.2),(.82,.8,1,1),(.85,0,1,.18)],55,6))
    # worship: quiet watercolour dawn
    y=np.linspace(0,1,H)[:,None]; n=noise(H,W,[(500,1),(180,.6),(60,.25)],9)
    t=np.clip(y+(n-.5)*.42,0,1)
    stops=[(0,PLUM*.62),(.38,PLUM*.95),(.62,ROSE*.82),(.83,GOLD*.98+.02),(1,IVORY*.98)]
    im=np.zeros((H,W,3),np.float32)
    for c in range(3): im[...,c]=np.interp(t,[s[0] for s in stops],[s[1][c] for s in stops])
    for cy,rx,st in[(.70,.30,.35),(.82,.36,.4),(.60,.22,.25)]:
        m=cv2.resize(wash(W//2,H//2,rng.uniform(.25,.75)*W/2,cy*H/2,rx*W/2,.045*W/2),(W,H))[...,None]*st
        im=im*(1-m)+(IVORY*.6+GOLD*.4)*m
    im+= (noise(H,W,[(3,1),(24,1)],11)[...,None]-.5)*.035
    save('bg-worship',im,86)
