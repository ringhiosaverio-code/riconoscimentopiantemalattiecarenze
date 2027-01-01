"""Porta nell'app le colture ospiti di configs/ospiti_classi.yaml, senza rifare il modello.

Aggiorna app/data/readers.json (campo "crops" delle malattie), configs/difesa/colture_per_classe.json e, da questi, i
trattamenti per coltura (app/data/difesa.json, app/data/catalogo.json). Le colture già presenti restano: si aggiunge soltanto.

Uso: PYTHONPATH=src python scripts/aggiorna_ospiti.py [--prova]
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "src"))
from plantcare import ospiti as osp  # noqa: E402

SEGNAPOSTO_SOSTITUITI = {"altro:leguminose", "altro:bietola"}


def applica(readers: dict, viste: dict, f=osp.FILE) -> tuple[dict, dict]:
    """(colture per classe, {malattia: colture aggiunte}); modifica readers."""
    viste = {k: [x for x in v if x not in SEGNAPOSTO_SOSTITUITI] for k, v in viste.items()}
    # le classi "su qualunque coltura" (fumaggine) valgono anche per le colture nuove, che non sono nel modello
    colture = [c["label"] for c in readers["plant"]["classes"]] + (osp.colture_nuove() if f == osp.FILE else [])
    malattie = {c["label"] for c in readers["disease"]["classes"]}
    nuove = {k: v for k, v in osp.aggiungi(viste, colture, f).items() if k in viste or k in malattie}
    piu = {}
    for c in readers["disease"]["classes"]:
        # "altro:leguminose" e "altro:bietola" erano segnaposto per colture mancanti: ora ci sono quelle vere
        prima, dopo = [x for x in (c.get("crops") or []) if x not in SEGNAPOSTO_SOSTITUITI], osp.nell_app(c["label"], nuove, f)
        if prima and dopo and set(prima) - set(dopo):
            raise SystemExit(f"{c['label']}: l'elenco toglierebbe colture già nell'app {sorted(set(prima) - set(dopo))}")
        if prima != dopo:
            piu[c["label"]] = sorted(set(dopo) - set(prima)) or (["tutte"] if prima else [])
        c["crops"] = dopo
    return {k: sorted(v) for k, v in sorted(nuove.items())}, piu


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--prova", action="store_true", help="dice che cosa cambierebbe, senza scrivere")
    a = ap.parse_args()
    fr, fc = ROOT / "app" / "data" / "readers.json", ROOT / "configs" / "difesa" / "colture_per_classe.json"
    testo = open(fr, encoding="utf-8").read()
    readers = json.loads(testo)
    per_classe, piu = applica(readers, json.load(open(fc, encoding="utf-8")))
    for k, v in piu.items():
        print(f"{k}: + {', '.join(v)}")
    print(f"{len(piu)} malattie con colture nuove")
    if a.prova or not piu:
        return
    json.dump(readers, open(fr, "w", encoding="utf-8"), ensure_ascii=False, indent=1 if "\n " in testo[:200] else None,
              separators=None if "\n " in testo[:200] else (",", ":"))
    json.dump(per_classe, open(fc, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    from aggiorna_norme import aggiorna_app
    aggiorna_app()


if __name__ == "__main__":
    main()
