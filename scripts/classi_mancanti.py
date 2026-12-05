"""Copertura del Disciplinare della Calabria: quali avversità l'app non sa riconoscere da una foto.

Per ogni riga del Disciplinare in vigore (configs/difesa/disciplinare_calabria_*.json, l'ultimo) controlla se è
collegata a una classe dei lettori (app/data/difesa.json). Le righe non collegate si dividono in:
- coltura mancante: la coltura non è tra quelle del lettore della coltura (src/plantcare/difesa.py, CROPS), quindi
  nessuna diagnosi può portare a quella riga anche se l'agente è riconosciuto;
- collegamento mancante: l'agente ha già una classe, ma la classe non è indicata per quella coltura;
- classe mancante: nessuna classe dei lettori riconosce l'agente (specie o genere).
Le classi mancanti si ordinano per importanza delle colture in Calabria e per visibilità del danno in una foto
(foglie, frutti, rami: sì; radici, terreno, nematodi, roditori: no).

Uso: PYTHONPATH=src python scripts/classi_mancanti.py
Scrive docs/classi_mancanti.md e configs/classi_mancanti.json.
"""
import difflib
import json
import re
from collections import defaultdict
from pathlib import Path

import yaml

from plantcare import difesa as df

ROOT = Path(__file__).resolve().parents[1]
# colture più diffuse in Calabria (superfici e valore: agrumi, olivo, vite, orticole, kiwi, drupacee, fragola, cipolla)
PRIMARIE = {"AGRUMI", "OLIVO", "VITE DA VINO", "VITE DA TAVOLA", "POMODORO IN PIENO CAMPO", "POMODORO IN COLTURA PROTETTA",
            "ACTINIDIA", "PESCO", "FRAGOLA UNIFERA E RIFIORENTE", "CIPOLLA", "MELANZANA", "PEPERONE", "CARCIOFO", "FICO",
            "CILIEGIO", "PATATA", "MANDORLO", "ALBICOCCO", "SUSINO", "NOCCIOLO", "MELOGRANO", "LATTUGA", "FINOCCHIO",
            "CAVOLO A INFIORESCENZA", "MELONE", "COCOMERO", "FAGIOLO", "FAGIOLINO", "MELO", "PERO"}
# danni che non si vedono in una foto della parte aerea (radici, terreno) o che non sono parassiti delle piante
NON_VISIBILI = re.compile(r"nematod|meloidog|globodera|pratylench|ditylench|elaterid|agriotes|limac|lumach|helix|cantareus|"
                          r"helicella|agriolimax|limax|roditor|tellur|moria delle piantine|chironom|cricotop|triops|vermi|"
                          r"pythium|rizoctonia|rhizoctonia|armillaria|rosellinia|radice suberosa|marciume radicale|"
                          r"marciumi radicali|carie|virosi dei cereali|nottue terricole|agrotis|scotia|delia platura|"
                          r"diabrotica|aspergillus|penicillium", re.I)
ANIMALI = re.compile(r"mosca|tignol|coccinigl|afid|acar|ragnet|tripid|thrips|cimic|nottu|piralid|minatric|cicalin|psill|"
                     r"oziorrinc|otiorrh|dorifor|carpocaps|cidia|rodileg|cotonell|margaron|fleotrib|cecidom|eriofid|aleurod|"
                     r"aleirod|tentred|punteruol|antonomo|capnode|capnodis|forficul|mirid|lygus|calocoris|empoasca|archips|"
                     r"argyrotaenia|eulia|operophtera|recurvaria|hoplocampa|dysaphis|aphis|aphys|myzus|hyalopterus|"
                     r"brachycaud|cavariella|hyadaphis|acyrthosiphon|acy rthosiphon|nasonovia|uroleucon|uro leucon|"
                     r"tetranych|tetranic|panonychus|eotetranych|eriophyes|eryophis|epitrimerus|calepitrimerus|phytocoptella|"
                     r"tarsonem|liriomyza|phyllotreta|curculio|cryptoblades|drepanothrips|taeniothrips|frankliniella|"
                     r"gortyna|depressaria|plusia|noctua|ostrinia|hypopta|virachola|oulema|hydrellia|fillossera|viteus|"
                     r"prays|brachycorynella|cacopsylla|cydia|insett", re.I)


# sinonimi e nomi del Disciplinare scritti in altro modo (agente -> nome usato dalle classi)
SINONIMI = {"coryneum beijerinkii": "wilsonomyces carpophilus", "coryneum beijerinckii": "wilsonomyces carpophilus",
            "coryneum bejerinckii": "wilsonomyces carpophilus", "coryneum beiyerinkii": "wilsonomyces carpophilus",
            "stigmina carpophila": "wilsonomyces carpophilus", "tarsonemus latus": "polyphagotarsonemus latus",
            "viteus vitifoliae": "viteus vitifoliae", "leveillula taurica": "phyllactinia taurica",
            "leivellula taurica": "phyllactinia taurica", "sphaerothec fuliginea": "podosphaera xanthii",
            "botriotinia fuckeliana": "botrytis cinerea", "fmv virus": "emaravirus fici", "plum pox": "plum pox virus",
            "puccinia ali": "puccinia allii", "erysiphe polygoni": "erysiphe pisi", "phytophtora *": "phytophthora *",
            "phytophthora ssp": "phytophthora *", "rizoctonia solani": "rhizoctonia solani", "aphys fabae": "aphis fabae"}
# righe con il solo nome italiano o con un nome vecchio: testo della riga -> agente usato dalle classi
NOMI = [(re.compile(r"nerume|ticchiolatura delle drupacee", re.I), "venturia carpophila"),
        (re.compile(r"cancro batterico delle drupacee|pv\.?\s*pruni", re.I), "xanthomonas arboricola"),
        (re.compile(r"fillossera", re.I), "viteus vitifoliae")]
# "Forficula sp.", "Agrotis sp.", "Cladosporium spp": il genere
GENERE_SP = re.compile(r"\b([A-Z][a-z]{3,})\s+spp?\b")
# sigle dei virus (CMV, ZYMV, ToMV, TSWV...) e quelle scritte in altro modo nel Disciplinare
SIGLA = re.compile(r"\b([A-Z][A-Za-z]{1,5})\b")
ALIAS_SIGLE = {"LeMV": "LMV", "TYLCD": "TYLCV", "TMV": "ToMV"}
# classi senza sigla nel nome (virosi della patata: PVY, PVX, PLRV...)
SIGLE_CLASSI = {"agml_potato:Virus": ["PVY", "PVX", "PLRV", "PVA", "PVS"]}


def sigle(testo):
    out = set()
    for s in SIGLA.findall(testo):
        s = ALIAS_SIGLE.get(s, s)
        if s[-1] in "VXY" and "V" in s and sum(ch.isupper() for ch in s) >= 2:
            out.add(s)
    return out


def classi_per_sigla(readers):
    out = {}
    for head in ("disease", "pest"):
        for c in readers[head]["classes"]:
            for s in sigle(c.get("name", "") + " " + str((c.get("card") or {}).get("agent", ""))):
                out.setdefault(s, (head, c["label"], c.get("name", c["label"])))
            for s in SIGLE_CLASSI.get(c["label"], []):
                out.setdefault(s, (head, c["label"], c.get("name", c["label"])))
    return out


def chiavi_classi(readers, syn):
    """Agenti (genere specie, minuscolo) riconosciuti da almeno una classe dei lettori di malattie e insetti."""
    out = {}
    def add(k, v):
        out.setdefault(k, [])
        if v not in out[k]:
            out[k].append(v)
    per_label = {}
    for head in ("disease", "pest"):
        for c in readers[head]["classes"]:
            v = (head, c["label"], c.get("name", c["label"]))
            per_label[c["label"]] = v
            paren = " ".join(re.findall(r"\(([^()]+)\)", c.get("name", "")))
            keys = df.class_keys(c["label"], paren, (c.get("card") or {}).get("agent"), syn)
            m = re.match(r"^(?:inat|bw|lit):([a-z]+)(?:_([a-z_\-]+))?$", c["label"])
            if m:
                keys.add(f"{m.group(1)} {m.group(2).replace('_', '-')}" if m.group(2) else f"{m.group(1)} *")
            for k in keys:
                add(k, v)
    # specie scaricate da iNaturalist per una classe che non ha il nome scientifico (configs/quiz_calabria.yaml)
    q = yaml.safe_load(open(ROOT / "configs/quiz_calabria.yaml", encoding="utf-8"))
    for e in q.get("addestramento_malattie", []):
        if e.get("classe") in per_label:
            t = e["taxon"].lower().split()
            add(" ".join(t[:2]) if len(t) > 1 else f"{t[0]} *", per_label[e["classe"]])
    return out


def classe_di(keys, coperte):
    keys = {SINONIMI.get(k, k) for k in keys}
    for k in keys:
        if k in coperte:
            return coperte[k]
    gen = {k.split()[0] for k in keys}
    for k, v in coperte.items():  # stesso genere (es. "botrytis *" nel Disciplinare, "botrytis cinerea" nel modello)
        if k.split()[0] in gen and (k.endswith(" *") or any(x.endswith(" *") for x in keys)):
            return v
    for k in keys:  # nomi scritti male nel Disciplinare (otiorrhynchus, tetranycus, siryngae, colletrotrichum...)
        if k.endswith(" *"):
            continue
        m = difflib.get_close_matches(k, [x for x in coperte if not x.endswith(" *")], n=1, cutoff=0.88)
        if m:
            return coperte[m[0]]
        g = difflib.get_close_matches(k.split()[0], [x.split()[0] for x in coperte if x.endswith(" *")], n=1, cutoff=0.88)
        if g:
            return coperte[g[0] + " *"]
    return None


def classe_dal_nome(avversita, readers, radice=True):
    """Righe con il solo nome italiano (es. "Cimice asiatica", "Fumaggine", "Cicaline spp"): classe con lo stesso nome
    o, per i gruppi al plurale (cicaline, nottue fogliari), con la stessa radice (cicalin-, nottu-). Con radice=False
    (la riga nomina specie che nessuna classe riconosce) vale solo il nome identico."""
    nome = re.sub(r"\s*\(.*", "", avversita).strip().lower()
    nome = re.sub(r"\s+spp?\.?$", "", nome).strip()
    if len(nome) < 5:
        return None
    p = nome.split()
    plurale = p[0][-1] in "ei" and len(p) <= 2
    rad = p[0][:-1] if p[0][-1] in "aeio" else p[0]
    for head in ("disease", "pest"):
        for c in readers[head]["classes"]:
            n = re.sub(r"\s*\(.*", "", c.get("name", "")).strip().lower()
            if n == nome or n.startswith(nome + " ") or (radice and plurale and len(rad) >= 5 and n.startswith(rad)):
                return [(head, c["label"], c.get("name", c["label"]))]
    return None


def main():
    syn = df._syn()
    disc = df.load_disciplinare(path=df.disciplinari()[-1])
    readers = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    D = json.load(open(ROOT / "app/data/difesa.json", encoding="utf-8"))
    collegate = {(r["coltura"], r["avversita"], r["pagina"]) for r in D["righe"]}
    sezioni = {s for secs, _ in df.CROPS.values() for s in secs}
    coperte = chiavi_classi(readers, syn)
    per_sigla = classi_per_sigla(readers)
    righe =[r for r in disc["righe"] if not r["avversita"].startswith("(***)")]
    stato = defaultdict(list)
    mancanti = defaultdict(lambda: {"colture": set(), "avversita": set(), "righe": 0})
    for r in righe:
        if (r["coltura"], r["avversita"], r["pagina"]) in collegate:
            stato["collegata"].append(r)
            continue
        keys = set(r.get("chiavi") or [])
        nominate = bool(keys)
        keys |= {a for rx, a in NOMI if rx.search(r["avversita"])}
        keys |= {g.lower() + " *" for g in GENERE_SP.findall(r["avversita"])}
        cl = ((classe_di(keys, coperte) if keys else None) or classe_dal_nome(r["avversita"], readers, radice=not nominate)
              or [per_sigla[s] for s in sorted(sigle(r["avversita"])) if s in per_sigla] or None)
        if r["coltura"] not in sezioni:
            stato["coltura mancante"].append(r)
        elif cl:
            stato["collegamento mancante"].append(r)
        else:
            stato["classe mancante"].append(r)
        if not cl:  # agente senza classe (anche sulle colture mancanti)
            nome = re.sub(r"\s+", " ", r["avversita"]).strip()
            chiave = ", ".join(sorted(keys)) if keys else re.sub(r"\s*\(.*", "", nome).strip().lower()
            m = mancanti[chiave]
            m["colture"].add(r["coltura"])
            m["avversita"].add(nome)
            m["righe"] += 1
    elenco = []
    for k, m in mancanti.items():
        testo = k + " " + " ".join(m["avversita"])
        visibile = not NON_VISIBILI.search(testo)
        prim = sorted(m["colture"] & PRIMARIE)
        tipo = "insetto o acaro" if ANIMALI.search(testo) else "malattia"
        prio = 1 if visibile and prim else (2 if visibile else 3)
        elenco.append({"agente": k, "tipo": tipo, "priorita": prio, "visibile": visibile, "righe": m["righe"],
                       "colture": sorted(m["colture"]), "colture_primarie": prim, "avversita": sorted(m["avversita"])[:4]})
    elenco.sort(key=lambda x: (x["priorita"], -len(x["colture_primarie"]), -x["righe"], x["agente"]))
    json.dump({"conteggi": {k: len(v) for k, v in stato.items()}, "mancanti": elenco},
              open(ROOT / "configs/classi_mancanti.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    colture_mancanti = sorted({r["coltura"] for r in stato["coltura mancante"]})
    out = ["# Avversità del Disciplinare della Calabria senza classe nel modello", "",
           "Generato da `scripts/classi_mancanti.py` sul Disciplinare in vigore "
           f"({disc.get('fonte', '')}, {disc.get('anno', '')}): {len(righe)} righe.", "",
           "| Stato della riga | Righe |", "|---|---|"]
    for k in ("collegata", "collegamento mancante", "coltura mancante", "classe mancante"):
        out.append(f"| {k} | {len(stato[k])} |")
    out += ["", "- **collegata**: la diagnosi porta alla riga del Disciplinare (difesa, sostanze, limiti);",
            "- **collegamento mancante**: l'agente ha una classe, ma non è indicata per quella coltura;",
            "- **coltura mancante**: la coltura non è nel lettore della coltura;",
            "- **classe mancante**: nessuna classe riconosce l'agente.", "",
            "## Colture del Disciplinare che il lettore della coltura non conosce", "", ", ".join(c.capitalize() for c in colture_mancanti), ""]
    for pr, tit in ((1, "Priorità 1: danno visibile in foto su colture principali della Calabria"),
                    (2, "Priorità 2: danno visibile in foto su altre colture"),
                    (3, "Priorità 3: danni su radici e terreno o non da foto (nematodi, elateridi, lumache, marciumi radicali)")):
        sel = [x for x in elenco if x["priorita"] == pr]
        out += [f"## {tit} ({len(sel)})", "", "| Agente | Tipo | Colture | Avversità nel Disciplinare |", "|---|---|---|---|"]
        for x in sel:
            out.append(f"| {x['agente']} | {x['tipo']} | {', '.join(c.capitalize() for c in x['colture'])} | {'; '.join(x['avversita'])[:150]} |")
        out.append("")
    (ROOT / "docs/classi_mancanti.md").write_text("\n".join(out), encoding="utf-8")
    print({k: len(v) for k, v in stato.items()})
    print("agenti senza classe:", len(elenco), {p: sum(x["priorita"] == p for x in elenco) for p in (1, 2, 3)})
    print("colture mancanti:", colture_mancanti)
    for x in elenco:
        if x["priorita"] == 1:
            print(f"  {x['agente'][:45]:45s} {x['tipo']:16s} {', '.join(x['colture_primarie'])[:70]}")


if __name__ == "__main__":
    main()
