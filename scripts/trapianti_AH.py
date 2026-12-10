"""Giro AH: fumaggine vera trapiantata su foglie sane di agrumi in campo (solo addestramento).

In rete ci sono poche foto di fumaggine su agrumi in campo, mentre abbiamo centinaia di foto di agrumi sani in campo
(iNaturalist, addestramento) e molte foto di fumaggine fatte da vicino. Qui si prende la patina vera dalle seconde e
la si mette sulle prime: non si inventa nulla, si sposta un sintomo vero su una foglia vera. La fumaggine è uno
strato sopra la foglia: sovrapporlo è fisicamente sensato.
- Foglie: il colore da solo unisce tutta la chioma in una macchia (prove 1-3: patina su chiome intere, finta); le
  foglie si separano con lo spartiacque sui bordi di luminosità e si tengono solo quelle con forma da foglia.
- Patina: tasselli quasi tutti neri e opachi dalle foto di fumaggine di campo dell'addestramento; su 1-2 foglie una
  zona irregolare (30-95% della foglia) riempita col tassello adattato alla foglia, con la luce della foto e un poco
  delle nervature sotto. Si scartano le foto in cui la patina copre meno del 2% della foto (invisibile).
- Cocciniglie e cotonello: provati (insetti staccati e incollati a gruppi), ma alla grandezza vera sono puntini
  invisibili o sembrano buchi: etichettare così foglie in pratica sane insegnerebbe falsi allarmi. Il codice resta,
  ma di norma se ne fanno 0.
Etichette: fumaggine e la coltura della foto sana (specie di iNaturalist). Foto di destinazione e di partenza sono
tutte di addestramento: le foto di prova, di validazione e del banco non sono mai toccate.

Uso: python scripts/trapianti_AH.py [--n-fumaggine 360 --seme 0]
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
    """Foglie riconoscibili una per una. Il colore da solo unisce tutta la chioma in una macchia: qui si separano le
    foglie con lo spartiacque (watershed) sui bordi di luminosità, partendo dall'interno liscio delle foglie (verde e
    con gradiente basso). Si tengono le parti compatte (area / involucro convesso almeno 0,88), allungate come una
    foglia (lati 1,4-4,5), piene come un'ellisse, lisce dentro (non siepi o erba) e con il contorno regolare.
    Restituisce [(maschera, lunghezza)]."""
    H, W = im.shape[:2]
    h, s, v = hsv01(im)
    m = ((h >= 65) & (h <= 175) & (s >= 0.15) & (v >= 0.12)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    if m.sum() < 0.05 * H * W:
        return []
    L = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2LAB)[..., 0].astype(np.float32), (0, 0), 1.5 * max(H, W) / 512)
    g = np.hypot(cv2.Sobel(L, cv2.CV_32F, 1, 0), cv2.Sobel(L, cv2.CV_32F, 0, 1))
    soglia = np.quantile(g[m > 0], 0.55)
    k = max(3, round(5 * max(H, W) / 512)) | 1
    inner = cv2.erode(((m > 0) & (g < soglia)).astype(np.uint8), np.ones((k, k), np.uint8))
    n, mk, st, _ = cv2.connectedComponentsWithStats(inner, 8)
    markers = np.zeros((H, W), np.int32)
    markers[cv2.dilate(m, np.ones((3, 3), np.uint8)) == 0] = 1
    k2 = 2
    for c in range(1, n):
        if st[c, 4] >= 0.002 * H * W:
            markers[mk == c] = k2
            k2 += 1
    ws = cv2.watershed(im, markers)
    out = []
    for c in range(2, k2):
        comp = cv2.morphologyEx(((ws == c) & (m > 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((k, k), np.uint8))
        area = comp.sum()
        if not 0.01 * H * W <= area <= 0.3 * H * W:
            continue
        cs, _ = cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cnt = max(cs, key=cv2.contourArea)
        ca = cv2.contourArea(cnt)
        hull = cv2.contourArea(cv2.convexHull(cnt)) + 1e-6
        (_, _), (a, b), _ = cv2.minAreaRect(cnt)
        lung, larg = max(a, b), max(1.0, min(a, b))
        giro = cv2.arcLength(cv2.approxPolyDP(cnt, 0.004 * cv2.arcLength(cnt, True), True), True)
        if not (ca / hull >= 0.88 and 1.4 <= lung / larg <= 4.5 and ca / (a * b + 1e-6) >= 0.6
                and giro ** 2 / (4 * np.pi * ca + 1e-6) <= 2.2):
            continue
        bordo = ((cnt[:, 0, 0] <= 2) | (cnt[:, 0, 1] <= 2) | (cnt[:, 0, 0] >= W - 3) | (cnt[:, 0, 1] >= H - 3)).mean()
        if bordo > 0.25 or lung < 0.12 * max(H, W):  # pezzi tagliati dal bordo, foglie troppo piccole
            continue
        fm = np.zeros((H, W), np.uint8)
        cv2.drawContours(fm, [cnt], -1, 1, -1)
        dentro = cv2.erode(fm, np.ones((k, k), np.uint8)) > 0
        if dentro.sum() == 0 or np.median(g[dentro]) > soglia:  # superficie ruvida: siepe, erba, chioma lontana
            continue
        out.append((fm.astype(bool) & (m > 0), lung))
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
    """Patina vera su 1-2 foglie singole: per ogni foglia una zona irregolare (30-95% della foglia) riempita con il
    tassello vero adattato al riquadro della foglia (girato a caso), con la luce della foto e un poco delle nervature
    della foglia sotto (la patina è sottile)."""
    foglie = foglie_singole(im)
    if not foglie:
        return None
    H, W = im.shape[:2]
    a = np.zeros((H, W), np.float32)
    tex = np.zeros((H, W, 3), np.float32)
    for i in rng.permutation(len(foglie))[:int(rng.integers(1, 3))]:
        fm, lung = foglie[i]
        z = zona(fm, lung, rng.uniform(0.3, 0.95), rng) * rng.uniform(0.85, 0.97)
        ys, xs = np.nonzero(z > 0.02)
        if len(ys) == 0:
            continue
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        t = np.rot90(tassello, int(rng.integers(0, 4)))
        t = t if rng.random() < 0.5 else t[:, ::-1]
        nuovo = z > a
        blocco = np.zeros((H, W, 3), np.float32)
        blocco[y0:y1, x0:x1] = cv2.resize(np.ascontiguousarray(t), (x1 - x0, y1 - y0), interpolation=cv2.INTER_CUBIC)
        tex[nuovo] = blocco[nuovo]
        a = np.maximum(a, z)
    if a.mean() < 0.02:  # patina troppo piccola per vederla
        return None
    grana = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 0.8) * max(4.0, tassello.std()) * 0.5
    grigio = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    nervature = grigio - cv2.GaussianBlur(grigio, (0, 0), 3)  # dettagli fini della foglia che restano visibili
    tex = tex + (grana + 0.3 * nervature)[..., None]
    # luce della foto: la luminosità locale della foglia modula lo strato (ombre e riflessi restano)
    lum = cv2.GaussianBlur(grigio, (0, 0), W / 60)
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
    ap.add_argument("--n-cocciniglie", type=int, default=0)
    ap.add_argument("--n-cotonello", type=int, default=0)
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
    gc = staccati(cocc, False, random) if a.n_cocciniglie else []
    gw = staccati(coto, True, random) if a.n_cotonello else []
    print("tasselli", len(tas), "gruppi di cocciniglie", len(gc), "gruppi di cotonello", len(gw), flush=True)
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    elenco = []
    random.shuffle(sani)
    coda = iter(sani * 3)

    def genera(n, tipo):
        fatti = 0
        while fatti < n:
            r = next(coda, None)
            if r is None:  # finite le foto sane (ognuna si usa al più 3 volte)
                break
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
