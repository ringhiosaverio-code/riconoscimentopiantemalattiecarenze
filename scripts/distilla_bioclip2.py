"""BioCLIP piccolo che impara a vedere come BioCLIP 2 (distillazione delle caratteristiche, giro AS, 12/12/2026).

BioCLIP 2 (ViT-L/14) dà ai lettori caratteristiche migliori di BioCLIP (ViT-B/16): insetti +3,6 punti sulle foto di
campo, malattie +0,7 (docs/miglioramento.md §43). Nell'app costerebbe circa 220 MB in più e più del doppio del tempo
per foto; insegnarlo agli allievi attuali non basta, perché le loro caratteristiche non contengono quell'informazione.
Qui si riaddestra il BioCLIP piccolo, quello già nell'app, perché dia le caratteristiche di BioCLIP 2 sulla stessa
foto: stessa rete e stessa velocità nell'app, con quello che BioCLIP 2 sa delle nostre foto.

- obiettivo: le caratteristiche BioCLIP 2 già calcolate (data/processed/features_bioclip2_224.npz), solo delle foto
  di addestramento (quelle di validazione e prova restano fuori, per misurare onestamente);
- rete: BioCLIP visual (uscita 512) + una proiezione lineare 512 -> 768 che parte dalla regressione ridge delle
  caratteristiche BioCLIP su quelle BioCLIP 2;
- perdita: 1 - coseno (i lettori usano le caratteristiche normalizzate);
- CPU, bfloat16, tempo massimo --ore; si riprende dall'ultimo salvataggio.
Misura (--valuta): coseno medio con BioCLIP 2 sulle foto di campo di validazione e prova, e accuratezza di un lettore
lineare addestrato sulle caratteristiche BioCLIP 2 vere e applicato a: BioCLIP 2, BioCLIP piccolo distillato,
proiezione ridge di BioCLIP (che non aggiunge informazione).

Uso: PYTHONPATH=src python scripts/distilla_bioclip2.py --out models/bioclip_da2 --ore 1 [--solo-campo] [--valuta]
"""
import argparse
import math
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_bioclip as eb  # noqa: E402
import prova_estrattori as pe  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402

C1 = ROOT / "data/processed/features_bioclip_224.npz"
C2 = ROOT / "data/processed/features_bioclip2_224.npz"


def carica(p):
    return np.load(p, allow_pickle=True)["d"].item()


class Allievo(nn.Module):
    def __init__(self, visual, W, b):
        super().__init__()
        self.visual = visual
        self.proj = nn.Linear(W.shape[0], W.shape[1])
        with torch.no_grad():
            self.proj.weight.copy_(torch.as_tensor(W.T)); self.proj.bias.copy_(torch.as_tensor(b))

    def forward(self, x):
        f = self.visual(x)
        return self.proj(F.normalize(f, dim=1) * 10)


def ridge(A, B, lam=1.0):
    A1 = np.concatenate([A, np.ones((len(A), 1), A.dtype)], 1)
    S = A1.T @ A1 + lam * np.eye(A1.shape[1], dtype=A.dtype)
    Wb = np.linalg.solve(S, A1.T @ B)
    return Wb[:-1].astype(np.float32), Wb[-1].astype(np.float32)


def unit(X):
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10


def elenchi(solo_campo):
    rows = read_manifest(ROOT / "data/processed/manifest_v2.csv")
    sub = [rows[i] for i in eb.selezione(rows)]
    campo = lambda r: r["source"] in pe.CAMPO
    tr = [r for r in sub if r["split"] == "train" and (campo(r) or not solo_campo)]
    va = [r for r in sub if r["split"] == "val" and campo(r)]
    te = [r for r in sub if r["split"] == "test" and campo(r)]
    return sub, tr, va, te


def costruisci(out):
    import open_clip
    model, _, pre = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip")
    d1, d2 = carica(C1), carica(C2)
    _, tr, _, _ = elenchi(False)
    rng = np.random.default_rng(0)
    s = [tr[i]["path"] for i in rng.choice(len(tr), min(20000, len(tr)), replace=False)]
    s = [p for p in s if p in d1 and p in d2]
    W, b = ridge(unit(np.stack([d1[p] for p in s]).astype(np.float32)),
                 unit(np.stack([d2[p] for p in s]).astype(np.float32)))
    m = Allievo(model.visual, W, b)
    f = out / "allievo.pt"
    if f.exists():
        st = torch.load(f, weights_only=False)
        m.load_state_dict(st["state"])
        print(f"ripreso: passo {st['passo']}", flush=True)
        return m, pre, st, (W, b)
    return m, pre, {"passo": 0}, (W, b)


def feats(m, paths, pre, bs=64):
    dl = torch.utils.data.DataLoader(pe._Imgs(paths, pre), batch_size=bs, num_workers=2)
    out = []
    m.eval()
    with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16):
        for x in dl:
            out.append(m(x).float().numpy())
    return np.concatenate(out)


def addestra(a, out):
    torch.set_num_threads(4)
    m, pre, st, _ = costruisci(out)
    d2 = carica(C2)
    _, tr, _, _ = elenchi(a.solo_campo)
    tr = [r["path"] for r in tr if r["path"] in d2]
    Y = torch.from_numpy(unit(np.stack([d2[p] for p in tr]).astype(np.float32)))
    passi = a.epoche * math.ceil(len(tr) / a.bs)
    print(f"foto di addestramento: {len(tr)}, passi totali {passi}", flush=True)
    opt = torch.optim.AdamW([{"params": m.visual.parameters(), "lr": a.lr},
                             {"params": m.proj.parameters(), "lr": a.lr * 20}], weight_decay=0.05)
    if "opt" in st:
        opt.load_state_dict(st["opt"])
    base = [g["lr"] for g in opt.param_groups]

    imgs = pe._Imgs(tr, pre)

    class DS(torch.utils.data.Dataset):
        def __len__(self):
            return len(tr)

        def __getitem__(self, i):
            return imgs[i], i

    g = torch.Generator().manual_seed(st["passo"])
    dl = torch.utils.data.DataLoader(DS(), batch_size=a.bs, shuffle=True, num_workers=2, generator=g, drop_last=True)
    t0, passo, perdite = time.time(), st["passo"], []
    m.train()
    fine = False
    while not fine:
        for x, i in dl:
            k = min(1.0, (passo + 1) / 200) * 0.5 * (1 + math.cos(math.pi * min(passo / passi, 1.0)))
            for gr, b0 in zip(opt.param_groups, base):
                gr["lr"] = b0 * k
            with torch.autocast("cpu", dtype=torch.bfloat16):
                o = m(x)
            loss = (1 - F.cosine_similarity(o.float(), Y[i], dim=1)).mean()
            opt.zero_grad(); loss.backward(); opt.step()
            passo += 1; perdite.append(float(loss))
            if passo % 20 == 0:
                el = time.time() - t0
                print(f"  passo {passo}/{passi} perdita {np.mean(perdite[-20:]):.4f} "
                      f"({el / max(1, len(perdite)) / a.bs:.3f} s per foto)", flush=True)
            if passo % 500 == 0 or time.time() - t0 > a.ore * 3600 or passo >= passi:
                torch.save({"state": m.state_dict(), "opt": opt.state_dict(), "passo": passo}, out / "allievo.pt")
            if time.time() - t0 > a.ore * 3600 or passo >= passi:
                fine = True
                break
    print("salvato", out / "allievo.pt", "passo", passo, flush=True)


def valuta(a, out):
    torch.set_num_threads(4)
    m, pre, st, (W, b) = costruisci(out)
    d1, d2 = carica(C1), carica(C2)
    sub, tr, va, te = elenchi(False)
    rows_te = [r for r in va + te if r["path"] in d2]
    paths = [r["path"] for r in rows_te]
    fs = unit(feats(m, paths, pre))
    f2 = unit(np.stack([d2[p] for p in paths]).astype(np.float32))
    fr = unit(unit(np.stack([d1[p] for p in paths]).astype(np.float32)) @ W + b)
    cos = lambda A, B: float((F.normalize(torch.from_numpy(A), dim=1) * F.normalize(torch.from_numpy(B), dim=1)).sum(1).mean())
    print(f"passo {st['passo']}: coseno con BioCLIP 2 sulle foto di campo di validazione e prova: "
          f"allievo {cos(fs, f2):.4f}, ridge da BioCLIP {cos(fr, f2):.4f}", flush=True)
    # lettore lineare addestrato sulle caratteristiche BioCLIP 2 vere delle foto di campo di addestramento,
    # provato sulle foto di prova con le caratteristiche vere, dell'allievo e della proiezione ridge
    trc = [r for r in tr if r["source"] in pe.CAMPO and r["path"] in d2]
    Xtr = unit(np.stack([d2[r["path"]] for r in trc]).astype(np.float32))
    for head in ("disease", "pest"):
        hds = {nome: rd.prepare_head(trc + rows_te, np.concatenate([Xtr, Z]), head)
               for nome, Z in (("BioCLIP 2", f2), ("allievo", fs), ("ridge", fr))}
        hd = hds["BioCLIP 2"]
        torch.manual_seed(0)
        clf = nn.Linear(Xtr.shape[1], len(hd.classes))
        opt = torch.optim.AdamW(clf.parameters(), lr=1e-3, weight_decay=1e-4)
        for _ in range(30):
            perm = torch.randperm(len(hd.y["train"]))
            for i in range(0, len(perm), 512):
                j = perm[i:i + 512]
                l = F.cross_entropy(clf(hd.X["train"][j]), hd.y["train"][j])
                opt.zero_grad(); l.backward(); opt.step()
        with torch.no_grad():
            for nome, h in hds.items():
                acc = float((clf(h.X["test"]).argmax(1) == h.y["test"]).float().mean())
                print(f"  {head:8s} lettore lineare su {nome:10s}: {100 * acc:.2f} (n={len(h.y['test'])})", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="models/bioclip_da2")
    ap.add_argument("--ore", type=float, default=1.0)
    ap.add_argument("--epoche", type=float, default=2)
    ap.add_argument("--bs", type=int, default=32)
    ap.add_argument("--lr", type=float, default=2e-5)
    ap.add_argument("--solo-campo", action="store_true")
    ap.add_argument("--valuta", action="store_true")
    a = ap.parse_args()
    out = ROOT / a.out; out.mkdir(parents=True, exist_ok=True)
    (valuta if a.valuta else addestra)(a, out)


if __name__ == "__main__":
    main()
