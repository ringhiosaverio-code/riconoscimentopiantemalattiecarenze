"""Esempi difficili di piante sane: foto di colture che il modello pubblicato dà per malate (giro AP).

Sul banco del pomodoro 6 piante sane su 22 finiscono "da confermare" con peronospora o accartocciamento giallo (fiori,
frutti verdi, piante intere: docs/miglioramento.md §40); sul banco degli agrumi 7 sane su 38 col greening. Le foto
che mancano sono proprio queste: colture sane fotografate come le fotografa un agricoltore, che il modello sbaglia.

Da iNaturalist, osservazioni nel Sud Italia e nel resto del Mediterraneo: di grado "ricerca" (solo piante
spontanee: pomodori inselvatichiti, vite) e "casual" (piante coltivate, --grado casual, metà delle osservazioni; la
coltura la conferma il controllo a vista), licenze CC0, CC BY, CC BY-NC; al massimo 2 osservazioni per autore e 2 foto per osservazione; escluse
le osservazioni e le foto già presenti in qualunque fonte e gli autori dei banchi di prova. Il modello web
pubblicato legge ogni foto (--ospite); sono candidate quelle in cui "pianta sana" vale meno di 0,5. Ogni candidata
si guarda a vista ed entra come "pianta sana" solo se non ha sintomi, insetti o danni visibili.

Uso: python scripts/sane_inat.py            -> data/external/sane_inat/candidate.json, foto in images/sane_inat/
     python scripts/sane_inat.py --solo citrus_limon,citrus_sinensis --vecchie   (aggiunge alle candidate)
     python scripts/sane_inat.py --ospite ONNX READERS
     python scripts/sane_inat.py --elenco DECISIONI.json -> data/external/sane_inat/elenco.json (importers.import_sane_inat)
DECISIONI.json: {photo_id: true/false} dal controllo a vista. Un autore su quattro va in prova, gli altri in train.
"""
import argparse
import hashlib
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import banco_agrumi as ba  # noqa: E402
from cerca_inat_sud import LUOGHI  # noqa: E402
from import_cocciniglie_agrumi import gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import get  # noqa: E402
from vite_inat import autori_banchi  # noqa: E402

OUT = ROOT / "data" / "external" / "sane_inat"
IMG = ROOT / "data" / "external" / "images" / "sane_inat"
LUOGO = LUOGHI["inat_sud"] + "," + LUOGHI["inat_med"]
# nome, rango (o id del taxon di iNaturalist), osservazioni da cercare, coltura del lettore. Su iNaturalist limone e
# arancio sono ibridi (Citrus × limon, Citrus × aurantium, che riunisce arancio dolce e amaro): si usa l'id
TAXA = [("Solanum lycopersicum", "species", 600, "solanum_lycopersicum"),
        ("Citrus × limon", 331124, 300, "citrus_limon"),
        ("Citrus × aurantium", 331122, 300, "citrus_sinensis"),
        ("Citrus deliciosa", "species", 200, "citrus_reticulata"),
        ("Vitis vinifera", "species", 300, "vitis_vinifera"),
        ("Capsicum annuum", "species", 200, "capsicum_annuum"),
        ("Solanum melongena", "species", 200, "solanum_melongena")]


def scarica(solo=None, vecchie=False, grado="research"):
    """solo: colture da cercare (le altre si saltano); vecchie: dalle osservazioni più vecchie (le più recenti del
    Sud e del Mediterraneo per gli agrumi sono già tutte usate dai giri precedenti). Le candidate già trovate restano."""
    OUT.mkdir(parents=True, exist_ok=True)
    IMG.mkdir(parents=True, exist_ok=True)
    gia, autori = gia_presenti(), autori_banchi()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), "autori dei banchi:", len(autori), flush=True)
    f_cand = OUT / "candidate.json"
    prima = json.load(open(f_cand, encoding="utf-8")) if f_cand.exists() else []
    visti, utenti, cand = {p["osservazione"] for p in prima}, Counter(p["user"] for p in prima), []
    for nome, rango, n, coltura in TAXA:
        if solo and coltura not in solo:
            continue
        if grado != "research":
            n = n // 2
        t = rango if isinstance(rango, int) else taxon_id(nome, rango)
        if not t:
            print("taxon non trovato", nome, flush=True)
            continue
        par = {"taxon_id": t, "quality_grade": grado, "place_id": LUOGO, **({"order": "asc"} if vecchie else {})}
        q = ba.cerca(par, n, utenti, visti, gia, autori, coltura)
        cand += q
        print(nome, len(q), flush=True)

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
        cand = prima + [p for p in ex.map(fetch, cand) if p]
    json.dump(cand, open(f_cand, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("foto", len(cand), Counter(p["tipo"] for p in cand), flush=True)


def ospite(onnx_path, readers_path):
    """Coltura e malattia lette dal modello web pubblicato (come il browser: foto + specchio)."""
    import numpy as np
    import onnxruntime as ort
    from PIL import Image
    readers = json.load(open(readers_path, encoding="utf-8"))
    so = ort.SessionOptions()
    so.intra_op_num_threads = 4
    s = ort.InferenceSession(onnx_path, so, providers=["CPUExecutionProvider"])
    heads = [o.name for o in s.get_outputs()]
    lab = {h: [c["label"] for c in readers[h]["classes"]] for h in heads if h in readers}
    sana = lab["disease"].index("healthy")
    mean = np.array([0.485, 0.456, 0.406], np.float32)
    std = np.array([0.229, 0.224, 0.225], np.float32)
    cand = json.load(open(OUT / "candidate.json", encoding="utf-8"))
    for k, p in enumerate(cand):
        if "p_sana" in p:
            continue
        try:
            im = Image.open(ROOT / "data" / p["path"]).convert("RGB")
        except Exception:  # noqa: BLE001
            p["coltura"], p["p_coltura"], p["malattia"], p["p_malattia"], p["p_sana"] = "", 0.0, "", 0.0, 1.0
            continue
        w, h = im.size
        m = min(w, h)
        im = im.crop(((w - m) // 2, (h - m) // 2, (w - m) // 2 + m, (h - m) // 2 + m)).resize((224, 224), Image.BILINEAR)
        a = ((np.asarray(im, np.float32) / 255 - mean) / std).transpose(2, 0, 1)
        out = dict(zip(heads, s.run(None, {"image": np.stack([a, a[:, :, ::-1]])})))
        pp, pd = out["plant"].mean(0), out["disease"].mean(0)
        p["coltura"], p["p_coltura"] = lab["plant"][int(pp.argmax())], round(float(pp.max()), 4)
        p["malattia"], p["p_malattia"] = lab["disease"][int(pd.argmax())], round(float(pd.max()), 4)
        p["p_sana"] = round(float(pd[sana]), 4)
        if k % 200 == 0:
            print("ospite", k, len(cand), flush=True)
            json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump(cand, open(OUT / "candidate.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    dubbie = [p for p in cand if p["p_sana"] < 0.5]
    print("foto lette malate (sana < 0,5):", len(dubbie), "su", len(cand), Counter(p["tipo"] for p in dubbie), flush=True)


def elenco(decisioni):
    d = json.load(open(decisioni, encoding="utf-8"))
    cand = json.load(open(OUT / "candidate.json", encoding="utf-8"))
    out = []
    for p in cand:
        if not d.get(str(p["photo_id"])):
            continue
        prova = int(hashlib.md5(p["user"].encode()).hexdigest(), 16) % 4 == 0
        out.append({"path": p["path"], "plant": p["tipo"], "split": "test" if prova else "train",
                    "photo_id": p["photo_id"], "osservazione": p["osservazione"], "user": p["user"],
                    "license": p["license"], "attribution": p["attribution"], "url": p["url"], "taxon": p["taxon"]})
    json.dump(out, open(OUT / "elenco.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("elenco", len(out), Counter((p["plant"], p["split"]) for p in out), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ospite", nargs=2, metavar=("ONNX", "READERS"))
    ap.add_argument("--elenco", metavar="DECISIONI")
    ap.add_argument("--solo", default="", help="colture da cercare, separate da virgole")
    ap.add_argument("--vecchie", action="store_true", help="dalle osservazioni più vecchie")
    ap.add_argument("--grado", default="research", help="casual: piante coltivate (su iNaturalist il grado "
                    "ricerca è solo per le piante spontanee: pomodori inselvatichiti, quasi nessun agrume)")
    a = ap.parse_args()
    if a.elenco:
        elenco(a.elenco)
    elif a.ospite:
        ospite(*a.ospite)
    else:
        scarica(set(a.solo.split(",")) - {""}, a.vecchie, a.grado)


if __name__ == "__main__":
    main()
