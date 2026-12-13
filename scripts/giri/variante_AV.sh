#!/bin/bash
# Giro AV2 (13/12/2026): varianti rapide dell'aggiornamento dei lettori con le foto di afidi_agrumi.
# AV (ripeti 26, peso 3) spostava troppe foto di agrumi verso "colonie di aleurodidi" (banco agrumi 81,2 -> 76,1):
# qui si prova con meno ripetizioni, un tetto per classe e il ripasso delle classi già note che le foto nuove rubano.
# Uso: bash scripts/giri/variante_AV.sh NOME [argomenti in più per aggiorna_lettori.py]
# Misure rapide: foto di validazione di afidi_agrumi (scelta), banco agrumi (guardia), foto dell'utente.
cd /home/user/riconoscimentopiantemalattiecarenze
N=$1; shift
export PYTHONPATH=src PLANTNET_FEATS=features_plantnet_sintomi_224
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/web$N; M=models/v${N}d
V28=/dev/shm/m28.onnx
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
set -e
if [ ! -f $S/manifest_AV_val.csv ]; then  # foto di validazione di afidi_agrumi, come "test" per eval_web.py
  python3 -c "
import csv
r = [x for x in csv.DictReader(open('data/processed/manifest_v2_AV.csv', encoding='utf-8')) if x['source'] == 'afidi_agrumi' and x['split'] == 'val']
for x in r: x['split'] = 'test'
w = csv.DictWriter(open('$S/manifest_AV_val.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(r[0])); w.writeheader(); w.writerows(r); print('val', len(r))"
  SINONIMI=1 THREADS=4 FONTI=afidi_agrumi PREDS=$S/preds_v28_AVval.jsonl python3 scripts/giri/eval_web.py $V28 app/data/readers.json $S/evalv28_AVval.json $S/manifest_AV_val.csv
fi
log "aggiorna $N $*"
python3 scripts/aggiorna_lettori.py --base models/vATd --maestro-nuovo etichetta --fonti afidi_agrumi \
  --manifest data/processed/manifest_v2_AV.csv --out $M --teste disease,pest --bioclip features_bioclip2_224 "$@"
cp models/vATd/ensemble_{plant,deficiency}.pt models/vATd/spinta_coltura.json models/vATd/improve_results.json $M/
for h in disease pest; do [ -f $M/ensemble_$h.pt ] || cp models/vATd/ensemble_$h.pt $M/; done  # testa non aggiornata: quella della v28
log "esporta"
mkdir -p $W
python3 scripts/export_web_model.py --checkpoint "models/vANd/$R/readers.pt" --out $W/plantcare.onnx --ensemble-dir $M \
  --with-pest --bioclip2 --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 \
  --spinta-coltura $M/spinta_coltura.json > /dev/null
rm -f $W/plantcare_fp32.onnx
python3 $S/prepara_readers.py $M app/data/readers.json $W/readers.json
log "misure"
python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base $V28 app/data/readers.json --json $S/prova_utente_$N.json | grep -E "ESITO" || true
SINONIMI=1 THREADS=4 FONTI=afidi_agrumi PREDS=$S/preds_${N}_AVval.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/eval${N}_AVval.json $S/manifest_AV_val.csv
SINONIMI=1 THREADS=4 PREDS=$S/preds_${N}_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/eval${N}_banco.json data/processed/manifest_banco_agrumi.csv
log "VARIANTE $N FINITA"
