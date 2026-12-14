#!/bin/bash
# Giro AY (14/12/2026, idea 5): auto-addestramento. Foto di colture del Sud (e del Mediterraneo dove al Sud mancano)
# senza diagnosi (scripts/import_pseudo_sud.py): il modello v29 + esperti AW (models/vAWd), con la coltura vera,
# dà la malattia solo dove è sicurissimo (>= 0,9; scripts/pseudo_etichette.py). Si aggiorna solo il lettore delle
# malattie (peso 0,5 alle foto nuove), gli esperti restano quelli di AW con il peso scelto di nuovo sulla
# validazione. Misura rapida sui lettori, anche sulle piante sane del Sud (falsi allarmi, §41). Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src HF_HUB_OFFLINE=1
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAY; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step aspetta_foto bash -c "until grep -q 'FATTO import pseudo_sud' /home/user/pseudo_sud.log && [ ! -e /home/user/stessa_pianta.lock ]; do sleep 30; done"  # stessa_pianta.lock: estrazione delle foto della stessa pianta in corso (scrive la stessa cache BioCLIP 2)
step elenco python3 scripts/pseudo_etichette.py elenco
step caratteristiche bash scripts/giri/caratteristiche_AZ.sh data/processed/_pseudo_sud_feat.csv pseudo_sud
step etichetta python3 scripts/pseudo_etichette.py etichetta models/vAWd 0.9
step manifest python3 -c "
import csv
a = list(csv.DictReader(open('data/processed/manifest_v2_AV.csv', encoding='utf-8')))
b = list(csv.DictReader(open('data/processed/pseudo_sud_train.csv', encoding='utf-8')))
w = csv.DictWriter(open('data/processed/manifest_v2_AY.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step aggiorna python3 scripts/aggiorna_lettori.py --base models/vAWd --maestro-nuovo etichetta --fonti pseudo_sud --manifest data/processed/manifest_v2_AY.csv --out models/vAYd --teste disease --bioclip features_bioclip2_224 --ripeti 0 --peso-nuove 0.5
step copia bash -c "for f in ensemble_pest.pt ensemble_plant.pt ensemble_deficiency.pt spinta_coltura.json improve_results.json esperti_disease.pt esperti_pest.pt; do [ -e models/vAYd/\$f ] || cp models/vAWd/\$f models/vAYd/; done"
step pesi_esperti python3 scripts/esperti_lettori.py --base models/vAYd --manifest data/processed/manifest_v2_AV.csv --out models/vAYd --teste disease
step misura python3 scripts/valuta_lettori.py models/vAWd models/vAYd --teste disease --extra $S/manifest_sane_prova.csv --extra $S/manifest_AV_prova.csv --extra data/processed/manifest_banco_agrumi.csv --json $S/valuta_AY.json
log "AY FINITA"
