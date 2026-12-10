"""Prepara i dati per scripts/giri/simula_domande.js: probabilità complete del modello (file .npz e .json scritti
da vettori.py: centro + specchio, come eval_web) ed etichette vere, con il gruppo di ogni foto (agrumi, altre).

uso: python scripts/giri/simula_domande.py VETTORI.npz OUT.json
"""
import json
import sys

import numpy as np

npz, out = sys.argv[1], sys.argv[2]
V = np.load(npz)
rows = json.load(open(npz.replace(".npz", ".json")))
CIT = ("citrus_", )
righe = []
for i, r in enumerate(rows):
    agrumi = r.get("plant", "").startswith(CIT) or r.get("source") in ("fumaggine", "agrumi_campo") \
        or any(k in r.get("disease", "").lower() for k in ("citrus", "lemon", "orange"))
    righe.append({"path": r["path"], "fonte": r.get("source", ""), "gruppo": "agrumi" if agrumi else "altre",
                  "plant_vera": r.get("plant", ""), "disease_vera": r.get("disease", ""),
                  "plant": [round(float(x), 6) for x in V["plant"][i]],
                  "disease": [round(float(x), 6) for x in V["disease"][i]],
                  "pest": [round(float(x), 6) for x in V["pest"][i]]})
json.dump({"righe": righe}, open(out, "w"))
print(len(righe), "foto")
