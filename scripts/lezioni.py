"""Lezioni sui prodotti e sugli schemi dei corsi: configs/lezioni_*.yaml + catalogo -> app/data/lezioni.json.

Le lezioni (testi, passi, domande, fonti) sono scritte a mano in configs/lezioni_prodotti.yaml e
configs/lezioni_capire.yaml; gli schemi animati sono in app/lezioni.js (ogni scena ha un numero fisso di passi, che qui
si controlla). I prodotti vengono dai dati dell'app, senza riscriverli:
- prodotti Gowan: app/data/catalogo.json (composizione, codici FRAC/IRAC, parole dell'azione, frasi dell'etichetta,
  rischio di resistenza del Disciplinare);
- prodotti Mormino e AIFAR: configs/difesa/altri_fornitori.yaml (agrofarmaci e concimi per le carenze).
Le regole che collegano un prodotto alle lezioni (per codice, per parola dell'azione, per carenza) sono in
configs/lezioni_collegamenti.yaml.

Uso: python scripts/lezioni.py   (dopo build_web.py e scripts/aggiorna_norme.py, che scrivono il catalogo)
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


def collega(reg, codici, azione, con_codice=True):
    lez = []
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
                    "bio": bool(p.get("bio")), "_lez": collega(reg, codici, azione)})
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
                    "bersagli": p.get("bersagli") or "", "_lez": collega(reg, codici, azione)})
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


def costruisci(prodotti_cfg, capire_cfg, coll, cat, altri, scene=None):
    lezioni = prodotti_cfg["lezioni"] + capire_cfg["lezioni"]
    ids = [lz["id"] for lz in lezioni]
    assert len(ids) == len(set(ids)), "id di lezione ripetuti"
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
    per_corso = coll["corsi_collegati"]
    out = []
    bilancia_risposte(lezioni)
    for lz in lezioni:
        if scene is not None:
            assert lz["scena"] in scene, f"scena «{lz['scena']}» non c'è in app/lezioni.js"
            assert len(lz["passi"]) == scene[lz["scena"]], (lz["id"], len(lz["passi"]), scene[lz["scena"]])
        out.append({**lz, "prodotti": [p["id"] for p in prodotti if lz["id"] in p["lezioni"]],
                    "corsi": [c for c, ls in per_corso.items() if lz["id"] in ls]})
    for c, ls in per_corso.items():
        assert set(ls) <= set(ids), (c, set(ls) - set(ids))
    return {"versione": prodotti_cfg["versione"], "avvertenza": " ".join(prodotti_cfg["avvertenza"].split()),
            "gruppi": prodotti_cfg["gruppi"], "parole": prodotti_cfg["parole"], "lezioni": out,
            "prodotti": prodotti, "corsi": per_corso,
            "fornitori": {k: NOME_FORNITORE[k] for k in FORNITORI}}


def main():
    cat = json.load(open(APP / "data" / "catalogo.json", encoding="utf-8"))
    altri = leggi_yaml("difesa/altri_fornitori.yaml")
    d = costruisci(leggi_yaml("lezioni_prodotti.yaml"), leggi_yaml("lezioni_capire.yaml"),
                   leggi_yaml("lezioni_collegamenti.yaml"), cat, altri, passi_scene())
    json.dump(d, open(APP / "data" / "lezioni.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(d['lezioni'])} lezioni, {len(d['prodotti'])} prodotti")
    for lz in d["lezioni"]:
        print(f"  {lz['id']:16s} {lz['gruppo']:9s} {len(lz['passi'])} passi, {len(lz['prodotti']):2d} prodotti, corsi: {', '.join(lz['corsi'])}")
    sen = [p["nome"] for p in d["prodotti"] if not p["lezioni"]]
    print("prodotti senza lezione:", sen or "nessuno")


if __name__ == "__main__":
    main()
