#!/bin/bash
# Giro AP (12/12/2026): esempi difficili di piante sane (scripts/sane_inat.py): pomodoro, agrumi, vite, peperone e
# melanzana sane da iNaturalist che la v26 dava per malate, controllate a vista. Il lettore delle malattie della v26
# (models/vANd) si aggiorna come in AO (0,8 all'etichetta "pianta sana" e 0,2 alla v26 sulle foto nuove, imitazione
# della v26 sulle altre). Insetti, coltura e carenze della v26. Un autore su quattro resta in prova (sane_inat test).
# Stesse prove di AO. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAP; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAP
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step elenco python3 scripts/sane_inat.py --elenco $S/sane/decisioni.json
step manifest python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AM.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_sane_inat()]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AP.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti sane_inat
step aggiorna python3 scripts/aggiorna_lettori.py --base models/vANd --maestro-nuovo etichetta --fonti sane_inat --manifest data/processed/manifest_v2_AP.csv --out models/vAPd --teste disease
step salva bash -c "cp models/vANd/ensemble_{plant,pest}.pt models/vAPd/ && cp models/vANd/improve_results.json models/vAPd/"
step patch_ck bash -c "mkdir -p /dev/shm/vAPd_r/$R && ln -sfn /dev/shm/vAPd_r/$R models/vAPd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAPd_r/ && ln -sf /dev/shm/vAPd_r/ensemble_deficiency.pt models/vAPd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAPd/$R/readers.pt' models/vAPd && cp 'models/vM/$R/report.json' models/vAPd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAPd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAPd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vAPd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAN/plantcare.onnx /dev/shm/webAN/readers.json --json $S/prova_utente_AP.json
step eval_sane_v26 bash -c "FONTI=sane_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_AN_sane.jsonl python3 scripts/giri/eval_web.py /dev/shm/webAN/plantcare.onnx /dev/shm/webAN/readers.json $S/evalAN_sane.json data/processed/manifest_v2_AP.csv"
step eval_sane bash -c "FONTI=sane_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_AP_sane.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAP_sane.json data/processed/manifest_v2_AP.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AP_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAP_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AP_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAP_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AP_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAP_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AP_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAP_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAP_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
log "AP FINITA"
