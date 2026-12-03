"""Importa le foto di colture del Sud (iNaturalist, scripts/cerca_inat_sud.py) confermate a vista.

configs/verificate/inat_sud_sane.json: piante sane che il modello V scambiava per malate (fiori di drupacee per
monilia, piante intere di fico per mosaico, fioriture di pero per colpo di fuoco, agrumi con frutti per HLB, olivi
interi per Xylella). Insegnano al lettore delle malattie a non dare falsi allarmi. Split per osservazione: un quarto
nel test (fonte "inat_sud"), che misura quante piante sane vengono scambiate per malate.

Le altre foto classificate (data/external/inat_sud/tutte*.json) con osservazione "research grade" (coltura confermata
dalla comunità di iNaturalist) entrano solo per il lettore della coltura, senza etichetta di malattia: fiori, frutti,
piante intere e tronchi delle colture del Sud.

Le foto del resto del Mediterraneo (scripts/cerca_inat_sud.py --fonte inat_med) entrano allo stesso modo con la
fonte "inat_med" (configs/verificate/inat_med_*.json, data/external/inat_med/tutte*.json).

Uso: PYTHONPATH=src python scripts/import_inat_sud.py
"""
import json
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from plantcare.data.importers import DATA, ManifestRow, append_source  # noqa: E402


def importa(fonte):
    rows, viste = [], set()
    for f in sorted((ROOT / "configs" / "verificate").glob(f"{fonte}_*.json")):
        for x in json.load(open(f, encoding="utf-8")):
            if not (DATA / x["path"]).exists():
                continue
            split = "test" if zlib.crc32(f"42:{x['documento']}".encode()) % 100 < 25 else "train"
            viste.add(x["path"])
            pest = x["testa"] == "pest"
            rows.append(ManifestRow(path=x["path"], source=fonte, split=split, plant=x.get("coltura") or "",
                                    disease="" if pest else x["classe"], pest=x["classe"] if pest else "",
                                    deficiency="", organ=""))
    n_verificate = len(rows)
    for f in sorted((DATA / "external" / fonte).glob("tutte*.json")):
        for x in json.load(open(f, encoding="utf-8")):
            if x["path"] in viste or x.get("qualita") != "research" or not (DATA / x["path"]).exists():
                continue
            viste.add(x["path"])
            doc = f"https://www.inaturalist.org/observations/{x['osservazione']}"
            split = "test" if zlib.crc32(f"42:{doc}".encode()) % 100 < 25 else "train"
            rows.append(ManifestRow(path=x["path"], source=fonte, split=split, plant=x["coltura"], disease="",
                                    pest="", deficiency="", organ=""))
    if not rows:
        return
    print(fonte, append_source(fonte, rows), "foto:", n_verificate, "verificate a vista,", len(rows) - n_verificate,
          "solo coltura;", sum(r.split == "test" for r in rows), "di prova")


def main():
    for fonte in ("inat_sud", "inat_med"):
        importa(fonte)


if __name__ == "__main__":
    main()
