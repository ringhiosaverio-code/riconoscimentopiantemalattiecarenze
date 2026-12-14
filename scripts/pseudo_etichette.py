"""Giro AY (idea 5, auto-addestramento): etichette provvisorie del lettore delle malattie sulle foto senza diagnosi.

Le foto di scripts/import_pseudo_sud.py hanno la coltura vera (iNaturalist) ma non la malattia. Il modello (lettori
congiunti + esperti BioCLIP 2, cartella BASE) le legge con la coltura nota, come fa l'app quando l'utente indica la
coltura (solo le malattie possibili su quella coltura, spinta "sana" 0,2). Si tiene la risposta solo se è
sicurissima (>= SOGLIA): la foto entra nell'addestramento con quella etichetta (fonte pseudo_sud). Gli insetti no:
il lettore degli insetti risponde anche su foglie senza insetti.

1. `elenco`: data/processed/_pseudo_sud_feat.csv (malattia "?" provvisoria, per estrarre le caratteristiche);
2. caratteristiche: bash scripts/giri/caratteristiche_AZ.sh data/processed/_pseudo_sud_feat.csv pseudo_sud;
3. `etichetta BASE [SOGLIA]`: data/processed/pseudo_sud_train.csv e il riepilogo per classe.
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
CAMPI = ["path", "source", "split", "plant", "disease", "pest", "deficiency", "organ"]
FEAT = ROOT / "data/processed/_pseudo_sud_feat.csv"


def elenco():
    cand = json.load(open(ROOT / "data/external/pseudo_sud/candidati.json", encoding="utf-8"))
    righe = [{"path": c["path"], "source": "pseudo_sud", "split": "train", "plant": c["plant"], "disease": "?",
              "pest": "", "deficiency": "", "organ": ""} for c in cand if (ROOT / "data" / c["path"]).exists()]
    with open(FEAT, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CAMPI)
        w.writeheader()
        w.writerows(righe)
    print("foto", len(righe), Counter(r["plant"] for r in righe).most_common(5), flush=True)


def etichetta(base, soglia=0.9):
    import torch
    import lettori_bioclip2 as lb
    import prova_stagioni as ps
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    C = R["disease"]["classes"]
    sub, X = lb.ingresso(str(FEAT.relative_to(ROOT)))
    with torch.no_grad():
        P = ps.probabilita_X(base, "disease", len(C), torch.from_numpy(X)).numpy()
    H = [c["label"] for c in C].index("healthy")
    out, n_sicure = [], Counter()
    for r, p in zip(sub, P):
        crop = r["plant"]
        m = [1.0 if (not c.get("crops") or crop in c["crops"]) else 0.0 for c in C]
        q = p * m
        if q.sum() <= 0:
            continue
        q = q / q.sum()
        lq = q.copy()
        lq[H] *= 2.718281828 ** 0.2  # spinta "sana" dell'app
        lq = lq / lq.sum()
        k = int(lq.argmax())
        if lq[k] >= soglia:
            out.append({**r, "disease": C[k]["label"]})
            n_sicure[C[k]["label"]] += 1
    with open(ROOT / "data/processed/pseudo_sud_train.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CAMPI)
        w.writeheader()
        w.writerows(out)
    print(f"etichettate {len(out)} su {len(sub)} (soglia {soglia})", flush=True)
    print("classi:", n_sicure.most_common(25), flush=True)


if __name__ == "__main__":
    if sys.argv[1] == "elenco":
        elenco()
    else:
        etichetta(sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 0.9)
