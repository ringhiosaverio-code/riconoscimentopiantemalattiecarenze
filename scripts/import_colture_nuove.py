"""Foto aperte di ortaggi, legumi e altre colture nuove per il lettore della coltura (giro BI).

Il lettore della coltura (56 classi) non conosceva cavolfiore, spinaci, carote, cece, lenticchia... Le colture da aggiungere
stanno in configs/colture_nuove.json. Per ognuna si scaricano da iNaturalist, senza chiavi, foto di osservazioni con
licenza CC0, CC BY o CC BY-NC (fino a 3 foto per osservazione, al massimo 6 osservazioni per autore), prima "research
grade", poi coltivate con almeno un'identificazione concorde (come scripts/import_inat_colture.py). Se i taxa principali
danno poche foto si usano quelli di ripiego (per esempio la specie intera al posto della sottospecie coltivata).

Le foto vanno in data/external/images/colture_nuove/<classe>/<id>.jpg (con --cartella si scrivono altrove, per esempio
nella memoria condivisa /dev/shm, e qui si crea un collegamento: il disco è quasi pieno). L'elenco, riscaricabile da
chiunque, va in data/elenchi/foto_colture_nuove.csv.gz. La divisione fra addestramento, validazione e prova è per autore
(la stessa di scripts/raccolta_inat.py), così le foto di uno stesso autore non finiscono mai da due parti.

Uso: python scripts/import_colture_nuove.py [--per-coltura 300] [--solo cavolfiore,...] [--cartella /dev/shm/colture_nuove]
     python scripts/import_colture_nuove.py --riscarica     (riscarica le foto dall'elenco in git)
"""
import argparse
import csv
import gzip
import json
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import time  # noqa: E402
import urllib.error  # noqa: E402

import import_inat_colture as _ic  # noqa: E402
import import_inat_quiz as _iq  # noqa: E402


def get(url, params=None, pause=1.5, tentativi=6):
    """Come import_inat_quiz.get, ma se iNaturalist risponde "troppe richieste" (429) aspetta e riprova."""
    for k in range(tentativi):
        try:
            return _GET(url, params, pause=pause)
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == tentativi - 1:
                raise
            time.sleep(30 * (k + 1))


_GET = _iq.get
_iq.get = get
_ic.get = get
osservazioni, taxon_info = _ic.osservazioni, _iq.taxon_info

CONF = ROOT / "configs" / "colture_nuove.json"
IMG = ROOT / "data" / "external" / "images" / "colture_nuove"
ELENCO = ROOT / "data" / "elenchi" / "foto_colture_nuove.csv.gz"
CAMPI = ["classe", "photo_id", "osservazione", "autore", "licenza", "attribuzione", "url", "divisione"]


def divisione(user, seed=42):
    h = zlib.crc32(f"{seed}:{user}".encode()) % 100
    return "test" if h < 10 else ("val" if h < 20 else "train")


def colture():
    """Colture nuove e, dopo, le colture già nell'app senza foto su questa macchina (esempi in negativo)."""
    d = json.load(open(CONF, encoding="utf-8"))
    return d["colture"] + d.get("negativi", [])


def gia_note(label):
    """Foto già usate per una coltura che il modello conosce (cartella inat_colture e manifest di campo): non si riprendono,
    così le foto nuove di una coltura vecchia (es. il pistacchio) sono davvero mai viste dal modello."""
    ids = set()
    d = ROOT / "data" / "external" / "images" / "inat_colture" / label
    if d.is_dir():
        ids.update(f.stem for f in d.iterdir())
    righe = Path("/home/user/feat/righe.csv")
    if righe.exists():
        with open(righe, encoding="utf-8") as fh:
            ids.update(Path(r["path"]).stem for r in csv.DictReader(fh) if r["plant"] == label)
    return ids


def raccogli(c, n, escludi=()):
    """Foto candidate di una coltura: taxa principali, e quelli di ripiego se ne danno meno della metà."""
    visti, out, trovati = set(escludi), [], []
    for k, gruppo in enumerate((c["taxa"], c.get("ripiego", []))):
        if k == 1 and len(out) >= n // 2:
            break
        for nome in gruppo:
            info = taxon_info(nome)
            if not info:
                print(f"   taxon non trovato: {nome}", flush=True)
                continue
            trovati.append(f"{info['name']} ({info['id']})")
            for p in osservazioni(info["id"], max(1, n // len(gruppo)) if k == 0 else n):
                if p["photo_id"] not in visti:
                    visti.add(p["photo_id"])
                    out.append(p)
    return out, trovati


def scarica(righe, cartella, fili=4):
    def uno(r):
        f = cartella / r["classe"] / f"{r['photo_id']}.jpg"
        if not f.exists():
            try:
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(get(r["url"], pause=0.1))
            except Exception:
                return None
        return r
    with ThreadPoolExecutor(fili) as pool:
        return [r for r in pool.map(uno, righe) if r]


def leggi_elenco():
    if not ELENCO.exists():
        return []
    with gzip.open(ELENCO, "rt", encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def scrivi_elenco(righe):
    ELENCO.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(ELENCO, "wt", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, CAMPI)
        w.writeheader()
        w.writerows(sorted(righe, key=lambda r: (r["classe"], int(r["photo_id"]))))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--per-coltura", type=int, default=300)
    ap.add_argument("--solo", default="", help="etichette separate da virgola")
    ap.add_argument("--cartella", default="", help="dove scrivere le foto (collegamento da data/external/images/colture_nuove)")
    ap.add_argument("--riscarica", action="store_true", help="riscarica le foto dell'elenco in git")
    args = ap.parse_args()
    if args.cartella:
        dest = Path(args.cartella)
        dest.mkdir(parents=True, exist_ok=True)
        if not IMG.exists() and not IMG.is_symlink():
            IMG.parent.mkdir(parents=True, exist_ok=True)
            IMG.symlink_to(dest)
    IMG.mkdir(parents=True, exist_ok=True)
    esistenti = leggi_elenco()
    if args.riscarica:
        ok = scarica(esistenti, IMG)
        print("foto riscaricate o presenti:", len(ok), "su", len(esistenti))
        return
    solo = {x for x in args.solo.split(",") if x}
    per_classe = {}
    for r in esistenti:
        per_classe.setdefault(r["classe"], []).append(r)
    for c in colture():
        if solo and c["label"] not in solo:
            continue
        if len(per_classe.get(c["label"], [])) >= 0.8 * args.per_coltura:
            continue
        print(f"{c['label']:30s} {c['nome']}", flush=True)
        try:
            cand, trovati = raccogli(c, args.per_coltura, gia_note(c["label"]))
        except Exception as ex:
            print("   errore:", ex, flush=True)
            continue
        righe = [{"classe": c["label"], "photo_id": str(p["photo_id"]), "osservazione": str(p["osservazione"]), "autore": p["user"],
                  "licenza": p["license"], "attribuzione": p["attribution"], "url": p["url"], "divisione": divisione(p["user"])}
                 for p in cand[:args.per_coltura]]
        righe = scarica(righe, IMG)
        per_classe[c["label"]] = righe
        scrivi_elenco([r for l in per_classe.values() for r in l])
        div = {k: sum(1 for r in righe if r["divisione"] == k) for k in ("train", "val", "test")}
        print(f"   {len(righe)} foto ({', '.join(trovati)}); divisione {div}", flush=True)
    print("FATTO", sum(len(v) for v in per_classe.values()), "foto in", len(per_classe), "classi")


if __name__ == "__main__":
    main()
