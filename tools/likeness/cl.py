
from fit import *
res=pickle.load(open('res.pkl','rb')); allb=[]
for id in sorted(res):
    f=f'c-{id}.png'
    if not os.path.exists(f): continue
    s=res[id]; o=s['obs'][int(np.argmax(s['q']))]; r=run(load(f)); 
    if not r: print(id,'no face in render'); continue
    r=r[0]; P=r['P'].copy(); P[:,1]*=-1; Yr=P[:,:2]; M=((s['X']-HM)@rot(o['p'][:3]).T)[:,:2]*o['p'][3]+o['p'][4:6]
    w=np.ones(478); w[[i for i in oval]]=.4; w/=w.sum(); a=Yr-(w@Yr); b=M-(w@M); A_=a[:,0]+1j*a[:,1]; B_=b[:,0]+1j*b[:,1]; z=(w*B_*A_.conj()).sum()/(w*abs(A_)**2).sum(); al=A_*z; e=B_-al; e=np.c_[e.real,e.imag]
    df=o['f'][:-4]+'.bias.npy'; old=np.load(df) if os.path.exists(df) else (np.load('bias.npy') if os.path.exists('bias.npy') else 0)
    # bias = model landmarks minus landmarks seen in the render
    n=np.clip(e,-.006,.006)*.9; np.save(df,n if 1 else old); allb.append(n); ph=pickle.load(open(o['f'][:-4]+'.pk','rb'))[0]
    print(id,'yaw %.0f/%.0f pitch %.0f/%.0f'%(ph['yaw'],r['yaw'],ph['pitch'],r['pitch']),'bias mm',round(np.linalg.norm(e,axis=1).mean()*1000,2),'top/chin/L/R',np.round(e[[10,152,234,454]]*1000,1).tolist())
if len(allb)>=6: np.save('bias_new.npy',np.median(allb,0))
