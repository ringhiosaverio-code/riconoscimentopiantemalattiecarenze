"""Pubblicare solo i pesi nuovi di un lettore: il resto dell'app non cambia, un modello diverso viene rifiutato."""
import json
import sys
from pathlib import Path

import numpy as np
import pytest

onnx = pytest.importorskip("onnx")
from onnx import TensorProto as T  # noqa: E402
from onnx import helper as oh  # noqa: E402
from onnx import numpy_helper as nh  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import pubblica_lettori as pl  # noqa: E402


def modello(malattie=0.0, insetti=0.0, classi=4):
    pesi = [nh.from_array(np.full((3, classi), 1.0 + malattie, np.float32), "ens_heads.disease.0.net.1.weight"),
            nh.from_array(np.full((3, 2), 1.0 + insetti, np.float32), "ens_heads.pest.0.net.1.weight")]
    g = oh.make_graph([oh.make_node("MatMul", ["image", pesi[0].name], ["disease"]), oh.make_node("MatMul", ["image", pesi[1].name], ["pest"])],
                      "g", [oh.make_tensor_value_info("image", T.FLOAT, ["n", 3])],
                      [oh.make_tensor_value_info("disease", T.FLOAT, ["n", classi]), oh.make_tensor_value_info("pest", T.FLOAT, ["n", 2])], pesi)
    return oh.make_model(g).SerializeToString()


@pytest.fixture
def cartella(tmp_path):
    (tmp_path / "app" / "data").mkdir(parents=True)
    pl.dividi(modello(), tmp_path / "app" / "model", "plantcare.onnx")
    r = {"disease": {"classes": [{"label": "x"}], "test_accuracy": 0.8, "ensemble": 5}, "pest": {"test_accuracy": 0.7}}
    (tmp_path / "app" / "data" / "readers.json").write_text(json.dumps(r))
    (tmp_path / "sw.js").write_text("const CACHE = 'plantcare-app-v57';")
    (tmp_path / "misure.json").write_text(json.dumps({"disease": {"test_accuracy": 0.9}}))
    (tmp_path / "ipotesi.json").write_text(json.dumps({"metodo": "m", "disease": {"livelli": {}, "colture_per_classe": {"x": []}}}))
    return tmp_path


def lancia(monkeypatch, c, dati):
    (c / "nuovo.onnx").write_bytes(dati)
    monkeypatch.setattr(sys, "argv", ["x", str(c / "nuovo.onnx"), "--misure", str(c / "misure.json"), "--ipotesi", str(c / "ipotesi.json"),
                                      "--app", str(c / "app"), "--sw", str(c / "sw.js")])
    pl.main()


def test_pubblica_i_pesi_nuovi(cartella, monkeypatch):
    lancia(monkeypatch, cartella, modello(malattie=0.5))
    r = json.loads((cartella / "app/data/readers.json").read_text())
    assert r["disease"]["test_accuracy"] == 0.9 and r["disease"]["ensemble"] == 5 and r["pest"]["test_accuracy"] == 0.7
    assert pl.byte_modello(cartella / "app" / "model") == modello(malattie=0.5)
    assert "v58" in (cartella / "sw.js").read_text()
    assert "colture_per_classe" not in json.loads((cartella / "app/data/hypotheses.json").read_text())["disease"]


@pytest.mark.parametrize("dati", [modello(), modello(malattie=0.5, insetti=0.1), modello(classi=5)])
def test_rifiuta_modelli_uguali_o_diversi_altrove(cartella, monkeypatch, dati):
    prima = (cartella / "app/data/readers.json").read_text(), (cartella / "sw.js").read_text()
    with pytest.raises(SystemExit):
        lancia(monkeypatch, cartella, dati)
    assert prima == ((cartella / "app/data/readers.json").read_text(), (cartella / "sw.js").read_text())
