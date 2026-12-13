"""Temperatura di un lettore scelta sull'errore di calibrazione (ECE) di validazione, non sulla verosimiglianza.

Giro AT (13/12/2026): per gli insetti la temperatura che minimizza la verosimiglianza sulla validazione (0,775) lascia
un ECE di validazione del 3,7% (sopra la regola del 3%); con una temperatura un po' più alta le probabilità sono più
oneste. Si sceglie su una griglia la temperatura con l'ECE di validazione più basso (la prova non si guarda), la si
salva nel checkpoint dell'insieme e, se si dà --onnx, si corregge la costante nel modello web già esportato (la
divisione per la temperatura della testa: l'unica costante uguale alla temperatura vecchia).

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/giri/temperatura_ece.py \
       --modello models/vATd --manifest data/processed/manifest_v2_AM.csv --testa pest \
       [--onnx /dev/shm/webAT/plantcare.onnx]
"""
import argparse
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import distilla_lettori as dl  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_bioclip2 as lb  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.metrics import expected_calibration_error as ece  # noqa: E402


def correggi_onnx(path, vecchia, nuova):
    import onnx
    from onnx import numpy_helper as nh
    m = onnx.load(path)
    trovate = []
    for n in m.graph.node:
        if n.op_type != "Constant":
            continue
        for a in n.attribute:
            if a.name == "value":
                v = nh.to_array(a.t)
                if v.size == 1 and v.dtype.kind == "f" and abs(float(v.reshape(-1)[0]) - vecchia) < 1e-6:
                    trovate.append((n, a, v))
    if len(trovate) != 1:
        raise SystemExit(f"{path}: {len(trovate)} costanti uguali a {vecchia} (ne serve una sola)")
    n, a, v = trovate[0]
    a.t.CopyFrom(nh.from_array(np.full(v.shape, nuova, dtype=v.dtype), a.t.name))
    tmp = path + ".nuovo"
    onnx.save(m, tmp)
    Path(tmp).replace(path)
    print(f"{path}: {n.output[0]} {vecchia:.4f} -> {nuova:.4f}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modello", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--testa", default="pest")
    ap.add_argument("--onnx")
    args = ap.parse_args()
    sub, X = lb.ingresso(args.manifest)
    hd = rd.prepare_head(sub, X, args.testa)
    p_ck = ROOT / args.modello / f"ensemble_{args.testa}.pt"
    ck, ens = dl.carica(p_ck, X.shape[1])
    t0 = float(ck.get("temperatura_verosimiglianza", ck["temperature"]))
    with torch.no_grad():
        lv = ir.probs(ens, hd.X["val"]).clamp_min(1e-9).log()
    yv = hd.y["val"].numpy()
    griglia = [round(t0 * k, 4) for k in np.arange(0.85, 1.301, 0.01)]
    e = {t: ece(F.softmax(lv / t, 1).numpy(), yv) for t in griglia}
    t = min(e, key=e.get)
    print(f"{args.testa}: temperatura di verosimiglianza {t0:.4f} (ECE val {100 * ece(F.softmax(lv / t0, 1).numpy(), yv):.2f}%)"
          f" -> {t:.4f} (ECE val {100 * e[t]:.2f}%)")
    vecchia = float(ck["temperature"])
    full = torch.load(p_ck, map_location="cpu", weights_only=False)
    full["temperatura_verosimiglianza"] = t0
    full["temperature"] = t
    full["temperatura_scelta"] = "ECE di validazione (scripts/giri/temperatura_ece.py)"
    torch.save(full, p_ck)
    if args.onnx and abs(vecchia - t) > 1e-9:
        correggi_onnx(args.onnx, vecchia, t)


if __name__ == "__main__":
    main()
