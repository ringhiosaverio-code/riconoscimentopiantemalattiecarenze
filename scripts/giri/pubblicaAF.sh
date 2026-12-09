#!/bin/bash
# Pubblicazione del giro AF (09/12/2026: rispetta le regole).
# readers.pt, carenze e modello web stanno in /dev/shm (disco quasi pieno): dopo un riavvio si rifanno da qui.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp; mkdir -p $TMPDIR
ST=/dev/shm/stato_pubblicaAF; mkdir -p $ST   # in memoria: un riavvio fa ripartire da capo anche lo stato
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webAF
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step patch_ck bash -c "mkdir -p /dev/shm/vAFd_r/$R && ln -sfn /dev/shm/vAFd_r/$R models/vAFd/$R && cp models/vYd/ensemble_deficiency.pt /dev/shm/vAFd_r/ && ln -sf /dev/shm/vAFd_r/ensemble_deficiency.pt models/vAFd/ensemble_deficiency.pt && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vAFd/$R/readers.pt' models/vAFd && cp 'models/vM/$R/report.json' models/vAFd/$R/"
step esporta bash -c "mkdir -p $W && python3 scripts/export_web_model.py --checkpoint 'models/vAFd/$R/readers.pt' --out $W/plantcare.onnx --ensemble-dir models/vAFd --with-pest --bioclip --plantnet $PNFT --disease-ft models/disease_ft.pt --spinta-sana 0.2"
step readers_web python3 $S/prepara_readers.py models/vAFd app/data/readers.json $W/readers.json
step ipotesi python3 scripts/calibrate_hypotheses.py --model $W/plantcare.onnx --readers $W/readers.json --out models/vAFd/hypotheses.json
step build python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir "models/vAFd/$R" --improve-results models/vAFd/improve_results.json --hypotheses models/vAFd/hypotheses.json --ort-dist $S/npm/ex/package/dist
log "PUBBLICAZIONE AF PRONTA"
