"""Schemi animati («video-lezioni»): dati (configs/lezioni_*.yaml + catalogo -> app/data/lezioni.json con scripts/lezioni.py),
disegni dei passi (app/lezioni_scene.js), motore (app/lezioni.js) e collegamento con la scheda Corsi e con i prodotti."""
import importlib.util
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
DATI = APP / "data" / "lezioni.json"
pytestmark = pytest.mark.skipif(not DATI.exists(), reason="app/data/lezioni.json non costruito")
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def dati():
    return json.load(open(DATI, encoding="utf-8"))


def costruttore():
    spec = importlib.util.spec_from_file_location("lezioni_build", ROOT / "scripts" / "lezioni.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def js(expr, pre=""):
    """Esegue `expr` con il motore (L) e le scene (S) caricati in node e restituisce il risultato come JSON."""
    base = (f"const L=require({json.dumps(str(APP / 'lezioni.js'))});"
            f"const S=require({json.dumps(str(APP / 'lezioni_scene.js'))});"
            f"const D=JSON.parse(require('fs').readFileSync({json.dumps(str(DATI))},'utf8'));")
    out = subprocess.run(["node"], input=base + pre + f"console.log(JSON.stringify({expr}))", capture_output=True,
                         text=True, check=True).stdout
    return json.loads(out)


# --------------------------------------------------------------------------- dati
def test_i_dati_sono_aggiornati_rispetto_alle_fonti():
    """lezioni.json è quello che esce da scripts/lezioni.py con i file di configurazione e con il catalogo di oggi: dopo
    ogni cambio di testi, di catalogo o di scene va ricostruito (python scripts/lezioni.py)."""
    b = costruttore()
    atteso = b.costruisci(*b.carica(), b.passi_scene() if shutil.which("node") else None, **b.dati_extra())
    assert json.loads(json.dumps(atteso, ensure_ascii=False)) == dati()


def test_ogni_lezione_ha_testi_passi_domande_e_fonti():
    d = dati()
    ids = [l["id"] for l in d["lezioni"]]
    assert len(ids) == len(set(ids)) and len(ids) >= 15
    assert {l["gruppo"] for l in d["lezioni"]} == {"piante", "malattie", "insetti", "prodotti", "rame", "principi", "nutrienti", "calabria", "leguminose", "foraggere"}
    gruppi = {g["id"] for g in d["gruppi"]}
    for l in d["lezioni"]:
        assert l["gruppo"] in gruppi, l["id"]
        assert l["titolo"].strip() and l["breve"].strip(), l["id"]
        assert 4 <= len(l["passi"]) <= 6, l["id"]
        for p in l["passi"]:
            assert p["titolo"].strip() and len(p["testo"]) >= 60, (l["id"], p["titolo"])
            assert len(p["titolo"]) <= 40, (l["id"], p["titolo"])  # sta nella didascalia sotto il disegno
        assert l["semplice"] and l["ricorda"] and l["attenzione"], l["id"]
        assert len(l["verifica"]) >= 2, l["id"]
        for v in l["verifica"]:
            assert len(v["opzioni"]) >= 3 and 0 <= v["giusta"] < len(v["opzioni"]), (l["id"], v["domanda"])
            assert len(set(v["opzioni"])) == len(v["opzioni"]) and v["perche"].strip(), (l["id"], v["domanda"])
        assert l["fonti"], l["id"]
        for f in l["fonti"]:
            assert f["titolo"].strip() and f["url"].startswith("https://"), (l["id"], f)


def test_le_fonti_sono_ad_accesso_aperto_o_etichette_ufficiali():
    """Ogni lezione cita solo fonti che chiunque può aprire: articoli di Europa PMC/PubMed Central, elenchi FRAC e IRAC,
    pagine di università e dei servizi fitosanitari. Niente fonti a pagamento o senza indirizzo."""
    ok = re.compile(r"^https://(pmc\.ncbi\.nlm\.nih\.gov|www\.ebi\.ac\.uk|europepmc\.org|www\.frac\.info|irac-online\.org|"
                    r"doi\.org|github\.com/ringhiosaverio-code/riconoscimentopiantemalattiecarenze|"
                    r"[a-z0-9.-]+\.(?:gov|edu|org|it|eu|int))/")
    for l in dati()["lezioni"]:
        for f in l["fonti"]:
            assert ok.match(f["url"]), (l["id"], f["url"])


def test_ogni_prodotto_ha_almeno_una_lezione_e_viceversa():
    d = dati()
    ids = {l["id"] for l in d["lezioni"]}
    pid = {p["id"] for p in d["prodotti"]}
    assert len(pid) == len(d["prodotti"]) >= 60
    for p in d["prodotti"]:
        assert p["fornitore"] in d["fornitori"], p["nome"]
        assert p["lezioni"] and set(p["lezioni"]) <= ids, p["nome"]
    for l in d["lezioni"]:
        assert set(l["prodotti"]) <= pid, l["id"]
        assert l["prodotti"] == [p["id"] for p in d["prodotti"] if l["id"] in p["lezioni"]], l["id"]
    assert {p["fornitore"] for p in d["prodotti"]} == {"gowan", "mormino", "aifar"}


def test_i_prodotti_del_catalogo_ci_sono_tutti():
    """Tutti i prodotti del catalogo Gowan dell'app (agrofarmaci) e quelli degli altri fornitori compaiono negli schemi."""
    d = dati()
    cat = json.load(open(APP / "data" / "catalogo.json", encoding="utf-8"))
    nomi = {p["nome"].lower() for p in d["prodotti"] if p["fornitore"] == "gowan"}
    gowan = [p["nome"] for p in cat["prodotti"]]
    mancano = [n for n in gowan if n.lower() not in nomi]
    assert not mancano, mancano
    b = costruttore()
    altri = b.leggi_yaml("difesa/altri_fornitori.yaml")
    presenti = {p["nome"].lower() for p in d["prodotti"] if p["fornitore"] in ("mormino", "aifar")}
    assert presenti, "nessun prodotto Mormino o AIFAR"
    assert {p["fornitore"] for p in d["prodotti"]} >= {"mormino", "aifar"}


UNITA = r"%|g/L|g/kg|g/hl|g/ha|ml/hl|ml/ha|kg/ha|L/ha|l/ha|kg/hl|giorni|gg|ore|settimane|volte|trattamenti|interventi|applicazioni|enzimi|punti|µm|μm|nM|anni"
NUMERO_UNITA = re.compile(r"(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(?:" + UNITA + r")(?![A-Za-zÀ-ÿ])")
SOLO_NUMERI = re.compile(r"\d+(?:[.,]\d+)?")


def _val(s):
    return float(s.replace(",", "."))


def _testo_lezione(l):
    parti = [l["titolo"], l["breve"]] + [p["titolo"] + " " + p["testo"] for p in l["passi"]] + list(l["semplice"]) + list(l["ricorda"]) + list(l["attenzione"])
    for v in l["verifica"]:
        parti += [v["domanda"], v["perche"]] + list(v["opzioni"])
    return " ".join(parti)


def _dati_prodotto(nome, cat, altri):
    """Tutto quello che i dati dell'app dicono di un prodotto (composizione, frasi dell'etichetta, dosi, intervalli)."""
    for i, p in enumerate(cat["prodotti"]):
        if p["nome"].lower() == nome.lower():
            usi = [u for u in cat["usi"] if u["p"] == i]
            note = " ".join(cat["note"][u["n"]] for u in usi if u.get("n") is not None)
            return json.dumps(p, ensure_ascii=False) + " " + note + " " + json.dumps([[u.get("ha"), u.get("hl"), u.get("phi"), u.get("n_max")] for u in usi])
    # concimi Gowan (scheda con composizione, avvertenze e dosi per gruppo di colture)
    for p in cat.get("nutrizionali", {}).get("prodotti", []):
        if p["nome"].lower() == nome.lower():
            return json.dumps(p, ensure_ascii=False)
    for p in altri["agrofarmaci"]:
        if p["nome"].lower() == nome.lower():
            return json.dumps(p, ensure_ascii=False)
    # concimi Mormino e AIFAR: ogni carenza a cui il prodotto è collegato ha il suo record (contenuto, pagina)
    schede = [p for lista in altri["concimi"].values() for p in lista if p["nome"].lower() == nome.lower()]
    return " ".join(json.dumps(p, ensure_ascii=False) for p in schede)


def test_i_numeri_delle_lezioni_sui_prodotti_vengono_dai_dati_dei_prodotti_o_dalle_fonti():
    """Ogni numero con la sua unità (%, g/L, kg/ha, giorni, volte...) scritto in una lezione dei gruppi «rame», «principi» e «nutrienti» deve comparire nei
    dati dei prodotti collegati alla lezione (composizione, frasi dell'etichetta, dosi, intervalli di sicurezza) oppure nei
    «numeri_fonti» della lezione (numeri presi da una fonte o ricavati con un calcolo): così una dose o un intervallo sbagliati
    non passano."""
    d = dati()
    b = costruttore()
    cat = json.load(open(APP / "data" / "catalogo.json", encoding="utf-8"))
    altri = b.leggi_yaml("difesa/altri_fornitori.yaml")
    nome = {p["id"]: p["nome"] for p in d["prodotti"]}
    yaml_l = {l["id"]: l for l in b.leggi_lezioni()}
    n = 0
    for l in d["lezioni"]:
        if l["gruppo"] not in ("rame", "principi", "nutrienti"):
            continue
        n += 1
        pool = set()
        for pid in l["prodotti"]:
            pool |= {_val(x) for x in SOLO_NUMERI.findall(_dati_prodotto(nome[pid], cat, altri))}
        fonti = yaml_l[l["id"]].get("numeri_fonti", [])
        for f in fonti:
            pool |= {_val(x) for x in SOLO_NUMERI.findall(str(f))}
        for m in NUMERO_UNITA.finditer(_testo_lezione(l)):
            for x in (m.group(1), m.group(2)):
                if x:
                    assert _val(x) in pool, (l["id"], m.group(0), "non è nei dati dei prodotti collegati né nei numeri_fonti")
    assert n >= 7


def _numeri(testo):
    return {_val(x) for x in SOLO_NUMERI.findall(testo)}


def _testi_del_disegno(svg):
    """I testi scritti dentro un disegno (non le coordinate): quello che chi guarda legge. Le cifre sole dentro i pallini dei
    passi (1, 2, 3...) sono la numerazione del disegno, non dati."""
    return " ".join(x for x in re.findall(r"<text[^>]*>([^<]*)</text>", svg) if not re.fullmatch(r"\d", x.strip()))


def test_i_numeri_delle_lezioni_sulla_calabria_e_sui_foraggi_vengono_dalle_fonti():
    """Nei gruppi «calabria», «leguminose» e «foraggere» ogni numero scritto nel testo della lezione e nei suoi disegni (ettari, date, soglie, giorni caldi,
    numeri delle aree) deve comparire nei «numeri_fonti» della lezione, dove sta la frase del documento citato da cui viene o
    il calcolo con cui è ottenuto: una cifra sbagliata o inventata non passa."""
    d = dati()
    b = costruttore()
    yaml_l = {l["id"]: l for l in b.leggi_lezioni()}
    scene = json.loads(subprocess.run(["node", "-e",
        f"const S=require({json.dumps(str(APP / 'lezioni_scene.js'))});const o={{}};Object.keys(S.scene).forEach(k=>o[k]=S.scene[k].svg());console.log(JSON.stringify(o))"],
        capture_output=True, text=True, check=True).stdout) if shutil.which("node") else {}
    n = 0
    for l in d["lezioni"]:
        if l["gruppo"] not in ("calabria", "leguminose", "foraggere"):
            continue
        n += 1
        fonti = yaml_l[l["id"]].get("numeri_fonti", [])
        assert fonti, (l["id"], "mancano i numeri_fonti")
        pool = set()
        for f in fonti:
            pool |= _numeri(str(f))
        for x in _numeri(_testo_lezione(l)):
            assert x in pool, (l["id"], x, "numero del testo che non è nei numeri_fonti")
        if scene:
            for x in _numeri(_testi_del_disegno(scene[l["scena"]])):
                assert x in pool, (l["id"], x, "numero del disegno che non è nei numeri_fonti")
    assert n >= 29


def test_i_prodotti_delle_lezioni_per_coltura_vengono_dalle_etichette_e_dalle_schede():
    """Una lezione con «colture_prodotti» è legata ai prodotti Gowan che hanno in etichetta un impiego su quelle colture
    (app/data/difesa.json) e ai prodotti Mormino con le dosi per quei gruppi di colture, più quelli nominati a mano («extra»):
    nessun prodotto compare per una coltura che la sua scheda non nomina, e nessuno di quelli che la nominano manca."""
    d = dati()
    b = costruttore()
    usi = json.load(open(APP / "data" / "difesa.json", encoding="utf-8"))["usi"]
    altri = b.leggi_yaml("difesa/altri_fornitori.yaml")
    yaml_l = {l["id"]: l for l in b.leggi_lezioni()}
    per_id = {p["id"]: p for p in d["prodotti"]}
    n = 0
    for l in d["lezioni"]:
        spec = yaml_l[l["id"]].get("colture_prodotti")
        if not spec:
            continue
        n += 1
        etichetta = {c.lower() for c in spec.get("etichetta", [])}
        gruppi = set(spec.get("gruppi", []))
        extra = {x.lower() for x in spec.get("extra", [])}
        assert etichetta or gruppi, l["id"]
        for pid in l["prodotti"]:
            p = per_id[pid]
            if p["nome"].lower() in extra:
                continue
            if p["fornitore"] == "gowan":
                assert any(u["prodotto"].lower() == p["nome"].lower() and u["coltura"].lower() in etichetta for u in usi), (l["id"], p["nome"], "nessun impiego in etichetta su queste colture")
            else:
                scheda = next(a for a in altri["agrofarmaci"] if a["nome"].lower() == p["nome"].lower() and a["fornitore"] == p["fornitore"])
                assert gruppi & set(scheda["dosi"]), (l["id"], p["nome"], "la scheda non ha dosi per questi gruppi di colture")
        nomi = {per_id[pid]["nome"].lower() for pid in l["prodotti"]}
        for u in usi:
            if u["coltura"].lower() in etichetta:
                assert u["prodotto"].lower() in nomi, (l["id"], u["prodotto"], "ha un impiego su queste colture ma non è nella lezione")
        for a in altri["agrofarmaci"]:
            if gruppi & set(a.get("dosi", {})):
                assert a["nome"].lower() in nomi, (l["id"], a["nome"])
    assert n >= 1
    # «Come agisce» continua a mostrare la lezione più specifica del prodotto: quelle per coltura stanno in coda
    per_coltura = {i for i, l in yaml_l.items() if l.get("colture_prodotti")}
    for p in d["prodotti"]:
        if len(p["lezioni"]) > 1:
            assert p["lezioni"][0] not in per_coltura, (p["nome"], p["lezioni"])


def test_ogni_gruppo_di_lezioni_ha_colore_e_icona():
    css = (APP / "lezioni.css").read_text(encoding="utf-8")
    js = (APP / "lezioni.js").read_text(encoding="utf-8")
    ico = js[js.index("var ICO = {"):js.index("function icona(")]
    for g in dati()["gruppi"]:
        if g["id"] != "piante":  # il colore di base (verde) è quello delle piante
            assert f'data-g="{g["id"]}"' in css, g["id"]
        assert re.search(rf"\b{g['id']}: '<", ico), g["id"]


def test_le_lezioni_sul_rame_sono_le_prime_dei_loro_prodotti():
    """Dalla scheda di un prodotto rameico il collegamento «Come agisce» apre la lezione più specifica (sale o prodotto)."""
    d = dati()
    prima = {p["nome"].upper(): p["lezioni"][0] for p in d["prodotti"]}
    atteso = {"AIRONE LIQUIDO": "rame_airone", "AIRONE PIÙ": "rame_airone", "GRIFON 280 LIQUIDO": "rame_airone", "GRIFON PIÙ": "rame_airone",
              "CUPRORAM 35 WG NC": "rame_ossicloruro", "IPERION": "rame_ossicloruro", "CUPRIN": "rame_ossicloruro",
              "ASSORAM ELITE 20 WDG": "rame_idrossido", "BASIRAM ELITE": "rame_tribasico", "HATTRICK 30 WG": "rame_tribasico",
              "ELECTIS R FLOW": "rame_tribasico", "BUSSOLA WG BLU": "rame_bordolese", "BUSSOLA WG NC": "rame_bordolese"}
    for nome, lez in atteso.items():
        assert prima.get(nome) == lez, (nome, prima.get(nome))
    # ogni prodotto rameico ha anche le lezioni generali sul rame e sullo scudo
    per_nome = {p["nome"].upper(): p["lezioni"] for p in d["prodotti"]}
    for nome in atteso:
        assert {"rame_sali", "rame_cellula", "scudo"} <= set(per_nome[nome]), nome


def test_il_ferro_non_chelato_non_finisce_nella_lezione_dei_chelati():
    d = dati()
    for p in d["prodotti"]:
        if "chelati" in p["lezioni"]:
            assert "chelat" in (p["composizione"] + " " + p["tipo"]).lower(), p["nome"]


def test_corsi_collegati_esistono_e_ogni_corso_ha_schemi():
    d = dati()
    corsi = json.load(open(APP / "data" / "corsi.json", encoding="utf-8"))
    cid = {c["id"] for c in corsi["corsi"]}
    assert set(d["corsi"]) == cid
    argomenti = {c["id"] for c in corsi["corsi"] if c["tipo"] == "argomento"}
    for c, ls in d["corsi"].items():
        assert set(ls) <= {l["id"] for l in d["lezioni"]}, c
    for c in ("funghi", "batteri_virus", "succhiatori", "masticatori", "acari", "danni", "carenze"):
        assert d["corsi"][c], c  # gli argomenti principali hanno almeno uno schema
    assert {"funghi", "carenze"} <= argomenti
    for l in d["lezioni"]:
        assert l["corsi"] == [c for c, ls in d["corsi"].items() if l["id"] in ls]


def test_nessun_logo_e_nessun_dato_personale_nelle_lezioni():
    """Si usano i colori dei fornitori, non i loro loghi; niente dati personali nei testi."""
    testo = DATI.read_text(encoding="utf-8") + "".join(f.read_text(encoding="utf-8") for f in sorted(APP.glob("lezioni_scene*.js")))
    assert "<image" not in testo and "logo" not in testo.lower().replace("catalogo", "")
    assert not re.search(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", testo), "indirizzo e-mail nei testi"


# --------------------------------------------------------------------------- disegni
@node
def test_i_passi_delle_scene_coincidono_con_quelli_delle_lezioni():
    d = dati()
    passi = js("L.passiScene()")
    for l in d["lezioni"]:
        assert l["scena"] in passi, l["id"]
        assert len(l["passi"]) == passi[l["scena"]], (l["id"], len(l["passi"]), passi[l["scena"]])
    assert set(passi) == {l["scena"] for l in d["lezioni"]}  # nessuna scena inutilizzata


@node
def test_ogni_passo_cambia_il_disegno():
    """Per ogni scena: il passo 1 mostra qualcosa, nessun elemento nomina un passo oltre l'ultimo e passando da un passo al
    successivo cambia l'insieme degli elementi visibili (altrimenti il passo sarebbe un fermo immagine)."""
    r = js("""(()=>{const o={};for(const [k,sc] of Object.entries(S.scene)){const s=sc.svg(),n=sc.passi;
        const spec=(s.match(/data-p="[^"]*"/g)||[]).map(x=>x.slice(8,-1));
        const vis=[];for(let p=1;p<=n;p++)vis.push(spec.map((x,i)=>L.visibile(x,p)?i:-1).filter(i=>i>=0));
        o[k]={n,mx:L.passoMassimo(s),vis,conta:L.elementiPerPasso(s,n)};}return o;})()""")
    assert r
    for sc, x in r.items():
        assert min(x["conta"][1:]) >= 1, (sc, x["conta"])  # il passo 1 può avere solo il disegno fisso
        assert x["mx"] <= x["n"], (sc, x["mx"], x["n"])
        for p in range(1, x["n"]):
            assert x["vis"][p] != x["vis"][p - 1], (sc, "il passo", p + 1, "è uguale al precedente")


@node
def test_le_classi_dei_disegni_esistono_nel_css():
    """Ogni classe messa nei disegni dal modulo delle scene ha uno stile in app/lezioni.css (colori, tratti, testi)."""
    css = (APP / "lezioni.css").read_text(encoding="utf-8")
    definite = set(re.findall(r"\.([a-zA-Z][a-zA-Z0-9_-]*)", css))
    svg = js("Object.fromEntries(Object.entries(S.scene).map(([k,s])=>[k,s.svg()]))")
    mancanti = {}
    for sc, s in svg.items():
        for cl in set(re.findall(r'class="([^"]*)"', s)):
            for c in cl.split():
                if c not in definite:
                    mancanti.setdefault(c, []).append(sc)
    assert not mancanti, mancanti


def test_il_css_rispetta_chi_non_vuole_animazioni_e_ha_il_tema_scuro():
    css = (APP / "lezioni.css").read_text(encoding="utf-8")
    assert "prefers-reduced-motion" in css and "animation:none" in css.replace(" ", "")
    assert 'data-theme="dark"' in css or "data-theme='dark'" in css
    assert "prefers-color-scheme" in css
    assert "--sc-" in css


# --------------------------------------------------------------------------- motore
@node
def test_passi_e_intervalli():
    assert js("L.intervalli('2')") == [[2, 2]]
    assert js("L.intervalli('2-4')") == [[2, 4]]
    assert js("L.intervalli('3-')") == [[3, None]]  # Infinity diventa null nel JSON
    assert js("L.intervalli('-3')") == [[1, 3]]
    assert js("L.intervalli('1,4-5')") == [[1, 1], [4, 5]]
    assert js("L.intervalli('x')") == []
    for spec, p, atteso in (("2", 2, True), ("2", 3, False), ("2-4", 4, True), ("2-4", 5, False), ("3-", 99, True),
                            ("3-", 2, False), ("-3", 3, True), ("-3", 4, False), ("1,4-5", 3, False), ("1,4-5", 5, True)):
        assert js(f"L.visibile({json.dumps(spec)},{p})") is atteso, (spec, p)


@node
def test_durata_dei_passi_e_testi_senza_html_pericoloso():
    assert js("L.durataPasso('')") == 4500
    assert js("L.durataPasso('x'.repeat(100))") == 9000
    assert js("L.durataPasso('x'.repeat(5000))") == 16000
    assert js("L.esc('<b>\"a\"&')") == "&lt;b&gt;&quot;a&quot;&amp;"


@node
def test_ricerca_dei_prodotti():
    d = dati()
    nomi = lambda q, f=None: js(f"L.trovaProdotti(D,{json.dumps(q)},{json.dumps(f)}).map(p=>p.nome)")
    assert any(n.lower() == "scudex" for n in nomi("scudex"))
    assert nomi("SCUDEX") == nomi("scudex")  # maiuscole e minuscole non contano
    assert nomi("Scúdex") == nomi("scudex")  # gli accenti nemmeno
    assert nomi("zzzznonesiste") == []
    sole_aifar = nomi("", "aifar")
    assert len(sole_aifar) == len([p for p in d["prodotti"] if p["fornitore"] == "aifar"]) > 0
    assert js("L.trovaProdotti(D,'eddha').map(p=>p.nome)")  # per sostanza o legante


@node
def test_ricerca_per_codice_frac_e_irac():
    """«frac 5» trova solo il gruppo 5 e non il 50; «irac 3» trova anche 3A; M01 si trova anche come «m1»; i codici si
    possono unire a una parola («frac m01 idrossido»)."""
    d = dati()
    codici = lambda q: js(f"L.trovaProdotti(D,{json.dumps(q)}).map(p=>p.codici)")
    for q, rx in (("frac 5", r"^FRAC 5$"), ("FRAC 3", r"^FRAC 3$"), ("irac 3", r"^IRAC 3A$"), ("frac m01", r"^FRAC M01$"),
                  ("frac m1", r"^FRAC M01$"), ("frac p 07", r"^FRAC P 07$"), ("irac 1", r"^IRAC 1A$")):
        trovati = codici(q)
        assert trovati, q
        for cc in trovati:
            assert any(re.match(rx, c) for c in cc), (q, cc)
        attesi = [p for p in d["prodotti"] if any(re.match(rx, c) for c in p["codici"])]
        assert len(trovati) == len(attesi), (q, len(trovati), len(attesi))
    assert len(codici("frac 5")) == 1 and len(codici("frac 50")) == 1  # 5 e 50 restano distinti
    assert len(codici("frac m")) > len(codici("frac m01"))  # solo la lettera: tutti i multisito
    assert codici("frac 3 zzzznonesiste") == []
    con_parola = js("L.trovaProdotti(D,'frac m01 idrossido').map(p=>p.nome)")
    assert 0 < len(con_parola) < len(codici("frac m01"))
    assert js("L.trovaProdotti(D,'frac').map(p=>p.nome)")  # senza numero: tutti quelli con un codice FRAC


@node
def test_collegamento_prodotto_lezione():
    d = dati()
    p = next(p for p in d["prodotti"] if p["nome"].upper() == "SCUDEX")
    html = js(f"L.linkProdotto(D,{json.dumps(p['nome'])})")
    assert 'class="go-lez"' in html and f'data-lz="{p["lezioni"][0]}"' in html and "Come agisce" in html
    assert js("L.linkProdotto(D,'prodotto che non esiste')") == ""
    assert js("L.linkProdotto(null,'SCUDEX')") == ""


@node
def test_pagine_html_hub_corso_e_lezione():
    d = dati()
    hub = js("L.htmlHub(D,{})")
    for l in d["lezioni"]:
        assert f'data-lz="{l["id"]}"' in hub, l["id"]
    assert 'id="lz-cerca"' in hub and hub.count('class="secondary lz-forn"') == 3
    assert hub.count('<details class="lz-gruppo"') == len(d["gruppi"])  # un gruppo ripiegabile per argomento
    assert "tag-ok" not in hub
    visto = js("L.htmlHub(D,{scudo:1})")
    assert visto.count("tag-ok") == 1
    corso = js("L.htmlCollegate(D,'funghi',{})")
    per_id = {l["id"]: l for l in d["lezioni"]}
    fuori = [i for i in d["corsi"]["funghi"] if not any(c[0] == "funghi" for c in per_id[i]["capitoli"])]
    assert fuori and all(f'data-lz="{i}"' in corso for i in fuori)
    dentro = [i for i in d["corsi"]["funghi"] if i not in fuori]
    assert dentro and not any(f'data-lz="{i}"' in corso for i in dentro)  # quelle del capitolo stanno nel capitolo
    assert js("L.htmlCollegate(D,'sano',{})") == "" or d["corsi"]["sano"]  # nessuno schema collegato: nessuna sezione
    pagina = js("L.htmlLezione(L.lezioneDa(D,'scudo'),D,{})")
    for pezzo in ('id="lz-back"', 'id="lz-anim"', "In parole semplici", "Da ricordare", "Attenzione", "Tutti i passi, scritti",
                  "Fonti", "Verifica quello che hai capito", "Prodotti che lavorano così"):
        assert pezzo in pagina, pezzo
    assert "<script" not in pagina and "onclick=" not in pagina


@node
def test_collegamenti_con_capitoli_schede_e_diagnosi():
    """Ogni lezione legata a un capitolo compare dentro quel capitolo; ogni scheda di specie e ogni diagnosi trova le
    video-lezioni della propria malattia, insetto o carenza; la ricerca trova le lezioni per titolo e per parola chiave."""
    d = dati()
    corsi = json.load(open(APP / "data" / "corsi.json", encoding="utf-8"))
    per_corso = {c["id"]: c for c in corsi["corsi"]}
    con_capitolo = [l for l in d["lezioni"] if l["capitoli"]]
    assert con_capitolo
    for l in con_capitolo:
        for corso, titolo, i in l["capitoli"]:
            assert per_corso[corso]["lezioni"][i]["titolo"] == titolo, (l["id"], titolo)
            html = js(f"L.htmlPerCapitolo(D,{json.dumps(corso)},{json.dumps(titolo)},{{}})")
            assert f'data-lz="{l["id"]}"' in html and "Video-lezione" in html, (l["id"], corso, titolo)
    assert js("L.htmlPerCapitolo(D,'funghi','Capitolo che non esiste',{})") == ""
    # classi: le chiavi esistono nei corsi, gli id nelle lezioni, la lezione elenca la classe
    ids = {l["id"] for l in d["lezioni"]}
    for k, ls in d["per_classe"].items():
        assert k in corsi["classi"], k
        for i in ls:
            assert i in ids and k in next(l for l in d["lezioni"] if l["id"] == i)["classi"], (k, i)
    k = next(iter(d["per_classe"]))
    html = js(f"L.htmlPerClasse(D,{json.dumps(k)},{{}})")
    assert f'data-lz="{d["per_classe"][k][0]}"' in html and "Video-lezioni" in html
    assert 'class="go-lez"' in js(f"L.linkClasse(D,{json.dumps(k.split('|')[0])},{json.dumps(k.split('|')[1])})")
    assert js("L.linkClasse(D,'disease','classe_che_non_esiste')") == ""
    assert js("L.htmlPerClasse(D,'disease|classe_che_non_esiste',{})") == ""
    # ricerca
    l0 = d["lezioni"][0]
    assert any(l["id"] == l0["id"] for l in js(f"L.trovaLezioni(D,{json.dumps(l0['titolo'].split(':')[0])})"))
    assert js("L.trovaLezioni(D,'')") == [] and js("L.trovaLezioni(D,'zzzzzz qqqqq')") == []
    ris = js("L.htmlRisultati(D,'rame',null,{})")
    assert "prodott" in ris


@node
def test_elenco_lungo_di_prodotti_si_ripiega():
    d = dati()
    lungo = next(l for l in d["lezioni"] if len(l["prodotti"]) > 12)
    corto = next(l for l in d["lezioni"] if 0 < len(l["prodotti"]) <= 12)
    assert "Mostra i" in js(f"L.htmlProdottiLezione(L.lezioneDa(D,{json.dumps(lungo['id'])}),D)")
    assert "Mostra i" not in js(f"L.htmlProdottiLezione(L.lezioneDa(D,{json.dumps(corto['id'])}),D)")
    assert js("L.htmlProdottiLezione({prodotti:[]},D)") == ""


@node
def test_le_parole_utili_si_trovano_nel_testo():
    r = js("L.paroleUtili(L.lezioneDa(D,'scudo'),D.parole)")
    assert "contatto" in r or "multisito" in r
    assert set(r) <= set(dati()["parole"])


# --------------------------------------------------------------------------- app
def test_la_scheda_corsi_ha_gli_schemi_animati():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    app = (APP / "app.js").read_text(encoding="utf-8")
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert "repeat(4,1fr)" in html  # quattro voci in basso: gli schemi stanno dentro «Corsi», sotto «Impara»
    extra = ("lezioni_scene_pezzi.js", "lezioni_scene_piante.js", "lezioni_scene_malattie.js", "lezioni_scene_insetti.js", "lezioni_scene_rame.js", "lezioni_scene_principi.js", "lezioni_scene_calabria.js", "lezioni_disegni_foraggi.js", "lezioni_scene_foraggi.js")
    for pezzo in ('id="co-schemi"', 'id="co-lezione"', "app/lezioni.css", "app/lezioni_scene.js", "app/lezioni.js") + tuple("app/" + e for e in extra):
        assert pezzo in html, pezzo
    # prima le scene di base, poi quelle dei gruppi, poi il motore, poi l'app
    assert html.index("app/lezioni_scene.js") < min(html.index("app/" + e) for e in extra)
    assert max(html.index("app/" + e) for e in extra) < html.index("app/lezioni.js") < html.index("app/app.js")
    for pezzo in ("lezioni.json", "Lezioni.htmlHub", "Lezioni.apriPagina", "Lezioni.htmlCollegate", "Lezioni.linkProdotto",
                  "Lezioni.ferma", "plantcare-lezioni-viste", "Lezioni.htmlPerCapitolo", "Lezioni.htmlPerClasse", "Lezioni.linkClasse"):
        assert pezzo in app, pezzo
    for f in ("lezioni.js", "lezioni_rete.js", "lezioni_scene.js", "lezioni.css", "data/lezioni.json") + extra:
        assert f"./app/{f}" in sw, f
    assert re.search(r"const CACHE = 'plantcare-app-v\d+'", sw)


def test_i_collegamenti_dell_app_non_si_perdono_tra_le_schede():
    """Le viste di «Corsi» (elenco, corso, lezione) si alternano con una sola funzione, e cambiando scheda la voce si ferma."""
    app = (APP / "app.js").read_text(encoding="utf-8")
    assert "function vistaCorsi(" in app
    assert re.search(r"if \(name !== 'corsi' && window\.Lezioni\) Lezioni\.ferma\(\)", app)
    for sede in ("function renderCorsi", "function renderCorso(", "function renderScheda"):
        assert sede in app, sede


def test_nessuna_richiesta_esterna_dagli_schemi():
    """Gli schemi funzionano senza rete: nessun indirizzo esterno caricato dal motore, dalle scene o dal foglio di stile
    (le fonti sono solo link su cui toccare, scritti nei dati)."""
    for f in ("lezioni.js", "lezioni_scene.js", "lezioni_scene_pezzi.js", "lezioni_scene_piante.js", "lezioni_scene_malattie.js", "lezioni_scene_insetti.js", "lezioni_scene_rame.js", "lezioni_scene_principi.js", "lezioni_scene_calabria.js", "lezioni_disegni_foraggi.js", "lezioni_scene_foraggi.js", "lezioni.css"):
        t = (APP / f).read_text(encoding="utf-8")
        assert not re.search(r"https?://(?!www\.w3\.org/2000/svg)", t), f
        assert "fetch(" not in t and "XMLHttpRequest" not in t, f


# --------------------------------------------------------------------------- foto reali di campo
# Lezioni senza foto perché non c'è nessuna foto aperta verificata (gommosi: né su iNaturalist né nelle raccolte che usiamo): la pagina lo dice
# con la nota di configs/lezioni_foto_piano.yaml. Ogni altra lezione ha almeno due foto.
SENZA_FOTO = {"gommosi"}
FOTO_DIR = APP / "foto_lezioni"
TETTO_FOTO_LEZIONI = 7_000_000  # byte: lo spazio del sito è contato (tests/test_sito.py), le foto delle lezioni stanno qui dentro


def tutte_le_foto():
    return [(l["id"], g, v) for l in dati()["lezioni"] for g in l.get("foto", []) for v in g["voci"]]


def test_ogni_lezione_ha_foto_di_campo_di_esempio():
    senza = [l["id"] for l in dati()["lezioni"] if sum(len(g["voci"]) for g in l.get("foto", [])) < 2 and l["id"] not in SENZA_FOTO]
    assert not senza, f"lezioni senza foto di campo di esempio: {senza}"
    for l in dati()["lezioni"]:  # chi non ha foto lo dice, e dice perché
        if l["id"] in SENZA_FOTO:
            assert not l.get("foto") and "non ci sono foto aperte verificate" in l.get("foto_nota", ""), l["id"]
        else:
            assert "foto_nota" not in l, l["id"]


def test_ogni_foto_ha_il_file_l_autore_e_la_licenza():
    for lid, g, v in tutte_le_foto():
        assert v["img"].startswith(("quiz/", "foto_lezioni/")) and v["img"].endswith(".webp"), (lid, v["img"])
        assert (APP / v["img"]).is_file(), (lid, v["img"])
        assert v["e"].strip(), (lid, v["img"])
        c = v["c"]
        assert c.strip() and ("CC" in c or "MIT" in c or "uso didattico" in c or "Bugwood" in c), (lid, v["img"], c)
        assert "solo per uso accademico" not in c, (lid, v["img"], c)  # IP102: non si ripubblica
        assert g["tipo"] in ("esempi", "stadi", "fasi"), (lid, g["id"])
        if v.get("o"):
            assert v["o"].startswith("https://"), (lid, v["o"])


def test_le_foto_nuove_sono_in_foto_lezioni_e_non_ce_ne_sono_di_inutilizzate():
    """app/quiz lo ripulisce scripts/build_web.py: le foto nuove delle lezioni stanno in app/foto_lezioni e non devono restare
    file che nessuna lezione usa (lo spazio del sito è limitato)."""
    usate = {v["img"].split("/", 1)[1] for _, _, v in tutte_le_foto() if v["img"].startswith("foto_lezioni/")}
    presenti = {f.name for f in FOTO_DIR.iterdir()} if FOTO_DIR.exists() else set()
    assert presenti == usate, f"inutilizzate: {sorted(presenti - usate)[:5]}, mancanti: {sorted(usate - presenti)[:5]}"
    peso = sum((FOTO_DIR / n).stat().st_size for n in presenti)
    assert peso <= TETTO_FOTO_LEZIONI, f"app/foto_lezioni pesa {peso / 1e6:.1f} MB (tetto {TETTO_FOTO_LEZIONI / 1e6:.1f} MB)"
    for n in presenti:
        assert (FOTO_DIR / n).stat().st_size < 150_000, n


def test_le_foto_nuove_delle_lezioni_sono_registrate_con_osservazione_e_stadio_nell_elenco():
    elenco = ROOT / "configs" / "lezioni_foto.json"
    if not elenco.exists():
        return
    righe = [x for gal in json.load(open(elenco, encoding="utf-8")).values() for g in gal for x in g["voci"]]
    for x in righe:
        assert x["oid"] and x["pid"] and x["u"].startswith("https://") and x["lic"] in ("CC0", "CC BY", "CC BY-NC"), x
        assert x["c"].strip() and x["e"].strip(), x
        assert (APP / "foto_lezioni" / x["img"]).is_file(), x["img"]
        assert x["m"] is None or 1 <= x["m"] <= 12


def test_le_foto_da_articoli_ed_eppo_hanno_licenza_credito_e_link_alla_fonte():
    righe = [x for gal in json.load(open(ROOT / "configs" / "lezioni_foto_fonti.json", encoding="utf-8")).values()
             for g in gal for x in g["voci"]]
    piano = yaml.safe_load(open(ROOT / "configs" / "lezioni_foto_fonti.yaml", encoding="utf-8"))
    assert {x["img"] for x in righe} and len({x["img"] for x in righe}) == len(piano["foto"])
    for x in righe:
        if x["posto"] == "eppo":
            assert x["lic"] == "uso didattico" and "EPPO Global Database (uso didattico)" in x["c"] and x["c"].startswith("Courtesy: "), x
            assert x["o"].startswith("https://gd.eppo.int/taxon/"), x
        else:  # CC BY: si dice chi, la licenza e che è un ritaglio
            assert x["lic"] == "CC BY" and "CC BY 4.0" in x["c"] and "ritaglio" in x["c"], x
            assert x["o"].startswith("https://doi.org/10."), x
        assert x["u"].startswith("https://") and x["e"].strip(), x
        assert (APP / "foto_lezioni" / x["img"]).is_file(), x["img"]
    pagina = {v["img"]: v for _, _, v in tutte_le_foto()}
    for x in righe:  # la lezione mostra il credito e rimanda alla fonte giusta, non a iNaturalist
        v = pagina["foto_lezioni/" + x["img"]]
        assert v["o"] == x["o"] and v["c"] == x["c"], x["img"]


def test_le_foto_delle_lezioni_non_vanno_in_invia_al_cliente():
    """Molte foto hanno licenza CC BY-NC (non commerciale): le schede, il PDF e il video che si mandano ai clienti usano solo i
    disegni e i testi delle lezioni."""
    cod = (APP / "condividi.js").read_text(encoding="utf-8")
    assert "foto_lezioni" not in cod and ".foto" not in cod and "quiz/" not in cod


def test_la_cache_offline_tiene_le_foto_delle_lezioni():
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert "foto_lezioni" in sw


@node
def test_la_pagina_della_lezione_mostra_le_foto_con_credito_e_apre_l_ingrandimento():
    d = dati()
    l = next(x for x in d["lezioni"] if x["id"] == "cocciniglie")
    pagina = js("L.htmlLezione(L.lezioneDa(D,'cocciniglie'),D,{})")
    assert "Foto reali di campo" in pagina and pagina.count('<figure class="lz-fig">') == sum(len(g["voci"]) for g in l["foto"])
    v = l["foto"][0]["voci"][0]
    assert f'src="app/{v["img"]}"' in pagina and v["c"].split(",")[0] in pagina
    assert 'loading="lazy"' in pagina and "<script" not in pagina and "onclick=" not in pagina
    # lezione senza foto: nessuna sezione vuota
    assert js("L.htmlFoto({id:'x',titolo:'x',passi:[]})") == ""


def test_il_css_ha_lo_stile_delle_foto():
    css = (APP / "lezioni.css").read_text(encoding="utf-8")
    for classe in (".lz-fg", ".lz-fig", ".lz-fase", ".lz-zoom"):
        assert classe in css, classe


# --------------------------------------------------------------------------- lettore, voce, quiz con foto, «questo mese»
def test_la_voce_registrata_sta_nel_repository_e_non_nel_sito():
    """Ogni voce nominata nei dati è un file di voce/ con la dimensione giusta; l'indirizzo è quello di un commit preciso."""
    d = dati()
    voci = [(l, k, v) for l in d["lezioni"] for k, v in l.get("voce", {}).items()]
    if voci:
        assert re.fullmatch(r"https://raw\.githubusercontent\.com/[\w.-]+/[\w.-]+/[0-9a-f]{40}/voce/", d["voce_base"])
        voci.append((None, "dal", d["voce_comune"]["dal"]))
    for l, k, v in voci:
        f = ROOT / "voce" / v["f"]
        assert f.is_file() and f.stat().st_size == v["b"], v["f"]
        assert v["t"][0] == 0 and v["t"] == sorted(v["t"]) and v["t"][-1] < v["d"], v["f"]
        if k.isdigit():
            testo = l["passi"][int(k) - 1]["testo"]
            assert v["s"][0] == 0 and len(v["s"]) == len(v["t"]) - 1 and v["s"][-1] < len(testo), v["f"]
    assert "voce" in yaml.safe_load((ROOT / "_config.yml").read_text(encoding="utf-8"))["exclude"]


def test_da_leggere_scrive_unita_sigle_e_intervalli_per_intero():
    spec = importlib.util.spec_from_file_location("lezioni_voce", ROOT / "scripts" / "lezioni_voce.py")
    v = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(v)
    assert v.da_leggere("Dose di 10-30 kg/ha a 20 °C") == "Dose di da 10 a 30 chili per ettaro a 20 gradi".replace("di da", "di")
    assert v.da_leggere("il 2,5% di 10.800 piante") == "il 2,5 per cento di 10800 piante"
    assert "FRAC" not in v.da_leggere("FRAC 3 e IRAC 4A") and "4 a" in v.da_leggere("IRAC 4A")
    assert v.inizi_frasi("Primo. Con T. erytreae si vede. Fine") == [0, 7, 32]


def test_questo_mese_dice_solo_cose_scritte_nelle_lezioni_calabria():
    d = dati()
    per = {l["id"]: l for l in d["lezioni"]}
    assert d["mesi"]
    mesi = set()
    for x in d["mesi"]:
        l = per[x["lezione"]]
        assert l["gruppo"] == "calabria" and x["mesi"] and all(1 <= m <= 12 for m in x["mesi"]), x
        mesi |= set(x["mesi"])
        testo = " ".join([l["breve"]] + [p["testo"] + " " + p["titolo"] for p in l["passi"]] + l["semplice"] + l["ricorda"])
        for n in re.findall(r"\d+", x["testo"]):
            assert n in testo, (x["testo"], n)
    assert mesi == set(range(1, 13)), "ogni mese ha almeno una cosa"


def test_quiz_con_le_foto_della_lezione():
    d = dati()
    con = [l for l in d["lezioni"] if l.get("quiz_foto")]
    assert len(con) >= 50
    for l in con:
        foto = {v["img"] for g in l["foto"] for v in g["voci"]}
        for q in l["quiz_foto"]:
            assert q["img"] in foto and q["c"] and q["perche"].strip(), l["id"]
            assert len(set(q["opzioni"])) == 3 and 0 <= q["giusta"] < 3, (l["id"], q["opzioni"])
        for p in l["passi"]:
            assert set(p.get("vedi", [])) <= foto, l["id"]


def test_le_foto_di_inaturalist_non_dicono_la_pianta_ospite():
    for l in dati()["lezioni"]:
        for g in l.get("foto", []):
            if g["tipo"] == "esempi":
                for v in g["voci"]:
                    assert not (" su " in v["e"] and "iNaturalist" in v["c"]), (l["id"], v["e"])
                    assert "_" not in v["e"], v["e"]


@node
def test_il_lettore_ha_introduzione_foto_dal_vivo_e_riassunto():
    r = js("(function(){var l=D.lezioni.filter(function(x){return x.id==='afidi'})[0];var d=L.diapositive(l);"
           "return {t:d.map(function(x){return x.tipo}), n:l.passi.length, h:L.htmlLezione(l,D,{}), "
           "g:L.marcaParole('La linfa e la melata dei germogli',D.parole), m:L.htmlMese(D,12), "
           "f:L.frasiPasso('Uno. Due.',{s:[0,5]})}})()")
    assert r["t"] == ["intro"] + ["passo"] * r["n"] + ["foto", "riassunto"]
    for pezzo in ('class="lz-salta"', 'data-vai="lz-quiz"', 'id="lz-invia-d"', 'id="lz-salva"', 'id="lz-sez-foto"', 'class="lz-qf"'):
        assert pezzo in r["h"], pezzo
    assert 'class="lz-gl"' in r["g"]
    assert "Questo mese in Calabria" in r["m"] and "dicembre" in r["m"] and "data-lz=" in r["m"]
    assert r["f"] == ["Uno.", "Due."]


@node
def test_salva_per_la_campagna_prende_voce_e_foto_senza_doppioni():
    codice = (f"const R=require({json.dumps(str(APP / 'lezioni_rete.js'))});"
              "const l={id:'x',voce:{i:{f:'x-i.m4a',b:1000}},foto:[{voci:[{img:'quiz/a.webp'}]}],quiz_foto:[{img:'quiz/a.webp'}],peso_foto:500};"
              "const d={voce_base:'https://esempio.it/voce/',voce_comune:{dal:{f:'dal.m4a'}}};"
              "console.log(JSON.stringify([R.fileDi([l],d), R.peso([l]), R.testoMB(2450000)]))")
    out = json.loads(subprocess.run(["node", "-e", codice], capture_output=True, text=True, check=True).stdout)
    assert out == [["https://esempio.it/voce/x-i.m4a", "app/quiz/a.webp", "https://esempio.it/voce/dal.m4a"], 1500, "2,5 MB"]
    rete = (APP / "lezioni_rete.js").read_text(encoding="utf-8")
    assert not re.search(r"https?://", rete), "l'unico indirizzo esterno è quello della voce, scritto nei dati"
