"""Colture ospiti delle malattie: quelle viste nelle foto di addestramento più configs/ospiti_classi.yaml.

Le usa l'app per il filtro "coltura" (con la coltura indicata restano solo le malattie che la colpiscono) e per cercare i
trattamenti sulla coltura giusta. Una coltura che manca qui fa scartare all'app una malattia vera: per questo si sommano
alle colture delle foto quelle del Disciplinare e delle schede EPPO.
"""
from __future__ import annotations

from pathlib import Path

import yaml

FILE = Path(__file__).resolve().parents[2] / "configs" / "ospiti_classi.yaml"
GENERICHE = {"healthy", "disturbo_nutrizionale"}  # non legate a una coltura


def leggi(f=FILE) -> tuple[dict[str, list[str]], set[str]]:
    """(colture in più per ogni malattia, malattie possibili su qualunque coltura)."""
    d = yaml.safe_load(open(f, encoding="utf-8")) or {}
    return d.get("ospiti") or {}, set(d.get("tutte") or [])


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
