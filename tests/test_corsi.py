"""Corsi di riconoscimento: app/data/corsi.json (scripts/corsi.py da configs/corsi.yaml) e consigli in base agli errori
del quiz (app/corsi.js)."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
CORSI = APP / "data" / "corsi.json"
pytestmark = pytest.mark.skipif(not CORSI.exists(), reason="app/data/corsi.json non costruito")
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def js(expr, corsi=None):
    pre = f"const C=require({json.dumps(str(APP / 'corsi.js'))});"
    if corsi is not None:
        pre += f"const K={json.dumps(corsi)};"
    script = pre + f"console.log(JSON.stringify({expr}))"
    return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)


def dati():
    return json.load(open(CORSI, encoding="utf-8"))


def test_corsi_coprono_le_classi_del_quiz():
    d = dati()
    quiz = json.load(open(APP / "data" / "quiz.json", encoding="utf-8"))
    classi = {q["head"] + "|" + q["label"] for q in quiz}
    coperte = {c[0] for co in d["corsi"] for le in co["lezioni"] for c in le["classi"]}
    assert coperte <= classi
    assert len(coperte) >= 0.98 * len(classi)  # al più qualche classe rara fuori dai corsi
    tipi = {co["id"]: co["tipo"] for co in d["corsi"]}
    for t in ("colture", "funghi", "batteri_virus", "succhiatori", "masticatori", "acari", "carenze"):
        assert tipi.get(t) == "argomento"
    for t in ("agrumi", "olivo", "vite", "orticole"):
        assert tipi.get(t) == "coltura"


def test_lezioni_con_foto_del_quiz_e_testi():
    d = dati()
    quiz = json.load(open(APP / "data" / "quiz.json", encoding="utf-8"))
    foto = {}
    for q in quiz:  # la stessa foto può servire a più domande (coltura e malattia)
        foto.setdefault(q["img"], set()).add(q["head"] + "|" + q["label"])
    for co in d["corsi"]:
        assert co["titolo"] and co["breve"] and co["perche"] and co["lezioni"]
        assert co["n_classi"] == len({c[0] for le in co["lezioni"] for c in le["classi"]})
        for le in co["lezioni"]:
            assert le["classi"] or le["testo"], (co["id"], le["titolo"])  # le introduzioni sono solo testo
            for k, img in le["classi"]:
                assert k in foto.get(img, ())  # l'esempio è una foto del quiz della stessa classe
                assert (APP / "quiz" / img).exists()
        for p in co["coppie"]:
            labels = {c[0].split("|", 1)[1] for le in co["lezioni"] for c in le["classi"]}
            assert p["a"] in labels and p["b"] in labels and p["tip"]


def test_corsi_per_coltura_solo_foto_di_quelle_colture():
    d = dati()
    quiz = json.load(open(APP / "data" / "quiz.json", encoding="utf-8"))
    piante = {(q["img"], q["head"] + "|" + q["label"]): q["plant"] for q in quiz}
    for co in d["corsi"]:
        if co["tipo"] != "coltura":
            assert co["piante"] is None
            continue
        assert co["piante"]
        for le in co["lezioni"]:
            for k, img in le["classi"]:
                assert piante[img, k] in co["piante"]
    agrumi = next(c for c in d["corsi"] if c["id"] == "agrumi")
    assert all(re.search(r"citrus|agrum|fortunella|poncirus", p) for p in agrumi["piante"])


def test_insetti_utili_e_acari_nel_corso_giusto():
    d = dati()
    corso = {co["id"]: {c[0] for le in co["lezioni"] for c in le["classi"]} for co in d["corsi"]}
    assert "disease|bw:didymella_bryoniae" not in corso["succhiatori"]
    acari = [k for k in corso["acari"] if k.startswith("pest|")]
    assert acari and not any(k in corso["masticatori"] for k in acari)
    assert not any(k.startswith("pest|") for k in corso["funghi"])
    assert all(k.startswith("deficiency|") for k in corso["carenze"])


# --- consigli (app/corsi.js) ---
FINTI = [
    {"id": "funghi", "tipo": "argomento", "piante": None,
     "lezioni": [{"titolo": "Oidi", "classi": [["disease|oidio", "a.webp"], ["disease|oidio_vite", "b.webp"]]},
                 {"titolo": "Peronospore", "classi": [["disease|pero", "c.webp"]]}]},
    {"id": "insetti", "tipo": "argomento", "piante": None,
     "lezioni": [{"titolo": "Afidi", "classi": [["pest|afide", "d.webp"]]}]},
    {"id": "vite", "tipo": "coltura", "piante": ["vite"],
     "lezioni": [{"titolo": "Malattie", "classi": [["disease|oidio_vite", "b.webp"], ["disease|pero", "e.webp"]]}]},
]


def q(head, label, plant="vite"):
    return {"head": head, "label": label, "plant": plant}


@node
def test_nessun_consiglio_senza_errori():
    st = {}
    for _ in range(3):
        st = js(f"C.registra({json.dumps(st)}, {json.dumps(q('disease', 'pero'))}, true)")
    assert st == {"disease|pero|vite": [3, 0, 1]}
    assert js(f"C.consigliati(K, {json.dumps(st)}, 3)", FINTI) == []


@node
def test_consiglia_prima_il_corso_con_piu_errori():
    st = {"disease|pero|vite": [0, 2, 0], "disease|oidio|pomodoro": [0, 1, 0], "pest|afide|agrumi": [5, 1, 0]}
    out = js(f"C.consigliati(K, {json.dumps(st)}, 3).map(x => [x.corso.id, x.stato.daRipassare, x.stato.lezione])", FINTI)
    assert [o[0] for o in out] == ["funghi", "vite", "insetti"]
    assert out[0][1] == ["disease|pero", "disease|oidio"]  # prima la classe più sbagliata
    assert out[0][2] == 1  # lezione Peronospore
    # i corsi per coltura contano solo le foto di quella coltura: l'oidio sul pomodoro non c'entra con la vite
    assert out[1][1] == ["disease|pero"]


@node
def test_al_piu_un_corso_per_coltura_tra_i_consigliati():
    corsi = FINTI + [{"id": "orto", "tipo": "coltura", "piante": ["vite", "pomodoro"],
                      "lezioni": [{"titolo": "Tutto", "classi": [["disease|oidio", "a.webp"], ["disease|pero", "c.webp"],
                                                                 ["pest|afide", "d.webp"]]}]}]
    st = {"disease|pero|vite": [0, 2, 0], "disease|oidio|pomodoro": [0, 1, 0], "pest|afide|vite": [0, 1, 0]}
    ids = js(f"C.consigliati(K, {json.dumps(st)}, 3).map(x => x.corso.id)", corsi)
    assert ids == ["orto", "funghi", "insetti"]  # "vite" resta fuori: c'è già un corso per coltura
    assert len(js(f"C.consigliati(K, {json.dumps(st)}, 5)", corsi)) == 4  # se mancano corsi per argomento si riempie


@node
def test_risposta_giusta_dopo_l_errore_toglie_il_consiglio():
    st = js(f"C.registra({{}}, {json.dumps(q('pest', 'afide', 'agrumi'))}, false)")
    assert [x for x in js(f"C.consigliati(K, {json.dumps(st)}).map(x => x.corso.id)", FINTI)] == ["insetti"]
    st = js(f"C.registra({json.dumps(st)}, {json.dumps(q('pest', 'afide', 'agrumi'))}, true)")
    assert st["pest|afide|agrumi"] == [1, 1, 1]
    assert js(f"C.consigliati(K, {json.dumps(st)})", FINTI) == []
    s = js(f"C.stato(K[1], {json.dumps(st)})", FINTI)
    assert s["ripassate"] == ["pest|afide"] and s["ok"] == 1 and s["ko"] == 1


@node
def test_errori_del_vecchio_ripasso_valgono_per_tutti_i_corsi():
    st = js("C.daErrori({'disease|oidio_vite': 4, 'pest|afide': 1})")
    assert st == {"disease|oidio_vite|*": [0, 2, 0], "pest|afide|*": [0, 1, 0]}
    ids = js(f"C.consigliati(K, {json.dumps(st)}, 5).map(x => x.corso.id)", FINTI)
    assert set(ids) == {"funghi", "vite", "insetti"}


@node
def test_dove_ripassare_preferisce_il_corso_per_argomento():
    d = js(f"(function(){{var r=C.dove(K, {json.dumps(q('disease', 'pero'))});return [r.corso.id, r.lezione]}})()", FINTI)
    assert d == ["funghi", 1]
    assert js(f"C.dove(K, {json.dumps(q('disease', 'sconosciuta'))})", FINTI) is None


@node
def test_corsi_veri_con_errori_simulati():
    d = dati()
    quiz = json.load(open(APP / "data" / "quiz.json", encoding="utf-8"))
    # errori su due cocciniglie degli agrumi: tra i consigliati c'è il corso sugli insetti succhiatori o sugli agrumi
    cocc = [x for x in quiz if x["head"] == "pest" and re.search(r"citrus|agrum", x["plant"] or "")
            and re.search(r"cocciniglia|cotonello", x.get("name", ""), re.I)][:2]
    assert cocc
    st = {}
    for x in cocc:
        st = js(f"C.registra({json.dumps(st)}, {json.dumps(x)}, false)")
    ids = js(f"C.consigliati(K.corsi, {json.dumps(st)}, 3).map(x => x.corso.id)", d)
    assert ids and set(ids) <= {"succhiatori", "agrumi", "masticatori", "danni"}
    assert "succhiatori" in ids or "agrumi" in ids


def test_app_ha_la_scheda_corsi():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    app = (APP / "app.js").read_text(encoding="utf-8")
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert 'id="t-corsi"' in html and 'id="tab-corsi"' in html and "app/corsi.js" in html
    assert "repeat(5,1fr)" in html  # cinque voci in basso
    assert "'corsi'" in app and "Corsi.registra" in app and "corsi.json" in app
    assert "./app/corsi.js" in sw and "./app/data/corsi.json" in sw
    assert "renderScheda" in app and "VISTA_NOME" in app


def test_gallerie_per_vista_con_foto_presenti():
    """Ogni classe ha una galleria: foto esistenti, viste note e nell'ordine (es. uova prima dell'adulto), al più 2 per
    vista; le foto cercate apposta per i corsi portano autore e licenza."""
    d = dati()
    ordine = {"plant": ["piantina", "foglia", "fiore", "frutto", "tronco", "radice o tubero", "pianta intera"],
              "disease": ["foglia", "frutto", "ramo o tronco", "fiore", "radice o colletto", "pianta intera"],
              "pest": ["uova", "larva", "ninfa", "pupa", "adulto", "colonia", "danno"],
              "deficiency": ["foglia", "frutto", "pianta intera"]}
    for k, c in d["classi"].items():
        head = k.split("|")[0]
        assert c["foto"], k
        viste = [f[1] for f in c["foto"] if f[1]]
        assert all(v in ordine[head] for v in viste), k
        assert viste == sorted(viste, key=ordine[head].index), k
        assert all(viste.count(v) <= 2 for v in viste), k
        for f in c["foto"]:
            assert (APP / "quiz" / f[0]).exists(), f
            if f[0].startswith("c"):
                assert len(f) == 4 and re.search(r"CC0|CC BY|iNaturalist", f[3]), f


def test_foto_dei_corsi_con_licenza_aperta():
    p = ROOT / "configs" / "corsi_foto.json"
    if not p.exists():
        pytest.skip("nessuna foto cercata per i corsi")
    for f in json.load(open(p, encoding="utf-8")):
        if not f.get("img"):
            continue
        assert re.search(r"\((CC0|CC BY|CC BY-NC)\)|no rights reserved|CC0", f["credit"]), f["credit"]
        assert f["obs"].startswith("https://www.inaturalist.org/observations/")


def test_schede_approfondite():
    """Colture con organi e fasi dell'anno; insetti con gli stadi; malattie con ciclo e sintomi per organo."""
    d = dati()
    C = d["classi"]
    titoli = lambda k: [s[0] for s in C[k]["sezioni"]]  # noqa: E731
    for k in ("plant|olea_europaea", "plant|citrus_limon", "plant|vitis_vinifera", "plant|solanum_lycopersicum"):
        t = titoli(k)
        for x in ("Foglia", "Fiore", "Frutto", "Tronco o fusto", "L'anno della coltura al Sud"):
            assert x in t, (k, x)
    assert "Radici, tuberi, bulbi" in titoli("plant|solanum_tuberosum")
    stadi = dict(C["pest|inat:bactrocera_oleae"]["sezioni"])["Gli stadi"]
    assert [s[0] for s in stadi] == ["Uova", "Larva", "Pupa o crisalide", "Adulto"]
    for k in ("disease|inat:plasmopara_viticola", "disease|eppo:DEUTTR", "disease|inat:venturia_oleaginea"):
        t = titoli(k)
        assert "Ciclo della malattia" in t and "Sintomi per organo" in t and "Fasi della coltura a rischio" in t, k
    piante = [k for k in C if k.startswith("plant|")]
    assert all("Foglia" in titoli(k) for k in piante)
    insetti = [k for k in C if k.startswith("pest|inat:")]
    con_stadi = [k for k in insetti if "Gli stadi" in titoli(k)]
    assert len(con_stadi) >= 0.6 * len(insetti)


def test_schede_yaml_solo_classi_esistenti():
    import yaml
    x = yaml.safe_load(open(ROOT / "configs" / "corsi_schede.yaml", encoding="utf-8"))
    C = dati()["classi"]
    # una classe del modello rimasta senza foto nel quiz non sta nei corsi, ma la sua scheda resta per quando le foto tornano
    lettori = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    note = set(C) | {f"{h}|{c['label']}" for h, v in lettori.items() for c in v["classes"]}
    for sez, head in (("colture", "plant"), ("insetti", "pest"), ("malattie", "disease")):
        assert not [k for k in x[sez] if f"{head}|{k}" not in note], sez
