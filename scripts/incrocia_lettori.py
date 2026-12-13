"""Incrociare i modelli (giro AW, 13/12/2026): prove sui lettori, sulle caratteristiche già estratte.

Parte 1 (rapida):
- incrocio dei pesi (WiSE-FT): ogni lettore di B è nato da quello di A (aggiorna_lettori.py), quindi si può fare la
  media dei pesi, (1-a)*A + a*B, e cercare un punto che tenga i guadagni di B senza le sue perdite;
- incrocio delle risposte: (1-w)*p_A + w*p_B;
- adattamento delle frequenze delle classi al Sud (EM di Saerens): le frequenze delle classi nelle foto del Sud si
  stimano dalle risposte del modello sulle foto di validazione del Sud, senza etichette, e si applicano alle foto di
  prova del Sud.

Parte 2 (lenta, --esperti): un lettore per ogni estrattore (DINOv2+EfficientNet, BioCLIP 2, Pl@ntNet sintomi)
addestrato da solo, poi unito al lettore congiunto con pesi scelti sulla validazione (pool log-lineare: impilamento).

Si sceglie sempre sulla validazione e si riporta la prova. Uso:
  PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/incrocia_lettori.py \
    --a models/vATd --b models/vAV2cd --manifest data/processed/manifest_v2_AV.csv [--esperti models/esperti]
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
from plantcare import readers as rd  # noqa: E402

LAB = {"plantvillage", "ip102"}
SUD = {"inat_sud", "inat_med", "inat_calabria", "danni", "verificate"}
FETTE = {"dino_eff": (0, 1664), "bioclip2": (1664, 2432), "plantnet": (2432, 3200)}


def gruppi(src):
    s = np.array(src)
    g = {"tutte": np.ones(len(s), bool), "campo": ~np.isin(s, list(LAB)), "sud": np.isin(s, list(SUD)),
         "plantdoc": s == "plantdoc", "afidi_agrumi": s == "afidi_agrumi"}
    return {k: v for k, v in g.items() if v.any()}


def acc(p, y, src, H=None):
    lp = p.clamp_min(1e-9).log()
    if H is not None:
        lp = lp + 0.2 * F.one_hot(torch.tensor(H), p.shape[1])
    ok = (lp.argmax(1) == y).numpy()
    return {k: round(100 * ok[m].mean(), 2) for k, m in gruppi(src).items()}


def ece(p, y, b=15):
    c, pr = p.max(1)
    ok = (pr == y).float(); e = 0.0
    for lo in np.linspace(0, 1, b + 1)[:-1]:
        m = (c > lo) & (c <= lo + 1 / b)
        if m.any():
            e += m.float().mean().item() * abs(ok[m].mean().item() - c[m].mean().item())
    return round(100 * e, 2)


def con_temp(p, t):
    return F.softmax(p.clamp_min(1e-9).log() / t, 1)


def mescola_pesi(A, B, a):
    out = []
    for ma, mb in zip(A, B):
        m = rd.Reader(ma.net[1].in_features, ma.net[-1].out_features, hidden=1024)
        sa, sb = ma.state_dict(), mb.state_dict()
        m.load_state_dict({k: (1 - a) * sa[k] + a * sb[k] if sa[k].is_floating_point() else sa[k] for k in sa})
        m.eval(); out.append(m)
    return out


def em_frequenze(p, prior, iters=50, mix=0.5):
    """Saerens et al. (2002): frequenze delle classi nel nuovo dominio, mescolate a quelle di partenza (prudenza)."""
    q = prior.clone()
    for _ in range(iters):
        w = p * (q / prior)
        w = w / w.sum(1, keepdim=True)
        q = w.mean(0).clamp_min(1e-6)
    return (1 - mix) * prior + mix * q


def riga(nome, r):
    print(f"  {nome:34s} " + " ".join(f"{k}={v:.2f}" for k, v in r.items()), flush=True)


def parte1(head, hd, A, B, t0, H, out):
    pa = {s: ir.probs(A, hd.X[s]) for s in ("val", "test")}
    pb = {s: ir.probs(B, hd.X[s]) for s in ("val", "test")}
    res = {}
    print(f"== {head}: A e B, incrocio delle risposte e dei pesi (val | test)", flush=True)
    for w in (0.0, 0.25, 0.5, 0.75, 1.0):
        r = {s: acc(con_temp((1 - w) * pa[s] + w * pb[s], t0), hd.y[s], hd.sources[s], H) for s in ("val", "test")}
        res[f"risposte_{w}"] = r; riga(f"risposte w={w} val", r["val"]); riga(f"risposte w={w} test", r["test"])
    for a in (0.25, 0.5, 0.75):
        M = mescola_pesi(A, B, a)
        r = {}
        for s in ("val", "test"):
            p = con_temp(ir.probs(M, hd.X[s]), t0)
            r[s] = acc(p, hd.y[s], hd.sources[s], H); r[s]["ece"] = ece(p, hd.y[s])
        res[f"pesi_{a}"] = r; riga(f"pesi a={a} val", r["val"]); riga(f"pesi a={a} test", r["test"])
    # frequenze del Sud: stimate sulla validazione del Sud senza etichette, provate sulla prova del Sud
    # frequenze "viste" dal modello: la media delle sue risposte sulla validazione intera (i lettori sono addestrati
    # con pesi per classe e per fonte, quindi le frequenze del train non sono quelle che il modello ha imparato)
    prior = con_temp(pb["val"], t0).mean(0).clamp_min(1e-6)
    sv = torch.tensor([s in SUD for s in hd.sources["val"]]); st = torch.tensor([s in SUD for s in hd.sources["test"]])
    pv, pt = con_temp(pb["val"][sv], t0), con_temp(pb["test"][st], t0)
    yt = hd.y["test"][st]; srct = [s for s, m in zip(hd.sources["test"], st) if m]
    print(f"   frequenze del Sud (B): stimate su {int(sv.sum())} foto di validazione, provate su {int(st.sum())}")
    riga("prima", acc(pt, yt, srct, H))
    for mix in (0.25, 0.5, 1.0):
        q = em_frequenze(pv, prior, mix=mix)
        adj = pt * (q / prior); adj = adj / adj.sum(1, keepdim=True)
        r = acc(adj, yt, srct, H); res[f"em_sud_{mix}"] = r; riga(f"EM mix={mix}", r)
    out[head] = res


def addestra_esperti(head, hd, dirx):
    dirx.mkdir(parents=True, exist_ok=True)
    for nome, (i, j) in FETTE.items():
        p = dirx / f"{head}_{nome}.pt"
        if p.exists():
            continue
        h = rd.HeadData(hd.classes, {s: hd.X[s][:, i:j].contiguous() for s in hd.X}, hd.y, hd.sources)
        print(f"   esperto {head} {nome} ({j - i} valori)", flush=True)
        m = ir.fit(h, j - i, 0, ir.FIELD)
        torch.save({"state": m.state_dict(), "fetta": [i, j], "classes": hd.classes}, p)
        del h


def carica_esperti(head, hd, dirx):
    E = {}
    for nome, (i, j) in FETTE.items():
        ck = torch.load(dirx / f"{head}_{nome}.pt", map_location="cpu", weights_only=False)
        m = rd.Reader(j - i, len(hd.classes), hidden=1024); m.load_state_dict(ck["state"]); m.eval()
        E[nome] = {s: ir.probs([m], hd.X[s][:, i:j]) for s in ("val", "test")}
    return E


def impila(liste_lp, y, passi=300):
    """Pesi non negativi del pool log-lineare scelti sulla validazione (verosimiglianza)."""
    L = torch.stack(liste_lp)  # k x n x c
    w = torch.zeros(len(liste_lp), requires_grad=True)
    opt = torch.optim.Adam([w], lr=0.05)
    for _ in range(passi):
        lp = (F.softplus(w)[:, None, None] * L).sum(0)
        loss = F.cross_entropy(lp, y)
        opt.zero_grad(); loss.backward(); opt.step()
    return F.softplus(w).detach()


def parte2(head, hd, B, t0, H, dirx, out):
    addestra_esperti(head, hd, dirx)
    E = carica_esperti(head, hd, dirx)
    pb = {s: ir.probs(B, hd.X[s]) for s in ("val", "test")}
    res = {}
    print(f"== {head}: esperti per estrattore e impilamento (val | test)", flush=True)
    for nome in FETTE:
        r = {s: acc(E[nome][s], hd.y[s], hd.sources[s], H) for s in ("val", "test")}
        res[f"esperto_{nome}"] = r; riga(f"solo {nome} test", r["test"])
    nomi = ["congiunto"] + list(FETTE)
    lps = {s: [pb[s].clamp_min(1e-9).log()] + [E[n][s].clamp_min(1e-9).log() for n in FETTE] for s in ("val", "test")}
    for scelta in (["congiunto", "bioclip2"], ["congiunto", "plantnet"], ["congiunto", "dino_eff"], nomi):
        ix = [nomi.index(n) for n in scelta]
        w = impila([lps["val"][k] for k in ix], hd.y["val"])
        r = {}
        for s in ("val", "test"):
            p = F.softmax(sum(w[n] * lps[s][k] for n, k in enumerate(ix)), 1)
            r[s] = acc(p, hd.y[s], hd.sources[s], H); r[s]["ece"] = ece(p, hd.y[s])
        r["pesi"] = [round(float(x), 3) for x in w]
        nome = "+".join(scelta); res[f"impila_{nome}"] = r
        riga(f"{nome} val", r["val"]); riga(f"{nome} test", r["test"]); print("     pesi", r["pesi"])
    out[head] = res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--a", required=True)
    ap.add_argument("--b", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--teste", default="pest,disease")
    ap.add_argument("--esperti", default="")
    ap.add_argument("--json", required=True)
    args = ap.parse_args()
    sub, X = lb.ingresso(args.manifest)
    print(f"foto {len(sub)}, ingresso {X.shape[1]} valori", flush=True)
    out = {}
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        ckA, A = dl.carica(ROOT / args.a / f"ensemble_{head}.pt", X.shape[1])
        ckB, B = dl.carica(ROOT / args.b / f"ensemble_{head}.pt", X.shape[1])
        assert list(ckA["classes"]) == list(hd.classes) == list(ckB["classes"]), head
        t0 = float(ckB["temperature"]); H = hd.classes.index("healthy") if head == "disease" else None
        if args.esperti:
            parte2(head, hd, B, t0, H, ROOT / args.esperti, out)
        else:
            parte1(head, hd, A, B, t0, H, out)
        json.dump(out, open(args.json, "w"), indent=1)
        del hd


if __name__ == "__main__":
    main()
