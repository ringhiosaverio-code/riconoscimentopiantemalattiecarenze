#!/bin/bash
# Giro AZ sul modello web (14/12/2026): lettori di models/vAZd (riquadri d'angolo in addestramento) con gli esperti
# BioCLIP 2, esportati come la v30 (AW). Stesse misure di AW sul modello quantizzato (si confronta con evalAW_*), poi la
# lettura a riquadri come nell'app (scripts/giri/riquadri_app.py) per la v30 e per AZ, e le simulazioni della domanda
# dai riquadri (malattie §36, insetti §46). Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src PLANTNET_FEATS=features_plantnet_sintomi_224 HF_HUB_OFFLINE=1
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAZweb; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAZ; V30=/dev/shm/m28.onnx  # m28.onnx: il modello dell'app rifatto dalle parti (ora la v30)
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
bash scripts/giri/ripristina_shm.sh || exit 1
if [ ! -f $W/plantcare.onnx ]; then rm -f $ST/esporta.done; fi  # /dev/shm si svuota a ogni riavvio
if [ ! -f $W/readers.json ]; then rm -f $ST/readers_web.done; fi
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vANd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAZd --esperti models/vAZd --uscita-bioclip2 --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vAZd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vAZd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $V30 app/data/readers.json --json $S/prova_utente_AZ.json
step eval_AVprova bash -c "SINONIMI=1 THREADS=3 FONTI=afidi_agrumi PREDS=$S/preds_AZ_AVprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_AVprova.json $S/manifest_AV_prova.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=3 PREDS=$S/preds_AZ_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_sane bash -c "FONTI=sane_inat SINONIMI=1 THREADS=3 PREDS=$S/preds_AZ_sane.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_sane.json $S/manifest_sane_prova.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=3 PREDS=$S/preds_AZ_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_colture.json data/processed/manifest_banco_colture.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=3 PREDS=$S/preds_AZ_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=3 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_Z bash -c "RIPRENDI=1 SINONIMI=1 THREADS=4 PREDS=$S/preds_AZ_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAZ_Zs.json data/processed/manifest_v2_Z.csv"
step riq_AZ bash -c "THREADS=3 python3 scripts/giri/riquadri_app.py $W/plantcare.onnx $S/riqapp_AZ.jsonl @$S/riq_AT_elenco.txt data/prova_utente/*.jpg"
step riq_v30 bash -c "THREADS=3 python3 scripts/giri/riquadri_app.py $V30 $S/riqapp_v30.jsonl @$S/riq_AT_elenco.txt data/prova_utente/*.jpg"
log "AZweb FINITA"
