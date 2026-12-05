#!/bin/bash
# Giro AA (05/12/2026): strategia 5, etichette pulite. Le 1.561 foto di train con l'etichetta della malattia
# sospetta (scripts/giri/etichette_sospette.py, predizioni fuori gruppo; controllo a vista a campione) perdono
# solo l'etichetta della malattia. Si riaddestra e distilla solo il lettore delle malattie; coltura, insetti e
# carenze restano quelli di Y. Stesso modello web della v21 (ramo riaddestrato + spinta 'sana' 0,2).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateAA; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step cartelle bash -c 'for d in vAA vAA_distillato vAAd; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done'
step pulizia python3 -c "from plantcare.data.importers import togli_etichette_sospette; print(togli_etichette_sospette())"
step lettori env SELEZIONE_DA=data/processed/manifest_v2_Z.csv LETTORI_OUT=vAA python3 scripts/lettori_plantnet.py --teste disease
step distilla env SELEZIONE_DA=data/processed/manifest_v2_Z.csv DISTILLA_PN=1 DISTILLA_OUT=vAA_distillato DISTILLA_MAESTRI=disease=models/vAA python3 scripts/distilla_lettori.py --teste disease --allievi 3
step checkpoint bash -c "mkdir -p models/vAAd/$R && cp models/vAA_distillato/ensemble_disease.pt models/vAAd/ && cp models/vYd/ensemble_{pest,plant,deficiency}.pt models/vAAd/ && python3 scripts/giri/allinea_classi.py models/vAAd/ensemble_disease.pt models/vYd/ensemble_disease.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAAd/$R/readers.pt' models/vAAd && cp 'models/vM/$R/report.json' models/vAAd/$R/ && cp models/vYd/improve_results.json models/vAAd/"
# temperatura come in Y: 0,7 scelta sulla validazione (docs/miglioramento.md §22)
step temperatura python3 -c "import torch; p='models/vAAd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
step esporta bash -c "mkdir -p /dev/shm/webAA $S/webAA && python3 scripts/export_web_model.py --checkpoint 'models/vAAd/$R/readers.pt' --out /dev/shm/webAA/plantcare.onnx --ensemble-dir models/vAAd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && cp /dev/shm/webAA/plantcare.onnx $S/webAA/ && rm -rf /dev/shm/webAA && cp $S/webFT3/readers.json $S/webAA/readers.json"
step eval bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AA_Zs.jsonl python3 scripts/giri/eval_web.py $S/webAA/plantcare.onnx $S/webAA/readers.json $S/evalAA_Zs.json data/processed/manifest_v2_Z.csv"
log "AA FINITA"
