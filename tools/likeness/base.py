from det import *; import json,struct
b=open('../../public/assets/heads.bin','rb').read(); hl=struct.unpack('<I',b[:4])[0]; J=json.loads(b[4:4+hl]); T=dict(Uint8Array='u1',Uint16Array='<u2',Int16Array='<i2',Uint32Array='<u4',Float32Array='<f4'); A={k:np.frombuffer(b,T[c],n,4+hl+o) for k,(o,n,c) in J['dir'].items()}
NB=J['base']; Vb=A['vpos'].reshape(-1,NB,3).astype(float)/32767*2.2; st=np.concatenate([[0],np.cumsum(A['sn'].astype(int))]); 
nF=int(np.argmax(A['mat']>=11)); import scipy.sparse as sp
rows=np.repeat(np.arange(J['pos']),A['sn'].astype(int)); ST=sp.csr_matrix((A['sw']/16384,(rows,A['si'])),(J['pos'],NB)); OUT=ST[A['outp'][:nF].astype(int)]
def morph(c):
    o=np.zeros((NB,3)); m=J['morphs'].get(c)
    if m: i=slice(m[0],m[0]+m[1]); np.add.at(o,A['mi'][i].astype(int),A['md'].reshape(-1,3)[i]*(.04/32767))
    return o
if __name__=='__main__':
    print(J['morphs'].keys(),NB,nF); B=json.load(open('base.json')); F=A['face'].reshape(-1,3).astype(int); F=F[A['mat'][F[:,0]]==0]; votes=[]
    LM=[]
    for v in range(8):
        im=load(f'base{v}.png'); r=run(im); r.sort(key=lambda o:-o['eye']); P=r[0]['P']; print(v,len(r),'yaw %.1f pit %.1f eye %.0f'%(r[0]['yaw'],r[0]['pitch'],r[0]['eye']))
        X=OUT@Vb[v]; M=np.array(B[v]['m']).reshape(3,4); W=X@M[:,:3].T+M[:,3]; C=np.array(B[v]['P']).reshape(4,4).T; h=np.c_[W,np.ones(len(W))]@C.T; s=np.c_[(h[:,0]/h[:,3]*.5+.5)*im.shape[1],(.5-h[:,1]/h[:,3]*.5)*im.shape[0]]; d=h[:,2]/h[:,3]
        if v==0: dbg=im.copy(); [cv2.circle(dbg,tuple(int(c) for c in q),0,(0,255,0),-1) for q in s[A['mat'][:nF]==0]]; [cv2.circle(dbg,tuple(int(c) for c in q[:2]),1,(255,0,0),-1) for q in P]; cv2.imwrite('../a.png',cv2.cvtColor(dbg[150:620,150:650],cv2.COLOR_RGB2BGR))
        t=s[F]; e1=t[:,1]-t[:,0]; e2=t[:,2]-t[:,0]; det=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; row=[]
        for q in P[:,:2]:
            w=q-t[:,0]; a=(w[:,0]*e2[:,1]-w[:,1]*e2[:,0])/det; bb=(e1[:,0]*w[:,1]-e1[:,1]*w[:,0])/det; ok=(a>=0)&(bb>=0)&(a+bb<=1); 
            if ok.any(): z=(d[F]*np.c_[1-a-bb,a,bb]).sum(1); z[~ok]=9; k=int(np.argmin(z)); row.append((k,a[k],bb[k]))
            else: k=int(np.argmin(np.linalg.norm(s[F[:,0]]-q,axis=1)+9*(d[F[:,0]]>np.median(d)))); row.append((k,0,0))
        LM.append(np.array([np.array([1-a-c,a,c])@X0 for X0,(k,a,c) in ((OUT[F[k]]@Vb.mean(0),(k,a,c)) for k,a,c in row)]))
    LM=np.array(LM); med=np.median(LM,0); print('spread mm',np.round(np.linalg.norm(LM-med,axis=2).mean(0).mean()*1000,2),np.round(np.percentile(np.linalg.norm(LM-med,axis=2),[50,90,99])*1000,1))
    # nearest surface triangle on the mean head to each median landmark
    X=OUT@Vb.mean(0); cen=X[F].mean(1); L=sp.lil_matrix((478,nF))
    for i,q in enumerate(med):
        k=int(np.argmin(np.linalg.norm(cen-q,axis=1))); t=X[F[k]]; G=np.linalg.lstsq(np.r_[t.T,[[.02]*3]],np.r_[q,.02],rcond=None)[0]; G=np.clip(G,0,1); G/=G.sum(); 
        for j,g in zip(F[k],G): L[i,j]+=g
    L=sp.csr_matrix(L)@OUT; sp.save_npz('L.npz',sp.csr_matrix(L)); print('ok',L.shape, np.abs((L@Vb.mean(0))-med).max())
