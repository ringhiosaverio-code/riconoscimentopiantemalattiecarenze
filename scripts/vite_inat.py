"""Foto di campo delle malattie della vite per l'addestramento (giro AM).

Sul banco della vite (docs/miglioramento.md §38) il modello riconosce l'oidio 4 volte su 16 e l'erinosi 14 su 23:
l'oidio della vite aveva 409 foto di addestramento, quasi tutte di un solo dataset (agml_grape) e solo 18 di campo,
contro 2437 dell'oidio delle cucurbitacee; l'erinosi 190 foto di una sola fonte.

Osservazioni di iNaturalist con grado "ricerca" e licenza CC0, CC BY o CC BY-NC di oidio (Erysiphe necator),
erinosi (Colomerus vitis), marciume nero (Phyllosticta ampelicida) e peronospora (Plasmopara viticola), al massimo
2 osservazioni per autore e 2 foto per osservazione. Escluse le osservazioni e le foto già presenti in qualunque
fonte (compresi tutti i candidati dei banchi di prova) e gli autori dei banchi di olivo, vite e pomodoro, perché i
banchi restino indipendenti. CLIP (ViT-B/32) toglie le foto non di campo (microscopio, insetti su fondo bianco);
poi l'ospite si controlla con il lettore della coltura (scripts/vite_inat.py --ospite: deve essere vite) e a vista.

Uso: python scripts/vite_inat.py            -> data/external/vite_inat/candidate.json, foto in images/vite_inat/
     python scripts/vite_inat.py --ospite ONNX READERS -> aggiunge la coltura letta dal modello web a ogni foto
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
from banco_colture import COLTURE, NEGATIVI  # noqa: E402
from import_cocciniglie_agrumi import gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import get  # noqa: E402

OUT = ROOT / "data" / "external" / "vite_inat"
IMG = ROOT / "data" / "external" / "images" / "vite_inat"
TAXA = [("Erysiphe necator", "species", 700, "powdery_mildew_grapevine"),
        ("Colomerus vitis", "species", 600, "danno:erinosi_vite"),
        ("Phyllosticta ampelicida", "species", 400, "Grape___Black_rot"),
        ("Plasmopara viticola", "species", 500, "grapevine_downy_mildew")]


def autori_banchi():
    autori = set()
    for f in ("banco_colture.json", "banco_agrumi.json"):
        autori |= {str(v.get("autore", "")).lower() for v in json.load(open(ROOT / "configs" / f, encoding="utf-8"))}
    for f in (ROOT / "data" / "external").glob("banco_*/candidati.json"):
        autori |= {str(v.get("user", "")).lower() for v in json.load(open(f, encoding="utf-8"))}
    return autori - {""}


def scarica():
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    ba.POSITIVI, ba.NEGATIVI = COLTURE["vite"]["positivi"], NEGATIVI
    gia, autori = gia_presenti(), autori_banchi()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), "autori dei banchi:", len(autori), flush=True)
    utenti, visti, cand = Counter(), set(), []
    for nome, rango, n, etichetta in TAXA:
        t = taxon_id(nome, rango)
        if not t:
            print("taxon non trovato", nome, flush=True)
            continue
        nuovi = ba.cerca({"taxon_id": t, "quality_grade": "research"}, n, utenti, visti, gia, autori, etichetta)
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
            p["coltura"], p["p_coltura"] = "", 0.0
            continue
        w, h = im.size
        m = min(w, h)
        im = im.crop(((w - m) // 2, (h - m) // 2, (w - m) // 2 + m, (h - m) // 2 + m)).resize((224, 224), Image.BILINEAR)
        a = ((np.asarray(im, np.float32) / 255 - mean) / std).transpose(2, 0, 1)
        out = dict(zip(heads, s.run(None, {"image": np.stack([a, a[:, :, ::-1]])})))
        pp = out["plant"].mean(0)
        pd = out["disease"].mean(0)
        p["coltura"], p["p_coltura"] = lab["plant"][int(pp.argmax())], round(float(pp.max()), 4)
        p["p_vite"] = round(float(pp[lab["plant"].index("vitis_vinifera")]), 4)
        p["malattia"], p["p_malattia"] = lab["disease"][int(pd.argmax())], round(float(pd.max()), 4)
        if k % 200 == 0:
            print("ospite", k, len(cand), flush=True)
            json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("vite (>=0.5):", sum(p.get("p_vite", 0) >= 0.5 for p in cand), "su", len(cand), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ospite", nargs=2, metavar=("ONNX", "READERS"))
    a = ap.parse_args()
    if a.ospite:
        ospite(*a.ospite)
    else:
        scarica()


if __name__ == "__main__":
    main()
