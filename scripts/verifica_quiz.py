"""Controlla con il modello dell'app le foto del quiz: trova quelle con l'etichetta probabilmente sbagliata.

Ogni foto del quiz (app/quiz/*.webp) passa dal modello in due viste, il quadrato centrale (come l'app) e la foto
intera con bordi grigi (come la vede chi fa il quiz). Per ogni foto si scrivono la probabilità della risposta del quiz
(la migliore delle due viste), le prime 3 risposte del modello e, per malattie e insetti, la probabilità della
coltura indicata. Le foto con la risposta del quiz poco probabile e un'altra risposta sicura sono le sospette, da
guardare a vista (scripts/fogli_quiz.py) prima di escluderle (configs/quiz_esclusi.yaml).

Uso: python scripts/verifica_quiz.py MODELLO.onnx READERS.json USCITA.jsonl   (riprendibile; THREADS, predefinito 3)
     python scripts/verifica_quiz.py --riassumi USCITA.jsonl [...]   -> configs/quiz_verifica.json: probabilità della
     risposta giusta per foto (per la difficoltà) e, per classe, le risposte che il modello confonde di più (per
     scegliere le risposte sbagliate del quiz tra quelle simili)
"""
import json
import os
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
import yaml
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
GRIGIO = (124, 116, 104)  # come i bordi della foto intera nell'app


def viste(p: Path) -> np.ndarray:
    im = Image.open(p).convert("RGB")
    w, h = im.size
    s = min(w, h)
    crop = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224), Image.BILINEAR)
    L = max(w, h)
    pad = Image.new("RGB", (L, L), GRIGIO)
    pad.paste(im, ((L - w) // 2, (L - h) // 2))
    pad = pad.resize((224, 224), Image.BILINEAR)
    return np.stack([((np.asarray(x, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1) for x in (crop, pad)])


def prob(v: np.ndarray) -> np.ndarray:
    if abs(v.sum() - 1) > 1e-3 or v.min() < 0:
        v = np.exp(v - v.max())
        v = v / v.sum()
    return v


def riassumi(files):
    """Probabilità della risposta giusta per foto e classi simili: per ogni classe del quiz, le altre classi a cui il
    modello dà più probabilità sulle sue foto, sommate nei due versi (A sembra B o B sembra A)."""
    from collections import defaultdict
    quiz = json.load(open(ROOT / "app/data/quiz.json", encoding="utf-8"))
    sin = {**(yaml.safe_load(open(ROOT / "configs/sinonimi_insetti.yaml")) or {}),
           **(yaml.safe_load(open(ROOT / "configs/sinonimi_malattie.yaml")) or {})}
    etichette = defaultdict(lambda: defaultdict(set))  # testa -> etichetta del modello -> etichette del quiz
    for q in quiz:
        etichette[q["head"]][q["label"]].add(q["label"])
        etichette[q["head"]][sin.get(q["label"], q["label"])].add(q["label"])
    p, conf = {}, defaultdict(lambda: defaultdict(float))
    for f in files:
        for l in open(f, encoding="utf-8"):
            r = json.loads(l)
            if "p" in r:
                p[r["img"] + "|" + r["head"]] = r["p"]
            for lab, pr in r.get("top", []):
                for ql in etichette[r["head"]].get(lab, ()):
                    if ql != r["label"]:
                        conf[(r["head"], r["label"])][ql] += pr
    simili = {}
    for (h, a), per in conf.items():
        tot = defaultdict(float, per)
        for b in list(per):
            tot[b] += conf.get((h, b), {}).get(a, 0)
        best = [b for b, v in sorted(tot.items(), key=lambda x: -x[1]) if v >= 0.05][:6]
        if best:
            simili[f"{h}|{a}"] = best
    for (h, b), per in conf.items():  # anche le classi che nessuno confonde verso di loro ricevono le simmetriche
        for a, v in per.items():
            k = f"{h}|{a}"
            if v >= 0.05 and b not in simili.get(k, []) and len(simili.get(k, [])) < 6:
                simili.setdefault(k, []).append(b)
    out = {"nota": "scripts/verifica_quiz.py --riassumi: p = probabilità della risposta giusta (foto|testa), "
                   "simili = risposte che il modello confonde di più, per classe del quiz",
           "p": dict(sorted(p.items())), "simili": dict(sorted(simili.items()))}
    json.dump(out, open(ROOT / "configs/quiz_verifica.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"foto con probabilità: {len(p)}, classi con risposte simili: {len(simili)}")


def main():
    if sys.argv[1] == "--riassumi":
        return riassumi(sys.argv[2:])
    model, readers, out = sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8")), Path(sys.argv[3])
    quiz = json.load(open(ROOT / "app/data/quiz.json", encoding="utf-8"))
    sin = {**(yaml.safe_load(open(ROOT / "configs/sinonimi_insetti.yaml")) or {}),
           **(yaml.safe_load(open(ROOT / "configs/sinonimi_malattie.yaml")) or {})}
    cls = {h: [c["label"] for c in readers[h]["classes"]] for h in ("plant", "disease", "deficiency", "pest") if h in readers}
    so = ort.SessionOptions()
    so.intra_op_num_threads = int(os.environ.get("THREADS", 3))
    s = ort.InferenceSession(model, so)
    names = [o.name for o in s.get_outputs()]
    fatte = set()
    if out.exists():
        fatte = {json.loads(l)["img"] for l in open(out, encoding="utf-8") if l.strip()}
    f = open(out, "a", encoding="utf-8")
    todo = [q for q in quiz if q["img"] not in fatte]
    print(f"foto del quiz: {len(quiz)}, da controllare {len(todo)}", flush=True)
    for k, q in enumerate(todo):
        try:
            x = viste(ROOT / "app/quiz" / q["img"])
        except OSError:
            continue
        o = dict(zip(names, s.run(None, {"image": x})))
        rec = {"img": q["img"], "head": q["head"], "label": q["label"], "plant": q.get("plant", "")}
        h = q["head"]
        if h in o:
            pv = [prob(v) for v in o[h]]
            m = (pv[0] + pv[1]) / 2
            lab = q["label"] if q["label"] in cls[h] else sin.get(q["label"], q["label"])
            if lab in cls[h]:
                i = cls[h].index(lab)
                rec["p"] = round(float(max(pv[0][i], pv[1][i])), 4)
            rec["top"] = [[cls[h][int(i)], round(float(m[i]), 4)] for i in np.argsort(-m)[:3]]
        if h != "plant" and "plant" in o and q.get("plant") in cls["plant"]:
            pv = [prob(v) for v in o["plant"]]
            i = cls["plant"].index(q["plant"])
            m = (pv[0] + pv[1]) / 2
            rec["p_coltura"] = round(float(max(pv[0][i], pv[1][i])), 4)
            rec["coltura_top"] = [cls["plant"][int(m.argmax())], round(float(m.max()), 4)]
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        f.flush()
        if k % 500 == 0:
            print(f"  {k}/{len(todo)}", flush=True)
    print("FATTO", flush=True)


if __name__ == "__main__":
    main()
