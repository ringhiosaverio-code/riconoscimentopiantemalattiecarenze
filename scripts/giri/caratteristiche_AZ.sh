#!/bin/bash
# Giro AZ: caratteristiche dei riquadri d'angolo (scripts/giri/ritagli_AZ.py taglia) per la scelta con i lettori.
# Elenco a parte (MANIFEST): manifest_v2.csv resta quello della calibrazione. Riprendibile (cache per foto).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src HF_HUB_OFFLINE=1
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
M=${1:-data/processed/_ritagli_AZ_feat.csv}
FONTI=${2:-ritagli_az}
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
log "dinov2 + efficientnet"; MANIFEST=$M python3 scripts/giri/extract_new.py || exit 1
log "bioclip2"; MANIFEST=$M python3 scripts/estrai_bioclip2.py || exit 1
log "plantnet"; python3 scripts/estrai_plantnet.py $PNFT --manifest $M --solo-bioclip --fonti $FONTI || exit 1
log "CARATTERISTICHE FATTE"
