"""Colture ospiti delle malattie: quelle viste nelle foto di addestramento più configs/ospiti_classi.yaml.

Le usa l'app per il filtro "coltura" (con la coltura indicata restano solo le malattie che la colpiscono) e per cercare i
trattamenti sulla coltura giusta. Una coltura che manca qui fa scartare all'app una malattia vera: per questo si sommano
alle colture delle foto quelle del Disciplinare e delle schede EPPO.
"""
from __future__ import annotations

import json
from pathlib import Path

import yaml

FILE = Path(__file__).resolve().parents[2] / "configs" / "ospiti_classi.yaml"
# ospiti delle colture nuove (generato da scripts/colture_nuove_ospiti.py): si somma a FILE
FILE_NUOVE = FILE.with_name("ospiti_colture_nuove.yaml")
COLTURE_NUOVE = FILE.with_name("colture_nuove.json")
GENERICHE = {"healthy", "disturbo_nutrizionale"}  # non legate a una coltura


def colture_nuove() -> list[str]:
    """Etichette delle colture del lettore supplementare (non sono nel modello: app/data/colture_nuove.json)."""
    if not COLTURE_NUOVE.exists():
        return []
    return [c["label"] for c in json.load(open(COLTURE_NUOVE, encoding="utf-8")).get("colture", [])]


def leggi(f=FILE) -> tuple[dict[str, list[str]], set[str]]:
    """(colture in più per ogni malattia, malattie possibili su qualunque coltura).
    Con l'elenco di default si sommano gli ospiti delle colture nuove."""
    d = yaml.safe_load(open(f, encoding="utf-8")) or {}
    ospiti = {k: list(v) for k, v in (d.get("ospiti") or {}).items()}
    if f == FILE and FILE_NUOVE.exists():
        for k, v in ((yaml.safe_load(open(FILE_NUOVE, encoding="utf-8")) or {}).get("ospiti") or {}).items():
            ospiti[k] = sorted(set(ospiti.get(k, [])) | set(v))
    return ospiti, set(d.get("tutte") or [])


def aggiungi(viste: dict, colture: list[str], f=FILE) -> dict[str, set[str]]:
    """Colture per ogni malattia: quelle viste nelle foto più quelle dell'elenco (tutte, per le malattie di ogni coltura)."""
    extra, tutte = leggi(f)
    out = {k: set(v) for k, v in viste.items()}
    for k, v in extra.items():
        out.setdefault(k, set()).update(v)
    for k in tutte:
        out[k] = set(colture)
    return out


def nell_app(classe: str, colture_di: dict, f=FILE) -> list[str]:
    """Elenco per readers.json: vuoto = la malattia vale per tutte le colture, non si filtra mai."""
    if classe in GENERICHE or classe in leggi(f)[1]:
        return []
    return sorted(colture_di.get(classe, ()))
