"""Foto di fumaggine (Capnodium e altri funghi della melata) da Bugwood, Wikimedia Commons e iNaturalist.

Nel train la fumaggine era quasi solo su foglie di mango (MangoLeafBD) e su limoni ritagliati (AgML): le foto di
agrumi e di altre colture in campo, con foglie e frutti anneriti, non venivano riconosciute. Qui si raccolgono foto
di campo da fonti aperte; vanno poi controllate a vista (data/external/fumaggine/verifica.json, "ok": true/false).

Uso: python scripts/import_fumaggine.py
"""
import json
import re
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import import_bugwood as bw  # noqa: E402
import import_commons as cm  # noqa: E402

OUT = ROOT / "data" / "external" / "fumaggine"
IMG = ROOT / "data" / "external" / "images" / "fumaggine"
BUGWOOD = ["Capnodium citri", "Capnodium citricola", "Capnodium", "Fumago vagans", "Fumago", "Leptoxyphium fumago"]
COMMONS = ["Category:Sooty mold", "Category:Sooty moulds", "Category:Capnodium", "Category:Capnodium citri",
           "Category:Capnodiaceae", "Category:Fumago"]
INAT = [{"taxon_id": 144015, "without_taxon_id": 144016},  # Capnodiaceae senza Scorias (fumaggine del faggio)
        {"q": "fumagina"}, {"q": "fumaggine"}, {"q": "fumagine"}, {"q": "sooty mould"}, {"q": "sooty mold", "taxon_id": 47124}, {"q": "sooty mold", "taxon_id": 54297}]
LIC = ("cc0", "cc-by", "cc-by-nc", "cc-by-sa", "cc-by-nc-sa")


def bugwood(out):
    for sci in BUGWOOD:
        try:
            ids = bw.subjects(sci)
            imgs = bw.images(ids) if ids else []
        except Exception as ex:  # noqa: BLE001
            print("bugwood errore", sci, ex, flush=True)
            continue
        keep = [i for i in imgs if not bw.SCARTA.search((i.get("descriptorname") or "") + " " + (i.get("imageview") or ""))]
        print(f"bugwood {sci}: {len(imgs)} foto, {len(keep)} di campo", flush=True)
        for i in keep:
            f = IMG / "bugwood" / f"{i['imagenumber']}.jpg"
            if not f.exists():
                try:
                    f.parent.mkdir(parents=True, exist_ok=True)
                    f.write_bytes(bw.get(f"https://bugwoodcloud.org/images/768x512/{i['imagenumber']}.jpg"))
                except Exception:  # noqa: BLE001
                    continue
            out[str(f.relative_to(ROOT / "data"))] = {"fonte": "bugwood", "autore": (i.get("citation") or "").strip(),
                                                      "ospite": i.get("hostscientificname") or i.get("hostname") or "", "ok": None}


def commons(out):
    titles = sorted({t for c in COMMONS for t in cm.members(c) if t.lower().endswith((".jpg", ".jpeg", ".png"))})
    print("commons:", len(titles), "file", flush=True)
    for i in range(0, len(titles), 40):
        d = cm.api(action="query", prop="imageinfo", titles="|".join(titles[i:i + 40]), iiprop="url|extmetadata", iiurlwidth=640)
        for p in d.get("query", {}).get("pages", {}).values():
            ii = (p.get("imageinfo") or [{}])[0]
            md = ii.get("extmetadata", {})
            lic = (md.get("LicenseShortName") or {}).get("value", "")
            if not cm.LIC_OK.match(lic) or not ii.get("thumburl"):
                continue
            f = IMG / "commons" / (re.sub(r"[^A-Za-z0-9._-]+", "_", p["title"][5:])[:120])
            if not f.exists():
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(cm.fetch(ii["thumburl"]))
            out[str(f.relative_to(ROOT / "data"))] = {"fonte": "commons", "licenza": lic, "pagina": ii.get("descriptionurl"),
                                                      "autore": re.sub(r"<[^>]+>", "", (md.get("Artist") or {}).get("value", "")).strip()[:120], "ok": None}


def inat(out):
    import import_inat_quiz as iq
    for q in INAT:
        page = 1
        while page <= 10:
            d = json.loads(iq.get("https://api.inaturalist.org/v1/observations", {**q, "photos": "true", "per_page": 100, "page": page}))
            for o in d["results"]:
                for ph in (o.get("photos") or [])[:3]:
                    if ph.get("license_code") not in LIC:
                        continue
                    f = IMG / "inat" / f"{ph['id']}.jpg"
                    if not f.exists():
                        try:
                            f.parent.mkdir(parents=True, exist_ok=True)
                            f.write_bytes(iq.get(ph["url"].replace("/square.", "/medium."), pause=0.3))
                        except Exception:  # noqa: BLE001
                            continue
                    out[str(f.relative_to(ROOT / "data"))] = {"fonte": "inat", "osservazione": o["id"], "licenza": ph["license_code"],
                        "autore": ph.get("attribution", ""), "taxon": (o.get("taxon") or {}).get("name"), "luogo": o.get("place_guess"), "ok": None}
            print("inat", q, "pagina", page, "di", -(-d["total_results"] // 100), flush=True)
            if page * 100 >= d["total_results"]:
                break
            page += 1


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / "verifica.json"
    out = json.load(open(p)) if p.exists() else {}
    for f in (bugwood, commons, inat):
        try:
            f(out)
        except Exception as ex:  # noqa: BLE001
            print("errore", f.__name__, ex, flush=True)
        json.dump(out, open(p, "w"), ensure_ascii=False, indent=0)
    print("FATTO", len(out), "foto")


if __name__ == "__main__":
    main()
