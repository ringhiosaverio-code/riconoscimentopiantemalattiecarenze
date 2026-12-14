"""Specie nuove dal nome (docs §51) provate sul modello web: foto delle specie verificate segnalate giuste.
Uso: PYTHONPATH=src python scripts/giri/prova_dal_nome_onnx.py /dev/shm/webAW/plantcare.onnx"""
import base64, json, sys
import numpy as np, onnxruntime as ort
sys.path.insert(0, "scripts")
from prova_utente import prepara
D = json.load(open("app/data/dal_nome.json"))
q = np.frombuffer(base64.b64decode(D["testi_int8"]), np.int8).astype(np.float64).reshape(-1, D["dim"])
foto = json.load(open("data/external/dal_nome/foto.json"))
so = ort.SessionOptions(); so.intra_op_num_threads = 2
ses = ort.InferenceSession(sys.argv[1], so)
nomi = [o.name for o in ses.get_outputs()]
print("uscite:", nomi)
assert "bioclip2" in nomi
tot = giuste = 0
for i, x in enumerate(D["nuove"]):
    if not x["verificata"]:
        continue
    fs = foto.get(x["taxon"], {}).get("foto", [])[:8]
    ok = 0
    for f in fs:
        out = dict(zip(nomi, ses.run(None, {"image": prepara("data/" + f["path"])})))
        v = out["bioclip2"].mean(0)
        l = D["scala"] * (q @ v) / 127 / (np.linalg.norm(v) or 1)
        p = np.exp(l - l.max()); p /= p.sum()
        pn = p[D["classi_lettore"]:]
        best = [(pn[j], D["nuove"][j]["taxon"]) for j in range(len(pn)) if D["nuove"][j]["verificata"] and pn[j] >= D["soglia"]]
        b = max(best)[1] if best else None
        ok += b == x["taxon"]
    tot += len(fs); giuste += ok
    print(f"{x['taxon']:28s} segnalate giuste {ok}/{len(fs)}")
print(f"totale {giuste}/{tot}")
