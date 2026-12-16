"""Foto di campo dei danni del Disciplinare che il modello vede solo dall'insetto (giro BB, docs/danni_mancanti.md).

Nei campi si fotografa il danno, spesso senza l'insetto: olive punte e con le gallerie della mosca, grappoli rosi e
con i fili della tignoletta, foglie di pomodoro con le mine larghe della Tuta. Bugwood ha poche foto di questi danni
(mosca delle olive 6, tignoletta 0, Tuta 7), iNaturalist molte di più ma mescolate agli adulti.

Osservazioni di iNaturalist con licenza CC0, CC BY o CC BY-NC (qualunque grado: il danno si riconosce a vista e ogni
foto si guarda una per una), al massimo 2 osservazioni per autore e 2 foto per osservazione. Escluse le osservazioni e
le foto già presenti in qualunque fonte e gli autori dei banchi di prova. CLIP ordina le foto: in alto quelle che
somigliano al danno, in basso adulti, trappole e foto al microscopio; poi si guardano a vista in fogli da 42.

Uso: python scripts/danni_inat.py             -> data/external/danni_inat/candidate.json, foto in images/danni_inat/
     python scripts/danni_inat.py --fogli DIR -> fogli di provini numerati per la verifica a vista
"""
import argparse
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import banco_agrumi as ba  # noqa: E402
from import_cocciniglie_agrumi import gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import get  # noqa: E402
from vite_inat import autori_banchi  # noqa: E402

OUT = ROOT / "data" / "external" / "danni_inat"
IMG = ROOT / "data" / "external" / "images" / "danni_inat"
# (taxon, rango, osservazioni al massimo, classe del lettore delle malattie, frasi per CLIP)
TAXA = [
    ("Phthorimaea absoluta", "species", 1200, "tomato_leafminer_damage",
     ["a tomato leaf with large blotch mines made by a leafminer caterpillar",
      "tomato leaves with brown papery mines and holes", "a tomato fruit with holes bored by a caterpillar"]),
    ("Bactrocera oleae", "species", 700, "danno:mosca_olive",
     ["olives with small puncture marks and brown rotten spots", "an olive fruit with an exit hole of a fly larva",
      "a cut olive with a maggot inside", "damaged olives on the tree"]),
    ("Lobesia botrana", "species", 1300, "danno:tignoletta_uva",
     ["a grape bunch with silk webbing and rotten berries damaged by a caterpillar",
      "a caterpillar inside grape flower buds with silk threads", "damaged grape berries with holes"]),
]
NEGATIVI = ["a moth with spread wings on a white background", "a small fly on a leaf", "a sticky insect trap",
            "a macro photo of a single insect", "an insect under a microscope", "a moth on a wall",
            "a photo of a whole tree", "a pheromone trap with insects"]


def scarica():
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    gia, autori = gia_presenti(), autori_banchi()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), "autori dei banchi:", len(autori), flush=True)
    cand = []
    for nome, rango, n, etichetta, _ in TAXA:
        t = taxon_id(nome, rango)
        if not t:
            print("taxon non trovato", nome, flush=True)
            continue
        utenti, visti = Counter(), set()
        nuovi = ba.cerca({"taxon_id": t}, n, utenti, visti, gia, autori, etichetta)
        cand += nuovi
        print(nome, len(nuovi), flush=True)

    def fetch(p):
        f = IMG / f"{p['photo_id']}.jpg"
        if not f.exists():
            try:
                f.write_bytes(get(p["url"], pause=0.3))
            except Exception:  # noqa: BLE001
                return None
        p["path"] = str(f.relative_to(ROOT / "data"))
        return p

    with ThreadPoolExecutor(4) as ex:
        cand = [p for p in ex.map(fetch, cand) if p]
    json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    for _, _, _, etichetta, pos in TAXA:
        sub = [p for p in cand if p["tipo"] == etichetta]
        ba.POSITIVI, ba.NEGATIVI = pos, NEGATIVI
        for p, s in zip(sub, ba.punteggi([str(ROOT / "data" / p["path"]) for p in sub])):
            p["clip"] = round(s, 4)
    cand.sort(key=lambda p: (p["tipo"], -p["clip"]))
    json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("candidate", len(cand), Counter(p["tipo"] for p in cand), flush=True)


def secondo(per_autore=6):
    """Secondo passaggio (mosca delle olive e Tuta): fino a 6 osservazioni per autore, escluse quelle già candidate.
    Molti autori fotografano più volte il danno nello stesso oliveto o serra; si tengono solo le foto in testa per CLIP."""
    import import_inat_quiz as iq
    cand = json.load(open(OUT / "candidate.json", encoding="utf-8"))
    gia, autori = gia_presenti(), autori_banchi()
    visti = {p["osservazione"] for p in cand}
    nuovi = []
    for nome, rango, n, etichetta, pos in TAXA:
        if etichetta == "danno:tignoletta_uva":
            continue
        t = taxon_id(nome, rango)
        utenti, page, out = Counter(), 1, []
        while page <= 10:
            res = json.loads(get(f"{iq.API}/observations", {"taxon_id": t, "photo_license": ",".join(iq.LICENSES),
                                                           "per_page": 200, "page": page, "photos": "true",
                                                           "order_by": "id"}))["results"]
            if not res:
                break
            for o in res:
                u = (o.get("user") or {}).get("login", "")
                if o["id"] in visti or o["id"] in gia[0] or utenti[u] >= per_autore or u.lower() in autori:
                    continue
                phs = [x for x in o.get("photos", []) if x.get("license_code") in iq.LICENSES and x.get("url")
                       and x["id"] not in gia[1]][:2]
                if not phs:
                    continue
                visti.add(o["id"]); utenti[u] += 1
                for ph in phs:
                    out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."), "user": u,
                                "license": ph["license_code"], "attribution": ph.get("attribution", ""),
                                "osservazione": o["id"], "taxon": (o.get("taxon") or {}).get("name", ""),
                                "tipo": etichetta, "luogo": o.get("place_guess") or "", "passaggio": 2})
            page += 1
        print(nome, "secondo passaggio:", len(out), flush=True)
        nuovi += out

    def fetch(p):
        f = IMG / f"{p['photo_id']}.jpg"
        if not f.exists():
            try:
                f.write_bytes(get(p["url"], pause=0.3))
            except Exception:  # noqa: BLE001
                return None
        p["path"] = str(f.relative_to(ROOT / "data"))
        return p

    with ThreadPoolExecutor(4) as ex:
        nuovi = [p for p in ex.map(fetch, nuovi) if p]
    json.dump(nuovi, open(OUT / "candidate2.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    for _, _, _, etichetta, pos in TAXA:
        sub = [p for p in nuovi if p["tipo"] == etichetta]
        if not sub:
            continue
        ba.POSITIVI, ba.NEGATIVI = pos, NEGATIVI
        for p, s in zip(sub, ba.punteggi([str(ROOT / "data" / p["path"]) for p in sub])):
            p["clip"] = round(s, 4)
    nuovi.sort(key=lambda p: (p["tipo"], -p["clip"]))
    json.dump(nuovi, open(OUT / "candidate2.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("secondo passaggio", len(nuovi), Counter(p["tipo"] for p in nuovi), flush=True)


def fogli(dest, minimo=0.0, elenco="candidate.json"):
    """Provini 7x6 numerati per tipo, in ordine di punteggio CLIP."""
    from PIL import Image, ImageDraw
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=True)
    cand = json.load(open(OUT / elenco, encoding="utf-8"))
    for tipo in sorted({p["tipo"] for p in cand}):
        sub = [p for p in cand if p["tipo"] == tipo and p["clip"] >= minimo]
        for k in range(0, len(sub), 42):
            foglio = Image.new("RGB", (7 * 230, 6 * 230), "white")
            d = ImageDraw.Draw(foglio)
            for j, p in enumerate(sub[k:k + 42]):
                try:
                    im = Image.open(ROOT / "data" / p["path"]).convert("RGB")
                except Exception:  # noqa: BLE001
                    continue
                im.thumbnail((226, 226))
                x, y = (j % 7) * 230, (j // 7) * 230
                foglio.paste(im, (x + 2, y + 2))
                d.rectangle([x + 2, y + 2, x + 40, y + 20], fill="black")
                d.text((x + 5, y + 5), str(k + j), fill="yellow")
            foglio.save(dest / f"{elenco[:-5]}_{tipo.replace(':', '_')}_{k // 42:02d}.jpg", quality=80)
        print(tipo, len(sub), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fogli")
    ap.add_argument("--elenco", default="candidate.json")
    ap.add_argument("--secondo", action="store_true")
    a = ap.parse_args()
    if a.fogli:
        fogli(a.fogli, elenco=a.elenco)
    elif a.secondo:
        secondo()
    else:
        scarica()


if __name__ == "__main__":
    main()
