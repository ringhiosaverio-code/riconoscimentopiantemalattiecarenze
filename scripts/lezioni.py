"""Video-lezioni (schemi animati) sulle piante, le malattie, gli insetti e sui prodotti: configs/lezioni_*.yaml + catalogo
+ corsi -> app/data/lezioni.json.

Le lezioni (testi, passi, domande, fonti) sono scritte a mano nei file per gruppo (configs/lezioni_piante.yaml,
lezioni_malattie.yaml, lezioni_insetti.yaml, lezioni_prodotti.yaml, lezioni_rame.yaml, lezioni_principi.yaml, lezioni_nutrienti.yaml, lezioni_calabria.yaml); le parti comuni (gruppi dell'elenco, glossario,
avvertenza) sono in configs/lezioni_comuni.yaml. I disegni animati sono in app/lezioni_scene*.js: ogni scena ha un numero
fisso di passi, che qui si controlla. I prodotti vengono dai dati dell'app, senza riscriverli:
- prodotti Gowan: app/data/catalogo.json (composizione, codici FRAC/IRAC, parole dell'azione, frasi dell'etichetta,
  rischio di resistenza del Disciplinare);
- prodotti Mormino e AIFAR: configs/difesa/altri_fornitori.yaml (agrofarmaci e concimi per le carenze).
Le regole che collegano un prodotto alle lezioni (per codice, per parola dell'azione, per carenza) e le lezioni ai corsi
sono in configs/lezioni_collegamenti.yaml. Una lezione può essere legata a un capitolo di un corso («capitoli»: corso e
titolo della lezione del corso) e a schede di specie («schede»): da lì vengono le foto e le classi collegate.

Uso: python scripts/lezioni.py   (dopo build_web.py, scripts/corsi.py e scripts/aggiorna_norme.py)
"""
import json
import re
import shutil
import subprocess
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
CFG = ROOT / "configs"
FILE_LEZIONI = ("lezioni_piante.yaml", "lezioni_malattie.yaml", "lezioni_insetti.yaml", "lezioni_prodotti.yaml",
                "lezioni_rame.yaml", "lezioni_principi.yaml", "lezioni_nutrienti.yaml", "lezioni_calabria.yaml")
FORNITORI = ("gowan", "mormino", "aifar")
NOME_FORNITORE = {"gowan": "Gowan", "mormino": "Mormino", "aifar": "AIFAR"}
CARENZE = {"carenza_di_ferro": "ferro", "carenza_di_magnesio": "magnesio", "carenza_di_zinco": "zinco",
           "carenza_di_manganese": "manganese", "carenza_di_calcio": "calcio", "carenza_di_azoto": "azoto",
           "carenza_di_potassio": "potassio", "sintomi_di_carenza": "microelementi (dopo l'analisi)"}


def leggi_yaml(nome):
    return yaml.safe_load(open(CFG / nome, encoding="utf-8"))


def normalizza_codice(c, prefisso="FRAC"):
    """'M01' -> 'FRAC M01'; 'FRAC P07' resta come lo scrive il catalogo ('FRAC P 07')."""
    c = re.sub(r"\s+", " ", c.strip())
    return c if re.match(r"(FRAC|IRAC) ", c) else f"{prefisso} {c}"


def slug(fornitore, nome):
    return fornitore + "-" + re.sub(r"[^a-z0-9]+", "-", nome.lower()).strip("-")


def passi_scene():
    """Numero di passi di ogni scena di app/lezioni.js (con node); None se node non c'è."""
    if shutil.which("node") is None:
        return None
    js = f"const L=require({json.dumps(str(APP / 'lezioni.js'))});console.log(JSON.stringify(L.passiScene()))"
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)


def collega(reg, codici, azione, con_codice=True, nome="", composizione=""):
    """Lezioni di un prodotto: prima quelle per nome o composizione (le più specifiche), poi per codice e per azione."""
    lez = []
    for r in reg.get("per_prodotto", []):
        if (not r.get("nome") or re.search(r["nome"], nome)) and (not r.get("composizione") or re.search(r["composizione"], composizione, re.I)):
            lez += r["lezioni"]
    for c in codici:
        lez += reg["codici"].get(c, [])
    for a in azione:
        lez += reg["azione"].get(a, [])
    if codici and con_codice:
        lez += reg["con_codice"]
    return lez


def prodotti_gowan(cat, reg):
    out = []
    for p in cat["prodotti"]:
        codici = [normalizza_codice(c) for c in (p.get("codici") or [])]
        azione = list(p.get("azione") or [])
        rischio = sorted({s["rischio"] for s in p.get("sostanze", []) if s.get("rischio")})
        out.append({"id": slug("gowan", p["nome"]), "fornitore": "gowan", "nome": p["nome"], "tipo": p.get("tipo") or "",
                    "composizione": p.get("composizione") or "", "codici": codici, "azione": azione, "rischio": rischio,
                    "citazioni": list(p.get("citazioni") or [])[:4], "pagina": p.get("pagina") or "",
                    "bio": bool(p.get("bio")), "_lez": collega(reg, codici, azione, nome=p["nome"], composizione=p.get("composizione") or "")})
    # concimi Gowan con una carenza precisa (i biostimolanti non hanno una lezione e non sono nell'elenco)
    for p in cat.get("nutrizionali", {}).get("prodotti", []):
        sit = p.get("situazioni") or []
        if not any(s.startswith("carenza") for s in sit):
            continue
        lez = reg["concimi"].get("carenza_di_" + sit[0].split("_", 1)[1], ["carenze_mobili"]) if "_" in sit[0] else ["carenze_mobili"]
        out.append({"id": slug("gowan", p["nome"]), "fornitore": "gowan", "nome": p["nome"], "tipo": p.get("tipo") or "",
                    "composizione": p.get("composizione") or "", "codici": [], "azione": [], "rischio": [],
                    "citazioni": [], "pagina": p.get("pagina") or "", "bio": False, "carenze": [x.split("_", 1)[1] for x in sit if x.startswith("carenza")],
                    "_lez": list(lez)})
    return out


def prodotti_altri(altri, reg):
    out, visti = [], {}
    for p in altri["agrofarmaci"]:
        codici = [normalizza_codice(c) for c in re.split(r"\s*\+\s*", p["frac"])]
        azione = ["contatto", "multisito"] if all(c.startswith("FRAC M") for c in codici) else []
        out.append({"id": slug(p["fornitore"], p["nome"]), "fornitore": p["fornitore"], "nome": p["nome"],
                    "tipo": "Agrofarmaco", "composizione": p["composizione"], "codici": codici, "azione": azione,
                    "rischio": [], "citazioni": [], "pagina": p.get("pagina") or "", "bio": False,
                    "bersagli": p.get("bersagli") or "", "_lez": collega(reg, codici, azione, nome=p["nome"], composizione=p["composizione"])})
    for chiave, lista in altri["concimi"].items():
        for p in lista:
            i = slug(p["fornitore"], p["nome"])
            if i not in visti:
                visti[i] = {"id": i, "fornitore": p["fornitore"], "nome": p["nome"], "tipo": "Concime",
                            "composizione": p.get("contenuto") or "", "codici": [], "azione": [], "rischio": [],
                            "citazioni": [], "pagina": p.get("pagina") or "", "bio": False, "carenze": [], "_lez": []}
                out.append(visti[i])
            visti[i]["carenze"].append(chiave.replace("carenza_di_", "")) if chiave.startswith("carenza_di_") else None
            visti[i]["_lez"] += reg["concimi"].get(chiave, [])
    return out


def prodotti_per_colture(prodotti, usi, altri, spec):
    """Id dei prodotti di una lezione per coltura («colture_prodotti» della lezione):
    - «etichetta»: colture come sono scritte negli impieghi dell'etichetta Gowan (app/data/difesa.json, «usi»): vale il prodotto che
      ha almeno un impiego su una di queste colture;
    - «gruppi»: gruppi di colture delle schede Mormino (chiavi di «dosi» in configs/difesa/altri_fornitori.yaml);
    - «extra»: nomi di prodotti (di qualunque fornitore) da aggiungere, ad esempio i concimi di una carenza tipica.
    Nessun prodotto è scritto a mano per colture che le sue schede non nominano: l'elenco nasce dai dati."""
    colture = {c.lower() for c in spec.get("etichetta", [])}
    gruppi = set(spec.get("gruppi", []))
    chi = {("gowan", u["prodotto"].lower()) for u in usi if u["coltura"].lower() in colture}
    chi |= {(p["fornitore"], p["nome"].lower()) for p in altri["agrofarmaci"] if gruppi & set(p.get("dosi", {}))}
    per_nome = {p["nome"].lower(): p["id"] for p in prodotti}
    extra = []
    for n in spec.get("extra", []):
        assert n.lower() in per_nome, ("prodotto che non c'è", n)
        extra.append(per_nome[n.lower()])
    return list(dict.fromkeys([p["id"] for p in prodotti if (p["fornitore"], p["nome"].lower()) in chi] + extra))


def leggi_lezioni():
    """Le lezioni di tutti i file per gruppo, nell'ordine dei file e, dentro ogni file, in quello in cui sono scritte."""
    out = []
    for f in FILE_LEZIONI:
        out += leggi_yaml(f)["lezioni"]
    return out


def collega_corsi(lz, corsi):
    """Capitoli e schede di una lezione -> (capitoli [corso, titolo, indice], schede, classi): i titoli devono esistere in
    app/data/corsi.json e le classi (head|label) si ricavano dal capitolo e dalle schede indicate."""
    per_id = {c["id"]: c for c in corsi["corsi"]}
    capitoli, classi = [], []
    for corso, titolo in lz.get("capitoli", []):
        assert corso in per_id, (lz["id"], corso)
        idx = [le["titolo"] for le in per_id[corso]["lezioni"]]
        assert titolo in idx, (lz["id"], "capitolo che non c'è nel corso", corso, titolo)
        capitoli.append([corso, titolo, idx.index(titolo)])
        classi += [c[0] for c in per_id[corso]["lezioni"][idx.index(titolo)]["classi"]]
    schede = list(lz.get("schede", []))
    extra = list(lz.get("classi", []))
    for k in schede + extra:
        assert k in corsi["classi"], (lz["id"], "classe che non c'è nei corsi", k)
    # se la lezione ha «schede» o «classi» (anche vuote) valgono solo quelle (un capitolo può contenere malattie con cicli
    # diversi); altrimenti la lezione riguarda tutte le classi dei suoi capitoli
    return capitoli, schede, list(dict.fromkeys(schede + extra)) if ("schede" in lz or "classi" in lz) else list(dict.fromkeys(classi))


def bilancia_risposte(lezioni):
    """Chi scrive le domande mette la risposta giusta dove vuole; qui si ruotano le opzioni (senza cambiarne l'ordine
    circolare) in modo che la risposta giusta cada a turno al 1º, 2º e 3º posto: scegliere sempre la prima non conviene.
    Cambia le lezioni sul posto; restituisce il numero di domande."""
    n = 0
    for lz in lezioni:
        for v in lz["verifica"]:
            k = len(v["opzioni"])
            assert 0 <= v["giusta"] < k and len(set(v["opzioni"])) == k, (lz["id"], v["domanda"])
            giro = (n % k - v["giusta"]) % k
            v["opzioni"] = v["opzioni"][-giro:] + v["opzioni"][:-giro] if giro else v["opzioni"]
            v["giusta"] = (v["giusta"] + giro) % k
            n += 1
    return n


def costruisci(comuni, lezioni, coll, cat, altri, corsi, scene=None, usi=None):
    ids = [lz["id"] for lz in lezioni]
    assert len(ids) == len(set(ids)), "id di lezione ripetuti"
    gruppi = [g["id"] for g in comuni["gruppi"]]
    reg = coll["regole_prodotti"]
    prodotti = prodotti_gowan(cat, reg) + prodotti_altri(altri, reg)
    for p in prodotti:
        if "chelati" in p["_lez"] and "chelat" not in (p["composizione"] + " " + p["tipo"]).lower():
            p["_lez"] = [i for i in p["_lez"] if i != "chelati"]  # ferro solfato e simili: non sono chelati
        ignote = set(p["_lez"]) - set(ids)
        assert not ignote, (p["nome"], ignote)
        p["lezioni"] = list(dict.fromkeys(p.pop("_lez")))  # in ordine di regola: la più specifica per prima
        if "carenze" in p:
            p["carenze"] = [CARENZE.get("carenza_di_" + c, c) for c in dict.fromkeys(p["carenze"])]
    prodotti.sort(key=lambda p: (FORNITORI.index(p["fornitore"]), p["nome"].lower()))
    # lezioni per coltura (gruppo «calabria»): i prodotti con un impiego su quelle colture, in coda alle loro lezioni
    if usi is None:
        usi = json.load(open(APP / "data" / "difesa.json", encoding="utf-8"))["usi"]
    per_id = {p["id"]: p for p in prodotti}
    for lz in lezioni:
        if lz.get("colture_prodotti"):
            for pid in prodotti_per_colture(prodotti, usi, altri, lz["colture_prodotti"]):
                if lz["id"] not in per_id[pid]["lezioni"]:
                    per_id[pid]["lezioni"].append(lz["id"])
    per_corso = {c: list(ls) for c, ls in coll["corsi_collegati"].items()}
    out = []
    bilancia_risposte(lezioni)
    for lz in lezioni:
        assert lz["gruppo"] in gruppi, (lz["id"], lz["gruppo"])
        if scene is not None:
            assert lz["scena"] in scene, f"scena «{lz['scena']}» non c'è in app/lezioni_scene*.js"
            assert len(lz["passi"]) == scene[lz["scena"]], (lz["id"], len(lz["passi"]), scene[lz["scena"]])
        capitoli, schede, classi = collega_corsi(lz, corsi)
        for c, _, _ in capitoli:
            per_corso.setdefault(c, [])
            if lz["id"] not in per_corso[c]:
                per_corso[c].append(lz["id"])
        out.append({**{k: v for k, v in lz.items() if k not in ("numeri_fonti", "colture_prodotti")}, "chiavi": list(lz.get("chiavi", [])), "capitoli": capitoli, "schede": schede, "classi": classi,
                    "prodotti": [p["id"] for p in prodotti if lz["id"] in p["lezioni"]]})
    for c, ls in per_corso.items():
        assert set(ls) <= set(ids), (c, set(ls) - set(ids))
    for lz in out:
        lz["corsi"] = [c for c, ls in per_corso.items() if lz["id"] in ls]
    # per ogni classe (malattia, insetto, carenza, coltura) le lezioni che la riguardano: prima quelle che la nominano
    # esplicitamente («schede»), poi quelle che la contengono per capitolo del corso, dalla più specifica alla più larga
    per_classe = {}
    for lz in out:
        for k in lz["classi"]:
            per_classe.setdefault(k, []).append(lz)
    per_classe = {k: [lz["id"] for lz in sorted(ls, key=lambda z: (k not in z["schede"], len(z["classi"])))]
                  for k, ls in sorted(per_classe.items())}
    return {"versione": comuni["versione"], "avvertenza": " ".join(comuni["avvertenza"].split()),
            "gruppi": comuni["gruppi"], "parole": comuni["parole"], "lezioni": out, "per_classe": per_classe,
            "prodotti": prodotti, "corsi": per_corso,
            "fornitori": {k: NOME_FORNITORE[k] for k in FORNITORI}}


def carica(cartella=None):
    """Tutto quello che serve a costruire i dati, letto dai file del repository."""
    cat = json.load(open(APP / "data" / "catalogo.json", encoding="utf-8"))
    corsi = json.load(open(APP / "data" / "corsi.json", encoding="utf-8"))
    return (leggi_yaml("lezioni_comuni.yaml"), leggi_lezioni(), leggi_yaml("lezioni_collegamenti.yaml"), cat,
            leggi_yaml("difesa/altri_fornitori.yaml"), corsi)


def main():
    d = costruisci(*carica(), passi_scene())
    json.dump(d, open(APP / "data" / "lezioni.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(d['lezioni'])} lezioni, {len(d['prodotti'])} prodotti")
    for lz in d["lezioni"]:
        print(f"  {lz['id']:18s} {lz['gruppo']:9s} {len(lz['passi'])} passi, {len(lz['prodotti']):2d} prodotti, {len(lz['classi']):2d} classi, corsi: {', '.join(lz['corsi'])}")
    sen = [p["nome"] for p in d["prodotti"] if not p["lezioni"]]
    print("prodotti senza lezione:", sen or "nessuno")


if __name__ == "__main__":
    main()
