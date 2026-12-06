#!/bin/bash
# Giro AB (05/12/2026): danni che l'app non riconosceva sulle foto dell'utente.
# - mine serpentine di mosche minatrici (Liriomyza): classe nuova "danno:mine_mosche_minatrici" del lettore delle
#   malattie, 217 foto di iNaturalist e Bugwood scelte a vista (configs/verificate_mine.json);
# - fumaggine di campo: 123 foto di iNaturalist scelte a vista (configs/verificate_fumaggine.json) e foto di
#   insetti della melata su agrumi e olivo con la fumaggine ben visibile (configs/colonie_inat.json).
# Base: manifest della v21 (data/processed/manifest_v2_Z.csv); le righe esistenti non cambiano, quindi il confronto
# con la v21 è sulle stesse foto di prova. Si riaddestra e distilla solo il lettore delle malattie; coltura, insetti
# e carenze restano quelli di Y. Stesso modello web della v21 (ramo riaddestrato + spinta 'sana' 0,2).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAB; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step aspetta_AA bash -c 'until grep -q "AA FINITA\|ERRORE" /home/user/pipelineAA2.log; do sleep 60; done'
step cartelle bash -c 'for d in vAB vAB_distillato vABd; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done'
step manifest cp data/processed/manifest_v2_Z.csv data/processed/manifest_v2.csv
step righe python3 -c "
from plantcare.data import importers as im
print('mine', im.aggiungi_righe([r for r in im.import_danni() if r.disease == 'danno:mine_mosche_minatrici']))
print('fumaggine', im.aggiungi_righe(im.import_fumaggine()))"
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti danni,fumaggine
# foto di insetti della melata con la fumaggine (scelte a vista): classe della fumaggine nel lettore delle malattie
step aspetta_melata bash -c "until [ -f $S/melata_pronta ]; do sleep 30; done"
step colonie python3 -c "from plantcare.data import importers as im; print('colonie', im.aggiorna_colonie())"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AB.csv
step lettori env LETTORI_OUT=vAB python3 scripts/lettori_plantnet.py --teste disease
step distilla env DISTILLA_PN=1 DISTILLA_OUT=vAB_distillato DISTILLA_MAESTRI=disease=models/vAB python3 scripts/distilla_lettori.py --teste disease --allievi 3
step checkpoint bash -c "mkdir -p models/vABd/$R && cp models/vAB_distillato/ensemble_disease.pt models/vABd/ && cp models/vYd/ensemble_{pest,plant,deficiency}.pt models/vABd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vABd/$R/readers.pt' models/vABd && cp 'models/vM/$R/report.json' models/vABd/$R/ && cp models/vYd/improve_results.json models/vABd/"
# temperatura come in Y: 0,7 scelta sulla validazione (docs/miglioramento.md §22)
step temperatura python3 -c "import torch; p='models/vABd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
step esporta bash -c "mkdir -p /dev/shm/webAB $S/webAB && python3 scripts/export_web_model.py --checkpoint 'models/vABd/$R/readers.pt' --out /dev/shm/webAB/plantcare.onnx --ensemble-dir models/vABd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && cp /dev/shm/webAB/plantcare.onnx $S/webAB/ && rm -rf /dev/shm/webAB"
step readers_web python3 $S/prepara_readers.py models/vABd app/data/readers.json $S/webAB/readers.json
# 1) stesse foto di prova della v21 (manifest di Z); 2) foto di prova nuove (mine, fumaggine di campo)
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AB_Zs.jsonl python3 scripts/giri/eval_web.py $S/webAB/plantcare.onnx $S/webAB/readers.json $S/evalAB_Zs.json data/processed/manifest_v2_Z.csv"
step nuove_prova python3 -c "
import csv
rows = list(csv.DictReader(open('data/processed/manifest_v2_AB.csv')))
z = {(r['path'], r['source'], r['disease']) for r in csv.DictReader(open('data/processed/manifest_v2_Z.csv'))}
new = [r for r in rows if r['split'] == 'test' and r['disease'] and (r['path'], r['source'], r['disease']) not in z]
w = csv.DictWriter(open('data/processed/manifest_AB_nuove.csv', 'w', newline=''), fieldnames=list(rows[0]))
w.writeheader(); w.writerows(new); print(len(new))"
step eval_nuove_AB bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AB_nuove.jsonl python3 scripts/giri/eval_web.py $S/webAB/plantcare.onnx $S/webAB/readers.json $S/evalAB_nuove.json data/processed/manifest_AB_nuove.csv"
step eval_nuove_v21 bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_FT3_nuove.jsonl python3 scripts/giri/eval_web.py $S/webFT3/plantcare.onnx $S/webFT3/readers.json $S/evalFT3_nuove.json data/processed/manifest_AB_nuove.csv"
log "AB FINITA"
