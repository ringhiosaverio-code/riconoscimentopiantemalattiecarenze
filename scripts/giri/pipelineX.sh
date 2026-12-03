#!/bin/bash
# Giro X: come W2 (stessi dati) con l'estrattore Pl@ntNet riaddestrato sui sintomi sul Mac dell'utente
# (scripts/finetune_plantnet_mac.py: ultimi 4 blocchi, teste malattia con pianta sana, insetto, coltura).
# Dal Mac arriva solo la parte riaddestrata, in pezzi da 20 MB (data/pesi/plantnet_sintomi_fp16.pt.part-*,
# scripts/delta_plantnet.py, scripts/giri/prendi_delta.sh);
# qui si ricompone il modello, si ricalcolano le caratteristiche e si riaddestrano i lettori, con le etichette
# corrette a vista come il giro W3 e le foto nuove del Sud e del Mediterraneo verificate a vista (importate dopo la
# fine di W3, che usa lo stesso manifest). Dopo l'importazione: si rimettono le 11 foto tolte per errore nel sesto
# controllo (ripristina_foto), si applicano le correzioni a vista e si uniscono le 16 classi di insetti che sono la
# stessa specie con un'etichetta di IP102 e una di iNaturalist (configs/sinonimi_insetti.yaml). Riprendibile.
cd /home/user/riconoscimentopiantemalattiecarenze
export PYTHONPATH=src
ST=/home/user/pipeline_stateX; mkdir -p $ST
S=/tmp/claude-0/-home-user-riconoscimentopiantemalattiecarenze/927de4e7-2a96-5935-963f-52f8480defbe/scratchpad
R='readers_vit_small_patch14_dinov2+efficientnet_b0'
PN=/home/user/plantclef/pretrained_models/vit_base_patch14_reg4_dinov2_lvd142m_pc24_onlyclassifier_then_all/model_best.pth.tar
PNFT=/home/user/plantclef/sintomi/model_sintomi.pt
export PLANTNET_FEATS=features_plantnet_sintomi_224
log() { echo "[$(date -u +%H:%M)] $*"; }
step() { local name=$1; shift; if [ -f "$ST/$name.done" ]; then log "già fatto: $name"; return 0; fi
  log "inizio: $name"; "$@" || { log "ERRORE $name"; exit 1; }; touch "$ST/$name.done"; log "fatto: $name"; }
step componi bash -c "bash scripts/giri/prendi_delta.sh && python3 scripts/delta_plantnet.py componi $PN /home/user/plantclef/sintomi/plantnet_sintomi_fp16.pt $PNFT"
step plantnet_sintomi python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti inatag,inat_colture,inat_sud,inat_med
step aspetta_W3 bash -c 'until grep -q "W3 FINITA\|ERRORE\|W2 in errore" /home/user/pipelineW3.log; do sleep 60; done'
# Le foto del Mediterraneo e delle colture con poche foto sane si guardano a vista mentre W3 e il Mac lavorano:
# si aspetta il segnale di fine revisione ($ST/verificate_pronte), al massimo 6 ore, poi si va avanti comunque.
step aspetta_verificate bash -c "for i in \$(seq 1 360); do [ -f $ST/verificate_pronte ] && exit 0; sleep 60; done; echo 'revisione non finita dopo 6 ore: vado avanti'"
step importa_sud python3 scripts/import_inat_sud.py
step ripristina python3 -c "from pathlib import Path; from plantcare.data.importers import ripristina_foto; print(ripristina_foto(Path('data/processed/manifest_v2_W2.csv')))"
step correzioni python3 -c "from plantcare.data.importers import applica_correzioni; print(applica_correzioni())"
step sinonimi python3 -c "from plantcare.data.importers import applica_sinonimi; print(applica_sinonimi())"
step copia_manifest cp data/processed/manifest_v2.csv data/processed/manifest_v2_X.csv
step caratteristiche python3 scripts/giri/extract_new.py
step bioclip python3 scripts/estrai_bioclip.py
step plantnet_nuove python3 scripts/estrai_plantnet.py $PNFT --manifest data/processed/manifest_v2.csv --solo-bioclip --fonti inatag,inat_colture,inat_sud,inat_med
step lettori env LETTORI_OUT=vX python3 scripts/lettori_plantnet.py --teste disease,pest,plant
step distilla_malattie env DISTILLA_PN=1 DISTILLA_OUT=vX_distillato DISTILLA_MAESTRI=disease=models/vX python3 scripts/distilla_lettori.py --teste disease --allievi 3
step distilla_altri env DISTILLA_PN=1 DISTILLA_OUT=vX_distillato DISTILLA_MAESTRI=pest=models/vX,plant=models/vX python3 scripts/distilla_lettori.py --teste pest,plant
step checkpoint bash -c "mkdir -p models/vXd/$R && cp models/vX_distillato/ensemble_{disease,pest,plant}.pt models/vXd/ && cp models/vVd/ensemble_deficiency.pt models/vXd/ && python3 scripts/giri/patch_ck.py 'models/vM/$R/readers.pt' 'models/vXd/$R/readers.pt' models/vXd && cp 'models/vM/$R/report.json' models/vXd/$R/"
step esporta bash -c "python3 scripts/export_web_model.py --checkpoint 'models/vXd/$R/readers.pt' --out $S/webXd/plantcare.onnx --ensemble-dir models/vXd --with-pest --bioclip --plantnet $PNFT && rm -f $S/webXd/plantcare_fp32.onnx"
log "X FINITA"
