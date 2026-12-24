"""Continua l'addestramento dei lettori pubblicati con le foto nuove, partendo dal file dell'app (giro BH).

I lettori in PyTorch dei giri passati non ci sono più, ma nel file dell'app ci sono i loro pesi a 8 bit: rimessi in virgola
mobile sono esattamente quelli che l'app usa. Qui si ricompone la testa (allievi, esperti di BioCLIP 2, ramo riaddestrato,
spinta "sana" per coltura) e si va avanti come nel giro AN (§39): pochi passi, tasso basso; sulle foto già note si imitano
le risposte pubblicate (non dimenticare), sulle foto nuove si impara l'etichetta. Peso e velocità dell'app non cambiano.

Una parte delle classi (81 malattie su 202) su questa macchina non ha foto: un aggiornamento potrebbe rovinarle senza che
nessuna misura lo dica. Tre difese:
- i pesi restano legati a quelli di partenza (--ancora);
- per le classi senza foto si inventano esempi: caratteristiche di foto vere, spostate finché il modello pubblicato non
  risponde quella classe (--finte); su questi il lettore aggiornato deve rispondere come prima;
- --nascondi N toglie dall'addestramento N classi che qui hanno foto e misura quanto peggiorano: è la stima di quello che
  succede alle classi senza foto.

Meglio degli esempi inventati sono le foto vere: scripts/ricostruisci_campione.py riporta sulla macchina un campione di quasi
tutte le classi rimaste senza foto (CARTELLA/righe_ritrovate.csv), e allora il peggioramento si misura.

I pesi finali sono la media fra quelli pubblicati e quelli aggiornati (WiSE-FT, Wortsman et al. 2022: stesso peso e stessa
velocità): impara quasi tutto il nuovo e dimentica quasi niente. Quanto pesano gli aggiornati si sceglie sulle foto di
validazione (scegli_media); le foto di prova si guardano una volta sola, con la scelta fatta.

Uso: PYTHONPATH=src python scripts/aggiorna_pubblicati.py controlla CARTELLA PEZZI [--testa disease]
     PYTHONPATH=src python scripts/aggiorna_pubblicati.py aggiorna CARTELLA PEZZI --fonti raccolta_BH --out NUOVI.pt
     PYTHONPATH=src python scripts/aggiorna_pubblicati.py scrivi MODELLO.onnx NUOVO.onnx --out NUOVI.pt
"""
import argparse
import copy
import csv
import json
import random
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
import improve_readers as ir  # noqa: E402
import lettori_pubblicati as lp  # noqa: E402
import prova_aggiunta as pa  # noqa: E402
from plantcare import readers as rd  # noqa: E402

BASE, B2, PN = 1664, 768, 768  # DINOv2-S + EfficientNet, BioCLIP 2, Pl@ntNet
SANA = "healthy"


class Grafo:
    """Quello che serve per ritrovare nel file dell'app i pesi dei lettori e i numeri con cui si uniscono."""

    def __init__(self, f):
        import onnx
        from onnx import numpy_helper as nh
        g = onnx.load(str(f)).graph
        self.nodi = list(g.node)
        self.pesi = {t.name: nh.to_array(t) for t in g.initializer}
        self.pesi.update({n.output[0]: nh.to_array(n.attribute[0].t) for n in g.node if n.op_type == "Constant"})
        self.da = {o: n for n in g.node for o in n.output}

    def monte(self, x):
        """Nomi dei pesi da cui dipende un valore."""
        visti, coda, out = set(), [x], set()
        while coda:
            v = coda.pop()
            if v in visti:
                continue
            visti.add(v)
            if v in self.da and self.da[v].op_type != "Constant":
                coda += list(self.da[v].input)
            elif "heads." in v or "branches." in v:
                out.add(v)
        return out

    def lettore(self, nome):
        def strato(k):
            w = self.pesi[f"{nome}.net.{k}.weight_quantized"].astype(np.float32) * self.pesi[f"{nome}.net.{k}.weight_scale"]
            return torch.from_numpy(w.T.copy()), torch.from_numpy(self.pesi[f"{nome}.net.{k}.bias"].copy())
        (w1, b1), (w4, b4) = strato(1), strato(4)
        r = rd.Reader(w1.shape[1], w4.shape[0], hidden=w1.shape[0])
        st = {"net.0.weight": torch.from_numpy(self.pesi[f"{nome}.net.0.weight"].copy()),
              "net.0.bias": torch.from_numpy(self.pesi[f"{nome}.net.0.bias"].copy()),
              "net.1.weight": w1, "net.1.bias": b1, "net.4.weight": w4, "net.4.bias": b4,
              "temperature": torch.from_numpy(np.ravel(self.pesi.get(f"{nome}.temperature", np.ones(1, np.float32))).copy())}
        r.load_state_dict(st)
        return r.eval()

    def lettori(self, gruppo):
        n = len({k.split(".")[2] for k in self.pesi if k.startswith(gruppo + ".")})
        return nn.ModuleList([self.lettore(f"{gruppo}.{i}") for i in range(n)])

    def per_costante(self, x):
        """(altro ingresso, numero) se x = altro * numero."""
        n = self.da.get(x)
        if n is None or n.op_type != "Mul":
            return None, None
        for a, b in (n.input, n.input[::-1]):
            if b in self.pesi and self.pesi[b].size == 1:
                return a, float(self.pesi[b].ravel()[0])
        return None, None

    def pool(self, testa):
        """Pesi con cui si uniscono allievi ed esperti."""
        for n in self.nodi:
            if n.op_type != "Add":
                continue
            v = {}
            for x in n.input:
                a, w = self.per_costante(x)
                if a:
                    nomi = {".".join(k.split(".")[:2]) for k in self.monte(a) if k.split(".")[1] == testa}
                    if len(nomi) == 1:
                        v[nomi.pop()] = w
            if set(v) == {f"ens_heads.{testa}", f"esp_heads.{testa}"}:
                return v[f"ens_heads.{testa}"], v[f"esp_heads.{testa}"]
        raise ValueError("pool non trovato")

    def ramo(self, n_colture):
        """Spinta "sana" per coltura, classi del ramo unite, loro posto fra le classi dell'app, peso del ramo."""
        d = {}
        for n in self.nodi:
            if n.op_type == "MatMul":
                for x in n.input:
                    if x in self.pesi and self.pesi[x].shape == (n_colture,):
                        d["spinta"] = torch.from_numpy(self.pesi[x].copy())
                    elif x in self.pesi and self.pesi[x].ndim == 2 and "weight" not in x:
                        d["unisci"] = torch.from_numpy(self.pesi[x].copy())
            if n.op_type == "Expand" and n.input[0] in self.pesi:
                d["posto"] = torch.from_numpy(self.pesi[n.input[0]].ravel().copy())
            if n.op_type == "Mul":
                a, w = self.per_costante(n.output[0])
                if a and self.da[a].op_type == "ScatterElements":
                    d["peso"] = w
        assert set(d) == {"spinta", "unisci", "posto", "peso"}, set(d)
        return d


class Testa(nn.Module):
    """La testa delle malattie o degli insetti com'è nell'app; risponde con le probabilità."""

    def __init__(self, g, testa, sana=None, n_colture=56):
        super().__init__()
        self.allievi, self.esperti = g.lettori(f"ens_heads.{testa}"), g.lettori(f"esp_heads.{testa}")
        self.w = g.pool(testa)
        self.sana, self.r, self.ramo = sana, None, None
        if sana is not None:
            self.r, self.ramo = g.ramo(n_colture), g.lettore(f"ft_branches.{testa}.reader")

    def insieme(self, x):
        pa_ = torch.stack([F.softmax(m(x), 1) for m in self.allievi]).mean(0)
        pe_ = torch.stack([F.softmax(m(x[:, BASE:BASE + B2]), 1) for m in self.esperti]).mean(0)
        return F.log_softmax(self.w[0] * pa_.clamp_min(1e-9).log() + self.w[1] * pe_.clamp_min(1e-9).log(), 1)

    def forward(self, x, ramo=None, colture=None):
        lq = self.insieme(x).clamp_min(np.log(1e-9))
        if self.sana is None:
            return lq.exp()
        sp = (colture @ self.r["spinta"])[:, None] * F.one_hot(torch.tensor(self.sana), lq.shape[1])
        pf = (F.softmax(self.ramo(ramo), 1) @ self.r["unisci"]).clamp_min(1e-9).log()
        lf = lq.index_copy(1, self.r["posto"], pf)
        p = F.softmax(lq + sp, 1)
        pm = F.softmax(self.r["peso"] * lf + (1 - self.r["peso"]) * lq + sp, 1)
        return torch.where((p.argmax(1, keepdim=True) == self.sana), p, pm)


def mescola(vecchia, nuova, a):
    """Media dei pesi: a = quanto contano i lettori aggiornati."""
    m, s0, s1 = copy.deepcopy(vecchia), vecchia.state_dict(), nuova.state_dict()
    m.load_state_dict({k: (1 - a) * s0[k] + a * s1[k] if s0[k].is_floating_point() else s0[k] for k in s0})
    return m.eval()


def scegli_media(misure, app, perdita=0.3):
    """Il peso più alto dei lettori aggiornati che sulla validazione non perde sulle foto già note (`perdita` punti al
    massimo, anche sulle classi ritrovate) e non dà più falsi allarmi dell'app."""
    def va(m):
        return (m["vecchie"] >= app["vecchie"] - perdita and m.get("ritrovate", 0) >= app.get("ritrovate", 0) - perdita
                and m["allarmi"] <= app["allarmi"])
    buoni = [a for a, m in misure.items() if va(m)]
    return max(buoni) if buoni else 0.0


@torch.no_grad()
def rispondi(testa, dati, batch=2048):
    testa.eval()
    n = len(dati["x"])
    return torch.cat([testa(dati["x"][i:i + batch], dati["ramo"][i:i + batch], dati["colture"][i:i + batch])
                      for i in range(0, n, batch)])


def dati(cartella, pezzi, paths, thread=4, colture=True):
    """Ingressi dei lettori per un elenco di foto, dalle cache."""
    C = Path(cartella)
    x = [ee.leggi(C / "leggeri", paths, "g"), lp.unit10(ee.leggi(C / "bioclip2", paths, "g")),
         lp.unit10(ee.leggi(C / "plantnet", paths, "g"))]
    d = {"x": torch.from_numpy(np.concatenate(x, 1)), "ramo": torch.from_numpy(ee.leggi(C / "leggeri", paths, "ramo"))}
    if colture:
        d["app"] = {k: torch.from_numpy(v) for k, v in lp.risposte(pezzi, C, paths, thread).items()}
        d["colture"] = d["app"]["plant"]
    return d


def medie(models, x, T=1.0):
    with torch.no_grad():
        p = torch.cat([torch.stack([F.softmax(m(x[i:i + 4096]), 1) for m in models]).mean(0) for i in range(0, len(x), 4096)])
        return p if T == 1 else F.softmax(p.clamp_min(1e-9).log() / T, 1)


def leggi_maestro(f, paths, classi, sana=SANA, T=2.0):
    """Risposte a rotazione di un altro encoder (scripts/prova_gettoni.py --incrocia) sulle foto di addestramento:
    (risposte, posto delle sue classi). Riga di zeri dove non ha risposto. Su "sana" non dice niente: resta all'app."""
    z = torch.load(f, map_location="cpu", weights_only=False)
    pos, dove = {c: i for i, c in enumerate(classi)}, {q: i for i, q in enumerate(z["paths"])}
    k = [i for i, c in enumerate(z["classi"]) if c in pos and c != sana]
    q = torch.zeros(len(paths), len(k))
    con = [i for i, p in enumerate(paths) if p in dove]
    p = F.softmax(z["p"].float()[:, k].clamp_min(1e-9).log() / T, 1)
    q[torch.tensor(con, dtype=torch.long)] = p[torch.tensor([dove[paths[i]] for i in con], dtype=torch.long)]
    return q, torch.tensor([pos[z["classi"][i]] for i in k])


def con_maestro(t, q, voto, peso):
    """Negli obiettivi `t` il maestro sposta solo la parte che va alle classi che conosce, senza cambiarne la somma."""
    g, s = t[:, voto], q.sum(1, keepdim=True)
    m = g.sum(1, keepdim=True)
    t = t.clone()
    t[:, voto] = torch.where(s > 0, (1 - peso) * g + peso * m * q / s.clamp_min(1e-9), g)
    return t


def obiettivi(models, x, y, nuove, classi_lettore, quota=0.8, T=2.0, maestro=None, peso=0.0):
    """Sulle foto note le risposte pubblicate; sulle nuove 0,8 all'etichetta e il resto alle risposte pubblicate. Con un
    maestro (risposte, classi) le risposte pubblicate si mescolano prima con le sue."""
    t = medie(models, x, T)
    if maestro is not None and peso:
        t = con_maestro(t, *maestro, peso)
    t[nuove] = quota * F.one_hot(y[nuove], classi_lettore).float() + (1 - quota) * t[nuove]
    return t


def continua(m, x, y, sw, t, nuove, a, seme, finte=None):
    """Riprende l'addestramento di un lettore (come aggiorna_lettori.aggiorna, con l'ancora e gli esempi finti)."""
    m = copy.deepcopy(m)
    prima = [p.detach().clone() for p in m.parameters()]
    n_cl = t.shape[1]
    conta = torch.bincount(y, minlength=n_cl).float()
    cw = (conta.sum() / conta.clamp(min=1)).sqrt()
    cw = cw / cw[conta > 0].mean()
    opt = torch.optim.AdamW(m.parameters(), lr=a.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=a.epoche)
    g = torch.Generator().manual_seed(seme)
    torch.manual_seed(seme)
    T = 2.0
    i_nuove = nuove.nonzero()[:, 0]
    for _ in range(a.epoche):
        m.train()
        perm = torch.randperm(len(x), generator=g)
        for i in range(0, len(x), 512):
            b = perm[i:i + 512]
            if a.ripeti and len(i_nuove):
                b = torch.cat([b, i_nuove[torch.randint(len(i_nuove), (a.ripeti,), generator=g)]])
            z = m(x[b])
            kd = F.kl_div(F.log_softmax(z / T, 1), t[b], reduction="none").sum(1) * T * T
            ce = F.cross_entropy(z, y[b], weight=cw, label_smoothing=0.05, reduction="none")
            loss = ((a.alfa * kd + (1 - a.alfa) * ce) * sw[b]).mean()
            if finte is not None:
                j = torch.randint(len(finte[0]), (128,), generator=g)
                loss = loss + a.peso_finte * F.kl_div(F.log_softmax(m(finte[0][j]) / T, 1), finte[1][j],
                                                      reduction="batchmean") * T * T
            if a.ancora:
                loss = loss + a.ancora * sum(((p - q) ** 2).sum() for p, q in zip(m.parameters(), prima))
            opt.zero_grad()
            loss.backward()
            opt.step()
        sched.step()
    return m.eval()


def inventa(models, x, classi, quante=48, passi=40, passo=0.03, seme=0):
    """Esempi per le classi senza foto: caratteristiche di foto vere spostate verso la classe secondo il modello
    pubblicato, finché la dà per molto probabile. Restituisce (ingressi, risposte pubblicate a T=2)."""
    g = torch.Generator().manual_seed(seme)
    y = torch.tensor(classi).repeat_interleave(quante)
    v = x[torch.randint(len(x), (len(y),), generator=g)].clone().requires_grad_(True)
    scala = x.std(0, keepdim=True).clamp_min(1e-4)
    for _ in range(passi):
        l = sum(F.log_softmax(m(v), 1) for m in models) / len(models)
        d, = torch.autograd.grad(l.gather(1, y[:, None]).sum(), v)
        with torch.no_grad():
            fermi = l.gather(1, y[:, None]).exp() > 0.9
            v += passo * scala * (d * scala).sign() * (~fermi)
    v = v.detach()
    p = medie(models, v)
    print(f"  esempi inventati: {len(y)}, classe giusta nel {100 * float((p.argmax(1) == y).float().mean()):.0f}%", flush=True)
    return v, medie(models, v, 2.0)


def scrivi(modello, nuovi, dest):
    """Mette i pesi aggiornati nel file dell'app al posto dei vecchi, ridotti a 8 bit allo stesso modo (per uscita)."""
    import onnx
    from onnx import numpy_helper as nh
    m = onnx.load(str(modello))
    pesi, n = {t.name: t for t in m.graph.initializer}, 0
    for d in nuovi:
        gruppi = {"allievi": f"ens_heads.{d['testa']}", "esperti": f"esp_heads.{d['testa']}",
                  "ramo": f"ft_branches.{d['testa']}.reader"}
        for k, v in d["stato"].items():
            gruppo, resto = k.split(".", 1)
            nome, v = f"{gruppi[gruppo]}.{resto}", v.numpy()
            if resto.endswith(("net.1.weight", "net.4.weight")):
                w = v.T
                scala = np.maximum(np.abs(w).max(0), 1e-8).astype(np.float32) / 127
                q = np.clip(np.round(w / scala), -127, 127).astype(np.int8)
                assert not np.any(nh.to_array(pesi[f"{nome}_zero_point"])), nome
                voci = {f"{nome}_quantized": q, f"{nome}_scale": scala}
            elif resto.endswith("temperature"):
                continue
            else:
                voci = {nome: v.astype(np.float32)}
            for a, b in voci.items():
                vecchio = nh.to_array(pesi[a])
                assert vecchio.shape == b.shape and vecchio.dtype == b.dtype, (a, vecchio.shape, b.shape)
                pesi[a].CopyFrom(nh.from_array(np.ascontiguousarray(b), a))
                n += 1
    onnx.save(m, str(dest))
    print("scritti", n, "gruppi di pesi;", round(Path(dest).stat().st_size / 1e6, 1), "MB, erano",
          round(Path(modello).stat().st_size / 1e6, 1))


class Prove:
    """Foto di prova: test di campo di prima, banchi, e foto della raccolta BH guardate a vista."""

    def __init__(self, cartella, pezzi, testa, V, S, giudizi="", thread=4, con_val=False):
        C = Path(cartella)
        pos = {c: i for i, c in enumerate(V)}
        app = set.intersection(*[pa.fatte(C, e) for e in ("leggeri", "bioclip2", "plantnet")])
        R = [r for r in righe(C) if r[testa]]
        for r in R:
            r[testa] = S.get(r[testa], r[testa])
        buone = None
        if giudizi:
            from raccolta_inat import leggi_giudizi
            buone = set(leggi_giudizi(giudizi)[0])
        tieni = [r for r in R if r["split"] in (("val", "test") if con_val else ("test",)) and r["path"] in app]
        if testa == "disease" and buone is not None:
            tieni = [r for r in tieni if r["split"] != "test" or r["source"] != "raccolta_BH" or r["path"] in buone]
        self.fuori = [r for r in tieni if r[testa] not in pos]  # classi che l'app non ha
        self.righe = [r for r in tieni if r[testa] in pos]
        self.banchi = [b for b in pa.banchi(testa, S) if b[0] in app]
        self.paths = [r["path"] for r in self.righe] + [b[0] for b in self.banchi]
        self.y = np.array([pos[r[testa]] for r in self.righe])
        self.src = np.array([r["source"] for r in self.righe])
        self.split = np.array([r["split"] for r in self.righe])
        self.gruppo = np.array([r["gruppo"] for r in self.righe])
        self.V, self.sana = V, pos.get(SANA)
        self.dati = dati(C, pezzi, self.paths, thread)
        self.p0 = self.dati["app"][testa].numpy()

    def misura(self, p, dettagli=()):
        n, te = len(self.y), self.split == "test"
        pr, pr0 = p[:n].argmax(1), self.p0[:n].argmax(1)
        ok, ok0 = pr == self.y, pr0 == self.y
        bh, v = te & (self.gruppo == "nuove"), te & (self.gruppo == "vecchie")
        r = {}
        for nome, m in (("prova", v), ("nuove", bh), ("ritrovate", te & (self.gruppo == "ritrovate"))):
            if m.any():
                r[nome] = round(100 * ok[m].mean(), 2)
                r[f"{nome}_diff"] = [round(100 * (ok[m].mean() - ok0[m].mean()), 2), int((ok & ~ok0)[m].sum()), int((ok0 & ~ok)[m].sum())]
                if nome != "prova":
                    r[f"{nome}_per_classe"] = round(float(np.mean([100 * ok[m & (self.y == c)].mean() for c in set(self.y[m])])), 2)
        if self.sana is not None:
            s = self.y == self.sana
            r["falsi_allarmi"], r["dette_sane"] = int((pr[v & s] != self.sana).sum()), int((pr[v & ~s] == self.sana).sum())
        r["ece"] = round(100 * pa.expected_calibration_error(p[:n][v], self.y[v]), 2)
        r["per_fonte"] = {f: round(100 * float(ok[v & (self.src == f)].mean()), 1) for f in sorted(set(self.src[v]))}
        q, b = p[n:].argmax(1), {}
        for i, (_, gruppo, vere) in enumerate(self.banchi):
            k = gruppo if gruppo.startswith("banco_") else "casi"
            b.setdefault(k, [0, 0])
            b[k][0] += self.V[q[i]] in vere
            b[k][1] += 1
        r["banchi"] = {k.replace("banco_", ""): f"{x}/{y}" for k, (x, y) in b.items()}
        if dettagli:
            r["classi"] = {c.split(":")[-1][:18]: [int(ok[m].sum()), int(m.sum())] for c in dettagli
                           for m in [te & (self.y == self.V.index(c))]}
        return r


    def validazione(self, p):
        """Misure per scegliere: sulle foto di validazione, mai usate né per i pesi né per i risultati."""
        n, va = len(self.y), self.split == "val"
        pr, s = p[:n].argmax(1), self.y == self.sana if self.sana is not None else np.zeros(len(self.y), bool)
        ok, r = pr == self.y, {}
        for g in ("vecchie", "nuove", "ritrovate"):
            m = va & (self.gruppo == g)
            if m.any():
                r[g] = round(100 * float(ok[m].mean()), 2)
                r[f"{g}_per_classe"] = round(100 * float(np.mean([ok[m & (self.y == c)].mean() for c in set(self.y[m])])), 2)
        r["allarmi"], r["perse"] = int((pr[va & s] != self.sana).sum()), int((pr[va & ~s] == self.sana).sum())
        return r


def righe(cartella):
    """Righe di CARTELLA/righe.csv e, se c'è, righe_ritrovate.csv (campione delle classi rimaste senza foto), con il gruppo."""
    C, out = Path(cartella), []
    for f in ("righe.csv", "righe_ritrovate.csv"):
        if (C / f).exists():
            with open(C / f, encoding="utf-8") as fh:
                out += [{**r, "gruppo": "ritrovate" if f != "righe.csv" else "nuove" if r["source"] == "raccolta_BH" else "vecchie"}
                        for r in csv.DictReader(fh)]
    return out


def righe_addestramento(cartella, testa, V, S, senza_classi=(), senza_fonti=()):
    C, pos = Path(cartella), set(V)
    ha = set.intersection(*[pa.fatte(C, e) for e in ("leggeri", "bioclip2", "plantnet")])
    out = []
    for r in righe(C):
        c = S.get(r[testa], r[testa])
        if r["split"] == "train" and c in pos and r["path"] in ha and r["source"] not in senza_fonti:
            if c in senza_classi and r["source"] not in ("raccolta_BH",):
                continue
            out.append({**r, testa: c})
    return out


def vocabolario(testa):
    S = pa.sinonimi(testa)
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    V = [S.get(c["label"], c["label"]) for c in R[testa]["classes"]]
    return V, S, len(R["plant"]["classes"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cosa", choices=["controlla", "aggiorna", "scrivi"])
    ap.add_argument("cartella", help="cache delle caratteristiche con righe.csv (con scrivi: modello di partenza)")
    ap.add_argument("pezzi", help="modello dell'app tagliato da lettori_pubblicati.py (con scrivi: modello nuovo)")
    ap.add_argument("--testa", default="disease", choices=["disease", "pest"])
    ap.add_argument("--fonti", nargs="*", default=["raccolta_BH"], help="fonti che contano come foto nuove")
    ap.add_argument("--giudizi", default=str(ROOT / "configs/verificate/giudizi_BH.json"))
    ap.add_argument("--epoche", type=int, default=6)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--alfa", type=float, default=0.7, help="quanto conta imitare gli obiettivi rispetto all'etichetta")
    ap.add_argument("--ripeti", type=int, default=0, help="foto nuove aggiunte a ogni gruppo di 512")
    ap.add_argument("--ancora", type=float, default=0.0, help="forza che tiene i pesi vicini a quelli pubblicati")
    ap.add_argument("--finte", type=int, default=0, help="esempi inventati per ogni classe senza foto")
    ap.add_argument("--peso-finte", type=float, default=0.3)
    ap.add_argument("--nascondi", type=int, default=0, help="classi con foto da trattare come se non ne avessero")
    ap.add_argument("--maestro", default="", help="risposte di un altro encoder sulle foto di addestramento (prova_gettoni.py --incrocia)")
    ap.add_argument("--peso-maestro", type=float, default=0.3)
    ap.add_argument("--media", type=float, default=None, help="peso dei lettori aggiornati (predefinito: scelto sulla validazione)")
    ap.add_argument("--senza-classi", nargs="*", default=[])
    ap.add_argument("--dettagli", nargs="*", default=[])
    ap.add_argument("--thread", type=int, default=4)
    ap.add_argument("--out", nargs="*", default=[], help="pesi aggiornati: da salvare, o da mettere nel modello (scrivi)")
    a = ap.parse_args()
    if a.cosa == "scrivi":
        return scrivi(a.cartella, [torch.load(f, map_location="cpu", weights_only=False) for f in a.out], a.pezzi)
    torch.set_num_threads(a.thread)
    V, S, n_col = vocabolario(a.testa)
    testa = Testa(Grafo(Path(a.pezzi) / "lettori.onnx"), a.testa, V.index(SANA) if SANA in V else None, n_col)
    P = Prove(a.cartella, a.pezzi, a.testa, V, S, a.giudizi if Path(a.giudizi).exists() else "", a.thread, con_val=True)
    p = rispondi(testa, P.dati).numpy()
    print(f"foto di prova {len(P.righe)}, banchi {len(P.banchi)}; stessa risposta dell'app sul "
          f"{100 * (p.argmax(1) == P.p0.argmax(1)).mean():.2f}% (scarto medio {np.abs(p - P.p0).max(1).mean():.4f})", flush=True)
    print("app       ", json.dumps(P.misura(P.p0, a.dettagli), ensure_ascii=False), flush=True)
    if a.cosa == "controlla":
        print("ricomposta", json.dumps(P.misura(p, a.dettagli), ensure_ascii=False), flush=True)
        return
    R = righe_addestramento(a.cartella, a.testa, V, S, a.senza_classi)
    nascoste = []
    if a.nascondi:
        te = P.split == "test"
        ha_nuove = {r[a.testa] for r in R if r["source"] in a.fonti}
        possibili = [c for i, c in enumerate(V) if c != SANA and c not in ha_nuove and (te & (P.y == i)).sum() >= 8]
        nascoste = random.Random(0).sample(possibili, min(a.nascondi, len(possibili)))
        R = [r for r in R if r[a.testa] not in nascoste]
    y = torch.tensor([V.index(r[a.testa]) for r in R])
    nuove = torch.tensor([r["source"] in a.fonti for r in R])
    sw = torch.tensor([ir.FIELD.get(r["source"], 1.0) for r in R])
    D = dati(a.cartella, a.pezzi, [r["path"] for r in R], a.thread, colture=False)
    senza = sorted(set(range(len(V))) - set(y.tolist()))
    print(f"addestramento {len(R)} foto, nuove {int(nuove.sum())}, classi senza foto {len(senza)}, nascoste {len(nascoste)}", flush=True)
    maestro = leggi_maestro(a.maestro, [r["path"] for r in R], V) if a.maestro else None
    if maestro:
        print(f"maestro: risposte per {int((maestro[0].sum(1) > 0).sum())} foto, {len(maestro[1])} classi", flush=True)
    nuova, t0 = copy.deepcopy(testa), time.time()
    gruppi = [("allievi", D["x"], None), ("esperti", D["x"][:, BASE:BASE + B2].contiguous(), None)]
    if testa.ramo is not None:
        gruppi.append(("ramo", D["ramo"], testa.r))
    for nome, x, r in gruppi:
        ms = [testa.ramo] if nome == "ramo" else list(getattr(testa, nome))
        yy, nn_, sws, senza_, xx, mm = y, nuove, sw, senza, x, maestro
        if r is not None:  # il ramo ha le sue classi: quelle che non conosce non le può imparare
            di = {int(r["posto"][j]): i for i, j in enumerate(r["unisci"].argmax(1).tolist())}
            m = torch.tensor([int(v) in di for v in y])
            yy, nn_, sws, xx = torch.tensor([di[int(v)] for v in y[m]]), nuove[m], sw[m], x[m]
            senza_ = sorted(set(range(r["unisci"].shape[0])) - set(yy.tolist()))
            if maestro:
                k = torch.tensor([int(v) in di for v in maestro[1]])
                mm = maestro[0][m][:, k], torch.tensor([di[int(v)] for v in maestro[1][k]])
        t = obiettivi(ms, xx, yy, nn_, r["unisci"].shape[0] if r is not None else len(V), maestro=mm, peso=a.peso_maestro)
        finte = inventa(ms, xx, senza_, a.finte) if a.finte and senza_ else None
        nuovi = [continua(m_, xx, yy, sws, t, nn_, a, k, finte) for k, m_ in enumerate(ms)]
        if nome == "ramo":
            nuova.ramo = nuovi[0]
        else:
            setattr(nuova, nome, nn.ModuleList(nuovi))
        print(f"  {nome} in {time.time() - t0:.0f} s", flush=True)
    app, misure = P.validazione(P.p0), {}
    print("validazione, app ", json.dumps(app), flush=True)
    for k in (0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1.0):
        misure[k] = P.validazione(rispondi(mescola(testa, nuova, k), P.dati).numpy())
        print(f"validazione, {k:.1f} ", json.dumps(misure[k]), flush=True)
    media = a.media if a.media is not None else scegli_media(misure, app)
    print("peso dei lettori aggiornati:", media, flush=True)
    nuova = mescola(testa, nuova, media)
    pn = rispondi(nuova, P.dati).numpy()
    print("aggiornata", json.dumps(P.misura(pn, a.dettagli), ensure_ascii=False), flush=True)
    if nascoste:
        m = np.isin(P.y, [V.index(c) for c in nascoste]) & (P.split == "test")
        k = len(P.y)
        print(f"classi nascoste ({len(nascoste)}, {int(m.sum())} foto): prima {100 * (P.p0[:k].argmax(1) == P.y)[m].mean():.1f}, "
              f"dopo {100 * (pn[:k].argmax(1) == P.y)[m].mean():.1f}", flush=True)
    if a.out:
        torch.save({"testa": a.testa, "classi": V, "stato": nuova.state_dict(), "opzioni": {**vars(a), "media": media}, "nascoste": nascoste}, a.out[0])


if __name__ == "__main__":
    main()
