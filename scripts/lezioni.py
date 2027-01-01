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
import sys
import zlib
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
CFG = ROOT / "configs"
sys.path.insert(0, str(ROOT / "scripts"))
import lezioni_voce  # noqa: E402

REPO_RAW = "https://raw.githubusercontent.com/ringhiosaverio-code/riconoscimentopiantemalattiecarenze"
FILE_LEZIONI = ("lezioni_piante.yaml", "lezioni_malattie.yaml", "lezioni_insetti.yaml", "lezioni_prodotti.yaml",
                "lezioni_rame.yaml", "lezioni_principi.yaml", "lezioni_nutrienti.yaml", "lezioni_calabria.yaml",
                "lezioni_leguminose.yaml", "lezioni_foraggere.yaml")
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


def credito_foto(c):
    """iNaturalist scrive «no rights reserved» per le foto CC0: lo scriviamo, perché ogni credito nomina la licenza."""
    return re.sub(r"^no rights reserved\b", "CC0 (nessun diritto riservato)", c)


def foto_lezione(gallerie):
    """Le foto di campo cercate per una lezione (vedi foto_di_campo) come le usa l'app: per ogni galleria titolo, tipo e le foto
    con percorso, etichetta, titoletto della fase, mese, luogo, credito (autore e licenza) e indirizzo della fonte:
    l'osservazione su iNaturalist oppure, per le foto da altre fonti, l'articolo o la pagina dell'EPPO."""
    out = []
    for g in gallerie:
        voci = [{"img": "foto_lezioni/" + v["img"], "e": v["e"], "g": v.get("g", ""), "m": v.get("m"),
                 "l": "fuori Italia" if v.get("l") == "estero" else v.get("l", ""), "c": credito_foto(v["c"]), "o": v.get("o") or f"https://www.inaturalist.org/observations/{v['oid']}", **({"n": v["n"]} if v.get("n") else {})} for v in g["voci"]]
        if voci:
            out.append({"id": g["id"], "titolo": g["titolo"], "tipo": g["tipo"], "nota": g.get("nota", ""), "voci": voci})
    return out


# ---- foto di esempio dai corsi (app/quiz): una per stadio dell'insetto o per organo della pianta
VISTA_NOME = {"uova": "Uova", "larva": "Larva", "ninfa": "Neanide o ninfa", "pupa": "Pupa", "adulto": "Adulto",
              "colonia": "Colonia", "danno": "Danno", "piantina": "Piantina", "foglia": "Foglia", "fiore": "Fiore",
              "frutto": "Frutto", "tronco": "Tronco o fusto", "ramo o tronco": "Ramo o tronco", "pianta intera": "Pianta intera",
              "radice o tubero": "Radici, tuberi, bulbi", "radice o colletto": "Radice o colletto", "": "Foto"}
ORDINE_VISTE = ["uova", "larva", "ninfa", "pupa", "adulto", "colonia", "danno", "piantina", "foglia", "fiore", "frutto",
                "ramo o tronco", "tronco", "radice o tubero", "radice o colletto", "pianta intera", ""]
# se di una specie si possono mostrare poche foto, prima queste viste
PRIORITA_VISTE = ["adulto", "larva", "ninfa", "danno", "colonia", "foglia", "frutto", "fiore", "ramo o tronco", "tronco",
                  "piantina", "pupa", "uova", "pianta intera", "radice o tubero", "radice o colletto", ""]
FOTO_PER_LEZIONE = 12
NOMI_PIANTE = {"solanum_lycopersicum": "pomodoro", "solanum_tuberosum": "patata", "capsicum_annuum": "peperone",
               "citrus_limon": "limone", "citrus_sinensis": "arancio", "zea_mays": "mais", "punica_granatum": "melograno"}


def carica_esempi():
    """Piano delle foto di esempio e dati delle foto dei corsi: credito, indirizzo dell'osservazione, nome italiano."""
    piano = leggi_yaml("lezioni_foto_esempi.yaml")
    info, nomi = {}, {}
    quiz = json.load(open(APP / "data" / "quiz.json", encoding="utf-8"))
    cf = json.load(open(CFG / "corsi_foto.json", encoding="utf-8")) if (CFG / "corsi_foto.json").exists() else []
    for x in quiz + [y for y in cf if y.get("img")]:
        info.setdefault(x["img"], {"c": x.get("credit", ""), "o": x.get("obs", "")})
        nomi.setdefault(x["head"] + "|" + x["label"], x.get("name", ""))
    return {"piano": piano, "info": info, "nomi": nomi}


def classe_per_nome(classi, nome):
    """La classe dei corsi con quel nome: «testa|etichetta» oppure solo l'etichetta, se è una sola."""
    if nome in classi:
        return nome
    trovate = [k for k in classi if k.split("|", 1)[1] == nome]
    assert len(trovate) == 1, f"classe «{nome}»: {len(trovate)} corrispondenze"
    return trovate[0]


def foto_esempi_classe(classe, info, quante):
    """Fino a `quante` foto di una classe: una per vista (stadio o organo), prima le viste che servono di più, prima le foto
    di iNaturalist (di campo); mai le foto di IP102 («solo per uso accademico») né quelle senza credito."""
    per_vista = {}
    for f in classe.get("foto", []):
        c = (f[3] if len(f) > 3 and f[3] else "") or info.get(f[0], {}).get("c", "")
        if not c or "solo per uso accademico" in c:
            continue
        per_vista.setdefault(f[1] or "", []).append((0 if "iNaturalist" in c else 1, f, c))
    viste = sorted(per_vista, key=lambda v: PRIORITA_VISTE.index(v) if v in PRIORITA_VISTE else 99)
    scelte = []
    for giro in range(quante):  # un giro per ogni foto in più della stessa vista, solo se le viste sono meno delle foto volute
        for v in viste:
            if len(scelte) >= quante:
                break
            cand = sorted(per_vista[v], key=lambda x: x[0])
            if len(cand) > giro:
                scelte.append((v, cand[giro][1], cand[giro][2]))
    scelte.sort(key=lambda x: (ORDINE_VISTE.index(x[0]) if x[0] in ORDINE_VISTE else 99))
    return scelte


def galleria_esempi(lezione_id, esempi, corsi, escludi=()):
    """La galleria «Foto di campo di esempio» di una lezione, dalle classi indicate in configs/lezioni_foto_esempi.yaml."""
    nomi_classi = esempi["piano"].get(lezione_id)
    if not nomi_classi:
        return None
    classi = corsi["classi"]
    chiavi = [classe_per_nome(classi, n) for n in nomi_classi]
    quante = max(2, min(6, FOTO_PER_LEZIONE // len(chiavi)))
    voci = []
    for k in chiavi:
        testa = k.split("|", 1)[0]
        for v, f, c in foto_esempi_classe(classi[k], esempi["info"], quante + len(escludi)):
            if str(esempi["info"].get(f[0], {}).get("o", "")).rsplit("/", 1)[-1] in escludi:
                continue  # la stessa osservazione è già in una galleria nuova della lezione
            if sum(1 for x in voci if x["g"] == esempi["nomi"].get(k, k)) >= quante:
                break
            e = VISTA_NOME.get(v, v.capitalize())
            # «su pomodoro» solo se lo dice la fonte: nelle foto di iNaturalist la pianta registrata è la coltura della
            # specie, non quella fotografata (un afide del pomodoro può stare su un fiore ornamentale)
            if testa in ("pest", "disease") and len(f) > 2 and f[2] and "iNaturalist" not in c:
                e += " su " + NOMI_PIANTE.get(f[2], f[2])
            o = esempi["info"].get(f[0], {}).get("o", "")
            voci.append({"img": "quiz/" + f[0], "e": e, "g": esempi["nomi"].get(k, k), "m": None, "l": "", "c": credito_foto(c),
                         "o": o if str(o).startswith("http") else ""})
    if not voci:
        return None
    return {"id": "esempi", "titolo": "Foto di campo di esempio", "tipo": "esempi",
            "nota": "Dalle foto dei corsi dell'app: osservazioni di iNaturalist, Bugwood, EPPO e dataset aperti, con autore e licenza sotto ogni foto.",
            "voci": voci}


# ---------------------------------------------------------------- voce registrata (scripts/lezioni_voce.py)
def voce_lezione(lz, indice):
    """Le diapositive della lezione che hanno la voce con il testo di oggi, già pubblicata («p», lezioni_voce.py --segna):
    le altre si leggono con la voce del telefono."""
    out, fatte = {}, indice.get("lezioni", {}).get(lz["id"], {})
    for k, pezzi in lezioni_voce.pezzi_lezione(lz).items():
        v = fatte.get(k)
        if v and v.get("p") and v["f"] == lezioni_voce.nome_file(lz["id"], k, pezzi, indice.get("voce", lezioni_voce.VOCE)):
            out[k] = {"f": v["f"], "t": v["t"], "d": v["d"], "b": v["b"]}
            if k.isdigit():
                out[k]["s"] = lezioni_voce.inizi_frasi(lz["passi"][int(k) - 1]["testo"])
    return out


# ---------------------------------------------------------------- foto «dal vivo» accanto ai passi
# parole dei titoli dei passi che indicano una cosa da vedere nelle foto (stadio, organo, fase)
COSE = {"uovo": "uovo|uova", "larva": "larva|larve|neanide|neanidi|ninfa|ninfe", "pupa": "pupa|pupe|pupario|pupari|crisalide|bozzolo",
        "adulto": "adulto|adulti|adulta|adulte", "foglia": "foglia|foglie|fogliare|fogliari", "ramo": "ramo|rami|rametto|rametti",
        "tronco": "tronco|fusto", "radice": "radice|radici|colletto", "frutto": "frutto|frutti|frutticini|bacca|bacche|drupe",
        "fiore": "fiore|fiori|fioritura", "germoglio": "germoglio|germogli|germogliamento", "grappolo": "grappolo|grappoli|acini|acino",
        "allegagione": "allegagione", "invaiatura": "invaiatura", "raccolta": "raccolta", "riposo": "riposo|inverno",
        "puntura": "puntura|punture", "melata": "melata|fumaggine", "ragnatela": "ragnatele|ragnatela", "mina": "mine|mina",
        "galla": "galle|galla|tumori", "muffa": "muffa", "cancro": "cancro|cancri"}


def cose_di(testo):
    t = testo.lower()
    return {k for k, rx in COSE.items() if re.search(rf"\b(?:{rx})\b", t)}


def foto_dei_passi(lz, gall):
    """Per ogni passo, fino a due foto della lezione che mostrano quello che dice il titolo (stesso stadio, organo o fase).
    Solo dal titolo: il testo nomina molte cose di passaggio. Ogni foto si usa una volta sola."""
    voci = [v for g in gall if g["tipo"] != "esempi" for v in g["voci"]] + [v for g in gall if g["tipo"] == "esempi" for v in g["voci"]]
    usate, out = set(), []
    for p in lz["passi"]:
        cose = cose_di(p["titolo"])
        scelte = [v for v in voci if v["img"] not in usate and cose & cose_di(v["e"])] if cose else []
        scelte.sort(key=lambda v: -len(cose & cose_di(v["e"])))  # stabile: prima stadi e fasi, poi gli esempi
        out.append([v["img"] for v in scelte[:2]])
        usate.update(out[-1])
    return out


# ---------------------------------------------------------------- domande con le foto vere
NOMI_NON_A_OCCHIO = {"tripidi"}  # specie che dalla foto non si distinguono
STADI_NOMI = ["Uovo (o la puntura dove è deposto)", "Larva, neanide o ninfa", "Pupa", "Adulto", "Il danno sulla pianta"]


def scegli_da(chiave, n, elementi):
    """n elementi diversi, sempre gli stessi per la stessa chiave (così il file non cambia a ogni costruzione)."""
    return sorted(elementi, key=lambda x: zlib.crc32(f"{chiave}|{x}".encode()))[:n]


def spiega_foto(v):
    """«Carenza di azoto — foglia.»: la risposta dopo la domanda (come nomeFoto in app/lezioni.js)."""
    g, e = v.get("g"), v["e"]
    return (f"{g} — {e.lower()}" if g and g.lower() not in e.lower() else e).rstrip(".") + "."


def quiz_con_foto(lz, gall):
    """Fino a due domande sulle foto: lo stadio dell'insetto, la fase della coltura o il nome di quello che si vede."""
    domande = []
    stadi = [v for g in gall if g["tipo"] == "stadi" for v in g["voci"]
             if ordine_stadio(v["e"]) < 4 and not re.search(r"parassitoid|predat|utile|formica", v["e"].lower())]
    fasi = [v for g in gall if g["tipo"] == "fasi" for v in g["voci"] if v.get("g")]
    esempi = [v for g in gall if g["tipo"] == "esempi" for v in g["voci"] if v.get("n") or v.get("g")]  # «n»: il nome per la domanda, senza titoletto
    if stadi:
        per_stadio = {}
        for v in stadi:
            per_stadio.setdefault(ordine_stadio(v["e"]), v)
        for n in scegli_da(lz["id"], 2, list(per_stadio)):
            v = per_stadio[n]
            opz = scegli_da(v["img"], 2, [i for i in range(5) if i != n])
            domande.append({"img": v["img"], "c": v["c"], "domanda": "Che cosa si vede in questa foto?",
                            "opzioni": [STADI_NOMI[n]] + [STADI_NOMI[i] for i in opz], "giusta": 0, "perche": spiega_foto(v)})
    nomi = list(dict.fromkeys(v["g"] for v in fasi))
    if not domande and len(nomi) >= 3:
        for g in scegli_da(lz["id"], 2, nomi):
            v = next(x for x in fasi if x["g"] == g)
            domande.append({"img": v["img"], "c": v["c"], "domanda": "In che momento dell'anno è la coltura?",
                            "opzioni": [g] + scegli_da(v["img"], 2, [x for x in nomi if x != g]), "giusta": 0, "perche": spiega_foto(v)})
    nomi = list(dict.fromkeys(v.get("n") or v["g"] for v in esempi))
    if len(domande) < 2 and len(nomi) >= 3 and lz["id"] not in NOMI_NON_A_OCCHIO:
        for g in scegli_da(lz["id"], 2 - len(domande), nomi):
            v = next(x for x in esempi if (x.get("n") or x["g"]) == g)
            domande.append({"img": v["img"], "c": v["c"], "domanda": "Di che cosa si tratta?",
                            "opzioni": [g] + scegli_da(v["img"], 2, [x for x in nomi if x != g]), "giusta": 0, "perche": spiega_foto(v)})
    return domande


def ruota(v, n):
    """Mette la risposta giusta al posto n (senza cambiare l'ordine circolare delle opzioni)."""
    k = len(v["opzioni"])
    giro = (n % k - v["giusta"]) % k
    v["opzioni"] = v["opzioni"][-giro:] + v["opzioni"][:-giro] if giro else v["opzioni"]
    v["giusta"] = n % k


def costruisci(comuni, lezioni, coll, cat, altri, corsi, scene=None, usi=None, foto=None, esempi=None, note=None, voce=None, mesi=None):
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
    out, n_quiz = [], 0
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
        scheda = {**{k: v for k, v in lz.items() if k not in ("numeri_fonti", "colture_prodotti")}, "chiavi": list(lz.get("chiavi", [])), "capitoli": capitoli, "schede": schede, "classi": classi,
                "prodotti": [p["id"] for p in prodotti if lz["id"] in p["lezioni"]]}
        gall = foto_lezione((foto or {}).get(lz["id"], []))
        usate = {v["o"].rsplit("/", 1)[-1] for g in gall for v in g["voci"]}
        ge = galleria_esempi(lz["id"], esempi, corsi, usate) if esempi else None
        if ge:
            gall.append(ge)
        if gall:
            scheda["foto"] = gall
            scheda["passi"] = [{**p, "vedi": imgs} if imgs else p for p, imgs in zip(lz["passi"], foto_dei_passi(lz, gall))]
            domande = quiz_con_foto(lz, gall)
            for d in domande:
                ruota(d, n_quiz)
                n_quiz += 1
            if domande:
                scheda["quiz_foto"] = domande
        elif note and lz["id"] in note:  # nessuna foto aperta verificata: la lezione lo dice
            scheda["foto_nota"] = note[lz["id"]]
        if voce:
            v = voce_lezione(lz, voce)
            if v:
                scheda["voce"] = v
        imgs = {x["img"] for g in gall for x in g["voci"]} | {q["img"] for q in scheda.get("quiz_foto", [])}
        if imgs:
            scheda["peso_foto"] = sum((APP / i).stat().st_size for i in imgs if (APP / i).is_file())
        out.append(scheda)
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
    dal = (voce or {}).get("comune", {}).get("dal", {})
    return {"versione": comuni["versione"], "avvertenza": " ".join(comuni["avvertenza"].split()),
            "voce_base": f"{REPO_RAW}/{voce['commit']}/voce/" if voce and voce.get("commit") else "",
            "voce_comune": {"dal": {k: dal[k] for k in ("f", "t", "d", "b")}} if dal.get("p") else {},
            "mesi": mesi or [],
            "gruppi": comuni["gruppi"], "parole": comuni["parole"], "lezioni": out, "per_classe": per_classe,
            "prodotti": prodotti, "corsi": per_corso,
            "fornitori": {k: NOME_FORNITORE[k] for k in FORNITORI}}


def carica(cartella=None):
    """Tutto quello che serve a costruire i dati, letto dai file del repository."""
    cat = json.load(open(APP / "data" / "catalogo.json", encoding="utf-8"))
    corsi = json.load(open(APP / "data" / "corsi.json", encoding="utf-8"))
    return (leggi_yaml("lezioni_comuni.yaml"), leggi_lezioni(), leggi_yaml("lezioni_collegamenti.yaml"), cat,
            leggi_yaml("difesa/altri_fornitori.yaml"), corsi)


def ordine_stadio(e):
    """Posto di una foto nel ciclo dell'insetto, dalla sua etichetta: uovo (o puntura), larva, pupa, adulto, danno."""
    e = e.lower()
    for inizio, n in (("danno", 4), ("dopo ", 4), ("puntura", 0), ("larva", 1), ("neanide", 1), ("ninfa", 1), ("pupa", 2),
                      ("pupar", 2), ("adulto", 3)):
        if e.startswith(inizio):
            return n
    return 0 if re.search(r"\buov[oa]\b", e) else 4


def foto_di_campo():
    """Foto reali per stadio e per fase, scelte e controllate a vista: da iNaturalist (configs/lezioni_foto.json) e da figure
    di articoli CC BY e dall'EPPO (configs/lezioni_foto_fonti.json), che si aggiungono alla galleria con lo stesso nome, se c'è."""
    f = CFG / "lezioni_foto.json"
    foto = json.load(open(f, encoding="utf-8")) if f.exists() else {}
    art = CFG / "lezioni_foto_fonti.json"
    for lezione, gallerie in (json.load(open(art, encoding="utf-8")) if art.exists() else {}).items():
        lista = foto.setdefault(lezione, [])
        for g in gallerie:
            i = next((i for i, x in enumerate(lista) if x["id"] == g["id"]), None)
            if i is None:
                lista.append(g)
            else:  # in una galleria «stadio per stadio» le foto restano nell'ordine del ciclo
                voci = lista[i]["voci"] + g["voci"]
                if lista[i]["tipo"] == "stadi":
                    voci.sort(key=lambda v: ordine_stadio(v["e"]))
                lista[i] = {**lista[i], "voci": voci}
    for lezione, piano in leggi_yaml("lezioni_foto_piano.yaml").items():  # «da: lezione/galleria»: stessa galleria di un'altra lezione
        for g in piano["gallerie"]:
            if "da" in g:
                src, gid = g["da"].split("/")
                trovata = [x for x in foto.get(src, []) if x["id"] == gid]
                if trovata:
                    foto.setdefault(lezione, []).append({**trovata[0], **{k: g[k] for k in ("titolo", "nota") if k in g}})
    return foto


def note_senza_foto():
    """Lezioni per cui non c'è nessuna foto aperta verificata: la nota (configs/lezioni_foto_piano.yaml) dice perché."""
    return {lezione: p["nota"] for lezione, p in leggi_yaml("lezioni_foto_piano.yaml").items() if p.get("nota")}


def dati_foto():
    """Le fonti delle foto di campo delle lezioni, da passare a costruisci()."""
    return {"foto": foto_di_campo(), "esempi": carica_esempi(), "note": note_senza_foto()}


def dati_extra():
    """Foto, voce registrata e «questo mese in Calabria»: il resto di quello che serve a costruisci()."""
    return {**dati_foto(), "voce": lezioni_voce.carica_indice(), "mesi": leggi_yaml("lezioni_mesi.yaml")["mesi"]}


def main():
    d = costruisci(*carica(), passi_scene(), **dati_extra())
    json.dump(d, open(APP / "data" / "lezioni.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(d['lezioni'])} lezioni, {len(d['prodotti'])} prodotti")
    for lz in d["lezioni"]:
        nf = sum(len(g["voci"]) for g in lz.get("foto", []))
        print(f"  {lz['id']:18s} {lz['gruppo']:9s} {len(lz['passi'])} passi, {len(lz['prodotti']):2d} prodotti, {len(lz['classi']):2d} classi, corsi: {', '.join(lz['corsi'])}" + (f", {nf} foto" if nf else ""))
    sen = [p["nome"] for p in d["prodotti"] if not p["lezioni"]]
    print("prodotti senza lezione:", sen or "nessuno")


if __name__ == "__main__":
    main()
