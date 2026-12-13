"""Lettori esperti BioCLIP 2 affiancati ai lettori congiunti (giro AW, 13/12/2026).

Nel giro AW (scripts/incrocia_lettori.py) un lettore addestrato sulle sole caratteristiche di BioCLIP 2, unito al
lettore congiunto (DINOv2 + EfficientNet + BioCLIP 2 + Pl@ntNet) con un pool log-lineare, migliora il Sud di circa un
punto sia sulle malattie sia sugli insetti: è un secondo parere con un altro punto di vista, non una copia.

Qui, per ogni testa:
1. tre esperti BioCLIP 2 (semi 0, 1, 2; improve_readers.fit con i pesi di campo, come i lettori congiunti);
2. pesi del pool scelti sulla validazione (verosimiglianza): p = softmax(w0 * log p_congiunto + w1 * log p_esperti);
3. temperatura finale scelta sull'errore di calibrazione (ECE) della validazione, come per gli insetti nel §43;
4. salva <out>/esperti_<testa>.pt per scripts/export_web_model.py --esperti.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/esperti_lettori.py \
       --base models/vAV2cd --manifest data/processed/manifest_v2_AV.csv --cache models/esperti --out models/vAWd
"""
import argparse
import shutil
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import incrocia_lettori as il  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
from plantcare import readers as rd  # noqa: E402

FETTA = (1664, 2432)  # BioCLIP 2 x10 nell'ingresso dei lettori (lettori_bioclip2.ingresso)


def esperti(head, hd, cache, semi):
    i, j = FETTA
    h = None
    ms = []
    for s in semi:
        p = cache / (f"{head}_bioclip2.pt" if s == 0 else f"{head}_bioclip2_s{s}.pt")
        if not p.exists():
            if h is None:
                h = rd.HeadData(hd.classes, {k: hd.X[k][:, i:j].contiguous() for k in hd.X}, hd.y, hd.sources)
            print(f"   esperto {head} seme {s}", flush=True)
            m = ir.fit(h, j - i, s, ir.FIELD)
            torch.save({"state": m.state_dict(), "fetta": [i, j], "classes": hd.classes}, p)
        ck = torch.load(p, map_location="cpu", weights_only=False)
        m = rd.Reader(j - i, len(hd.classes), hidden=1024); m.load_state_dict(ck["state"]); m.eval(); ms.append(m)
    return ms


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--cache", default="models/esperti")
    ap.add_argument("--out", required=True)
    ap.add_argument("--teste", default="disease,pest")
    ap.add_argument("--semi", default="0,1,2")
    args = ap.parse_args()
    cache, out = ROOT / args.cache, ROOT / args.out
    cache.mkdir(parents=True, exist_ok=True); out.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / args.base).iterdir():
        if f.is_file() and not (out / f.name).exists():
            shutil.copy(f, out / f.name)
    sub, X = lb.ingresso(args.manifest)
    semi = [int(s) for s in args.semi.split(",")]
    i, j = FETTA
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        ck, J = dl.carica(ROOT / args.base / f"ensemble_{head}.pt", X.shape[1])
        assert list(ck["classes"]) == list(hd.classes), head
        H = hd.classes.index("healthy") if head == "disease" else None
        E = esperti(head, hd, cache, semi)
        lj = {s: ir.probs(J, hd.X[s]).clamp_min(1e-9).log() for s in ("val", "test")}
        le = {s: ir.probs(E, hd.X[s][:, i:j]).clamp_min(1e-9).log() for s in ("val", "test")}
        w = il.impila([lj["val"], le["val"]], hd.y["val"])
        # temperatura finale sull'ECE della validazione
        best = None
        for tau in np.arange(0.6, 1.61, 0.02):
            p = F.softmax((w[0] * lj["val"] + w[1] * le["val"]) / tau, 1)
            e = il.ece(p, hd.y["val"])
            if best is None or e < best[0]:
                best = (e, float(tau))
        tau = best[1]; w = w / tau
        print(f"== {head}: {len(E)} esperti, pesi congiunto {w[0]:.3f} esperti {w[1]:.3f} (temperatura {tau:.2f})")
        t0 = float(ck["temperature"])
        for s in ("val", "test"):
            p0 = F.softmax(lj[s] / t0, 1); p1 = F.softmax(w[0] * lj[s] + w[1] * le[s], 1)
            a0, a1 = il.acc(p0, hd.y[s], hd.sources[s], H), il.acc(p1, hd.y[s], hd.sources[s], H)
            a0["ece"], a1["ece"] = il.ece(p0, hd.y[s]), il.ece(p1, hd.y[s])
            il.riga(f"{s} prima", a0); il.riga(f"{s} con esperti", a1)
        torch.save({"models": [m.state_dict() for m in E], "fetta": [i, j], "pesi": [float(w[0]), float(w[1])],
                    "classes": hd.classes}, out / f"esperti_{head}.pt")
        del hd


if __name__ == "__main__":
    main()
