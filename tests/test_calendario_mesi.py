"""Sezione «Calendario», mese per mese (configs/calendario_mesi.yaml → app/data/calendario.json, app/calendario_mese.js)."""
from __future__ import annotations

import importlib.util
import json
import re
from pathlib import Path

RADICE = Path(__file__).resolve().parents[1]
APP = RADICE / "app"
SEZIONI = ("difesa", "semine", "raccolte", "lavori")


def _costruttore():
    spec = importlib.util.spec_from_file_location("calendario_mesi", RADICE / "scripts" / "calendario_mesi.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def dati() -> dict:
    return json.loads((APP / "data" / "calendario.json").read_text(encoding="utf-8"))


def test_il_file_dell_app_e_aggiornato():
    assert _costruttore().costruisci() == dati(), "rifare: python scripts/calendario_mesi.py"


def test_ogni_voce_ha_fonte_e_mesi_veri():
    d = dati()
    for sez in SEZIONI:
        for v in d[sez]:
            assert v["fonti"] and all(f in d["fonti"] for f in v["fonti"]), v
            assert v["mesi"] and all(1 <= m <= 12 for m in v["mesi"]), v
    for f in d["fonti"].values():
        assert f["titolo"] and (f.get("lezione") or f.get("url", "").startswith("https://")), f
    for c in d["campo"]:
        assert c["fonte"] in d["fonti"] and str(c["anno"]) in d["fonti"][c["fonte"]]["titolo"], c


def test_ogni_mese_ha_qualcosa():
    d = dati()
    for m in range(1, 13):
        for sez in ("difesa", "lavori"):
            assert any(m in v["mesi"] for v in d[sez]), (m, sez)
        assert any(m in v["mesi"] for v in d["semine"] + d["raccolte"]), m


def test_la_difesa_punta_al_disciplinare():
    d = dati()
    cat = json.loads((APP / "data" / "catalogo.json").read_text(encoding="utf-8"))
    for v in d["difesa"]:
        e = [x for x in cat["avversita"][v["coltura"]] if x["id"] == v["id"]]
        assert e and e[0]["nome"] == v["avversita"], v["avversita"]
        assert v["r"], ("senza riga del Disciplinare", v["coltura"], v["avversita"])


def test_i_numeri_della_difesa_sono_nelle_fonti():
    """Soglie, giorni e nodi scritti nella difesa compaiono nel Disciplinare o nella lezione citata."""
    d = dati()
    cat = json.loads((APP / "data" / "catalogo.json").read_text(encoding="utf-8"))
    lez = json.loads((APP / "data" / "lezioni.json").read_text(encoding="utf-8"))["lezioni"]
    lez = {x["id"]: json.dumps(x, ensure_ascii=False) for x in (lez if isinstance(lez, list) else lez.values())}
    for v in d["difesa"]:
        rif = " ".join(lez[f[4:]] for f in v["fonti"] if f.startswith("lez:"))
        rif += " ".join(cat["righe"][i]["criteri"] or "" for i in v["r"])
        for n in re.findall(r"\d+", v["testo"]):
            if not 2020 <= int(n) <= 2030:
                assert n in rif, (v["coltura"], n, v["testo"])


def test_niente_indirizzi_di_posta_ne_immagini():
    testo = (APP / "data" / "calendario.json").read_text(encoding="utf-8")
    assert not re.search(r"[\w.+-]+@[\w-]+\.\w+", testo) and "<image" not in testo


def test_la_scheda_e_nella_pagina_e_resta_senza_rete():
    html = (RADICE / "index.html").read_text(encoding="utf-8")
    sw = (RADICE / "sw.js").read_text(encoding="utf-8")
    app = (APP / "app.js").read_text(encoding="utf-8")
    assert 'id="tab-mese"' in html and 'id="cm-box"' in html
    assert html.index("app/calendario_mese.js") < html.index('src="app/app.js')
    assert "./app/calendario_mese.js" in sw and "./app/data/calendario.json" in sw
    assert "getJSON('calendario.json')" in app and "CalendarioMese.monta(" in app
