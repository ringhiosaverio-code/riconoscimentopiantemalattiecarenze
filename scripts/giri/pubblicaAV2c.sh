#!/bin/bash
# Pubblicazione del giro AV2c come v29 (13/12/2026): lettore degli insetti della v28 aggiornato con le foto di
# afidi_agrumi (solo insetti, 6 ripetute, al più 80 per classe, ripasso della minatrice; docs §47), eccezione
# accettata dall'utente (insetti del Sud -0,3). Modello web e readers.json già pronti da variante_AV.sh (/dev/shm).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/dev/shm/stato_pubblicaAV2c; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAV2c
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step ipotesi python3 scripts/calibrate_hypotheses.py --model $W/plantcare.onnx --readers $W/readers.json --out models/vAV2cd/hypotheses_AV2c.json
step build python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir "models/vANd/$R" --improve-results models/vAV2cd/improve_results.json --hypotheses models/vAV2cd/hypotheses_AV2c.json --ort-dist $S/npm/ex/package/dist
log "PUBBLICAZIONE AV2c PRONTA"
