"""Quiz a giri: ripasso a 1, 3, 7 giorni, foto segnalate, collegamenti nell'app."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def js(codice):
    script = f"const G = require({json.dumps(str(ROOT / 'app' / 'quiz_giri.js'))});\nconsole.log(JSON.stringify((function(){{ {codice} }})()));"
    return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)


@node
def test_ripasso_torna_dopo_1_3_7_giorni():
    giorni = js("""
      const p = {}, k = 'pest|x', visti = [];
      G.risposta(p, k, false, '2026-12-31'); visti.push(p[k][1]);          // sbagliata: domani
      G.risposta(p, k, true, '2026-12-31'); visti.push(p[k][1]);           // giusta prima del tempo: non avanza
      G.risposta(p, k, true, '2027-01-01'); visti.push(p[k][1]);           // poi tra 3 giorni
      G.risposta(p, k, true, '2027-01-04'); visti.push(p[k][1]);           // poi tra 7
      G.risposta(p, k, true, '2027-01-11'); visti.push(p[k] || 'imparata');
      return visti;""")
    assert giorni == ["2027-01-01", "2027-01-01", "2027-01-04", "2027-01-11", "imparata"]


@node
def test_sbagliata_ricomincia_e_scadute_in_ordine():
    r = js("""
      const p = { 'a|1': [2, '2027-01-05'], 'b|2': [0, '2027-01-02'], 'c|3': [1, '2027-03-01'] };
      G.risposta(p, 'a|1', false, '2027-01-06');
      return { a: p['a|1'], oggi: G.scadute(p, '2027-01-07'), prossimo: G.prossimo(p, '2027-01-07'), niente: G.prossimo({}, '2027-01-07') };""")
    assert r == {"a": [0, "2027-01-07"], "oggi": ["b|2", "a|1"], "prossimo": "2027-03-01", "niente": None}


@node
def test_date_a_cavallo_di_mese_e_di_ora_legale():
    assert js("return [G.piu('2027-03-27', 1), G.piu('2027-10-31', 1), G.piu('2028-02-28', 1), G.giorno(new Date(2027, 0, 5, 23, 59))];") \
        == ["2027-03-28", "2027-11-01", "2028-02-29", "2027-01-05"]


@node
def test_giri_ed_elenco_foto_segnalate():
    r = js("""
      let g = []; for (let i = 0; i < 25; i++) g = G.registraGiro(g, i % 11, 10, '2027-01-01');
      return { n: g.length, ultimo: g[g.length - 1], testo: G.elenco({ 'b.webp': 'pest|y', 'a.webp': 'plant|x' }), domande: G.DOMANDE };""")
    assert r == {"n": 20, "ultimo": ["2027-01-01", 2, 10], "testo": "a.webp plant|x\nb.webp pest|y", "domande": 10}


def test_collegato_nell_app():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert html.index('src="app/quiz_giri.js') < html.index('src="app/app.js')
    assert "'./app/quiz_giri.js'" in (ROOT / "sw.js").read_text(encoding="utf-8")
    for elemento in ("q-ripasso", "q-passo", "q-foto", "q-sbagliata", "q-fine", "q-segnalate"):
        assert f'id="{elemento}"' in html, elemento
