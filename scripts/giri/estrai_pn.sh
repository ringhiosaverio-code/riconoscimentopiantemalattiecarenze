#!/bin/bash
# estrazione Pl@ntNet riprendibile: rilanciare questo script dopo un riavvio
cd /home/user/riconoscimentopiantemalattiecarenze
PYTHONPATH=src python3 scripts/estrai_plantnet.py /home/user/plantclef/pretrained_models/vit_base_patch14_reg4_dinov2_lvd142m_pc24_onlyclassifier_then_all/model_best.pth.tar --solo-bioclip --semina /home/user/plantclef/selezione.json /home/user/plantclef/feats_plantnet.npy >> /home/user/estrai_pn.log 2>&1
echo FINE >> /home/user/estrai_pn.log
