#!/bin/bash
# Giro W2: come W con il secondo giro di foto del Sud (49 sane, 1 cocciniglia) e 1.636 foto "research grade" per la coltura.
# Stessi estrattori di W: serve a separare l effetto dei dati da quello di Pl@ntNet riaddestrato (giro X).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateW2; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PN=/home/user/plantclef/pretrained_models/vit_base_patch14_reg4_dinov2_lvd142m_pc24_onlyclassifier_then_all/model_best.pth.tar
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step correzioni python3 -c "from plantcare.data.importers import applica_correzioni; print(applica_correzioni())"
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet python3 scripts/estrai_plantnet.py $PN --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti inatag,inat_colture,inat_sud
step lettori env LETTORI_OUT=vW2 python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vW2_distillato DISTILLA_MAESTRI=disease=models/vW2 python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vW2_distillato DISTILLA_MAESTRI=pest=models/vW2,plant=models/vW2 python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vW2d/$R && cp models/vW2_distillato/ensemble_{disease,pest,plant}.pt models/vW2d/ && cp models/vVd/ensemble_deficiency.pt models/vW2d/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vW2d/$R/readers.pt' models/vW2d && cp 'models/vM/$R/report.json' models/vW2d/$R/"
step esporta python3 scripts/export_web_model.py --checkpoint "models/vW2d/$R/readers.pt" --out $S/webW2d/plantcare.onnx --ensemble-dir models/vW2d --with-pest --bioclip --plantnet $PN && rm -f $S/webW2d/plantcare_fp32.onnx
log "W2 FINITA"
