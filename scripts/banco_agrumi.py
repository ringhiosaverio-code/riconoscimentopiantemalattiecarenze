"""Banco di prova degli agrumi: foto vere di campo, solo per misurare (mai per addestrare).

Le foto di prova di agrumi con sintomi erano poche (circa 20): una foto in più o in meno spostava di 5 punti.
Il banco raccoglie foto nuove da iNaturalist (licenze CC0, CC BY, CC BY-NC):
- osservazioni di agrumi coltivati (limone, arancio, mandarino, clementina, arancio amaro) con grado "ricerca":
  la specie della coltura è quella dell'osservazione (il genere Citrus intero dava quasi solo l'arancio trifogliato);
- osservazioni di insetti che vivono sugli agrumi (cocciniglie, cotonello, aleurodidi, afidi, minatrice) e dei funghi
  della fumaggine, senza bisogno che la descrizione nomini gli agrumi: l'ospite si guarda a vista.
Per evitare che il banco somigli all'addestramento si saltano le osservazioni e le foto già presenti in qualunque
fonte e tutti gli autori di iNaturalist che compaiono in una fonte di addestramento; al massimo 2 osservazioni per
autore. CLIP (ViT-B/32, indipendente dal nostro modello) ordina le foto: in alto foglie e rami sulla pianta con
sintomi, in basso piante intere, frutti in mano, primi piani di un solo insetto. Le etichette si decidono a vista
(configs/banco_agrumi.json, scripts/giri/verificate_banco.py).

Uso: python scripts/banco_agrumi.py
Uscita: data/external/banco_agrumi/candidati.json e le foto in data/external/images/banco_agrumi/.
"""
import json
import re
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_cocciniglie_agrumi import gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import API, LICENSES, get  # noqa: E402

OUT = ROOT / "data" / "external" / "banco_agrumi"
IMG = ROOT / "data" / "external" / "images" / "banco_agrumi"
AGRUMI = ["Citrus × limon", "Citrus × sinensis|Citrus sinensis", "Citrus reticulata", "Citrus × clementina|Citrus clementina",
          "Citrus deliciosa", "Citrus × aurantium"]
# insetti degli agrumi: (nome, rango)
INSETTI = [("Icerya purchasi", "species"), ("Coccus hesperidum", "species"), ("Aonidiella aurantii", "species"),
           ("Chrysomphalus aonidum", "species"), ("Chrysomphalus dictyospermi", "species"),
           ("Lepidosaphes beckii", "species"), ("Saissetia oleae", "species"), ("Ceroplastes sinensis", "species"),
           ("Ceroplastes rusci", "species"), ("Planococcus citri", "species"), ("Pseudococcus longispinus", "species"),
           ("Aleurothrixus floccosus", "species"), ("Dialeurodes citri", "species"),
           ("Aleurocanthus spiniferus", "species"), ("Aleurocanthus woglumi", "species"),
           ("Paraleyrodes minei", "species"), ("Toxoptera aurantii", "species"), ("Toxoptera citricida", "species"),
           ("Aphis spiraecola", "species"), ("Phyllocnistis citrella", "species"), ("Unaspis yanonensis", "species"),
           ("Parlatoria pergandii", "species")]
POSITIVI = ["citrus leaves on the tree covered with black sooty mold", "a citrus twig with scale insects",
            "the underside of a citrus leaf with whiteflies", "citrus leaves with white waxy insects",
            "a lemon leaf with spots on the tree", "orange tree leaves with aphids on new shoots",
            "a citrus leaf with silvery serpentine mines", "a close-up of green citrus leaves on a branch",
            "a lemon leaf with brown raised dots", "a citrus fruit on the tree with dark spots"]
NEGATIVI = ["a photo of a whole tree", "a photo of a garden from far away", "a macro photo of a single insect",
            "an insect on a white background", "a fruit held in a hand", "a photo of a flower",
            "a microscope image", "a cut fruit on a table", "a photo of a street"]


PAROLE_AGRUMI = ("citrus", "lemon", "limon", "orange", "arancio", "mandarin", "clementin", "agrumi", "naranj")


def autori_addestramento():
    """Autori di iNaturalist con foto di agrumi in una fonte di addestramento: tutti quelli delle fonti sugli agrumi
    (cocciniglie_agrumi, fumaggine) e, nelle altre fonti, quelli dei record che nominano gli agrumi."""
    autori = set()

    def visita(x, tutti):
        if isinstance(x, dict):
            u = x.get("user") or x.get("user_login") or ""
            if isinstance(u, dict):
                u = u.get("login", "")
            if u and (tutti or any(k in json.dumps(x, ensure_ascii=False).lower() for k in PAROLE_AGRUMI)):
                autori.add(str(u).lower())
            for v in x.values():
                if isinstance(v, (dict, list)):
                    visita(v, tutti)
        elif isinstance(x, list):
            for v in x:
                visita(v, tutti)

    for f in (ROOT / "data" / "external").glob("*/*.json"):
        if f.parent.name == "banco_agrumi" or f.stat().st_size > 400_000_000:
            continue
        try:
            visita(json.load(open(f, encoding="utf-8")), f.parent.name in ("cocciniglie_agrumi", "fumaggine"))
        except Exception:  # noqa: BLE001
            continue
    return autori


def cerca(params, n, utenti, visti, gia, autori, tipo):
    out, page = [], 1
    while len(out) < n and page <= 10:
        try:
            res = json.loads(get(f"{API}/observations", {**params, "photo_license": ",".join(LICENSES), "per_page": 200,
                                                         "page": page, "photos": "true", "order_by": "id"}))["results"]
        except Exception as ex:  # noqa: BLE001
            print("errore", params, ex, flush=True)
            break
        if not res:
            break
        for o in res:
            u = (o.get("user") or {}).get("login", "")
            if o["id"] in visti or o["id"] in gia[0] or utenti[u] >= 2 or u.lower() in autori:
                continue
            phs = [p for p in o.get("photos", []) if p.get("license_code") in LICENSES and p.get("url")
                   and p["id"] not in gia[1]][:2]
            if not phs:
                continue
            visti.add(o["id"])
            utenti[u] += 1
            for ph in phs:
                out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."), "user": u,
                            "license": ph["license_code"], "attribution": ph.get("attribution", ""),
                            "osservazione": o["id"], "taxon": (o.get("taxon") or {}).get("name", ""), "tipo": tipo,
                            "luogo": o.get("place_guess") or ""})
        page += 1
    return out


def punteggi(paths):
    import open_clip
    import torch
    from PIL import Image
    m, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
    tok = open_clip.get_tokenizer("ViT-B-32")
    m.eval()
    with torch.no_grad():
        t = m.encode_text(tok(POSITIVI + NEGATIVI))
        t = t / t.norm(dim=-1, keepdim=True)
    out = []
    for i in range(0, len(paths), 32):
        ims = []
        for p in paths[i:i + 32]:
            try:
                ims.append(pre(Image.open(p).convert("RGB")))
            except Exception:  # noqa: BLE001
                ims.append(None)
        ok = [x for x in ims if x is not None]
        val = []
        if ok:
            with torch.no_grad():
                f = m.encode_image(torch.stack(ok))
                f = f / f.norm(dim=-1, keepdim=True)
                val = (100 * f @ t.T).softmax(-1)[:, :len(POSITIVI)].sum(1).tolist()
        it = iter(val)
        out += [next(it) if x is not None else 0.0 for x in ims]
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    gia, autori = gia_presenti(), autori_addestramento()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), "autori esclusi:", len(autori), flush=True)
    utenti, visti, cand = Counter(), set(), []
    # agrumi coltivati, specie per specie (il genere intero dà quasi solo l'arancio trifogliato selvatico)
    for nomi in AGRUMI:
        t = []
        for nome in nomi.split("|"):
            res = json.loads(get(f"{API}/taxa", {"q": nome.replace("× ", ""), "per_page": 20}))["results"]
            t = t or [x for x in res if x["name"].lower().replace("× ", "") == nome.lower().replace("× ", "")]
        nome = nomi
        if not t:
            print("taxon non trovato", nome, flush=True)
            continue
        cand += cerca({"taxon_id": t[0]["id"], "quality_grade": "research"}, 400, utenti, visti, gia, autori, "agrumi")
        print(nome, len(cand), flush=True)
    for nome, rango in INSETTI:
        t = taxon_id(nome, rango)
        if not t:
            print("taxon non trovato", nome, flush=True)
            continue
        cand += cerca({"taxon_id": t, "quality_grade": "research"}, 120, utenti, visti, gia, autori, "insetto")
        print(nome, len(cand), flush=True)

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
    sc = punteggi([str(ROOT / "data" / p["path"]) for p in cand])
    for p, s in zip(cand, sc):
        p["clip"] = round(s, 4)
    cand.sort(key=lambda p: -p["clip"])
    json.dump(cand, open(OUT / "candidati.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("candidati", len(cand), "osservazioni", len({p["osservazione"] for p in cand}),
          Counter(p["tipo"] for p in cand), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
