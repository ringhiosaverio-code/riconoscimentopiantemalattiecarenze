#!/bin/bash
# Giro AZ (14/12/2026, idea 6): lettura per parti anche in addestramento. Riquadri d'angolo delle foto di campo di
# tutte le classi (scripts/giri/ritagli_AZ.py), scelti dai lettori della v29 + esperti AW (models/vAWd) dove la
# classe della foto è fra le prime 3 con almeno 0,2. I lettori congiunti si aggiornano come in AO e AV
# (aggiorna_lettori: 0,8 all'etichetta e 0,2 al maestro sui riquadri, imitazione della v29 sulle altre foto); gli
# esperti BioCLIP 2 restano quelli di AW e il loro peso si sceglie di nuovo sulla validazione. Misura rapida sui
# lettori (scripts/valuta_lettori.py) prima di decidere se esportare il modello web. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src HF_HUB_OFFLINE=1
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAZ; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step caratteristiche bash scripts/giri/caratteristiche_AZ.sh
step scegli python3 scripts/giri/ritagli_AZ.py scegli models/vAWd 0.2
step manifest python3 -c "
import csv
a = list(csv.DictReader(open('data/processed/manifest_v2_AV.csv', encoding='utf-8')))
b = list(csv.DictReader(open('data/processed/ritagli_AZ_train.csv', encoding='utf-8')))
w = csv.DictWriter(open('data/processed/manifest_v2_AZ.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step aggiorna python3 scripts/aggiorna_lettori.py --base models/vAWd --maestro-nuovo etichetta --fonti ritagli_az --manifest data/processed/manifest_v2_AZ.csv --out models/vAZd --teste disease,pest --bioclip features_bioclip2_224 --ripeti 0 --peso-nuove 1
step copia bash -c "for f in ensemble_plant.pt ensemble_deficiency.pt spinta_coltura.json improve_results.json esperti_disease.pt esperti_pest.pt; do [ -e models/vAZd/\$f ] || cp models/vAWd/\$f models/vAZd/; done"
step pesi_esperti python3 scripts/esperti_lettori.py --base models/vAZd --manifest data/processed/manifest_v2_AV.csv --out models/vAZd
step misura python3 scripts/valuta_lettori.py models/vAWd models/vAZd --extra data/processed/manifest_AZ_ritagli_prova.csv --extra $S/manifest_AV_prova.csv --json $S/valuta_AZ.json
log "AZ FINITA"
