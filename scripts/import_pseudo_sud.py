"""Giro AY (idea 5, auto-addestramento): foto senza diagnosi delle colture del Sud da iNaturalist.

Per ogni coltura del lettore della coltura si cercano osservazioni al Sud (Calabria, Sicilia, Puglia, Campania,
Basilicata; se sono poche, anche nel resto d'Italia e nel Mediterraneo), licenze CC0, CC BY, CC BY-NC, al massimo 8 osservazioni per autore e 2 foto per osservazione, saltando:
- le osservazioni già usate da altre fonti;
- gli autori che nelle fonti iNaturalist divise per autore stanno in validazione o prova (hash < 20).
La coltura viene da iNaturalist (etichetta vera); malattia e insetti no: li darà il modello (scripts/pseudo_etichette.py)
solo dove è sicurissimo.

Uso: python scripts/import_pseudo_sud.py [N_PER_COLTURA]
Uscita: data/external/pseudo_sud/candidati.json e le foto in data/external/images/pseudo_sud/<coltura>/.
"""
import json
import re
import sys
import zlib
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_cocciniglie_agrumi import gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import API, LICENSES, get  # noqa: E402

OUT = ROOT / "data" / "external" / "pseudo_sud"
IMG = ROOT / "data" / "external" / "images" / "pseudo_sud"
SUD = "9323,96908,13069,9703,8763"
# se al Sud le foto non usate sono poche: resto d'Italia e Mediterraneo (come la fonte inat_med)
MED = "6973,6774,7122,7094,10289,8240,6815,8196,13071,8670,13073,10574,7312,7306"
NOMI = {"allium_cepa_tropea": ("Allium cepa", "species"), "altro:lampone": ("Rubus idaeus", "species"),
        "altro:mirtillo": ("Vaccinium", "genus"), "altro:soia": ("Glycine max", "species"),
        "brassica_oleracea_italica": ("Brassica oleracea", "species"), "cichorium_spp": ("Cichorium", "genus"),
        "musa_spp": ("Musa", "genus"), "fragaria_ananassa": ("Fragaria × ananassa", "hybrid"),
        "triticum_durum": ("Triticum durum", "species"), "cynara_cardunculus": ("Cynara cardunculus", "species")}


def autore_di_prova(login):
    """Stessa regola delle fonti iNaturalist divise per autore (plantcare.data.importers, seme 42): un autore che
    lì finisce in validazione o prova (hash < 20) non dà foto di addestramento."""
    return zlib.crc32(f"42:{login}".encode()) % 100 < 20


def cerca(tid, n, utenti, visti, gia, luogo=SUD):
    out, page = [], 1
    while len(out) < n and page <= 4:
        try:
            res = json.loads(get(f"{API}/observations", {"taxon_id": tid, "place_id": luogo, "photo_license": ",".join(LICENSES),
                                                         "per_page": 200, "page": page, "photos": "true",
                                                         "order_by": "random" if page == 1 else "id"}))["results"]
        except Exception as ex:  # noqa: BLE001
            print("errore", tid, ex, flush=True)
            break
        if not res:
            break
        for o in res:
            u = (o.get("user") or {}).get("login", "")
            if o["id"] in visti or o["id"] in gia[0] or utenti[u] >= 8 or autore_di_prova(u):
                continue
            phs = [p for p in o.get("photos", []) if p.get("license_code") in LICENSES and p.get("url") and p["id"] not in gia[1]][:2]
            if not phs:
                continue
            visti.add(o["id"]); utenti[u] += 1
            for ph in phs:
                out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."), "user": u,
                            "license": ph["license_code"], "attribution": ph.get("attribution", ""), "osservazione": o["id"],
                            "taxon": (o.get("taxon") or {}).get("name", ""), "data": o.get("observed_on")})
            if len(out) >= n:
                break
        page += 1
    return out


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 90
    OUT.mkdir(parents=True, exist_ok=True)
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    gia = gia_presenti()
    print("osservazioni già usate:", len(gia[0]), flush=True)
    utenti, visti, cand = Counter(), set(), []
    for c in R["plant"]["classes"]:
        lab = c["label"]
        nome, rango = NOMI.get(lab, (lab.replace("_", " ").capitalize(), "species"))
        tid = taxon_id(nome, rango) or taxon_id(nome.split(" ")[0], "genus")
        if not tid:
            print("taxon non trovato", lab, nome, flush=True)
            continue
        trovate = cerca(tid, n, utenti, visti, gia)
        if len(trovate) < n // 2:
            trovate += cerca(tid, n - len(trovate), utenti, visti, gia, MED)
        for p in trovate:
            p["plant"] = lab
        cand += trovate
        print(lab, tid, len(trovate), len(cand), flush=True)

    def fetch(p):
        d = IMG / re.sub(r"[^a-z0-9_]+", "_", p["plant"])
        d.mkdir(parents=True, exist_ok=True)
        f = d / f"{p['photo_id']}.jpg"
        if not f.exists():
            try:
                f.write_bytes(get(p["url"], pause=0.3))
            except Exception:  # noqa: BLE001
                return None
        p["path"] = str(f.relative_to(ROOT / "data"))
        return p

    with ThreadPoolExecutor(4) as ex:
        cand = [p for p in ex.map(fetch, cand) if p]
    json.dump(cand, open(OUT / "candidati.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("scaricate", len(cand), "osservazioni", len({p["osservazione"] for p in cand}), flush=True)
    print("FATTO import pseudo_sud", flush=True)


if __name__ == "__main__":
    main()
