"""Giro AH: sintomi veri trapiantati su foglie sane di agrumi in campo (solo addestramento).

In rete ci sono poche foto di fumaggine e cocciniglie su agrumi in campo, mentre abbiamo centinaia di foto di agrumi
sani in campo (iNaturalist, addestramento) e molte foto di fumaggine e cocciniglie fatte da vicino o su fondo
bianco. Qui si prendono i sintomi veri dalle seconde e si mettono sulle prime: non si inventa nulla, si sposta un
sintomo vero su una foglia vera.
- Fumaggine: dalle foto di fumaggine dell'addestramento si ritagliano tasselli dove la patina nera copre quasi tutto
  (scuro e poco saturo, dentro la foglia). Sulla foglia sana si disegna una zona irregolare (rumore sfumato, solo
  dentro la foglia, dal 15 al 60% della foglia) e la si riempie con il tassello, adattato alla luce della foto.
  La fumaggine è uno strato sopra la foglia: sovrapporlo è fisicamente sensato.
- Cocciniglie e cotonello: dai ritagli e dalle foto di campo dell'addestramento si staccano i singoli insetti
  (macchie compatte non verdi, o bianche per il cotonello, circondate da foglia verde) e si incollano a gruppi sulla
  foglia sana, alla grandezza vera (1-3,5% della larghezza della foto).
Etichette: la malattia del sintomo, la coltura della foto sana (specie di iNaturalist), l'insetto della foto da
cui vengono gli insetti se noto. Le foto di destinazione e di partenza sono tutte di addestramento: le foto di
prova, di validazione e del banco non sono mai toccate.

Uso: python scripts/trapianti_AH.py [--n-fumaggine 360 --n-cocciniglie 240 --n-cotonello 120 --seme 0]
Uscita: data/external/images/trapianti_AH/*.jpg e data/external/trapianti_AH/elenco.json
"""
import argparse
import csv
import json
import random
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT_IMG = DATA / "external" / "images" / "trapianti_AH"
OUT = DATA / "external" / "trapianti_AH"
CAMPO = {"inat_calabria", "inatag", "plantwild", "inat_colture", "inat_sud", "inat_med"}
FUM = "agml_lemon:Sooty Mould"
LATO = 768  # lato lungo delle foto generate


def leggi(p, lato=LATO):
    im = cv2.imread(str(p), cv2.IMREAD_COLOR)
    if im is None:
        return None
    h, w = im.shape[:2]
    f = lato / max(h, w)
    return cv2.resize(im, (round(w * f), round(h * f)), interpolation=cv2.INTER_AREA) if f < 1 else im


def hsv01(im):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32)
    return hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255  # gradi, 0-1, 0-1


def verde(im):
    h, s, v = hsv01(im)
    m = ((h >= 70) & (h <= 170) & (s >= 0.2) & (v >= 0.15)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)) > 0


def foglie_singole(im):
    """Foglie riconoscibili una per una: parti della maschera verde (erosa) grandi, compatte (area / involucro
    convesso almeno 0,85) e allungate come una foglia (rapporto dei lati 1,3-5). Restituisce (maschera, lunghezza)."""
    m = verde(im)
    H, W = m.shape
    er = cv2.erode(m.astype(np.uint8), np.ones((7, 7), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(er, 8)
    out = []
    for k in range(1, n):
        if st[k, 4] < 0.03 * H * W:
            continue
        comp = (lab == k).astype(np.uint8)
        cs, _ = cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        c = max(cs, key=cv2.contourArea)
        hull = cv2.contourArea(cv2.convexHull(c)) + 1e-6
        (_, _), (a, b), _ = cv2.minAreaRect(c)
        lung, larg = max(a, b), max(1.0, min(a, b))
        if cv2.contourArea(c) / hull >= 0.85 and 1.3 <= lung / larg <= 5:
            fm = cv2.dilate(comp, np.ones((7, 7), np.uint8)).astype(bool) & m
            out.append((fm, lung))
    return out


# ------------------------------------------------------------------ fumaggine
def tasselli_fumaggine(paths, rng, per_foto=2, lato=112):
    """Tasselli (lato x lato) quasi tutti coperti da patina scura dentro la foglia."""
    out = []
    for p in paths:
        im = leggi(p, 512)
        if im is None:
            continue
        h, s, v = hsv01(im)
        sfondo = (v > 0.8) & (s < 0.15)  # carta bianca delle foto di laboratorio
        scuro = ((v < 0.36) & (s < 0.6) & ~sfondo).astype(np.float32)
        ii = cv2.integral(scuro)
        H, W = scuro.shape
        cand = []
        for y in range(0, H - lato, lato // 3):
            for x in range(0, W - lato, lato // 3):
                frac = (ii[y + lato, x + lato] - ii[y, x + lato] - ii[y + lato, x] + ii[y, x]) / lato ** 2
                if frac >= 0.7:
                    cand.append((frac, y, x))
        rng.shuffle(cand)
        for _, y, x in cand[:per_foto]:
            t = im[y:y + lato, x:x + lato]
            th, ts, tv = hsv01(t)
            if t.std() > 4 and tv.mean() < 0.3 and ts.mean() < 0.45:  # nera e opaca, non un'ombra piatta
                out.append((t, str(p)))
    return out


def zona(foglia, lung, copertura, rng):
    """Zona irregolare dentro una foglia (rumore a bassa frequenza, scala della foglia) che ne copre la frazione
    indicata, con bordi sfumati e una grana fine."""
    H, W = foglia.shape
    r = np.random.default_rng(int(rng.integers(0, 2 ** 31)))
    passo = max(8, int(lung / 4))
    g = cv2.resize(r.random((H // passo + 2, W // passo + 2)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
    g = cv2.GaussianBlur(g, (0, 0), max(2, lung / 12))
    soglia = np.quantile(g[foglia], 1 - copertura)
    z = ((g > soglia) & foglia).astype(np.float32)
    fine = cv2.GaussianBlur(r.random((H, W)).astype(np.float32), (0, 0), 1.0)
    return cv2.GaussianBlur(z, (0, 0), max(1.0, lung / 150)) * (0.85 + 0.15 * fine)


def metti_fumaggine(im, tassello, rng):
    foglie = foglie_singole(im)
    if not foglie:
        return None
    H, W = im.shape[:2]
    idx = rng.permutation(len(foglie))[:int(rng.integers(1, 3))]
    a = np.zeros((H, W), np.float32)
    for i in idx:
        fm, lung = foglie[i]
        a = np.maximum(a, zona(fm, lung, rng.uniform(0.3, 0.9), rng))
    if a.mean() < 0.01:
        return None
    a = a * rng.uniform(0.85, 0.97)
    # un solo tassello vero, stirato sulla zona (niente cuciture), più una grana fine
    ys, xs = np.nonzero(a > 0.05)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    t = tassello if rng.random() < 0.5 else tassello[:, ::-1]
    tex = np.zeros((H, W, 3), np.float32)
    tex[y0:y1, x0:x1] = cv2.resize(t, (x1 - x0, y1 - y0), interpolation=cv2.INTER_CUBIC)
    grana = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 0.8) * max(4.0, t.std()) * 0.6
    tex = tex + grana[..., None]
    # luce della foto: la luminosità locale della foglia modula lo strato (ombre e riflessi restano)
    lum = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), W / 60)
    rif = np.median(lum[a > 0.05]) + 1e-3
    tex = np.clip(tex * np.clip(lum / rif, 0.5, 1.8)[..., None] ** 0.7, 0, 255)
    out = im.astype(np.float32) * (1 - a[..., None]) + tex * a[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ foto di destinazione
POS = ["a close-up of citrus leaves on a branch", "green lemon leaves on the tree, close-up",
       "a branch of an orange tree with leaves", "a hand holding a citrus leaf on the tree"]
NEG = ["a whole tree", "a garden seen from far away", "a person standing", "a close-up of a fruit",
       "a photo of flowers", "a street with trees", "an orchard"]


def primi_piani(righe, cache):
    """Punteggio CLIP (ViT-B/32) "foglie di agrumi da vicino" per le foto sane: le destinazioni sono le foto in cui
    le foglie sono abbastanza grandi da portare una patina o una colonia di insetti visibile."""
    vecchi = json.load(open(cache)) if cache.exists() else {}
    da_fare = [r["path"] for r in righe if r["path"] not in vecchi]
    if da_fare:
        import open_clip
        import torch
        from PIL import Image
        m, _, pre = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
        tok = open_clip.get_tokenizer("ViT-B-32")
        m.eval()
        with torch.no_grad():
            t = m.encode_text(tok(POS + NEG))
            t = t / t.norm(dim=-1, keepdim=True)
            for i in range(0, len(da_fare), 32):
                ims = [pre(Image.open(DATA / p).convert("RGB")) for p in da_fare[i:i + 32]]
                f = m.encode_image(torch.stack(ims))
                f = f / f.norm(dim=-1, keepdim=True)
                for p, v in zip(da_fare[i:i + 32], (100 * f @ t.T).softmax(-1)[:, :len(POS)].sum(1).tolist()):
                    vecchi[p] = round(v, 4)
        json.dump(vecchi, open(cache, "w"))
    return vecchi


# ------------------------------------------------------------------ insetti
def staccati(paths, bianchi, rng, max_per_foto=12):
    """Singoli insetti: macchie compatte non verdi (o bianche per il cotonello) circondate da foglia verde."""
    out = []
    for p, pest in paths:
        im = leggi(p, 512)
        if im is None:
            continue
        h, s, v = hsv01(im)
        g = verde(im)
        cand = ((v > 0.7) & (s < 0.28)) if bianchi else (~g & (v > 0.12) & ~((v > 0.85) & (s < 0.12)))
        cand = cv2.morphologyEx(cand.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(cand, 8)
        A = cand.size
        presi = []
        for k in range(1, n):
            x, y, w, hh, area = st[k]
            if not (0.0004 * A <= area <= 0.05 * A) or max(w, hh) > 3 * min(w, hh) or area < 0.55 * w * hh:
                continue
            comp = (lab == k).astype(np.uint8)
            anello = cv2.dilate(comp, np.ones((9, 9), np.uint8)) - comp
            if g[anello > 0].mean() < 0.6:  # intorno ci deve essere foglia verde
                continue
            pad = 2
            y0, y1, x0, x1 = max(0, y - pad), min(im.shape[0], y + hh + pad), max(0, x - pad), min(im.shape[1], x + w + pad)
            alpha = cv2.GaussianBlur(comp[y0:y1, x0:x1].astype(np.float32), (0, 0), 0.8)
            presi.append((im[y0:y1, x0:x1].copy(), alpha))
        rng.shuffle(presi)
        if len(presi) >= 3:
            out.append({"foto": str(p), "pest": pest, "insetti": presi[:max_per_foto]})
    return out


def metti_insetti(im, gruppo, rng):
    foglie = foglie_singole(im)
    if not foglie:
        return None
    H, W = im.shape[:2]
    out = im.astype(np.float32)
    messi = 0
    for i in rng.permutation(len(foglie))[:int(rng.integers(1, 3))]:
        fm, lung = foglie[i]
        ys, xs = np.nonzero(fm)
        k = int(rng.integers(0, len(ys)))
        cy, cx, sp = ys[k], xs[k], rng.uniform(0.12, 0.3) * lung
        for _ in range(int(rng.integers(8, 30))):
            ins, a = gruppo["insetti"][int(rng.integers(0, len(gruppo["insetti"])))]
            lato = max(4, int(rng.uniform(0.03, 0.07) * lung))
            f = lato / max(ins.shape[:2])
            ins2 = cv2.resize(ins, (max(2, round(ins.shape[1] * f)), max(2, round(ins.shape[0] * f))), interpolation=cv2.INTER_AREA)
            a2 = cv2.resize(a, (ins2.shape[1], ins2.shape[0]), interpolation=cv2.INTER_LINEAR)
            Mr = cv2.getRotationMatrix2D((ins2.shape[1] / 2, ins2.shape[0] / 2), rng.uniform(0, 360), 1)
            ins2 = cv2.warpAffine(ins2, Mr, (ins2.shape[1], ins2.shape[0]), borderMode=cv2.BORDER_REFLECT)
            a2 = cv2.warpAffine(a2, Mr, (a2.shape[1], a2.shape[0]))
            y = int(cy + rng.normal(0, sp)) - ins2.shape[0] // 2
            x = int(cx + rng.normal(0, sp)) - ins2.shape[1] // 2
            if y < 0 or x < 0 or y + ins2.shape[0] >= H or x + ins2.shape[1] >= W:
                continue
            if fm[y:y + ins2.shape[0], x:x + ins2.shape[1]].mean() < 0.9:
                continue
            # luce: l'insetto prende in parte la luminosità della foglia dove cade
            zona_f = im[y:y + ins2.shape[0], x:x + ins2.shape[1]].astype(np.float32)
            k_l = 1 + (np.clip((zona_f.mean() + 1) / (ins2.mean() + 1) * 1.1, 0.5, 1.6) - 1) * 0.5
            blk = out[y:y + ins2.shape[0], x:x + ins2.shape[1]]
            out[y:y + ins2.shape[0], x:x + ins2.shape[1]] = blk * (1 - a2[..., None]) + np.clip(ins2 * k_l, 0, 255) * a2[..., None]
            messi += 1
    return np.clip(out, 0, 255).astype(np.uint8) if messi >= 6 else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default=str(DATA / "processed" / "manifest_v2_AG.csv"))
    ap.add_argument("--n-fumaggine", type=int, default=360)
    ap.add_argument("--n-cocciniglie", type=int, default=240)
    ap.add_argument("--n-cotonello", type=int, default=120)
    ap.add_argument("--seme", type=int, default=0)
    a = ap.parse_args()
    rng = np.random.default_rng(a.seme)
    random.seed(a.seme)
    rows = [r for r in csv.DictReader(open(a.manifest)) if r["split"] == "train"]
    sani = [r for r in rows if r["plant"].startswith("citrus_") and r["disease"] in ("", "healthy") and r["source"] in CAMPO]
    fum = [DATA / r["path"] for r in rows if r["disease"] == FUM and r["source"] in
           ("fumaggine", "observation", "inat_calabria", "agrumi_campo", "bugwood", "agrumi_articoli", "agrumi_web")]
    cocc = [(DATA / r["path"], r["pest"]) for r in rows if r["disease"] == "danno:cocciniglie"
            and r["source"] in ("ritagli", "agrumi_campo", "inat_calabria", "agrumi_bugwood", "bugwood")]
    coto = [(DATA / r["path"], r["pest"]) for r in rows if r["disease"] == "danno:cotonello"
            and r["source"] in ("ritagli", "agrumi_campo", "inat_calabria", "bugwood")]
    OUT.mkdir(parents=True, exist_ok=True)
    punti = primi_piani(sani, OUT / "clip_sani.json")
    sani = [r for r in sani if punti.get(r["path"], 0) >= 0.5]
    print("foto sane da vicino", len(sani), "fumaggine", len(fum), "cocciniglie", len(cocc), "cotonello", len(coto), flush=True)
    tas = tasselli_fumaggine(fum, random)
    gc = staccati(cocc, False, random)
    gw = staccati(coto, True, random)
    print("tasselli", len(tas), "gruppi di cocciniglie", len(gc), "gruppi di cotonello", len(gw), flush=True)
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    elenco = []
    random.shuffle(sani)
    coda = iter(sani * 3)

    def genera(n, tipo):
        fatti = 0
        while fatti < n:
            r = next(coda)
            im = leggi(DATA / r["path"])
            if im is None:
                continue
            if tipo == "fumaggine":
                t, da = tas[int(rng.integers(0, len(tas)))]
                nuova, dis, pest = metti_fumaggine(im, t, rng), FUM, ""
            else:
                gr = (gc if tipo == "cocciniglie" else gw)
                g = gr[int(rng.integers(0, len(gr)))]
                nuova, da, pest = metti_insetti(im, g, rng), g["foto"], g["pest"]
                dis = "danno:cocciniglie" if tipo == "cocciniglie" else "danno:cotonello"
            if nuova is None:
                continue
            nome = f"{tipo}_{len(elenco):04d}.jpg"
            cv2.imwrite(str(OUT_IMG / nome), nuova, [cv2.IMWRITE_JPEG_QUALITY, 90])
            elenco.append({"path": str((OUT_IMG / nome).relative_to(DATA)), "disease": dis, "pest": pest, "pianta": r["plant"],
                           "foto_sana": r["path"], "sintomo_da": str(Path(da).relative_to(DATA)) if str(da).startswith(str(DATA)) else da,
                           "tipo": tipo})
            fatti += 1
        print(tipo, fatti, flush=True)

    genera(a.n_fumaggine, "fumaggine")
    genera(a.n_cocciniglie, "cocciniglie")
    genera(a.n_cotonello, "cotonello")
    json.dump(elenco, open(OUT / "elenco.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("foto generate", len(elenco))
    return 0


if __name__ == "__main__":
    sys.exit(main())
