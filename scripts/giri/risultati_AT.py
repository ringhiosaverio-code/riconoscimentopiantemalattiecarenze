"""Misure di prova dei lettori del giro AT (BioCLIP 2) per l'app: models/vATd/improve_results.json.

build_web.py prende da questo file accuratezza, F1, errore di calibrazione e accuratezza per fonte che l'app mostra
nei dettagli dei lettori. Malattie e insetti: lettori nuovi (ingresso DINOv2-S + EfficientNet + BioCLIP 2 +
Pl@ntNet, temperatura salvata); coltura e carenze: invariate, si copiano quelle della base.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/giri/risultati_AT.py \
       --base models/vANd --modello models/vATd --manifest data/processed/manifest_v2_AM.csv
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.metrics import expected_calibration_error, macro_f1  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--modello", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--teste", default="disease,pest")
    args = ap.parse_args()
    out = json.load(open(ROOT / args.base / "improve_results.json", encoding="utf-8"))
    sub, X = lb.ingresso(args.manifest)
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        ck, ens = dl.carica(ROOT / args.modello / f"ensemble_{head}.pt", X.shape[1])
        assert list(ck["classes"]) == list(hd.classes), head
        with torch.no_grad():
            p = F.softmax(ir.probs(ens, hd.X["test"]).clamp_min(1e-9).log() / float(ck["temperature"]), 1)
        y = hd.y["test"].numpy(); pred = p.argmax(1).numpy(); src = np.array(hd.sources["test"])
        e = {"acc": float((pred == y).mean()), "f1": macro_f1(y, pred),
             "ece": expected_calibration_error(p.numpy(), y)}
        for s in sorted(set(src)):
            m = src == s
            e[s] = round(float((pred[m] == y[m]).mean()), 4)
        out[head] = {"insieme": e}
        print(head, {k: (round(v, 4) if isinstance(v, float) else v) for k, v in e.items() if k in ("acc", "f1", "ece", "plantdoc", "inatag")}, flush=True)
    json.dump(out, open(ROOT / args.modello / "improve_results.json", "w", encoding="utf-8"), indent=1)


if __name__ == "__main__":
    main()
