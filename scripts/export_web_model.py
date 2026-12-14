"""Esporta i lettori ottici in ONNX per l'app nel browser (senza server).

- parte dal checkpoint dei lettori (DINOv2 + EfficientNet-B0);
- esclude il lettore degli insetti (IP102: solo uso accademico) salvo --with-pest;
- uscite: probabilità calibrate per lettore (softmax dei logit divisi per la temperatura);
- con --ensemble-dir usa, per i lettori che lo hanno, l'insieme di 5 lettori calibrato
  (models/ensemble_<lettore>.pt, da scripts/improve_readers.py) al posto del lettore singolo;
- quantizzazione dinamica a 8 bit per canale dei pesi delle MatMul (onnxruntime), lettori esclusi.
"""
import argparse
from pathlib import Path

import torch
import numpy as np
import torch.nn as nn
import torch.nn.functional as F
import yaml

ROOT = Path(__file__).resolve().parents[1]

from plantcare.readers import load_readers

ap = argparse.ArgumentParser()
ap.add_argument("--checkpoint", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--with-pest", action="store_true")
ap.add_argument("--ensemble-dir", default=None, help="cartella con ensemble_<lettore>.pt")
ap.add_argument("--disease-ft", default=None,
                help="models/disease_ft.pt (scripts/finetune_disease.py): ramo con gli ultimi blocchi riaddestrati")
ap.add_argument("--ft-tutto", action="store_true",
                help="usa la fusione anche quando l'insieme dice 'healthy' (di default vale l'insieme: il ramo "
                     "riaddestrato dà troppi falsi allarmi sulle piante sane di campo, docs/miglioramento.md §25)")
ap.add_argument("--spinta-sana", type=float, default=0.0,
                help="aggiunge questo valore al logaritmo della probabilità di 'healthy' del lettore delle malattie "
                     "(scelto sulla validazione: meno falsi allarmi sulle piante sane di campo, docs/miglioramento.md §26)")
ap.add_argument("--spinta-coltura", default=None,
                help="json di scripts/scegli_spinta_coltura.py: spinta verso 'healthy' per coltura, pesata con le "
                     "probabilità del lettore della coltura (le colture non elencate hanno --spinta-sana, §42)")
ap.add_argument("--pest-ft", default=None, help="models/pest_ft.pt: ramo riaddestrato per gli insetti")
ap.add_argument("--plantnet", default=None,
                help="checkpoint Pl@ntNet PlantCLEF 2024 (DINOv2 ViT-B/14 reg4): caratteristiche per i lettori addestrati con lettori_plantnet.py")
ap.add_argument("--vicini", default=None,
                help="cartella con vicini_<testa>.npz (scripts/banca_vicini.py): memoria di foto di campo unita ai lettori")
ap.add_argument("--peso-vicini", type=float, default=0.5,
                help="spinta del voto dei vicini sul logaritmo delle probabilità: p = softmax(log p + peso * voto)")
ap.add_argument("--k-vicini", type=int, default=10)
ap.add_argument("--esperti", default=None,
                help="cartella con esperti_<testa>.pt (scripts/esperti_lettori.py): lettori sulle sole caratteristiche "
                     "di BioCLIP 2 uniti all'insieme con un pool log-lineare (i pesi sostituiscono la temperatura)")
ap.add_argument("--bioclip", action="store_true",
                help="aggiunge l'estrattore BioCLIP (ViT-B/16): i lettori con ingresso più largo ricevono anche le sue caratteristiche")
ap.add_argument("--uscita-bioclip2", action="store_true",
                help="uscita in più: caratteristiche BioCLIP 2 unitarie della foto (insetti riconosciuti dal nome, app/data/dal_nome.json)")
ap.add_argument("--bioclip2", action="store_true",
                help="BioCLIP 2 (ViT-L/14, 768 valori) al posto di BioCLIP: lettori di malattie e insetti con ingresso "
                     "DINOv2-S + EfficientNet + BioCLIP 2 + Pl@ntNet (3200), coltura invariata (giro AT)")
args = ap.parse_args()
if args.bioclip and args.bioclip2:
    raise SystemExit("--bioclip e --bioclip2 insieme non servono: BioCLIP 2 sostituisce BioCLIP")

net, ck = load_readers(Path(args.checkpoint))
heads = [h for h in ("plant", "disease", "deficiency", "pest") if h in net.heads and (h != "pest" or args.with_pest)]
classes_of = {h: list(ck["readers"][h]["classes"]) for h in heads}


from plantcare.readers import Reader

dim = sum(b.num_features for b in net.backbones)
ensembles, temps = nn.ModuleDict(), {}
for h in heads:
    f = Path(args.ensemble_dir) / f"ensemble_{h}.pt" if args.ensemble_dir else None
    if not f or not f.exists():
        continue
    e = torch.load(f, map_location="cpu", weights_only=False)
    if list(e["classes"]) != list(ck["readers"][h]["classes"]):
        raise SystemExit(f"{h}: classi dell'insieme diverse da quelle del checkpoint")
    members = nn.ModuleList()
    for st in e["models"]:
        r = Reader(st["net.0.weight"].shape[0], len(e["classes"]), hidden=1024)
        r.load_state_dict(st)
        members.append(r.eval())
    ensembles[h], temps[h] = members, e["temperature"]
    print(f"{h}: insieme di {len(members)} lettori, T={e['temperature']:.3f}")

esperti, esp_info = nn.ModuleDict(), {}
for h in heads:
    f = Path(args.esperti) / f"esperti_{h}.pt" if args.esperti else None
    if not f or not f.exists() or h not in ensembles:
        continue
    e = torch.load(f, map_location="cpu", weights_only=False)
    if list(e["classes"]) != list(ck["readers"][h]["classes"]):
        raise SystemExit(f"{h}: classi degli esperti diverse da quelle del checkpoint")
    i, j = e["fetta"]
    members = nn.ModuleList()
    for st in e["models"]:
        r = Reader(j - i, len(e["classes"]), hidden=1024)
        r.load_state_dict(st)
        members.append(r.eval())
    esperti[h], esp_info[h] = members, (i, j, float(e["pesi"][0]), float(e["pesi"][1]))
    print(f"{h}: {len(members)} esperti sui valori {i}-{j}, pesi {e['pesi'][0]:.3f} / {e['pesi'][1]:.3f}")


import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from finetune_disease import DiseaseBranch  # noqa: E402

branches, ft_w, split_of, sano_idx, ft_idx, unisci = nn.ModuleDict(), {}, {}, {}, {}, {}
for h, f in (("disease", args.disease_ft), ("pest", args.pest_ft)):
    if not f or h not in heads:
        continue
    ft = torch.load(f, map_location="cpu", weights_only=False)
    ck_cls = list(ck["readers"][h]["classes"])
    # classi del ramo unite poi a un'altra (configs/sinonimi_malattie.yaml, giro Z): le loro probabilità si sommano
    sin = (yaml.safe_load(open(ROOT / "configs" / "sinonimi_malattie.yaml", encoding="utf-8")) or {}) if h == "disease" else {}
    dest = [c if c in ck_cls else sin.get(c, c) for c in ft["classes"]]
    if not set(dest) <= set(ck_cls):
        raise SystemExit(f"{h}: il ramo riaddestrato ha classi che il checkpoint non ha")
    uniche = list(dict.fromkeys(dest))
    unisci[h] = None if len(uniche) == len(dest) else torch.zeros(len(dest), len(uniche)).index_put_(
        (torch.arange(len(dest)), torch.tensor([uniche.index(c) for c in dest])), torch.tensor(1.0))
    if unisci[h] is not None:
        print(f"{h}: {len(dest) - len(uniche)} classi del ramo unite a un'altra classe")
    # classi nuove dei lettori che il ramo non conosce: per quelle la fusione usa solo l'insieme
    ft_idx[h] = None if uniche == ck_cls else torch.tensor([ck_cls.index(c) for c in uniche])
    if ft_idx[h] is not None:
        print(f"{h}: {len(ck_cls) - len(ft['classes'])} classi nuove fuori dal ramo riaddestrato (vale l'insieme)")
    b = DiseaseBranch(net.backbones[0], len(ft["classes"]), split_at=ft["split_at"])
    b.load_state_dict(ft["state"])
    branches[h], ft_w[h], split_of[h] = b.eval(), ft["fusion_weight"], ft["split_at"]
    sano_idx[h] = None if args.ft_tutto or "healthy" not in ft["classes"] else ck_cls.index("healthy")
    print(f"{h}: ramo riaddestrato dal blocco {ft['split_at']}, peso nella fusione {ft['fusion_weight']}")


bioclip = None
if args.bioclip or args.bioclip2:
    import open_clip  # stessa normalizzazione CLIP e stesso ritaglio a 224 per BioCLIP e BioCLIP 2
    bioclip = open_clip.create_model_and_transforms(
        "hf-hub:imageomics/bioclip-2" if args.bioclip2 else "hf-hub:imageomics/bioclip")[0].visual.eval()
plantnet = None
if args.plantnet:
    from confronta_estrattori import carica_plantnet
    plantnet = carica_plantnet(Path(args.plantnet))
IMNET = (torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1), torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))
CLIPN = (torch.tensor([0.48145466, 0.4578275, 0.40821073]).view(1, 3, 1, 1),
         torch.tensor([0.26862954, 0.26130258, 0.27577711]).view(1, 3, 1, 1))


banche = {}
if args.vicini:
    for h in heads:
        f = Path(args.vicini) / f"vicini_{h}.npz"
        if f.exists():
            z = np.load(f)
            if list(z["classi"]) != classes_of[h]:
                raise SystemExit(f"{h}: classi della banca dei vicini diverse da quelle del checkpoint")
            banche[h] = (torch.from_numpy(z["X"].astype(np.float32)), torch.from_numpy(z["y"].astype(np.int64)))
            print(f"{h}: memoria di {len(z['y'])} foto di campo, peso {args.peso_vicini}, k={args.k_vicini}")


spinta_colt = None
if args.spinta_coltura:
    import json
    sc = json.loads(Path(args.spinta_coltura).read_text(encoding="utf-8"))
    if "plant" not in heads or heads.index("plant") > heads.index("disease"):
        raise SystemExit("--spinta-coltura vuole il lettore della coltura prima di quello delle malattie")
    spinta_colt = torch.tensor([float(sc["colture"].get(c, args.spinta_sana)) for c in classes_of["plant"]])
    print("disease: spinta 'sana' per coltura:", {c: v for c, v in sc["colture"].items() if v != args.spinta_sana})


class Web(nn.Module):
    def __init__(self):
        super().__init__()
        for h, (bx, by) in banche.items():
            self.register_buffer(f"banca_{h}", bx.T.contiguous())  # (dim, N): la MatMul viene quantizzata per colonna
            self.register_buffer(f"etich_{h}", by)
        self.bioclip = bioclip
        self.plantnet = plantnet
        self.backbones = net.backbones
        self.heads = net.heads
        self.ens_heads = ensembles
        self.esp_heads = esperti
        self.ft_branches = branches

    def forward(self, x):
        vit, eff = self.backbones[0], self.backbones[1]
        t = vit.norm_pre(vit._pos_embed(vit.patch_embed(x)))
        tok_at = {}
        for i, b in enumerate(vit.blocks):
            if i in split_of.values():
                tok_at[i] = t
            t = b(t)
        fe = eff(x)
        f = torch.cat([vit.norm(t)[:, 0], fe], dim=1)
        fb = None
        if self.bioclip is not None:
            # stessa foto, normalizzata come vuole CLIP; caratteristiche unitarie x10 (come in addestramento)
            xc = ((x * IMNET[1] + IMNET[0]) - CLIPN[0]) / CLIPN[1]
            fb = self.bioclip(xc)
            fb = fb / fb.norm(dim=1, keepdim=True) * 10
            f_tutto = torch.cat([f, fb], dim=1)
        # ingressi possibili dei lettori, riconosciuti dalla dimensione: [DINOv2-S, EfficientNet] (1664),
        # + BioCLIP (2176), + Pl@ntNet (2432, coltura), + BioCLIP + Pl@ntNet (2944, malattie e insetti)
        ingressi = {int(f.shape[1]): f}
        if fb is not None and not args.bioclip2:  # con BioCLIP 2 (768) avrebbe la stessa larghezza di coltura + Pl@ntNet
            ingressi[int(f_tutto.shape[1])] = f_tutto
        if self.plantnet is not None:
            fp = self.plantnet(x)
            fp = fp / fp.norm(dim=1, keepdim=True) * 10
            ingressi[int(f.shape[1]) + int(fp.shape[1])] = torch.cat([f, fp], dim=1)
            if fb is not None:
                ingressi[int(f_tutto.shape[1]) + int(fp.shape[1])] = torch.cat([f_tutto, fp], dim=1)
        outs = []
        p_coltura = None
        for h in heads:
            if h in self.ens_heads:
                p = torch.stack([torch.softmax(m(ingressi[int(m.net[0].weight.shape[0])]), dim=1)
                                 for m in self.ens_heads[h]]).mean(0)
                if h in self.esp_heads:  # secondo parere dei lettori esperti (pool log-lineare, giro AW)
                    i, j, w0, w1 = esp_info[h]
                    xe = torch.cat([f_tutto, fp], dim=1)[:, i:j]
                    pe = torch.stack([torch.softmax(m(xe), dim=1) for m in self.esp_heads[h]]).mean(0)
                    p = torch.softmax(w0 * p.clamp_min(1e-9).log() + w1 * pe.clamp_min(1e-9).log(), dim=1)
                else:
                    p = torch.softmax(p.clamp_min(1e-9).log() / temps[h], dim=1)
            else:
                p = torch.softmax(self.heads[h](f), dim=1)
            spinta = None
            if h == "disease" and args.spinta_sana and "healthy" in classes_of[h]:
                spinta = torch.zeros(1, len(classes_of[h]))
                spinta[0, classes_of[h].index("healthy")] = args.spinta_sana
                if spinta_colt is not None and p_coltura is not None:  # spinta della foto: media pesata per coltura
                    spinta = (p_coltura @ spinta_colt).unsqueeze(1) * F.one_hot(
                        torch.tensor(classes_of[h].index("healthy")), len(classes_of[h])).to(p.dtype)
                if h not in self.ft_branches:
                    p = torch.softmax(p.clamp_min(1e-9).log() + spinta, dim=1)
            if h in self.ft_branches:
                pf = torch.softmax(self.ft_branches[h](tok_at[split_of[h]], fe), dim=1)
                if unisci[h] is not None:
                    pf = pf @ unisci[h]
                lf = pf.clamp_min(1e-9).log()
                if ft_idx[h] is not None:
                    lf = p.clamp_min(1e-9).log().index_copy(1, ft_idx[h], lf)
                w = ft_w[h]
                lm = w * lf + (1 - w) * p.clamp_min(1e-9).log()
                if spinta is not None:
                    lm = lm + spinta
                    p = torch.softmax(p.clamp_min(1e-9).log() + spinta, dim=1)
                pm = torch.softmax(lm, dim=1)
                if sano_idx[h] is None:
                    p = pm
                else:  # se l'insieme dice "sana" resta la sua risposta; altrimenti il ramo sceglie la malattia
                    sana = (p.argmax(1, keepdim=True) == sano_idx[h]).to(p.dtype)
                    p = sana * p + (1 - sana) * pm
            if h in banche and fb is not None and self.plantnet is not None:
                # memoria di foto: voto delle k foto di campo più simili (coseno su BioCLIP + Pl@ntNet), temperatura 0,05,
                # come spinta sul logaritmo (la media lineare 0,65/0,35 del giro AK rendeva il modello troppo prudente:
                # ECE della malattia 6,4%; la spinta 0,5 tiene la calibrazione, docs/miglioramento.md §38)
                q = torch.cat([fb, fp], dim=1)
                q = q / q.norm(dim=1, keepdim=True)
                v, j = torch.topk(q @ getattr(self, f"banca_{h}"), args.k_vicini, dim=1)
                w = torch.softmax(v / 0.05, dim=1)
                pk = (F.one_hot(getattr(self, f"etich_{h}")[j], len(classes_of[h])).to(w.dtype) * w.unsqueeze(-1)).sum(1)
                p = torch.softmax(p.clamp_min(1e-9).log() + args.peso_vicini * pk, dim=1)
            outs.append(p)
            if h == "plant":
                p_coltura = p
        if args.uscita_bioclip2 and fb is not None:
            outs.append(fb / 10)
        return tuple(outs)


m = Web().eval()
out = Path(args.out)
out.parent.mkdir(parents=True, exist_ok=True)
fp32 = out.with_name(out.stem + "_fp32.onnx")
nomi_uscite = list(heads) + (["bioclip2"] if args.uscita_bioclip2 else [])
torch.onnx.export(m, torch.randn(1, 3, 224, 224), fp32, input_names=["image"], output_names=nomi_uscite,
                  dynamic_axes={"image": {0: "batch"}, **{h: {0: "batch"} for h in nomi_uscite}}, opset_version=17,
                  dynamo=False)
import gc

import onnx
from onnxruntime.quantization import QuantType, quantize_dynamic

# Con BioCLIP 2 il modello pieno pesa 1,8 GB: il modello torch e il grafo letto qui sotto si liberano prima della
# quantizzazione, che ne fa altre due copie (altrimenti con 15 GB di memoria il processo viene ucciso).
del m
gc.collect()

# Quantizzazione per canale delle sole MatMul/Gemm, lettori finali esclusi: la quantizzazione
# semplice (per tensore) faceva scendere la malattia su PlantVillage dal 99% al 77%;
# questa mantiene l'accuratezza del modello pieno (verificato sulle foto di test).
graph = onnx.load(str(fp32)).graph
head_nodes = [n.name for n in graph.node if n.op_type in ("MatMul", "Gemm")
              and ("heads" in n.name or any("heads" in i for i in n.input))]
del graph
gc.collect()
quantize_dynamic(str(fp32), str(out), weight_type=QuantType.QInt8, per_channel=True,
                 nodes_to_exclude=head_nodes, op_types_to_quantize=["MatMul", "Gemm"])
print("heads:", heads)
print("fp32 MB:", round(fp32.stat().st_size / 1e6, 1), "int8 MB:", round(out.stat().st_size / 1e6, 1))
