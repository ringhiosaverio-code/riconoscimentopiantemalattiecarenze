"""Ricostruisce le foto dei dataset pubblici su una macchina nuova e ne scrive il manifest, con le etichette corrette.

Completa scripts/ricostruisci_foto.py (iNaturalist e Observation.org): qui PlantDoc, PlantWild, AgML e gli altri di
configs/external_datasets.yaml, scaricati senza chiavi con `python -m plantcare.data.download NOME`. Gli importatori
sono quelli di sempre (stessi percorsi, stessa divisione); un processo per dataset, per usare tutti i processori.
Alla fine le etichette si allineano al manifest di riferimento in git (data/elenchi/manifest_v2_S.csv.gz) e si
applicano sinonimi e correzioni fatte a vista. Il conto delle differenze con il riferimento si stampa: se non è zero
o quasi, l'importazione non è uguale a quella dei giri pubblicati.

Uso: PYTHONPATH=src python scripts/ricostruisci_pubblici.py plantdoc plantwild plantseg [...] [--processi 3]
     (rieseguibile: le foto già salvate non si rifanno; i dataset già nel manifest si aggiornano)
"""
import argparse
import csv
import gzip
import sys
import time
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from plantcare.data import importers as im  # noqa: E402
from plantcare.data.download import load_registry  # noqa: E402
from plantcare.data.pipeline import MANIFEST_COLUMNS  # noqa: E402

OUT = ROOT / "data/processed"
MANIFEST = OUT / "manifest_pubblici.csv"
DOPO = {"plantseg"}  # esclude le copie di PlantWild: va dopo


def importa(nome):
    t = time.time()
    voce = next(e for e in load_registry() if e["name"] == nome)
    speciali = {"plantdoc": im.import_plantdoc, "plantwild": im.import_plantwild, "plantseg": im.import_plantseg,
                "ip102": im.import_ip102, "inatag_crops": im.import_inatag}
    if nome in speciali:
        r = speciali[nome]()
    elif nome == "agml_potatoblight":
        r = im.import_potatoblight(voce["crop"])
    else:
        r = im.import_agml(nome, voce["repo"], voce["crop"])
    print(f"  {nome}: {len(r)} foto ({(time.time() - t) / 60:.1f} min)", flush=True)
    return nome, [{k: asdict(x).get(k, "") for k in MANIFEST_COLUMNS} for x in r]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("nomi", nargs="+")
    ap.add_argument("--processi", type=int, default=3)
    a = ap.parse_args()
    righe = list(csv.DictReader(open(MANIFEST, encoding="utf-8"))) if MANIFEST.exists() else []
    nuove = []
    for giro in ([n for n in a.nomi if n not in DOPO], [n for n in a.nomi if n in DOPO]):
        if giro:
            with ProcessPoolExecutor(a.processi) as p:
                nuove += [r for _, v in p.map(importa, giro) for r in v]
    fatte = {r["source"] for r in nuove}
    righe = [r for r in righe if r["source"] not in fatte] + nuove
    with gzip.open(ROOT / "data/elenchi/manifest_v2_S.csv.gz", "rt", encoding="utf-8") as fh:
        rif = {r["path"]: r for r in csv.DictReader(fh)}
    conta = Counter()
    for r in righe:
        s = rif.get(r["path"])
        if s is None:
            conta["non nel riferimento"] += 1
            continue
        conta["uguali"] += all(r[k] == s[k] for k in ("split", "plant", "disease", "pest"))
        conta["divisione diversa"] += r["split"] != s["split"]
        conta["etichetta diversa"] += any(r[k] != s[k] for k in ("plant", "disease", "pest"))
        r.update({k: s[k] for k in ("split", "plant", "disease", "pest", "deficiency", "organ")})
    presenti = {r["path"] for r in righe}
    conta["mancano"] = sum(p not in presenti for p, r in rif.items() if r["source"] in fatte)
    print("confronto con il riferimento:", dict(conta), flush=True)
    im._scrivi_manifest(MANIFEST, righe)
    print("sinonimi:", im.applica_sinonimi(MANIFEST), "corrette, tolte:", im.applica_correzioni(MANIFEST))
    fine = list(csv.DictReader(open(MANIFEST, encoding="utf-8")))
    print("MANIFEST", len(fine), dict(Counter((r["source"], r["split"]) for r in fine)), flush=True)
    print("FINE", flush=True)


if __name__ == "__main__":
    main()
