#!/bin/bash
# Giro AV (13/12/2026): agrumi in campo con colonie piccole di afidi, cocciniglie, cotonello e aleurodidi, con poca
# melata e poca fumaggine (scripts/import_afidi_agrumi.py, controllate a vista: configs/verificate_AV.json, fonte
# afidi_agrumi). I lettori di malattie e insetti della v28 (models/vATd, BioCLIP 2) si aggiornano come in AO e AP
# (0,8 all'etichetta e 0,2 alla v28 sulle foto nuove, imitazione della v28 sulle altre); coltura e carenze della v28.
# Stesse prove di AT, più le foto di prova nuove (un autore su dieci) misurate anche con la v28. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAV; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAV
V28=/dev/shm/m28.onnx
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
# readers.pt e carenze della v26 stanno in /dev/shm: dopo un riavvio si rifanno (rapido)
if [ ! -f "models/vANd/$R/readers.pt" ]; then
  mkdir -p /dev/shm/vANd_r/$R && ln -sfn /dev/shm/vANd_r/$R models/vANd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vANd_r/ \
  && ln -sf /dev/shm/vANd_r/ensemble_deficiency.pt models/vANd/ensemble_deficiency.pt \
  && python3 scripts/giri/patch_ck.py "models/vM/$R/readers.pt" "models/vANd/$R/readers.pt" models/vANd && cp "models/vM/$R/report.json" models/vANd/$R/ || exit 1
fi
# modello della v28 (pubblicato): si ricompone dalle parti dell'app se manca
if [ ! -f "$V28" ]; then
  python3 -c "
import json; p = json.load(open('app/model/parti.json'))
open('$V28', 'wb').write(b''.join(open('app/model/' + x, 'rb').read() for x in p['parti']))" || exit 1
fi
step manifest python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AM.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_afidi_agrumi()]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))
w = csv.DictWriter(open('$S/manifest_AV_prova.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows([r for r in b if r['split'] == 'test']); print('prova', sum(r['split'] == 'test' for r in b))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AV.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip2 python3 scripts/estrai_bioclip2.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti afidi_agrumi
step aggiorna python3 scripts/aggiorna_lettori.py --base models/vATd --maestro-nuovo etichetta --fonti afidi_agrumi --manifest data/processed/manifest_v2_AV.csv --out models/vAVd --teste disease,pest --bioclip features_bioclip2_224
step salva bash -c "cp models/vATd/ensemble_{plant,deficiency}.pt models/vATd/spinta_coltura.json models/vATd/improve_results.json models/vAVd/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vANd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAVd --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vAVd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vAVd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $V28 app/data/readers.json --json $S/prova_utente_AV.json
step eval_AV_v28 bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_v28_AVprova.jsonl python3 scripts/giri/eval_web.py $V28 app/data/readers.json $S/evalv28_AVprova.json $S/manifest_AV_prova.csv"
step eval_AV bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AV_AVprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV_AVprova.json $S/manifest_AV_prova.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AV_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AV_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV_Zs.json data/processed/manifest_v2_Z.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AV_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV_colture.json data/processed/manifest_banco_colture.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AV_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAV_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
log "AV FINITA"
