from fit import *; import seg as SG_
TW,TH=192,144; C=np.array([0,1.690,.055]); AZ=np.radians(128); E0,E1=np.radians(-72),np.radians(90)
M0=OUT@mean; mt=A['mat'][:nF]; Fq=A['face'].reshape(-1,3).astype(int); Fs=Fq[mt[Fq[:,0]]==0]
# texel -> outermost skin triangle on the mean head
def raster():
    f='rast.npz'
    if os.path.exists(f): z=np.load(f); return z['t'],z['b']
    u=(np.arange(TW)+.5)/TW*2-1; v=(np.arange(TH)+.5)/TH; az,el=np.meshgrid(u*AZ,E0+(E1-E0)*v); D=np.stack([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)],-1).reshape(-1,3); P=M0[Fs]; o=C-P[:,0]; e1=P[:,1]-P[:,0]; e2=P[:,2]-P[:,0]; T_=np.full(len(D),-1); Bc=np.zeros((len(D),3)); q=np.cross(o,e1)
    for i,d in enumerate(D):
        h=np.cross(d,e2); a=(e1*h).sum(1); a=np.where(np.abs(a)<1e-14,1e-14,a); s=(o*h).sum(1)/a; w=(q@d)/a; t=(e2*q).sum(1)/a; ok=(s>=-1e-4)&(w>=-1e-4)&(s+w<=1.0002)&(t>0)
        if ok.any(): k=np.where(ok)[0]; k=k[np.argmax(t[k])]; T_[i]=k; Bc[i]=[1-s[k]-w[k],s[k],w[k]]
    np.savez(f,t=T_,b=Bc); return T_,Bc
RT,RB=raster(); RV=RT>=0
def surf(X): return (X[Fs[RT]]*RB[:,:,None]).sum(1)
def fullB(x):
    B=mean+np.einsum('v,vij->ij',x[:8],Vb-mean); 
    for i,c in enumerate(codes):
        for j,s in enumerate('+-'):
            if x[8+2*i+j]: B=B+morph(c+s)*x[8+2*i+j]
    return B+PHI(mean)@x[52:].reshape(96,3)
bd_=surf(np.c_[A['beard'][:nF]/255.,A['hairm'][:nF]/255.,A['ao'][:nF]/255.]); lm_=surf(M0)
el=(np.arange(TH)+.5)/TH; 
def grid(a): return a.reshape(TH,TW)
def smooth(a,s): return cv2.GaussianBlur(a.astype('f4'),(0,0),s)
brow=np.zeros(TH*TW)
def dirs(P): d=P-C; r=np.linalg.norm(d,axis=1); return np.c_[(np.arctan2(d[:,0],d[:,2])/AZ+1)/2*TW,(np.arcsin(d[:,1]/r)-E0)/(E1-E0)*TH]
_b=np.zeros((TH,TW),'u1')
for poly in ([70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276]): cv2.fillPoly(_b,[np.round(dirs(LMm[poly])).astype(int)],255)
BROW=smooth(cv2.dilate(_b,np.ones((7,9),'u1'))/255.,1.0)
_e=np.zeros((TH,TW),'u1')
for poly in ([33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],[263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249]): cv2.fillPoly(_e,[np.round(dirs(LMm[poly])).astype(int)],255)
EYE=cv2.dilate(_e,np.ones((5,7),'u1'))>0
_l=np.zeros((TH,TW),'u1'); cv2.fillPoly(_l,[np.round(dirs(LMm[[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]])).astype(int)],255); LIP=cv2.dilate(_l,np.ones((3,3),'u1'))>0
_az=np.abs(np.arctan2(lm_[:,0],lm_[:,2]-C[2])).reshape(TH,TW); _el=np.degrees(E0+(E1-E0)*(np.arange(TH)+.5)/TH)[:,None]
NOSTR=np.zeros((TH,TW),'u1'); cv2.fillPoly(NOSTR,[np.round(dirs(LMm[[64,98,97,2,326,327,294,4]])).astype(int)],255); NOSTR=NOSTR>0
BRD0=smooth(cv2.dilate((grid(bd_[:,0])>.02).astype('u1'),np.ones((13,13),'u1'))*1.,1.5)
_mo=np.zeros((TH,TW),'u1'); cv2.fillPoly(_mo,[np.round(dirs(LMm[[2,326,327,391,410,291,409,270,269,267,0,37,39,40,185,61,186,165,98,97]])).astype(int)],255); _ny=dirs(LMm[[2]])[0,1]; _mo=(_mo>0)&(np.arange(TH)[:,None]<_ny-.6)
BRD=smooth(cv2.dilate((grid(bd_[:,0])>.05).astype('u1'),np.ones((9,9),'u1'))*1.,1.5)*(1-_mo)+_mo*1.; BRD=BRD*(~LIP)*(~NOSTR|_mo)*np.clip((_el+66)/5,0,1)*np.clip((1.42-_az)/.08,0,1); HDEF=grid(bd_[:,1])
EL2=np.radians(_el)
SHAPE=json.load(open('beard.json')) if os.path.exists('beard.json') else {}
def _pg(ix,grow=0,blur=1.4):
    m=np.zeros((TH,TW),'u1'); cv2.fillPoly(m,[np.round(dirs(LMm[ix])).astype(int)],255)
    if grow: m=cv2.dilate(m,np.ones((grow,grow),'u1'))
    return smooth(m/255.,blur)*(~LIP)
MOU=_pg([98,97,2,326,327,391,322,410,291,409,270,269,267,0,37,39,40,185,61,186,92,165],0,1.0); CHN=_pg([17,314,405,321,375,335,406,418,424,431,262,428,199,208,32,211,204,194,182,106,43,146,91,181,84],0,1.3); UND=_pg([199,428,262,369,396,175,171,140,32,208],3,1.6); SOUL=_pg([17,84,83,18,313,314],1,.8); CNR=_pg([61,146,43,106,204,212,57],1,1.)+_pg([291,375,273,335,424,432,287],1,1.)
def shape(id,g):
    c=SHAPE.get(id)
    if not c: return g
    b=g*(BROW>.05); k=lambda ch:int(c[c.index(ch)+1])/9 if ch in c else 0  # M moustache G goatee J chin line S soul patch C corners F measured rest
    return np.maximum.reduce([b,g*(BROW<=.05)*k('F'),MOU*k('M'),(CHN*.75+UND).clip(0,1)*k('G'),UND*k('J'),SOUL*k('S'),CNR.clip(0,1)*k('C')])
def lin(c): c=c/255.; return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
def maps(id,s):
    B=fullB(s['x']); X=OUT@B; P=surf(X); N=np.zeros_like(X); fn=np.cross(X[Fs[:,1]]-X[Fs[:,0]],X[Fs[:,2]]-X[Fs[:,0]]); [np.add.at(N,Fs[:,k],fn) for k in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; Nt=surf(N); acc=np.zeros((TH*TW,3)); wt=np.zeros(TH*TW); Lacc=[];Lw=[]; cols=[]
    if (Nt*(P-C)).sum(1).mean()<0: Nt=-Nt
    for o,q in zip(s['obs'],s['q']):
        im=load(o['f']); r=[z for z in pickle.load(open(o['f'][:-4]+'.pk','rb'))][0]; R=rot(o['p'][:3]); k=.0865/r['eye']/max(.75,np.cos(np.radians(r['yaw']))); P0=r['P'].copy(); m0=(P0*[1,-1,-1])[:468].mean(0)
        def px(Q): y=((Q-HM)@R.T)[:,:2]*o['p'][3]+o['p'][4:6]; y=y/k+m0[:2]; return np.c_[y[:,0],-y[:,1]]
        uv=px(P); c=uv[RV].mean(0); e=r['eye']; R0=int(e*2.1); x0,y0=(c-R0).astype(int); pad=cv2.copyMakeBorder(im,R0,R0,R0,R0,cv2.BORDER_REPLICATE)[max(0,y0+R0):y0+3*R0,max(0,x0+R0):x0+3*R0]; S=640/(2*R0); cr=cv2.resize(pad,(640,640),interpolation=cv2.INTER_AREA if S<1 else cv2.INTER_CUBIC); sg=SG_.seg(cr); hair=sg[...,1]; face=np.maximum(sg[...,3],sg[...,2]); inside=lambda y:((y-[x0,y0])*S).astype('f4')
        xy=inside(uv); smp=lambda a: cv2.remap(a.astype('f4'),xy[:,0].reshape(TH,TW),xy[:,1].reshape(TH,TW),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(TH*TW,-1)
        col=lin(smp(cr)); hr=smp(hair)[:,0]; fc=smp(face)[:,0]; nv=(Nt@R.T)[:,2]; vis=np.clip((nv-.12)/.35,0,1)*RV
        # self-occlusion by the far cheek or nose is ignored; ears are masked
        Lm=np.log(col@[.2126,.7152,.0722]+.004); g=lambda a:a.reshape(TH,TW); clean=(vis>.5)&(hr<.15)&(fc>.6)&~EYE.ravel()&~LIP.ravel()&(BROW.ravel()<.05)&(BRD0.ravel()<.05)
        U,Vv=np.meshgrid(np.linspace(-1,1,TW),np.linspace(-1,1,TH)); Q=np.stack([np.ones(TW*TH),U.ravel(),Vv.ravel(),U.ravel()**2,Vv.ravel()**2,(U*Vv).ravel()],1); cf=np.linalg.lstsq(Q[clean],Lm[clean],rcond=None)[0]
        for _ in range(4): rs=Lm-Q@cf; w=np.exp(-(rs/.28)**2)*clean; cf=np.linalg.lstsq(Q*np.sqrt(w)[:,None]+0,Lm*np.sqrt(w),rcond=None)[0]
        Ls=np.clip(Q@cf,np.percentile(Lm[clean],12),np.percentile(Lm[clean],92)); hh=hr>.85; Lh=np.percentile(Lm[hh&(vis>.3)],35) if (hh&(vis>.3)).sum()>60 else np.percentile(Lm[(BROW.ravel()>.6)&(vis>.4)],15); bL=np.percentile(Lm[(BROW.ravel()>.6)&(vis>.4)],12)
        dk=lambda ref:np.clip((Ls-Lm-.10)/np.maximum(Ls-ref-.10,.35),0,1.15); span=float((Ls-Lh)[hh&(vis>.3)].mean()) if (hh&(vis>.3)).sum()>60 else 1.
        H=np.clip((hr-.25)/.5,0,1)*(np.clip(dk(Lh)*1.5+.12,0,1) if span>.55 else 1); fh=dk(min(bL,Ls.mean()-.5))*np.maximum(BROW,BRD).ravel()*(1-np.clip(hr*2,0,1)*(BROW.ravel()<.3)); sk=col[clean]; cols.append((np.median(sk[np.argsort(sk.sum(1))[len(sk)//3:]],0),np.median(col[hh&(vis>.3)],0) if (hh&(vis>.3)).sum()>60 else None,span,np.median(col[(fh>.8)&(vis>.4)],0) if ((fh>.8)&(vis>.4)).sum()>20 else None))
        # hair length from the outline
        ctr=inside(px(np.array([[0,1.715,.05]])+(B-mean).mean(0)))[0]; sk2=inside(px(X[(mt==0)&(M0[:,1]>1.60)&(A['ao'][:nF]>0)&(np.abs(M0[:,0])<.0745)])); th=np.radians(np.arange(-100,101,4)); ln=[]
        for t in th:
            d=np.array([np.sin(t),-np.cos(t)]); w=sk2-ctr; al=w@d; pr=np.abs(w@[d[1],-d[0]]); rk=al[pr<S*e*.05].max(); rr=np.arange(0,320,1.); p=ctr+rr[:,None]*d; hv=cv2.remap(hair.astype('f4'),p[:,0].astype('f4')[:,None],p[:,1].astype('f4')[:,None],cv2.INTER_LINEAR)[:,0]; on=np.where(hv>.5)[0]; ln.append(((rr[on].max() if len(on) else rk)-rk)/S*k)
        ln=np.array(ln); ln[(th>1.25)]=ln[np.argmin(np.abs(th-1.2))]; ln[(th<-1.25)]=ln[np.argmin(np.abs(th+1.2))]; ln=ln*np.interp(np.abs(th),[.8,1.25],[1,.62]); ln=np.convolve(np.pad(ln,1,'edge'),[.25,.5,.25],'valid'); dd=(xy-ctr); ph=np.arctan2(dd[:,0],-dd[:,1]); Lacc.append(np.interp(ph,th,ln)); Lw.append(q)
        w=vis*q; acc[:,0]+=H*w; acc[:,1]+=fh*w; wt+=w; s.setdefault('th',[]).append(ln)
    w=wt[:,None]; o=acc[:,:2]/np.maximum(w,1e-6); conf=np.clip(wt/max(1e-6,np.percentile(wt[wt>0],70)),0,1); G=lambda a:a.reshape(TH,TW); m=lambda a:G(a)[:,::-1]
    out=[]
    for k in range(2):
        a=G(o[:,k]); ca=G(conf); cb=ca[:,::-1]
        if k==1: both=np.minimum(ca,cb)>.35; lo=np.minimum(a,a[:,::-1]); a=np.where(both&(BROW<.05),lo*.85+a*.15,a)
        mx=(a*ca+a[:,::-1]*cb*.5*(1.2-ca))/np.maximum(ca+cb*.5*(1.2-ca),1e-6); c2=np.clip((ca+cb),0,1)
        if k==0: d=np.clip(HDEF*1.4,0,1); mx=mx*c2+d*(1-c2)
        else: mx=mx*c2; mx=np.where(BROW>.05,mx,smooth(mx,1.5)*1.12)
        if k==0: mx=np.maximum(mx,cv2.morphologyEx(cv2.medianBlur(mx.astype('f4'),5),cv2.MORPH_CLOSE,np.ones((9,9),'u1'))*(EL2>.45))
        out.append(smooth(mx,.6))
    Ln=np.average(Lacc,axis=0,weights=Lw); Ln=G(Ln); Ln=np.clip((Ln+Ln[:,::-1])/2,0,.075); 
    out[1]=shape(id,out[1]); R=out[0]; Gc=out[1]; Gc=Gc*(R<.5)+0; return np.stack([R,Gc,Ln/.075],-1).clip(0,1),cols
if __name__=='__main__':
    import warnings; warnings.filterwarnings('ignore'); vis=[]
    for id in sys.argv[1:]:
        s=solve(id,lam=(2.5e-7,1.6e-7,4.5e-7)); m,c=maps(id,s); print(id,'len cm',np.round(np.array(s['th'][0])[::6]*100,1),'skin',np.round(c[0][0],3),'hair',c[0][1] is not None and np.round(c[0][1],3),'span',round(c[0][2],2)); cr=cv2.resize(s['obs'] and pickle.load(open(s['obs'][0]['f'][:-4]+'.pk','rb'))[0]['crop'],(432,432)); vis.append(np.hstack([cr]+[np.dstack([cv2.resize(m[::-1,:,k],(400,432))*255]*3).astype('u1') for k in range(3)]))
    cv2.imwrite('../a.png',cv2.cvtColor(np.vstack(vis),cv2.COLOR_RGB2BGR))
