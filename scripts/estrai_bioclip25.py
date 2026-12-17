"""Caratteristiche BioCLIP 2.5 (imageomics/bioclip-2.5-vith14, ViT-H/14, licenza MIT, febbraio 2026): prova come maestro (giro BD).

Copia di estrai_bioclip2.py con il modello più grande (1024 valori). Solo le foto di campo (prova, validazione, addestramento)
e il banco degli agrumi: bastano per confrontare i lettori con BioCLIP 2. Cache riprendibile in features_bioclip25_224.npz.

Per BioCLIP 2 (originale):

BioCLIP 2 (2025) è addestrato su TreeOfLife-200M (circa 214 milioni di foto di organismi) e dichiara il 18% in più di
BioCLIP nel riconoscere le specie. Qui si calcolano le caratteristiche (768 valori) sulle stesse foto dei lettori di
malattie e insetti (scripts/estrai_bioclip.py: selezione), più il banco degli agrumi, nell'ordine: foto di campo di
prova e validazione, foto di campo di addestramento, poi le altre. Così la prova sulle foto di campo può partire prima
che finiscano le altre.

Su CPU con istruzioni AMX il calcolo in bfloat16 è circa 3 volte più veloce (0,23 s per foto con 4 thread invece di
0,65) e dà le stesse caratteristiche (coseno medio 0,9999 con float32). Cache riprendibile (float16) in
data/processed/features_bioclip25_224.npz.

Uso: PYTHONPATH=src python scripts/estrai_bioclip2.py
"""
import csv
import os
import sys
from pathlib import Path

import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_bioclip as eb  # noqa: E402
import prova_estrattori as pe  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402

CAP_TRAIN = int(os.environ.get("CAP_TRAIN", "40"))
CACHE = ROOT / "data/processed/features_bioclip25_224.npz"


def ordine():
    rows = read_manifest(ROOT / os.environ.get("MANIFEST", "data/processed/manifest_v2.csv"))
    idx = eb.selezione(rows)
    campo = lambda r: r["source"] in pe.CAMPO
    import random
    rng = random.Random(0)
    per_classe = {}
    for i in idx:
        r = rows[i]
        if campo(r) and r["split"] == "train":
            per_classe.setdefault(r.get("disease") or r.get("pest"), []).append(r["path"])
    tr = [p for v in per_classe.values() for p in (v if len(v) <= CAP_TRAIN else rng.sample(v, CAP_TRAIN))]
    val = [rows[i]["path"] for i in idx if campo(rows[i]) and rows[i]["split"] == "val"]
    val = rng.sample(val, min(len(val), 3000))
    gruppi = [[rows[i]["path"] for i in idx if campo(rows[i]) and rows[i]["split"] == "test"], val, tr,
              [rows[i]["path"] for i in idx if not campo(rows[i])]]
    banco = ROOT / "data/processed/manifest_banco_agrumi.csv"
    if banco.exists():
        gruppi.insert(0, [r["path"] for r in csv.DictReader(open(banco, encoding="utf-8"))])
    if os.environ.get("SOLO_CAMPO", "1") == "1":
        gruppi = [g for g in gruppi[:-1]]
    return list(dict.fromkeys(p for g in gruppi for p in g))


def main():
    import open_clip
    paths = ordine()
    done = dict(np.load(CACHE, allow_pickle=True)["d"].item()) if CACHE.exists() else {}
    todo = [p for p in paths if p not in done and (ROOT / "data" / p).exists()]
    print(f"foto: {len(paths)}, già fatte {len(done)}, da fare {len(todo)}", flush=True)
    if not todo:
        return
    model, _, pre = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2.5-vith14")
    model.eval()
    torch.set_num_threads(4)
    dl = torch.utils.data.DataLoader(pe._Imgs(todo, pre), batch_size=64, num_workers=2)
    k = 0
    for x in dl:
        with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16):
            f = model.encode_image(x).float().numpy().astype(np.float16)
        done.update(zip(todo[k:k + len(f)], f))
        k += len(f)
        if (k // 64) % 50 == 0:
            np.savez(CACHE, d=np.array(done, dtype=object))
            print(f"  bioclip2 {k}/{len(todo)}", flush=True)
    np.savez(CACHE, d=np.array(done, dtype=object))
    print("FATTO", flush=True)


if __name__ == "__main__":
    main()
