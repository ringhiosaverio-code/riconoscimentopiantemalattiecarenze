"""Prova della stagionalità (giro AX): le foto di validazione e di prova con data (da iNaturalist) lette dai lettori,
con e senza la spinta di stagione p = softmax(log p + beta * log r_classe(mese)) (app/data/stagioni.json, da
scripts/stagionalita.py). Beta si sceglie sulla validazione; si riporta la prova, tutta e solo al Sud.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/prova_stagioni.py --base models/vAWd
(--base con esperti_<testa>.pt: lettori congiunti + esperti come nell'app; senza: solo lettori congiunti)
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
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import incrocia_lettori as il  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
from plantcare import readers as rd  # noqa: E402


def probabilita(base, head, hd, X, split):
    return probabilita_X(base, head, len(hd.classes), hd.X[split], X.shape[1])


def probabilita_X(base, head, n, Xs, dim=3200):
    """Probabilità del modello in `base` (lettore congiunto, più gli esperti BioCLIP 2 se ci sono) su Xs."""
    ck, J = dl.carica(ROOT / base / f"ensemble_{head}.pt", dim)
    lj = ir.probs(J, Xs).clamp_min(1e-9).log()
    f = ROOT / base / f"esperti_{head}.pt"
    if f.exists():
        es = torch.load(f, map_location="cpu", weights_only=False)
        i, j = es["fetta"]; E = []
        for st in es["models"]:
            m = rd.Reader(j - i, n, hidden=1024); m.load_state_dict(st); m.eval(); E.append(m)
        le = ir.probs(E, Xs[:, i:j]).clamp_min(1e-9).log()
        return F.softmax(es["pesi"][0] * lj + es["pesi"][1] * le, 1)
    return F.softmax(lj / float(ck["temperature"]), 1)


def tabella_senza_prova(sub, date):
    """Tabella delle stagioni rifatta togliendo dagli istogrammi le osservazioni delle foto di validazione e di prova
    (sono anche loro su iNaturalist: senza toglierle la misura sarebbe troppo ottimista)."""
    import copy
    import stagionalita as sg
    fatto = copy.deepcopy(json.load(open(ROOT / "data/external/stagioni/istogrammi.json")))
    tolte = 0
    for r in sub:
        d = date.get(r["path"])
        if r["split"] not in ("val", "test") or not d or not d.get("data"):
            continue
        m = int(d["data"][5:7]) - 1
        for head in ("pest", "disease"):
            rec = fatto["classi"].get(f"{head}|{r.get(head)}")
            if not rec:
                continue
            for luogo in ("sud", "italia"):
                if d.get(luogo) and rec.get(luogo) and rec[luogo][m] > 0:
                    rec[luogo][m] -= 1
                    tolte += 1
    print("osservazioni di validazione/prova tolte dagli istogrammi:", tolte, flush=True)
    return sg.tabella(fatto)["classi"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", default="data/processed/manifest_v2_AV.csv")
    ap.add_argument("--teste", default="pest,disease")
    ap.add_argument("--json", default=None)
    args = ap.parse_args()
    date = json.load(open(ROOT / "data/external/stagioni/date_foto.json"))
    sub, X = lb.ingresso(args.manifest)
    st = tabella_senza_prova(sub, date)
    out = {}
    for head in args.teste.split(","):
        rows = [r for r in sub if r.get(head)]
        hd = rd.prepare_head(sub, X, head)
        cl = set(hd.classes)
        H = hd.classes.index("healthy") if head == "disease" else None
        logr = torch.zeros(12, len(hd.classes))
        for k, c in enumerate(hd.classes):
            if f"{head}|{c}" in st:
                logr[:, k] = torch.tensor(st[f"{head}|{c}"]).log()
        print(f"== {head}: {int((logr != 0).any(0).sum())} classi su {len(hd.classes)} con stagionalità", flush=True)
        res = {}
        for split in ("val", "test"):
            righe = [r for r in sub if r["split"] == split and r.get(head) in cl]
            assert len(righe) == len(hd.y[split])
            mese = torch.tensor([int(date[r["path"]]["data"][5:7]) - 1 if r["path"] in date and date[r["path"]].get("data")
                                 else -1 for r in righe])
            sud = torch.tensor([bool(date.get(r["path"], {}).get("sud")) for r in righe])
            m = mese >= 0
            p = probabilita(args.base, head, hd, X, split)
            y, src = hd.y[split], hd.sources[split]
            res[split] = {}
            for beta in (0.0, 0.25, 0.5, 0.75, 1.0, 1.5):
                lp = p.clamp_min(1e-9).log()
                lp[m] = lp[m] + beta * logr[mese[m]]
                q = F.softmax(lp, 1)
                r = {}
                for nome, mm in (("con_data", m), ("sud", m & sud)):
                    if mm.any():
                        a = il.acc(q[mm], y[mm], [s for s, k in zip(src, mm) if k], H)
                        r[nome] = a["tutte"]; r[f"n_{nome}"] = int(mm.sum())
                r["ece"] = il.ece(q[m], y[m])
                # foto incerte (prima risposta < 0,6): dove la stagione dovrebbe pesare
                inc = m & (p.max(1).values < 0.6)
                if inc.any():
                    r["incerte"] = round(100 * float((q[inc].argmax(1) == y[inc]).float().mean()), 2)
                    r["n_incerte"] = int(inc.sum())
                res[split][beta] = r
                print(f"  {split} beta={beta}: {r}", flush=True)
        out[head] = res
        del hd
    if args.json:
        json.dump(out, open(args.json, "w"), indent=1)


if __name__ == "__main__":
    main()
