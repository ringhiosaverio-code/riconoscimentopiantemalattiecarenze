"""Figure di articoli scientifici ad accesso aperto con fumaggine, cocciniglie, cotonello e aleurodidi sugli agrumi.

La ricerca generale di scripts/europepmc_figure.py teneva solo le figure la cui didascalia nomina una sola classe:
per gli agrumi non restava quasi nulla. Qui le ricerche su Europe PMC sono mirate (fumaggine o specie di
cocciniglie e aleurodidi + agrumi, solo articoli aperti con DOI) e si tengono le figure la cui didascalia parla di
infestazioni, colonie, danni, melata o fumaggine, senza grafici, mappe o microscopio. Le figure si dividono in
pannelli (plantcare.data.pannelli); i pannelli vanno poi guardati a vista (configs/verificate_AG.json).

Uso: python scripts/articoli_agrumi_AG.py CARTELLA_USCITA
Uscita: CARTELLA_USCITA/figure.json (didascalia, DOI, licenza) e i pannelli in CARTELLA_USCITA/pannelli/.
"""
import io
import json
import re
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "src"))
import europepmc_figure as ep  # noqa: E402
from plantcare.data.pannelli import pannelli  # noqa: E402

AGRUMI = "(citrus OR lemon OR orange OR mandarin OR clementine OR grapefruit)"
RICERCHE = [f'("sooty mold" OR "sooty mould" OR "sooty moulds" OR "sooty molds" OR Capnodium) AND {AGRUMI}',
            f'honeydew AND {AGRUMI} AND ("scale insect" OR mealybug OR whitefly OR aphid)'] + [
    f'"{s}" AND {AGRUMI}' for s in
    ["Aonidiella aurantii", "Chrysomphalus", "Lepidosaphes", "Parlatoria", "Unaspis", "Saissetia oleae",
     "Coccus hesperidum", "Ceroplastes", "Icerya purchasi", "Planococcus citri", "Delottococcus aberiae",
     "Pseudococcus", "Aleurothrixus floccosus", "Aleurocanthus spiniferus", "Dialeurodes citri", "Paraleyrodes",
     "Protopulvinaria", "Toxoptera"]]
DIDASCALIA = re.compile(r"(?i)sooty|fumag|honeydew|infest|colon(y|ies)|damage|symptom|attack|heavily|covered|"
                        r"on (the )?(leaves|leaf|twig|twigs|branch|branches|fruit|fruits|trunk)")
SCARTA = re.compile(r"(?i)\bmap\b|phylogen|dendrogram|graph|chart|mean|±|%|PCR|gel\b|microscop|SEM\b|scanning|"
                    r"slide|antenn|genitali|distribution|trap|survival|curve|regression|box ?plot|\bbar|axis|model|"
                    r"spectr|sequenc|primer|amplic|heat ?map|PCA|flow ?chart|diagram|schem")


def cerca(q, n=100):
    """Articoli aperti (PMCID) per una ricerca Europe PMC (ep.cerca mette tutta la ricerca tra virgolette)."""
    url = f"{ep.API}/search?query={urllib.parse.quote(q + ' AND OPEN_ACCESS:y')}&format=json&pageSize={n}&resultType=lite"
    try:
        d = json.loads(ep.get(url))
    except Exception:  # noqa: BLE001
        return []
    return [r["pmcid"] for r in d.get("resultList", {}).get("result", []) if r.get("pmcid")]


def main():
    out = Path(sys.argv[1]); (out / "pannelli").mkdir(parents=True, exist_ok=True)
    arts = {}
    for q in RICERCHE:
        for p in cerca(q):
            arts.setdefault(p, []).append(q)
        print(f"{len(arts):5d} articoli dopo: {q[:70]}", flush=True)
    with ThreadPoolExecutor(4) as pool:
        figs = [f for fs in pool.map(ep.figure, sorted(arts)) for f in fs]
    sel = [f for f in figs if DIDASCALIA.search(f["didascalia"]) and not SCARTA.search(f["didascalia"])]
    print(len(figs), "figure,", len(sel), "con didascalia adatta", flush=True)

    def scarica(f):
        u = ep.url_immagine(f)
        if not u:
            return []
        try:
            data = ep.get(u, tries=2)
            im = Image.open(io.BytesIO(data)).convert("RGB")
        except Exception:  # noqa: BLE001
            return []
        if im.size[0] * im.size[1] > 40_000_000:
            return []
        res = []
        slug = f"{f['pmcid']}_{re.sub(r'[^A-Za-z0-9]+', '_', f['href'])[-40:]}"
        for k, p in enumerate(pannelli(im)):
            if min(p.size) < 200:
                continue
            p.thumbnail((800, 800))
            dest = out / "pannelli" / f"{slug}_{k}.jpg"
            p.save(dest, quality=90)
            res.append({**f, "file": dest.name, "pannello": k})
        return res

    with ThreadPoolExecutor(3) as pool:
        cand = [c for cs in pool.map(scarica, sel) for c in cs]
    json.dump(cand, open(out / "figure.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(cand), "pannelli da guardare", flush=True)


if __name__ == "__main__":
    main()
