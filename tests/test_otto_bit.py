"""scripts/otto_bit_fedele.py: separare i pochi canali enormi rende la versione a 8 bit molto più fedele."""
import sys
from pathlib import Path

import numpy as np
import pytest

onnx = pytest.importorskip("onnx")
ort = pytest.importorskip("onnxruntime")
from onnx import TensorProto, helper, numpy_helper  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import otto_bit_fedele as ob  # noqa: E402


def rete(dest, caso):
    """Due strati che leggono lo stesso valore (come query e chiavi in un transformer)."""
    A, B = caso.normal(0, 0.05, (64, 96)).astype(np.float32), caso.normal(0, 0.05, (64, 32)).astype(np.float32)
    g = helper.make_graph(
        [helper.make_node("MatMul", ["x", "A"], ["a"], name="uno"), helper.make_node("MatMul", ["x", "B"], ["b"], name="due"),
         helper.make_node("Add", ["b", "c"], ["d"], name="somma")],
        "g", [helper.make_tensor_value_info("x", TensorProto.FLOAT, ["n", "t", 64])],
        [helper.make_tensor_value_info("a", TensorProto.FLOAT, None), helper.make_tensor_value_info("d", TensorProto.FLOAT, None)],
        [numpy_helper.from_array(A, "A"), numpy_helper.from_array(B, "B"), numpy_helper.from_array(np.ones(32, np.float32), "c")])
    m = helper.make_model(g, opset_imports=[helper.make_opsetid("", 17)])
    m.ir_version = 8
    onnx.save(m, str(dest))


def foto(caso, n=6):
    x = caso.normal(0, 0.3, (n, 1, 10, 64)).astype(np.float32)
    x[:, :, 0, [3, 40]] = caso.uniform(100, 140, (n, 1, 2))  # due canali enormi, solo sul primo pezzetto
    return list(x)


def test_canali_enormi(tmp_path):
    from onnxruntime.quantization import QuantType, quantize_dynamic
    caso = np.random.default_rng(0)
    rete(tmp_path / "f.onnx", caso)
    quantize_dynamic(str(tmp_path / "f.onnx"), str(tmp_path / "q.onnx"), weight_type=QuantType.QInt8, per_channel=True)
    ob.misura(tmp_path / "q.onnx", tmp_path / "m.npz", foto(caso), 1)
    ob.ripara(tmp_path / "q.onnx", tmp_path / "m.npz", tmp_path / "r.onnx", 8, 0.5)
    x = foto(caso, 1)[0]
    f, q, r = (ort.InferenceSession(str(tmp_path / n)).run(None, {"x": x}) for n in ("f.onnx", "q.onnx", "r.onnx"))
    for a, b, c in zip(f, q, r):
        prima, dopo = np.abs(b - a)[:, 1:].mean(), np.abs(c - a)[:, 1:].mean()  # sui pezzetti normali
        assert dopo < prima / 10, (prima, dopo)


def test_scegli():
    basso, alto = -np.ones(400), np.ones(400)
    assert ob.scegli(basso, alto, 32, 0.5) == ([], 1.0)  # niente canali enormi: non si tocca nulla
    alto[[7, 300]] = 90
    idx, resto = ob.scegli(basso, alto, 32, 0.5)
    assert idx == [7, 300] and resto < 0.05
