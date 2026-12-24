"""Riporta sulla macchina un campione di foto per le classi che qui non ne hanno, senza scaricare i dataset interi (giro BH).

Aggiornando i lettori con foto nuove, le classi senza foto possono peggiorare senza che nessuna misura lo dica (§65). Le foto
di quasi tutte sono pubbliche, ma i dataset interi non entrano nel disco: qui si leggono da Hugging Face solo i gruppi di righe
che servono (AgML) o le singole foto (PlantVillage, DiaMOS, Bugwood, Mendeley Data, iNaturalist). Percorsi, divisione ed
etichette sono quelli del manifest di riferimento (data/elenchi/manifest_v2_S.csv.gz): una foto che era di prova resta di prova.

Uso: PYTHONPATH=src python scripts/ricostruisci_campione.py CLASSI.txt --out RIGHE.csv [--train 60 --val 15 --test 25]
     (CLASSI.txt: un'etichetta per riga, come in app/data/readers.json; rieseguibile)
"""
import argparse
import csv
import fnmatch
import gzip
import io
import random
import sys
import time
import urllib.request
import zipfile
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "scripts")]
from plantcare.data import importers as im  # noqa: E402
from plantcare.data.download import load_registry  # noqa: E402

DATA = ROOT / "data"
PV = "datasets/mohanty/PlantVillage/data.zip"  # si leggono solo le foto che servono, senza scaricarlo


def indice(percorso):
    """external/images/agml_x/train/000123.jpg -> 123 (posto della foto nel dataset)."""
    return int(Path(percorso).stem)


def scegli(righe, gruppo_di, quote, seme=0):
    """Foto da prendere per una classe: pochi gruppi di righe a caso, finché le quote per divisione sono piene."""
    per_gruppo = defaultdict(list)
    for r in righe:
        per_gruppo[gruppo_di(indice(r["path"]))].append(r)
    g = random.Random(seme)
    ordine = sorted(per_gruppo)
    g.shuffle(ordine)
    disponibili = Counter(r["split"] for r in righe)
    mete = {k: min(v, disponibili[k]) for k, v in quote.items()}
    prese, conta = [], Counter()
    for k in ordine:
        if all(conta[s] >= m for s, m in mete.items()):
            break
        v = per_gruppo[k][:]
        g.shuffle(v)
        for r in v:
            if conta[r["split"]] < mete.get(r["split"], 0):
                prese.append(r)
                conta[r["split"]] += 1
    return prese


def mappa_gruppi(fs, repo, modelli):
    """Tutti i gruppi di righe dei file scelti: [(file, gruppo, prima riga, righe)]."""
    import pyarrow.parquet as pq
    file = sorted(f for f in fs.find(f"datasets/{repo}") if f.endswith(".parquet")
                  and any(fnmatch.fnmatch(f.split(repo + "/", 1)[1], m) for m in modelli))
    out, i = [], 0
    for f in file:
        with fs.open(f, block_size=1 << 20) as fh:
            md = pq.ParquetFile(fh).metadata
            for g in range(md.num_row_groups):
                n = md.row_group(g).num_rows
                out.append((f, g, i, n))
                i += n
    return out


def leggi_gruppo(fs, voce, righe):
    import pyarrow.parquet as pq
    f, g, primo, _ = voce
    if all((DATA / r["path"]).exists() for r in righe):
        return len(righe)
    with fs.open(f, block_size=8 << 20) as fh:
        im_ = pq.ParquetFile(fh).read_row_group(g, columns=["image"]).column("image")
        return sum(im._save(im_[indice(r["path"]) - primo].as_py()["bytes"], DATA / r["path"]) for r in righe)


def da_agml(nome, righe, quote, thread):
    from bisect import bisect_right
    from huggingface_hub import HfFileSystem
    voce, fs = next(e for e in load_registry() if e["name"] == nome), HfFileSystem()
    gruppi = mappa_gruppi(fs, voce["repo"], voce["files"])
    primi = [g[2] for g in gruppi]
    dove = lambda i: bisect_right(primi, i) - 1  # noqa: E731
    per_classe = defaultdict(list)
    for r in righe:
        per_classe[r["disease"]].append(r)
    prese = [r for c in sorted(per_classe) for r in scegli(per_classe[c], dove, quote)]
    lavoro = defaultdict(list)
    for r in prese:
        lavoro[dove(indice(r["path"]))].append(r)
    with ThreadPoolExecutor(thread) as p:
        n = sum(p.map(lambda kv: leggi_gruppo(fs, gruppi[kv[0]], kv[1]), lavoro.items()))
    print(f"  {nome}: {n} foto su {len(prese)}, da {len(lavoro)} gruppi di righe su {len(gruppi)}", flush=True)
    return [r for r in prese if (DATA / r["path"]).exists()]


def da_plantvillage(righe, quote, thread):
    prese = per_quote(righe, quote)

    def parte(v):
        from huggingface_hub import HfFileSystem
        with HfFileSystem().open(PV, block_size=1 << 20) as fh, zipfile.ZipFile(fh) as z:
            for r in v:
                dest = DATA / r["path"]
                if not dest.exists():
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(z.read(r["path"].split("plantvillage/", 1)[1]))
    with ThreadPoolExecutor(thread) as p:
        list(p.map(parte, [prese[i::thread] for i in range(thread)]))
    ok = [r for r in prese if (DATA / r["path"]).exists()]
    print(f"  plantvillage: {len(ok)} foto su {len(prese)}", flush=True)
    return ok


def per_quote(righe, quote):
    g, per, prese = random.Random(0), defaultdict(list), []
    for r in righe:
        per[r["disease"], r["split"]].append(r)
    for (_, s), v in sorted(per.items()):
        prese += g.sample(v, min(quote[s], len(v)))
    return sorted(prese, key=lambda r: r["path"])


def prendi(u, tentativi=3):
    for k in range(tentativi):
        try:
            q = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"})
            return urllib.request.urlopen(q, timeout=40).read()
        except Exception:  # noqa: BLE001
            time.sleep(1 + 2 * k)
    return b""


def indirizzi(righe):
    """Indirizzo di ogni foto ricavato dal percorso: Bugwood (numero), iNaturalist (numero), Mendeley Data (codice del file)."""
    import json
    from import_aperti import MENDELEY, MENDELEY_SETS
    codici = {}
    for nome in sorted({r["path"].split("/")[3] for r in righe if r["source"] == "aperti"} & set(MENDELEY_SETS)):
        for f in json.loads(prendi(f"{MENDELEY}/{MENDELEY_SETS[nome][0]}"))["files"]:
            codici[f"{nome}/{f['id']}"] = f["content_details"]["download_url"]
    out = {}
    for r in righe:
        p = Path(r["path"])
        if r["source"] in ("bugwood", "danni") and p.stem.removeprefix("bw").isdigit():
            out[r["path"]] = f"https://bugwoodcloud.org/images/768x512/{p.stem.removeprefix('bw')}.jpg"
        elif r["source"] == "inat_calabria" and p.stem.isdigit():
            out[r["path"]] = f"https://inaturalist-open-data.s3.amazonaws.com/photos/{p.stem}/medium.jpg"
        elif r["source"] == "aperti" and f"{p.parent.name}/{p.stem}" in codici:
            out[r["path"]] = codici[f"{p.parent.name}/{p.stem}"]
    return out


def da_indirizzi(nome, righe, quote, thread):
    from import_aperti import MINIMO, save
    dove = indirizzi(righe)
    prese = per_quote([r for r in righe if r["path"] in dove], quote)

    def una(r):
        dest = DATA / r["path"]
        if not dest.exists():
            u = dove[r["path"]]
            foto = prendi(u, 1 if "inaturalist" in u else 3)
            if not foto and "inaturalist" in u:  # alcune foto di iNaturalist finiscono in .jpeg
                foto = prendi(u.replace("medium.jpg", "medium.jpeg"))
            save(foto, dest, MINIMO.get(dest.parent.name, 160))
            time.sleep(0.3)
        return dest.exists()
    with ThreadPoolExecutor(min(thread, 4)) as p:
        ok = [r for r, k in zip(prese, p.map(una, prese)) if k]
    print(f"  {nome}: {len(ok)} foto su {len(prese)}", flush=True)
    return ok


def da_diamos(righe, quote, thread):
    from import_diamos import URL, HttpFile
    prese = per_quote(righe, quote)

    def parte(v):
        if all((DATA / r["path"]).exists() for r in v):
            return
        with zipfile.ZipFile(io.BufferedReader(HttpFile(URL), 1 << 20)) as z:
            nomi = {(Path(n).parent.name, Path(n).stem.lower()): n for n in z.namelist() if n.lower().endswith((".jpg", ".jpeg", ".png"))}
            for r in v:
                q = Path(r["path"])
                n = nomi.get((q.parent.name, q.stem.lower()))
                if n and not (DATA / q).exists():
                    im._save(z.read(n), DATA / q)
    with ThreadPoolExecutor(thread) as p:
        list(p.map(parte, [prese[i::thread] for i in range(thread)]))
    ok = [r for r in prese if (DATA / r["path"]).exists()]
    print(f"  diamos: {len(ok)} foto su {len(prese)}", flush=True)
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("classi")
    ap.add_argument("--out", required=True)
    ap.add_argument("--train", type=int, default=60)
    ap.add_argument("--val", type=int, default=15)
    ap.add_argument("--test", type=int, default=25)
    ap.add_argument("--thread", type=int, default=6)
    ap.add_argument("--solo", nargs="*", default=[], help="solo queste fonti")
    a = ap.parse_args()
    classi = {x.strip() for x in open(a.classi, encoding="utf-8") if x.strip()}
    quote = {"train": a.train, "val": a.val, "test": a.test}
    with gzip.open(DATA / "elenchi/manifest_v2_S.csv.gz", "rt", encoding="utf-8") as fh:
        rif = [r for r in csv.DictReader(fh) if r["disease"] in classi]
    per_fonte = defaultdict(list)
    for r in rif:
        per_fonte[r["source"]].append(r)
    out = []
    for f in sorted(per_fonte):
        if a.solo and f not in a.solo:
            continue
        if f.startswith("agml_") and f != "agml_potatoblight":
            out += da_agml(f, per_fonte[f], quote, a.thread)
        elif f == "plantvillage":
            out += da_plantvillage(per_fonte[f], quote, a.thread)
        elif f in ("aperti", "bugwood", "danni", "inat_calabria"):
            out += da_indirizzi(f, per_fonte[f], quote, a.thread)
        elif f == "diamos":
            out += da_diamos(per_fonte[f], quote, a.thread)
    with open(a.out, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rif[0]))
        w.writeheader()
        w.writerows(out)
    print("righe", len(out), dict(Counter(r["split"] for r in out)), "classi", len({r["disease"] for r in out}), flush=True)


if __name__ == "__main__":
    main()
