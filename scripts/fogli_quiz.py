"""Fogli di provini delle foto del quiz da guardare a vista: 12 foto per foglio, numerate, con la risposta del quiz
e quella del modello sotto ogni foto.

Uso: python scripts/fogli_quiz.py ELENCO.json CARTELLA_USCITA
     ELENCO.json: lista di {"img": "qxxxx.webp", "testo": "riga 1\\nriga 2"}; i fogli si chiamano foglio_000.jpg, ...
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
LATO, COL, RIG, TESTO = 300, 4, 3, 46


def font(n):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf"):
        if Path(f).exists():
            return ImageFont.truetype(f, n)
    return ImageFont.load_default()


def main():
    elenco, out = json.load(open(sys.argv[1], encoding="utf-8")), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    F, Fn = font(13), font(22)
    per = COL * RIG
    for k in range(0, len(elenco), per):
        foglio = Image.new("RGB", (COL * LATO, RIG * (LATO + TESTO)), "white")
        d = ImageDraw.Draw(foglio)
        for j, e in enumerate(elenco[k:k + per]):
            x, y = (j % COL) * LATO, (j // COL) * (LATO + TESTO)
            try:
                im = Image.open(ROOT / "app/quiz" / e["img"]).convert("RGB")
                im.thumbnail((LATO - 6, LATO - 6))
                foglio.paste(im, (x + (LATO - im.width) // 2, y + (LATO - im.height) // 2))
            except OSError:
                pass
            d.rectangle([x + 2, y + 2, x + 40, y + 28], fill="black")
            d.text((x + 5, y + 3), str(k + j), fill="yellow", font=Fn)
            for r, riga in enumerate(e["testo"].split("\n")[:3]):
                d.text((x + 4, y + LATO + 1 + 15 * r), riga[:44], fill="black", font=F)
        foglio.save(out / f"foglio_{k // per:03d}.jpg", quality=80)
    print(f"{(len(elenco) + per - 1) // per} fogli in {out}")


if __name__ == "__main__":
    main()
