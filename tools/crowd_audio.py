# Synthesises every non-speech sound in the game: crowd, chants, ball, whistle, stings and music. All original.
# usage: python3 tools/crowd_audio.py <vo dir> <out dir>
import numpy as np, subprocess, sys, glob, os
from scipy.signal import fftconvolve, butter, sosfilt, resample
from concurrent.futures import ThreadPoolExecutor
SR=44100; VO,OUT=sys.argv[1:3]; os.makedirs(OUT,exist_ok=True); rng=np.random.default_rng(5)
def bp(x,a,b,o=2): return sosfilt(butter(o,[a/(SR/2),min(.99,b/(SR/2))],'band',output='sos'),x)
def lp(x,a,o=2): return sosfilt(butter(o,a/(SR/2),output='sos'),x)
def hp(x,a,o=2): return sosfilt(butter(o,a/(SR/2),'high',output='sos'),x)
def reverb(x,T=2.2,wet=.5,bright=4500,ch=2):
    n=int(T*SR); t=np.arange(n)/SR; out=[]
    for c in range(ch):
        ir=rng.standard_normal(n)*np.exp(-t*6.9/T); ir=lp(ir,bright); ir[:int(.012*SR)]*=.2; ir/=np.sqrt((ir**2).sum()); s=x if x.ndim==1 else x[:,c]; w=fftconvolve(s,ir); out.append(np.pad(s,(0,n-1))*(1-wet)+w*wet)
    return np.stack(out,1)
def norm(x,p=.9): return x/np.abs(x).max()*p
def save(name,x,rate='96k',loop=False):
    x=np.clip(x,-1,1); 
    if x.ndim==1: x=np.stack([x,x],1)
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a',rate,f'{OUT}/{name}.mp3'],stdin=subprocess.PIPE); p.communicate(x.astype(np.float32).tobytes())
def loopify(x,f=1.5):
    n=int(f*SR); k=np.linspace(0,1,n)[:,None]; y=x[:-n].copy(); y[:n]=y[:n]*np.sqrt(k)+x[-n:]*np.sqrt(1-k); return y
VOW={'a':[(780,90,1),(1250,110,.6),(2600,160,.25),(3500,250,.12)],'o':[(480,70,1),(860,90,.55),(2500,160,.10),(3300,250,.06)],'u':[(330,60,1),(720,80,.4),(2300,160,.05),(3200,250,.03)],'e':[(560,80,1),(1850,130,.5),(2550,170,.3),(3500,250,.12)]}
def voice(dur,f0,vow='a',vib=.02,breath=.12,glide=None):
    n=int(dur*SR); t=np.arange(n)/SR; f=np.full(n,f0) if np.isscalar(f0) else np.interp(t,np.linspace(0,dur,len(f0)),f0)
    jit=np.interp(t,np.linspace(0,dur,int(dur*9)+3),rng.standard_normal(int(dur*9)+3))*vib; f=f*(1+jit); ph=np.cumsum(f)/SR; s=(ph%1); g=np.where(s<.6,np.sin(np.pi*s/.6)**2,0.); g=np.diff(g,prepend=0)*20+rng.standard_normal(n)*breath*.6; k=rng.uniform(.88,1.16); y=0
    for F,B,A in VOW[vow]: y=y+bp(g,max(60,F*k-B*1.3),F*k+B*1.3,1)*A
    return y/(np.abs(y).max()+1e-9)
def choir(n,dur,f0s,vow,on=.15,env=None,men=.8):
    N=int((dur+1.2)*SR); out=np.zeros((N,2))
    for i in range(n):
        m=1 if rng.random()<men else 2; f=[q*m*rng.uniform(.975,1.025) for q in f0s] if isinstance(f0s,list) else f0s*m*rng.uniform(.75,1.5); d=dur*rng.uniform(.75,1.05); v=voice(d,f,vow,rng.uniform(.01,.05),rng.uniform(.05,.4)); e=np.minimum(1,np.arange(len(v))/SR/rng.uniform(.04,.2))*np.minimum(1,(len(v)-np.arange(len(v)))/SR/rng.uniform(.15,.7)); v*=e; a=int(abs(rng.normal(0,on))*SR); a=min(a,N-len(v)-1) if len(v)<N else 0; a=max(0,a); p=rng.uniform(0,1); g=rng.uniform(.3,1); L=min(len(v),N-a); out[a:a+L,0]+=v[:L]*g*np.sqrt(1-p); out[a:a+L,1]+=v[:L]*g*np.sqrt(p)
    return out/np.sqrt(n)
def noise2(n): return rng.standard_normal((n,2))
def claps(dur,rate,dens=1.):
    N=int(dur*SR); out=np.zeros((N,2)); k=int(dur*rate); ts=rng.uniform(0,dur-.05,k); 
    pool=[bp(rng.standard_normal(700)*np.exp(-np.arange(700)/rng.uniform(60,160)),rng.uniform(700,1300),rng.uniform(2200,4200),1) for _ in range(24)]
    for t in ts: a=int(t*SR); c=pool[rng.integers(24)]; L=min(700,N-a); p=rng.random(); g=rng.uniform(.2,1); out[a:a+L,0]+=c[:L]*g*(1-p); out[a:a+L,1]+=c[:L]*g*p
    return out*dens
def load(f): r=subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','f32le','-ar',str(SR),'-ac','1','-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).copy()
def bed():
    D=25.5; N=int(D*SR); out=np.zeros((N,2)); fs=sorted(glob.glob(VO+'/*.mp3')); pick=[load(f) for f in rng.choice(fs,46,replace=False)]
    for i in range(230):
        s=pick[rng.integers(len(pick))]; r=rng.uniform(.72,1.35); n=int(len(s)/r); s=np.interp(np.arange(n)*r,np.arange(len(s)),s); s=s[::-1] if rng.random()<.5 else s; a=rng.integers(0,N); g=rng.uniform(.1,1)**2; p=rng.random(); idx=(a+np.arange(len(s)))%N; out[idx,0]+=s*g*(1-p); out[idx,1]+=s*g*p
    w=reverb(out,2.6,.8,2600)[:N]; nn=noise2(N); nn=np.stack([bp(nn[:,c],180,1100,1) for c in (0,1)],1); t=np.arange(N)/SR; sw=1+.25*np.sin(t*.7)+.2*np.sin(t*1.9+1); x=w/np.std(w)*.8+nn/np.std(nn)*.42*sw[:,None]; h=claps(D,38)*.5; x+=reverb(h,1.6,.7)[:N]*1.6; save('bed',norm(loopify(x),.62),'112k')
def roar():
    x=np.zeros((int(10*SR),2)); t=np.arange(len(x))/SR
    for v,n,f,a in [('a',130,190,1),('e',60,240,.7),('o',50,150,.8)]:
        c=choir(n,7.5,f,v,.35); L=min(len(c),len(x)); x[:L]+=c[:L]*a
    nn=noise2(len(x)); nn=np.stack([bp(nn[:,c],350,3200,1) for c in (0,1)],1); e=np.minimum(1,t/.18)*np.exp(-np.maximum(0,t-2.5)/2.6); x=x/np.std(x)*e[:,None]*.9+nn/np.std(nn)*(e**1.2)[:,None]*.75; x+=claps(10,130)*np.minimum(1,t/2)[:,None]*np.exp(-np.maximum(0,t-6)/2)[:,None]*1.2; y=reverb(x,2.4,.55,5200); k=len(y); y*=np.minimum(1,(k-np.arange(k))/SR/2.2)[:,None]; save('goal',norm(np.tanh(y/np.std(y)*.42),.95),'128k')
def ooh():
    c=choir(150,1.9,[185,205,190,165,140],'o',.14); nn=noise2(len(c)); t=np.arange(len(c))/SR; e=np.minimum(1,t/.15)*np.exp(-np.maximum(0,t-.7)/.6); nn=np.stack([bp(nn[:,k],250,1500,1) for k in (0,1)],1); y=reverb(c/np.std(c)*e[:,None]+nn/np.std(nn)*e[:,None]*.5,2.1,.6,3800); save('ooh',norm(np.tanh(y/np.std(y)*.35),.85))
def cheer():
    c=choir(90,2.2,200,'e',.3); a=claps(4.2,170); x=a*1.3; x[:len(c)]+=c/np.std(c)*.10*np.exp(-np.arange(len(c))/SR/1.1)[:,None]; t=np.arange(len(x))/SR; x*=(np.minimum(1,t/.25)*np.exp(-np.maximum(0,t-1.6)/1.0))[:,None]; y=reverb(x,1.8,.55,5200); save('cheer',norm(np.tanh(y/np.std(y)*.35),.8))
def boo():
    c=choir(120,3.0,[125,120,112,105],'u',.35); x=c/np.std(c); N=len(x); t=np.arange(N)/SR
    for _ in range(16):
        d=rng.uniform(.5,1.1); m=int(d*SR); q=np.arange(m)/SR; f=rng.uniform(2300,3300); w=np.sin(2*np.pi*np.cumsum(f*(1+.10*np.sin(q*rng.uniform(5,10))))/SR)*np.sin(np.pi*q/d); a=rng.integers(0,N-m); p=rng.random(); x[a:a+m,0]+=w*.5*p; x[a:a+m,1]+=w*.5*(1-p)
    y=reverb(x*np.minimum(1,t/.3)[:,None]*np.exp(-np.maximum(0,t-1.8)/.8)[:,None],2.2,.6,4200); save('boo',norm(np.tanh(y/np.std(y)*.3),.7))
def chant(name,notes,bpm,vow,root,drum):
    b=60/bpm; T=sum(d for _,d,_ in notes)*b; N=int(T*SR); x=np.zeros((N,2)); t0=0
    for st,d,v in notes:
        if st is not None:
            c=choir(46,d*b*.92,[root*2**(st/12)]*2,v or vow,.035,men=.86); a=int(t0*b*SR); idx=(a+np.arange(len(c)))%N; np.add.at(x,idx,c/ (np.std(c)+1e-9)*.5)
        t0+=d
    beats=int(round(T/b)); 
    for i in range(beats*2):
        if drum[i%len(drum)]:
            m=int(.32*SR); q=np.arange(m)/SR; k=np.sin(2*np.pi*(58*q+34*(1-np.exp(-q*28))/28))*np.exp(-q*11)*(1.6 if drum[i%len(drum)]==2 else 1.0); a=int(i*b/2*SR); idx=(a+np.arange(m))%N; x[idx]+=k[:,None]*1.3
            if drum[i%len(drum)]==2: c=claps(.09,900)*2.2; idx=(a+np.arange(len(c)))%N; x[idx]+=c
    y=reverb(np.tile(x,(2,1)),2.3,.62,3400)[N:2*N]; save(name,norm(np.tanh(y/np.std(y)*.33),.7))
def sfx():
    def kick(name,f,br,dec,g):
        n=int(.28*SR); t=np.arange(n)/SR; x=np.sin(2*np.pi*(f*t+f*1.3*(1-np.exp(-t*60))/60))*np.exp(-t*dec)+bp(rng.standard_normal(n),900,5200,1)*np.exp(-t*170)*br+lp(rng.standard_normal(n),700)*np.exp(-t*55)*1.2; save(name,norm(reverb(x,.7,.16,5000),g),'80k')
    kick('kick1',92,1.4,24,.95); kick('kick2',105,1.0,28,.9); kick('pass1',130,.7,38,.7); kick('pass2',145,.6,42,.65); kick('touch',170,.35,60,.45); kick('bounce',118,.25,36,.6); kick('header',150,.5,46,.7)
    n=int(1.6*SR); t=np.arange(n)/SR; x=sum(a*np.sin(2*np.pi*f*t+p)*np.exp(-t*d) for f,a,d,p in [(412,1,5,0),(1013,.7,6.5,1),(1690,.5,8,2),(2630,.35,11,3),(3900,.2,16,1)])+bp(rng.standard_normal(n),1500,6000,1)*np.exp(-t*90); save('post',norm(reverb(x,1.4,.3),.9),'80k')
    n=int(.9*SR); t=np.arange(n)/SR; x=bp(rng.standard_normal(n),1800,7800,1)*(np.exp(-((t-.08)/.06)**2)+.5*np.exp(-((t-.28)/.12)**2))*(1+.5*np.sin(t*260)); save('net',norm(reverb(x,.8,.2,7000),.6),'80k')
    n=int(.8*SR); t=np.arange(n)/SR; x=bp(rng.standard_normal(n),500,3800,1)*np.minimum(1,t/.03)*np.exp(-np.maximum(0,t-.18)*7); save('slide',norm(reverb(x,.6,.15),.55),'80k')
    def whistle(parts):
        out=[]
        for d,g in parts:
            m=int(d*SR); t=np.arange(m)/SR; e=np.minimum(1,t/.012)*np.minimum(1,(d-t)/.03); tr=.5+.5*np.sin(2*np.pi*38*t); f=2850+130*np.sign(np.sin(2*np.pi*38*t))*.5; w=np.sin(2*np.pi*np.cumsum(f)/SR)*(.45+.55*tr)+.5*np.sin(2*np.pi*np.cumsum(f*1.035)/SR+1)*(.45+.55*(1-tr))+bp(rng.standard_normal(m),2200,5600,1)*.35; out+=[w*e,np.zeros(int(g*SR))]
        return reverb(np.concatenate(out),1.5,.3,6500)
    save('whistle1',norm(whistle([(.34,.1)]),.62),'80k'); save('whistle2',norm(whistle([(.9,.1)]),.62),'80k'); save('whistle3',norm(whistle([(.35,.14),(.35,.14),(1.25,.1)]),.62),'80k')
    n=int(.9*SR); t=np.arange(n)/SR; x=np.zeros(n); f=np.interp(t,[0,.35,.9],[300,5200,900]); s=rng.standard_normal(n); 
    for k in range(18): a,b=int(k/18*n),int((k+1)/18*n)+800; seg=bp(s,f[a]*.6,min(20000,f[a]*1.6),1)[a:b]; w=np.hanning(len(seg)); x[a:a+len(seg)]+=(seg*w)[:n-a]
    sub=np.sin(2*np.pi*(55*t))*np.exp(-((t-.42)/.12)**2); save('wipe',norm(reverb(x*np.sin(np.pi*np.minimum(1,t/.85))+sub*.9,.9,.25),.6),'80k')
    for nme,fs,d in [('tick',[1320],.05),('ok',[660,990],.09),('back',[520,390],.08),('join',[523,659,784,1046],.09)]:
        x=np.concatenate([np.sin(2*np.pi*f*np.arange(int(d*1.7*SR))/SR)*np.exp(-np.arange(int(d*1.7*SR))/SR/(d*.45))+.25*np.sin(4*np.pi*f*np.arange(int(d*1.7*SR))/SR)*np.exp(-np.arange(int(d*1.7*SR))/SR/(d*.25)) for f in fs]); save(nme,norm(reverb(x,.5,.18),.5),'64k')
def saw(f,n,det=(0,)): 
    t=np.arange(n)/SR; return sum(2*((f*2**(d/1200)*t+rng.random())%1)-1 for d in det)/len(det)
def tone(f,d,kind,g=1):
    n=int(d*SR); t=np.arange(n)/SR
    if kind=='pad': x=np.stack([lp(saw(f,n,(-9,-3,4,10)),900+f),lp(saw(f,n,(-11,-2,5,8)),900+f)],1); e=np.minimum(1,t/.5)*np.minimum(1,(d-t)/.6)
    elif kind=='brass': 
        s=saw(f,n,(-5,0,6)); a=np.minimum(1,t/.07); x=lp(s,700+f*1.2)*.5+lp(s,2600)*a*np.exp(-t*1.6)*.6; x=np.stack([x,x],1); e=a*np.minimum(1,(d-t)/.12)
    elif kind=='bass': s=saw(f,n,(-3,3)); x=lp(s,320,2)+np.sin(2*np.pi*f*t)*.7; x=np.stack([x,x],1); e=np.minimum(1,t/.01)*np.exp(-t*1.6)*np.minimum(1,(d-t)/.05)
    elif kind=='pluck': s=saw(f,n,(-4,4)); x=lp(s,2400)*np.exp(-t*7); x=np.stack([x*.8,x],1); e=np.minimum(1,(d-t)/.03)
    else: x=np.stack([sum(np.sin(2*np.pi*f*k*t+k)*(.7/k) for k in (1,2,3))]*2,1); e=np.minimum(1,t/.25)*np.minimum(1,(d-t)/.4)
    return x*e[:,None]*g
def perc(kind):
    if kind=='tom': n=int(.7*SR); t=np.arange(n)/SR; x=np.sin(2*np.pi*(70*t+55*(1-np.exp(-t*18))/18))*np.exp(-t*6)+lp(rng.standard_normal(n),900)*np.exp(-t*30)*.5
    elif kind=='kick': n=int(.4*SR); t=np.arange(n)/SR; x=np.sin(2*np.pi*(48*t+110*(1-np.exp(-t*35))/35))*np.exp(-t*8)+hp(rng.standard_normal(n),3000)*np.exp(-t*300)*.15
    elif kind=='snare': n=int(.3*SR); t=np.arange(n)/SR; x=bp(rng.standard_normal(n),900,8000,1)*np.exp(-t*17)+np.sin(2*np.pi*190*t)*np.exp(-t*30)*.5
    else: n=int(.08*SR); t=np.arange(n)/SR; x=hp(rng.standard_normal(n),7000)*np.exp(-t*70)*.5
    return np.stack([x,x],1)
def music(name,bpm,bars,plan):
    b=60/bpm; N=int(bars*4*b*SR); x=np.zeros((N,2)); wet=np.zeros((N,2))
    def put(y,beat,dst,g=1): a=int(beat*b*SR)%N; idx=(a+np.arange(len(y)))%N; dst[idx]+=y*g
    plan(put,x,wet,b); w=reverb(np.tile(wet,(2,1)),2.4,.75,5200)[N:2*N]; y=x+w*1.3; y=np.tanh(y/np.std(y)*.38); save(name,norm(y,.75),'128k')
hz=lambda m:440*2**((m-69)/12)
def theme(put,x,wet,b):
    ch=[(45,[57,60,64,71]),(41,[57,60,65,67]),(48,[55,60,64,67]),(43,[55,59,62,69])]
    mel=[(0,76,1.5),(1.5,74,.5),(2,72,1),(3,71,1),(4,69,2.5),(7,67,1),(8,67,1.5),(9.5,69,.5),(10,72,1),(11,76,1),(12,74,3)]
    for bar in range(16):
        r,c=ch[bar%4]; full=bar>=8; [put(tone(hz(n),4*b,'pad',.16),bar*4,wet) for n in c]
        for i in range(8):
            put(tone(hz(r-12 if i%4 else r-12),b*.5,'bass',.42),bar*4+i*.5,x); 
            if bar>=2: put(tone(hz(c[(i*3)%4]+12),b*.5,'pluck',.12 if not full else .16),bar*4+i*.5,wet)
        if bar>=4:
            for i in range(4): put(perc('kick'),bar*4+i,x,.8)
            for i in (1,3): put(perc('snare'),bar*4+i,x,.32)
            for i in range(8): put(perc('hat'),bar*4+i*.5+.25,x,.35)
        elif bar%2==1: [put(perc('tom'),bar*4+2+i*.5,wet,.35+.1*i) for i in range(4)]
    for rep in (0,1): [put(tone(hz(n),d*b,'brass',.3 if rep==0 else .36),32+rep*16+s,wet) for s,n,d in mel]
def walk(put,x,wet,b):
    ch=[(38,[62,66,69]),(43,[62,67,71]),(47,[62,66,71]),(45,[61,64,69])]; mel=[(0,69,2),(2,74,1.5),(3.5,73,.5),(4,71,2),(6,67,2),(8,66,1),(9,67,1),(10,71,1),(11,74,1),(12,73,3),(15,69,1)]
    for bar in range(8):
        r,c=ch[bar%4]; [put(tone(hz(n),4*b,'pad',.2),bar*4,wet) for n in c]; put(tone(hz(r),4*b,'brass',.3),bar*4,wet); put(perc('tom'),bar*4,wet,.8); put(perc('tom'),bar*4+2,wet,.5); [put(perc('tom'),bar*4+3+i*.25,wet,.22+.08*i) for i in range(4)] if bar%2 else None
    for rep in (0,1): [(put(tone(hz(n),d*b,'brass',.4),rep*16+s,wet),put(tone(hz(n-5 if n%2 else n-3),d*b,'brass',.18),rep*16+s,wet)) for s,n,d in mel]
J=[bed,roar,ooh,cheer,boo,sfx,lambda:music('theme',112,16,theme),lambda:music('walk',84,8,walk),
 lambda:chant('chant1',[(0,1,'o'),(0,1,'e'),(4,1.5,'o'),(2,.5,'e'),(0,2,'o'),(None,2,None),(0,1,'o'),(4,1,'e'),(7,1.5,'o'),(5,.5,'e'),(4,2,'o'),(None,2,None)],104,'o',147,[2,0,1,0,2,0,0,1]),
 lambda:chant('chant2',[(0,.5,'e'),(None,.5,None),(0,.5,'e'),(None,.5,None),(3,1.5,'a'),(None,.5,None),(0,.5,'e'),(None,.5,None),(0,.5,'e'),(None,.5,None),(-2,1.5,'a'),(None,.5,None)],118,'e',196,[2,0,2,0,2,1,2,0]),
 lambda:chant('chant3',[(7,2,'o'),(5,1,'o'),(4,1,'o'),(2,2,'a'),(0,2,'a'),(4,2,'o'),(2,1,'o'),(0,1,'o'),(-3,2,'a'),(0,2,'a')],92,'o',131,[1,0,0,0,1,0,0,0])]
if __name__=='__main__':
    import multiprocessing as mp; ps=[mp.get_context('fork').Process(target=j) for j in J]; run=[]
    for p in ps:
        while len([q for q in run if q.is_alive()])>=3: __import__('time').sleep(.2)
        p.start(); run.append(p)
    [p.join() for p in run]; print([p.exitcode for p in run])
