"""Build compact offline runtime models from the exact Enhancement 083 GLBs.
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
    assert d['asset']['version']=='2.0' and len(d['skins'])==1 and len(d['nodes'])==23 and d['skins'][0]['joints']==list(range(22))
    def get(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
        dt={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
        dim={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        assert 'byteStride' not in v
        return np.frombuffer(buf,dtype=dt,count=a['count']*dim,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,dim)
    materials=[]
    for m in d['materials']:
        p=m['pbrMetallicRoughness'];rgb=''.join(f'{round(x*255):02x}' for x in p['baseColorFactor'][:3])
        # 083 has one texture group per material, with 3 consecutive map indices.
        idx=p['baseColorTexture']['index']; assert idx%3==0
        assert p['metallicRoughnessTexture']['index']==idx+2 and m['normalTexture']['index']==idx+1
        materials.append(dict(color='#'+rgb,rough=p['roughnessFactor'],metal=p['metallicFactor'],normal=m['normalTexture'].get('scale',1),emissive=bool(m.get('emissiveFactor')),double=m.get('doubleSided',False),tex=idx//3))
    parts=[];chunks=[[] for _ in range(5)]
    for m in d['meshes'][0]['primitives']:
        a=m['attributes'];p=get(a['POSITION']);norm=get(a['NORMAL']).copy();j=get(a['JOINTS_0']);w=get(a['WEIGHTS_0']);uv=get(a['TEXCOORD_0']);ind=get(m['indices']).flatten().astype('int32')
        assert np.max(np.abs(p*POS_SCALE))<32767 and np.max(np.abs(uv*UV_SCALE))<32767
        assert not np.any(w[:,2:]) and np.all(w[:,0].astype('int32')+w[:,1]==255) and np.max(j)<22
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
    assert [c['name'] for c in clips[4:]]==['Expression - focus','Expression - resolve','Brace']
    clips=clips[:4]+[clips[6],clips[4],clips[5]]
    meta=dict(parts=parts,materials=materials,nodes=d['nodes'][:22],inverse=get(d['skins'][0]['inverseBindMatrices']).flatten().tolist(),clips=clips,vertices=sum(x[0] for x in parts),triangles=sum(x[1]//3 for x in parts))
    assert meta['vertices']==row['vertices'] and meta['triangles']==row['triangles']
    j=json.dumps(meta,separators=(',',':')).encode()
    out=struct.pack('<I',len(j))+j+b''.join(b''.join(a) for a in chunks)
    return dict(sourceSHA256=row['sha256'],vertices=meta['vertices'],triangles=meta['triangles'],**packet(out))

def main():
    asset_dir=pathlib.Path(sys.argv[1]);map_dir=pathlib.Path(sys.argv[2])
    manifest=(asset_dir/'production-manifest.json').read_bytes()
    assert digest(manifest)=='f41f486d2d6e4c1cdc2c6dd43ba1e955ed5776e67eff594742b3dc42e7091489'
    m=json.loads(manifest)
    assert m['sourceGame']=='0.77.0' and len(m['assets'])==18
    roster={};source_maps={f.stem:f.read_bytes() for f in map_dir.glob('*.png')}
    names=['fabric','leather','metal','skin','hair']
    assert set(source_maps)=={f'{cat}-{kind}' for cat in names for kind in ['base','normal','mr']}
    for row in m['assets']:
        key=row['character'] if row['variant']=='standard' else 'rook-field'
        raw=(asset_dir/row['file']).read_bytes(); assert digest(raw)==row['sha256'] and len(raw)==row['bytes']
        n=struct.unpack_from('<I',raw,12)[0]; d=json.loads(raw[20:20+n])
        assert [im['name'] for im in d['images']]==[f'{cat}-{kind}' for cat in names for kind in ['base','normal','mr']]
        for im in d['images']:
            v=d['bufferViews'][im['bufferView']];o=28+n+v.get('byteOffset',0)
            assert raw[o:o+v['byteLength']]==source_maps[im['name']],im['name']
        roster.setdefault(key,{})[row['lod']]=build(asset_dir/row['file'],row)
        print(key,row['lod'],roster[key][row['lod']]['packedBytes'])
    assert len(roster)==9 and all(set(v)=={'tactical','closeup'} for v in roster.values())
    import io
    def texture_bank(size):
        maps=[]
        for cat in names:
            chans=[]
            for kind,channels in [('base',(0,1,2)),('normal',(0,1)),('mr',(1,2))]:
                img=Image.open(io.BytesIO(source_maps[f'{cat}-{kind}'])).convert('RGB').resize((size,size),Image.Resampling.LANCZOS)
                a=np.asarray(img);chans.extend(a[:,:,c].tobytes() for c in channels)
            maps.append(b''.join(chans))
        return packet(b''.join(maps))
    def write(file,entries,size,edition):
        out={'format':'cin-roster-q2','edition':edition,'alphabet':ALPHABET,'posScale':POS_SCALE,'uvScale':UV_SCALE,'normScale':NORM_SCALE,'textureSize':size,'maps':texture_bank(size),'roster':entries}
        dest=ROOT/file;dest.write_text('// Original CIN 083 GLBs — compact quantized runtime copies; do not edit.\nglobalThis.CINRosterData='+json.dumps(out,separators=(',',':'))+';\n')
        print(edition,'runtime data bytes:',dest.stat().st_size)
    write('character-roster-data.js',roster,256,'desktop')
    # Browser edition preserves the existing Studio 2 MiB bounded document.
    # It has every tactical rig and expression; high detail is desktop-only.
    write('character-roster-web-data.js',{k:{'tactical':v['tactical']} for k,v in roster.items()},128,'web')
if __name__=='__main__': main()
