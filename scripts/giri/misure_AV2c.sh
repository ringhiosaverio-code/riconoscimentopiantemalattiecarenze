#!/bin/bash
# Giro AV2c: misure complete (come AT) del modello con il solo lettore degli insetti aggiornato.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAV2c; V28=/dev/shm/m28.onnx
log() { echo "[$(date -u +%H:%M)] $*"; }
set -e
log prova_AV_v28; SINONIMI=1 THREADS=3 FONTI=afidi_agrumi PREDS=$S/preds_v28_AVprova.jsonl python3 scripts/giri/eval_web.py $V28 app/data/readers.json $S/evalv28_AVprova.json $S/manifest_AV_prova.csv
log prova_AV; SINONIMI=1 THREADS=3 FONTI=afidi_agrumi PREDS=$S/preds_AV2c_AVprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV2c_AVprova.json $S/manifest_AV_prova.csv
log AF; SINONIMI=1 THREADS=3 PREDS=$S/preds_AV2c_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV2c_AFprova.json data/processed/manifest_AF_prova.csv
log ritagli; SINONIMI=1 THREADS=3 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV2c_ritagli.json data/processed/manifest_AE_ritagli_prova.csv
log colture; SINONIMI=1 THREADS=3 PREDS=$S/preds_AV2c_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV2c_colture.json data/processed/manifest_banco_colture.csv
log Z; SINONIMI=1 THREADS=3 PREDS=$S/preds_AV2c_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV2c_Zs.json data/processed/manifest_v2_Z.csv
log "MISURE AV2c FINITE"
