"""Checkpoint dei lettori con le classi nuove: per ogni testa con un insieme nuovo, classi e lettore singolo
presi dal primo membro dell'insieme (l'app usa l'insieme; il lettore singolo serve solo alla forma)."""
import sys, torch
from pathlib import Path
src, dst, d = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
ck = torch.load(src, map_location='cpu', weights_only=False)
for h in ('disease', 'pest', 'plant', 'deficiency'):
    f = d / f'ensemble_{h}.pt'
    if not f.exists():
        continue
    e = torch.load(f, map_location='cpu', weights_only=False)
    if list(e['classes']) != list(ck['readers'][h]['classes']):
        st = dict(e['models'][0])
        dim = ck['readers'][h]['state']['net.0.weight'].shape[0]
        if st['net.0.weight'].shape[0] != dim:  # allievo con BioCLIP: il lettore singolo serve solo alla forma
            sys.path.insert(0, '/home/user/riconoscimentopiantemalattiecarenze/src')
            from plantcare import readers as rd
            st = rd.Reader(dim, len(e['classes']), hidden=1024).state_dict()
        ck['readers'][h]['classes'] = list(e['classes'])
        ck['readers'][h]['state'] = st
        ck['readers'][h]['temperature'] = e['temperature']
        print(h, 'classi aggiornate:', len(e['classes']))
dst.parent.mkdir(parents=True, exist_ok=True)
torch.save(ck, dst)
