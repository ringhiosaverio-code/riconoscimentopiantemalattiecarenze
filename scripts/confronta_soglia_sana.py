"""Lettori delle malattie a confronto alla stessa soglia "sana" (giro AP, 12/12/2026).

Un aggiornamento che porta il lettore verso "pianta sana" toglie falsi allarmi e aggiunge malattie date per sane:
sulle prove del Sud, quasi tutte piante sane, sembra un guadagno anche quando il lettore non distingue meglio.
Qui, per ogni spinta b sul logaritmo di "healthy" (la spinta del modello web è 0,2), si contano sulle foto di campo
di validazione e prova i falsi allarmi (FA: sane dette malate) e le malattie perse (MS: malate dette sane), con
l'accuratezza su campo (c) e Sud (s). Un lettore è migliore solo se a parità di FA ha meno MS (e viceversa).
Solo gli allievi distillati (con gli esperti BioCLIP 2 se ci sono), senza ramo riaddestrato: serve al confronto,
non alla misura del modello web.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/confronta_soglia_sana.py \
       --manifest data/processed/manifest_v2_AP.csv --escludi sane_inat v26=models/vANd AP=models/vAPd
"""
import argparse
import os
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_bioclip as eb  # noqa: E402
import lettori_plantnet as lp  # noqa: E402
import prova_stagioni as ps  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402

LAB = {"plantvillage", "ip102"}
SUD = {"inat_sud", "inat_med", "inat_calabria", "danni", "verificate"}


def caratteristiche(manifest):
    rows = read_manifest(ROOT / manifest)
    paths = [ROOT / "data" / r["path"] for r in rows]
    feats = np.concatenate([rd.extract_features(paths, b, ROOT / f"data/processed/features_{b}_224")
                            for b in ("vit_small_patch14_dinov2.lvd142m", "efficientnet_b0")], axis=1)
    idx = eb.selezione(rows); sub = [rows[i] for i in idx]
    # BIOCLIP_FEATS=features_bioclip2_224 per i lettori con BioCLIP 2 (giro AT)
    d = np.load(ROOT / f"data/processed/{os.environ.get('BIOCLIP_FEATS', 'features_bioclip_224')}.npz",
                allow_pickle=True)["d"].item()
    fb = np.stack([d[r["path"]] for r in sub]).astype(np.float32)
    fb = fb / np.linalg.norm(fb, axis=1, keepdims=True) * 10
    fp = lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub])
    fp = fp / (np.linalg.norm(fp, axis=1, keepdims=True) + 1e-6) * 10
    return sub, np.concatenate([feats[idx], fb, fp], 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--escludi", default="", help="fonti da non contare (le foto nuove del giro)")
    ap.add_argument("--spinte", default="-0.4,-0.2,0,0.2,0.4,0.6,0.8,1.0")
    ap.add_argument("modelli", nargs="+", help="nome=cartella con ensemble_disease.pt")
    args = ap.parse_args()
    sub, X = caratteristiche(args.manifest)
    hd = rd.prepare_head(sub, X, "disease"); H = hd.classes.index("healthy")
    escludi = set(filter(None, args.escludi.split(",")))
    for split in ("val", "test"):
        y = hd.y[split]; src = np.array(hd.sources[split])
        campo = torch.tensor([s not in LAB and s not in escludi for s in src])
        sud = torch.tensor([s in SUD for s in src])
        print(f"== {split}: foto di campo {int(campo.sum())}, di cui sane {int(((y == H) & campo).sum())}")
        for m in args.modelli:
            nome, cartella = m.split("=", 1)
            with torch.no_grad():  # lettore congiunto, più gli esperti BioCLIP 2 se ci sono (giro AW)
                lpr = ps.probabilita_X(cartella, "disease", len(hd.classes), hd.X[split], X.shape[1])
                lpr = lpr.clamp_min(1e-9).log()
            riga = []
            for b in map(float, args.spinte.split(",")):
                pr = (lpr + b * F.one_hot(torch.tensor(H), lpr.shape[1])).argmax(1)
                fa = int(((y == H) & campo & (pr != H)).sum()); ms = int(((y != H) & campo & (pr == H)).sum())
                riga.append(f"b{b:+.1f}: FA{fa:4d} MS{ms:4d} c{100 * (pr == y)[campo].float().mean():.2f} "
                            f"s{100 * (pr == y)[sud].float().mean():.2f}")
            print(f"  {nome:5s} " + " | ".join(riga), flush=True)


if __name__ == "__main__":
    main()
