#!/bin/bash
# Giro R: dati del giro Q + carenze degli agrumi (CitrusUAT) + 3 allievi per le malattie.
# foglie delle colture del Sud viste dal rovescio, controluce o coperte di insetti.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateR; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step manifest python3 -c "
import shutil
shutil.copy('data/processed/manifest_v2_Q.csv', 'data/processed/manifest_v2.csv')
from plantcare.data import importers as im
print('aperti', im.append_source('aperti', im.import_aperti()))
print('contributi', im.append_source('contributi', im.contribution_rows()))
shutil.copy('data/processed/manifest_v2.csv', 'data/processed/manifest_v2_R.csv')"
step caratteristiche python3 /home/user/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step lettori env LETTORI_OUT=vR python3 scripts/lettori_bioclip.py
step coltura bash -c "python3 scripts/improve_readers.py plant deficiency --solo-insieme && cp models/ensemble_plant.pt models/ensemble_deficiency.pt models/vR/"
step distilla_malattie env DISTILLA_OUT=vR_distillato DISTILLA_MAESTRI=disease=models/vR python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_OUT=vR_distillato DISTILLA_MAESTRI=pest=models/vR,plant=models/vR,deficiency=models/vR python3 scripts/distilla_lettori.py --teste pest,plant,deficiency
step checkpoint bash -c "mkdir -p models/vRd/$R && cp models/vR_distillato/ensemble_{disease,pest,plant,deficiency}.pt models/vRd/ && python3 $S/patch_ck.py 'models/vM/$R/readers.pt' 'models/vRd/$R/readers.pt' models/vRd && cp 'models/vM/$R/report.json' models/vRd/$R/"
step esporta python3 scripts/export_web_model.py --checkpoint "models/vRd/$R/readers.pt" --out $S/webRd/plantcare.onnx --ensemble-dir models/vRd --with-pest --bioclip
log "R FINITA"
