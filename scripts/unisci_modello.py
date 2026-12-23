"""Aggiunge al modello dell'app un secondo parere senza toccare il resto (giri BE e BF).

Il file pubblicato resta com'è: le sue risposte su malattie e insetti entrano in un pezzo nuovo insieme agli occhi nuovi,
che possono essere
- un encoder intero che guarda la foto (Pl@ntDINO), oppure
- un ramo: gli ultimi blocchi di BioCLIP 2 riaddestrati sui sintomi, che partono dai gettoni già calcolati nel modello.
Il pezzo nuovo contiene anche gli esperti e il pool (scripts/prova_aggiunta.py --salva), e dà le risposte finali con gli
stessi nomi di prima: per l'app non cambia nulla.

I pesi si riducono a 8 bit per canale (come il resto del modello) o a 4 bit a blocchi (--bit 4), lettori esclusi.

Uso: PYTHONPATH=src python scripts/unisci_modello.py PUBBLICATO.onnx ESPERTI.pt NUOVO.onnx [--delta delta.pt] [--bit 8]
"""
import argparse
import gc
import sys
from pathlib import Path

import numpy as np
import onnx
import torch
import torch.nn.functional as F
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_encoder as ee  # noqa: E402
import riaddestra_encoder as rie  # noqa: E402
from plantcare import readers as rd  # noqa: E402


def media(v):
    return torch.tensor(v).view(1, 3, 1, 1)


class Aggiunta(nn.Module):
    def __init__(self, occhi, esperti, da_foto, medie=None, px=0):
        super().__init__()
        self.occhi, self.da_foto, self.px = occhi, da_foto, px
        if da_foto:
            self.register_buffer("mu", media(medie[0]))
            self.register_buffer("sd", media(medie[1]))
        self.teste = [t for t in ("disease", "pest") if t in esperti]
        self.heads = nn.ModuleDict()
        for t in self.teste:
            e, ms = esperti[t], nn.ModuleList()
            for st in e["models"]:
                r = rd.Reader(st["net.0.weight"].shape[0], len(e["voto"]), hidden=1024)
                r.load_state_dict(st)
                ms.append(r.eval())
            self.heads[t] = ms
            self.register_buffer(f"voto_{t}", torch.tensor(e["voto"], dtype=torch.long))
        self.w = {t: [float(v) for v in esperti[t]["pesi"]] for t in self.teste}

    def forward(self, x, *app):
        if self.da_foto:
            x = ((x * media(ee.IMAGENET[1]) + media(ee.IMAGENET[0])) - self.mu) / self.sd
            if self.px and self.px != 224:
                x = F.interpolate(x, size=(self.px, self.px), mode="bilinear", align_corners=False)
        f = self.occhi(x)
        f = f / f.norm(dim=1, keepdim=True) * 10
        out = []
        for t, p0 in zip(self.teste, app):
            voto, (w0, w1) = getattr(self, f"voto_{t}"), self.w[t]
            pe = torch.stack([torch.softmax(m(f), 1) for m in self.heads[t]]).mean(0)
            l0 = p0.clamp_min(1e-9).log()
            massa = p0.index_select(1, voto).sum(1, keepdim=True)
            le = l0.index_copy(1, voto, (pe * massa).clamp_min(1e-9).log())
            out.append(torch.softmax(w0 * l0 + w1 * le, 1))
        return tuple(out)


class Intero(nn.Module):
    def __init__(self, enc):
        super().__init__()
        self.m, self.finale = enc.m, enc.finale

    def forward(self, x):
        return self.finale(x)


def applica(enc, delta):
    d = torch.load(delta, map_location="cpu", weights_only=True)
    assert d["encoder"] == enc.nome, d["encoder"]
    par = dict(enc.named_parameters())
    for k, v in d["pesi"].items():
        assert par[k].shape == v.shape, k
        par[k].data.copy_(v.float())
    return d


def riduci(fp32, dest, bit):
    g = onnx.load(str(fp32), load_external_data=False).graph
    lettori = [n.name for n in g.node if n.op_type in ("MatMul", "Gemm") and any("heads" in i for i in [n.name, *n.input])]
    del g
    gc.collect()
    if bit == 8:
        from onnxruntime.quantization import QuantType, quantize_dynamic
        quantize_dynamic(str(fp32), str(dest), weight_type=QuantType.QInt8, per_channel=True, nodes_to_exclude=lettori,
                         op_types_to_quantize=["MatMul", "Gemm"])
    else:
        from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer
        q = MatMulNBitsQuantizer(onnx.load(str(fp32)), bits=bit, block_size=32, is_symmetric=True, accuracy_level=4,
                                 nodes_to_exclude=lettori)
        q.process()
        onnx.save(q.model.model if hasattr(q.model, "model") else q.model, str(dest))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pubblicato", type=Path)
    ap.add_argument("esperti", type=Path)
    ap.add_argument("nuovo", type=Path)
    ap.add_argument("--delta", type=Path, help="blocchi riaddestrati (riaddestra_encoder.py): si aggiungono come ramo")
    ap.add_argument("--bit", type=int, default=8, choices=[4, 8])
    a = ap.parse_args()
    e = torch.load(a.esperti, map_location="cpu", weights_only=True)
    base = onnx.load(str(a.pubblicato))
    R = {o.name: o for o in base.graph.output}
    n_cl = {t: len(e["classi_app"][t]) for t in e["teste"]}
    enc = ee.Encoder(e["encoder"], None)
    if a.delta:
        d = applica(enc, a.delta)
        occhi = rie.Coda(enc, d["blocchi"])
        k = len(enc.blocchi) - d["blocchi"] - 1
        gettoni = [o for n in base.graph.node for o in n.output if f"resblocks.{k}/" in o and o.endswith("Add_1_output_0")]
        assert len(gettoni) == 1, gettoni
        ingresso, x = gettoni[0], torch.randn(2, 257, 1024)
        mod = Aggiunta(occhi, e["teste"], da_foto=False).eval()
    else:
        ingresso, x = "image", torch.randn(2, 3, 224, 224)
        mod = Aggiunta(Intero(enc), e["teste"], da_foto=True, medie=enc.medie, px=enc.px).eval()
    app = [torch.full((2, n_cl[t]), 1 / n_cl[t]) for t in mod.teste]
    entrate = ["occhi_nuovi"] + [f"{t}_app" for t in mod.teste]
    fp32, rid = a.nuovo.with_suffix(".fp32.onnx"), a.nuovo.with_suffix(".pezzo.onnx")
    with torch.no_grad():
        prova = [o.numpy() for o in mod(x, *app)]
        torch.onnx.export(mod, (x, *app), str(fp32), input_names=entrate, output_names=[f"{t}_nuova" for t in mod.teste],
                          dynamic_axes={n: {0: "batch"} for n in entrate + [f"{t}_nuova" for t in mod.teste]},
                          opset_version=17, dynamo=False)
    del mod, enc
    gc.collect()
    import onnxruntime as ort
    dati = dict(zip(entrate, [x.numpy()] + [v.numpy() for v in app]))
    r = ort.InferenceSession(str(fp32)).run(None, dati)
    print("scarto fra PyTorch e ONNX a 32 bit:", max(float(np.abs(p - q).max()) for p, q in zip(prova, r)))
    riduci(fp32, rid, a.bit)
    fp32.unlink()
    pezzo = onnx.compose.add_prefix(onnx.load(str(rid)), "nuovo/")
    rid.unlink()
    # le risposte pubblicate diventano valori interni; quelle nuove prendono il loro nome
    rinomina = {f"nuovo/{t}_app": f"{t}_app" for t in e["teste"]}
    rinomina.update({f"nuovo/{t}_nuova": t for t in e["teste"]})
    rinomina["nuovo/occhi_nuovi"] = ingresso
    for n in base.graph.node:
        for lista in (n.input, n.output):
            for i, v in enumerate(lista):
                if v in e["teste"]:
                    lista[i] = f"{v}_app"
    for n in pezzo.graph.node:
        for lista in (n.input, n.output):
            for i, v in enumerate(lista):
                lista[i] = rinomina.get(v, v)
    base.graph.node.extend(pezzo.graph.node)
    base.graph.initializer.extend(pezzo.graph.initializer)
    noti = {(o.domain, o.version) for o in base.opset_import}
    for o in pezzo.opset_import:
        if o.domain not in {d for d, _ in noti}:
            base.opset_import.append(o)
        else:
            assert (o.domain, o.version) in noti, (o.domain, o.version, noti)
    assert set(R) == {o.name for o in base.graph.output}
    onnx.save(base, str(a.nuovo))
    print("modello unito:", round(a.nuovo.stat().st_size / 1e6, 1), "MB, era", round(a.pubblicato.stat().st_size / 1e6, 1))


if __name__ == "__main__":
    main()
