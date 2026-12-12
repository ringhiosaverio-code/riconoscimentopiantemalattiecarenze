#!/bin/bash
# Pubblicazione del giro AP (12/12/2026): lettore delle malattie della v26 aggiornato con esempi difficili di piante sane.
# Modello web, readers.pt e carenze già pronti da pipelineAP.sh (in /dev/shm: dopo un riavvio si rifanno con quella).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/dev/shm/stato_pubblicaAP; mkdir -p $ST   # in memoria: un riavvio fa ripartire da capo anche lo stato
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAP
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step ipotesi python3 scripts/calibrate_hypotheses.py --model $W/plantcare.onnx --readers $W/readers.json --out models/vAPd/hypotheses.json
step build python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir "models/vAPd/$R" --improve-results models/vAPd/improve_results.json --hypotheses models/vAPd/hypotheses.json --ort-dist $S/npm/ex/package/dist
log "PUBBLICAZIONE AP PRONTA"
