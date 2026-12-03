#!/bin/bash
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateW; S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PN=/home/user/plantclef/pretrained_models/vit_base_patch14_reg4_dinov2_lvd142m_pc24_onlyclassifier_then_all/model_best.pth.tar
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step esporta_temp bash -c "python3 scripts/export_web_model.py --checkpoint 'models/vWd/$R/readers.pt' --out $S/webWd/plantcare.onnx --ensemble-dir models/vWd --with-pest --bioclip --plantnet $PN && rm -f $S/webWd/plantcare_fp32.onnx"
step ipotesi python3 scripts/calibrate_hypotheses.py --model $S/webWd/plantcare.onnx --readers $S/webWd/readers.json --out models/vWd/hypotheses.json
log "PRONTO"
