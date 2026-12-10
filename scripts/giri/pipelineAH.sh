#!/bin/bash
# Giro AH (10/12/2026): fumaggine vera trapiantata su foglie sane di agrumi in campo (scripts/trapianti_AH.py,
# 217 foto, solo train, peso 1). Stesse foto di prova della v25. Si riaddestrano malattie e coltura; il lettore
# degli insetti resta quello della v25 (le foto nuove non hanno insetti). Riprendibile. Lettori in models/vAHd;
# il modello web e readers.pt in /dev/shm (si rifanno con i passi patch_ck ed esporta dopo un riavvio).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAH; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAH
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step cartelle bash -c 'for d in vAH vAH_distillato; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done; mkdir -p models/vAHd'
step manifest python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AG.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_trapianti_ah()]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AH.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti trapianti_AH
step lettori env LETTORI_OUT=vAH python3 scripts/lettori_plantnet.py --teste disease,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vAH_distillato DISTILLA_MAESTRI=disease=models/vAH python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_coltura env DISTILLA_PN=1 DISTILLA_OUT=vAH_distillato DISTILLA_MAESTRI=plant=models/vAH python3 scripts/distilla_lettori.py --teste plant
step salva bash -c "cp models/vAH_distillato/ensemble_{disease,plant}.pt models/vAHd/ && cp models/vAGd/ensemble_pest.pt models/vAHd/ && cp models/vAGd/improve_results.json models/vAHd/"
step temperatura python3 -c "import torch; p='models/vAHd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
# readers.pt (132 MB) e la carenza (non riaddestrata) in /dev/shm: il disco è quasi pieno
step patch_ck bash -c "mkdir -p /dev/shm/vAHd_r/$R && ln -sfn /dev/shm/vAHd_r/$R models/vAHd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAHd_r/ && ln -sf /dev/shm/vAHd_r/ensemble_deficiency.pt models/vAHd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAHd/$R/readers.pt' models/vAHd && cp 'models/vM/$R/report.json' models/vAHd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAHd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAHd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2"
step readers_web python3 $S/prepara_readers.py models/vAHd app/data/readers.json $W/readers.json
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AH_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAH_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AH_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAH_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAH_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAG/plantcare.onnx /dev/shm/webAG/readers.json --json $S/prova_utente_AH.json
log "AH FINITA"
