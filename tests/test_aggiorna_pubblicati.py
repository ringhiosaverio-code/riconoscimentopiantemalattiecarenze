"""I lettori ricavati dal file dell'app rispondono come il file; i pesi nuovi tornano al loro posto."""
import sys
from pathlib import Path

import numpy as np
import pytest

torch = pytest.importorskip("torch")
ort = pytest.importorskip("onnxruntime")
pytest.importorskip("onnx")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import aggiorna_pubblicati as ag  # noqa: E402
from plantcare import readers as rd  # noqa: E402

CLASSI, COLTURE, SANA = 7, 5, 3


class Ramo(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.reader = rd.Reader(2048, CLASSI, hidden=16)
        self.reader.temperature.fill_(0.6)


class Finto(torch.nn.Module):
    """Le teste dell'app in piccolo (scripts/export_web_model.py): stessi nomi e stessi conti."""

    def __init__(self):
        super().__init__()
        lettori = lambda n, dim, c: torch.nn.ModuleList([rd.Reader(dim, c, hidden=16) for _ in range(n)])  # noqa: E731
        self.ens_heads = torch.nn.ModuleDict({"plant": lettori(2, 2432, COLTURE), "disease": lettori(3, 3200, CLASSI)})
        self.esp_heads = torch.nn.ModuleDict({"disease": lettori(2, 768, CLASSI)})
        self.ft_branches = torch.nn.ModuleDict({"disease": Ramo()})
        self.spinta = torch.tensor([0.2, 1.6, 0.2, 0.5, 0.2])
        # la classe 6 del ramo si somma alla 2; la 5 il ramo non la conosce
        self.unisci = torch.zeros(CLASSI, 6)
        self.posto = torch.tensor([0, 1, 2, 3, 4, 6])
        for i, j in enumerate([0, 1, 2, 3, 4, 5, 2]):
            self.unisci[i, j] = 1.0
        with torch.no_grad():  # pesi tutti diversi, come dopo l'addestramento (l'esportazione unisce quelli uguali)
            for p in self.parameters():
                p += torch.randn_like(p) * 0.05

    def forward(self, f, b2, pn, ramo):
        media = lambda ms, x: torch.stack([torch.softmax(m(x), 1) for m in ms]).mean(0)  # noqa: E731
        log = lambda p: p.clamp_min(1e-9).log()  # noqa: E731
        colt = torch.softmax(log(media(self.ens_heads["plant"], torch.cat([f, pn], 1))) / 0.6, 1)
        x = torch.cat([f, b2, pn], 1)
        p = torch.softmax(0.82 * log(media(self.ens_heads["disease"], x)) + 0.6 * log(media(self.esp_heads["disease"], x[:, 1664:2432])), 1)
        sp = (colt @ self.spinta).unsqueeze(1) * torch.nn.functional.one_hot(torch.tensor(SANA), CLASSI).to(p.dtype)
        lf = log(p).index_copy(1, self.posto, log(torch.softmax(self.ft_branches["disease"].reader(ramo), 1) @ self.unisci))
        lm = 0.25 * lf + 0.75 * log(p) + sp
        p = torch.softmax(log(p) + sp, 1)
        sana = (p.argmax(1, keepdim=True) == SANA).to(p.dtype)
        return colt, sana * p + (1 - sana) * torch.softmax(lm, 1)


@pytest.fixture(scope="module")
def modello(tmp_path_factory):
    from onnxruntime.quantization import QuantType, quantize_dynamic
    torch.manual_seed(0)
    d = tmp_path_factory.mktemp("finto")
    nomi = ["base", "bioclip2", "plantnet", "ramo"]
    x = [torch.randn(4, n) for n in (1664, 768, 768, 2048)]
    torch.onnx.export(Finto().eval(), tuple(x), str(d / "pieno.onnx"), input_names=nomi, output_names=["plant", "disease"],
                      dynamic_axes={n: {0: "batch"} for n in nomi + ["plant", "disease"]}, opset_version=17, dynamo=False)
    quantize_dynamic(str(d / "pieno.onnx"), str(d / "lettori.onnx"), weight_type=QuantType.QInt8, per_channel=True,
                     op_types_to_quantize=["MatMul", "Gemm"])
    return d / "lettori.onnx", nomi


def entrate(nomi, n=64):
    g = np.random.default_rng(1)
    return {k: g.normal(size=(n, d)).astype(np.float32) for k, d in zip(nomi, (1664, 768, 768, 2048))}


def scarto(p, q):
    """Scarto massimo per foto, tolto il decimo peggiore: dove "sana" e un'altra classe sono quasi pari l'arrotondamento a
    8 bit degli ingressi può far scattare l'altra regola del ramo, e la risposta cambia di colpo."""
    return np.quantile(np.abs(p - q).max(1), 0.9)


def risposta(f, x):
    return ort.InferenceSession(str(f)).run(["plant", "disease"], x)


def test_testa_ricavata_risponde_come_il_file(modello):
    f, nomi = modello
    x = entrate(nomi)
    colt, app = risposta(f, x)
    t = ag.Testa(ag.Grafo(f), "disease", SANA, COLTURE).eval()
    assert t.w == pytest.approx((0.82, 0.6)) and t.r["peso"] == pytest.approx(0.25)
    with torch.no_grad():
        p = t(torch.from_numpy(np.concatenate([x[k] for k in nomi[:3]], 1)), torch.from_numpy(x[nomi[3]]), torch.from_numpy(colt))
    assert scarto(p.numpy(), app) < 0.01
    assert (p.numpy().argmax(1) == app.argmax(1)).mean() > 0.95


def test_pesi_nuovi_nel_file(modello, tmp_path):
    f, nomi = modello
    x = entrate(nomi)
    t = ag.Testa(ag.Grafo(f), "disease", SANA, COLTURE).eval()
    with torch.no_grad():
        for p in t.parameters():
            p += torch.randn_like(p) * p.std() * 0.3
    ag.scrivi(f, [{"testa": "disease", "stato": t.state_dict()}], tmp_path / "nuovo.onnx")
    colt, app = risposta(tmp_path / "nuovo.onnx", x)
    prima = risposta(f, x)
    assert np.abs(prima[0] - colt).max() < 1e-6  # la coltura non si tocca
    assert np.abs(prima[1] - app).max() > 0.05
    with torch.no_grad():
        p = t(torch.from_numpy(np.concatenate([x[k] for k in nomi[:3]], 1)), torch.from_numpy(x[nomi[3]]), torch.from_numpy(colt))
    assert scarto(p.numpy(), app) < 0.01
    assert (tmp_path / "nuovo.onnx").stat().st_size == pytest.approx(f.stat().st_size, rel=0.01)


def test_esempi_inventati_per_le_classi_senza_foto():
    torch.manual_seed(0)
    m = [rd.Reader(20, 6, hidden=16).eval() for _ in range(2)]
    x, t = ag.inventa(m, torch.randn(50, 20), [1, 4], quante=5, passi=200, passo=0.05)
    assert x.shape == (10, 20) and t.shape == (10, 6)
    p = ag.medie(m, x)
    assert (p.argmax(1) == torch.tensor([1] * 5 + [4] * 5)).float().mean() > 0.8


def test_media_dei_pesi_e_scelta(modello):
    """La media sta fra i due modelli; si sceglie il peso più alto che sulla validazione non perde e non allarma di più."""
    vecchia = ag.Testa(ag.Grafo(modello[0]), "disease", SANA, COLTURE)
    nuova = ag.copy.deepcopy(vecchia)
    with torch.no_grad():
        for p in nuova.parameters():
            p += 1.0
    m = ag.mescola(vecchia, nuova, 0.25)
    for a, b in zip(vecchia.parameters(), m.parameters()):
        assert torch.allclose(b, a + 0.25, atol=1e-5)
    assert torch.equal(ag.mescola(vecchia, nuova, 0.0).state_dict()["ramo.net.1.weight"], vecchia.state_dict()["ramo.net.1.weight"])
    app = {"vecchie": 87.7, "ritrovate": 90.0, "allarmi": 20}
    misure = {0.3: {"vecchie": 87.7, "ritrovate": 90.1, "allarmi": 20}, 0.5: {"vecchie": 87.5, "ritrovate": 89.8, "allarmi": 19},
              0.7: {"vecchie": 87.6, "ritrovate": 88.0, "allarmi": 18}, 1.0: {"vecchie": 86.0, "ritrovate": 90.0, "allarmi": 18}}
    assert ag.scegli_media(misure, app) == 0.5
    assert ag.scegli_media({0.3: {"vecchie": 87.7, "allarmi": 21}}, {"vecchie": 87.7, "allarmi": 20}) == 0.0


def test_gruppi_delle_righe(tmp_path):
    testo = "path,source,split,disease\n"
    (tmp_path / "righe.csv").write_text(testo + "a.jpg,raccolta_BH,train,x\nb.jpg,plantdoc,test,x\n")
    (tmp_path / "righe_ritrovate.csv").write_text(testo + "c.jpg,agml_onion,val,y\n")
    assert [(r["path"], r["gruppo"]) for r in ag.righe(tmp_path)] == [("a.jpg", "nuove"), ("b.jpg", "vecchie"), ("c.jpg", "ritrovate")]


def test_maestro_sposta_solo_le_sue_classi(tmp_path):
    """Il maestro non tocca "sana" né le classi che non conosce, e non cambia le foto a cui non ha risposto."""
    classi = ["a", "b", ag.SANA, "c", "d"]
    torch.save({"classi": ["c", ag.SANA, "a"], "paths": ["x.jpg"], "p": torch.tensor([[0.6, 0.3, 0.1]])}, tmp_path / "m.pt")
    q, voto = ag.leggi_maestro(tmp_path / "m.pt", ["y.jpg", "x.jpg"], classi, T=1.0)
    assert voto.tolist() == [3, 0] and q[0].sum() == 0 and torch.allclose(q[1], torch.tensor([6 / 7, 1 / 7]))
    t = torch.tensor([[0.2, 0.1, 0.3, 0.2, 0.2]] * 2)
    u = ag.con_maestro(t, q, voto, 0.5)
    assert torch.equal(u[0], t[0]) and torch.equal(u[1, [1, 2, 4]], t[1, [1, 2, 4]])
    assert torch.allclose(u.sum(1), torch.ones(2)) and u[1, 3] > t[1, 3] and u[1, 0] < t[1, 0]
