#!/bin/bash
# Giro AO (11/12/2026): foto di campo di iNaturalist per le malattie del Sud più sbagliate dalla v26 (muffa grigia,
# Colletotrichum, corineo, Sclerotinia, rogna e occhio di pavone dell'olivo, colpo di fuoco; scripts/sud_inat.py),
# scelte a vista. Come AN, il lettore delle malattie della v26 (models/vANd) si aggiorna invece di riaddestrarsi:
# sulle foto già note imita la v26, sulle nuove impara l'etichetta vera (0,8) più la v26 (0,2), perché un maestro
# riaddestrato non c'è. Insetti, coltura e carenze della v26. Un autore su quattro resta in prova (sud_inat test).
# Stesse prove di AN più la prova sud_inat, per la v26 e per AO. Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAO; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAO
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step elenco python3 scripts/sud_inat.py --elenco $S/sud/decisioni.json
step manifest python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AM.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_sud_inat()]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AO.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti sud_inat
step aggiorna python3 scripts/aggiorna_lettori.py --base models/vANd --maestro-nuovo etichetta --fonti sud_inat --manifest data/processed/manifest_v2_AO.csv --out models/vAOd --teste disease
step salva bash -c "cp models/vANd/ensemble_{plant,pest}.pt models/vAOd/ && cp models/vANd/improve_results.json models/vAOd/"
step patch_ck bash -c "mkdir -p /dev/shm/vAOd_r/$R && ln -sfn /dev/shm/vAOd_r/$R models/vAOd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAOd_r/ && ln -sf /dev/shm/vAOd_r/ensemble_deficiency.pt models/vAOd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAOd/$R/readers.pt' models/vAOd && cp 'models/vM/$R/report.json' models/vAOd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAOd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAOd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2 && rm -f $W/plantcare_fp32.onnx"
step readers_web python3 $S/prepara_readers.py models/vAOd app/data/readers.json $W/readers.json
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAN/plantcare.onnx /dev/shm/webAN/readers.json --json $S/prova_utente_AO.json
step eval_sud_v26 bash -c "FONTI=sud_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_AN_sud.jsonl python3 scripts/giri/eval_web.py /dev/shm/webAN/plantcare.onnx /dev/shm/webAN/readers.json $S/evalAN_sud.json data/processed/manifest_v2_AO.csv"
step eval_sud bash -c "FONTI=sud_inat SINONIMI=1 THREADS=4 PREDS=$S/preds_AO_sud.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAO_sud.json data/processed/manifest_v2_AO.csv"
step eval_colture bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AO_colture.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAO_colture.json data/processed/manifest_banco_colture.csv"
step eval_banco bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AO_banco.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAO_banco.json data/processed/manifest_banco_agrumi.csv"
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AO_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAO_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AO_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAO_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAO_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
log "AO FINITA"
