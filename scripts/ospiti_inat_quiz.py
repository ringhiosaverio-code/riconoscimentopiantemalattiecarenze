"""Foto del quiz da iNaturalist per le malattie i cui patogeni vivono anche su piante che non sono colture.

Le osservazioni di iNaturalist di un patogeno mostrano spesso un ospite selvatico o ornamentale: l'oidio
delle cucurbitacee su tarassaco e lattuga selvatica, la Xylella su querce e aceri americani, la ruggine del
susino sull'anemone (ospite alternativo), il virus del mosaico del cetriolo sulle viole. Nel quiz queste
foto ingannano, perché il nome della malattia parla della coltura. Questo script scarica le miniature di
molte osservazioni con licenza aperta (research grade), le ordina con CLIP (ViT-B/32 LAION, zero-shot)
secondo quanto somigliano alla coltura ospite giusta e salva in data/processed/ospiti_quiz/<taxon>.json
le candidate migliori; si guardano a vista (scripts/fogli_quiz.py) e quelle buone si aggiungono al
manifest del quiz con "aggiungi". Le foto scelte restano scritte in configs/quiz_ospiti.json (il manifest non è
nel repository): dopo aver rifatto il manifest con scripts/import_inat_quiz.py si rimettono con "ripristina".
Attenzione: CLIP sbaglia spesso l'ospite (dà p alta anche a infestanti e ornamentali), lo sguardo a vista serve.

Uso: python scripts/ospiti_inat_quiz.py cerca          (candidate per tutte le malattie in OSPITI)
     python scripts/ospiti_inat_quiz.py aggiungi SLUG FOTO_ID [FOTO_ID ...]
     python scripts/ospiti_inat_quiz.py ripristina      (rimette nel manifest le foto di configs/quiz_ospiti.json)
"""
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = "https://api.inaturalist.org/v1"
MAN = ROOT / "data" / "external" / "inat_quiz" / "manifest.json"
IMG = ROOT / "data" / "external" / "images" / "inat_quiz"
OUT = ROOT / "data" / "processed" / "ospiti_quiz"
SCELTE = ROOT / "configs" / "quiz_ospiti.json"  # foto scelte a vista, con i dati per citarle
LICENSES = ("cc0", "cc-by", "cc-by-nc")
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}

# per ogni malattia: descrizioni della coltura ospite giusta e di quelle sbagliate viste nelle foto
OSPITI = {
    "xylella_fastidiosa": (["an olive tree with dry scorched branches", "olive tree leaves with brown dry tips",
                            "a dying olive grove"],
                           ["an oak leaf with brown scorched margins", "a maple leaf with brown margins",
                            "a sycamore leaf", "an elm tree", "an ornamental shrub", "a grape vine leaf"]),
    "podosphaera_xanthii": (["a zucchini leaf with white powdery mildew", "a cucumber leaf with powdery mildew",
                             "a pumpkin or squash leaf with white powder", "a melon leaf with powdery mildew"],
                            ["a dandelion leaf", "a wild lettuce leaf", "a thistle leaf", "a sow thistle leaf",
                             "a weed with white powder on leaves"]),
    "tranzschelia_pruni_spinosae": (["a plum tree leaf with orange rust spots on the underside",
                                     "a peach or apricot leaf with rust pustules", "leaves of a plum tree"],
                                    ["anemone leaves with rust cups", "a wood anemone plant",
                                     "a yellow anemone flower", "a buttercup plant"]),
    "leveillula_taurica": (["a tomato leaf with yellow patches and white powder",
                            "a pepper plant leaf with powdery mildew", "an eggplant leaf with powdery mildew"],
                           ["an onion leaf", "a thistle", "a wild weed", "a nasturtium leaf", "a succulent plant",
                            "a cucumber leaf"]),
    "cucumovirus_cmv": (["a cucumber leaf with yellow mosaic", "a squash leaf with mosaic virus",
                         "a pepper plant with virus mosaic", "a tomato plant with virus", "a melon leaf with mosaic"],
                        ["a violet flower with white streaks", "a nandina shrub", "an ornamental flower",
                         "a lily", "a banana leaf"]),
}


def get(url, params=None, pause=1.1):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    time.sleep(pause)  # iNaturalist chiede al massimo circa una richiesta al secondo
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=60) as r:
        return r.read()


def osservazioni(taxon_id, gia, pagine=6):
    """Osservazioni research grade con una foto in licenza aperta, escluse quelle già nel manifest."""
    out = []
    for page in range(1, pagine + 1):
        params = {"taxon_id": taxon_id, "quality_grade": "research", "photo_license": ",".join(LICENSES),
                  "per_page": 100, "page": page, "order_by": "votes", "photos": "true"}
        obs = json.loads(get(f"{API}/observations", params))["results"]
        for o in obs:
            url_obs = f"https://www.inaturalist.org/observations/{o['id']}"
            ph = next((p for p in o.get("photos", []) if p.get("license_code") in LICENSES), None)
            if url_obs in gia or not ph or not ph.get("url"):
                continue
            out.append({"photo_id": ph["id"], "url": ph["url"].replace("/square.", "/medium."),
                        "small": ph["url"].replace("/square.", "/small."), "license": ph["license_code"],
                        "attribution": ph.get("attribution", ""), "osservazione": url_obs,
                        "autore": (o.get("user") or {}).get("login", ""), "zona": "mondo",
                        "data": o.get("observed_on"), "luogo": o.get("place_guess") or ""})
        if len(obs) < 100:
            break
    return out


def cerca():
    import open_clip
    import torch
    from PIL import Image
    model, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
    tok = open_clip.get_tokenizer("ViT-B-32")
    model.eval()
    man = json.load(open(MAN, encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    for slug, (si, no) in OSPITI.items():
        e = man[slug]
        cand = osservazioni(e["taxon_inat"]["id"], {f["osservazione"] for f in e["foto"]})
        with torch.no_grad():
            t = model.encode_text(tok(si + no))
            t = t / t.norm(dim=-1, keepdim=True)
        for c in cand:
            try:
                im = Image.open(io.BytesIO(get(c["small"], pause=0.25))).convert("RGB")
            except Exception:
                c["p"] = -1
                continue
            with torch.no_grad():
                f = model.encode_image(pre(im)[None])
                f = f / f.norm(dim=-1, keepdim=True)
                p = (100.0 * f @ t.T).softmax(dim=-1)[0]
            c["p"] = round(float(p[:len(si)].sum()), 3)
        cand.sort(key=lambda c: -c["p"])
        json.dump(cand, open(OUT / f"{slug}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        print(f"{slug:30s} {len(cand):4d} candidate, {sum(c['p'] >= 0.5 for c in cand):3d} con p>=0.5", flush=True)
    print("FATTO")


def aggiungi(slug, ids):
    """Scarica le foto scelte a vista e le aggiunge al manifest del quiz (prima di quelle già presenti)."""
    man = json.load(open(MAN, encoding="utf-8"))
    cand = {str(c["photo_id"]): c for c in json.load(open(OUT / f"{slug}.json", encoding="utf-8"))}
    nuove = []
    for i in ids:
        c = dict(cand[str(i)])
        f = IMG / slug / f"{c['photo_id']}.jpg"
        if not f.exists():
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(get(c["url"], pause=0.3))
        c.pop("small", None)
        c.pop("p", None)
        nuove.append({**c, "path": str(f.relative_to(ROOT / "data")), "ospite_verificato": True})
    metti(man, slug, nuove)
    json.dump(man, open(MAN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    scelte = json.load(open(SCELTE, encoding="utf-8")) if SCELTE.exists() else {}
    gia = {f["photo_id"] for f in scelte.get(slug, [])}
    scelte[slug] = scelte.get(slug, []) + [n for n in nuove if n["photo_id"] not in gia]
    json.dump(scelte, open(SCELTE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(slug, len(nuove), "foto aggiunte")


def metti(man, slug, nuove):
    gia = {f["photo_id"] for f in man[slug]["foto"]}
    man[slug]["foto"] = [n for n in nuove if n["photo_id"] not in gia] + man[slug]["foto"]


def ripristina():
    """Rimette nel manifest le foto scelte a vista (riscaricandole se mancano)."""
    man = json.load(open(MAN, encoding="utf-8"))
    for slug, nuove in json.load(open(SCELTE, encoding="utf-8")).items():
        for n in nuove:
            f = ROOT / "data" / n["path"]
            if not f.exists():
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(get(n["url"], pause=0.3))
        metti(man, slug, nuove)
    json.dump(man, open(MAN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    if sys.argv[1] == "cerca":
        cerca()
    elif sys.argv[1] == "ripristina":
        ripristina()
    else:
        aggiungi(sys.argv[2], sys.argv[3:])
