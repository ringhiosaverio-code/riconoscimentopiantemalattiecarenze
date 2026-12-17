"""Corsi di riconoscimento per la scheda "Corsi" dell'app: configs/corsi.yaml -> app/data/corsi.json.

Ogni corso raccoglie le classi del quiz (app/data/quiz.json) che rispettano la sua regola e le divide in lezioni.
Per ogni classe si sceglie una foto d'esempio tra quelle del quiz (prima le foto del Sud e della Calabria, poi
quelle su cui il modello non esita: le più tipiche) e un testo "cosa guardare" dalle schede del quiz
(app/data/quiz_tips.json) o dei lettori (app/data/readers.json). Le coppie che si confondono vengono da
quiz_tips.json. L'app (app/corsi.js) consiglia i corsi in base alle risposte sbagliate del quiz.

Ogni classe ha anche una scheda approfondita (configs/corsi_schede.yaml più le schede del quiz): organi e fasi
dell'anno per le colture, stadi e ciclo per insetti e acari, ciclo della malattia, fasi della coltura a rischio e
sintomi per organo per le malattie; i mesi in cui si vede al Sud (app/data/stagioni.json); e una galleria di foto per
vista (foglia, fiore, frutto, tronco... o uova, larva, pupa, adulto...), dalle foto del quiz e da quelle cercate
apposta per i corsi (configs/corsi_foto.json, scripts/corsi_foto.py), con la vista di configs/corsi_viste.json
(scripts/corsi_viste.py).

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
MAX_FOTO = 12      # foto nella galleria di una classe
PER_VISTA = 2      # foto per vista (es. 2 di uova, 2 di larva...)
ORDINE_VISTE = {
    "plant": ["piantina", "foglia", "fiore", "frutto", "tronco", "radice o tubero", "pianta intera"],
    "disease": ["foglia", "frutto", "ramo o tronco", "fiore", "radice o colletto", "pianta intera"],
    "pest": ["uova", "larva", "ninfa", "pupa", "adulto", "colonia", "danno"],
    "deficiency": ["foglia", "frutto", "pianta intera"],
}
STADI = [("uova", "Uova"), ("larva", "Larva"), ("ninfa", "Neanidi e ninfe"), ("pupa", "Pupa o crisalide"),
         ("adulto", "Adulto")]
ORGANI = [("foglia", "Sulla foglia"), ("frutto", "Sul frutto"), ("fiore", "Sul fiore"), ("germoglio", "Sul germoglio"),
          ("ramo", "Su rami e tronco"), ("pianta", "Sulla pianta intera")]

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


def righe(x):
    """Righe di testo; una coppia [etichetta, testo] resta coppia (l'app mette l'etichetta in grassetto)."""
    return [r if isinstance(r, list) else str(r) for r in lista(x) if r]


def sezioni(head, label, nome, somm, sch, extra, T):
    """Scheda approfondita della classe: elenco di [titolo, [righe]] nell'ordine in cui si legge."""
    out = []
    def add(titolo, x):  # noqa: E306
        r = righe(x)
        if r:
            out.append([titolo, r])
    if head == "plant":
        c = extra["colture"].get(label, {})
        for campo, titolo in (("portamento", "Portamento"), ("foglia", "Foglia"), ("fiore", "Fiore"), ("frutto", "Frutto"),
                              ("fusto", "Tronco o fusto"), ("radice", "Radici, tuberi, bulbi"),
                              ("fasi", "L'anno della coltura al Sud"), ("simili", "Con cosa si confonde")):
            add(titolo, c.get(campo))
        return out
    add("Che cos'è", sch.get("descrizione"))
    if head == "pest":
        fam = extra["stadi_famiglia"].get(somm.get("famiglia") or "", {})
        own = extra["insetti"].get(label, {})
        st = {**{k: v for k, v in fam.items() if k in dict(STADI)}, **(own.get("stadi") or {})}
        add("Gli stadi", [[t, st[k]] for k, t in STADI if st.get(k)])
        add("Ciclo", [extra["ordini"].get(somm.get("ordine") or "")] + [fam.get("ciclo"), sch.get("generazioni") and
                                                                          ["Generazioni", sch["generazioni"]]])
        add("Quando e dove guardare", own.get("quando") or fam.get("quando"))
    add("Cosa guardare", sch.get("guarda"))
    if head == "disease":
        m = extra["malattie"].get(label, {})
        gruppo = next((g for g in extra["fasi_gruppo"] if re.search(g["nome"], nome, re.I)), {})
        org = {**(gruppo.get("organi") or {}), **(m.get("organi") or {})}
        add("Sintomi per organo", [[t, org[k]] for k, t in ORGANI if org.get(k)])
        add("Ciclo della malattia", m.get("fasi") or gruppo.get("fasi"))
        add("Fasi della coltura a rischio", m.get("fenologia"))
    add("Danno", sch.get("danno"))
    add("Con cosa si confonde", sch.get("simili"))
    add("In Calabria", sch.get("calabria"))
    add("Difesa", sch.get("lotta"))
    if head == "deficiency":
        add("Come si corregge", (T.get("deficiencies") or {}).get(label) if not sch.get("guarda") else None)
    return out


def galleria(head, items, viste):
    """Foto per vista nell'ordine di ORDINE_VISTE, al massimo PER_VISTA per vista e MAX_FOTO in tutto; prima
    quelle del Sud e le più tipiche. Le foto senza vista riconosciuta completano solo una galleria corta."""
    per = defaultdict(list)
    for q in items:
        v = q.get("vista") or ((viste.get(q["img"]) or {}).get(head) or [None])[0]
        per[v].append(q)
    chiave = lambda q: (0 if (q.get("sud") or q.get("cal")) else 1, q["d"] if q.get("d") is not None else 0.5, q["img"])  # noqa: E731
    out, visti = [], set()
    for v in ORDINE_VISTE[head]:
        for q in sorted(per.get(v, []), key=chiave)[:PER_VISTA]:
            if q["img"] not in visti:
                visti.add(q["img"])
                out.append([q["img"], v, q["plant"]] + ([q["credit"]] if q.get("solo_corsi") else []))
    if len(out) < 4:
        for q in sorted(per.get(None, []), key=chiave):
            if len(out) >= 4:
                break
            if q["img"] not in visti:
                visti.add(q["img"])
                out.append([q["img"], "", q["plant"]])
    return out[:MAX_FOTO]


def costruisci(cfg, Q, R, T, extra=None, viste=None, foto=(), stagioni=None):
    gruppi = cfg["gruppi_colture"]
    extra = extra or {"colture": {}, "stadi_famiglia": {}, "ordini": {}, "insetti": {}, "malattie": {}, "fasi_gruppo": []}
    viste, stagioni = viste or {}, stagioni or {}
    sch_quiz = T.get("schede") or {}
    alias = T.get("alias") or {}
    per = defaultdict(list)
    for q in Q:
        per[(q["head"], q["label"])].append(q)
    foto_per = defaultdict(list)
    for f in foto:
        if f.get("img"):
            foto_per[(f["head"], f["label"])].append({**f, "solo_corsi": True})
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
    out_classi = {}
    for k, c in classi.items():
        h, lab = c["head"], c["label"]
        somm = next((q["sum"] for q in c["items"] if q.get("sum")), {}) or {}
        sch = sch_quiz.get(lab) or sch_quiz.get(alias.get(lab, "")) or {}
        o = {"n": len(c["items"]), "sud": c["sud"], "guarda": guarda_di(h, lab, R, T),
             "foto": galleria(h, c["items"] + foto_per.get((h, lab), []), viste),
             "sezioni": sezioni(h, lab, c["nome"], somm, sch, extra, T)}
        m = stagioni.get(k)
        if m and len(m) == 12:
            o["mesi"] = [round(float(x), 1) for x in m]
        out_classi[k] = o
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
    cfgdir = ROOT / "configs"
    leggi = lambda p, d: json.load(open(p, encoding="utf-8")) if p.exists() else d  # noqa: E731
    extra = yaml.safe_load(open(cfgdir / "corsi_schede.yaml", encoding="utf-8"))
    stag = leggi(DATA / "stagioni.json", {}).get("classi", {})
    out = costruisci(cfg, Q, R, T, extra, leggi(cfgdir / "corsi_viste.json", {}), leggi(cfgdir / "corsi_foto.json", []), stag)
    json.dump(out, open(DATA / "corsi.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for co in out["corsi"]:
        print(f"{co['id']:14s} {co['n_classi']:4d} classi {co['n_foto']:5d} foto | " +
              ", ".join(f"{le['titolo']} ({len(le['classi'])})" for le in co["lezioni"] if le["classi"]))
    coperte = {c[0] for co in out["corsi"] for le in co["lezioni"] for c in le["classi"]}
    print(f"classi del quiz in almeno un corso: {len(coperte)} su {len(out['classi'])}")
    C = out["classi"].values()
    print("foto nelle gallerie:", sum(len(c["foto"]) for c in C), "| classi con scheda approfondita:",
          sum(1 for c in C if len(c["sezioni"]) >= 3), "| con i mesi:", sum(1 for c in C if c.get("mesi")))


if __name__ == "__main__":
    main()
