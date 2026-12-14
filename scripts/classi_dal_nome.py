"""Idea 2: insetti e acari del Disciplinare senza foto di addestramento, riconosciuti dal nome con BioCLIP 2.

Alcune specie importanti hanno pochissime foto su iNaturalist (minuscole: psilla del pero, ragnetto rosso dei
fruttiferi, cicaline, tripidi, eriofidi), quindi non sono classi del lettore degli insetti. BioCLIP 2 è addestrato su
immagini e nomi dell'albero della vita: confronta la foto con il testo "a photo of <nome scientifico>." anche senza
foto di quella specie. Qui:
1. `scarica`: per ogni specie le foto con qualunque licenza (al massimo 40), solo per misurare, mai in git né nel quiz
   (data/external/images/dal_nome/, cartella esclusa da git);
2. `misura`: caratteristiche BioCLIP 2 delle foto; classificazione dal nome tra tutte le classi degli insetti (quelle
   del lettore e le nuove); falsi allarmi sulle foto di campo di validazione e di prova degli insetti già noti;
   soglia scelta perché i falsi allarmi restino sotto l'1%;
3. scrive app/data/dal_nome.json: testi delle classi (int8, base64), classi nuove, soglia e misure.

Uso: python scripts/classi_dal_nome.py scarica
     PLANTNET_FEATS=features_plantnet_sintomi_224 PYTHONPATH=src python scripts/classi_dal_nome.py misura
"""
import base64
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
OUT = ROOT / "data/external/dal_nome"
IMG = ROOT / "data/external/images/dal_nome"
# specie del Disciplinare della Calabria (configs/classi_mancanti.json, configs/quiz_calabria.yaml) senza classe
NUOVE = [
    ("Cacopsylla pyri", "Psilla del pero (Cacopsylla pyri)", ["pyrus_communis"]),
    ("Panonychus ulmi", "Ragnetto rosso dei fruttiferi (Panonychus ulmi)", ["malus_domestica", "pyrus_communis", "prunus_persica", "vitis_vinifera"]),
    ("Jacobiasca lybica", "Cicalina africana della vite (Jacobiasca lybica)", ["vitis_vinifera"]),
    ("Asymmetrasca decedens", "Cicalina verde degli agrumi e del pesco (Asymmetrasca decedens)", ["citrus_sinensis", "citrus_limon", "prunus_persica"]),
    ("Liothrips oleae", "Tripide dell'olivo (Liothrips oleae)", ["olea_europaea"]),
    ("Drepanothrips reuteri", "Tripide della vite (Drepanothrips reuteri)", ["vitis_vinifera"]),
    ("Calepitrimerus vitis", "Acariosi della vite (Calepitrimerus vitis)", ["vitis_vinifera"]),
    ("Parlatoria pergandii", "Cocciniglia grigia degli agrumi (Parlatoria pergandii)", ["citrus_sinensis", "citrus_limon", "citrus_reticulata"]),
    ("Targionia vitis", "Cocciniglia della vite (Targionia vitis)", ["vitis_vinifera"]),
    ("Gortyna xanthenes", "Nottua del carciofo (Gortyna xanthenes)", ["cynara_cardunculus"]),
    ("Depressaria erinaceella", "Depressaria del carciofo (Depressaria erinaceella)", ["cynara_cardunculus"]),
    ("Oulema melanopus", "Lema dei cereali (Oulema melanopus)", ["triticum_durum", "hordeum_vulgare"]),
    ("Hydrellia griseola", "Mosca minatrice dei cereali (Hydrellia griseola)", ["oryza_sativa", "hordeum_vulgare"]),
]


def chiave(t):
    return "nome:" + t.lower().replace(" ", "_")


def scarica(n=40):
    from import_inat_quiz import API, get, taxon_info
    OUT.mkdir(parents=True, exist_ok=True)
    man = {}
    for taxon, nome, _ in NUOVE:
        info = taxon_info(taxon)
        if not info:
            print("non trovato", taxon, flush=True)
            continue
        res = json.loads(get(f"{API}/observations", {"taxon_id": info["id"], "photos": "true", "per_page": 100,
                                                     "order_by": "votes"}))["results"]
        foto = []
        for o in res:
            if (o.get("taxon") or {}).get("name", "").split(" ")[:2] != taxon.split(" ")[:2]:
                continue  # solo osservazioni identificate fino alla specie giusta
            for ph in o.get("photos", [])[:1]:
                url = ph["url"].replace("/square.", "/medium.")
                f = IMG / chiave(taxon).split(":")[1] / f"{ph['id']}.jpg"
                if not f.exists():
                    try:
                        f.parent.mkdir(parents=True, exist_ok=True)
                        f.write_bytes(get(url, pause=0.3))
                    except Exception:  # noqa: BLE001
                        continue
                foto.append({"path": str(f.relative_to(ROOT / "data")), "osservazione": o["id"],
                             "qualita": o.get("quality_grade"), "licenza": ph.get("license_code")})
            if len(foto) >= n:
                break
        man[taxon] = {"taxon_id": info["id"], "foto": foto}
        print(f"{taxon:26s} {len(foto):3d} foto", flush=True)
    json.dump(man, open(OUT / "foto.json", "w"), indent=0)


def testo(nome_sci):
    return f"a photo of {nome_sci}."


def misura():
    import numpy as np
    import open_clip
    import torch
    import torch.nn.functional as F
    from PIL import Image
    import esperto_testo as et
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    cl = R["pest"]["classes"]
    man = json.load(open(OUT / "foto.json"))
    model, _, pre = open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip-2")
    tok = open_clip.get_tokenizer("hf-hub:imageomics/bioclip-2")
    model.eval()
    torch.set_num_threads(4)
    nuove = [t for t, _, _ in NUOVE if t in man]
    testi = et.testi("pest", cl) + [testo(t) for t in nuove]
    with torch.no_grad():
        T = F.normalize(model.encode_text(tok(testi)).float(), dim=1)
    n_old = len(cl)
    scala = float(model.logit_scale.exp())
    # foto delle specie nuove
    pos, ypos = [], []
    for k, t in enumerate(nuove):
        for p in man[t]["foto"]:
            try:
                x = pre(Image.open(ROOT / "data" / p["path"]).convert("RGB")).unsqueeze(0)
            except Exception:  # noqa: BLE001
                continue
            with torch.no_grad():
                pos.append(F.normalize(model.encode_image(x).float(), dim=1)[0])
            ypos.append(n_old + k)
    pos = torch.stack(pos) if pos else torch.zeros(0, T.shape[1])
    ypos = torch.tensor(ypos)
    # foto di campo degli insetti già noti (validazione e prova): falsi allarmi
    d = np.load(ROOT / "data/processed/features_bioclip2_224.npz", allow_pickle=True)["d"].item()
    rows = list(csv.DictReader(open(ROOT / "data/processed/manifest_v2_AV.csv", encoding="utf-8")))
    campo = {"inat_calabria", "inat_sud", "inat_med", "danni", "verificate", "afidi_agrumi", "agrumi_campo", "vite_inat"}
    neg = {s: [r["path"] for r in rows if r["split"] == s and r["pest"] and r["source"] in campo and r["path"] in d]
           for s in ("val", "test")}
    N = {s: F.normalize(torch.from_numpy(np.stack([d[p] for p in v]).astype(np.float32)), dim=1) for s, v in neg.items()}
    pz = F.softmax(scala * pos @ T.T, 1)
    ix = {c["label"]: i for i, c in enumerate(cl)}
    lab_di = {r["path"]: r["pest"] for r in rows}
    pn = {s: F.softmax(scala * v @ T.T, 1) for s, v in N.items()}
    res = {"n_foto_nuove": int(len(ypos)), "classi_nuove": nuove, "per_specie": {}}
    top = pz.argmax(1)
    res["giuste_top1"] = round(100 * float((top == ypos).float().mean()), 1) if len(ypos) else None
    res["giuste_top3"] = round(100 * float((pz.topk(3, 1).indices == ypos[:, None]).any(1).float().mean()), 1) if len(ypos) else None
    for k, t in enumerate(nuove):
        m = ypos == n_old + k
        if m.any():
            res["per_specie"][t] = {"n": int(m.sum()), "top1": round(100 * float((top[m] == ypos[m]).float().mean()), 1),
                                   "top3": round(100 * float((pz[m].topk(3, 1).indices == ypos[m][:, None]).any(1).float().mean()), 1)}
    # soglia: probabilità della classe nuova più probabile; falsi allarmi sulla validazione <= 1%
    def nuova_max(p):
        v, i = p[:, n_old:].max(1)
        return v, i + n_old
    vneg, _ = nuova_max(pn["val"])
    tau = float(torch.quantile(vneg, 0.99))
    tau = max(tau, 0.3)
    vpos, ipos = nuova_max(pz)
    res["soglia"] = round(tau, 3)
    res["segnalate_giuste"] = round(100 * float(((vpos >= tau) & (ipos == ypos)).float().mean()), 1) if len(ypos) else None
    res["segnalate_sbagliate"] = round(100 * float(((vpos >= tau) & (ipos != ypos)).float().mean()), 1) if len(ypos) else None
    for s in ("val", "test"):
        v, _ = nuova_max(pn[s])
        res[f"falsi_allarmi_{s}"] = round(100 * float((v >= tau).float().mean()), 2)
        res[f"n_{s}"] = len(neg[s])
        y = torch.tensor([ix.get(lab_di[p], -1) for p in neg[s]])
        res[f"zero_shot_note_{s}"] = round(100 * float((pn[s][:, :n_old].argmax(1) == y).float().mean()), 1)
    print(json.dumps(res, indent=1, ensure_ascii=False), flush=True)
    json.dump(res, open(OUT / "misure.json", "w"), indent=1, ensure_ascii=False)
    q = (T * 127).round().clamp(-127, 127).to(torch.int8).numpy()
    app = {"modello": "imageomics/bioclip-2", "scala": round(scala, 3), "soglia": res["soglia"],
           "classi_lettore": n_old,
           # si segnalano solo le specie verificate: giuste almeno una volta su due sulle foto disponibili (le altre
           # restano nel confronto, perché la foto non venga attribuita a una specie vicina per mancanza di alternative)
           "nuove": [{"label": chiave(t), "name": nome, "taxon": t, "ospiti": osp,
                      "verificata": bool(res["per_specie"].get(t, {}).get("n", 0) >= 2 and res["per_specie"][t]["top1"] >= 50),
                      "misura": res["per_specie"].get(t)} for t, nome, osp in NUOVE if t in man],
           "testi_int8": base64.b64encode(q.tobytes()).decode(), "dim": int(T.shape[1]),
           "misure": {k: res[k] for k in ("giuste_top1", "giuste_top3", "segnalate_giuste", "falsi_allarmi_test", "n_foto_nuove")}}
    json.dump(app, open(ROOT / "app/data/dal_nome.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("scritto app/data/dal_nome.json", flush=True)


if __name__ == "__main__":
    scarica() if sys.argv[1] == "scarica" else misura()
