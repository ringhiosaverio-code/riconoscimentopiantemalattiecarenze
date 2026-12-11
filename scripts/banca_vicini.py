"""Memoria di foto per il modello web: caratteristiche BioCLIP + Pl@ntNet delle foto di campo di addestramento.

Il modello web cerca nella banca le k foto più simili alla foto dell'utente (coseno) e unisce il loro voto alle
probabilità dei lettori (scripts/export_web_model.py --vicini). Prova sulle caratteristiche (docs/miglioramento.md
§38): con 10 vicini, temperatura 0,05 e peso 0,35 la malattia sulle foto di campo di prova passa da 87,2% a 87,7%
e su PlantDoc da 80,5% a 81,2%, senza differenze togliendo i quasi doppioni.

Banca: foto di addestramento delle fonti di campo (stessa selezione e stesse caratteristiche dei lettori di
scripts/lettori_plantnet.py), etichette nell'ordine delle classi dell'insieme pubblicato (classi unite come in
configs/sinonimi_malattie.yaml). Salva OUT/vicini_<testa>.npz (caratteristiche float16, indici delle classi).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/banca_vicini.py models/vAGd OUT [disease pest]
"""
import sys
from pathlib import Path

import numpy as np
import torch
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_bioclip as eb  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_plantnet as lp  # noqa: E402

CAMPO = {"plantdoc", "contributi", "inat_sud", "inat_med", "inat_calabria", "danni", "verificate", "inatag", "plantwild",
         "inat_colture", "aperti", "observation", "bugwood", "fumaggine", "agrumi_campo", "diamos", "fieldvitis"}


def main():
    ens_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    teste = sys.argv[3:] or ["disease"]
    out.mkdir(parents=True, exist_ok=True)
    rows, _ = ir.load()
    idx = [i for i in eb.selezione(rows) if rows[i]["split"] == "train" and rows[i]["source"] in CAMPO]
    sub = [rows[i] for i in idx]
    unit = lambda X: X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6)
    d = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
    fb = unit(np.stack([d[r["path"]] for r in sub]).astype(np.float32))
    fp = unit(lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub]))
    X = unit(np.concatenate([fb, fp], 1)).astype(np.float16)
    sin = yaml.safe_load(open(ROOT / "configs" / "sinonimi_malattie.yaml", encoding="utf-8")) or {}
    for h in teste:
        classi = list(torch.load(ens_dir / f"ensemble_{h}.pt", map_location="cpu", weights_only=False)["classes"])
        pos = {c: i for i, c in enumerate(classi)}
        lab = [r.get(h) or "" for r in sub]
        lab = [l if l in pos else (sin.get(l, l) if h == "disease" else l) for l in lab]
        keep = [k for k, l in enumerate(lab) if l in pos]
        np.savez(out / f"vicini_{h}.npz", X=X[keep], y=np.array([pos[lab[k]] for k in keep], dtype=np.int16),
                 classi=np.array(classi))
        print(h, "banca:", len(keep), "foto di campo,", len({lab[k] for k in keep}), "classi", flush=True)


if __name__ == "__main__":
    main()
