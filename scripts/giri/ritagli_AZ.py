"""Giro AZ (idea 6, lettura per parti in addestramento): ritagli delle foto di campo del Sud per tutte le classi.

Il giro AE aveva fatto ritagli solo di agrumi (fumaggine, cocciniglie, macchia grassa). Qui:
1. `taglia`: dalle foto di campo (fonti CAMPO) con una malattia (non "sana") o un insetto, al massimo TETTO foto per
   classe in addestramento e 5 in prova, si salvano i 4 riquadri d'angolo (lato metà del lato corto, come i 4
   quadranti dello zoom guidato dell'app) a 256 px; si scrive un manifest con tutti i riquadri e le etichette della
   foto (data/processed/ritagli_AZ_tutti.csv). Le foto già ritagliate nel giro AE si saltano. Riprendibile.
2. si estraggono le caratteristiche dei riquadri (extract_new, estrai_bioclip2, estrai_plantnet) come per le foto nuove;
3. `scegli`: i lettori del modello pubblicato leggono i riquadri dalle caratteristiche (niente modello web, molto
   più veloce) e si tengono, al massimo 2 per foto, quelli in cui la classe della foto è fra le prime 3 e ha
   almeno SOGLIA (l'insetto o il sintomo è dentro il riquadro): data/processed/ritagli_AZ_train.csv (fonte
   ritagli_az) e data/processed/manifest_AZ_ritagli_prova.csv (solo per misurare). Validazione mai usata.

Uso: python scripts/giri/ritagli_AZ.py taglia [TETTO]
     PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/giri/ritagli_AZ.py scegli BASE [SOGLIA]
"""
import csv
import json
import random
import sys
import zlib
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
MANIFEST = ROOT / "data/processed/manifest_v2_AV.csv"
TUTTI = ROOT / "data/processed/ritagli_AZ_tutti.csv"
OUT_IMG = ROOT / "data/external/images/ritagli_AZ"
CAMPO = {"inat_calabria", "inat_sud", "inat_med", "danni", "verificate", "afidi_agrumi", "agrumi_campo", "vite_inat",
         "inatag", "plantwild", "plantdoc", "observation", "bugwood", "aperti"}
CAMPI = ["path", "source", "split", "plant", "disease", "pest", "deficiency", "organ"]


def riquadri(im):
    w, h = im.size
    t = min(w, h) // 2
    return [im.crop((x, y, x + t, y + t)) for y in (0, h - t) for x in (0, w - t)]


def taglia(tetto=20):
    rows = list(csv.DictReader(open(MANIFEST, encoding="utf-8")))
    gia = set()
    st = ROOT / "data/processed/ritagli_AE_stato.jsonl"
    if st.exists():
        gia = {json.loads(l)["path"] for l in open(st)}
    rng = random.Random(7)
    g = defaultdict(list)
    for r in rows:
        if r["source"] not in CAMPO or r["split"] not in ("train", "test") or r["path"] in gia:
            continue
        if r["disease"] and r["disease"] != "healthy":
            g[(r["split"], "disease", r["disease"])].append(r)
        if r["pest"]:
            g[(r["split"], "pest", r["pest"])].append(r)
    scelte = {}
    for (split, head, c), v in sorted(g.items()):
        cap = tetto if split == "train" else 5
        for r in (v if len(v) <= cap else rng.sample(v, cap)):
            scelte[r["path"]] = r
    print("foto", len(scelte), {s: sum(r["split"] == s for r in scelte.values()) for s in ("train", "test")}, flush=True)
    fatte = set()
    if TUTTI.exists():
        fatte = {r["origine"] for r in csv.DictReader(open(TUTTI, encoding="utf-8"))}
    nuovo = not TUTTI.exists()
    f = open(TUTTI, "a", newline="", encoding="utf-8")
    w = csv.DictWriter(f, fieldnames=CAMPI + ["origine", "quadrante"])
    if nuovo:
        w.writeheader()
    for n, (p, r) in enumerate(scelte.items()):
        if p in fatte:
            continue
        try:
            im = ImageOps.exif_transpose(Image.open(ROOT / "data" / p)).convert("RGB")
        except Exception as e:  # noqa: BLE001
            print("salto", p, e, flush=True)
            continue
        if min(im.size) < 160:
            continue
        for i, t in enumerate(riquadri(im)):
            nome = f"{r['split']}/{zlib.crc32(p.encode()):08x}_{i}.jpg"
            dst = OUT_IMG / nome
            dst.parent.mkdir(parents=True, exist_ok=True)
            t.resize((256, 256), Image.LANCZOS).save(dst, quality=88)
            w.writerow({"path": str(dst.relative_to(ROOT / "data")), "source": "ritagli_az", "split": r["split"],
                        "plant": r["plant"], "disease": r["disease"], "pest": r["pest"], "deficiency": "",
                        "organ": r["organ"], "origine": p, "quadrante": i})
        f.flush()
        if n % 200 == 0:
            print(n, len(scelte), flush=True)
    f.close()
    print("FATTO taglia", flush=True)


def scegli(base, soglia=0.2):
    import numpy as np
    import torch
    import lettori_bioclip2 as lb
    import prova_stagioni as ps
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    tutti = list(csv.DictReader(open(TUTTI, encoding="utf-8")))
    por = {r["path"]: r for r in tutti}
    man = "data/processed/_ritagli_AZ_feat.csv"
    with open(ROOT / man, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CAMPI)
        w.writeheader()
        w.writerows([{k: r[k] for k in CAMPI} for r in tutti])
    sub, X = lb.ingresso(man)
    X = torch.from_numpy(X)
    print("riquadri con caratteristiche", len(sub), "su", len(tutti), flush=True)
    tieni = defaultdict(lambda: {"disease": [], "pest": []})
    for head in ("disease", "pest"):
        ix = {c["label"]: i for i, c in enumerate(R[head]["classes"])}
        with torch.no_grad():
            P = ps.probabilita_X(base, head, len(ix), X).numpy()
        for s, p in zip(sub, P):
            r = por[s["path"]]
            lab = r.get(head)
            if not lab or lab not in ix or (head == "disease" and lab == "healthy"):
                continue
            j = ix[lab]
            if j in np.argsort(-p)[:3] and p[j] >= soglia:
                tieni[r["origine"]][head].append((float(p[j]), r["path"]))
    righe = {}
    for o, d in tieni.items():
        for head in ("disease", "pest"):
            for _, path in sorted(d[head], reverse=True)[:2]:
                r = por[path]
                rr = righe.setdefault(path, {**{k: r[k] for k in CAMPI}, "disease": "", "pest": ""})
                rr[head] = r[head]  # l'altra etichetta resta vuota se non è confermata nel riquadro
    out = {"train": [], "test": []}
    for rr in righe.values():
        out[rr["split"]].append(rr)
    for split, dest in (("train", "data/processed/ritagli_AZ_train.csv"), ("test", "data/processed/manifest_AZ_ritagli_prova.csv")):
        with open(ROOT / dest, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=CAMPI)
            w.writeheader()
            w.writerows(out[split])
        print(dest, len(out[split]), "malattie", sum(bool(r["disease"]) for r in out[split]),
              "insetti", sum(bool(r["pest"]) for r in out[split]),
              "foto", len({por[r["path"]]["origine"] for r in out[split]}), flush=True)


if __name__ == "__main__":
    if sys.argv[1] == "taglia":
        taglia(int(sys.argv[2]) if len(sys.argv) > 2 else 20)
    else:
        scegli(sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 0.2)
