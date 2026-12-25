# aim the render camera so the detector reads the same yaw and pitch as in the photo
from fit import *
yw=json.load(open('yaw.json')); pt=json.load(open('pitch.json')); aim=json.load(open('aim.json')) if os.path.exists('aim.json') else {}
for id in sys.argv[1:]:
    ph=pickle.load(open(f'ph/{id}/0.pk','rb'))[0]; a=aim.get(id) or [np.degrees(yw[id])-4,ph['pitch']-2]
    if os.path.exists(f'c-{id}.png') and id in aim:
        r=run(load(f'c-{id}.png')); 
        if r: a=[a[0]-(r[0]['yaw']-ph['yaw']),a[1]-(r[0]['pitch']-ph['pitch'])]; print(id,'photo %.0f %.0f render %.0f %.0f'%(ph['yaw'],ph['pitch'],r[0]['yaw'],r[0]['pitch']))
    aim[id]=[float(np.clip(a[0],-40,40)),float(np.clip(a[1],-25,25))]
json.dump(aim,open('aim.json','w'))
