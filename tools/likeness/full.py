from pack import *
ids=sorted(p.split('/')[1] for p in glob.glob('ph/*/0.jpg')); r=main(ids); pickle.dump({i:dict(x=r[i]['x'],X=r[i]['X'],map=r[i]['map'],tone=r[i]['tone'],col=r[i]['col']) for i in r},open('full.pkl','wb'))
