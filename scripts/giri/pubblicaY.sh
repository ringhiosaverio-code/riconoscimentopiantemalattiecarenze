#!/bin/bash
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateYp; S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
# temperature scelte sulla validazione (malattie 0,7, insetti 0,85) già scritte in models/vYd/ensemble_*.pt
# i file intermedi (fp32 e copia con le forme, circa 1,8 GB) vanno in /dev/shm (memoria): il disco della sessione è quasi pieno
step esporta_temp bash -c "mkdir -p /dev/shm/webYd && python3 scripts/export_web_model.py --checkpoint 'models/vYd/$R/readers.pt' --out /dev/shm/webYd/plantcare.onnx --ensemble-dir models/vYd --with-pest --bioclip --plantnet $PNFT && cp /dev/shm/webYd/plantcare.onnx $S/webYd/plantcare.onnx && rm -rf /dev/shm/webYd"
step readers python3 $S/prepara_readers.py models/vYd app/data/readers.json $S/webYd/readers.json
step ipotesi python3 scripts/calibrate_hypotheses.py --model $S/webYd/plantcare.onnx --readers $S/webYd/readers.json --out models/vYd/hypotheses.json
step build bash -c "cp models/vWd/improve_results.json models/vYd/ && python3 scripts/build_web.py --model $S/webYd/plantcare.onnx --with-pest --ckpt-dir 'models/vYd/$R' --improve-results models/vYd/improve_results.json --hypotheses models/vYd/hypotheses.json --ort-dist $S/npm/ex/package/dist"
log "PRONTO"
