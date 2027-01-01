"""Sezione «Cultivar»: unisce le cultivar scelte a mano (configs/cultivar_calabria.yaml, ognuna con le sue fonti), le 228 varietà
locali con foto dell'Atlante ARSSA (configs/cultivar_atlante_arssa.json, estratto con scripts/estrai_atlante_arssa.py) e le
sensibilità dell'olivo riassunte da OleaDB (configs/cultivar_oleadb.json, estratto con scripts/estrai_oleadb.py),
le cultivar di riferimento delle altre colture (configs/cultivar_riferimento.yaml) e i gradi di resistenza della vite
letti dal VIVC (configs/cultivar_vivc.json, estratto con scripts/estrai_vivc.py)
e scrive app/data/cultivar.json, che l'app legge (app/cultivar.js).

Regole che lo script fa rispettare: niente sensibilità senza fonte, niente fonte che non sia elencata, niente foto mancante,
niente zona o livello inventati. Dove le fonti non dicono nulla resta «nessun dato»: non si copia da altre cultivar.
"""
from __future__ import annotations

import json
import re
import statistics
import unicodedata
from pathlib import Path

import yaml

RADICE = Path(__file__).resolve().parents[1]
CONFIG = RADICE / "configs" / "cultivar_calabria.yaml"
CONFIG_RIF = RADICE / "configs" / "cultivar_riferimento.yaml"
ATLANTE = RADICE / "configs" / "cultivar_atlante_arssa.json"
OLEADB = RADICE / "configs" / "cultivar_oleadb.json"
VIVC = RADICE / "configs" / "cultivar_vivc.json"
FOTO = RADICE / "app" / "foto_cultivar"
USCITA = RADICE / "app" / "data" / "cultivar.json"

CREDITO_FOTO = ("Foto: ARSSA (oggi ARSAC), «Varietà locali di fruttiferi in Calabria – Atlante della Biodiversità»; "
                "riproduzione di schede e foto autorizzata dall'atlante citando la fonte.")

# sensibilità della cultivar, dalla più alta alla più bassa (l'app mostra prima i problemi più gravi)
LIVELLI = [
    ("molto_alta", "Molto sensibile", "rosso"),
    ("alta", "Sensibile", "rosso"),
    ("media", "Sensibilità media", "giallo"),
    ("variabile", "Tolleranza variabile", "giallo"),
    ("segnalata", "Problema segnalato", "grigio"),
    ("bassa", "Poco sensibile", "verde"),
    ("molto_bassa", "Resistente", "verde"),
    ("nessuna_segnalata", "Nessuna sensibilità segnalata", "verde"),
]
TIPI = ("malattia", "insetto", "clima", "carenza", "altro")
AMBITI = ("calabria", "riferimento")  # cultivar calabresi / cultivar di riferimento in Italia e nel mondo
ZONE_AREE = {"cosenza": "cosenza", "catanzaro_vibo_crotone": "cz_kr_vv", "reggio": "reggio"}
GRUPPI = ("Olivo", "Vite", "Agrumi", "Castagno", "Frutta", "Orto", "Cereali", "Altre")
MESI = ("gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre")

# colture dell'atlante: nome nella scheda -> chiave dell'app e gruppo
COLTURE_ATLANTE = {
    "Olivo": ("olivo", None), "Vite": ("vite", None), "Castagno": ("castagno", None), "Limone": ("limone", None),
    "Arancio": ("arancio", "Agrumi"), "Pero": ("pero", "Frutta"), "Melo": ("melo", "Frutta"), "Ciliegio": ("ciliegio", "Frutta"),
    "Susino": ("susino", "Frutta"), "Fico": ("fico", "Frutta"), "Pesco": ("pesco", "Frutta"), "Gelso": ("gelso", "Frutta"),
    "Fico d'India": ("fico_d_india", "Frutta"), "Sorbo": ("sorbo", "Frutta"), "Mandorlo": ("mandorlo", "Frutta"),
    "Amarena e visciolo": ("amarena_visciolo", "Frutta"), "Melograno": ("melograno", "Frutta"), "Giuggiolo": ("giuggiolo", "Frutta"),
    "Pero selvatico": ("pero_selvatico", "Frutta"), "Corbezzolo": ("corbezzolo", "Frutta"), "Gelsomino": ("gelsomino", "Altre"),
}
RICONOSCERE_ATLANTE = (
    "L'atlante descrive ogni varietà con frutto intero e tagliato e foglie accanto a un righello. Con queste foto, la zona, l'epoca "
    "di raccolta, la pezzatura e il sapore si restringe a poche varietà. Da una foto sola no: nella stessa zona lo stesso nome indica "
    "a volte varietà diverse, e la stessa varietà ha nomi diversi da paese a paese. Giudizio mio dalle schede, non misurato."
)
SERVE_ATLANTE = "Frutto intero e tagliato, foglie vicino a un righello, epoca di maturazione, zona e nome locale."

# OleaDB: descrittore -> (come si chiama nell'app, tipo). I nomi in italiano sono gli stessi delle schede scritte a mano,
# così le due fonti si uniscono sulla stessa riga.
OLEADB_STRESS = {
    "Bactrocera oleae": ("Mosca dell'olivo", "insetto"),
    "Prays oleae": ("Tignola dell'olivo", "insetto"),
    "Saissetia oleae": ("Cocciniglia mezzo grano di pepe", "insetto"),
    "Zeuzera pyrina": ("Rodilegno giallo", "insetto"),
    "Palpita unionalis": ("Margaronia dell'olivo", "insetto"),
    "Euphyllura olivina": ("Psilla dell'olivo", "insetto"),
    "Liothrips oleae": ("Tripide dell'olivo", "insetto"),
    "Phloeotribus scarabaeoides": ("Fleotribo (scolitide) dell'olivo", "insetto"),
    "Parlatoria oleae": ("Cocciniglia parlatoria", "insetto"),
    "Aspidiotus hederae": ("Cocciniglia dell'edera", "insetto"),
    "Aceria oleae": ("Acaro eriofide dell'olivo", "insetto"),
    "Meloidogyne incognita": ("Nematode galligeno (Meloidogyne incognita)", "altro"),
    "Meloidogyne javanica": ("Nematode galligeno (Meloidogyne javanica)", "altro"),
    "Meloidogyne arenaria": ("Nematode galligeno (Meloidogyne arenaria)", "altro"),
    "Meloidogyne hapla": ("Nematode galligeno (Meloidogyne hapla)", "altro"),
    "Pratylenchus vulnus": ("Nematode delle lesioni radicali (Pratylenchus vulnus)", "altro"),
    "Pratylenchus penetrans": ("Nematode delle lesioni radicali (Pratylenchus penetrans)", "altro"),
    "Tylenchulus semipenetrans": ("Nematode degli agrumi (Tylenchulus semipenetrans)", "altro"),
    "Spilocaea oleaginea": ("Occhio di pavone (cicloconio)", "malattia"),
    "Pseudomonas syringae": ("Rogna dell'olivo", "malattia"),
    "Verticillium dahliae": ("Verticillosi (Verticillium dahliae)", "malattia"),
    "Xylella fastidiosa": ("Xylella fastidiosa", "malattia"),
    "Gloeosporium olivarum": ("Lebbra (antracnosi, Gloeosporium)", "malattia"),
    "Gloeosporium olivae": ("Lebbra (antracnosi, Gloeosporium)", "malattia"),
    "Sooty moulds": ("Fumaggine", "malattia"),
    "Mycocentrospora cladosporioides": ("Cercosporiosi", "malattia"),
    "Armillariella mellea": ("Marciume radicale da Armillaria", "malattia"),
    "Rosellinia necatrix": ("Marciume radicale da Rosellinia", "malattia"),
    "Phytophthora Spp.": ("Marciumi radicali da Phytophthora", "malattia"),
    "Fomes fulvus": ("Carie del legno (Fomes fulvus)", "malattia"),
    "Camarosporium dalmaticum": ("Marciume dei frutti (Sphaeropsis, Camarosporium)", "malattia"),
    "Sphaeropsis dalmatica": ("Marciume dei frutti (Sphaeropsis, Camarosporium)", "malattia"),
    "Cold": ("Freddo", "clima"),
    "Drought": ("Siccità", "clima"),
    "High temperature": ("Temperature elevate", "clima"),
    "Wind": ("Vento", "clima"),
    "Salinity": ("Salinità", "altro"),
    "Iron chlorosis": ("Clorosi ferrica", "carenza"),
    "Calcareous soils": ("Terreni calcarei", "altro"),
    "Lime soil": ("Terreni calcarei", "altro"),
    "Acidic soils": ("Terreni acidi", "altro"),
}
LIV_OLEADB = {"High": "alta", "Medium": "media", "Low": "bassa"}
FAMIGLIA = {"molto_alta": "alta", "alta": "alta", "media": "media", "bassa": "bassa", "molto_bassa": "bassa"}
SCOPO_OLEADB = {"Oil": "olio", "Table": "da mensa", "Double-purpose": "olio e da mensa (doppia attitudine)", "Ornamental": "ornamentale"}
PAESI_IT = {"Italy": "Italia", "Spain": "Spagna", "Greece": "Grecia", "France": "Francia", "Portugal": "Portogallo", "Morocco": "Marocco",
            "Tunisia": "Tunisia", "Algeria": "Algeria", "Croatia": "Croazia", "Turkey": "Turchia", "Syria": "Siria", "Lebanon": "Libano",
            "Egypt": "Egitto", "Libya": "Libia", "Jordan": "Giordania", "Israel": "Israele", "Slovenia": "Slovenia", "Cyprus": "Cipro",
            "Albania": "Albania", "Malta": "Malta", "Argentina": "Argentina", "Australia": "Australia"}

# VIVC (vite): problema -> (come si chiama nell'app, tipo). Le righe del VIVC sono scelte in scripts/estrai_vivc.py.
VIVC_PROBLEMI = {
    "peronospora": ("Peronospora", "malattia"),
    "oidio": ("Oidio (mal bianco)", "malattia"),
    "botrite": ("Muffa grigia (botrite) del grappolo", "malattia"),
    "marciume_nero": ("Marciume nero (black rot)", "malattia"),
    "escoriosi": ("Escoriosi", "malattia"),
    "antracnosi": ("Antracnosi", "malattia"),
    "marciume_bianco": ("Marciume bianco", "malattia"),
}
COLORE_VIVC = {"NOIR": "nera", "BLANC": "bianca", "ROUGE": "rossa", "ROSE": "rosa", "GRIS": "grigia"}
PAESI_VIVC = {"FRANCE": "Francia", "ITALY": "Italia", "GERMANY": "Germania", "SPAIN": "Spagna", "GREECE": "Grecia", "PORTUGAL": "Portogallo",
              "UNITED STATES OF AMERICA": "Stati Uniti", "UNITED KINGDOM": "Regno Unito", "CENTRAL ASIA": "Asia centrale", "BALKAN": "Balcani",
              "AUSTRIA": "Austria", "SWITZERLAND": "Svizzera", "ROMANIA": "Romania", "HUNGARY": "Ungheria", "CROATIA": "Croazia"}

INSETTI = ("mosca", "cocciniglia", "cocciniglie", "afidi", "afide", "carpocapsa", "verme", "rodilegno", "tripidi", "minatrice", "psilla", "tignola")
MALATTIE = ("ticchiolatura", "monilia", "bolla", "oidio", "occhio di pavone", "ruggine", "ruggini", "cancro", "inchiostro", "impallinatura",
            "marciumi", "gommosi", "marciume")


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", (s or "").replace("\u2019", "'"))
    return re.sub(r"\s+", " ", "".join(c for c in s if not unicodedata.combining(c))).strip().lower()


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", norm(s)).strip("-")


def pulito(t: str) -> str:
    """Testo di una scheda senza righe di sottolineatura, trattini di a capo e spazi doppi."""
    t = re.sub(r"_{2,}", " ", t or "")
    t = re.sub(r"(\w)- (\w)", r"\1\2", t)
    return re.sub(r"\s+", " ", t).strip(" \t-–")


def maiuscola(t: str) -> str:
    return t[:1].upper() + t[1:] if t else t


# ------------------------------------------------------------------ periodi (fioritura e raccolta)
_DEC = r"(I{1,3}(?:-I{1,3})?)\s+decade\s+(?=[a-zà-ù])"


def _data(t: str) -> str:
    return re.sub(_DEC, r"\1 decade di ", pulito(t).rstrip(".,;"))


def _mesi_in(t: str) -> list[int]:
    t = norm(t)
    return [i + 1 for i, m in sorted(enumerate(MESI), key=lambda x: (t.find(x[1]) if x[1] in t else 99)) if m in t]


def periodo(testo: str) -> tuple[str, list[int]]:
    """Da «Inizio II decade ottobre fine I decade novembre» a («II decade di ottobre – I decade di novembre», [10, 11])."""
    t = pulito(re.sub(r"\((?:10% fiori aperti|inizio caduta petali)\)", " ", testo or "", flags=re.I))
    if not re.search("|".join(MESI + ("primavera", "estate", "autunno", "inverno")), norm(t)):
        return "", []
    pezzi = re.split(r"(?i)\binizio\b", t)[1:] or [t]
    righe, mesi = [], set()
    for p in pezzi:
        parti = re.split(r"(?i)\bfine\b", p, maxsplit=1)
        a, b = pulito(parti[0]), pulito(parti[1]) if len(parti) > 1 else ""
        extra = ""
        m = re.search(r"(?i)\becotipo\b", b)
        if m:
            b, extra = pulito(b[:m.start()]), pulito(b[m.start():])
        et = ""
        m = re.match(r"\(([^)]*)\)\s*(.*)$", a)
        if m:
            et, a = m.group(1), pulito(m.group(2))
        ma, mb = _mesi_in(a), _mesi_in(b)
        if ma and mb:
            i, j = ma[0], mb[-1]
            mesi.update(range(i, j + 1) if j >= i else list(range(i, 13)) + list(range(1, j + 1)))
        else:
            mesi.update(ma or mb)
        riga = _data(a) + (" – " + _data(b) if b else "")
        if extra:
            riga += "; " + extra[:1].lower() + _data(extra)[1:]
        if et:
            riga = et + ": " + riga
        if pulito(riga):
            righe.append(maiuscola(riga))
    return "; ".join(righe), sorted(mesi)


# ------------------------------------------------------------------ atlante
def _elenco(lista: list[str], togli: tuple[str, ...] = ()) -> list[str]:
    out = []
    for v in lista:
        v = pulito(v)
        v = re.sub(r"^altro\s+", "", v)
        if not v or v.lower() in togli or v.startswith(("è idoneo", "non è idoneo")):
            continue
        if v.startswith("Portinnesto"):
            v = "portinnesto"
        if v.startswith("sono presenti"):
            continue
        out.append(v.rstrip(",:"))
    return list(dict.fromkeys(out))


def dove_atlante(loc: str, comp: str) -> str:
    loc, comp = pulito(loc), pulito(comp)
    m = re.search(r"(?i)\bcomprensorio\b", comp)
    if m:  # nel modulo «località» e «comprensorio» stanno su righe affiancate: il testo dopo «comprensorio» è il comprensorio
        loc, comp = pulito(loc + " " + comp[:m.start()]), comp[m.end():]
    comp = pulito(re.sub(r"(?i)\(se piante pi\S* diffuse\)", " ", comp))
    loc = maiuscola(loc)
    if loc and comp:
        return f"{loc}; comprensorio: {comp}"
    return loc or maiuscola(comp)


def tipo_problema(p: str) -> str:
    k = norm(p)
    if any(x in k for x in INSETTI):
        return "insetto"
    if any(x in k for x in MALATTIE):
        return "malattia"
    return "altro"


def sens_atlante(r: dict) -> list[dict]:
    out = []
    ordine = {"scarsa": 0, "media": 1, "elevata": 2}
    sus = sorted((s for s in r.get("suscettibilita", []) if s in ordine), key=ordine.get)
    if sus:
        liv = {"scarsa": "bassa", "media": "media", "elevata": "alta"}[sus[-1]]
        out.append({"cosa": "Malattie e fitofagi in generale", "tipo": "altro", "livello": liv, "fonti": ["atlante"],
                    "nota": f"giudizio della scheda dell'atlante: suscettibilità «{sus[-1]}»"})
    chiave = pulito(r.get("malattie_chiave", ""))
    if chiave:
        if norm(chiave) in ("assenti", "nessuna", "nessuno", "assente"):
            out.append({"cosa": "Malattie e fitofagi principali", "tipo": "altro", "livello": "nessuna_segnalata", "fonti": ["atlante"],
                        "nota": "la scheda scrive «assenti»"})
        else:
            for p in re.split(r"\s*[,;]\s*|\s+-\s+|\s+e\s+(?=[a-z])", chiave):
                p = pulito(p)
                if p:
                    out.append({"cosa": maiuscola(p), "tipo": tipo_problema(p), "livello": "segnalata", "fonti": ["atlante"],
                                "nota": "indicato come problema principale nella scheda dell'atlante"})
    return out


def da_atlante(r: dict) -> dict:
    nome = maiuscola(pulito(r["nome"]).rstrip(".,"))
    if not nome:
        nome = f"{r['coltura']} ({pulito(r['localita'])}), scheda senza nome"
    sin = [maiuscola(pulito(s)) for s in re.split(r"\s+-\s+|[;,/]", pulito(r.get("sinonimi", ""))) if pulito(s)]
    carat = []
    for et, k in (("Portamento", "portamento"), ("Vigoria", "vigoria"), ("Uso", "uso"), ("Produttività", "produttivita"),
                  ("Pezzatura", "pezzatura"), ("Forma del frutto", "forma"), ("Sapore", "sapore")):
        v = _elenco(r.get(k, []))
        if v:
            carat.append([et, ", ".join(v)])
    for et, k in (("Buccia (colore di fondo)", "colore_buccia"), ("Sovracolore", "sovracolore"), ("Polpa", "colore_polpa")):
        v = pulito(r.get(k, ""))
        if v:
            carat.append([et, maiuscola(v)])
    fior, _ = periodo(r.get("fioritura", ""))
    racc, mesi = periodo(r.get("raccolta", ""))
    if fior:
        carat.append(["Fioritura", fior])
    if racc:
        carat.append(["Raccolta", racc])
    chiave, gruppo = COLTURE_ATLANTE[r["coltura"]]
    return {
        "id": f"atl-{r['pagina']}", "nome": nome, "sinonimi": sin, "coltura": chiave, "_gruppo": gruppo, "_nome_coltura": r["coltura"],
        "specie": r["specie"], "zone": [ZONE_AREE[r["area"]]], "dove": dove_atlante(r["localita"], r["comprensorio"]),
        "descrizione": "", "caratteri": carat, "mesi": mesi, "sens": sens_atlante(r), "fonti": ["atlante"],
        "giudizio": maiuscola(pulito(r.get("giudizio", ""))), "note": maiuscola(pulito(r.get("note", ""))),
        "foto": [f"atl/{f}" for f in r.get("foto", [])], "mini": f"atl/{r['miniatura']}" if r.get("miniatura") else "", "atlante": r["pagina"],
        "ambito": "calabria",
    }


# ------------------------------------------------------------------ unione
def _unisci_sens(curate: list[dict], atlante: list[dict]) -> list[dict]:
    """Le sensibilità scritte a mano hanno la precedenza: i «problemi segnalati» dell'atlante già coperti si tolgono."""
    testi = [norm(s["cosa"]) for s in curate]
    resto = [s for s in atlante if not (s["livello"] == "segnalata" and any(norm(s["cosa"]) in t for t in testi))]
    return [dict(s) for s in curate] + resto


# ------------------------------------------------------------------ OleaDB
def _it_paese(a: str) -> str:
    """«Calabria (Italy)» -> «Calabria (Italia)»."""
    m = re.match(r"^(.*)\s\(([^)]+)\)$", a)
    return f"{m.group(1)} ({PAESI_IT.get(m.group(2), m.group(2))})" if m else a


def _it_origine(a: str) -> str:
    """«Hills-near-Pistoia-(Italy)» -> «colline presso Pistoia (Italia)»; «ReggioCalabria» -> «Reggio Calabria»."""
    a = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", a).replace("-", " ").strip()
    a = re.sub(r"\s+\(", " (", a)
    a = re.sub(r"^Hills near ", "colline presso ", a)
    a = a.replace("Florence", "Firenze")
    return _it_paese(a)


def sens_oleadb(o: dict, fonte: str) -> list[dict]:
    """Un livello per problema, dalle segnalazioni che OleaDB riporta pubblicazione per pubblicazione (High, Medium, Low).
    Vale il livello detto da almeno il 60% delle pubblicazioni; se sono divise, «variabile». Il numero di pubblicazioni è
    sempre scritto: spesso si ripetono fra loro (stesso catalogo), quindi non sono prove indipendenti."""
    accumulo: dict[str, dict] = {}
    for d, cnt in o["stress"].items():
        if d not in OLEADB_STRESS:
            continue
        cosa, tipo = OLEADB_STRESS[d]
        a = accumulo.setdefault(cosa, {"tipo": tipo, "cnt": {"High": 0, "Medium": 0, "Low": 0}})
        for lv, n in cnt.items():
            a["cnt"][lv] += n
    out = []
    for cosa, a in accumulo.items():
        n = sum(a["cnt"].values())
        if not n:
            continue
        cima = max(a["cnt"], key=lambda k: (a["cnt"][k], k == "High"))
        livello = LIV_OLEADB[cima] if a["cnt"][cima] / n >= 0.6 else "variabile"
        parti = ", ".join(f"{a['cnt'][k]} «{LIV_OLEADB[k]}»" for k in ("High", "Medium", "Low") if a["cnt"][k])
        quante = "1 pubblicazione" if n == 1 else f"{n} pubblicazioni"
        nota = f"OleaDB riporta {quante} sulla sensibilità: {parti}." + (" Pareri divisi." if livello == "variabile" else "")
        out.append({"cosa": cosa, "tipo": a["tipo"], "livello": livello, "fonti": [fonte], "nota": nota, "n": n})
    return out


def _unisci_oleadb(curate: list[dict], nuove: list[dict]) -> list[dict]:
    """Le voci scritte a mano restano. Se OleaDB dice lo stesso (stessa fascia di livello) la sua fonte si aggiunge alla voce;
    se dice il contrario (alta contro bassa) restano tutte e due segnate «fonti discordanti»; negli altri casi le righe si affiancano."""
    out = [dict(s, fonti=list(s["fonti"])) for s in curate]
    for o in nuove:
        g = next((s for s in out if norm(s["cosa"]) == norm(o["cosa"]) and s["fonti"][0] != o["fonti"][0]), None)
        if g is None:
            out.append(o)
            continue
        fo, fg = FAMIGLIA.get(o["livello"]), FAMIGLIA.get(g["livello"])
        if g["livello"] == "segnalata":  # il problema era solo segnalato: OleaDB dà il grado
            g["livello"] = o["livello"]
            g["n"] = o.get("n", 0)
            g["fonti"] += o["fonti"]
            g["nota"] = " · ".join(x for x in (g.get("nota", ""), o["nota"]) if x)
        elif fo and fo == fg:
            g["fonti"] += o["fonti"]
            g["nota"] = " · ".join(x for x in (g.get("nota", ""), o["nota"]) if x)
            g["n"] = o.get("n", 0)
        elif {fo, fg} == {"alta", "bassa"}:
            g["discordante"] = o["discordante"] = True
            out.append(o)
        else:
            out.append(o)
    return out


def da_oleadb(o: dict, nome_oleadb: str) -> dict:
    """Dati di scheda (uso, dove, descrizione) ricavati da OleaDB per le cultivar che non li hanno scritti a mano."""
    uso = ""
    if o["scopo"]:
        tot = sum(o["scopo"].values())
        prima = max(o["scopo"], key=o["scopo"].get)
        uso = (SCOPO_OLEADB.get(prima, prima) if o["scopo"][prima] / tot >= 0.6
               else "le pubblicazioni non concordano: " + ", ".join(f"{SCOPO_OLEADB.get(k, k)} ({n})" for k, n in o["scopo"].items()))
    dove = ""
    if o["origine"]:
        dove = "Origine indicata in OleaDB: " + "; ".join(_it_origine(a) for a in o["origine"]) + "."
    desc = (f"OleaDB la registra in {o['paesi']} paesi ({o['aree']} aree di coltivazione) e la cita in {o['pubblicazioni']} pubblicazioni."
            if o["paesi"] else f"OleaDB la cita in {o['pubblicazioni']} pubblicazioni.")
    return {"uso": uso, "dove": dove, "descrizione": desc}


def livello_oiv(m: float) -> str:
    """Valore OIV da 1 a 9 (1 = resistenza molto bassa) -> livello di sensibilità. Nei casi di mezzo si sceglie il livello più cauto."""
    return "molto_alta" if m <= 1.5 else "alta" if m <= 3.5 else "media" if m <= 6.5 else "bassa" if m <= 8.5 else "molto_bassa"


def _num(x: float) -> str:
    return str(int(x)) if x == int(x) else str(x).replace(".", ",")


def sens_vivc(v: dict, fonte: str) -> list[dict]:
    """Un livello per malattia dalle osservazioni del VIVC (una per colonna/istituto; «6|7» = intervallo di una sola fonte).
    Vale la mediana di tutte le osservazioni (foglia, grappolo o tutti e due); se fra loro ci sono 4 o più punti di distanza, «variabile».
    Le note riportano i valori per organo, così chi legge vede da dove viene il livello."""
    out = []
    for chiave, (cosa, tipo) in VIVC_PROBLEMI.items():
        per_organo = v["valori"].get(chiave)
        if not per_organo:
            continue
        medie = [sum(c) / len(c) for oss in per_organo.values() for c in oss]
        m = statistics.median(medie)
        divisi = max(medie) - min(medie) >= 4
        parti = []
        for organo, oss in per_organo.items():
            testo = [f"{min(c)}-{max(c)}" if min(c) != max(c) else str(c[0]) for c in oss]
            cont = {t: testo.count(t) for t in dict.fromkeys(sorted(testo))}
            parti.append(f"{organo} " + ", ".join(t + (f" ×{n}" if n > 1 else "") for t, n in cont.items()))
        nota = "VIVC, valore OIV (1 = resistenza molto bassa, 9 = molto alta): " + "; ".join(parti) + "." + (" Valori molto diversi fra loro." if divisi else "")
        out.append({"cosa": cosa, "tipo": tipo, "livello": "variabile" if divisi else livello_oiv(m), "fonti": [fonte], "nota": nota, "n": len(medie)})
    return out


def da_vivc(v: dict, vid: str) -> dict:
    """Riga di descrizione ricavata dal VIVC per le cultivar che non l'hanno scritta a mano."""
    colore = COLORE_VIVC.get(v["colore"], v["colore"].lower())
    paese = PAESI_VIVC.get(v["origine"], v["origine"].title()) if v["origine"] else ""
    desc = f"Nel VIVC si chiama «{v['nome']}» (n. {vid}); uva {colore}" + (f", origine indicata: {paese}" if paese else "") + "."
    if not v["valori"]:
        desc += " Il VIVC non riporta gradi di resistenza per questa varietà."
    return {"descrizione": desc}


def carica_config() -> dict:
    """Il file delle cultivar calabresi e olivo più quello delle cultivar di riferimento delle altre colture (fonti e colture non si ripetono)."""
    cfg = yaml.safe_load(CONFIG.read_text(encoding="utf-8"))
    if CONFIG_RIF.exists():
        rif = yaml.safe_load(CONFIG_RIF.read_text(encoding="utf-8"))
        for chiave in ("fonti", "colture"):
            doppie = set(cfg[chiave]) & set(rif.get(chiave, {}))
            if doppie:
                raise ValueError(f"{chiave} scritte in tutti e due i file: {sorted(doppie)}")
            cfg[chiave] = cfg[chiave] | rif.get(chiave, {})
        for c in rif["cultivar"]:
            c.setdefault("ambito", "riferimento")
            c.setdefault("zone", [])
            c.setdefault("fonti", [])
        cfg["cultivar"] = cfg["cultivar"] + rif["cultivar"]
    return cfg


def costruisci() -> dict:
    cfg = carica_config()
    vivc = json.loads(VIVC.read_text(encoding="utf-8"))["cultivar"] if VIVC.exists() else {}
    fonti_vivc: dict[str, dict] = {}
    oleadb = json.loads(OLEADB.read_text(encoding="utf-8"))["cultivar"] if OLEADB.exists() else {}
    fonti_oleadb: dict[str, dict] = {}
    atlante = {r["pagina"]: da_atlante(r) for r in json.loads(ATLANTE.read_text(encoding="utf-8"))}
    usate: set[int] = set()
    cultivar: list[dict] = []
    for c in cfg["cultivar"]:
        rec = {"id": f"{c['coltura']}-{slug(c['nome'])}", "nome": c["nome"], "sinonimi": list(c.get("sinonimi", [])), "coltura": c["coltura"],
               "specie": "", "zone": list(c["zone"]), "dove": c.get("dove", ""), "uso": c.get("uso", ""), "descrizione": c.get("caratteri", ""),
               "caratteri": [], "mesi": [], "sens": [dict(s, fonti=list(s["fonti"])) for s in c.get("sens", [])], "fonti": list(c["fonti"]),
               "giudizio": "", "note": "", "foto": [], "mini": "", "atlante": 0, "ambito": c.get("ambito", "calabria")}
        if c.get("oleadb"):
            o = oleadb.get(c["oleadb"].upper())
            if o is None:
                raise ValueError(f"{rec['id']}: «{c['oleadb']}» manca in {OLEADB.name} (python scripts/estrai_oleadb.py --da-yaml)")
            fid = f"oleadb_{o['id']}"
            extra = da_oleadb(o, c["oleadb"])
            nuove = sens_oleadb(o, fid)
            if nuove or extra["uso"] or rec["ambito"] == "riferimento":
                fonti_oleadb[fid] = {"titolo": f"OleaDB (G. Bartolini, CNR-IBE): scheda «{c['oleadb'].title()}»", "url": o["url"]}
                for k in ("uso", "dove"):
                    if not rec[k]:
                        rec[k] = extra[k]
                if not rec["descrizione"]:
                    rec["descrizione"] = extra["descrizione"]
                rec["sens"] = _unisci_oleadb(rec["sens"], nuove)
                rec["fonti"] = list(dict.fromkeys(rec["fonti"] + [fid]))
        if c.get("vivc"):
            vid = str(c["vivc"])
            v = vivc.get(vid)
            if v is None:
                raise ValueError(f"{rec['id']}: il numero VIVC {vid} manca in {VIVC.name} (python scripts/estrai_vivc.py --da-yaml)")
            fid = f"vivc_{vid}"
            fonti_vivc[fid] = {"titolo": f"VIVC (Vitis International Variety Catalogue, JKI Geilweilerhof): «{v['nome']}» (n. {vid}), gradi di resistenza",
                               "url": f"https://www.vivc.de/index.php?r=passport%2Fdegreeresist&id={vid}"}
            if not rec["descrizione"]:
                rec["descrizione"] = da_vivc(v, vid)["descrizione"]
            rec["sens"] = _unisci_oleadb(rec["sens"], sens_vivc(v, fid))
            rec["fonti"] = list(dict.fromkeys(rec["fonti"] + [fid]))
        if c.get("atlante"):
            a = atlante[c["atlante"]]
            usate.add(c["atlante"])
            for k in ("specie", "caratteri", "mesi", "giudizio", "note", "foto", "mini", "atlante"):
                rec[k] = a[k]
            if a["dove"]:
                rec["dove"] = (rec["dove"] + " " if rec["dove"] else "") + f"Località indicata nell'atlante: {a['dove']}."
            rec["sens"] = _unisci_sens(rec["sens"], a["sens"])
            rec["fonti"] = list(dict.fromkeys(rec["fonti"] + a["fonti"]))
        cultivar.append(rec)
    nomi_coltura: dict[str, tuple[str, str]] = {}
    for a in atlante.values():
        if a["atlante"] in usate:
            continue
        nomi_coltura.setdefault(a["coltura"], (a["_nome_coltura"], a["_gruppo"]))
        cultivar.append({k: v for k, v in a.items() if not k.startswith("_")})
    colture = {}
    for k, v in cfg["colture"].items():
        colture[k] = {"nome": v["nome"], "gruppo": v["gruppo"], "fattibilita": v["fattibilita"], "riconoscere": v["riconoscere"],
                      "serve": v["serve"], "fonti": list(v.get("fonti", []))}
    for k, (nome, gruppo) in nomi_coltura.items():
        if k not in colture:
            colture[k] = {"nome": nome, "gruppo": gruppo or "Altre", "fattibilita": "media", "riconoscere": RICONOSCERE_ATLANTE,
                          "serve": SERVE_ATLANTE, "fonti": ["atlante"]}
    fonti = {k: dict(v) for k, v in cfg["fonti"].items()} | fonti_oleadb | fonti_vivc
    cultivar.sort(key=lambda r: (GRUPPI.index(colture[r["coltura"]]["gruppo"]), norm(colture[r["coltura"]]["nome"]), norm(r["nome"]), r["id"]))
    for k, v in colture.items():
        v["n"] = sum(1 for r in cultivar if r["coltura"] == k)
        v["n_foto"] = sum(1 for r in cultivar if r["foto"] and r["coltura"] == k)
    d = {
        "versione": 1, "zone": cfg["zone"], "credito_foto": CREDITO_FOTO,
        "livelli": [{"id": i, "etichetta": e, "tono": t} for i, e, t in LIVELLI],
        "gruppi": [g for g in GRUPPI if any(v["gruppo"] == g for v in colture.values())],
        "fonti": fonti, "colture": colture, "cultivar": cultivar,
        "conteggi": {"cultivar": len(cultivar), "di_riferimento": sum(1 for r in cultivar if r["ambito"] == "riferimento"),
                     "con_foto": sum(1 for r in cultivar if r["foto"]),
                     "con_sensibilita": sum(1 for r in cultivar if r["sens"]), "foto": sum(len(r["foto"]) for r in cultivar)},
    }
    verifica(d)
    return d


def verifica(d: dict) -> None:
    ids, liv = set(), {i for i, _, _ in LIVELLI}
    for k, v in d["colture"].items():
        if v["gruppo"] not in GRUPPI or v["fattibilita"] not in ("bassa", "media", "alta"):
            raise ValueError(f"coltura {k}: gruppo o fattibilità non validi")
        for f in v["fonti"]:
            if f not in d["fonti"]:
                raise ValueError(f"coltura {k}: fonte sconosciuta {f}")
    for f, v in d["fonti"].items():
        if not v.get("titolo") or not str(v.get("url", "")).startswith("https://"):
            raise ValueError(f"fonte {f}: titolo o indirizzo mancante")
    for r in d["cultivar"]:
        if r["id"] in ids:
            raise ValueError(f"id doppio: {r['id']}")
        ids.add(r["id"])
        if not r["nome"].strip() or r["coltura"] not in d["colture"]:
            raise ValueError(f"{r['id']}: nome o coltura non validi")
        if any(z not in d["zone"] for z in r["zone"]):
            raise ValueError(f"{r['id']}: zona sconosciuta")
        if r["ambito"] not in AMBITI:
            raise ValueError(f"{r['id']}: ambito non valido")
        if not r["fonti"] or any(f not in d["fonti"] for f in r["fonti"]):
            raise ValueError(f"{r['id']}: fonti mancanti o sconosciute")
        for s in r["sens"]:
            if s["livello"] not in liv or s["tipo"] not in TIPI or not s["cosa"].strip():
                raise ValueError(f"{r['id']}: sensibilità non valida {s}")
            if not s["fonti"] or any(f not in d["fonti"] for f in s["fonti"]):
                raise ValueError(f"{r['id']}: sensibilità senza fonte valida ({s['cosa']})")
        for f in r["foto"] + ([r["mini"]] if r["mini"] else []):
            if not (FOTO / f).is_file():
                raise ValueError(f"{r['id']}: foto mancante {f}")
        blob = json.dumps(r, ensure_ascii=False)
        if "___" in blob:
            raise ValueError(f"{r['id']}: resta una riga di sottolineatura")


def main() -> None:
    d = costruisci()
    USCITA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    c = d["conteggi"]
    print(f"{c['cultivar']} cultivar, {c['con_foto']} con foto ({c['foto']} foto), {c['con_sensibilita']} con sensibilità -> {USCITA}")


if __name__ == "__main__":
    main()
