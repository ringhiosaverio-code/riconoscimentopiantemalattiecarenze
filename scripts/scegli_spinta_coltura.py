"""Spinta verso "pianta sana" per coltura, scelta sulla validazione (12/12/2026, docs/miglioramento.md §42).

Il modello web aggiunge 0,2 al logaritmo della probabilità di "healthy" per tutte le colture (§26). Le colture però
non sono uguali: su mais, melanzana, melograno e fico il lettore dà troppi falsi allarmi, su arancio e ciliegio
troppe malattie perse. Qui, per ogni coltura con almeno 15 foto di campo sane e 15 malate in validazione (coltura
letta dal lettore della coltura, come nell'app), si sceglie la spinta che fa meno errori, solo se ne fa almeno
--margine in meno di quella generale (le differenze di una o due foto sono rumore); a pari errori la più vicina a
quella generale. Nel modello web la spinta di una foto è la media delle spinte delle colture pesata con
le probabilità del lettore della coltura (`export_web_model.py --spinta-coltura`). Solo gli allievi distillati.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/scegli_spinta_coltura.py \
       --modello models/vANd --manifest data/processed/manifest_v2_AM.csv --out models/vANd/spinta_coltura.json
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import confronta_soglia_sana as cs  # noqa: E402
from confronta_soglia_sana import ir, dl, rd, LAB, SUD  # noqa: E402

GRIGLIA = [-0.4, -0.2, 0.0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.3, 1.6]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modello", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--generale", type=float, default=0.2)
    ap.add_argument("--minimo", type=int, default=15, help="foto sane e malate di validazione per coltura")
    ap.add_argument("--margine", type=int, default=3, help="errori in meno rispetto alla spinta generale per cambiarla")
    args = ap.parse_args()
    sub, X = cs.caratteristiche(args.manifest)
    hd = rd.prepare_head(sub, X, "disease"); H = hd.classes.index("healthy")
    ckd, sd = dl.carica(ROOT / args.modello / "ensemble_disease.pt", X.shape[1])
    ckp, sp = dl.carica(ROOT / args.modello / "ensemble_plant.pt", X.shape[1])
    colture = list(ckp["classes"])
    dim_p = int(sp[0].net[0].weight.shape[0])  # ingresso del lettore della coltura (2432)
    D = {}
    for s in ("val", "test"):
        with torch.no_grad():
            lpd = (ir.probs(sd, hd.X[s]).clamp_min(1e-9).log() / float(ckd["temperature"])).log_softmax(1)
            # coltura: DINOv2 + EfficientNet (1664) + Pl@ntNet (le ultime colonne), con BioCLIP o BioCLIP 2 in mezzo
            xp = torch.cat([hd.X[s][:, :1664], hd.X[s][:, X.shape[1] - (dim_p - 1664):]], 1)
            pp = F.softmax(ir.probs(sp, xp).clamp_min(1e-9).log() / float(ckp["temperature"]), 1)
        src = np.array(hd.sources[s])
        D[s] = dict(lp=lpd, pp=pp, y=hd.y[s], campo=torch.tensor([x not in LAB for x in src]),
                    sud=torch.tensor([x in SUD for x in src]))

    def misura(s, b):
        d = D[s]; lp = d["lp"].clone(); lp[:, H] += b; pr = lp.argmax(1); y, c = d["y"], d["campo"]
        return {"falsi allarmi": int(((y == H) & c & (pr != H)).sum()),
                "malattie perse": int(((y != H) & c & (pr == H)).sum()),
                "campo": round(100 * (pr == y)[c].float().mean().item(), 2),
                "sud": round(100 * (pr == y)[d["sud"]].float().mean().item(), 2)}

    d = D["val"]; letta = d["pp"].argmax(1)
    bc = torch.full((len(colture),), args.generale); scelte = {}
    for k, c in enumerate(colture):
        m = (letta == k) & d["campo"]; y = d["y"][m]
        sane, malate = int((y == H).sum()), int((y != H).sum())
        if sane < args.minimo or malate < args.minimo:
            continue
        def errori(b):
            lp = d["lp"][m].clone(); lp[:, H] += b
            return int((lp.argmax(1) != y).sum())
        migliore, e0 = None, errori(args.generale)
        for b in GRIGLIA:
            err = errori(b)
            if migliore is None or err < migliore[1] or \
                    (err == migliore[1] and abs(b - args.generale) < abs(migliore[0] - args.generale)):
                migliore = (b, err)
        scelta = migliore[0] if e0 - migliore[1] >= args.margine else args.generale
        if scelta != args.generale:
            bc[k] = scelta; scelte[c] = scelta
        print(f"  {c:28s} sane {sane:4d} malate {malate:4d}  errori {e0} con {args.generale:+.1f}, "
              f"{migliore[1]} con {migliore[0]:+.1f} -> spinta {scelta:+.1f}")
    for s in ("val", "test"):
        print(f"{s:4s} spinta generale {args.generale}: {misura(s, torch.full((len(D[s]['y']),), args.generale))}")
        print(f"{s:4s} spinta per coltura  : {misura(s, D[s]['pp'] @ bc)}")
    Path(args.out).write_text(json.dumps({"generale": args.generale, "colture": scelte}, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
