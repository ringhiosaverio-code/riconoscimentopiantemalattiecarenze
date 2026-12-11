"""Foto di campo per le malattie del Sud più sbagliate dalla v26 (giro AO).

Sulle foto di campo di validazione e prova della v26 (docs/miglioramento.md §40) muffa grigia (73%), Sclerotinia
(70%), corineo (76%) e antracnosi da Colletotrichum (78%) sono fra le classi più sbagliate; rogna e occhio di
pavone dell'olivo e colpo di fuoco hanno poche foto di campo. Le osservazioni "ricerca" di iNaturalist sono quasi
tutte già usate (muffa grigia 216 su 224); restano molte osservazioni "da identificare" (needs_id): 1.295 di
muffa grigia, 1.809 di Colletotrichum, 1.677 di corineo.

Come per la vite (scripts/vite_inat.py): licenze CC0, CC BY, CC BY-NC; al massimo 2 osservazioni per autore e
2 foto per osservazione; escluse le osservazioni e le foto già presenti in qualunque fonte (compresi i candidati
dei banchi di prova) e gli autori dei banchi; CLIP (ViT-B/32) toglie le foto non di campo. Poi il modello web
pubblicato legge coltura e malattia di ogni foto (--ospite) e ogni foto si controlla a vista: le osservazioni
"da identificare" entrano solo se i sintomi tipici sono chiari.

Uso: python scripts/sud_inat.py            -> data/external/sud_inat/candidate.json, foto in images/sud_inat/
     python scripts/sud_inat.py --ospite ONNX READERS
     python scripts/sud_inat.py --elenco DECISIONI.json -> data/external/sud_inat/elenco.json (importers.import_sud_inat)
DECISIONI.json: {photo_id: true/false} dal controllo a vista. Un autore su quattro (scelto a caso, fisso) va in
prova, così si misura il guadagno su foto mai viste; gli altri in train.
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

OUT = ROOT / "data" / "external" / "sud_inat"
IMG = ROOT / "data" / "external" / "images" / "sud_inat"
# nome, rango, osservazioni da cercare, etichetta del lettore delle malattie
TAXA = [("Botrytis cinerea", "species", 350, "inat:botrytis_cinerea"),
        ("Colletotrichum", "genus", 350, "inat:colletotrichum"),
        ("Wilsonomyces carpophilus", "species", 300, "inat:wilsonomyces_carpophilus"),
        ("Sclerotinia sclerotiorum", "species", 200, "inat:sclerotinia_sclerotiorum"),
        ("Pseudomonas savastanoi", "species", 250, "inat:pseudomonas_savastanoi"),
        ("Venturia oleaginea", "species", 200, "inat:venturia_oleaginea"),
        ("Erwinia amylovora", "species", 150, "inat:erwinia_amylovora")]
POSITIVI = ["a leaf on the plant with disease spots", "a fruit on the plant with rot and grey mould",
            "a fruit with sunken dark lesions", "leaves with round spots and small holes",
            "an olive branch with galls or knots", "olive leaves with round dark spots",
            "a twig with dead brown leaves and a bent tip", "a plant stem with white cottony mould",
            "a close-up of a diseased plant in a field or garden"]


def scarica():
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    ba.POSITIVI = POSITIVI
    gia, autori = gia_presenti(), autori_banchi()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), "autori dei banchi:", len(autori), flush=True)
    visti, cand = set(), []
    for nome, rango, n, etichetta in TAXA:
        t = taxon_id(nome, rango)
        if not t:
            print("taxon non trovato", nome, flush=True)
            continue
        nuovi = []
        for grado in ("research", "needs_id"):
            q = ba.cerca({"taxon_id": t, "quality_grade": grado}, n - len(nuovi), Counter(), visti, gia, autori, etichetta)
            for p in q:
                p["grado"] = grado
            nuovi += q
        cand += nuovi
        print(nome, len(nuovi), Counter(p["grado"] for p in nuovi), flush=True)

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
    sc = ba.punteggi([str(ROOT / "data" / p["path"]) for p in cand])
    for p, s in zip(cand, sc):
        p["clip"] = round(s, 4)
    cand.sort(key=lambda p: -p["clip"])
    json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("candidate", len(cand), Counter(p["tipo"] for p in cand), flush=True)


def ospite(onnx_path, readers_path):
    """Coltura e malattia lette dal modello web pubblicato (come il browser: foto + specchio)."""
    import numpy as np
    import onnxruntime as ort
    from PIL import Image
    readers = json.load(open(readers_path, encoding="utf-8"))
    so = ort.SessionOptions()
    so.intra_op_num_threads = 2
    s = ort.InferenceSession(onnx_path, so, providers=["CPUExecutionProvider"])
    heads = [o.name for o in s.get_outputs()]
    lab = {h: [c["label"] for c in readers[h]["classes"]] for h in heads if h in readers}
    mean = np.array([0.485, 0.456, 0.406], np.float32)
    std = np.array([0.229, 0.224, 0.225], np.float32)
    cand = json.load(open(OUT / "candidate.json", encoding="utf-8"))
    for k, p in enumerate(cand):
        if "coltura" in p:
            continue
        try:
            im = Image.open(ROOT / "data" / p["path"]).convert("RGB")
        except Exception:  # noqa: BLE001
            p["coltura"], p["p_coltura"], p["malattia"], p["p_malattia"], p["p_tipo"] = "", 0.0, "", 0.0, 0.0
            continue
        w, h = im.size
        m = min(w, h)
        im = im.crop(((w - m) // 2, (h - m) // 2, (w - m) // 2 + m, (h - m) // 2 + m)).resize((224, 224), Image.BILINEAR)
        a = ((np.asarray(im, np.float32) / 255 - mean) / std).transpose(2, 0, 1)
        out = dict(zip(heads, s.run(None, {"image": np.stack([a, a[:, :, ::-1]])})))
        pp, pd = out["plant"].mean(0), out["disease"].mean(0)
        p["coltura"], p["p_coltura"] = lab["plant"][int(pp.argmax())], round(float(pp.max()), 4)
        p["malattia"], p["p_malattia"] = lab["disease"][int(pd.argmax())], round(float(pd.max()), 4)
        p["p_tipo"] = round(float(pd[lab["disease"].index(p["tipo"])]), 4)
        if k % 200 == 0:
            print("ospite", k, len(cand), flush=True)
            json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("malattia giusta per il modello:", sum(p.get("malattia") == p["tipo"] for p in cand), "su", len(cand), flush=True)


def elenco(decisioni):
    import hashlib
    d = json.load(open(decisioni, encoding="utf-8"))
    cand = json.load(open(OUT / "candidate.json", encoding="utf-8"))
    tieni = [p for p in cand if d.get(str(p["photo_id"]))]
    olivo = {"inat:pseudomonas_savastanoi", "inat:venturia_oleaginea"}
    out = []
    for p in tieni:
        prova = int(hashlib.md5(p["user"].encode()).hexdigest(), 16) % 4 == 0
        out.append({"path": p["path"], "tipo": p["tipo"], "split": "test" if prova else "train",
                    "plant": "olea_europaea" if p["tipo"] in olivo else "", "photo_id": p["photo_id"],
                    "osservazione": p["osservazione"], "user": p["user"], "license": p["license"],
                    "attribution": p["attribution"], "url": p["url"], "taxon": p["taxon"], "grado": p["grado"]})
    json.dump(out, open(OUT / "elenco.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("elenco", len(out), Counter((p["tipo"], p["split"]) for p in out), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ospite", nargs=2, metavar=("ONNX", "READERS"))
    ap.add_argument("--elenco", metavar="DECISIONI")
    a = ap.parse_args()
    if a.elenco:
        elenco(a.elenco)
    elif a.ospite:
        ospite(*a.ospite)
    else:
        scarica()


if __name__ == "__main__":
    main()
