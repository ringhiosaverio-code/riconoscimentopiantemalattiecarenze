#!/bin/bash
# Giro BA (16/12/2026): lettore delle carenze con BioCLIP 2 e Pl@ntNet (scripts/carenze_bioclip2.py -> models/vBAd);
# gli altri lettori sono quelli della v30 (vAWd). Modello web, readers.json e misure sulle foto di prova con una
# carenza (data/processed/manifest_carenze_prova.csv), per BA e per la v30. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src HF_HUB_OFFLINE=1 PLANTNET_FEATS=features_plantnet_sintomi_224
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateBAweb; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webBA; V30=/dev/shm/m28.onnx
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
FC=aperti,plantwild,contributi,agml_chili,agml_citrusuat,agml_lemon,agml_tom2024
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
bash scripts/giri/ripristina_shm.sh || { log "ERRORE ripristina"; exit 1; }
if [ ! -f $W/plantcare.onnx ]; then rm -f $ST/esporta.done; fi
if [ ! -f $W/readers.json ]; then rm -f $ST/readers_web.done; fi
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vANd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vBAd --esperti models/vBAd --uscita-bioclip2 --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vBAd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vBAd app/data/readers.json $W/readers.json
step eval_BA bash -c "RIPRENDI=1 FONTI=$FC THREADS=4 PREDS=$S/preds_BA_carenze.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBA_carenze.json data/processed/manifest_carenze_prova.csv"
step eval_v30 bash -c "RIPRENDI=1 FONTI=$FC THREADS=4 PREDS=$S/preds_v30_carenze.jsonl python3 scripts/giri/eval_web.py $V30 app/data/readers.json $S/evalv30_carenze.json data/processed/manifest_carenze_prova.csv"
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $V30 app/data/readers.json --json $S/prova_utente_BA.json
log "BAweb FINITA"
