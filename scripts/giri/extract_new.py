import os
from pathlib import Path
from plantcare import readers as rd
from plantcare.data.pipeline import read_manifest
ROOT = Path("/home/user/riconoscimentopiantemalattiecarenze")
rows = read_manifest(ROOT / os.environ.get("MANIFEST", "data/processed/manifest_v2.csv"))
paths = [ROOT / "data" / r["path"] for r in rows]
for b in ("efficientnet_b0", "vit_small_patch14_dinov2.lvd142m"):
    print("==", b, flush=True)
    rd.extract_features(paths, b, ROOT / f"data/processed/features_{b}_224", num_workers=2)
print("FATTO", flush=True)
