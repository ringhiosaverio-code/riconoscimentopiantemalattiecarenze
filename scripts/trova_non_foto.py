"""Trova nel train le immagini che non sono foto di campo (disegni, vetrini, microscopio, piastre, grafici, testi).

Classificatore lineare sulle caratteristiche BioCLIP già calcolate (data/processed/features_bioclip_224.npz),
addestrato sulle immagini già guardate a vista (configs/verificate/non_foto.json) e su foto prese a caso. Il filtro
CLIP zero-shot (plantcare.data.filtro_foto) non basta con BioCLIP: il suo testo è addestrato sui nomi delle specie e
segna come "logo" metà delle foto vere. Il classificatore invece, in sei giri, ha trovato 1.096 immagini da togliere
con l'80-98% di immagini giuste nelle prime centinaia.

Uso: python scripts/trova_non_foto.py CANDIDATE.json [--n 512]
     poi guardare le candidate a vista e aggiungere le decisioni a non_foto.json e alle correzioni delle etichette.
"""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression

ROOT = Path(__file__).resolve().parents[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("--n", type=int, default=512)
    a = ap.parse_args()
    v = json.load(open(ROOT / "configs/verificate/non_foto.json", encoding="utf-8"))
    d = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
    rows = [r for r in csv.DictReader(open(ROOT / "data/processed/manifest_v2.csv", encoding="utf-8"))
            if r["split"] == "train" and (r["disease"] or r["pest"]) and r["path"] in d]
    paths = list(dict.fromkeys(r["path"] for r in rows))
    lab = {r["path"]: (r["source"], r["disease"] or r["pest"]) for r in rows}
    norm = lambda m: m / np.linalg.norm(m, axis=1, keepdims=True)
    F = norm(np.stack([d[p] for p in paths]).astype(np.float32))
    P = norm(np.stack([d[p] for p in v["non_foto"] if p in d]).astype(np.float32))
    N = norm(np.stack([d[p] for p in v["foto"] if p in d]).astype(np.float32))
    R = F[np.random.default_rng(1).choice(len(paths), min(6000, len(paths)), replace=False)]
    X = np.concatenate([P, N, R]); y = np.r_[np.ones(len(P)), np.zeros(len(N) + len(R))]
    w = np.r_[np.ones(len(P)), 3 * np.ones(len(N)), np.ones(len(R))]
    s = LogisticRegression(C=2.0, class_weight="balanced", max_iter=3000).fit(X, y, sample_weight=w).decision_function(F)
    visti = set(v["non_foto"]) | set(v["foto"])
    o = [i for i in np.argsort(-s) if paths[i] not in visti][:a.n]
    json.dump([{"path": paths[i], "source": lab[paths[i]][0], "classe": lab[paths[i]][1], "s": round(float(s[i]), 2)}
               for i in o], open(a.out, "w"), indent=0)
    print(len(o), "candidate,", sum(s[i] > 0 for i in o), "con punteggio > 0 ->", a.out)


if __name__ == "__main__":
    main()
