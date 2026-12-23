"""Caratteristiche di un encoder aperto per un elenco di foto (giro BF: confronto sulle nostre foto di campo).

Un solo passaggio per foto salva tutto quello che serve ai confronti:
- g    la caratteristica finale pubblicata dal modello (quella che usa l'app per BioCLIP 2 e Pl@ntNet);
- cls  il gettone riassuntivo (CLS) a più profondità della rete;
- med  la media dei gettoni della foto (pezzetti da 14 o 16 pixel) alle stesse profondità;
- tok  (con --gettoni) tutti i gettoni dell'ultimo strato, a 8 bit: servono ai lettori che guardano i pezzetti.

I modelli stanno in MODELLI (predefinito /home/user/modelli), fuori da git, scaricati da Hugging Face senza chiavi:
  plantdino  PlantNet/plantdino-vitl-290m (ViT-L/16, licenza DINOv3)     simdino  PlantNet/simdinov2-vit-large-pn22m-in1k
  bioclip2   imageomics/bioclip-2 (ViT-L/14, MIT)                         dinov2s  timm/vit_small_patch14_dinov2.lvd142m
  plantnet   PlantNet/vit_base_patch14_reg4_dinov2_lvd142m.pc24_all con gli ultimi 4 blocchi riaddestrati sui sintomi
             (data/pesi)                                                  effb0    timm/efficientnet_b0.ra_in1k

Le foto si ritagliano come fa l'app: lato corto alla misura, poi quadrato al centro. Riprendibile a blocchi.

Uso: PYTHONPATH=src python scripts/estrai_encoder.py plantdino elenco.txt CARTELLA [--px 256] [--gettoni]
     (elenco.txt: un percorso per riga, relativo a data/)
"""
import argparse
import copy
import os
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torchvision import transforms as T

ROOT = Path(__file__).resolve().parents[1]
MODELLI = Path(os.environ.get("MODELLI", "/home/user/modelli"))
IMAGENET = ((0.485, 0.456, 0.406), (0.229, 0.224, 0.225))
PLANTNET = ((0.442, 0.469, 0.326), (0.235, 0.221, 0.232))
CLIP = ((0.48145466, 0.4578275, 0.40821073), (0.26862954, 0.26130258, 0.27577711))
BLOCCO = 512


class Foto(torch.utils.data.Dataset):
    def __init__(self, paths, px, medie):
        self.paths = paths
        self.tf = T.Compose([T.Resize(px, interpolation=T.InterpolationMode.BICUBIC), T.CenterCrop(px), T.ToTensor(),
                             T.Normalize(*medie)])

    def __len__(self):
        return len(self.paths)

    def __getitem__(self, i):
        with Image.open(ROOT / "data" / self.paths[i]) as im:
            return self.tf(im.convert("RGB"))


class Encoder(torch.nn.Module):
    """Modello con gli stessi nomi per tutti: blocchi, norma finale, quanti gettoni prima di quelli della foto."""

    def __init__(self, nome, px, bf16=False):
        super().__init__()
        self.nome, self.medie, self.px, self.bf16 = nome, IMAGENET, px, bf16
        d = MODELLI / nome
        if nome in ("plantdino", "simdino"):
            from transformers import AutoModel
            self.m = AutoModel.from_pretrained(d, dtype=torch.float32)
            nucleo = getattr(self.m, "model", self.m)
            self.blocchi = nucleo.layer if hasattr(nucleo, "layer") else self.m.encoder.layer
            self.norma = getattr(self.m, "norm", None) or self.m.layernorm
            self.prima, self.medie, self.px = 5, PLANTNET, px or (256 if nome == "plantdino" else 224)
            self.finale = lambda x: self.m(pixel_values=x).pooler_output
        elif nome == "bioclip2":
            import open_clip
            from safetensors.torch import load_file
            m = open_clip.create_model("ViT-L-14", pretrained=None, force_quick_gelu=False)
            sd = load_file(d / "open_clip_model.safetensors")
            m.load_state_dict(sd, strict=True)
            self.m = m.visual
            self.blocchi, self.norma, self.prima, self.medie = self.m.transformer.resblocks, self.m.ln_post, 1, CLIP
            self.px = px or 224
            self.finale = self.m
        elif nome == "effb0":
            import timm
            from safetensors.torch import load_file
            self.m = timm.create_model("efficientnet_b0", pretrained=False)
            self.m.load_state_dict(load_file(d / "model.safetensors"))
            self.m.reset_classifier(0)
            self.blocchi, self.px, self.finale = [], px or 224, self.m
        else:
            import timm
            from safetensors.torch import load_file
            from timm.layers import resample_abs_pos_embed
            self.px = px or 224
            arch, classi = {"dinov2s": ("vit_small_patch14_dinov2.lvd142m", 0),
                            "plantnet": ("vit_base_patch14_reg4_dinov2.lvd142m", 7806)}[nome]
            self.m = timm.create_model(arch, pretrained=False, num_classes=classi, img_size=self.px)
            sd = load_file(d / "model.safetensors")
            if nome == "plantnet":
                delta = torch.load(MODELLI / "plantnet_delta.pt", map_location="cpu", weights_only=True)["pesi"]
                assert all(k in sd and sd[k].shape == v.shape for k, v in delta.items())
                sd.update({k: v.float() for k, v in delta.items()})
            if sd["pos_embed"].shape != self.m.pos_embed.shape:
                lato, prefisso = self.px // 14, 1 if nome == "dinov2s" else 0
                sd["pos_embed"] = resample_abs_pos_embed(sd["pos_embed"], new_size=(lato, lato), num_prefix_tokens=prefisso)
            miss, unexp = self.m.load_state_dict(sd, strict=False)
            assert not miss, miss
            print("chiavi inattese:", unexp, flush=True)
            self.m.reset_classifier(0)
            self.blocchi, self.norma = self.m.blocks, self.m.norm
            self.prima = 1 if nome == "dinov2s" else 5
            self.finale = self.m
        self.eval()
        n = len(self.blocchi)
        self.strati = sorted({n // 2, 2 * n // 3, 3 * n // 4, 5 * n // 6, n - 2, n - 1, n} - {0}) if n else []
        if bf16:  # tutto a 16 bit: circa 1,5 volte più veloce, stesse caratteristiche (coseno minimo 0,9999)
            self.norma = copy.deepcopy(self.norma) if n else None  # la norma dei gettoni salvati resta a 32 bit
            self.m.to(torch.bfloat16)

    @torch.no_grad()
    def forward(self, x, gettoni=False):
        presi, ganci = {}, []
        for k in self.strati:
            def gancio(_m, _i, out, k=k):
                presi[k] = out[0] if isinstance(out, tuple) else out
            ganci.append(self.blocchi[k - 1].register_forward_hook(gancio))
        if self.bf16:
            g = self.finale(x.to(torch.bfloat16))
        else:
            with torch.autocast("cpu", dtype=torch.bfloat16):
                g = self.finale(x)
        for h in ganci:
            h.remove()
        r = {"g": g.float().numpy().astype(np.float16)}
        if self.strati:
            cls, med = [], []
            for k in self.strati:
                t = presi[k]
                if t.shape[0] != len(x):  # gettoni x foto x valori
                    t = t.transpose(0, 1)
                t = self.norma(t.float())
                cls.append(t[:, 0].numpy().astype(np.float16))
                med.append(t[:, self.prima:].mean(1).numpy().astype(np.float16))
                if gettoni and k == self.strati[-1]:
                    p = t[:, self.prima:]
                    s = p.abs().amax(dim=(1, 2), keepdim=True) / 127
                    r["tok"] = (p / s).round().to(torch.int8).numpy()
                    r["scala"] = s[:, 0, 0].numpy()
            r["cls"], r["med"] = np.stack(cls, 1), np.stack(med, 1)
        return r


def estrai(nome, paths, dest, px=None, gettoni=False, batch=4, bf16=True):
    dest.mkdir(parents=True, exist_ok=True)
    fatte = set()
    blocchi = sorted(dest.glob("blocco_*.txt"))
    for f in blocchi:
        fatte.update(f.read_text(encoding="utf-8").splitlines())
    todo = [p for p in dict.fromkeys(paths) if p not in fatte]
    print(f"{nome}: {len(paths)} foto, {len(todo)} da calcolare", flush=True)
    if not todo:
        return
    enc = Encoder(nome, px, bf16)
    print("strati", enc.strati, "px", enc.px, flush=True)
    t0, base = time.time(), len(blocchi)
    for c in range(0, len(todo), BLOCCO):
        sub = todo[c:c + BLOCCO]
        parti = []
        for x in torch.utils.data.DataLoader(Foto(sub, enc.px, enc.medie), batch_size=batch, num_workers=2, prefetch_factor=8):
            parti.append(enc(x, gettoni))
        unite = {k: np.concatenate([p[k] for p in parti]) for k in parti[0]}
        stem = dest / f"blocco_{base + c // BLOCCO:05d}"
        for k, v in unite.items():
            np.save(f"{stem}.{k}.npy", v)
        Path(f"{stem}.txt").write_text("\n".join(sub), encoding="utf-8")  # per ultimo: il blocco è completo
        n = c + len(sub)
        print(f"  {n}/{len(todo)} ({(time.time() - t0) / 60:.1f} min, {(time.time() - t0) / n:.3f} s/foto)", flush=True)


def leggi(dest, paths, chiave="g"):
    """Caratteristiche nell'ordine di `paths` (np.float32); errore se ne manca una."""
    dove, arr = {}, []
    for b, f in enumerate(sorted(Path(dest).glob("blocco_*.txt"))):
        arr.append(np.load(str(f)[:-4] + f".{chiave}.npy", mmap_mode="r"))
        for i, p in enumerate(f.read_text(encoding="utf-8").splitlines()):
            dove[p] = (b, i)
    return np.stack([arr[dove[p][0]][dove[p][1]] for p in paths]).astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("nome")
    ap.add_argument("elenco")
    ap.add_argument("cartella")
    ap.add_argument("--px", type=int, default=None)
    ap.add_argument("--gettoni", action="store_true")
    ap.add_argument("--thread", type=int, default=4)
    ap.add_argument("--batch", type=int, default=4, help="4 è il più veloce sui processori con AMX (i dati stanno nella cache)")
    ap.add_argument("--32bit", dest="bf16", action="store_false", help="conti misti come nelle prime estrazioni")
    a = ap.parse_args()
    torch.set_num_threads(a.thread)
    paths = [p for p in Path(a.elenco).read_text(encoding="utf-8").splitlines() if p]
    estrai(a.nome, paths, Path(a.cartella), a.px, a.gettoni, a.batch, a.bf16)


if __name__ == "__main__":
    main()
