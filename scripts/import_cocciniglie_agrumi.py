"""Foto di campo di agrumi con cocciniglie e fumaggine sulla pianta (foglie in controluce, scudetti, esuvie, patina nera).

Una foto dell'utente (limone in controluce con scudetti, esuvie bianche e puntini di fumaggine) era detta "sana":
le foto delle due classi erano quasi tutte foglie staccate su fondo bianco o primi piani di un solo insetto.
Ricerche su iNaturalist (licenze CC0, CC BY, CC BY-NC; al massimo 8 osservazioni per autore, 3 foto per
osservazione):
- cocciniglie (Coccoidea) con "citrus", "limone", "arancio"... nella descrizione o nei tag;
- agrumi (genere Citrus) con "cocciniglia", "fumaggine", "sooty", "scale", "melata"...;
- funghi della fumaggine (Capnodiaceae) con "citrus", "limone"...
Si saltano le osservazioni già presenti in altre fonti (nessuna foto di prova può finire nell'addestramento).
CLIP (ViT-B/32) ordina le foto: in alto foglie di agrumi sulla pianta con insetti e patina nera, in basso
primi piani di un insetto, frutti, piante intere. Le foto vanno poi guardate a vista (configs/verificate_AF.json).

Uso: python scripts/import_cocciniglie_agrumi.py
Uscita: data/external/cocciniglie_agrumi/candidati.json e le foto in data/external/images/cocciniglie_agrumi/.
"""
import json
import re
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_inat_quiz import API, LICENSES, get  # noqa: E402

OUT = ROOT / "data" / "external" / "cocciniglie_agrumi"
IMG = ROOT / "data" / "external" / "images" / "cocciniglie_agrumi"
PAROLE_AGRUMI = ["citrus", "lemon", "limone", "limoni", "orange tree", "arancio", "aranci", "agrumi", "limón", "limonero",
                 "naranjo", "mandarino", "clementine", "clementina", "laranjeira", "limoeiro", "citronnier", "oranger"]
PAROLE_DANNO = ["scale", "scale insect", "cocciniglia", "cocciniglie", "cochinilla", "cochonilha", "cochenille", "sooty",
                "sooty mold", "sooty mould", "fumaggine", "fumagina", "fumagine", "negrilla", "honeydew", "melata"]
POSITIVI = ["a citrus leaf on the tree with many small scale insects", "a backlit lemon leaf with scale insects",
            "lemon leaves covered with black sooty mold", "a citrus twig with brown scale insects and sooty mold",
            "the underside of a citrus leaf with white scale insects", "orange tree leaves blackened by sooty mould",
            "a leaf against the light with small round scale insects"]
NEGATIVI = ["a macro photo of a single insect", "an insect on a white background", "a photo of a fruit",
            "a photo of a whole tree", "a photo of a ladybird", "a photo of a microscope slide", "a photo of a hand",
            "a photo of a flower", "a dried leaf on a table"]


def taxon_id(nome, rango):
    res = json.loads(get(f"{API}/taxa", {"q": nome, "rank": rango, "per_page": 10}))["results"]
    t = [x for x in res if x["name"].lower() == nome.lower()]
    return t[0]["id"] if t else None


def gia_presenti():
    """Osservazioni di iNaturalist già scaricate per altre fonti (manifest JSON con il campo "osservazione")."""
    oss, foto = set(), set()
    for f in (ROOT / "data" / "external").glob("*/*.json"):
        if f.parent.name == "cocciniglie_agrumi" or f.stat().st_size > 400_000_000:
            continue
        try:
            testo = f.read_text(encoding="utf-8")
        except Exception:  # noqa: BLE001
            continue
        oss.update(int(x) for x in re.findall(r'"osservazione":\s*"?(\d+)', testo))
        foto.update(int(x) for x in re.findall(r'"photo_id":\s*"?(\d+)', testo))
    for f in (ROOT / "configs").glob("verificate*.json"):
        foto.update(int(x) for x in re.findall(r"/(\d{5,})\.jpg", f.read_text(encoding="utf-8")))
    return oss, foto


def cerca(params, n, utenti, visti, gia):
    out, page = [], 1
    while len(out) < n and page <= 5:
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
            if o["id"] in visti or o["id"] in gia[0] or utenti[u] >= 8:
                continue
            phs = [p for p in o.get("photos", []) if p.get("license_code") in LICENSES and p.get("url") and p["id"] not in gia[1]][:3]
            if not phs:
                continue
            visti.add(o["id"])
            utenti[u] += 1
            for ph in phs:
                out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."), "user": u,
                            "license": ph["license_code"], "attribution": ph.get("attribution", ""), "osservazione": o["id"],
                            "taxon": (o.get("taxon") or {}).get("name", ""), "ricerca": params.get("q", "")})
        page += 1
    return out


def punteggi(paths, riferimenti):
    import open_clip
    import torch
    from PIL import Image
    m, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
    tok = open_clip.get_tokenizer("ViT-B-32")
    m.eval()
    with torch.no_grad():
        t = m.encode_text(tok(POSITIVI + NEGATIVI))
        t = t / t.norm(dim=-1, keepdim=True)
        ref = m.encode_image(torch.stack([pre(Image.open(p).convert("RGB")) for p in riferimenti])) if riferimenti else None
        if ref is not None:
            ref = ref / ref.norm(dim=-1, keepdim=True)
    out = []
    for i in range(0, len(paths), 32):
        ims = []
        for p in paths[i:i + 32]:
            try:
                ims.append(pre(Image.open(p).convert("RGB")))
            except Exception:  # noqa: BLE001
                ims.append(None)
        ok = [x for x in ims if x is not None]
        testo, simile = [], []
        if ok:
            with torch.no_grad():
                f = m.encode_image(torch.stack(ok))
                f = f / f.norm(dim=-1, keepdim=True)
                testo = (100 * f @ t.T).softmax(-1)[:, :len(POSITIVI)].sum(1).tolist()
                simile = (f @ ref.T).max(1).values.tolist() if ref is not None else [0.0] * len(ok)
        it = iter(zip(testo, simile))
        out += [next(it) if x is not None else (0.0, 0.0) for x in ims]
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    gia = gia_presenti()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), flush=True)
    cocc, citrus, capno = taxon_id("Coccoidea", "superfamily"), taxon_id("Citrus", "genus"), 144015
    print("taxa", cocc, citrus, capno, flush=True)
    utenti, visti, cand = Counter(), set(), []
    for q in PAROLE_AGRUMI:
        cand += cerca({"taxon_id": cocc, "q": q}, 400, utenti, visti, gia)
        cand += cerca({"taxon_id": capno, "q": q}, 200, utenti, visti, gia)
        print("agrumi", q, len(cand), flush=True)
    for q in PAROLE_DANNO:
        cand += cerca({"taxon_id": citrus, "q": q}, 400, utenti, visti, gia)
        print("danno", q, len(cand), flush=True)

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
    rif = sorted(str(p) for p in (ROOT / "data" / "prova_utente").glob("limone_*cocciniglia*.jpg"))
    sc = punteggi([str(ROOT / "data" / p["path"]) for p in cand], rif)
    for p, (t, s) in zip(cand, sc):
        p["clip"], p["simile_utente"] = round(t, 4), round(s, 4)
    cand.sort(key=lambda p: -(p["clip"] + p["simile_utente"]))
    json.dump(cand, open(OUT / "candidati.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("candidati", len(cand), "osservazioni", len({p["osservazione"] for p in cand}), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
