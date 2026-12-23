"""Aggiunge al modello dell'app un secondo parere senza toccare il resto (giri BE, BF e BH).

Il file pubblicato resta com'è: le sue risposte su malattie e insetti entrano in un pezzo nuovo insieme a quello che
guardano gli esperti. L'ingresso di ogni esperto ha il nome usato in scripts/prova_aggiunta.py, pezzi uniti da "+":
- bioclip2, plantnet            la caratteristica finale, già calcolata nel modello;
- bioclip2:cls4, bioclip2:med6  riassunto o media dei pezzetti a una profondità di BioCLIP 2: l'app calcola già quei
                                valori, quindi l'aggiunta pesa solo i lettori;
- bioclip2@NOME (con --delta)   gli ultimi blocchi di BioCLIP 2 riaddestrati sui sintomi, come ramo in più;
- plantdino                     un encoder intero che guarda la foto.
Gli esperti a pezzetti (scripts/prova_gettoni.py --voti, encoder bioclip2) leggono anche i 256 pezzetti dell'ultimo strato
di BioCLIP 2, che l'app calcola già.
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
import lettori_pubblicati as lp  # noqa: E402
import prova_gettoni as pg  # noqa: E402
import riaddestra_encoder as rie  # noqa: E402
from plantcare import readers as rd  # noqa: E402


FATTI = {"bioclip2": lp.F_BIOCLIP2, "plantnet": lp.F_PLANTNET}  # già unitari x10 nel modello pubblicato


def gettoni(blocco):
    return f"/bioclip/transformer/resblocks.{blocco - 1}/Add_1_output_0"


def sorgente(p, strati, coda):
    """Valore del modello pubblicato da cui parte un pezzo dell'ingresso di un esperto."""
    if p in FATTI:
        return FATTI[p]
    if "@" in p:
        return gettoni(24 - len(coda.blocchi))
    if p.startswith("bioclip2:"):
        return gettoni(strati[int(p.split(":")[1][3:])])
    return "image"


def media(v):
    return torch.tensor(v).view(1, 3, 1, 1)


def unita10(f):
    return f / f.norm(dim=1, keepdim=True) * 10


class Aggiunta(nn.Module):
    """sorgenti: valori del modello pubblicato (o la foto) da cui partono i pezzi; poi le risposte pubblicate."""

    def __init__(self, esperti, sorgenti, norma, strati, coda=None, foto=None, n_cl=None):
        super().__init__()
        self.sorgenti, self.norma, self.strati, self.coda = sorgenti, norma, strati, coda
        self.foto = Intero(foto) if foto else None
        if foto:
            self.px = foto.px
            self.register_buffer("mu", media(foto.medie[0]))
            self.register_buffer("sd", media(foto.medie[1]))
        self.teste = [t for t in ("disease", "pest") if t in esperti]
        self.ingressi = {t: esperti[t]["ingresso"].split("+") for t in self.teste}
        self.heads, self.lato = nn.ModuleDict(), {t: esperti[t].get("lato") for t in self.teste}
        for t in self.teste:
            e, ms = esperti[t], nn.ModuleList()
            for st in e["models"]:
                if self.lato[t]:
                    ms.append(pg.LettoreSemplice(st, e["domande"]))
                    continue
                r = rd.Reader(st["net.0.weight"].shape[0], len(e["vecchie"]) + len(e["nuove"]), hidden=1024)
                r.load_state_dict(st)
                ms.append(r.eval())
            self.heads[t] = ms
            for n in ("voto", "vecchie", "nuove"):
                self.register_buffer(f"{n}_{t}", torch.tensor(e[n], dtype=torch.long))
        self.w = {t: [float(v) for v in esperti[t]["pesi"]] for t in self.teste}
        self.sana = {t: esperti[t].get("sana") for t in self.teste}  # l'app decide quanto è probabile "sana" (§63)
        for t in self.teste:
            if self.sana[t] is not None:
                self.register_buffer(f"via_{t}", F.one_hot(torch.tensor(self.sana[t]), n_cl[t]).float()[None])

    def pezzo(self, p, valori):
        x = valori[sorgente(p, self.strati, self.coda)]
        if p in FATTI:
            return x
        if "@" in p:
            return unita10(self.coda(x))
        if ":" in p:
            k = self.norma(x)
            return unita10(k[:, 0] if ":cls" in p else k[:, 1:].mean(1))
        x = ((x * media(ee.IMAGENET[1]) + media(ee.IMAGENET[0])) - self.mu) / self.sd
        if self.px != 224:
            x = F.interpolate(x, size=(self.px, self.px), mode="bilinear", align_corners=False)
        return unita10(self.foto(x))

    def solo_malattie(self, t, p0, pe, voto, w0, w1):
        """Come unisci(..., sana) di prova_aggiunta.py: la probabilità di "sana" resta quella dell'app."""
        via, i = getattr(self, f"via_{t}"), self.sana[t]
        malata = 1 - p0[:, i:i + 1]
        pm = p0 * (1 - via)
        lm = (pm / pm.sum(1, keepdim=True).clamp_min(1e-9)).clamp_min(1e-13).log()
        vota = (voto != i).to(p0.dtype)[None]  # il voto dell'esperto su "sana" non conta
        q = pe * vota
        q = q / q.sum(1, keepdim=True).clamp_min(1e-9)
        massa = (lm.exp().index_select(1, voto) * vota).sum(1, keepdim=True)
        le = lm.index_copy(1, voto, (q * massa).clamp_min(1e-9).log())
        r = torch.softmax(w0 * lm + w1 * le - 1e4 * via, 1)
        return r * malata + p0 * via

    def forward(self, *entrate):
        valori, app, fatti = dict(zip(self.sorgenti, entrate)), entrate[len(self.sorgenti):], {}
        out = []
        for t, p0 in zip(self.teste, app):
            for p in self.ingressi[t]:
                if p not in fatti:
                    fatti[p] = self.pezzo(p, valori)
            f = torch.cat([fatti[p] for p in self.ingressi[t]], 1)
            voto, (w0, w1) = getattr(self, f"voto_{t}"), self.w[t]
            if self.lato[t]:
                tok = pg.riquadri(self.norma(valori[gettoni(24)])[:, 1:], self.lato[t])
                pe = torch.stack([m(f, tok) for m in self.heads[t]]).mean(0)
            else:
                pe = torch.stack([torch.softmax(m(f), 1) for m in self.heads[t]]).mean(0)
            q = None
            if len(getattr(self, f"nuove_{t}")):  # classi che l'app non aveva: in coda, con la probabilità degli esperti
                q, pe = pe.index_select(1, getattr(self, f"nuove_{t}")), pe.index_select(1, getattr(self, f"vecchie_{t}"))
                pe = pe / pe.sum(1, keepdim=True).clamp_min(1e-9)
            if self.sana[t] is None:
                l0 = p0.clamp_min(1e-9).log()
                massa = p0.index_select(1, voto).sum(1, keepdim=True)
                le = l0.index_copy(1, voto, (pe * massa).clamp_min(1e-9).log())
                p = torch.softmax(w0 * l0 + w1 * le, 1)
            else:
                p = self.solo_malattie(t, p0, pe, voto, w0, w1)
            out.append(p if q is None else torch.cat([p * (1 - q.sum(1, keepdim=True)), q], 1))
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
    n_cl = {t: len(e["classi_app"][t]) - len(e["teste"][t]["nuove"]) for t in e["teste"]}
    pezzi = list(dict.fromkeys(p for t in e["teste"].values() for p in t["ingresso"].split("+")))
    interi = [p for p in pezzi if p not in FATTI and ":" not in p and "@" not in p]
    assert len(interi) <= 1, interi
    a_pezzetti = any(t.get("lato") for t in e["teste"].values())
    b2 = ee.Encoder("bioclip2", None) if a_pezzetti or any(":" in p or "@" in p for p in pezzi) else None
    coda = None
    if a.delta:
        coda = rie.Coda(b2, applica(b2, a.delta)["blocchi"])
    foto = ee.Encoder(interi[0], None) if interi else None
    strati = b2.strati if b2 else []
    sorgenti = list(dict.fromkeys([sorgente(p, strati, coda) for p in pezzi] + [gettoni(24)] * a_pezzetti))
    valori = {o for n in base.graph.node for o in n.output} | {"image"}
    assert set(sorgenti) <= valori, set(sorgenti) - valori
    mod = Aggiunta(e["teste"], sorgenti, b2.norma if b2 else None, strati, coda, foto, n_cl).eval()
    forme = {"image": (2, 3, 224, 224), lp.F_BIOCLIP2: (2, 768), lp.F_PLANTNET: (2, 768)}
    x = [torch.randn(*forme.get(s, (2, 257, 1024))) for s in sorgenti]
    app = [torch.full((2, n_cl[t]), 1 / n_cl[t]) for t in mod.teste]
    entrate = [f"entrata_{i}" for i in range(len(sorgenti))] + [f"{t}_app" for t in mod.teste]
    fp32, rid = a.nuovo.with_suffix(".fp32.onnx"), a.nuovo.with_suffix(".pezzo.onnx")
    with torch.no_grad():
        prova = [o.numpy() for o in mod(*x, *app)]
        torch.onnx.export(mod, (*x, *app), str(fp32), input_names=entrate, output_names=[f"{t}_nuova" for t in mod.teste],
                          dynamic_axes={n: {0: "batch"} for n in entrate + [f"{t}_nuova" for t in mod.teste]},
                          opset_version=17, dynamo=False)
    del mod, b2, foto, coda
    gc.collect()
    import onnxruntime as ort
    dati = dict(zip(entrate, [v.numpy() for v in (*x, *app)]))
    r = ort.InferenceSession(str(fp32)).run(None, dati)
    print("scarto fra PyTorch e ONNX a 32 bit:", max(float(np.abs(p - q).max()) for p, q in zip(prova, r)))
    riduci(fp32, rid, a.bit)
    fp32.unlink()
    pezzo = onnx.compose.add_prefix(onnx.load(str(rid)), "nuovo/")
    rid.unlink()
    # le risposte pubblicate diventano valori interni; quelle nuove prendono il loro nome
    rinomina = {f"nuovo/{t}_app": f"{t}_app" for t in e["teste"]}
    rinomina.update({f"nuovo/{t}_nuova": t for t in e["teste"]})
    rinomina.update({f"nuovo/entrata_{i}": s for i, s in enumerate(sorgenti)})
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
