"""Foto reali di campo per le video-lezioni: uno stadio dell'insetto per volta (uova, larva, pupa, adulto, danno) e una
fase della coltura per volta (ripresa, fioritura, allegagione, accrescimento, invaiatura, raccolta).

Le foto sono osservazioni «research grade» di iNaturalist (API pubblica, senza chiavi) con foto CC0, CC BY o CC BY-NC,
autore e licenza citati; prima quelle della Calabria, poi dell'Italia, poi del resto del mondo. Si guardano a vista
una per una: nessuna foto entra nella lezione senza essere stata vista.

Come si lavora:
  1. configs/lezioni_foto_piano.yaml elenca, per lezione, le gallerie e i «posti» (specie, stadio o mesi, etichetta).
  2. `cerca`   scarica in /dev/shm le miniature delle candidate di ogni posto e salva gli elenchi.
  3. `fogli`   fa i fogli di controllo (immagini PNG con le candidate numerate) da guardare a vista;
     `vedi`    salva una candidata più grande, se serve guardarla meglio.
  4. `scegli`  scrive la scelta in configs/lezioni_foto_scelte.yaml (posto = numero della candidata).
  5. `scarica` salva le foto scelte (webp, lato lungo 600) in app/foto_lezioni/ e scrive configs/lezioni_foto.json (autore,
     licenza, osservazione, mese), che scripts/lezioni.py unisce alle lezioni. Rifare `scarica` su una macchina nuova
     riscarica le foto che mancano.
  6. `stato`   dice quali posti hanno la foto e quali no.

Le foto delle lezioni non entrano in «Invia al cliente»: molte hanno licenza non commerciale (CC BY-NC).

Uso: python scripts/lezioni_foto.py cerca cal_olivo [--posti a,b] [--n 8] [--rifai]
     python scripts/lezioni_foto.py fogli cal_olivo [--posti a,b] [--da 0] [--out cartella]
     python scripts/lezioni_foto.py scegli cal_olivo mosca_larva=3 mosca_adulto=1,4
     python scripts/lezioni_foto.py scarica [cal_olivo]
"""
import argparse
import io
import json
import sys
import zlib
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from import_inat_quiz import API, LICENSES, get, taxon_info  # noqa: E402

PIANO = ROOT / "configs" / "lezioni_foto_piano.yaml"
SCELTE = ROOT / "configs" / "lezioni_foto_scelte.yaml"
OUT = ROOT / "configs" / "lezioni_foto.json"
DST = ROOT / "app" / "foto_lezioni"
TMP = Path("/dev/shm/lezioni_foto")
LATO = 600
LUOGHI = ((9323, "Calabria"), (6973, "Italia"), (None, "estero"))
STADI = {"uova": 7, "larva": 6, "ninfa": 5, "pupa": 4, "adulto": 2}  # «Fase di vita» di iNaturalist
FENO = {"boccio": 15, "fiore": 13, "frutto": 14}  # «Fenologia delle piante» di iNaturalist
LIC_NOME = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-nc": "CC BY-NC"}
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre",
        "novembre", "dicembre"]


def prendi(url, params=None, pause=1.1, tentativi=10):
    """Come get() di import_inat_quiz, ma con pazienza se iNaturalist risponde «troppe richieste» (429)."""
    import time
    import urllib.error
    for k in range(tentativi):
        try:
            return get(url, params, pause=pause)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or k == tentativi - 1:
                raise
            time.sleep(4 * (k + 1))


def leggi(path, vuoto):
    return json.load(open(path, encoding="utf-8")) if path.exists() else vuoto


def piano():
    return yaml.safe_load(open(PIANO, encoding="utf-8"))


def posti_di(lezione, solo=None):
    """(galleria, posto) di una lezione, nell'ordine del piano."""
    for g in piano()[lezione]["gallerie"]:
        for p in g.get("posti", []):  # le gallerie «da: lezione/galleria» riprendono quelle di un'altra lezione: nessun posto
            if not solo or p["id"] in solo:
                yield g, p


def taxon_id(nome):
    cache = leggi(TMP / "taxa.json", {})
    if nome not in cache:
        import time
        import urllib.error
        for k in range(10):
            try:
                info = taxon_info(nome)
                break
            except urllib.error.HTTPError as e:
                if e.code not in (429, 503) or k == 9:
                    raise
                time.sleep(4 * (k + 1))
        cache[nome] = info["id"] if info else None
        TMP.mkdir(parents=True, exist_ok=True)
        json.dump(cache, open(TMP / "taxa.json", "w", encoding="utf-8"))
    return cache[nome]


def foto_di(o, lic_ok):
    """La prima foto dell'osservazione con una delle licenze volute, con autore e dati."""
    ph = next((p for p in o.get("photos", []) if p.get("license_code") in lic_ok and p.get("url")), None)
    if not ph:
        return None
    att = ph.get("attribution") or ""
    return {"pid": ph["id"], "oid": o["id"], "u": ph["url"], "user": (o.get("user") or {}).get("login", ""),
            "credit": f"{att}, iNaturalist" if att else f"{LIC_NOME[ph['license_code']]}, iNaturalist",
            "lic": LIC_NOME[ph["license_code"]], "sicura": ph["license_code"] != "cc-by-nc",
            "mese": (o.get("observed_on_details") or {}).get("month"), "voti": o.get("faves_count", 0)}


def cerca_posto(p, n):
    """Candidate di un posto: prima le osservazioni della Calabria, poi dell'Italia, poi del mondo (si passa al livello
    dopo solo se servono ancora candidate); dentro ogni livello l'ordine è quello dei «preferiti» di iNaturalist e le
    foto che permettono l'uso commerciale (CC0, CC BY) vengono prima delle CC BY-NC."""
    tid = taxon_id(p["taxon"])
    if not tid:
        print("   taxon non trovato:", p["taxon"], flush=True)
        return []
    out, visti = [], set()
    for rango, (luogo, nome_l) in enumerate(LUOGHI):
        if len(out) >= n:
            break
        par = {"taxon_id": tid, "quality_grade": p.get("qualita", "research"), "photo_license": ",".join(LICENSES), "photos": "true",
               "order_by": "votes", "per_page": 30}
        if luogo:
            par["place_id"] = luogo
        if p.get("stadio"):
            par.update(term_id=1, term_value_id=STADI[p["stadio"]])
        if p.get("feno"):
            par.update(term_id=12, term_value_id=FENO[p["feno"]])
        if p.get("mesi"):
            par["month"] = ",".join(str(m) for m in p["mesi"])
        if p.get("cerca"):
            par["q"] = p["cerca"]
        try:
            res = json.loads(prendi(f"{API}/observations", par, pause=2.5))["results"]
        except Exception as e:  # la rete può cadere: si vede dall'elenco corto e si rifà
            print("   rete:", e, flush=True)
            res = []
        livello = []
        for o in res:
            f = foto_di(o, LICENSES)
            if f and o["id"] not in visti:
                visti.add(o["id"])
                f.update(luogo=nome_l, rango=rango)
                livello.append(f)
        livello.sort(key=lambda f: not f["sicura"])  # stabile: a parità resta l'ordine dei preferiti
        out.extend(livello)
    return out[:max(n, 0)]


def miniatura(f, dst):
    from PIL import Image
    im = Image.open(io.BytesIO(prendi(f["u"].replace("/square.", "/small."), pause=0.4))).convert("RGB")
    im.save(dst, "JPEG", quality=80)


def cmd_cerca(a):
    cart = TMP / a.lezione
    cart.mkdir(parents=True, exist_ok=True)
    for g, p in posti_di(a.lezione, set(a.posti.split(",")) if a.posti else None):
        jf = cart / f"{p['id']}.json"
        if jf.exists() and not a.rifai:
            continue
        cand = cerca_posto(p, a.n)
        for i, f in enumerate(cand):
            f["idx"] = i
            try:
                miniatura(f, cart / f"{p['id']}_{i}.jpg")
            except Exception as e:
                print("   miniatura non scaricata", f["pid"], e, flush=True)
                f["manca"] = True
        json.dump(cand, open(jf, "w", encoding="utf-8"))
        print(f"{p['id']:24s} {len(cand):2d} candidate  ({sum(1 for f in cand if f['luogo'] == 'Calabria')} dalla Calabria, "
              f"{sum(1 for f in cand if f['sicura'])} con CC0 o CC BY)", flush=True)


def cmd_fogli(a):
    from PIL import Image, ImageDraw, ImageFont
    cart = TMP / a.lezione
    f_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
    f_s = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)
    TW, TH, COL, RIG = 232, 150, 4, 2
    posti = [p for _, p in posti_di(a.lezione, set(a.posti.split(",")) if a.posti else None) if (cart / f"{p['id']}.json").exists()]
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    per_foglio = 4
    for k in range(0, len(posti), per_foglio):
        gruppo = posti[k:k + per_foglio]
        H = 26 + (RIG * (TH + 18) + 4)
        im = Image.new("RGB", (COL * TW, len(gruppo) * H), "white")
        d = ImageDraw.Draw(im)
        for r, p in enumerate(gruppo):
            y0 = r * H
            d.rectangle([0, y0, COL * TW, y0 + 24], fill=(0, 52, 104))
            d.text((6, y0 + 4), f"{p['id']}  -  {p['etichetta']}  [{p['taxon']}"
                   f"{' ' + p['stadio'] if p.get('stadio') else ''}{' mesi ' + ','.join(map(str, p['mesi'])) if p.get('mesi') else ''}]",
                   fill="white", font=f_s)
            cand = [c for c in leggi(cart / f"{p['id']}.json", []) if a.da <= c["idx"] < a.da + COL * RIG]
            for c in cand:
                j = c["idx"] - a.da
                x, y = (j % COL) * TW, y0 + 26 + (j // COL) * (TH + 18)
                try:
                    t = Image.open(cart / f"{p['id']}_{c['idx']}.jpg").convert("RGB")
                except Exception:
                    continue
                t.thumbnail((TW - 4, TH), Image.LANCZOS)
                im.paste(t, (x + 2, y))
                d.rectangle([x + 2, y, x + 26, y + 20], fill=(0, 0, 0))
                d.text((x + 6, y + 1), str(c["idx"]), fill="yellow", font=f_b)
                m = MESI[c["mese"] - 1][:3] if c.get("mese") else "?"
                d.text((x + 4, y + TH + 2), f"{c['luogo'][:3]} {c['lic']} {m}", fill=(60, 60, 60), font=f_s)
        nome = out / f"{a.lezione}_{k // per_foglio + 1:02d}.png"
        im.save(nome)
        print(nome, "<-", ", ".join(p["id"] for p in gruppo))


def cmd_vedi(a):
    from PIL import Image
    cand = leggi(TMP / a.lezione / f"{a.posto}.json", [])
    f = next(c for c in cand if c["idx"] == a.idx)
    im = Image.open(io.BytesIO(prendi(f["u"].replace("/square.", "/medium."), pause=0.3))).convert("RGB")
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    im.save(a.out, "PNG")
    print(a.out, f["credit"], f["mese"], f["luogo"], "https://www.inaturalist.org/observations/%d" % f["oid"])


def cmd_scegli(a):
    sc = leggi_yaml(SCELTE)
    cart = TMP / a.lezione
    for voce in a.scelte:
        posto, _, idxs = voce.partition("=")
        cand = leggi(cart / f"{posto}.json", [])
        if not cand:
            sys.exit(f"nessuna candidata per {posto}: prima `cerca`")
        if idxs in ("", "-"):
            sc.get(a.lezione, {}).pop(posto, None)
            continue
        pids = []
        for i in idxs.split(","):
            c = next((c for c in cand if c["idx"] == int(i)), None)
            if not c:
                sys.exit(f"{posto}: la candidata {i} non c'è")
            pids.append(c["pid"])
        sc.setdefault(a.lezione, {})[posto] = pids
    with open(SCELTE, "w", encoding="utf-8") as fh:
        yaml.safe_dump(sc, fh, allow_unicode=True, sort_keys=True)
    print("scelte salvate:", {k: len(v) for k, v in sc.get(a.lezione, {}).items()})


def leggi_yaml(path):
    return (yaml.safe_load(open(path, encoding="utf-8")) or {}) if path.exists() else {}


def nome_foto(oid, pid):
    return f"l{zlib.crc32(f'{oid}/{pid}'.encode()):08x}.webp"


def osservazione_di(oid):
    return json.loads(prendi(f"{API}/observations/{oid}"))["results"][0]


def cmd_scarica(a):
    from PIL import Image
    DST.mkdir(parents=True, exist_ok=True)
    sc = leggi_yaml(SCELTE)
    out = leggi(OUT, {})
    for lezione in ([a.lezione] if a.lezione else sorted(sc)):
        cart = TMP / lezione
        gallerie = []
        for g in piano()[lezione]["gallerie"]:
            if "da" in g:
                continue
            voci = []
            for p in g["posti"]:
                for pid in sc.get(lezione, {}).get(p["id"], []):
                    prec = next((v for v in out.get(lezione, []) for x in v["voci"] if x["posto"] == p["id"] and x["pid"] == pid), None)
                    f = next((c for c in leggi(cart / f"{p['id']}.json", []) if c["pid"] == pid), None)
                    if prec:  # già scaricata in un giro precedente: si tiene la riga com'è
                        voci.append(next(x for x in prec["voci"] if x["posto"] == p["id"] and x["pid"] == pid))
                        continue
                    if not f:
                        sys.exit(f"{p['id']}: la foto {pid} non è tra le candidate: rifai `cerca` e `scegli`")
                    voci.append({"posto": p["id"], "pid": pid, "oid": f["oid"], "u": f["u"], "img": nome_foto(f["oid"], pid),
                                 "e": p["etichetta"], "g": p.get("gruppo", ""), "m": f["mese"], "l": f["luogo"],
                                 "c": f["credit"], "lic": f["lic"], **({"n": p["nome"]} if p.get("nome") else {})})
            for v in voci:
                dst = DST / v["img"]
                if not dst.exists():
                    im = Image.open(io.BytesIO(prendi(v["u"].replace("/square.", "/medium."), pause=0.3))).convert("RGB")
                    im.thumbnail((LATO, LATO), Image.LANCZOS)
                    im.save(dst, "WEBP", quality=74, method=6)
            if voci:
                gallerie.append({"id": g["id"], "titolo": g["titolo"], "tipo": g["tipo"], "nota": g.get("nota", ""), "voci": voci})
        doppie = [o for o, n in __import__("collections").Counter(v["oid"] for g in gallerie for v in g["voci"]).items() if n > 1]
        if doppie:
            sys.exit(f"{lezione}: la stessa osservazione compare due volte: {doppie}")
        out[lezione] = gallerie
        print(lezione, "->", sum(len(g["voci"]) for g in gallerie), "foto in", len(gallerie), "gallerie")
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    tot = sum(f.stat().st_size for f in DST.iterdir())
    print(f"app/foto_lezioni: {len(list(DST.iterdir()))} file, {tot / 1e6:.1f} MB")


def cmd_stato(a):
    sc = leggi_yaml(SCELTE)
    for lezione in ([a.lezione] if a.lezione else sorted(piano())):
        manca = [p["id"] for _, p in posti_di(lezione) if not sc.get(lezione, {}).get(p["id"])]
        tot = sum(1 for _ in posti_di(lezione))
        print(f"{lezione}: {tot - len(manca)}/{tot} posti con foto; senza: {', '.join(manca) or 'nessuno'}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("cerca")
    c.add_argument("lezione")
    c.add_argument("--posti", default="")
    c.add_argument("--n", type=int, default=8)
    c.add_argument("--rifai", action="store_true")
    c.set_defaults(f=cmd_cerca)
    c = sub.add_parser("fogli")
    c.add_argument("lezione")
    c.add_argument("--posti", default="")
    c.add_argument("--da", type=int, default=0)
    c.add_argument("--out", default=str(TMP / "fogli"))
    c.set_defaults(f=cmd_fogli)
    c = sub.add_parser("vedi")
    c.add_argument("lezione")
    c.add_argument("posto")
    c.add_argument("idx", type=int)
    c.add_argument("--out", default=str(TMP / "vedi.png"))
    c.set_defaults(f=cmd_vedi)
    c = sub.add_parser("scegli")
    c.add_argument("lezione")
    c.add_argument("scelte", nargs="+")
    c.set_defaults(f=cmd_scegli)
    c = sub.add_parser("scarica")
    c.add_argument("lezione", nargs="?")
    c.set_defaults(f=cmd_scarica)
    c = sub.add_parser("stato")
    c.add_argument("lezione", nargs="?")
    c.set_defaults(f=cmd_stato)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
