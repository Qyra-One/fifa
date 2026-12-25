import mediapipe as mp,numpy as np,cv2,sys
from mediapipe.tasks import python as T
from mediapipe.tasks.python import vision as V
G=V.ImageSegmenter.create_from_options(V.ImageSegmenterOptions(base_options=T.BaseOptions(model_asset_path='./seg.tflite'),output_confidence_masks=True,output_category_mask=False))
def seg(im): # 0 bg 1 hair 2 body 3 face 4 clothes 5 other
    r=G.segment(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(im))); return np.stack([m.numpy_view().squeeze() for m in r.confidence_masks],-1)
if __name__=='__main__':
    import pickle; o=[]
    for i in sys.argv[1:]:
        c=pickle.load(open(f'ph/{i}/0.pk','rb'))[0]['crop']; s=seg(c); h=s[...,1]; v=c*.45; v[...,0]+=h*140; v[...,1]+=s[...,3]*90; o.append(np.hstack([c,v.clip(0,255).astype('u1')]))
    cv2.imwrite('../a.png',cv2.cvtColor(np.vstack(o),cv2.COLOR_RGB2BGR))
