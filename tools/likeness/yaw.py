import pickle,glob,json,math
print(json.dumps({f.split('/')[1]:round(math.radians(r[0]['yaw']),3) for f in glob.glob('ph/*/0.pk') if (r:=pickle.load(open(f,'rb')))}))
