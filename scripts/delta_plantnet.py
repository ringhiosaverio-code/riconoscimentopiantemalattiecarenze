"""Porta l'estrattore Pl@ntNet riaddestrato dal Mac al cloud senza spostare tutto il modello.

Il riaddestramento (scripts/finetune_plantnet_mac.py) cambia solo gli ultimi blocchi del ViT e la normalizzazione
finale: si salvano solo quelli, in float16 (circa 57 MB per 4 blocchi, sotto il limite di GitHub), e nel cloud si
ricompone il modello completo partendo dal file originale di Pl@ntNet (Zenodo 10.5281/zenodo.10848263).

Uso:  python delta_plantnet.py estrai  MIGLIORE.pt DELTA.pt [--blocchi 4]      (sul Mac)
      python delta_plantnet.py componi ORIGINALE.pth.tar DELTA.pt COMPLETO.pt  (nel cloud)
"""
import argparse
import sys
from pathlib import Path

import torch

N_BLOCCHI = 12  # ViT-B/14


def chiavi_allenate(sd, blocchi):
    pref = tuple(f"blocks.{i}." for i in range(N_BLOCCHI - blocchi, N_BLOCCHI)) + ("norm.",)
    return [k for k in sd if k.startswith(pref)]


def estrai(a):
    s = torch.load(a.migliore, map_location="cpu", weights_only=True)
    sd = s["state_dict"]
    k = chiavi_allenate(sd, a.blocchi)
    delta = {"pesi": {x: sd[x].half() for x in k}, "blocchi": a.blocchi, "val": s.get("val"), "epoca": s.get("epoca"),
             "teste": {h: {n: v.half() for n, v in t.items()} for h, t in s.get("teste", {}).items()}}
    torch.save(delta, a.delta)
    print(len(k), "tensori,", f"{Path(a.delta).stat().st_size / 1e6:.0f} MB; val", s.get("val"), "epoca", s.get("epoca"))


def componi(a):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import argparse as _ap
    with torch.serialization.safe_globals([_ap.Namespace]):
        orig = torch.load(a.originale, map_location="cpu", weights_only=True)
    sd = orig.get("state_dict", orig.get("model", orig))
    sd = {k.replace("module.", ""): v for k, v in sd.items()}
    d = torch.load(a.delta, map_location="cpu", weights_only=True)
    manca = [k for k in d["pesi"] if k not in sd]
    if manca:
        raise SystemExit(f"chiavi assenti nel modello originale: {manca[:5]}")
    for k, v in d["pesi"].items():
        if v.shape != sd[k].shape:
            raise SystemExit(f"{k}: forma {tuple(v.shape)} diversa dall'originale {tuple(sd[k].shape)}")
        sd[k] = v.float()
    torch.save({"state_dict": sd, "val": d.get("val"), "epoca": d.get("epoca")}, a.completo)
    print(len(d["pesi"]), "tensori sostituiti; val", d.get("val"), "epoca", d.get("epoca"), "->", a.completo)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("estrai"); e.add_argument("migliore"); e.add_argument("delta"); e.add_argument("--blocchi", type=int, default=4)
    c = sub.add_parser("componi"); c.add_argument("originale"); c.add_argument("delta"); c.add_argument("completo")
    a = ap.parse_args()
    estrai(a) if a.cmd == "estrai" else componi(a)


if __name__ == "__main__":
    main()
