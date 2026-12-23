"""La riduzione a 4 bit che si tara sulle foto (scripts/quattro_bit.py)."""
import sys
from pathlib import Path

import pytest

torch = pytest.importorskip("torch")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import quattro_bit as qb  # noqa: E402


def semplice(W):
    """La riduzione normale: ogni peso per conto suo, passo dal valore più grande del blocco."""
    v = W.reshape(W.shape[0], -1, qb.BLOCCO)
    m = v.gather(2, v.abs().argmax(2, keepdim=True)) / -8
    return ((v / m).round().clamp(-8, 7) * m).reshape(W.shape)


def test_error_on_the_layer_output_drops():
    g = torch.Generator().manual_seed(0)
    # ingressi come quelli veri: legati fra loro e con un canale molto più grande degli altri
    X = torch.randn(4000, 24, generator=g) @ torch.randn(24, 64, generator=g) + 0.3 * torch.randn(4000, 64, generator=g)
    X[:, 5] *= 20
    W = torch.randn(48, 64, generator=g)
    Q, S = qb.arrotonda(W, X.t() @ X)
    assert int(Q.min()) >= -8 and int(Q.max()) <= 7
    errore = lambda V: float(((X @ (W - V).t()) ** 2).mean())  # noqa: E731
    assert errore(qb.ricomponi(Q, S)) < 0.4 * errore(semplice(W))


def test_packed_weights_run_in_onnx_runtime():
    ort = pytest.importorskip("onnxruntime")
    onnx = pytest.importorskip("onnx")
    from onnx import TensorProto, helper, numpy_helper
    g = torch.Generator().manual_seed(1)
    W, X = torch.randn(8, 64, generator=g), torch.randn(500, 64, generator=g)
    Q, S = qb.arrotonda(W, X.t() @ X)
    n = helper.make_node("MatMulNBits", ["x", "B", "s"], ["y"], domain="com.microsoft", K=64, N=8, bits=4, block_size=32)
    grafo = helper.make_graph([n], "g", [helper.make_tensor_value_info("x", TensorProto.FLOAT, [None, 64])],
                              [helper.make_tensor_value_info("y", TensorProto.FLOAT, None)],
                              [numpy_helper.from_array(qb.impacca(Q), "B"), numpy_helper.from_array(S.numpy(), "s")])
    m = helper.make_model(grafo, opset_imports=[helper.make_opsetid("", 17), helper.make_opsetid("com.microsoft", 1)])
    m.ir_version = 8
    y = ort.InferenceSession(m.SerializeToString()).run(None, {"x": X[:5].numpy()})[0]
    assert abs(torch.from_numpy(y) - X[:5] @ qb.ricomponi(Q, S).t()).max() < 1e-4
