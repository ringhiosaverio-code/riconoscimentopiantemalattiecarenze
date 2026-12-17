"""Foto in più per i corsi: gli stadi degli insetti, gli organi e le fasi delle colture, le malattie su organi diversi.

Per ogni classe dei corsi con un nome scientifico (scheda iNaturalist del quiz, o NOMI qui sotto) si guarda quali
viste mancano tra le foto del quiz (configs/corsi_viste.json) e si cercano su iNaturalist (API pubblica, senza chiavi;
solo osservazioni "research grade" con foto CC0, CC BY o CC BY-NC, autore citato; prima Calabria, poi Italia, poi
mondo; al massimo una foto per osservazione e due per autore e classe):
- insetti e acari: osservazioni annotate con lo stadio (uovo, larva, ninfa, pupa, adulto) o con la mina o la galla;
  gli stadi cercati dipendono dall'ordine (metamorfosi completa: uovo, larva, pupa, adulto; incompleta: uovo,
  ninfa, adulto);
- colture: osservazioni annotate con fiori o frutti; per foglia, tronco, piantina e tubero non c'è annotazione e
  si scelgono con BioCLIP 2 (scripts/corsi_viste.py) tra 40 foto candidate in piccolo;
- malattie: foto candidate scelte con BioCLIP 2 per organo (foglia, frutto, ramo o tronco).
Le foto scelte da BioCLIP 2 si guardano a vista: quelle sbagliate si elencano in configs/corsi_foto_scartate.yaml e
non si usano (né si riscaricano). Le foto scelte si salvano in app/quiz/ (webp, lato massimo 720) e si elencano in configs/corsi_foto.json con
autore, licenza, osservazione e vista. Le foto candidate scartate restano solo in memoria (/dev/shm).

Uso: HF_HUB_OFFLINE=1 python scripts/corsi_foto.py [--max-nuove 1500]
"""
import argparse
import io
import json
import re
import sys
import zlib
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from corsi_viste import MARGINE, VISTE, testi  # noqa: E402
from import_inat_quiz import API, LICENSES, get, taxon_info  # noqa: E402

OUT = ROOT / "configs" / "corsi_foto.json"
QDIR = ROOT / "app" / "quiz"
TMP = Path("/dev/shm/corsi_foto")
LATO = 720
LUOGHI = (9323, 6973, None)  # Calabria, Italia, mondo
# classi delle colture senza scheda iNaturalist nel quiz
NOMI = {"allium_cepa_tropea": "Allium cepa", "altro:lampone": "Rubus idaeus", "altro:mirtillo": "Vaccinium corymbosum",
        "altro:soia": "Glycine max", "brassica_oleracea_italica": "Brassica oleracea", "citrus_sinensis": "Citrus sinensis",
        "ficus_carica": "Ficus carica", "fragaria_ananassa": "Fragaria ananassa", "musa_spp": "Musa",
        "prunus_domestica": "Prunus domestica", "punica_granatum": "Punica granatum",
        "solanum_tuberosum": "Solanum tuberosum", "zea_mays": "Zea mays"}
COMPLETA = {"Lepidoptera", "Coleoptera", "Diptera", "Hymenoptera", "Neuroptera", "Trichoptera"}
# annotazioni: (termine, valore) di iNaturalist per vista
STADI = {"uova": (1, 7), "larva": (1, 6), "ninfa": (1, 5), "pupa": (1, 4), "adulto": (1, 2)}
PROVE = {"danno": [(22, 32), (22, 29)]}  # mina, galla
FENO = {"fiore": (12, 13), "frutto": (12, 14)}
# viste da avere per ogni testa (le altre restano se ci sono già)
VOLUTE = {"plant": ["foglia", "fiore", "frutto", "tronco", "piantina", "pianta intera"],
          "disease": ["foglia", "frutto", "ramo o tronco"]}
TUBERI = {"solanum_tuberosum", "allium_cepa_tropea", "inat:foeniculum_vulgare"}
ERBACEE = re.compile(r"solanum|capsicum|cucurbita|citrullus|brassica|allium|vicia|foeniculum|cynara|fragaria|zea|soia|"
                     r"glycine")


def nome_foto(oid, pid):
    return f"c{zlib.crc32(f'{oid}/{pid}'.encode()):08x}.webp"


def osservazioni(taxon_id, extra, n=30):
    """Osservazioni research grade con foto aperta, prima della Calabria poi d'Italia poi del mondo."""
    out, visti = [], set()
    for luogo in LUOGHI:
        par = {"taxon_id": taxon_id, "quality_grade": "research", "photo_license": ",".join(LICENSES),
               "per_page": min(n, 50), "order_by": "votes", "photos": "true", **extra}
        if luogo:
            par["place_id"] = luogo
        try:
            res = json.loads(get(f"{API}/observations", par))["results"]
        except Exception as e:
            print("   rete:", e, flush=True)
            res = []
        for o in res:
            if o["id"] not in visti:
                visti.add(o["id"])
                out.append(o)
        if len(out) >= n:
            break
    return out[:n]


def foto_di(o):
    ph = next((p for p in o.get("photos", []) if p.get("license_code") in LICENSES and p.get("url")), None)
    if not ph:
        return None
    lic = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-nc": "CC BY-NC"}[ph["license_code"]]
    att = ph.get("attribution") or ""
    return {"pid": ph["id"], "url": ph["url"], "user": (o.get("user") or {}).get("login", ""),
            "obs": f"https://www.inaturalist.org/observations/{o['id']}", "oid": o["id"],
            "credit": f"{att}, iNaturalist" if att else f"{lic}, iNaturalist",
            "sud": int(any(p in (o.get("place_ids") or []) for p in (9323, 6973)))}


def salva(f, misura="medium"):
    from PIL import Image
    nome = nome_foto(f["oid"], f["pid"])
    dst = QDIR / nome
    if not dst.exists():
        im = Image.open(io.BytesIO(get(f["url"].replace("/square.", f"/{misura}."), pause=0.3))).convert("RGB")
        im.thumbnail((LATO, LATO), Image.LANCZOS)
        im.save(dst, "WEBP", quality=82, method=6)
    return nome


class Scegli:
    """BioCLIP 2 sulle foto candidate in piccolo: per ogni vista la foto più tipica, se stacca le altre viste."""

    def __init__(self):
        import open_clip
        import torch
        self.torch = torch
        self.model, _, self.pre = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2")
        self.model.eval()
        torch.set_num_threads(4)
        self.T = testi()
        # punteggi centrati come in corsi_viste.py: media di ogni vista sulle foto del quiz della stessa testa
        F = np.load(ROOT / "data" / "processed" / "corsi_bioclip2.npz", allow_pickle=True)["d"].item()
        Q = json.load(open(ROOT / "app" / "data" / "quiz.json", encoding="utf-8"))
        self.centro = {}
        for head, (_, M) in self.T.items():
            imgs = sorted({q["img"] for q in Q if q["head"] == head and q["img"] in F})
            self.centro[head] = (np.stack([F[i].astype(np.float32) for i in imgs]) @ M.T).mean(0)

    def viste(self, head, cand):
        from PIL import Image
        import torch.nn.functional as F
        imgs, ok = [], []
        for f in cand:
            try:
                imgs.append(self.pre(Image.open(io.BytesIO(get(f["url"].replace("/square.", "/small."), pause=0.25)))
                                     .convert("RGB")))
                ok.append(f)
            except Exception:
                continue
        if not imgs:
            return []
        with self.torch.no_grad():
            X = F.normalize(self.model.encode_image(self.torch.stack(imgs)).float(), dim=1).numpy()
        nomi, M = self.T[head]
        S = X @ M.T - self.centro[head]
        out = []
        for f, s in zip(ok, S):
            o = np.argsort(-s)
            if s[o[0]] - s[o[1]] >= MARGINE:
                out.append((nomi[o[0]], float(s[o[0]] - s[o[1]]), f))
        return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-nuove", type=int, default=1500)
    ap.add_argument("--teste", default="pest,plant,disease")
    args = ap.parse_args()
    TMP.mkdir(parents=True, exist_ok=True)
    Q = json.load(open(ROOT / "app" / "data" / "quiz.json", encoding="utf-8"))
    viste = json.load(open(ROOT / "configs" / "corsi_viste.json", encoding="utf-8"))
    nuove = json.load(open(OUT, encoding="utf-8")) if OUT.exists() else []
    fatte = {(f["head"], f["label"]) for f in nuove if f.get("finita")}
    sc_path = ROOT / "configs" / "corsi_foto_scartate.yaml"
    scartate = set((yaml.safe_load(open(sc_path, encoding="utf-8")) or {}).get("osservazioni", [])) if sc_path.exists() else set()
    per = defaultdict(list)
    for q in Q:
        per[(q["head"], q["label"])].append(q)
    sc = None
    aggiunte = 0
    for head in args.teste.split(","):
        for (h, label), items in sorted(per.items()):
            if h != head or (h, label) in fatte or aggiunte >= args.max_nuove:
                continue
            somm = next((q["sum"] for q in items if q.get("sum")), {}) or {}
            nome = somm.get("name") or NOMI.get(label)
            if not nome:
                continue
            ci_sono = Counter(viste[q["img"]][h][0] for q in items if h in viste.get(q["img"], {}))
            ci_sono.update(f["vista"] for f in nuove if f["label"] == label and f["head"] == h)
            if head == "pest":
                volute = (["uova", "larva", "pupa", "adulto"] if somm.get("ordine") in COMPLETA
                          else ["uova", "ninfa", "adulto"]) + ["danno"]
            else:
                volute = list(VOLUTE[head])
                if head == "plant" and label in TUBERI:
                    volute.append("radice o tubero")
                if head == "plant" and ERBACEE.search(label + " " + nome.lower()):
                    volute.remove("tronco")
            manca = [v for v in volute if ci_sono[v] < 2]
            if not manca:
                continue
            try:
                info = taxon_info(nome)
            except Exception as e:
                print("rete", nome, e, flush=True)
                continue
            if not info:
                print("non trovato:", nome, flush=True)
                continue
            presi, autori, oss = [], Counter(), {q.get("obs") for q in items} | scartate
            def prendi(f, vista):  # noqa: E306
                if not f or f["obs"] in oss or autori[f["user"]] >= 2:
                    return False
                oss.add(f["obs"])
                autori[f["user"]] += 1
                presi.append((vista, f))
                return True
            # 1) annotazioni di iNaturalist
            for v in manca:
                for t, val in ([STADI[v]] if v in STADI else PROVE.get(v, []) if head == "pest"
                               else [FENO[v]] if head == "plant" and v in FENO else []):
                    serve = 2 - ci_sono[v] - sum(1 for x, _ in presi if x == v)
                    if serve <= 0:
                        break
                    for o in osservazioni(info["id"], {"term_id": t, "term_value_id": val}, n=6):
                        if serve > 0 and prendi(foto_di(o), v):
                            serve -= 1
            # 2) BioCLIP 2 sulle candidate senza annotazione (colture e malattie)
            resto = [v for v in manca if v not in STADI and v not in PROVE and not (head == "plant" and v in FENO)]
            if head != "pest" and resto:
                sc = sc or Scegli()
                cand = [f for f in map(foto_di, osservazioni(info["id"], {}, n=40)) if f and f["obs"] not in oss]
                per_v = defaultdict(list)
                for v, m, f in sc.viste(head, cand):
                    per_v[v].append((m, f))
                for v in resto:
                    serve = 2 - ci_sono[v]
                    for m, f in sorted(per_v.get(v, []), key=lambda x: -x[0]):
                        if serve > 0 and prendi({**f, "bioclip2": True}, v):
                            serve -= 1
            nomi = []
            for v, f in presi:
                try:
                    img = salva(f)
                except Exception as e:
                    print("  foto non scaricata", f["pid"], e, flush=True)
                    continue
                nuove.append({"img": img, "head": h, "label": label, "name": items[0]["name"], "plant": items[0]["plant"],
                              "vista": v, "credit": f["credit"], "obs": f["obs"], "sud": f["sud"],
                              **({"bioclip2": True} if f.get("bioclip2") else {})})
                nomi.append(v)
                aggiunte += 1
            nuove.append({"head": h, "label": label, "finita": True})
            print(f"{h:8s} {label:40s} mancavano {manca} -> {Counter(nomi)}", flush=True)
            json.dump(nuove, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("foto aggiunte:", sum(1 for f in nuove if f.get("img")))


if __name__ == "__main__":
    main()
