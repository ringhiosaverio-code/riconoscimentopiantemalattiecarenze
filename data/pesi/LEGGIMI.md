# Pesi riaddestrati sul Mac

Qui arriva la parte di Pl@ntNet riaddestrata sui sintomi sul Mac (scripts/finetune_plantnet_mac.py): gli ultimi
4 blocchi del ViT e la normalizzazione finale in float16 (scripts/delta_plantnet.py estrai), divisi in pezzi da
20 MB, sotto il limite di 25 MB del caricamento dal sito di GitHub:

- `plantnet_sintomi_fp16.pt.part-aa`, `-ab`, `-ac`: i pezzi;
- `plantnet_sintomi_fp16.pt.sha256`: l'impronta del file intero, per controllare che i pezzi siano completi.

Sul Mac lo script kit/invia_delta.sh li prepara in kit/pezzi a fine riaddestramento e apre la pagina di
caricamento di GitHub di questa cartella: basta trascinarci i 4 file e premere "Commit changes", senza token.
Nel cloud scripts/giri/prendi_delta.sh riunisce i pezzi e controlla l'impronta; scripts/giri/aspetta_delta.sh
avvia poi il giro X (scripts/giri/pipelineX.sh), che ricompone il modello partendo dall'originale di Pl@ntNet.
