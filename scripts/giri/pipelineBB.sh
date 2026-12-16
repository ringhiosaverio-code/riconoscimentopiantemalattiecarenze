#!/bin/bash
# Giro BB (16/12/2026): danni del Disciplinare visti senza l'insetto (scripts/danni_inat.py, configs/verificate_BB.json):
# classe nuova "danno:mosca_olive" (olive punte, fori di uscita, gallerie) e mine e frutti bucati della Tuta in campo
# (classe tomato_leafminer_damage, prima quasi solo foto di serra di agml_tuta). Il lettore delle malattie della v31
# (models/vBAd: allievi ed esperti BioCLIP 2) si aggiorna come in AN/AV, con l'ultimo strato allargato alla classe
# nuova (scripts/aggiorna_lettori.py --esperti --percorsi) -> models/vBBd; gli altri lettori sono quelli della v31.
# Modello web, readers.json e misure sulle stesse prove della v30/v31 (evalAW_*), più le foto di prova e validazione
# dei due danni (manifest_BB_prova.csv), misurate anche con la v31. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src HF_HUB_OFFLINE=1 PLANTNET_FEATS=features_plantnet_sintomi_224
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateBB; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webBB; V31=/dev/shm/m28.onnx
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
CK=/dev/shm/vBBd_r/readers.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
bash scripts/giri/ripristina_shm.sh || { log "ERRORE ripristina"; exit 1; }
if [ ! -f $W/plantcare.onnx ]; then rm -f $ST/esporta.done; fi
if [ ! -f $W/readers.json ]; then rm -f $ST/readers_web.done; fi
# lettori della v31 che non cambiano: collegamenti fisici (stessi file)
for f in ensemble_plant.pt ensemble_deficiency.pt ensemble_pest.pt esperti_pest.pt spinta_coltura.json; do
  [ -f models/vBBd/$f ] || ln models/vBAd/$f models/vBBd/$f || exit 1
done
if [ ! -f $CK ]; then mkdir -p /dev/shm/vBBd_r && python3 scripts/giri/patch_ck.py "models/vANd/$R/readers.pt" $CK models/vBBd || exit 1; fi
step manifest_prova python3 -c "
import csv
a = list(csv.DictReader(open('data/processed/manifest_v2_BB.csv', encoding='utf-8')))
b = [r for r in a if r['disease'] in ('danno:mosca_olive', 'tomato_leafminer_damage') and r['split'] != 'train']
w = csv.DictWriter(open('$S/manifest_BB_prova.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(b); print('prova', len(b))"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint $CK --out $W/plantcare.onnx --ensemble-dir models/vBBd --esperti models/vBBd --uscita-bioclip2 --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 --spinta-coltura models/vBBd/spinta_coltura.json && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vBBd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $V31 app/data/readers.json --json $S/prova_utente_BB.json
step eval_BB bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_BBprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_BBprova.json $S/manifest_BB_prova.csv"
step eval_BB_v31 bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_v31_BBprova.jsonl python3 scripts/giri/eval_web.py $V31 app/data/readers.json $S/evalv31_BBprova.json $S/manifest_BB_prova.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_sane bash -c "FONTI=sane_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_sane.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_sane.json $S/manifest_sane_prova.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_AVprova bash -c "SINONIMI=1 THREADS=4 FONTI=afidi_agrumi PREDS=$S/preds_BB_AVprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_AVprova.json $S/manifest_AV_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step eval_Z bash -c "RIPRENDI=1 SINONIMI=1 THREADS=4 PREDS=$S/preds_BB_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalBB_Zs.json data/processed/manifest_v2_Z.csv"
log "BB FINITA"
