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
Stesse regole per configs/banco_colture.json (olivo, vite, pomodoro: §38), scritto in
data/processed/manifest_banco_colture.csv.
Uso: python scripts/giri/manifest_banco.py [banco_agrumi|banco_colture]
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main():
    nome = sys.argv[1] if len(sys.argv) > 1 else "banco_agrumi"
    voci = json.load(open(ROOT / "configs" / f"{nome}.json", encoding="utf-8"))
    out = ROOT / "data" / "processed" / f"manifest_{nome}.csv"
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
