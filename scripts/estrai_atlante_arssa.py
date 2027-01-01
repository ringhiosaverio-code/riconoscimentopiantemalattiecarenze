#!/usr/bin/env python3
"""Estrae schede e foto dell'«Atlante della Biodiversità» (ARSSA, oggi ARSAC): 228 varietà locali di fruttiferi calabresi.

Fonte: «Varietà locali di fruttiferi in Calabria – Atlante della Biodiversità», ARSSA (Progetto interregionale Biodiversità),
PDF su arsacweb.it. Il PDF dice: «Riproduzione di schede e foto autorizzata citando la fonte». Ogni scheda è un modulo con
caselle spuntate (vigoria, uso, suscettibilità a malattie...) e due pagine: la scheda (pagina dispari) e le foto (la successiva).

Scrive: configs/cultivar_atlante_arssa.json  (una voce per scheda) e app/foto_cultivar/atl/<pagina>-<n>.webp + <pagina>-t.webp.
Uso: python3 scripts/estrai_atlante_arssa.py [--pdf FILE.pdf]   (senza --pdf lo scarica in una cartella temporanea)
Servono pdfplumber, Pillow e gli strumenti poppler (pdftotext, pdfimages). Non si usa nei test: i test leggono il JSON già estratto.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
URL = 'https://www.arsacweb.it/wp-content/uploads/2016/10/Atlante-della-Biodiversit%C3%A0_arsac-1.pdf'
PRIMA_SCHEDA, ULTIMA = 47, 513   # pagine (1 = copertina) dove stanno le schede e le foto
AREE = ((143, 'cosenza'), (295, 'catanzaro_vibo_crotone'), (10**6, 'reggio'))  # dalle pagine dell'indice dell'atlante
COLTURA = {
    'Pyrus communis': 'Pero', 'Malus domestica': 'Melo', 'Prunus avium': 'Ciliegio', 'Prunus domestica': 'Susino',
    'Ficus carica': 'Fico', 'Citrus sinensis': 'Arancio', 'Prunus persica': 'Pesco', 'Vitis vinifera': 'Vite',
    'Morus alba': 'Gelso', 'Morus nigra': 'Gelso', 'Opuntia ficus-indica': "Fico d'India", 'Opuntia ficus': "Fico d'India",
    'Sorbus domestica': 'Sorbo', 'Olea europaea': 'Olivo', 'Prunus dulcis': 'Mandorlo', 'Castanea sativa': 'Castagno',
    'Prunus cerasus': 'Amarena e visciolo', 'Ziziphus jujuba': 'Giuggiolo', 'Pyrus pyraster': 'Pero selvatico',
    'Citrus limon': 'Limone', 'Punica granatum': 'Melograno', 'Punica granatun': 'Melograno', 'Arbutus unedo': 'Corbezzolo',
    'Jasminum grandiflorum': 'Gelsomino',
}


def area_di(pagina: int) -> str:
    for limite, nome in AREE:
        if pagina < limite:
            return nome
    return AREE[-1][1]


# ---------------------------------------------------------------- lettura del modulo (PDF vettoriale)
def _bande(pg) -> list[float]:
    ys = sorted({round(ln['top'], 1) for ln in pg.lines if abs(ln['top'] - ln['bottom']) < 1 and (ln['x1'] - ln['x0']) > 100})
    ys += sorted({round(r['top'], 1) for r in pg.rects if r['height'] < 1.2 and r['width'] > 100})
    out: list[float] = []
    for y in sorted(set(ys)):
        if not out or y - out[-1] > 3:
            out.append(y)
    return out


def leggi_righe(pg) -> list[dict]:
    """Per ogni riga del modulo: etichetta a sinistra, caselle (testo, spuntata?) e testo libero a destra."""
    parole = pg.extract_words(keep_blank_chars=False, use_text_flow=False)
    caselle = [r for r in pg.rects if 6 <= r['width'] <= 11 and 6 <= r['height'] <= 11]
    ys = _bande(pg)
    if len(ys) < 3:
        return []
    ys = ys + [pg.height]
    righe = []
    for a, b in zip(ys[:-1], ys[1:]):
        if b - a < 4:
            continue
        w = [x for x in parole if a - 1 <= x['top'] < b - 1]
        c0 = sorted([x for x in caselle if a - 1 <= x['top'] < b - 1], key=lambda r: r['top'])
        c, cl, ct0 = [], [], None          # caselle per riga visiva, da sinistra a destra
        for r in c0:
            if ct0 is None or abs(r['top'] - ct0) <= 3:
                cl.append(r)
                ct0 = r['top'] if ct0 is None else ct0
            else:
                c.extend(sorted(cl, key=lambda q: q['x0']))
                cl, ct0 = [r], r['top']
        c.extend(sorted(cl, key=lambda q: q['x0']))
        sin = [x for x in w if x['x0'] < 226]
        des = [x for x in w if x['x0'] >= 226]
        usate: set[int] = set()
        opzioni = []
        for i, r in enumerate(c):
            lim = 1e9
            for r2 in c[i + 1:]:
                if abs(r2['top'] - r['top']) < 6:
                    lim = r2['x0']
                    break
            lab = sorted([x for x in des if abs(x['top'] - r['top']) < 6 and r['x1'] - 1 <= x['x0'] < lim - 1], key=lambda x: x['x0'])
            usate.update(id(x) for x in lab)
            opzioni.append((' '.join(x['text'] for x in lab), bool(r.get('fill'))))
        resto = sorted([x for x in des if id(x) not in usate], key=lambda x: (round(x['top'] / 4), x['x0']))
        linee, cur, ct = [], [], None
        for x in resto:
            if ct is None or abs(x['top'] - ct) <= 4:
                cur.append(x['text'])
                ct = x['top'] if ct is None else ct
            else:
                linee.append(' '.join(cur))
                cur, ct = [x['text']], x['top']
        if cur:
            linee.append(' '.join(cur))
        sinistra = ' '.join(x['text'] for x in sorted(sin, key=lambda x: (round(x['top'] / 4), x['x0'])))
        righe.append({'sin': sinistra, 'opz': opzioni, 'testo': linee})
    return righe


def _pulisci(t: str) -> str:
    return re.sub(r'\s+', ' ', t or '').strip()


def _sillabe(t: str) -> str:
    return re.sub(r'(\w)- (\w)', r'\1\2', t)   # «utiliz- zo» -> «utilizzo»


def _spuntate(r: dict) -> list[str]:
    return [t for t, f in r['opz'] if f and t and not t.startswith('_')]


def _vuoto(t: str) -> str:
    return '' if re.fullmatch(r'[_\s.\-–]*', t or '') else t


def record(n: int, righe: list[dict], testo_pagina: str) -> dict | None:
    txt = _pulisci(testo_pagina)
    m = re.search(r'Famiglia (\S+) Specie (.+?)\s*cultivar/ecotipo \(nome anche volgare\) (.+?) localit\S* (.+?) '
                  r'comprensorio\s*(?:\(se piante pi\S* diffuse\))?\s*(.*?)\s*sinonimi \(se conosciuti\)\s*(.*?)\s*Portamento', txt)
    if not m:
        return None
    fam, spe, nome, loc, comp, sin = (_pulisci(x) for x in m.groups())
    spe = 'Jasminum grandiflorum' if 'JUDQG' in spe else ' '.join(spe.split()[:2]).rstrip('.,')   # il nome latino del gelsomino è in un carattere senza mappa
    campi: dict[str, list[dict]] = {}
    ultimo = ''
    for r in righe:
        lab = _pulisci(r['sin']).lower()
        if lab:
            ultimo = lab
        else:
            lab = ultimo if (r['opz'] or r['testo']) else ''
        campi.setdefault(lab, []).append(r)

    def righe_di(prefisso: str) -> list[dict]:
        return next((v for k, v in campi.items() if k.startswith(prefisso)), [])

    def spunte(prefisso: str) -> list[str]:
        return [x for r in righe_di(prefisso) for x in _spuntate(r)]

    def testo(prefisso: str) -> str:
        return _vuoto(_sillabe(_pulisci(' '.join(t for r in righe_di(prefisso) for t in r['testo']))))

    sus_testo = testo('suscettibilit')
    chiave = re.search(r'chiave\S*:?\s*(.*)$', sus_testo)
    manip = righe_di('resistenza alle manipolazioni')
    forme: list[str] = []
    for k, v in campi.items():
        if k.startswith('forma'):
            forme += [x for r in v for x in _spuntate(r)]
    return {
        'pagina': n, 'area': area_di(n), 'famiglia': fam, 'specie': spe, 'coltura': COLTURA.get(spe, spe),
        'nome': _vuoto(nome), 'localita': _vuoto(loc), 'comprensorio': _vuoto(comp), 'sinonimi': _vuoto(sin),
        'portamento': spunte('portamento'), 'vigoria': spunte('vigoria'), 'uso': spunte('uso del frutto'),
        'produttivita': spunte('produttivit'), 'pezzatura': spunte('pezzatura'), 'forma': list(dict.fromkeys(forme)),
        'colore_buccia': testo('colore di fondo buccia'), 'sovracolore': testo('eventuale sovracolore'),
        'colore_polpa': testo('colore della polpa'), 'sapore': spunte('sapore'),
        'resistenza_manipolazioni': _spuntate(manip[0]) if manip else [],
        'conservabilita': _spuntate(manip[1]) if len(manip) > 1 else [],
        'fioritura': testo('epoca di fioritura'), 'raccolta': testo('epoca di raccolta'),
        'suscettibilita': spunte('suscettibilit'), 'malattie_chiave': _vuoto(chiave.group(1).strip(' .')) if chiave else '',
        'giudizio': testo('giudizio agronomico'), 'note': testo('bibliografia'),
    }


# ---------------------------------------------------------------- foto
def converti_foto(pdf: Path, schede: list[dict], dest: Path, tmp: Path) -> None:
    from PIL import Image
    grezze = tmp / 'immagini'
    grezze.mkdir()
    subprocess.run(['pdfimages', '-all', '-p', '-f', str(PRIMA_SCHEDA), '-l', str(ULTIMA), str(pdf), str(grezze / 'i')], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    per_pagina: dict[int, list[Path]] = {}
    for f in sorted(grezze.iterdir()):
        m = re.match(r'i-(\d+)-(\d+)\.', f.name)
        if m:
            per_pagina.setdefault(int(m.group(1)), []).append(f)
    dest.mkdir(parents=True, exist_ok=True)
    for s in schede:
        n = s['pagina']
        files = next((per_pagina[p] for p in (n + 1, n - 1, n + 2) if p in per_pagina), [])   # la pagina delle foto segue la scheda
        nomi = []
        for k, f in enumerate(files[:4], 1):
            im = Image.open(f).convert('RGB')
            g = im.copy()
            g.thumbnail((560, 560), Image.LANCZOS)
            g.save(dest / f'{n}-{k}.webp', 'WEBP', quality=66, method=6)
            nomi.append(f'{n}-{k}.webp')
            if k == 1:
                t = im.copy()
                t.thumbnail((220, 220), Image.LANCZOS)
                t.save(dest / f'{n}-t.webp', 'WEBP', quality=58, method=6)
        s['foto'] = nomi
        s['miniatura'] = f'{n}-t.webp' if nomi else ''


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--pdf', type=Path, help="PDF già scaricato (altrimenti si scarica da arsacweb.it)")
    ap.add_argument('--json', type=Path, default=RADICE / 'configs' / 'cultivar_atlante_arssa.json')
    ap.add_argument('--foto', type=Path, default=RADICE / 'app' / 'foto_cultivar' / 'atl')
    a = ap.parse_args()
    import pdfplumber
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        pdf = a.pdf
        if not pdf:
            pdf = tmp / 'atlante.pdf'
            req = urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0 (compatible; photo-fetch/1.0)'})
            pdf.write_bytes(urllib.request.urlopen(req, timeout=120).read())
        testo_pdf = subprocess.run(['pdftotext', '-layout', str(pdf), '-'], check=True, capture_output=True, text=True).stdout.split('\f')
        schede = []
        with pdfplumber.open(pdf) as doc:
            for n in range(PRIMA_SCHEDA, ULTIMA + 1):
                pg = doc.pages[n - 1]
                if 'SCHEDA RILEVAMENTO' not in (pg.extract_text() or ''):
                    continue
                rec = record(n, leggi_righe(pg), testo_pdf[n - 1])
                if rec is None:
                    print('scheda non letta, pagina', n, file=sys.stderr)
                    continue
                schede.append(rec)
        converti_foto(pdf, schede, a.foto, tmp)
    a.json.parent.mkdir(parents=True, exist_ok=True)
    a.json.write_text(json.dumps(schede, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(len(schede), 'varietà ->', a.json)
    return 0


if __name__ == '__main__':
    sys.exit(main())
