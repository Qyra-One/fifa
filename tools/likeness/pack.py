from maps import *; import struct,warnings; warnings.filterwarnings('ignore')
PER=5; GAIN=float(os.environ.get('GAIN','1.08'))
def tones(id,s):
    o=s['obs'][int(np.argmax(s['q']))]; r=pickle.load(open(o['f'][:-4]+'.pk','rb'))[0]; im=load(o['f']); P=r['P'][:,:2]; L=lin(im.astype(float)); e=max(1,int(r['eye']/80))
    def poly(ix,n=0):
        m=np.zeros(im.shape[:2],'u1'); cv2.fillPoly(m,[np.round(P[ix]).astype(int)],255); return (cv2.erode(m,np.ones((3,3)),iterations=n) if n else m)>0
    med=lambda m:np.median(L[m],0) if m.sum()>4 else None
    ck=[med(poly([50,101,118,117,123,187])),med(poly([280,330,347,346,352,411])),med(poly([108,151,337,336,9,107]))]; ck=np.median([c for c in ck if c is not None],0); lp=med(poly([61,146,91,181,84,17,314,405,321,375,291,324,318,402,317,14,87,178,88,95],e)); ir=[]
    for c_,q in ((468,[33,160,158,133,153,144]),(473,[362,385,387,263,373,380])):
        rad=np.linalg.norm(P[c_+1]-P[c_]); yy,xx=np.mgrid[:im.shape[0],:im.shape[1]]; d2=(xx-P[c_,0])**2+(yy-P[c_,1])**2; m=(d2<(rad*.85)**2)&(d2>(rad*.45)**2)&poly(q,e)&(yy>P[c_,1]-rad*.2); 
        if m.sum()>6: ir.append(np.percentile(L[m],45,axis=0))
    h=s['col'][0][1]; lum=ck@[.2126,.7152,.0722]; f=lambda a,d:[round(float(v),3) for v in (a if a is not None else d)]
    mt_=json.load(open(f'ph/{id}/meta.json')); return [int(mt_.get('born') or 1998)]+f([ck[0]/ck[1],ck[2]/ck[1]],0)+f(np.clip(lp/ck,.3,1.6) if lp is not None else None,[.87,.55,.72])+f(np.mean(ir,0)/lum if ir else None,[.06,.04,.025])+f(h/lum if h is not None else None,[-1,-1,-1])
def main(ids):
    res={}
    for id in ids:
        c=f'ph/{id}/fit.pk'
        try: s=solve(id,lam=(2.5e-7,1.6e-7,4.5e-7))
        except Exception as e: print(id,'ERR',e); continue
        if not s: print(id,'no usable photo'); continue
        s['map'],s['col']=maps(id,s); s['tone']=tones(id,s); print('   ',s['tone']); res[id]=s; print(id,len(s['obs']),'err',np.round(s['err'],2),'from',round(s['err0'],2),'max rbf',round(np.abs(s['x'][52:]).max()*1000,1),flush=True)
    return res
def generic(res):
    M=np.stack([res[i]['map'] for i in res if i not in('FRA-7','ESP-19')]); R=np.median(M[...,0],0); g=np.mean(M[...,1],0)*(BROW>.05); g=np.clip(g/max(g.max(),1e-6),0,1); b=np.clip(BRD/BRD.max(),0,1)*(BROW<=.05)*np.clip((np.radians(18)-EL2)/.12,0,1); G=np.maximum(g,b*.92)*(R<.5); return dict(map=np.stack([R,G,np.full_like(R,.5)],-1).clip(0,1))
def write(res):
    ids=sorted(res); gen=generic(res); cor=dict(map=np.stack([MOU,(CHN*.75+UND).clip(0,1),(CNR+SOUL).clip(0,1)],-1).clip(0,1)); hd=json.dumps(dict(ids=ids,gen=len(ids),tone=[res[i]['tone'] for i in ids],ctl=[round(float(v),5) for v in LMm[ctl].ravel()],sg=SG,tw=TW,th=TH,per=PER,az=float(AZ),e0=float(E0),e1=float(E1),c=C.tolist(),codes=[c+s for c in codes for s in '+-'],n=340)).encode(); hd+=b' '*((4-len(hd)%4)%4)
    os.environ.get('KEEP') or pickle.dump({i:dict(X=res[i]['X'],obs=res[i]['obs'],q=res[i]['q']) for i in ids},open('res.pkl','wb'))
    B=b''.join(np.concatenate([np.round(res[i]['x'][:52]*GAIN*10000),np.round(res[i]['x'][52:]*GAIN*1e6)]).clip(-32767,32767).astype('<i2').tobytes() for i in ids)
    open('../../public/assets/looks.bin','wb').write(struct.pack('<I',len(hd))+hd+B); 
    rows=-(-(len(ids)+2)//PER); at=np.zeros((rows*TH,PER*TW*3),'u1')
    for n,i in enumerate(ids+[None,0]):
        y,x=(n//PER)*TH,(n%PER)*TW*3
        for k in range(3): at[y:y+TH,x+k*TW:x+(k+1)*TW]=np.round((res[i] if i else gen if i is None else cor)['map'][:,:,k]*255)
    from PIL import Image as I; I.fromarray(at).save('../../public/assets/looks.webp',quality=88,method=6); print('wrote',len(ids),len(B)+len(hd),os.path.getsize('../../public/assets/looks.webp'))
if __name__=='__main__':
    ids=sys.argv[1:] or sorted(p.split('/')[1] for p in glob.glob('ph/*/0.jpg')); write(main(ids))
