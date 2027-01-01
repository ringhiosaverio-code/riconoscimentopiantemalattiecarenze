"""Sezione «Calendario»: controlla configs/calendario_mesi.yaml e scrive app/data/calendario.json.

Le voci di difesa usano i nomi del catalogo dell'app: lo script trova l'avversità (anche dal solo inizio del nome) e
aggiunge il suo id (per «Consigli») e le righe del Disciplinare, così l'app mostra criteri, sostanze e prodotti.
"""
from __future__ import annotations

import json
from pathlib import Path

import yaml

RADICE = Path(__file__).resolve().parents[1]
CONFIG = RADICE / "configs" / "calendario_mesi.yaml"
ZONE = RADICE / "configs" / "calendario_zone.yaml"
CATALOGO = RADICE / "app" / "data" / "catalogo.json"
LEZIONI = RADICE / "app" / "data" / "lezioni.json"
USCITA = RADICE / "app" / "data" / "calendario.json"

GRUPPI = ("olivo", "agrumi", "vite", "frutta", "orto", "campo")
DOVE = ("Calabria", "Sud", "Italia")
SEZIONI = ("difesa", "semine", "raccolte", "lavori")


def trova_avversita(catalogo: dict, coltura: str, inizio: str) -> dict:
    elenco = catalogo["avversita"].get(coltura)
    if elenco is None:
        raise ValueError(f"coltura non nel catalogo: {coltura}")
    k = inizio.lower()
    trovate = [e for e in elenco if e["nome"].lower().startswith(k)]
    if not trovate:
        raise ValueError(f"avversità non trovata: {coltura} / {inizio}")
    # prima quelle con una riga del Disciplinare, poi il nome più corto
    trovate.sort(key=lambda e: (not e["r"], len(e["nome"])))
    return trovate[0]


def _lezioni() -> dict:
    d = json.loads(LEZIONI.read_text(encoding="utf-8"))
    ls = d["lezioni"]
    ls = ls if isinstance(ls, list) else list(ls.values())
    return {x["id"]: x for x in ls}


def costruisci() -> dict:
    cfg = yaml.safe_load(CONFIG.read_text(encoding="utf-8"))
    catalogo = json.loads(CATALOGO.read_text(encoding="utf-8"))
    lezioni = _lezioni()
    fonti = cfg["fonti"]

    def controlla(v: dict, dove_sono: str) -> None:
        mesi = v.get("mesi")
        if not mesi or any(m not in range(1, 13) for m in mesi) or len(set(mesi)) != len(mesi):
            raise ValueError(f"{dove_sono}: mesi non validi {mesi}")
        if v.get("gruppo") not in GRUPPI:
            raise ValueError(f"{dove_sono}: gruppo {v.get('gruppo')}")
        if not v.get("testo") or not v.get("coltura"):
            raise ValueError(f"{dove_sono}: manca testo o coltura")
        if not v.get("fonti"):
            raise ValueError(f"{dove_sono}: senza fonte: {v['testo'][:60]}")
        for f in v["fonti"]:
            if f.startswith("lez:"):
                if f[4:] not in lezioni:
                    raise ValueError(f"{dove_sono}: lezione sconosciuta {f}")
            elif f not in fonti:
                raise ValueError(f"{dove_sono}: fonte sconosciuta {f}")
        if v.get("lezione") and v["lezione"] not in lezioni:
            raise ValueError(f"{dove_sono}: lezione sconosciuta {v['lezione']}")

    usate: set[str] = set()
    out: dict = {k: [] for k in SEZIONI}
    for sez in SEZIONI:
        for i, v in enumerate(cfg.get(sez) or []):
            v = dict(v)
            controlla(v, f"{sez}[{i}]")
            if sez == "difesa":
                e = trova_avversita(catalogo, v["coltura"], v["avversita"])
                v["avversita"], v["id"], v["r"] = e["nome"], e["id"], e["r"]
            if sez in ("semine", "raccolte") and v.get("dove") not in DOVE:
                raise ValueError(f"{sez}[{i}]: dove {v.get('dove')}")
            v["mesi"] = sorted(v["mesi"])
            usate.update(v["fonti"])
            out[sez].append(v)

    out["campo"] = []
    for i, c in enumerate(cfg.get("campo") or []):
        if c.get("mese") not in range(1, 13) or not c.get("testo") or c.get("fonte") not in fonti:
            raise ValueError(f"campo[{i}] non valido")
        usate.add(c["fonte"])
        out["campo"].append(dict(c))
    out["campo"].sort(key=lambda c: (c["mese"], c["anno"]))

    zone = yaml.safe_load(ZONE.read_text(encoding="utf-8"))
    nomi = {z["id"]: z["nome"] for z in zone["zone"]}
    for i, regola in enumerate(zone["voci"]):
        ignote = [z for z in regola["zone"] if z not in nomi]
        if ignote or regola["sezione"] not in SEZIONI:
            raise ValueError(f"zone.voci[{i}]: zona o sezione sconosciuta {ignote or regola['sezione']}")
        trovate = [v for v in out[regola["sezione"]] if v["coltura"] == regola["coltura"]
                   and v["testo"].startswith(regola.get("inizio", ""))]
        if not trovate:
            raise ValueError(f"zone.voci[{i}]: nessuna voce per {regola['sezione']}/{regola['coltura']}")
        for v in trovate:
            v["zone"] = sorted(set(v.get("zone", [])) | set(regola["zone"]))

    elenco = {k: v for k, v in fonti.items() if k in usate}
    mancanti = set(fonti) - usate
    if mancanti:
        raise ValueError(f"fonti mai usate: {sorted(mancanti)}")
    for f in sorted(x for x in usate if x.startswith("lez:")):
        elenco[f] = {"titolo": lezioni[f[4:]]["titolo"].split(":")[0], "lezione": f[4:]}
    return {"aggiornato": cfg["aggiornato"], "avvertenza": cfg["avvertenza"], "bollettini": cfg["bollettini"],
            "zone": [{"id": z["id"], "nome": z["nome"]} for z in zone["zone"]], "fonti": elenco, **out}


def main() -> None:
    d = costruisci()
    USCITA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(USCITA.relative_to(RADICE), USCITA.stat().st_size, "byte;",
          ", ".join(f"{k} {len(d[k])}" for k in (*SEZIONI, "campo")))


if __name__ == "__main__":
    main()
