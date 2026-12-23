"""Raccolta larga da iNaturalist per le malattie e gli insetti dell'app (giro BH).

Quasi ogni specie di insetto aveva al massimo 200 foto (60 nelle prove veloci) e molte malattie poche decine, mentre su
iNaturalist ce ne sono centinaia o migliaia con licenza aperta. Gli occhi del modello non cambiano: più foto di campo
servono ai lettori, che nell'app pesano pochi MB.

Regole:
- osservazioni di grado "ricerca" con licenza CC0, CC BY o CC BY-NC (anche SA), autore e licenza salvati;
- una foto per osservazione per gli insetti, due per le malattie; al massimo 4 osservazioni per autore e specie;
- fuori le osservazioni e le foto già in un elenco, e gli autori dei banchi di prova (i banchi restano indipendenti);
- divisione per autore (stessa regola di inat_calabria): 10% prova, 10% validazione, il resto addestramento.

L'elenco finale sta in git (data/elenchi/foto_scaricabili_BH.csv.gz): dopo un cambio di macchina le foto si
riscaricano con scripts/ricostruisci_foto.py. Gli elenchi dei giri AM e AO non c'erano e si sono persi.

Le foto delle malattie passano da un filtro: un classificatore lineare sulle caratteristiche BioCLIP 2 impara dalle foto
guardate a vista quali non servono (vetrini al microscopio, pianta intera da lontano, insetto in mano, sintomo che non
si vede) e toglie le peggiori di ogni specie.

Uso: PYTHONPATH=src python scripts/raccolta_inat.py cerca [--insetti 350] [--malattie 500]
     PYTHONPATH=src python scripts/raccolta_inat.py scarica [--fili 16]
     PYTHONPATH=src python scripts/raccolta_inat.py filtra --cache CARTELLA --giudizi configs/verificate/giudizi_BH.json [altri.json]
     PYTHONPATH=src python scripts/raccolta_inat.py elenco [--soglia 0.5]
"""
import argparse
import csv
import gzip
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import zlib
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
DATA, CONF = ROOT / "data", ROOT / "configs"
OUT = DATA / "external" / "raccolta_BH"
API = "https://api.inaturalist.org/v1/"
UA = {"User-Agent": "Mozilla/5.0 (compatible; photo-fetch/1.0)"}  # generico: nessun nome di progetto o persona
LICENZE = "cc0,cc-by,cc-by-nc,cc-by-sa,cc-by-nc-sa"

# specie -> (malattia o danno, insetto), oltre a quelle di configs/quiz_calabria.yaml
MALATTIE = {
    "Erysiphe necator": ("powdery_mildew_grapevine", ""), "Colomerus vitis": ("danno:erinosi_vite", "inat:colomerus_vitis"),
    "Phyllosticta ampelicida": ("Grape___Black_rot", ""), "Monilinia fructigena": ("apple_brown_rot", ""),
    "Monilinia fructicola": ("apple_brown_rot", ""), "Podosphaera leucotricha": ("agml_appleleaf9:Powdery mildew", ""),
    "Diplocarpon coronariae": ("agml_appleleaf9:Brown spot", ""), "Venturia inaequalis": ("apple_scab", ""),
    "Dryocosmus kuriphilus": ("danno:galle_cinipide_castagno", "inat:dryocosmus_kuriphilus"),
    "Eriosoma lanigerum": ("danno:afide_lanigero", "inat:eriosoma_lanigerum"), "Caliroa cerasi": ("diamos:pear_slug", ""),
    "Euphyllura olivina": ("danno:cotonosita_psilla_olivo", "inat:euphyllura_olivina"),
    "Phyllocnistis citrella": ("agml_citrusuat:Citrus_leafminer", "inat:phyllocnistis_citrella"),
    "Elsinoe fawcettii": ("agml_citrusfruit:scab", ""), "Zasmidium citri-griseum": ("agml_citrusuat:Greasy_spot", ""),
    "Xanthomonas citri": ("agml_lemon:Citrus Canker", ""), "Puccinia sorghi": ("maize_common_rust", ""),
    "Mycosarcoma maydis": ("plantwild:corn smut", ""), "Septoria lycopersici": ("Tomato___Septoria_leaf_spot", ""),
    "Fulvia fulva": ("Tomato___Leaf_Mold", ""), "Liriomyza": ("danno:mine_mosche_minatrici", ""),
    "Mycosphaerella brassicicola": ("plantwild:broccoli ring spot", ""), "Alternaria brassicae": ("broccoli_alternaria", ""),
    "Peronospora destructor": ("bw:peronospora_destructor", ""), "Stemphylium vesicarium": ("bw:stemphylium_vesicarium", ""),
    "Colletotrichum lindemuthianum": ("bw:colletotrichum_lindemuthianum", ""), "Verticillium dahliae": ("bw:verticillium_dahliae", ""),
    "Xanthomonas campestris": ("broccoli_black_rot", ""), "Orthotospovirus tomatomaculae": ("tomato_spotted_wilt", ""),
    "Potyvirus plumpoxi": ("peach_plum_pox", ""), "Penicillium digitatum": ("nuova:muffa_verde_agrumi", ""),
    "Penicillium italicum": ("nuova:muffa_azzurra_agrumi", "")}
# classi del vecchio insieme IP102 presenti anche da noi: qui entrano foto vere di campo
IP102 = {"Gryllotalpa": "ip102_016", "Daktulosphaira vitifoliae": "ip102_060", "Lycorma delicatula": "ip102_068",
         "Cicadella viridis": "ip102_070", "Papilio xuthus": "ip102_074", "Phyllocoptruta oleivora": "ip102_076",
         "Unaspis yanonensis": "ip102_078", "Ceroplastes rubens": "ip102_079", "Chrysomphalus aonidum": "ip102_080",
         "Parlatoria ziziphi": "ip102_081", "Aphis citricidus": "ip102_090", "Rhopalosiphum padi": "ip102_030",
         "Sitobion avenae": "ip102_028", "Schizaphis graminum": "ip102_029", "Hypera postica": "ip102_045",
         "Adelphocoris lineolatus": "ip102_047", "Epicauta": "ip102_051", "Cephus": "ip102_035", "Xylotrechus": "ip102_069"}

# guardate a vista e lasciate fuori: Pseudomonas syringae su iNaturalist sono quasi solo cardi selvatici sbiancati (pv.
# tagetis), Colletotrichum edera, hakea e paesaggi; le altre hanno già più di 400 foto in addestramento
ESCLUSE = {"Pseudomonas syringae", "Colletotrichum", "Taphrina deformans", "Taphrina pruni", "Gymnosporangium sabinae",
           "Podosphaera pannosa", "Podosphaera xanthii"}
# verde (P. digitatum) e azzurra (P. italicum) si trovano insieme sullo stesso frutto e si curano allo stesso modo
UNITE = {"nuova:muffa_verde_agrumi": "nuova:muffa_penicillium_agrumi", "nuova:muffa_azzurra_agrumi": "nuova:muffa_penicillium_agrumi"}
_ultima = [0.0]


def slug(t):
    return re.sub(r"[^a-z0-9]+", "_", t.lower()).strip("_")


def chiedi(cosa, **p):
    """Una richiesta al secondo, come chiede il sito; tre tentativi."""
    for k in range(4):
        time.sleep(max(0.0, _ultima[0] + 1.05 - time.time()))
        _ultima[0] = time.time()
        try:
            r = urllib.request.Request(API + cosa + "?" + urllib.parse.urlencode(p), headers=UA)
            with urllib.request.urlopen(r, timeout=40) as fh:
                return json.load(fh)["results"]
        except Exception as e:  # noqa: BLE001 - rete: si riprova
            print("  riprovo:", cosa, type(e).__name__, flush=True)
            time.sleep(5 * (k + 1))
    return []


def taxon(nome):
    r = chiedi("taxa", q=nome, per_page=30)
    giusti = [t for t in r if t["name"].lower() == nome.lower()] or [t for t in r if (t.get("matched_term") or "").lower() == nome.lower()]
    return giusti[0]["id"] if giusti else None


def gia_viste():
    """Osservazioni e foto già in un elenco di git, e autori dei banchi di prova."""
    oss, foto, autori = set(), set(), set()
    for f in [*CONF.glob("verificate_*.json"), *(CONF / "verificate").glob("*.json"), *CONF.glob("banco_*.json"),
              *CONF.glob("*inat*.json"), CONF / "corsi_foto.json"]:
        t = f.read_text(encoding="utf-8")
        oss |= {int(x) for x in re.findall(r"observations/(\d+)", t)} | {int(x) for x in re.findall(r'"osservazione":\s*"?(\d+)', t)}
        foto |= {int(x) for x in re.findall(r"(?:inat|/|\"photo_id\":\s*\"?)(\d{4,})\b", t)}
    for f in CONF.glob("banco_*.json"):
        autori |= {str(v.get("autore", "")).lower() for v in json.load(open(f, encoding="utf-8"))}
    for f in (DATA / "elenchi").glob("*.csv.gz"):
        with gzip.open(f, "rt", encoding="utf-8") as fh:
            foto |= {int(m.group(1)) for r in csv.DictReader(fh) if (m := re.search(r"(\d{4,})\.\w+$", r["path"]))}
    return oss, foto, autori - {""}


def specie():
    cfg, out = yaml.safe_load(open(CONF / "quiz_calabria.yaml", encoding="utf-8")), {}
    for e in cfg["parassiti"]:
        out[e["taxon"]] = ("", "inat:" + slug(e["taxon"]))
    out.update({t: ("", c) for t, c in IP102.items()})
    out.update({e["taxon"]: (e["classe"], "") for e in cfg["addestramento_malattie"]})
    out.update(MALATTIE)
    # prima le malattie: vanno guardate a vista
    return dict(sorted(((n, c) for n, c in out.items() if n not in ESCLUSE), key=lambda v: not v[1][0]))


def cerca(n_ins, n_mal):
    OUT.mkdir(parents=True, exist_ok=True)
    f = OUT / "candidate.json"
    fatto = json.load(open(f, encoding="utf-8")) if f.exists() else {}
    oss, foto, autori = gia_viste()
    print("già viste:", len(oss), "osservazioni,", len(foto), "foto,", len(autori), "autori dei banchi", flush=True)
    for nome, (mal, ins) in specie().items():
        if nome in fatto:
            continue
        n, per_oss = (n_mal, 2) if mal else (n_ins, 1)
        tid, voci, utenti, sotto = taxon(nome), [], Counter(), None
        while tid and len(voci) < n:
            p = dict(taxon_id=tid, quality_grade="research", photo_license=LICENZE, per_page=200, order_by="id", order="desc")
            if sotto:
                p["id_below"] = sotto
            r = chiedi("observations", **p)
            for o in r:
                u = (o.get("user") or {}).get("login", "")
                if o["id"] in oss or u.lower() in autori or utenti[u] >= 4:
                    continue
                ph = [x for x in o.get("photos", []) if (x.get("license_code") or "") in LICENZE.split(",") and x.get("url") and x["id"] not in foto]
                utenti[u] += bool(ph)
                for x in ph[:per_oss]:
                    voci.append({"photo_id": x["id"], "osservazione": o["id"], "user": u, "license": x["license_code"],
                                 "attribution": x.get("attribution", ""), "url": x["url"].replace("/square.", "/medium."),
                                 "taxon": (o.get("taxon") or {}).get("name", ""), "disease": mal, "pest": ins})
            if len(r) < 200:
                break
            sotto = r[-1]["id"]
        fatto[nome] = voci[:n]
        print(f"{nome}: {len(fatto[nome])}" + ("" if tid else " (specie non trovata)"), flush=True)
        tmp = f.with_suffix(".part")  # scrittura in un colpo solo: intanto altri comandi leggono l'elenco
        tmp.write_text(json.dumps(fatto, ensure_ascii=False), encoding="utf-8")
        tmp.replace(f)
    print("CERCATE", len(fatto), "specie,", sum(map(len, fatto.values())), "foto", flush=True)


def scarica(fili):
    import io

    from PIL import Image
    voci = {v["photo_id"]: v for lista in json.load(open(OUT / "candidate.json", encoding="utf-8")).values() for v in lista}

    def una(v):
        d = DATA / percorso(v)
        if d.exists():
            return True
        d.parent.mkdir(parents=True, exist_ok=True)
        for k in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(v["url"], headers=UA), timeout=40) as r:
                    b = r.read()
                Image.open(io.BytesIO(b)).verify()
                tmp = d.with_suffix(".part")
                tmp.write_bytes(b)
                tmp.replace(d)
                return True
            except Exception:  # noqa: BLE001 - rete o file rotto: si riprova
                time.sleep(1 + k)
        return False
    t0, ok = time.time(), 0
    with ThreadPoolExecutor(fili) as ex:
        for k, r in enumerate(ex.map(una, voci.values()), 1):
            ok += r
            if k % 2000 == 0:
                print(f"  {k}/{len(voci)} ({(time.time() - t0) / 60:.1f} min)", flush=True)
    print("SCARICATE", ok, "di", len(voci), flush=True)


def leggi_giudizi(f):
    """(foto buone, foto da scartare) da un file di giudizi a vista: elenchi di percorsi, oppure cartella -> numeri delle foto
    (configs/verificate/giudizi_BH.json)."""
    d = json.load(open(f, encoding="utf-8"))
    if "si" in d:
        return d["si"], d["no"]
    return tuple([f"external/images/raccolta_BH/{c}/{i}.jpg" for c, v in d.items() for i in v[k]] for k in ("si", "no"))


def filtra(cache, giudizi):
    """Punteggio "non serve" (0-1) per ogni foto di malattia: scrive punteggi.json. Prima misura il filtro lasciando
    fuori una specie per volta, perché un voto dato alle foto della stessa specie sarebbe troppo ottimista."""
    import numpy as np
    from estrai_encoder import leggi
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import roc_auc_score
    ha = {p for f in Path(cache).glob("blocco_*.txt") for p in f.read_text(encoding="utf-8").splitlines()}
    si, no = [], []
    for g in giudizi:
        a, b = leggi_giudizi(g)
        si += [p for p in a if p in ha]
        no += [p for p in b if p in ha]
    norma = lambda X: X / np.linalg.norm(X, axis=1, keepdims=True)  # noqa: E731
    X, y = norma(leggi(cache, si + no)), np.r_[np.zeros(len(si)), np.ones(len(no))]
    gruppo = np.array([str(Path(p).parent) for p in si + no])
    modello = lambda: LogisticRegression(C=1.0, class_weight="balanced", max_iter=3000)  # noqa: E731
    fuori = np.zeros(len(y))
    for g in sorted(set(gruppo)):
        t = gruppo == g
        if len(set(y[~t])) == 2:
            fuori[t] = modello().fit(X[~t], y[~t]).predict_proba(X[t])[:, 1]
            if len(set(y[t])) == 2:
                print(f"  {Path(g).name}: {int(y[t].sum())} da scartare su {t.sum()}, AUC {roc_auc_score(y[t], fuori[t]):.2f}")
    voci = [v for lista in json.load(open(OUT / "candidate.json", encoding="utf-8")).values() for v in lista if v["disease"]]
    paths = [p for p in dict.fromkeys(percorso(v) for v in voci) if p in ha]
    s = modello().fit(X, y).predict_proba(norma(leggi(cache, paths)))[:, 1]
    punti = dict(zip(paths, (round(float(v), 3) for v in s)))
    punti.update({p: 0.0 for p in si if p in punti} | {p: 1.0 for p in no if p in punti})  # il giudizio a vista vale di più
    json.dump(punti, open(OUT / "punteggi.json", "w"))
    print("PUNTEGGI", len(punti), "foto; sopra 0,5:", sum(v > 0.5 for v in punti.values()), flush=True)


def elenco(soglia):
    """L'elenco che va in git: insetti tutti, malattie solo sotto la soglia del filtro."""
    f = OUT / "punteggi.json"
    punti = json.load(open(f)) if f.exists() else {}
    righe, tolte = {}, Counter()
    for nome, lista in json.load(open(OUT / "candidate.json", encoding="utf-8")).items():
        for v in lista if nome not in ESCLUSE else []:
            p = percorso(v)
            if v["disease"] and punti.get(p, 1.0) > soglia:
                tolte[nome] += 1
            elif (DATA / p).exists():
                righe[p] = {"path": p, "url": v["url"], "source": "raccolta_BH", "split": divisione(v["user"]), "plant": "",
                            "disease": UNITE.get(v["disease"], v["disease"]), "pest": v["pest"], "deficiency": "", "organ": "", "autore": v["user"],
                            "licenza": v["license"], "attribuzione": v["attribution"], "osservazione": v["osservazione"]}
    with gzip.open(DATA / "elenchi/foto_scaricabili_BH.csv.gz", "wt", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, list(next(iter(righe.values()))))
        w.writeheader()
        w.writerows(righe.values())
    print("ELENCO", len(righe), "foto,", sum(tolte.values()), "tolte dal filtro", dict(Counter(r["split"] for r in righe.values())), flush=True)


def percorso(v):
    return f"external/images/raccolta_BH/{slug(v['pest'] or v['disease'])}/{v['photo_id']}.jpg"


def divisione(user, seed=42):
    h = zlib.crc32(f"{seed}:{user}".encode()) % 100
    return "test" if h < 10 else ("val" if h < 20 else "train")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cosa", choices=["cerca", "scarica", "filtra", "elenco"])
    ap.add_argument("--insetti", type=int, default=350)
    ap.add_argument("--malattie", type=int, default=500)
    ap.add_argument("--fili", type=int, default=16)
    ap.add_argument("--cache", default="")
    ap.add_argument("--giudizi", nargs="*", default=[])
    ap.add_argument("--soglia", type=float, default=0.5)
    a = ap.parse_args()
    {"cerca": lambda: cerca(a.insetti, a.malattie), "scarica": lambda: scarica(a.fili),
     "filtra": lambda: filtra(a.cache, a.giudizi), "elenco": lambda: elenco(a.soglia)}[a.cosa]()


if __name__ == "__main__":
    main()
