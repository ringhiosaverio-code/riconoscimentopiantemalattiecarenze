#!/bin/bash
# Giro AL (11/12/2026): come AK, ma il voto delle foto di campo più simili è una spinta sul logaritmo delle
# probabilità (peso 0,5) e non una media 0,65/0,35, che rendeva il modello troppo prudente (ECE 6,4%).
# Prima le foto dell'utente e i banchi, poi il test Z. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAL; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAL
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
# readers.pt e la carenza della v25 in /dev/shm (persi a ogni riavvio del container: si rifanno)
step patch_ck_AG bash -c "[ -f models/vAGd/$R/readers.pt ] || { mkdir -p /dev/shm/vAGd_r/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAGd_r/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAGd/$R/readers.pt' models/vAGd && cp 'models/vM/$R/report.json' models/vAGd/$R/; }"
step webAG bash -c "[ -f /dev/shm/webAG/plantcare.onnx ] || { mkdir -p /dev/shm/webAG && cat app/model/plantcare.onnx.{0,1,2,3,4,5} > /dev/shm/webAG/plantcare.onnx && cp app/data/readers.json /dev/shm/webAG/; }"
step banca bash -c "[ -f /dev/shm/viciniAK/vicini_disease.npz ] || python3 scripts/banca_vicini.py models/vAGd /dev/shm/viciniAK disease"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAGd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAGd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --vicini /dev/shm/viciniAK && cp app/data/readers.json $W/readers.json"
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAG/plantcare.onnx /dev/shm/webAG/readers.json --json $S/prova_utente_AL.json
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AL_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAL_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AL_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAL_colture.json data/processed/manifest_banco_colture.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AL_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAL_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AL_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAL_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAL_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
log "AL FINITA"
