"""Modello per il browser diviso in parti (app/model/parti.json, scripts/build_web.py): scrittura e lettura."""
import hashlib
import json
from pathlib import Path

PARTE = 50_000_000  # parti da 50 MB: sotto il limite di GitHub e scaricate in parallelo dall'app


def dividi(dati: bytes, cartella: Path, nome: str) -> dict:
    """Scrive cartella/nome.0, .1, … e parti.json, al posto delle parti di prima. La versione cambia con il modello: l'app
    tiene in memoria solo quella attuale; "inizi" (dove comincia ogni parte) le fa mettere ogni parte al suo posto."""
    cartella.mkdir(parents=True, exist_ok=True)
    for vecchia in [*cartella.glob(f"{nome}.*"), cartella / "parti.json", cartella / nome]:
        vecchia.unlink(missing_ok=True)
    inizi = list(range(0, len(dati), PARTE))
    parti = [f"{nome}.{i}" for i in range(len(inizi))]
    for f, k in zip(parti, inizi):
        (cartella / f).write_bytes(dati[k:k + PARTE])
    d = {"parti": parti, "byte": len(dati), "inizi": inizi, "versione": hashlib.sha256(dati).hexdigest()[:12]}
    (cartella / "parti.json").write_text(json.dumps(d))
    return d


def byte_modello(percorso) -> bytes:
    """Byte del modello ONNX: un file .onnx, oppure la cartella app/model (o un suo file) con parti.json."""
    p = Path(percorso)
    d = p if p.is_dir() else p.parent
    parti = d / "parti.json"
    if p.is_file() and p.suffix == ".onnx":
        return p.read_bytes()
    if parti.exists():
        return b"".join((d / f).read_bytes() for f in json.load(open(parti))["parti"])
    raise FileNotFoundError(f"modello non trovato: {p}")
