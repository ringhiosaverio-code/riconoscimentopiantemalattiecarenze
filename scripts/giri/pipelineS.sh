#!/bin/bash
# Giro S: dati del giro R + carenze OLID (pomodoro, cetriolo, melanzana; classe carenza di potassio),
# figure di articoli e dispense in configs/verificate (ora lette davvero), 30 foto dai PDF dell utente.
# foglie delle colture del Sud viste dal rovescio, controluce o coperte di insetti.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateS; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
while pgrep -f pipelineR.sh >/dev/null; do sleep 60; done
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step manifest python3 -c "
import shutil
shutil.copy('data/processed/manifest_v2_R.csv', 'data/processed/manifest_v2.csv')
from plantcare.data import importers as im
print('aperti', im.append_source('aperti', im.import_aperti()))
print('contributi', im.append_source('contributi', im.contribution_rows()))
print('verificate', im.append_source('verificate', im.import_verificate()))
shutil.copy('data/processed/manifest_v2.csv', 'data/processed/manifest_v2_S.csv')"
step caratteristiche python3 /home/user/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step lettori env LETTORI_OUT=vS python3 scripts/lettori_bioclip.py
step coltura bash -c "python3 scripts/improve_readers.py plant deficiency --solo-insieme && cp models/ensemble_plant.pt models/ensemble_deficiency.pt models/vS/"
step distilla_malattie env DISTILLA_OUT=vS_distillato DISTILLA_MAESTRI=disease=models/vS python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_OUT=vS_distillato DISTILLA_MAESTRI=pest=models/vS,plant=models/vS,deficiency=models/vS python3 scripts/distilla_lettori.py --teste pest,plant,deficiency
step checkpoint bash -c "mkdir -p models/vSd/$R && cp models/vS_distillato/ensemble_{disease,pest,plant,deficiency}.pt models/vSd/ && python3 /home/user/patch_ck.py 'models/vM/$R/readers.pt' 'models/vSd/$R/readers.pt' models/vSd && cp 'models/vM/$R/report.json' models/vSd/$R/"
step esporta python3 scripts/export_web_model.py --checkpoint "models/vSd/$R/readers.pt" --out $S/webSd/plantcare.onnx --ensemble-dir models/vSd --with-pest --bioclip
log "S FINITA"
