"""Quale combinazione di estrattori rende di più per coltura e malattia (stesse foto di campo, stessi lettori).

Usa le caratteristiche già calcolate da scripts/confronta_estrattori.py (selezione.json, feats_plantnet.npy) più
DINOv2-S, EfficientNet-B0 e BioCLIP (quando presente). Varianti: ogni estrattore da solo e le unioni.
Uso: PYTHONPATH=src python scripts/confronta_combinazioni.py selezione.json feats_plantnet.npy
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np
import torch

from plantcare import readers as rd

ROOT = Path(__file__).resolve().parents[1]


def main():
    sel_p, pn_p = sys.argv[1], sys.argv[2]
    torch.set_num_threads(2)
    rows = list(csv.DictReader(open(ROOT / "data/processed/manifest_v2_T.csv", encoding="utf-8")))
    sel = json.load(open(sel_p))
    idx = sorted(set(sel["train"]) | set(sel["val"]) | set(sel["test"]))
    sub = [rows[i] for i in idx]
    paths = [ROOT / "data" / r["path"] for r in sub]
    unit = lambda X: X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10
    dino = rd.extract_features(paths, "vit_small_patch14_dinov2.lvd142m", ROOT / "data/processed/features_vit_small_patch14_dinov2.lvd142m_224").astype(np.float32)
    eff = rd.extract_features(paths, "efficientnet_b0", ROOT / "data/processed/features_efficientnet_b0_224").astype(np.float32)
    pn = unit(np.load(pn_p).astype(np.float32))
    bcd = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
    ok = np.array([r["path"] in bcd for r in sub])
    bc = unit(np.stack([bcd[r["path"]] if r["path"] in bcd else np.zeros(512, np.float32) for r in sub]).astype(np.float32))
    print(len(sub), "foto,", int(ok.sum()), "con BioCLIP", flush=True)
    # solo foto con BioCLIP, per confrontare tutte le varianti sulle stesse foto
    keep = np.where(ok)[0]
    sub = [sub[i] for i in keep]
    F = {"dino": dino[keep], "eff": eff[keep], "bioclip": bc[keep], "plantnet": pn[keep]}
    varianti = {"oggi(dino+eff+bioclip)": ["dino", "eff", "bioclip"], "plantnet": ["plantnet"],
                "plantnet+bioclip": ["plantnet", "bioclip"], "plantnet+dino": ["plantnet", "dino"],
                "plantnet+eff": ["plantnet", "eff"], "tutti": ["dino", "eff", "bioclip", "plantnet"]}
    for head in ("plant", "disease"):
        for nome, parti in varianti.items():
            X = np.concatenate([F[p] for p in parti], 1)
            torch.manual_seed(0)
            hd = rd.prepare_head(sub, X, head)
            _, info = rd.train_reader(hd, X.shape[1])
            t = info["test"]
            fonti = {s: v["accuracy"] for s, v in t["by_source"].items() if v["n"] >= 30}
            print(f"{head:8s} {nome:24s} acc={t['accuracy']:.4f} f1={t['macro_f1']:.4f} n={t['n']} " +
                  " ".join(f"{s}={v:.3f}" for s, v in fonti.items()), flush=True)


if __name__ == "__main__":
    main()
