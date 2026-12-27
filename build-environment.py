"""Pack reviewed CIN 085 static geometry and original surface maps for offline Silver City.
Python 3 + NumPy/Pillow, build time only. Source packets and maps are SHA-256 pinned.
Usage: python build-environment.py ART_DIR RUNTIME_DIR
"""
from pathlib import Path
import hashlib,io,json,struct,sys,zlib,zipfile
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parent
ALPHABET=''.join(chr(i) for i in range(33,127) if chr(i) not in '"\'\\<>&`$')[:85]
ART_SHA='57ece221ec60f5f48dc93829bc336034907391d6ff9b5ce8820f1769f3b53465'
RUNTIME_SHA={'browser':'43710c77b2dd2ba72151ef5364e920019ce879f1ec192cb6c839510dc03cfd50','desktop':'0a12b36493fe46ecf2af313f6c6fde7f5dd07739d5e38a28bbf5f960c6f08ce6'}
MATERIALS=['concrete','steel','paint','pavement','rubber','brass','glass','lamp']
def sha(b):return hashlib.sha256(b).hexdigest()
def pack(b):
 c=zlib.compress(b,9);s=[]
 for (v,) in struct.iter_unpack('>I',c+b'\0'*((-len(c))%4)):
  q=[]
  for i in range(5):v,r=divmod(v,85);q.append(ALPHABET[r])
  s.extend(reversed(q))
 return {'bytes':len(b),'packedBytes':len(c),'crc':zlib.crc32(b),'data':''.join(s)}
def build(art,runtime):
 mraw=(art/'production-manifest.json').read_bytes();assert sha(mraw)==ART_SHA;m=json.loads(mraw)
 amap={a['file']:a for a in m['maps']}
 src={(a['id'],a['lod']):a for a in m['assets']}
 for a in src.values():assert sha((art/'models'/a['file']).read_bytes())==a['sha256']
 for a in amap.values():assert sha((art/'texture-maps'/a['file']).read_bytes())==a['sha256']
 for edition,size in [('desktop',128),('browser',32)]:
  filename=runtime/('environment-runtime-'+edition+'.zip');raw=filename.read_bytes();assert sha(raw)==RUNTIME_SHA[edition]
  with zipfile.ZipFile(io.BytesIO(raw)) as z:
   d=json.loads(z.read('runtime-manifest.json'));assert d['production_manifest_sha256']==ART_SHA
   models={}
   for a in d['assets']:
    key=(a['id'],a['lod']);b=z.read(a['file']);assert a['source_sha256']==src[key]['sha256'] and sha(b)==a['sha256'] and a['triangles']==src[key]['triangles']
    groups=[[MATERIALS.index(g['material']),g['vertex_offset'],g['vertex_count'],g['index_offset'],g['index_count']] for g in a['groups']]
    # Preserve exact approved interleaved geometry, including all index order.
    # Reorder bytes into 16-byte-stride vertex planes for better DEFLATE; decoder reverses layout.
    grouped=bytearray()
    for _,vo,n,ioff,ic in groups:
     assert ioff==vo+n*16
     v=np.frombuffer(b[vo:ioff],dtype='u1').reshape(n,16)
     grouped.extend(v.T.copy().tobytes());grouped.extend(b[ioff:ioff+ic*2])
     pad=(-len(grouped))%4;grouped.extend(b'\0'*pad)
    assert len(grouped)==len(b)
    models.setdefault(a['id'],{})[a['lod']]={**pack(bytes(grouped)),'bounds':[list(map(lambda x:round(x,7),q)) for q in a['bounds']],'groups':groups,'triangles':a['triangles'],'source':a['source_sha256'],'geometry':a['sha256']}
   banks=[]
   for mat in MATERIALS:
    def image(kind,suffix):
     name=f'{mat}-{kind}.{suffix}';b=(art/'texture-maps'/name).read_bytes();assert sha(b)==amap[name]['sha256']
     return np.array(Image.open(io.BytesIO(b)).convert('RGB').resize((size,size),Image.Resampling.LANCZOS))
    base=image('base','jpg');normal=image('normal','png');mr=image('mr','png')
    bank=np.stack([base[:,:,0],base[:,:,1],base[:,:,2],normal[:,:,0],normal[:,:,1],mr[:,:,1],mr[:,:,2]])
    banks.append(bank.astype('u1').tobytes())
   data={'format':'cin-environment-q1','edition':'web' if edition=='browser' else 'desktop','source':ART_SHA,'alphabet':ALPHABET,'textureSize':size,'materials':MATERIALS,'maps':pack(b''.join(banks)),'models':models}
   path=ROOT/('environment-web-data.js' if edition=='browser' else 'environment-data.js')
   path.write_text('// Exact CIN 085 static geometry and downsampled original materials. Generated; do not edit.\nglobalThis.CINEnvironmentData='+json.dumps(data,separators=(',',':'),ensure_ascii=True)+';\n')
   print(edition,'models',sum(map(len,models.values())),'triangles',sum(a['triangles'] for m in models.values() for a in m.values()),'texture size',size,'source bytes',path.stat().st_size)
if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]))
