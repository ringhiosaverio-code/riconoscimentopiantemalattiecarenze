#!/bin/bash
# Pubblicazione del giro AW come v30 (14/12/2026): lettori della v29 con gli esperti BioCLIP 2 (docs §48) e uscita
# dell'impronta BioCLIP 2 per le specie riconosciute dal nome (§51). Modello web e readers.json da pipelineAW.sh.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp HF_HUB_OFFLINE=1; mkdir -p $TMPDIR
ST=/home/user/stato_pubblicaAW; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAW
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step ipotesi python3 scripts/calibrate_hypotheses.py --model $W/plantcare.onnx --readers $W/readers.json --out models/vAWd/hypotheses_AW.json
step build python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir "models/vANd/$R" --improve-results models/vAWd/improve_results.json --hypotheses models/vAWd/hypotheses_AW.json --ort-dist $S/npm/ex/package/dist
log "PUBBLICAZIONE AW PRONTA"
