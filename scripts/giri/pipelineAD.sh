#!/bin/bash
# Giro AD (06/12/2026): correzione del giro AC (docs/miglioramento.md §28).
# - le 9 colture nuove entrano davvero nel lettore della coltura (in AC il lettore teneva solo le colture del giro T);
# - marciume molle batterico (Pectobacterium) e Ralstonia escono: in AC riconosciuti solo al 26% (soglia 75%);
# - lettore degli insetti: quello di AC (insetti nuovi riconosciuti al 95%), salvato in models/vACd_insetti.
# Stesse foto e stesse caratteristiche di AC; si riaddestrano malattie e coltura.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAD; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
step cartelle bash -c 'for d in vAD vAD_distillato vADd; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done'
step manifest python3 -c "
import csv
rows = list(csv.DictReader(open('data/processed/manifest_v2_AC.csv', encoding='utf-8')))
via = {'bw:pectobacterium_carotovorum', 'bw:ralstonia_solanacearum'}
rows = [r for r in rows if r['disease'] not in via]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(rows[0]))
w.writeheader(); w.writerows(rows); print(len(rows))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AD.csv
step lettori env LETTORI_OUT=vAD python3 scripts/lettori_plantnet.py --teste disease,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vAD_distillato DISTILLA_MAESTRI=disease=models/vAD python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_coltura env DISTILLA_PN=1 DISTILLA_OUT=vAD_distillato DISTILLA_MAESTRI=plant=models/vAD python3 scripts/distilla_lettori.py --teste plant
step checkpoint bash -c "mkdir -p models/vADd/$R && cp models/vAD_distillato/ensemble_{disease,plant}.pt models/vADd/ && cp models/vACd_insetti/ensemble_pest.pt models/vADd/ && cp models/vYd/ensemble_deficiency.pt models/vADd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vADd/$R/readers.pt' models/vADd && cp 'models/vM/$R/report.json' models/vADd/$R/ && cp models/vYd/improve_results.json models/vADd/"
step temperatura python3 -c "import torch; p='models/vADd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
step esporta bash -c "mkdir -p /dev/shm/webAD $S/webAD && python3 scripts/export_web_model.py --checkpoint 'models/vADd/$R/readers.pt' --out /dev/shm/webAD/plantcare.onnx --ensemble-dir models/vADd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && cp /dev/shm/webAD/plantcare.onnx $S/webAD/ && rm -rf /dev/shm/webAD"
step readers_web python3 $S/prepara_readers.py models/vADd app/data/readers.json $S/webAD/readers.json
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AD_Zs.jsonl python3 scripts/giri/eval_web.py $S/webAD/plantcare.onnx $S/webAD/readers.json $S/evalAD_Zs.json data/processed/manifest_v2_Z.csv"
step nuove_prova python3 -c "
import csv
rows = list(csv.DictReader(open('data/processed/manifest_AC_nuove.csv')))
via = {'bw:pectobacterium_carotovorum', 'bw:ralstonia_solanacearum'}
rows = [r for r in rows if r['disease'] not in via]
w = csv.DictWriter(open('data/processed/manifest_AD_nuove.csv', 'w', newline=''), fieldnames=list(rows[0]))
w.writeheader(); w.writerows(rows); print(len(rows))"
step eval_nuove_AD bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AD_nuove.jsonl python3 scripts/giri/eval_web.py $S/webAD/plantcare.onnx $S/webAD/readers.json $S/evalAD_nuove.json data/processed/manifest_AD_nuove.csv"
step prova_utente python3 scripts/prova_utente.py $S/webAD/plantcare.onnx $S/webAD/readers.json --base $S/webFT3/plantcare.onnx $S/webFT3/readers.json --json $S/prova_utente_AD.json
log "AD FINITA"
