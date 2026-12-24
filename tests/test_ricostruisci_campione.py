"""Il campione delle classi rimaste senza foto rispetta quote, divisione e indirizzi del manifest di riferimento."""
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import ricostruisci_campione as rc  # noqa: E402

QUOTE = {"train": 60, "val": 15, "test": 25}


def riga(i, split, classe="x"):
    return {"path": f"external/images/agml_x/{split}/{i:06d}.jpg", "source": "agml_x", "split": split, "disease": classe}


def test_scegli_pochi_gruppi_e_quote_piene():
    righe = [riga(i, "test" if i % 10 == 0 else "val" if i % 10 == 1 else "train") for i in range(2000)]
    prese = rc.scegli(righe, lambda i: i // 100, QUOTE)
    assert Counter(r["split"] for r in prese) == QUOTE
    assert len({rc.indice(r["path"]) // 100 for r in prese}) <= 4  # poche letture
    assert prese == rc.scegli(righe, lambda i: i // 100, QUOTE)  # sempre le stesse
    poche = [riga(i, "train") for i in range(7)] + [riga(9, "test")]
    assert Counter(r["split"] for r in rc.scegli(poche, lambda i: 0, QUOTE)) == {"train": 7, "test": 1}


def test_per_quote_tiene_la_divisione():
    righe = [riga(i, s, c) for c in "ab" for s in ("train", "val", "test") for i in range(100)]
    prese = rc.per_quote(righe, QUOTE)
    assert Counter((r["disease"], r["split"]) for r in prese) == {(c, s): q for c in "ab" for s, q in QUOTE.items()}


def test_indirizzi_dal_percorso():
    righe = [{"path": "external/images/bugwood/alternaria_alternata/5532261.jpg", "source": "bugwood"},
             {"path": "external/images/danni/piralide/bw5444700.jpg", "source": "danni"},
             {"path": "external/images/danni/piralide/altro.jpg", "source": "danni"},
             {"path": "external/images/inat_calabria/phytophthora/754239513.jpg", "source": "inat_calabria"}]
    u = rc.indirizzi(righe)
    assert u[righe[0]["path"]].endswith("/5532261.jpg") and u[righe[1]["path"]].endswith("/5444700.jpg")
    assert u[righe[3]["path"]].endswith("/photos/754239513/medium.jpg") and righe[2]["path"] not in u
