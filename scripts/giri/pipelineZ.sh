#!/bin/bash
# Giro Z (04/12/2026): le classi che Y sbaglia di più (docs/errori_frequenti.md).
# - iNaturalist research grade: più foto di S. exigua e S. frugiperda (500), cocciniglia mollo, ragnetto rosso,
#   corineo, Botryosphaeria obtusa per il marciume nero del melo (configs/quiz_calabria.yaml);
# - Bugwood: muffa grigia senza le piantine di conifere e alberi forestali in vivaio (ospite_escludi);
# - Merlot (peronospora della vite, macchie invisibili): fuori dall'addestramento, resta fra le foto di prova;
# - classi unite: "sintomi di carenza" nel "disturbo nutrizionale" (lettore delle malattie), crisopidi nella crisopa.
# Riprendibile. I modelli nuovi stanno in /dev/shm (poco disco) con un collegamento in models/.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateZ; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step aspetta_Y bash -c 'until grep -q "fatto: build\|ERRORE" /home/user/pubblicaY.log; do sleep 60; done; grep -q "fatto: build" /home/user/pubblicaY.log'
step cartelle bash -c 'for d in vZ vZ_distillato vZd; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done'
step inat python3 -c "from plantcare.data.importers import append_inat_calabria; print(append_inat_calabria())"
step bugwood python3 -c "from plantcare.data.importers import import_bugwood, append_source; print(append_source('bugwood', import_bugwood()))"
step aperti python3 -c "from plantcare.data.importers import import_aperti, append_source; print(append_source('aperti', import_aperti()))"
step correzioni python3 -c "from plantcare.data.importers import applica_correzioni; print(applica_correzioni())"
step sinonimi python3 -c "from plantcare.data.importers import applica_sinonimi; print(applica_sinonimi())"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_Z.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti inatag,inat_colture,inat_sud,inat_med,inat_calabria,bugwood
step lettori env LETTORI_OUT=vZ python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vZ_distillato DISTILLA_MAESTRI=disease=models/vZ python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vZ_distillato DISTILLA_MAESTRI=pest=models/vZ,plant=models/vZ python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vZd/$R && cp models/vZ_distillato/ensemble_{disease,pest,plant}.pt models/vZd/ && cp models/vYd/ensemble_deficiency.pt models/vZd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vZd/$R/readers.pt' models/vZd && cp 'models/vM/$R/report.json' models/vZd/$R/"
step esporta bash -c "mkdir -p /dev/shm/webZd $S/webZd && python3 scripts/export_web_model.py --checkpoint 'models/vZd/$R/readers.pt' --out /dev/shm/webZd/plantcare.onnx --ensemble-dir models/vZd --with-pest --bioclip --plantnet $PNFT && cp /dev/shm/webZd/plantcare.onnx $S/webZd/plantcare.onnx && rm -rf /dev/shm/webZd"
step readers_web python3 $S/prepara_readers.py models/vZd app/data/readers.json $S/webZd/readers.json
# confronto sulle stesse foto di prova (manifest di Z), con le classi gemelle unite
step eval_Z bash -c "SINONIMI=1 THREADS=8 PREDS=$S/preds_Z_Zs.jsonl python3 scripts/giri/eval_web.py $S/webZd/plantcare.onnx $S/webZd/readers.json $S/evalZd_Zs.json data/processed/manifest_v2_Z.csv"
step eval_Y bash -c "SINONIMI=1 THREADS=8 PREDS=$S/preds_Y_Zs.jsonl python3 scripts/giri/eval_web.py $S/webYd/plantcare.onnx $S/webYd/readers.json $S/evalYd_Zs.json data/processed/manifest_v2_Z.csv"
log "Z FINITA"
