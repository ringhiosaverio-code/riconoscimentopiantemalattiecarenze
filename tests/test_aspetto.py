"""Aspetto dell'app (app/aspetto.css e ritocchi): collegato, nella cache offline, senza risorse esterne, con «riduci movimento»,
tema scuro e movimenti che non cambiano il funzionamento. La prova nel browser (scripts/prova_aspetto.js) gira solo se c'è Playwright."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
INDEX = (ROOT / "index.html").read_text(encoding="utf-8")
CSS = (APP / "aspetto.css").read_text(encoding="utf-8")
LCSS = (APP / "lezioni.css").read_text(encoding="utf-8")
SW = (ROOT / "sw.js").read_text(encoding="utf-8")


def test_foglio_di_stile_collegato_dopo_quello_della_pagina():
    # va dopo lo stile scritto nella pagina, altrimenti non lo può correggere
    i = INDEX.index('href="app/aspetto.css')
    assert i > INDEX.rindex("</style>", 0, i) > 0
    assert i < INDEX.index("</head>")
    # il numero di versione cambia quando cambia il file (altrimenti il telefono tiene la copia vecchia)
    assert re.search(r'href="app/aspetto\.css\?v=\d{8}[a-z]?"', INDEX)


def test_nella_cache_offline_e_versione_aggiornata():
    base = re.search(r"const BASE = \[(.*?)\];", SW, re.S).group(1)
    assert "'./app/aspetto.css'" in base
    assert re.search(r"const CACHE = 'plantcare-app-v\d+'", SW)


def test_nessuna_risorsa_esterna():
    # niente caratteri o immagini scaricati da fuori: l'app deve funzionare anche senza rete
    for nome, css in (("aspetto.css", CSS), ("lezioni.css", LCSS)):
        assert "@import" not in css, nome
        assert not re.search(r"https?://", css), nome
        assert not re.search(r"url\(\s*['\"]?(?!data:)", css), nome  # nessun url() verso file: tutto è disegnato


def test_riduci_movimento_e_tema_scuro():
    m = re.search(r"@media \(prefers-reduced-motion: reduce\)\s*\{(.*?)\n\}", CSS, re.S)
    assert m, "manca la regola per chi chiede meno movimento"
    assert "animation" in m.group(1) and "transition" in m.group(1)
    assert "prefers-color-scheme: dark" in CSS and 'data-theme="dark"' in CSS
    assert 'name="theme-color" content="#0f2747" media="(prefers-color-scheme: dark)"' in INDEX


def test_salti_rapidi_puntano_a_sezioni_che_esistono():
    nav = re.search(r'<nav class="salta" id="co-salta".*?</nav>', INDEX, re.S).group(0)
    mete = re.findall(r'data-vai="([^"]+)"', nav)
    assert len(mete) == 3
    for m in mete:
        assert f'id="{m}"' in INDEX, m


def test_menu_in_attesa_dicono_cosa_scegliere():
    js = (APP / "app.js").read_text(encoding="utf-8")
    assert "function inAttesa(" in js
    assert js.count("inAttesa(") >= 8  # Consigli e Calendario: malattia, fase, situazione
    # i controlli «pronto?» si basano su un valore vuoto: il segnaposto deve avere value=""
    assert "'<option value=\"\">' + testo + '</option>'" in js


def test_ogni_gruppo_di_video_lezioni_ha_la_sua_icona():
    gruppi = [g["id"] for g in json.loads((APP / "data" / "lezioni.json").read_text(encoding="utf-8"))["gruppi"]]
    js = (APP / "lezioni.js").read_text(encoding="utf-8")
    ico = re.search(r"var ICO = \{(.*?)\n  \};", js, re.S).group(1)
    for g in gruppi:
        assert re.search(rf"\b{g}:", ico), g  # senza icona il riquadro del gruppo resterebbe con un vuoto
        if g != "piante":  # «piante» usa il verde di base del riquadro; gli altri hanno il loro colore
            assert f'.lz-gruppo[data-g="{g}"]' in LCSS, g


# ---- navigazione a due livelli: cinque voci in basso, selettore a segmenti dentro Calendario, Difesa e Impara ----
def _blocco(html, aperto, chiuso):
    i = html.index(aperto)
    return html[i:html.index(chiuso, i)]


def test_barra_in_basso_ha_cinque_voci_e_i_gruppi_hanno_il_loro_selettore():
    barra = _blocco(INDEX, '<nav class="tabs"', "</nav>")
    assert re.findall(r'<button[^>]* id="([^"]+)"', barra) == ["t-reader", "g-calendario", "g-difesa", "g-impara", "t-info"]
    assert "repeat(5,1fr)" in INDEX
    # i selettori stanno dentro la pagina, nascosti all'inizio, con i pulsanti di prima (stessi id: il resto dell'app non cambia)
    dif = _blocco(INDEX, '<nav class="sub" id="sub-difesa"', "</nav>")
    imp = _blocco(INDEX, '<nav class="sub" id="sub-impara"', "</nav>")
    cal = _blocco(INDEX, '<nav class="sub" id="sub-calendario"', "</nav>")
    assert all(" hidden" in x.split(">", 1)[0] for x in (dif, imp, cal))
    assert re.findall(r'id="(t-[a-z]+)"', cal) == ["t-mese", "t-calendario"]
    assert re.findall(r'id="(t-[a-z]+)"', dif) == ["t-consigli", "t-tank"]
    assert re.findall(r'id="(t-[a-z]+)"', imp) == ["t-corsi", "t-quiz", "t-cultivar"]
    # le nove schede ci sono ancora tutte, con il loro pannello (Cultivar sta sotto Impara)
    for t in ["reader", "consigli", "mese", "calendario", "tank", "quiz", "corsi", "cultivar", "info"]:
        assert f'id="t-{t}"' in INDEX and f'id="tab-{t}"' in INDEX, t


def test_la_navigazione_a_gruppi_e_nel_codice():
    js = (APP / "app.js").read_text(encoding="utf-8")
    gruppo = re.search(r"var GRUPPO = \{(.*?)\};", js).group(1)
    assert dict(re.findall(r"(\w+):\s*'(\w+)'", gruppo)) == {"consigli": "difesa", "mese": "calendario", "calendario": "calendario", "tank": "difesa", "corsi": "impara", "quiz": "impara", "cultivar": "impara"}
    assert re.search(r"var GRUPPI = \{\s*calendario:\s*'mese',\s*difesa:\s*'consigli',\s*impara:\s*'corsi'\s*\}", js)  # la voce del gruppo riapre l'ultima scheda vista
    assert "$('g-' + g)" in js and "$('sub-' + k)" in js
    # nel foglio di stile: il selettore resta in cima mentre si scorre e il segmento acceso si vede
    assert re.search(r"\.sub\{[^}]*position:sticky", CSS)
    assert re.search(r"\.sub button\[aria-selected=\"true\"\]\{[^}]*background:var\(--accent\)", CSS)


def test_schermata_di_partenza_semplice_e_scelte_facoltative_ripiegate():
    diag = _blocco(INDEX, 'id="tab-reader"', 'id="tab-consigli"')
    assert 'id="btn-cam"' in diag and 'id="btn-gal"' in diag
    # coltura e parte colpita stanno in un riquadro chiuso che dice cosa è stato scelto
    opz = _blocco(diag, '<details class="more" id="opz">', "</details>")
    assert 'id="crop"' in opz and 'id="organ"' in opz and 'id="opz-sel"' in opz
    assert 'id="crop-memo"' in diag
    # la fotocamera dell'app e le istruzioni stanno ripiegate: il gesto principale sono i due pulsanti
    assert diag.index('id="btn-cam"') < diag.index("<details")
    js = (APP / "app.js").read_text(encoding="utf-8")
    assert "function riassuntoOpzioni(" in js and "apri-opz" in js


def test_pagina_del_risultato_prima_cosa_fare_poi_i_dettagli():
    js = (APP / "app.js").read_text(encoding="utf-8")
    # l'esito: etichetta, che cosa è, cosa fare, azioni; il «perché» e i dettagli tecnici ripiegati
    assert js.index("class=\"v-fare\"") < js.index("<!--azioni:") < js.index("class=\"v-perche\"")
    for chiave in ['id="go-dif"', 'id="go-tank"', 'id="dif-blocco"', 'class="reader tecnici"', 'class="reader scheda"', 'class="migliora"']:
        assert chiave in js, chiave
    # «Prepara la botte» solo per un problema riconosciuto, «Scatta un\'altra foto» in primo piano quando è incerto
    assert "tono === 'malato'" in js and "add-cam" in js
    # Condividi non deve portarsi dietro i pulsanti
    assert ".azioni, #condividi-esito" in js


def test_altre_schermate_semplificate_senza_perdere_i_controlli():
    # ogni controllo letto dal codice c'è ancora, una volta sola, e quelli facoltativi stanno ripiegati
    for i in ["cs-crop", "cs-adv", "cs-phase", "cs-sit", "cs-amb", "cs-ha", "cs-water", "cs-tank", "cs-go", "cs-fonti",
              "kl-kind", "kl-crop", "kl-adv", "kl-phase", "kl-sit", "kl-amb", "kl-press", "kl-start", "kl-flower", "kl-harvest", "kl-go",
              "tk-vol", "tk-wha", "tk-crop", "tk-legal", "q-cat", "q-new", "co-salta"]:
        assert INDEX.count(f'id="{i}"') == 1, i
    cons = _blocco(INDEX, 'id="tab-consigli"', 'id="tab-calendario"')
    assert re.search(r"<details[^>]*>\s*<summary>Superficie e botte.*?id=\"cs-ha\".*?id=\"cs-tank\".*?</details>", cons, re.S)
    assert "Fonti e aggiornamento dei dati" in cons and cons.index("Fonti e aggiornamento") > cons.index('id="cs-go"')
    # Calendario: ambito e pressione vanno nel riquadro delle condizioni facoltative, che il codice spegne per le carenze
    cal = _blocco(INDEX, 'id="tab-calendario"', 'id="tab-quiz"')
    piu = _blocco(cal, 'id="kl-more"', "</details>")
    assert 'id="kl-amb"' in piu and 'id="kl-press"' in piu and 'id="kl-flower"' in piu
    # Botte: l'avvertenza è in un riquadro chiuso, ma il testo di legge è in fondo a ogni calcolo
    tank = _blocco(INDEX, 'id="tab-tank"', 'id="tab-info"')
    assert re.search(r"<details[^>]*>\s*<summary>Avvertenza sull'uso dei prodotti</summary>.*?id=\"tk-legal\"", tank, re.S)
    js = (APP / "app.js").read_text(encoding="utf-8")
    assert "j.legal_note" in js
    # il codice legge i controlli spostati
    assert "$('kl-amb').value" in js and "$('kl-press').value" in js and "$('kl-flower').value" in js


def _playwright():
    if shutil.which("node") is None or shutil.which("npm") is None:
        return None
    radice = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()
    return radice if radice and (Path(radice) / "playwright").exists() else None


@pytest.mark.skipif(_playwright() is None, reason="Playwright non disponibile")
def test_prova_nel_browser():
    env = dict(os.environ, NODE_PATH=_playwright())
    r = subprocess.run(["node", str(ROOT / "scripts" / "prova_aspetto.js")], capture_output=True, text=True, env=env, timeout=280)
    assert r.returncode == 0 and "  MALE " not in r.stdout, r.stdout[-3000:] + r.stderr[-1500:]


@pytest.mark.skipif(_playwright() is None or not (APP / "model" / "parti.json").exists(), reason="Playwright o modello non disponibili")
def test_pagina_del_risultato_nel_browser():
    # diagnosi vera con il modello: ordine dell'esito, pulsanti, parti ripiegate, Condividi
    env = dict(os.environ, NODE_PATH=_playwright())
    r = subprocess.run(["node", str(ROOT / "scripts" / "prova_risultato.js")], capture_output=True, text=True, env=env, timeout=280)
    assert r.returncode == 0 and "  MALE " not in r.stdout, r.stdout[-3000:] + r.stderr[-1500:]
