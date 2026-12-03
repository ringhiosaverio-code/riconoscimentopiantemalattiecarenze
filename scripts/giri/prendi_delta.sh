#!/bin/bash
# Prende da GitHub la parte riaddestrata di Pl@ntNet mandata dal Mac (data/pesi/plantnet_sintomi_fp16.pt.part-*,
# pezzi da 20 MB, sotto il limite di 25 MB del caricamento dal sito di GitHub), senza cambiare il ramo locale.
# Riunisce i pezzi in /home/user/plantclef/sintomi/plantnet_sintomi_fp16.pt e ne controlla l'impronta sha256.
# Esce con 1 se i pezzi non sono ancora arrivati o non sono completi.
cd /home/user/riconoscimentopiantemalattiecarenze || exit 1
B=claude/gracious-noether-kz4in8
D=/home/user/plantclef/sintomi
F=data/pesi/plantnet_sintomi_fp16.pt
git fetch -q origin "$B" || exit 1
git cat-file -e "FETCH_HEAD:$F.sha256" 2>/dev/null || exit 1
mkdir -p "$D" && rm -f "$D"/plantnet_sintomi_fp16.pt.part-*
for p in $(git ls-tree --name-only FETCH_HEAD data/pesi/ | grep "^$F.part-"); do
  git show "FETCH_HEAD:$p" > "$D/${p##*/}" || exit 1
done
cat "$D"/plantnet_sintomi_fp16.pt.part-* > "$D/plantnet_sintomi_fp16.pt" || exit 1
atteso=$(git show "FETCH_HEAD:$F.sha256" | tr -d '[:space:]')
trovato=$(sha256sum < "$D/plantnet_sintomi_fp16.pt" | cut -d' ' -f1)
[ "$atteso" = "$trovato" ] || { echo "impronta diversa ($trovato invece di $atteso): pezzi incompleti"; exit 1; }
echo "parte riaddestrata pronta: $D/plantnet_sintomi_fp16.pt ($(du -m "$D/plantnet_sintomi_fp16.pt" | cut -f1) MB)"
