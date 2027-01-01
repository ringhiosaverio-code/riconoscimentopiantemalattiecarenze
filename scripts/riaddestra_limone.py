"""Riaddestra i lettori di malattie e carenze dopo il controllo a vista delle foto di limone (giro BM, 1 gennaio 2027).

La raccolta «lemon leaf disease» aveva classi che non mostrano il sintomo dichiarato (configs/correzioni_etichette.yaml,
"regole" e voci foto per foto). Si parte dal lettore pubblicato, come in aggiorna_pubblicati.py: sulle foto in cache imita
le sue risposte senza le classi spente, sulle foto di limone ricontrollate impara l'etichetta giusta, sulle foglie
rosicchiate dimentica il disturbo nutrizionale. Le classi imparate solo da foto sbagliate restano nel lettore (il file ha
la stessa forma) ma l'app le spegne con una spinta di -30 (configs/spinte_classi.yaml).

Lettore delle carenze (--testa deficiency): le foglie rosicchiate erano tutte «sintomi di carenza»; qui diventano
«nessun disturbo nutrizionale». Sulle altre foto in cache il lettore imita sé stesso.

Uso: PYTHONPATH=src python scripts/riaddestra_limone.py CACHE PEZZI --out nuovi.pt [--testa deficiency] [--ripeti 24]
     (CACHE e PEZZI come in aggiorna_pubblicati.py; in CACHE servono anche le foto di data/external/images/agml_lemon e,
     per le carenze, le foto con una carenza di data/external/images)
"""
import argparse
import csv
import gzip
import json
import math
import sys
import tempfile
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "src"))
import aggiorna_pubblicati as ag  # noqa: E402
import improve_readers as ir  # noqa: E402
from plantcare.data.importers import applica_correzioni  # noqa: E402
from plantcare.data.pipeline import MANIFEST_COLUMNS  # noqa: E402

# classi imparate da foto che non mostrano il sintomo: l'app non le propone più
SPENTE = ("agml_lemon:Bacterial Blight", "agml_lemon:Curl Virus", "agml_lemon:Spider Mites", "citrus_anthracnose")
NUTRIZIONE = "disturbo_nutrizionale"
SPINTA_FUMAGGINE = {"agml_lemon:Sooty Mould": 2.0}  # quella già nell'app
SPENTA = -30.0
ROSURE = "agml_tom2024:caterpillar-p"  # «bruchi e altre rosure»: dove vanno le foglie rosicchiate (--rosicchiate rosure)


def spingi(p, V, spinte):
    """Come Domande.spingi dell'app."""
    f = np.ones(p.shape[1], np.float32)
    for k, v in spinte.items():
        f[V.index(k)] = math.exp(v)
    q = p * f
    return q / q.sum(1, keepdims=True)


def limone():
    """(foto della raccolta con le etichette corrette, foglie rosicchiate che la raccolta chiamava carenza)."""
    with gzip.open(ROOT / "data/elenchi/manifest_v2_S.csv.gz", "rt", encoding="utf-8") as fh:
        righe = [r for r in csv.DictReader(fh) if "/agml_lemon/" in "/" + r["path"]]
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "limone.csv"
        with open(f, "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=MANIFEST_COLUMNS)
            w.writeheader()
            w.writerows({k: r.get(k, "") for k in MANIFEST_COLUMNS} for r in righe)
        print("limone: etichette corrette, foto tolte:", applica_correzioni(f), flush=True)
        with open(f, encoding="utf-8") as fh:
            corrette = list(csv.DictReader(fh))
    return corrette, [r for r in righe if r["disease"] == NUTRIZIONE]


def giuste(p, righe, V):
    """Percentuale di risposte giuste, in tutto e per classe."""
    y = np.array([V.index(r["disease"]) for r in righe])
    ok = p.argmax(1) == y
    per = {V[c].split(":")[-1]: f"{int(ok[y == c].sum())}/{int((y == c).sum())}" for c in sorted(set(y.tolist()))}
    return round(100 * float(ok.mean()), 2), per


def risposte_viste(p, V, n=5):
    q = np.bincount(p.argmax(1), minlength=len(V))
    return {V[i].split(":")[-1]: int(q[i]) for i in np.argsort(q)[::-1][:n] if q[i]}


def obiettivi(models, x, y, nuove, rosicchiate, via, via_rosicchiate, n_classi, quota=0.8, T=2.0):
    """Risposte pubblicate senza le classi `via` (e senza `via_rosicchiate` per le foglie rosicchiate); sulle foto
    ricontrollate 0,8 va all'etichetta."""
    t = ag.medie(models, x, T)
    t[:, via] = 0
    parte = t[rosicchiate]
    parte[:, via_rosicchiate] = 0
    t[rosicchiate] = parte
    t = t / t.sum(1, keepdim=True).clamp_min(1e-9)
    t[nuove] = quota * F.one_hot(y[nuove], n_classi).float() + (1 - quota) * t[nuove]
    return t


NESSUN = "nessun_disturbo_nutrizionale"


def carenze(a):
    """Lettore delle carenze: 3 lettori sull'ingresso completo, uniti con la media e una temperatura."""
    lab = [c["label"] for c in json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))["deficiency"]["classes"]]
    g = ag.Grafo(Path(a.pezzi) / "lettori.onnx")
    vecchi = g.lettori("ens_heads.deficiency")
    T_app = float(g.pesi[g.da[g.da["deficiency"].input[0]].input[1]])  # temperatura sull'unione (prima del softmax)

    def risposte(ms, x):
        return F.softmax(ag.medie(ms, x).clamp_min(1e-9).log() / T_app, 1).numpy()

    ha = set.intersection(*[ag.pa.fatte(a.cartella, e) for e in ("leggeri", "bioclip2", "plantnet")])
    with gzip.open(ROOT / "data/elenchi/manifest_v2_S.csv.gz", "rt", encoding="utf-8") as fh:
        righe = [r for r in csv.DictReader(fh) if r["deficiency"] and r["path"] in ha]
    foglie = {r["path"] for r in righe if "/agml_lemon/" in "/" + r["path"] and r["disease"] == NUTRIZIONE}
    for r in righe:
        if r["path"] in foglie:
            r["deficiency"] = NESSUN  # foglie rosicchiate, non una carenza
    altre = [r for r in ag.righe(a.cartella) if r["split"] == "train" and not r["deficiency"] and r["path"] in ha]
    tr = [r for r in righe if r["split"] == "train"]
    ev = {s: [r for r in righe if r["split"] == s] for s in ("val", "test")}
    paths = [r["path"] for r in tr + altre]
    x = ag.dati(a.cartella, a.pezzi, paths, a.thread, colture=False)["x"]
    xe = {s: ag.dati(a.cartella, a.pezzi, [r["path"] for r in ev[s]], a.thread) for s in ev}
    for s in ev:
        scarto = np.abs(risposte(vecchi, xe[s]["x"]) - xe[s]["app"]["deficiency"].numpy()).max(1).mean()
        print(f"{s}: {len(ev[s])} foto, scarto dalle risposte dell'app {scarto:.4f}", flush=True)
    print(f"addestramento: {len(tr)} foto con carenza ({len(foglie & set(paths))} foglie rosicchiate), "
          f"{len(altre)} altre in cache", flush=True)

    t = ag.medie(vecchi, x, 2.0)
    nuove = torch.tensor([r["path"] in foglie for r in tr] + [False] * len(altre))
    y = torch.tensor([lab.index(r["deficiency"]) for r in tr]
                     + t[len(tr):].argmax(1).tolist())
    t[nuove] = 0.8 * F.one_hot(y[nuove], len(lab)).float() + 0.2 * t[nuove]
    sw = torch.tensor([ir.FIELD.get(r["source"], 1.0) for r in tr + altre])
    nuovi = nn.ModuleList([ag.continua(m, x, y, sw, t, nuove, a, k) for k, m in enumerate(vecchi)])

    def misura(p, rr):
        y_ = np.array([lab.index(r["deficiency"]) for r in rr])
        rosicchiate = np.array([r["path"] in foglie for r in rr])
        ok, m = p.argmax(1) == y_, ~rosicchiate
        per_fonte = {s: round(100 * float(ok[m & np.array([r["source"] == s for r in rr])].mean()), 1)
                     for s in sorted({r["source"] for r, k in zip(rr, m) if k})}
        vere = m & (y_ != lab.index(NESSUN))  # carenze vere: quante si riconoscono
        return {"altre": round(100 * float(ok[m].mean()), 2), "carenze_vere": f"{int(ok[vere].sum())}/{int(vere.sum())}",
                "per_fonte": per_fonte, "rosicchiate_ok": f"{int(ok[rosicchiate].sum())}/{int(rosicchiate.sum())}",
                "rosicchiate": risposte_viste(p[rosicchiate], lab, 3)}

    base = misura(risposte(vecchi, xe["val"]["x"]), ev["val"])
    print("validazione, app ", json.dumps(base, ensure_ascii=False), flush=True)
    scelte = {}
    for k in (0.3, 0.5, 0.7, 0.85, 1.0):
        scelte[k] = misura(risposte(ag.mescola(vecchi, nuovi, k), xe["val"]["x"]), ev["val"])
        print(f"validazione {k:.2f} ", json.dumps(scelte[k], ensure_ascii=False), flush=True)

    def giuste_rosicchiate(m):
        return int(m["rosicchiate_ok"].split("/")[0])

    buone = [k for k, m in scelte.items() if m["altre"] >= base["altre"] - 0.3
             and int(m["carenze_vere"].split("/")[0]) >= int(base["carenze_vere"].split("/")[0])]
    media = max(buone, key=lambda k: (giuste_rosicchiate(scelte[k]), -k)) if buone else 0.0
    print("peso dei lettori aggiornati:", media, flush=True)
    nuovi = ag.mescola(vecchi, nuovi, media)
    for nome, ms in (("app oggi", vecchi), ("aggiornato", nuovi)):
        print(f"prova, {nome:10s}", json.dumps(misura(risposte(ms, xe["test"]["x"]), ev["test"]), ensure_ascii=False), flush=True)
    torch.save({"testa": "deficiency", "classi": lab, "stato": nn.ModuleDict({"allievi": nuovi}).state_dict(),
                "opzioni": {**vars(a), "media": media}, "nascoste": []}, a.out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cartella")
    ap.add_argument("pezzi")
    ap.add_argument("--out", required=True)
    ap.add_argument("--epoche", type=int, default=6)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--alfa", type=float, default=0.7)
    ap.add_argument("--ripeti", type=int, default=24, help="foto di limone ricontrollate aggiunte a ogni gruppo di 512")
    ap.add_argument("--ancora", type=float, default=0.0)
    ap.add_argument("--peso-finte", type=float, default=0.3)
    ap.add_argument("--thread", type=int, default=4)
    ap.add_argument("--testa", default="disease", choices=["disease", "deficiency"])
    ap.add_argument("--rosicchiate", default="rosure", choices=["rosure", "sane", "dimentica"],
                    help="foglie rosicchiate: insegnate come rosure da insetti, come sane, o solo tolto il disturbo nutrizionale")
    a = ap.parse_args()
    torch.set_num_threads(a.thread)
    if a.testa == "deficiency":
        return carenze(a)
    V, S, n_col = ag.vocabolario("disease")
    testa = ag.Testa(ag.Grafo(Path(a.pezzi) / "lettori.onnx"), "disease", V.index(ag.SANA), n_col)
    P = ag.Prove(a.cartella, a.pezzi, "disease", V, S, str(ROOT / "configs/verificate/giudizi_BH.json"), a.thread, con_val=True)
    spente = {c: SPENTA for c in SPENTE}
    nuove_spinte = {**SPINTA_FUMAGGINE, **spente}
    pubblicato = P.p0
    oggi = spingi(pubblicato, V, SPINTA_FUMAGGINE)
    senza = spingi(pubblicato, V, nuove_spinte)
    P.p0 = oggi  # le differenze si misurano contro l'app di oggi
    dettagli = ["agml_lemon:Citrus Canker", "agml_lemon:Sooty Mould", "agml_citrusuat:Citrus_leafminer", NUTRIZIONE]
    print("app oggi          ", json.dumps(P.misura(oggi, dettagli), ensure_ascii=False), flush=True)
    print("classi spente     ", json.dumps(P.misura(senza, dettagli), ensure_ascii=False), flush=True)

    corrette, foglie = limone()
    prova = {s: [r for r in corrette if r["split"] == s and r["disease"] in V] for s in ("val", "test")}
    foglie_prova = [r for r in foglie if r["split"] in ("val", "test")]
    dati_prova = {s: ag.dati(a.cartella, a.pezzi, [r["path"] for r in prova[s]], a.thread) for s in prova}
    dati_foglie = ag.dati(a.cartella, a.pezzi, [r["path"] for r in foglie_prova], a.thread)
    base_val = P.validazione(senza)
    for s in prova:
        p0 = dati_prova[s]["app"]["disease"].numpy()
        print(f"limone {s}: oggi", *giuste(spingi(p0, V, SPINTA_FUMAGGINE), prova[s], V), flush=True)
        print(f"limone {s}: spente", *giuste(spingi(p0, V, nuove_spinte), prova[s], V), flush=True)
    p0 = dati_foglie["app"]["disease"].numpy()
    print("foglie rosicchiate oggi  ", risposte_viste(spingi(p0, V, SPINTA_FUMAGGINE), V), flush=True)
    print("foglie rosicchiate spente", risposte_viste(spingi(p0, V, nuove_spinte), V), flush=True)

    R = [r for r in ag.righe_addestramento(a.cartella, "disease", V, S) if r["disease"] not in SPENTE]
    L = [r for r in corrette if r["split"] == "train" and r["disease"] in V]
    U = [r for r in foglie if r["split"] == "train"]
    righe = R + L + U
    sana = V.index(ag.SANA)
    meta = V.index(ROSURE) if a.rosicchiate == "rosure" else sana  # cosa imparare sulle rosicchiate
    y = torch.tensor([V.index(r["disease"]) for r in R + L] + [meta] * len(U))
    insegna = a.rosicchiate != "dimentica"
    nuove = torch.tensor([False] * len(R) + [True] * len(L) + [insegna] * len(U))
    rosicchiate = torch.tensor([False] * (len(R) + len(L)) + [True] * len(U))
    sw = torch.tensor([ir.FIELD.get(r["source"], 1.0) for r in righe])
    D = ag.dati(a.cartella, a.pezzi, [r["path"] for r in righe], a.thread, colture=False)
    print(f"addestramento: {len(R)} in cache, {len(L)} di limone ricontrollate, {len(U)} foglie rosicchiate", flush=True)
    via = [V.index(c) for c in SPENTE]
    nuova = ag.copy.deepcopy(testa)
    for nome, x, r in (("allievi", D["x"], None), ("esperti", D["x"][:, ag.BASE:ag.BASE + ag.B2].contiguous(), None),
                       ("ramo", D["ramo"], testa.r)):
        ms = [testa.ramo] if nome == "ramo" else list(getattr(testa, nome))
        yy, nn_, rr, sws, xx, v, vr, n_cl = y, nuove, rosicchiate, sw, x, via, [V.index(NUTRIZIONE)], len(V)
        if r is not None:  # il ramo ha le sue classi
            di = {int(r["posto"][j]): i for i, j in enumerate(r["unisci"].argmax(1).tolist())}
            m = torch.tensor([int(k) in di for k in y])
            yy, nn_, rr, sws, xx = torch.tensor([di[int(k)] for k in y[m]]), nuove[m], rosicchiate[m], sw[m], x[m]
            v, vr, n_cl = [di[k] for k in via if k in di], [di[k] for k in vr if k in di], r["unisci"].shape[0]
        t = obiettivi(ms, xx, yy, nn_, rr, v, vr, n_cl)
        if not insegna:
            yy = yy.clone()
            yy[rr] = t[rr].argmax(1)
        nuovi = [ag.continua(m_, xx, yy, sws, t, nn_, a, k) for k, m_ in enumerate(ms)]
        if nome == "ramo":
            nuova.ramo = nuovi[0]
        else:
            setattr(nuova, nome, nn.ModuleList(nuovi))
        print("  addestrati", nome, flush=True)

    scelte = {}
    for k in (0.3, 0.5, 0.7, 0.85, 1.0):
        m_ = ag.mescola(testa, nuova, k)
        val = P.validazione(spingi(ag.rispondi(m_, P.dati).numpy(), V, nuove_spinte))
        lim, _ = giuste(spingi(ag.rispondi(m_, dati_prova["val"]).numpy(), V, nuove_spinte), prova["val"], V)
        pf = spingi(ag.rispondi(m_, dati_foglie).numpy(), V, nuove_spinte)
        fog = risposte_viste(pf, V)
        print(f"validazione {k:.2f}: {json.dumps(val)} limone {lim} rosicchiate {fog}", flush=True)
        scelte[k] = (val, lim, int((pf.argmax(1) == meta).sum()))
    print("validazione base  :", json.dumps(base_val), flush=True)
    buone = [k for k, (val, _, _) in scelte.items() if val["vecchie"] >= base_val["vecchie"] - 0.3
             and val["allarmi"] <= base_val["allarmi"] and val["perse"] <= base_val["perse"]]
    # prima le foto di limone ricontrollate, poi le rosicchiate che vanno dove si vuole
    media = max(buone, key=lambda k: (scelte[k][1], scelte[k][2], -k)) if buone else 0.0
    print("peso dei lettori aggiornati:", media, flush=True)
    nuova = ag.mescola(testa, nuova, media)
    pn = spingi(ag.rispondi(nuova, P.dati).numpy(), V, nuove_spinte)
    print("aggiornata        ", json.dumps(P.misura(pn, dettagli), ensure_ascii=False), flush=True)
    print("limone test: nuova", *giuste(spingi(ag.rispondi(nuova, dati_prova["test"]).numpy(), V, nuove_spinte), prova["test"], V),
          flush=True)
    print("foglie rosicchiate nuova ", risposte_viste(spingi(ag.rispondi(nuova, dati_foglie).numpy(), V, nuove_spinte), V),
          flush=True)
    torch.save({"testa": "disease", "classi": V, "stato": nuova.state_dict(), "opzioni": {**vars(a), "media": media},
                "nascoste": []}, a.out)


if __name__ == "__main__":
    main()
