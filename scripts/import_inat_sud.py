"""Importa le foto di colture del Sud (iNaturalist, scripts/cerca_inat_sud.py) confermate a vista.

configs/verificate/inat_sud_sane.json: piante sane che il modello V scambiava per malate (fiori di drupacee per
monilia, piante intere di fico per mosaico, fioriture di pero per colpo di fuoco, agrumi con frutti per HLB, olivi
interi per Xylella). Insegnano al lettore delle malattie a non dare falsi allarmi. Split per osservazione: un quarto
nel test (fonte "inat_sud"), che misura quante piante sane vengono scambiate per malate.

Uso: PYTHONPATH=src python scripts/import_inat_sud.py
"""
import json
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from plantcare.data.importers import DATA, ManifestRow, append_source  # noqa: E402


def main():
    rows = []
    for f in sorted((ROOT / "configs" / "verificate").glob("inat_sud_*.json")):
        for x in json.load(open(f, encoding="utf-8")):
            if not (DATA / x["path"]).exists():
                continue
            split = "test" if zlib.crc32(f"42:{x['documento']}".encode()) % 100 < 25 else "train"
            pest = x["testa"] == "pest"
            rows.append(ManifestRow(path=x["path"], source="inat_sud", split=split, plant=x.get("coltura") or "",
                                    disease="" if pest else x["classe"], pest=x["classe"] if pest else "",
                                    deficiency="", organ=""))
    print(append_source("inat_sud", rows), "foto;", sum(r.split == "test" for r in rows), "di prova")


if __name__ == "__main__":
    main()
