"""Calendario per zona (configs/calendario_zone.yaml + configs/calendario_zone_bollettini.json → app/data/calendario_zone.json,
zone sulle voci di app/data/calendario.json, app/calendario_mese.js e il Piano dei trattamenti)."""
from __future__ import annotations

import importlib.util
import json
import re
import shutil
import subprocess
from datetime import date
from pathlib import Path

import pytest
import yaml

RADICE = Path(__file__).resolve().parents[1]
APP = RADICE / "app"
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")
COLTURE = {"olivo", "agrumi", "vite", "kiwi"}


def _costruttore():
    spec = importlib.util.spec_from_file_location("calendario_zone", RADICE / "scripts" / "calendario_zone.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def zone() -> dict:
    return json.loads((APP / "data" / "calendario_zone.json").read_text(encoding="utf-8"))


def calendario() -> dict:
    return json.loads((APP / "data" / "calendario.json").read_text(encoding="utf-8"))


def _mesi(d: dict, z: str, c: str | None = None) -> set[int]:
    return {int(v["d"][5:7]) for col, lista in d["bol"].get(z, {}).items() if c in (None, col) for v in lista}


def test_il_file_dell_app_e_aggiornato():
    assert _costruttore().costruisci() == zone(), "rifare: python scripts/calendario_zone.py"


def test_le_zone_sono_le_otto_aree_dell_arsac_piu_la_sila():
    z = zone()
    aree = {x["id"]: x["area"] for x in z["zone"]}
    assert len(aree) == 9 and sorted(a for a in aree.values() if a) == [1, 2, 3, 4, 5, 6, 7, 8]
    assert aree["sila"] is None
    nomi = " | ".join(x["nome"] for x in z["zone"])
    for n in ("Piana di Gioia Tauro", "Reggino", "Piana di Sibari", "Lametino", "Crotonese", "Locride", "Catanzarese", "Sila"):
        assert n in nomi, n
    for x in z["zone"]:
        if x["area"]:
            assert x["arsac"].startswith(f"Area {x['area']},") and x["luoghi"], x["id"]
    assert [x["id"] for x in calendario()["zone"]] == [x["id"] for x in z["zone"]], "l'elenco nel calendario deve seguire le zone"


def test_ogni_area_ha_bollettini_veri_per_quasi_tutta_la_stagione():
    z = zone()
    for x in z["zone"]:
        if x["area"] is None:
            assert x["id"] not in z["bol"] and not x["col"]
            continue
        assert x["col"] and set(x["col"]) <= COLTURE and set(z["bol"][x["id"]]) == set(x["col"]), x["id"]
        assert len(_mesi(z, x["id"])) >= 7, (x["id"], sorted(_mesi(z, x["id"])))  # marzo-novembre


def test_i_bollettini_sono_pdf_dell_arsac_del_2020_o_2021():
    z = zone()
    assert z["base"] == "https://www.arsacweb.it/wp-content/uploads/"
    n = 0
    for per_zona in z["bol"].values():
        for col, lista in per_zona.items():
            assert col in COLTURE
            date_viste = [v["d"] for v in lista]
            assert date_viste == sorted(date_viste)
            for v in lista:
                n += 1
                d = date.fromisoformat(v["d"])
                assert d.year in (2020, 2021) and 3 <= d.month <= 11, v
                assert v["u"].startswith(f"{d.year}/") and v["u"].endswith(".pdf") and "://" not in v["u"], v
                assert v.get("f") or v.get("s"), v
                for c in ("f", "s"):
                    t = v.get(c, "")
                    assert len(t) <= 260 and "<" not in t and "@" not in t and not re.search(r"\s{2,}", t), (c, t)
                assert v.get("n") is None or 1 <= v["n"] <= 40, v
    assert n == 203


def test_i_testi_dei_bollettini_non_sono_tabelle_sporche():
    """Nelle aree con le tabelle (coordinate, BBCH, catture) la fase si lascia vuota invece di mostrare colonne mescolate."""
    for per_zona in zone()["bol"].values():
        for lista in per_zona.values():
            for v in lista:
                assert not re.search(r"COORDINATE|\bBBC\b|\d{2}° ?\d{2}'|CATTURE|\bSITO\b|FASE FENOLOGI", v.get("f", "")), v
                assert not re.search(r"COORDINATE|\d{2}° ?\d{2}'", v.get("s", "")), v


def test_ogni_fatto_della_zona_ha_fonte_e_testo():
    z = zone()
    for x in z["zone"]:
        for k in ("colture", "avvisi"):
            for v in x[k]:
                assert v["t"] and v["f"] and all(f in z["fonti"] for f in v["f"]), (x["id"], v)
                assert all(1 <= m <= 12 for m in v.get("mesi", []))
    for f in z["fonti"].values():
        assert f["titolo"] and (f.get("lezione") or f["url"].startswith("https://")), f
    assert "2020 e del 2021" in z["avvertenza"] and "Non sono consigli di trattamento" in z["avvertenza"]


def test_i_fatti_chiave_della_zona_sono_quelli_delle_fonti():
    z = {x["id"]: x for x in zone()["zone"]}
    testo = lambda i, k: " ".join(v["t"] for v in z[i][k])  # noqa: E731
    assert "Taurianova" in testo("gioia_tauro", "avvisi") and "10918" in testo("gioia_tauro", "avvisi")
    assert "5.450,98" in testo("gioia_tauro", "colture")
    assert "Villa San Giovanni e Gioiosa Ionica" in testo("reggino", "colture") and "1.500 ha" in testo("reggino", "colture")
    assert "Benestare" in testo("locride", "avvisi") and "Bovalino" in testo("locride", "avvisi")
    assert "Cipolla rossa di Tropea" in testo("lametino", "colture") and "Lametia" in testo("lametino", "colture")
    assert "Isola Capo Rizzuto" in testo("crotonese", "colture") and "Alto Crotonese" in testo("crotonese", "colture")
    assert "Corigliano" in testo("sibari", "colture") and "Rocca Imperiale" in testo("sibari", "colture")
    assert "Cedro" in testo("cosentino_tirrenico", "colture") and "Fichi di Cosenza" in testo("cosentino_tirrenico", "colture")
    assert "Patata della Sila" in testo("sila", "colture") and "nessun bollettino" in z["sila"]["arsac"]


def test_le_voci_legate_a_una_zona_sono_quelle_delle_denominazioni():
    d = calendario()
    ids = {x["id"] for x in d["zone"]}
    legate = [(sez, v) for sez in ("difesa", "semine", "raccolte", "lavori") for v in d[sez] if v.get("zone")]
    assert len(legate) == 21
    for _, v in legate:
        assert v["zone"] and set(v["zone"]) <= ids, v
    per_coltura = {v["coltura"]: set(v["zone"]) for _, v in legate}
    assert per_coltura["Cipolla rossa di Tropea"] == {"lametino"}
    assert per_coltura["Patata della Sila IGP"] == {"sila"}
    assert per_coltura["Finocchio di Isola Capo Rizzuto IGP"] == {"crotonese"}
    assert per_coltura["Bergamotto di Reggio Calabria"] == {"reggino", "locride"}
    assert per_coltura["Limone di Rocca Imperiale IGP"] == {"sibari"}
    assert per_coltura["Fichi di Cosenza DOP"] == {"cosentino_tirrenico", "sibari"}
    assert [v["testo"][:29] for s, v in legate if s == "lavori" and v["coltura"] == "Olivo"] == ["Comuni delimitati per Xylella"]
    assert not any(v.get("zone") for v in d["difesa"]), "la difesa è di tutta la Calabria: le zone dicono solo dove e quando"


def test_la_pagina_l_app_e_il_telefono_offline_conoscono_le_zone():
    html = (RADICE / "index.html").read_text(encoding="utf-8")
    sw = (RADICE / "sw.js").read_text(encoding="utf-8")
    app = (APP / "app.js").read_text(encoding="utf-8")
    js = (APP / "calendario_mese.js").read_text(encoding="utf-8")
    assert 'id="kl-zona"' in html and 'id="kl-zbox"' in html
    assert "./app/data/calendario_zone.json" in sw
    assert "getJSON('calendario_zone.json')" in app and "zone: zoneDati" in app and "CalendarioMese.zonaHtml(" in app
    assert "cm-zona" in js and "plantcare-cal-zona" in js and "Tutta la Calabria" in js
    assert "Testi dei bollettini di area, copiati così come sono" in js
    assert "Condividi" not in js


def test_il_peso_del_file_delle_zone_resta_piccolo():
    """Il file conta nel peso del sito (margine stretto, vedi test_sito): niente foto, solo testo."""
    assert (APP / "data" / "calendario_zone.json").stat().st_size < 100_000


def _node(script: str):
    return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)


_PREAMBOLO = f"""
const fs = require('fs'), vm = require('vm');
const win = {{}}; const mem = {{}};
vm.runInNewContext(fs.readFileSync({json.dumps(str(APP / 'calendario_mese.js'))}, 'utf8'), {{ window: win, localStorage: {{
  getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => {{ mem[k] = String(v); }}, removeItem: k => {{ delete mem[k]; }} }}, Date }});
const CM = win.CalendarioMese;
const cal = JSON.parse(fs.readFileSync({json.dumps(str(APP / 'data' / 'calendario.json'))}, 'utf8'));
const zd = JSON.parse(fs.readFileSync({json.dumps(str(APP / 'data' / 'calendario_zone.json'))}, 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const el = {{ innerHTML: '', querySelectorAll: () => [], querySelector: () => null }};
CM.monta({{ el, dati: cal, esc, catalogo: () => null, gowan: () => [], altri: () => [], consigli() {{}}, piano() {{}}, zone: () => Promise.resolve(zd) }});
"""


@node
def test_le_voci_di_un_altra_zona_si_nascondono():
    out = _node(_PREAMBOLO + """
const nomi = (sez, m, z) => CM.delMese(cal, sez, m, 'tutto', z).map(v => v.coltura);
console.log(JSON.stringify({
  ottobreLametino: nomi('semine', 10, 'lametino'), ottobreCrotonese: nomi('semine', 10, 'crotonese'), ottobreTutta: nomi('semine', 10, ''),
  ottobreSila: nomi('raccolte', 10, 'sila'), ottobreLametinoR: nomi('raccolte', 10, 'lametino'),
  dicReggino: nomi('raccolte', 12, 'reggino'), dicGioia: nomi('raccolte', 12, 'gioia_tauro'),
  aprileGioia: nomi('lavori', 4, 'gioia_tauro'), aprileSibari: nomi('lavori', 4, 'sibari') }));
""")
    assert "Cipolla rossa di Tropea" in out["ottobreLametino"] and "Finocchio di Isola Capo Rizzuto IGP" not in out["ottobreLametino"]
    assert "Finocchio di Isola Capo Rizzuto IGP" in out["ottobreCrotonese"] and "Cipolla rossa di Tropea" not in out["ottobreCrotonese"]
    assert {"Cipolla rossa di Tropea", "Finocchio di Isola Capo Rizzuto IGP"} <= set(out["ottobreTutta"])
    assert "Patata della Sila IGP" in out["ottobreSila"] and "Patata della Sila IGP" not in out["ottobreLametinoR"]
    assert "Bergamotto di Reggio Calabria" in out["dicReggino"] and "Bergamotto di Reggio Calabria" not in out["dicGioia"]
    assert out["aprileGioia"].count("Olivo") == out["aprileSibari"].count("Olivo") + 1, "solo la Piana di Gioia Tauro ha il lavoro dei comuni delimitati"


@node
def test_la_scheda_della_zona_per_ogni_mese_e_gruppo():
    out = _node(_PREAMBOLO + """
const righe = [];
for (const z of zd.zone) for (let m = 1; m <= 12; m++) for (const g of ['tutto', 'olivo', 'agrumi', 'vite', 'kiwi', 'altro']) {
  const h = CM.zonaHtml(zd, z.id, m, g);
  righe.push([z.id, m, g, h.length, /Cosa scrive l&#39;ARSAC|Cosa scrive l'ARSAC/.test(h), (h.match(/Bollettino ARSAC \\(PDF\\)/g) || []).length, /<script|onerror=/.test(h)]);
}
console.log(JSON.stringify(righe));
""")
    assert len(out) == 9 * 12 * 6
    assert all(r[3] > 200 and r[4] and not r[6] for r in out)
    per = {(r[0], r[1], r[2]): r[5] for r in out}
    assert per[("locride", 6, "tutto")] == 3 and per[("locride", 6, "olivo")] == 1 and per[("locride", 6, "altro")] == 0
    assert per[("lametino", 1, "tutto")] == 0 and per[("sila", 6, "tutto")] == 0
    # nessuna zona con bollettini ha il mese di giugno vuoto
    assert all(per[(z["id"], 6, "tutto")] >= 2 for z in zone()["zone"] if z["area"])


@node
def test_i_testi_si_scrivono_senza_codice():
    out = _node(_PREAMBOLO + """
const zz = JSON.parse(JSON.stringify(zd));
zz.bol.locride.olivo[0].f = '<img src=x onerror=alert(1)> & "virgolette"';
const h = CM.zonaHtml(zz, 'locride', Number(zz.bol.locride.olivo[0].d.slice(5, 7)), 'olivo');
console.log(JSON.stringify({ h, gruppi: ['Olivo nero', 'Vite per uva da vino', 'Arancio', 'Bergamotto', 'Actinidia', 'Pomodoro', ''].map(CM.gruppoDi) }));
""")
    assert "<img" not in out["h"] and "&lt;img" in out["h"] and "&amp;" in out["h"]
    assert out["gruppi"] == ["olivo", "vite", "agrumi", "agrumi", "kiwi", "altro", "tutto"]


@node
def test_la_zona_scelta_si_ricorda_e_un_codice_sconosciuto_si_scarta():
    out = _node(_PREAMBOLO + """
CM.impostaZona('sibari');
const a = CM.zonaCorrente();
CM.impostaZona('');
console.log(JSON.stringify({ a, b: CM.zonaCorrente(), mem }));
""")
    assert out["a"] == "sibari" and out["b"] == "" and "plantcare-cal-zona" not in out["mem"]


def test_le_fonti_dei_bollettini_sono_nella_documentazione():
    doc = (RADICE / "docs" / "miglioramento.md").read_text(encoding="utf-8")
    assert "Calendario per zona" in doc and "arsacweb.it" in doc and "203 testi" in doc


def test_la_configurazione_ha_le_otto_aree_e_le_regole_per_le_voci():
    y = yaml.safe_load((RADICE / "configs" / "calendario_zone.yaml").read_text(encoding="utf-8"))
    assert {z["id"] for z in y["zone"]} == {x["id"] for x in zone()["zone"]}
    assert len(y["voci"]) == 11 and all(r["sezione"] in ("semine", "raccolte", "lavori") for r in y["voci"])


def _playwright():
    if shutil.which("node") is None or shutil.which("npm") is None:
        return None
    radice = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()
    return radice if radice and (Path(radice) / "playwright").exists() else None


@pytest.mark.skipif(_playwright() is None, reason="Playwright non disponibile")
def test_le_zone_nel_browser():
    import os
    env = dict(os.environ, NODE_PATH=_playwright())
    r = subprocess.run(["node", str(RADICE / "scripts" / "prova_calendario_zone.js")], capture_output=True, text=True, env=env, timeout=280)
    assert r.returncode == 0 and "  MALE " not in r.stdout, r.stdout[-3000:] + r.stderr[-1500:]
