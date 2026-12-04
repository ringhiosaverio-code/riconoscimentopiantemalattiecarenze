"""Mappa dei sintomi: dove sono, nella foto, le macchie o i danni (strategia 4 di docs/miglioramento.md).

Nessuna foto ha i riquadri delle lesioni disegnati a mano: si impara solo dall'etichetta della foto ("pianta sana"
o "malata"), come in un apprendimento a istanze multiple. DINOv2 divide la foto (224 px) in 16x16 pezzetti; un
classificatore lineare dà a ogni pezzetto un punteggio "sintomo". Il punteggio della foto è la media dei 16
pezzetti più alti: una foto malata deve avere almeno qualche pezzetto alto, una sana nessuno. Poi la finestra
8x8 (metà del lato) con la somma più alta è la "zona con i sintomi", che l'app può guardare da vicino.

Usa i token di DINOv2 all'ingresso del blocco 6 già salvati da finetune_disease.py (--split-at 6) e gli ultimi
6 blocchi originali (congelati), così la mappa si ottiene dallo stesso estrattore del modello dell'app.

Uso: PYTHONPATH=src python scripts/mappa_sintomi.py [--epoche 3]   (dopo finetune_disease.py --split-at 6 ...)
Scrive models/mappa_sintomi.pt (pesi del classificatore dei pezzetti).
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

import numpy as np
import timm
import torch
import torch.nn as nn
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import finetune_disease as fd  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402

TOPK = 16


class Mappa(nn.Module):
    def __init__(self, dim=384):
        super().__init__()
        self.lin = nn.Linear(dim, 1)

    def forward(self, patch):  # (B, 256, 384) -> (B, 256) logit per pezzetto
        return self.lin(patch).squeeze(-1)


def punteggio(logit):
    return logit.topk(TOPK, dim=1).values.mean(1)


def finestra(p, lato=8):
    """Finestra lato x lato con la somma più alta sulla mappa 16x16: (riga, colonna) in pezzetti."""
    m = p.view(-1, 1, 16, 16)
    s = F.avg_pool2d(m, lato, stride=1)  # (B, 1, 17-lato, 17-lato)
    k = s.flatten(1).argmax(1)
    n = 17 - lato
    return torch.stack([k // n, k % n], 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epoche", type=int, default=3)
    ap.add_argument("--max-foto", type=int, default=14000)
    # stessi argomenti di finetune_disease.py, per ritrovare l'ordine dei token salvati
    ap.add_argument("--train-cap", type=int, default=90)
    ap.add_argument("--campo-cap", type=int, default=180)
    ap.add_argument("--ensemble-dir", default="models/vYd")
    a = ap.parse_args()
    torch.set_num_threads(4)
    fd.SPLIT_AT, fd.HEAD = 6, "disease"
    fd.SOURCE_CAP["train"] = a.train_cap
    fd.CAMPO_CAP.update({"train": a.campo_cap, "val": 0})
    tok_dir = ROOT / "data/processed/ft_tokens/disease_blocco6"
    rows = read_manifest(ROOT / "data/processed/manifest_v2.csv")
    classes = torch.load(ROOT / a.ensemble_dir / "ensemble_disease.pt", weights_only=False)["classes"]
    idx = fd.select(rows, set(classes))["train"]
    mm = np.memmap(tok_dir / "train0.f16", dtype=np.float16, mode="r", shape=(len(idx), 257, 384))
    sana = np.array([rows[i]["disease"] == "healthy" for i in idx])
    rng = random.Random(0)
    pos = [j for j in range(len(idx)) if not sana[j]]
    neg = [j for j in range(len(idx)) if sana[j]]
    neg = rng.sample(neg, min(len(neg), a.max_foto // 2))
    pos = rng.sample(pos, min(len(pos), a.max_foto - len(neg)))
    tutte = pos + neg
    rng.shuffle(tutte)
    nv = len(tutte) // 10
    val, tr = sorted(tutte[:nv]), tutte[nv:]
    print(f"foto: train {len(tr)} (sane {int(sana[tr].sum())}), controllo {len(val)}", flush=True)

    vit = timm.create_model(fd.DINO, pretrained=True, num_classes=0, img_size=224).eval()
    for p in vit.parameters():
        p.requires_grad_(False)

    @torch.no_grad()
    def pezzetti(j):
        h = torch.from_numpy(np.asarray(mm[j], dtype=np.float32))
        for b in vit.blocks[6:]:
            h = b(h)
        return vit.norm(h)[:, 1:]

    m = Mappa()
    opt = torch.optim.AdamW(m.parameters(), lr=2e-3, weight_decay=1e-4)
    bs = 64
    y_all = torch.from_numpy((~sana).astype(np.float32))
    for ep in range(a.epoche):
        rng.shuffle(tr)
        m.train()
        for s in range(0, len(tr) - bs + 1, bs):
            b = sorted(tr[s:s + bs])
            x = pezzetti(b)
            loss = F.binary_cross_entropy_with_logits(punteggio(m(x)), y_all[b])
            opt.zero_grad(); loss.backward(); opt.step()
            if (s // bs) % 50 == 0:
                print(f"  epoca {ep + 1} passo {s // bs}/{len(tr) // bs} loss={loss.item():.3f}", flush=True)
        m.eval()
        ok = n = 0
        with torch.no_grad():
            for s in range(0, len(val), 256):
                b = val[s:s + 256]
                pr = punteggio(m(pezzetti(b))) > 0
                ok += int((pr == y_all[b].bool()).sum()); n += len(b)
        print(f"epoca {ep + 1}: sana/malata giusta sulle foto di controllo {ok / n:.3f}", flush=True)
    torch.save({"state": m.state_dict(), "topk": TOPK, "blocchi": "DINOv2-S originale, token finali"},
               ROOT / "models/mappa_sintomi.pt")
    json.dump({"controllo_sana_malata": ok / n, "foto_train": len(tr)}, open(ROOT / "models/mappa_sintomi.json", "w"))
    print("FATTO", flush=True)


if __name__ == "__main__":
    main()
