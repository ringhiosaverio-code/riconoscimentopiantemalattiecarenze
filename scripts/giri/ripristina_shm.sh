#!/bin/bash
# Dopo un riavvio /dev/shm è vuota: rifà readers.pt della v26 (vANd), il modello della v28 dalle parti dell'app e, se
# richiesto, il modello web di un giro dai suoi lettori su disco. Uso: bash scripts/giri/ripristina_shm.sh [NOME]
# (NOME: models/v<NOME>d -> /dev/shm/web<NOME>)
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src PLANTNET_FEATS=features_plantnet_sintomi_224 HF_HUB_OFFLINE=1 TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
set -e
if [ ! -f "models/vANd/$R/readers.pt" ]; then
  mkdir -p /dev/shm/vANd_r/$R && ln -sfn /dev/shm/vANd_r/$R models/vANd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vANd_r/
  ln -sf /dev/shm/vANd_r/ensemble_deficiency.pt models/vANd/ensemble_deficiency.pt
  python3 scripts/giri/patch_ck.py "models/vM/$R/readers.pt" "models/vANd/$R/readers.pt" models/vANd && cp "models/vM/$R/report.json" models/vANd/$R/
fi
if [ ! -f /dev/shm/m28.onnx ]; then
  python3 -c "
import json; p = json.load(open('app/model/parti.json'))
open('/dev/shm/m28.onnx', 'wb').write(b''.join(open('app/model/' + x, 'rb').read() for x in p['parti']))"
fi
if [ -n "$1" ] && [ ! -f /dev/shm/web$1/plantcare.onnx ]; then
  M=models/v$1d; W=/dev/shm/web$1; mkdir -p $W
  python3 scripts/export_web_model.py --checkpoint "models/vANd/$R/readers.pt" --out $W/plantcare.onnx --ensemble-dir $M \
    --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 \
    --spinta-coltura $M/spinta_coltura.json > /dev/null
  rm -f $W/plantcare_fp32.onnx
  python3 $S/prepara_readers.py $M app/data/readers.json $W/readers.json
fi
echo "RIPRISTINO FATTO $1"
