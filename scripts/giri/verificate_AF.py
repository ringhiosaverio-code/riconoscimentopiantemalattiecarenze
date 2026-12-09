"""Giro AF: dalle foto candidate di agrumi con cocciniglie, cotonello e fumaggine
(scripts/import_cocciniglie_agrumi.py) all'elenco delle foto verificate a vista (configs/verificate_AF.json).

Le candidate passano prima dal lettore della coltura della v23 (probabilità degli agrumi >= 0,3: tolte edera,
eucalipto, papaya e le altre piante ospiti), poi si guardano a vista in fogli da 36 foto: si scartano le foto in cui
l'insetto non si vede alla dimensione letta dal modello, le foglie staccate su fondo nero o bianco, le foto al
microscopio e le foglie secche; si segnano le foto in cui domina la patina nera della fumaggine.
Le decisioni sono in un file di testo, una riga per foglio: "0-35 x:4,6 f:33 d:21" (x scarta, f fumaggine,
d dubbio: guardato di nuovo più grande; una riga "dubbi ..." dà la decisione finale sui dubbi).

Classe del danno dal gruppo dell'insetto: cotonello per Monophlebidae (Icerya), Pseudococcidae e Ortheziidae,
cocciniglie per le altre; insetto del lettore solo se la specie è fra le sue classi; coltura solo se la parola
della ricerca (limone, arancio, mandarino) e il lettore della coltura sono d'accordo. Foto quasi uguali tolte.

Uso: python scripts/giri/verificate_AF.py PUNTEGGI.jsonl DECISIONI.txt [--fino N]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
CAND = DATA / "external" / "cocciniglie_agrumi" / "candidati.json"
OUT = ROOT / "configs" / "verificate_AF.json"
SOGLIA_AGRUMI = 0.3
COTONELLO = {"icerya", "crypticerya", "planococcus", "pseudococcus", "pseudococcidae", "ferrisia", "phenacoccus",
             "nipaecoccus", "dysmicoccus", "paracoccus", "delottococcus", "maconellicoccus", "rastrococcus",
             "praelongorthezia", "insignorthezia", "orthezia", "ortheziidae", "monophlebidae", "iceryini"}
FUMAGGINE = "agml_lemon:Sooty Mould"
PAROLA_COLTURA = {"lemon": "citrus_limon", "limone": "citrus_limon", "limonero": "citrus_limon",
                  "citronnier": "citrus_limon", "limoeiro": "citrus_limon", "orange tree": "citrus_sinensis",
                  "naranjo": "citrus_sinensis", "oranger": "citrus_sinensis", "laranjeira": "citrus_sinensis",
                  "arancio": "citrus_sinensis", "mandarino": "citrus_reticulata", "clementine": "citrus_reticulata"}


def decisioni(testo: str) -> tuple[set[int], set[int]]:
    """Restituisce (scartate, fumaggine) dagli indici nell'ordine filtrato."""
    x, f, d, dx, df = set(), set(), set(), set(), set()
    for riga in testo.splitlines():
        if not riga.strip() or riga.startswith("#"):
            continue
        dubbi = riga.startswith("dubbi")
        for k, v in re.findall(r"([xfd]):([\d,]+)", riga):
            ids = {int(i) for i in v.split(",") if i}
            if dubbi:
                (dx if k == "x" else df).update(ids)
            else:
                {"x": x, "f": f, "d": d}[k].update(ids)
    print("dubbi guardati più grandi e tenuti:", len(d - dx - df))
    return x | dx, f | df


def dhash(p: Path) -> np.ndarray:
    a = np.asarray(ImageOps.exif_transpose(Image.open(p)).convert("L").resize((9, 8)), np.int16)
    return (a[:, 1:] > a[:, :-1]).flatten()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("punteggi")
    ap.add_argument("decisioni")
    ap.add_argument("--fino", type=int, default=None, help="solo le prime N foto filtrate (fogli già guardati)")
    a = ap.parse_args()
    cand = {x["photo_id"]: x for x in json.load(open(CAND, encoding="utf-8"))}
    readers = json.load(open(ROOT / "app" / "data" / "readers.json", encoding="utf-8"))
    insetti = {c["label"] for c in readers["pest"]["classes"]}
    punti = [json.loads(r) for r in open(a.punteggi)]
    ordine = [p for p in punti if p["citrus"] >= SOGLIA_AGRUMI]
    if a.fino is not None:
        ordine = ordine[:a.fino]
    scarta, fumo = decisioni(open(a.decisioni).read())
    out, hashes = [], []
    for i, p in enumerate(ordine):
        if i in scarta:
            continue
        x = cand[p["photo_id"]]
        h = dhash(DATA / x["path"])
        if hashes and (np.stack(hashes) != h).sum(1).min() <= 6:
            continue  # stessa foto caricata più volte
        hashes.append(h)
        taxon = x["taxon"]
        genere = taxon.split()[0].lower()
        if i in fumo or genere == "capnodiaceae":
            disease = FUMAGGINE
        elif genere in COTONELLO:
            disease = "danno:cotonello"
        else:
            disease = "danno:cocciniglie"
        pest = "inat:" + taxon.lower().replace(" ", "_")
        agrumi = [(lab, q) for lab, q in p["plant"] if lab.startswith("citrus")]
        coltura = PAROLA_COLTURA.get(x["ricerca"], "")
        if taxon.startswith("Citrus") and "limon" in taxon:
            coltura = "citrus_limon"
        if not agrumi or agrumi[0][0] != coltura:
            coltura = ""
        out.append({"path": x["path"], "photo_id": x["photo_id"], "osservazione": x["osservazione"], "user": x["user"],
                    "license": x["license"], "attribution": x["attribution"], "url": x["url"], "taxon": taxon,
                    "disease": disease, "pest": pest if pest in insetti else "", "pianta": coltura})
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    from collections import Counter
    print(len(ordine), "filtrate,", len(out), "tenute ->", OUT)
    print(Counter(o["disease"] for o in out), Counter(bool(o["pest"]) for o in out), Counter(o["pianta"] for o in out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
