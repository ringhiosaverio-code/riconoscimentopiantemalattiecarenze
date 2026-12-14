"""Specie nuove dal nome (docs §51) sul modello web: falsi allarmi sulle foto di campo di prova di insetti già noti.
Uso: PYTHONPATH=src python scripts/giri/falsi_dal_nome_onnx.py /dev/shm/webAW/plantcare.onnx 300"""
import base64, json, sys
import numpy as np, onnxruntime as ort, pandas as pd
sys.path.insert(0, "scripts")
from prova_utente import prepara
from prova_estrattori import CAMPO
D = json.load(open("app/data/dal_nome.json"))
q = np.frombuffer(base64.b64decode(D["testi_int8"]), np.int8).astype(np.float64).reshape(-1, D["dim"])
m = pd.read_csv("data/processed/manifest_v2_AV.csv")
m = m[(m.split == "test") & m.source.isin(CAMPO) & m.pest.notna() & (m.pest != "") & (m.pest != "?")]
m = m.sample(n=min(int(sys.argv[2]), len(m)), random_state=0)
so = ort.SessionOptions(); so.intra_op_num_threads = 2
ses = ort.InferenceSession(sys.argv[1], so)
nomi = [o.name for o in ses.get_outputs()]
falsi = 0
for p in m.path:
    out = dict(zip(nomi, ses.run(None, {"image": prepara("data/" + p if not p.startswith("data/") else p)})))
    v = out["bioclip2"].mean(0)
    l = D["scala"] * (q @ v) / 127 / (np.linalg.norm(v) or 1)
    e = np.exp(l - l.max()); e /= e.sum()
    pn = e[D["classi_lettore"]:]
    falsi += any(D["nuove"][j]["verificata"] and pn[j] >= D["soglia"] for j in range(len(pn)))
print(f"falsi allarmi {falsi}/{len(m)} = {100*falsi/len(m):.2f}%")
