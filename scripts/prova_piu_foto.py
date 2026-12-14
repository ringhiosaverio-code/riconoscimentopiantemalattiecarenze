"""Più foto della stessa pianta: quanto migliora la diagnosi e come conviene unirle (14/12/2026).

Le osservazioni di iNaturalist hanno spesso più foto dello stesso individuo (foglia, rovescio, frutto, pianta intera):
è il caso dell'utente che aggiunge foto nell'app. Sulle foto di validazione e prova del manifest si confrontano:
- una foto sola (media su tutte le foto delle osservazioni con più foto);
- 2 foto e tutte le foto (al più 6) dell'osservazione, unite con tre regole: media delle probabilità (ora nell'app per
  coltura, malattie e carenze), media dei logaritmi (prodotto normalizzato: ogni foto è un indizio indipendente) e
  massimo per classe (ora nell'app per gli insetti).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/prova_piu_foto.py models/vAWd \
       [BIOCLIP_EXTRA=npz in più] [--manifest data/processed/manifest_stessa_pianta.csv]  (con le altre foto delle stesse osservazioni,
       scripts/foto_stessa_pianta.py)
"""
import argparse
import collections
import json
import sys
from pathlib import Path

import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import lettori_bioclip2 as lb  # noqa: E402
import prova_stagioni as ps  # noqa: E402

CHIAVI = ("osservazione", "observation", "observation_id", "obs_id")


def chiave_foto(p):
    p = str(p).replace("\\", "/")
    return p[p.index("images/"):] if "images/" in p else p


def osservazioni():
    """foto (percorso da images/) -> id dell'osservazione, da tutti i json delle fonti scaricate."""
    out = {}

    def visita(x):
        if isinstance(x, dict):
            o = next((x[k] for k in CHIAVI if x.get(k)), None)
            p = x.get("path") or x.get("file")
            if o and isinstance(p, str):
                out[chiave_foto(p)] = str(o)
            for v in x.values():
                if isinstance(v, (dict, list)):
                    visita(v)
        elif isinstance(x, list):
            for v in x:
                visita(v)

    for f in sorted((ROOT / "data/external").glob("*/*.json")):
        if f.stat().st_size > 300e6:
            continue
        try:
            visita(json.load(open(f)))
        except (ValueError, UnicodeDecodeError):
            pass
    return out


def unisci(p, regola):
    if regola == "media":
        return p.mean(0)
    if regola == "log":
        return torch.softmax(p.clamp_min(1e-9).log().mean(0), 0)
    return p.max(0).values / p.max(0).values.sum()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--manifest", default="data/processed/manifest_v2_AV.csv")
    ap.add_argument("--teste", default="disease,pest,plant")
    ap.add_argument("--json", default=None)
    args = ap.parse_args()
    obs = osservazioni()
    print("foto con osservazione:", len(obs), flush=True)
    # le foto in più delle stesse osservazioni si tengono tutte, come le foto di campo (niente campione per classe)
    lb.eb.pe.CAMPO.add("stessa_pianta")
    sub, X = lb.ingresso(args.manifest)
    ris = {}
    for head in args.teste.split(","):
        # classi del modello; la coltura legge [DINOv2-S, EfficientNet-B0, Pl@ntNet x10] senza BioCLIP
        classes = list(torch.load(ROOT / args.base / f"ensemble_{head}.pt", map_location="cpu",
                                  weights_only=False)["classes"])
        Xh = np.concatenate([X[:, :1664], X[:, 2432:]], 1) if head == "plant" else X
        index = {c: i for i, c in enumerate(classes)}
        for split in ("val", "test"):
            idx = [i for i, r in enumerate(sub) if r["split"] == split and r.get(head) in index]
            gruppi = collections.defaultdict(list)
            for j, i in enumerate(idx):
                o = obs.get(chiave_foto(sub[i]["path"]))
                if o:  # stessa osservazione = stessa pianta, anche con fonti diverse (le foto in più di stessa_pianta)
                    gruppi[o].append(j)
            # prima la foto già nel manifest, poi le altre della stessa osservazione
            gruppi = {k: sorted(v, key=lambda j: sub[idx[j]]["source"] == "stessa_pianta")[:6]
                      for k, v in gruppi.items() if len(v) >= 2}
            with torch.no_grad():  # lettore congiunto, più gli esperti BioCLIP 2 se ci sono
                p = ps.probabilita_X(args.base, head, len(classes), torch.from_numpy(Xh[idx]), Xh.shape[1])
            y = torch.tensor([index[sub[i][head]] for i in idx])
            H = classes.index("healthy") if "healthy" in classes else -1
            conta = collections.Counter()
            for o, js in gruppi.items():
                yy = int(y[js[0]])
                if any(int(y[j]) != yy for j in js):
                    continue  # etichette diverse nella stessa osservazione: si salta
                conta["oss"] += 1; conta["foto"] += len(js)
                conta["sana"] += yy == H
                una = float((p[js].argmax(1) == yy).float().mean())
                conta["una"] += una; conta["s_una"] += una * (yy == H)
                for k, sel in (("2", js[:2]), ("tutte", js)):
                    for regola in ("media", "log", "max"):
                        ok = int(unisci(p[sel], regola).argmax()) == yy
                        conta[f"{k}_{regola}"] += ok; conta[f"s_{k}_{regola}"] += ok and yy == H
            n = conta["oss"]
            r = {"osservazioni": n, "foto": conta["foto"], "sane": conta["sana"],
                 "una_foto": round(100 * conta["una"] / max(n, 1), 2)}
            for k in ("2", "tutte"):
                for regola in ("media", "log", "max"):
                    r[f"{k}_{regola}"] = round(100 * conta[f"{k}_{regola}"] / max(n, 1), 2)
            if conta["sana"]:  # piante sane: unire le foto non deve dare più falsi allarmi
                ns = conta["sana"]
                r["sane_una_foto"] = round(100 * conta["s_una"] / ns, 2)
                for k in ("2", "tutte"):
                    for regola in ("media", "log", "max"):
                        r[f"sane_{k}_{regola}"] = round(100 * conta[f"s_{k}_{regola}"] / ns, 2)
            ris.setdefault(head, {})[split] = r
            print(head, split, json.dumps(r), flush=True)
    if args.json:
        json.dump(ris, open(args.json, "w"), indent=1)


if __name__ == "__main__":
    main()
