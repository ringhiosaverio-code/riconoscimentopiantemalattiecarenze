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
