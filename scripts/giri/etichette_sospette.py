"""Strategia 5: etichette sospette nelle foto di addestramento (malattie), con predizioni "fuori gruppo".

Le foto di train si dividono in 5 gruppi; un classificatore lineare sulle caratteristiche già in cache
(DINOv2-S, EfficientNet-B0, Pl@ntNet sintomi) addestrato su 4 gruppi giudica il quinto, così nessuna foto è
giudicata da un modello che l'ha vista. Sospetta: la classe indicata ha probabilità < 5% e un'altra >= 70%.
Uso: PYTHONPATH=src python scripts/giri/etichette_sospette.py manifest.csv out.csv
"""
import csv, glob, sys
from pathlib import Path
import numpy as np, torch, yaml

ROOT = Path(__file__).resolve().parents[2]
SIN = yaml.safe_load(open(ROOT / "configs/sinonimi_malattie.yaml")) or {}
rows = [r for r in csv.DictReader(open(ROOT / sys.argv[1])) if r["split"] == "train" and r["disease"]]
for r in rows:
    r["disease"] = SIN.get(r["disease"], r["disease"])
idx = {str(ROOT / "data" / r["path"]): i for i, r in enumerate(rows)}
parti = []
for d in ("features_vit_small_patch14_dinov2.lvd142m_224", "features_efficientnet_b0_224", "features_plantnet_sintomi_224"):
    X = None; ok = np.zeros(len(rows), bool)
    for f in sorted(glob.glob(str(ROOT / "data/processed" / d / "block_*.npy"))):
        names = Path(f).with_suffix(".txt").read_text(encoding="utf-8").splitlines()
        sel = [(j, idx[n]) for j, n in enumerate(names) if n in idx]
        if not sel: continue
        a = np.load(f, mmap_mode="r")
        if X is None: X = np.zeros((len(rows), a.shape[1]), np.float32)
        js, rs = zip(*sel); X[list(rs)] = a[list(js)]; ok[list(rs)] = True
    X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-6
    parti.append(X); print(d, ok.sum(), "di", len(rows), flush=True)
    tutte = ok if len(parti) == 1 else tutte & ok
X = np.concatenate(parti, 1); keep = np.where(tutte)[0]
classi = sorted({rows[i]["disease"] for i in keep}); ci = {c: k for k, c in enumerate(classi)}
y = np.array([ci[rows[i]["disease"]] for i in keep]); X = torch.from_numpy(X[keep]); Y = torch.from_numpy(y)
torch.manual_seed(0); g = torch.randint(0, 5, (len(keep),)); P = torch.zeros(len(keep), len(classi))
peso = torch.from_numpy((1 / np.bincount(y, minlength=len(classi)).clip(1)) ** 0.5).float()
for k in range(5):
    tr, te = g != k, g == k
    W = torch.nn.Linear(X.shape[1], len(classi)); opt = torch.optim.Adam(W.parameters(), 3e-3, weight_decay=1e-5)
    for ep in range(300):
        perm = torch.randperm(int(tr.sum()))[:8192]; xb, yb = X[tr][perm], Y[tr][perm]
        loss = torch.nn.functional.cross_entropy(W(xb * 10), yb, weight=peso)
        opt.zero_grad(); loss.backward(); opt.step()
    with torch.no_grad(): P[te] = torch.softmax(W(X[te] * 10), 1)
    print("gruppo", k, "giuste", float((P[te].argmax(1) == Y[te]).float().mean()), flush=True)
pl = P[torch.arange(len(keep)), Y]; pm, am = P.max(1)
sos = ((pl < 0.05) & (pm >= 0.7) & (am != Y)).numpy()
with open(sys.argv[2], "w", newline="") as f:
    w = csv.writer(f); w.writerow(["path", "source", "etichetta", "proposta", "p_etichetta", "p_proposta"])
    for j in np.where(sos)[0]:
        r = rows[keep[j]]; w.writerow([r["path"], r["source"], r["disease"], classi[int(am[j])], f"{pl[j]:.3f}", f"{pm[j]:.3f}"])
print("SOSPETTE", int(sos.sum()), "su", len(keep), flush=True)
