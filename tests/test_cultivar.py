"""Sezione «Cultivar» (Impara › Cultivar): configs/cultivar_calabria.yaml + atlante ARSSA → app/data/cultivar.json → app/cultivar.js."""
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
    for i in ("olivo-dolce-di-rossano", "olivo-sinopolese", "olivo-grossa-di-cassano", "bergamotto-fantastico", "clementine-nules", "patata-agria",
              "cipolla-mezza-campana-medio-precoce", "vite-greco-nero", "vite-marsigliana-nera", "peperoncino-rodeo"):
        assert v[i]["sens"] == [], i


def test_le_sensibilita_dell_olivo_sono_quelle_delle_fonti():
    v = per_id()
    car = {s["cosa"]: s for s in v["olivo-carolea"]["sens"]}
    assert car["Occhio di pavone (cicloconio)"]["livello"] == "molto_alta" and car["Mosca dell'olivo"]["livello"] == "molto_alta"
    assert [s["livello"] for s in v["olivo-grossa-di-gerace"]["sens"]] == ["alta"]
    for i in ("olivo-borgese", "olivo-ciciarello", "olivo-ottobratica", "olivo-tonda-di-filogaso"):
        assert any(s["livello"] == "molto_bassa" and "Verticillium" in s["cosa"] for s in v[i]["sens"]), i
    for i in ("olivo-pennulara", "olivo-zinzifarica"):
        assert [s["livello"] for s in v[i]["sens"]] == ["media"], i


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
    nomi = {(c["coltura"], c["nome"]) for c in y["cultivar"]}
    d = dati()
    dentro = {(r["coltura"], r["nome"]) for r in d["cultivar"]}
    assert nomi <= dentro and len(y["cultivar"]) == 121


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
        base = {"coltura": "", "zona": "", "mese": "", "cerca": "", "foto": False, "sens": False}
        base.update(f)
        script = (f"const C = require({json.dumps(str(APP / 'cultivar.js'))}); const d = require({json.dumps(str(APP / 'data' / 'cultivar.json'))});"
                  f"console.log(JSON.stringify(C.filtra(d, {json.dumps(base)}).map(r => r.id)));")
        return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)

    tutte = cerca()
    assert len(tutte) == 346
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
