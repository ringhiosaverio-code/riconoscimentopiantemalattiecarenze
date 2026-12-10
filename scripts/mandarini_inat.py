"""Foto di mandarino per il lettore della coltura (giro AI).

Il lettore della coltura scambia il mandarino per l'arancio (10 foto su 13 nel banco degli agrumi): aveva 173 foto
di mandarino contro 6791 di arancio. Su iNaturalist i mandarini coltivati (mandarino, clementina, satsuma,
tangerino) sono riuniti in Citrus deliciosa (taxon 765426, oltre 11 000 osservazioni); Citrus reticulata
(1611056), usato finora da import_inat_colture.py, ne ha solo circa 200.

Si scaricano osservazioni "research grade" con licenza CC0, CC BY o CC BY-NC, al massimo 3 per autore e 2 foto per
osservazione, escludendo osservazioni e autori del banco di prova (configs/banco_agrumi.json) e foto già presenti.
CLIP (ViT-B/32, zero-shot) tiene le foto della pianta in campo (foglie, frutti sulla pianta, albero) e scarta
mercati, frutti sbucciati o in tavola, disegni; poi verifica a vista con fogli di contatto.

Uso: python scripts/mandarini_inat.py [--osservazioni 900] [--tieni 450]
Uscita: data/external/images/mandarini/*.jpg e data/external/mandarini/elenco.json (importers.import_mandarini).
Solo addestramento (split per autore: test e val restano dove erano le fonti vecchie, qui tutto train).
"""
import argparse
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_inat_quiz import API, LICENSES, get  # noqa: E402

OUT = ROOT / "data" / "external" / "mandarini"
IMG = ROOT / "data" / "external" / "images" / "mandarini"
TAXON = 765426  # Citrus deliciosa (mandarini coltivati)

BUONE = ["a photo of the green leaves of a citrus tree", "a photo of a mandarin tree with fruits in an orchard",
         "a photo of small orange fruits hanging on a tree branch", "a close-up of citrus leaves on a branch",
         "a photo of a citrus tree in a garden", "a photo of green unripe citrus fruits on a tree",
         "a photo of white citrus flowers on a branch"]
CATTIVE = ["a photo of fruits for sale at a market", "a photo of a peeled mandarin", "a photo of fruits on a table",
           "a photo of fruits in a bowl or a bag", "a drawing or a label", "a photo of a cut fruit showing the inside",
           "a photo of a hand holding a single fruit indoors", "a photo of seeds"]


def escluse():
    banco = json.load(open(ROOT / "configs" / "banco_agrumi.json", encoding="utf-8"))
    oss = {int(b["osservazione"]) for b in banco}
    autori = {b["autore"] for b in banco}
    foto = set()
    for f in (ROOT / "data" / "external" / "inat_colture" / "manifest.json",):
        if f.exists():
            for e in json.load(open(f, encoding="utf-8")).values():
                foto |= {int(p["photo_id"]) for p in e.get("foto", [])}
    return oss, autori, foto


def osservazioni(n, per_user=3, per_obs=2):
    oss_no, autori_no, foto_no = escluse()
    out, users = [], Counter()
    # le piante coltivate su iNaturalist sono quasi tutte "casual": dopo le "research grade" si prendono le
    # coltivate con almeno un'identificazione concorde (come import_inat_colture.py)
    qualita = ({"quality_grade": "research"},
               {"quality_grade": "casual", "captive": "true", "identifications": "some_agree"})
    for qual in qualita:
        page, id_below = 1, None
        while len(out) < n and page <= 40:
            params = {"taxon_id": TAXON, "photo_license": ",".join(LICENSES), **qual,
                      "per_page": 200, "order_by": "id", "order": "desc", "photos": "true"}
            if id_below:
                params["id_below"] = id_below
            res = json.loads(get(f"{API}/observations", params))["results"]
            if not res:
                break
            for o in res:
                id_below = o["id"]
                user = (o.get("user") or {}).get("login", "")
                if o["id"] in oss_no or user in autori_no or users[user] >= per_user:
                    continue
                phs = [p for p in o.get("photos", []) if p.get("license_code") in LICENSES and p.get("url")
                       and int(p["id"]) not in foto_no][:per_obs]
                if not phs:
                    continue
                users[user] += 1
                for ph in phs:
                    out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."), "user": user,
                                "license": ph["license_code"], "attribution": ph.get("attribution", ""),
                                "osservazione": o["id"], "luogo": o.get("place_guess") or "",
                                "qualita": o.get("quality_grade", "")})
            page += 1
    return out[:n]


def punteggi(paths):
    import open_clip
    import torch
    from PIL import Image
    m, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
    tok = open_clip.get_tokenizer("ViT-B-32")
    m.eval()
    with torch.no_grad():
        t = m.encode_text(tok(BUONE + CATTIVE))
        t = t / t.norm(dim=-1, keepdim=True)
    out = []
    for i in range(0, len(paths), 32):
        ims = []
        for p in paths[i:i + 32]:
            try:
                ims.append(pre(Image.open(p).convert("RGB")))
            except Exception:
                ims.append(None)
        ok = [x for x in ims if x is not None]
        pr = []
        if ok:
            with torch.no_grad():
                f = m.encode_image(torch.stack(ok))
                f = f / f.norm(dim=-1, keepdim=True)
                pr = (100 * f @ t.T).softmax(-1)[:, :len(BUONE)].sum(1).tolist()
        it = iter(pr)
        out += [next(it) if x is not None else 0.0 for x in ims]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--osservazioni", type=int, default=900, help="foto da scaricare prima della scelta")
    ap.add_argument("--tieni", type=int, default=450)
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    obs = osservazioni(args.osservazioni)
    print("candidate", len(obs), "autori", len({o["user"] for o in obs}), flush=True)

    def fetch(p):
        f = IMG / f"{p['photo_id']}.jpg"
        if not f.exists():
            try:
                f.write_bytes(get(p["url"], pause=0.1))
            except Exception:
                return None
        return {**p, "path": str(f.relative_to(ROOT / "data"))}
    with ThreadPoolExecutor(4) as pool:
        saved = [x for x in pool.map(fetch, obs) if x]
    sc = punteggi([ROOT / "data" / x["path"] for x in saved])
    for x, s in zip(saved, sc):
        x["campo"] = round(s, 4)
    saved.sort(key=lambda x: -x["campo"])
    tenute = [x for x in saved[:args.tieni] if x["campo"] >= 0.5]
    for x in saved[len(tenute):]:
        try:
            (ROOT / "data" / x["path"]).unlink()
        except OSError:
            pass
    json.dump(tenute, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"scaricate {len(saved)}, tenute {len(tenute)} da verificare a vista (punteggio minimo "
          f"{tenute[-1]['campo'] if tenute else '-'})", flush=True)


if __name__ == "__main__":
    main()
