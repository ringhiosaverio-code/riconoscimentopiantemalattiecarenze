#!/bin/bash
# Giro AT (12/12/2026): BioCLIP 2 nell'app al posto di BioCLIP (scelta dell'utente). Lettori di malattie e insetti
# su DINOv2-S + EfficientNet + BioCLIP 2 + Pl@ntNet (scripts/lettori_bioclip2.py), coltura e carenze della v26,
# spinta "sana" per coltura rifatta sui lettori nuovi, stesse prove di AQ. Aspetta la fine dell'estrazione delle
# caratteristiche BioCLIP 2 (scripts/estrai_bioclip2.py). Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAT; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAT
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
until grep -q "^FATTO" /home/user/bioclip2.log; do sleep 120; done
step lettori python3 scripts/lettori_bioclip2.py --base models/vANd --manifest data/processed/manifest_v2_AM.csv --out models/vATd
step soglia bash -c "BIOCLIP_FEATS=features_bioclip_224 python3 scripts/confronta_soglia_sana.py --manifest data/processed/manifest_v2_AM.csv v26=models/vANd > $S/soglia_AT_v26.txt && BIOCLIP_FEATS=features_bioclip2_224 python3 scripts/confronta_soglia_sana.py --manifest data/processed/manifest_v2_AM.csv AT=models/vATd > $S/soglia_AT.txt"
step spinta env BIOCLIP_FEATS=features_bioclip2_224 python3 scripts/scegli_spinta_coltura.py --modello models/vATd --manifest data/processed/manifest_v2_AM.csv --out models/vATd/spinta_coltura.json
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vANd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vATd --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vATd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vATd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --json $S/prova_utente_AT.json
step manifest_sane python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AM.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_sane_inat() if r.split == 'test']
w = csv.DictWriter(open('$S/manifest_sane_prova.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(b); print(len(b))"
step eval_sane bash -c "FONTI=sane_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_AT_sane.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAT_sane.json $S/manifest_sane_prova.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AT_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAT_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AT_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAT_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AT_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAT_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AT_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAT_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAT_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
log "AT FINITA"
