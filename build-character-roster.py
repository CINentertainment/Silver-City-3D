"""Build compact offline runtime models from the exact Enhancement 081 GLBs.
Requires Python, NumPy and Pillow (build time only). No network resources.
The original GLBs remain unmodified; the game copies are quantized and mapped.
"""
import hashlib, json, pathlib, struct, sys, zlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent
# Printable ASCII without HTML/script breakout or JS string delimiters.
ALPHABET = ''.join(chr(i) for i in range(33,127) if chr(i) not in '"\'\\<>&`$')[:85]
assert len(ALPHABET)==85 and len(set(ALPHABET))==85
POS_SCALE=1111.111111111111; UV_SCALE=256; NORM_SCALE=63

def digest(b): return hashlib.sha256(b).hexdigest()
def encode85(b):
    b+=b'\0'*((-len(b))%4)
    out=[]
    for (x,) in struct.iter_unpack('>I',b):
        s=[]
        for _ in range(5): x,r=divmod(x,85);s.append(ALPHABET[r])
        out.extend(reversed(s))
    return ''.join(out)

def packet(raw):
    c=zlib.compress(raw,9)
    return dict(bytes=len(raw),packedBytes=len(c),crc=zlib.crc32(raw),data=encode85(c))

def stream(x):
    y=np.ascontiguousarray(x.T)
    return y.view('u1').reshape(-1,y.dtype.itemsize).T.tobytes()
def delta(data):
    return stream(np.diff(data,axis=0,prepend=np.zeros((1,data.shape[1]),dtype=data.dtype)))

def build(path,row):
    raw=path.read_bytes();assert digest(raw)==row['sha256']
    n,=struct.unpack_from('<I',raw,12)
    d=json.loads(raw[20:20+n]);buf=raw[28+n:]
    assert d['asset']['version']=='2.0' and len(d['skins'])==1 and len(d['nodes'])==18
    def get(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
        dt={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
        dim={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        assert 'byteStride' not in v
        return np.frombuffer(buf,dtype=dt,count=a['count']*dim,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,dim)
    materials=[]
    for m in d['materials']:
        p=m['pbrMetallicRoughness'];rgb=''.join(f'{round(x*255):02x}' for x in p['baseColorFactor'][:3])
        # 081 has one texture group per material, with 3 consecutive map indices.
        idx=p['baseColorTexture']['index']; assert idx%3==0
        assert p['metallicRoughnessTexture']['index']==idx+2 and m['normalTexture']['index']==idx+1
        materials.append(dict(color='#'+rgb,rough=p['roughnessFactor'],metal=p['metallicFactor'],normal=m['normalTexture'].get('scale',1),emissive=bool(m.get('emissiveFactor')),double=m.get('doubleSided',False),tex=idx//3))
    parts=[];chunks=[[] for _ in range(5)]
    for m in d['meshes'][0]['primitives']:
        a=m['attributes'];p=get(a['POSITION']);norm=get(a['NORMAL']).copy();j=get(a['JOINTS_0']);w=get(a['WEIGHTS_0']);uv=get(a['TEXCOORD_0']);ind=get(m['indices']).flatten().astype('int32')
        assert np.max(np.abs(p*POS_SCALE))<32767 and np.max(np.abs(uv*UV_SCALE))<32767
        assert not np.any(w[:,2:]) and np.all(w[:,0].astype('int32')+w[:,1]==255) and np.max(j)<17
        assert np.max(ind)<len(p) and len(ind)%3==0
        pos=np.rint(p*POS_SCALE).astype('<i2');uv=np.rint(uv*UV_SCALE).astype('<i2')
        norm/=np.maximum(np.sum(np.abs(norm),axis=1,keepdims=True),1e-7)
        nxy=norm[:,:2].copy();mask=norm[:,2]<0
        nxy[mask]=(1-np.abs(nxy[mask,::-1]))*np.sign(nxy[mask]+1e-10)
        nxy=np.rint(nxy*NORM_SCALE).astype('i1')
        chunks[0].append(delta(pos));chunks[1].append(delta(nxy));chunks[2].append(delta(uv))
        chunks[3].append(stream(j[:,:2])+stream(w[:,:1]))
        chunks[4].append(stream(np.diff(ind,prepend=0).astype('<i2').reshape(-1,1)))
        parts.append([len(p),len(ind),m['material']])
    clips=[]
    for a in d['animations']:
        tracks=[]
        for chan in a['channels']:
            s=a['samplers'][chan['sampler']]
            tracks.append(dict(j=chan['target']['node'],kind=chan['target']['path'],t=get(s['input']).flatten().tolist(),out=get(s['output']).flatten().tolist(),dim=get(s['output']).shape[1]))
        clips.append(dict(name=a['name'],channels=tracks))
    meta=dict(parts=parts,materials=materials,nodes=d['nodes'][:17],inverse=get(d['skins'][0]['inverseBindMatrices']).flatten().tolist(),clips=clips,vertices=sum(x[0] for x in parts),triangles=sum(x[1]//3 for x in parts))
    assert meta['vertices']==row['vertices'] and meta['triangles']==row['triangles']
    j=json.dumps(meta,separators=(',',':')).encode()
    out=struct.pack('<I',len(j))+j+b''.join(b''.join(a) for a in chunks)
    return dict(sourceSHA256=row['sha256'],vertices=meta['vertices'],triangles=meta['triangles'],**packet(out))

def main():
    asset_dir=pathlib.Path(sys.argv[1]);map_dir=pathlib.Path(sys.argv[2])
    m=json.loads((asset_dir/'production-manifest.json').read_text())
    assert m['sourceGame']=='0.76.0' and len(m['assets'])==8
    # Anchor the approved copies to the independent reviewed source digests.
    expected={'Rook-tactical':'79ff0307a83bb8e081764b92aa966a1f0354057a1315b8aea18fad7666c76c00','Rook-closeup':'c3dea185fc751ff0f189f95b7820e3278dcd5d3ee571f0302db0aafe2d56283c','Iven-tactical':'71ad3b7211f9a352aad5a0a84e715d4ecb40bc2610e6566152a8c54f25bb8408','Iven-closeup':'d1859ee721e3962757d4fd4b074c89202919be15823414aa1283c9d484059534','Nera-tactical':'cc5d3ffc5a95b898c0b02625710758a6af0c74d6be8eb46098a7cf7c619c1529','Nera-closeup':'5ddc21bf6e9a5bf983dad8497ed1b5756a1352e62f8e682abc7547497264198d','Tarn-tactical':'d70dd094e5e581c06513c5fbb1e37479a65903a5eb6295444ca43af27bcb2757','Tarn-closeup':'c33b6deb7f68bc690db3ac59d9efeefee37809020e10847d92f3119a7ba082b5'}
    roster={}
    for row in m['assets']:
        key=row['character'].title()+'-'+row['lod'];assert row['sha256']==expected[key]
        roster.setdefault(row['character'],{})[row['lod']]=build(asset_dir/row['file'],row)
        print(key,roster[row['character']][row['lod']]['packedBytes'])
    # 256x256 maps for the CPU rasterizer; use the actual original texture imagery.
    # Preserve RGB base color, normal X/Y, roughness G and metallic B.
    maps=[]
    # Texture index ordering follows the GLB image names below.
    first=m['assets'][0];raw=(asset_dir/first['file']).read_bytes();n=struct.unpack_from('<I',raw,12)[0];d=json.loads(raw[20:20+n])
    for i in range(0,len(d['textures']),3):
        chans=[]
        names=[]
        for k,channels in [(0,(0,1,2)),(1,(0,1)),(2,(1,2))]:
            im=d['images'][d['textures'][i+k]['source']];v=d['bufferViews'][im['bufferView']];o=28+n+v.get('byteOffset',0)
            import io
            b=raw[o:o+v['byteLength']]
            # Confirm exact map bytes reside in the supplied source map folder.
            assert any(f.read_bytes()==b for f in map_dir.glob('*.png'))
            img=Image.open(io.BytesIO(b)).convert('RGB').resize((256,256),Image.Resampling.LANCZOS)
            a=np.asarray(img);chans.extend(a[:,:,c].tobytes() for c in channels);names.append(im.get('name',''))
        maps.append(b''.join(chans));print('map',i//3,names)
    out={'format':'cin-roster-q1','alphabet':ALPHABET,'posScale':POS_SCALE,'uvScale':UV_SCALE,'normScale':NORM_SCALE,'textureSize':256,'maps':packet(b''.join(maps)),'roster':roster}
    dest=ROOT/'character-roster-data.js';dest.write_text('// Original CIN 081 GLBs — compact quantized runtime copies; do not edit.\nglobalThis.CINRosterData='+json.dumps(out,separators=(',',':'))+';\n')
    print('Runtime data bytes:',dest.stat().st_size)
if __name__=='__main__': main()
