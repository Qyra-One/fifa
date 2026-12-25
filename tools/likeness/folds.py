# shared crease map in mean-head directions: r smile folds and lip corners, g forehead and frown lines, b lids, eye bags, socket shade
from maps import *
S=6; W_,H_=TW*S,TH*S; D=dirs(LMm)*S
def line(pts,w,a=1.):
    m=np.zeros((H_,W_),'f4'); P=D[pts]if not isinstance(pts,np.ndarray) else pts
    from scipy.interpolate import splprep,splev
    k=min(3,len(P)-1); t,_=splprep(P.T,s=0,k=k); u=np.linspace(0,1,160); q=np.array(splev(u,t)).T; big=np.zeros((H_,W_),'f4')
    for v,(x,y) in zip(u,q): big=np.maximum(big,0)
    for i in range(len(q)-1): cv2.line(m,tuple(int(z*16) for z in q[i]),tuple(int(z*16) for z in q[i+1]),float(np.sin(np.pi*(.08+.84*u[i]))**.6*a),max(1,int(w)),cv2.LINE_AA,4)
    return m
def soft(m,s): return cv2.GaussianBlur(m,(0,0),s)
def crease(m,s): a=soft(m,s); return a/max(a.max(),1e-6)
R=np.zeros((H_,W_),'f4'); G=R.copy(); B=R.copy()
for L_ in ([98,203,206,216,212],[327,423,426,436,432]): R=np.maximum(R,crease(line(L_,5),3.2)*.9+crease(line(L_,14),11)*.35)
for L_ in ([61,146+0,43],[291,375,273]): R=np.maximum(R,crease(line([L_[0],L_[2]],4),3)*.55)
R=np.maximum(R,crease(line([84,17,314][0:3],8),7)*0)
fy=lambda f,dx:np.array([[ (1-f)*D[a]+f*D[b] for a,b in ((dx[i])) ] for i in range(1)])[0]
up=[(70,71),(63,68),(105,104),(66,69),(107,108),(9,151),(336,337),(296,299),(334,333),(293,298),(300,301)]
rng=np.random.default_rng(3)
for f,a in ((.55,.7),(.95,1.),(1.38,.9),(1.8,.6)):
    p=np.array([(1-f)*D[x]+f*D[y] for x,y in up]); p[:,1]+=rng.normal(0,1.6,len(p)); G=np.maximum(G,crease(line(p,4),3.0)*a)
for a_,b_ in ((107,55),(336,285)):
    c=np.stack([.55*D[107 if a_==107 else 336]+.45*D[9],.55*D[a_]*0+.5*(D[9]+D[8])*.45+.55*D[b_]]); G=np.maximum(G,crease(line(c,5),3.4)*.95)
for L_ in ([133,56,28,27,29,30,247,130],[362,286,258,257,259,260,467,359]): B=np.maximum(B,crease(line(L_,3),2.0)*.9)
for L_ in ([133,112,232,231,230,229,228],[362,341,452,451,450,449,448]): B=np.maximum(B,crease(line(L_,3),3.0)*.45+crease(line(L_,12),10)*.25)
sm_=crease(line([78,95,88,178,87,14,317,402,318,324,308],4),2.2); R=np.maximum(R,sm_); G=np.maximum(G,sm_)
im=np.stack([R,G,B],-1); im*= (~cv2.resize(EYE.astype('u1'),(W_,H_)).astype(bool))[...,None]
from PIL import Image as I; I.fromarray(np.round(im[::-1].clip(0,1)*255).astype('u1')).save('../../public/assets/folds.webp',quality=86,method=6); print(im.shape,os.path.getsize('../../public/assets/folds.webp')); cv2.imwrite('../m.png',np.round(im[::-1,:,::-1]*255))
