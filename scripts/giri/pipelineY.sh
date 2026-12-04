#!/bin/bash
# Giro Y: come X (Pl@ntNet riaddestrato sui sintomi) con le foto di campo nuove per le malattie che il modello
# confonde di più (docs/miglioramento.md): pomodoro in campo dal Pakistan verificato a vista (mendeley_pk),
# mais in campo del dataset CD&S (osf_cds), foto di specialisti da Bugwood (configs/bugwood.yaml, 04/12/2026).
# Parte da manifest_v2.csv di X (stesse correzioni e sinonimi), riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateY; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step aspetta_X bash -c 'until grep -q "X FINITA\|ERRORE" /home/user/pipelineX.log; do sleep 60; done; grep -q "X FINITA" /home/user/pipelineX.log'
step aspetta_cds bash -c "until [ -f $ST/cds_pronte ]; do sleep 60; done"
step bugwood python3 -c "from plantcare.data.importers import import_bugwood, append_source; print(append_source('bugwood', import_bugwood()))"
step extra python3 scripts/import_extra_campo.py
step correzioni python3 -c "from plantcare.data.importers import applica_correzioni; print(applica_correzioni())"
step sinonimi python3 -c "from plantcare.data.importers import applica_sinonimi; print(applica_sinonimi())"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_Y.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti inatag,inat_colture,inat_sud,inat_med
step lettori env LETTORI_OUT=vY python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vY_distillato DISTILLA_MAESTRI=disease=models/vY python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vY_distillato DISTILLA_MAESTRI=pest=models/vY,plant=models/vY python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vYd/$R && cp models/vY_distillato/ensemble_{disease,pest,plant}.pt models/vYd/ && cp models/vVd/ensemble_deficiency.pt models/vYd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vYd/$R/readers.pt' models/vYd && cp 'models/vM/$R/report.json' models/vYd/$R/"
step esporta bash -c "python3 scripts/export_web_model.py --checkpoint 'models/vYd/$R/readers.pt' --out $S/webYd/plantcare.onnx --ensemble-dir models/vYd --with-pest --bioclip --plantnet $PNFT && rm -f $S/webYd/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vYd app/data/readers.json $S/webYd/readers.json
# valutazione: Y su tutte le foto di prova; W solo sulle fonti nuove o cambiate (le altre sono le stesse di X)
step eval_Y bash -c "SINONIMI=1 python3 scripts/giri/eval_web.py $S/webYd/plantcare.onnx $S/webYd/readers.json $S/evalYd_Ys.json data/processed/manifest_v2_Y.csv"
step eval_W_nuove bash -c "FONTI=mendeley_pk,osf_cds,bugwood SINONIMI=1 python3 scripts/giri/eval_web.py $S/webWd/plantcare.onnx $S/webWd/readers.json $S/evalWd_Ys_nuove.json data/processed/manifest_v2_Y.csv"
log "Y FINITA"
