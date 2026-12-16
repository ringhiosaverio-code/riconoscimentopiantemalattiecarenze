#!/bin/bash
# Pubblicazione del giro BB come v32 (16/12/2026): lettore delle malattie della v31 aggiornato con la classe nuova
# "danno:mosca_olive" e con le mine e i frutti bucati della Tuta in campo (docs §58); gli altri lettori come la v31.
# Modello web e readers.json da pipelineBB.sh (in /dev/shm: dopo un riavvio si rifanno con quella).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp HF_HUB_OFFLINE=1; mkdir -p $TMPDIR
ST=/home/user/stato_pubblicaBB; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webBB
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
CKD=/dev/shm/vBBd_r
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
[ -f $W/plantcare.onnx ] && [ -f $CKD/readers.pt ] || { log "manca il modello web: rilanciare pipelineBB.sh"; exit 1; }
[ -f $CKD/report.json ] || cp "models/vM/$R/report.json" $CKD/ || exit 1
step ipotesi python3 scripts/calibrate_hypotheses.py --model $W/plantcare.onnx --readers $W/readers.json --out models/vBBd/hypotheses_BB.json
step build python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir $CKD --improve-results models/vBBd/improve_results.json --hypotheses models/vBBd/hypotheses_BB.json --ort-dist $S/npm/ex/package/dist
log "PUBBLICAZIONE BB PRONTA"
