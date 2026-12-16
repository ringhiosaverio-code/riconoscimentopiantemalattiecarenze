"""Corsi di riconoscimento per la scheda "Corsi" dell'app: configs/corsi.yaml -> app/data/corsi.json.

Ogni corso raccoglie le classi del quiz (app/data/quiz.json) che rispettano la sua regola e le divide in lezioni.
Per ogni classe si sceglie una foto d'esempio tra quelle del quiz (prima le foto del Sud e della Calabria, poi
quelle su cui il modello non esita: le più tipiche) e un testo "cosa guardare" dalle schede del quiz
(app/data/quiz_tips.json) o dei lettori (app/data/readers.json). Le coppie che si confondono vengono da
quiz_tips.json. L'app (app/corsi.js) consiglia i corsi in base alle risposte sbagliate del quiz.

Uso: python scripts/corsi.py   (dopo build_web.py, che scrive quiz.json, quiz_tips.json e readers.json)
"""
import json
import re
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "app" / "data"
HEADS = ("plant", "disease", "pest", "deficiency")
MAX_GUARDA = 260

# causa delle classi di malattia senza causa nel lettore: dal regno della scheda iNaturalist o dal nome
REGNO = {"Fungi": "fungo", "Chromista": "fungo", "Bacteria": "batterio", "Viruses": "virus", "Orthornavirae": "virus"}
CAUSA_DAL_NOME = [(r"virus|mosaico", "virus"), (r"pseudomonas|batteri|xylella|erwinia", "batterio"),
                  (r"mal secco|peronospora|oidio|ruggine|marciume|muffa|ticchiolatura|antracnosi|alternari|monilia|"
                   r"bolla|cancro corticale|fumaggine|occhio di pavone", "fungo")]


def lista(x):
    return [] if x is None else (list(x) if isinstance(x, (list, tuple)) else [x])


def causa_di(label, nome, R, somm):
    c = next((x.get("cause") for x in R["disease"]["classes"] if x["label"] == label), None)
    if c:
        return c
    regno = (somm or {}).get("regno")
    if regno in REGNO:
        return REGNO[regno]
    for rx, causa in CAUSA_DAL_NOME:
        if re.search(rx, nome, re.I):
            return causa
    return ""


def guarda_di(head, label, R, T):
    sc = (T.get("schede") or {}).get(label) or {}
    testo = sc.get("guarda")
    if not testo:
        c = next((x for x in R.get(head, {}).get("classes", []) if x["label"] == label), None) or {}
        card = c.get("card") or {}
        testo = card.get("symptoms") or (T.get("deficiencies") or {}).get(label) or ""
    testo = re.sub(r"\s+", " ", testo or "").strip()
    if len(testo) > MAX_GUARDA:  # si taglia alla fine di una frase, o di una parola
        cut = testo[:MAX_GUARDA]
        k = cut.rfind(". ")
        testo = cut[:k + 1] if k > 80 else cut[:cut.rfind(" ")] + "…"
    return testo


def gruppi_di(piante, gruppi):
    return {g for g, rxs in gruppi.items() for p in piante if any(re.search(r, p) for r in rxs)}


def regola_ok(rule, c, gruppo=None):
    """La classe c rispetta la regola? testa, causa e coltura devono valere tutte; ordine/famiglia, nome ed
    etichetta sono alternative (se la classe ha ordine e famiglia e la regola li indica, decidono quelli)."""
    if not rule:
        return True
    if "testa" in rule and c["head"] not in lista(rule["testa"]):
        return False
    if "causa" in rule and c["causa"] not in lista(rule["causa"]):
        return False
    if "coltura" in rule and not (set(lista(rule["coltura"])) & (c["gruppi"] if gruppo is None else {gruppo})):
        return False
    chi = [k for k in ("ordine", "famiglia", "nome", "etichetta") if k in rule]
    if not chi:
        return True
    if c["label"] in lista(rule.get("etichetta")):
        return True
    tax = [k for k in ("ordine", "famiglia") if k in rule]
    if tax and (c["ordine"] or c["famiglia"]):
        return c["ordine"] in lista(rule.get("ordine")) or c["famiglia"] in lista(rule.get("famiglia"))
    return "nome" in rule and re.search(rule["nome"], c["nome"], re.I) is not None


def esempio(items, gruppo, gruppi):
    """Foto d'esempio: del gruppo di colture del corso se indicato; prima Sud e Calabria, poi la più tipica."""
    if gruppo:
        items = [q for q in items if any(re.search(r, q["plant"]) for r in gruppi[gruppo])] or items
    return min(items, key=lambda q: (0 if (q.get("sud") or q.get("cal")) else 1,
                                     q["d"] if q.get("d") is not None else 0.5, q["img"]))["img"]


def costruisci(cfg, Q, R, T):
    gruppi = cfg["gruppi_colture"]
    per = defaultdict(list)
    for q in Q:
        per[(q["head"], q["label"])].append(q)
    classi = {}
    for (head, label), items in per.items():
        somm = next((q["sum"] for q in items if q.get("sum")), {}) or {}
        nome = items[0]["name"]
        classi[f"{head}|{label}"] = {
            "head": head, "label": label, "nome": nome, "items": items,
            "causa": causa_di(label, nome, R, somm) if head == "disease" else "",
            "ordine": somm.get("ordine") or "", "famiglia": somm.get("famiglia") or "",
            "gruppi": gruppi_di({q["plant"] for q in items} | ({label} if head == "plant" else set()), gruppi),
            "sud": int(any(q.get("sud") or q.get("cal") for q in items)),
        }
    out_classi = {k: {"n": len(c["items"]), "sud": c["sud"], "guarda": guarda_di(c["head"], c["label"], R, T)}
                  for k, c in classi.items()}
    ordina = lambda ks: sorted(ks, key=lambda k: (-classi[k]["sud"], -len(classi[k]["items"]), classi[k]["nome"]))  # noqa: E731
    corsi = []
    for co in cfg["corsi"]:
        gruppo = co["membri"].get("coltura") if co["tipo"] == "coltura" else None
        membri = [k for k, c in classi.items() if regola_ok(co["membri"], c)]
        resto, lezioni = set(membri), []
        for le in co["lezioni"]:
            if "membri" in le:
                presi = [k for k in membri if k in resto and regola_ok(le["membri"], classi[k], gruppo)]
                resto -= set(presi)
            else:
                presi = []
            lezioni.append({"titolo": le["titolo"], "testo": lista(le.get("testo")),
                            "classi": [[k, esempio(classi[k]["items"], gruppo, gruppi)] for k in ordina(presi)]})
        if resto:
            lezioni.append({"titolo": "Altri casi", "testo": [], "classi": [
                [k, esempio(classi[k]["items"], gruppo, gruppi)] for k in ordina(resto)]})
        labels = {classi[k]["label"] for k in membri}
        coppie = [{"a": p["labels"][0], "b": p["labels"][1], "tip": p["tip"]}
                  for p in T.get("pairs", []) if p["labels"][0] in labels and p["labels"][1] in labels]
        piante = sorted({q["plant"] for k in membri for q in classi[k]["items"]
                         if any(re.search(r, q["plant"]) for r in gruppi[gruppo])}) if gruppo else None
        corsi.append({"id": co["id"], "tipo": co["tipo"], "titolo": co["titolo"], "breve": co["breve"],
                      "perche": co["perche"], "piante": piante, "lezioni": lezioni, "coppie": coppie,
                      "n_classi": len(membri),
                      "n_foto": sum(1 for k in membri for q in classi[k]["items"] if not piante or q["plant"] in piante)})
    return {"corsi": corsi, "classi": out_classi}


def main():
    cfg = yaml.safe_load(open(ROOT / "configs" / "corsi.yaml", encoding="utf-8"))
    Q = json.load(open(DATA / "quiz.json", encoding="utf-8"))
    R = json.load(open(DATA / "readers.json", encoding="utf-8"))
    T = json.load(open(DATA / "quiz_tips.json", encoding="utf-8"))
    out = costruisci(cfg, Q, R, T)
    json.dump(out, open(DATA / "corsi.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for co in out["corsi"]:
        print(f"{co['id']:14s} {co['n_classi']:4d} classi {co['n_foto']:5d} foto | " +
              ", ".join(f"{le['titolo']} ({len(le['classi'])})" for le in co["lezioni"] if le["classi"]))
    coperte = {c[0] for co in out["corsi"] for le in co["lezioni"] for c in le["classi"]}
    print(f"classi del quiz in almeno un corso: {len(coperte)} su {len(out['classi'])}")


if __name__ == "__main__":
    main()
