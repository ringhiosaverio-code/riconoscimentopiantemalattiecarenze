#!/usr/bin/env python3
"""Legge da OleaDB (G. Bartolini, CNR-IBE, https://www.oleadb.it) le segnalazioni di sensibilità delle cultivar di olivo.

OleaDB è una rassegna della letteratura (oltre 1.500 pubblicazioni): per ogni cultivar elenca, pubblicazione per
pubblicazione, il livello (High / Medium / Low) riportato per malattie, insetti, freddo, siccità, salinità, clorosi ferrica…
Lo script tiene solo i NUMERI riassunti (quante pubblicazioni dicono High, Medium, Low), l'indirizzo della scheda,
il numero di pubblicazioni e di paesi, l'uso e le aree in cui la cultivar è autoctona: non copia titoli né testi.

Scala: OleaDB non la spiega. Si legge «High = più sensibile» perché concorda con i casi noti (Leccino: freddo Low in 75
segnalazioni su 94, occhio di pavone Low in 76 su 84, Xylella Low; Cellina di Nardò: Xylella High).

Le richieste sono poche e distanziate (una ogni 1,5 secondi, due per cultivar). I nomi da leggere si danno con --nomi
(uno per riga, come compaiono su OleaDB) o si prendono dal campo `oleadb:` di configs/cultivar_calabria.yaml.

  python3 scripts/estrai_oleadb.py --da-yaml
  python3 scripts/estrai_oleadb.py --nomi elenco.txt
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
USCITA = ROOT / "configs" / "cultivar_oleadb.json"
YAML = ROOT / "configs" / "cultivar_calabria.yaml"
BASE = "https://www.oleadb.it"
UA = "Mozilla/5.0 (compatible; photo-fetch/1.0)"
PAUSA = 1.5
LIVELLI = ("High", "Medium", "Low")

# descrittori che interessano (stress biotici e abiotici); il resto della scheda non si tiene
DESCRITTORI = {
    "Bactrocera oleae", "Prays oleae", "Saissetia oleae", "Zeuzera pyrina", "Palpita unionalis", "Euphyllura olivina",
    "Liothrips oleae", "Phloeotribus scarabaeoides", "Parlatoria oleae", "Aspidiotus hederae", "Aceria oleae",
    "Meloidogyne incognita", "Meloidogyne javanica", "Meloidogyne arenaria", "Meloidogyne hapla", "Pratylenchus vulnus",
    "Pratylenchus penetrans", "Tylenchulus semipenetrans",
    "Spilocaea oleaginea", "Spilocea oleaginea", "Pseudomonas syringae", "Verticillium dahliae", "Xylella fastidiosa",
    "Gloeosporium olivarum", "Gloeosporium olivae", "Sooty moulds", "Mycocentrospora cladosporioides", "Armillariella mellea",
    "Rosellinia necatrix", "Phytophthora Spp.", "Fomes fulvus", "Camarosporium dalmaticum", "Sphaeropsis dalmatica",
    "Stictis panizzei",
    "Cold", "Drought", "High temperature", "Wind", "Salinity", "Iron chlorosis", "Calcareous soils", "Lime soil", "Acidic soils",
}


def get(url: str) -> bytes:
    rq = urllib.request.Request(url, headers={"User-Agent": UA})
    for tentativo in (1, 2):
        try:
            with urllib.request.urlopen(rq, timeout=60) as r:
                return r.read()
        except Exception:
            if tentativo == 2:
                raise
            time.sleep(5)
    raise RuntimeError("irraggiungibile")


def slug(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    s = re.sub(r"[\u0300-\u036f]", "", s)
    s = re.sub(r"[^a-z0-9\s-]", "", s)
    return re.sub(r"[\s-]+", "-", s).strip("-")


def cerca(nome: str) -> dict | None:
    """La cultivar (non il sinonimo) che si chiama esattamente così su OleaDB."""
    j = json.loads(get(f"{BASE}/api-olea.8/search_cultivar_synonym.php?search={urllib.parse.quote(nome)}&sessid=").decode("utf-8"))
    uguali = [c for c in (j.get("json") or []) if c["type"] == "cultivar" and c["label"].upper() == nome.upper()]
    uguali.sort(key=lambda c: c.get("unknown") == "1")  # prima quelle identificate
    return uguali[0] if uguali else None


def righe_di(raw: str) -> list[str]:
    s = re.sub(r"(?is)<(script|style|head).*?</\1>", " ", raw)
    s = re.sub(r"(?is)<(br|p|div|li|tr|h\d|table|dt|dd)\b[^>]*>", "\n", s)
    s = re.sub(r"(?is)</(td|th)>", " | ", s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    s = re.sub(r"[ \t]+", " ", s)
    return re.sub(r"\n\s*\n+", "\n", s).split("\n")


def _fine_sezione(l: str) -> bool:
    return l.strip() in ("+", "−") or l.strip().startswith(("Scientific Parameters Table", "Synonym", "Cultivation Area"))


def tabella_parametri(righe: list[str], nome: str) -> list[tuple[str, str, str, str]]:
    """Righe (descrittore, valore, sinonimo, pubblicazione) di «Scientific Parameters Table — nome»."""
    out, dentro = [], False
    for l in righe:
        if l.strip() == f"Scientific Parameters Table — {nome}":
            dentro = True
            continue
        if dentro and (l.strip() in ("+", "−") or l.strip().startswith("Scientific Parameters Table")):
            break
        if dentro and l.count("|") >= 4 and not l.strip().startswith(("Descriptor", "Value", "Synonym", "Paper")):
            d, v, syn, p = [x.strip() for x in l.split("|")][:4]
            m = re.match(r"(\d+):", p)
            out.append((d, v, syn, m.group(1) if m else p))
    return out


def tabella_aree(righe: list[str]) -> list[tuple[str, str]]:
    """Righe (area, pubblicazione) della tabella «Cultivation Area»."""
    out, dentro = [], False
    for l in righe:
        if l.strip() == "Cultivation Area Table":
            dentro = True
            continue
        if dentro and l.strip() in ("+", "−"):
            break
        if dentro and l.count("|") == 3 and not l.strip().startswith(("Cultivation Area", "Synonym", "Paper")):
            a, syn, p = [x.strip() for x in l.split("|")][:3]
            m = re.match(r"(\d+):", p)
            out.append((a, m.group(1) if m else p))
    return out


def livello(v: str) -> str | None:
    m = re.search(r"\b(High|Medium|Low)\s*$", v.strip())
    return m.group(1) if m else None


def riassumi(righe: list[str]) -> dict:
    stress: dict[str, dict[str, set]] = {}
    for nome in ("Abiotic Stress", "Biotic Stress"):
        for d, v, _syn, carta in tabella_parametri(righe, nome):
            lv = livello(v)
            d = "Spilocaea oleaginea" if d == "Spilocea oleaginea" else d
            if d in DESCRITTORI and lv:
                stress.setdefault(d, {}).setdefault(lv, set()).add(carta)
    # una stessa pubblicazione che dice due livelli diversi (sinonimi) conta una volta per livello
    conta = {d: {lv: len(c) for lv, c in sorted(x.items(), key=lambda t: LIVELLI.index(t[0]))} for d, x in sorted(stress.items())}
    ambiente: dict[str, dict[str, set]] = {}
    for d, v, _syn, carta in tabella_parametri(righe, "Enviroment"):
        if d in ("Purpose", "Geographical origin"):
            ambiente.setdefault(d, {}).setdefault(v, set()).add(carta)
    aree = tabella_aree(righe)
    paesi = set()
    autoctona: list[str] = []
    for a, _p in aree:
        m = re.match(r"^(.*?)\s*\(([^)]+)\)(.*)$", a)
        if m:
            paesi.add(m.group(2).strip())
            if "Autochthonous" in m.group(3) and f"{m.group(1).strip()} ({m.group(2).strip()})" not in autoctona:
                autoctona.append(f"{m.group(1).strip()} ({m.group(2).strip()})")
    tutte = {m.group(1) for l in righe for m in [re.search(r"\|\s*(\d{4,5}):", l)] if m}
    return {
        "pubblicazioni": len(tutte),
        "aree": len({a for a, _ in aree}),
        "paesi": len(paesi),
        "autoctona_in": autoctona[:12],
        "stress": conta,
        "scopo": {v: len(c) for v, c in sorted(ambiente.get("Purpose", {}).items(), key=lambda t: -len(t[1]))},
        "origine": {v: len(c) for v, c in sorted(ambiente.get("Geographical origin", {}).items(), key=lambda t: -len(t[1]))},
    }


def leggi(nome: str) -> dict | None:
    c = cerca(nome)
    if not c:
        return None
    time.sleep(PAUSA)
    url = f"{BASE}/scheda/cultivars/{c['id']}/{slug(c['label'])}"
    righe = righe_di(get(url).decode("utf-8", "replace"))
    return {"id": c["id"], "url": url, **riassumi(righe)}


def nomi_dal_yaml() -> list[str]:
    import yaml
    y = yaml.safe_load(YAML.read_text(encoding="utf-8"))
    return [c["oleadb"] for c in y["cultivar"] if c.get("oleadb")]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--nomi", help="file con un nome OleaDB per riga")
    ap.add_argument("--da-yaml", action="store_true", help="prende i nomi dal campo oleadb: del file YAML")
    ap.add_argument("--ripeti", action="store_true", help="rilegge anche le cultivar già presenti")
    a = ap.parse_args()
    nomi = []
    if a.da_yaml:
        nomi += nomi_dal_yaml()
    if a.nomi:
        nomi += [l.strip() for l in Path(a.nomi).read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")]
    nomi = list(dict.fromkeys(n.upper() for n in nomi))
    if not nomi:
        ap.error("nessun nome: usa --da-yaml o --nomi")
    dati = json.loads(USCITA.read_text(encoding="utf-8")) if USCITA.exists() else {"fonte": "", "letto_il": "", "cultivar": {}, "non_trovate": []}
    dati["fonte"] = "OleaDB – Olive Germplasm Database (G. Bartolini, CNR-IBE, Sesto Fiorentino), https://www.oleadb.it"
    dati["letto_il"] = time.strftime("%Y-%m-%d", time.gmtime())
    for i, n in enumerate(nomi, 1):
        if n in dati["cultivar"] and not a.ripeti:
            continue
        if i > 1:
            time.sleep(PAUSA)
        try:
            r = leggi(n)
        except Exception as e:  # rete: si salta e si riprova alla prossima esecuzione
            print(f"{i}/{len(nomi)} {n}: ERRORE {e}", file=sys.stderr)
            continue
        if r is None:
            print(f"{i}/{len(nomi)} {n}: non trovata")
            if n not in dati["non_trovate"]:
                dati["non_trovate"].append(n)
            continue
        dati["cultivar"][n] = r
        dati["non_trovate"] = [x for x in dati["non_trovate"] if x != n]
        print(f"{i}/{len(nomi)} {n}: {r['pubblicazioni']} pubblicazioni, {r['paesi']} paesi, {len(r['stress'])} descrittori")
        USCITA.write_text(json.dumps(dati, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    USCITA.write_text(json.dumps(dati, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
