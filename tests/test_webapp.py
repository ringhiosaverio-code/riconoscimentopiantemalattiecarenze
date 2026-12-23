"""App statica (GitHub Pages): coerenza tra dati, modello e calcolatore JavaScript."""

import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
pytestmark = pytest.mark.skipif(not (APP / "data" / "readers.json").exists(), reason="app/ non costruita")


def test_index_loads_app_scripts_and_hides_hidden_elements():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for src in ("app/ort/ort.wasm.min.js", "app/sprayer.js", "app/consigli.js", "app/app.js"):
        assert src in html and (ROOT / src).exists()
    assert "[hidden]{display:none!important}" in html
    assert "onclick=" not in html


def test_more_photos_of_the_same_plant_can_be_chosen_together():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    js = (APP / "app.js").read_text(encoding="utf-8")
    assert '<input id="file" class="vh" type="file" accept="image/*" multiple>' in html
    assert 'id="btn-cam"' in html and 'id="btn-gal"' in html  # pianta nuova dai pulsanti in alto
    for pezzo in ("MAX_FOTO = 6", "add-cam", "add-gal", "togli-foto", "function scattiConsigliati"):
        assert pezzo in js


def test_reader_classes_match_model_outputs():
    ort = pytest.importorskip("onnxruntime")
    readers = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    from plantcare.modello_web import byte_modello
    sess = ort.InferenceSession(byte_modello(APP / "model"))
    outputs = {o.name: o.shape[1] for o in sess.get_outputs()}
    # impronta BioCLIP 2 (dal giro AW): uscita in più per le specie riconosciute dal nome, non è un lettore
    if "bioclip2" in outputs:
        assert outputs.pop("bioclip2") == json.load(open(APP / "data" / "dal_nome.json", encoding="utf-8"))["dim"]
    # il lettore degli insetti (IP102) c'è solo con uso accademico confermato
    assert {"plant", "disease", "deficiency"} <= set(outputs) <= {"plant", "disease", "deficiency", "pest"}
    assert set(outputs) == set(readers)
    for head, n in outputs.items():
        assert len(readers[head]["classes"]) == n


def test_ip102_italian_names_refer_to_existing_classes():
    import yaml
    en = yaml.safe_load(open(ROOT / "configs" / "ip102_classes.yaml", encoding="utf-8"))["classes"]
    it = yaml.safe_load(open(ROOT / "configs" / "ip102_it.yaml", encoding="utf-8"))["names"]
    assert set(it) <= set(en)


def test_quiz_uses_only_republishable_sources():
    quiz = json.load(open(APP / "data" / "quiz.json", encoding="utf-8"))
    # fonti CC BY / MIT; IP102 solo con l'avviso di uso accademico; iNaturalist con autore, licenza
    # (CC0, CC BY, CC BY-NC) e link all'osservazione
    def inat_ok(q):
        return ("iNaturalist" in q["credit"] and q.get("obs", "").startswith("https://www.inaturalist.org/observations/")
                and any(t in q["credit"] for t in ("(CC BY)", "(CC BY-NC)", "CC0", "no rights reserved")))
    assert quiz and all(("PlantDoc" in q["credit"]) or ("Project-AgML" in q["credit"])
                        or ("IP102" in q["credit"] and "uso accademico" in q["credit"]) or inat_ok(q)
                        or ("EPPO Global Database (uso didattico)" in q["credit"] and q.get("obs", "").startswith("https://gd.eppo.int/"))
                        or ("Bugwood.org (CC BY-NC 3.0 US)" in q["credit"] and q.get("obs", "").startswith("https://www.ipmimages.org/"))
                        or ("(CC BY 4.0)" in q["credit"] and q.get("obs", "").startswith("https://doi.org/"))
                        for q in quiz)
    assert all(q.get("name") for q in quiz)
    assert all((APP / "quiz" / q["img"]).exists() for q in quiz)


@pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")
def test_js_sprayer_matches_python():
    from plantcare.sprayer import Product, as_dict, compute_tank
    cases = [
        (1000, None, None, None, [dict(name="A", dose=200, unit="g/hl", formulation="WG")]),
        (600, 1000, None, None, [dict(name="B", dose=2, unit="kg/ha", formulation="WP")]),
        (1000, 1000, 33, 3.6, [dict(name="Cu", dose=3, unit="kg/ha", formulation="WG", category="rame", copper_g_per_unit=200),
                               dict(name="Z", dose=300, unit="g/hl", formulation="WG", category="zolfo"),
                               dict(name="O", dose=1, unit="%", formulation="EC", category="olio_minerale")]),
    ]
    for tank, water, temp, cu, prods in cases:
        py = as_dict(compute_tank(tank, [Product(**p) for p in prods], water, temp, cu))
        js_prods = [{"formulation": "OTHER", "category": "altro", "label_max": None, "copper_g_per_unit": None, **p} for p in prods]
        script = (f"const S=require({json.dumps(str(APP / 'sprayer.js'))});"
                  f"const r=require({json.dumps(str(APP / 'data' / 'mixing_rules.json'))});"
                  f"console.log(JSON.stringify(S.computeTank({tank},{json.dumps(js_prods)},{json.dumps(water)},"
                  f"{json.dumps(temp)},{json.dumps(cu)},r)))")
        js = json.loads(subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout)
        for key in ("products", "order", "area_ha", "copper_kg_ha", "warnings", "errors"):
            assert js[key] == py[key], key


def test_every_disease_class_has_a_known_cause():
    from plantcare.causes import load_causes
    names, labels = load_causes()
    assert set(labels.values()) <= set(names)
    assert (APP / "data" / "causes.json").exists()
    readers = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    with_cause = [c for c in readers["disease"]["classes"] if "cause" in c]
    assert all(c["cause"] in names for c in with_cause)


def test_second_opinion_is_off_or_complete():
    """Il secondo parere (Pl@ntDINO) si accende solo con tutti i suoi file, licenza compresa, e classi coerenti."""
    d = json.load(open(APP / "data" / "secondo.json", encoding="utf-8"))
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert "./app/secondo.js" in sw and "./app/data/secondo.json" in sw
    if not d["attivo"]:
        assert not (APP / "secondo").exists()  # niente pesi pubblicati finché è spento
        return
    parti = json.load(open(APP / "secondo" / "parti.json", encoding="utf-8"))
    assert sum((APP / "secondo" / f).stat().st_size for f in parti["parti"]) == parti["byte"]
    assert "DINOv3" in (APP / "secondo" / "LICENSE").read_text(encoding="utf-8")
    classi = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))["disease"]["classes"]
    assert classi[d["sana"]]["label"] == "healthy"
    assert len(set(d["voto"])) == len(d["voto"]) and max(d["voto"]) < len(classi)
    assert 0 < d["soglia"] <= 1 and all(w >= 0 for w in d["pesi"])
