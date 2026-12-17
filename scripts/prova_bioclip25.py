"""Giro BD: BioCLIP 2.5 (ViT-H/14, 1024 valori) contro BioCLIP 2 (ViT-L/14) nei lettori, sulle stesse foto di campo.

Ingressi: bioclip2 (come la v32), bioclip25 al posto, entrambi. Stesse foto di prova e validazione; addestramento sul
sottoinsieme con le due caratteristiche (scripts/estrai_bioclip25.py). Copia di prova_bioclip2.py.

Prima versione:

Sulle sole foto di campo che hanno già le caratteristiche BioCLIP 2 (scripts/estrai_bioclip2.py, la cache cresce
durante l'estrazione) si addestrano gli stessi lettori dei giri pubblicati (improve_readers.fit, pesi di campo) con
tre ingressi e si confrontano sulle stesse foto di prova:
- attuale: [DINOv2-S, EfficientNet-B0, BioCLIP x10, Pl@ntNet x10] (come la v25);
- piu_bioclip2: attuale + BioCLIP 2 x10;
- bioclip2_al_posto: BioCLIP 2 al posto di BioCLIP.
Più un controllo senza addestramento: voto delle 10 foto di addestramento più simili con ciascuna caratteristica
da sola (quanto separa le classi l'estrattore).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/prova_bioclip2.py [disease pest] [--lettori 3]
"""
import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_bioclip as eb  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_plantnet as lp  # noqa: E402
import prova_estrattori as pe  # noqa: E402
from plantcare import readers as rd  # noqa: E402


def carica_cache(path, tentativi=5):
    for _ in range(tentativi):  # la cache può essere in scrittura
        try:
            return np.load(path, allow_pickle=True)["d"].item()
        except Exception:  # noqa: BLE001
            time.sleep(20)
    raise SystemExit(f"cache non leggibile: {path}")


def vicini(Xtr, ytr, Xte, k=10, tau=0.05):
    A, B = F.normalize(Xtr, dim=1), F.normalize(Xte, dim=1)
    pr = torch.empty(len(B), dtype=torch.long)
    C = int(ytr.max()) + 1
    for i in range(0, len(B), 1024):
        v, j = (B[i:i + 1024] @ A.T).topk(k, dim=1)
        pk = torch.zeros(len(v), C).scatter_add_(1, ytr[j], torch.softmax(v / tau, 1))
        pr[i:i + 1024] = pk.argmax(1)
    return pr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("teste", nargs="*", default=["disease", "pest", "plant"])
    ap.add_argument("--lettori", type=int, default=3)
    ap.add_argument("--out", default=str(ROOT / "data/processed/prova_bioclip25.json"))
    a = ap.parse_args()
    rows, feats = ir.load()
    d2 = carica_cache(ROOT / "data/processed/features_bioclip2_224.npz")
    d25 = carica_cache(ROOT / "data/processed/features_bioclip25_224.npz")
    idx = [i for i in eb.selezione(rows) if rows[i]["source"] in pe.CAMPO and rows[i]["path"] in d2 and rows[i]["path"] in d25]
    sub = [rows[i] for i in idx]
    print("foto con BioCLIP 2 e 2.5:", len(sub), {s: sum(r["split"] == s for r in sub) for s in ("train", "val", "test")}, flush=True)
    unit = lambda X: X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10
    fb2 = unit(np.stack([d2[r["path"]] for r in sub]).astype(np.float32))
    fb25 = unit(np.stack([d25[r["path"]] for r in sub]).astype(np.float32))
    fp = unit(lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub]))
    base = feats[idx]
    ingressi = {"bioclip2 (v32)": np.concatenate([base, fb2, fp], 1),
                "bioclip25_al_posto": np.concatenate([base, fb25, fp], 1),
                "bioclip2+bioclip25": np.concatenate([base, fb2, fb25, fp], 1)}
    sole = {"bioclip2": fb2, "bioclip25": fb25}
    res = {}
    for head in a.teste:
        res[head] = {}
        for nome, X in list(sole.items()) + list(ingressi.items()):
            hd = rd.prepare_head(sub, X, head)
            y, src = hd.y["test"], np.array(hd.sources["test"])
            if nome in sole:
                pr = vicini(hd.X["train"], hd.y["train"], hd.X["test"])
                tipo = "vicini"
            else:
                ens = [ir.fit(hd, X.shape[1], s, ir.FIELD) for s in range(a.lettori)]
                t = ir.calibrate(ir.probs(ens, hd.X["val"]), hd.y["val"])
                p = F.softmax(ir.probs(ens, hd.X["test"]).clamp_min(1e-9).log() / t, 1)
                pr = p.argmax(1)
                tipo = "lettori"
            ok = (pr == y).numpy()
            per = {s: [round(100 * ok[src == s].mean(), 2), int((src == s).sum())] for s in sorted(set(src))}
            res[head][nome] = {"tipo": tipo, "tutte": round(100 * ok.mean(), 2), "n": len(ok), "classi": len(hd.classes), "per_fonte": per}
            print(f"{head:8s} {tipo:8s} {nome:20s} {100 * ok.mean():6.2f}  (n={len(ok)}, classi={len(hd.classes)})  "
                  f"plantdoc={per.get('plantdoc', ['-'])[0]}  inat_sud={per.get('inat_sud', ['-'])[0]}  "
                  f"inat_med={per.get('inat_med', ['-'])[0]}", flush=True)
    json.dump(res, open(a.out, "w"), indent=1)
    print("salvato", a.out)


if __name__ == "__main__":
    main()
