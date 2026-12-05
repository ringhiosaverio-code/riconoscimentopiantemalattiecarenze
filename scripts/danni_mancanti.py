"""Danni mancanti: avversità del Disciplinare della Calabria che il modello riconosce solo dall'insetto (lettore
degli insetti) e non dal danno (lettore delle malattie). Nei campi si fotografa spesso il danno senza l'insetto:
mine nelle foglie, punture sui frutti, rosure nel legno. Se manca la classe del danno, l'app non può riconoscerlo.

Legge app/data/difesa.json (righe del Disciplinare collegate alle classi dei lettori) e configs/danni_mancanti.yaml
(elenco curato dei danni da aggiungere, con priorità e stato), e scrive docs/danni_mancanti.md.

Uso: python scripts/danni_mancanti.py
"""
import json
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


def main():
    D = json.load(open(ROOT / "app/data/difesa.json", encoding="utf-8"))
    readers = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    nomi = {c["label"]: c["name"] for c in readers["pest"]["classes"]}
    cfg = yaml.safe_load(open(ROOT / "configs/danni_mancanti.yaml", encoding="utf-8"))
    teste, insetti = defaultdict(set), defaultdict(set)
    for k, v in D["classi"].items():
        head, label = k.split("|", 1)
        for e in v.values():
            for i in e["r"]:
                teste[i].add(head)
                if head == "pest":
                    insetti[i].add(label)
    solo = [i for i in teste if teste[i] == {"pest"}]
    per_insetto = defaultdict(lambda: {"colture": set(), "avversita": set()})
    for i in solo:
        r = D["righe"][i]
        for lab in insetti[i]:
            per_insetto[lab]["colture"].add(r["coltura"].capitalize())
            per_insetto[lab]["avversita"].add(r["avversita"].strip())
    out = ["# Danni mancanti", "",
           "Generato da `scripts/danni_mancanti.py`. Righe del Disciplinare della Calabria (difesa integrata) che il "
           f"modello collega solo all'insetto e non a un danno visibile: {len(solo)} su {len(D['righe'])}.", "",
           "## Danni da aggiungere (elenco curato, `configs/danni_mancanti.yaml`)", "",
           "| Priorità | Danno | Insetti | Colture | Stato |", "|---|---|---|---|---|"]
    for d in sorted(cfg["danni"], key=lambda d: (d["priorita"], d["nome"])):
        out.append(f"| {d['priorita']} | {d['nome']} | {', '.join(nomi.get(x, x) for x in d['insetti'])} | "
                   f"{', '.join(d.get('colture', []))} | {d.get('stato', 'da fare')} |")
    out += ["", "## Tutti gli insetti del Disciplinare senza classe del danno", "",
            "| Insetto (lettore degli insetti) | Colture nel Disciplinare | Avversità |", "|---|---|---|"]
    for lab, x in sorted(per_insetto.items(), key=lambda t: (-len(t[1]["colture"]), t[0])):
        out.append(f"| {nomi.get(lab, lab)} | {', '.join(sorted(x['colture']))} | {'; '.join(sorted(x['avversita']))[:160]} |")
    (ROOT / "docs/danni_mancanti.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"righe solo con l'insetto: {len(solo)}; insetti: {len(per_insetto)}; danni curati: {len(cfg['danni'])}")


if __name__ == "__main__":
    main()
