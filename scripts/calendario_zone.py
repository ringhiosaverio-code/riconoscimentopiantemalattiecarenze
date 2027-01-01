"""Calendario per zona: controlla configs/calendario_zone.yaml e configs/calendario_zone_bollettini.json e scrive
app/data/calendario_zone.json (l'app lo scarica solo quando si sceglie una zona).

I testi dei bollettini sono quelli scelti da scripts/bollettini_arsac_aree.py (parola per parola dai PDF dell'ARSAC);
qui si controlla solo la forma: zone note, date, indirizzi, lunghezze, fonti dichiarate e usate.
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import yaml

RADICE = Path(__file__).resolve().parents[1]
CONFIG = RADICE / "configs" / "calendario_zone.yaml"
BOLLETTINI = RADICE / "configs" / "calendario_zone_bollettini.json"
LEZIONI = RADICE / "app" / "data" / "lezioni.json"
USCITA = RADICE / "app" / "data" / "calendario_zone.json"

BASE_PDF = "https://www.arsacweb.it/wp-content/uploads/"
COLTURE = ("olivo", "agrumi", "vite", "kiwi")
MAX_BYTE = 120_000  # il file conta nel peso del sito (margine stretto): meglio restare sotto


def _lezioni() -> dict:
    d = json.loads(LEZIONI.read_text(encoding="utf-8"))
    ls = d["lezioni"]
    ls = ls if isinstance(ls, list) else list(ls.values())
    return {x["id"]: x for x in ls}


def carica_config() -> dict:
    return yaml.safe_load(CONFIG.read_text(encoding="utf-8"))


def id_zone() -> list[str]:
    return [z["id"] for z in carica_config()["zone"]]


def costruisci() -> dict:
    cfg = carica_config()
    lezioni = _lezioni()
    fonti = cfg["fonti"]
    usate: set[str] = set()

    def controlla_fonti(ids: list[str], dove: str) -> None:
        if not ids:
            raise ValueError(f"{dove}: senza fonte")
        for f in ids:
            if f.startswith("lez:"):
                if f[4:] not in lezioni:
                    raise ValueError(f"{dove}: lezione sconosciuta {f}")
            elif f not in fonti:
                raise ValueError(f"{dove}: fonte sconosciuta {f}")
            usate.add(f)

    zone_out = []
    ids = set()
    for z in cfg["zone"]:
        if z["id"] in ids:
            raise ValueError(f"zona doppia: {z['id']}")
        ids.add(z["id"])
        if z["area"] is not None and z["area"] not in range(1, 9):
            raise ValueError(f"{z['id']}: area {z['area']}")
        for k in ("colture", "avvisi"):
            for i, v in enumerate(z[k]):
                if not v.get("t"):
                    raise ValueError(f"{z['id']}.{k}[{i}]: senza testo")
                controlla_fonti(v["f"], f"{z['id']}.{k}[{i}]")
                if any(m not in range(1, 13) for m in v.get("mesi", [])):
                    raise ValueError(f"{z['id']}.{k}[{i}]: mesi non validi")
        zone_out.append(z)

    bol: dict = {}
    for i, r in enumerate(json.loads(BOLLETTINI.read_text(encoding="utf-8"))):
        dove = f"bollettini[{i}]"
        if r["z"] not in ids or r["c"] not in COLTURE:
            raise ValueError(f"{dove}: zona o coltura sconosciuta {r['z']}/{r['c']}")
        d = date.fromisoformat(r["d"])
        if (r.get("a"), r.get("m")) != (d.year, d.month):
            raise ValueError(f"{dove}: anno e mese non corrispondono alla data {r['d']}")
        if not r["u"].endswith(".pdf") or r["u"].startswith("http"):
            raise ValueError(f"{dove}: indirizzo {r['u']}")
        if not (r.get("f") or r.get("s")):
            raise ValueError(f"{dove}: senza testo")
        for c in ("f", "s"):
            if len(r.get(c, "")) > 260:
                raise ValueError(f"{dove}: testo {c} troppo lungo")
        voce = {"d": r["d"], "u": r["u"]}
        if r.get("n"):
            voce["n"] = r["n"]
        for c in ("f", "s"):
            if r.get(c):
                voce[c] = r[c]
        bol.setdefault(r["z"], {}).setdefault(r["c"], []).append(voce)
    for z in zone_out:
        if z["area"] is not None and z["id"] not in bol:
            raise ValueError(f"{z['id']}: area {z['area']} senza bollettini")
        if z["area"] is None and z["id"] in bol:
            raise ValueError(f"{z['id']}: zona senza bollettino di area ma con testi")
        z["col"] = sorted(bol.get(z["id"], {}), key=COLTURE.index)
    for per_coltura in bol.values():
        for lista in per_coltura.values():
            lista.sort(key=lambda v: v["d"])

    mancanti = set(fonti) - usate
    if mancanti:
        raise ValueError(f"fonti mai usate: {sorted(mancanti)}")
    elenco = {k: v for k, v in fonti.items() if k in usate}
    for f in sorted(x for x in usate if x.startswith("lez:")):
        elenco[f] = {"titolo": lezioni[f[4:]]["titolo"].split(":")[0], "lezione": f[4:]}

    out = {"aggiornato": cfg["aggiornato"], "avvertenza": cfg["avvertenza"], "bollettini": cfg["pagina_bollettini"],
           "base": BASE_PDF, "fonti": elenco, "zone": zone_out, "bol": bol}
    return out


def main() -> None:
    d = costruisci()
    testo = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
    if len(testo.encode("utf-8")) > MAX_BYTE:
        raise ValueError(f"calendario_zone.json troppo grande: {len(testo.encode('utf-8'))} byte")
    USCITA.write_text(testo, encoding="utf-8")
    n = sum(len(v) for z in d["bol"].values() for v in z.values())
    print(USCITA.relative_to(RADICE), USCITA.stat().st_size, "byte;", len(d["zone"]), "zone,", n, "bollettini")


if __name__ == "__main__":
    main()
