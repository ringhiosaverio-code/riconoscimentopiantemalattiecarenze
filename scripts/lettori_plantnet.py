"""Lettori di coltura, malattie e insetti con le caratteristiche Pl@ntNet affiancate a quelle attuali.

Ingresso di ogni lettore: [DINOv2-S, EfficientNet-B0, BioCLIP x10 (unitarie), Pl@ntNet ViT-B x10 (unitarie)],
sulle foto della selezione di scripts/estrai_bioclip.py (le stesse dei lettori pubblicati di malattie e insetti).
Stessi gruppi di lettori e pesi delle fonti del giro T (lettori_bioclip.py); per la coltura 5 lettori con i
pesi di campo di improve_readers. Confronto sulle stesse foto di prova con i lettori pubblicati di T (models/vTd,
ingresso senza Pl@ntNet), per fonte. Salva in models/$LETTORI_OUT (predefinito vV).

Uso: PYTHONPATH=src python scripts/lettori_plantnet.py [--teste plant,disease,pest]
"""
import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import improve_readers as ir  # noqa: E402
import estrai_bioclip as eb  # noqa: E402
import distilla_lettori as dl  # noqa: E402
from lettori_bioclip import VARIANTI, N_LETTORI, per_fonte  # noqa: E402
from plantcare import readers as rd  # noqa: E402

OUT = ROOT / "models" / os.environ.get("LETTORI_OUT", "vV")
PN_DIR = ROOT / "data" / "processed" / os.environ.get("PLANTNET_FEATS", "features_plantnet_vitb_224")
VARIANTI = {**VARIANTI, "plant": [ir.FIELD]}
N_LETTORI = {**N_LETTORI, "plant": 5}


def cache_pn():
    cache = {}
    for f in sorted(PN_DIR.glob("block_*.npy")):
        cache.update(zip(f.with_suffix(".txt").read_text(encoding="utf-8").splitlines(), np.load(f)))
    return cache


def dati_coltura(rows, feats):
    """Coltura: tutte le foto con le caratteristiche Pl@ntNet (anche iNatAg e colture del Sud, senza BioCLIP);
    ingresso [DINOv2-S, EfficientNet-B0, Pl@ntNet x10]."""
    cache = cache_pn()
    ii = [i for i, r in enumerate(rows) if r.get("plant") and str(ROOT / "data" / r["path"]) in cache]
    fp = np.stack([cache[str(ROOT / "data" / rows[i]["path"])] for i in ii]).astype(np.float32)
    fp = fp / (np.linalg.norm(fp, axis=1, keepdims=True) + 1e-6) * 10
    return [rows[i] for i in ii], np.concatenate([feats[ii], fp], 1)


def carica_pn(paths):
    cache = cache_pn()
    manca = [p for p in paths if p not in cache]
    if manca:
        raise SystemExit(f"caratteristiche Pl@ntNet mancanti per {len(manca)} foto (scripts/estrai_plantnet.py)")
    return np.stack([cache[p] for p in paths]).astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--teste", default="plant,disease,pest")
    a = ap.parse_args()
    rows, feats = ir.load()
    # SELEZIONE_DA: stesso campione di foto di un altro manifest con le stesse righe (giro AA: etichette sospette
    # tolte, il campione resta quello per cui ci sono le caratteristiche BioCLIP)
    if os.environ.get("SELEZIONE_DA"):
        from plantcare.data.pipeline import read_manifest
        idx = eb.selezione(read_manifest(ROOT / os.environ["SELEZIONE_DA"]))
    else:
        idx = eb.selezione(rows)
    sub = [rows[i] for i in idx]
    unit = lambda X: X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10
    d = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
    fb = unit(np.stack([d[r["path"]] for r in sub]).astype(np.float32))
    fp = unit(carica_pn([str(ROOT / "data" / r["path"]) for r in sub]))
    X = np.concatenate([feats[idx], fb, fp], 1)
    n_cur = feats.shape[1] + fb.shape[1]  # ingresso dei lettori di T con BioCLIP
    print("ingresso", X.shape, flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    res = {}
    for head in a.teste.split(","):
        rws, Xh = sub, X
        if head == "plant":  # come in improve_readers: solo le colture del lettore
            noti = set(torch.load(ROOT / "models/vTd/ensemble_plant.pt", weights_only=False)["classes"])
            noti |= set(os.environ.get("COLTURE_NUOVE", "").split(",")) - {""}  # colture aggiunte dopo T (giro AD)
            rws, Xh = dati_coltura(rows, feats)
            rws = [dict(r, plant=r["plant"] if r.get("plant") in noti else "") for r in rws]
            print("coltura:", Xh.shape, flush=True)
        hd = rd.prepare_head(rws, Xh, head)
        ens = []
        for k, w in enumerate(VARIANTI[head]):
            ens += [ir.fit(hd, Xh.shape[1], 100 * k + s, w) for s in range(5)]
        ens = ens[:N_LETTORI[head]]
        pv = ir.probs(ens, hd.X["val"]); t = ir.calibrate(pv, hd.y["val"])
        pt = F.softmax(ir.probs(ens, hd.X["test"]).clamp_min(1e-9).log() / t, 1)
        y, src = hd.y["test"].numpy(), np.array(hd.sources["test"])
        nuovo = per_fonte(pt.argmax(1).numpy(), y, src)
        # lettori pubblicati di T sulle stesse foto (ingresso della loro dimensione)
        ck, ms = dl.carica(ROOT / f"models/vTd/ensemble_{head}.pt", Xh.shape[1])
        din = ms[0].net[0].weight.shape[0]
        Xt = hd.X["test"][:, :din]  # i lettori di T usano le prime colonne (DINOv2+EfficientNet, +BioCLIP)
        pm = ir.probs(ms, Xt).argmax(1).numpy()
        vecchio = per_fonte(np.array(ck["classes"])[pm], np.array(hd.classes)[y], src)
        print(f"== {head}: {len(hd.classes)} classi, {len(ens)} lettori", flush=True)
        for s in nuovo:
            print(f"   {s:16s} T={vecchio.get(s)}  V={nuovo[s]}", flush=True)
        res[head] = {"V": nuovo, "T": vecchio}
        torch.save({"models": [m.state_dict() for m in ens], "temperature": t, "classes": hd.classes,
                    "ingresso": ["dinov2_s", "efficientnet_b0"] + (["plantnet_vitb"] if head == "plant" else ["bioclip", "plantnet_vitb"])}, OUT / f"ensemble_{head}.pt")
    json.dump(res, open(OUT / "confronto_plantnet.json", "w"), indent=1)


if __name__ == "__main__":
    main()
