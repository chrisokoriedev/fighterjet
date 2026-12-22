"""Packs the photographed Poly Haven surfaces (CC0) in data/raw/surfaces into two strips of eight 512 px tiles.
usage: python tools/lagos/surfaces.py     (needs Pillow and numpy)
Colour is stored relative to its own average (0.35 = average) so the game can tint it; detail = normal x, normal y, roughness."""
import numpy as np
from PIL import Image
LAYERS=['painted_plaster_wall','worn_plaster_wall','concrete_wall_006','worn_corrugated_iron','asphalt_04','concrete_pavement','sandy_gravel_02','leafy_grass']
RAW,OUT,N='data/raw/surfaces/','public/textures/',512
def load(name,part):return np.asarray(Image.open(f'{RAW}{name}-{part}.jpg').convert('RGB').resize((N,N),Image.LANCZOS),np.float32)/255
color=[];detail=[]
for name in LAYERS:
    c=load(name,'color')**2.2;arm=load(name,'arm');nrm=load(name,'normal')
    c=c/c.mean((0,1))*(.55+.45*arm[...,:1]);c=c/c.mean()*.35
    color.append(np.clip(c,0,1)**(1/2.2));detail.append(np.stack([nrm[...,0],nrm[...,1],arm[...,1]],-1))
    print(name,'roughness %.2f'%arm[...,1].mean(),'contrast %.2f'%c.std())
for parts,path,q in ((color,'surfaces-color.webp',86),(detail,'surfaces-detail.webp',90)):
    Image.fromarray((np.concatenate(parts)*255+.5).astype(np.uint8)).save(OUT+path,'WEBP',quality=q,method=5)
