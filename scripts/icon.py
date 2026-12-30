# 앱 아이콘: 반쯤 칠한 지구
from PIL import Image, ImageDraw, ImageChops
import random; random.seed(3)
S=1024; im=Image.new('RGB',(S,S),'#c9ebf7'); d=ImageDraw.Draw(im)
m=Image.new('L',(S,S),0); ImageDraw.Draw(m).ellipse((202,202,822,822),fill=255)
g=Image.new('RGB',(S,S),'white'); gd=ImageDraw.Draw(g)
for i,c in enumerate(['#ff6f61','#ffa23a','#ffd23c','#3fc380','#4fadf5']):
    for j in range(5):
        y=430+i*150+j*30+random.randint(-6,6); gd.line((100,y+300,900,y-330),fill=c,width=27)
im.paste(g,mask=m); d.ellipse((202,202,822,822),outline='#2a2f5b',width=34)
for s in (192,512): im.resize((s,s),Image.LANCZOS).save(f'public/icon-{s}.png')
