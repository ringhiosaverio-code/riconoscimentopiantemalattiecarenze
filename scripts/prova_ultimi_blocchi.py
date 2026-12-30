"""Giro BE: gli ultimi blocchi di BioCLIP 2 riaddestrati servono? Prova piccola, su un elenco di foto con poche classi.

Tre passi, ognuno si può riprendere:
  gettoni  per ogni foto dell'elenco salva i 257 gettoni di BioCLIP 2 dopo i primi 22 blocchi (16 bit, circa 0,5 MB a foto):
           così gli ultimi 2 blocchi si riaddestrano senza rifare i primi 22 (0,13 s a foto per i gettoni, 0,05 s per addestrare).
  prova    A = lettore lineare sull'uscita congelata; B = ultimi 2 blocchi + testa riaddestrati (prima la testa, poi i blocchi
           con velocità piccola, un po' di gettoni oscurati); stesse foto, stessa scelta tra le sole classi dell'elenco.
  fusione  il guadagno di B resta se si affianca ai lettori sugli altri encoder congelati? C = lettore lineare su BioCLIP 2,
           Pl@ntNet e leggeri; E = media delle probabilità di B e di C, con il peso scelto sulla validazione.

L'elenco è un CSV con colonne path,split,classe (path relativo a data/; split train/val/test). Le caratteristiche congelate
della fusione sono quelle di scripts/estrai_encoder.py (cartella con bioclip2, plantnet, leggeri).
I gettoni di 7.000 foto occupano 3,6 GB: meglio su un disco in memoria (/dev/shm) che sul disco principale.

Uso: PYTHONPATH=src python scripts/prova_ultimi_blocchi.py gettoni ELENCO.csv CARTELLA
     PYTHONPATH=src python scripts/prova_ultimi_blocchi.py prova ELENCO.csv CARTELLA [--epoche 5] [--salva prova.pt]
     PYTHONPATH=src python scripts/prova_ultimi_blocchi.py fusione ELENCO.csv prova.pt --caratteristiche /home/user/feat
"""
import argparse
import copy
import csv
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

import estrai_encoder as ee
import lettori_pubblicati as lp

BLOCCHI_FISSI = 22  # BioCLIP 2 (ViT-L/14) ha 24 blocchi: si riaddestrano gli ultimi 2


def leggi_elenco(percorso):
    return list(csv.DictReader(open(percorso, encoding="utf-8")))


def cmd_gettoni(a):
    righe = leggi_elenco(a.elenco)
    dest = Path(a.cartella)
    dest.mkdir(parents=True, exist_ok=True)
    forma = (len(righe), 257, 1024)
    mm = np.lib.format.open_memmap(dest / "gettoni.npy", mode="r+" if (dest / "gettoni.npy").exists() else "w+",
                                   dtype=np.float16, shape=forma)
    fatto = dest / "fatto.txt"
    da = int(fatto.read_text()) if fatto.exists() else 0
    enc = ee.Encoder("bioclip2", None, True)  # tutto a 16 bit
    v = enc.m
    dl = torch.utils.data.DataLoader(ee.Foto([r["path"] for r in righe][da:], enc.px, enc.medie), batch_size=8, num_workers=2,
                                     prefetch_factor=8)
    t0, i = time.time(), da
    with torch.no_grad():
        for x in dl:
            z = v._embeds(x.to(torch.bfloat16))
            for b in v.transformer.resblocks[:BLOCCHI_FISSI]:
                z = b(z)
            mm[i:i + len(x)] = z.float().numpy().astype(np.float16)
            i += len(x)
            if (i - da) % 256 == 0:
                mm.flush()
                fatto.write_text(str(i))
                print(f"{i}/{len(righe)} ({(time.time() - t0) / 60:.1f} min)", flush=True)
    mm.flush()
    fatto.write_text(str(i))
    print("finito", i, flush=True)


class Coda(torch.nn.Module):
    """Gli ultimi 2 blocchi, la norma finale e la proiezione di BioCLIP 2, più una testa lineare."""

    def __init__(self, visuale, n_classi):
        super().__init__()
        self.b = torch.nn.ModuleList([copy.deepcopy(visuale.transformer.resblocks[k]) for k in (22, 23)])
        self.ln = copy.deepcopy(visuale.ln_post)
        self.proj = torch.nn.Parameter(visuale.proj.detach().clone())
        self.testa = torch.nn.Linear(768, n_classi)

    def g(self, z):
        for b in self.b:
            z = b(z)
        return F.normalize(self.ln(z[:, 0]) @ self.proj, dim=-1) * 10

    def forward(self, z):
        return self.testa(self.g(z))


def cmd_prova(a):
    torch.manual_seed(0)
    np.random.seed(0)
    righe = leggi_elenco(a.elenco)
    N = int(open(Path(a.cartella) / "fatto.txt").read())
    if a.n:
        N = min(N, a.n)
    righe = righe[:N]
    tok = np.load(Path(a.cartella) / "gettoni.npy", mmap_mode="r")
    classi = sorted({r["classe"] for r in righe})
    pos = {c: i for i, c in enumerate(classi)}
    y = torch.tensor([pos[r["classe"]] for r in righe])
    sp = np.array([r["split"] for r in righe])
    itr, iva, ite = [np.where(sp == s)[0] for s in ("train", "val", "test")]
    print(f"foto {N}: addestramento {len(itr)}, validazione {len(iva)}, prova {len(ite)}, classi {len(classi)}", flush=True)
    visuale = ee.Encoder("bioclip2", None, False).m
    m = Coda(visuale, len(classi))

    def prendi(idx, tieni=1.0):
        z = torch.from_numpy(np.stack([tok[i] for i in idx]).astype(np.float32))
        if tieni < 1.0:  # gettoni oscurati a caso (il primo, CLS, resta)
            z = torch.cat([z[:, :1], z[:, torch.randperm(256)[:int(256 * tieni)] + 1]], 1)
        return z

    def uscite(idx, bs=64):
        m.eval()
        with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16):
            return torch.cat([m.g(prendi(idx[i:i + bs])).float() for i in range(0, len(idx), bs)])

    k = np.arange(min(96, N))  # le caratteristiche rifatte dai gettoni coincidono con quelle salvate dall'estrazione?
    if a.salvate:
        salvate = torch.from_numpy(ee.leggi(Path(a.salvate) / "bioclip2", [righe[i]["path"] for i in k], "g"))
        print("controllo, coseno minimo con le salvate:", float(F.cosine_similarity(uscite(k), salvate, dim=1).min()), flush=True)
    G = uscite(np.arange(N))
    cnt = torch.bincount(y[itr], minlength=len(classi)).float()
    cw = (cnt.sum() / cnt.clamp(min=1)).sqrt()
    cw = cw / cw.mean()

    def acc(lo, idx):
        return float((lo.argmax(1) == y[idx]).float().mean() * 100)

    W = torch.nn.Linear(768, len(classi))
    opt = torch.optim.AdamW(W.parameters(), lr=2e-2, weight_decay=1e-3)
    migliore = (-1, None)
    for e in range(300):
        perm = torch.randperm(len(itr))
        for i in range(0, len(itr), 256):
            b = itr[perm[i:i + 256].numpy()]
            loss = F.cross_entropy(W(G[b]), y[b], weight=cw, label_smoothing=0.1)
            opt.zero_grad()
            loss.backward()
            opt.step()
        if e % 10 == 9:
            with torch.no_grad():
                va = acc(W(G[iva]), iva)
            if va > migliore[0]:
                migliore = (va, copy.deepcopy(W.state_dict()))
    W.load_state_dict(migliore[1])
    with torch.no_grad():
        A_va, A_te = W(G[iva]), W(G[ite])
    print(f"A sonda lineare sull'uscita congelata: validazione {acc(A_va, iva):.2f}%  prova {acc(A_te, ite):.2f}%", flush=True)

    m.testa.load_state_dict(W.state_dict())  # si parte dalla testa già imparata, poi si muovono anche i blocchi
    opt = torch.optim.AdamW([{"params": [p for b in m.b for p in b.parameters()] + list(m.ln.parameters()) + [m.proj],
                              "lr": a.lr, "weight_decay": 0.05},
                             {"params": m.testa.parameters(), "lr": a.lr * 10, "weight_decay": 1e-3}])
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=[a.lr, a.lr * 10], total_steps=a.epoche * ((len(itr) + 31) // 32),
                                                pct_start=0.15)
    migliore, t0 = (-1,), time.time()
    for e in range(a.epoche):
        m.train()
        perm = torch.randperm(len(itr))
        for i in range(0, len(itr), 32):
            b = itr[perm[i:i + 32].numpy()]
            with torch.autocast("cpu", dtype=torch.bfloat16):
                out = m(prendi(b, a.tieni))
            loss = F.cross_entropy(out.float(), y[b], weight=cw, label_smoothing=0.1)
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(m.parameters(), 1.0)
            opt.step()
            sched.step()
        with torch.no_grad():
            lo = m.testa(uscite(np.concatenate([iva, ite])))
        va, te = acc(lo[:len(iva)], iva), acc(lo[len(iva):], ite)
        print(f"B epoca {e + 1}: validazione {va:.2f}%  prova {te:.2f}%  ({(time.time() - t0) / 60:.1f} min)", flush=True)
        if va > migliore[0]:
            migliore = (va, e + 1, lo.clone(), {k_: t.clone() for k_, t in m.state_dict().items()})
    B_te = migliore[2][len(iva):]
    cA, cB = A_te.argmax(1) == y[ite], B_te.argmax(1) == y[ite]
    print(f"B scelta sulla validazione (epoca {migliore[1]}): validazione {migliore[0]:.2f}%  prova {acc(B_te, ite):.2f}% "
          f"(A: {acc(A_te, ite):.2f}%); a coppie B giusta e A sbagliata {int((cB & ~cA).sum())}, "
          f"A giusta e B sbagliata {int((cA & ~cB).sum())} su {len(ite)} foto", flush=True)
    if a.salva:
        torch.save({"classi": classi, "iva": iva, "ite": ite, "logits": migliore[2], "epoca": migliore[1], "stato": migliore[3],
                    "A_logits_va": A_va, "A_logits_te": A_te}, a.salva)


def cmd_fusione(a):
    S = torch.load(a.prova, map_location="cpu", weights_only=False)
    righe = leggi_elenco(a.elenco)
    classi = S["classi"]
    pos = {c: i for i, c in enumerate(classi)}
    y = torch.tensor([pos[r["classe"]] for r in righe])
    sp = np.array([r["split"] for r in righe])
    itr, iva, ite = np.where(sp == "train")[0], S["iva"], S["ite"]
    paths = [r["path"] for r in righe]

    def car(enc, unit=True):
        x = ee.leggi(Path(a.caratteristiche) / enc, paths, "g")
        return torch.from_numpy(lp.unit10(x) if unit else x)

    X = torch.cat([car("bioclip2"), car("plantnet"), car("leggeri", unit=False)], 1)
    Z = (X - X[itr].mean(0)) / X[itr].std(0).clamp_min(1e-4)
    cnt = torch.bincount(y[itr], minlength=len(classi)).float()
    cw = (cnt.sum() / cnt.clamp(min=1)).sqrt()
    cw = cw / cw.mean()

    def acc(lo, idx):
        return float((lo.argmax(1) == y[idx]).float().mean() * 100)

    def sonda(seme):
        torch.manual_seed(seme)
        W = torch.nn.Linear(Z.shape[1], len(classi))
        opt = torch.optim.AdamW(W.parameters(), lr=3e-3, weight_decay=1e-2)
        migliore = (-1, None)
        for e in range(200):
            perm = torch.randperm(len(itr))
            for i in range(0, len(itr), 256):
                b = itr[perm[i:i + 256].numpy()]
                loss = F.cross_entropy(W(Z[b]), y[b], weight=cw, label_smoothing=0.1)
                opt.zero_grad()
                loss.backward()
                opt.step()
            if e % 5 == 4:
                with torch.no_grad():
                    va = acc(W(Z[iva]), iva)
                if va > migliore[0]:
                    migliore = (va, copy.deepcopy(W.state_dict()))
        W.load_state_dict(migliore[1])
        with torch.no_grad():
            return W(Z[iva]), W(Z[ite])

    B_va, B_te = S["logits"][:len(iva)], S["logits"][len(iva):]
    print(f"A (BioCLIP 2 congelato): prova {acc(S['A_logits_te'], ite):.2f}%   B (ultimi 2 blocchi): prova {acc(B_te, ite):.2f}%", flush=True)
    risultati = []
    for seme in range(3):
        C_va, C_te = sonda(seme)
        pb_va, pb_te, pc_va, pc_te = F.softmax(B_va, 1), F.softmax(B_te, 1), F.softmax(C_va, 1), F.softmax(C_te, 1)
        va, peso = max((acc(w * pb_va + (1 - w) * pc_va, iva), w) for w in np.linspace(0, 1, 11))
        E_te = peso * pb_te + (1 - peso) * pc_te
        cC, cE = C_te.argmax(1) == y[ite], E_te.argmax(1) == y[ite]
        risultati.append((acc(C_te, ite), acc(E_te, ite), peso, int((cE & ~cC).sum()), int((cC & ~cE).sum())))
        print(f"seme {seme}: C (tre encoder congelati) prova {risultati[-1][0]:.2f}% | E = B + C (peso di B {peso:.1f}) prova "
              f"{risultati[-1][1]:.2f}% | a coppie E giusta e C sbagliata {risultati[-1][3]}, C giusta e E sbagliata {risultati[-1][4]}",
              flush=True)
    medie = np.mean(risultati, 0)
    print(f"medie: C {medie[0]:.2f}%, E {medie[1]:.2f}% (differenza {medie[1] - medie[0]:+.2f} punti)", flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("gettoni")
    g.add_argument("elenco")
    g.add_argument("cartella")
    g.add_argument("--thread", type=int, default=4)
    t = sub.add_parser("prova")
    t.add_argument("elenco")
    t.add_argument("cartella")
    t.add_argument("--epoche", type=int, default=5)
    t.add_argument("--lr", type=float, default=2e-5)
    t.add_argument("--tieni", type=float, default=0.6, help="quota di gettoni tenuti in addestramento")
    t.add_argument("--n", type=int, default=0, help="usa solo le prime n foto (0 = tutte)")
    t.add_argument("--salvate", default="", help="cartella delle caratteristiche di scripts/estrai_encoder.py, per il controllo")
    t.add_argument("--salva", default="", help="file .pt con le risposte e i pesi")
    t.add_argument("--thread", type=int, default=4)
    f = sub.add_parser("fusione")
    f.add_argument("elenco")
    f.add_argument("prova")
    f.add_argument("--caratteristiche", required=True)
    f.add_argument("--thread", type=int, default=2)
    a = p.parse_args()
    torch.set_num_threads(a.thread)
    {"gettoni": cmd_gettoni, "prova": cmd_prova, "fusione": cmd_fusione}[a.cmd](a)


if __name__ == "__main__":
    main()
