"""Original deterministic material tiles. No external source images.
2K skin color / 1K skin normal; 1K other color / 512 other normal and roughness.
Each height field is periodic; normal derives from its actual finite differences.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

CATS = ("skin", "fabric", "metal", "hair", "leather")

def generate(out):
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    n=512; y,x=np.mgrid[:n,:n]; tau=2*np.pi
    for i,kind in enumerate(CATS):
        rng=np.random.default_rng(8800+i)
        grain=rng.normal(0,1,(n,n))
        if kind=="skin":
            # Low contrast pores and larger natural pigment variation, not a photo scan.
            pores=np.minimum(grain+.45,0); cloud=.65*np.sin(tau*x/128)*np.cos(tau*y/256)+.35*np.cos(tau*(x+y)/64)
            height=.12*pores+.11*cloud
            color=244+3.0*cloud+2.1*pores
            tint=(0,-1.8,-3.2); rough=.73+.025*cloud-.018*pores
        elif kind=="fabric":
            warp=np.cos(tau*x/8);weft=np.cos(tau*y/8)
            twill=np.cos(tau*(x+y)/16)
            height=.19*(warp+weft)+.14*twill
            color=232+8*warp*weft+4*twill+grain*.6
            tint=(0,0,0);rough=.91+.03*twill
        elif kind=="metal":
            # Brushed grain with long, subtle directional scratches.
            scratch=rng.uniform(-1,1,(n,1)); brushed=np.cos(tau*y/4)
            height=.10*scratch+.025*brushed
            color=241+5*scratch+1.5*brushed+.6*grain
            tint=(0,0,1);rough=.52+.08*scratch+.025*brushed+np.zeros_like(x)
        elif kind=="hair":
            strands=np.cos(tau*(x+4*np.sin(tau*y/256))/5)
            locks=np.cos(tau*(x+3*np.sin(tau*y/128))/48)
            height=.20*strands+.08*locks
            color=229+8*strands+8*locks+.7*grain
            tint=(0,0,0);rough=.73+.04*strands
        else:
            cells=np.cos(tau*x/16+np.sin(tau*y/32))*np.cos(tau*y/16+np.sin(tau*x/32))
            height=.15*cells+.035*grain
            color=234+5*cells+1.2*grain
            tint=(0,0,0);rough=.88+.04*cells
        def save(data,size,suffix):
            a=np.clip(np.round(data),0,255).astype(np.uint8)
            a=np.tile(a,(size//n,size//n,1))
            Image.fromarray(a,"RGB").save(out/f"{kind}-{suffix}.png",optimize=True)
        save(np.stack([color+c for c in tint],axis=-1),2048 if kind=="skin" else 1024,"base")
        dx=(np.roll(height,1,1)-np.roll(height,-1,1))*.5
        dy=(np.roll(height,1,0)-np.roll(height,-1,0))*.5
        normal=np.stack([dx,dy,np.ones_like(dx)],axis=-1)
        normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
        save((normal*.5+.5)*255,1024 if kind=="skin" else 512,"normal")
        save(np.stack([np.full_like(rough,255),rough*255,np.full_like(rough,255)],axis=-1),512,"mr")
if __name__=="__main__":generate(sys.argv[1])
