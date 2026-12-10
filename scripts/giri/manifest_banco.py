"""Banco di prova degli agrumi (configs/banco_agrumi.json): foto di campo di iNaturalist con licenza aperta,
scelte a vista una per una (scripts/banco_agrumi.py per la ricerca). Solo per misurare: non entrano mai
nell'addestramento (osservazioni, foto e autori di agrumi dell'addestramento sono esclusi in partenza).
Scrive data/processed/manifest_banco_agrumi.csv (split test, fonte banco_agrumi) per scripts/giri/eval_web.py.

Etichette:
- colonie sulla pianta: la classe del danno (cocciniglie, cotonello, aleurodidi) o le mine della minatrice, più
  l'insetto quando il lettore degli insetti ha la specie;
- insetti singoli ben visibili: solo l'insetto;
- agrumi sani da vicino: "healthy" e la coltura quando la specie di iNaturalist corrisponde a una del lettore
  (Citrus × limon -> limone, Citrus deliciosa -> mandarino; Citrus × aurantium resta senza coltura: su
  iNaturalist unisce arancio dolce e amaro).
Uso: python scripts/giri/manifest_banco.py
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main():
    voci = json.load(open(ROOT / "configs" / "banco_agrumi.json", encoding="utf-8"))
    out = ROOT / "data" / "processed" / "manifest_banco_agrumi.csv"
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["path", "source", "split", "plant", "disease", "pest", "deficiency", "organ"])
        n = 0
        for v in voci:
            if (ROOT / "data" / v["path"]).exists():
                w.writerow([v["path"], v["fonte"], "test", v["pianta"], v["disease"], v["pest"], "", ""])
                n += 1
    print(out, n, "foto su", len(voci))


if __name__ == "__main__":
    main()
