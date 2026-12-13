"""Esperto testuale di BioCLIP 2 (giro AW, prova): BioCLIP 2 è un CLIP addestrato su immagini e nomi dell'albero
della vita, quindi confronta la foto con il nome scientifico di ogni classe senza addestramento ("zero-shot").
Nell'app costa una moltiplicazione: le caratteristiche BioCLIP 2 della foto ci sono già, i nomi diventano una
matrice fissa (classi x 768).

1. testi: insetti "a photo of <nome scientifico>" (tra parentesi nel nome italiano); malattie: il nome inglese
   ricavato dall'etichetta (PlantVillage, AgML, PlantWild) o il nome scientifico del patogeno quando c'è;
2. si salva <out>/testo_<testa>.pt (matrice dei testi);
3. con --prova: pool log-lineare con il lettore congiunto e gli esperti BioCLIP 2 (models/vAWd/esperti_<testa>.pt),
   pesi scelti sulla validazione, misure sulla prova.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/esperto_testo.py \
       --base models/vAWd --manifest data/processed/manifest_v2_AV.csv --out models/vAWd [--prova]
"""
import argparse
import json
import re
import sys
from pathlib import Path

import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))


def scientifico(nome):
    m = re.search(r"\(([A-Z][a-z]+(?: [a-z]+)?)[^)]*\)\s*$", nome)
    return m.group(1) if m else None


def testo(head, c):
    lab, nome = c["label"], c["name"]
    sci = scientifico(nome)
    if head == "pest":
        return f"a photo of {sci}." if sci else f"a photo of {lab.split(':')[-1].replace('_', ' ')}."
    if lab == "healthy":
        return "a photo of a healthy plant leaf."
    if sci:
        return f"a photo of plant disease caused by {sci}."
    t = lab.split(":")[-1].replace("___", " ").replace("_", " ").replace("-", " ")
    return f"a photo of a plant with {t}."


def testi(head, classi_app):
    return [testo(head, c) for c in classi_app]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--teste", default="pest,disease")
    ap.add_argument("--prova", action="store_true")
    args = ap.parse_args()
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    out = ROOT / args.out
    import open_clip
    model, _, _ = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2")
    tok = open_clip.get_tokenizer("hf-hub:imageomics/bioclip-2")
    model.eval()
    for head in args.teste.split(","):
        cl = R[head]["classes"]
        T = testi(head, cl)
        with torch.no_grad():
            e = model.encode_text(tok(T))
        e = F.normalize(e.float(), dim=1)
        torch.save({"T": e, "classes": [c["label"] for c in cl], "testi": T}, out / f"testo_{head}.pt")
        print(f"{head}: {len(T)} testi, es. {T[:3]}", flush=True)
    del model
    if not args.prova:
        return
    import distilla_lettori as dl
    import improve_readers as ir
    import incrocia_lettori as il
    import lettori_bioclip2 as lb
    from plantcare import readers as rd
    sub, X = lb.ingresso(args.manifest)
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        H = hd.classes.index("healthy") if head == "disease" else None
        ck, J = dl.carica(ROOT / args.base / f"ensemble_{head}.pt", X.shape[1])
        es = torch.load(ROOT / args.base / f"esperti_{head}.pt", map_location="cpu", weights_only=False)
        i0, j0 = es["fetta"]; E = []
        for st in es["models"]:
            m = rd.Reader(j0 - i0, len(hd.classes), hidden=1024); m.load_state_dict(st); m.eval(); E.append(m)
        tx = torch.load(out / f"testo_{head}.pt", weights_only=False)
        assert tx["classes"] == list(hd.classes), head
        lps = {}
        for s in ("val", "test"):
            fb = F.normalize(hd.X[s][:, i0:j0], dim=1)
            lps[s] = [ir.probs(J, hd.X[s]).clamp_min(1e-9).log(), ir.probs(E, hd.X[s][:, i0:j0]).clamp_min(1e-9).log(),
                      F.log_softmax(100 * fb @ tx["T"].T, 1)]
        print(f"== {head}", flush=True)
        il.riga("solo testo test", il.acc(lps["test"][2].exp(), hd.y["test"], hd.sources["test"], H))
        for scelta in ([0, 1], [0, 1, 2], [0, 2]):
            w = il.impila([lps["val"][k] for k in scelta], hd.y["val"])
            for s in ("val", "test"):
                p = F.softmax(sum(w[n] * lps[s][k] for n, k in enumerate(scelta)), 1)
                r = il.acc(p, hd.y[s], hd.sources[s], H); r["ece"] = il.ece(p, hd.y[s])
                il.riga(f"{scelta} {s}", r)
            print("     pesi", [round(float(x), 3) for x in w], flush=True)
        del hd


if __name__ == "__main__":
    main()
