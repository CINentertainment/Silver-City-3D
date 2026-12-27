"""Package the original 088 close-up models separately from both HTML documents.
Run after build-detail-textures.py and build-detail-models.js; no network."""
from pathlib import Path
import importlib.util,hashlib,io,json,struct,sys
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('base',ROOT/'build-character-roster.py')
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
art=Path(sys.argv[1]);maps=Path(sys.argv[2]);raw=(art/'production-manifest.json').read_bytes();m=json.loads(raw)
assert m['format']=='cin-detail-character-production-v1' and len(m['assets'])==9
assert m['sourceSceneSHA256']=='d90f0c1023d42fcdabd689d0f3800ee004c59fa6dd81e93c09fe470f42b23fc5'
names=['fabric','leather','metal','skin','hair']
source_maps={f.stem:f.read_bytes() for f in maps.glob('*.png')};assert set(source_maps)=={f'{cat}-{k}' for cat in names for k in ['base','normal','mr']}
roster={}
for row in m['assets']:
    p=art/row['file'];b=p.read_bytes();assert base.digest(b)==row['sha256'] and len(b)==row['bytes']
    n=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+n]);assert [im['name'] for im in d['images']]==[f'{cat}-{kind}' for cat in names for kind in ['base','normal','mr']]
    for im in d['images']:
        v=d['bufferViews'][im['bufferView']];o=28+n+v.get('byteOffset',0)
        assert b[o:o+v['byteLength']]==source_maps[im['name']],im['name']
    key=row['character'] if row['variant']=='standard' else 'rook-field'
    assert row['lod']=='closeup' and key not in roster and row['vertices']<=36000 and row['triangles']<=40000
    pkt=base.build(p,row);assert pkt['bytes']<=950000
    roster[key]={'closeup':pkt};print(key,row['triangles'],row['vertices'],pkt['packedBytes'])
bank=[]
for cat in names:
    chans=[]
    for kind,channels in [('base',(0,1,2)),('normal',(0,1)),('mr',(1,2))]:
        img=Image.open(io.BytesIO(source_maps[f'{cat}-{kind}'])).convert('RGB').resize((512,512),Image.Resampling.LANCZOS);a=np.asarray(img);chans.extend(a[:,:,c].tobytes() for c in channels)
    pkt=base.packet(b''.join(chans));assert pkt['bytes']==7*512*512 and pkt['packedBytes']<=900000
    bank.append(pkt);print(cat,pkt['packedBytes'])
data={'format':'cin-roster-q2','edition':'detail','revision':88,'alphabet':base.ALPHABET,'posScale':base.POS_SCALE,'uvScale':base.UV_SCALE,'normScale':base.NORM_SCALE,'textureSize':512,'maps':bank,'roster':roster,'sourceManifestSHA256':base.digest(raw)}
payload=json.dumps(data,separators=(',',':')).encode();assert len(payload)<8*1024*1024
out=ROOT/'web/silver-city/play/assets';out.mkdir(parents=True,exist_ok=True);file=out/'detail-roster-088.json';file.write_bytes(payload)
pin={'revision':88,'file':'detail-roster-088.json','bytes':len(payload),'sha256':base.digest(payload),'sourceManifestSHA256':data['sourceManifestSHA256']}
(ROOT/'detail-pack-pin.js').write_text('// Immutable CIN 088 source-derived detail pack pin.\nglobalThis.CINDetailPin=Object.freeze('+json.dumps(pin,separators=(',',':'))+');\nif(typeof module!=="undefined"&&module.exports)module.exports=globalThis.CINDetailPin;\n')
print('Pack',pin)
