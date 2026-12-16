"""Aggiornare i lettori pubblicati con foto nuove senza riaddestrarli da zero (giro AN, 11/12/2026).

Riaddestrare da zero l'insieme e gli allievi cambia molte risposte anche dove i dati non sono cambiati (giro AM:
189 foto di validazione e prova perse e 150 riprese, quasi tutte su classi lontane da quelle nuove). Qui si parte
dagli allievi pubblicati e si continua l'addestramento per poche epoche, con un tasso basso, imitando:
- sulle foto già note, le risposte degli allievi pubblicati (non dimenticare);
- sulle foto nuove (--fonti), il maestro riaddestrato con quelle foto (models/<--maestro-nuovo>), più l'etichetta;
  con --maestro-nuovo etichetta, senza maestro: 0,8 all'etichetta e 0,2 alle risposte degli allievi pubblicati
  (giro AO: un maestro riaddestrato da zero costa ore e cambia le risposte altrove).
È la distillazione di scripts/distilla_lettori.py con un altro punto di partenza e un altro maestro.

Uso: PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/aggiorna_lettori.py \
       --base models/vAGd --maestro-nuovo models/vAM --fonti vite_inat --manifest data/processed/manifest_v2_AM.csv \
       --out models/vANd --teste disease,pest
"""
import argparse
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import improve_readers as ir  # noqa: E402
import estrai_bioclip as eb  # noqa: E402
import distilla_lettori as dl  # noqa: E402
import lettori_plantnet as lp  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.data.pipeline import read_manifest  # noqa: E402

LAB = {"plantvillage", "ip102"}
SUD = {"inat_sud", "inat_med", "inat_calabria", "danni", "verificate"}


def aggiorna(m, hd, tp, nuove, epochs, lr, T=2.0, alpha=0.7, seed=0, ripeti=26, ripasso=None, ripeti_ripasso=0,
             peso_nuove=None):
    counts = torch.bincount(hd.y["train"], minlength=len(hd.classes)).float().clamp(min=1)
    cw = (counts.sum() / counts).sqrt(); cw = cw / cw.mean()
    sw = torch.tensor([ir.FIELD.get(s, 1.0) for s in hd.sources["train"]])
    if peso_nuove is not None:
        sw[nuove] = peso_nuove
    X, y = hd.X["train"], hd.y["train"]
    opt = torch.optim.AdamW(m.parameters(), lr=lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs)
    g = torch.Generator().manual_seed(seed)
    # le foto nuove sono poche: si ripetono in ogni gruppo (26 su 512, un ventesimo; altrimenti 555 su 130 mila)
    idx_nuove = nuove.nonzero().squeeze(1)
    # ripasso (giro AV2): foto già note delle classi che le nuove possono rubare (minatrice, agrumi sani), ripetute
    # anche loro, con le risposte degli allievi pubblicati come maestro, perché non cambino
    idx_rip = ripasso if ripasso is not None and ripeti_ripasso else torch.zeros(0, dtype=torch.long)
    for _ in range(epochs):
        m.train(); perm = torch.randperm(len(X), generator=g)
        for i in range(0, len(X), 512):
            b = perm[i:i + 512]
            if len(idx_nuove):
                b = torch.cat([b, idx_nuove[torch.randint(len(idx_nuove), (ripeti,), generator=g)]])
            if len(idx_rip):
                b = torch.cat([b, idx_rip[torch.randint(len(idx_rip), (ripeti_ripasso,), generator=g)]])
            out = m(X[b])
            kd = F.kl_div(F.log_softmax(out / T, 1), tp[b], reduction="none").sum(1) * T * T
            ce = F.cross_entropy(out, y[b], weight=cw, label_smoothing=0.05, reduction="none")
            loss = ((alpha * kd + (1 - alpha) * ce) * sw[b]).mean()
            opt.zero_grad(); loss.backward(); opt.step()
        sched.step()
    m.eval()
    return m


def allarga(studs, vecchie, classi, seed=0):
    """Classi nuove (giro BB): l'ultimo strato di ogni allievo si allarga alle classi in più. Le classi note tengono i
    loro pesi; le nuove partono con pesi piccoli e bias basso, così le risposte iniziali restano quelle di prima."""
    pos = torch.tensor([classi.index(c) for c in vecchie])
    g = torch.Generator().manual_seed(seed)
    out = []
    for m in studs:
        st = {k: v.clone() for k, v in m.state_dict().items()}
        W, b = st["net.4.weight"], st["net.4.bias"]
        W2 = torch.randn(len(classi), W.shape[1], generator=g) * float(W.std()) * 0.1
        b2 = torch.full((len(classi),), float(b.min()) - 2.0)
        W2[pos], b2[pos] = W, b
        st["net.4.weight"], st["net.4.bias"] = W2, b2
        r = rd.Reader(m.net[0].weight.shape[0], len(classi), hidden=1024)
        r.load_state_dict(st); r.eval(); out.append(r)
    return out


def bersagli(models, hd, nuove, nuove_cl):
    """Risposte dei lettori pubblicati da imitare (0 sulle classi nuove); sulle foto nuove 0,8 all'etichetta."""
    with torch.no_grad():
        tp = F.softmax(ir.probs(models, hd.X["train"]).clamp_min(1e-9).log() / 2.0, 1)
        if len(nuove_cl):
            tp[:, nuove_cl] = 0
            tp = tp / tp.sum(1, keepdim=True)
        y = torch.as_tensor(np.asarray(hd.y["train"]))[nuove]
        tp[nuove] = 0.8 * F.one_hot(y, len(hd.classes)).float() + 0.2 * tp[nuove]
    return tp


def misura(nome, p, hd, split, H):
    y, src = hd.y[split], np.array(hd.sources[split])
    pr = (p.clamp_min(1e-9).log() + (0.2 * F.one_hot(torch.tensor(H), p.shape[1]) if H is not None else 0)).argmax(1)
    ok = (pr == y).float()
    campo = torch.tensor([s not in LAB for s in src]); sud = torch.tensor([s in SUD for s in src])
    extra = ""
    if H is not None:  # lettore delle malattie, foto di campo: falsi allarmi e malattie date per sane (giro AP)
        sana, detta = (y == H) & campo, (pr == H)
        extra = f" | campo: sane dette malate {int((sana & ~detta).sum())}/{int(sana.sum())}, " \
                f"malate dette sane {int((~(y == H) & campo & detta).sum())}/{int(((y != H) & campo).sum())}"
    print(f"  {nome:8s} {split:4s} tutte={100*ok.mean():.2f} campo={100*ok[campo].mean():.2f} "
          f"sud={100*ok[sud].mean():.2f}{extra}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--maestro-nuovo", required=True)
    ap.add_argument("--fonti", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--teste", default="disease,pest")
    ap.add_argument("--epoche", type=int, default=6)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--ripeti", type=int, default=26, help="foto nuove aggiunte a ogni gruppo di 512")
    ap.add_argument("--max-per-classe", type=int, default=0,
                    help="al più tante foto nuove per classe (le altre restano come foto già note)")
    ap.add_argument("--ripasso", default="",
                    help="classi già note da ripetere, separate da virgole; classe@coltura1|coltura2 per una coltura")
    ap.add_argument("--ripeti-ripasso", type=int, default=0)
    ap.add_argument("--peso-nuove", type=float, default=None, help="peso delle foto nuove (altrimenti quello della fonte)")
    ap.add_argument("--percorsi", default="",
                    help="JSON con le foto già note rietichettate (voci con \"rietichetta\") o nuove di una fonte già presente (voci con \"nuova\", giro BC): contano come foto nuove")
    ap.add_argument("--esperti", action="store_true",
                    help="aggiorna anche gli esperti BioCLIP 2 della base (esperti_<testa>.pt, giro AW) allo stesso modo")
    ap.add_argument("--bioclip", default="features_bioclip_224",
                    help="caratteristiche BioCLIP dei lettori di base (features_bioclip2_224 dalla v28, giro AT)")
    args = ap.parse_args()
    fonti = set(args.fonti.split(","))
    if args.bioclip != "features_bioclip_224":  # lettori su BioCLIP 2 (v28): stesso ingresso di lettori_bioclip2.py
        import lettori_bioclip2 as lb
        sub, X = lb.ingresso(args.manifest, args.bioclip)
    else:
        rows = read_manifest(ROOT / args.manifest)
        paths = [ROOT / "data" / r["path"] for r in rows]
        feats = np.concatenate([rd.extract_features(paths, b, ROOT / f"data/processed/features_{b}_224")
                                for b in ("vit_small_patch14_dinov2.lvd142m", "efficientnet_b0")], axis=1)
        idx = eb.selezione(rows); sub = [rows[i] for i in idx]
        d = np.load(ROOT / "data/processed/features_bioclip_224.npz", allow_pickle=True)["d"].item()
        fb = np.stack([d[r["path"]] for r in sub]).astype(np.float32)
        fb = fb / np.linalg.norm(fb, axis=1, keepdims=True) * 10
        fp = lp.carica_pn([str(ROOT / "data" / r["path"]) for r in sub])
        fp = fp / (np.linalg.norm(fp, axis=1, keepdims=True) + 1e-6) * 10
        X = np.concatenate([feats[idx], fb, fp], 1)
    out = ROOT / args.out; out.mkdir(parents=True, exist_ok=True)
    for head in args.teste.split(","):
        hd = rd.prepare_head(sub, X, head)
        ck, studs = dl.carica(ROOT / args.base / f"ensemble_{head}.pt", X.shape[1])
        nuovo = None if args.maestro_nuovo == "etichetta" else \
            dl.carica(ROOT / args.maestro_nuovo / f"ensemble_{head}.pt", X.shape[1])[1]
        vecchie = list(ck["classes"])
        nuove_cl = [i for i, c in enumerate(hd.classes) if c not in vecchie]
        if nuove_cl:  # classi nuove (giro BB): l'ultimo strato si allarga
            assert set(vecchie) <= set(hd.classes), head
            print(f"== {head}: classi nuove {[hd.classes[i] for i in nuove_cl]}", flush=True)
            studs = allarga(studs, vecchie, list(hd.classes))
            assert nuovo is None, "con classi nuove solo --maestro-nuovo etichetta"
        else:
            assert vecchie == list(hd.classes), head
        cl = set(hd.classes)
        righe = [r for r in sub if r["split"] == "train" and r.get(head) in cl]
        assert len(righe) == len(hd.sources["train"])
        riet = set()
        if args.percorsi:  # giro BB: foto già note con un'etichetta nuova (il danno) imparano l'etichetta, non la base
            import json
            riet = {f["path"] for f in json.load(open(ROOT / args.percorsi, encoding="utf-8"))
                    if f.get("rietichetta") or f.get("nuova")}
        nuove = torch.tensor([r["source"] in fonti or r["path"] in riet for r in righe])
        if args.max_per_classe:
            gen = np.random.default_rng(0)
            for c in range(len(hd.classes)):
                ic = (nuove & (hd.y["train"] == c)).nonzero().squeeze(1).numpy()
                if len(ic) > args.max_per_classe:
                    nuove[gen.choice(ic, len(ic) - args.max_per_classe, replace=False)] = False
        ripasso = None
        if args.ripasso:
            voci = [v.split("@") for v in args.ripasso.split(",")]
            vuole = [(c, set(col[0].split("|")) if col else None) for c, *col in voci]
            ripasso = torch.tensor([i for i, r in enumerate(righe) if not nuove[i] and r["source"] not in fonti and any(
                r[head] == c and (cs is None or r.get("plant") in cs) for c, cs in vuole)], dtype=torch.long)
            print(f"   ripasso: {len(ripasso)} foto già note", flush=True)
        if nuovo is None:
            tp = bersagli(studs, hd, nuove, nuove_cl)
        else:
            with torch.no_grad():
                tp = F.softmax(ir.probs(studs, hd.X["train"]).clamp_min(1e-9).log() / 2.0, 1)
                tp[nuove] = F.softmax(ir.probs(nuovo, hd.X["train"][nuove]).clamp_min(1e-9).log() / 2.0, 1)
        H = hd.classes.index("healthy") if head == "disease" else None
        t0 = float(ck["temperature"])
        with torch.no_grad():  # risposte dei lettori pubblicati, per misurare il pool con gli esperti prima
            pb = {split: ir.probs(studs, hd.X[split]) for split in ("val", "test")}
        with torch.no_grad():
            for split in ("val", "test"):
                misura("prima", F.softmax(ir.probs(studs, hd.X[split]).clamp_min(1e-9).log() / t0, 1), hd, split, H)
        print(f"== {head}: {int(nuove.sum())} foto nuove, {len(studs)} allievi", flush=True)
        studs = [aggiorna(m, hd, tp, nuove, args.epoche, args.lr, seed=s, ripeti=args.ripeti, ripasso=ripasso,
                          ripeti_ripasso=args.ripeti_ripasso, peso_nuove=args.peso_nuove) for s, m in enumerate(studs)]
        with torch.no_grad():
            for split in ("val", "test"):
                misura("dopo", F.softmax(ir.probs(studs, hd.X[split]).clamp_min(1e-9).log() / t0, 1), hd, split, H)
        salva = {"models": [m.state_dict() for m in studs], "temperature": t0, "classes": hd.classes}
        if ck.get("ingresso"):
            salva["ingresso"] = ck["ingresso"]
        torch.save(salva, out / f"ensemble_{head}.pt")
        fe = ROOT / args.base / f"esperti_{head}.pt"
        if args.esperti and fe.exists():  # esperti BioCLIP 2 (giro AW): stesso aggiornamento sulla loro fetta
            e = torch.load(fe, map_location="cpu", weights_only=False)
            i, j = e["fetta"]
            E = []
            for st in e["models"]:
                m = rd.Reader(j - i, len(e["classes"]), hidden=1024); m.load_state_dict(st); m.eval(); E.append(m)
            if list(e["classes"]) != list(hd.classes):
                E = allarga(E, list(e["classes"]), list(hd.classes), seed=1)
            he = rd.HeadData(hd.classes, {k: hd.X[k][:, i:j].contiguous() for k in hd.X}, hd.y, hd.sources)
            w0, w1 = e["pesi"]

            def pool(pj, E_, split):
                return F.softmax(w0 * pj.clamp_min(1e-9).log() + w1 * ir.probs(E_, he.X[split]).clamp_min(1e-9).log(), 1)
            with torch.no_grad():
                for split in ("val", "test"):
                    misura("poolprima", pool(pb[split], E, split), hd, split, H)
            tpe = bersagli(E, he, nuove, [i_ for i_, c in enumerate(hd.classes) if c not in e["classes"]])
            print(f"== {head}: {len(E)} esperti, fetta {i}-{j}", flush=True)
            E = [aggiorna(m, he, tpe, nuove, args.epoche, args.lr, seed=10 + s_, ripeti=args.ripeti, ripasso=ripasso,
                          ripeti_ripasso=args.ripeti_ripasso, peso_nuove=args.peso_nuove) for s_, m in enumerate(E)]
            with torch.no_grad():
                for split in ("val", "test"):
                    misura("pooldopo", pool(ir.probs(studs, hd.X[split]), E, split), hd, split, H)
            torch.save({"models": [m.state_dict() for m in E], "fetta": [i, j], "pesi": [float(w0), float(w1)],
                        "classes": hd.classes}, out / f"esperti_{head}.pt")


if __name__ == "__main__":
    main()
