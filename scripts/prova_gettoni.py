"""Giro BF: lettori che guardano anche i pezzetti della foto (gettoni), non solo il riassunto finale dell'encoder.

Oggi i lettori dell'app usano un solo vettore per encoder (il gettone CLS). Un sintomo piccolo può restare fuori da
quel riassunto anche se l'encoder lo vede: qui il lettore impara dove guardare fra i 256 pezzetti della foto
(attenzione con poche domande imparate, "attentive probing") e aggiunge il risultato ai 3200 valori di oggi.
Con i gettoni di BioCLIP 2 il peso e il tempo nell'app restano quasi uguali: l'encoder li calcola già.

Confronto sulle stesse foto e con la stessa ricetta di improve_readers.fit:
  base        solo l'ingresso di oggi (o quello indicato)
  +gettoni    ingresso di oggi + attenzione sui gettoni dell'encoder indicato

Con --voti FILE non fa il confronto: addestra gli esperti (--base più i pezzetti del primo encoder) e salva le loro risposte
sulle foto di validazione, di prova e dei banchi; scripts/prova_aggiunta.py le unisce all'app con --aggiunte voti:FILE.
Un encoder che nell'app non può stare può fare da maestro: --incrocia salva le sue risposte sulle foto di addestramento e
--maestro le usa come obiettivo in più per i lettori di un altro encoder.

Uso: PYTHONPATH=src python scripts/prova_gettoni.py CARTELLA --encoder bioclip2 [--testa disease] [--domande 8]
     PYTHONPATH=src python scripts/prova_gettoni.py CARTELLA --encoder bioclip2 --base bioclip2 --voti voti.pt
"""
import argparse
import csv
import json
import time
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

import improve_readers as ir
import prova_encoder as pe
from plantcare import readers as rd
from plantcare.metrics import macro_f1


class LettoreGettoni(nn.Module):
    """Domande imparate che cercano nei pezzetti; il risultato si affianca all'ingresso di sempre."""

    def __init__(self, dim_base, dim_tok, classi, domande=8, chiave=128, uscita=512, nascosti=1024, p_oscura=0.3):
        super().__init__()
        self.k = nn.Linear(dim_tok, chiave, bias=False)
        self.q = nn.Parameter(torch.randn(domande, chiave) * 0.02)
        self.v = nn.Linear(dim_tok, uscita // domande, bias=False)
        self.norma = nn.LayerNorm(uscita // domande * domande)
        self.testa = rd.Reader(dim_base + uscita // domande * domande, classi, hidden=nascosti)
        self.p = p_oscura

    def forward(self, x, tok):
        a = torch.einsum("qk,ntk->nqt", self.q, self.k(tok)) / self.k.out_features ** 0.5
        if self.training and self.p:
            a = a.masked_fill(torch.rand(a.shape[0], 1, a.shape[2]) < self.p, -1e4)
        z = (a.softmax(-1) @ self.v(tok)).flatten(1)
        return self.testa(torch.cat([x, self.norma(z)], 1))


class LettoreSemplice(nn.Module):
    """LettoreGettoni già addestrato, con lo stesso conto scritto a moltiplicazioni semplici, che ogni ONNX Runtime sa
    fare. Risponde con le probabilità."""

    def __init__(self, st, domande):
        super().__init__()
        classi = st["testa.net.4.weight"].shape[0]
        dim_base = st["testa.net.0.weight"].shape[0] - st["norma.weight"].shape[0]
        self.l = LettoreGettoni(dim_base, st["k.weight"].shape[1], classi, domande)
        self.l.load_state_dict(st)
        self.l.eval()

    def forward(self, x, tok):
        r = self.l
        a = torch.matmul(r.k(tok), r.q.t()).transpose(1, 2) / r.k.out_features ** 0.5
        z = torch.matmul(torch.softmax(a, -1), r.v(tok)).flatten(1)
        return torch.softmax(r.testa(torch.cat([x, r.norma(z)], 1)), 1)


def riquadri(t, lato):
    """Pezzetti (foto x 256 x valori) uniti a gruppi fino a lato x lato, poi solo la direzione: come nelle cache."""
    n = int(t.shape[1] ** 0.5)
    t = t.transpose(1, 2).reshape(-1, t.shape[2], n, n)
    t = F.avg_pool2d(t, n // lato).flatten(2).transpose(1, 2)
    return t / (t.norm(dim=-1, keepdim=True) + 1e-6)


class Gettoni:
    """Gettoni a 8 bit letti dalle cache di estrai_encoder.py; in memoria restano a 8 bit. Con lato=8 i 16x16 pezzetti si
    uniscono a gruppi di 4 (un quarto della memoria)."""

    def __init__(self, cartella, paths, lato=16):
        dove, self.f = {}, []
        con = [f for f in sorted(Path(cartella).glob("blocco_*.txt")) if Path(str(f)[:-4] + ".tok.npy").exists()]
        for b, f in enumerate(con):  # non tutte le estrazioni salvano i pezzetti
            self.f.append(np.load(str(f)[:-4] + ".tok.npy", mmap_mode="r"))
            for i, p in enumerate(f.read_text(encoding="utf-8").splitlines()):
                dove[p] = (b, i)
        n, (_, t, d) = len(paths), self.f[0].shape
        k = int(t ** 0.5) // lato
        t = t // k ** 2
        self.x = np.empty((n, t, d), np.int8)
        per_blocco = {}
        for j, p in enumerate(paths):
            per_blocco.setdefault(dove[p][0], []).append((dove[p][1], j))
        for b, v in per_blocco.items():
            v.sort()
            for c in range(0, len(v), 128):
                w = v[c:c + 128]
                x = self.f[b][[i for i, _ in w]]
                if k > 1:
                    x = x.reshape(len(w), lato, k, lato, k, d).astype(np.float32).mean((2, 4))
                    x = np.round(x / (np.abs(x).max((1, 2, 3), keepdims=True) + 1e-6) * 127).astype(np.int8).reshape(len(w), t, d)
                self.x[[j for _, j in w]] = x
        self.x = torch.from_numpy(self.x)

    def __getitem__(self, idx):
        t = self.x[idx].float()
        return t / (t.norm(dim=-1, keepdim=True) + 1e-6)  # la direzione conta, la scala per foto no


def addestra(X, tok, y, src, tr, va, classi, a, seme, molle=None):
    """molle: risposte del maestro (una riga per foto, zeri dove non ha risposto); contano per --peso-maestro."""
    torch.manual_seed(seme)
    r = (LettoreGettoni(X.shape[1], tok.x.shape[2], classi, a.domande, p_oscura=a.oscura) if tok
         else rd.Reader(X.shape[1], classi, hidden=1024))
    n = torch.bincount(y[tr], minlength=classi).float().clamp(min=1)
    cw = (n.sum() / n).sqrt()
    cw = cw / cw.mean()
    sw = torch.tensor([ir.FIELD.get(s, 1.0) for s in src])
    opt = torch.optim.AdamW(r.parameters(), lr=1e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=a.epoche)
    g = torch.Generator().manual_seed(seme)
    meglio, stato, male = -1, None, 0
    for _ in range(a.epoche):
        r.train()
        perm = tr[torch.randperm(len(tr), generator=g)]
        for i in range(0, len(perm), 512):
            b = perm[i:i + 512]
            with torch.autocast("cpu", dtype=torch.bfloat16):
                z = r(X[b], tok[b]) if tok else r(X[b])
            errore = F.cross_entropy(z.float(), y[b], weight=cw, label_smoothing=0.05, reduction="none")
            if molle is not None:
                m, w = molle[b], a.peso_maestro * (molle[b].sum(1) > 0)
                errore = (1 - w) * errore - w * cw[y[b]] * (m * F.log_softmax(z.float(), 1)).sum(1)
            loss = (errore * sw[b]).mean()
            opt.zero_grad()
            loss.backward()
            opt.step()
        sched.step()
        s = macro_f1(y[va].numpy(), prevedi(r, X, tok, va).argmax(1).numpy())
        if s > meglio:
            meglio, stato, male = s, {k: v.clone() for k, v in r.state_dict().items()}, 0
        else:
            male += 1
            if male >= 6:
                break
    r.load_state_dict(stato)
    return r


@torch.no_grad()
def prevedi(r, X, tok, idx):
    r.eval()
    out = []
    for i in range(0, len(idx), 512):
        b = idx[i:i + 512]
        out.append((r(X[b], tok[b]) if tok else r(X[b])).float())
    return F.softmax(torch.cat(out), 1)


def salva_voti(a):
    """Esperti addestrati sulle foto di addestramento; risposte sulle foto di validazione, di prova e dei banchi."""
    import prova_aggiunta as pa
    C, S = Path(a.cartella), pa.sinonimi(a.testa)
    R = json.load(open(pa.ROOT / "app/data/readers.json", encoding="utf-8"))
    note = {S.get(c["label"], c["label"]) for c in R[a.testa]["classes"]} | set(a.nuove)
    enc = a.encoder[0]
    ha = {p for f in (C / enc).glob("blocco_*.txt") if Path(str(f)[:-4] + ".tok.npy").exists()
          for p in f.read_text(encoding="utf-8").splitlines()}
    for e in pa.encoder_di(a.base):
        ha &= pa.fatte(C, e)
    rows = [r for r in csv.DictReader(open(C / "righe.csv", encoding="utf-8")) if r[a.testa] and r["path"] in ha]
    for r in rows:
        r[a.testa] = S.get(r[a.testa], r[a.testa])
    rows = [r for r in rows if r[a.testa] in note]
    classi = sorted({r[a.testa] for r in rows if r["split"] == "train"} - set(a.senza_classi))
    rows = [r for r in rows if r["split"] != "train" or r[a.testa] in classi]
    altre = [b[0] for b in pa.banchi(a.testa, S) if b[0] in ha]
    if a.anche:
        viste = {r["path"] for r in rows} | set(altre)
        altre += [q for q in dict.fromkeys(Path(a.anche).read_text(encoding="utf-8").splitlines()) if q in ha - viste]
    paths = [r["path"] for r in rows] + altre
    X = torch.from_numpy(pe.Caratteristiche(C, paths).ingresso(a.base))
    tok = Gettoni(C / enc, paths, a.lato)
    pos = {c: i for i, c in enumerate(classi)}
    y = torch.tensor([pos.get(r[a.testa], 0) for r in rows] + [0] * len(altre))
    src = [r["source"] for r in rows] + [""] * len(altre)
    tr = torch.tensor([i for i, r in enumerate(rows) if r["split"] == "train"])
    va = torch.tensor([i for i, r in enumerate(rows) if r["split"] == "val" and r[a.testa] in pos])
    fuori = torch.tensor([i for i, r in enumerate(rows) if r["split"] != "train"] + list(range(len(rows), len(paths))))
    print(a.testa, "classi", len(classi), "addestramento", len(tr), "validazione", len(va), "risposte", len(fuori), flush=True)
    if a.incrocia:  # risposte del maestro: ogni foto la giudicano lettori che non l'hanno vista in addestramento
        t = tr.tolist()
        ordine = {i: k for k, i in enumerate(sorted(t, key=lambda i: paths[i]))}  # foto vicine (stessa osservazione) insieme
        parte = torch.tensor([ordine[i] // 10 % a.incrocia for i in t])
        p = torch.zeros(len(t), len(classi))
        for f in range(a.incrocia):
            t0 = time.time()
            m = addestra(X, tok, y, src, tr[parte != f], va, len(classi), a, f)
            p[parte == f] = prevedi(m, X, tok, tr[parte == f])
            giuste = float((p[parte == f].argmax(1) == y[tr[parte == f]]).float().mean())
            print(f"  parte {f} in {time.time() - t0:.0f} s, giuste {100 * giuste:.1f}%", flush=True)
        torch.save({"classi": classi, "paths": [paths[i] for i in t], "p": p}, a.voti)
        return
    molle = None
    if a.maestro:
        z = torch.load(a.maestro, map_location="cpu", weights_only=False)
        dove, colonne = {q: i for i, q in enumerate(z["paths"])}, [pos[c] for c in z["classi"]]
        molle = torch.zeros(len(paths), len(classi))
        con = [i for i, r in enumerate(rows) if r["split"] == "train" and r["path"] in dove]
        molle[torch.tensor(con)[:, None], torch.tensor(colonne)[None]] = z["p"][[dove[paths[i]] for i in con]].float()
        print("  maestro:", a.maestro, "risposte per", len(con), "foto di addestramento", flush=True)
    p, lettori = 0, []
    for s in range(a.lettori):
        t0 = time.time()
        m = addestra(X, tok, y, src, tr, va, len(classi), a, s, molle)
        p = p + prevedi(m, X, tok, fuori) / a.lettori
        lettori.append(m.state_dict())
        print(f"  lettore {s} in {time.time() - t0:.0f} s", flush=True)
    torch.save({"classi": classi, "paths": [paths[i] for i in fuori], "p": p, "models": lettori, "lato": a.lato,
                "encoder": enc, "base": a.base, "domande": a.domande, "n_train": len(tr)}, a.voti)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cartella")
    ap.add_argument("--voti", default="", help="salva le risposte degli esperti per prova_aggiunta.py e finisce lì")
    ap.add_argument("--lato", type=int, default=8, help="con --voti: pezzetti per lato (16 = tutti)")
    ap.add_argument("--anche", default="", help="con --voti: elenco di altre foto a cui rispondere (non entrano in addestramento)")
    ap.add_argument("--incrocia", type=int, default=0, help="con --voti: risposte a rotazione sulle foto di addestramento")
    ap.add_argument("--maestro", default="", help="con --voti: file scritto da --incrocia con un altro encoder")
    ap.add_argument("--peso-maestro", type=float, default=0.5)
    ap.add_argument("--senza-classi", nargs="*", default=[])
    ap.add_argument("--nuove", nargs="*", default=[])
    ap.add_argument("--encoder", nargs="*", default=["bioclip2"])
    ap.add_argument("--base", default="app")
    ap.add_argument("--testa", default="disease")
    ap.add_argument("--domande", type=int, default=8)
    ap.add_argument("--oscura", type=float, default=0.3)
    ap.add_argument("--epoche", type=int, default=40)
    ap.add_argument("--lettori", type=int, default=2)
    ap.add_argument("--fonti", nargs="*", default=[])
    ap.add_argument("--thread", type=int, default=4)
    ap.add_argument("--out", default="")
    a = ap.parse_args()
    torch.set_num_threads(a.thread)
    if a.voti:
        return salva_voti(a)
    C = Path(a.cartella)
    rows = [r for r in csv.DictReader(open(C / "righe.csv", encoding="utf-8")) if r[a.testa]]
    if a.fonti:
        rows = [r for r in rows if r["source"] in a.fonti]
    for enc in {"dinov2s", "effb0", "bioclip2", "plantnet", *a.encoder}:
        f = {p for t in (C / enc).glob("blocco_*.txt") for p in t.read_text(encoding="utf-8").splitlines()}
        rows = [r for r in rows if r["path"] in f]
    n = Counter(r[a.testa] for r in rows if r["split"] == "train")
    classi = sorted(c for c, k in n.items() if k >= 5)
    rows = [r for r in rows if r[a.testa] in set(classi)]
    paths = [r["path"] for r in rows]
    X = torch.from_numpy(pe.Caratteristiche(C, paths).ingresso(a.base))
    y = torch.tensor([classi.index(r[a.testa]) for r in rows])
    src = [r["source"] for r in rows]
    tr, va, te = (torch.tensor([i for i, r in enumerate(rows) if r["split"] == s]) for s in ("train", "val", "test"))
    print(a.testa, "classi", len(classi), "foto", len(tr), len(va), len(te), flush=True)
    ris, primo = {}, None
    for nome in ["base"] + a.encoder:
        t0 = time.time()
        tok = None if nome == "base" else Gettoni(C / nome, paths)
        p = sum(prevedi(addestra(X, tok, y, src, tr, va, len(classi), a, s), X, tok, te) for s in range(a.lettori)) / a.lettori
        pr, yt = p.argmax(1).numpy(), y[te].numpy()
        ok = pr == yt
        r = {"tutte": round(100 * ok.mean(), 2), "n": len(ok)}
        if pe.SANA in classi:
            s = classi.index(pe.SANA)
            r["malate"] = round(100 * ok[yt != s].mean(), 2)
            r["sane_dette_malate"] = round(100 * (pr[yt == s] != s).mean(), 2)
            r["malate_dette_sane"] = round(100 * (pr[yt != s] == s).mean(), 2)
        st = np.array([src[i] for i in te])
        r["per_fonte"] = {s: [round(100 * ok[st == s].mean(), 1), int((st == s).sum())] for s in sorted(set(st))}
        if primo is None:
            primo = ok
        else:
            r["diff"] = pe.differenza(ok, primo)
        ris[nome] = r
        print(f"{nome:12s} {r} ({time.time() - t0:.0f} s)", flush=True)
        if a.out:
            json.dump(ris, open(a.out, "w"), indent=1)


if __name__ == "__main__":
    main()
