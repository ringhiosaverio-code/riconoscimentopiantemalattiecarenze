#!/bin/bash
# Aspetta che dal Mac arrivi la parte riaddestrata di Pl@ntNet (scripts/giri/prendi_delta.sh, controllo ogni
# 5 minuti per al massimo 36 ore) e poi avvia il giro X (scripts/giri/pipelineX.sh, log in /home/user/pipelineX.log).
cd /home/user/riconoscimentopiantemalattiecarenze || exit 1
for i in $(seq 1 432); do
  if bash scripts/giri/prendi_delta.sh; then
    echo "[$(date -u +%H:%M)] arrivata, avvio il giro X"
    setsid nohup bash scripts/giri/pipelineX.sh > /home/user/pipelineX.log 2>&1 < /dev/null &
    exit 0
  fi
  sleep 300
done
echo "[$(date -u +%H:%M)] non arrivata in 36 ore"
exit 1
