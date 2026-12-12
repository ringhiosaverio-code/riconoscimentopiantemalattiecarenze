"""BioCLIP 2 come maestro degli allievi pubblicati (giro AR, 12/12/2026).

BioCLIP 2 (imageomics/bioclip-2, ViT-L/14, licenza MIT) separa le malattie meglio di BioCLIP (docs/miglioramento.md
§43), ma metterlo nell'app costerebbe circa 300 MB e più secondi per foto. Qui fa solo da maestro:
1. maestro: --maestri lettori sull'ingresso attuale (DINOv2-S, EfficientNet-B0, BioCLIP x10, Pl@ntNet x10) più
   BioCLIP 2 x10 (improve_readers.fit, pesi di campo, temperatura sulla validazione);
2. allievi: si parte da quelli pubblicati (--base) e si continua l'addestramento (aggiorna_lettori.aggiorna, poche
   epoche, tasso basso) imitando --beta x maestro + (1 - beta) x allievi pubblicati, a temperatura 2.
Gli allievi tengono lo stesso ingresso dell'app: il modello sul telefono non cresce.

Misure su validazione e prova (spinta "sana" 0,2 come nell'app): allievi pubblicati, maestro, allievi nuovi; tutte,
campo, Sud, falsi allarmi e malattie date per sane. Il maestro e le sue probabilità sono salvati in --out
(maestro_<testa>.pt): con --riusa-maestro si provano altri beta senza riaddestrarlo.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/maestro_bioclip2.py \
       --base models/vANd --manifest data/processed/manifest_v2_AM.csv --out models/vARd --teste disease,pest
"""
import argparse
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

CACHE2 = ROOT / "data/processed/features_bioclip2_224.npz"


def unit(X):
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--teste", default="disease,pest")
    ap.add_argument("--maestri", type=int, default=3)
    ap.add_argument("--beta", type=float, default=0.5)
    ap.add_argument("--epoche", type=int, default=6)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--riusa-maestro", action="store_true")
    ap.add_argument("--solo-maestro", action="store_true", help="misura il maestro senza aggiornare gli allievi")
    args = ap.parse_args()
    rows = read_manifest(ROOT / args.manifest)
    paths = [ROOT / "data" / r["path"] for r in rows]
    feats = np.concatenate([rd.extract_features(paths, b, ROOT / f"data/processed/features_{b}_224")
                            for b in ("vit_small_patch14_dinov2.lvd142m", "efficientnet_b0")], axis=1)
    idx = eb.selezione(rows); sub = [rows[i] for i in idx]
    d1 = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
    fb = unit(np.stack([d1[r["path"]] for r in sub]).astype(np.float32))
    fp = unit(lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub]))
    X = np.concatenate([feats[idx], fb, fp], 1).astype(np.float32)
    d2 = np.load(CACHE2, allow_pickle=True)["d"].item()
    manca = [r["path"] for r in sub if r["path"] not in d2]
    print(f"foto: {len(sub)}, senza BioCLIP 2: {len(manca)}", flush=True)
    if len(manca) > 0.01 * len(sub):
        raise SystemExit("estrazione BioCLIP 2 non finita (scripts/estrai_bioclip2.py)")
    zero = np.zeros(next(iter(d2.values())).shape, np.float32)
    fb2 = unit(np.stack([d2.get(r["path"], zero) for r in sub]).astype(np.float32))
    X2 = np.concatenate([X, fb2], 1)
    out = ROOT / args.out; out.mkdir(parents=True, exist_ok=True)
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        hd2 = rd.prepare_head(sub, X2, head)
        assert hd.classes == hd2.classes and torch.equal(hd.y["train"], hd2.y["train"]), head
        ck, studs = dl.carica(ROOT / args.base / f"ensemble_{head}.pt", X.shape[1])
        assert list(ck["classes"]) == list(hd.classes), head
        H = hd.classes.index("healthy") if head == "disease" else None
        t0 = float(ck["temperature"])
        fm = out / f"maestro_{head}.pt"
        if args.riusa_maestro and fm.exists():
            m = torch.load(fm, weights_only=False)
            pm, tm = m["p"], m["temperature"]
        else:
            ens = [ir.fit(hd2, X2.shape[1], s, ir.FIELD) for s in range(args.maestri)]
            tm = ir.calibrate(ir.probs(ens, hd2.X["val"]), hd2.y["val"])
            pm = {s: ir.probs(ens, hd2.X[s]) for s in ("train", "val", "test")}
            torch.save({"models": [e.state_dict() for e in ens], "temperature": tm, "classes": hd.classes, "p": pm}, fm)
        print(f"== {head}: {len(hd.classes)} classi, maestro con {X2.shape[1]} valori, temperatura {tm:.2f}", flush=True)
        with torch.no_grad():
            for split in ("val", "test"):
                al.misura("pubbl.", F.softmax(ir.probs(studs, hd.X[split]).clamp_min(1e-9).log() / t0, 1), hd, split, H)
                al.misura("maestro", F.softmax(pm[split].clamp_min(1e-9).log() / tm, 1), hd2, split, H)
        if args.solo_maestro:
            continue
        with torch.no_grad():
            tp = (args.beta * F.softmax(pm["train"].clamp_min(1e-9).log() / 2.0, 1)
                  + (1 - args.beta) * F.softmax(ir.probs(studs, hd.X["train"]).clamp_min(1e-9).log() / 2.0, 1))
        nessuna = torch.zeros(len(hd.y["train"]), dtype=torch.bool)
        studs = [al.aggiorna(m, hd, tp, nessuna, args.epoche, args.lr, seed=s) for s, m in enumerate(studs)]
        with torch.no_grad():
            for split in ("val", "test"):
                al.misura(f"b{args.beta:g}", F.softmax(ir.probs(studs, hd.X[split]).clamp_min(1e-9).log() / t0, 1),
                          hd, split, H)
        torch.save({"models": [m.state_dict() for m in studs], "temperature": t0, "classes": hd.classes},
                   out / f"ensemble_{head}.pt")


if __name__ == "__main__":
    main()
