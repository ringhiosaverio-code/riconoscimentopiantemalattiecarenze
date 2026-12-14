"""Lettori di malattie e insetti con BioCLIP 2 al posto di BioCLIP (giro AT, 12/12/2026).

Scelta dell'utente: BioCLIP 2 (imageomics/bioclip-2, ViT-L/14, licenza MIT) entra nell'app. Nel giro AR un maestro
con BioCLIP 2 migliorava gli insetti di 3,6 punti sulle foto di campo e le malattie al Sud di 1,25
(docs/miglioramento.md §43); gli allievi con l'ingresso vecchio non lo seguivano. Qui i lettori dell'app usano
direttamente l'ingresso nuovo: DINOv2-S + EfficientNet-B0 (1664) + BioCLIP 2 x10 (768) + Pl@ntNet sintomi x10
(768) = 3200 valori. BioCLIP esce dall'app (è sostituito). Coltura e carenze restano quelle della base.

Per ogni testa: --lettori lettori (improve_readers.fit, pesi di campo), temperatura sulla validazione. Misure su
validazione e prova (spinta "sana" 0,2 come nell'app) contro gli allievi pubblicati (--base).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/lettori_bioclip2.py \
       --base models/vANd --manifest data/processed/manifest_v2_AM.csv --out models/vATd
"""
import argparse
import os
import shutil
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import aggiorna_lettori as al  # noqa: E402
import distilla_lettori as dl  # noqa: E402
import estrai_bioclip as eb  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_plantnet as lp  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402


def unit(X):
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10


def ingresso(manifest, bioclip="features_bioclip2_224"):
    """Righe selezionate e caratteristiche [DINOv2-S, EfficientNet-B0, BioCLIP(2) x10, Pl@ntNet x10]."""
    rows = read_manifest(ROOT / manifest)
    paths = [ROOT / "data" / r["path"] for r in rows]
    feats = np.concatenate([rd.extract_features(paths, b, ROOT / f"data/processed/features_{b}_224")
                            for b in ("vit_small_patch14_dinov2.lvd142m", "efficientnet_b0")], axis=1)
    idx = eb.selezione(rows); sub = [rows[i] for i in idx]
    d = np.load(ROOT / f"data/processed/{bioclip}.npz", allow_pickle=True)["d"].item()
    # BIOCLIP_EXTRA: npz in più (stessa forma) per foto calcolate a parte, es. mentre un giro scrive la cache
    for extra in filter(None, os.environ.get("BIOCLIP_EXTRA", "").split(",")):
        d.update(np.load(extra, allow_pickle=True)["d"].item())
    manca = [r["path"] for r in sub if r["path"] not in d]
    if manca:
        raise SystemExit(f"{bioclip}: mancano {len(manca)} foto (es. {manca[0]})")
    fb = unit(np.stack([d[r["path"]] for r in sub]).astype(np.float32))
    fp = unit(lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub]))
    return sub, np.concatenate([feats[idx], fb, fp], 1).astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--teste", default="disease,pest")
    ap.add_argument("--lettori", type=int, default=3)
    args = ap.parse_args()
    out = ROOT / args.out; out.mkdir(parents=True, exist_ok=True)
    sub, X2 = ingresso(args.manifest)
    sub1, X1 = ingresso(args.manifest, "features_bioclip_224")
    assert [r["path"] for r in sub] == [r["path"] for r in sub1]
    print(f"foto: {len(sub)}, ingresso nuovo {X2.shape[1]} valori (vecchio {X1.shape[1]})", flush=True)
    for head in args.teste.split(","):
        hd1, hd2 = rd.prepare_head(sub, X1, head), rd.prepare_head(sub, X2, head)
        assert hd1.classes == hd2.classes and torch.equal(hd1.y["test"], hd2.y["test"]), head
        ck, studs = dl.carica(ROOT / args.base / f"ensemble_{head}.pt", X1.shape[1])
        assert list(ck["classes"]) == list(hd1.classes), head
        H = hd1.classes.index("healthy") if head == "disease" else None
        ens = [ir.fit(hd2, X2.shape[1], s, ir.FIELD) for s in range(args.lettori)]
        t = ir.calibrate(ir.probs(ens, hd2.X["val"]), hd2.y["val"])
        print(f"== {head}: {len(hd2.classes)} classi, {len(ens)} lettori, temperatura {t:.2f}", flush=True)
        t0 = float(ck["temperature"])
        with torch.no_grad():
            for split in ("val", "test"):
                al.misura("pubbl.", F.softmax(ir.probs(studs, hd1.X[split]).clamp_min(1e-9).log() / t0, 1), hd1, split, H)
                al.misura("AT", F.softmax(ir.probs(ens, hd2.X[split]).clamp_min(1e-9).log() / t, 1), hd2, split, H)
        torch.save({"models": [m.state_dict() for m in ens], "temperature": t, "classes": hd2.classes,
                    "ingresso": "dinov2+effnet+bioclip2+plantnet"}, out / f"ensemble_{head}.pt")
    for h in ("plant", "deficiency"):  # coltura e carenze: quelle della base (file veri, non collegamenti)
        shutil.copyfile((ROOT / args.base / f"ensemble_{h}.pt").resolve(), out / f"ensemble_{h}.pt")
    print("salvato", out, flush=True)


if __name__ == "__main__":
    main()
