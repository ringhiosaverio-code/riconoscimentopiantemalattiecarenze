"""Lettore supplementare per le colture nuove (giro BI): ortaggi e legumi che il modello dell'app non conosce.

Il modello pubblicato (56 colture) non cambia, e nessuno deve riscaricarlo: l'app sa già calcolare l'impronta BioCLIP 2 di
ogni foto (è l'uscita "bioclip2" che usa per le specie dal nome, §51). Qui si addestra sopra quell'impronta un lettore
lineare con tutte le colture, vecchie e nuove. Nell'app il lettore dice quanta probabilità G c'è che la foto sia di una
coltura nuova; la risposta finale è
        p(coltura vecchia) = (1 - G) x risposta del modello       p(coltura nuova k) = q_k
e quindi, dove G è piccolo, la risposta del modello resta com'è.

Esempi: le foto aperte di data/elenchi/foto_colture_nuove.csv.gz (scripts/import_colture_nuove.py) per le colture nuove e,
come esempi di "coltura già nell'app", le foto del manifest di campo (feat/righe.csv) e quelle di data/external/images/
inat_colture. La divisione è per autore dove l'autore si conosce.

Uso:
  python scripts/colture_nuove_lettore.py elenchi                 scrive gli elenchi delle foto da leggere con BioCLIP 2
  python scripts/colture_nuove_lettore.py addestra [--con-app]    addestra, misura sulle foto di validazione e di prova
  python scripts/colture_nuove_lettore.py esporta                 riaddestra su tutto e scrive app/data/colture_nuove.json
"""
import argparse
import base64
import csv
import gzip
import json
import os
import sys
import zlib
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

torch.set_num_threads(int(os.environ.get("FILI", "4")))
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "src"))
CONF = ROOT / "configs" / "colture_nuove.json"
ELENCO = ROOT / "data" / "elenchi" / "foto_colture_nuove.csv.gz"
READERS = ROOT / "app" / "data" / "readers.json"
FEAT = Path("/home/user/feat")
USCITA = ROOT / "app" / "data" / "colture_nuove.json"
DIM = 768
N_MODELLO = 56  # colture del modello pubblicato (uscita "plant")
FONTI_SENZA_VALIDAZIONE = {"inat_med", "inat_sud"}
SOGLIA_APP = 0.5  # sotto questa probabilità l'app non scrive la coltura (THRESHOLD in app/app.js)
FONTI_DI_CAMPO = {"colture_nuove", "inat_colture", "inat_med", "inat_sud", "inat_calabria", "plantdoc", "plantwild", "agrumi_campo", "observation",
                  "danni_inat"}  # foto non di laboratorio (tutte quelle con una coltura nel manifest)


def divisione_nome(nome):
    h = zlib.crc32(nome.encode()) % 100
    return "test" if h < 10 else ("val" if h < 20 else "train")


def fatte(cache, estrattore="bioclip2"):
    out = set()
    for f in sorted((Path(cache) / estrattore).glob("blocco_*.txt")):
        out.update(l for l in f.read_text(encoding="utf-8").splitlines() if l)
    return out


def configurazione():
    d = json.load(open(CONF, encoding="utf-8"))
    return d["colture"], d.get("negativi", [])


def elenco_nuove():
    with gzip.open(ELENCO, "rt", encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def righe_dati(cache=FEAT):
    """Tutte le foto con coltura: dict(path, classe, divisione, fonte, nuova)."""
    nuove, negativi = configurazione()
    etichette_nuove = {c["label"] for c in nuove}
    out = []
    for r in elenco_nuove():
        f = f"external/images/colture_nuove/{r['classe']}/{r['photo_id']}.jpg"
        out.append({"path": f, "classe": r["classe"], "divisione": r["divisione"], "fonte": "colture_nuove",
                    "nuova": r["classe"] in etichette_nuove})
    id_nuove = {r["photo_id"] for r in elenco_nuove()}
    doppie = 0
    with open(cache / "righe.csv", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            if r["plant"]:
                if Path(r["path"]).stem in id_nuove:  # la stessa foto iNaturalist già etichettata come coltura nuova
                    doppie += 1
                    continue
                out.append({"path": r["path"], "classe": r["plant"], "divisione": r["split"], "fonte": r["source"], "nuova": False})
    if doppie:
        print(f"{doppie} foto del manifest sono anche nell'elenco delle colture nuove: tenute solo come colture nuove")
    base = ROOT / "data" / "external" / "images" / "inat_colture"
    if base.is_dir():
        for d in sorted(base.iterdir()):
            for f in sorted(d.iterdir()):
                out.append({"path": f"external/images/inat_colture/{d.name}/{f.name}", "classe": d.name,
                            "divisione": divisione_nome(f.name), "fonte": "inat_colture", "nuova": False})
    return out


def cmd_elenchi(a):
    righe = righe_dati()
    ha = fatte(FEAT)
    mancano = [r["path"] for r in righe if r["path"] not in ha and (ROOT / "data" / r["path"]).exists()]
    f = FEAT / "elenco_colture_nuove.txt"
    f.write_text("\n".join(dict.fromkeys(mancano)) + "\n", encoding="utf-8")
    print(len(righe), "foto con coltura;", len(mancano), "da leggere con BioCLIP 2 ->", f)
    # per misurare la risposta intera dell'app (modello + lettore supplementare) servono anche Pl@ntNet e il ramo "leggeri"
    # sulle foto di validazione e di prova delle fonti nuove (le altre li hanno già) e su tutto il pistacchio
    ha_p, ha_l = fatte(FEAT, "plantnet"), fatte(FEAT, "leggeri")
    prova = [r["path"] for r in righe if (ROOT / "data" / r["path"]).exists() and r["fonte"] in ("colture_nuove", "inat_colture")
             and (r["divisione"] in ("val", "test") or r["classe"] == "pistacia_vera") and (r["path"] not in ha_p or r["path"] not in ha_l)]
    g = FEAT / "elenco_prova_app.txt"
    g.write_text("\n".join(dict.fromkeys(prova)) + "\n", encoding="utf-8")
    print(len(prova), "foto di prova da leggere anche con Pl@ntNet e leggeri ->", g)


def carica(righe, cache=FEAT):
    ha = fatte(cache)
    righe = [r for r in righe if r["path"] in ha]
    import estrai_encoder as ee
    X = ee.leggi(cache / "bioclip2", [r["path"] for r in righe], "g")
    X = X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6)
    return righe, X.astype(np.float32)


def classi_del_lettore(nuove):
    vecchie = [c["label"] for c in json.load(open(READERS, encoding="utf-8"))["plant"]["classes"]]
    assert len(vecchie) == N_MODELLO
    return vecchie + [c["label"] for c in nuove]


def addestra_lineare(X, y, K, peso_l2, passi=300, pesi_classe=None, seme=0):
    """Regressione logistica multinomiale con L-BFGS; X unitari (n x 768) moltiplicati per 10."""
    torch.manual_seed(seme)
    Xt, yt = torch.from_numpy(X * 10), torch.from_numpy(y)
    W = torch.zeros(K, X.shape[1], requires_grad=True)
    b = torch.zeros(K, requires_grad=True)
    opt = torch.optim.LBFGS([W, b], lr=1.0, max_iter=passi, history_size=20, line_search_fn="strong_wolfe")
    wc = None if pesi_classe is None else torch.from_numpy(pesi_classe).float()

    def chiusura():
        opt.zero_grad()
        perdita = F.cross_entropy(Xt @ W.T + b, yt, weight=wc) + peso_l2 * (W ** 2).sum()
        perdita.backward()
        return perdita
    opt.step(chiusura)
    return W.detach().numpy(), b.detach().numpy()


def logit(X, W, b, T=1.0):
    return (X * 10) @ W.T / T + b / T


def softmax(z):
    z = z - z.max(1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(1, keepdims=True)


def temperatura(z, y):
    """Temperatura che minimizza la perdita su (z, y)."""
    best, bt = 1e9, 1.0
    for T in np.arange(0.5, 6.01, 0.1):
        p = softmax(z / T)
        n = -np.log(p[np.arange(len(y)), y] + 1e-9).mean()
        if n < best:
            best, bt = n, float(T)
    return bt


def pesi_per_classe(y, K):
    n = np.bincount(y, minlength=K).astype(np.float64)
    w = np.where(n > 0, (n[n > 0].mean() / np.maximum(n, 1)) ** 0.5, 0.0)
    return np.clip(w, 0.2, 5.0)


def prepara(cache=FEAT):
    nuove, _ = configurazione()
    classi = classi_del_lettore(nuove)
    pos = {c: i for i, c in enumerate(classi)}
    righe = [r for r in righe_dati(cache) if r["classe"] in pos]
    righe, X = carica(righe, cache)
    y = np.array([pos[r["classe"]] for r in righe])
    sp = np.array([r["divisione"] for r in righe])
    # Nel manifest le foto di iNaturalist del Mediterraneo e del Sud (le più vicine all'uso reale e le più facili da confondere con le
    # colture nuove) non hanno validazione: solo addestramento e prova. Metà di quelle di prova (a sorte, fissa) passano alla validazione,
    # dove servono per scegliere le spinte; né il modello pubblicato né il lettore le hanno viste.
    for i, r in enumerate(righe):
        if sp[i] == "test" and r["fonte"] in FONTI_SENZA_VALIDAZIONE and zlib.crc32(r["path"].encode()) % 2 == 0:
            sp[i] = "val"
    return classi, righe, X, y, sp


def unisci(p_app, q, modo):
    """Risposta dell'app: p_app (n x 56) del modello e q (n x K) del lettore supplementare -> (n x K)."""
    G = q[:, N_MODELLO:].sum(1)
    if modo == "porta":
        G = np.where(q.argmax(1) >= N_MODELLO, G, 0.0)
    nuove = q[:, N_MODELLO:] * (G > 0)[:, None]
    return np.concatenate([p_app * (1 - G)[:, None], nuove], 1)


def risposte_del_modello(righe, mask):
    """Probabilità della coltura del modello pubblicato (n x 56) per le foto che hanno tutte le impronte nella cache;
    (indici delle foto, matrice)."""
    import lettori_pubblicati as lp
    ha = [fatte(FEAT, e) for e in ("bioclip2", "plantnet", "leggeri")]
    idx = [i for i in np.where(mask)[0] if all(righe[i]["path"] in h for h in ha)]
    if not idx:
        return np.array([], dtype=int), np.zeros((0, N_MODELLO))
    r = lp.risposte("/home/user/modelli/pezzi_v33", str(FEAT), [righe[i]["path"] for i in idx], 4)
    return np.array(idx), np.asarray(r["plant"])


def logit_app(X, W, b, T, pa, d1=0.0):
    """Logit del lettore con la spinta che cresce con la probabilità più alta data dal modello a una sua coltura (pa: n x 56)."""
    z = logit(X, W, b, T)
    if d1:
        z = z.copy()
        z[:, N_MODELLO:] -= d1 * pa.max(1)[:, None]
    return z


def valuta_app(X, y, W, b, T, idx, pa, modo, campo=None, d1=0.0, classi=None):
    """Risposta intera dell'app (modello pubblicato + lettore supplementare) sulle foto `idx`, con `pa` le probabilità del modello
    da solo (n x 56): colture nuove giuste e colture del modello rovinate o corrette rispetto al modello da solo.
    `campo` (booleani per le foto idx): sottoinsieme di foto di campo, per cui si riporta anche la perdita."""
    q = softmax(logit_app(X[idx], W, b, T, pa, d1))
    yy = y[idx]
    vecchia = yy < N_MODELLO
    f = unisci(pa, q, modo)
    prima = pa.argmax(1) == yy
    dopo = f.argmax(1) == yy
    nv = int(vecchia.sum())
    o = {"vecchie_n": nv, "vecchie_prima": round(100 * float(prima[vecchia].mean()), 2), "vecchie_dopo": round(100 * float(dopo[vecchia].mean()), 2),
         "vecchie_rovinate": int((prima & ~dopo)[vecchia].sum()), "vecchie_corrette": int((~prima & dopo)[vecchia].sum()),
         "nuove_n": int((~vecchia).sum()), "nuove_dopo": round(100 * float(dopo[~vecchia].mean()), 1) if (~vecchia).any() else None}
    o["vecchie_perdita"] = round(o["vecchie_prima"] - o["vecchie_dopo"], 2)
    if classi is not None:  # per coltura: nuove giuste / foto; colture del modello rovinate / foto
        o["nuove_per_coltura"] = {classi[k]: [int(dopo[yy == k].sum()), int((yy == k).sum())] for k in range(N_MODELLO, len(classi)) if (yy == k).any()}
        rov = prima & ~dopo & vecchia
        o["vecchie_rovinate_per_coltura"] = {classi[k]: [int(rov[yy == k].sum()), int((vecchia & (yy == k)).sum())]
                                             for k in sorted(set(yy[rov]))}
        o["vecchie_rovinate_con"] = dict(Counter(classi[int(f[i].argmax())] for i in np.where(rov)[0]).most_common(8))
    if campo is not None and (vecchia & campo).sum() >= 50:
        vc = vecchia & campo
        o["campo_n"] = int(vc.sum())
        o["campo_perdita"] = round(100 * float(prima[vc].mean() - dopo[vc].mean()), 2)
    return o


def famiglie(classi):
    """Famiglia botanica di ogni coltura del lettore (vecchie da readers.json, nuove da configs/colture_nuove.json)."""
    fam = {c["label"]: c.get("family") for c in json.load(open(READERS, encoding="utf-8"))["plant"]["classes"]}
    fam.update({c["label"]: c.get("famiglia") for c in configurazione()[0]})
    return np.array([fam.get(c) or c for c in classi])


def misure(classi, righe, X, y, sp, W, b, T, con_app=False, d1=0.0):
    K = len(classi)
    fonte = np.array([r["fonte"] for r in righe])
    fam = famiglie(classi)
    out = {}
    for nome, m in (("val", sp == "val"), ("test", sp == "test")):
        z = logit(X[m], W, b, T)
        q = softmax(z)
        G = q[:, N_MODELLO:].sum(1)
        ym = y[m]
        nuova = ym >= N_MODELLO
        o = {"n": int(m.sum()), "nuove_n": int(nuova.sum())}
        o["nuove_top1"] = round(100 * float((z[nuova].argmax(1) == ym[nuova]).mean()), 1)
        o["nuove_G_media"] = round(float(G[nuova].mean()), 3)
        o["nuove_G_ge_0.5"] = round(100 * float((G[nuova] >= 0.5).mean()), 1)
        o["vecchie_n"] = int((~nuova).sum())
        for s_ in (0.3, 0.5, 0.7):
            o[f"vecchie_falsi_G_ge_{s_}"] = round(100 * float((G[~nuova] >= s_).mean()), 2)
        o["vecchie_top1_lettore"] = round(100 * float((z[~nuova].argmax(1) == ym[~nuova]).mean()), 1)
        out[nome] = o
        per = {}
        for k in range(N_MODELLO, K):
            mk = nuova & (ym == k)
            if mk.any():
                per[classi[k]] = [int((z[mk].argmax(1) == k).sum()), int(mk.sum()), round(float(G[mk].mean()), 2)]
        o["per_classe"] = per
        o["vecchie_scambiate"] = dict(Counter(classi[k] for k in ym[~nuova][G[~nuova] >= 0.5]).most_common(8))
        # il falso allarme è meno grave se la coltura nuova proposta è della stessa famiglia (zucchino -> zucca, broccolo -> cavolfiore:
        # stesse malattie e stessi ospiti); qui conta la proposta con più probabilità fra le colture nuove
        vec = np.where(~nuova)[0]
        top_nuova = z[vec][:, N_MODELLO:].argmax(1) + N_MODELLO
        altra = fam[ym[vec]] != fam[top_nuova]
        o["vecchie_falsi_altra_famiglia_G_ge_0.5"] = round(100 * float(((G[vec] >= 0.5) & altra).mean()), 2)
        tot = Counter(classi[k] for k in ym[vec])
        fl = Counter(classi[k] for k in ym[vec][(G[vec] >= 0.5) & altra])
        o["falsi_altra_famiglia_per_classe"] = {c: [n, tot[c]] for c, n in fl.most_common(10)}
        # falsi allarmi per fonte delle foto
        fm = fonte[m]
        o["falsi_per_fonte"] = {f: [int((G[(~nuova) & (fm == f)] >= 0.5).sum()), int(((~nuova) & (fm == f)).sum())]
                                for f in sorted(set(fm[~nuova])) if ((~nuova) & (fm == f)).sum() >= 20}
        # nuove scambiate con che cosa
        o["nuove_scambiate"] = dict(Counter(f"{classi[a_]}->{classi[b_]}" for a_, b_ in zip(ym[nuova], z[nuova].argmax(1)) if a_ != b_).most_common(10))
    if con_app:
        m = sp == "test"
        idx, pa = risposte_del_modello(righe, m)
        if len(idx):
            campo = np.array([righe[i]["fonte"] in FONTI_DI_CAMPO for i in idx])
            for modo in ("mix", "porta"):
                out["test"][f"app_{modo}"] = valuta_app(X, y, W, b, T, idx, pa, modo, campo, d1, classi)
    return out


def falsi_sui_banchi(classi, W, b, T, modo="mix", d1=0.0, cache=FEAT):
    """Foto vere di campo di colture del modello (banchi di prova online: agrumi, olivo, pomodoro, vite, casi), mai usate per
    addestrare: ogni coltura nuova proposta qui è un falso allarme (alcune foto, come gli insetti del banco del pomodoro, non
    mostrano nemmeno la coltura). {banco: [n, G media, % con G>=0.3, % con G>=0.5, {coltura nuova proposta: quante},
    n con la risposta intera dell'app, risposte cambiate rispetto al modello da solo, colture nuove visibili (>= soglia dell'app)]}."""
    import estrai_encoder as ee
    ha = fatte(cache)
    ha_app = [fatte(cache, e) for e in ("bioclip2", "plantnet", "leggeri")]
    out = {}
    base = ROOT / "data" / "external" / "images"
    for d in sorted(base.glob("banco_*")):
        paths = [f"external/images/{d.name}/{f.name}" for f in sorted(d.iterdir()) if f"external/images/{d.name}/{f.name}" in ha]
        if not paths:
            continue
        X = ee.leggi(cache / "bioclip2", paths, "g")
        X = (X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6)).astype(np.float32)
        q = softmax(logit(X, W, b, T))
        G = q[:, N_MODELLO:].sum(1)
        quali = Counter(classi[N_MODELLO + int(q[i, N_MODELLO:].argmax())] for i in np.where(G >= 0.5)[0])
        riga = [len(paths), round(float(G.mean()), 3), round(100 * float((G >= 0.3).mean()), 1), round(100 * float((G >= 0.5).mean()), 1), dict(quali)]
        con = [i for i, f in enumerate(paths) if all(f in h for h in ha_app)]
        if con:
            import lettori_pubblicati as lp
            pa = np.asarray(lp.risposte("/home/user/modelli/pezzi_v33", str(cache), [paths[i] for i in con], 4)["plant"])
            f = unisci(pa, softmax(logit_app(X[con], W, b, T, pa, d1)), modo)
            riga += [len(con), int((f.argmax(1) != pa.argmax(1)).sum()), int(((f.argmax(1) >= N_MODELLO) & (f.max(1) >= SOGLIA_APP)).sum())]
        out[d.name] = riga
    return out


def con_spinta(b, T, delta):
    """Bias con le colture nuove abbassate di `delta` (in unità del logit già diviso per T): meno falsi allarmi sulle
    colture del modello, a costo di qualche coltura nuova riconosciuta in meno."""
    b2 = b.copy()
    b2[N_MODELLO:] -= delta * T
    return b2


def scegli_spinta(righe, X, y, sp, W, b, T, griglia, griglia_modello, max_perdita):
    """Sulle foto di validazione, con la risposta intera dell'app (modello pubblicato + lettore supplementare), per ogni modo
    (mix, porta), spinta fissa d0 e spinta d1 (che cresce con la sicurezza del modello): colture nuove giuste e punti persi sulle
    colture del modello. Sceglie le nuove giuste più alte con una perdita non oltre `max_perdita` punti; se nessuna basta, la
    perdita minore."""
    idx, pa = risposte_del_modello(righe, sp == "val")
    if not len(idx) or not (y[idx] >= N_MODELLO).any():
        sys.exit("mancano Pl@ntNet e leggeri per le foto di validazione delle colture nuove: rieseguire 'elenchi' e le letture")
    campo = np.array([righe[i]["fonte"] in FONTI_DI_CAMPO for i in idx])
    tabella = []
    for modo in ("mix", "porta"):
        for d0 in griglia:
            for d1 in griglia_modello:
                v = valuta_app(X, y, W, con_spinta(b, T, d0), T, idx, pa, modo, campo, d1)
                perdita = v.get("campo_perdita", v["vecchie_perdita"])
                tabella.append({"modo": modo, "spinta": d0, "spinta_modello": d1, "nuove_dopo": v["nuove_dopo"], "perdita": perdita,
                                "rovinate": v["vecchie_rovinate"], "vecchie_n": v["vecchie_n"], "nuove_n": v["nuove_n"]})
                print(f"  {modo:5s} d0={d0:g} d1={d1:g}: nuove giuste {v['nuove_dopo']}%, colture del modello -{perdita} punti "
                      f"(rovinate {v['vecchie_rovinate']} su {v['vecchie_n']})", flush=True)
    ok = [t for t in tabella if t["perdita"] <= max_perdita]
    scelta = max(ok, key=lambda t: (t["nuove_dopo"], -t["perdita"])) if ok else min(tabella, key=lambda t: (t["perdita"], -t["nuove_dopo"]))
    return scelta, tabella


def cmd_addestra(a):
    classi, righe, X, y, sp = prepara()
    K = len(classi)
    print(len(righe), "foto;", "nuove:", int((y >= N_MODELLO).sum()), "vecchie:", int((y < N_MODELLO).sum()), flush=True)
    senza = [classi[k] for k in range(N_MODELLO) if not (y == k).any()]
    print("colture del modello senza nessuna foto qui:", senza, flush=True)
    tr, va = sp == "train", sp == "val"
    wc = pesi_per_classe(y[tr], K)
    risultati = {}
    for l2 in a.l2:
        W, b = addestra_lineare(X[tr], y[tr], K, l2, pesi_classe=wc)
        z = logit(X[va], W, b)
        T = temperatura(z, y[va])
        m = misure(classi, righe, X, y, sp, W, b, T)
        v = m["val"]
        print(f"l2={l2:g} T={T:.1f}: val nuove top1 {v['nuove_top1']}% (G>=0.5 {v['nuove_G_ge_0.5']}%), "
              f"falsi allarmi sulle vecchie G>=0.5 {v['vecchie_falsi_G_ge_0.5']}%, lettore sulle vecchie {v['vecchie_top1_lettore']}%", flush=True)
        risultati[l2] = (W, b, T, m)
    scelto = a.scelto or min(risultati, key=lambda k: -risultati[k][3]["val"]["nuove_top1"] + 30 * risultati[k][3]["val"]["vecchie_falsi_G_ge_0.5"])
    W, b, T, _ = risultati[scelto]
    print("scelto l2 =", scelto, flush=True)
    scelta, tabella = scegli_spinta(righe, X, y, sp, W, b, T, a.spinte, a.spinte_modello, a.max_perdita)
    delta, d1, modo = scelta["spinta"], scelta["spinta_modello"], scelta["modo"]
    print(f"scelta: modo {modo}, spinta {delta:g} + {d1:g} x sicurezza del modello (nuove giuste {scelta['nuove_dopo']}%, "
          f"perdita {scelta['perdita']} punti)", flush=True)
    b = con_spinta(b, T, delta)
    m = misure(classi, righe, X, y, sp, W, b, T, con_app=a.con_app, d1=d1)
    m["banchi"] = falsi_sui_banchi(classi, W, b, T, modo, d1)
    print("banchi di campo [n, G media, %G>=0.3, %G>=0.5, proposte, n con app, risposte cambiate, nuove visibili]:", m["banchi"], flush=True)
    json.dump({"l2": scelto, "T": T, "spinta": delta, "spinta_modello": d1, "modo": modo, "tabella_spinte": tabella, "misure": m}, open(FEAT / "colture_nuove_misure.json", "w"), indent=1, ensure_ascii=False)
    print(json.dumps(m["test"], ensure_ascii=False, indent=1))
    np.savez(FEAT / "colture_nuove_probe.npz", W=W, b=b, T=T)


def cmd_esporta(a):
    classi, righe, X, y, sp = prepara()
    nuove, _ = configurazione()
    K = len(classi)
    prec = json.load(open(FEAT / "colture_nuove_misure.json"))
    l2, T, delta, d1 = prec["l2"], prec["T"], prec.get("spinta", 0.0), prec.get("spinta_modello", 0.0)
    tv = (sp == "train") | (sp == "val")  # la prova resta fuori: i numeri dichiarati sono onesti
    W, b = addestra_lineare(X[tv], y[tv], K, l2, pesi_classe=pesi_per_classe(y[tv], K))
    b = con_spinta(b, T, delta)
    m = misure(classi, righe, X, y, sp, W, b, T, con_app=True, d1=d1)
    modo = a.modo or prec.get("modo", "mix")
    m["banchi"] = falsi_sui_banchi(classi, W, b, T, modo, d1)
    t = m["test"]
    print(json.dumps({k: v for k, v in t.items() if k not in ("per_classe", "falsi_per_fonte")}, ensure_ascii=False, indent=1))
    # pesi a 8 bit per riga: z_j = scala_j * (w_j . f/|f|) + bias_j, con la temperatura già dentro
    sc = np.abs(W).max(1) / 127.0 + 1e-12
    Wq = np.clip(np.round(W / sc[:, None]), -127, 127).astype(np.int8)
    scala = (sc * 10 / T).astype(np.float64)
    bias = (b / T).astype(np.float64)
    zq = (X[sp == "test"] * 10) @ (Wq.astype(np.float32) * sc[:, None].astype(np.float32)).T / T + b / T
    z0 = logit(X[sp == "test"], W, b, T)
    print("accordo dopo la quantizzazione a 8 bit (prova):", round(100 * float((zq.argmax(1) == z0.argmax(1)).mean()), 2), "%")
    readers = json.load(open(READERS, encoding="utf-8"))["plant"]["classes"]
    nomi = {c["label"]: c for c in nuove}
    out = {
        "versione": 1, "dim": DIM, "vecchie": N_MODELLO, "modo": modo, "spinta_modello": d1,
        "nota": "Lettore lineare sull'impronta BioCLIP 2 (app/colture_nuove.js). Colture non presenti nel modello pubblicato.",
        "etichette": classi,
        "classi": [{"label": c["label"], "name": c["nome"], "taxonomy_id": c.get("taxonomy_id"), "family": c.get("famiglia"),
                    "gruppo": c.get("gruppo")} for c in nuove],
        "scala": [round(float(x), 7) for x in scala], "bias": [round(float(x), 5) for x in bias],
        "pesi": base64.b64encode(Wq.tobytes()).decode(),
        "misure": {"fonte": "foto aperte di iNaturalist (CC0, CC BY, CC BY-NC) divise per autore; elenco in data/elenchi/foto_colture_nuove.csv.gz",
                   "prova": {k: t[k] for k in ("nuove_n", "nuove_top1", "nuove_G_media", "vecchie_n", "vecchie_falsi_G_ge_0.5") if k in t},
                   "app": t.get(f"app_{modo}"), "per_coltura": t["per_classe"], "banchi_di_campo": m["banchi"], "l2": l2, "T": T, "spinta": delta, "spinta_modello": d1},
    }
    USCITA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("scritto", USCITA, round(USCITA.stat().st_size / 1024), "KB")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("elenchi")
    t = sub.add_parser("addestra")
    t.add_argument("--l2", type=float, nargs="+", default=[1e-4, 3e-4, 1e-3, 3e-3])
    t.add_argument("--scelto", type=float, default=None)
    t.add_argument("--con-app", action="store_true")
    t.add_argument("--spinte", type=float, nargs="+", default=[0, 0.5, 1, 2])
    t.add_argument("--spinte-modello", type=float, nargs="+", default=[0, 1, 1.5, 2, 3, 4])
    t.add_argument("--max-perdita", type=float, default=0.6, help="punti persi al massimo sulle colture del modello (validazione, foto di campo)")
    e = sub.add_parser("esporta")
    e.add_argument("--modo", choices=["mix", "porta"], default=None, help="se omesso, quello scelto da 'addestra'")
    a = ap.parse_args()
    {"elenchi": cmd_elenchi, "addestra": cmd_addestra, "esporta": cmd_esporta}[a.cmd](a)


if __name__ == "__main__":
    main()
