from base import *; import glob,os,sys,pickle
from scipy.optimize import least_squares
L=sp.load_npz('L.npz'); mean=Vb.mean(0); LMm=L@mean; HM=LMm.mean(0)
codes=[k[0] for k in J['morphs'] if k[1]=='+']
Dm=np.stack([L@morph(c+s) for c in codes for s in '+-'])  # 44
Dv=np.stack([L@(Vb[v]-mean) for v in range(8)])
# controls: farthest point sampling over the landmarks, face features first
ctl=[1,4,61,291,0,17,33,133,263,362,152,234,454,10,172,397,105,334]
while len(ctl)<96:
    d=np.min(np.linalg.norm(LMm[:468,None]-LMm[ctl][None],axis=2),1); ctl.append(int(np.argmax(d)))
SG=.013; PHI=lambda X: np.exp(-((X[:,None]-LMm[ctl][None])**2).sum(2)/2/SG**2); PL=PHI(LMm)
mir=np.array([int(np.argmin(np.linalg.norm(LMm-q*[-1,1,1],axis=1))) for q in LMm])
# jaw opening as a per-photo nuisance
JW=np.zeros(nF); 
for k in range(4): JW+=np.where(A['sidx'].reshape(-1,4)[:nF,k]==6,A['skw'].reshape(-1,4)[:nF,k]/255.,0)
import json as _j
jawp=np.array([0,1.655,.075]); 
def outw(): # landmark jaw weight through nearest skin vertex
    X=OUT@mean; m=A['mat'][:nF]==0; I=np.where(m)[0]; return np.array([JW[I[np.argmin(np.linalg.norm(X[I]-q,axis=1))]] for q in LMm])
jl=outw(); r_=LMm-jawp; EJ=np.c_[0*jl,-r_[:,2],r_[:,1]]*jl[:,None]*.17
oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
W=np.ones(478); W[[10,338,297,332,284,251,54,103,67,109,21]]=.25; W[oval[7:29]]=1.3; W[468:]=1.5
for i in [33,133,159,145,263,362,386,374,1,2,98,327,61,291,13,14,0,17,70,63,105,66,107,300,293,334,296,336]: W[i]=2.0
INNER=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]; W[INNER]=.05
def rot(a): 
    x,y,z=a; cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z); return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
def pose(X,Y,w,p0):
    def f(p): return (((X-HM)@rot(p[:3]).T)[:,:2]*p[3]+p[4:6]-Y[:,:2]).ravel()*np.repeat(np.sqrt(w),2)
    return least_squares(f,p0,loss='soft_l1',f_scale=.0025).x
def gather(id):
    out=[]
    for f in sorted(glob.glob(f'ph/{id}/[0-9].jpg')):
        c=f[:-4]+'.pk'
        if os.path.exists(c): r=pickle.load(open(c,'rb'))
        else:
            im=load(f); r=run(im) if im is not None else []; r.sort(key=lambda o:-o['eye']); r=r[:3]
            for o in r: 
                P=o['P']; R=int(o['eye']*1.75); x,y=P[:,:2].mean(0).astype(int); y-=R//5; o['crop']=cv2.resize(cv2.copyMakeBorder(im,R,R,R,R,cv2.BORDER_CONSTANT)[max(0,y):y+2*R,max(0,x):x+2*R],(360,360),interpolation=cv2.INTER_AREA)
            pickle.dump(r,open(c,'wb'))
        if r and r[0]['eye']>42 and abs(r[0]['yaw'])<34 and abs(r[0]['pitch'])<24 and (len(r)<2 or r[1]['eye']<r[0]['eye']*.7): o=r[0]; o['f']=f; out.append(o)
    if len(out)>1: # near-identical duplicates count once
        k=[]; 
        for o in out:
            if all(abs(o['yaw']-q['yaw'])>.6 or abs(o['pitch']-q['pitch'])>.6 for q in k): k.append(o)
        out=k
    return out
def solve(id,verbose=False,lam=(3e-6,2.2e-6,6e-6)):
    ph=gather(id)
    if not ph: return None
    obs=[]
    for o in ph:
        P=o['P'].copy(); P[:,1]*=-1; P[:,2]*=-1; s=.0865/o['eye']/max(.75,np.cos(np.radians(o['yaw']))); P=(P-P[:468].mean(0))*s; b=o['b']; sm=(b['mouthSmileLeft']+b['mouthSmileRight'])/2; q=min(1,o['eye']/120)*np.exp(-(o['yaw']/22)**2)*(1-.6*sm)*(1-.4*min(1,b['jawOpen']*2)); 
        df=o['f'][:-4]+'.bias.npy'
        if os.path.exists(df): P[:,:2]+=np.load(df)
        elif os.path.exists('bias.npy'): P[:,:2]+=np.load('bias.npy')
        obs.append(dict(Y=P,q=q,sm=sm,jo=b['jawOpen'],p=np.array([-np.radians(o['pitch'])*0,np.radians(o['yaw']),0,1,0,0]),j=0.,f=o['f']))
    q=np.array([o['q'] for o in obs]); q/=q.max(); keep=q>.12; obs=[o for o,k in zip(obs,keep) if k]; q=q[keep]; q/=q.sum()
    nv,nm,nc=8,44,96*3; X=LMm.copy(); x=np.zeros(nv+nm+nc)
    Bs=np.concatenate([Dv.reshape(8,-1),Dm.reshape(44,-1),np.einsum('ik,cd->kcid',PL,np.eye(3)).reshape(nc,-1)]).T.reshape(478,3,-1)
    mouth=np.zeros(478); mouth[[61,291,0,17,13,14,37,39,40,185,267,269,270,409,146,91,181,84,314,405,321,375,78,95,88,178,87,317,402,318,324,308,191,80,81,82,312,311,310,415]]=1
    for it in range(7):
        M=[];Y=[]
        for o,qq in zip(obs,q):
            Xo=X+EJ*o['j']; far=np.ones(478); yw=o['p'][1]
            for i in oval: far[i]=np.clip(1-abs(yw)*1.9*(1 if LMm[i,0]*yw<0 else .4),.05,1)
            w=W*far*(1-.6*mouth*min(1,o['sm']*1.6)); o['p']=pose(Xo,o['Y'],w,o['p']); R=rot(o['p'][:3])*o['p'][3]
            # observation back in head space: full xy, weak z
            t=np.c_[o['Y'][:,:2]-o['p'][4:6],o['Y'][:,2]-np.average(o['Y'][:,2],weights=w)+np.average(((Xo-HM)@R.T)[:,2],weights=w)]; Rw=np.array([1,1,.22])
            # jaw nuisance
            Ei=np.einsum('ab,ib->ia',R,EJ); res=t-((Xo-HM)@R.T); g=w[:,None]*Rw**2; o['j']=float(np.clip(o['j']+(g*Ei*res).sum()/((g*Ei*Ei).sum()+1e-4),-.15,1.8)); 
            sw=np.sqrt(w*qq/478)[:,None]*Rw; M.append((np.einsum('ab,ibk->iak',R,Bs)*sw[:,:,None]).reshape(478*3,-1)); Y.append(((t-(LMm-HM+EJ*o['j'])@R.T)*sw).ravel())
        sy=np.sqrt(.5/478); S0=(Bs[:,0]+Bs[mir][:,0])*sy; S1=(Bs[:,1]-Bs[mir][:,1])*sy; S2=(Bs[:,2]-Bs[mir][:,2])*sy; M+=[S0,S1,S2]; Y+=[np.zeros(478)]*3
        for a_,b_ in((13,14),(82,87),(312,317),(81,178),(311,402),(80,88),(310,318)): M.append((Bs[a_]-Bs[b_])[1:2]*.8); Y.append(np.zeros(1))  # lips closed at rest
        rg=np.sqrt(np.r_[np.full(nv,lam[0]),np.full(nm,lam[1]),np.full(nc,lam[2]/ (.01**2)*.35)]); 
        # small positive-only pressure on +/- targets by clipping
        Mx=np.vstack(M+[np.diag(rg)]); Yx=np.concatenate(Y+[np.zeros(len(rg))]); lo=np.r_[np.full(nv,-.6),np.zeros(nm),np.full(nc,-.02)]; hi=np.r_[np.full(nv,1.),np.full(nm,1.35),np.full(nc,.02)]
        from scipy.optimize import lsq_linear
        x=lsq_linear(Mx,Yx,(lo,hi),max_iter=60).x if it in(3,6) else np.clip(np.linalg.lstsq(Mx,Yx,rcond=None)[0],lo,hi); X=LMm+Bs@x
    e=[]; 
    for o in obs: e.append(np.linalg.norm((((X+EJ*o['j'])-HM)@rot(o['p'][:3]).T*o['p'][3])[:,:2]+o['p'][4:6]-o['Y'][:,:2],axis=1).mean()*1000)
    e0=np.linalg.norm((((LMm+EJ*obs[0]['j'])-HM)@rot(obs[0]['p'][:3]).T*obs[0]['p'][3])[:,:2]+obs[0]['p'][4:6]-obs[0]['Y'][:,:2],axis=1).mean()*1000
    return dict(x=x,X=X,obs=obs,q=q,err=e,err0=e0)
if __name__=='__main__':
    for id in sys.argv[1:]:
        s=solve(id); 
        if s: print(id,'photos',len(s['obs']),'q',np.round(s['q'],2),'err mm',np.round(s['err'],2),'mean-head err',round(s['err0'],2),'jaw',[round(o['j'],2) for o in s['obs']]); x=s['x']; print('  blend',np.round(x[:8],2),'\n  tw',{c:round(x[8+2*i]-x[9+2*i],2) for i,c in enumerate(codes)},'\n  rbf max mm',round(np.abs(x[52:]).max()*1000,1),'resid',round(np.linalg.norm(PL@x[52:].reshape(96,3),axis=1).mean()*1000,2))
