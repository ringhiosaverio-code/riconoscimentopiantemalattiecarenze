"""Lettore delle carenze con l'ingresso dei lettori di malattie e insetti (giro BA, 16/12/2026).

Il lettore delle carenze dell'app è ancora quello della Y: 2 lettori sull'ingresso DINOv2-S + EfficientNet-B0 (1664
valori), senza BioCLIP 2 né Pl@ntNet. Qui si addestrano 3 lettori sull'ingresso completo (1664 + BioCLIP 2 x10 +
Pl@ntNet sintomi x10 = 3200 valori), con i pesi di campo di improve_readers, temperatura sulla validazione.
Il modello web riconosce l'ingresso dalla larghezza (scripts/export_web_model.py), quindi non serve altro.

Foto: le righe con una carenza che hanno le caratteristiche BioCLIP 2 (cache principale + BIOCLIP_EXTRA) e
Pl@ntNet. Le foto di pomodoro sane di agml_tom2024 sono già campionate dalla selezione dei lettori.
Misura sulle stesse foto di validazione e prova: lettore pubblicato (--base, 1664 valori) contro i nuovi, per
fonte e per classe; errore di calibrazione (ECE).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 BIOCLIP_EXTRA=data/processed/features_bioclip2_carenze.npz \
     PYTHONPATH=src python scripts/carenze_bioclip2.py --base models/vAWd --manifest data/processed/manifest_v2_AV.csv \
     --out models/vBAd
"""
import argparse
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_plantnet as lp  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402
from plantcare.metrics import expected_calibration_error  # noqa: E402


def unit(X):
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10


def ingresso(manifest):
    rows = read_manifest(ROOT / manifest)
    d = np.load(ROOT / "data/processed/features_bioclip2_224.npz", allow_pickle=True)["d"].item()
    for extra in filter(None, os.environ.get("BIOCLIP_EXTRA", "").split(",")):
        d.update(np.load(ROOT / extra, allow_pickle=True)["d"].item())
    pn = lp.cache_pn()
    idx = [i for i, r in enumerate(rows) if r.get("deficiency") and r["path"] in d
           and str(ROOT / "data" / r["path"]) in pn]
    sub = [rows[i] for i in idx]
    paths = [ROOT / "data" / r["path"] for r in rows]
    feats = np.concatenate([rd.extract_features(paths, b, ROOT / f"data/processed/features_{b}_224")
                            for b in ("vit_small_patch14_dinov2.lvd142m", "efficientnet_b0")], axis=1)[idx]
    fb = unit(np.stack([d[r["path"]] for r in sub]).astype(np.float32))
    fp = unit(np.stack([pn[str(ROOT / "data" / r["path"])] for r in sub]).astype(np.float32))
    senza = sum(1 for r in rows if r.get("deficiency")) - len(sub)
    print(f"foto con carenza: {len(sub)} (senza caratteristiche: {senza})", flush=True)
    return sub, np.concatenate([feats, fb, fp], 1).astype(np.float32)


def misura(nome, p, hd, split, out):
    y = hd.y[split]; pr = p.argmax(1); ok = (pr == y).numpy(); src = np.array(hd.sources[split])
    ece = expected_calibration_error(p.numpy(), y.numpy())
    per_fonte = {s: (round(100 * ok[src == s].mean(), 2), int((src == s).sum())) for s in sorted(set(src))}
    per_classe = {c: (round(100 * ok[(y == i).numpy()].mean(), 1), int((y == i).sum()))
                  for i, c in enumerate(hd.classes) if (y == i).any()}
    print(f"  {nome:6s} {split:4s} tutte={100 * ok.mean():.2f} ECE={100 * ece:.2f} "
          + " ".join(f"{s}={a}({n})" for s, (a, n) in per_fonte.items()), flush=True)
    out[f"{nome}_{split}"] = {"tutte": round(100 * float(ok.mean()), 2), "ece": round(100 * ece, 2),
                              "fonti": per_fonte, "classi": per_classe}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--lettori", type=int, default=3)
    args = ap.parse_args()
    out = ROOT / args.out; out.mkdir(parents=True, exist_ok=True)
    sub, X = ingresso(args.manifest)
    hd = rd.prepare_head(sub, X, "deficiency")
    hd1 = rd.prepare_head(sub, X[:, :1664], "deficiency")
    ck, base = dl.carica(ROOT / args.base / "ensemble_deficiency.pt", 1664)
    assert list(ck["classes"]) == list(hd.classes), (ck["classes"], hd.classes)
    print({s: len(hd.y[s]) for s in ("train", "val", "test")}, flush=True)
    ens = [ir.fit(hd, X.shape[1], s, ir.FIELD) for s in range(args.lettori)]
    t = ir.calibrate(ir.probs(ens, hd.X["val"]), hd.y["val"])
    t0 = float(ck["temperature"])
    print(f"temperatura {t:.3f} (base {t0:.3f})", flush=True)
    res = {}
    with torch.no_grad():
        for split in ("val", "test"):
            misura("base", F.softmax(ir.probs(base, hd1.X[split]).clamp_min(1e-9).log() / t0, 1), hd1, split, res)
            misura("BA", F.softmax(ir.probs(ens, hd.X[split]).clamp_min(1e-9).log() / t, 1), hd, split, res)
    torch.save({"models": [m.state_dict() for m in ens], "temperature": t, "classes": hd.classes,
                "ingresso": "dinov2+effnet+bioclip2+plantnet"}, out / "ensemble_deficiency.pt")
    for f in (ROOT / args.base).iterdir():  # il resto: quello della base (collegamenti fisici, non simbolici)
        if f.is_file() and f.name != "ensemble_deficiency.pt" and not (out / f.name).exists():
            os.link(f.resolve(), out / f.name)
    json.dump(res, open(out / "carenze_BA.json", "w"), indent=1, ensure_ascii=False)
    print("salvato", out, flush=True)


if __name__ == "__main__":
    main()
