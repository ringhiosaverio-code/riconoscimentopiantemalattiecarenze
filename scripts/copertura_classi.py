"""Controllo di copertura delle classi: per ogni malattia, danno o insetto quante foto di addestramento ci sono,
quante sono foto di campo, da quante fonti, su quali colture, e quanto il modello pubblicato le riconosce sulle
foto di campo di prova. Serve a trovare in anticipo i casi come la fumaggine (classe addestrata quasi solo su
foglie di mango e limoni ritagliati, che sugli agrumi in campo non veniva riconosciuta).

Una classe è "debole" se:
- ha meno di MIN_CAMPO foto di campo nel train (fonti con foto scattate in campo da persone diverse);
- oppure una sola fonte fa più del 70% delle sue foto;
- oppure una coltura del Sud a cui la classe si applica (crops in readers.json) ha meno di MIN_COLTURA foto;
- oppure sulle foto di campo di prova il modello pubblicato la riconosce meno di 6 volte su 10.

Uso: python scripts/copertura_classi.py [--manifest data/processed/manifest_v2_Z.csv] [--preds preds.jsonl]
Scrive docs/copertura_classi.md e configs/copertura_classi.json.
"""
import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
# fonti con foto di campo vere (persone diverse, sfondi e luci naturali); le altre sono dataset ripresi in
# condizioni uniformi (sfondo neutro, una sola campagna di raccolta) o foto da laboratorio
CAMPO = {"inat_calabria", "inat_sud", "inat_med", "inat_colture", "inatag", "observation", "bugwood", "danni",
         "verificate", "plantdoc", "plantwild", "diamos", "fieldvitis", "emiliaromagna", "letteratura", "contributi",
         "plantseg", "fumaggine", "arsac"}
MIN_CAMPO, MIN_COLTURA, MAX_QUOTA, MIN_RICHIAMO = 40, 10, 0.7, 0.6
# colture che contano di più per l'app (Calabria e Sud): una classe che le riguarda deve avere foto su quelle
SUD = {"citrus_limon", "citrus_sinensis", "citrus_reticulata", "olea_europaea", "vitis_vinifera", "solanum_lycopersicum",
       "capsicum_annuum", "solanum_melongena", "cynara_cardunculus", "ficus_carica", "prunus_persica", "prunus_avium",
       "actinidia_chinensis", "malus_domestica", "pyrus_communis", "cucurbita_pepo", "cucumis_sativus", "allium_cepa_tropea",
       "fragaria_ananassa", "castanea_sativa", "corylus_avellana", "prunus_dulcis", "lactuca_sativa", "brassica_oleracea_italica",
       "solanum_tuberosum", "phaseolus_vulgaris", "triticum_durum", "mangifera_indica"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="data/processed/manifest_v2_Z.csv")
    ap.add_argument("--preds", default=None, help="previsioni del modello pubblicato sul test (eval_web.py PREDS=...)")
    ap.add_argument("--readers", default="app/data/readers.json")
    args = ap.parse_args()
    readers = json.load(open(ROOT / args.readers))
    sin = {**yaml.safe_load(open(ROOT / "configs/sinonimi_malattie.yaml")), **yaml.safe_load(open(ROOT / "configs/sinonimi_insetti.yaml"))}
    canon = lambda l: sin.get(l, l)  # noqa: E731
    righe = []
    for head in ("disease", "pest"):
        info = {canon(c["label"]): c for c in readers[head]["classes"]}
        tot, campo, fonti, colture = Counter(), Counter(), defaultdict(Counter), defaultdict(Counter)
        for r in csv.DictReader(open(ROOT / args.manifest)):
            lab = canon(r.get(head) or "")
            if r["split"] != "train" or lab not in info:
                continue
            tot[lab] += 1
            fonti[lab][r["source"]] += 1
            if r["source"] in CAMPO:
                campo[lab] += 1
                if r["plant"]:
                    colture[lab][r["plant"]] += 1
        ric = defaultdict(lambda: [0, 0])
        if args.preds:
            for line in open(ROOT / args.preds if not args.preds.startswith("/") else args.preds):
                p = json.loads(line)
                if p.get("fonte") not in CAMPO or head not in p:
                    continue
                v = canon(p[head]["vera"])
                if v in info:
                    ric[v][1] += 1
                    ric[v][0] += int(canon(p[head]["top"][0][0]) == v)
        for lab, c in info.items():
            if lab in ("healthy",) or c.get("cause") == "sano":
                continue
            motivi = []
            n, nc = tot[lab], campo[lab]
            f1, q1 = (fonti[lab].most_common(1)[0] if fonti[lab] else ("-", 0))
            quota = q1 / n if n else 0
            sud = [k for k in (c.get("crops") or []) if k in SUD]
            hit, nt = ric[lab]
            sbaglia = nt >= 5 and hit / nt < MIN_RICHIAMO
            if sbaglia:
                motivi.append(f"riconosciuta {hit}/{nt} sulle foto di campo di prova")
            if nc < MIN_CAMPO:
                motivi.append(f"solo {nc} foto di campo")
            if n and quota > MAX_QUOTA and f1 not in CAMPO:
                motivi.append(f"{round(100 * quota)}% da {f1}")
            if 0 < len(c.get("crops") or []) <= 3:  # classe di poche colture: ognuna deve avere foto di campo
                poche = [k for k in sud if colture[lab][k] < MIN_COLTURA]
                if poche:
                    motivi.append("poche foto di campo su " + ", ".join(f"{k} ({colture[lab][k]})" for k in poche))
            elif sud:  # classe generica: foto di campo su almeno 3 colture del Sud
                viste = [k for k in sud if colture[lab][k] >= 5]
                if len(viste) < min(3, len(sud)):
                    motivi.append(f"foto di campo su {len(viste)} colture del Sud")
            # priorità 1: il modello la sbaglia già in campo; 2: riguarda colture del Sud; 3: le altre
            prio = 1 if sbaglia else (2 if sud or not c.get("crops") else 3)
            righe.append({"lettore": head, "classe": lab, "nome": c["name"], "train": n, "campo": nc, "fonte_principale": f1,
                          "quota": round(quota, 2), "colture_campo": dict(colture[lab].most_common(6)),
                          "prova_campo": [hit, nt], "motivi": motivi, "priorita": prio if motivi else None})
    deboli = [r for r in righe if r["motivi"]]
    # priorità: prima le classi che il modello sbaglia sulle foto di campo, poi quelle con meno foto di campo
    deboli.sort(key=lambda r: (r["priorita"], r["campo"]))
    json.dump(righe, open(ROOT / "configs/copertura_classi.json", "w"), ensure_ascii=False, indent=0)
    out = ["# Copertura delle classi", "",
           f"Generato da `scripts/copertura_classi.py` su `{args.manifest}`. Classi deboli: {len(deboli)} su {len(righe)}.",
           "", "Foto di campo = fonti con foto scattate in campo da persone diverse (iNaturalist, Bugwood, PlantDoc, "
           "osservazioni verificate...). Una classe è debole se ha meno di "
           f"{MIN_CAMPO} foto di campo, se una sola fonte non di campo fa più del {round(100 * MAX_QUOTA)}% delle foto, "
           f"se una coltura del Sud a cui si applica ha meno di {MIN_COLTURA} foto di campo o se il modello la "
           f"riconosce meno di {round(10 * MIN_RICHIAMO)} volte su 10 sulle foto di campo di prova.", "",
           "Priorità 1: il modello pubblicato la sbaglia già sulle foto di campo di prova. Priorità 2: riguarda colture "
           "del Sud (o tutte le colture). Priorità 3: le altre.", ""]
    for pr in (1, 2, 3):
      out += ["", f"## Priorità {pr} ({sum(r['priorita'] == pr for r in deboli)} classi)", "",
              "| Lettore | Classe | Train | Di campo | Fonte principale | Prova di campo | Perché è debole |", "|---|---|---|---|---|---|---|"]
      for r in [x for x in deboli if x["priorita"] == pr]:
        h, nt = r["prova_campo"]
        out.append(f"| {r['lettore']} | {r['nome']} | {r['train']} | {r['campo']} | {r['fonte_principale']} ({round(100 * r['quota'])}%) | "
                   f"{f'{h}/{nt}' if nt else '-'} | {'; '.join(r['motivi'])} |")
    (ROOT / "docs/copertura_classi.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"classi deboli: {len(deboli)} su {len(righe)}")
    for r in deboli[:40]:
        print(f"  {r['lettore']:7s} {r['nome'][:60]:60s} train={r['train']:5d} campo={r['campo']:4d}  {'; '.join(r['motivi'])}")


if __name__ == "__main__":
    main()
