"""Ricostruzione delle foto di campo dagli elenchi in git (scripts/ricostruisci_foto.py), senza rete."""
import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
pytest.importorskip("pyarrow")
import ricostruisci_foto as rf  # noqa: E402


def _id(path):
    return re.sub(r"^inat", "", Path(path).stem)


def _banchi():
    return [v for n in ("banco_agrumi", "banco_colture", "banco_casi") for v in json.load(open(ROOT / f"configs/{n}.json", encoding="utf-8"))]


def test_elenco_completo_e_percorsi_sicuri():
    voci = rf.voci()
    assert len(voci) > 44000
    assert all(u and all(x.startswith("https://") for x in u) for u in voci.values())
    assert not [p for p in voci if p.startswith("/") or ".." in Path(p).parts]
    assert {v["path"] for v in _banchi()} <= set(voci)


def test_indirizzi_inaturalist():
    v = {"path": "external/images/danni/mine/inat123.jpg", "fonte": "inaturalist"}
    assert rf.indirizzi(v)[0] == rf.S3.format(123, "jpg")
    # un numero di Bugwood non è una foto di iNaturalist
    assert rf.indirizzi({"path": "external/images/bugwood/x/5431767.jpg", "fonte": "bugwood"}) == []


def test_banchi_mai_in_addestramento():
    banchi = {str(v["photo_id"]) for v in _banchi()}
    train = {_id(r["path"]) for r in rf.elenco_w()}
    for f in [*(ROOT / "configs").glob("verificate_*.json"), *(ROOT / "configs/verificate").glob("*.json")]:
        d = json.load(open(f, encoding="utf-8"))
        train |= {_id(v["path"]) for v in (d if isinstance(d, list) else []) if isinstance(v, dict) and v.get("path")}
    assert not banchi & train


def test_autori_dei_banchi_mai_nelle_raccolte_nuove():
    """Dai giri BG e BH in poi: chi ha scattato le foto dei banchi non entra nell'addestramento con altre foto."""
    fuori = rf.im.autori_banchi()
    assert len(fuori) > 300
    assert not [r["path"] for r in rf.elenco_w() if (r.get("autore") or "").strip().lower() in fuori]
    utenti = {v["path"]: v["user"].strip().lower() for v in json.load(open(ROOT / "configs/verificate_BG.json", encoding="utf-8"))}
    assert not [r.path for r in rf.im.import_fumaggine_altre() if utenti[r.path] in fuori]


def test_richieste_senza_nome_del_progetto():
    assert "plantcare" not in str(rf.UA).lower()
    for f in [*(ROOT / "scripts").rglob("*.py"), *(ROOT / "src").rglob("*.py")]:
        for riga in f.read_text(encoding="utf-8").splitlines():
            if "User-Agent" in riga:
                assert "plantcare" not in riga.lower(), f"{f.name}: {riga.strip()}"
