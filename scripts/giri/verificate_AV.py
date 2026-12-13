"""Giro AV: dalle foto candidate di agrumi con afidi, cocciniglie, cotonello e aleurodidi
(scripts/import_afidi_agrumi.py) all'elenco delle foto verificate a vista (configs/verificate_AV.json).

Le candidate passano prima dal modello dell'app (agrumi almeno al 30% per il lettore della coltura: tolte le altre
piante ospiti), poi si guardano a vista in fogli da 36 foto: si scartano le foto in cui l'insetto non si vede alla
dimensione letta dal modello, gli insetti su fondo uniforme o in mano, le foto al microscopio, i primi piani di un
solo insetto, le foglie secche e le foto senza insetti. Le decisioni sono in un file di testo, una riga per foglio:
"0-35 x:4,6 f:33 a:12 c:7" (x scarta; f fumaggine dominante; a afidi, c cocciniglie, m cotonello o Icerya,
w aleurodidi: gruppo visto a vista, che vale sul gruppo dato dalla specie dell'osservazione; d dubbio, guardato di
nuovo più grande; una riga "dubbi ..." dà la decisione finale sui dubbi).

Gruppo del danno dalla specie dell'osservazione (afidi, aleurodidi, cotonello, cocciniglie) o, per le osservazioni
di agrumi senza specie dell'insetto, dalla lettera data a vista (senza lettera la foto si scarta). Insetto del
lettore solo se la specie è fra le sue classi (con i nomi di oggi: Aphis aurantii è Toxoptera aurantii). Coltura
vuota (la specie dell'agrume quasi mai è indicata: il lettore della coltura non impara da queste foto). Foto quasi
uguali tolte (dhash).

Uso: python scripts/giri/verificate_AV.py DECISIONI.txt [--fino N]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
CAND = DATA / "external" / "afidi_agrumi" / "candidati.json"
OUT = ROOT / "configs" / "verificate_AV.json"
SOGLIA_AGRUMI = 0.3
FUMAGGINE = "agml_lemon:Sooty Mould"
LETTERE = {"a": "danno:afidi", "c": "danno:cocciniglie", "m": "danno:cotonello", "w": "danno:aleurodidi", "f": FUMAGGINE}
COTONELLO = {"icerya", "crypticerya", "planococcus", "pseudococcus", "pseudococcidae", "ferrisia", "phenacoccus",
             "nipaecoccus", "dysmicoccus", "paracoccus", "delottococcus", "monophlebidae", "orthezia", "ortheziidae"}
ALEURODIDI = {"aleurothrixus", "dialeurodes", "aleurocanthus", "bemisia", "trialeurodes", "aleyrodes", "aleyrodidae",
              "aleyrodinae", "aleurodicinae", "paraleyrodes", "singhiella", "orchamoplatus", "aleurodicus", "aleurolobus",
              "tetraleurodes", "siphoninus"}
AFIDI = {"aphis", "toxoptera", "myzus", "aphididae", "macrosiphum", "aphidinae", "macrosiphini", "cerataphis",
         "indomegoura", "aphidini"}
SINONIMI = {"aphis aurantii": "toxoptera aurantii", "aphis citricidus": "toxoptera citricida"}
IP102 = {"toxoptera citricida": "ip102_090"}


def decisioni(testo: str) -> tuple[set[int], dict[int, str]]:
    """Restituisce (scartate, gruppo a vista) dagli indici nell'ordine filtrato."""
    x, d, dx, gruppo, gdubbi = set(), set(), set(), {}, {}
    for riga in testo.splitlines():
        if not riga.strip() or riga.startswith("#"):
            continue
        dubbi = riga.startswith("dubbi")
        for k, v in re.findall(r"([xdfacmw]):([\d,]+)", riga):
            ids = {int(i) for i in v.split(",") if i}
            if k == "x":
                (dx if dubbi else x).update(ids)
            elif k == "d":
                d.update(ids)
            else:
                for i in ids:
                    (gdubbi if dubbi else gruppo)[i] = LETTERE[k]
    gruppo.update(gdubbi)
    print("dubbi guardati più grandi e tenuti:", len(d - dx))
    return x | dx, gruppo


def dhash(p: Path) -> np.ndarray:
    a = np.asarray(ImageOps.exif_transpose(Image.open(p)).convert("L").resize((9, 8)), np.int16)
    return (a[:, 1:] > a[:, :-1]).flatten()


def gruppo_da_specie(taxon: str) -> str:
    g = taxon.split()[0].lower() if taxon else ""
    if g in AFIDI:
        return "danno:afidi"
    if g in ALEURODIDI:
        return "danno:aleurodidi"
    if g in COTONELLO:
        return "danno:cotonello"
    if g in ("coccus", "saissetia", "ceroplastes", "aonidiella", "chrysomphalus", "lepidosaphes", "parlatoria",
             "aspidiotus", "pulvinaria", "protopulvinaria", "coccoidea", "coccidae", "diaspididae"):
        return "danno:cocciniglie"
    return ""


def filtrate() -> list[dict]:
    return [p for p in json.load(open(CAND, encoding="utf-8")) if p.get("agrumi", 0) >= SOGLIA_AGRUMI]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("decisioni")
    ap.add_argument("--fino", type=int, default=None, help="solo le prime N foto filtrate (fogli già guardati)")
    a = ap.parse_args()
    readers = json.load(open(ROOT / "app" / "data" / "readers.json", encoding="utf-8"))
    insetti = {c["label"] for c in readers["pest"]["classes"]}
    ordine = filtrate()
    if a.fino is not None:
        ordine = ordine[:a.fino]
    scarta, gruppo = decisioni(open(a.decisioni).read())
    out, hashes = [], []
    for i, x in enumerate(ordine):
        if i in scarta:
            continue
        disease = gruppo.get(i) or gruppo_da_specie(x["taxon"])
        if not disease:
            continue  # agrume senza specie dell'insetto e senza gruppo dato a vista
        h = dhash(DATA / x["path"])
        if hashes and (np.stack(hashes) != h).sum(1).min() <= 6:
            continue  # stessa foto caricata più volte
        hashes.append(h)
        specie = SINONIMI.get(x["taxon"].lower(), x["taxon"].lower())
        pest = IP102.get(specie) or "inat:" + specie.replace(" ", "_")
        if gruppo.get(i) and gruppo.get(i) != gruppo_da_specie(x["taxon"]):
            pest = ""  # il gruppo visto non è quello della specie indicata: l'insetto non è sicuro
        coltura = ""
        out.append({"path": x["path"], "photo_id": x["photo_id"], "osservazione": x["osservazione"], "user": x["user"],
                    "license": x["license"], "attribution": x["attribution"], "url": x["url"], "taxon": x["taxon"],
                    "disease": disease, "pest": pest if pest in insetti else "", "pianta": coltura})
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(ordine), "filtrate,", len(out), "tenute ->", OUT)
    print(Counter(o["disease"] for o in out), Counter(bool(o["pest"]) for o in out), Counter(o["pianta"] for o in out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
