#!/bin/bash
# Giro AM (11/12/2026): foto di campo delle malattie della vite da iNaturalist (scripts/vite_inat.py: oidio,
# erinosi, marciume nero; vite riconosciuta dal lettore della coltura e scelte a vista; solo train), perché sul banco
# della vite l'oidio era riconosciuto 4 volte su 16 (aveva 18 foto di campo). Si riaddestrano malattie e insetti
# (l'erinosi porta anche l'acaro); la coltura resta quella della v25. Stesse foto di prova della v25, più i banchi e
# le foto dell'utente. Riprendibile. Lettori in models/vAMd; modello web e readers.pt in /dev/shm.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAM; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAM
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step cartelle bash -c 'for d in vAM vAM_distillato; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done; mkdir -p models/vAMd'
step manifest python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AG.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_vite_inat()]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AM.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti vite_inat
step lettori env LETTORI_OUT=vAM python3 scripts/lettori_plantnet.py --teste disease,pest
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vAM_distillato DISTILLA_MAESTRI=disease=models/vAM python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_insetti env DISTILLA_PN=1 DISTILLA_OUT=vAM_distillato DISTILLA_MAESTRI=pest=models/vAM python3 scripts/distilla_lettori.py --teste pest
step salva bash -c "cp models/vAM_distillato/ensemble_{disease,pest}.pt models/vAMd/ && cp models/vAGd/ensemble_plant.pt models/vAMd/ && cp models/vAGd/improve_results.json models/vAMd/"
step temperatura python3 -c "import torch; p='models/vAMd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
# readers.pt (132 MB) e la carenza (non riaddestrata) in /dev/shm: il disco è quasi pieno
step patch_ck bash -c "mkdir -p /dev/shm/vAMd_r/$R && ln -sfn /dev/shm/vAMd_r/$R models/vAMd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAMd_r/ && ln -sf /dev/shm/vAMd_r/ensemble_deficiency.pt models/vAMd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAMd/$R/readers.pt' models/vAMd && cp 'models/vM/$R/report.json' models/vAMd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAMd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAMd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2"
step readers_web python3 $S/prepara_readers.py models/vAMd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAG/plantcare.onnx /dev/shm/webAG/readers.json --json $S/prova_utente_AM.json
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AM_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAM_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AM_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAM_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AM_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAM_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AM_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAM_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAM_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step ripristina_manifest cp data/processed/manifest_v2_AG.csv data/processed/manifest_v2.csv
log "AM FINITA"
