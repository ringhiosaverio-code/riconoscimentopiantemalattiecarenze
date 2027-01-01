#!/usr/bin/env python3
"""Legge dal VIVC (Vitis International Variety Catalogue, JKI Geilweilerhof, https://www.vivc.de) i gradi di resistenza della vite.

Per ogni varietà il VIVC ha una pagina «Degree of resistance» (r=passport/degreeresist&id=NUMERO) con i valori delle
osservazioni raccolte da più istituti, per malattia e organo (foglia, grappolo). Lo script tiene solo i NUMERI e il nome
nel catalogo: non copia testi. Scala dei valori: OIV da 1 a 9, dove 1 = resistenza molto bassa (la varietà si ammala di
più) e 9 = molto alta. La direzione si è controllata sui casi noti: peronospora sulla foglia = 1 per Cabernet Sauvignon,
Gamay, Garnacha, Gewürztraminer, Carignan, Chasselas.

Le richieste sono poche e distanziate (una ogni 2 secondi, una per varietà). I numeri VIVC da leggere si danno con --id
o si prendono dal campo `vivc:` dei file configs/cultivar_calabria.yaml e configs/cultivar_riferimento.yaml.

  python3 scripts/estrai_vivc.py --da-yaml
  python3 scripts/estrai_vivc.py --id 1929 10680
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
USCITA = ROOT / "configs" / "cultivar_vivc.json"
YAML = (ROOT / "configs" / "cultivar_calabria.yaml", ROOT / "configs" / "cultivar_riferimento.yaml")
BASE = "https://www.vivc.de/index.php"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
PAUSA = 2.0
SCALA = "OIV 1-9: 1 = resistenza molto bassa, 9 = molto alta"

# riga del VIVC (inizio dell'etichetta) -> (problema, organo). Il marciume nero della vite europea è «f. euvitis».
RIGHE = (
    (r"Downy mildew \(leaf\)", ("peronospora", "foglia")), (r"Downy mildew \(bunch\)", ("peronospora", "grappolo")),
    (r"Downy mildew \(leaf/bunch\)", ("peronospora", "foglia e grappolo")),
    (r"Powdery mildew \(leaf\)", ("oidio", "foglia")), (r"Powdery mildew \(bunch\)", ("oidio", "grappolo")),
    (r"Powdery mildew \(leaf/bunch\)", ("oidio", "foglia e grappolo")),
    (r"Botrytis bunch rot \(bunch\)", ("botrite", "grappolo")), (r"Botrytis bunch rot \(leaf\)", ("botrite", "foglia")),
    (r"Botrytis bunch rot \(leaf/bunch\)", ("botrite", "foglia e grappolo")),
    (r"Black rot \(leaf\)\(.*euvitis", ("marciume_nero", "foglia")), (r"Black rot \(bunch\)\(.*euvitis", ("marciume_nero", "grappolo")),
    (r"Black rot \(leaf/bunch\)\(.*euvitis", ("marciume_nero", "foglia e grappolo")),
    (r"Excoriose \(leaf/shoot\)", ("escoriosi", "foglia e tralcio")),
    (r"Anthracnose \(leaf\)", ("antracnosi", "foglia")), (r"Anthracnose \(bunch\)", ("antracnosi", "grappolo")),
    (r"Anthracnose \(leaf/shoot\)", ("antracnosi", "foglia e tralcio")),
    (r"White rot \(leaf\)", ("marciume_bianco", "foglia")), (r"White rot \(bunch\)", ("marciume_bianco", "grappolo")),
)


def get(url: str) -> str:
    rq = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
    for tentativo in range(1, 5):
        try:
            with urllib.request.urlopen(rq, timeout=90) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:
            if tentativo == 4:
                raise
            time.sleep(6 * tentativo)
    raise RuntimeError("irraggiungibile")


def celle(riga: str) -> list[str]:
    return [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(c))).strip() for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", riga, flags=re.S)]


def leggi(vid: int) -> dict:
    """Una varietà: nome nel catalogo, colore, origine e, per problema e organo, i valori OIV di ogni osservazione (colonna del VIVC)."""
    s = get(f"{BASE}?r=passport%2Fdegreeresist&id={vid}")
    righe = [celle(r) for r in re.findall(r"<tr[^>]*>(.*?)</tr>", s, flags=re.S)]
    pas = {r[0]: r[1] for r in righe if len(r) >= 2 and r[0] in ("Prime name", "Color of berry skin", "Variety number VIVC", "Country or region of origin of the variety")}
    if pas.get("Variety number VIVC") != str(vid):
        raise ValueError(f"VIVC {vid}: pagina inattesa")
    valori: dict[str, dict[str, list[int]]] = {}
    for r in righe:
        if len(r) < 2:
            continue
        for modello, (problema, organo) in RIGHE:
            if re.match(modello, r[0]):
                oss = [sorted(int(x) for x in re.findall(r"\d", c)) for c in r[1:] if re.search(r"\d", c)]
                if oss:  # un elenco per ogni osservazione (colonna); «6|7» = intervallo dato da una sola fonte
                    valori.setdefault(problema, {})[organo] = oss
                break
    return {"nome": pas["Prime name"], "colore": pas.get("Color of berry skin", ""), "origine": pas.get("Country or region of origin of the variety", ""),
            "url": f"{BASE}?r=passport%2Fview&id={vid}", "valori": valori}


def numeri_dal_yaml() -> list[int]:
    import yaml
    ids: set[int] = set()
    for f in YAML:
        if f.exists():
            for c in yaml.safe_load(f.read_text(encoding="utf-8"))["cultivar"]:
                if c.get("vivc"):
                    ids.add(int(c["vivc"]))
    return sorted(ids)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--id", nargs="*", type=int, default=[], help="numeri VIVC da leggere")
    ap.add_argument("--da-yaml", action="store_true", help="legge i numeri dal campo vivc: dei file YAML")
    ap.add_argument("--ripeti", action="store_true", help="rilegge anche le varietà già nel file")
    a = ap.parse_args()
    ids = sorted(set(a.id) | (set(numeri_dal_yaml()) if a.da_yaml else set()))
    if not ids:
        sys.exit("niente da leggere: usare --id o --da-yaml")
    dati = json.loads(USCITA.read_text(encoding="utf-8")) if USCITA.exists() else {}
    cv = dati.get("cultivar", {})
    for i, vid in enumerate(ids):
        if str(vid) in cv and not a.ripeti:
            continue
        cv[str(vid)] = leggi(vid)
        print(f"{vid} {cv[str(vid)]['nome']}: {sum(len(o) for o in cv[str(vid)]['valori'].values())} righe con valori", flush=True)
        USCITA.write_text(json.dumps({"fonte": "VIVC, Vitis International Variety Catalogue (JKI Geilweilerhof): Degree of resistance", "scala": SCALA,
                                      "letto_il": date.today().isoformat(), "cultivar": dict(sorted(cv.items(), key=lambda x: int(x[0])))},
                                     ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        if i < len(ids) - 1:
            time.sleep(PAUSA)


if __name__ == "__main__":
    main()
