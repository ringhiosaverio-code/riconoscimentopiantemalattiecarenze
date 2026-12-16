#!/bin/bash
# Giro BC (16/12/2026): cancro gommoso delle cucurbitacee. Su Bugwood il fungo è sotto il nome attuale,
# Stagonosporopsis cucurbitacearum (configs/bugwood.yaml): 231 foto, 172 tenute dopo il controllo a vista
# (configs/verificate_BC.json) su anguria, melone, cetriolo e zucchina di 12 autori. La classe bw:didymella_bryoniae
# aveva 16 foto di prova e nessuna di addestramento (mai riconosciuta). Il lettore delle malattie del giro BB
# (models/vBBd) si aggiorna con l'ultimo strato allargato alla classe (scripts/aggiorna_lettori.py --esperti
# --percorsi) -> models/vBCd; gli altri lettori come la v32. Misure sulle stesse prove del giro BB, confronto con BB.
# Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src HF_HUB_OFFLINE=1 PLANTNET_FEATS=features_plantnet_sintomi_224
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateBC; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webBC; WBB=/dev/shm/webBB
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
CK=/dev/shm/vBCd_r/readers.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
[ -f models/vBCd/ensemble_disease.pt ] && [ -f models/vBCd/esperti_disease.pt ] || { log "ERRORE manca models/vBCd"; exit 1; }
[ -f $WBB/plantcare.onnx ] || { log "ERRORE manca il modello web BB: rilanciare pipelineBB.sh"; exit 1; }
bash scripts/giri/ripristina_shm.sh || { log "ERRORE ripristina"; exit 1; }
if [ ! -f $W/plantcare.onnx ]; then rm -f $ST/esporta.done; fi
if [ ! -f $W/readers.json ]; then rm -f $ST/readers_web.done; fi
for f in ensemble_plant.pt ensemble_deficiency.pt ensemble_pest.pt esperti_pest.pt spinta_coltura.json; do
  [ -f models/vBCd/$f ] || ln models/vBBd/$f models/vBCd/$f || exit 1
done
if [ ! -f $CK ]; then mkdir -p /dev/shm/vBCd_r && python3 scripts/giri/patch_ck.py "models/vANd/$R/readers.pt" $CK models/vBCd || exit 1; fi
step manifest_prova python3 -c "
import csv
a = list(csv.DictReader(open('data/processed/manifest_v2_BC.csv', encoding='utf-8')))
b = [r for r in a if r['disease'] == 'bw:didymella_bryoniae' and r['split'] != 'train']
w = csv.DictWriter(open('$S/manifest_BC_prova.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(b); print('prova', len(b))"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint $CK --out $W/plantcare.onnx --ensemble-dir models/vBCd --esperti models/vBCd --uscita-bioclip2 --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vBCd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vBCd $WBB/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $WBB/plantcare.onnx $WBB/readers.json --json $S/prova_utente_BC.json
step eval_BC bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_BCprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_BCprova.json $S/manifest_BC_prova.csv"
step eval_BC_BB bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_BCprova.jsonl python3 scripts/giri/eval_web.py $WBB/plantcare.onnx $WBB/readers.json $S/evalBB_BCprova.json $S/manifest_BC_prova.csv"
step eval_BBprova bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_BBprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_BBprova.json $S/manifest_BB_prova.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_sane bash -c "FONTI=sane_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_sane.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_sane.json $S/manifest_sane_prova.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_AVprova bash -c "SINONIMI=1 THREADS=4 FONTI=afidi_agrumi PREDS=$S/preds_BC_AVprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_AVprova.json $S/manifest_AV_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_Z bash -c "RIPRENDI=1 SINONIMI=1 THREADS=4 PREDS=$S/preds_BC_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBC_Zs.json data/processed/manifest_v2_Z.csv"
log "BC FINITA"
