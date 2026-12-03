"""Caratteristiche Pl@ntNet (PlantCLEF 2024, DINOv2 ViT-B/14 con registri riaddestrato sulle piante) per tutte
le foto del manifest, nello stesso formato a blocchi di plantcare.readers.extract_features (riprendibile: a ogni
avvio si calcolano solo le foto mancanti; un riavvio della macchina fa perdere al massimo il blocco in corso).

Modello: Zenodo 10.5281/zenodo.10848263 (CC BY 4.0), cartella
vit_base_patch14_reg4_dinov2_lvd142m_pc24_onlyclassifier_then_all/model_best.pth.tar.

Uso: PYTHONPATH=src python scripts/estrai_plantnet.py CHECKPOINT [--manifest data/processed/manifest_v2_T.csv]
     [--semina selezione.json feats_plantnet.npy]  (riusa caratteristiche già calcolate per una selezione)
"""
import argparse
import csv
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader
from torchvision import transforms as T

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from confronta_estrattori import Foto, carica_plantnet, MEAN, STD  # noqa: E402

# cartella delle caratteristiche: PLANTNET_FEATS sceglie un'altra cartella (es. estrattore riaddestrato sui sintomi)
OUT = ROOT / "data" / "processed" / os.environ.get("PLANTNET_FEATS", "features_plantnet_vitb_224")
BLOCCO = 2048


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("checkpoint")
    ap.add_argument("--manifest", default=str(ROOT / "data/processed/manifest_v2_T.csv"))
    ap.add_argument("--semina", nargs=2, default=None, metavar=("SELEZIONE", "FEATS"))
    ap.add_argument("--fonti", default="", help="aggiunge le foto di queste fonti (separate da virgole), es. inatag,inat_colture")
    ap.add_argument("--solo-bioclip", action="store_true",
                    help="solo le foto con le caratteristiche BioCLIP (quelle dei lettori di malattie e insetti)")
    a = ap.parse_args()
    torch.set_num_threads(4)
    OUT.mkdir(parents=True, exist_ok=True)
    rows = list(csv.DictReader(open(a.manifest, encoding="utf-8")))
    tutte = list(dict.fromkeys(str(ROOT / "data" / r["path"]) for r in rows))
    if a.solo_bioclip:
        bc = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
        extra = {str(ROOT / "data" / r["path"]) for r in rows if r["source"] in set(a.fonti.split(","))}
        tutte = [p for p in tutte if p[len(str(ROOT / "data")) + 1:] in bc or p in extra]
    fatte = set()
    for f in sorted(OUT.glob("block_*.txt")):
        fatte.update(f.read_text(encoding="utf-8").splitlines())
    if a.semina and not (OUT / "block_00000.npy").exists():
        sel = json.load(open(a.semina[0]))
        idx = sorted(set(sel["train"]) | set(sel["val"]) | set(sel["test"]))
        nomi = [str(ROOT / "data" / rows[i]["path"]) for i in idx]
        np.save(OUT / "block_00000.npy", np.load(a.semina[1]))
        (OUT / "block_00000.txt").write_text("\n".join(nomi), encoding="utf-8")
        fatte.update(nomi)
        print("seminate", len(nomi), flush=True)
    mancanti = [p for p in tutte if p not in fatte]
    print(len(tutte), "foto,", len(mancanti), "da calcolare", flush=True)
    if not mancanti:
        return
    model = carica_plantnet(Path(a.checkpoint))
    tf = T.Compose([T.Resize(224, interpolation=T.InterpolationMode.BICUBIC), T.CenterCrop(224), T.ToTensor(),
                    T.Normalize(MEAN, STD)])
    start = len(list(OUT.glob("block_*.npy")))
    t0 = time.time()
    for c in range(0, len(mancanti), BLOCCO):
        sub = mancanti[c:c + BLOCCO]
        feats = np.zeros((len(sub), model.num_features), np.float16)
        with torch.no_grad():
            for x, i in DataLoader(Foto([Path(p) for p in sub], tf), batch_size=32, num_workers=2):
                feats[i.numpy()] = model(x).float().numpy()
        stem = OUT / f"block_{start + c // BLOCCO:05d}"
        np.save(stem.with_suffix(".npy"), feats)
        stem.with_suffix(".txt").write_text("\n".join(sub), encoding="utf-8")
        fatto = c + len(sub)
        print(f"  {fatto}/{len(mancanti)} ({(time.time() - t0) / 60:.0f} min)", flush=True)


if __name__ == "__main__":
    main()
