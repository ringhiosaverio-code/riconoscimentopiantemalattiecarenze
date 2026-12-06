"""Giro AC: righe nuove per le avversità e le colture del Sud senza classe nel modello (docs/classi_mancanti.md).

- insetti e acari nuovi da iNaturalist (configs/quiz_calabria.yaml, blocco del giro AC): solo le classi che il
  manifest di partenza non ha;
- malattie nuove (Cytospora, Pectobacterium, Ralstonia): solo le foto scelte a vista (configs/verificate_AC.json).
  Le foto di Bugwood si dividono per autore e serie di scatti (numero della foto / 10), non solo per autore:
  pochi autori hanno quasi tutte le foto e la divisione per autore lascerebbe la classe senza foto di prova;
- colture nuove (finocchio, melone, cocomero, fagiolo, fava, pisello, cicoria, rucola, asparago) da iNaturalist.
Le righe già presenti non cambiano. Uso: python scripts/giri/righe_AC.py MANIFEST
"""
import csv
import json
import sys
import zlib
from dataclasses import asdict
from pathlib import Path

from plantcare.data import importers as im

ROOT = Path(__file__).resolve().parents[2]
COLTURE_AC = ["foeniculum_vulgare", "cucumis_melo", "citrullus_lanatus", "phaseolus_vulgaris", "vicia_faba",
              "pisum_sativum", "cichorium_spp", "eruca_vesicaria", "asparagus_officinalis"]


def split_serie(autore, path):
    n = int("".join(ch for ch in Path(path).stem if ch.isdigit()) or 0) // 10
    h = zlib.crc32(f"42:{autore}:{n}".encode()) % 100
    return "test" if h < 15 else ("val" if h < 25 else "train")


def main(manifest):
    rows = list(csv.DictReader(open(manifest, encoding="utf-8")))
    pest_noti = {r["pest"] for r in rows if r["pest"]}
    ver = json.load(open(ROOT / "configs" / "verificate_AC.json", encoding="utf-8"))
    scelte = {p: c for c, ps in ver.items() if c != "nota" for p in ps}
    autore = {p["path"]: p.get("autore") or "" for e in json.load(open(ROOT / "data/external/bugwood/manifest.json")).values()
              for p in e.get("foto", [])}

    insetti = [r for r in im.import_inat_calabria() if r.pest and r.pest not in pest_noti]
    malattie = [r for r in im.import_inat_calabria() + im.import_bugwood()
                if r.disease and scelte.get(r.path) == r.disease]
    for r in malattie:
        if r.source == "bugwood":
            r.split = split_serie(autore.get(r.path, ""), r.path)
    colture = [r for r in im.import_inat_colture() if r.plant in COLTURE_AC]
    print("insetti", len(insetti), sorted({r.pest for r in insetti}))
    print("malattie", len(malattie), {c: sum(r.disease == c for r in malattie) for c in sorted({r.disease for r in malattie})})
    print("colture", len(colture), {c: sum(r.plant == c for r in colture) for c in COLTURE_AC})
    n = im.aggiungi_righe(insetti + malattie + colture, Path(manifest))
    print("righe aggiunte", n)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
