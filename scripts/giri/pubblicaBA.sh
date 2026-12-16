#!/bin/bash
# Pubblicazione del giro BA come v31 (16/12/2026): lettore delle carenze con BioCLIP 2 e Pl@ntNet (docs §56); gli altri
# lettori sono quelli della v30, con le stesse risposte, quindi restano le ipotesi della v30. Modello web da
# pipelineBAweb.sh.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src TMPDIR=/dev/shm/tmp HF_HUB_OFFLINE=1; mkdir -p $TMPDIR
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
W=/dev/shm/webBA
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
python3 scripts/build_web.py --model $W/plantcare.onnx --with-pest --ckpt-dir "models/vANd/$R" --improve-results models/vBAd/improve_results.json --hypotheses models/vAWd/hypotheses_AW.json --ort-dist $S/npm/ex/package/dist || exit 1
echo "PUBBLICAZIONE BA PRONTA"
