"""Valuta un modello web (ONNX + readers.json) come il browser, per fonte, sulle foto di test.

Con SINONIMI=1 le classi degli insetti che sono la stessa specie con due etichette (configs/sinonimi_insetti.yaml,
una di IP102 e una di iNaturalist) contano come una sola, sia nell'etichetta vera sia nella risposta: serve a
confrontare i modelli fatti prima e dopo l'unione delle due classi sulle stesse foto e sulle stesse classi.

Con PREDS=file.jsonl scrive anche, per ogni foto, l'etichetta vera e le prime 3 risposte con la probabilità di ogni
lettore (serve per l'analisi degli errori per classe). THREADS sceglie i thread di onnxruntime (predefinito 4).
Con SPECCHIO=0 il modello legge solo la foto, senza la copia specchiata (metà del calcolo)."""
import csv, json, os, random, sys
from collections import defaultdict
import numpy as np, onnxruntime as ort, yaml
from PIL import Image
from pathlib import Path
root = Path('/home/user/riconoscimentopiantemalattiecarenze')
model, readers = sys.argv[1], json.load(open(sys.argv[2]))
heads = [h for h in ('plant', 'disease', 'deficiency', 'pest') if h in readers]
SIN = yaml.safe_load(open(root / 'configs/sinonimi_insetti.yaml')) if os.environ.get('SINONIMI') == '1' else {}
SIN_M = yaml.safe_load(open(root / 'configs/sinonimi_malattie.yaml')) if os.environ.get('SINONIMI') == '1' else {}
canon = lambda h, l: SIN.get(l, l) if h == 'pest' else (SIN_M.get(l, l) if h == 'disease' else l)
cls = {h: [canon(h, c['label']) for c in readers[h]['classes']] for h in heads}
mean = np.array([0.485, 0.456, 0.406], np.float32); std = np.array([0.229, 0.224, 0.225], np.float32)
def prep(p):
    im = Image.open(p).convert('RGB'); w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224), Image.BILINEAR)
    a = ((np.asarray(im, np.float32) / 255 - mean) / std).transpose(2, 0, 1)
    return np.stack([a, a[:, :, ::-1]]) if os.environ.get('SPECCHIO', '1') != '0' else a[None]
rows = [r for r in csv.DictReader(open(root / sys.argv[4] if len(sys.argv) > 4 else root / 'data/processed/manifest_v2_A.csv')) if r['split'] == 'test']
rng = random.Random(0); by = defaultdict(list)
for r in rows: by[r['source']].append(r)
ip = defaultdict(list)
for r in by['ip102']: ip[r['pest']].append(r)
sets = {'plantdoc': by['plantdoc'], 'plantwild': by['plantwild'], 'inatag': by['inatag'],
        'plantvillage': rng.sample(by['plantvillage'], min(400, len(by['plantvillage']))),
        'ip102': [x for _, v in sorted(ip.items()) for x in rng.sample(v, min(25, len(v)))],
        'inat_calabria': rng.sample(by['inat_calabria'], min(700, len(by['inat_calabria']))),
        'fieldvitis': by['fieldvitis'], 'contributi': by['contributi'],
        'diamos': by['diamos'], 'vinevirus': by['vinevirus'],
        'agml_orange': rng.sample(by['agml_orange'], min(400, len(by['agml_orange']))),
        'agml_cucumber': by['agml_cucumber'], 'agml_watermelon': by['agml_watermelon'],
        'bugwood': by['bugwood'], 'observation': by['observation'], 'verificate': by['verificate'], 'aperti': by['aperti'], 'danni': by['danni'], 'inat_colture': by['inat_colture'], 'inat_sud': by['inat_sud'], 'inat_med': by['inat_med'], 'mendeley_pk': by['mendeley_pk'], 'osf_cds': by['osf_cds'], 'fumaggine': by['fumaggine'], 'ritagli': by['ritagli'], 'agrumi_campo': by['agrumi_campo'], 'banco_agrumi': by['banco_agrumi'],
        'banco_olivo': by['banco_olivo'], 'banco_vite': by['banco_vite'], 'banco_pomodoro': by['banco_pomodoro']}
for k in os.environ.get('FONTI', '').split(','):  # fonti nuove non elencate sopra: tutte le loro foto di prova
    if k and k not in sets: sets[k] = by[k]
sets = {k: v for k, v in sets.items() if v and (not os.environ.get('FONTI') or k in os.environ['FONTI'].split(','))}
so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get('THREADS', 4))
so.add_session_config_entry('session.intra_op.allow_spinning', '0')
# RIPRENDI=1 (con PREDS): le foto già nel file PREDS non si rileggono, si contano dalla riga scritta (dopo un riavvio
# della macchina la valutazione riparte da dove era)
fatte = {}
if os.environ.get('RIPRENDI') == '1' and os.environ.get('PREDS') and os.path.exists(os.environ['PREDS']):
    for l in open(os.environ['PREDS']):
        try: x = json.loads(l); fatte[(x['fonte'], x['path'])] = x
        except (ValueError, KeyError): pass
    print('riprendo:', len(fatte), 'foto già lette', flush=True)
    with open(os.environ['PREDS'], 'w') as g:  # riscrive solo le righe intere
        for x in fatte.values(): g.write(json.dumps(x, ensure_ascii=False) + '\n')
pf = open(os.environ['PREDS'], 'a' if fatte else 'w') if os.environ.get('PREDS') else None
def prob(v):
    v = v.mean(0)
    if abs(v.sum() - 1) > 1e-3 or v.min() < 0: v = np.exp(v - v.max()); v = v / v.sum()
    return v
s = ort.InferenceSession(model, so); names = [o.name for o in s.get_outputs()]
out = {}
for sname, rs in sets.items():
    res = {h: [0, 0] for h in heads}
    for r in rs:
        x = fatte.get((sname, r['path']))
        if x is not None:
            for h in heads:
                vera = canon(h, r.get(h) or '')
                if vera and vera in cls[h] and h in x:
                    res[h][0] += int(x[h]['top'][0][0] == vera); res[h][1] += 1
            continue
        o = dict(zip(names, s.run(None, {'image': prep(root / 'data' / r['path'])})))
        if pf:
            rec = {'fonte': sname, 'path': r['path']}
            for h in heads:
                if h in o:
                    pv = prob(o[h]); top = np.argsort(-pv)[:3]
                    rec[h] = {'vera': canon(h, r.get(h) or ''), 'top': [[cls[h][int(i)], round(float(pv[i]), 4)] for i in top]}
            pf.write(json.dumps(rec, ensure_ascii=False) + '\n')
        for h in heads:
            vera = canon(h, r.get(h) or '')
            if vera and vera in cls[h] and h in o:
                res[h][0] += int(cls[h][int(o[h].mean(0).argmax())] == vera); res[h][1] += 1
    out[sname] = {h: (round(c / n, 4), n) for h, (c, n) in res.items() if n}
    print(f"{sname:13s} " + " ".join(f"{h}={c/n:.3f}(n={n})" for h, (c, n) in res.items() if n), flush=True)
if len(sys.argv) > 3: json.dump(out, open(sys.argv[3], 'w'), indent=1)
