"""Riscarica le foto di campo dalle fonti originali (iNaturalist, Observation.org) su un'altra macchina.

Legge data/elenchi/foto_scaricabili_T.csv.gz (percorso, indirizzo, etichette del giro T) e salva ogni foto in
DATA/<percorso>, con la stessa struttura della macchina di addestramento. Riprendibile: salta le foto già
presenti. Serve per addestrare sul computer dell'utente (Mac) senza copiare i dati dalla macchina nel cloud.

Uso: python scarica_kit.py ELENCO.csv.gz DATA_DIR [--fili 8]
"""
import argparse
import csv
import gzip
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HEAD = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}  # generico: nessun nome di progetto


def scarica(riga, data: Path):
    dest = data / riga["path"]
    if dest.exists() and dest.stat().st_size > 1000:
        return "c'era"
    dest.parent.mkdir(parents=True, exist_ok=True)
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(riga["url"], headers=HEAD), timeout=60) as r:
                b = r.read()
            if len(b) < 1000:
                raise ValueError("file troppo piccolo")
            tmp = dest.with_suffix(dest.suffix + ".part")
            tmp.write_bytes(b)
            tmp.replace(dest)
            return "ok"
        except Exception:
            time.sleep(3 * (k + 1))
    return "errore"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("elenco")
    ap.add_argument("data")
    ap.add_argument("--fili", type=int, default=8)
    a = ap.parse_args()
    righe = list(csv.DictReader(gzip.open(a.elenco, "rt", encoding="utf-8")))
    data = Path(a.data)
    print(len(righe), "foto nell'elenco", flush=True)
    conta = {"ok": 0, "c'era": 0, "errore": 0}
    t0 = time.time()
    with ThreadPoolExecutor(a.fili) as pool:
        for k, esito in enumerate(pool.map(lambda r: scarica(r, data), righe), 1):
            conta[esito] += 1
            if k % 1000 == 0:
                print(f"  {k}/{len(righe)} {conta} ({(time.time() - t0) / 60:.0f} min)", flush=True)
    print("FINE", conta, flush=True)


if __name__ == "__main__":
    sys.exit(main())
