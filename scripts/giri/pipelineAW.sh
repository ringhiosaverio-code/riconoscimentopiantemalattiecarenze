#!/bin/bash
# Giro AW (13/12/2026): lettori esperti BioCLIP 2 affiancati ai lettori congiunti della v29 (scripts/esperti_lettori.py,
# models/vAWd). Stesse misure di AT/AV2c sul modello web quantizzato, contro la v29 (AV2c) e la v28. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src PLANTNET_FEATS=features_plantnet_sintomi_224 HF_HUB_OFFLINE=1  # modelli già in cache: niente scaricamenti
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAW; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAW; V29=/dev/shm/webAV2c
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
bash scripts/giri/ripristina_shm.sh AV2c || exit 1
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vANd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAWd --esperti models/vAWd --uscita-bioclip2 --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vAWd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vAWd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $V29/plantcare.onnx $V29/readers.json --json $S/prova_utente_AW.json
step eval_AVprova bash -c "SINONIMI=1 THREADS=4 FONTI=afidi_agrumi PREDS=$S/preds_AW_AVprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_AVprova.json $S/manifest_AV_prova.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AW_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_sane bash -c "FONTI=sane_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_AW_sane.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_sane.json $S/manifest_sane_prova.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AW_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_colture.json data/processed/manifest_banco_colture.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AW_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AW_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAW_Zs.json data/processed/manifest_v2_Z.csv"
log "AW FINITA"
