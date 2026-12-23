"""Giro BE: riaddestra gli ultimi blocchi di un encoder sui sintomi (malattie, danni e insetti), sul processore.

L'encoder resta lo stesso nell'app: cambiano solo i valori degli ultimi blocchi, quindi peso e velocità non cambiano.
Con Pl@ntNet ha funzionato (docs/miglioramento.md §22); qui la ricetta è la stessa con tre differenze:
- le teste partono già addestrate sulle caratteristiche originali (prima la testa, poi i blocchi): così i primi passi
  non rovinano l'encoder;
- freno (--freno): la caratteristica nuova non deve allontanarsi troppo da quella originale. Serve alle piante sane
  (§25: DINOv2 riaddestrato dava più falsi allarmi) e alla risposta "dal nome", che usa le impronte di BioCLIP 2;
- la parte congelata gira a 16 bit, a gruppi di 4 foto (la misura più veloce su processori con AMX).

Le foto di prova non si usano mai; quelle di validazione dicono solo come va, a ogni epoca. Riprendibile: salva
OUT/ultimo.pt ogni --salva minuti. A fine corsa OUT/delta.pt contiene solo i pesi cambiati, a 16 bit:
scripts/estrai_encoder.py li applica con il nome ENCODER@DELTA.

Uso: PYTHONPATH=src python scripts/riaddestra_encoder.py bioclip2 CARTELLA_CACHE OUT [--blocchi 4] [--epoche 4]
     (CARTELLA_CACHE: quella di prova_encoder.py, con righe.csv e le caratteristiche già estratte dell'encoder)
"""
import argparse
import copy
import csv
import math
import random
import sys
import time
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from torch import nn
from torchvision import transforms as T

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_encoder as ee  # noqa: E402

TESTE = ("disease", "pest")


class Foto(torch.utils.data.Dataset):
    def __init__(self, righe, tf, classi):
        self.r, self.tf, self.classi = righe, tf, classi

    def __len__(self):
        return len(self.r)

    def __getitem__(self, i):
        r = self.r[i]
        with Image.open(ROOT / "data" / r["path"]) as im:
            x = self.tf(im.convert("RGB"))
        return x, torch.tensor([self.classi[h].get(r[h], -1) for h in TESTE])


def unita10(g):
    return F.normalize(g, dim=1) * 10


class Coda(nn.Module):
    """Ultimi blocchi, norma finale e (BioCLIP 2) proiezione: dai gettoni alla caratteristica usata dall'app."""

    def __init__(self, enc, n):
        super().__init__()
        self.blocchi, self.norma = nn.ModuleList(enc.blocchi[-n:]), enc.norma
        self.proiezione = nn.Parameter(enc.m.proj) if enc.nome == "bioclip2" else None

    def forward(self, t, **k):
        for b in self.blocchi:
            t = b(t, **k)
            t = t[0] if isinstance(t, tuple) else t
        g = self.norma(t)[:, 0]
        return g if self.proiezione is None else g @ self.proiezione.to(g.dtype)


class Testa(nn.Module):
    """Parte congelata dell'encoder: dalla foto ai gettoni che entrano negli ultimi blocchi."""

    def __init__(self, enc, n):
        super().__init__()
        self.enc, self.k = enc, len(enc.blocchi) - n

    @torch.no_grad()
    def forward(self, x):
        e, m = self.enc, self.enc.m
        x = x.to(torch.bfloat16)
        if e.nome == "bioclip2":
            t, altro = m._embeds(x), {}
        elif e.nome == "plantdino":
            t, altro = m.embeddings(x), {"position_embeddings": m.rotary_emb(x)}
        else:  # timm
            t, altro = m.norm_pre(m._pos_embed(m.patch_embed(x))), {}
        for b in e.blocchi[:self.k]:
            t = b(t, **altro)
            t = t[0] if isinstance(t, tuple) else t
        return t, altro


def teste_iniziali(X, Y, classi, epoche=60):
    """Regressione logistica sulle caratteristiche originali: le teste partono da qui."""
    out = nn.ModuleDict()
    for j, h in enumerate(TESTE):
        i = (Y[:, j] >= 0).nonzero()[:, 0]
        lin = nn.Linear(X.shape[1], len(classi[h]))
        opt = torch.optim.AdamW(lin.parameters(), lr=3e-3, weight_decay=1e-3)
        for _ in range(epoche):
            for b in i[torch.randperm(len(i))].split(1024):
                opt.zero_grad()
                F.cross_entropy(lin(X[b]), Y[b, j], label_smoothing=0.1).backward()
                opt.step()
        out[h] = lin
    return out


@torch.no_grad()
def misura(testa, coda, teste, dl, sana):
    coda.eval()
    pr, ve = [], []
    for x, y in dl:
        t, altro = testa(x)
        with torch.autocast("cpu", dtype=torch.bfloat16):
            f = coda(t, **altro)
        f = unita10(f.float())
        pr.append(torch.stack([teste[h](f).argmax(1) for h in TESTE], 1))
        ve.append(y)
    coda.train()
    pr, ve = torch.cat(pr), torch.cat(ve)
    r = {}
    for j, h in enumerate(TESTE):
        m = ve[:, j] >= 0
        r[h] = round(100 * (pr[m, j] == ve[m, j]).float().mean().item(), 2)
    s = ve[:, 0] == sana
    m = (ve[:, 0] >= 0) & ~s
    r["malate"] = round(100 * (pr[m, 0] == ve[m, 0]).float().mean().item(), 2)
    r["sane_dette_malate"] = round(100 * (pr[s, 0] != sana).float().mean().item(), 2)
    r["malate_dette_sane"] = round(100 * (pr[m, 0] == sana).float().mean().item(), 2)
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("encoder")
    ap.add_argument("cartella")
    ap.add_argument("out")
    ap.add_argument("--blocchi", type=int, default=4)
    ap.add_argument("--epoche", type=int, default=4)
    ap.add_argument("--batch", type=int, default=32)
    ap.add_argument("--lr", type=float, default=2e-5)
    ap.add_argument("--freno", type=float, default=2.0, help="peso di 1 - coseno con la caratteristica originale")
    ap.add_argument("--micro", type=int, default=4, help="foto calcolate insieme; il passo resta di --batch foto")
    ap.add_argument("--sane", type=float, default=4.0, help="quante volte più spesso si vedono le piante sane (falsi allarmi, §25)")
    ap.add_argument("--per-epoca", type=int, default=12000, help="foto per epoca (0 = tutte quelle di addestramento)")
    ap.add_argument("--val", type=int, default=1500, help="foto di validazione misurate a ogni epoca")
    ap.add_argument("--thread", type=int, default=4)
    ap.add_argument("--salva", type=float, default=10, help="minuti fra un salvataggio e l'altro")
    ap.add_argument("--max-passi", type=int, default=0, help="solo per provare la velocità")
    ap.add_argument("--campo", default="", help="file con i percorsi ammessi all'addestramento (vuoto = tutti)")
    a = ap.parse_args()
    torch.set_num_threads(a.thread)
    torch.manual_seed(0)
    C, O = Path(a.cartella), Path(a.out)
    O.mkdir(parents=True, exist_ok=True)

    righe = [r for r in csv.DictReader(open(C / "righe.csv", encoding="utf-8")) if any(r[h] for h in TESTE)]
    fatte = {p for f in (C / a.encoder).glob("blocco_*.txt") for p in f.read_text(encoding="utf-8").splitlines()}
    if a.campo:
        ammesse = set(Path(a.campo).read_text(encoding="utf-8").splitlines())
        righe = [r for r in righe if r["split"] != "train" or r["path"] in ammesse]
    tr = [r for r in righe if r["split"] == "train"]
    freq = {h: Counter(r[h] for r in tr if r[h]) for h in TESTE}
    classi = {h: {c: i for i, c in enumerate(sorted(c for c in freq[h] if freq[h][c] >= 5))} for h in TESTE}
    va = [r for r in righe if r["split"] == "val" and any(r[h] in classi[h] for h in TESTE)]
    con_cache = [r for r in tr if r["path"] in fatte]  # le teste partono dalle caratteristiche già calcolate
    va = random.Random(0).sample(va, min(a.val, len(va)))
    sana = classi["disease"].get("healthy", -2)
    print(f"{len(tr)} foto di addestramento ({len(con_cache)} con le caratteristiche originali), {len(va)} di validazione; " + ", ".join(f"{h} {len(classi[h])} classi" for h in TESTE), flush=True)

    enc = ee.Encoder(a.encoder, None)
    for p in enc.parameters():
        p.requires_grad = False
    originale = copy.deepcopy(Coda(enc, a.blocchi)).eval().to(torch.bfloat16)
    coda = Coda(enc, a.blocchi)
    for p in originale.parameters():
        p.requires_grad = False
    for p in coda.parameters():
        p.requires_grad = True
    allenati = {id(p) for p in coda.parameters()}
    for p in enc.m.parameters():  # il resto dell'encoder non cambia: a 16 bit è più veloce
        if id(p) not in allenati:
            p.data = p.data.to(torch.bfloat16)
    testa = Testa(enc, a.blocchi).eval()

    X = torch.from_numpy(ee.leggi(C / a.encoder, [r["path"] for r in con_cache], "g"))
    Y = torch.tensor([[classi[h].get(r[h], -1) for h in TESTE] for r in con_cache])
    teste = teste_iniziali(unita10(X), Y, classi)

    mu, sd = enc.medie
    tf_tr = T.Compose([T.RandomResizedCrop(enc.px, scale=(0.35, 1.0), interpolation=T.InterpolationMode.BICUBIC, antialias=True),
                       T.RandomHorizontalFlip(), T.RandomVerticalFlip(0.2), T.ColorJitter(0.25, 0.25, 0.2, 0.03), T.ToTensor(), T.Normalize(mu, sd)])
    dl_va = torch.utils.data.DataLoader(Foto(va, ee.Foto([], enc.px, enc.medie).tf, classi), a.micro, num_workers=2, prefetch_factor=8)

    def peso(r):
        h = next((h for h in TESTE if r[h] in classi[h]), None)
        return (a.sane if r[h] == "healthy" else 1) / math.sqrt(freq[h][r[h]]) if h else 0.0
    w = torch.tensor([peso(r) for r in tr])
    n_ep = a.per_epoca or len(tr)
    passi_ep = n_ep // a.batch
    opt = torch.optim.AdamW([{"params": coda.parameters(), "lr": a.lr}, {"params": teste.parameters(), "lr": 5e-4}], weight_decay=0.05)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=[a.lr, 5e-4], total_steps=a.epoche * passi_ep, pct_start=0.1)
    passo0 = 0
    if (O / "ultimo.pt").exists():
        s = torch.load(O / "ultimo.pt", map_location="cpu", weights_only=True)
        coda.load_state_dict(s["coda"])
        teste.load_state_dict(s["teste"])
        opt.load_state_dict(s["opt"])
        sched.load_state_dict(s["sched"])
        passo0 = s["passo"]
        print("riprendo dal passo", passo0, flush=True)
    else:
        print("prima di cominciare:", misura(testa, coda, teste, dl_va, sana), flush=True)

    def salva(passo):
        torch.save({"coda": coda.state_dict(), "teste": teste.state_dict(), "opt": opt.state_dict(),
                    "sched": sched.state_dict(), "passo": passo}, O / "ultimo.tmp")
        (O / "ultimo.tmp").replace(O / "ultimo.pt")

    coda.train()
    t0 = t_salva = time.time()
    passo, media = passo0, {}
    for ep in range(passo0 // passi_ep, a.epoche):
        g = torch.Generator().manual_seed(1000 + ep)
        idx = torch.multinomial(w, n_ep, replacement=True, generator=g)[(passo - ep * passi_ep) * a.batch:passi_ep * a.batch].tolist()
        dl = torch.utils.data.DataLoader(Foto([tr[i] for i in idx], tf_tr, classi), a.batch, num_workers=2, drop_last=True)
        for x, y in dl:
            opt.zero_grad()
            somma = {"ce": 0.0, "lontano": 0.0}
            for xi, yi in zip(x.split(a.micro), y.split(a.micro)):
                t, altro = testa(xi)
                with torch.no_grad():
                    f0 = originale(t, **altro).float()
                with torch.autocast("cpu", dtype=torch.bfloat16):
                    f = coda(t, **altro)
                f = f.float()
                z = unita10(f)
                ce = sum(F.cross_entropy(teste[h](z), yi[:, j], ignore_index=-1, label_smoothing=0.1, reduction="sum")
                         for j, h in enumerate(TESTE) if (yi[:, j] >= 0).any()) / len(x)
                lontano = (1 - F.cosine_similarity(f, f0)).sum() / len(x)
                (ce + a.freno * lontano).backward()
                somma["ce"] += float(ce)
                somma["lontano"] += float(lontano)
            nn.utils.clip_grad_norm_(coda.parameters(), 1.0)
            opt.step()
            sched.step()
            passo += 1
            for k, v in somma.items():
                media[k] = 0.98 * media.get(k, v) + 0.02 * v
            if passo % 50 == 0 or passo - passo0 == 5:
                print(f"  ep {ep} passo {passo}/{a.epoche * passi_ep} perdita {media['ce']:.3f} distanza {media['lontano']:.3f} "
                      f"{(time.time() - t0) / (passo - passo0) / a.batch:.3f} s/foto", flush=True)
            if a.max_passi and passo - passo0 >= a.max_passi:
                return
            if (time.time() - t_salva) / 60 > a.salva:
                salva(passo)
                t_salva = time.time()
        print(f"== epoca {ep}: val {misura(testa, coda, teste, dl_va, sana)} ({(time.time() - t0) / 60:.0f} min)", flush=True)
        salva(passo)
    nomi = {id(p): n for n, p in enc.named_parameters()}
    delta = {nomi[id(p)]: p.detach().half() for p in coda.parameters() if id(p) in nomi}
    if coda.proiezione is not None:
        delta["m.proj"] = coda.proiezione.detach().half()
    torch.save({"encoder": a.encoder, "pesi": delta, "teste": {h: teste[h].state_dict() for h in TESTE},
                "classi": {h: list(classi[h]) for h in TESTE}, "blocchi": a.blocchi, "freno": a.freno}, O / "delta.pt")
    print("FINE", len(delta), "tensori,", round(sum(v.numel() for v in delta.values()) * 2 / 1e6), "MB", flush=True)


if __name__ == "__main__":
    main()
