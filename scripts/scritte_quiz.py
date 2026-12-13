"""Foto del quiz con scritte, marchi, disegni o immagini al microscopio (CLIP ViT-B/32 LAION, zero-shot).

Per ogni foto del quiz: probabilità delle descrizioni "con scritte o marchio" e "non una foto di campo"
(microscopio, disegno, figura composta, coltura in piastra) contro le descrizioni di foto pulite di piante e insetti.
Le foto con i punteggi più alti si guardano a vista (scripts/fogli_quiz.py) prima di escluderle
(configs/quiz_esclusi.yaml).

Uso: python scripts/scritte_quiz.py USCITA.json [ELENCO.txt]   (ELENCO: solo queste foto, una per riga)
"""
import json
import sys
from pathlib import Path

import torch
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PULITE = ["a clean photo of a plant leaf", "a clean photo of a fruit", "a clean photo of an insect on a plant",
          "a clean photo of a caterpillar", "a clean photo of a crop field", "a clean photo of a tree",
          "a clean close-up photo of an insect", "a clean photo of a diseased leaf"]
SCRITTE = ["a photo with a watermark", "a photo with chinese characters written on it", "a stock photo with a watermark",
           "a photo with a website address written on it", "a photo with a text caption"]
ALTRO = ["a microscope image", "a drawing or illustration", "a figure with several panels labeled A B C",
         "a petri dish with a fungal culture", "a museum specimen pinned in a box", "a scanning electron microscope image"]


def main():
    import open_clip
    model, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
    tok = open_clip.get_tokenizer("ViT-B-32")
    model.eval()
    torch.set_num_threads(2)
    with torch.no_grad():
        t = model.encode_text(tok(PULITE + SCRITTE + ALTRO))
        t = t / t.norm(dim=-1, keepdim=True)
    imgs = sorted({q["img"] for q in json.load(open(ROOT / "app/data/quiz.json", encoding="utf-8"))})
    if len(sys.argv) > 2:  # solo le foto nuove
        imgs = sorted(set(imgs) & set(open(sys.argv[2], encoding="utf-8").read().split()))
    out = {}
    for i in range(0, len(imgs), 32):
        lotto = imgs[i:i + 32]
        x = torch.stack([pre(Image.open(ROOT / "app/quiz" / n).convert("RGB")) for n in lotto])
        with torch.no_grad():
            f = model.encode_image(x)
            f = f / f.norm(dim=-1, keepdim=True)
            p = (100.0 * f @ t.T).softmax(dim=-1)
        a, b = len(PULITE), len(PULITE) + len(SCRITTE)
        for n, pr in zip(lotto, p):
            out[n] = {"scritte": round(float(pr[a:b].sum()), 3), "altro": round(float(pr[b:].sum()), 3)}
    json.dump(out, open(sys.argv[1], "w"), indent=0)
    print(len(out), "foto")


if __name__ == "__main__":
    main()
