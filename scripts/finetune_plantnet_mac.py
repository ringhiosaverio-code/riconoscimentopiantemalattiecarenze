"""Riaddestra l'estrattore Pl@ntNet (ViT-B/14, PlantCLEF 2024) sui sintomi: malattie, danni e insetti.

Pensato per il Mac dell'utente (MPS o CPU), sulle foto di campo riscaricate con scripts/scarica_kit.py.
Si addestrano gli ultimi blocchi del ViT con tre teste sulle foto di train; le foto di val
scelgono l'epoca migliore; le foto di prova non si usano. Il risultato è un nuovo estrattore: nel cloud se ne
calcolano le caratteristiche (scripts/estrai_plantnet.py CKPT) e si riaddestrano i lettori sulle stesse foto di
prova, pubblicando solo se il risultato è migliore (docs/miglioramento.md).

Riprendibile: a ogni epoca salva OUT/ultimo.pt (pesi, ottimizzatore, epoca); --riprendi continua da lì.

Teste: malattia (con "pianta sana"), insetto e coltura; la coltura serve a non perdere il riconoscimento delle
piante, il punto forte di Pl@ntNet. Elenco consigliato: data/elenchi/foto_scaricabili_W.csv.gz (etichette corrette
a vista e piante sane del Sud).

Uso: python finetune_plantnet_mac.py ELENCO.csv.gz DATA_DIR CHECKPOINT OUT_DIR [--blocchi 4] [--epoche 5]
"""
import argparse
import csv
import gzip
import json
import math
import time
from collections import Counter
from pathlib import Path

import timm
import torch
import torch.nn as nn
from PIL import Image
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
from torchvision import transforms as T

MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)


MD5_PLANTNET = "8bbf2c48e46896e2af6366165385dfd2"  # model_best.pth.tar di Zenodo 10.5281/zenodo.10848263


def _md5(path):
    import hashlib
    h = hashlib.md5()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 24), b""):
            h.update(b)
    return h.hexdigest()


def carica_plantnet(ckpt):
    m = timm.create_model("vit_base_patch14_reg4_dinov2.lvd142m", pretrained=False, num_classes=7806, img_size=224)
    import argparse as _ap
    if hasattr(torch.serialization, "safe_globals"):  # PyTorch >= 2.4: solo tensori e argparse.Namespace
        with torch.serialization.safe_globals([_ap.Namespace]):
            sd = torch.load(ckpt, map_location="cpu", weights_only=True)
    else:
        # PyTorch più vecchio (Mac Intel: ultima versione 2.2): si carica solo il file originale di Zenodo,
        # riconosciuto dall'impronta MD5, oppure un file salvato da questo script (solo tensori)
        try:
            sd = torch.load(ckpt, map_location="cpu", weights_only=True)
        except Exception:
            if _md5(ckpt) != MD5_PLANTNET:
                raise SystemExit(f"{ckpt}: impronta MD5 diversa dal modello Pl@ntNet di Zenodo, non lo carico")
            sd = torch.load(ckpt, map_location="cpu", weights_only=False)
    sd = sd.get("state_dict", sd.get("model", sd))
    sd = {k.replace("module.", ""): v for k, v in sd.items()}
    if "pos_embed" in sd and sd["pos_embed"].shape != m.pos_embed.shape:
        from timm.layers import resample_abs_pos_embed
        sd["pos_embed"] = resample_abs_pos_embed(sd["pos_embed"], new_size=(16, 16), num_prefix_tokens=0)
    m.load_state_dict(sd, strict=False)
    m.reset_classifier(0)
    return m


TESTE = ("disease", "pest", "plant")  # malattia o danno, insetto, coltura (la coltura tiene il sapere di Pl@ntNet)


class Foto(Dataset):
    def __init__(self, righe, data, classi, tf):
        self.r, self.data, self.classi, self.tf = righe, data, classi, tf

    def __len__(self):
        return len(self.r)

    def __getitem__(self, i):
        r = self.r[i]
        try:
            im = Image.open(self.data / r["path"]).convert("RGB")
        except Exception:
            im = Image.new("RGB", (224, 224))
        return (self.tf(im), *[self.classi[h].get(r[h], -1) for h in TESTE])


class Rete(nn.Module):
    def __init__(self, vit, n_classi):
        super().__init__()
        self.vit = vit
        self.teste = nn.ModuleDict({h: nn.Linear(768, n) for h, n in n_classi.items()})

    def forward(self, x):
        f = self.vit(x)
        return [self.teste[h](f) for h in TESTE]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("elenco"); ap.add_argument("data"); ap.add_argument("ckpt"); ap.add_argument("out")
    ap.add_argument("--blocchi", type=int, default=4, help="ultimi blocchi del ViT da addestrare")
    ap.add_argument("--epoche", type=int, default=5)
    ap.add_argument("--batch", type=int, default=32)
    ap.add_argument("--lr", type=float, default=3e-5)
    ap.add_argument("--fili", type=int, default=6)
    ap.add_argument("--max-passi", type=int, default=0, help="solo per provare la velocità")
    ap.add_argument("--riprendi", action="store_true")
    ap.add_argument("--dispositivo", default="", help="mps o cpu (predefinito: mps se disponibile)")
    a = ap.parse_args()
    data, out = Path(a.data), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    dev = a.dispositivo or ("mps" if torch.backends.mps.is_available() else "cpu")
    righe = [r for r in csv.DictReader(gzip.open(a.elenco, "rt", encoding="utf-8"))
             if any(r[h] for h in TESTE) and (data / r["path"]).exists()]
    tr = [r for r in righe if r["split"] == "train"]
    va = [r for r in righe if r["split"] == "val"]
    freq = {h: Counter(r[h] for r in tr if r[h]) for h in TESTE}
    classi = {h: {c: i for i, c in enumerate(sorted(c for c in freq[h] if freq[h][c] >= 3))} for h in TESTE}
    print(f"{len(tr)} foto di train, {len(va)} di val; " + ", ".join(f"{h} {len(classi[h])} classi" for h in TESTE)
          + f"; dispositivo {dev}", flush=True)
    json.dump({h: list(classi[h]) for h in TESTE}, open(out / "classi.json", "w"), indent=1)

    # campionamento bilanciato: ogni foto pesa 1/sqrt(frequenza) della sua etichetta principale (malattia, poi
    # insetto, poi coltura), così le classi rare si vedono più spesso e le foto di sola coltura non dominano
    def peso(r):
        for h in TESTE:
            if r[h] in classi[h]:
                return 1 / math.sqrt(freq[h][r[h]])
        return 0.0
    w = [peso(r) for r in tr]
    tf_tr = T.Compose([T.RandomResizedCrop(224, scale=(0.35, 1.0)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(0.2),
                       T.ColorJitter(0.25, 0.25, 0.2, 0.03), T.ToTensor(), T.Normalize(MEAN, STD)])
    tf_va = T.Compose([T.Resize(256), T.CenterCrop(224), T.ToTensor(), T.Normalize(MEAN, STD)])
    dl_tr = DataLoader(Foto(tr, data, classi, tf_tr), a.batch, sampler=WeightedRandomSampler(w, len(tr)),
                       num_workers=a.fili, persistent_workers=True, drop_last=True)
    dl_va = DataLoader(Foto(va, data, classi, tf_va), 64, num_workers=a.fili)

    vit = carica_plantnet(a.ckpt)
    for p in vit.parameters():
        p.requires_grad = False
    allenati = list(vit.blocks[-a.blocchi:]) + [vit.norm]
    for mod in allenati:
        for p in mod.parameters():
            p.requires_grad = True
    rete = Rete(vit, {h: len(classi[h]) for h in TESTE}).to(dev)
    opt = torch.optim.AdamW([{"params": [p for m in allenati for p in m.parameters()], "lr": a.lr},
                             {"params": list(rete.teste.parameters()), "lr": 1e-3}], weight_decay=0.05)
    passi = a.epoche * len(dl_tr)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=[a.lr, 1e-3], total_steps=passi, pct_start=0.08)
    ce = nn.CrossEntropyLoss(ignore_index=-1, label_smoothing=0.1)
    ep0, migliore = 0, -1.0
    if a.riprendi and (out / "ultimo.pt").exists():
        s = torch.load(out / "ultimo.pt", map_location="cpu", weights_only=False)
        rete.load_state_dict(s["rete"]); opt.load_state_dict(s["opt"]); sched.load_state_dict(s["sched"])
        ep0, migliore = s["epoca"] + 1, s["migliore"]
        print("riprendo dall'epoca", ep0, flush=True)

    for ep in range(ep0, a.epoche):
        rete.train(); t0, n = time.time(), 0
        for k, (x, *ys) in enumerate(dl_tr):
            x = x.to(dev)
            outs = rete(x)
            loss = sum(ce(o, y.to(dev)) for o, y in zip(outs, ys) if (y >= 0).any())
            opt.zero_grad(); loss.backward(); opt.step(); sched.step()
            n += len(x)
            if k % 50 == 0 or k == 10:
                print(f"  ep {ep} passo {k}/{len(dl_tr)} perdita {float(loss):.3f} {n / (time.time() - t0):.1f} foto/s", flush=True)
            if a.max_passi and k >= a.max_passi:
                return
        rete.eval(); giuste = {h: 0 for h in TESTE}; tot = {h: 0 for h in TESTE}
        with torch.no_grad():
            for x, *ys in dl_va:
                for h, o, y in zip(TESTE, rete(x.to(dev)), ys):
                    m = y >= 0
                    giuste[h] += int((o.argmax(1).cpu()[m] == y[m]).sum()); tot[h] += int(m.sum())
        acc = {h: giuste[h] / tot[h] for h in TESTE if tot[h]}
        media = sum(acc.values()) / len(acc)  # media delle teste: ogni lettore conta uguale
        print(f"== epoca {ep}: val " + ", ".join(f"{h} {v:.3f} (n={tot[h]})" for h, v in acc.items())
              + f", media {media:.3f} ({(time.time() - t0) / 60:.0f} min)", flush=True)
        if media > migliore:
            migliore = media
            # stesso formato del file originale (state_dict del ViT), leggibile da estrai_plantnet.py
            torch.save({"state_dict": {k: v.cpu() for k, v in rete.vit.state_dict().items()},
                        "teste": {h: {k: v.cpu() for k, v in rete.teste[h].state_dict().items()} for h in TESTE},
                        "val": acc, "epoca": ep}, out / "migliore.pt")
        torch.save({"rete": rete.state_dict(), "opt": opt.state_dict(), "sched": sched.state_dict(), "epoca": ep,
                    "migliore": migliore}, out / "ultimo.pt")
    print("FINE, migliore val", migliore, flush=True)


if __name__ == "__main__":
    main()
