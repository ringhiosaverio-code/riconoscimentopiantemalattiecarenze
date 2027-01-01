"""Voce delle video-lezioni.

Genera l'audio delle lezioni con Supertonic 3 (modello aperto di Supertone, licenza OpenRAIL-M: l'uso è libero, ma va detto
che la voce è artificiale), con una voce preimpostata (nessuna voce copiata da persone). Legge app/data/lezioni.json (quindi
prima si lancia scripts/lezioni.py), scrive i file in voce/ e l'elenco in configs/lezioni_voce.json; poi si rilancia
scripts/lezioni.py, che mette nelle lezioni solo le voci che corrispondono ai testi di oggi.

Ogni lezione ha: l'introduzione («i»), un file per passo e il riassunto finale («r»). Un file è fatto di «pezzi» (il titolo e
poi le frasi), con l'istante d'inizio di ciascuno: l'app li usa per illuminare la frase che si sta ascoltando.

I file in voce/ non entrano nel sito di GitHub Pages (che ha poco spazio libero): l'app li scarica da GitHub quando servono.
Si rigenerano solo quelli il cui testo è cambiato; quelli non più usati restano (si tolgono solo con --pulisci).

Uso: python scripts/lezioni_voce.py [--solo id,id] [--voce F3] [--pulisci]
     poi: git add voce && git commit; python scripts/lezioni_voce.py --segna; python scripts/lezioni.py
Serve: pip install supertonic (scarica il modello da Hugging Face alla prima volta).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEZIONI = ROOT / "app" / "data" / "lezioni.json"
INDICE = ROOT / "configs" / "lezioni_voce.json"
USCITA = ROOT / "voce"
MODELLO = "supertonic-3"
VOCE = "F3"
VELOCITA = 1.05
PASSI_MODELLO = 10
DAL_VIVO = "Adesso guarda le foto vere, scattate in campo: allenano l'occhio a riconoscere."

# ------------------------------------------------------------------ dal testo scritto al testo da leggere
ORDINALI = ["", "primo", "secondo", "terzo", "quarto", "quinto", "sesto", "settimo", "ottavo", "nono", "decimo"]
SIGLE = {
    "BBCH": "bi bi ci acca", "FRAC": "Frac", "IRAC": "Irac", "ARSAC": "Arsac", "AIFAR": "Aifar", "WG": "vu gi", "WDG": "vu di gi",
    "SC": "esse ci", "EC": "e ci", "SP": "esse pi", "WP": "vu pi", "DG": "di gi", "NC": "enne ci", "RNA": "erre enne a",
    "DNA": "di enne a", "ATP": "a ti pi", "COS": "cos", "OGA": "oga", "METI": "meti", "EDTA": "e di ti a", "EDDHA": "e di di acca a",
    "DTPA": "di ti pi a", "EFSA": "Efsa", "EPPO": "Eppo", "CYP51": "cip cinquantuno", "PSST": "pi esse esse ti", "ABC": "a bi ci",
    "ABTS": "a bi ti esse", "DMI": "di emme i", "SAR": "sar", "OH": "o acca", "NPK": "enne pi cappa", "TYLCV": "ti ipsilon elle ci vu",
    "MFS": "emme effe esse", "UFC": "u effe ci", "PR": "pi erre", "DHFR": "di acca effe erre", "CHS1": "ci acca esse uno",
    "ICC": "i ci ci", "DPI": "di pi i", "UE": "u e", "UFL": "u effe elle", "NDF": "enne di effe", "ADF": "a di effe", "III": "tre", "II": "due", "QiI": "cu i i", "Qi": "cu i", "BLU": "blu",
}
ABBREVIAZIONI = [
    (r"\bT\.\s?erytreae", "Trioza erytreae"), (r"\bT\.\s?(asperellum|gamsii|atroviride|harzianum)", r"Trichoderma \1"),
    (r"\bsubsp\.", "sottospecie"), (r"\bf\.\s?sp\.", "forma speciale"), (r"\bspp\.", "specie"), (r"\bsp\.(?=[\s,;)])", "specie"),
    (r"\bpv\.\s", "patovar "), (r"\bcv\.\s", "cultivar "), (r"\bvar\.\s", "varietà "), (r"\bca\.\s", "circa "),
    (r"\bes\.\s", "esempio "), (r"\b(?:n|no)\.\s?(?=\d)", "numero "),
]
UNITA_PER = {  # unità composte («kg/ha»)
    "kg/ha": "chili per ettaro", "l/ha": "litri per ettaro", "g/ha": "grammi per ettaro", "ml/ha": "millilitri per ettaro",
    "ml/hl": "millilitri per ettolitro", "g/hl": "grammi per ettolitro", "g/l": "grammi per litro", "ml/l": "millilitri per litro",
    "ufc/g": "unità formanti colonia per grammo", "ui/mg": "unità internazionali per milligrammo",
}
UNITA_SEMPLICI = [("mm", "millimetri"), ("cm", "centimetri"), ("km", "chilometri"), ("µm", "micron"), ("μm", "micron"),
                  ("mg", "milligrammi"), ("kg", "chili"), ("ml", "millilitri"), ("hl", "ettolitri"), ("ppm", "parti per milione"),
                  ("g", "grammi"), ("l", "litri"), ("L", "litri"), ("m", "metri")]


def da_leggere(testo: str) -> str:
    """Il testo come va letto: unità e sigle per intero, intervalli «10-30» come «da 10 a 30», niente simboli."""
    s = str(testo)
    s = re.sub(r"[«»“”\"]", "", s)
    for rx, per in ABBREVIAZIONI:
        s = re.sub(rx, per, s)
    s = s.replace("3Cu(OH)₂·CuCl₂", "tre parti di idrossido e una di cloruro di rame").replace("Cu⁺", "ione rameoso")
    s = re.sub(r"\b(\d+)x\b", r"a \1 ingrandimenti", s)
    s = re.sub(r"\b(\d+)-(\d+)-(\d+)\b", r"\1, \2, \3", s)  # titolo di un concime: 15-5-30
    s = re.sub(r"(?i)\b(kg/ha|ml/ha|ml/hl|g/hl|g/ha|l/ha|g/l|ml/l|ufc/g|ui/mg)(?![\w/])", lambda m: UNITA_PER[m.group(1).lower()], s)
    s = s.replace("3/4", "tre quarti").replace("1/2", "mezzo").replace("M/Platinum", "M Platinum")
    s = re.sub(r"(?<=\w)/(?=\w)", " o ", s)
    s = re.sub(r"\s*\(Cu²⁺\)", "", s).replace("Cu²⁺", "rame")
    s = re.sub(r"(\d+)\^(\d+)", r"\1 alla \2", s).replace("×", " per ").replace("²", " al quadrato")
    s = s.replace("°C", " gradi")
    s = re.sub(r"\b(\d{1,2})°", lambda m: ORDINALI[int(m.group(1))] if 0 < int(m.group(1)) <= 10 else m.group(1), s)
    s = s.replace("%", " per cento")
    s = re.sub(r"\s*=\s*", ", cioè ", s)
    s = s.replace(" + ", " più ").replace("+", " più ").replace("·", ",").replace("≥", " almeno ").replace("≤", " al massimo ")
    s = s.replace("→", ", poi ").replace("&", " e ")
    s = re.sub(r"(?<![\d,])(\d{1,3})\.(\d{3})(?![\d])", r"\1\2", s)  # 10.800 -> 10800
    s = re.sub(r"\b((?:19|20)\d\d)\s?[-–]\s?((?:19|20)\d\d)\b", r"\1 e \2", s)

    def intervallo(m):
        prima = m.string[:m.start()].rstrip().rsplit(" ", 1)[-1].lower()
        da = "" if prima in ("da", "di", "tra", "fra") else "da "
        return f"{da}{m.group(1)} a {m.group(2)}"

    s = re.sub(r"(?<![\w,.-])(\d+(?:,\d+)?)\s?[-–]\s?(\d+(?:,\d+)?)(?![\w,-]*\d|-)", intervallo, s)
    for u, per in UNITA_SEMPLICI:
        s = re.sub(rf"(\d)\s?{u}(?![\w/])", rf"\1 {per}", s)
    s = re.sub(r"(\d)\s?ha(?=[,.;)]|\s+di\b|$)", r"\1 ettari", s)
    s = re.sub(r"\bM(0\d)\b", lambda m: f"emme zero {m.group(1)[1]}", s)
    s = re.sub(r"\bP(0\d)\b", lambda m: f"pi zero {m.group(1)[1]}", s)
    s = re.sub(r"\bBM(0\d)\b", lambda m: f"bi emme zero {m.group(1)[1]}", s)
    s = re.sub(r"\b(\d{1,2})([A-F])\b", lambda m: f"{m.group(1)} {m.group(2).lower()}", s)
    s = re.sub(r"\b[A-Z][A-Za-z]*[0-9]*\b", lambda m: SIGLE.get(m.group(0), m.group(0)), s)
    return re.sub(r"\s+", " ", s).strip()


# ------------------------------------------------------------------ le frasi (sul testo scritto, per illuminarle)
NON_FINE = re.compile(r"(?:\b(?:T|D|V|E|P|C|S|subsp|sp|spp|n|no|ca|es|cv|var|pv)\.)$")


def inizi_frasi(testo: str) -> list[int]:
    """Posizione d'inizio di ogni frase del testo (la prima è 0)."""
    out = [0]
    for m in re.finditer(r"[.!?]\s+(?=[A-ZÀ-Ý0-9«])", testo):
        if not NON_FINE.search(testo[:m.start() + 1]):
            out.append(m.end())
    return out


def frasi(testo: str) -> list[str]:
    o = inizi_frasi(testo) + [len(testo)]
    return [testo[a:b].strip() for a, b in zip(o, o[1:]) if testo[a:b].strip()]


def pezzi_lezione(l: dict) -> dict[str, list[str]]:
    """Per ogni diapositiva parlata della lezione, i pezzi scritti che si leggono, nell'ordine."""
    out = {"i": [l["titolo"], l["breve"], *(l.get("semplice") or [])]}
    for k, p in enumerate(l["passi"], 1):
        out[str(k)] = [p["titolo"], *frasi(p["testo"])]
    if l.get("ricorda"):
        out["r"] = ["Da ricordare.", *l["ricorda"]]
    return out


def impronta(pezzi: list[str], voce: str = VOCE) -> str:
    base = "\n".join([MODELLO, voce, str(VELOCITA), str(PASSI_MODELLO), *map(da_leggere, pezzi)])
    return hashlib.sha1(base.encode("utf-8")).hexdigest()[:8]


def nome_file(lezione: str, k: str, pezzi: list[str], voce: str = VOCE) -> str:
    return f"{lezione}-{k}-{impronta(pezzi, voce)}.m4a"


# ------------------------------------------------------------------ la generazione
class Parlante:
    def __init__(self, voce: str, fili: int | None = None):
        import numpy as np
        from supertonic import TTS

        self.np = np
        self.tts = TTS(model=MODELLO, model_dir=os.environ.get("SUPERTONIC_DIR") or None, auto_download=True, intra_op_num_threads=fili)
        self.stile = self.tts.get_voice_style(voce)
        self.sr = 44100

    def frase(self, testo: str):
        np = self.np
        onda, _ = self.tts.synthesize(da_leggere(testo), self.stile, lang="it", speed=VELOCITA, total_steps=PASSI_MODELLO)
        a = np.asarray(onda, dtype=np.float32).reshape(-1)
        forte = np.flatnonzero(np.abs(a) > 0.008)
        if forte.size:  # via il silenzio prima e dopo, con un piccolo margine
            m = int(0.04 * self.sr)
            a = a[max(0, forte[0] - m):forte[-1] + m]
        return a

    def diapositiva(self, pezzi: list[str], dst: Path) -> tuple[list[float], float]:
        np = self.np
        audio, inizi, t = [], [], 0.0
        for i, testo in enumerate(pezzi):
            a = self.frase(testo)
            inizi.append(round(t, 2))
            pausa = np.zeros(int((0.55 if i == 0 else 0.35) * self.sr), dtype=np.float32)
            audio += [a, pausa]
            t += (len(a) + len(pausa)) / self.sr
        a = np.concatenate(audio)
        # volume uniforme tra le diapositive: media delle parti parlate a -20 dBFS, senza superare il massimo
        parlato = a[np.abs(a) > 0.008]
        guadagno = min(0.1 / (float(np.sqrt(np.mean(parlato ** 2))) + 1e-9), 0.97 / (float(np.abs(a).max()) + 1e-9))
        a = (a * guadagno).astype("<f4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(self.sr), "-ac", "1", "-i", "pipe:0",
                        "-ar", "24000", "-c:a", "aac", "-b:a", "32k", "-movflags", "+faststart", "-f", "ipod", str(dst)],
                       input=a.tobytes(), check=True)
        return inizi, round(len(a) / self.sr, 2)


def carica_indice() -> dict:
    return json.loads(INDICE.read_text(encoding="utf-8")) if INDICE.exists() else {"lezioni": {}, "comune": {}}


def salva_indice(ind: dict) -> None:
    INDICE.write_text(json.dumps(ind, ensure_ascii=False, sort_keys=True, indent=1) + "\n", encoding="utf-8")


def segna(ind: dict) -> None:
    """Dopo il commit dei file audio: scrive il commit che li contiene e segna («p») le voci che ci sono. Solo quelle
    entrano nelle lezioni (scripts/lezioni.py), così l'app non chiede mai un file che su GitHub non c'è ancora."""
    def git(*a):
        return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    sha = git("log", "-1", "--format=%H", "--", "voce").strip()
    if not sha:
        sys.exit("nessun commit con i file di voce/: prima si fa il commit dell'audio")
    presenti = set(git("ls-tree", "--name-only", sha, "voce/").split())
    n = tot = 0
    for voci in [*ind["lezioni"].values(), ind["comune"]]:
        for x in voci.values():
            tot += 1
            if f"voce/{x['f']}" in presenti:
                x["p"] = 1
                n += 1
            else:
                x.pop("p", None)
    ind["commit"] = sha
    salva_indice(ind)
    print(f"commit {sha[:10]}: {n} voci su {tot} pubblicate")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--solo", help="solo queste lezioni (identificativi separati da virgole)")
    ap.add_argument("--voce", default=VOCE)
    ap.add_argument("--fili", type=int, help="quanti processori usare")
    ap.add_argument("--pulisci", action="store_true", help="toglie i file audio non più usati")
    ap.add_argument("--segna", action="store_true", help="dopo il commit di voce/: segna le voci pubblicate")
    a = ap.parse_args()
    if a.segna:
        return segna(carica_indice())
    lezioni = json.loads(LEZIONI.read_text(encoding="utf-8"))["lezioni"]
    if a.solo:
        lezioni = [l for l in lezioni if l["id"] in a.solo.split(",")]
    ind = carica_indice()
    ind.update(voce=a.voce, modello=MODELLO)
    USCITA.mkdir(exist_ok=True)
    lavori = [("comune", "dal", [DAL_VIVO])]
    lavori += [(l["id"], k, pz) for l in lezioni for k, pz in pezzi_lezione(l).items()]
    parlante, fatti = None, 0
    for i, (lez, k, pezzi) in enumerate(lavori):
        nome = nome_file(lez, k, pezzi, a.voce)
        voce = ind["comune"] if lez == "comune" else ind["lezioni"].setdefault(lez, {})
        dst = USCITA / nome
        if voce.get(k, {}).get("f") == nome and dst.exists():
            continue
        if parlante is None:
            parlante = Parlante(a.voce, a.fili)
        inizi, durata = parlante.diapositiva(pezzi, dst)
        voce[k] = {"f": nome, "t": inizi, "d": durata, "b": dst.stat().st_size}
        fatti += 1
        if fatti % 20 == 0:
            salva_indice(ind)
            print(f"{i + 1}/{len(lavori)} ({fatti} generati)", flush=True)
    salva_indice(ind)
    usati = {x["f"] for v in ind["lezioni"].values() for x in v.values()} | {x["f"] for x in ind["comune"].values()}
    vecchi = [f for f in USCITA.glob("*.m4a") if f.name not in usati]
    if vecchi and a.pulisci:
        for f in vecchi:
            f.unlink()
    tot = sum(f.stat().st_size for f in USCITA.glob("*.m4a"))
    print(f"generati {fatti} file; in voce/ {len(list(USCITA.glob('*.m4a')))} file, {tot / 1e6:.1f} MB"
          + (f" ({len(vecchi)} non più usati{', tolti' if a.pulisci else ', restano: --pulisci per toglierli'})" if vecchi else ""), flush=True)


if __name__ == "__main__":
    sys.exit(main())
