#!/bin/bash
# Giro V: lettori con le caratteristiche Pl@ntNet (PlantCLEF 2024) affiancate a DINOv2, EfficientNet e BioCLIP.
# Malattie e insetti gia addestrati in models/vV (lettori_plantnet.py); qui coltura, distillazione, esportazione.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateV; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PN=/home/user/plantclef/pretrained_models/vit_base_patch14_reg4_dinov2_lvd142m_pc24_onlyclassifier_then_all/model_best.pth.tar
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step coltura env LETTORI_OUT=vV python3 scripts/lettori_plantnet.py --teste plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vV_distillato DISTILLA_MAESTRI=disease=models/vV python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vV_distillato DISTILLA_MAESTRI=pest=models/vV,plant=models/vV python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vVd/$R && cp models/vV_distillato/ensemble_{disease,pest,plant}.pt models/vVd/ && cp models/vTd/ensemble_deficiency.pt models/vVd/ && python3 /home/user/patch_ck.py 'models/vM/$R/readers.pt' 'models/vVd/$R/readers.pt' models/vVd && cp 'models/vM/$R/report.json' models/vVd/$R/"
step esporta python3 scripts/export_web_model.py --checkpoint "models/vVd/$R/readers.pt" --out $S/webVd/plantcare.onnx --ensemble-dir models/vVd --with-pest --bioclip --plantnet $PN
log "V FINITA"
