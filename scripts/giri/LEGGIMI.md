# Giri di addestramento

Script dei giri R e S, prima solo sulla macchina della sessione (in /home/user). Il percorso della cartella
di lavoro temporanea (S=...) va adattato alla sessione.

- `pipelineR.sh`, `pipelineS.sh`: manifest, caratteristiche, lettori, distillazione, esportazione ONNX. I
  passi finiti lasciano un file `.done` in /home/user/pipeline_stateX: rilanciando si riprende dal passo
  interrotto.
- `extract_new.py`: estrae le caratteristiche (EfficientNet-B0, DINOv2) delle foto nuove del manifest.
- `patch_ck.py`: costruisce il checkpoint per l'esportazione quando un allievo ha la dimensione di BioCLIP.
- `eval_web.py`: valuta un modello web (ONNX + readers.json) come il browser, per fonte, sulle foto di test.

L'elenco completo delle foto dell'ultimo giro (percorso, fonte, split, etichette) è in
`data/elenchi/manifest_v2_S.csv.gz`: con gli script di importazione (scripts/import_*.py) permette di
riscaricare le foto e ricostruire l'addestramento su una macchina nuova.
