#!/bin/bash
# Giro AE (09/12/2026): ritagli ingranditi (scripts/giri/ritagli_AE.py) di fumaggine, cocciniglie, cocciniglia
# rossa, macchia grassa, 13 specie di cocciniglie e agrumi sani, dalle sole foto di addestramento del giro AD.
# Stesse foto di prova della v22; in più si misura il riconoscimento sui ritagli delle foto di prova.
# Si riaddestrano malattie, insetti e coltura. Riprendibile. I lettori finali restano sul disco (models/vAEd);
# il modello web e readers.pt in /dev/shm (si rifanno con i passi patch_ck ed esporta dopo un riavvio).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAE; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAE
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step aspetta_ritagli bash -c "while pgrep -f \"python3 scripts/giri/[r]itagli_AE.py\" >/dev/null; do sleep 60; done"
step ritagli python3 scripts/giri/ritagli_AE.py $S/webAD/plantcare.onnx $S/webAD/readers.json
step cartelle bash -c 'for d in vAE vAE_distillato; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done; mkdir -p models/vAEd'
step manifest python3 -c "
import csv
a = list(csv.DictReader(open('data/processed/manifest_v2_AD.csv', encoding='utf-8')))
b = list(csv.DictReader(open('data/processed/ritagli_AE_train.csv', encoding='utf-8')))
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AE.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti ritagli
step lettori env LETTORI_OUT=vAE python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vAE_distillato DISTILLA_MAESTRI=disease=models/vAE python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vAE_distillato DISTILLA_MAESTRI=pest=models/vAE,plant=models/vAE python3 scripts/distilla_lettori.py --teste pest,plant
step salva bash -c "cp models/vAE_distillato/ensemble_{disease,pest,plant}.pt models/vAEd/ && cp models/vYd/improve_results.json models/vAEd/"
step temperatura python3 -c "import torch; p='models/vAEd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
# readers.pt (132 MB) e la carenza (non riaddestrata) in /dev/shm: il disco è quasi pieno
step patch_ck bash -c "mkdir -p /dev/shm/vAEd_r/$R && ln -sfn /dev/shm/vAEd_r/$R models/vAEd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAEd_r/ && ln -sf /dev/shm/vAEd_r/ensemble_deficiency.pt models/vAEd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAEd/$R/readers.pt' models/vAEd && cp 'models/vM/$R/report.json' models/vAEd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAEd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAEd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2"
step readers_web python3 $S/prepara_readers.py models/vAEd app/data/readers.json $W/readers.json
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AE_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAE_Zs.json data/processed/manifest_v2_Z.csv"
step eval_ritagli_v22 bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $S/webAD/plantcare.onnx $S/webAD/readers.json $S/evalAD_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_ritagli_AE bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAE_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_nuove_AE bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAE_nuove.json data/processed/manifest_AD_nuove.csv"
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $S/webAD/plantcare.onnx $S/webAD/readers.json --json $S/prova_utente_AE.json
log "AE FINITA"
