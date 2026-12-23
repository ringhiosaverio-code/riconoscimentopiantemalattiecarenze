"""Annotazioni iNaturalist delle foto dei corsi: stadio (uovo, larva, ninfa, pupa, adulto), fiori e frutti, foglie,
prova di presenza (mina, galla, ovature). Legge le osservazioni delle foto del quiz (app/data/quiz.json, campo obs)
e delle foto aggiunte per i corsi (configs/corsi_foto.json), chiede le annotazioni all'API pubblica di iNaturalist
(senza chiavi) e le salva in configs/annotazioni_inat.json: {id osservazione: {"stadio": ..., "fenologia": ...,
"foglie": ..., "prova": ...}}. Le osservazioni già nel file non si richiedono.

Uso: python scripts/corsi_annotazioni.py
"""
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "configs" / "annotazioni_inat.json"
API = "https://api.inaturalist.org/v1/observations?per_page=200&id="
UA = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}
# termini controllati di iNaturalist (api.inaturalist.org/v1/controlled_terms)
TERMINI = {1: "stadio", 12: "fenologia", 36: "foglie", 22: "prova"}
VALORI = {2: "adulto", 3: "adulto", 4: "pupa", 5: "ninfa", 6: "larva", 7: "uovo", 8: "giovane", 16: "adulto",
          13: "fiori", 14: "frutti", 15: "boccioli", 21: "senza fiori né frutti",
          37: "germogliamento", 38: "foglie verdi", 39: "foglie colorate", 40: "senza foglie",
          24: "organismo", 29: "galla", 30: "uova", 32: "mina", 35: "costruzione", 28: "esuvia"}


def obs_id(url):
    m = re.search(r"observations/(\d+)", url or "")
    return m.group(1) if m else None


def chiedi(ids):
    for prova in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + ",".join(ids), headers=UA), timeout=60) as r:
                return json.load(r)["results"]
        except Exception as e:  # rete o limite di richieste: si riprova con attesa crescente
            print("  riprovo:", e)
            time.sleep(5 * (prova + 1))
    return []


def main():
    have = json.load(open(OUT, encoding="utf-8")) if OUT.exists() else {}
    quiz = json.load(open(ROOT / "app" / "data" / "quiz.json", encoding="utf-8"))
    ids = {obs_id(q.get("obs")) for q in quiz}
    extra = ROOT / "configs" / "corsi_foto.json"
    if extra.exists():
        ids |= {obs_id(f.get("obs")) for f in json.load(open(extra, encoding="utf-8"))}
    ids = sorted(i for i in ids if i and i not in have)
    print("osservazioni da chiedere:", len(ids))
    for k in range(0, len(ids), 200):
        blocco = ids[k:k + 200]
        trovate = set()
        for o in chiedi(blocco):
            a = {}
            for an in o.get("annotations") or []:
                t, v = TERMINI.get(an.get("controlled_attribute_id")), VALORI.get(an.get("controlled_value_id"))
                if t and v and (an.get("vote_score") or 0) >= 0:
                    a[t] = v
            have[str(o["id"])] = a
            trovate.add(str(o["id"]))
        for i in blocco:  # osservazioni tolte o nascoste: si segnano vuote per non richiederle ancora
            have.setdefault(i, {})
        print(f"  {k + len(blocco)}/{len(ids)}")
        time.sleep(1.2)
    json.dump(have, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    from collections import Counter
    for t in TERMINI.values():
        print(t, Counter(a[t] for a in have.values() if t in a).most_common())


if __name__ == "__main__":
    main()
