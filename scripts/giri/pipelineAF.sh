#!/bin/bash
# Giro AF (09/12/2026): agrumi in campo con cocciniglie, cotonello e fumaggine da iNaturalist, sulla pianta e in
# controluce, verificati a vista (configs/verificate_AF.json, scripts/giri/verificate_AF.py), aggiunti al giro AE.
# Stesse foto di prova della v23; in più si misurano le foto di prova della fonte nuova (scelte per autore).
# Si riaddestrano malattie, insetti e coltura. Riprendibile. I lettori finali restano sul disco (models/vAFd);
# il modello web e readers.pt in /dev/shm (si rifanno con i passi patch_ck ed esporta dopo un riavvio).
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
export TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/home/user/pipeline_stateAF; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAF
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
export COLTURE_NUOVE=foeniculum_vulgare,cucumis_melo,citrullus_lanatus,phaseolus_vulgaris,vicia_faba,pisum_sativum,cichorium_spp,eruca_vesicaria,asparagus_officinalis
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step cartelle bash -c 'for d in vAF vAF_distillato; do mkdir -p /dev/shm/$d; [ -e models/$d ] || ln -s /dev/shm/$d models/$d; done; mkdir -p models/vAFd'
step manifest python3 -c "
import csv
from plantcare.data import importers as im
a = list(csv.DictReader(open('data/processed/manifest_v2_AE.csv', encoding='utf-8')))
b = [r.as_dict() for r in im.import_agrumi_campo()]
w = csv.DictWriter(open('data/processed/manifest_v2.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(a + b); print(len(a), '+', len(b))
w = csv.DictWriter(open('data/processed/manifest_AF_prova.csv', 'w', newline='', encoding='utf-8'), fieldnames=list(a[0]))
w.writeheader(); w.writerows(r for r in b if r['split'] == 'test')"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_AF.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti agrumi_campo
step lettori env LETTORI_OUT=vAF python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vAF_distillato DISTILLA_MAESTRI=disease=models/vAF python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vAF_distillato DISTILLA_MAESTRI=pest=models/vAF,plant=models/vAF python3 scripts/distilla_lettori.py --teste pest,plant
step salva bash -c "cp models/vAF_distillato/ensemble_{disease,pest,plant}.pt models/vAFd/ && cp models/vYd/improve_results.json models/vAFd/"
step temperatura python3 -c "import torch; p='models/vAFd/ensemble_disease.pt'; e=torch.load(p, weights_only=False); print(e['temperature'], '-> 0.7'); e['temperature']=0.7; torch.save(e, p)"
# readers.pt (132 MB) e la carenza (non riaddestrata) in /dev/shm: il disco è quasi pieno
step patch_ck bash -c "mkdir -p /dev/shm/vAFd_r/$R && ln -sfn /dev/shm/vAFd_r/$R models/vAFd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAFd_r/ && ln -sf /dev/shm/vAFd_r/ensemble_deficiency.pt models/vAFd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAFd/$R/readers.pt' models/vAFd && cp 'models/vM/$R/report.json' models/vAFd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAFd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAFd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2"
step readers_web python3 $S/prepara_readers.py models/vAFd app/data/readers.json $W/readers.json
step eval_Z bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AF_Zs.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAF_Zs.json data/processed/manifest_v2_Z.csv"
step eval_prova_v23 bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AE_AFprova.jsonl python3 scripts/giri/eval_web.py /dev/shm/webAE/plantcare.onnx /dev/shm/webAE/readers.json $S/evalAE_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_prova_AF bash -c "SINONIMI=1 THREADS=4 PREDS=$S/preds_AF_AFprova.jsonl python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAF_AFprova.json data/processed/manifest_AF_prova.csv"
step eval_ritagli_AF bash -c "SINONIMI=1 THREADS=4 python3 scripts/giri/eval_web.py $W/plantcare.onnx $W/readers.json $S/evalAF_ritagli.json data/processed/manifest_AE_ritagli_prova.csv"
step prova_utente python3 scripts/prova_utente.py $W/plantcare.onnx $W/readers.json --base /dev/shm/webAE/plantcare.onnx /dev/shm/webAE/readers.json --json $S/prova_utente_AF.json
log "AF FINITA"
