"""Mette nell'app un modello che ha gli stessi lettori con pesi aggiornati (scripts/aggiorna_pubblicati.py), senza rifare app/.

scripts/build_web.py ricostruisce tutta l'app dai dati dei giri, che su una macchina nuova non ci sono. Quando cambiano solo i
pesi (stesse classi, stessi ingressi e uscite) basta cambiare quattro cose: le parti del modello (app/model), le misure del
lettore (app/data/readers.json), le soglie delle ipotesi (app/data/hypotheses.json, da scripts/calibrate_hypotheses.py --base)
e la versione della copia fuori rete (sw.js). Prima di scrivere si controlla che il modello nuovo sia davvero compatibile.

Le misure (--misure) sono un JSON {"disease": {"test_accuracy": ..., "test_macro_f1": ..., "calibration_error": ...,
"field": {"plantdoc": {"n": ..., "accuracy": ...}}}}: si aggiornano solo le voci presenti.

Uso: PYTHONPATH=src python scripts/pubblica_lettori.py NUOVO.onnx --misure misure.json [--ipotesi hypotheses.json]
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from plantcare.modello_web import byte_modello, dividi  # noqa: E402

VOCI = ("test_accuracy", "test_macro_f1", "calibration_error", "field", "prova", "test_note")


def forma(dati):
    """Ingressi e uscite (nome, dimensioni) e nomi, tipi e misure dei pesi: quello che non deve cambiare."""
    import onnx
    g = onnx.load_from_string(dati).graph
    io = [[(v.name, [d.dim_value or d.dim_param for d in v.type.tensor_type.shape.dim]) for v in w] for w in (g.input, g.output)]
    return io, {t.name: (t.data_type, tuple(t.dims)) for t in g.initializer}, [(n.op_type, tuple(n.input), tuple(n.output)) for n in g.node]


def cambiati(prima, dopo):
    """Nomi dei pesi che cambiano; errore se cambia qualcos'altro."""
    a, b = forma(prima), forma(dopo)
    if a != b:
        raise SystemExit("il modello nuovo non ha la stessa struttura di quello pubblicato: serve scripts/build_web.py")
    import onnx
    from onnx import numpy_helper as nh
    ga, gb = ({t.name: t for t in onnx.load_from_string(d).graph.initializer} for d in (prima, dopo))
    return [k for k in ga if ga[k].raw_data != gb[k].raw_data or not (nh.to_array(ga[k]) == nh.to_array(gb[k])).all()]


def aggiorna_misure(readers, misure):
    for testa, m in misure.items():
        ignote = set(m) - set(VOCI)
        if testa not in readers or ignote:
            raise SystemExit(f"misure non riconosciute: {testa} {sorted(ignote)}")
        readers[testa].update(m)
    return readers


def versione_dopo(testo):
    """sw.js con la versione della copia fuori rete aumentata di uno."""
    m = re.search(r"plantcare-app-v(\d+)", testo)
    return testo.replace(m.group(0), f"plantcare-app-v{int(m.group(1)) + 1}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("modello")
    ap.add_argument("--misure", required=True)
    ap.add_argument("--ipotesi", default="")
    ap.add_argument("--app", default=str(ROOT / "app"))
    ap.add_argument("--sw", default=str(ROOT / "sw.js"))
    ap.add_argument("--teste", nargs="*", default=["disease"], help="lettori che possono cambiare")
    a = ap.parse_args()
    app, nuovo = Path(a.app), Path(a.modello).read_bytes()
    diversi = cambiati(byte_modello(app / "model"), nuovo)
    altri = [k for k in diversi if not any(f"heads.{t}." in k or f"branches.{t}." in k for t in a.teste)]
    if altri or not diversi:
        raise SystemExit(f"pesi cambiati fuori dai lettori {a.teste}: {altri[:5]}" if altri else "il modello è uguale a quello pubblicato")
    fr = app / "data" / "readers.json"
    readers = aggiorna_misure(json.load(open(fr, encoding="utf-8")), json.load(open(a.misure, encoding="utf-8")))
    fr.write_text(json.dumps(readers, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    if a.ipotesi:
        h = json.load(open(a.ipotesi, encoding="utf-8"))
        h.get("disease", {}).pop("colture_per_classe", None)
        (app / "data" / "hypotheses.json").write_text(json.dumps(h, ensure_ascii=False), encoding="utf-8")
    d = dividi(nuovo, app / "model", "plantcare.onnx")
    sw = Path(a.sw)
    sw.write_text(versione_dopo(sw.read_text(encoding="utf-8")), encoding="utf-8")
    print("pesi cambiati:", len(diversi), "| modello", d["versione"], round(d["byte"] / 1e6, 1), "MB in", len(d["parti"]), "parti |",
          re.search(r"plantcare-app-v\d+", sw.read_text(encoding="utf-8")).group(0))


if __name__ == "__main__":
    main()
