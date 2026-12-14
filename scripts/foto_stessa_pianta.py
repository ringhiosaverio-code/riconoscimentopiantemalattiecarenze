"""Altre foto della stessa pianta, per misurare la diagnosi con più foto (14/12/2026, solo prova).

Per le osservazioni di iNaturalist che hanno una foto in validazione o prova nel manifest (malattie di tutte le fonti
iNaturalist del Sud; insetti di inat_calabria, un campione) si scaricano le altre foto della stessa osservazione: è lo
stesso individuo, fotografato da vicino, dal rovescio, il frutto o la pianta intera, come farebbe l'utente che aggiunge
foto nell'app. Le foto restano solo per la misura (qualunque licenza): mai in addestramento, in git o nel quiz.
Le etichette sono quelle della foto già nel manifest.

Uso: python scripts/foto_stessa_pianta.py scarica [MAX_INSETTI=1200]
     python scripts/foto_stessa_pianta.py manifest
Uscita: data/external/stessa_pianta/foto.json, foto in data/external/images/stessa_pianta/, e
        data/processed/manifest_stessa_pianta.csv (manifest_v2_AV più le foto nuove, con la fonte "stessa_pianta").
"""
import csv
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import prova_piu_foto as pp  # noqa: E402
from import_inat_quiz import API, get  # noqa: E402

OUT = ROOT / "data" / "external" / "stessa_pianta"
IMG = ROOT / "data" / "external" / "images" / "stessa_pianta"
MAN = ROOT / "data" / "processed" / "manifest_v2_AV.csv"
NUOVO = ROOT / "data" / "processed" / "manifest_stessa_pianta.csv"
DISEASE_SRC = {"inat_calabria", "inat_sud", "inat_med", "afidi_agrumi", "danni", "agrumi_campo"}
MAX_EXTRA = 3  # foto in più per osservazione (al più 4 con quella già nel manifest)


def vuota(x):
    return x in ("", "?", None)


def scegli(max_insetti):
    obs = pp.osservazioni()
    rows = list(csv.DictReader(open(MAN)))
    scelte, insetti = {}, []
    for r in rows:
        if r["split"] not in ("val", "test"):
            continue
        o = obs.get(pp.chiave_foto(r["path"]))
        if not o or o in scelte:
            continue
        if r["source"] in DISEASE_SRC and not vuota(r["disease"]):
            scelte[o] = r
        elif r["source"] == "inat_calabria" and not vuota(r["pest"]):
            insetti.append((o, r))
    random.Random(0).shuffle(insetti)
    for o, r in insetti[:max_insetti]:
        scelte.setdefault(o, r)
    gia = {p.split("/")[-1].split(".")[0] for p in (r["path"] for r in rows)}
    return scelte, gia


def scarica(max_insetti=1200):
    scelte, gia = scegli(max_insetti)
    print("osservazioni:", len(scelte), flush=True)
    ids = list(scelte)
    lavori = []
    for i in range(0, len(ids), 100):
        try:
            res = json.loads(get(f"{API}/observations", {"id": ",".join(ids[i:i + 100]), "per_page": 200}))["results"]
        except Exception as ex:  # noqa: BLE001
            print("errore", i, ex, flush=True)
            continue
        for o in res:
            r = scelte.get(str(o["id"]))
            if not r:
                continue
            nuove = [ph for ph in o.get("photos", []) if str(ph["id"]) not in gia and ph.get("url")][:MAX_EXTRA]
            for ph in nuove:
                lavori.append((r, o["id"], ph))
        print(f"{min(i + 100, len(ids))}/{len(ids)} osservazioni, {len(lavori)} foto nuove", flush=True)

    def uno(job):
        r, oid, ph = job
        f = IMG / f"{ph['id']}.jpg"
        if not f.exists():
            try:
                f.write_bytes(get(ph["url"].replace("/square.", "/medium."), pause=0.3))
            except Exception:  # noqa: BLE001
                return None
        return {"path": str(f.relative_to(ROOT / "data")), "osservazione": oid, "photo_id": ph["id"],
                "licenza": ph.get("license_code"), "split": r["split"], "fonte": r["source"], "foto_manifest": r["path"],
                "plant": r["plant"], "disease": r["disease"], "pest": r["pest"], "deficiency": r["deficiency"],
                "organ": r.get("organ", "")}

    IMG.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        foto = [x for x in ex.map(uno, lavori) if x]
    json.dump(foto, open(OUT / "foto.json", "w"), indent=0)
    print("scaricate:", len(foto), flush=True)


def manifest():
    foto = json.load(open(OUT / "foto.json"))
    rows = list(csv.DictReader(open(MAN)))
    campi = list(rows[0])
    with open(NUOVO, "w", newline="") as fh:
        w = csv.DictWriter(fh, campi)
        w.writeheader()
        w.writerows(rows)
        for f in foto:
            w.writerow({"path": f["path"], "source": "stessa_pianta", "split": f["split"], "plant": f["plant"],
                        "disease": f["disease"], "pest": f["pest"], "deficiency": f["deficiency"], "organ": f["organ"]})
    # manifest solo con le foto nuove, per estrarre le caratteristiche
    with open(ROOT / "data/processed/_stessa_pianta_feat.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, campi)
        w.writeheader()
        for f in foto:
            w.writerow({"path": f["path"], "source": "stessa_pianta", "split": f["split"], "plant": f["plant"],
                        "disease": f["disease"], "pest": f["pest"], "deficiency": f["deficiency"], "organ": f["organ"]})
    print("righe nuove:", len(foto))


if __name__ == "__main__":
    if sys.argv[1] == "scarica":
        scarica(int(sys.argv[2]) if len(sys.argv) > 2 else 1200)
    else:
        manifest()
