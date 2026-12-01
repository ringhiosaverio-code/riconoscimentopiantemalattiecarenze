"""Copia di sicurezza dell'addestramento in un archivio privato su Hugging Face, e ripristino.

La macchina della sessione è temporanea: se resta ferma a lungo (per esempio durante la pausa del limite
settimanale) foto scaricate, caratteristiche estratte e modelli si perdono. Il codice e gli elenchi sono su
GitHub; questo script salva il resto in un dataset privato (<utente>/plantcare-addestramento):
- caratteristiche estratte, manifest, modelli (maestri della distillazione e ultimi giri), script dei giri;
- le foto, una cartella di data/external/images per archivio tar (diviso in parti da 1 GB).
Ogni file viene caricato una sola volta: se è già nell'archivio con la stessa dimensione si salta, quindi
rilanciare lo script aggiunge solo le novità.

La chiave di Hugging Face la inserisce il proxy della sessione (modulo sicuro): HF_TOKEN è solo un segnaposto.

Uso: python scripts/salva_hf.py salva [--senza-foto]
     python scripts/salva_hf.py ripristina [--senza-foto]
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("HF_TOKEN", "hf_" + "x" * 34)  # segnaposto: la chiave vera la mette il proxy
from huggingface_hub import HfApi, hf_hub_download  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
HOME = Path("/home/user")
NOME = "plantcare-addestramento"
PARTE = 1_000_000_000

# file e cartelle salvati così come sono (percorso relativo a ROOT, o assoluto in /home/user)
FILE = ["data/processed/features_bioclip_224.npz", "data/processed/contributi.csv"]
CARTELLE = ["data/processed/features_efficientnet_b0_224", "data/processed/features_vit_small_patch14_dinov2.lvd142m_224",
            "models/vM", "models/vN", "models/vOd", "models/vR", "models/vRd", "models/vS", "models/vSd"]
SCRIPT_GIRI = ["pipelineR.sh", "pipelineS.sh", "extract_new.py", "patch_ck.py", "eval_web.py"]


def api_e_repo():
    api = HfApi()
    utente = api.whoami()["name"]
    repo = f"{utente}/{NOME}"
    api.create_repo(repo, repo_type="dataset", private=True, exist_ok=True)
    return api, repo


def presenti(api, repo) -> dict:
    return {f.path: f.size for f in api.list_repo_tree(repo, repo_type="dataset", recursive=True) if hasattr(f, "size")}


def carica(api, repo, locale: Path, remoto: str, gia: dict):
    if gia.get(remoto) == locale.stat().st_size:
        return False
    api.upload_file(path_or_fileobj=str(locale), path_in_repo=remoto, repo_id=repo, repo_type="dataset",
                    commit_message=f"salva {remoto}")
    return True


def salva(foto: bool):
    api, repo = api_e_repo()
    gia = presenti(api, repo)
    print("archivio:", repo, "-", len(gia), "file già presenti", flush=True)
    for f in FILE + sorted((ROOT / "data/processed").glob("manifest_v2_[R-Z].csv")):
        p = ROOT / f if isinstance(f, str) else f
        if p.exists() and carica(api, repo, p, str(p.relative_to(ROOT)), gia):
            print("  caricato", p.relative_to(ROOT), flush=True)
    for d in CARTELLE:
        if (ROOT / d).exists():
            api.upload_folder(folder_path=str(ROOT / d), path_in_repo=d, repo_id=repo, repo_type="dataset",
                              commit_message=f"salva {d}")
            print("  cartella", d, flush=True)
    for s in SCRIPT_GIRI:
        if (HOME / s).exists():
            carica(api, repo, HOME / s, f"home/{s}", gia)
    # elenchi delle fonti esterne (manifest.json, candidate.json...): piccoli, servono per ricostruire il manifest
    ext = ROOT / "data/external"
    with tempfile.TemporaryDirectory(dir=HOME) as tmp:
        t = Path(tmp) / "elenchi_external.tar"
        subprocess.run(["tar", "-cf", str(t), "--exclude=images", "--exclude=*.pdf", "--exclude=*.zip", "-C", str(ext), "."], check=True)
        carica(api, repo, t, "external/elenchi_external.tar", gia)
    if not foto:
        return
    img = ext / "images"
    for d in sorted(p for p in img.iterdir() if p.is_dir()):
        n = sum(1 for _ in d.rglob("*") if _.is_file())
        nome = f"images/{d.name}_{n}"
        if any(k.startswith(nome + ".tar") for k in gia):
            continue  # già salvata con lo stesso numero di foto
        with tempfile.TemporaryDirectory(dir=HOME) as tmp:
            subprocess.run(f"tar -cf - -C '{img}' '{d.name}' | split -b {PARTE} -d - '{tmp}/parte.'", shell=True, check=True)
            for k, parte in enumerate(sorted(Path(tmp).glob("parte.*"))):
                carica(api, repo, parte, f"{nome}.tar.{k:03d}", gia)
                parte.unlink()
        # le versioni vecchie della stessa cartella (meno foto) non servono più
        for vecchio in [k for k in gia if k.startswith(f"images/{d.name}_") and not k.startswith(nome + ".tar")]:
            api.delete_file(vecchio, repo, repo_type="dataset")
        print(f"  foto {d.name}: {n}", flush=True)
    print("FATTO", flush=True)


def ripristina(foto: bool):
    api, repo = api_e_repo()
    tutti = sorted(presenti(api, repo))
    for r in tutti:
        if r.startswith("images/"):
            continue
        dest = HOME / r[5:] if r.startswith("home/") else ROOT / r
        if dest.exists():
            continue
        p = hf_hub_download(repo, r, repo_type="dataset", local_dir=str(HOME / "hf_tmp"))
        dest.parent.mkdir(parents=True, exist_ok=True)
        os.replace(p, dest)
    if (ROOT / "external/elenchi_external.tar").exists():
        subprocess.run(["tar", "-xf", str(ROOT / "external/elenchi_external.tar"), "-C", str(ROOT / "data/external")], check=True)
    if foto:
        gruppi = {}
        for r in tutti:
            if r.startswith("images/") and ".tar." in r:
                gruppi.setdefault(r.split(".tar.")[0], []).append(r)
        img = ROOT / "data/external/images"
        img.mkdir(parents=True, exist_ok=True)
        for g, parti in sorted(gruppi.items()):
            cartella = g.split("/", 1)[1].rsplit("_", 1)[0]
            if (img / cartella).exists():
                continue
            files = [hf_hub_download(repo, p, repo_type="dataset", local_dir=str(HOME / "hf_tmp")) for p in sorted(parti)]
            subprocess.run(f"cat {' '.join(files)} | tar -xf - -C '{img}'", shell=True, check=True)
            for f in files:
                os.remove(f)
            print("  foto", cartella, flush=True)
    print("FATTO", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("azione", choices=["salva", "ripristina"])
    ap.add_argument("--senza-foto", action="store_true")
    a = ap.parse_args()
    (salva if a.azione == "salva" else ripristina)(not a.senza_foto)
