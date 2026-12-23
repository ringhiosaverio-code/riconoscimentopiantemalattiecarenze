"""I lettori del modello pubblicato, ricavati dal file dell'app, applicati a caratteristiche già calcolate.

I lettori in PyTorch dei giri passati non ci sono più, ma sono dentro il modello dell'app (ONNX). Qui il modello si
taglia in due senza cambiare nulla:
- leggeri.onnx  dalla foto alle caratteristiche leggere: DINOv2-S + EfficientNet (1664 valori) e quelle del ramo
                riaddestrato sulle malattie (2048 valori);
- lettori.onnx  da queste, più BioCLIP 2 x10 e Pl@ntNet x10, alle risposte finali dell'app (coltura, malattia,
                carenza, insetto) con esperti, spinte e temperature comprese.
Così la risposta del modello pubblicato su migliaia di foto costa pochi secondi, e un'aggiunta (per esempio un encoder
nuovo) si misura contro l'app vera e non contro lettori rifatti da capo.

Uso: python scripts/lettori_pubblicati.py taglia MODELLO.onnx CARTELLA_PEZZI
     python scripts/lettori_pubblicati.py leggeri CARTELLA_PEZZI elenco.txt CARTELLA_CACHE [--thread 4]
     python scripts/lettori_pubblicati.py controlla MODELLO.onnx CARTELLA_PEZZI CARTELLA_CACHE [--n 12]
"""
import argparse
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

F_BASE = "/Concat_2_output_0"        # DINOv2-S + EfficientNet
F_BIOCLIP2 = "/Mul_2_output_0"       # BioCLIP 2 unitario x10
F_PLANTNET = "/Mul_3_output_0"       # Pl@ntNet unitario x10
F_RAMO = "/disease/Concat_output_0"  # ramo riaddestrato: CLS, media dei gettoni, EfficientNet
USCITE = ("plant", "disease", "deficiency", "pest")
BLOCCO = 512


def taglia(modello, dest):
    import onnx
    dest.mkdir(parents=True, exist_ok=True)
    onnx.utils.extract_model(str(modello), str(dest / "leggeri.onnx"), ["image"], [F_BASE, F_RAMO], check_model=False)
    onnx.utils.extract_model(str(modello), str(dest / "lettori.onnx"), [F_BASE, F_BIOCLIP2, F_PLANTNET, F_RAMO],
                             list(USCITE), check_model=False)
    for n in ("leggeri", "lettori"):
        print(n, round((dest / f"{n}.onnx").stat().st_size / 1e6, 1), "MB")


def sessione(f, thread=4):
    import onnxruntime as ort
    so = ort.SessionOptions()
    so.intra_op_num_threads = thread
    return ort.InferenceSession(str(f), so)


def leggeri(pezzi, elenco, dest, thread):
    from prova_utente import prepara
    dest.mkdir(parents=True, exist_ok=True)
    vecchi = sorted(dest.glob("blocco_*.txt"))
    fatte = {p for f in vecchi for p in f.read_text(encoding="utf-8").splitlines()}
    todo = [p for p in dict.fromkeys(Path(elenco).read_text(encoding="utf-8").splitlines()) if p and p not in fatte]
    print(len(todo), "foto da calcolare", flush=True)
    s, t0 = sessione(pezzi / "leggeri.onnx", thread), time.time()
    for c in range(0, len(todo), BLOCCO):
        sub, g, r = todo[c:c + BLOCCO], [], []
        for p in sub:
            a, b = s.run([F_BASE, F_RAMO], {"image": prepara(ROOT / "data" / p)[:1]})
            g.append(a[0])
            r.append(b[0])
        stem = dest / f"blocco_{len(vecchi) + c // BLOCCO:05d}"
        np.save(f"{stem}.g.npy", np.stack(g).astype(np.float16))
        np.save(f"{stem}.ramo.npy", np.stack(r).astype(np.float16))
        Path(f"{stem}.txt").write_text("\n".join(sub), encoding="utf-8")
        print(f"  {c + len(sub)}/{len(todo)} {(time.time() - t0) / (c + len(sub)):.3f} s/foto", flush=True)


def unit10(X):
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10


def risposte(pezzi, cache, paths, thread=4, batch=256):
    """Probabilità del modello pubblicato, {lettore: foto x classi}, dalle caratteristiche in cache."""
    import estrai_encoder as ee
    cache = Path(cache)
    base, ramo = ee.leggi(cache / "leggeri", paths, "g"), ee.leggi(cache / "leggeri", paths, "ramo")
    b2, pn = unit10(ee.leggi(cache / "bioclip2", paths, "g")), unit10(ee.leggi(cache / "plantnet", paths, "g"))
    s, parti = sessione(Path(pezzi) / "lettori.onnx", thread), []
    for i in range(0, len(paths), batch):
        k = slice(i, i + batch)
        parti.append(s.run(list(USCITE), {F_BASE: base[k], F_BIOCLIP2: b2[k], F_PLANTNET: pn[k], F_RAMO: ramo[k]}))
    return {u: np.concatenate([p[j] for p in parti]) for j, u in enumerate(USCITE)}


def controlla(modello, pezzi, cache, n, thread):
    """Le risposte ricomposte devono essere quasi quelle del modello intero (restano gli arrotondamenti a 8 bit)."""
    from prova_utente import prepara
    fatte = [set(p for f in (cache / e).glob("blocco_*.txt") for p in f.read_text(encoding="utf-8").splitlines())
             for e in ("leggeri", "bioclip2", "plantnet")]
    paths = sorted(set.intersection(*fatte))
    paths = paths[:: max(1, len(paths) // n)][:n]
    r, s = risposte(pezzi, cache, paths, thread), sessione(modello, thread)
    uguali, scarto = {u: 0 for u in USCITE}, {u: 0.0 for u in USCITE}
    for i, p in enumerate(paths):
        out = s.run(list(USCITE), {"image": prepara(ROOT / "data" / p)[:1]})
        for u, o in zip(USCITE, out):
            uguali[u] += int(o[0].argmax() == r[u][i].argmax())
            scarto[u] = max(scarto[u], float(np.abs(o[0] - r[u][i]).max()))
    print(f"prima risposta uguale su {len(paths)} foto:", uguali, "scarto massimo di probabilità:",
          {u: round(v, 3) for u, v in scarto.items()})


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("taglia")
    t.add_argument("modello", type=Path)
    t.add_argument("pezzi", type=Path)
    g = sub.add_parser("leggeri")
    g.add_argument("pezzi", type=Path)
    g.add_argument("elenco")
    g.add_argument("cache", type=Path)
    g.add_argument("--thread", type=int, default=4)
    c = sub.add_parser("controlla")
    c.add_argument("modello", type=Path)
    c.add_argument("pezzi", type=Path)
    c.add_argument("cache", type=Path)
    c.add_argument("--n", type=int, default=12)
    c.add_argument("--thread", type=int, default=4)
    a = ap.parse_args()
    if a.cmd == "taglia":
        taglia(a.modello, a.pezzi)
    elif a.cmd == "leggeri":
        leggeri(a.pezzi, a.elenco, a.cache / "leggeri", a.thread)
    else:
        controlla(a.modello, a.pezzi, a.cache, a.n, a.thread)


if __name__ == "__main__":
    main()
