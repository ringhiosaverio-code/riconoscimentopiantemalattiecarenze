"""Sezione «Cultivar» (Impara › Cultivar): configs/cultivar_calabria.yaml + configs/cultivar_riferimento.yaml + atlante ARSSA
+ OleaDB + VIVC → app/data/cultivar.json → app/cultivar.js."""
from __future__ import annotations

import importlib.util
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def _costruttore():
    spec = importlib.util.spec_from_file_location("build_cultivar", ROOT / "scripts" / "build_cultivar.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def dati() -> dict:
    return json.loads((APP / "data" / "cultivar.json").read_text(encoding="utf-8"))


def per_id() -> dict:
    return {r["id"]: r for r in dati()["cultivar"]}


def test_il_file_dell_app_e_aggiornato():
    assert _costruttore().costruisci() == dati(), "rifare: python scripts/build_cultivar.py"


def test_ogni_sensibilita_ha_livello_tipo_e_fonte():
    d = dati()
    livelli = {x["id"] for x in d["livelli"]}
    for r in d["cultivar"]:
        assert r["fonti"], r["id"]
        for s in r["sens"]:
            assert s["livello"] in livelli and s["tipo"] in ("malattia", "insetto", "clima", "carenza", "altro"), (r["id"], s)
            assert s["fonti"] and all(f in d["fonti"] for f in s["fonti"]), (r["id"], s)


def test_le_fonti_hanno_titolo_e_indirizzo_sicuro():
    for k, f in dati()["fonti"].items():
        assert f["titolo"].strip() and f["url"].startswith("https://"), k


def test_le_fonti_elencate_si_usano_tutte():
    d = dati()
    usate = {f for r in d["cultivar"] for f in r["fonti"]} | {f for r in d["cultivar"] for s in r["sens"] for f in s["fonti"]} | \
            {f for c in d["colture"].values() for f in c["fonti"]}
    assert set(d["fonti"]) - usate == set(), "fonti elencate ma mai citate"


def test_le_foto_esistono_e_portano_il_credito():
    d = dati()
    assert "ARSSA" in d["credito_foto"] and "autorizzata" in d["credito_foto"]
    n = 0
    for r in d["cultivar"]:
        for f in r["foto"] + ([r["mini"]] if r["mini"] else []):
            assert (APP / "foto_cultivar" / f).is_file(), (r["id"], f)
        assert (not r["foto"]) or r["mini"], f"{r['id']}: foto senza miniatura"
        n += len(r["foto"])
    assert n == d["conteggi"]["foto"] == 585


def test_le_foto_sono_leggere():
    pesi = [f.stat().st_size for f in (APP / "foto_cultivar" / "atl").glob("*.webp")]
    assert len(pesi) == 585 + 228
    assert max(pesi) < 120_000 and sum(pesi) < 14_000_000


def test_l_atlante_ha_228_varieta_nelle_tre_aree():
    a = json.loads((ROOT / "configs" / "cultivar_atlante_arssa.json").read_text(encoding="utf-8"))
    assert len(a) == 228
    conta = {}
    for r in a:
        conta[r["area"]] = conta.get(r["area"], 0) + 1
    assert conta == {"cosenza": 46, "catanzaro_vibo_crotone": 74, "reggio": 108}
    assert len({r["pagina"] for r in a}) == 228


def test_nessun_testo_resta_con_righe_di_sottolineatura_o_spazi_doppi():
    for r in dati()["cultivar"]:
        for v in [r["nome"], r["dove"], r["descrizione"], r["giudizio"], r["note"]] + [c[1] for c in r["caratteri"]]:
            assert "__" not in v and "  " not in v, (r["id"], v)


def test_zone_valide_e_nessuna_zona_inventata():
    d = dati()
    assert set(d["zone"]) == {"cosenza", "cz_kr_vv", "reggio"}
    for r in d["cultivar"]:
        assert set(r["zone"]) <= set(d["zone"]), r["id"]
    # i vitigni dell'ARSAC con la zona scritta nel testo
    v = per_id()
    assert v["vite-nerello"]["zone"] == ["reggio"] and v["vite-pecorello"]["zone"] == ["cosenza"]
    assert v["vite-nocera"]["zone"] == ["cz_kr_vv", "reggio"], "la Nocera è raccomandata in tutte le province tranne Cosenza"
    assert v["bergamotto-femminello"]["zone"] == ["reggio"]


def test_dove_le_fonti_tacciono_non_si_inventano_sensibilita():
    v = per_id()
    for i in ("olivo-vraja", "olivo-spezzanese", "olivo-dolce-di-cerchiara", "olivo-tonda-di-filadelfia", "olivo-agristigna",
              "bergamotto-fantastico", "clementine-nules", "patata-agria", "cipolla-mezza-campana-medio-precoce", "vite-greco-nero",
              "vite-marsigliana-nera", "peperoncino-rodeo"):
        assert v[i]["sens"] == [], i


def test_le_sensibilita_dell_olivo_sono_quelle_delle_fonti():
    v = per_id()
    car = {s["cosa"]: s for s in v["olivo-carolea"]["sens"]}
    assert car["Occhio di pavone (cicloconio)"]["livello"] == "molto_alta" and car["Mosca dell'olivo"]["livello"] == "molto_alta"
    assert any(s["cosa"].startswith("Tripide") and s["livello"] == "alta" and s["fonti"] == ["tripide"] for s in v["olivo-grossa-di-gerace"]["sens"])
    for i in ("olivo-borgese", "olivo-ciciarello", "olivo-ottobratica", "olivo-tonda-di-filogaso"):
        assert any(s["livello"] == "molto_bassa" and "Verticillium" in s["cosa"] for s in v[i]["sens"]), i
    for i in ("olivo-pennulara", "olivo-zinzifarica"):
        assert any(s["livello"] == "media" and not any(f.startswith("oleadb") for f in s["fonti"]) for s in v[i]["sens"]), i


def test_la_tondina_ha_due_fonti_discordanti_e_lo_dice():
    rogna = [s for s in per_id()["olivo-tondina"]["sens"] if s["cosa"].startswith("Rogna")]
    assert {s["livello"] for s in rogna} == {"alta", "molto_bassa"} and all(s["discordante"] for s in rogna)


def test_il_castagno_di_mammola_ha_le_due_schede_che_non_concordano():
    v = per_id()
    minuta = v["castagno-minuta-di-mammola"]
    assert minuta["foto"] and minuta["atlante"] == 303
    assert {s["livello"] for s in minuta["sens"]} == {"alta", "media"} and any(s.get("discordante") for s in minuta["sens"])
    # il problema segnalato dall'atlante, già coperto dal testo scritto a mano, non si ripete
    assert not any(s["livello"] == "segnalata" for s in minuta["sens"])


def test_il_dottato_unisce_scheda_dell_atlante_e_dop():
    r = per_id()["fico-dottato"]
    assert r["atlante"] == 131 and len(r["foto"]) == 4 and "fichi_cosenza" in r["fonti"]
    assert {s["cosa"] for s in r["sens"]} >= {"Cocciniglia", "Cancro rameale"}
    assert not any(i.startswith("atl-131") for i in per_id())


def test_mesi_di_raccolta_letti_dal_testo():
    b = _costruttore()
    assert b.periodo("Inizio II decade ottobre fine I decade novembre") == ("II decade di ottobre – I decade di novembre", [10, 11])
    assert b.periodo("Inizio III decade novembre fine II decade gennaio")[1] == [1, 11, 12]
    assert b.periodo("Inizio fine") == ("", [])
    testo, mesi = b.periodo("Inizio (fioroni) II decade giugno Fine III decade giugno Inizio (fòrniti) III decade luglio Fine III decade settembre")
    assert mesi == [6, 7, 8, 9] and testo.startswith("Fioroni:")


def test_la_zona_e_la_localita_dell_atlante_si_leggono_bene():
    b = _costruttore()
    assert b.dove_atlante("piante diffuse nel", "cosentino comprensorio (se piante più diffuse) tutta la Calabria") == \
        "Piante diffuse nel cosentino; comprensorio: tutta la Calabria"
    assert b.dove_atlante("", "Zone montane comprensorio Basso Ionio Catanzarese") == "Zone montane; comprensorio: Basso Ionio Catanzarese"
    assert b.dove_atlante("Monte", "Pedivigliano, area del Savuto") == "Monte; comprensorio: Pedivigliano, area del Savuto"


def test_il_giudizio_sul_riconoscimento_c_e_per_ogni_coltura():
    d = dati()
    for k, c in d["colture"].items():
        assert c["fattibilita"] in ("bassa", "media", "alta") and len(c["riconoscere"]) > 80 and c["serve"], k
    assert d["colture"]["olivo"]["fattibilita"] == "bassa" and "86%" in d["colture"]["olivo"]["riconoscere"]
    assert d["colture"]["vite"]["fattibilita"] == "media" and "96,5%" in d["colture"]["vite"]["riconoscere"]
    assert d["colture"]["limone"]["fattibilita"] == "bassa"


def test_il_yaml_e_il_json_dicono_gli_stessi_nomi():
    y = yaml.safe_load((ROOT / "configs" / "cultivar_calabria.yaml").read_text(encoding="utf-8"))
    r = yaml.safe_load((ROOT / "configs" / "cultivar_riferimento.yaml").read_text(encoding="utf-8"))
    nomi = {(c["coltura"], c["nome"]) for c in y["cultivar"] + r["cultivar"]}
    d = dati()
    dentro = {(x["coltura"], x["nome"]) for x in d["cultivar"]}
    assert nomi <= dentro
    assert len([c for c in y["cultivar"] if c.get("ambito", "calabria") == "calabria"]) == 121
    assert len(y["cultivar"]) + len(r["cultivar"]) == len(d["cultivar"]) - 224, "175 del primo file (121 scritte a mano + 54 olivi) + 158 del secondo + 224 dell'atlante non ripresi a mano"
    assert not set(y["fonti"]) & set(r["fonti"]) and not set(y["colture"]) & set(r["colture"]), "i due file non si sovrappongono"


def test_la_sezione_e_collegata_alla_pagina_e_al_service_worker():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'id="t-cultivar"' in html and 'id="tab-cultivar"' in html and 'id="cv-box"' in html
    assert re.search(r'<script src="app/cultivar\.js\?v=\w+"></script>', html) and re.search(r'href="app/cultivar\.css\?v=\w+"', html)
    appjs = (APP / "app.js").read_text(encoding="utf-8")
    assert "'cultivar'" in appjs and "cultivar: 'impara'" in appjs and "initCultivar" in appjs
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert "./app/cultivar.js" in sw and "./app/cultivar.css" in sw and "./app/data/cultivar.json" in sw
    assert "foto_cultivar" in sw, "le foto si salvano man mano che si guardano"


def test_le_foto_delle_cultivar_non_entrano_in_invia_al_cliente():
    assert "foto_cultivar" not in (APP / "condividi.js").read_text(encoding="utf-8")
    assert "Condividi" not in (APP / "cultivar.js").read_text(encoding="utf-8")


@node
def test_filtri_dell_elenco():
    def cerca(**f):
        base = {"ambito": "", "coltura": "", "zona": "", "mese": "", "cerca": "", "foto": False, "sens": False}
        base.update(f)
        script = (f"const C = require({json.dumps(str(APP / 'cultivar.js'))}); const d = require({json.dumps(str(APP / 'data' / 'cultivar.json'))});"
                  f"console.log(JSON.stringify(C.filtra(d, {json.dumps(base)}).map(r => r.id)));")
        return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)

    tutte = cerca()
    assert len(tutte) == 681
    assert len(cerca(ambito="riferimento")) == 311 and len(cerca(ambito="calabria")) == 370
    assert {i.split("-")[0] for i in cerca(ambito="riferimento")} == {"olivo", "vite", "pero", "melo", "fragola", "patata", "frumento_duro", "limone", "arancio", "clementine", "albicocco", "pesco", "ciliegio", "frumento_tenero"}
    assert len(cerca(ambito="riferimento", coltura="vite")) == 40 and len(cerca(ambito="riferimento", coltura="frumento_duro")) == 42
    assert "vite-cabernet-sauvignon" in cerca(ambito="riferimento", coltura="vite") and "vite-cabernet-sauvignon" not in cerca(ambito="calabria")
    assert "pero-abate-fetel" in cerca(cerca="maculatura bruna") and "melo-granny-smith" in cerca(cerca="oidio", coltura="melo")
    assert "olivo-frantoio" in cerca(ambito="riferimento", coltura="olivo") and "olivo-frantoio" not in cerca(ambito="calabria")
    assert "olivo-frantoio" not in cerca(zona="reggio"), "le cultivar di riferimento non hanno una zona calabrese"
    assert not [i for i in cerca(zona="reggio") if per_id()[i]["ambito"] == "riferimento"]
    assert set(cerca(cerca="peronospora")) >= {"vite-nerello", "vite-gaglioppo", "vite-mantonico-bianco"}
    assert "vite-nerello" in cerca(cerca="PERONOSPORA", coltura="vite", zona="reggio")
    assert "vite-nerello" not in cerca(coltura="vite", zona="cosenza")
    assert all(i.startswith("olivo-") or i.startswith("atl-") for i in cerca(coltura="olivo"))
    assert all(i in per_id() and per_id()[i]["foto"] for i in cerca(foto=True)) and len(cerca(foto=True)) == 228
    assert all(per_id()[i]["sens"] for i in cerca(sens=True))
    ottobre_reggio = cerca(coltura="pero", zona="reggio", mese="10")
    assert ottobre_reggio and all(10 in per_id()[i]["mesi"] and "reggio" in per_id()[i]["zone"] for i in ottobre_reggio)
    assert cerca(cerca="mosca dell'olivo") and "olivo-carolea" in cerca(cerca="mosca dell'olivo")
    assert cerca(cerca="zzzzqq") == []


def test_le_cultivar_di_riferimento_dell_olivo_vengono_da_oleadb():
    d = dati()
    rif = [r for r in d["cultivar"] if r["ambito"] == "riferimento" and r["coltura"] == "olivo"]
    assert len(rif) == 54 and d["conteggi"]["di_riferimento"] == 311
    for r in rif:
        assert r["zone"] == [] and r["foto"] == [], r["id"]
        assert any(f.startswith("oleadb_") for f in r["fonti"]), r["id"]
        assert r["sens"], r["id"]
    for r in d["cultivar"]:
        if r["ambito"] == "riferimento":
            assert r["zone"] == [] and r["foto"] == [], r["id"]
    for r in d["cultivar"]:
        assert r["ambito"] in ("calabria", "riferimento")
    assert {r["nome"] for r in rif} >= {"Frantoio", "Leccino", "Moraiolo", "Coratina", "Nocellara del Belice", "Picual", "Arbequina", "Koroneiki"}


def test_oleadb_si_legge_alta_uguale_piu_sensibile_e_si_scrive_quante_pubblicazioni():
    v = per_id()
    lec = {s["cosa"]: s for s in v["olivo-leccino"]["sens"]}
    assert lec["Occhio di pavone (cicloconio)"]["livello"] == "bassa" and lec["Freddo"]["livello"] == "bassa"
    assert lec["Verticillosi (Verticillium dahliae)"]["livello"] == "alta"
    assert "81 pubblicazioni" in lec["Occhio di pavone (cicloconio)"]["nota"] and "73 «bassa»" in lec["Occhio di pavone (cicloconio)"]["nota"]
    assert lec["Mosca dell'olivo"]["livello"] == "variabile" and "Pareri divisi" in lec["Mosca dell'olivo"]["nota"]
    cel = {s["cosa"]: s for s in v["olivo-cellina-di-nardo"]["sens"]}
    assert cel["Xylella fastidiosa"]["livello"] == "alta" and cel["Mosca dell'olivo"]["livello"] == "bassa"
    car = {s["cosa"]: s for s in v["olivo-carolea"]["sens"]}
    assert car["Mosca dell'olivo"]["livello"] == "molto_alta" and "oleadb_6" in car["Mosca dell'olivo"]["fonti"], "stessa lettura delle fonti scritte a mano"


def test_la_fonte_oleadb_e_citata_per_ogni_cultivar_e_il_collegamento_e_alla_sua_scheda():
    d = dati()
    for r in d["cultivar"]:
        for f in r["fonti"]:
            assert f in d["fonti"], (r["id"], f)
            if f.startswith("oleadb_"):
                assert d["fonti"][f]["url"].startswith("https://www.oleadb.it/scheda/cultivars/") and "OleaDB" in d["fonti"][f]["titolo"]
    # OleaDB non dichiara una licenza: si tengono solo conteggi aggregati, mai le tabelle o i testi delle pubblicazioni
    testo = json.dumps(d, ensure_ascii=False)
    assert "Scientific Parameters Table" not in testo and "Paper" not in testo


def test_oleadb_e_un_dato_aggregato_per_cultivar():
    o = json.loads((ROOT / "configs" / "cultivar_oleadb.json").read_text(encoding="utf-8"))
    assert len(o["cultivar"]) >= 80
    for nome, r in o["cultivar"].items():
        assert set(r) >= {"id", "url", "pubblicazioni", "stress"}, nome
        for desc, liv in r["stress"].items():
            assert set(liv) <= {"High", "Medium", "Low"} and all(isinstance(n, int) and n > 0 for n in liv.values()), (nome, desc)


# ------------------------------------------------------------------ cultivar di riferimento delle altre colture
def _sens(rid: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for s in per_id()[rid]["sens"]:
        out.setdefault(s["cosa"], []).append(s)
    return out


def test_la_scala_oiv_del_vivc_si_legge_1_uguale_piu_sensibile():
    b = _costruttore()
    assert [b.livello_oiv(m) for m in (1, 1.5, 2, 3.5, 4, 6.5, 7, 8.5, 9)] == [
        "molto_alta", "molto_alta", "alta", "alta", "media", "media", "bassa", "bassa", "molto_bassa"]
    v = {"valori": {"peronospora": {"foglia": [[1], [9]]}, "oidio": {"foglia": [[2], [3]]}, "botrite": {"grappolo": [[6, 7]]}}}
    s = {x["cosa"]: x for x in b.sens_vivc(v, "vivc_1")}
    assert s["Peronospora"]["livello"] == "variabile" and "Valori molto diversi" in s["Peronospora"]["nota"], "1 e 9 insieme: lo dice, non fa la media"
    assert s["Oidio (mal bianco)"]["livello"] == "alta" and "Valori molto diversi" not in s["Oidio (mal bianco)"]["nota"]
    assert s["Muffa grigia (botrite) del grappolo"]["livello"] == "media" and "grappolo 6-7" in s["Muffa grigia (botrite) del grappolo"]["nota"], "«6|7» è un intervallo di una sola osservazione"
    assert all(x["fonti"] == ["vivc_1"] and x["tipo"] == "malattia" for x in s.values())


def test_la_vite_del_vivc_cabernet_sauvignon_e_cannonau():
    cs = _sens("vite-cabernet-sauvignon")
    assert cs["Peronospora"][0]["livello"] == "molto_alta" and cs["Antracnosi"][0]["livello"] == "bassa"
    assert cs["Marciume nero (black rot)"][0]["livello"] == "alta"
    assert cs["Muffa grigia (botrite) del grappolo"][0]["livello"] == "media" and "×4" in cs["Muffa grigia (botrite) del grappolo"][0]["nota"]
    assert all("resistenza molto bassa, 9 = molto alta" in x[0]["nota"] for x in cs.values()), "la nota dice come si legge la scala"
    can = per_id()["vite-cannonau"]
    assert {"Garnacha tinta", "Grenache"} <= set(can["sinonimi"]) and "GARNACHA TINTA" in can["descrizione"]
    assert "vivc_4461" in can["fonti"]


def test_le_fonti_vivc_hanno_collegamento_e_nessuna_vite_senza_valori_riceve_dati():
    d = dati()
    vivc = json.loads((ROOT / "configs" / "cultivar_vivc.json").read_text(encoding="utf-8"))["cultivar"]
    usate = {f for r in d["cultivar"] for f in r["fonti"] if f.startswith("vivc_")}
    assert len(usate) >= 38 and usate == {k for k in d["fonti"] if k.startswith("vivc_")}
    for f in usate:
        n = f.split("_")[1]
        assert d["fonti"][f]["url"] == f"https://www.vivc.de/index.php?r=passport%2Fdegreeresist&id={n}" and "VIVC" in d["fonti"][f]["titolo"]
        assert vivc[n]["valori"], f"{f}: senza valori nel VIVC non si crea una scheda"
    for r in d["cultivar"]:
        if any(f.startswith("vivc_") for f in r["fonti"]):
            assert any(any(x.startswith("vivc_") for x in s["fonti"]) for s in r["sens"]), r["id"]
    # Gaglioppo, Magliocco, Mantonico e Nerello mascalese sono nel VIVC ma senza gradi di resistenza: restano «nessun dato»
    for k in ("4306", "7092", "7349", "8480", "7949"):
        assert not vivc[k]["valori"]
    for rid in ("vite-gaglioppo", "vite-magliocco-canino", "vite-mantonico-bianco", "vite-nerello-mascalese"):
        if rid in per_id():
            assert not any(f.startswith("vivc_") for f in per_id()[rid]["fonti"]), rid


def test_lo_zibibbo_dell_atlante_e_il_moscato_d_alessandria_del_vivc_in_una_sola_scheda():
    z = per_id()["vite-zibibbo"]
    assert z["ambito"] == "calabria" and z["zone"] == ["cz_kr_vv"] and z["foto"] and z["atlante"] == 183
    assert "vivc_8241" in z["fonti"] and "atlante" in z["fonti"] and "Moscato d'Alessandria" in z["sinonimi"]
    assert not [r for r in dati()["cultivar"] if r["nome"] == "Moscato d'Alessandria" or r["id"] == "atl-183"]


def test_il_pero_e_la_maculatura_bruna_della_regione_emilia_romagna():
    v = per_id()
    pere = [r for r in v.values() if r["ambito"] == "riferimento" and r["coltura"] == "pero"]
    assert len(pere) == 15
    mac = "Maculatura bruna (Stemphylium vesicarium)"
    molto = {"Abate Fetel", "Conference", "Passa Crassana", "Decana del Comizio"}
    assert {r["nome"] for r in pere if _sens(r["id"]).get(mac, [{}])[0].get("livello") == "molto_alta"} == molto
    assert {r["nome"] for r in pere if _sens(r["id"]).get(mac, [{}])[0].get("livello") == "molto_bassa"} == {
        "William", "Morettini", "Jules Guyot", "Butirra Hardy", "Santa Maria", "Spadona", "Max Red Bartlett"}
    assert {r["nome"] for r in pere if _sens(r["id"]).get(mac, [{}])[0].get("livello") == "media" and not _sens(r["id"])[mac][0].get("discordante")} == {
        "Generale Leclerc", "Butirra d'Anjou", "Packham's Triumph"}
    kaiser = _sens("pero-kaiser")[mac]
    assert {s["livello"] for s in kaiser} == {"media", "alta"} and all(s["discordante"] for s in kaiser), "tabella e scheda 2026 non concordano: si dice"
    assert {s["livello"] for s in _sens("pero-william")["Cancro da Valsa"]} == {"alta"}
    for r in pere:
        assert all(f.startswith("er_") for f in r["fonti"]) and r["zone"] == []


def test_il_melo_oidio_marciume_amaro_e_ticchiolatura():
    assert [s["discordante"] for s in _sens("melo-braeburn")["Oidio (mal bianco)"]] == [True, True]
    assert {s["livello"] for s in _sens("melo-braeburn")["Oidio (mal bianco)"]} == {"molto_alta", "bassa"}
    assert _sens("melo-delicious")["Oidio (mal bianco)"][0]["livello"] == "bassa"
    assert _sens("melo-honeycrisp")["Marciume amaro (Colletotrichum)"][0]["livello"] == "molto_alta"
    for nome in ("sekzie", "esmeralda", "story-inored", "golden-orange", "gemini"):
        s = _sens(f"melo-{nome}")
        assert s["Ticchiolatura"][0]["livello"] == "molto_bassa" and s["Maculatura fogliare da Glomerella (GLS)"][0]["livello"] == "alta", nome
    assert "Malus domestica" in _sens("melo-granny-smith")["Marciume amaro (Colletotrichum)"][0]["nota"], "la scheda dice che non c'è una vera resistenza"


def test_fragola_e_patata_dalle_schede_della_regione_emilia_romagna():
    for nome in ("alba", "antea", "arosa", "asia", "irma"):
        assert _sens(f"fragola-{nome}")["Antracnosi (Colletotrichum)"][0]["livello"] == "alta"
    nd = "Nematode dorato (Globodera rostochiensis)"
    att = {n: _sens(f"patata-{n}")[nd][0]["livello"] for n in (
        "liseta", "kuroda", "sultana", "daifla", "unidea", "bafana", "leandra", "laura", "bridget", "canberra", "carrera", "volare", "montecarlo", "leonardo")}
    assert att["liseta"] == att["kuroda"] == att["sultana"] == att["daifla"] == att["unidea"] == att["bafana"] == att["leandra"] == "molto_bassa"
    assert att["laura"] == att["bridget"] == att["canberra"] == att["carrera"] == "bassa", "senza percentuali (Canberra, Carrera) il livello è prudente"
    assert att["volare"] == "media" and att["montecarlo"] == att["leonardo"] == "alta"
    assert "3% all'8%" in _sens("patata-liseta")[nd][0]["nota"] and "27% al 38%" in _sens("patata-laura")[nd][0]["nota"]
    assert all(_sens(f"patata-{n}")[nd][0]["tipo"] == "altro" for n in att)
    assert "moltiplicato" in _sens("patata-montecarlo")[nd][0]["nota"]


def test_gli_agrumi_consigliati_dalla_calabria_e_il_mal_secco_della_rassegna():
    d = dati()
    cal = [r for r in d["cultivar"] if "allegato_c_2023" in r["fonti"]]
    assert len(cal) == 24 and all(r["ambito"] == "calabria" and r["zone"] == [] for r in cal)
    assert {r["coltura"] for r in cal} == {"arancio", "clementine", "limone"}
    assert "Washington Navel" in {r["nome"] for r in cal} and "Caffin" in {r["nome"] for r in cal}
    fs = _sens("limone-femminello-siracusano-2kr")
    assert fs["Mal secco (Plenodomus tracheiphilus)"][0]["livello"] == "molto_alta" and fs["Freddo (gelate sotto 0 °C)"][0]["livello"] == "alta"
    assert _sens("limone-monachello")["Mal secco (Plenodomus tracheiphilus)"][0]["livello"] == "bassa"
    lis = _sens("limone-lisbon")
    assert "Mal secco (Plenodomus tracheiphilus)" not in lis, "la rassegna parla di stress biotici e freddo, non di mal secco: non si inventa"
    assert lis["Stress biotici e freddo (la fonte non dice quali)"][0]["livello"] == "alta" and "non parla di mal secco" in lis["Stress biotici e freddo (la fonte non dice quali)"][0]["nota"]
    assert _sens("clementine-murcott")["Mal secco (Plenodomus tracheiphilus)"][0]["livello"] == "bassa"
    # gli agrumi consigliati dalla norma senza altre fonti restano senza sensibilità: «nessun dato»
    assert per_id()["arancio-washington-navel"]["sens"] == [] and per_id()["clementine-caffin"]["sens"] == []


def test_il_grano_duro_dello_studio_sulla_fusariosi_della_spiga():
    d = dati()
    grano = [r for r in d["cultivar"] if r["coltura"] == "frumento_duro" and "pmc_fhb_2021" in r["fonti"]]
    assert len(grano) == 35 and all(r["ambito"] == "riferimento" for r in grano)
    assert all(r["fonti"] == ["pmc_fhb_2021"] for r in grano if r["nome"] != "Dylan"), "solo Dylan ha anche la lista dell'Emilia-Romagna"
    assert "CC BY 4.0" in d["fonti"]["pmc_fhb_2021"]["titolo"] and d["fonti"]["pmc_fhb_2021"]["url"] == "https://doi.org/10.3390/plants10010068"
    liv = {r["nome"]: r["sens"][0]["livello"] for r in grano}
    assert {n for n, l in liv.items() if l == "molto_alta"} == {"Plinio", "Summa", "Arcangelo", "Daunia", "Italo", "Meridiano", "Nibbio", "Saadi", "Ulisse", "Vettore"}
    assert {n for n, l in liv.items() if l == "media"} == {"Duprì", "Dylan", "Tiziana"}
    assert sum(1 for l in liv.values() if l == "alta") == 22
    note = {r["nome"]: r["sens"][0]["nota"] for r in grano}
    assert "46,9%" in note["Plinio"] and "6,1%" in note["Duprì"] and "a Reggio Calabria nel 2019-20 6,9%" in note["Duprì"]
    assert sum(1 for n in note.values() if "Reggio Calabria" in n) == 16
    for n in ("Saragolla", "Simeto", "Virgilio", "Dylan"):
        ss = [s for r in grano if r["nome"] == n for s in r["sens"] if s["fonti"] == ["pmc_fhb_2021"]]
        assert len(ss) == 2 and all(s["discordante"] for s in ss) and "tolerant to moderately tolerant" in ss[1]["nota"], f"{n}: l'articolo la descrive in due modi e lo si dice"
        assert ss[1]["livello"] == "bassa"
    assert len([r for r in grano if len([s for s in r["sens"] if s["fonti"] == ["pmc_fhb_2021"]]) == 2]) == 4
    assert "Gamenya" in note["Plinio"] and "Sumai 3" in note["Plinio"], "si dice con che cosa è confrontato l'indice"
    assert "very susceptible" in note["Plinio"] and "Vettore" in grano[-2]["nome"] + grano[-1]["nome"] + " Vettore"
    vet = next(r for r in grano if r["nome"] == "Vettore")["sens"][0]
    assert vet["livello"] == "molto_alta" and "si contraddice" in vet["nota"], "Vettore è in due elenchi della conclusione"


def test_le_colture_nuove_hanno_il_giudizio_sul_riconoscimento():
    d = dati()
    assert "Cereali" in d["gruppi"] and "Frutta" in d["gruppi"]
    for k, nome in (("fragola", "Fragola"), ("frumento_duro", "Grano duro"), ("albicocco", "Albicocco"), ("pesco", "Pesco e nettarine"),
                    ("ciliegio", "Ciliegio"), ("frumento_tenero", "Grano tenero")):
        c = d["colture"][k]
        assert c["nome"] == nome and c["fattibilita"] == "bassa" and "Giudizio mio, non misurato" in c["riconoscere"] and c["serve"], k
        assert c["n"] == sum(1 for r in d["cultivar"] if r["coltura"] == k)
    assert d["colture"]["patata"]["nome"] == "Patata"
    assert d["colture"]["vite"]["n"] == 19 + 40 and d["colture"]["melo"]["n"] == 45 + 17 and d["colture"]["pero"]["n"] == 64 + 15


def test_le_cultivar_di_riferimento_sono_una_mia_scelta_e_lo_dicono():
    js = (APP / "cultivar.js").read_text(encoding="utf-8")
    assert "una mia scelta" in js and "non è una classifica ufficiale" in js
    assert "/^(oleadb|vivc)_/" in js, "i dati di catalogo (OleaDB, VIVC) passano dopo le fonti regionali e di ricerca"
    assert "nelle fonti aperte che ho letto non ho trovato nulla su di lei" in js
    assert "cultivar di riferimento, non legata a una zona della Calabria" in js
    y = (ROOT / "configs" / "cultivar_riferimento.yaml").read_text(encoding="utf-8")
    assert "La scelta delle cultivar è mia" in y


def _voci(nome, coltura, cosa):
    return [s for r in dati()["cultivar"] if r["nome"] == nome and r["coltura"] == coltura for s in r["sens"] if s["cosa"].startswith(cosa)]


def test_sharka_di_albicocco_e_pesco_dalle_tabelle_della_regione_emilia_romagna():
    d = dati()
    sharka = [(r, s) for r in d["cultivar"] if r["coltura"] in ("albicocco", "pesco") for s in r["sens"] if s["cosa"].startswith("Sharka")]
    assert len(sharka) == 86 and not [1 for r, s in sharka if s["livello"] == "molto_bassa"], "tollerante non vuol dire resistente: le piante tolleranti si infettano lo stesso"
    assert all(s["fonti"] and set(s["fonti"]) <= {"er_sharka_2014", "er_sharka_2011"} and s["nota"] for r, s in sharka), "ogni voce ha la sua tabella e la sua nota"
    for nome in ("Pieve", "Farclo", "Incomparabile de Malissard"):
        assert [s["livello"] for s in _voci(nome, "albicocco", "Sharka")] == ["molto_alta"], nome
    for nome in ("Goldrich", "Bora", "Petra"):
        assert [s["livello"] for s in _voci(nome, "albicocco", "Sharka")] == ["bassa"], nome
    # due tabelle che non concordano: due voci, segnate come discordanti
    for coltura, nome, a, b in (("albicocco", "Big Red", "media", "bassa"), ("pesco", "Royal Lee", "alta", "bassa")):
        ss = _voci(nome, coltura, "Sharka")
        assert sorted(s["livello"] for s in ss) == sorted([a, b]) and all(s.get("discordante") for s in ss), nome
        assert {tuple(s["fonti"]) for s in ss} == {("er_sharka_2014",), ("er_sharka_2011",)}
    assert {r["nome"] for r, s in sharka if s.get("discordante")} == {"Big Red", "Royal Lee"}
    ghiaccio = _voci("Ghiaccio", "pesco", "Sharka")
    assert len(ghiaccio) == 1 and ghiaccio[0]["livello"] == "bassa" and set(ghiaccio[0]["fonti"]) == {"er_sharka_2014", "er_sharka_2011"}
    ufo = _voci("UFO 3", "pesco", "Sharka")
    assert len(ufo) == 1 and ufo[0]["livello"] == "bassa" and "2011" in ufo[0]["nota"]
    assert "CC BY" not in d["fonti"]["er_sharka_2014"]["titolo"] and d["fonti"]["er_sharka_2014"]["url"].startswith("https://agricoltura.regione.emilia-romagna.it/")


def test_monilia_del_pesco_e_cancro_batterico_del_ciliegio():
    d = dati()
    assert [s["livello"] for s in _voci("Andross", "pesco", "Sharka")] == ["alta"], "la stessa cultivar ha sharka e monilia nello stesso blocco"
    assert [s["livello"] for s in _voci("Andross", "pesco", "Monilia")] == ["bassa"]
    monilia = {r["nome"]: s["livello"] for r in d["cultivar"] if r["coltura"] == "pesco" for s in r["sens"] if s["cosa"].startswith("Monilia")}
    assert monilia == {"Andross": "bassa", "Baby Gold 9": "bassa", "Tebana": "media", "Miraflores": "media",
                       "Crown Princess": "alta", "Big Top": "alta", "Calante": "alta", "Calanda Tardío": "alta"}
    assert "CC BY" in d["fonti"]["pmc_monilia_pesco_2020"]["titolo"] and "Spagna" in " ".join(s["nota"] for s in _voci("Andross", "pesco", "Monilia"))
    ciliegie = {r["nome"]: s["livello"] for r in d["cultivar"] if r["coltura"] == "ciliegio" for s in r["sens"] if s["cosa"].startswith("Cancro batterico")}
    assert ciliegie == {"Bing": "alta", "Santina": "bassa", "Merton Glory": "bassa", "Colney": "bassa",
                        "Sweetheart": "alta", "Penny": "alta", "Van": "molto_alta", "Roundel": "molto_alta"}
    assert "NIAB East Malling" in _voci("Van", "ciliegio", "Cancro batterico")[0]["nota"]
    assert "confronto" in _voci("Bing", "ciliegio", "Cancro batterico")[0]["nota"], "Bing e Santina sono un confronto tra due, non una classifica"
    assert all(r["ambito"] == "riferimento" for r in d["cultivar"] if r["coltura"] in ("frumento_tenero", "ciliegio") and r["sens"] and r["fonti"][0].startswith(("pmc_", "er_")))


def test_la_lista_varietale_del_grano_dell_emilia_romagna():
    d = dati()
    lista = "er_lista_frumento_2019"
    assert d["colture"]["frumento_tenero"]["n"] == 19 and all(lista in r["fonti"] for r in d["cultivar"] if r["coltura"] == "frumento_tenero")
    nuovi = sorted(r["nome"] for r in d["cultivar"] if r["coltura"] == "frumento_duro" and lista in r["fonti"] and "pmc_fhb_2021" not in r["fonti"])
    assert nuovi == ["Biensur", "Marakas", "Marco Aurelio", "Monastir", "Odisseo", "Serafo Nick", "Tirex"]
    dylan = [s for s in _voci("Dylan", "frumento_duro", "") if s["fonti"] == [lista]]
    assert sorted(s["cosa"] for s in dylan) == ["Bianconatura", "Ruggine bruna", "Septoriosi"]
    assert {s["cosa"]: s["livello"] for s in dylan} == {"Bianconatura": "media", "Ruggine bruna": "bassa", "Septoriosi": "bassa"}
    assert all("(così scritto nella lista)" in s["nota"] for s in _voci("Odisseo", "frumento_duro", "")), "il testo della lista ha un errore di battitura e lo si dice"
    generiche = [s for r in d["cultivar"] if r["coltura"] in ("frumento_tenero", "frumento_duro") for s in r["sens"] if "non dice quali" in s["nota"]]
    assert len(generiche) == 6 and all(s["livello"] in ("bassa", "media", "molto_bassa") for s in generiche)
    assert "2019" in d["fonti"][lista]["titolo"]


# ---------------------------------------------------------------- pagina a passi: colture, problema, ordine (app/cultivar.js)
def _js(script: str):
    return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)


_CV = (f"const C = require({json.dumps(str(APP / 'cultivar.js'))}); const d = require({json.dumps(str(APP / 'data' / 'cultivar.json'))});"
       "const IDX = {}; d.livelli.forEach((l, i) => { IDX[l.id] = i; });"
       "const lev = (r, k) => Math.min(...r.sens.filter(s => C.chiave(s.cosa) === k).map(s => IDX[s.livello]));"
       "const w = s => (s.fonti.some(f => !/^(oleadb|vivc)_/.test(f)) ? 1000 : 0) + (s.n || 0);"
       "const pk = (r, k) => Math.max(0, ...r.sens.filter(s => C.chiave(s.cosa) === k).map(w));")


@node
def test_i_problemi_di_una_coltura_partono_dal_piu_studiato_e_i_generici_vanno_in_fondo():
    out = _js(_CV + """
const P = C.problemi(d, 'olivo', {}), Q = C.problemi(d, 'pero', {});
console.log(JSON.stringify({ olivo: P.slice(0, 2).map(p => [p.k, p.n]), due: P.every(p => p.n >= 2),
  ord: P.filter(p => !p.generico).every((p, i, a) => !i || a[i - 1].n >= p.n),
  pero: Q.map(p => [p.k, p.generico]), chiavi: [C.chiave('Mal secco (Plenodomus tracheiphilus)'), C.chiave('Mal secco'), C.chiave('Mosca dell\\u2019olivo')],
  reggio: C.problemi(d, 'olivo', { zona: 'reggio' }).every(p => p.n <= 3), nome: P[0].nome }));
""")
    assert out["olivo"][0] == ["occhio di pavone", 70] and out["due"] and out["ord"] and out["nome"] == "Occhio di pavone (cicloconio)"
    assert out["pero"][-1] == ["malattie e fitofagi in generale", True] and out["pero"][0][1] is False
    assert out["chiavi"] == ["mal secco", "mal secco", "mosca dell'olivo"], "le parentesi e l'apostrofo non cambiano il problema"
    assert out["reggio"], "i problemi seguono i filtri: con una zona restano solo quelli delle cultivar di quella zona"


@node
def test_l_elenco_per_problema_va_dal_piu_al_meno_sensibile_e_si_puo_rovesciare():
    out = _js(_CV + """
const k = 'occhio di pavone', righe = C.filtra(d, { coltura: 'olivo', problema: k, ambito: '', zona: '', mese: '', cerca: '', foto: false, sens: false });
const alto = C.ordina(righe, k, 'alto'), basso = C.ordina(righe, k, 'basso'), ancora = C.ordina(righe, k, 'alto');
const liv = a => a.map(r => lev(r, k));
const stessoLivello = a => a.every((r, i) => !i || lev(a[i - 1], k) !== lev(r, k) || pk(a[i - 1], k) >= pk(r, k));
const big = C.filtra(d, { coltura: 'albicocco', problema: 'sharka' }).filter(r => r.nome === 'Big Red')[0];
console.log(JSON.stringify({ n: righe.length, alto: liv(alto), basso: liv(basso), uguale: alto.map(r => r.id).join() === ancora.map(r => r.id).join(),
  stesso: alto.map(r => r.id).sort().join() === basso.map(r => r.id).sort().join(), fonti: stessoLivello(alto) && stessoLivello(basso),
  senza: C.filtra(d, { coltura: 'olivo', problema: k }).every(r => r.sens.some(s => C.chiave(s.cosa) === k)),
  bigLivelli: big.sens.filter(s => C.chiave(s.cosa) === 'sharka').map(s => s.livello), bigP: big._p['sharka'], idxMedia: IDX.media }));
""")
    assert out["n"] == 70 and out["senza"]
    assert out["alto"] == sorted(out["alto"]) and out["basso"] == sorted(out["basso"], reverse=True) and out["alto"][0] < out["alto"][-1]
    assert out["uguale"] and out["stesso"], "l'ordine è sempre lo stesso e non perde nessuna cultivar"
    assert out["fonti"], "a parità di livello prima chi ha più fonti regionali e di ricerca, poi i cataloghi (OleaDB, VIVC)"
    assert sorted(out["bigLivelli"]) == ["bassa", "media"] and out["bigP"] == out["idxMedia"], "con fonti discordanti conta il livello più alto"


def test_la_pagina_delle_cultivar_si_usa_a_passi():
    js = (APP / "cultivar.js").read_text(encoding="utf-8")
    for testo in ("Parti da un problema", "Oppure scegli la coltura", "← Colture", "Vedi chi è più sensibile a…", "Più sensibili prima", "Meno sensibili prima",
                  "Come leggere questa sezione", "Vedi solo questa coltura", "Altri filtri", "conta il livello più alto", "Nessuno: elenco normale",
                  "Sono tutte cultivar di riferimento: non sono legate a una zona della Calabria."):
        assert testo in js, testo
    css = (APP / "cultivar.css").read_text(encoding="utf-8")
    assert ".cv-t{" in css and ".cv-seg" in css and ".cv-gt" in css and ".cv-card [hidden]{display:none!important}" in css
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert re.search(r'cultivar\.js\?v=2027\d+\w*', html) and re.search(r'cultivar\.css\?v=2027\d+\w*', html)
    assert "Condividi" not in js


def _playwright():
    if shutil.which("node") is None or shutil.which("npm") is None:
        return None
    radice = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()
    return radice if radice and (Path(radice) / "playwright").exists() else None


@pytest.mark.skipif(_playwright() is None, reason="Playwright non disponibile")
def test_la_sezione_nel_browser():
    import os
    env = dict(os.environ, NODE_PATH=_playwright())
    r = subprocess.run(["node", str(ROOT / "scripts" / "prova_cultivar.js")], capture_output=True, text=True, env=env, timeout=280)
    assert r.returncode == 0 and "  MALE " not in r.stdout, r.stdout[-3000:] + r.stderr[-1500:]
