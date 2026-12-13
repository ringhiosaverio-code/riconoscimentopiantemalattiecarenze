#!/bin/bash
# Pubblicazione del giro AT (13/12/2026): BioCLIP 2 nell'app al posto di BioCLIP (scelta dell'utente), lettori di
# malattie e insetti nuovi (models/vATd, temperatura degli insetti scelta sull'ECE di validazione:
# scripts/giri/temperatura_ece.py), coltura e carenze della v26. Modello web e readers.json già pronti da
# pipelineAT.sh (in /dev/shm: dopo un riavvio si rifanno con quella). Le ipotesi vanno in hypotheses_AT.json.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/dev/shm/stato_pubblicaAT; mkdir -p $ST   # in memoria: un riavvio fa ripartire da capo anche lo stato
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAT
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step ipotesi python3 scripts/calibrate_hypotheses.py --model $W/plantcare.onnx --readers $W/readers.json --out models/vATd/hypotheses_AT.json
step build python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir "models/vANd/$R" --improve-results models/vATd/improve_results.json --hypotheses models/vATd/hypotheses_AT.json --ort-dist $S/npm/ex/package/dist
log "PUBBLICAZIONE AT PRONTA"
