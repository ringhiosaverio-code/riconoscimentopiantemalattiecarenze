"""Casi reali in cui l'app ha sbagliato, rimisurati a ogni giro.

Le 6 foto dell'utente (configs/prova_utente.yaml, cartella data/prova_utente) non esistono più: se mancano si saltano.
Al loro posto c'è un banco di foto online che ripetono gli stessi casi (configs/banco_casi.json: fumaggine e cocciniglie
sugli agrumi, anche in controluce, e mine sul carciofo), guardate a vista e mai usate per addestrare; si riscaricano con
scripts/ricostruisci_foto.py. La risposta è giusta se la prima malattia è una di quelle accettate per la foto.

Passa ogni foto al modello web (ONNX + readers.json) come fa il browser (ritaglio centrale 224 px, media con la foto
specchiata) e dice, per coltura, malattia e insetto, se la prima risposta è una di quelle attese. Con due modelli
(--base) confronta il nuovo con quello pubblicato: il nuovo non deve sbagliare più foto.

Uso: python scripts/prova_utente.py MODELLO.onnx READERS.json [--base PUBBLICATO.onnx PUBBLICATO_READERS.json]
"""
import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
import yaml
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATI = ROOT / "data"


def carica_casi():
    """Foto dell'utente (solo quelle presenti) + banco dei casi simili."""
    casi = [{**c, "foto": f"prova_utente/{c['foto']}"}
            for c in yaml.safe_load(open(ROOT / "configs" / "prova_utente.yaml", encoding="utf-8"))["casi"]
            if (DATI / "prova_utente" / c["foto"]).exists()]
    for v in json.load(open(ROOT / "configs" / "banco_casi.json", encoding="utf-8")):
        casi.append({"foto": v["path"], "malattia": v["accettate"], "gruppo": v["caso"], "nota": v["nota"]})
    return casi


MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
CAMPI = {"coltura": "plant", "malattia": "disease", "insetto": "pest"}


def prepara(path):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224), Image.BILINEAR)
    a = ((np.asarray(im, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)
    return np.stack([a, a[:, :, ::-1]])


def probabilita(v):
    v = v.mean(0)
    if abs(v.sum() - 1) > 1e-3 or v.min() < 0:
        v = np.exp(v - v.max())
        v = v / v.sum()
    return v


def spingi(p, classi, spinte):
    """Come Domande.spingi (app/domande.js): la probabilità della classe si moltiplica per exp(spinta) e si rinormalizza."""
    if not spinte:
        return p
    q = p * np.array([np.exp(spinte.get(c, 0.0)) for c in classi])
    return q / q.sum()


def valuta(modello, readers_path, casi):
    import onnxruntime as ort
    readers = json.load(open(readers_path, encoding="utf-8"))
    opz = ort.SessionOptions()
    opz.intra_op_num_threads = int(os.environ.get("THREADS", 0))
    ses = ort.InferenceSession(str(modello), opz)
    nomi = [o.name for o in ses.get_outputs()]
    esiti = []
    for c in casi:
        foto = DATI / c["foto"]
        if not foto.exists():
            esiti.append({"foto": c["foto"], "manca": True, "gruppo": c.get("gruppo", "foto dell'utente")})
            continue
        out = dict(zip(nomi, ses.run(None, {"image": prepara(foto)})))
        e = {"foto": c["foto"], "letture": {}, "ok": True, "gruppo": c.get("gruppo", "foto dell'utente")}
        for campo, head in CAMPI.items():
            attese = c.get(campo)
            if not attese or head not in out:
                continue
            attese = [attese] if isinstance(attese, str) else attese
            cl = [x["label"] for x in readers[head]["classes"]]
            nm = {x["label"]: x.get("name", x["label"]) for x in readers[head]["classes"]}
            p = spingi(probabilita(out[head]), cl, readers[head].get("spinte"))  # spinte a priori di readers.json, come nell'app
            top = [(cl[i], float(p[i])) for i in np.argsort(-p)[:3]]
            giusta = top[0][0] in attese
            presenti = [a for a in attese if a in cl]
            e["letture"][campo] = {"giusta": giusta, "top": [(nm[l], round(q, 3)) for l, q in top],
                                   "attesa": [(nm.get(a, a), round(float(p[cl.index(a)]), 3)) for a in presenti] or "classe non nel modello"}
            e["ok"] = e["ok"] and giusta
        esiti.append(e)
    return esiti


def stampa(titolo, esiti):
    print(f"== {titolo}: {sum(e.get('ok', False) for e in esiti)}/{len(esiti)} foto riconosciute")
    for g in dict.fromkeys(e["gruppo"] for e in esiti):
        v = [e.get("ok", False) for e in esiti if e["gruppo"] == g]
        print(f"   {g}: {sum(v)}/{len(v)}")
    for e in esiti:
        if e.get("manca"):
            print(f"  {e['foto']}: foto mancante in {DATI}")
            continue
        print(f"  {e['foto']}: {'OK' if e['ok'] else 'SBAGLIATA'}")
        for campo, x in e["letture"].items():
            print(f"     {campo:8s} {'ok ' if x['giusta'] else 'no '} prime: {x['top']}  attesa: {x['attesa']}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("modello")
    ap.add_argument("readers")
    ap.add_argument("--base", nargs=2, metavar=("MODELLO", "READERS"), help="modello pubblicato, per il confronto")
    ap.add_argument("--json", help="scrive qui gli esiti")
    a = ap.parse_args()
    casi = carica_casi()
    nuovo = valuta(a.modello, a.readers, casi)
    stampa("modello nuovo", nuovo)
    risultato = {"nuovo": nuovo}
    if a.base:
        base = valuta(a.base[0], a.base[1], casi)
        stampa("modello pubblicato", base)
        risultato["pubblicato"] = base
        peggio = sum(e.get("ok", False) for e in base) > sum(e.get("ok", False) for e in nuovo)
        print("ESITO:", "il modello nuovo sbaglia più casi" if peggio else "il modello nuovo non sbaglia più casi")
    if a.json:
        json.dump(risultato, open(a.json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
