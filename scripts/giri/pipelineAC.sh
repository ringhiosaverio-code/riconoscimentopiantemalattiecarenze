#!/bin/bash
# Giro AC (06/12/2026): avversità e colture del Sud e della Calabria senza classe nel modello
# (controllo di copertura: docs/classi_mancanti.md, scripts/classi_mancanti.py).
# - insetti e acari nuovi da iNaturalist: tignola della zagara, eriofide delle gemme del nocciolo, cossidi, miridi,
#   nottue, geometridi, tortricidi, antonomo (configs/quiz_calabria.yaml);
# - malattie nuove, foto scelte a vista (configs/verificate_AC.json): cancro da Cytospora, marciume molle batterico
#   (Pectobacterium), avvizzimento batterico e marciume bruno della patata (Ralstonia, da quarantena);
# - colture nuove del lettore della coltura: finocchio, melone, cocomero, fagiolo, fava, pisello, cicoria, rucola,
#   asparago (scripts/import_inat_colture.py).
# Base: manifest del giro AB (v21 + mine e fumaggine scelte a vista); le righe esistenti non cambiano, quindi il
# confronto con la v21 è sulle stesse foto di prova. Si riaddestrano malattie, insetti e coltura. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAC; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
# le cache delle caratteristiche non si toccano mentre AB addestra e valuta
step aspetta_AB bash -c 'until grep -q "AB FINITA\|ERRORE" /home/user/pipelineAB.log; do sleep 60; done'
step aspetta_colture bash -c 'until grep -q "COLTURE AC FINITE" /home/user/scarica_colture_AC.log; do sleep 60; done'
step cartelle bash -c 'for d in vAC vAC_distillato vACd; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done'
step manifest cp data/processed/manifest_v2_AB.csv data/processed/manifest_v2.csv
step righe python3 scripts/giri/righe_AC.py data/processed/manifest_v2.csv
step correzioni python3 -c "from plantcare.data.importers import applica_correzioni; print(applica_correzioni())"
step sinonimi python3 -c "from plantcare.data.importers import applica_sinonimi; print(applica_sinonimi())"
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti inat_calabria,bugwood,inat_colture
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AC.csv
step lettori env LETTORI_OUT=vAC python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vAC_distillato DISTILLA_MAESTRI=disease=models/vAC python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vAC_distillato DISTILLA_MAESTRI=pest=models/vAC,plant=models/vAC python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vACd/$R && cp models/vAC_distillato/ensemble_{disease,pest,plant}.pt models/vACd/ && cp models/vYd/ensemble_deficiency.pt models/vACd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vACd/$R/readers.pt' models/vACd && cp 'models/vM/$R/report.json' models/vACd/$R/ && cp models/vYd/improve_results.json models/vACd/"
step temperatura python3 -c "import torch; p='models/vACd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
step esporta bash -c "mkdir -p /dev/shm/webAC $S/webAC && python3 scripts/export_web_model.py --checkpoint 'models/vACd/$R/readers.pt' --out /dev/shm/webAC/plantcare.onnx --ensemble-dir models/vACd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && cp /dev/shm/webAC/plantcare.onnx $S/webAC/ && rm -rf /dev/shm/webAC"
step readers_web python3 $S/prepara_readers.py models/vACd app/data/readers.json $S/webAC/readers.json
# 1) stesse foto di prova della v21 (manifest di Z); 2) foto nuove di prova e validazione (le classi nuove hanno
#    poche foto di prova: per misurarle si usano anche quelle di validazione, che non entrano nell'addestramento)
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AC_Zs.jsonl python3 scripts/giri/eval_web.py $S/webAC/plantcare.onnx $S/webAC/readers.json $S/evalAC_Zs.json data/processed/manifest_v2_Z.csv"
step nuove_prova python3 -c "
import csv
rows = list(csv.DictReader(open('data/processed/manifest_v2_AC.csv')))
ab = {(r['path'], r['source']) for r in csv.DictReader(open('data/processed/manifest_v2_AB.csv'))}
new = [dict(r, split='test') for r in rows if r['split'] in ('test', 'val') and (r['path'], r['source']) not in ab]
w = csv.DictWriter(open('data/processed/manifest_AC_nuove.csv', 'w', newline=''), fieldnames=list(rows[0]))
w.writeheader(); w.writerows(new); print(len(new))"
step eval_nuove_AC bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AC_nuove.jsonl python3 scripts/giri/eval_web.py $S/webAC/plantcare.onnx $S/webAC/readers.json $S/evalAC_nuove.json data/processed/manifest_AC_nuove.csv"
step prova_utente python3 scripts/prova_utente.py $S/webAC/plantcare.onnx $S/webAC/readers.json --base $S/webFT3/plantcare.onnx $S/webFT3/readers.json --json $S/prova_utente_AC.json
log "AC FINITA"
