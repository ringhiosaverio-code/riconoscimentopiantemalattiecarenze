#!/bin/bash
# Giro W: etichette corrette a vista (terzo controllo), 468 piante sane del Sud che V dava per malate (inat_sud),
# stessi estrattori di V (DINOv2, EfficientNet, BioCLIP, Pl@ntNet). Riprendibile (file .done).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateW; mkdir -p $ST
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
step lettori env LETTORI_OUT=vW python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vW_distillato DISTILLA_MAESTRI=disease=models/vW python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vW_distillato DISTILLA_MAESTRI=pest=models/vW,plant=models/vW python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vWd/$R && cp models/vW_distillato/ensemble_{disease,pest,plant}.pt models/vWd/ && cp models/vVd/ensemble_deficiency.pt models/vWd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vWd/$R/readers.pt' models/vWd && cp 'models/vM/$R/report.json' models/vWd/$R/"
step esporta python3 scripts/export_web_model.py --checkpoint "models/vWd/$R/readers.pt" --out $S/webWd/plantcare.onnx --ensemble-dir models/vWd --with-pest --bioclip --plantnet $PN
log "W FINITA"
