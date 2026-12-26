"""Il sito di GitHub Pages non può superare 1 GB: si pubblica solo l'app, il resto sta nel repository ma non nel sito."""
import fnmatch
import os
import subprocess
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
LIMITE = 1_000_000_000  # byte: il limite di GitHub Pages
MARGINE = 8_000_000  # un poco di margine per file piccoli (lezioni, schede)


def _esclusioni():
    return yaml.safe_load((ROOT / "_config.yml").read_text(encoding="utf-8"))["exclude"]


def _escluso(rel, esclusioni):
    """Come Jekyll (EntryFilter): un percorso è escluso se corrisponde al modello o ci comincia."""
    for e in esclusioni:
        if fnmatch.fnmatch(rel, e) or rel == e or rel.startswith(e.rstrip("/") + "/") or rel.startswith(e):
            return True
    return False


def _tracciati():
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout.decode()
    return [f for f in out.split("\0") if f]


def test_nojekyll_assente_e_config_presente():
    # con .nojekyll Pages pubblica tutto il ramo e _config.yml non conta
    assert not (ROOT / ".nojekyll").exists()
    esc = _esclusioni()
    for cartella in ("data", "configs", "scripts", "tests", "docs", "src", "metadata"):
        assert cartella in esc, cartella
    assert "app" not in esc and "index.html" not in esc


def test_l_app_resta_nel_sito():
    esc = _esclusioni()
    for f in _tracciati():
        if f in ("index.html", "sw.js", "manifest.webmanifest") or f.startswith("app/"):
            assert not _escluso(f, esc), f
        # file nascosti e cartelle con il trattino basso li salta Jekyll da solo: nell'app non ce ne devono essere
        if f.startswith("app/"):
            assert not any(p.startswith((".", "_")) for p in f.split("/")), f


def test_peso_del_sito_sotto_il_limite():
    esc = _esclusioni()
    tot = 0
    for f in _tracciati():
        if f.startswith(".") or f.split("/")[0].startswith("."):
            continue  # Jekyll salta i file nascosti
        if _escluso(f, esc):
            continue
        p = ROOT / f
        if p.exists():
            tot += os.path.getsize(p)
    assert tot < LIMITE - MARGINE, f"il sito pesa {tot / 1e6:.0f} MB: GitHub Pages ammette 1.000 MB"


def test_nessun_file_sopra_100_mb():
    # GitHub rifiuta i file singoli da 100 MB in su: i pesi stanno in parti da 50 MB
    for f in _tracciati():
        p = ROOT / f
        if p.exists():
            assert os.path.getsize(p) < 100_000_000, f
