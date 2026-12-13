"""BioCLIP 2 accorciato: quanto si perde usando solo i primi strati (giro AU, 13/12/2026).

BioCLIP 2 è il 63% del modello dell'app (304 MB su 481) e la parte più lenta. Qui si prova a fermarlo prima della
fine: la caratteristica è il token CLS dopo il blocco k (di 24), passato per la stessa normalizzazione finale e
proiezione del modello completo (ln_post, proj). Nell'app basterebbe togliere gli ultimi 24 - k blocchi: stessi pesi
di BioCLIP 2, niente da riaddestrare nell'estrattore, peso e tempo di BioCLIP 2 ridotti di (24 - k) / 24.

1. --estrai: una sola passata per foto raccoglie i blocchi richiesti (cache riprendibile in
   data/processed/features_bioclip2_strati.npz); foto di campo di prova e validazione tutte, di addestramento al
   più --max-train (scelte a caso, seme fisso), perché il confronto è tra profondità sulle stesse foto;
2. lettori come nei giri pubblicati (3 per ingresso, pesi di campo) su [DINOv2-S, EfficientNet, BioCLIP 2 al
   blocco k x10, Pl@ntNet x10], malattie e insetti, stesse foto di prova; si confronta con k = 24 (il completo).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/prova_bioclip2_corto.py --estrai
     PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/prova_bioclip2_corto.py [disease pest]
"""
import argparse
import json
import random
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_bioclip as eb  # noqa: E402
import prova_estrattori as pe  # noqa: E402

CACHE = ROOT / "data/processed/features_bioclip2_strati.npz"
STRATI = (12, 16, 18, 20, 22, 24)


def foto(max_train):
    from plantcare.data.pipeline import read_manifest
    rows = read_manifest(ROOT / "data/processed/manifest_v2.csv")
    idx = [i for i in eb.selezione(rows) if rows[i]["source"] in pe.CAMPO]
    tr = [rows[i]["path"] for i in idx if rows[i]["split"] == "train"]
    altre = [rows[i]["path"] for i in idx if rows[i]["split"] != "train"]
    random.Random(0).shuffle(tr)
    return list(dict.fromkeys(altre + tr[:max_train]))


def estrai(max_train):
    import open_clip
    paths = [p for p in foto(max_train) if (ROOT / "data" / p).exists()]
    done = dict(np.load(CACHE, allow_pickle=True)["d"].item()) if CACHE.exists() else {}
    todo = [p for p in paths if p not in done]
    print(f"foto: {len(paths)}, già fatte {len(done)}, da fare {len(todo)}", flush=True)
    model, _, pre = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2")
    model.eval(); torch.set_num_threads(4)
    vis = model.visual; blocchi = vis.transformer.resblocks; presi = {}
    for k in STRATI:
        blocchi[k - 1].register_forward_hook(lambda m, i, o, k=k: presi.__setitem__(k, o))
    def testa(x, B):
        cls = x[:, 0] if x.shape[0] == B else x[0]  # batch per primo o sequenza per prima
        return vis.ln_post(cls) @ vis.proj
    dl = torch.utils.data.DataLoader(pe._Imgs(todo, pre), batch_size=64, num_workers=2)
    k = 0
    for x in dl:
        with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16):
            fin = model.encode_image(x).float()
            f = {s: testa(presi[s], len(x)).float() for s in STRATI}
        if k == 0:
            print("controllo: coseno tra blocco 24 ricostruito e uscita del modello",
                  float(F.cosine_similarity(f[24], fin).mean()), flush=True)
        for j, p in enumerate(todo[k:k + len(x)]):
            done[p] = np.stack([f[s][j].numpy() for s in STRATI]).astype(np.float16)
        k += len(x)
        if (k // 64) % 50 == 0:
            np.savez(CACHE, d=np.array(done, dtype=object), strati=np.array(STRATI))
            print(f"  {k}/{len(todo)}", flush=True)
    np.savez(CACHE, d=np.array(done, dtype=object), strati=np.array(STRATI))
    print("FATTO estrazione", flush=True)


def prova(teste, lettori, out):
    import improve_readers as ir
    import lettori_plantnet as lp
    from plantcare import readers as rd
    rows, feats = ir.load()
    d = np.load(CACHE, allow_pickle=True)["d"].item()
    idx = [i for i in eb.selezione(rows) if rows[i]["source"] in pe.CAMPO and rows[i]["path"] in d]
    sub = [rows[i] for i in idx]
    print("foto:", len(sub), {s: sum(r["split"] == s for r in sub) for s in ("train", "val", "test")}, flush=True)
    unit = lambda X: X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10
    fp = unit(lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub]))
    S = np.stack([d[r["path"]] for r in sub]).astype(np.float32)  # foto x strati x 768
    base = feats[idx]; res = {}
    for head in teste:
        res[head] = {}
        for j, s in enumerate(STRATI):
            X = np.concatenate([base, unit(S[:, j]), fp], 1)
            hd = rd.prepare_head(sub, X, head)
            y, src = hd.y["test"], np.array(hd.sources["test"])
            ens = [ir.fit(hd, X.shape[1], k, ir.FIELD) for k in range(lettori)]
            t = ir.calibrate(ir.probs(ens, hd.X["val"]), hd.y["val"])
            p = F.softmax(ir.probs(ens, hd.X["test"]).clamp_min(1e-9).log() / t, 1)
            ok = (p.argmax(1) == y).numpy()
            per = {f: [round(100 * ok[src == f].mean(), 2), int((src == f).sum())] for f in sorted(set(src))}
            res[head][s] = {"tutte": round(100 * ok.mean(), 2), "n": len(ok), "per_fonte": per}
            print(f"{head:8s} blocco {s:2d}  {100 * ok.mean():6.2f}  (n={len(ok)})  plantdoc={per.get('plantdoc', ['-'])[0]}  "
                  f"inat_sud={per.get('inat_sud', ['-'])[0]}  inat_calabria={per.get('inat_calabria', ['-'])[0]}", flush=True)
    json.dump(res, open(out, "w"), indent=1)
    print("salvato", out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("teste", nargs="*", default=["disease", "pest"])
    ap.add_argument("--estrai", action="store_true")
    ap.add_argument("--max-train", type=int, default=20000)
    ap.add_argument("--lettori", type=int, default=3)
    ap.add_argument("--out", default=str(ROOT / "data/processed/prova_bioclip2_corto.json"))
    a = ap.parse_args()
    estrai(a.max_train) if a.estrai else prova(a.teste, a.lettori, a.out)


if __name__ == "__main__":
    main()
