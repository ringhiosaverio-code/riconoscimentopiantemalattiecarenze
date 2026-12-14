"""Lettura a riquadri come nell'app (14/12/2026): quadrato centrale con il suo specchio (coltura, malattie, insetti) e
9 riquadri (griglia 3x3, lato metà del lato corto) letti una volta sola, senza specchio, come fa app/app.js.
Scrive una riga per foto nel formato usato dalle simulazioni della domanda dai riquadri (§36, §46): viste[0] è il
centro, viste[1:] i riquadri con disease/plant/pest (e pest_b1, uguale a pest). Riprendibile.

Uso: python scripts/giri/riquadri_app.py MODELLO.onnx OUT.jsonl foto1 foto2 ... (o @elenco.txt)
"""
import json
import os
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
TESTE = ("disease", "plant", "pest")


def prob(v):
    v = v.mean(0)
    if abs(v.sum() - 1) > 1e-3 or v.min() < 0:
        v = np.exp(v - v.max()); v = v / v.sum()
    return [round(float(q), 5) for q in v]


def tens(im, x0, y0, lato, specchio):
    c = im.crop((int(x0), int(y0), int(x0 + lato), int(y0 + lato))).resize((224, 224), Image.BILINEAR)
    a = ((np.asarray(c, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)
    return np.stack([a, a[:, :, ::-1]]) if specchio else a[None].copy()


def main():
    model, out = sys.argv[1], sys.argv[2]
    fotos = []
    for a in sys.argv[3:]:
        fotos += [l.strip() for l in open(a[1:]) if l.strip()] if a.startswith("@") else [a]
    so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get("THREADS", 2))
    s = ort.InferenceSession(model, so)
    nomi = [o.name for o in s.get_outputs()]
    fatte = set()
    if os.path.exists(out):
        for l in open(out):
            try:
                fatte.add(json.loads(l)["foto"])
            except ValueError:
                pass
    f = open(out, "a")
    for n, p in enumerate(fotos):
        if p in fatte:
            continue
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB"); w, h = im.size; m = min(w, h); t = m / 2
        viste = [("centro", (w - m) / 2, (h - m) / 2, m, True)]
        viste += [(f"r{j}{i}", (w - t) * i / 2, (h - t) * j / 2, t, False) for j in range(3) for i in range(3)]
        rec = {"foto": p, "viste": []}
        for nome, x0, y0, lato, specchio in viste:
            o = dict(zip(nomi, s.run(None, {"image": tens(im, x0, y0, lato, specchio)})))
            v = {"nome": nome, **{hd: prob(o[hd]) for hd in TESTE if hd in o}}
            if nome != "centro" and "pest" in v:
                v["pest_b1"] = v["pest"]
            rec["viste"].append(v)
        f.write(json.dumps(rec) + "\n"); f.flush()
        if n % 100 == 0:
            print(n, len(fotos), flush=True)
    print("FATTO riquadri_app", flush=True)


if __name__ == "__main__":
    main()
