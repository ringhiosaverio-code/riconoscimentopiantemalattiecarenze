"""Giro AG: foto di agrumi con fumaggine, cocciniglie, cotonello e aleurodidi scelte a vista, una per una.

Fonti:
- pagine indicate dall'utente (coltivobio.com, verdevero.it): foto scaricate a grandezza originale; servono solo
  per l'addestramento, non si ridistribuiscono (fonte "agrumi_web", fuori dal quiz dell'app);
- Bugwood Images (Università della Georgia, foto di specialisti): specie di cocciniglie e aleurodidi degli agrumi
  non ancora presenti (fonte "agrumi_bugwood"); le foto Bugwood di agrumi già nel train avevano solo l'insetto:
  quelle con colonie sulla pianta ricevono anche la classe del danno (o la fumaggine) ("rietichetta");
- figure di articoli aperti con DOI (scripts/articoli_agrumi_AG.py, fonte "agrumi_articoli").
Le foto di prova non si toccano: le nuove vanno tutte nel train (sono poche) e i doppioni (dhash) di foto già
presenti si scartano.

Uso: python scripts/giri/verificate_AG.py PAGINE_DIR BUGWOOD_DIR ARTICOLI_DIR
Uscita: configs/verificate_AG.json e le foto in data/external/images/agrumi_ag/.
"""
import csv
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
IMG = DATA / "external" / "images" / "agrumi_ag"
C, T, A, F = "danno:cocciniglie", "danno:cotonello", "danno:aleurodidi", "agml_lemon:Sooty Mould"

# pagine dell'utente: file -> (url della pagina, malattia, insetto, coltura)
P1 = "https://www.coltivobio.com/malattie-insetti-del-limone-riconoscimento-immagini/"
P3 = "https://www.verdevero.it/cocciniglia/"
PAGINE = {
    "ArancioEFumaggine.jpg": (P3, F, "", "citrus_sinensis"),
    "Cocciniglia.jpg": (P3, C, "", ""),
    "CoccinigliaEZagare-1.jpg": (P3, C, "", ""),
    "cocciniglia-degli-agrumi-rg8vzpry9itwcp36jgn54zyeodje0wpkpca25nuhrk.jpg": (P3, C, "", ""),
    "afidi-limone-lemon-aphid.jpg": (P1, "danno:afidi", "", "citrus_limon"),
    "aleurocanthus-aleurodide-spinoso-agrumi-limone.jpg": (P1, A, "inat:aleurocanthus_spiniferus", "citrus_limon"),
    "anthracnose-of-citrus-citrus-1576506360.jpg": (P1, "citrus_anthracnose", "", ""),
    "cocciniglia-bassa-agrumi.jpg": (P1, C, "", ""),
    "cocciniglia-cotonosa-limone-e1754944967875.jpg": (P1, T, "inat:icerya_purchasi", "citrus_limon"),
    "coupe-branche.jpg": (P1, "lit:plenodomus_tracheiphilus", "", ""),
    "eleurodide-fioccoso.jpg": (P1, A, "inat:aleurothrixus_floccosus", ""),
    "minatrice-serpentina-agrumi.jpg": (P1, "agml_citrusuat:Citrus_leafminer", "inat:phyllocnistis_citrella", ""),
    "oozing-trunk-scaled-1.webp": (P1, "phytophthora:colletto", "", ""),
}
# scartate: Mal-secco (frutteto da lontano), possiblytristeza (frutteto da lontano), Photo_1724275712717 (un solo
# insetto in primo piano), ragno1 (schema con frecce), clorosi-ferrica (il lettore delle carenze non si riaddestra)

# Bugwood: numero della foto -> malattia (danno o fumaggine)
BW_NUOVE = {n: C for n in ["5120005", "1635264", "1635265", "5449499", "5447491", "1635086", "1635087", "1635088",
                           "1635089", "5112024", "5112025", "5112026", "5112029"]}
BW_NUOVE.update({n: A for n in ["5439638", "5439641", "5439642", "5439643", "5439644", "5384434"]})
BW_RIETICHETTA = {n: C for n in ["5485856", "5118093", "5122084", "5122085", "5114006"]}
BW_RIETICHETTA.update({n: T for n in ["5521104", "5521106", "5511812", "5511813", "5597490", "5597491", "5597492",
                                      "5597493", "5597494", "5597495", "5597496", "5597497", "5597498", "5597499",
                                      "5623817", "5523332", "5523334", "5523338", "5523339", "5523340", "5523341",
                                      "5523342", "5523343", "5523344", "5633890", "5633891", "5574654", "5574655",
                                      "5574656", "5574657", "5574658", "5574659", "5574660", "5574661"]})
BW_RIETICHETTA.update({n: A for n in ["5445174", "5445175", "5520930", "5520931", "5520932", "5393369"]})
BW_RIETICHETTA.update({n: F for n in ["0177076", "1263007"]})
OSPITE = {"citrus x limon": "citrus_limon", "citrus x sinensis": "citrus_sinensis", "citrus reticulata": "citrus_reticulata"}

MEL = "agml_citrusfruit:melanose"
# figure di articoli aperti (CC BY): pannello -> malattia. 10.3390/s23208519 (fumaggine sulla chioma degli agrumi),
# 10.3390/plants14121771 (melanosi del limone in campo: frutti, foglie, rametti; esclusi i pannelli di laboratorio),
# 10.3389/fpls.2025.1686997 (pannello D: fumaggine su litchi)
ARTICOLI = {
    "PMC10610784_sensors_23_08519_g001_jpg_0.jpg": F,
    "PMC12196801_plants_14_01771_g003_jpg_0.jpg": MEL,
    "PMC12196801_plants_14_01771_g003_jpg_1.jpg": MEL,
    "PMC12196801_plants_14_01771_g003_jpg_2.jpg": MEL,
    "PMC12196801_plants_14_01771_g003_jpg_3.jpg": MEL,
    "PMC12196801_plants_14_01771_g003_jpg_4.jpg": MEL,
    "PMC12196801_plants_14_01771_g003_jpg_5.jpg": MEL,
    "PMC12196801_plants_14_01771_g003_jpg_7.jpg": MEL,
    "PMC12614459_fpls_16_1686997_g001_jpg_3.jpg": F,
}


def dhash(p):
    im = Image.open(p).convert("L").resize((9, 8))
    px = list(im.getdata())
    return sum(1 << i for i in range(64) if px[(i // 8) * 9 + i % 8] > px[(i // 8) * 9 + i % 8 + 1])


def salva(src, nome):
    dest = IMG / nome
    if not dest.exists():
        im = Image.open(src).convert("RGB")
        im.thumbnail((1024, 1024))
        dest.parent.mkdir(parents=True, exist_ok=True)
        im.save(dest, quality=90)
    return str(dest.relative_to(DATA))


def main():
    pagine, bugwood, articoli = (Path(a) for a in sys.argv[1:4])
    cand = json.load(open(bugwood / "candidate.json"))
    man = list(csv.DictReader(open(DATA / "processed" / "manifest_v2_AF.csv")))
    agrumi = [r for r in man if r["plant"].startswith("citrus") or r["disease"] in (C, T, A, F)
              or r["source"] in ("bugwood", "fumaggine", "agrumi_campo", "agml_lemon")]
    hs = {}
    for r in agrumi:
        try:
            hs[r["path"]] = (dhash(DATA / r["path"]), r["split"])
        except Exception:  # noqa: BLE001
            pass
    print(len(hs), "foto di agrumi già presenti (dhash)")

    def doppione(p):
        h = dhash(p)
        return next(((q, s) for q, (g, s) in hs.items() if bin(h ^ g).count("1") <= 6), None)

    out, scartate = [], []
    for nome, (url, dis, pest, pianta) in PAGINE.items():
        d = doppione(pagine / nome)
        if d:
            scartate.append((nome, d)); continue
        out.append({"path": salva(pagine / nome, "web_" + Path(nome).stem + ".jpg"), "fonte": "agrumi_web", "url": url,
                    "licenza": "foto del sito, solo addestramento (non ridistribuita)", "disease": dis, "pest": pest,
                    "pianta": pianta})
    per_num = {c["n"]: c for c in cand}
    for n, dis in BW_NUOVE.items():
        c = per_num[n]; src = bugwood / f"{n}.jpg"
        d = doppione(src)
        if d:
            scartate.append((n, d)); continue
        out.append({"path": salva(src, f"bugwood_{n}.jpg"), "fonte": "agrumi_bugwood",
                    "url": f"https://www.insectimages.org/browse/detail.cfm?imgnum={n}", "autore": c["cit"],
                    "licenza": "Bugwood.org, uso non commerciale con citazione", "taxon": c["sci"], "disease": dis,
                    "pest": "", "pianta": OSPITE.get(c["host"].lower(), "")})
    for n, dis in BW_RIETICHETTA.items():
        g = per_num[n]["gia"]
        if g["split"] != "train":
            continue
        out.append({"path": g["path"], "rietichetta": True, "fonte": "bugwood", "disease": dis,
                    "pianta": g["plant"] or OSPITE.get(per_num[n]["host"].lower(), "")})
    figs = {f["file"]: f for f in json.load(open(articoli / "figure.json"))} if (articoli / "figure.json").exists() else {}
    for nome, dis in ARTICOLI.items():
        f = figs[nome]; src = articoli / "pannelli" / nome
        d = doppione(src)
        if d:
            scartate.append((nome, d)); continue
        out.append({"path": salva(src, "articolo_" + nome), "fonte": "agrumi_articoli", "doi": f["doi"],
                    "url": f"https://doi.org/{f['doi']}", "licenza": f["licenza"] or "CC BY 4.0", "didascalia": f["didascalia"][:300],
                    "disease": dis, "pest": "", "pianta": "citrus_limon" if f["doi"] == "10.3390/plants14121771" else ""})
    json.dump(out, open(ROOT / "configs" / "verificate_AG.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    from collections import Counter
    print(len(out), "voci:", Counter((o["fonte"], o["disease"]) for o in out))
    print("doppioni scartati:", scartate)


if __name__ == "__main__":
    main()
