"""Probabilità complete della malattia (Y e ramo fuso) su validazione e test, stesse regole di eval_web."""
import csv, json, os, random, sys
from collections import defaultdict
from pathlib import Path
import numpy as np, onnxruntime as ort, yaml
from PIL import Image
root = Path('/home/user/riconoscimentopiantemalattiecarenze'); S = Path(sys.argv[1]); out = sys.argv[2]
SIN_M = yaml.safe_load(open(root / 'configs/sinonimi_malattie.yaml')) or {}
R = json.load(open(S / 'webYd/readers.json')); cls = [SIN_M.get(c['label'], c['label']) for c in R['disease']['classes']]
mean = np.array([0.485, 0.456, 0.406], np.float32); std = np.array([0.229, 0.224, 0.225], np.float32)
def prep(p):
    im = Image.open(p).convert('RGB'); w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224), Image.BILINEAR)
    a = ((np.asarray(im, np.float32) / 255 - mean) / std).transpose(2, 0, 1)
    return np.stack([a, a[:, :, ::-1]])
allr = list(csv.DictReader(open(root / 'data/processed/manifest_v2_Z.csv')))
rng = random.Random(0); sel = []
for split in ('val', 'test'):
    by = defaultdict(list)
    for r in allr:
        d = SIN_M.get(r['disease'], r['disease'])
        if r['split'] == split and d and d in cls: by[r['source']].append(r)
    for s, v in sorted(by.items()):
        if s.startswith('agml') or s == 'plantseg': continue
        cap = 400 if s == 'plantvillage' else 700 if s == 'inat_calabria' else (400 if split == 'val' else 10**6)
        if len(v) > cap: v = rng.sample(v, cap)
        sel += [(split, s, x) for x in v]
print(len(sel), flush=True)
so = ort.SessionOptions(); so.intra_op_num_threads = 4; so.add_session_config_entry('session.intra_op.allow_spinning', '0')
ses = [ort.InferenceSession(str(S / m / 'plantcare.onnx'), so) for m in ('webYd', 'webFT')]
P = np.zeros((2, len(sel), len(cls)), np.float32)
for i, (_, _, r) in enumerate(sel):
    x = prep(root / 'data' / r['path'])
    for k, s in enumerate(ses):
        P[k, i] = s.run(['disease'], {'image': x})[0].mean(0)
    if i % 500 == 0: print(i, flush=True)
np.savez(out, Y=P[0], F=P[1], split=np.array([a for a, _, _ in sel]), fonte=np.array([b for _, b, _ in sel]),
         vera=np.array([SIN_M.get(r['disease'], r['disease']) for _, _, r in sel]), cls=np.array(cls))
print('PROBS_FATTO', flush=True)
