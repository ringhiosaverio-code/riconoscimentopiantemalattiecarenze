"""Allinea un ensemble_<lettore>.pt alle classi di un altro (stesso ordine): le classi che mancano diventano
uscite che non vengono mai scelte (peso 0, bias -30). Serve per usare il ramo riaddestrato (classi di Y) con un
insieme riaddestrato che ha perso una classe (giro AA: tutte le sue etichette di train erano sospette).
Uso: python scripts/giri/allinea_classi.py models/vAAd/ensemble_disease.pt models/vYd/ensemble_disease.pt"""
import sys
import torch

e = torch.load(sys.argv[1], weights_only=False, map_location="cpu")
rif = list(torch.load(sys.argv[2], weights_only=False, map_location="cpu")["classes"])
cl = list(e["classes"])
assert set(cl) <= set(rif), set(cl) - set(rif)
idx = [cl.index(c) if c in cl else -1 for c in rif]
for sd in e["models"]:
    k = max(n for n in sd if n.endswith(".weight") and sd[n].dim() == 2)
    kw, kb = k, k[:-len("weight")] + "bias"
    W, b = sd[kw], sd[kb]
    W2 = torch.zeros(len(rif), W.shape[1], dtype=W.dtype); b2 = torch.full((len(rif),), -30.0, dtype=b.dtype)
    for j, i in enumerate(idx):
        if i >= 0:
            W2[j], b2[j] = W[i], b[i]
    sd[kw], sd[kb] = W2, b2
print("classi aggiunte vuote:", [c for c in rif if c not in cl])
e["classes"] = rif
torch.save(e, sys.argv[1])
