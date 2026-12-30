"""Motore del modello nel browser (app/motore*.js): lettura a pezzi senza copie, worker, guardia degli errori.
La prova nel browser (scripts/prova_motore.js) gira solo con Playwright e il modello."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"


def test_la_pagina_carica_guardia_motore_e_app_nell_ordine_giusto():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    ordine = [html.index(f"app/{f}") for f in ("guardia.js", "motore-comune.js", "motore.js", "app.js")]
    assert ordine == sorted(ordine) and html.index("app/guardia.js") < html.index("app/ort/ort.wasm.min.js")
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    for f in ("guardia.js", "motore-comune.js", "motore.js", "motore-lavoro.js"):
        assert (APP / f).exists() and f"./app/{f}" in sw


def test_l_app_usa_il_motore_e_non_copia_il_modello_nella_pagina():
    js = (APP / "app.js").read_text(encoding="utf-8")
    assert "Motore.apri" in js and "InferenceSession" not in js and "new ort." not in js
    assert "scaricaModello" not in js and "preparaMotore" not in js
    assert "return { data: data, dims: [B, 3, lato, lato] }" in js  # il tensore lo costruisce il motore
    for pezzo in ("LATO_FOTO = 2048", "revokeObjectURL", "secondoRiposa", "avvioInterrotto", "__plantcareAvviato"):
        assert pezzo in js


def test_il_worker_non_blocca_la_pagina_e_ha_il_ripiego():
    lavoro = (APP / "motore-lavoro.js").read_text(encoding="utf-8")
    assert "importScripts(" in lavoro and "creaSessioneDaParti" in lavoro and "typeof Worker" in lavoro
    motore = (APP / "motore.js").read_text(encoding="utf-8")
    assert "new Worker(" in motore and "function diretto" in motore and "plantcare-un-thread" in motore


def test_service_worker_non_resta_appeso_con_poco_segnale():
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert "ATTESA_RETE" in sw and "Promise.race" in sw and "no-cache" in sw
    assert "async function salva" in sw  # una sola versione per file


def test_versione_dello_script_nella_pagina_cambia_con_il_codice():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for f in ("guardia.js", "motore-comune.js", "motore.js", "app.js"):
        assert re.search(rf"app/{re.escape(f)}\?v=\d{{8}}[a-z]", html)


def _node():
    return shutil.which("node")


@pytest.mark.skipif(_node() is None, reason="Node non disponibile")
def test_lettura_a_pezzi_da_gli_stessi_risultati(tmp_path):
    """Un piccolo modello si divide in parti, si riscrive come grafo + riferimenti alle parti (come fa il browser) e
    ONNX Runtime dà gli stessi numeri del modello intero; con parti piccole alcuni pesi finiscono a cavallo di due parti."""
    onnx = pytest.importorskip("onnx")
    ort = pytest.importorskip("onnxruntime")
    np = pytest.importorskip("numpy")
    from onnx import TensorProto, helper, numpy_helper
    rng = np.random.default_rng(3)
    w1, w2 = rng.standard_normal((64, 64)).astype("float32"), rng.standard_normal((64, 32)).astype("float32")
    b1 = rng.standard_normal(64).astype("float32")
    inits = [numpy_helper.from_array(w1, "w1"), numpy_helper.from_array(w2, "w2"), helper.make_tensor("b1", TensorProto.FLOAT, [64], b1.tolist())]
    nodes = [helper.make_node("MatMul", ["x", "w1"], ["h"]), helper.make_node("Add", ["h", "b1"], ["h2"]),
             helper.make_node("Relu", ["h2"], ["h3"]), helper.make_node("MatMul", ["h3", "w2"], ["y"])]
    g = helper.make_graph(nodes, "g", [helper.make_tensor_value_info("x", TensorProto.FLOAT, [1, 64])],
                          [helper.make_tensor_value_info("y", TensorProto.FLOAT, [1, 32])], inits)
    m = helper.make_model(g, opset_imports=[helper.make_opsetid("", 17)])
    m.ir_version = 8
    dati = m.SerializeToString()
    assert any(t.raw_data and len(t.raw_data) >= 2048 for t in m.graph.initializer)
    parti = [dati[i:i + 5000] for i in range(0, len(dati), 5000)]
    cart = tmp_path / "parti"
    cart.mkdir()
    for i, p in enumerate(parti):
        (cart / f"m.onnx.{i}").write_bytes(p)
    script = (
        "const fs=require('fs');const g={};new Function('self',fs.readFileSync(process.argv[1],'utf8'))(g);"
        "const n=Number(process.argv[3]);const parti=[];for(let i=0;i<n;i++)parti.push(new Uint8Array(fs.readFileSync(process.argv[2]+'/m.onnx.'+i)));"
        "const r=g.MotoreComune.riscrivi(parti,'m.onnx');fs.writeFileSync(process.argv[2]+'/g.onnx',r.grafo);"
        "fs.writeFileSync(process.argv[2]+'/m.onnx.x',r.extra);console.log(JSON.stringify(r.stat));"
    )
    r = subprocess.run(["node", "-e", script, str(APP / "motore-comune.js"), str(cart), str(len(parti))], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    stat = json.loads(r.stdout)
    assert stat["grandi"] == 2 and stat["aCavallo"] >= 1  # i due pesi grandi (il piccolo resta nel grafo), almeno uno a cavallo
    x = rng.standard_normal((1, 64)).astype("float32")
    a = ort.InferenceSession(dati).run(None, {"x": x})[0]
    b = ort.InferenceSession(str(cart / "g.onnx")).run(None, {"x": x})[0]
    assert np.array_equal(a, b)
    assert (cart / "g.onnx").stat().st_size < len(dati) / 4  # il grafo è molto più piccolo del modello


def _playwright():
    try:
        radice = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()
    except OSError:
        return None
    return radice if radice and (Path(radice) / "playwright").exists() else None


@pytest.mark.skipif(_playwright() is None or not (APP / "model" / "parti.json").exists(), reason="Playwright o modello non disponibili")
def test_prova_del_motore_nel_browser():
    env = dict(os.environ, NODE_PATH=_playwright())
    r = subprocess.run(["node", str(ROOT / "scripts" / "prova_motore.js")], capture_output=True, text=True, env=env, timeout=280)
    assert r.returncode == 0 and "MALE" not in r.stdout, r.stdout[-1500:] + r.stderr[-500:]
