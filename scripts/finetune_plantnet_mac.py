"""Riaddestra l'estrattore Pl@ntNet (ViT-B/14, PlantCLEF 2024) sui sintomi: malattie, danni e insetti.

Pensato per il Mac dell'utente (MPS o CPU), sulle foto di campo riscaricate con scripts/scarica_kit.py.
Si addestrano gli ultimi blocchi del ViT con due teste (malattia e insetto) sulle foto di train; le foto di val
scelgono l'epoca migliore; le foto di prova non si usano. Il risultato è un nuovo estrattore: nel cloud se ne
calcolano le caratteristiche (scripts/estrai_plantnet.py CKPT) e si riaddestrano i lettori sulle stesse foto di
prova, pubblicando solo se il risultato è migliore (docs/miglioramento.md).

Riprendibile: a ogni epoca salva OUT/ultimo.pt (pesi, ottimizzatore, epoca); --riprendi continua da lì.

Uso: python finetune_plantnet_mac.py ELENCO.csv.gz DATA_DIR CHECKPOINT OUT_DIR [--blocchi 4] [--epoche 6]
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


class Foto(Dataset):
    def __init__(self, righe, data, cd, cp, tf):
        self.r, self.data, self.cd, self.cp, self.tf = righe, data, cd, cp, tf

    def __len__(self):
        return len(self.r)

    def __getitem__(self, i):
        r = self.r[i]
        try:
            im = Image.open(self.data / r["path"]).convert("RGB")
        except Exception:
            im = Image.new("RGB", (224, 224))
        return self.tf(im), self.cd.get(r["disease"], -1), self.cp.get(r["pest"], -1)


class Rete(nn.Module):
    def __init__(self, vit, nd, np_):
        super().__init__()
        self.vit, self.d, self.p = vit, nn.Linear(768, nd), nn.Linear(768, np_)

    def forward(self, x):
        f = self.vit(x)
        return self.d(f), self.p(f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("elenco"); ap.add_argument("data"); ap.add_argument("ckpt"); ap.add_argument("out")
    ap.add_argument("--blocchi", type=int, default=4, help="ultimi blocchi del ViT da addestrare")
    ap.add_argument("--epoche", type=int, default=6)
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
             if (r["disease"] or r["pest"]) and (data / r["path"]).exists()]
    tr = [r for r in righe if r["split"] == "train"]
    va = [r for r in righe if r["split"] == "val"]
    nd = Counter(r["disease"] for r in tr if r["disease"]); np_ = Counter(r["pest"] for r in tr if r["pest"])
    cd = {c: i for i, c in enumerate(sorted(c for c in nd if nd[c] >= 3))}
    cp = {c: i for i, c in enumerate(sorted(c for c in np_ if np_[c] >= 3))}
    print(f"{len(tr)} foto di train, {len(va)} di val; {len(cd)} malattie, {len(cp)} insetti; dispositivo {dev}", flush=True)
    json.dump({"disease": list(cd), "pest": list(cp)}, open(out / "classi.json", "w"), indent=1)

    # campionamento bilanciato: peso 1/sqrt(frequenza della classe), così le classi rare si vedono più spesso
    w = [1 / math.sqrt(nd[r["disease"]] if r["disease"] in cd else np_.get(r["pest"], 1)) for r in tr]
    tf_tr = T.Compose([T.RandomResizedCrop(224, scale=(0.35, 1.0)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(0.2),
                       T.ColorJitter(0.25, 0.25, 0.2, 0.03), T.ToTensor(), T.Normalize(MEAN, STD)])
    tf_va = T.Compose([T.Resize(256), T.CenterCrop(224), T.ToTensor(), T.Normalize(MEAN, STD)])
    dl_tr = DataLoader(Foto(tr, data, cd, cp, tf_tr), a.batch, sampler=WeightedRandomSampler(w, len(tr)),
                       num_workers=a.fili, persistent_workers=True, drop_last=True)
    dl_va = DataLoader(Foto(va, data, cd, cp, tf_va), 64, num_workers=a.fili)

    vit = carica_plantnet(a.ckpt)
    for p in vit.parameters():
        p.requires_grad = False
    allenati = list(vit.blocks[-a.blocchi:]) + [vit.norm]
    for mod in allenati:
        for p in mod.parameters():
            p.requires_grad = True
    rete = Rete(vit, len(cd), len(cp)).to(dev)
    opt = torch.optim.AdamW([{"params": [p for m in allenati for p in m.parameters()], "lr": a.lr},
                             {"params": list(rete.d.parameters()) + list(rete.p.parameters()), "lr": 1e-3}],
                            weight_decay=0.05)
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
        for k, (x, yd, yp) in enumerate(dl_tr):
            x, yd, yp = x.to(dev), yd.to(dev), yp.to(dev)
            od, op = rete(x)
            loss = (ce(od, yd) if (yd >= 0).any() else 0) + (ce(op, yp) if (yp >= 0).any() else 0)
            opt.zero_grad(); loss.backward(); opt.step(); sched.step()
            n += len(x)
            if k % 50 == 0 or k == 10:
                print(f"  ep {ep} passo {k}/{len(dl_tr)} perdita {float(loss):.3f} {n / (time.time() - t0):.1f} foto/s", flush=True)
            if a.max_passi and k >= a.max_passi:
                return
        rete.eval(); gd = td = gp = tp = 0
        with torch.no_grad():
            for x, yd, yp in dl_va:
                od, op = rete(x.to(dev))
                md, mp = yd >= 0, yp >= 0
                gd += int((od.argmax(1).cpu()[md] == yd[md]).sum()); td += int(md.sum())
                gp += int((op.argmax(1).cpu()[mp] == yp[mp]).sum()); tp += int(mp.sum())
        acc = (gd + gp) / max(td + tp, 1)
        print(f"== epoca {ep}: val malattie {gd / max(td, 1):.3f}, insetti {gp / max(tp, 1):.3f} ({(time.time() - t0) / 60:.0f} min)", flush=True)
        if acc > migliore:
            migliore = acc
            # stesso formato del file originale (state_dict del ViT), leggibile da estrai_plantnet.py
            torch.save({"state_dict": {k: v.cpu() for k, v in rete.vit.state_dict().items()},
                        "teste": {"d": rete.d.state_dict(), "p": rete.p.state_dict()},
                        "val": {"malattie": gd / max(td, 1), "insetti": gp / max(tp, 1)}, "epoca": ep}, out / "migliore.pt")
        torch.save({"rete": rete.state_dict(), "opt": opt.state_dict(), "sched": sched.state_dict(), "epoca": ep,
                    "migliore": migliore}, out / "ultimo.pt")
    print("FINE, migliore val", migliore, flush=True)


if __name__ == "__main__":
    main()
