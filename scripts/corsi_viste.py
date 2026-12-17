"""Che cosa mostra ogni foto dei corsi: organo della pianta (foglia, fiore, frutto, tronco, piantina, tubero...) o
stadio dell'insetto (uovo, larva, ninfa, pupa, adulto, colonia, danno), per le gallerie della scheda "Corsi".

Due fonti, nell'ordine:
1. le annotazioni di iNaturalist dell'osservazione (configs/annotazioni_inat.json, scripts/corsi_annotazioni.py):
   stadio dell'insetto, mina, galla, ovature, fiori e frutti; sono date da persone e valgono di più;
2. BioCLIP 2 senza addestramento: la foto si confronta con frasi come "a photo of insect eggs" o "a photo of tree
   bark"; si tiene la vista più simile solo se stacca la seconda di un margine (MARGINE), altrimenti la foto resta
   senza vista e nelle gallerie non va sotto nessuna etichetta.

Scrive configs/corsi_viste.json: {nome foto: {testa: [vista, fonte, punteggio]}} (la stessa foto può servire
per la coltura e per la malattia). Le caratteristiche BioCLIP 2 si salvano in
data/processed/corsi_bioclip2.npz (si ricalcolano solo le foto nuove).

Uso: HF_HUB_OFFLINE=1 python scripts/corsi_viste.py [cartella foto ...]   (di default app/quiz)
"""
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "configs" / "corsi_viste.json"
CACHE = ROOT / "data" / "processed" / "corsi_bioclip2.npz"
MARGINE = 0.02  # differenza minima di somiglianza (coseno) tra la prima e la seconda vista

# viste per testa: nome italiano -> frasi (si fa la media dei testi)
VISTE = {
    "plant": {
        "foglia": ["a close-up photo of plant leaves", "a photo of a leaf", "a photo of green foliage of a plant"],
        "fiore": ["a photo of flowers on a plant", "a close-up photo of a flower", "a photo of blossoms on a branch"],
        "frutto": ["a photo of fruits on a plant", "a photo of ripe fruit", "a photo of unripe green fruits hanging on a branch",
                   "a photo of vegetables growing on a plant"],
        "tronco": ["a photo of a tree trunk and bark", "a close-up photo of bark", "a photo of woody branches without leaves"],
        "piantina": ["a photo of a young seedling", "a photo of small sprouts emerging from the soil",
                     "a photo of a young plant in a nursery pot"],
        "pianta intera": ["a photo of a whole plant in a field", "a photo of an orchard with trees",
                          "a photo of a crop field", "a photo of a whole tree"],
        "radice o tubero": ["a photo of potato tubers", "a photo of roots or bulbs dug out of the soil",
                            "a photo of onion bulbs"],
    },
    "disease": {
        "foglia": ["a photo of a diseased leaf with spots", "a close-up photo of leaf symptoms of a plant disease",
                   "a photo of leaves with mould or lesions"],
        "frutto": ["a photo of a diseased fruit", "a photo of rotting fruit with mould", "a photo of spots on a fruit"],
        "ramo o tronco": ["a photo of a canker on a tree trunk", "a photo of a diseased branch or stem",
                          "a photo of gum oozing from bark", "a photo of a cut branch showing brown wood"],
        "fiore": ["a photo of diseased flowers", "a photo of blighted blossoms"],
        "pianta intera": ["a photo of a wilting plant in a field", "a photo of diseased plants in a crop field",
                          "a photo of a declining tree"],
        "radice o colletto": ["a photo of rotten roots", "a photo of a rotten plant collar at soil level"],
    },
    "pest": {
        "uova": ["a photo of insect eggs on a leaf", "a close-up photo of a cluster of eggs"],
        "larva": ["a photo of a caterpillar", "a photo of an insect larva", "a photo of a grub", "a photo of a maggot"],
        "ninfa": ["a photo of an insect nymph", "a photo of a wingless immature bug"],
        "pupa": ["a photo of a pupa", "a photo of a chrysalis", "a photo of a cocoon"],
        "adulto": ["a photo of an adult insect", "a photo of a beetle", "a photo of a moth", "a photo of a fly",
                   "a photo of a winged insect", "a photo of a mite"],
        "colonia": ["a photo of a colony of many small insects on a stem", "a photo of scale insects covering a branch",
                    "a photo of aphids crowded on a shoot", "a photo of white woolly insects on a leaf"],
        "danno": ["a photo of leaf mines made by insect larvae", "a photo of a gall on a plant",
                  "a photo of leaves eaten by insects with holes", "a photo of a fruit damaged by insect larvae",
                  "a photo of webbing on leaves"],
    },
}
VISTE["deficiency"] = {k: VISTE["disease"][k] for k in ("foglia", "frutto", "pianta intera")}

# annotazioni di iNaturalist -> vista (testa insetti); fiori e frutti per le colture
DA_INAT = {"stadio": {"uovo": "uova", "larva": "larva", "ninfa": "ninfa", "pupa": "pupa", "adulto": "adulto",
                      "giovane": "ninfa"},
           "prova": {"mina": "danno", "galla": "danno", "uova": "uova", "costruzione": "danno"},
           "fenologia": {"fiori": "fiore", "boccioli": "fiore", "frutti": "frutto"}}


def caratteristiche(paths):
    import open_clip
    import torch
    import torch.nn.functional as F
    from PIL import Image
    import zlib
    old = dict(np.load(CACHE, allow_pickle=True)["d"].item()) if CACHE.exists() else {}
    nomi = {p.name for p in paths}
    # le foto del quiz vengono dalle foto di addestramento (nome = crc32 del percorso sotto data/, come in
    # build_web.quiz_name): se ne riusano le caratteristiche BioCLIP 2 già calcolate
    for f in sorted((ROOT / "data" / "processed").glob("features_bioclip2_*.npz")):
        try:
            d = np.load(f, allow_pickle=True)["d"].item()
        except Exception:
            continue
        for rel, v in d.items():
            n = f"q{zlib.crc32(str(rel).encode()):08x}.webp"
            if n in nomi and n not in old:
                v = np.asarray(v, dtype=np.float32)
                old[n] = (v / (np.linalg.norm(v) + 1e-8)).astype(np.float16)
        del d
    nuove = [p for p in paths if p.name not in old]
    print("caratteristiche già pronte:", len(paths) - len(nuove), "da calcolare:", len(nuove), flush=True)
    if nuove:
        model, _, pre = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2")
        model.eval()
        torch.set_num_threads(4)
        with torch.no_grad():
            for k in range(0, len(nuove), 32):
                b = nuove[k:k + 32]
                x = torch.stack([pre(Image.open(p).convert("RGB")) for p in b])
                f = F.normalize(model.encode_image(x).float(), dim=1).numpy().astype(np.float16)
                old.update({p.name: v for p, v in zip(b, f)})
                if k % 640 == 0:
                    print(f"  {k + len(b)}/{len(nuove)}", flush=True)
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        np.savez(CACHE, d=np.array(old, dtype=object))
    return old


def testi():
    import open_clip
    import torch
    import torch.nn.functional as F
    model, _, _ = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2")
    tok = open_clip.get_tokenizer("hf-hub:imageomics/bioclip-2")
    out = {}
    with torch.no_grad():
        for head, viste in VISTE.items():
            T = []
            for frasi in viste.values():
                t = F.normalize(model.encode_text(tok(frasi)).float(), dim=1).mean(0)
                T.append(F.normalize(t, dim=0).numpy())
            out[head] = (list(viste), np.stack(T))
    return out


def obs_id(url):
    import re
    m = re.search(r"observations/(\d+)", url or "")
    return m.group(1) if m else None


# viste che BioCLIP 2 riconosce bene senza addestramento (controllate a vista su campioni di 12 foto per vista);
# le altre (uova, pupa, larva, piantina, tronco, tubero...) sono troppo spesso sbagliate e vengono solo dalle
# annotazioni di iNaturalist o dalle foto cercate apposta e guardate a vista (scripts/corsi_foto.py)
AMMESSE = {"plant": {"fiore", "foglia", "frutto"}, "disease": {"foglia", "frutto"}, "pest": {"colonia"},
           "deficiency": {"foglia"}}
ORGANO = {"leaf": "foglia", "fruit": "frutto"}  # organo indicato dalla fonte della foto (quiz.json)


def main():
    dirs = [Path(a) for a in sys.argv[1:]] or [ROOT / "app" / "quiz"]
    voci = json.load(open(ROOT / "app" / "data" / "quiz.json", encoding="utf-8"))
    extra = ROOT / "configs" / "corsi_foto.json"
    if extra.exists():
        voci += [f for f in json.load(open(extra, encoding="utf-8")) if f.get("img")]
    ann = json.load(open(ROOT / "configs" / "annotazioni_inat.json", encoding="utf-8"))
    paths = sorted({p for d in dirs for p in d.glob("*.webp")})
    feats = caratteristiche(paths)
    T = testi()
    # punteggi centrati: a ogni vista si toglie la sua media sulle foto della stessa testa, perché alcune frasi
    # sono più "vicine" a tutte le foto (es. tuberi, frutti) e vincerebbero sempre
    centro = {}
    for head, (nomi, M) in T.items():
        imgs = sorted({q["img"] for q in voci if q["head"] == head and q["img"] in feats})
        if imgs:
            centro[head] = (np.stack([feats[i].astype(np.float32) for i in imgs]) @ M.T).mean(0)
    out = {}
    for q in voci:
        img, head = q["img"], q["head"]
        a = ann.get(obs_id(q.get("obs")) or "", {})
        vista, fonte, p = None, None, 1.0
        if q.get("vista"):  # foto cercata apposta per quella vista (configs/corsi_foto.json)
            vista, fonte = q["vista"], "ricerca"
        for campo in (("stadio", "prova") if head == "pest" else ("fenologia",) if head == "plant" else ()):
            if not vista and DA_INAT[campo].get(a.get(campo)):
                vista, fonte = DA_INAT[campo][a[campo]], "inat"
        if not vista and ORGANO.get(q.get("organ")):
            vista, fonte = ORGANO[q["organ"]], "fonte"
        if not vista and img in feats and head in centro:
            nomi, M = T[head]
            s = M @ feats[img].astype(np.float32) - centro[head]
            o = np.argsort(-s)
            if nomi[o[0]] in AMMESSE[head] and s[o[0]] - s[o[1]] >= MARGINE:
                vista, fonte, p = nomi[o[0]], "bioclip2", round(float(s[o[0]] - s[o[1]]), 3)
        if vista:
            out.setdefault(img, {})[head] = [vista, fonte, p]
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    from collections import Counter
    for head in VISTE:
        imgs = {q["img"] for q in voci if q["head"] == head}
        print(head, len(imgs), Counter((out[i][head][0], out[i][head][1]) for i in imgs if head in out.get(i, {})).most_common())


if __name__ == "__main__":
    main()
