#!/bin/bash
# Giro AJ (11/12/2026): come il giro AI (mandarini in campo per il lettore della coltura) ma con peso 0.7 invece
# di 2.0 per le foto di mandarino: con 2.0 arance e limoni finivano sul mandarino (docs/miglioramento.md §35).
# Stesse caratteristiche e stesso manifest del giro AI; si riaddestra solo la coltura. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAJ; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAJ
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step cartelle bash -c 'for d in vAJ vAJ_distillato; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done; mkdir -p models/vAJd'
step manifest_ai cp data/processed/manifest_v2_AI.csv data/processed/manifest_v2.csv
# il manifest è quello del giro AI (manifest_v2_AI.csv, già con i mandarini)
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti mandarini
step lettori env PESO_MANDARINI=0.7 LETTORI_OUT=vAJ python3 scripts/lettori_plantnet.py --teste plant
step distilla_coltura env DISTILLA_PN=1 DISTILLA_OUT=vAJ_distillato DISTILLA_MAESTRI=plant=models/vAJ python3 scripts/distilla_lettori.py --teste plant
step salva bash -c "cp models/vAJ_distillato/ensemble_plant.pt models/vAJd/ && cp models/vAGd/ensemble_{disease,pest}.pt models/vAJd/ && cp models/vAGd/improve_results.json models/vAJd/"
# readers.pt (132 MB) e la carenza (non riaddestrata) in /dev/shm: il disco è quasi pieno
step patch_ck bash -c "mkdir -p /dev/shm/vAJd_r/$R && ln -sfn /dev/shm/vAJd_r/$R models/vAJd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAJd_r/ && ln -sf /dev/shm/vAJd_r/ensemble_deficiency.pt models/vAJd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAJd/$R/readers.pt' models/vAJd && cp 'models/vM/$R/report.json' models/vAJd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAJd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAJd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2"
step readers_web python3 $S/prepara_readers.py models/vAJd app/data/readers.json $W/readers.json
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AJ_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAJ_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AJ_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAJ_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAJ_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AJ_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAJ_banco.json data/processed/manifest_banco_agrumi.csv"
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAG/plantcare.onnx /dev/shm/webAG/readers.json --json $S/prova_utente_AJ.json
log "AJ FINITA"
