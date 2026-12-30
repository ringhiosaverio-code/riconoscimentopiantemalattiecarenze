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
# colture aggiunte dopo il modello (lettore supplementare): non sono in readers.json, ma possono essere ospiti
NUOVE = [c["label"] for c in json.load(open(ROOT / "configs" / "colture_nuove.json", encoding="utf-8"))["colture"]]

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
    ignote = {p for v in extra.values() for p in v if p not in COLTURE and p not in NUOVE and not p.startswith("altro:")}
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


# (malattia, coltura nuova) che l'app, con quella coltura indicata, deve poter proporre
CASI_NUOVE = [("broccoli_black_rot", "brassica_oleracea_capitata"), ("broccoli_alternaria", "raphanus_sativus"),
              ("agml_vegleaf:Downy mildew", "brassica_rapa"), ("inat:botrytis_cinerea", "spinacia_oleracea"),
              ("inat:cercospora_beticola", "beta_vulgaris"), ("inat:cercospora_beticola", "spinacia_oleracea"),
              ("inat:erysiphe_pisi", "lens_culinaris"), ("inat:erysiphe_pisi", "cicer_arietinum"),
              ("cucurbit_downy_mildew", "cucurbita_maxima_moschata"), ("bw:peronospora_destructor", "allium_porrum"),
              ("danno:afidi", "daucus_carota_sativus"), ("danno:ragnatele_acari", "ocimum_basilicum"),
              ("inat:sclerotinia_sclerotiorum", "apium_graveolens"), ("agml_tom2024:alternaria-d", "petroselinum_crispum"),
              ("phytophthora:colletto", "juglans_regia"), ("inat:uromyces_appendiculatus", "vigna_unguiculata"),
              # giro BK
              ("apple_scab", "cydonia_oblonga"), ("apple_scab", "mespilus_germanica"), ("cherry_leaf_spot", "prunus_cerasus"),
              ("inat:erysiphe_pisi", "vicia_sativa"), ("inat:erysiphe_pisi", "glycyrrhiza_glabra"), ("inat:botrytis_cinerea", "rubus_spp"),
              ("inat:botrytis_cinerea", "ribes_spp"), ("danno:afidi", "sambucus_nigra"), ("inat:sclerotinia_sclerotiorum", "trifolium_spp"),
              ("danno:ragnatele_acari", "lavandula_spp"), ("tomato_late_blight", "physalis_peruviana"),
              ("danno:cocciniglie", "phoenix_dactylifera"), ("danno:afidi", "pinus_pinea")]


@pytest.mark.parametrize("classe,coltura", CASI_NUOVE)
def test_colture_nuove_ammesse_dal_filtro_coltura(classe, coltura):
    crops = MALATTIE[classe]["crops"]
    assert not crops or coltura in crops


def test_segnaposto_sostituiti_dalle_colture_vere():
    """"altro:bietola" e "altro:leguminose" erano segnaposto: ora ci sono le colture vere e i segnaposto spariscono."""
    for c in MALATTIE.values():
        assert not {"altro:bietola", "altro:leguminose"} & set(c.get("crops") or []), c["label"]


def test_elenco_delle_colture_nuove_aggiornato():
    """configs/ospiti_colture_nuove.yaml è generato: dopo aver cambiato regole o colture si rigenera (scripts/colture_nuove_ospiti.py)."""
    import colture_nuove_ospiti as cn
    base = json.loads(json.dumps(READERS))
    nuove = json.load(open(ROOT / "configs" / "colture_nuove.json", encoding="utf-8"))["colture"]
    atteso = cn.calcola(base, nuove)
    scritto = osp.leggi(osp.FILE_NUOVE)[0]
    assert {k: sorted(v) for k, v in scritto.items()} == atteso


def test_colture_nuove_con_sezioni_nel_disciplinare():
    for c in NUOVE:
        if df.CROPS.get(c, ([], []))[0]:
            assert any(not v["crops"] or c in v["crops"] for k, v in MALATTIE.items() if k not in osp.GENERICHE), c


def test_ogni_coltura_nuova_ha_trattamenti_o_nessun_dato():
    """Le colture nuove entrano in difesa.json solo se hanno sezioni del Disciplinare o nomi Gowan: nessun elenco vuoto per errore."""
    for c in NUOVE:
        secs, gcrops = df.CROPS[c]
        assert secs or gcrops or c in ("lupinus_albus", "vigna_unguiculata", "helianthus_tuberosus", "hedysarum_coronarium", "rheum_rhabarbarum",
                          "morus_spp", "arbutus_unedo", "capparis_spinosa", "phoenix_dactylifera", "ziziphus_jujuba", "myrtus_communis",
                          "mespilus_germanica", "prunus_cerasus", "lycium_barbarum", "psidium_guajava", "sorbus_domestica",
                          "coriandrum_sativum", "anethum_graveolens", "lavandula_spp", "borago_officinalis", "rumex_acetosa",
                          "physalis_peruviana", "matricaria_chamomilla", "lagenaria_siceraria", "trifolium_spp", "vicia_sativa",
                          "onobrychis_viciifolia", "humulus_lupulus", "glycyrrhiza_glabra"), c  # senza etichette Gowan né Disciplinare
