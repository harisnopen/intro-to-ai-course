"""Unpack assets-src/mira.glb into web-friendly files in public/mira/.

Outputs a mesh JSON (base64 typed arrays), compressed textures, material masks
that make the felt look soft and the visor glossy, and the eye positions used
for blinking. Run: python3 scripts/bake-mira.py  (needs pillow, numpy, scipy)
"""
import struct, json, base64, io
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT, SIZE = 'assets-src/mira.glb', 'public/mira/', 1024
f = open(SRC, 'rb'); f.read(12)
clen, _ = struct.unpack('<I4s', f.read(8)); j = json.loads(f.read(clen))
blen, _ = struct.unpack('<I4s', f.read(8)); blob = f.read(blen)
prim = j['meshes'][0]['primitives'][0]; mat = j['materials'][0]; pbr = mat['pbrMetallicRoughness']
CT = {5126: '<f4', 5123: '<u2', 5125: '<u4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    return np.frombuffer(blob, dtype=CT[a['componentType']], count=a['count'] * NC[a['type']],
                         offset=bv.get('byteOffset', 0) + a.get('byteOffset', 0))

def img(tex):
    bv = j['bufferViews'][j['images'][j['textures'][tex['index']]['source']]['bufferView']]
    o = bv.get('byteOffset', 0); return Image.open(io.BytesIO(blob[o:o + bv['byteLength']])).convert('RGB')

pos = acc(prim['attributes']['POSITION']).astype('<f4').reshape(-1, 3)
nor = acc(prim['attributes']['NORMAL']).astype('<f4').reshape(-1, 3)
uv = acc(prim['attributes']['TEXCOORD_0']).astype('<f4').reshape(-1, 2)
idx = acc(prim['indices']).astype('<u4')
b64 = lambda a: base64.b64encode(a.tobytes()).decode()

color = img(pbr['baseColorTexture']); normal = img(mat['normalTexture'])
c = np.asarray(color).astype(np.float32)
mx, mn = c.max(2), c.min(2); sat = (mx - mn) / np.maximum(mx, 1); val = mx / 255
r, g, b = c[..., 0], c[..., 1], c[..., 2]
eyes = (val > 0.86) & (sat < 0.22)                       # white eyes (and chest light centre)
visor = (val < 0.36) & ~eyes                              # dark glass
felt = (b > r * 1.25) & (b > g * 1.25) & (val >= 0.36) & (sat > 0.35)
glowy = eyes | ((g > r * 1.08) & (g > b * 1.02) & (val > 0.6)) | ((r > g * 1.1) & (b > g * 1.1) & (val > 0.8) & (sat < 0.3))

rough = np.full(c.shape[:2], 0.5, np.float32); rough[felt] = 0.96; rough[visor] = 0.1; rough[eyes] = 0.3
orm = np.zeros_like(c); orm[..., 0] = 255; orm[..., 1] = rough * 255; orm[..., 2] = 0     # G roughness, B metalness
sheen = np.zeros_like(c); sheen[felt] = (150, 140, 255)
emis = np.zeros_like(c); emis[glowy] = c[glowy]

def save(arr, name, q=88, size=SIZE, blur=1.5):
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur))
    im.resize((size, size), Image.LANCZOS).save(OUT + name, quality=q)

color.resize((SIZE, SIZE), Image.LANCZOS).save(OUT + 'color.jpg', quality=88)
normal.resize((SIZE, SIZE), Image.LANCZOS).save(OUT + 'normal.jpg', quality=92)
save(orm, 'orm.jpg', 85, 512); save(sheen, 'sheen.jpg', 80, 512); save(emis, 'emissive.jpg', 85, 512, blur=2)

# eye positions: clusters of white vertices on the front of the visor
from scipy.cluster.hierarchy import fcluster, linkage
H, W = c.shape[:2]
px = np.clip(uv[:, 0] * W, 0, W - 1).astype(int); py = np.clip(uv[:, 1] * H, 0, H - 1).astype(int)
vc = c[py, px]; vmx, vmn = vc.max(1), vc.min(1)
sel = (vmx > 215) & ((vmx - vmn) < 30) & (pos[:, 2] > 0.1) & (pos[:, 1] > 0)
P, N = pos[sel], nor[sel]
lab = fcluster(linkage(P, 'single'), 0.06, 'distance')
groups = sorted(np.unique(lab), key=lambda k: -(lab == k).sum())[:2]
out_eyes = []
for k in sorted(groups, key=lambda k: P[lab == k][:, 0].mean()):
    p = P[lab == k]; n = N[lab == k].mean(0); n /= np.linalg.norm(n)
    out_eyes.append({'center': [round(float(x), 4) for x in p.mean(0)], 'normal': [round(float(x), 4) for x in n],
                     'w': round(float(np.ptp(p[:, 0])), 4), 'h': round(float(np.ptp(p[:, 1])), 4)})
# mouth anchor: the visor surface midway between the eyes, a little below them
mouth = None
if len(out_eyes) == 2:
    ey = (out_eyes[0]['center'][1] + out_eyes[1]['center'][1]) / 2
    eh = (out_eyes[0]['h'] + out_eyes[1]['h']) / 2
    my = ey - eh * 0.95
    near = (np.abs(pos[:, 0]) < 0.05) & (np.abs(pos[:, 1] - my) < 0.03) & (pos[:, 2] > 0.2)
    if near.sum() >= 3:
        n = nor[near].mean(0); n /= np.linalg.norm(n)
        mouth = {'center': [0.0, round(float(my), 4), round(float(pos[near][:, 2].max()), 4)], 'normal': [round(float(x), 4) for x in n]}
vis_px = c[visor]; visor_rgb = [int(x) for x in np.median(vis_px, 0)] if len(vis_px) else [20, 22, 60]
json.dump({'position': b64(pos), 'normal': b64(nor), 'uv': b64(uv), 'index': b64(idx), 'eyes': out_eyes, 'mouth': mouth,
           'visorColor': visor_rgb, 'bounds': {'min': pos.min(0).round(4).tolist(), 'max': pos.max(0).round(4).tolist()}},
          open(OUT + 'mesh.json', 'w'))
print('eyes', out_eyes, 'mouth', mouth, 'visor', visor_rgb)
print('share felt %.2f visor %.2f eyes %.3f' % (felt.mean(), visor.mean(), eyes.mean()))
