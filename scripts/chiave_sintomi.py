"""Chiave dei sintomi (configs/chiave_sintomi.yaml) per l'app: controlla le etichette contro i lettori pubblicati e
scrive app/data/chiave_sintomi.json (segni, domande sulla coltura, regola della melata, danni attribuiti
all'insetto giusto, insetti visti nei riquadri). Le classi assenti dal modello restano nel file (l'app le salta e usa gli
insetti collegati): così la chiave è pronta per le classi del giro successivo.

Uso: python scripts/chiave_sintomi.py
"""
import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


def costruisci(readers_path=ROOT / "app/data/readers.json", out=ROOT / "app/data/chiave_sintomi.json"):
    cfg = yaml.safe_load(open(ROOT / "configs/chiave_sintomi.yaml", encoding="utf-8"))
    R = json.load(open(readers_path, encoding="utf-8"))
    lab = {h: {c["label"] for c in R[h]["classes"]} for h in ("plant", "disease", "pest") if h in R}
    avvisi = []
    for s in cfg["segni"]:
        for c in s.get("classi", []):
            if c not in lab["disease"]:
                avvisi.append(f"{s['id']}: classe {c} non nel modello")
        for c in s.get("insetti", []):
            if c not in lab.get("pest", set()):
                avvisi.append(f"{s['id']}: insetto {c} non nel modello")
        for c in s.get("colture", []):
            if c not in lab["plant"] and not c.startswith("altro:"):
                avvisi.append(f"{s['id']}: coltura {c} non nel lettore della coltura")
    for q in cfg.get("coltura", []):
        for c in q.get("si", []) + q.get("fra", []):
            if c not in lab["plant"]:
                avvisi.append(f"coltura {q['id']}: {c} non nel lettore della coltura")
    m = cfg.get("melata") or {}
    for c in m.get("classi", []) + list(m.get("danni", {})):
        if c not in lab["disease"]:
            avvisi.append(f"melata: classe {c} non nel modello")
    for c in m.get("insetti", []):
        if c not in lab.get("pest", set()):
            avvisi.append(f"melata: insetto {c} non nel modello")
    for t in cfg.get("trasferimenti", []):
        for c in (t["da"], t["a"]):
            if c not in lab["disease"]:
                avvisi.append(f"trasferimento: classe {c} non nel modello")
        for c in t.get("insetti", []):
            if c not in lab.get("pest", set()):
                avvisi.append(f"trasferimento: insetto {c} non nel modello")
        for c in t.get("colture", []):
            if c not in lab["plant"]:
                avvisi.append(f"trasferimento: coltura {c} non nel lettore della coltura")
    ir = cfg.get("insetti_riquadri") or {}
    ids = {s["id"] for s in cfg["segni"]}
    for g in ir.get("gruppi", []):
        if g["segno"] not in ids:
            avvisi.append(f"insetti nei riquadri: segno {g['segno']} non nella chiave")
        for c in g.get("danni", []):
            if c not in lab["disease"]:
                avvisi.append(f"insetti nei riquadri: classe {c} non nel modello")
        for c in g.get("insetti", []):
            if c not in lab.get("pest", set()):
                avvisi.append(f"insetti nei riquadri: insetto {c} non nel modello")
    for c in ir.get("colture", []):
        if c not in lab["plant"]:
            avvisi.append(f"insetti nei riquadri: coltura {c} non nel lettore della coltura")
    json.dump({"segni": cfg["segni"], "coltura": cfg.get("coltura", []), "melata": m,
               "trasferimenti": cfg.get("trasferimenti", []), "insetti_riquadri": ir},
              open(out, "w", encoding="utf-8"), ensure_ascii=False)
    return avvisi


if __name__ == "__main__":
    for a in costruisci():
        print(a)
