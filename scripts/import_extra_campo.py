"""Foto di campo trovate per le malattie che il modello confonde di più (docs/miglioramento.md, giro Y).

- mendeley_pk: pomodoro in campo in Pakistan (Mendeley Data, doi:10.17632/3mbnb82mxd.2, CC BY 4.0), solo le foto
  scattate con lo smartphone e verificate a vista (configs/verificate/mendeley_pk_*.json).
- osf_cds: mais in campo, dataset CD&S dell'Università Purdue (Ahmad et al. 2021, arXiv:2110.12084, osf.io/s6ru5):
  cercosporiosi (gls) ed elmintosporiosi (nlb), etichette di patologi, campione guardato a vista.

Split: 25% di prova per documento (stesso criterio di import_inat_sud.py). Le foto di Bugwood nuove entrano con
import_bugwood (configs/bugwood.yaml)."""
import json
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from plantcare.data.importers import DATA, ManifestRow, append_source  # noqa: E402

CDS = {"gls": "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot", "nlb": "maize_northern_leaf_blight"}


def split(doc):
    return "test" if zlib.crc32(f"42:{doc}".encode()) % 100 < 25 else "train"


def mendeley_pk():
    rows = []
    for f in sorted((ROOT / "configs" / "verificate").glob("mendeley_pk_*.json")):
        for x in json.load(open(f, encoding="utf-8")):
            if (DATA / x["path"]).exists():
                rows.append(ManifestRow(path=x["path"], source="mendeley_pk", split=split(x["documento"]),
                                        plant=x["coltura"], disease=x["classe"], pest="", deficiency="", organ=""))
    return rows


def osf_cds():
    rows = []
    for cart, classe in CDS.items():
        d = DATA / "external" / "images" / "osf_cds" / cart
        for p in sorted(d.glob("*.jpg")) if d.exists() else []:
            rel = str(p.relative_to(DATA))
            rows.append(ManifestRow(path=rel, source="osf_cds", split=split(f"osf_cds/{cart}/{p.name}"),
                                    plant="zea_mays", disease=classe, pest="", deficiency="", organ=""))
    return rows


def main():
    for nome, f in (("mendeley_pk", mendeley_pk), ("osf_cds", osf_cds)):
        rows = f()
        if rows:
            print(nome, append_source(nome, rows), "foto,", sum(r.split == "test" for r in rows), "di prova", flush=True)


if __name__ == "__main__":
    main()
