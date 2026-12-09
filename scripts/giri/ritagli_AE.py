"""Giro AE: ritagli ingranditi delle foto di fumaggine, cocciniglie, macchia grassa e agrumi sani.

Una foto di limone con poche esuvie di cocciniglia e puntini di fumaggine era detta "sana" o "macchia grassa"
(docs/miglioramento.md, sezione sui riquadri): il modello ha visto quasi solo foto intere, non i sintomi piccoli
visti da vicino. Da ogni foto si prendono 9 riquadri (griglia 3x3, lato metà del lato corto, come
$S/riquadri.py) e il modello pubblicato (v22) sceglie quelli da tenere:
- malate (fumaggine, cocciniglie, cocciniglia rossa, macchia grassa): i riquadri in cui il modello vede una malattia
  (probabilità di "sana" < 0,5), qualunque sia; l'etichetta è quella della foto, così la confusione con la
  macchia grassa viene corretta. Al massimo 3 per foto;
- cocciniglie come insetto (13 specie, al massimo 60 foto per specie): i riquadri in cui la specie giusta è fra
  le prime 3 del lettore degli insetti (l'insetto è dentro il riquadro). Al massimo 2 per foto;
- agrumi sani (al massimo 300 foto): 2 riquadri a caso fra quelli detti sani, perché "ingrandito" non diventi
  "malato".
In tutti i casi la coltura della foto deve avere almeno il 10% nel riquadro (niente cielo o terreno).
Le foto di addestramento danno righe di addestramento (fonte "ritagli"); le foto di prova danno un manifest a
parte (data/processed/manifest_AE_ritagli_prova.csv) per misurare il riconoscimento da vicino; le foto di
validazione non si usano. Le foto di prova e validazione restano fuori dall'addestramento. Riprendibile.

Uso: python scripts/giri/ritagli_AE.py MODELLO.onnx READERS.json
"""
import csv
import json
import random
import sys
import zlib
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "data/processed/manifest_v2_AD.csv"
OUT_IMG = ROOT / "data/external/images/ritagli_AE"
STATO = ROOT / "data/processed/ritagli_AE_stato.jsonl"
MALATE = {"agml_lemon:Sooty Mould", "danno:cocciniglie", "agml_citrusuat:Red_scale", "agml_citrusuat:Greasy_spot"}
COCCINIGLIE = {"inat:aonidiella_aurantii", "inat:aspidiotus_nerii", "inat:ceroplastes_rusci", "inat:ceroplastes_sinensis",
               "inat:chrysomphalus_dictyospermi", "inat:coccus_hesperidum", "inat:icerya_purchasi",
               "inat:lepidosaphes_beckii", "inat:parlatoria_oleae", "inat:parlatoria_pergandii", "inat:planococcus_citri",
               "inat:planococcus_ficus", "inat:saissetia_oleae"}
SANE_FONTI = {"inat_sud", "inat_med", "aperti", "agml_lemon", "agml_citrusuat", "agml_citrusfruit"}
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


def gruppo(r):
    if r["disease"] in MALATE:
        return "malate"
    if r["pest"] in COCCINIGLIE:
        return "insetti"
    if r["plant"].startswith("citrus") and r["disease"] == "healthy" and r["source"] in SANE_FONTI:
        return "sane"
    return None


def scelta(rows):
    rng = random.Random(42)
    out = {"train": [], "test": []}
    for split in out:
        g = defaultdict(list)
        for r in rows:
            if r["split"] == split and gruppo(r):
                g[(gruppo(r), r["pest"] if gruppo(r) == "insetti" else "")].append(r)
        for (gr, _), v in sorted(g.items()):
            cap = {"insetti": 60, "sane": 300}.get(gr) if split == "train" else {"insetti": 15, "sane": 80}.get(gr)
            out[split] += v if cap is None or len(v) <= cap else rng.sample(v, cap)
    return out


def riquadri(im):
    w, h = im.size
    t = min(w, h) // 2
    xs, ys = [0, (w - t) // 2, w - t], [0, (h - t) // 2, h - t]
    return [im.crop((x, y, x + t, y + t)) for y in ys for x in xs]


def prep(tiles):
    a = [((np.asarray(t.resize((224, 224), Image.BILINEAR), np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)
         for t in tiles]
    return np.stack(a)


def prob(v):
    if abs(v.sum(-1) - 1).max() > 1e-3 or v.min() < 0:
        v = np.exp(v - v.max(-1, keepdims=True))
        v /= v.sum(-1, keepdims=True)
    return v


def main(onnx_path, readers_path):
    R = json.load(open(readers_path))
    idx = {h: {c["label"]: i for i, c in enumerate(R[h]["classes"])} for h in R}
    sano = idx["disease"]["healthy"]
    rows = list(csv.DictReader(open(MANIFEST, encoding="utf-8")))
    sel = scelta(rows)
    print({s: len(v) for s, v in sel.items()}, flush=True)
    fatte = {}
    if STATO.exists():
        for line in open(STATO):
            d = json.loads(line)
            fatte[d["path"] + "|" + d["split"]] = d
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = 4
    sess = ort.InferenceSession(str(onnx_path), opt)
    names = [o.name for o in sess.get_outputs()]
    f = open(STATO, "a")
    for split, v in sel.items():
        for n, r in enumerate(v):
            key = r["path"] + "|" + split
            if key in fatte:
                continue
            gr = gruppo(r)
            try:
                im = ImageOps.exif_transpose(Image.open(ROOT / "data" / r["path"])).convert("RGB")
            except Exception as e:  # foto illeggibile
                print("salto", r["path"], e, flush=True)
                continue
            tiles = riquadri(im)
            o = {k: prob(x) for k, x in zip(names, sess.run(None, {"image": prep(tiles)}))}
            pp = o["plant"][:, idx["plant"][r["plant"]]] if r["plant"] in idx["plant"] else np.ones(9)
            ok = pp >= 0.1
            if gr == "malate":
                score = 1 - o["disease"][:, sano]
                cand = [i for i in np.argsort(-score) if ok[i] and score[i] >= 0.5][:3]
            elif gr == "insetti":
                j = idx["pest"].get(r["pest"])
                top3 = np.argsort(-o["pest"], axis=1)[:, :3]
                cand = [i for i in np.argsort(-o["pest"][:, j]) if ok[i] and j in top3[i]][:2] if j is not None else []
            else:
                cand = [i for i in range(9) if ok[i] and o["disease"][i, sano] >= 0.5]
                cand = random.Random(zlib.crc32(r["path"].encode())).sample(cand, min(2, len(cand)))
            salvati = []
            for i in cand:
                nome = f"{split}/{zlib.crc32(r['path'].encode()):08x}_{i}.jpg"
                p = OUT_IMG / nome
                p.parent.mkdir(parents=True, exist_ok=True)
                tiles[i].resize((256, 256), Image.LANCZOS).save(p, quality=88)
                salvati.append(str(p.relative_to(ROOT / "data")))
            d = {"path": r["path"], "split": split, "gruppo": gr, "ritagli": salvati,
                 "plant": r["plant"], "organ": r["organ"],
                 "disease": r["disease"] if gr != "insetti" else "", "pest": r["pest"] if gr == "insetti" else ""}
            f.write(json.dumps(d) + "\n")
            f.flush()
            fatte[key] = d
            if n % 100 == 0:
                print(split, n, len(v), flush=True)
    f.close()
    campi = list(rows[0])
    for split, dest in (("train", "data/processed/ritagli_AE_train.csv"), ("test", "data/processed/manifest_AE_ritagli_prova.csv")):
        w = csv.DictWriter(open(ROOT / dest, "w", newline="", encoding="utf-8"), fieldnames=campi)
        w.writeheader()
        n = 0
        for d in fatte.values():
            if d["split"] != split:
                continue
            for p in d["ritagli"]:
                w.writerow({"path": p, "source": "ritagli", "split": split, "plant": d["plant"], "disease": d["disease"],
                            "pest": d["pest"], "deficiency": "", "organ": d["organ"]})
                n += 1
        print(dest, n, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
