"""Rende più fedele la versione a 8 bit di un modello ONNX, quasi senza cambiarne peso e tempi (giro BI).

A 8 bit ogni strato arrotonda i valori in ingresso su 256 gradini larghi quanto il valore più grande. Nei modelli come
BioCLIP 2 e Pl@ntDINO pochissimi canali (qualche unità su 4096) arrivano a valori centinaia di volte più grandi degli
altri: i gradini diventano larghi e tutto il resto si perde nell'arrotondamento. Qui quei canali si tolgono dal conto a 8
bit e si calcolano a parte in virgola mobile: sono pochi, quindi costano quasi nulla.

- misura: per ogni strato, minimo e massimo di ogni canale su foto di validazione;
- ripara: sceglie i canali da separare (al massimo --canali per strato, finché l'ampiezza che resta scende sotto
          --quota di quella di partenza) e riscrive il grafo, anche partendo dal modello già pubblicato a 8 bit.

Uso: PYTHONPATH=src python scripts/otto_bit_fedele.py misura MODELLO.onnx CANALI.npz --foto elenco.txt [--quante 40]
     PYTHONPATH=src python scripts/otto_bit_fedele.py ripara MODELLO.onnx CANALI.npz NUOVO.onnx [--canali 32] [--quota 0.5]
"""
import argparse
import sys
import time
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))


def arrotondati(g):
    """Ingressi a 8 bit dei prodotti con pesi costanti: valore -> (DynamicQuantizeLinear, [prodotti che lo usano])."""
    costanti = {t.name for t in g.initializer}
    dql = {n.output[0]: n for n in g.node if n.op_type == "DynamicQuantizeLinear"}
    v = {}
    for n in g.node:
        if n.op_type == "MatMulInteger" and n.input[0] in dql and n.input[1] in costanti:
            q = dql[n.input[0]]
            v.setdefault(q.input[0], (q, []))[1].append(n)
    return v


def prepara_foto(p):
    from prova_utente import prepara
    p = Path(p)
    return prepara(p if p.is_absolute() else ROOT / "data" / p)


def misura(modello, dest, lotti, thread=4):
    """Minimo e massimo per canale di ogni ingresso a 8 bit, su tutti i lotti di foto già preparate."""
    import onnxruntime as ort
    m = onnx.load(str(modello))
    nomi = list(arrotondati(m.graph))
    del m.graph.output[:]
    for i, v in enumerate(nomi):
        for op, k in (("Min", "min"), ("Max", "max")):
            m.graph.node.extend([
                helper.make_node("Shape", [v], [f"mis_{i}_{k}_forma"]),
                helper.make_node("Gather", [f"mis_{i}_{k}_forma", "mis_ultimo"], [f"mis_{i}_{k}_canali"]),
                helper.make_node("Concat", ["mis_meno1", f"mis_{i}_{k}_canali"], [f"mis_{i}_{k}_righe"], axis=0),
                helper.make_node("Reshape", [v, f"mis_{i}_{k}_righe"], [f"mis_{i}_{k}_tab"]),
                helper.make_node(f"Reduce{op}", [f"mis_{i}_{k}_tab"], [f"mis_{i}_{k}"], axes=[0], keepdims=0)])
            m.graph.output.append(helper.make_tensor_value_info(f"mis_{i}_{k}", TensorProto.FLOAT, None))
    m.graph.initializer.extend([numpy_helper.from_array(np.array([-1], np.int64), "mis_ultimo"),
                                numpy_helper.from_array(np.array([-1], np.int64), "mis_meno1")])
    so = ort.SessionOptions()
    so.intra_op_num_threads = thread
    s = ort.InferenceSession(m.SerializeToString() if m.ByteSize() < 1.9e9 else str(modello), so)
    entrata, uscite = s.get_inputs()[0].name, [o.name for o in s.get_outputs()]
    basso, alto, t0 = None, None, time.time()
    for k, x in enumerate(lotti):
        r = dict(zip(uscite, s.run(None, {entrata: x})))
        b = [r[f"mis_{i}_min"] for i in range(len(nomi))]
        a = [r[f"mis_{i}_max"] for i in range(len(nomi))]
        basso = b if basso is None else [np.minimum(x, y) for x, y in zip(basso, b)]
        alto = a if alto is None else [np.maximum(x, y) for x, y in zip(alto, a)]
        if k % 20 == 19:
            print(f"  {k + 1} foto, {(time.time() - t0) / (k + 1):.2f} s l'una", flush=True)
    np.savez(dest, nomi=np.array(nomi), **{f"min_{i}": v for i, v in enumerate(basso)}, **{f"max_{i}": v for i, v in enumerate(alto)})
    print("MISURATI", len(nomi), "ingressi su", k + 1, "foto", flush=True)


def scegli(basso, alto, canali, quota):
    """Canali da separare: i più ampi, finché l'ampiezza degli altri scende sotto la quota di quella intera. Se nemmeno
    il massimo dei canali basta a dimezzarla quanto chiesto, si tengono solo se aiutano comunque almeno di un quinto."""
    def ampiezza(tieni):
        return max(0.0, float(alto[tieni].max())) - min(0.0, float(basso[tieni].min()))
    ordine = np.argsort(-np.maximum(np.abs(basso), np.abs(alto)))
    tutto = ampiezza(ordine)
    if tutto <= 0:
        return [], 1.0
    migliore = ([], 1.0)
    for k in (1, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128):
        if k > canali or k >= len(ordine) // 4:
            break
        r = ampiezza(ordine[k:]) / tutto
        if r <= quota:
            # oltre la quota si va avanti solo finché raddoppiare i canali dimezza quasi l'ampiezza
            if migliore[1] > quota or r < 0.75 * migliore[1]:
                migliore = (sorted(int(i) for i in ordine[:k]), r)
            else:
                break
        elif r < 0.8 * migliore[1]:
            migliore = (sorted(int(i) for i in ordine[:k]), r)
    return migliore


def ripara(modello, misure, dest, canali, quota):
    m = onnx.load(str(modello))
    g = m.graph
    cost = {t.name: t for t in g.initializer}
    v = arrotondati(g)
    mis = np.load(misure)
    dove = {str(n): i for i, n in enumerate(mis["nomi"])}
    usi = {}
    for n in g.node:
        for i in n.input:
            usi.setdefault(i, []).append(n)
    nodi, dopo, fatti, separati = list(g.node), {}, 0, 0
    prima = {}
    for k, (nome, (q, prodotti)) in enumerate(v.items()):
        if nome not in dove:
            continue
        i = dove[nome]
        idx, r = scegli(mis[f"min_{i}"], mis[f"max_{i}"], canali, quota)
        if not idx:
            continue
        C, tag = len(mis[f"min_{i}"]), f"otto_{k}"
        maschera = np.ones(C, np.float32)
        maschera[idx] = 0
        g.initializer.extend([numpy_helper.from_array(maschera, f"{tag}_maschera"),
                              numpy_helper.from_array(np.array(idx, np.int64), f"{tag}_canali")])
        prima.setdefault(q.name, []).extend([
            helper.make_node("Mul", [nome, f"{tag}_maschera"], [f"{tag}_resto"], name=f"{tag}_resto"),
            helper.make_node("Gather", [nome, f"{tag}_canali"], [f"{tag}_separati"], name=f"{tag}_separati", axis=-1)])
        q.input[0] = f"{tag}_resto"
        for j, p in enumerate(prodotti):
            # prodotto -> Cast -> Mul(scala): dopo la scala si somma il contributo dei canali separati
            cast = usi[p.output[0]][0]
            mul = usi[cast.output[0]][0]
            assert cast.op_type == "Cast" and mul.op_type == "Mul", (p.name, cast.op_type, mul.op_type)
            W = numpy_helper.to_array(cost[p.input[1]])
            zero = numpy_helper.to_array(cost[p.input[3]]) if len(p.input) > 3 and p.input[3] else 0
            sc = [x for x in mul.input if x != cast.output[0]][0]
            scala = next(n for n in g.node if sc in n.output)  # Mul(scala ingresso, scala pesi)
            sw = next(numpy_helper.to_array(cost[x]) for x in scala.input if x in cost)
            Wf = ((W[idx].astype(np.float32) - np.asarray(zero, np.float32)) * np.asarray(sw, np.float32)).astype(np.float32)
            t = f"{tag}_{j}"
            g.initializer.append(numpy_helper.from_array(Wf, f"{t}_pesi"))
            finale, parte = mul.output[0], f"{t}_parte"
            mul.output[0] = parte
            dopo.setdefault(mul.name, []).extend([
                helper.make_node("MatMul", [f"{tag}_separati", f"{t}_pesi"], [f"{t}_extra"], name=f"{t}_extra"),
                helper.make_node("Add", [parte, f"{t}_extra"], [finale], name=f"{t}_somma")])
        fatti += 1
        separati += len(idx)
    ordinati = []
    for n in nodi:
        ordinati += prima.get(n.name, []) if n.op_type == "DynamicQuantizeLinear" else []
        ordinati.append(n)
        ordinati += dopo.get(n.name, []) if n.op_type == "Mul" else []
    del g.node[:]
    g.node.extend(ordinati)
    onnx.checker.check_model(m, full_check=False) if m.ByteSize() < 1.9e9 else None
    onnx.save(m, str(dest))
    print(f"RIPARATI {fatti} ingressi su {len(v)}, {separati} canali separati; "
          f"{Path(modello).stat().st_size / 1e6:.1f} -> {Path(dest).stat().st_size / 1e6:.1f} MB", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cosa", choices=["misura", "ripara"])
    ap.add_argument("file", nargs="+", type=Path)
    ap.add_argument("--foto", type=Path, help="elenco di foto di validazione, una per riga")
    ap.add_argument("--quante", type=int, default=40)
    ap.add_argument("--canali", type=int, default=32)
    ap.add_argument("--quota", type=float, default=0.5)
    ap.add_argument("--thread", type=int, default=4)
    a = ap.parse_args()
    if a.cosa == "misura":
        foto = a.foto.read_text(encoding="utf-8").splitlines()[:a.quante]
        misura(a.file[0], a.file[1], (prepara_foto(p) for p in foto), a.thread)
    else:
        ripara(*a.file[:3], a.canali, a.quota)


if __name__ == "__main__":
    main()
