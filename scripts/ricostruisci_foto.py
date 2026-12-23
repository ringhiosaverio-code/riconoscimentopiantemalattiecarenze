"""Ricostruisce le foto di campo e il loro manifest su una macchina nuova, usando solo gli elenchi che stanno in git.

Le foto non stanno nel repository (licenze e peso): quando la macchina cambia, spariscono. Gli elenchi però ci sono, e
con questi le foto si riscaricano dalle fonti pubbliche, senza chiavi:
- data/elenchi/foto_scaricabili_{W,T}.csv.gz: iNaturalist e Observation.org, con indirizzo, etichette e divisione;
- configs/verificate*.json e configs/verificate/*.json: foto di iNaturalist scelte a vista nei giri successivi;
- configs/banco_agrumi.json, configs/banco_colture.json e configs/banco_casi.json: banchi di prova, solo per misurare.

Riprendibile: le foto già presenti non si riscaricano. Alla fine scrive:
- data/processed/manifest_campo.csv: foto di campo con etichette, divisione fra addestramento, validazione e prova;
- data/processed/manifest_banco_*.csv: i banchi, separati (non entrano mai nell'addestramento);
- data/processed/foto_mancanti.json: le foto che la fonte non dà più.

Non riscarica i dataset pubblici (PlantDoc, PlantWild, AgML...): per quelli configs/external_datasets.yaml.

Uso: PYTHONPATH=src python scripts/ricostruisci_foto.py [--fili 16] [--solo-manifest]
"""
import argparse
import csv
import gzip
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
import zlib
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from plantcare.data import importers as im  # noqa: E402
from plantcare.data.pipeline import MANIFEST_COLUMNS, ManifestRow  # noqa: E402

DATA = ROOT / "data"
CONF = ROOT / "configs"
OUT = DATA / "processed"
UA = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}  # generico: nessun nome di progetto o persona
S3 = "https://inaturalist-open-data.s3.amazonaws.com/photos/{}/medium.{}"
FILI_HOST = {"observation.org": 4}  # sito piccolo: poche richieste insieme


def elenco_w():
    """Righe degli elenchi W e T: vale la W (etichette corrette a vista); della T solo le foto che la W non ha.
    Più la raccolta larga da iNaturalist (BH, scripts/raccolta_inat.py)."""
    righe = {}
    for nome in ("T", "W", "BH"):
        f = DATA / f"elenchi/foto_scaricabili_{nome}.csv.gz"
        if f.exists():
            with gzip.open(f, "rt", encoding="utf-8") as fh:
                righe.update({r["path"]: r for r in csv.DictReader(fh)})
    return list(righe.values())


def id_inat(voce):
    """Numero della foto di iNaturalist, dal campo photo_id o dal nome del file (inat123.jpg, 123.jpg)."""
    if voce.get("photo_id"):
        return str(voce["photo_id"])
    testo = " ".join(str(voce.get(k, "")) for k in ("documento", "url", "fonte", "attribuzione", "licenza")).lower()
    nome = Path(voce["path"]).stem.removeprefix("inat")
    return nome if nome.isdigit() and "inat" in testo else ""


def indirizzi(voce):
    """Indirizzi da provare, in ordine. L'estensione nel nome del file a volte non è quella della fonte."""
    out = [voce["url"]] if "/photos/" in str(voce.get("url", "")) else []
    pid = id_inat(voce)
    if pid:
        ext = Path(voce["path"]).suffix.lstrip(".") or "jpg"
        out += [S3.format(pid, e) for e in dict.fromkeys([ext, "jpg", "jpeg", "png", "JPG"])]
    return list(dict.fromkeys(out))


def voci():
    """Tutte le foto da riprendere: {percorso: [indirizzi]}."""
    out = {r["path"]: [r["url"]] for r in elenco_w()}
    for f in [CONF / "banco_agrumi.json", CONF / "banco_colture.json", CONF / "banco_casi.json", *sorted(CONF.glob("verificate_*.json")),
              *sorted((CONF / "verificate").glob("*.json"))]:
        dati = json.load(open(f, encoding="utf-8"))
        for v in dati if isinstance(dati, list) else []:
            if isinstance(v, dict) and v.get("path") and indirizzi(v):
                out.setdefault(v["path"], indirizzi(v))
    return out


def scarica(path, urls):
    dest = DATA / path
    if dest.exists() and dest.stat().st_size > 1000:
        return path, "c'era"
    dest.parent.mkdir(parents=True, exist_ok=True)
    esito = "nessun indirizzo"
    for u in urls:
        for k in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r:
                    b = r.read()
                if len(b) < 1000:
                    esito = "file troppo piccolo"
                    break
                tmp = dest.with_suffix(dest.suffix + ".part")
                tmp.write_bytes(b)
                tmp.replace(dest)
                return path, "ok"
            except urllib.error.HTTPError as e:
                esito = f"HTTP {e.code}"
                if e.code in (403, 404, 410):  # non c'è più: inutile insistere, si prova l'indirizzo dopo
                    break
                time.sleep(3 * (k + 1))
            except Exception as e:  # noqa: BLE001 - rete: si riprova
                esito = type(e).__name__
                time.sleep(2 * (k + 1))
    return path, esito


def scarica_tutte(fili):
    per_host = defaultdict(list)
    for p, urls in voci().items():
        per_host[urls[0].split("/")[2]].append((p, urls))
    print({h: len(v) for h, v in per_host.items()}, flush=True)
    conta, mancanti, t0, k = Counter(), {}, time.time(), 0
    pool = {h: ThreadPoolExecutor(FILI_HOST.get(h, fili)) for h in per_host}  # un gruppo di richieste per sito
    lavori = [pool[h].submit(scarica, p, u) for h, v in per_host.items() for p, u in v]
    for lav in lavori:
        p, esito = lav.result()
        k += 1
        conta[esito] += 1
        if esito not in ("ok", "c'era"):
            mancanti[p] = esito
        if k % 2000 == 0:
            print(f"  {k}/{len(lavori)} {dict(conta)} ({(time.time() - t0) / 60:.1f} min)", flush=True)
    for x in pool.values():
        x.shutdown()
    json.dump(mancanti, open(OUT / "foto_mancanti.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("SCARICATE", dict(conta), f"{(time.time() - t0) / 60:.1f} min", flush=True)


def righe_danni():
    """Mine delle minatrici (configs/verificate_mine.json), con la stessa divisione di importers.import_danni."""
    out = []
    for f in json.load(open(CONF / "verificate_mine.json", encoding="utf-8")):
        if (DATA / f["path"]).exists():
            h = zlib.crc32(f"42:danni:{f.get('gruppo') or f['path']}".encode()) % 100
            out.append(ManifestRow(path=f["path"], source="danni", split="test" if h < 10 else ("val" if h < 20 else "train"),
                                   plant=f.get("pianta", ""), disease=f["classe"], organ=""))
    return out


def righe_inat_regione(fonte):
    """Piante del Sud e del Mediterraneo verificate a vista (stessa divisione di scripts/import_inat_sud.py)."""
    out, viste = [], set()
    for f in sorted((CONF / "verificate").glob(f"{fonte}_*.json")):
        for x in json.load(open(f, encoding="utf-8")):
            if x["path"] in viste or not (DATA / x["path"]).exists():
                continue
            viste.add(x["path"])
            pest = x["testa"] == "pest"
            split = "test" if zlib.crc32(f"42:{x['documento']}".encode()) % 100 < 25 else "train"
            out.append(ManifestRow(path=x["path"], source=fonte, split=split, plant=x.get("coltura") or "",
                                   disease="" if pest else x["classe"], pest=x["classe"] if pest else "", organ=""))
    return out


def scrivi_manifest():
    OUT.mkdir(parents=True, exist_ok=True)
    nuove = (righe_inat_regione("inat_sud") + righe_inat_regione("inat_med") + righe_danni() + im.import_fumaggine()
             + im.import_agrumi_campo() + im.import_afidi_agrumi() + im.import_danni_inat()
             + im.import_fumaggine_altre())
    viste = {r.path for r in nuove}  # l'elenco fatto dopo ha l'etichetta più recente
    righe = [{k: r.get(k, "") for k in MANIFEST_COLUMNS} for r in elenco_w()
             if r["path"] not in viste and (DATA / r["path"]).exists() and not r["disease"].startswith("nuova:")]
    righe += [{k: asdict(r).get(k, "") for k in MANIFEST_COLUMNS} for r in nuove]
    im.rietichetta_danni_inat(righe)
    path = OUT / "manifest_campo.csv"
    im._scrivi_manifest(path, righe)
    im.aggiorna_colonie(path)
    im.applica_sinonimi(path)
    print("corrette, tolte:", im.applica_correzioni(path), flush=True)
    righe = list(csv.DictReader(open(path, encoding="utf-8")))
    print("MANIFEST", len(righe), dict(Counter(r["split"] for r in righe)),
          {h: sum(bool(r[h]) for r in righe) for h in ("plant", "disease", "pest")}, flush=True)
    for banco in ("banco_agrumi", "banco_colture"):
        subprocess.run([sys.executable, str(ROOT / "scripts/giri/manifest_banco.py"), banco], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fili", type=int, default=16)
    ap.add_argument("--solo-manifest", action="store_true")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    if not a.solo_manifest:
        scarica_tutte(a.fili)
    scrivi_manifest()
    print("FINE", flush=True)


if __name__ == "__main__":
    main()
