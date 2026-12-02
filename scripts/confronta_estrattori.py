"""Confronto di estrattori di immagini sulle stesse foto di campo, con gli stessi lettori.

Prova se un estrattore addestrato sulle piante (Pl@ntNet, PlantCLEF 2024: DINOv2 ViT-B/14 con registri,
riaddestrato su ~1,4 milioni di foto della flora dell'Europa sud-occidentale, Zenodo 10.5281/zenodo.10848263,
CC BY 4.0) riconosce coltura e malattia meglio degli estrattori generici usati oggi (DINOv2 ViT-S/14 +
EfficientNet-B0). Per ogni testa (coltura, malattia) si addestra lo stesso lettore (lineare o MLP, scelto sulla
validazione, come in plantcare.readers.train_reader) su:
  A) DINOv2-S + EfficientNet (oggi),  B) Pl@ntNet ViT-B,  C) A + B insieme,
e si misura sul test di campo, per fonte. Le foto sono una selezione con tetti per classe
(selezione.json: train 40 e val 15 per classe e split, test tutto).

Uso: PYTHONPATH=src python scripts/confronta_estrattori.py CHECKPOINT selezione.json [--out risultati.json]
"""
import argparse
import csv
import json
import time
from pathlib import Path

import numpy as np
import timm
import torch
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms as T

from plantcare import readers as rd

ROOT = Path(__file__).resolve().parents[1]
MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)


class Foto(Dataset):
    def __init__(self, paths, tf):
        self.paths, self.tf = paths, tf

    def __len__(self):
        return len(self.paths)

    def __getitem__(self, i):
        try:
            with Image.open(self.paths[i]) as im:
                return self.tf(im.convert("RGB")), i
        except Exception:
            return torch.zeros(3, 224, 224), i


def carica_plantnet(ckpt: Path):
    m = timm.create_model("vit_base_patch14_reg4_dinov2.lvd142m", pretrained=False, num_classes=7806, img_size=224)
    import argparse as _ap
    # il file salva anche le impostazioni di addestramento (argparse.Namespace): si permette solo quel tipo
    with torch.serialization.safe_globals([_ap.Namespace]):
        sd = torch.load(ckpt, map_location="cpu", weights_only=True)
    sd = sd.get("state_dict", sd.get("model", sd))
    sd = {k.replace("module.", ""): v for k, v in sd.items()}
    # posizioni addestrate a 518 px: si riportano a 224 px come fa timm
    if "pos_embed" in sd and sd["pos_embed"].shape != m.pos_embed.shape:
        from timm.layers import resample_abs_pos_embed
        sd["pos_embed"] = resample_abs_pos_embed(sd["pos_embed"], new_size=(16, 16), num_prefix_tokens=0)
    miss, unexp = m.load_state_dict(sd, strict=False)
    print("chiavi mancanti", len(miss), miss[:5], "inattese", len(unexp), unexp[:5], flush=True)
    m.reset_classifier(0)
    return m.eval()


@torch.no_grad()
def estrai(model, paths, out: Path):
    if out.exists():
        return np.load(out)
    tf = T.Compose([T.Resize(224, interpolation=T.InterpolationMode.BICUBIC), T.CenterCrop(224), T.ToTensor(),
                    T.Normalize(MEAN, STD)])
    feats = np.zeros((len(paths), model.num_features), np.float16)
    t0 = time.time()
    for k, (x, i) in enumerate(DataLoader(Foto(paths, tf), batch_size=32, num_workers=2)):
        feats[i.numpy()] = model(x).float().numpy()
        if k % 50 == 0:
            print(f"  {int(i.max()) + 1}/{len(paths)} ({time.time() - t0:.0f}s)", flush=True)
    np.save(out, feats)
    return feats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("checkpoint")
    ap.add_argument("selezione")
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    torch.set_num_threads(4)
    rows = list(csv.DictReader(open(ROOT / "data/processed/manifest_v2_T.csv", encoding="utf-8")))
    sel = json.load(open(a.selezione))
    idx = sorted(set(sel["train"]) | set(sel["val"]) | set(sel["test"]))
    sub = [rows[i] for i in idx]
    paths = [ROOT / "data" / r["path"] for r in sub]
    print(len(sub), "foto", flush=True)
    dino = rd.extract_features(paths, "vit_small_patch14_dinov2.lvd142m", ROOT / "data/processed/features_vit_small_patch14_dinov2.lvd142m_224")
    eff = rd.extract_features(paths, "efficientnet_b0", ROOT / "data/processed/features_efficientnet_b0_224")
    pc = estrai(carica_plantnet(Path(a.checkpoint)), paths, Path(a.selezione).with_name("feats_plantnet.npy"))
    norm = lambda X: X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-6) * 10
    varianti = {"A_oggi": np.concatenate([dino, eff], 1).astype(np.float32),
                "B_plantnet": norm(pc.astype(np.float32)),
                "C_insieme": np.concatenate([dino, eff, norm(pc.astype(np.float32))], 1).astype(np.float32)}
    res = {}
    for head in ("plant", "disease"):
        for nome, X in varianti.items():
            torch.manual_seed(0)
            hd = rd.prepare_head(sub, X, head)
            _, info = rd.train_reader(hd, X.shape[1])
            t = info["test"]
            res[f"{head}|{nome}"] = {"acc": t["accuracy"], "f1": t["macro_f1"], "n": t["n"],
                                     "fonti": {s: round(v["accuracy"], 4) for s, v in t["by_source"].items()}}
            print(f"{head:8s} {nome:12s} acc={t['accuracy']:.4f} f1={t['macro_f1']:.4f} n={t['n']} " +
                  " ".join(f"{s}={v['accuracy']:.3f}" for s, v in t["by_source"].items()), flush=True)
    if a.out:
        json.dump(res, open(a.out, "w"), indent=1)


if __name__ == "__main__":
    main()
