"""Ricerca automatica di nuove foto da articoli scientifici e PDF aperti, per le classi più povere.

Google Scholar non ha un'interfaccia per programmi e non permette lo scaricamento automatico: si usano le
banche dati aperte che indicizzano gli stessi articoli. Europe PMC copre PubMed Central (MDPI, Frontiers,
PLOS, Springer...) e dà le figure con le didascalie. OpenAlex dà i PDF ad accesso aperto, compresi quelli
dei repository delle università.

A ogni giro:
1. sceglie le classi (malattie, insetti, carenze delle colture del Sud) con meno foto di addestramento nel
   manifest e non cercate negli ultimi --giorni giorni;
2. per ognuna cerca articoli aperti (Europe PMC) e PDF aperti (OpenAlex) non ancora visti;
3. tiene solo le figure la cui didascalia, o la pagina del PDF, nomina una sola classe; le divide in
   pannelli e le fa passare dal filtro CLIP: foto di campo e anche di laboratorio o serra (foglie staccate,
   frutti, piante in vaso, insetti su sfondo chiaro), non grafici, piastre o microscopio;
4. mette le candidate in data/external/auto/candidate.json, da verificare a vista
   (scripts/foglio_contatti.py). Solo le foto verificate entrano nell'addestramento, tramite
   configs/verificate/articoli_auto.json.
Il registro delle classi cercate e degli articoli già visti (configs/auto_ricerca.json) sta nel repository:
su una macchina nuova la ricerca riprende da dove era arrivata.

Uso: python scripts/cerca_auto.py [--classi 12] [--giorni 30] [--per-classe 40]
"""
import argparse
import csv
import datetime as dt
import json
import re
import sys
import urllib.parse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "src"))
import europepmc_figure as ef  # noqa: E402

REG = ROOT / "configs" / "auto_ricerca.json"
OUT = ROOT / "data" / "external" / "auto"
OPENALEX = "https://api.openalex.org/works"
NUTRIENTI = {"carenza_di_azoto": "nitrogen", "carenza_di_potassio": "potassium", "carenza_di_magnesio": "magnesium",
             "carenza_di_ferro": "iron", "carenza_di_zinco": "zinc", "carenza_di_manganese": "manganese",
             "carenza_di_calcio": "calcium"}
COLTURE_SUD = "(citrus OR olive OR tomato OR grapevine OR pepper OR eggplant OR strawberry OR peach OR kiwifruit)"


def manifest_recente() -> Path:
    tutti = sorted((ROOT / "data" / "processed").glob("manifest_v2_*.csv"), key=lambda p: p.stat().st_mtime)
    return tutti[-1] if tutti else ROOT / "data" / "processed" / "manifest_v2.csv"


def classi_del_sud() -> set:
    """Classi che contano per il Sud: con una scheda del quiz, nel Disciplinare della Calabria o nel quiz calabrese."""
    out = set()
    sc = yaml.safe_load(open(ROOT / "configs" / "schede_quiz.yaml", encoding="utf-8"))["schede"]
    for k, v in sc.items():
        out.add(k)
        out.update(v.get("alias") or [])
    dif = ROOT / "app" / "data" / "difesa.json"
    if dif.exists():
        out.update(k.split("|", 1)[1] for k in json.load(open(dif, encoding="utf-8"))["classi"])
    q = yaml.safe_load(open(ROOT / "configs" / "quiz_calabria.yaml", encoding="utf-8"))
    out.update("inat:" + p["taxon"].lower().replace(" ", "_") for p in q["parassiti"])
    return out


def nome_da_cercare(head: str, label: str, nomi: dict) -> str | None:
    if head == "deficiency":
        n = NUTRIENTI.get(label)
        return f'"{n} deficiency" AND {COLTURE_SUD} AND (leaf OR leaves) AND symptoms' if n else None
    if label.startswith("inat:"):
        return '"' + label[5:].replace("_", " ").capitalize() + '"'
    c = nomi.get((head, label)) or {}
    agente = (c.get("card") or {}).get("agent")
    if agente:
        return '"' + " ".join(agente.split()[:2]) + '"'
    m = re.search(r"\(([A-Z][a-z]+ [a-z]+)", c.get("name", ""))
    return f'"{m.group(1)}"' if m else None


def openalex_pdf(query: str, n: int) -> list[dict]:
    q = re.sub(r'["()]|\bAND\b|\bOR\b', " ", query)
    url = f"{OPENALEX}?search={urllib.parse.quote(q + ' symptoms')}&filter=open_access.is_oa:true&per-page={n}"
    try:
        d = json.loads(ef.get(url))
    except Exception:
        return []
    out = []
    for w in d.get("results", []):
        loc = w.get("best_oa_location") or {}
        if loc.get("pdf_url"):
            out.append({"url": loc["pdf_url"], "id": "oa_" + w["id"].rsplit("/", 1)[-1], "titolo": (w.get("title") or "")[:200]})
    return out


def cerca_pmc(q: str, n: int) -> list[str]:
    """Articoli aperti di Europe PMC: nome semplice tra virgolette o interrogazione completa (carenze)."""
    if " AND " not in q:
        return ef.cerca(q.strip('"'), n)
    url = f"{ef.API}/search?query={urllib.parse.quote(q + ' AND OPEN_ACCESS:y')}&format=json&pageSize={min(n, 100)}&resultType=lite"
    try:
        d = json.loads(ef.get(url))
    except Exception:
        return []
    return [r["pmcid"] for r in d.get("resultList", {}).get("result", []) if r.get("pmcid")][:n]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--classi", type=int, default=12)
    ap.add_argument("--giorni", type=int, default=30)
    ap.add_argument("--per-classe", type=int, default=40)
    args = ap.parse_args()
    reg = json.load(open(REG, encoding="utf-8")) if REG.exists() else {"classi": {}, "visti": []}
    visti = set(reg["visti"])
    oggi = dt.date.today()

    # 1. classi più povere tra quelle del Sud
    conta = Counter()
    for r in csv.DictReader(open(manifest_recente(), encoding="utf-8")):
        if r["split"] != "train":
            continue
        for h in ("disease", "pest", "deficiency"):
            if r.get(h):
                conta[(h, r[h])] += 1
    readers = json.load(open(ROOT / "app" / "data" / "readers.json", encoding="utf-8"))
    nomi = {(h, c["label"]): c for h in ("disease", "pest", "deficiency") if h in readers for c in readers[h]["classes"]}
    sud = classi_del_sud()
    scelte = []
    for (h, lab) in sorted(nomi, key=lambda k: conta.get(k, 0)):
        if lab not in sud or lab in ("healthy", "nessun_disturbo_nutrizionale"):
            continue
        ult = reg["classi"].get(lab)
        if ult and (oggi - dt.date.fromisoformat(ult)).days < args.giorni:
            continue
        q = nome_da_cercare(h, lab, nomi)
        if q:
            scelte.append((h, lab, q))
        if len(scelte) >= args.classi:
            break
    print("classi:", [(lab, conta.get((h, lab), 0)) for h, lab, _ in scelte], flush=True)

    # 2. articoli (Europe PMC) e PDF (OpenAlex) non ancora visti
    pmc, pdf = [], []
    for h, lab, q in scelte:
        for p in cerca_pmc(q, args.per_classe):
            if p not in visti:
                visti.add(p); pmc.append(p)
        for it in openalex_pdf(q, 10):
            if it["id"] not in visti:
                visti.add(it["id"]); pdf.append(it)
        reg["classi"][lab] = oggi.isoformat()
    print(len(pmc), "articoli nuovi,", len(pdf), "PDF nuovi", flush=True)

    # 3. figure con didascalia di una sola classe, pannelli, filtro CLIP
    with ThreadPoolExecutor(4) as pool:
        figs = [f for fs in pool.map(ef.figure, pmc) for f in fs]
    with ThreadPoolExecutor(2) as pool:
        cand = [c for cs in pool.map(ef.scarica, figs) for c in cs]
    for c in cand:
        c["origine"] = "europepmc"
    if pdf:
        import estrai_pdf
        with ThreadPoolExecutor(2) as pool:
            for rs in pool.map(lambda it: estrai_pdf.elabora(it, "auto_pdf"), pdf):
                cand += [{**r, "origine": "pdf"} for r in rs]
    if cand:
        from plantcare.data.filtro_foto import punteggi, tipo_foto
        for c, (p, l) in zip(cand, punteggi([ROOT / "data" / c["path"] for c in cand])):
            c["campo"], c["clip"], c["tipo"] = round(p, 3), l, tipo_foto(l)

    # 4. candidate da verificare (si accumulano tra i giri)
    OUT.mkdir(parents=True, exist_ok=True)
    cp = OUT / "candidate.json"
    vecchie = json.load(open(cp, encoding="utf-8")) if cp.exists() else []
    gia = {c["path"] for c in vecchie}
    nuove = [dict(c, stato="da_verificare", trovata=oggi.isoformat()) for c in cand if c["path"] not in gia and c.get("campo", 0) >= 0.8]
    json.dump(vecchie + nuove, open(cp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    reg["visti"] = sorted(visti)
    json.dump(reg, open(REG, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(len(cand), "pannelli con una sola classe,", len(nuove), "candidate nuove da verificare")
    for k, v in Counter(c["classe"] for c in nuove).most_common():
        print(f"{v:4d} {k}")


if __name__ == "__main__":
    main()
