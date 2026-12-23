"""Riduce un encoder a 4 bit perdendo il meno possibile (docs/miglioramento.md §63).

La riduzione normale arrotonda ogni peso per conto suo. Qui si guarda come lavora ogni strato su foto vere (metodo GPTQ):
i pesi si arrotondano una colonna alla volta e l'errore appena fatto si corregge spostando quelli ancora da arrotondare,
così l'uscita dello strato resta vicina a quella di partenza. Il file non cambia né di peso né di velocità: cambiano solo
i valori scritti nei pesi già a 4 bit (blocchi di 32, simmetrici, un passo per blocco).

  calcola ENCODER elenco.txt PESI.pt [--foto 96] [--px 256]   arrotonda tutti gli strati dell'encoder
  scrivi  PESI.pt RIDOTTO.onnx NUOVO.onnx [--prefisso /m/model/layer]   mette i valori nel file già ridotto a 4 bit

Uso: PYTHONPATH=src python scripts/quattro_bit.py COMANDO …
"""
import argparse
import random
import sys
import time
from pathlib import Path

import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

BLOCCO = 32


def passo(w, conta):
    """Il passo di un blocco di pesi (uno per riga): fra il più largo, che copre anche il valore più grande, e altri più
    stretti si tiene quello con l'errore minore. conta: quanto pesa ogni colonna."""
    grande = w.gather(1, w.abs().argmax(1, keepdim=True))
    base = torch.where(grande == 0, torch.ones_like(grande), grande / -8)
    meglio, scelto = torch.full_like(base, float("inf")), base.clone()
    for f in torch.linspace(1.0, 0.55, 19).tolist():
        for segno in (1, -1):
            s = base * f * segno
            e = ((w - (w / s).round().clamp(-8, 7) * s) ** 2 * conta).sum(1, keepdim=True)
            v = e < meglio
            meglio, scelto = torch.where(v, e, meglio), torch.where(v, s, scelto)
    return scelto


def arrotonda(peso, H, smorza=0.01):
    """peso: uscite x ingressi; H: ingressi x ingressi, somma dei prodotti degli ingressi sulle foto.
    Restituisce i valori interi (-8..7) e il passo di ogni blocco."""
    W, H, n = peso.clone().float(), H.double().clone(), peso.shape[1]
    d = H.diagonal()
    fermi = d <= 0
    d[fermi] = 1.0
    W[:, fermi] = 0
    conta = (d / d.mean()).float()
    d += smorza * d.mean()
    U = torch.linalg.cholesky(torch.cholesky_inverse(torch.linalg.cholesky(H)), upper=True).float()
    Q, S = torch.zeros(W.shape, dtype=torch.int8), torch.zeros(W.shape[0], -(-n // BLOCCO))
    for b in range(0, n, BLOCCO):
        e = min(b + BLOCCO, n)
        w, u = W[:, b:e].clone(), U[b:e, b:e]
        s = passo(w, conta[b:e])
        S[:, b // BLOCCO] = s[:, 0]
        errori = torch.zeros_like(w)
        for i in range(e - b):
            q = (w[:, i] / s[:, 0]).round().clamp(-8, 7)
            Q[:, b + i] = q.to(torch.int8)
            errori[:, i] = (w[:, i] - q * s[:, 0]) / u[i, i]
            w[:, i:] -= errori[:, i:i + 1] * u[i, i:][None]
        if e < n:
            W[:, e:] -= errori @ U[b:e, e:]
    return Q, S


def ricomponi(Q, S):
    return Q.float() * S.repeat_interleave(BLOCCO, 1)[:, :Q.shape[1]]


def calcola(a):
    import estrai_encoder as ee
    torch.set_num_threads(a.thread)
    paths = [p for p in a.elenco.read_text(encoding="utf-8").splitlines() if p]
    paths = random.Random(0).sample(paths, min(a.foto, len(paths)))
    enc = ee.Encoder(a.encoder, a.px)
    stato = {"x": [], "altro": None}

    class Ferma(Exception):
        pass

    def presa(_m, args, kwargs):
        stato["x"].append(args[0] if args else kwargs["hidden_states"])
        stato["altro"] = {k: v for k, v in kwargs.items() if k != "hidden_states"}
        raise Ferma

    g = enc.blocchi[0].register_forward_pre_hook(presa, with_kwargs=True)
    with torch.no_grad():
        for x in torch.utils.data.DataLoader(ee.Foto(paths, enc.px, enc.medie), batch_size=4, num_workers=2):
            try:
                enc.finale(x)
            except Ferma:
                pass
    g.remove()
    X, altro, pesi, t0 = stato["x"], stato["altro"], {}, time.time()

    def giro(b):
        with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16):
            return [(lambda o: (o[0] if isinstance(o, tuple) else o).float())(b(x, **altro)) for x in X]

    for k, b in enumerate(enc.blocchi):
        strati = {n: m for n, m in b.named_modules() if isinstance(m, torch.nn.Linear)}
        # q, k e v guardano lo stesso ingresso: una somma sola per i tre
        visti, H, ganci = {}, {}, []

        def raccogli(nome):
            def f(_m, args):
                x = args[0]
                if visti.get("x") is x and visti["nome"] != nome:
                    H[nome] = H[visti["nome"]]
                    return
                visti.update(x=x, nome=nome)
                with torch.autocast("cpu", enabled=False):  # a 16 bit la somma non basterebbe per invertirla
                    v = x.reshape(-1, x.shape[-1]).float()
                    H[nome] = H[nome].add_(v.t() @ v) if nome in H else v.t() @ v
            return f
        ganci = [m.register_forward_pre_hook(raccogli(n)) for n, m in strati.items()]
        giro(b)
        for g in ganci:
            g.remove()
        for n, m in strati.items():
            Q, S = arrotonda(m.weight.data, H[n], a.smorza)
            pesi[f"{k}/{n.replace('.', '/')}"] = (Q, S)
            m.weight.data.copy_(ricomponi(Q, S))
        X = giro(b)  # il blocco dopo si tara su quello che riceverà davvero
        print(f"  blocco {k + 1}/{len(enc.blocchi)} {time.time() - t0:.0f} s", flush=True)
    torch.save({"encoder": a.encoder, "pesi": pesi, "foto": len(paths)}, a.pesi)


def impacca(Q):
    """Due valori per byte, il primo nella metà bassa (MatMulNBits di ONNX Runtime): uscite x blocchi x 16 byte."""
    v = Q.numpy().astype(np.int16) + 8
    resto = -v.shape[1] % BLOCCO
    v = np.pad(v, ((0, 0), (0, resto)), constant_values=8).astype(np.uint8).reshape(v.shape[0], -1, BLOCCO)
    return v[..., ::2] | v[..., 1::2] << 4


def scrivi(a):
    import onnx
    d, m = torch.load(a.pesi, map_location="cpu", weights_only=True), onnx.load(str(a.ridotto))
    dove = {n.name: n for n in m.graph.node if n.op_type == "MatMulNBits"}
    ini = {t.name: t for t in m.graph.initializer}
    usati = {}
    for n in dove.values():
        for i in n.input[1:]:
            usati[i] = usati.get(i, 0) + 1
    for nome, (Q, S) in d["pesi"].items():
        n = dove[f"{a.prefisso}.{nome}/MatMul_Q4"]
        assert len(n.input) == 3 and max(usati[i] for i in n.input[1:]) == 1, n.name  # simmetrico, pesi non condivisi
        B = impacca(Q)
        t, s = ini[n.input[1]], ini[n.input[2]]
        assert list(t.dims) == list(B.shape) and int(np.prod(s.dims)) == S.numel(), n.name
        t.CopyFrom(onnx.numpy_helper.from_array(B, t.name))
        s.CopyFrom(onnx.numpy_helper.from_array(S.numpy().astype(np.float32).reshape(tuple(s.dims)), s.name))
    onnx.save(m, str(a.nuovo))
    print("strati riscritti:", len(d["pesi"]), "di", len(dove), "|", round(a.nuovo.stat().st_size / 1e6, 1), "MB")


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="comando", required=True)
    p = sp.add_parser("calcola")
    p.add_argument("encoder")
    p.add_argument("elenco", type=Path)
    p.add_argument("pesi", type=Path)
    p.add_argument("--foto", type=int, default=96)
    p.add_argument("--px", type=int, default=None)
    p.add_argument("--smorza", type=float, default=0.01)
    p.add_argument("--thread", type=int, default=4)
    p = sp.add_parser("scrivi")
    p.add_argument("pesi", type=Path)
    p.add_argument("ridotto", type=Path)
    p.add_argument("nuovo", type=Path)
    p.add_argument("--prefisso", default="/m/model/layer")
    a = ap.parse_args()
    {"calcola": calcola, "scrivi": scrivi}[a.comando](a)


if __name__ == "__main__":
    main()
