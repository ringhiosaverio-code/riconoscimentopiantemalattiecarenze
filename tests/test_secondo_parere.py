"""Secondo parere sulle malattie: l'app decide se la pianta è sana, gli esperti dicono solo quale malattia è (§63)."""
import sys
from pathlib import Path

import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("onnx")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import prova_aggiunta as pa  # noqa: E402
import unisci_modello as um  # noqa: E402

N, SANA = 9, 2


def caso(n=40):
    g = torch.Generator().manual_seed(0)
    p0 = torch.softmax(torch.randn(n, N, generator=g) * 3, 1)
    voto = torch.tensor([1, 2, 4, 7])  # gli esperti conoscono 4 classi, anche "sana"
    pe = torch.softmax(torch.randn(n, 4, generator=g) * 3, 1)
    return p0, pe, voto


def test_sana_resta_all_app():
    p0, pe, voto = caso()
    p = pa.unisci(p0.log(), pe, voto, (0.8, 0.5), SANA).exp()
    assert torch.allclose(p.sum(1), torch.ones(len(p)), atol=1e-5)
    assert torch.allclose(p[:, SANA], p0[:, SANA], atol=1e-6)
    # con peso zero agli esperti resta la risposta dell'app
    assert torch.allclose(pa.unisci(p0.log(), pe, voto, (1.0, 0.0), SANA).exp(), p0, atol=1e-5)
    # la malattia preferita dagli esperti guadagna sulle altre che loro conoscono
    q = pa.unisci(p0.log(), torch.tensor([[0.1, 0.1, 0.7, 0.1]]).expand(len(p0), 4), voto, (1.0, 0.5), SANA)
    assert (q[:, 4] - q[:, 1] > (p0[:, 4] / p0[:, 1]).log()).all() and (q[:, 4] - q[:, 7] > (p0[:, 4] / p0[:, 7]).log()).all()


def test_stesso_calcolo_nel_modello():
    """Il pezzo che finisce nel modello (ONNX) fa lo stesso conto della misura."""
    p0, pe, voto = caso()
    m = um.Aggiunta.__new__(um.Aggiunta)
    torch.nn.Module.__init__(m)
    m.sana = {"disease": SANA}
    m.register_buffer("via_disease", torch.nn.functional.one_hot(torch.tensor(SANA), N).float()[None])
    a = m.solo_malattie("disease", p0, pe, voto, 0.7, 0.6)
    b = pa.unisci(p0.log(), pe, voto, (0.7, 0.6), SANA).exp()
    assert torch.allclose(a, b, atol=1e-5)


def test_pesi_scelti_sulle_malate():
    p0, pe, voto = caso(400)
    y = p0.argmax(1)
    w = pa.scegli_pesi(p0.log(), pe, voto, y, SANA)
    assert (w >= 0).all() and w[0] > w[1]  # l'app ha sempre ragione: il suo peso vince
