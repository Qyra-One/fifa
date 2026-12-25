import mediapipe as mp, numpy as np, cv2
from mediapipe.tasks import python as T
from mediapipe.tasks.python import vision as V
D=V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(base_options=T.BaseOptions(model_asset_path='./face_landmarker.task'),num_faces=4,min_face_detection_confidence=.4,output_face_blendshapes=True,output_facial_transformation_matrixes=True))
def run(im):
    """all faces: px landmarks (478x3), blendshapes, yaw/pitch, eye distance in px. tiles help small faces"""
    H,W=im.shape[:2]; out=[]
    def go(x0,y0,x1,y1):
        c=im[y0:y1,x0:x1]; r=D.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(c)))
        for l,b,m in zip(r.face_landmarks,r.face_blendshapes,r.facial_transformation_matrixes):
            h,w=c.shape[:2]; P=np.array([[p.x*w+x0,p.y*h+y0,p.z*w] for p in l]); M=np.array(m)[:3,:3]; M=M/np.linalg.norm(M,axis=0); yaw=np.degrees(np.arctan2(M[0,2],M[2,2])); pit=np.degrees(np.arcsin(np.clip(-M[1,2],-1,1)))
            e=np.linalg.norm(P[33,:2]-P[263,:2]); c0=P[:,:2].mean(0)
            if all(np.linalg.norm(c0-o['P'][:,:2].mean(0))>e*.6 for o in out): out.append(dict(P=P,b={x.category_name:x.score for x in b},yaw=yaw,pitch=pit,eye=e))
    go(0,0,W,H)
    if not out or max(o['eye'] for o in out)<60:
        for fy in(0,.25,.5): 
            for fx in(0,.25,.5): go(int(W*fx),int(H*fy),int(W*(fx+.5)),int(H*(fy+.5)))
    return out
def load(f,mx=1600):
    im=cv2.imread(f); 
    if im is None: return None
    s=mx/max(im.shape[:2]); im=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA) if s<1 else im
    return cv2.cvtColor(im,cv2.COLOR_BGR2RGB)
