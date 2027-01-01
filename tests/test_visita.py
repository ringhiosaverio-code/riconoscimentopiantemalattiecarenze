"""«Prima della visita» e «Continua da dove eri» (app/visita.js) sui dati veri dell'app."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def js(codice):
    dati = ROOT / "app" / "data"
    script = (f"const V = require({json.dumps(str(ROOT / 'app' / 'visita.js'))});\n"
              f"const cal = require({json.dumps(str(dati / 'calendario.json'))}), lz = require({json.dumps(str(dati / 'lezioni.json'))});\n"
              f"const quiz = require({json.dumps(str(dati / 'quiz.json'))});\n"
              f"console.log(JSON.stringify((function(){{ {codice} }})()));")
    return json.loads(subprocess.run(["node"], input=script, capture_output=True, text=True, check=True).stdout)


@node
def test_ogni_foto_del_quiz_ha_il_suo_gruppo_e_ogni_gruppo_ha_almeno_5_domande():
    r = js("""
      const tutte = new Set(Object.values(V.PIANTE).flat());
      const fuori = [...new Set(quiz.filter(q => q.head !== 'plant' && !tutte.has(q.plant)).map(q => q.plant))];
      return { fuori, quante: V.GRUPPI.map(g => quiz.filter(q => V.nelGruppo(q, g[0])).length) };""")
    assert r["fuori"] == []
    assert all(n >= 50 for n in r["quante"]), r["quante"]


@node
def test_lezioni_dei_gruppi_esistono():
    ids = {l["id"] for l in json.loads((ROOT / "app" / "data" / "lezioni.json").read_text(encoding="utf-8"))["lezioni"]}
    assert [x for v in js("return Object.values(V.LEZIONI);") for x in v if x not in ids] == []


@node
def test_pannello_per_ogni_coltura_e_mese():
    r = js("""
      const out = [];
      for (const g of V.GRUPPI) for (let m = 1; m <= 12; m++) {
        const h = V.html({ cal, m, g: g[0], lezioni: lz, prodotti: v => ({ gowan: [{ nome: 'P1', pagina: 'https://esempio.it/p' }], altri: [] }) });
        const oggi = V.voci(cal, 'difesa', m, g[0]);
        out.push([g[0], m, h.includes('Da controllare a') === oggi.length > 0, h.includes('data-q'), h.includes('data-cal'), h.includes('data-lz'),
          oggi.every(v => h.includes(v.avversita.replace(/\\s*\\(.*$/, '').trim().replace(/'/g, "'")))]);
      }
      return out.filter(x => x.slice(2).some(v => !v));""")
    assert r == []


@node
def test_mese_senza_trattamenti_mostra_il_mese_dopo():
    h = js("return V.html({ cal, m: 1, g: 'frutta', lezioni: lz, prodotti: null });")
    assert "A gennaio le fonti non indicano trattamenti sulla frutta" in h and "In arrivo a febbraio" in h
    assert "5 domande sulla frutta" in h and "Prodotti: usi registrati" not in h


@node
def test_continua_da_dove_eri():
    r = js("""
      const a = lz.lezioni[0], stesso = lz.lezioni.filter(l => l.gruppo === a.gruppo);
      const viste = {}; viste[a.id] = 1;
      return [V.continua(null, lz, {}, []), V.continua({ t: 'lezione', id: a.id }, lz, {}, []).lz === a.id,
        V.continua({ t: 'lezione', id: a.id }, lz, viste, []).lz === stesso[1].id,
        V.continua({ t: 'corso', id: 'x', lez: 2 }, lz, {}, [{ id: 'x', titolo: 'Prova' }]),
        V.continua({ t: 'lezione', id: 'non-esiste' }, lz, {}, [])];""")
    assert r == [None, True, True, {"testo": "Continua da dove eri", "titolo": "Corso «Prova»", "corso": "x", "lez": 2}, None]


def test_collegato_nell_app():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert html.index('src="app/visita.js') < html.index('src="app/app.js')
    assert "'./app/visita.js'" in (ROOT / "sw.js").read_text(encoding="utf-8")
    for elemento in ("co-prima", "co-continua", "co-visita", "co-visita-gruppi"):
        assert f'id="{elemento}"' in html, elemento
    for g in ("olivo", "agrumi", "vite", "frutta", "orto", "campo"):
        assert f'value="gruppo:{g}"' in html, g
