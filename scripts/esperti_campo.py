"""Esperti di campo (giro AW, prova): lettori addestrati solo sulle foto di campo (senza PlantVillage e IP102),
uniti al lettore congiunto e agli esperti BioCLIP 2 (models/vAWd/esperti_<testa>.pt) con un pool log-lineare scelto
sulla validazione. Due varianti: sulle sole caratteristiche di BioCLIP 2 e sull'ingresso intero (3200 valori).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/esperti_campo.py \
       --base models/vAWd --manifest data/processed/manifest_v2_AV.csv --cache models/esperti
"""
import argparse
import sys
from pathlib import Path

import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import incrocia_lettori as il  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
from plantcare import readers as rd  # noqa: E402

VARIANTI = {"campo_bioclip2": (1664, 2432), "campo_tutto": (0, 3200)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--cache", default="models/esperti")
    ap.add_argument("--teste", default="disease,pest")
    args = ap.parse_args()
    cache = ROOT / args.cache
    sub, X = lb.ingresso(args.manifest)
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        H = hd.classes.index("healthy") if head == "disease" else None
        ck, J = dl.carica(ROOT / args.base / f"ensemble_{head}.pt", X.shape[1])
        es = torch.load(ROOT / args.base / f"esperti_{head}.pt", map_location="cpu", weights_only=False)
        i0, j0 = es["fetta"]; E = []
        for st in es["models"]:
            m = rd.Reader(j0 - i0, len(hd.classes), hidden=1024); m.load_state_dict(st); m.eval(); E.append(m)
        campo = torch.tensor([s not in il.LAB for s in hd.sources["train"]])
        lps = {s: [ir.probs(J, hd.X[s]).clamp_min(1e-9).log(), ir.probs(E, hd.X[s][:, i0:j0]).clamp_min(1e-9).log()]
               for s in ("val", "test")}
        nomi = ["congiunto", "esperti_bioclip2"]
        for nome, (i, j) in VARIANTI.items():
            p = cache / f"{head}_{nome}.pt"
            if not p.exists():
                h = rd.HeadData(hd.classes, {"train": hd.X["train"][campo][:, i:j].contiguous(),
                                             "val": hd.X["val"][:, i:j].contiguous(),
                                             "test": hd.X["test"][:, i:j].contiguous()},
                                {"train": hd.y["train"][campo], "val": hd.y["val"], "test": hd.y["test"]},
                                {"train": [s for s, c in zip(hd.sources["train"], campo) if c],
                                 "val": hd.sources["val"], "test": hd.sources["test"]})
                print(f"   esperto {head} {nome}: {int(campo.sum())} foto di campo", flush=True)
                m = ir.fit(h, j - i, 0, ir.FIELD)
                torch.save({"state": m.state_dict(), "fetta": [i, j], "classes": hd.classes}, p)
                del h
            ckc = torch.load(p, map_location="cpu", weights_only=False)
            m = rd.Reader(j - i, len(hd.classes), hidden=1024); m.load_state_dict(ckc["state"]); m.eval()
            for s in ("val", "test"):
                lps[s].append(ir.probs([m], hd.X[s][:, i:j]).clamp_min(1e-9).log())
            nomi.append(nome)
        print(f"== {head}", flush=True)
        for k, n in enumerate(nomi[2:], 2):
            il.riga(f"solo {n} test", il.acc(lps["test"][k].exp(), hd.y["test"], hd.sources["test"], H))
        for scelta in ([0, 1], [0, 1, 2], [0, 1, 3], [0, 1, 2, 3], [0, 3]):
            w = il.impila([lps["val"][k] for k in scelta], hd.y["val"])
            for s in ("val", "test"):
                p = F.softmax(sum(w[n] * lps[s][k] for n, k in enumerate(scelta)), 1)
                r = il.acc(p, hd.y[s], hd.sources[s], H); r["ece"] = il.ece(p, hd.y[s])
                il.riga(f"{'+'.join(nomi[k] for k in scelta)} {s}", r)
            print("     pesi", [round(float(x), 3) for x in w], flush=True)
        del hd


if __name__ == "__main__":
    main()
