"""Zoom guidato (idea 4): nel quadrante più sospetto (dei 4 angoli r00 r02 r20 r22, lato 0,5) si leggono 4 riquadri
di lato 0,25 (ingrandimento 4x). Sospetto = (1 - p sana) + somma degli insetti dei gruppi della chiave.
Uso: python zoom_guidato.py MODELLO IN.jsonl OUT.jsonl"""
import json, sys, os, numpy as np, onnxruntime as ort
from PIL import Image, ImageOps
ROOT = '/home/user/riconoscimentopiantemalattiecarenze'
R = json.load(open(f'{ROOT}/app/data/readers.json')); K = json.load(open(f'{ROOT}/app/data/chiave_sintomi.json'))
DL = [c['label'] for c in R['disease']['classes']]; PEL = [c['label'] for c in R['pest']['classes']]
H = DL.index('healthy')
ins = sorted({PEL.index(l) for g in K['insetti_riquadri']['gruppi'] for l in g['insetti'] if l in PEL})
mean = np.array([0.485, 0.456, 0.406], np.float32); std = np.array([0.229, 0.224, 0.225], np.float32)
so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get('THREADS', 2))
s = ort.InferenceSession(sys.argv[1], so); names = [o.name for o in s.get_outputs()]
def prob(v):
    v = v[0]
    if abs(v.sum() - 1) > 1e-3 or v.min() < 0: v = np.exp(v - v.max()); v = v / v.sum()
    return v
fatte = set()
if os.path.exists(sys.argv[3]):
    for l in open(sys.argv[3]):
        try: fatte.add(json.loads(l)['foto'])
        except Exception: pass
f = open(sys.argv[3], 'a')
for n, l in enumerate(open(sys.argv[2])):
    r = json.loads(l)
    if r['foto'] in fatte: continue
    vv = {v['nome']: v for v in r['viste']}
    sc = {q: (1 - vv[q]['disease_b1'][H]) + float(np.array(vv[q]['pest_b1'])[ins].sum()) for q in ('r00', 'r02', 'r20', 'r22')}
    q = max(sc, key=sc.get); j, i = int(q[1]) // 2, int(q[2]) // 2
    im = ImageOps.exif_transpose(Image.open(r['foto'])).convert('RGB'); w, h = im.size; t = min(w, h) * 0.5
    x0, y0 = (w - t) * i, (h - t) * j
    for b in range(2):
        for a in range(2):
            xs, ys, ts = x0 + a * t / 2, y0 + b * t / 2, t / 2
            c = im.crop((int(xs), int(ys), int(xs + ts), int(ys + ts))).resize((224, 224), Image.BILINEAR)
            x = ((np.asarray(c, np.float32) / 255 - mean) / std).transpose(2, 0, 1)[None].copy()
            o = dict(zip(names, s.run(None, {'image': x})))
            v = {'nome': f'z{b}{a}', 'quadrante': q}
            for hd in ('disease', 'plant', 'pest'):
                v[hd + '_b1'] = [round(float(p), 5) for p in prob(o[hd])]
            r['viste'].append(v)
    f.write(json.dumps(r) + '\n'); f.flush()
    if n % 25 == 0: print(n, flush=True)
print('FATTO zoom', flush=True)
