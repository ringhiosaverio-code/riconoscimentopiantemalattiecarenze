#!/bin/bash
# Giro AN (11/12/2026): come AM (foto di campo della vite da iNaturalist), ma i lettori di malattie e insetti non si
# riaddestrano da zero: si aggiornano quelli della v25 (scripts/aggiorna_lettori.py), imitando la v25 sulle foto
# già note e il maestro di AM (models/vAM) sulle foto nuove. AM migliorava la vite ma cambiava molte risposte
# altrove (Sud -0,9). Coltura e carenze della v25. Stesse prove di AM. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAN; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAN
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step aggiorna python3 scripts/aggiorna_lettori.py --base models/vAGd --maestro-nuovo models/vAM --fonti vite_inat --manifest data/processed/manifest_v2_AM.csv --out models/vANd --teste disease,pest
step salva bash -c "cp models/vAGd/ensemble_plant.pt models/vANd/ && cp models/vAGd/improve_results.json models/vANd/"
step patch_ck bash -c "mkdir -p /dev/shm/vANd_r/$R && ln -sfn /dev/shm/vANd_r/$R models/vANd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vANd_r/ && ln -sf /dev/shm/vANd_r/ensemble_deficiency.pt models/vANd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vANd/$R/readers.pt' models/vANd && cp 'models/vM/$R/report.json' models/vANd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vANd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vANd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vANd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAG/plantcare.onnx /dev/shm/webAG/readers.json --json $S/prova_utente_AN.json
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AN_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAN_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AN_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAN_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AN_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAN_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AN_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAN_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAN_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
log "AN FINITA"
