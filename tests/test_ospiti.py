"""Colture ospiti delle malattie (configs/ospiti_classi.yaml): il filtro "coltura" dell'app non deve scartare una
malattia vera (docs/miglioramento.md §66)."""
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import aggiorna_ospiti as ag  # noqa: E402
from plantcare import difesa as df  # noqa: E402
from plantcare import ospiti as osp  # noqa: E402

READERS = json.load(open(ROOT / "app" / "data" / "readers.json", encoding="utf-8"))
MALATTIE = {c["label"]: c for c in READERS["disease"]["classes"]}
COLTURE = [c["label"] for c in READERS["plant"]["classes"]]

# (malattia, coltura) che l'app, con quella coltura indicata, deve poter proporre
CASI = [("zucchini_powdery_mildew", "cucumis_melo"), ("zucchini_powdery_mildew", "citrullus_lanatus"),
        ("cucurbit_downy_mildew", "cucumis_melo"), ("inat:uromyces_viciae_fabae", "vicia_faba"),
        ("inat:erysiphe_pisi", "pisum_sativum"), ("inat:erysiphe_pisi", "phaseolus_vulgaris"),
        ("lettuce_downy_mildew", "cichorium_spp"), ("lettuce_downy_mildew", "cynara_cardunculus"),
        ("inat:botrytis_cinerea", "phaseolus_vulgaris"), ("apple_brown_rot", "prunus_armeniaca"),
        ("apple_brown_rot", "malus_domestica"), ("inat:wilsonomyces_carpophilus", "prunus_dulcis"),
        ("inat:cucumovirus_cmv", "cucumis_melo"), ("tomato_spotted_wilt", "capsicum_annuum"),
        ("agml_citrusuat:Citrus_leafminer", "citrus_reticulata"), ("danno:cocciniglie", "pistacia_vera"),
        ("danno:afidi", "vicia_faba"), ("danno:ragnatele_acari", "cucumis_melo")]


@pytest.mark.parametrize("classe,coltura", CASI)
def test_casi_ammessi_dal_filtro_coltura(classe, coltura):
    crops = MALATTIE[classe]["crops"]
    assert not crops or coltura in crops


def test_elenco_con_nomi_veri():
    extra, tutte = osp.leggi()
    assert set(extra) <= set(MALATTIE) | {"bw:pectobacterium_carotovorum", "bw:ralstonia_solanacearum"}
    assert tutte <= set(MALATTIE)
    ignote = {p for v in extra.values() for p in v if p not in COLTURE and not p.startswith("altro:")}
    assert not ignote


def test_la_fumaggine_vale_per_tutte_le_colture():
    assert MALATTIE["agml_lemon:Sooty Mould"]["crops"] == []
    assert osp.nell_app("agml_lemon:Sooty Mould", {"agml_lemon:Sooty Mould": {"citrus_limon"}}) == []


def test_l_elenco_si_somma_alle_colture_delle_foto(tmp_path):
    f = tmp_path / "o.yaml"
    f.write_text("tutte: [z]\nospiti:\n  x: [c, d]\n", encoding="utf-8")
    u = osp.aggiungi({"x": ["a"], "y": ["b"]}, ["a", "b", "c", "d"], f)
    assert u == {"x": {"a", "c", "d"}, "y": {"b"}, "z": {"a", "b", "c", "d"}}
    assert osp.nell_app("x", u, f) == ["a", "c", "d"] and osp.nell_app("z", u, f) == [] and osp.nell_app("healthy", u, f) == []


def test_aggiorna_non_toglie_colture(tmp_path):
    f = tmp_path / "o.yaml"
    f.write_text("ospiti:\n  x: [c]\n", encoding="utf-8")
    readers = {"plant": {"classes": [{"label": c} for c in "abc"]}, "disease": {"classes": [{"label": "x", "crops": ["b"]}]}}
    with pytest.raises(SystemExit):
        ag.applica(readers, {"x": ["a"]}, f)  # "b" è nell'app ma non nell'elenco: si perderebbe
    ok = {"plant": readers["plant"], "disease": {"classes": [{"label": "x", "crops": ["a"]}]}}
    per_classe, piu = ag.applica(ok, {"x": ["a"]}, f)
    assert ok["disease"]["classes"][0]["crops"] == ["a", "c"] and piu == {"x": ["c"]} and per_classe == {"x": ["a", "c"]}


def test_readers_dell_app_aggiornati_con_l_elenco():
    import copy
    viste = json.load(open(ROOT / "configs" / "difesa" / "colture_per_classe.json", encoding="utf-8"))
    _, piu = ag.applica(copy.deepcopy(READERS), viste)
    assert not piu, "dopo aver cambiato configs/ospiti_classi.yaml: PYTHONPATH=src python scripts/aggiorna_ospiti.py"


def test_colture_dell_app_con_sezioni_nel_disciplinare():
    """Ogni coltura del lettore che ha sezioni nel Disciplinare ha almeno una malattia ammessa."""
    for c in COLTURE:
        if df.CROPS.get(c, ([], []))[0]:
            assert any(not v["crops"] or c in v["crops"] for k, v in MALATTIE.items() if k not in osp.GENERICHE), c
