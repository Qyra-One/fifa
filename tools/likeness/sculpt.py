# heads for players without a usable picture: hand-written target proportions in millimetres, applied to the average of the measured heads
from pack import *
S=json.load(open('sculpt.json'))
sym=lambda X:(X+X[mir]*[-1,1,1])/2
def ws(X,ix,s): return np.exp(-(((X[:,None]-X[ix][None])**2).sum(2)/2/s**2)).max(1)
sgn=lambda X:np.sign(X[:,0])*np.clip(np.abs(X[:,0])/.004,0,1)
def meas(X):
    e=lambda a,b:np.linalg.norm(X[a]-X[b])*1000; y=lambda a:X[a][1]*1000
    return dict(ipd=abs(X[468][0]-X[473][0])*1000,temple=e(21,251),cheek=e(234,454),jaw=e(172,397),jaw2=e(136,365),chinw=e(149,378),alar=e(64,294),bridge=e(193,417),mouth=e(61,291),ulip=y(0)-y(13),llip=y(14)-y(17),eyew=e(33,133),eyeo=y(159)-y(145),tilt=y(33)-y(133),brow=y(105)-y(159),arch=y(105)-y(107),nose=y(168)-y(2),phil=y(2)-y(0),chin=y(17)-y(152),fore=y(10)-y(168))
def vwarp(X,ks,ds): # piecewise vertical stretch through the given landmark heights
    h=np.array([X[k][1] for k in ks]); o=np.argsort(h); X=X.copy(); X[:,1]+=np.interp(X[:,1],h[o],np.array(ds)[o]); return X
def sculpt(M,t):
    X=sym(M)
    for it in range(30):
        m=meas(X); g=lambda k:(t[k]-m[k])/1000*.6 if k in t else 0.
        # heights: nose bridge fixed
        dn=-g('nose'); du=dn-g('phil'); dl=du-g('ulip')-g('llip'); X=vwarp(X,[10,168,2,0,17,152],[g('fore'),0,dn,du,dl,dl-g('chin')])
        # outline widths by height, carried mostly by the sides of the face
        rows=[(21,'temple'),(234,'cheek'),(172,'jaw'),(136,'jaw2'),(149,'chinw')]; h=np.array([X[a][1] for a,_ in rows])[::-1]; hw=np.array([abs(X[a][0]) for a,_ in rows])[::-1]; d=np.array([g(k)/2 for _,k in rows])[::-1]; hh=np.interp(X[:,1],h,hw); X[:,0]+=np.sign(X[:,0])*np.interp(X[:,1],h,d)*np.clip(np.abs(X[:,0])/hh,0,1.15)**2
        s=sgn(X)
        def mv(ix,dx,dy,sg,dz=0): 
            w=ws(X,ix,sg); X[:,0]+=s*dx*w; X[:,1]+=dy*w; X[:,2]+=dz*w
        mv([64,294,98,327],g('alar')/2,0,.007); mv([193,417],g('bridge')/2,0,.006); mv([61,291],g('mouth')/2,0,.011)
        mv([468,473],g('ipd')/2,0,.013); mv([33,263],g('eyew')*.6,g('tilt'),.006); mv([133,362],-g('eyew')*.4,0,.005)
        up=[160,159,158,385,386,387]; lo=[144,145,153,380,374,373]; mv(up,0,g('eyeo')*.6,.0035); mv(lo,0,-g('eyeo')*.4,.0035)
        mv([70,63,105,66,107,300,293,334,296,336],0,g('brow'),.010); mv([107,336,55,285],0,-g('arch')*.8,.008)
        mv([13,82,312,81,311,14,87,317],0,0,.004)
        X=sym(X)
        # lip split: keep the mouth line where the upper and lower targets put it
        c=(X[13]+X[14])/2; ty=X[0][1]-(t.get('ulip',m['ulip'])/1000); w=ws(X,[13,14,78,308,82,312],.004); X[:,1]+=(ty-c[1])*w*.5
    s=sgn(X)
    for ix,dx,dy,dz,sg in t.get('push',[]): w=ws(X,ix+[int(mir[i]) for i in ix],sg/1000); X+=np.c_[s*dx*w,dy*w,dz*w]/1000
    return sym(X)
def solvex(X):
    nv,nm,nc=8,44,288; Bs=np.concatenate([Dv.reshape(8,-1),Dm.reshape(44,-1),np.einsum('ik,cd->kcid',PL,np.eye(3)).reshape(nc,-1)]).T.reshape(478,3,-1); w=np.sqrt(np.maximum(W,.3)/478)[:,None]*np.array([1,1,.7]); A_=(Bs*w[:,:,None]).reshape(1434,-1); b=((X-LMm)*w).ravel(); lam=(2.5e-7,1.6e-7,4.5e-7); rg=np.sqrt(np.r_[np.full(nv,lam[0]),np.full(nm,lam[1]),np.full(nc,lam[2]/1e-4*.35)])
    from scipy.optimize import lsq_linear
    lo=np.r_[np.full(nv,-.6),np.zeros(nm),np.full(nc,-.02)]; hi=np.r_[np.full(nv,1.),np.full(nm,1.35),np.full(nc,.02)]; Ex=[];Ey=[]
    for a_,b_ in((13,14),(82,87),(312,317),(81,178),(311,402),(80,88),(310,318)): Ex.append((Bs[a_]-Bs[b_])[1:2]*.8); Ey.append(np.zeros(1))
    return lsq_linear(np.vstack([A_]+Ex+[np.diag(rg)]),np.concatenate([b]+Ey+[np.zeros(len(rg))]),(lo,hi),max_iter=80).x
land=lambda x:LMm+(np.concatenate([Dv.reshape(8,-1),Dm.reshape(44,-1),np.einsum('ik,cd->kcid',PL,np.eye(3)).reshape(288,-1)]).T@x).reshape(478,3)
AZg=np.degrees(np.abs((np.arange(TW)+.5)/TW*2-1)*AZ)[None,:].repeat(TH,0); ELg=np.degrees(EL2).repeat(TW,1) if EL2.shape[1]==1 else np.degrees(EL2)
def smap(t):
    hl=np.array(t['hairline'],float); line=np.interp(AZg,hl[:,0],hl[:,1]); rng=np.random.default_rng(5); n=smooth(rng.normal(0,1,(TH,TW)),1.6); n=n/n.std(); n=(n+n[:,::-1])/2; soft=t.get('soft',2.2); R=np.clip((ELg-line+n*soft*.45)/soft+.5,0,1)*np.clip(HDEF*3+(ELg>20),0,1)
    top=np.clip((ELg-t['fadeEl'][0])/(t['fadeEl'][1]-t['fadeEl'][0]),0,1); side=AZg>40; f=np.where(side,top,1); fd=smooth(f,1.5); R=R*(t['sideDen']+(1-t['sideDen'])*fd)
    L=t['side']+(t['top']-t['side'])*fd; L=L*np.interp(ELg,[30,55,90],[t.get('front',1),1,1])
    b=np.zeros((TH*8,TW*8),'u1'); k=t['brows']
    for a in ([(70,46),(63,53),(105,52),(66,65),(107,55)],[(300,276),(293,283),(334,282),(296,295),(336,285)]):
        U=dirs(LMm[[i for i,_ in a]]); Lw_=dirs(LMm[[j for _,j in a]]); c=(U+Lw_)/2; h=(U-Lw_)/2*np.array(k['th'])[:,None]; c[:,1]+=np.array(k.get('dy',[0]*5)); c[0,0]+=np.sign(c[0,0]-TW/2)*k.get('tail',0); P=np.r_[c+h,(c-h)[::-1]]
        from scipy.interpolate import interp1d
        s=np.linspace(0,4,40); up=np.array([interp1d(range(5),(c+h)[:,q],'quadratic')(s) for q in(0,1)]).T; dn=np.array([interp1d(range(5),(c-h)[:,q],'quadratic')(s) for q in(0,1)]).T; cv2.fillPoly(b,[np.round(np.r_[up,dn[::-1]]*8).astype(int)],255)
    B=smooth(cv2.resize(b,(TW,TH),interpolation=cv2.INTER_AREA)/255.,.45)*k['den']
    d=t.get('beard',{}); q=lambda c:d.get(c,0)/9; fuzz=np.clip(1+.25*n,.4,1.4); F=np.clip(BRD/BRD.max(),0,1)*(BROW<=.05)*np.clip((np.radians(18)-EL2)/.12,0,1)
    G=np.maximum.reduce([B,F*q('F')*fuzz,MOU*q('M'),(CHN*.75+UND).clip(0,1)*q('G')*fuzz,UND*q('J'),SOUL*q('S'),CNR.clip(0,1)*q('C')])*(R<.5)
    return np.stack([R,G,L/75.],-1).clip(0,1)
if __name__=='__main__':
    F=pickle.load(open('full.pkl','rb')); M=np.mean([F[i]['X'] for i in F],0); res={i:dict(F[i],obs=[],q=[]) for i in F}
    for id,t in S.items():
        goal={k:v for k,v in t['mm'].items() if k!='push'}; aim=dict(t['mm']); aim0=dict(aim)
        for _ in range(4): # the head can't follow every nudge, so ask for a little more until the result measures right
            X=sculpt(M,aim); x=solvex(X); got=meas(land(x)); aim.update({k:aim[k]+np.clip(goal[k]-got[k],-3,3)*.8 for k in goal})
        Y=land(x); a,b=meas(X),meas(Y); print(id,'fit mm',round(np.linalg.norm(X-Y,axis=1).mean()*1000,2),{k:(t['mm'][k],round(float(b[k]),1)) for k in t['mm'] if k!='push' and abs(t['mm'][k]-b[k])>.8}); x=x/GAIN; res[id]=dict(x=x,X=Y,map=smap(t),tone=t['tone'],obs=[],q=[])
    write(res)
