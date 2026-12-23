"""Stagionalità delle classi al Sud da iNaturalist (giro AX, 14/12/2026): data e luogo dello scatto come indizio.

Per ogni classe di insetti e malattie con un taxon (nome scientifico, etichetta inat:/bw:, o la mappa MANUALE qui sotto
per le classi di danno e le malattie più comuni) si scarica l'istogramma mensile delle osservazioni verificabili:
- al Sud (Calabria, Sicilia, Puglia, Campania, Basilicata); se sono meno di MIN, in tutta Italia; altrimenti nulla;
- diviso per l'istogramma del gruppo (insetti, aracnidi, funghi, piante...) nello stesso luogo, perché in primavera
  si fotografa di più tutto: resta quanto la classe è più o meno frequente del solito in quel mese.

Poi, per le foto di validazione e di prova che vengono da iNaturalist, la data e il luogo dell'osservazione (per
misurare). Solo API pubblica, senza chiavi; circa una richiesta al secondo.

Uscite: data/external/stagioni/istogrammi.json, data/external/stagioni/date_foto.json, app/data/stagioni.json.
Uso: python scripts/stagionalita.py [--solo-date | --solo-istogrammi]
"""
import argparse
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data/external/stagioni"
API = "https://api.inaturalist.org/v1"
SUD = "9323,96908,13069,9703,8763"  # Calabria, Sicilia, Puglia, Campania, Basilicata
ITALIA = "6973"
MIN = 30
UA = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}
MANUALE = {
    "danno:afidi": "Aphididae", "danno:aleurodidi": "Aleyrodidae", "danno:cocciniglie": "Coccoidea",
    "danno:cotonello": "Pseudococcidae", "danno:mine_mosche_minatrici": "Agromyzidae",
    "danno:ragnatele_acari": "Tetranychus urticae", "danno:tripidi": "Thysanoptera", "danno:cimici": "Pentatomidae",
    "danno:carpocapsa_tortrici": "Cydia pomonella", "danno:erinosi_vite": "Colomerus vitis",
    "danno:galle_cinipide_castagno": "Dryocosmus kuriphilus", "danno:mosca_olive": "Bactrocera oleae",
    "agml_lemon:Sooty Mould": "Capnodiaceae", "agml_citrusuat:Red_scale": "Aonidiella aurantii",
    "agml_citrusuat:Citrus_leafminer": "Phyllocnistis citrella",
    "grapevine_downy_mildew": "Plasmopara viticola", "apple_scab": "Venturia inaequalis",
    "peach_leaf_curl": "Taphrina deformans", "Tomato___Leaf_Mold": "Passalora fulva",
    "Tomato___Septoria_leaf_spot": "Septoria lycopersici", "Grape___Black_rot": "Phyllosticta ampelicida",
    "Apple___Cedar_apple_rust": "Gymnosporangium", "garlic_rust": "Puccinia allii", "maize_common_rust": "Puccinia sorghi",
    "plantwild:peach rust": "Tranzschelia discolor", "plantwild:plum rust": "Tranzschelia",
    "citrus_anthracnose": "Colletotrichum", "apple_brown_rot": "Monilinia", "lettuce_downy_mildew": "Bremia lactucae",
    "cucurbit_downy_mildew": "Pseudoperonospora cubensis", "Cherry_(including_sour)___Powdery_mildew": "Podosphaera",
    "pepper_powdery_mildew": "Leveillula taurica", "Tomato___Spider_mites Two-spotted_spider_mite": "Tetranychus urticae",
    "agml_lemon:Spider Mites": "Tetranychidae", "agml_tom2024:caterpillar-p": "Lepidoptera",
    "agml_ccmt:zea_mays:fall armyworm": "Spodoptera frugiperda", "agml_ccmt:zea_mays:grasshoper": "Caelifera",
    "phytophthora:colletto": "Phytophthora", "eggplant_verticillium": "Verticillium",
}


def get(path, **q):
    url = f"{API}/{path}?" + urllib.parse.urlencode(q)
    for prova in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                d = json.load(r)
            time.sleep(1.0)
            return d
        except Exception as e:  # noqa: BLE001
            time.sleep(5 * (prova + 1))
            err = e
    raise SystemExit(f"{url}: {err}")


def nome_taxon(head, c):
    lab, nome = c["label"], c["name"]
    if lab in MANUALE:
        return MANUALE[lab]
    if lab == "healthy" or head == "deficiency":
        return None
    m = re.search(r"\(([A-Z][a-z]+(?: [a-z]+)?)[^)]*\)\s*$", nome)
    if m:
        return m.group(1)
    if lab.startswith(("inat:", "bw:")):
        return lab.split(":", 1)[1].replace("_", " ").capitalize()
    return None


def taxon(n):
    d = get("taxa", q=n, per_page=10)
    ris = d.get("results", [])
    for r in ris:
        if r["name"].lower() == n.lower():
            return r
    return ris[0] if ris else None


def mesi(taxon_id, place):
    d = get("observations/histogram", taxon_id=taxon_id, place_id=place, interval="month_of_year",
            date_field="observed", verifiable="true")
    m = d["results"]["month_of_year"]
    return [int(m.get(str(k), 0)) for k in range(1, 13)]


def istogrammi():
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    fatto = json.load(open(OUT / "istogrammi.json")) if (OUT / "istogrammi.json").exists() else {"classi": {}, "gruppi": {}}
    for head in ("pest", "disease"):
        for c in R[head]["classes"]:
            k = f"{head}|{c['label']}"
            if k in fatto["classi"]:
                continue
            n = nome_taxon(head, c)
            rec = {"nome": n}
            if n:
                t = taxon(n)
                if t:
                    rec.update(taxon_id=t["id"], taxon=t["name"], rango=t.get("rank"), gruppo=t.get("iconic_taxon_id"))
                    rec["sud"] = mesi(t["id"], SUD)
                    if sum(rec["sud"]) < MIN:
                        rec["italia"] = mesi(t["id"], ITALIA)
            fatto["classi"][k] = rec
            print(k, rec.get("taxon"), sum(rec.get("sud", [])), sum(rec.get("italia", [])), flush=True)
            json.dump(fatto, open(OUT / "istogrammi.json", "w"), indent=0)
    gruppi = {r["gruppo"] for r in fatto["classi"].values() if r.get("gruppo")}
    for g in gruppi:
        for luogo, place in (("sud", SUD), ("italia", ITALIA)):
            k = f"{g}|{luogo}"
            if k not in fatto["gruppi"]:
                fatto["gruppi"][k] = mesi(g, place)
    json.dump(fatto, open(OUT / "istogrammi.json", "w"), indent=0)
    return fatto


def tabella(fatto, liscio=1, lim=4.0):
    """Rapporto mese per mese (classe / gruppo), lisciato coi mesi vicini e limitato tra 1/lim e lim."""
    out = {"luoghi": {"sud": SUD, "italia": ITALIA}, "classi": {}}
    for k, r in fatto["classi"].items():
        luogo = "sud" if sum(r.get("sud", [])) >= MIN else ("italia" if sum(r.get("italia", [])) >= MIN else None)
        if not luogo or not r.get("gruppo"):
            continue
        h = r[luogo]; g = fatto["gruppi"].get(f"{r['gruppo']}|{luogo}")
        if not g or sum(g) == 0:
            continue
        a = [h[(m + d) % 12] for m in range(12) for d in range(-liscio, liscio + 1)]
        b = [g[(m + d) % 12] for m in range(12) for d in range(-liscio, liscio + 1)]
        w = 2 * liscio + 1
        hs = [sum(a[m * w:(m + 1) * w]) + 0.5 for m in range(12)]
        gs = [sum(b[m * w:(m + 1) * w]) + 0.5 for m in range(12)]
        rapp = [(hs[m] / sum(hs)) / (gs[m] / sum(gs)) for m in range(12)]
        out["classi"][k] = [round(min(lim, max(1 / lim, x)), 3) for x in rapp]
    return out


def date_foto():
    """Data e luogo delle osservazioni iNaturalist delle foto di validazione e di prova."""
    import csv
    vt = {r["path"] for r in csv.DictReader(open(ROOT / "data/processed/manifest_v2_AV.csv", encoding="utf-8"))
          if r["split"] in ("val", "test")}
    for f in ("data/processed/manifest_banco_agrumi.csv", "data/processed/manifest_AF_prova.csv"):
        if (ROOT / f).exists():
            vt |= {r["path"] for r in csv.DictReader(open(ROOT / f, encoding="utf-8"))}
    oss = {}

    def visita(x):
        if isinstance(x, dict):
            p, o = x.get("path"), x.get("osservazione")
            if p in vt and o:
                oss[p] = int(o)
            for v in x.values():
                visita(v)
        elif isinstance(x, list):
            for v in x:
                visita(v)
    for f in (ROOT / "data/external").glob("*/*.json"):
        if f.stat().st_size < 300_000_000:
            try:
                visita(json.load(open(f, encoding="utf-8")))
            except Exception:  # noqa: BLE001
                pass
    for f in ("configs/verificate_AV.json",):
        visita(json.load(open(ROOT / f, encoding="utf-8")))
    print(f"foto di validazione/prova con osservazione iNaturalist: {len(oss)}", flush=True)
    fatto = json.load(open(OUT / "date_foto.json")) if (OUT / "date_foto.json").exists() else {}
    ids = sorted({o for p, o in oss.items() if p not in fatto})
    info = {}
    for i in range(0, len(ids), 200):
        d = get("observations", id=",".join(map(str, ids[i:i + 200])), per_page=200,
                only_id="false", fields="id,observed_on,location,place_ids")
        for r in d.get("results", []):
            info[r["id"]] = {"data": r.get("observed_on"), "luogo": r.get("location"),
                             "sud": any(p in (9323, 96908, 13069, 9703, 8763) for p in r.get("place_ids") or []),
                             "italia": 6973 in (r.get("place_ids") or [])}
        print(f"  {min(i + 200, len(ids))}/{len(ids)}", flush=True)
    for p, o in oss.items():
        if o in info:
            fatto[p] = info[o]
    json.dump(fatto, open(OUT / "date_foto.json", "w"))
    print(f"date: {sum(1 for v in fatto.values() if v.get('data'))}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--solo-date", action="store_true")
    ap.add_argument("--solo-istogrammi", action="store_true")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    if not args.solo_istogrammi:
        date_foto()
    if not args.solo_date:
        f = istogrammi()
        t = tabella(f)
        json.dump(t, open(ROOT / "app/data/stagioni.json", "w", encoding="utf-8"), separators=(",", ":"))
        print(f"tabella: {len(t['classi'])} classi con stagionalità", flush=True)


if __name__ == "__main__":
    main()
