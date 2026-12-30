"""Colture aggiunte dopo il modello (app/colture_nuove.js, app/data/colture_nuove.json, scripts/colture_nuove_lettore.py):
il lettore supplementare non deve toccare il modello e deve restare coerente con i dati dell'app."""
import base64
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
DATI = APP / "data" / "colture_nuove.json"
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")


def js(codice, dati):
    """Esegue codice JS con C = ColtureNuove e `dati` (JSON) a disposizione; ritorna il JSON stampato."""
    script = (f"const C=require({json.dumps(str(APP / 'colture_nuove.js'))});const D={json.dumps(dati)};"
              f"{codice}")
    # il codice passa dall'ingresso standard: i dati veri del lettore superano i 128 KB che Linux ammette in un solo argomento
    r = subprocess.run(["node", "-"], input=script, capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def piccolo(dim=4, modo="mix"):
    """Lettore di prova: 3 colture del modello (a, b, c) e 2 nuove (x, y) su impronte di 4 valori."""
    W = np.array([[100, 0, 0, 0], [0, 100, 0, 0], [0, 0, 100, 0], [0, 0, 0, 100], [60, 0, 0, 60]], dtype=np.int8)
    return {
        "vecchie": 3, "dim": dim, "modo": modo, "etichette": ["a", "b", "c", "x", "y"],
        "classi": [{"label": "x", "name": "Xx", "family": "F", "gruppo": "g"}, {"label": "y", "name": "Yy"}],
        "scala": [0.1] * 5, "bias": [0.0] * 5, "pesi": base64.b64encode(W.tobytes()).decode(),
        "misure": {"per_coltura": {"x": [9, 10, 0.9]}},
    }


def leggi_py(d, f, pm=0.0):
    """Probabilità del lettore (come app/colture_nuove.js); pm = probabilità più alta data dal modello a una sua coltura."""
    W = np.frombuffer(base64.b64decode(d["pesi"]), dtype=np.int8).reshape(len(d["etichette"]), d["dim"]).astype(np.float64)
    f = np.asarray(f, dtype=np.float64)
    z = np.asarray(d["scala"]) * (W @ (f / np.linalg.norm(f))) + np.asarray(d["bias"])
    z[d["vecchie"]:] -= float(d.get("spinta_modello", 0.0)) * pm
    e = np.exp(z - z.max())
    return e / e.sum()


READERS3 = {"plant": {"classes": [{"label": "a", "name": "A"}, {"label": "b", "name": "B"}, {"label": "c", "name": "C"}]}}
CARICA = "const R=JSON.parse(JSON.stringify(%s));const ok=C.carica(D,R);"


def prova(d, f, p=(0.6, 0.3, 0.1)):
    codice = (CARICA % json.dumps(READERS3)) + (f"const res={{plant:{json.dumps(list(p))},bioclip2:{json.dumps(list(f))}}};"
              "C.estendi(res);console.log(JSON.stringify({ok:ok,n:R.plant.classes.length,labels:R.plant.classes.map(c=>c.label),"
              "plant:res.plant,cn:res.coltureNuove||null,nuova:R.plant.classes.map(c=>!!c.nuova)}))")
    return js(codice, d)


def test_classi_nuove_in_coda_e_probabilita_che_sommano_a_uno():
    d = piccolo()
    o = prova(d, [0, 0, 0, 5])
    assert o["ok"] and o["n"] == 5 and o["labels"] == ["a", "b", "c", "x", "y"] and o["nuova"] == [False] * 3 + [True] * 2
    assert abs(sum(o["plant"]) - 1) < 1e-9 and len(o["plant"]) == 5
    q = leggi_py(d, [0, 0, 0, 5])
    G = q[3:].sum()
    assert o["cn"]["G"] == pytest.approx(G)
    assert o["plant"][:3] == pytest.approx([p * (1 - G) for p in (0.6, 0.3, 0.1)])
    assert o["plant"][3:] == pytest.approx(list(q[3:]))
    assert o["plant"].index(max(o["plant"])) in (3, 4)  # foto simile a una coltura nuova: vince la nuova


def test_foto_di_coltura_del_modello_resta_com_e():
    d = piccolo()
    d["scala"] = [0.3] * 5
    o = prova(d, [5, 0, 0, 0], p=(0.9, 0.05, 0.05))
    q = leggi_py(d, [5, 0, 0, 0])
    assert q[3:].sum() < 0.35 and o["plant"][0] == max(o["plant"])
    assert o["plant"][:3] == pytest.approx([p * (1 - q[3:].sum()) for p in (0.9, 0.05, 0.05)])


def test_modo_porta_la_nuova_conta_solo_se_e_la_prima():
    d = piccolo(modo="porta")
    d["scala"] = [0.05] * 5  # lettore incerto: nessuna coltura sopra le altre in modo netto
    o = prova(d, [1, 1, 1, 1.2], p=(0.6, 0.3, 0.1))
    q = leggi_py(d, [1, 1, 1, 1.2])
    if q.argmax() < 3:
        assert o["plant"][3:] == [0, 0] and o["plant"][:3] == pytest.approx([0.6, 0.3, 0.1])
    else:
        assert o["plant"][3:] == pytest.approx(list(q[3:]))


def test_senza_impronta_le_colture_nuove_valgono_zero_e_il_resto_non_cambia():
    d = piccolo()
    codice = (CARICA % json.dumps(READERS3)) + "const res={plant:[0.6,0.3,0.1]};C.estendi(res);console.log(JSON.stringify(res.plant))"
    assert js(codice, d) == [0.6, 0.3, 0.1, 0, 0]


def test_piu_il_modello_e_sicuro_piu_prove_servono_per_una_coltura_nuova():
    d = piccolo()
    d["spinta_modello"] = 3.0
    f = [0.8, 0, 0, 0.6]                     # impronta fra la coltura a (modello) e la nuova y
    sicuro = prova(d, f, p=(0.96, 0.03, 0.01))["cn"]["G"]
    incerto = prova(d, f, p=(0.40, 0.35, 0.25))["cn"]["G"]
    assert incerto > sicuro                  # con il modello sicuro la coltura nuova pesa meno
    d["spinta_modello"] = 0.0
    assert prova(d, f, p=(0.96, 0.03, 0.01))["cn"]["G"] == pytest.approx(prova(d, f, p=(0.40, 0.35, 0.25))["cn"]["G"])
    # e il calcolo in Python (usato per misurare) dà lo stesso numero
    d["spinta_modello"] = 3.0
    G = leggi_py(d, f, 0.96)[3:].sum()
    assert prova(d, f, p=(0.96, 0.03, 0.01))["cn"]["G"] == pytest.approx(G, abs=1e-9)


def test_dati_incoerenti_lasciano_l_app_com_era():
    d = piccolo()
    for guasto in (lambda x: x.update(vecchie=4), lambda x: x.update(etichette=["a", "c", "b", "x", "y"]),
                   lambda x: x.update(pesi="AAAA"), lambda x: x.update(scala=[1]), lambda x: x.update(classi=[])):
        x = json.loads(json.dumps(d))
        guasto(x)
        codice = (CARICA % json.dumps(READERS3)) + ("const res={plant:[0.6,0.3,0.1],bioclip2:[1,2,3,4]};C.estendi(res);"
                                                    "console.log(JSON.stringify({ok:ok,n:R.plant.classes.length,p:res.plant,a:C.attivo()}))")
        o = js(codice, x)
        assert o == {"ok": False, "n": 3, "p": [0.6, 0.3, 0.1], "a": False}


def test_una_sola_estensione_per_foto():
    d = piccolo()
    codice = (CARICA % json.dumps(READERS3)) + ("const res={plant:[0.6,0.3,0.1],bioclip2:[0,0,0,5]};C.estendi(res);const a=res.plant.slice();"
                                                "C.estendi(res);console.log(JSON.stringify({a:a,b:res.plant}))")
    o = js(codice, d)
    assert o["a"] == o["b"]


def test_nota_per_la_coltura_nuova():
    d = piccolo()
    codice = (CARICA % json.dumps(READERS3)) + "console.log(JSON.stringify([C.nota('x'),C.ePerNuova('x'),C.ePerNuova('a')]))"
    nota, si, no = js(codice, d)
    assert "9 volte su 10" in nota and si is True and no is False


# ---------------------------------------------------------------- dati veri dell'app
@pytest.mark.skipif(not DATI.exists(), reason="app/data/colture_nuove.json non ancora generato")
class TestDatiVeri:
    D = json.loads(DATI.read_text(encoding="utf-8")) if DATI.exists() else {}
    READERS = json.load(open(APP / "data" / "readers.json", encoding="utf-8"))
    CONF = json.load(open(ROOT / "configs" / "colture_nuove.json", encoding="utf-8"))

    def test_il_modello_pubblicato_non_cambia(self):
        assert len(self.READERS["plant"]["classes"]) == self.D["vecchie"] == 56  # test_webapp: le uscite del modello sono 56

    def test_etichette_nell_ordine_del_modello_e_poi_le_nuove(self):
        vecchie = [c["label"] for c in self.READERS["plant"]["classes"]]
        nuove = [c["label"] for c in self.CONF["colture"]]
        assert self.D["etichette"] == vecchie + nuove
        assert [c["label"] for c in self.D["classi"]] == nuove
        assert not set(vecchie) & set(nuove)

    def test_forma_dei_pesi(self):
        n = len(self.D["etichette"])
        assert len(base64.b64decode(self.D["pesi"])) == n * self.D["dim"] == n * 768
        assert len(self.D["scala"]) == len(self.D["bias"]) == n
        assert self.D["modo"] in ("mix", "porta")

    def test_ogni_coltura_nuova_ha_nome_famiglia_e_ospiti(self):
        crops = {x for c in self.READERS["disease"]["classes"] for x in (c.get("crops") or [])}
        for c in self.D["classi"]:
            assert c["name"] and c["family"], c
            assert c["label"] in crops, f"{c['label']} non è ospite di nessuna malattia: l'app scarterebbe tutte le malattie"

    def test_misure_dichiarate(self):
        m = self.D["misure"]
        assert m["prova"]["nuove_n"] > 200 and 0 < m["prova"]["nuove_top1"] <= 100
        # regola per accettare classi nuove (docs/miglioramento.md): le colture già presenti perdono al più 2 punti se le nuove
        # sono giuste almeno nel 75% dei casi; misurato sulla risposta intera dell'app (modello + lettore supplementare)
        app = m["app"]
        assert app["vecchie_n"] > 1000 and app["vecchie_perdita"] <= 2.0, "il lettore supplementare rovina troppe colture del modello"
        assert app["nuove_n"] > 200 and app["nuove_dopo"] >= 75.0, "le colture nuove sono riconosciute troppo poco"
        assert set(m["per_coltura"]) <= {c["label"] for c in self.D["classi"]}

    def test_js_e_python_danno_le_stesse_probabilita(self):
        rng = np.random.default_rng(3)
        f = rng.normal(size=768).tolist()
        vecchie = self.READERS["plant"]["classes"]
        p = [1.0 / len(vecchie)] * len(vecchie)
        codice = ("const R={plant:{classes:%s}};C.carica(D,R);const res={plant:%s,bioclip2:%s};C.estendi(res);"
                  "console.log(JSON.stringify(res.plant))") % (json.dumps(vecchie), json.dumps(p), json.dumps(f))
        o = js(codice, self.D)
        q = leggi_py(self.D, f, max(p))
        G = q[56:].sum()
        atteso = list(np.array(p) * (1 - G)) + list(q[56:]) if self.D["modo"] == "mix" or q.argmax() >= 56 else p + [0] * (len(q) - 56)
        assert o == pytest.approx(atteso, abs=1e-9)

    def test_pagina_e_service_worker_li_conoscono(self):
        assert "app/colture_nuove.js" in (ROOT / "index.html").read_text(encoding="utf-8")
        sw = (ROOT / "sw.js").read_text(encoding="utf-8")
        assert "./app/colture_nuove.js" in sw and "./app/data/colture_nuove.json" in sw
        # il file è caricato prima di app.js (che lo usa)
        h = (ROOT / "index.html").read_text(encoding="utf-8")
        assert h.index("app/colture_nuove.js") < h.index("app/app.js")


# ---------------------------------------------------------------- script di addestramento
def _script():
    pytest.importorskip("torch")
    import sys
    sys.path.insert(0, str(ROOT / "scripts"))
    import colture_nuove_lettore as cl
    return cl


def test_unisci_somma_a_uno_e_il_modo_porta_azzera_la_nuova_se_non_e_prima():
    cl = _script()
    n = cl.N_MODELLO
    p = np.full((2, n), 1.0 / n)
    q = np.zeros((2, n + 2))
    q[0, 3], q[0, n], q[0, n + 1] = 0.5, 0.3, 0.2   # la prima è una coltura del modello: la porta resta chiusa
    q[1, n], q[1, n + 1], q[1, 5] = 0.6, 0.3, 0.1   # la prima è nuova
    for modo in ("mix", "porta"):
        f = cl.unisci(p, q, modo)
        assert f.shape == (2, n + 2) and f.sum(1) == pytest.approx([1.0, 1.0])
    mix, porta = cl.unisci(p, q, "mix"), cl.unisci(p, q, "porta")
    assert mix[0, n] == pytest.approx(0.3) and mix[0, 0] == pytest.approx((1 - 0.5) / n)
    assert porta[0, n:].tolist() == [0, 0] and porta[0, :n] == pytest.approx(p[0])
    assert porta[1] == pytest.approx(mix[1])


def test_valuta_app_conta_le_colture_del_modello_rovinate_e_le_nuove_giuste(monkeypatch):
    cl = _script()
    n = cl.N_MODELLO
    monkeypatch.setattr(cl, "logit", lambda X, W, b, T=1.0: X)  # i logit del lettore si danno già fatti
    z = np.full((4, n + 1), -20.0)
    z[0, 0] = 10      # A: coltura 0 del modello, il lettore è d'accordo
    z[1, n] = 10      # B: coltura 1 del modello, ma il lettore dice "nuova": rovinata
    z[2, n] = 10      # C: coltura nuova, il lettore la riconosce
    z[3, 5] = 10      # D: coltura nuova, ma il lettore dice coltura 5 del modello: sbagliata
    pa = np.full((4, n), 0.001)
    pa[0, 0] = pa[1, 1] = pa[2, 5] = pa[3, 5] = 0.9
    pa /= pa.sum(1, keepdims=True)
    y = np.array([0, 1, n, n])
    o = cl.valuta_app(z, y, None, None, 1.0, np.arange(4), pa, "mix")
    assert (o["vecchie_n"], o["vecchie_prima"], o["vecchie_dopo"], o["vecchie_rovinate"]) == (2, 100.0, 50.0, 1)
    assert (o["nuove_n"], o["nuove_dopo"], o["vecchie_perdita"]) == (2, 50.0, 50.0)
    # il modo "porta" dà lo stesso qui: B e C hanno la coltura nuova al primo posto
    assert cl.valuta_app(z, y, None, None, 1.0, np.arange(4), pa, "porta")["vecchie_rovinate"] == 1


def test_la_spinta_del_modello_dipende_dalla_sua_sicurezza(monkeypatch):
    cl = _script()
    n = cl.N_MODELLO
    monkeypatch.setattr(cl, "logit", lambda X, W, b, T=1.0: X)
    z = np.zeros((2, n + 2))
    pa = np.full((2, n), 0.0)
    pa[0, 0], pa[1, 0] = 0.9, 0.5
    out = cl.logit_app(z, None, None, 1.0, pa, 2.0)
    assert out[0, n:].tolist() == [-1.8, -1.8] and out[1, n:].tolist() == [-1.0, -1.0]
    assert out[:, :n].sum() == 0 and z.sum() == 0          # le colture del modello e l'originale non cambiano
    assert cl.logit_app(z, None, None, 1.0, pa, 0.0).sum() == 0


def test_la_spinta_abbassa_solo_le_colture_nuove():
    cl = _script()
    b = np.zeros(cl.N_MODELLO + 3)
    b2 = cl.con_spinta(b, 2.0, 1.5)
    assert b2[:cl.N_MODELLO].tolist() == [0.0] * cl.N_MODELLO and b2[cl.N_MODELLO:].tolist() == [-3.0] * 3
    assert b.tolist() == [0.0] * len(b)  # l'originale non cambia


def test_pesi_per_classe_riequilibrano_senza_esagerare():
    cl = _script()
    w = cl.pesi_per_classe(np.array([0] * 100 + [1] * 10 + [2]), 4)
    assert 0.2 <= w.min() and w.max() <= 5.0 and w[0] < w[1] < w[2]
