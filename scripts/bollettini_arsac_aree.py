"""Bollettini agrometeorologici e di difesa fitosanitaria dell'ARSAC per area (2020 e 2021): scarica i PDF, ne ricava i testi
e sceglie, per ogni area, coltura e mese, il bollettino più vicino al 15 del mese. Scrive configs/calendario_zone_bollettini.json.

  python scripts/bollettini_arsac_aree.py scarica CARTELLA   # elenco dei PDF dal sito dell'ARSAC, salva solo i testi (pdftotext)
  python scripts/bollettini_arsac_aree.py estrai CARTELLA    # sceglie i testi, li controlla e scrive il file di configs/

I testi scelti (fase fenologica «f» e situazione fitosanitaria «s») sono copiati parola per parola dal bollettino (solo a capo tolti,
sillabazione riunita, fine frase); ogni testo viene cercato nel bollettino da cui viene e, se non si trova, lo script si ferma.
Non si prende la parte «Difesa fitosanitaria» (sostanze e dosi del 2020-2021 possono essere superate): per quella valgono Disciplinare ed etichetta.
Le tabelle (coordinate, BBCH, catture) escono mescolate in colonne: in quel caso la fase si lascia vuota.
Dopo: python scripts/calendario_zone.py
"""
from __future__ import annotations

import collections
import json
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

RADICE = Path(__file__).resolve().parents[1]
USCITA = RADICE / "configs" / "calendario_zone_bollettini.json"
SITO = "https://www.arsacweb.it/"
BASE = SITO + "wp-content/uploads/"
INTESTAZIONE = {"User-Agent": "Mozilla/5.0 (compatible; bollettini/1.0)"}
ZONA = {1: "cosentino_tirrenico", 2: "sibari", 3: "lametino", 4: "catanzarese", 5: "crotonese", 6: "reggino", 7: "gioia_tauro", 8: "locride"}
COLT = {"OLIVO": "olivo", "VITE": "vite", "AGRUMI": "agrumi", "KIWI": "kiwi", "ACTINIDIA": "kiwi", "LIMONE": "agrumi"}
ORDINE = {"olivo": 0, "agrumi": 1, "vite": 2, "kiwi": 3}
MESI = {m: i + 1 for i, m in enumerate("gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split())}
STOP = re.compile(r"(?i)situazione\s+fi\w*sanitaria|DIFESA FITOSANITARIA|INTEGRATO OBBLIGATORIO|INTEGRATO VOLONTARIO|AVVERSITA|\bFUNGHI\b|\bINSETTI\b|CRITTOGAME")
STOP_SIT = re.compile(r"DIFESA FITOSANITARIA|INTEGRATO OBBLIGATORIO|INTEGRATO VOLONTARIO|AVVERSITA|CRITTOGAME|Interventi agronomici|Interventi chimici"
                      r"|\n(?:OLIVO|VITE|AGRUMI|KIWI|ACTINIDIA)\s*\n|SERVIZIO AGROMETEOROLOGICO|Fase Fenologica")
SPORCO = re.compile(r"CRITERI DI INTERVENTO|S\.A\. ATTIVE|INTEGRATO (OBBLIGATORIO|VOLONTARIO)|LIMITAZIONE|AVVERSITA|Piog\. Tot|Tmin|URmed|Legenda", re.I)
TABELLA = re.compile(r"COORDINATE|\d{2}° ?\d{2}'|FASE FENOLOGI|\bN E\b|\bSITO\b")
DIDASCALIA = re.compile(r"\s[A-ZÀ-Ù][\w'’]+(?: [\w'’]+){0,2}\s?[-–]\s?[A-ZÀ-Ù][\w'’ ]+\s?\((?:RC|CS|CZ|KR|VV)\)")
SITUAZIONE = re.compile(r"Situazione\s+fi\w*\s*sanitaria(\s+ed\s+operazioni\s+colturali)?[:\s]*", re.I)


def leggi(url: str, attesa: int = 90) -> bytes:
    return urllib.request.urlopen(urllib.request.Request(url, headers=INTESTAZIONE), timeout=attesa).read()


def scarica(cartella: Path) -> None:
    cartella.mkdir(parents=True, exist_ok=True)
    indice = cartella / "manifest.json"
    if indice.exists():
        elenco = json.loads(indice.read_text(encoding="utf-8"))
    else:
        elenco = []
        for n in range(1, 9):
            cerca = SITO + "wp-json/wp/v2/media?per_page=100&mime_type=application/pdf&search=" + urllib.parse.quote(f"Area-{n}")
            for i in json.loads(leggi(cerca)):
                nome = i["source_url"].rsplit("/", 1)[1]
                if "vatc" in nome.lower() or not re.search(rf"Area[-_ ]?{n}(?!\d)", nome, re.I):
                    continue
                elenco.append({"area": n, "url": i["source_url"], "nome": i["source_url"].split("/wp-content/uploads/")[1].replace("/", "_")})
        elenco.sort(key=lambda x: (x["area"], x["nome"]))
        indice.write_text(json.dumps(elenco, ensure_ascii=False, indent=0), encoding="utf-8")
    print(len(elenco), "bollettini in elenco")
    pdf = cartella / "tmp.pdf"
    for e in elenco:
        d = cartella / f"area{e['area']}"
        d.mkdir(exist_ok=True)
        testo = d / (e["nome"].rsplit(".", 1)[0] + ".txt")
        if testo.exists() and testo.stat().st_size > 200:
            continue  # riprende da dove era
        pdf.write_bytes(leggi(e["url"]))
        subprocess.run(["pdftotext", "-layout", str(pdf), str(testo)], check=True, timeout=120)
        time.sleep(0.7)


def normalizza(s: str) -> str:
    s = re.sub(r"\(?\s*vedi\s+foto\s+seguenti\s*\)?", "", s, flags=re.I)
    s = re.sub(r"\s+", " ", s)
    return re.sub(r"(?<=[a-zà-ù])- (?=[a-zà-ù])", "", s)  # sillabazione a fine riga: «superamen- to» → «superamento»


def pulisci(s: str) -> str:
    return normalizza(s).strip(" .;:-–")


def accorcia(s: str, n: int) -> str:
    s = s.strip()
    if len(s) <= n:
        return s
    taglio = s[:n]
    k = max(taglio.rfind(". "), taglio.rfind("; "))
    return (taglio[:k + 1] if k > n * 0.55 else taglio[:taglio.rfind(" ")] + "…").strip()


def data_di(t: str, nome: str):
    m = re.search(r"Bollettino\s*n\.?\s*(\d+)\s*del\s*(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(\d{2,4})", t, re.I)
    if m:
        a = int(m.group(4)) + (2000 if int(m.group(4)) < 100 else 0)
        return int(m.group(1)), f"{a:04d}-{int(m.group(3)):02d}-{int(m.group(2)):02d}"
    m = re.search(r"Bollettino\s*n\.?\s*(\d+)\s*del\s*(\d{1,2})\s*([A-Za-z]+)\s*(\d{4})", t, re.I)
    if m and m.group(3).lower() in MESI:
        return int(m.group(1)), f"{int(m.group(4)):04d}-{MESI[m.group(3).lower()]:02d}-{int(m.group(2)):02d}"
    m = re.search(r"(\d{2})_(\d{2})_(\d{2})", nome[8:] if re.match(r"\d{4}_\d{2}_", nome) else nome)
    return (None, f"20{m.group(1)}-{m.group(2)}-{m.group(3)}") if m else (None, None)


def estratti(cartella: Path) -> list[dict]:
    urls = {e["nome"].rsplit(".", 1)[0]: e["url"] for e in json.loads((cartella / "manifest.json").read_text(encoding="utf-8"))}
    out = []
    for f in sorted(cartella.glob("area*/*.txt")):
        area = int(f.parent.name[4:])
        t = re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t]+", " ", f.read_text(encoding="utf-8", errors="replace").replace("\f", "\n")))
        n, data = data_di(t, f.stem)
        pos = [(m.start(), COLT[m.group(1)]) for m in re.finditer(r"(?m)^\s*(OLIVO|VITE|AGRUMI|KIWI|ACTINIDIA)\s*$", t)] + [(len(t), None)]
        for (a, col), (b, _) in zip(pos, pos[1:]):
            sez = t[a:b]
            fase = sit = ""
            m = re.search(r"Fase [Ff]enologica\s*[:\-]?\s*", sez)
            if m:
                resto = sez[m.end():]
                s = STOP.search(resto)
                fase = pulisci(resto[:s.start()] if s else resto[:600])
            m = re.search(r"(?i)situazione\s+fi\w*sanitaria[^\n]*\n?", sez)
            if m:
                resto = sez[m.end():]
                s = STOP_SIT.search(resto)
                sit = pulisci(resto[:s.start()] if s else resto[:900])
            if fase or sit:
                out.append({"area": area, "n": n, "data": data, "file": f.stem, "url": urls.get(f.stem, ""), "coltura": col,
                            "fase": accorcia(fase, 420), "sit": accorcia(sit, 520)})
    return out


def buono(s: str, n: int = 25) -> bool:
    return bool(s) and len(s) > n and not SPORCO.search(s)


def taglia_didascalie(f: str) -> str:
    m = DIDASCALIA.search(f)
    return f[:m.start()].strip() if m else f


def fase_ok(s: str) -> bool:
    return buono(s, 3) and not TABELLA.search(s) and len(taglia_didascalie(s)) >= 3


def scegli(estr: list[dict]) -> list[dict]:
    for x in estr:
        m = SITUAZIONE.search(x["fase"])
        if m:  # a volte la situazione finisce dentro la fase (intestazione scritta male)
            resto = x["fase"][m.end():].strip()
            x["fase"] = x["fase"][:m.start()].strip(" .;:-–")
            if not x["sit"] and len(resto) > 40:
                x["sit"] = resto
    gruppi = collections.defaultdict(list)
    for x in estr:
        if not x["data"] or not (fase_ok(x["fase"]) or buono(x["sit"], 40)):
            continue
        anno, mese, giorno = map(int, x["data"].split("-"))
        punti = abs(giorno - 15) - (6 if buono(x["sit"], 60) else 0) - (2 if fase_ok(x["fase"]) else 0)
        gruppi[(x["area"], anno, mese, x["coltura"])].append((punti, x))
    sel = []
    for (area, anno, mese, col), lista in sorted(gruppi.items()):
        lista.sort(key=lambda t: (t[0], t[1]["data"]))
        x = lista[0][1]
        r = {"z": ZONA[area], "a": anno, "m": mese, "c": col, "d": x["data"], "n": x["n"], "u": x["url"].replace(BASE, ""),
             "_file": x["file"], "_area": area,
             "f": accorcia(taglia_didascalie(x["fase"]), 240) if fase_ok(x["fase"]) else ""}
        if buono(x["sit"], 40):
            r["s"] = accorcia(x["sit"], 240)
        sel.append(r)
    return sel


def controlla(cartella: Path, sel: list[dict]) -> list[dict]:
    """Ogni testo scelto deve essere nel bollettino da cui viene (stesso ripulito): altrimenti ci si ferma."""
    cache: dict = {}
    for r in sel:
        k = (r["_area"], r["_file"])
        if k not in cache:
            t = (cartella / f"area{r['_area']}" / f"{r['_file']}.txt").read_text(encoding="utf-8", errors="replace").replace("\f", "\n")
            cache[k] = normalizza(re.sub(r"[ \t]+", " ", t))
        for c in ("f", "s"):
            v = r.get(c)
            if v and normalizza(v[:-1] if v.endswith("…") else v).strip(" .;:-–") not in cache[k]:
                raise SystemExit(f"testo non trovato nel bollettino: {r['z']} {r['c']} {r['d']} {c}: {v[:80]}")
    return [{k: v for k, v in r.items() if not k.startswith("_")} for r in sel]


def estrai(cartella: Path) -> None:
    sel = scegli(estratti(cartella))
    pulita = controlla(cartella, sel)
    pulita.sort(key=lambda r: (r["z"], ORDINE[r["c"]], r["d"]))
    righe = [json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in pulita]
    USCITA.write_text("[\n" + ",\n".join(righe) + "\n]\n", encoding="utf-8")
    print(USCITA.relative_to(RADICE), len(pulita), "testi, tutti ritrovati nei bollettini")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("scarica", "estrai"):
        raise SystemExit(__doc__)
    {"scarica": scarica, "estrai": estrai}[sys.argv[1]](Path(sys.argv[2]))
