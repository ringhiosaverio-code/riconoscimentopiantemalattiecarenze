"""Domande da agronomo (app/domande.js): domanda decisiva, domande sulla coltura, regola della melata, danno
attribuito all'insetto giusto, domanda dai riquadri."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

APP = Path(__file__).resolve().parents[1] / "app"
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def js(expr):
    script = f"const Q=require({json.dumps(str(APP / 'domande.js'))});console.log(JSON.stringify({expr}))"
    return json.loads(subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout)


SEGNI = [
    {"id": "patina_nera", "classi": ["fum"]},
    {"id": "puntini_ruvidi", "classi": ["mel"]},
    {"id": "muffa", "classi": ["bot"]},
]
LAB = ["fum", "mel", "bot", "sana"]


def test_domanda_decisiva_separa_le_prime_due_cause():
    d = js(f"Q.domandaDecisiva({json.dumps(SEGNI)}, [0.40, 0.35, 0.02, 0.23], {json.dumps(LAB)}, {{}})")
    assert d["segno"]["id"] in ("patina_nera", "puntini_ruvidi")
    assert d["punti"] >= 0.35
    # già risposta: si passa all'altra
    d2 = js(f"Q.domandaDecisiva({json.dumps(SEGNI)}, [0.40, 0.35, 0.02, 0.23], {json.dumps(LAB)}, "
            f"{{k_{d['segno']['id']}: 'si'}})")
    assert d2["segno"]["id"] != d["segno"]["id"]


def test_nessuna_domanda_se_le_cause_non_sono_nella_chiave():
    assert js(f"Q.domandaDecisiva({json.dumps(SEGNI)}, [0.01, 0.01, 0.01, 0.97], {json.dumps(LAB)}, {{}})") is None


def test_incerto():
    assert js("Q.incerto([0.5, 0.3, 0.2])") is True
    assert js("Q.incerto([0.9, 0.05, 0.05])") is False
    assert js("Q.incerto([0.62, 0.3, 0.08])") is True


def test_seconda_causa():
    # anche con la prima sopra il 60% si chiede se la seconda causa arriva al 10% (oidio o peronospora della vite)
    assert js("Q.secondaCausa([0.68, 0.16, 0.16])") is True
    assert js("Q.secondaCausa([0.85, 0.09, 0.06])") is False
    assert js("Q.secondaCausa([0.5, 0.3, 0.2])") is True


COLT = [{"id": "germogli_rossi", "si": ["limone"], "fra": ["limone", "arancio", "mandarino"], "breve": "germogli rossi",
         "nota": "nel limone sono rossi"}]
PLAB = ["limone", "arancio", "mandarino", "avocado"]


def test_domanda_coltura_e_risposta():
    d = js(f"Q.domandaColtura({json.dumps(COLT)}, [0.45, 0.40, 0.05, 0.10], {json.dumps(PLAB)}, {{}}, 0.9)")
    assert d["domanda"]["id"] == "germogli_rossi" and set(d["tra"]) == {"limone", "arancio"}
    si = js(f"Q.applicaColtura({json.dumps(COLT)}, [0.45, 0.40, 0.05, 0.10], {json.dumps(PLAB)}, {{c_germogli_rossi: 'si'}})")
    no = js(f"Q.applicaColtura({json.dumps(COLT)}, [0.45, 0.40, 0.05, 0.10], {json.dumps(PLAB)}, {{c_germogli_rossi: 'no'}})")
    assert si["plant"][0] > 0.8 and no["plant"][1] > si["plant"][1]
    assert abs(sum(si["plant"]) - 1) < 1e-6 and si["note"]
    # avocado non è tra le colture della domanda: nessuna domanda
    assert js(f"Q.domandaColtura({json.dumps(COLT)}, [0.5, 0.05, 0.05, 0.40], {json.dumps(PLAB)}, {{}}, 0.9)") is None


MEL = {"classi": ["fum"], "insetti": ["coccus"], "danni": {"cocc": 0.5}, "soglia": 0.3, "fattore": 2}
DLAB = ["fum", "mel", "cocc", "sana"]


def test_melata_alza_la_fumaggine_solo_con_indizio_e_coltura_compatibile():
    p = [0.2, 0.4, 0.1, 0.3]
    con = js(f"Q.applicaMelata({json.dumps(MEL)}, {json.dumps(p)}, {json.dumps(DLAB)}, [['limone'],[],[],[]], [0.6, 0.4], ['coccus', 'altro'], 'limone')")
    assert con["applicata"] and con["disease"][0] > 0.2 and abs(sum(con["disease"]) - 1) < 1e-6
    senza = js(f"Q.applicaMelata({json.dumps(MEL)}, {json.dumps(p)}, {json.dumps(DLAB)}, [['limone'],[],[],[]], [0.1, 0.9], ['coccus', 'altro'], 'limone')")
    assert not senza["applicata"] and senza["disease"] == p
    # coltura non compatibile con la fumaggine
    altra = js(f"Q.applicaMelata({json.dumps(MEL)}, {json.dumps(p)}, {json.dumps(DLAB)}, [['limone'],[],[],[]], [0.6, 0.4], ['coccus', 'altro'], 'vite')")
    assert not altra["applicata"]
    # prima risposta già la colonia dell'insetto: non si cambia
    col = js(f"Q.applicaMelata({json.dumps(MEL)}, [0.2, 0.1, 0.6, 0.1], {json.dumps(DLAB)}, [['limone'],[],[],[]], [0.6, 0.4], ['coccus', 'altro'], 'limone')")
    assert not col["applicata"]
    # cocciniglie nel lettore delle malattie pesano la metà: 0.1 * 0.5 sotto soglia
    assert js(f"Q.indizioMelata({json.dumps(MEL)}, {json.dumps(p)}, {json.dumps(DLAB)}, null, [])") == pytest.approx(0.05)


TRASF = [{"da": "mine_mosche", "a": "minatrice_agrumi", "colture": ["citrus_limon"], "insetti": ["phyllocnistis"],
          "soglia": 0.5, "nota": "n"}]
DL = ["mine_mosche", "minatrice_agrumi", "sana"]


def test_mine_sugli_agrumi_passano_alla_minatrice_degli_agrumi():
    # il lettore degli insetti vede la minatrice degli agrumi: tutta la quota passa
    r = js(f"Q.applicaTrasferimenti({json.dumps(TRASF)}, [0.6, 0.1, 0.3], {json.dumps(DL)}, [0.8, 0.2], "
           f"['phyllocnistis', 'liriomyza'], null)")
    assert r["disease"] == pytest.approx([0.0, 0.7, 0.3]) and r["fatti"][0]["coltura"] is False
    # coltura agrumi nota: passa anche senza il lettore degli insetti
    r = js(f"Q.applicaTrasferimenti({json.dumps(TRASF)}, [0.6, 0.1, 0.3], {json.dumps(DL)}, null, [], 'citrus_limon')")
    assert r["disease"] == pytest.approx([0.0, 0.7, 0.3]) and r["fatti"][0]["coltura"] is True
    # carciofo con Liriomyza: nessun cambio
    r = js(f"Q.applicaTrasferimenti({json.dumps(TRASF)}, [0.6, 0.1, 0.3], {json.dumps(DL)}, [0.1, 0.9], "
           f"['phyllocnistis', 'liriomyza'], 'cynara_cardunculus')")
    assert r["disease"] == pytest.approx([0.6, 0.1, 0.3]) and r["fatti"] == []


def test_domanda_dai_riquadri():
    # foto intera incerta (prima la sana al 40%), un riquadro vede la fumaggine al 70%: si chiede la patina nera
    riq = [{"nome": "in alto a destra", "disease": [0.7, 0.1, 0.1, 0.1]},
           {"nome": "al centro", "disease": [0.2, 0.1, 0.1, 0.6]}]
    r = js(f"Q.domandaRiquadri({json.dumps(SEGNI)}, [0.05, 0.3, 0.25, 0.4], {json.dumps(riq)}, {json.dumps(LAB)}, {{}}, 0.5)")
    assert r["segno"]["id"] == "patina_nera" and r["riquadro"] == "in alto a destra" and r["p"] == pytest.approx(0.7)
    # foto intera sicura: nessuna domanda (i riquadri non si guardano)
    assert js(f"Q.domandaRiquadri({json.dumps(SEGNI)}, [0.02, 0.03, 0.05, 0.9], {json.dumps(riq)}, {json.dumps(LAB)}, {{}}, 0.5)") is None
    # il riquadro vede la stessa prima causa della foto intera, o sotto soglia, o segno già risposto: nessuna domanda
    assert js(f"Q.domandaRiquadri({json.dumps(SEGNI)}, [0.45, 0.3, 0.15, 0.1], {json.dumps(riq)}, {json.dumps(LAB)}, {{}}, 0.5)") is None
    assert js(f"Q.domandaRiquadri({json.dumps(SEGNI)}, [0.05, 0.3, 0.25, 0.4], {json.dumps(riq)}, {json.dumps(LAB)}, {{}}, 0.8)") is None
    assert js(f"Q.domandaRiquadri({json.dumps(SEGNI)}, [0.05, 0.3, 0.25, 0.4], {json.dumps(riq)}, {json.dumps(LAB)}, "
              f"{{k_patina_nera: 'no'}}, 0.5)") is None
    # segno che si giudica solo sulla foglia intera (riquadri: false): nessuna domanda
    segni_interi = [dict(s, riquadri=False) if s["id"] == "patina_nera" else s for s in SEGNI]
    assert js(f"Q.domandaRiquadri({json.dumps(segni_interi)}, [0.05, 0.3, 0.25, 0.4], {json.dumps(riq)}, {json.dumps(LAB)}, {{}}, 0.5)") is None
    # la causa del riquadro non ha segni nella chiave: nessuna domanda
    riq2 = [{"nome": "in basso", "disease": [0.1, 0.1, 0.1, 0.7]}]
    assert js(f"Q.domandaRiquadri({json.dumps(SEGNI)}, [0.05, 0.5, 0.35, 0.1], {json.dumps(riq2)}, {json.dumps(LAB)}, {{}}, 0.5)") is None


def test_domanda_insetti_dai_riquadri():
    segni = [{"id": "scudetti", "classi": ["coc"]}, {"id": "afidi", "classi": ["afi"]}]
    lab = ["coc", "afi", "fum", "sana"]
    plab = ["saissetia", "coccus", "aphis", "coccinella"]
    cfg = {"soglia": 0.4, "gruppi": [{"segno": "scudetti", "nome": "cocciniglie", "danni": ["coc"], "insetti": ["saissetia", "coccus"]},
                                     {"segno": "afidi", "nome": "afidi", "danni": ["afi"], "insetti": ["aphis"]}]}
    riq = [{"nome": "in alto a sinistra", "disease": [0.1, 0.1, 0.2, 0.6], "pest": [0.25, 0.2, 0.1, 0.45]},
           {"nome": "in basso", "disease": [0.1, 0.1, 0.2, 0.6], "pest": [0.05, 0.05, 0.3, 0.6]}]
    incerta = [0.1, 0.05, 0.35, 0.5]

    def chiedi(p, riquadri=riq, risposte=None, c=cfg):
        return js(f"Q.domandaInsettiRiquadri({json.dumps(segni)}, {json.dumps(p)}, {json.dumps(riquadri)}, {json.dumps(lab)}, "
                  f"{json.dumps(plab)}, {json.dumps(c)}, {json.dumps(risposte or {})})")
    # le due cocciniglie insieme fanno il 45% in un riquadro: si chiede degli scudetti
    d = chiedi(incerta)
    assert d["segno"]["id"] == "scudetti" and d["gruppo"] == "cocciniglie" and d["riquadro"] == "in alto a sinistra"
    assert d["p"] == pytest.approx(0.45)
    # foto intera sicura, danno già prima causa, segno già risposto, soglia più alta: nessuna domanda
    assert chiedi([0.02, 0.03, 0.05, 0.9]) is None
    assert chiedi([0.5, 0.05, 0.3, 0.15]) is None
    assert chiedi(incerta, risposte={"k_scudetti": "no"}) is None
    assert chiedi(incerta, c=dict(cfg, soglia=0.5)) is None
    # riquadri senza lettura degli insetti (app vecchia): nessuna domanda
    assert chiedi(incerta, riquadri=[{"nome": "x", "disease": [0.1, 0.1, 0.2, 0.6]}]) is None


def test_insetti_riquadri_pubblicati():
    K = json.load(open(APP / "data" / "chiave_sintomi.json", encoding="utf-8"))
    R = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    ir, ids = K["insetti_riquadri"], {s["id"] for s in K["segni"]}
    insetti = {c["label"] for c in R["pest"]["classes"]}
    nomi = {c["label"]: c["name"].lower() for c in R["pest"]["classes"]}
    assert 0 < ir["soglia"] < 1 and ir["colture"]
    for g in ir["gruppi"]:
        assert g["segno"] in ids and set(g["insetti"]) <= insetti
        # nei gruppi solo i parassiti, non i loro nemici naturali
        assert not any(k in nomi[x] for x in g["insetti"] for k in ("parassitoid", "predatrice"))


def test_chiave_pubblicata_ha_coltura_e_melata():
    K = json.load(open(APP / "data" / "chiave_sintomi.json", encoding="utf-8"))
    R = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    piante = {c["label"] for c in R["plant"]["classes"]}
    malattie = {c["label"] for c in R["disease"]["classes"]}
    assert K["coltura"] and all(set(q["si"]) <= piante and set(q["fra"]) <= piante for q in K["coltura"])
    assert set(K["melata"]["classi"]) <= malattie and set(K["melata"]["danni"]) <= malattie
    ids = {s["id"] for s in K["segni"]}
    assert {"patina_nera", "puntini_ruvidi", "macchia_grassa"} <= ids
    for t in K["trasferimenti"]:
        assert {t["da"], t["a"]} <= malattie and set(t["colture"]) <= piante


# coltura e malattia che si contraddicono (docs/miglioramento.md §66)
PC = ["limone", "arancio", "mandarino", "frumento", "aglio", "vite", "melo", "pero"]
OSP = [[], ["frumento"], ["vite", "melo", "pero", "limone", "arancio"], ["vite"], ["frumento"]]  # per malattia: [] = tutte


def cem(piante, malattie, soglie="{}", assenti="null"):
    return js(f"Q.colturaEMalattia({json.dumps(piante)}, {json.dumps(malattie)}, {json.dumps(PC)}, {json.dumps(OSP)}, "
              f"{soglie}, {assenti})")


def piante(**p):
    return [p.get(c, 0.0) for c in PC]


def test_coltura_sicura_e_compatibile():
    e = cem(piante(vite=0.97, melo=0.02), [0.1, 0.0, 0.0, 0.9, 0.0])
    assert e["tipo"] == "foto" and PC[e["vista"]] == "vite"


def test_malattia_riconosciuta_smentisce_la_coltura_vista():
    # la ruggine del frumento con le foglie prese per aglio (93%): la coltura è il frumento
    e = cem(piante(aglio=0.93, frumento=0.05), [0.05, 0.9, 0.0, 0.0, 0.05])
    assert e["tipo"] == "malattia" and PC[e["coltura"]] == "frumento" and e["pColtura"] == 0.05
    # anche se la coltura è incerta
    assert cem(piante(aglio=0.6, frumento=0.3), [0.05, 0.9, 0.0, 0.0, 0.05])["tipo"] == "malattia"


def test_malattia_di_molte_colture_non_sceglie_la_coltura():
    e = cem(piante(frumento=0.95), [0.02, 0.0, 0.95, 0.03, 0.0])
    assert e["tipo"] == "dubbia" and PC[e["vista"]] == "frumento"


def test_malattia_incerta_o_di_tutte_le_colture_non_smentisce():
    assert cem(piante(aglio=0.95), [0.3, 0.45, 0.0, 0.25, 0.0])["tipo"] == "foto"  # sotto la soglia del 50%
    assert cem(piante(aglio=0.95), [0.9, 0.05, 0.0, 0.05, 0.0])["tipo"] == "foto"  # vale per tutte le colture
    assert cem(piante(aglio=0.5, frumento=0.3), [0.3, 0.45, 0.0, 0.25, 0.0])["tipo"] == "incerta"


def test_quarantena_assente_non_smentisce_la_coltura():
    assert cem(piante(aglio=0.93), [0.0, 0.9, 0.0, 0.1, 0.0], assenti="[false, true, false, false, false]")["tipo"] == "foto"


# spinta a priori sulla fumaggine (docs/miglioramento.md §71)
def test_spinta_moltiplica_la_classe_e_rinormalizza():
    p = [0.1, 0.2, 0.3, 0.4]
    q = js(f"Q.spingi({{'b': 2}}, ['a', 'b', 'c', 'd'], {json.dumps(p)})")
    assert sum(q) == pytest.approx(1.0)
    # come aggiungere 2 al logit della classe: il rapporto tra le altre non cambia, quello con la classe cresce di exp(2)
    assert q[0] / q[2] == pytest.approx(p[0] / p[2])
    assert q[1] / q[2] == pytest.approx(p[1] / p[2] * 7.38905609893065)
    assert q[1] > p[1] and q[3] < p[3]


def test_senza_spinte_o_con_classi_assenti_non_cambia_nulla():
    p = [0.1, 0.2, 0.3, 0.4]
    assert js(f"Q.spingi(null, ['a', 'b', 'c', 'd'], {json.dumps(p)})") == p
    assert js(f"Q.spingi({{'x': 2}}, ['a', 'b', 'c', 'd'], {json.dumps(p)})") == p
    assert js(f"Q.spingi({{'b': 0}}, ['a', 'b', 'c', 'd'], {json.dumps(p)})") == p


def test_spinta_pubblicata_coincide_con_la_configurazione():
    """readers.json è generato da scripts/build_web.py: la tabella delle spinte viene da configs/spinte_classi.yaml."""
    import yaml
    conf = yaml.safe_load(open(APP.parent / "configs" / "spinte_classi.yaml", encoding="utf-8"))
    R = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    for lettore, t in conf.pop("temperatura").items():
        assert R[lettore]["temperatura"] == t and 0.8 <= t <= 1.2
    for lettore, spinte in conf.items():
        etichette = {c["label"] for c in R[lettore]["classes"]}
        assert set(spinte) <= etichette
        assert R[lettore]["spinte"] == {k: float(v) for k, v in spinte.items()}
        # spinte più grandi di 4 alzano i falsi allarmi (§71); -30 spegne una classe imparata da foto sbagliate (§74)
        assert all(0 < v <= 4 or v == -30 for v in spinte.values())
    assert R["disease"]["spinte"]["agml_lemon:Sooty Mould"] == 2.0


def test_le_classi_spente_non_escono_piu():
    R = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    etichette = [c["label"] for c in R["disease"]["classes"]]
    spente = [k for k, v in R["disease"]["spinte"].items() if v < 0]
    assert sorted(spente) == ["agml_lemon:Bacterial Blight", "agml_lemon:Curl Virus", "agml_lemon:Spider Mites", "citrus_anthracnose"]
    p = [0.0] * len(etichette)
    p[etichette.index("citrus_anthracnose")], p[etichette.index("healthy")] = 0.99, 0.01
    q = js(f"Q.spingi({json.dumps(R['disease']['spinte'])}, {json.dumps(etichette)}, {json.dumps(p)})")
    assert q[etichette.index("healthy")] > 0.999999 and q[etichette.index("citrus_anthracnose")] < 1e-9


def test_la_temperatura_rende_piu_decise_le_risposte_senza_cambiare_l_ordine():
    p = [0.1, 0.2, 0.3, 0.4]
    q = js(f"Q.tempera({json.dumps(p)}, 0.95)")
    assert sum(q) == pytest.approx(1.0)
    assert q == sorted(q) and q[3] > p[3] and q[0] < p[0]
    assert js(f"Q.tempera({json.dumps(p)}, 1)") == p and js(f"Q.tempera({json.dumps(p)}, null)") == p


def test_l_app_applica_la_spinta_alla_lettura_principale():
    s = (APP / "app.js").read_text(encoding="utf-8")
    assert "Domande.spingi(DATA.readers.disease.spinte" in s
    assert "Domande.tempera(res.disease, DATA.readers.disease.temperatura)" in s
    # la lettura a riquadri (soglie proprie) resta senza spinta positiva: le misure valgono per la foto intera; le classi
    # spente invece non escono nemmeno dai riquadri
    assert s.count("Domande.spingi(") == 2 and "if (sp[k] < 0) spente[k] = sp[k];" in s
    assert "disease: senzaSpente('disease'," in s
