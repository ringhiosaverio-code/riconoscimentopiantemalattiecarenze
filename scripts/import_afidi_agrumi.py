"""Giro AV: agrumi in campo con infestazioni leggere di afidi, cocciniglie, cotonello e aleurodidi (poca fumaggine).

Una foto dell'utente (limone con boccioli coperti da una colonia di afidi scuri, mute bianche sulle foglie sotto e
poca melata) era detta "sana": nelle foto di addestramento le colonie sugli agrumi sono quasi sempre grandi e la
fumaggine già evidente (giro AF, sezione 30). Ricerche su iNaturalist (licenze CC0, CC BY, CC BY-NC; al massimo
8 osservazioni per autore, 3 foto per osservazione):
- specie che vivono quasi solo sugli agrumi (Toxoptera aurantii, T. citricida, Aleurothrixus floccosus,
  Dialeurodes citri), senza altre condizioni;
- afidi, cocciniglie, cotonello e aleurodidi degli agrumi con "citrus", "limone", "arancio"... nella descrizione;
- agrumi (genere Citrus) con "afidi", "aphid", "pulgón", "puceron"...
Si saltano le osservazioni già presenti in altre fonti e le candidate del giro AF (già guardate).
Ogni foto passa dal modello dell'app (coltura, malattia, insetti: per filtrare le piante che non sono agrumi) e da
CLIP (ViT-B/32), che ordina in alto germogli, boccioli e foglie di agrumi sulla pianta con colonie piccole.
Le foto vanno poi guardate a vista (configs/verificate_AV.json).

Uso: python scripts/import_afidi_agrumi.py [MODELLO.onnx]
Uscita: data/external/afidi_agrumi/candidati.json e le foto in data/external/images/afidi_agrumi/.
"""
import json
import re
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_cocciniglie_agrumi import NEGATIVI, PAROLE_AGRUMI, cerca, gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import API, get  # noqa: E402

OUT = ROOT / "data" / "external" / "afidi_agrumi"
IMG = ROOT / "data" / "external" / "images" / "afidi_agrumi"
SOLO_AGRUMI = ["Toxoptera aurantii", "Toxoptera citricida", "Aleurothrixus floccosus", "Dialeurodes citri"]
CON_PAROLE = [("Aphididae", "family"), ("Coccus hesperidum", "species"), ("Saissetia oleae", "species"),
              ("Icerya purchasi", "species"), ("Planococcus citri", "species"), ("Aphis spiraecola", "species"),
              ("Aphis gossypii", "species"), ("Ceroplastes", "genus"), ("Aleyrodidae", "family")]
PAROLE_AFIDI = ["aphid", "aphids", "afide", "afidi", "pidocchi", "pulgón", "pulgon", "pulgones", "puceron",
                "pucerons", "pulgão", "pulgões", "whitefly", "mosca bianca", "mealybug", "cotonello", "cochinilla"]
POSITIVI = ["a citrus shoot with a small colony of aphids", "citrus flower buds covered with dark aphids",
            "young curled citrus leaves with aphids on the underside", "a lemon branch with a few scale insects",
            "a citrus leaf with some white waxy insects and sticky honeydew", "a citrus twig with cottony white mealybugs",
            "the underside of a citrus leaf with whiteflies and their nymphs", "a lemon tree branch with ants and aphids"]
NEG = NEGATIVI + ["a macro photo of a single aphid", "a photo of an ant"]


def taxon(nome, rango):
    """Come taxon_id, ma accetta il nome valido di oggi (Toxoptera aurantii ora è Aphis aurantii)."""
    tid = taxon_id(nome, rango)
    if tid:
        return tid, nome
    res = [x for x in json.loads(get(f"{API}/taxa", {"q": nome, "rank": rango, "per_page": 5}))["results"] if x["rank"] == rango]
    return (res[0]["id"], res[0]["name"]) if res else (None, None)


def punteggi_clip(paths):
    import open_clip
    import torch
    from PIL import Image
    m, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
    tok = open_clip.get_tokenizer("ViT-B-32")
    m.eval()
    with torch.no_grad():
        t = m.encode_text(tok(POSITIVI + NEG))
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
        sc = []
        if ok:
            with torch.no_grad():
                f = m.encode_image(torch.stack(ok))
                f = f / f.norm(dim=-1, keepdim=True)
                sc = (100 * f @ t.T).softmax(-1)[:, :len(POSITIVI)].sum(1).tolist()
        it = iter(sc)
        out += [next(it) if x is not None else 0.0 for x in ims]
    return out


def punteggi_modello(paths, modello):
    """Modello dell'app (batch 1, quadrato centrale): probabilità di agrumi e prime risposte di malattia e insetti."""
    import numpy as np
    import onnxruntime as ort
    from PIL import Image, ImageOps
    R = json.load(open(ROOT / "app" / "data" / "readers.json", encoding="utf-8"))
    PL = [c["label"] for c in R["plant"]["classes"]]
    DL = [c["label"] for c in R["disease"]["classes"]]
    PE = [c["label"] for c in R["pest"]["classes"]]
    agr = [i for i, x in enumerate(PL) if x.startswith("citrus")]
    mean = np.array([0.485, 0.456, 0.406], np.float32)
    std = np.array([0.229, 0.224, 0.225], np.float32)
    so = ort.SessionOptions()
    so.intra_op_num_threads = 3
    s = ort.InferenceSession(str(modello), so)
    names = [o.name for o in s.get_outputs()]

    def prob(v):
        v = v[0]
        if abs(v.sum() - 1) > 1e-3 or v.min() < 0:
            v = np.exp(v - v.max())
            v = v / v.sum()
        return v

    out = []
    for n, p in enumerate(paths):
        try:
            im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        except Exception:  # noqa: BLE001
            out.append(None)
            continue
        w, h = im.size
        t = min(w, h)
        c = im.crop(((w - t) // 2, (h - t) // 2, (w - t) // 2 + t, (h - t) // 2 + t)).resize((224, 224), Image.BILINEAR)
        a = ((np.asarray(c, np.float32) / 255 - mean) / std).transpose(2, 0, 1)[None].copy()
        o = dict(zip(names, s.run(None, {"image": a})))
        pp, pd, pe = prob(o["plant"]), prob(o["disease"]), prob(o["pest"])
        out.append({"agrumi": round(float(pp[agr].sum()), 4),
                    "malattia": [[DL[i], round(float(pd[i]), 3)] for i in np.argsort(-pd)[:3]],
                    "insetti": [[PE[i], round(float(pe[i]), 3)] for i in np.argsort(-pe)[:3]]})
        if n % 200 == 0:
            print("modello", n, len(paths), flush=True)
    return out


def main():
    modello = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/dev/shm/m28.onnx")
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    oss, foto = gia_presenti()
    af = ROOT / "data" / "external" / "cocciniglie_agrumi" / "candidati.json"
    if af.exists():  # già guardate nel giro AF
        testo = af.read_text(encoding="utf-8")
        oss.update(int(x) for x in re.findall(r'"osservazione":\s*"?(\d+)', testo))
        foto.update(int(x) for x in re.findall(r'"photo_id":\s*"?(\d+)', testo))
    gia = (oss, foto)
    print("osservazioni già presenti:", len(oss), "foto:", len(foto), flush=True)
    utenti, visti, cand = Counter(), set(), []
    for nome in SOLO_AGRUMI:
        tid, valido = taxon(nome, "species")
        cand += cerca({"taxon_id": tid}, 450, utenti, visti, gia) if tid else []
        print("specie", nome, valido, tid, len(cand), flush=True)
    for nome, rango in CON_PAROLE:
        tid, valido = taxon(nome, rango)
        if not tid:
            continue
        for q in PAROLE_AGRUMI:
            cand += cerca({"taxon_id": tid, "q": q}, 200, utenti, visti, gia)
        print("con parole", nome, valido, tid, len(cand), flush=True)
    citrus = taxon_id("Citrus", "genus")
    for q in PAROLE_AFIDI:
        cand += cerca({"taxon_id": citrus, "q": q}, 300, utenti, visti, gia)
        print("agrumi con", q, len(cand), flush=True)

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
    print("scaricate", len(cand), flush=True)
    paths = [str(ROOT / "data" / p["path"]) for p in cand]
    for p, sc in zip(cand, punteggi_clip(paths)):
        p["clip"] = round(sc, 4)
    for p, m in zip(cand, punteggi_modello(paths, modello)):
        if m:
            p.update(m)
    cand.sort(key=lambda p: -(p["clip"] + p.get("agrumi", 0)))
    json.dump(cand, open(OUT / "candidati.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("candidati", len(cand), "osservazioni", len({p["osservazione"] for p in cand}),
          "agrumi>=0.3", sum(p.get("agrumi", 0) >= 0.3 for p in cand), flush=True)
    print("FATTO import AV", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
