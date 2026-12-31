#!/usr/bin/env python3
"""Foto delle lezioni da fonti diverse da iNaturalist: figure di articoli ad accesso aperto (CC BY 4.0) e EPPO Global
Database (uso didattico, autore citato).

Per ogni voce di configs/lezioni_foto_fonti.yaml scarica la figura dal sito dell'editore (MDPI, Frontiers) e la ritaglia,
oppure la foto dall'EPPO, la salva in app/foto_lezioni/a<codice>.webp e scrive configs/lezioni_foto_fonti.json, che
scripts/lezioni.py unisce alle gallerie delle lezioni. I file scaricati restano in /dev/shm/lezioni_foto_fonti; una foto già
salvata non si riscarica.

Uso: python scripts/lezioni_foto_fonti.py
"""
from __future__ import annotations

import io
import json
import re
import sys
import time
import urllib.request
import zlib
from pathlib import Path

import yaml
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CFG = ROOT / "configs"
ELENCO = CFG / "lezioni_foto_fonti.yaml"
OUT = CFG / "lezioni_foto_fonti.json"
DST = ROOT / "app" / "foto_lezioni"
TMP = Path("/dev/shm/lezioni_foto_fonti")
LATO = 600
UA = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}


def url_figura(doi: str, figura: str) -> str:
    """Indirizzo della figura sul sito dell'editore."""
    stem = re.sub(r"\.(jpe?g|png|gif|tif|webp)$", "", figura)
    if doi.startswith("10.3390/"):
        base = re.sub(r"-g[A-Z]?\d+[a-z]?$", "", stem)
        return f"https://mdpi-res.com/{base.split('-')[0]}/{base}/article_deploy/html/images/{stem}.png"
    m = re.match(r"(.+-(\d+))-g\d+$", stem) if doi.startswith("10.3389/") else None
    if m:
        return f"https://www.frontiersin.org/files/Articles/{m.group(2)}/{m.group(1)}-HTML/image_m/{stem}.jpg"
    sys.exit(f"{figura}: non so dove sta la figura di {doi}")


def figura(url: str, misure: list[int] | None = None) -> Image.Image:
    f = TMP / url.rsplit("/", 1)[-1]
    if not f.exists():
        TMP.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            f.write_bytes(r.read(30_000_000))
        time.sleep(1)
    im = Image.open(f).convert("RGB")
    if misure and list(im.size) != misure:
        sys.exit(f"{url}: la figura è {im.size[0]}x{im.size[1]}, i ritagli sono fatti su {misure[0]}x{misure[1]}")
    return im


def main():
    elenco = yaml.safe_load(ELENCO.read_text(encoding="utf-8"))
    articoli, gallerie = elenco["articoli"], dict(elenco.get("gallerie", {}))
    for lezione, p in yaml.safe_load((CFG / "lezioni_foto_piano.yaml").read_text(encoding="utf-8")).items():
        for g in p["gallerie"]:  # titolo, tipo e nota delle gallerie che il piano ha già (anche se senza foto di iNaturalist)
            if "da" not in g:
                gallerie.setdefault(f"{lezione}/{g['id']}", {k: g.get(k, "") for k in ("titolo", "tipo", "nota")})
    out: dict[str, list] = {}
    fatte = set()
    DST.mkdir(parents=True, exist_ok=True)
    for x in elenco["foto"]:
        if "eppo" in x:
            codice = x["eppo"]
            url = f"https://gd.eppo.int/media/data/taxon/{codice[0]}/{codice}/pics/1024x0/{x['pid']}.jpg"
            chiave, riquadro, misure = f"eppo/{codice}/{x['pid']}", None, None
            voce = {"posto": "eppo", "pid": str(x["pid"]), "oid": f"EPPO {codice}", "u": url, "l": "",
                    "c": f"Courtesy: {x['autore']}, EPPO Global Database (uso didattico)", "lic": "uso didattico",
                    "o": f"https://gd.eppo.int/taxon/{codice}/photos"}
        else:
            a = articoli[x["articolo"]]
            url = url_figura(a["doi"], x["figura"])
            riquadro, misure = x["riquadro"], x["misure"]
            chiave = f"{x['articolo']}/{x['figura']}/{riquadro}"
            voce = {"posto": "articolo", "pid": f"{x['figura']}#{'-'.join(map(str, riquadro))}", "oid": x["articolo"], "u": url,
                    "l": a.get("luogo", ""), "c": f"{a['credito']}, CC BY 4.0, ritaglio", "lic": "CC BY",
                    "o": f"https://doi.org/{a['doi']}"}
        nome = f"a{zlib.crc32(chiave.encode()):08x}.webp"
        dst = DST / nome
        if not dst.exists():
            im = figura(url, misure)
            if riquadro:
                im = im.crop(tuple(riquadro))
            im.thumbnail((LATO, LATO), Image.LANCZOS)
            im.save(dst, "WEBP", quality=74, method=6)
        fatte.add(nome)
        voce.update(img=nome, e=x["e"], g="", m=None)
        for dove in x["dove"]:
            lezione, gid = dove.split("/")
            lista = out.setdefault(lezione, [])
            g = next((v for v in lista if v["id"] == gid), None)
            if not g:
                if dove not in gallerie:
                    sys.exit(f"{dove}: la galleria non è né qui né nel piano delle foto")
                g = {"id": gid, "nota": "", **gallerie[dove], "voci": []}
                lista.append(g)
            g["voci"].append(voce)
    for f in DST.glob("a*.webp"):  # ritagli tolti dall'elenco: il file non resta
        if re.fullmatch(r"a[0-9a-f]{8}\.webp", f.name) and f.name not in fatte:
            f.unlink()
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    tot = sum(f.stat().st_size for f in DST.iterdir())
    n_art = len({x["articolo"] for x in elenco["foto"] if "articolo" in x})
    n_eppo = sum("eppo" in x for x in elenco["foto"])
    print(f"{len(fatte)} foto ({n_art} articoli, {n_eppo} dall'EPPO) in {len(out)} lezioni; app/foto_lezioni: "
          f"{len(list(DST.iterdir()))} file, {tot / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
