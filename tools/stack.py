import sys; from PIL import Image
o,*f=sys.argv[1:]; ims=[Image.open(x).convert('RGB') for x in f]; W=max(i.width for i in ims); im=Image.new('RGB',(W,sum(i.height for i in ims))); y=0
for i in ims: im.paste(i,(0,y)); y+=i.height
if im.height>2400: im=im.resize((int(W*2400/im.height),2400))
im.save(o)
