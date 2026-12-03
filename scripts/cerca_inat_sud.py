"""Foto di campo delle colture del Sud Italia senza diagnosi: classificate dal modello, poi verificate a vista.

Da iNaturalist (licenze CC0, CC BY, CC BY-NC) si scaricano osservazioni delle colture del lettore in Calabria,
Sicilia, Puglia, Basilicata e Campania, escluse le foto già usate. Il modello pubblicato (ONNX, come nel
browser) le classifica; quelle con una malattia o un danno probabile (non "pianta sana") sopra la soglia
diventano candidate da guardare a vista (scripts/foglio_contatti.py). Solo le foto confermate a vista entrano
nell'addestramento, con l'etichetta controllata (configs/verificate/articoli_inat_sud.json).

A ogni giro si saltano le foto già classificate nei giri precedenti (tutte*.json): con il modello nuovo si
cercano i suoi errori rimasti (apprendimento attivo).

Con --fonte inat_med si cercano le stesse colture nel resto del Mediterraneo (clima e colture simili al Sud):
le foto del Sud con licenza libera sono quasi esaurite dopo i primi giri (per esempio 62 osservazioni di arancio).
Fonte separata, con le sue foto di prova, così il test del Sud resta solo del Sud.

Con --colture si cercano solo alcune colture, anche quelle del lettore che non sono nella lista delle colture di
iNaturalist (ALTRE: castagno, banano): per esempio il castagno ha 180 foto malate e nessuna sana nell'addestramento,
così il lettore delle malattie impara "castagno = malato".

Riprendibile: se il container si riavvia, rilanciando lo stesso comando le colture già salvate nel file del giro
(tutte<giro>.json) si saltano e si continua con le altre.

Uso: PYTHONPATH=src python scripts/cerca_inat_sud.py MODELLO.onnx READERS.json [--per-coltura 150] [--soglia 0.6]
     [--giro 2] [--fonte inat_med] [--colture castanea_sativa,cucurbita_pepo]
"""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_inat_quiz import API, LICENSES, get, taxon_info  # noqa: E402
from import_inat_colture import COLTURE, NUOVE  # noqa: E402

LUOGHI = {"inat_sud": "9323,96908,13069,8763,9703",  # Calabria, Sicilia, Puglia, Basilicata, Campania
          # Spagna, Portogallo, Grecia, Cipro, Malta, Israele, Croazia, Sardegna, Lazio, Toscana, Corsica, Tunisia, Marocco
          "inat_med": "6774,7122,7094,10289,8240,6815,8196,13071,8670,13073,10574,7312,7306"}
FONTI = tuple(LUOGHI)
# Colture del lettore senza foto di coltura da iNaturalist (solo foto con malattia o insetto): da cercare con --colture.
ALTRE = {"castanea_sativa": "Castanea sativa", "musa_spp": "Musa"}
OUT = ROOT / "data" / "external" / "inat_sud"
IMG = ROOT / "data" / "external" / "images" / "inat_sud"
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


def foto_note():
    """Identificativi delle foto di iNaturalist già presenti nelle altre fonti."""
    ids = set()
    for fonte in FONTI:  # foto già classificate nei giri precedenti di questa ricerca (Sud e Mediterraneo)
        for f in (ROOT / "data" / "external" / fonte).glob("tutte*.json"):
            ids.update(x["photo_id"] for x in json.load(open(f, encoding="utf-8")))
    for m in ("inat_colture", "inat_calabria", "inat_quiz"):
        p = ROOT / "data" / "external" / m / "manifest.json"
        if not p.exists():
            continue
        d = json.load(open(p, encoding="utf-8"))
        for v in (d.values() if isinstance(d, dict) else [d]):
            for x in (v.get("foto", []) if isinstance(v, dict) else v if isinstance(v, list) else []):
                if isinstance(x, dict) and x.get("photo_id"):
                    ids.add(x["photo_id"])
    return ids


def osservazioni(taxon_id, n, note, luoghi=LUOGHI["inat_sud"]):
    out, page = [], 1
    while len(out) < n and page <= 10:
        params = {"taxon_id": taxon_id, "place_id": luoghi, "photo_license": ",".join(LICENSES), "per_page": 200,
                  "page": page, "order_by": "id", "order": "desc", "photos": "true"}
        res = json.loads(get(f"{API}/observations", params))["results"]
        if not res:
            break
        for o in res:
            for ph in [p for p in o.get("photos", []) if p.get("license_code") in LICENSES and p.get("url")][:3]:
                if ph["id"] in note:
                    continue
                out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."), "osservazione": o["id"],
                            "licenza": ph["license_code"], "attribuzione": ph.get("attribution", ""),
                            "qualita": o.get("quality_grade", "")})
        page += 1
    return out[:n]


def prep(p):
    im = Image.open(p).convert("RGB"); w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224), Image.BILINEAR)
    a = ((np.asarray(im, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)
    return np.stack([a, a[:, :, ::-1]])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("modello")
    ap.add_argument("readers")
    ap.add_argument("--per-coltura", type=int, default=150)
    ap.add_argument("--soglia", type=float, default=0.6)
    ap.add_argument("--giro", default="", help="suffisso dei file di uscita (tutte<giro>.json, candidate<giro>.json)")
    ap.add_argument("--fonte", default="inat_sud", choices=FONTI)
    ap.add_argument("--colture", default="", help="solo queste colture, separate da virgole (anche quelle di ALTRE)")
    a = ap.parse_args()
    tutte_colture = {**COLTURE, **NUOVE, **ALTRE}
    scelte = a.colture.split(",") if a.colture else list(COLTURE) + list(NUOVE)
    ignote = [c for c in scelte if c not in tutte_colture]
    if ignote:
        sys.exit(f"colture sconosciute: {ignote}")
    global OUT, IMG
    OUT, IMG = ROOT / "data" / "external" / a.fonte, ROOT / "data" / "external" / "images" / a.fonte
    OUT.mkdir(parents=True, exist_ok=True)
    note = foto_note()
    print(len(note), "foto di iNaturalist già note", flush=True)
    R = json.load(open(a.readers))
    cls = {h: [c["label"] for c in R[h]["classes"]] for h in R}
    so = ort.SessionOptions(); so.intra_op_num_threads = 4
    sess = ort.InferenceSession(a.modello, so); names = [o.name for o in sess.get_outputs()]
    # Ripresa dopo un'interruzione (riavvio del container): le colture già nel file di questo giro si saltano.
    # Rifarle cercherebbe altre foto, perché quelle già classificate sono fra le note.
    f_tutte = OUT / f"tutte{a.giro}.json"
    tutte = json.load(open(f_tutte, encoding="utf-8")) if f_tutte.exists() else []
    gia_fatte = {x["coltura"] for x in tutte}
    for coltura in scelte:
        if coltura in gia_fatte:
            print(f"{coltura:28s} già fatta", flush=True)
            continue
        taxon = tutte_colture[coltura]
        try:
            info = {"id": taxon} if isinstance(taxon, int) else taxon_info(taxon)
            obs = osservazioni(info["id"], a.per_coltura, note, LUOGHI[a.fonte])
        except Exception as ex:
            print("errore", coltura, ex, flush=True)
            continue

        def scarica(x):
            f = IMG / coltura / f"{x['photo_id']}.jpg"
            if not f.exists():
                try:
                    f.parent.mkdir(parents=True, exist_ok=True)
                    f.write_bytes(get(x["url"], pause=0.1))
                except Exception:
                    return None
            return {**x, "coltura": coltura, "path": str(f.relative_to(ROOT / "data"))}
        with ThreadPoolExecutor(4) as pool:
            fatte = [x for x in pool.map(scarica, obs) if x]
        for x in fatte:
            try:
                o = dict(zip(names, sess.run(None, {"image": prep(ROOT / "data" / x["path"])})))
            except Exception:
                continue
            for h in ("plant", "disease", "pest"):
                p = o[h].mean(0); i = int(p.argmax())
                x[h] = cls[h][i]; x[f"p_{h}"] = round(float(p[i]), 3)
            tutte.append(x)
        print(f"{coltura:28s} {len(fatte):4d} foto", flush=True)
        json.dump(tutte, open(OUT / f"tutte{a.giro}.json", "w", encoding="utf-8"), ensure_ascii=False)
    cand = [x for x in tutte if x["disease"] != "healthy" and x["p_disease"] >= a.soglia]
    json.dump(cand, open(OUT / f"candidate{a.giro}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    from collections import Counter
    print(len(tutte), "foto,", len(cand), "candidate con malattia o danno probabile")
    for k, v in Counter(x["disease"] for x in cand).most_common(40):
        print(f"{v:4d} {k}")


if __name__ == "__main__":
    main()
