"""Secondo parere sulle malattie in un file a parte (docs/miglioramento.md §63).

Un encoder intero (Pl@ntDINO) e i lettori che guardano la foto a pezzetti (scripts/prova_gettoni.py --voti). L'app lo
scarica solo se serve e lo usa solo sulle foto in cui è incerta (app/secondo.js); il modello principale non cambia.

  esporta ESPERTI.pt CARTELLA [--px 256] [--bit 4]   scrive CARTELLA/secondo.onnx
          ingresso "image"    foto normalizzata come per il modello principale, di lato px
          ingresso "bioclip2" l'impronta che il modello principale dà già in uscita (solo se i lettori la usano)
          uscita   "malattie" probabilità sulle classi dei lettori (media dei lettori)
  rispondi CARTELLA/secondo.onnx elenco.txt RISPOSTE.pt [--specchio]   le risposte del file ridotto, per controllarlo
  dati    ESPERTI.pt CARTELLA --pesi P1 P2 [--soglia 0.5]   divide il modello in parti (parti.json) e scrive
          secondo.json per l'app: posto di ogni classe nella lista dell'app, pesi, soglia

I pesi di Pl@ntDINO non stanno in git: gli autori chiedono di non ridistribuirli finché non danno il via.

Uso: PYTHONPATH=src python scripts/secondo_parere.py COMANDO …
"""
import argparse
import gc
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_encoder as ee  # noqa: E402
import prova_gettoni as pg  # noqa: E402
import unisci_modello as um  # noqa: E402

class Lettore(nn.Module):
    """LettoreGettoni con lo stesso conto scritto a moltiplicazioni semplici, che ogni ONNX Runtime sa fare."""

    def __init__(self, st, dim_tok, domande):
        super().__init__()
        classi = st["testa.net.4.weight"].shape[0]
        dim_base = st["testa.net.0.weight"].shape[0] - st["norma.weight"].shape[0]
        self.l = pg.LettoreGettoni(dim_base, dim_tok, classi, domande)
        self.l.load_state_dict(st)
        self.l.eval()

    def forward(self, x, tok):
        r = self.l
        a = torch.matmul(r.k(tok), r.q.t()).transpose(1, 2) / r.k.out_features ** 0.5
        z = torch.matmul(torch.softmax(a, -1), r.v(tok)).flatten(1)
        return torch.softmax(r.testa(torch.cat([x, r.norma(z)], 1)), 1)


class Parere(nn.Module):
    def __init__(self, enc, e):
        super().__init__()
        self.m, self.px, self.prima = enc.m, enc.px, enc.prima
        self.pezzi = e["base"].split("+")
        assert set(self.pezzi) <= {enc.nome, "bioclip2"}, self.pezzi
        self.lato = e["lato"]
        self.register_buffer("mu", um.media(enc.medie[0]))
        self.register_buffer("sd", um.media(enc.medie[1]))
        self.heads = nn.ModuleList([Lettore(st, 1024, e["domande"]) for st in e["models"]])
        self.passo = enc.m.config.patch_size

    def forward(self, image, bioclip2=None):
        x = ((image * um.media(ee.IMAGENET[1]) + um.media(ee.IMAGENET[0])) - self.mu) / self.sd
        u = self.m(pixel_values=x)
        n = self.px // self.passo
        t = u.last_hidden_state[:, self.prima:].transpose(1, 2).reshape(-1, 1024, n, n)
        t = F.avg_pool2d(t, 16 // self.lato).flatten(2).transpose(1, 2)  # come le cache: 16x16 pezzetti a gruppi
        t = t / (t.norm(dim=-1, keepdim=True) + 1e-6)
        pronti = {"bioclip2": bioclip2, None: None}
        base = torch.cat([um.unita10(u.pooler_output if p != "bioclip2" else pronti[p]) for p in self.pezzi], 1)
        return torch.stack([h(base, t) for h in self.heads]).mean(0)


def esporta(a):
    e = torch.load(a.esperti, map_location="cpu", weights_only=False)
    a.cartella.mkdir(parents=True, exist_ok=True)
    enc = ee.Encoder(e["encoder"], a.px)
    m = Parere(enc, e).eval()
    del enc
    x = [torch.randn(2, 3, a.px, a.px)] + ([torch.randn(2, 768)] if "bioclip2" in m.pezzi else [])
    nomi = ["image", "bioclip2"][:len(x)]
    fp32, dest = a.cartella / "secondo.fp32.onnx", a.cartella / "secondo.onnx"
    t0 = time.time()
    with torch.no_grad():
        prova = m(*x).numpy()
        torch.onnx.export(m, tuple(x), str(fp32), input_names=nomi, output_names=["malattie"], opset_version=17, dynamo=False,
                          dynamic_axes={n: {0: "batch"} for n in [*nomi, "malattie"]})
    del m
    gc.collect()
    import onnxruntime as ort
    s = ort.InferenceSession(str(fp32))
    r = s.run(None, dict(zip(nomi, [v.numpy() for v in x])))[0]
    print("scarto fra PyTorch e ONNX a 32 bit:", float(np.abs(prova - r).max()), f"{time.time() - t0:.0f} s", flush=True)
    del s
    gc.collect()
    um.riduci(fp32, dest, a.bit)
    if not a.tieni:
        fp32.unlink()
    print(dest, round(dest.stat().st_size / 1e6, 1), "MB", f"{time.time() - t0:.0f} s", flush=True)


def rispondi(a):
    """La foto si prepara come nell'addestramento: lato corto alla misura del modello, quadrato al centro."""
    import onnxruntime as ort
    o = ort.SessionOptions()
    o.intra_op_num_threads = a.thread
    s = ort.InferenceSession(str(a.modello), o)
    px = a.px
    paths = a.elenco.read_text(encoding="utf-8").splitlines()
    impronta = None
    if len(s.get_inputs()) > 1:
        impronta = ee.leggi(a.impronte, paths, "g")
    out, t0 = [], time.time()
    for i, x in enumerate(ee.Foto(paths, px, ee.IMAGENET)):
        x = x[None].numpy()
        x = np.concatenate([x, x[..., ::-1]]) if a.specchio else x
        d = {"image": x}
        if impronta is not None:
            d["bioclip2"] = np.repeat(impronta[i:i + 1], len(x), 0)
        out.append(s.run(None, d)[0].mean(0))
        if i % 50 == 49:
            print(f"  {i + 1}/{len(paths)} {(time.time() - t0) / (i + 1):.2f} s/foto", flush=True)
    torch.save({"paths": paths, "p": torch.from_numpy(np.stack(out)), "px": px, "specchio": a.specchio}, a.risposte)


def dati(a):
    from plantcare.modello_web import dividi
    e = torch.load(a.esperti, map_location="cpu", weights_only=False)
    import prova_aggiunta as pa
    S = pa.sinonimi("disease")
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))["disease"]["classes"]
    posto = {}
    for i, c in enumerate(R):
        posto.setdefault(S.get(c["label"], c["label"]), i)
    f = a.cartella / "secondo.onnx"
    d = {"attivo": True, "modello": "Pl@ntDINO", "px": a.px, "mb": round(f.stat().st_size / 1e6), "soglia": a.soglia,
         "pesi": [round(v, 4) for v in a.pesi], "sana": posto["healthy"], "voto": [posto[c] for c in e["classi"]],
         "impronta": "bioclip2" in e["base"].split("+"), "specchio": a.specchio}
    json.dump(d, open(a.cartella / "secondo.json", "w"), separators=(",", ":"))
    dividi(f.read_bytes(), a.cartella / "parti", "secondo.onnx")
    print({k: v for k, v in d.items() if k != "voto"}, "classi", len(d["voto"]))


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="comando", required=True)
    p = sp.add_parser("esporta")
    p.add_argument("esperti", type=Path)
    p.add_argument("cartella", type=Path)
    p.add_argument("--px", type=int, default=256)
    p.add_argument("--bit", type=int, default=4, choices=[4, 8])
    p.add_argument("--tieni", action="store_true", help="non cancella il file a 32 bit")
    p = sp.add_parser("rispondi")
    p.add_argument("modello", type=Path)
    p.add_argument("elenco", type=Path)
    p.add_argument("risposte", type=Path)
    p.add_argument("--px", type=int, default=256)
    p.add_argument("--specchio", action="store_true")
    p.add_argument("--thread", type=int, default=4)
    p.add_argument("--impronte", type=Path, default=Path("/home/user/feat/bioclip2"))
    p = sp.add_parser("dati")
    p.add_argument("esperti", type=Path)
    p.add_argument("cartella", type=Path)
    p.add_argument("--px", type=int, default=256)
    p.add_argument("--pesi", type=float, nargs=2, required=True)
    p.add_argument("--soglia", type=float, default=0.5)
    p.add_argument("--specchio", action="store_true")
    a = ap.parse_args()
    {"esporta": esporta, "rispondi": rispondi, "dati": dati}[a.comando](a)


if __name__ == "__main__":
    main()
