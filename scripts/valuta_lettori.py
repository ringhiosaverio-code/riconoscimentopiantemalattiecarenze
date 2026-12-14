"""Misura rapida di più cartelle di lettori sulle caratteristiche già estratte (senza esportare il modello web).

Per ogni cartella (lettore congiunto, più gli esperti BioCLIP 2 se ci sono) e per malattie e insetti: validazione e
prova del manifest (tutte, campo, Sud, PlantDoc, foto AV), errore di calibrazione, e le prove in più (manifest a parte,
es. i ritagli delle foto di prova). Serve a scegliere le varianti prima della misura completa sul modello web.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/valuta_lettori.py \
       models/vAWd models/vAZd [--extra data/processed/manifest_AZ_ritagli_prova.csv] [--json OUT]
"""
import argparse
import json
import sys
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import incrocia_lettori as il  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
import prova_stagioni as ps  # noqa: E402
from plantcare import readers as rd  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("basi", nargs="+")
    ap.add_argument("--manifest", default="data/processed/manifest_v2_AV.csv")
    ap.add_argument("--teste", default="disease,pest")
    ap.add_argument("--extra", action="append", default=[])
    ap.add_argument("--json", default=None)
    args = ap.parse_args()
    sub, X = lb.ingresso(args.manifest)
    extra = {}
    for m in args.extra:
        try:
            extra[m] = lb.ingresso(m)
        except SystemExit as e:  # caratteristiche mancanti: la prova in più si salta
            print("salto", m, e, flush=True)
    out = {}
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        H = hd.classes.index("healthy") if head == "disease" else None
        ix = {c: i for i, c in enumerate(hd.classes)}
        for base in args.basi:
            r = out.setdefault(base, {}).setdefault(head, {})
            with torch.no_grad():
                for split in ("val", "test"):
                    p = ps.probabilita(base, head, hd, X, split)
                    a = il.acc(p, hd.y[split], hd.sources[split], H)
                    a["ece"] = il.ece(p, hd.y[split])
                    r[split] = {k: round(float(v), 2) for k, v in a.items()}
                for m, (s2, X2) in extra.items():
                    keep = [i for i, x in enumerate(s2) if x.get(head) in ix]
                    if not keep:
                        continue
                    Xe = torch.from_numpy(X2[keep])
                    y = torch.tensor([ix[s2[i][head]] for i in keep])
                    p = ps.probabilita_X(base, head, len(hd.classes), Xe, X.shape[1])
                    r[Path(m).stem] = {"n": len(keep), "tutte": round(100 * float((p.argmax(1) == y).float().mean()), 2)}
            print(base, head, json.dumps(r), flush=True)
        del hd
    if args.json:
        json.dump(out, open(args.json, "w"), indent=1)


if __name__ == "__main__":
    main()
