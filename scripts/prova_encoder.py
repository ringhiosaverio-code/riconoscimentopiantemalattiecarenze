"""Giro BF: quanto aggiunge un encoder aperto (Pl@ntDINO e altri) ai lettori dell'app, sulle nostre foto di campo.

Fasi:
  elenco   sceglie le foto (manifest di campo ricostruito, PlantDoc, PlantWild) e scrive l'ordine di estrazione:
           prima prova e validazione, poi l'addestramento con al massimo CAP foto per classe
  confronta addestra gli stessi lettori dei giri pubblicati (improve_readers.fit, pesi di campo) con ingressi diversi
           e li misura sulle stesse foto di prova

Ingressi: "app" = quello della v32 (DINOv2-S, EfficientNet-B0, BioCLIP 2 x10, Pl@ntNet sintomi x10: 3200 valori);
gli altri aggiungono o sostituiscono un encoder. Le foto sane si contano a parte: il guadagno vale solo se non
aumentano i falsi allarmi. La differenza con "app" è misurata sulle stesse foto, con l'intervallo al 95% ottenuto
ricampionando le foto (bootstrap).

Uso: PYTHONPATH=src python scripts/prova_encoder.py elenco CARTELLA [--cap 60]
     PYTHONPATH=src python scripts/prova_encoder.py confronta CARTELLA --testa disease [--ingressi app app+plantdino]
"""
import argparse
import csv
import json
import random
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_encoder as ee  # noqa: E402
import improve_readers as ir  # noqa: E402
from plantcare import readers as rd  # noqa: E402

SANA = "healthy"


def righe_disponibili():
    """Foto di campo ricostruite + dataset pubblici di campo importati (se ci sono)."""
    rows = []
    for nome in ("manifest_campo.csv", "manifest_pubblici.csv"):
        p = ROOT / "data/processed" / nome
        if p.exists():
            rows += list(csv.DictReader(open(p, encoding="utf-8")))
    viste, out = set(), []
    for r in rows:
        if r["path"] not in viste and (ROOT / "data" / r["path"]).exists():
            viste.add(r["path"])
            out.append(r)
    return out


def elenco(a):
    rows = righe_disponibili()
    rng = random.Random(0)
    gruppi = []
    for split in ("test", "val"):
        mal = [r for r in rows if r["split"] == split and r["disease"]]
        ins = [r for r in rows if r["split"] == split and r["pest"] and not r["disease"]]
        ins = rng.sample(ins, min(len(ins), a.max_insetti))
        gruppi += [mal, ins]
    per_classe = defaultdict(list)
    for r in rows:
        if r["split"] == "train" and (r["disease"] or r["pest"]):
            per_classe[r["disease"] or r["pest"]].append(r)
    capo, resto = [], []
    for c, v in sorted(per_classe.items()):
        v = rng.sample(v, len(v))
        n = a.cap * 10 if c == SANA else a.cap
        capo += v[:n]
        resto += v[n:] if v[0]["disease"] else []
    rng.shuffle(capo)
    rng.shuffle(resto)
    gruppi += [capo, resto]
    dest = Path(a.cartella)
    dest.mkdir(parents=True, exist_ok=True)
    scelte = [r for g in gruppi for r in g]
    with open(dest / "righe.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(scelte[0]))
        w.writeheader()
        w.writerows(scelte)
    (dest / "elenco.txt").write_text("\n".join(r["path"] for r in scelte), encoding="utf-8")
    (dest / "elenco_capo.txt").write_text("\n".join(r["path"] for g in gruppi[:5] for r in g), encoding="utf-8")
    print("gruppi (prova mal., prova ins., val mal., val ins., addestr. con tetto, resto):", [len(g) for g in gruppi])
    print("sane:", Counter(r["split"] for r in scelte if r["disease"] == SANA))
    print("classi malattie:", len({r["disease"] for r in scelte if r["disease"] and r["split"] == "train"}),
          "insetti:", len({r["pest"] for r in scelte if r["pest"] and r["split"] == "train"}))


def unit10(X):
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10


class Caratteristiche:
    """Legge le cache una volta sola e compone gli ingressi per nome (es. "app+plantdino", "app-plantnet")."""

    def __init__(self, cartella, paths):
        self.c, self.paths, self.mem = Path(cartella), paths, {}

    def pezzo(self, nome):
        if nome not in self.mem:
            enc, _, tipo = nome.partition(":")
            if tipo.startswith(("cls", "med")):  # es. bioclip2:cls3 = CLS alla quarta profondità salvata
                X = ee.leggi(self.c / enc, self.paths, tipo[:3])[:, int(tipo[3:])]
            else:
                X = ee.leggi(self.c / enc, self.paths, "g")
            self.mem[nome] = X if nome in ("dinov2s", "effb0") else unit10(X)
        return self.mem[nome]

    def ingresso(self, nome):
        pezzi = []
        for k, t in enumerate(nome.replace("-", "+-").split("+")):
            if t == "app":
                pezzi += ["dinov2s", "effb0", "bioclip2", "plantnet"]
            elif t.startswith("-"):
                pezzi.remove(t[1:])
            elif t:
                pezzi.append(t)
        return np.concatenate([self.pezzo(p) for p in pezzi], 1)


def differenza(ok, ok0, giri=2000):
    """Differenza in punti e intervallo al 95% sulle stesse foto."""
    d = ok.astype(float) - ok0.astype(float)
    if not len(d):
        return None
    g = np.random.default_rng(0)
    b = [d[g.integers(0, len(d), len(d))].mean() for _ in range(giri)]
    return [round(float(100 * v), 2) for v in (d.mean(), np.percentile(b, 2.5), np.percentile(b, 97.5))]


def confronta(a):
    torch.set_num_threads(a.thread)
    rows = [r for r in csv.DictReader(open(Path(a.cartella) / "righe.csv", encoding="utf-8")) if r[a.testa]]
    fatte = None
    for enc in a.servono:
        f = {p for t in (Path(a.cartella) / enc).glob("blocco_*.txt") for p in t.read_text(encoding="utf-8").splitlines()}
        fatte = f if fatte is None else fatte & f
    rows = [r for r in rows if r["path"] in fatte and (not a.fonti or r["source"] in a.fonti)]
    if a.cap:
        rng, viste, tenute = random.Random(1), Counter(), []
        for r in rng.sample(rows, len(rows)):
            tetto = a.cap * 10 if r[a.testa] == SANA else a.cap
            if r["split"] != "train" or viste[r[a.testa]] < tetto:
                viste[r[a.testa]] += r["split"] == "train"
                tenute.append(r)
        rows = tenute
    if a.larga:  # più foto di prova: si misura su prova + validazione, e la validazione si ritaglia dall'addestramento
        rng = random.Random(2)
        for r in rows:
            r["split"] = "test" if r["split"] != "train" else ("val" if rng.random() < 0.1 else "train")
    print(a.testa, "foto:", len(rows), dict(Counter(r["split"] for r in rows)), flush=True)
    car = Caratteristiche(a.cartella, [r["path"] for r in rows])
    ris, prima = {}, None
    for nome in a.ingressi:
        X = car.ingresso(nome)
        hd = rd.prepare_head(rows, X, a.testa)
        ens = [ir.fit(hd, X.shape[1], s, ir.FIELD) for s in range(a.lettori)]
        t = ir.calibrate(ir.probs(ens, hd.X["val"]), hd.y["val"])
        p = F.softmax(ir.probs(ens, hd.X["test"]).clamp_min(1e-9).log() / t, 1)
        pr, y = p.argmax(1).numpy(), hd.y["test"].numpy()
        ok, src = pr == y, np.array(hd.sources["test"])
        r = {"valori": X.shape[1], "classi": len(hd.classes), "n": len(ok), "tutte": round(100 * ok.mean(), 2)}
        if SANA in hd.classes:
            s = hd.classes.index(SANA)
            r["malate"] = round(100 * ok[y != s].mean(), 2)
            r["n_malate"], r["n_sane"] = int((y != s).sum()), int((y == s).sum())
            r["sane_dette_malate"] = round(100 * (pr[y == s] != s).mean(), 2)
            r["malate_dette_sane"] = round(100 * (pr[y != s] == s).mean(), 2)
            # a parità di falsi allarmi: soglia sulla probabilità di "sana" che lascia il 10% di sane dette malate
            ps = p.numpy()[:, s]
            soglia = np.quantile(ps[y == s], 0.10)
            r["malate_perse_al_10%"] = round(100 * (ps[y != s] >= soglia).mean(), 2)
        r["per_fonte"] = {s: [round(100 * ok[src == s].mean(), 1), int((src == s).sum())] for s in sorted(set(src))}
        if prima is None:
            prima = (ok, y)
        else:
            r["diff"] = differenza(ok, prima[0])
            if SANA in hd.classes:
                m = y != hd.classes.index(SANA)
                r["diff_malate"] = differenza(ok[m], prima[0][m])
        ris[nome] = r
        print(f"{a.testa:8s} {nome:40s} {r['tutte']:6.2f} malate {r.get('malate', '-')} sane->malate "
              f"{r.get('sane_dette_malate', '-')} malate->sane {r.get('malate_dette_sane', '-')} "
              f"(al 10%: {r.get('malate_perse_al_10%', '-')}) diff {r.get('diff')} malate {r.get('diff_malate')} "
              f"plantdoc {r['per_fonte'].get('plantdoc', ['-'])[0]}", flush=True)
        if a.out:
            json.dump(ris, open(a.out, "w"), indent=1)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("elenco")
    e.add_argument("cartella")
    e.add_argument("--cap", type=int, default=60)
    e.add_argument("--max-insetti", type=int, default=1800)
    c = sub.add_parser("confronta")
    c.add_argument("cartella")
    c.add_argument("--testa", default="disease")
    c.add_argument("--ingressi", nargs="*", default=["app", "app+plantdino", "app-plantnet+plantdino"])
    c.add_argument("--servono", nargs="*", default=["dinov2s", "effb0", "bioclip2", "plantnet", "plantdino"],
                   help="encoder che devono avere la foto: così tutti gli ingressi si misurano sulle stesse foto")
    c.add_argument("--fonti", nargs="*", default=[], help="solo queste fonti (vuoto = tutte)")
    c.add_argument("--larga", action="store_true", help="misura su prova + validazione (validazione dal 10%% dell'addestramento)")
    c.add_argument("--lettori", type=int, default=3)
    c.add_argument("--cap", type=int, default=0)
    c.add_argument("--thread", type=int, default=4)
    c.add_argument("--out", default="")
    a = ap.parse_args()
    elenco(a) if a.cmd == "elenco" else confronta(a)


if __name__ == "__main__":
    main()
