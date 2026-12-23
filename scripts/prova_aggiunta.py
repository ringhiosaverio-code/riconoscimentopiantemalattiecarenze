"""Quanto guadagna il modello pubblicato se gli si affianca un lettore con occhi nuovi (Pl@ntDINO, altri strati...).

La risposta dell'app (lettori pubblicati ricavati dal suo file, scripts/lettori_pubblicati.py) resta com'è; accanto si
mettono tre lettori addestrati solo sull'ingresso da provare, uniti come gli esperti del giro AW (§48):
    p = softmax(w0 * log p_app + w1 * log p_esperti)
con i pesi scelti sulla validazione. Gli esperti votano solo sulle classi che hanno foto qui; sulle altre si astengono
(vale la risposta dell'app), quindi le classi senza foto non possono peggiorare per colpa loro.

Per le malattie gli esperti non votano su "sana" (--sana app): se votano, i falsi allarmi sulle piante sane quasi
raddoppiano (§63).

Classi nuove (--nuove): malattie che l'app non ha (etichetta "nuova:..."). La probabilità della classe nuova è quella degli
esperti, il resto si divide fra le classi di prima come sopra: p = [(1 - q) * pool, q].

La prova sta tutta sulle foto che nessuno dei due ha visto. Si guardano: malattie giuste, piante sane dette malate e
malattie dette sane, la differenza con l'app sulle stesse foto con l'intervallo al 95%, e i banchi di campo.

Uso: PYTHONPATH=src python scripts/prova_aggiunta.py CARTELLA PEZZI --testa disease --aggiunte plantdino bioclip2:med6
     (un nome con + unisce più ingressi in un solo esperto: "bioclip2+bioclip2:med6")
"""
import argparse
import csv
import json
import random
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import estrai_encoder as ee  # noqa: E402
import improve_readers as ir  # noqa: E402
import lettori_pubblicati as lp  # noqa: E402
import prova_encoder as pe  # noqa: E402
from plantcare import readers as rd  # noqa: E402
from plantcare.metrics import expected_calibration_error  # noqa: E402

SANA = "healthy"


def sinonimi(testa):
    f = {"disease": "sinonimi_malattie.yaml", "pest": "sinonimi_insetti.yaml"}[testa]
    return yaml.safe_load(open(ROOT / "configs" / f, encoding="utf-8")) or {}


def fatte(cartella, encoder):
    return {p for f in (Path(cartella) / encoder).glob("blocco_*.txt") for p in f.read_text(encoding="utf-8").splitlines()}


def encoder_di(nome):
    return set() if nome.startswith("voti:") else {t.split(":")[0] for t in nome.split("+")}


class Voti:
    """Risposte di esperti addestrati altrove (scripts/prova_gettoni.py --voti): percorso -> probabilità delle loro classi."""

    def __init__(self, nome):
        d = torch.load(nome[5:], map_location="cpu", weights_only=True)
        self.classi, self.p, self.dove = d["classi"], d["p"], {p: i for i, p in enumerate(d["paths"])}
        self.lettori = {k: d[k] for k in ("models", "encoder", "base", "lato", "domande") if k in d}

    def __call__(self, paths):
        return self.p[[self.dove[p] for p in paths]]


def unisci(lp0, pe_, voto, w, sana=None):
    """Pool log-lineare; voto = classi dell'esperto dentro quelle dell'app; sulle altre l'esperto ripete l'app.
    Con sana (indice della classe "sana") quanto è probabile che la pianta sia sana lo decide l'app, e gli esperti dicono
    solo quale malattia è: la validazione non ha piante sane del Sud, quindi un loro voto su "sana" non si può pesare."""
    if sana is None:
        massa = lp0.exp()[:, voto].sum(1, keepdim=True)
        le = lp0.clone()
        le[:, voto] = (pe_ * massa).clamp_min(1e-9).log()
        return F.log_softmax(w[0] * lp0 + w[1] * le, 1)
    k = voto != sana
    via = F.one_hot(torch.tensor(sana), lp0.shape[1]).to(lp0) * -1e4
    lm = F.log_softmax(lp0 + via, 1)  # solo malattie
    massa = lm.exp()[:, voto[k]].sum(1, keepdim=True)
    le = lm.clamp_min(-30).clone()
    q = pe_[:, k] / pe_[:, k].sum(1, keepdim=True).clamp_min(1e-9)
    le[:, voto[k]] = (q * massa).clamp_min(1e-9).log()
    r = F.log_softmax(w[0] * lm.clamp_min(-30) + w[1] * le + via, 1)
    ls = lp0[:, sana:sana + 1]
    r = r + torch.log1p(-ls.exp().clamp_max(1 - 1e-7))
    return torch.where(via.bool(), ls, r)


def con_nuove(lp0, pe_, voto, w, vecchie, nuove, sana=None):
    """Pool sulle classi di prima e, in coda, le classi nuove con la probabilità data dagli esperti."""
    if not len(nuove):
        return unisci(lp0, pe_, voto, w, sana).exp()
    q = pe_[:, nuove]
    resto = pe_[:, vecchie] / pe_[:, vecchie].sum(1, keepdim=True).clamp_min(1e-9)
    return torch.cat([unisci(lp0, resto, voto, w, sana).exp() * (1 - q.sum(1, keepdim=True)), q], 1)


def scegli_pesi(lp0, pe_, voto, y, sana=None):
    if sana is not None:  # si pesano solo le foto di piante malate
        lp0, pe_, y = lp0[y != sana], pe_[y != sana], y[y != sana]
    w = torch.tensor([1.0, 0.2], requires_grad=True)
    opt = torch.optim.LBFGS([w], lr=0.2, max_iter=60)

    def passo():
        opt.zero_grad()
        l = unisci(lp0, pe_, voto, w, sana)
        if sana is not None:  # quanto è "sana" non dipende dai pesi: conta l'ordine fra le malattie
            l = l - torch.log1p(-lp0[:, sana:sana + 1].exp().clamp_max(1 - 1e-7))
        perdita = F.nll_loss(l, y)
        perdita.backward()
        return perdita
    opt.step(passo)
    w = w.detach().clamp_min(0)
    if sana is not None:
        return w
    # stessa direzione, scala scelta sull'errore di calibrazione della validazione (come per gli esperti, §48)
    prove = []
    for t in np.arange(0.7, 1.41, 0.02):
        p = unisci(lp0, pe_, voto, w / t).exp().numpy()
        prove.append((expected_calibration_error(p, y.numpy()), float(t)))
    return w / min(prove)[1]


def misure(p, y, src, s):
    pr = p.argmax(1)
    r = {"n": len(y), "tutte": 100 * (pr == y).mean(), "ece": 100 * expected_calibration_error(p, y)}
    if s is not None:
        r["malate"] = 100 * (pr[y != s] == y[y != s]).mean()
        r["sane_dette_malate"], r["n_sane"] = int((pr[y == s] != s).sum()), int((y == s).sum())
        r["malate_dette_sane"] = int((pr[y != s] == s).sum())
    r["per_fonte"] = {f: [round(100 * float((pr[src == f] == y[src == f]).mean()), 1), int((src == f).sum())] for f in sorted(set(src))}
    return {k: (round(float(v), 2) if isinstance(v, (float, np.floating)) else v) for k, v in r.items()}


def perse_a_pari_allarmi(p, y, s, allarmi):
    """Malattie dette sane quando la soglia su "sana" lascia lo stesso numero di falsi allarmi dell'app."""
    m = np.delete(p, s, 1).max(1) - p[:, s]  # > 0: l'app direbbe "malata"
    soglia = np.sort(m[y == s])[::-1][min(allarmi, int((y == s).sum()) - 1)]
    return int((m[y != s] <= soglia).sum())


def banchi(testa, S):
    out = []
    for n in ("banco_agrumi", "banco_colture", "banco_casi"):
        for v in json.load(open(ROOT / f"configs/{n}.json", encoding="utf-8")):
            vere = v.get("accettate", [v.get(testa)]) if testa == "disease" else [v.get(testa)]
            vere = [S.get(x, x) for x in vere if x]
            if vere:
                out.append((v["path"], v.get("caso", v["fonte"]), vere))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cartella")
    ap.add_argument("pezzi")
    ap.add_argument("--testa", default="disease", choices=["disease", "pest"])
    ap.add_argument("--aggiunte", nargs="+", default=["plantdino"])
    ap.add_argument("--servono", nargs="*", default=[], help="encoder che ogni foto deve avere (stesse foto per tutti)")
    ap.add_argument("--lettori", type=int, default=3)
    ap.add_argument("--cap", type=int, default=0, help="al più tante foto di addestramento per classe (10 volte per le sane)")
    ap.add_argument("--senza-fonti", nargs="*", default=[], help="fonti da non usare per addestrare gli esperti")
    ap.add_argument("--senza-classi", nargs="*", default=[], help="classi su cui gli esperti si astengono (foto non adatte)")
    ap.add_argument("--sana", choices=["app", "vota"], default="app", help="chi decide se la pianta è sana (malattie)")
    ap.add_argument("--nuove", nargs="*", default=[], help="classi che l'app non ha, da aggiungere in coda")
    ap.add_argument("--guarda", nargs="*", default=[], help="classi di cui scrivere anche giuste e falsi (es. fumaggine)")
    ap.add_argument("--thread", type=int, default=4)
    ap.add_argument("--out", default="")
    ap.add_argument("--salva", default="", help="salva gli esperti dell'ultima aggiunta per scripts/unisci_modello.py")
    a = ap.parse_args()
    torch.set_num_threads(a.thread)
    C, S = Path(a.cartella), sinonimi(a.testa)
    R = json.load(open(ROOT / "app/data/readers.json", encoding="utf-8"))
    V = [S.get(c["label"], c["label"]) for c in R[a.testa]["classes"]]
    n_app, V = len(V), V + a.nuove
    pos, s = {c: i for i, c in enumerate(V)}, V.index(SANA) if SANA in V else None

    rows = [r for r in csv.DictReader(open(C / "righe.csv", encoding="utf-8")) if r[a.testa]]
    for r in rows:
        r[a.testa] = S.get(r[a.testa], r[a.testa])
    rows = [r for r in rows if r[a.testa] in pos]
    nuovi = set(a.servono).union(*[encoder_di(n) for n in a.aggiunte])
    voti = {n: Voti(n) for n in a.aggiunte if n.startswith("voti:")}
    hanno = set.intersection(*[fatte(C, e) for e in nuovi or {"bioclip2"}])
    app = set.intersection(*[fatte(C, e) for e in ("leggeri", "bioclip2", "plantnet")])
    for v in voti.values():
        app &= set(v.dove)
    rows = [r for r in rows if r["path"] in hanno and (r["split"] == "train" or r["path"] in app)]
    rows = [r for r in rows if r["split"] != "train" or (r["source"] not in a.senza_fonti and r[a.testa] not in a.senza_classi)]
    if a.cap:
        rng, viste, tenute = random.Random(1), Counter(), []
        for r in rng.sample(rows, len(rows)):
            tetto = a.cap * (10 if r[a.testa] == SANA else 1)
            if r["split"] != "train" or viste[r[a.testa]] < tetto:
                viste[r[a.testa]] += r["split"] == "train"
                tenute.append(r)
        rows = tenute
    parti = {sp: [r for r in rows if r["split"] == sp] for sp in ("train", "val", "test")}
    B = [b for b in banchi(a.testa, S) if b[0] in hanno and b[0] in app]
    print(a.testa, {k: len(v) for k, v in parti.items()}, "banchi", len(B), flush=True)
    Y = {sp: torch.tensor([pos[r[a.testa]] for r in parti[sp]]) for sp in ("val", "test")}
    L0 = {sp: torch.from_numpy(lp.risposte(a.pezzi, C, [r["path"] for r in parti[sp]], a.thread)[a.testa]).clamp_min(1e-9).log()
          for sp in ("val", "test")}
    if B:
        L0["banchi"] = torch.from_numpy(lp.risposte(a.pezzi, C, [b[0] for b in B], a.thread)[a.testa]).clamp_min(1e-9).log()
    y, src = Y["test"].numpy(), np.array([r["source"] for r in parti["test"]])
    vuote = lambda p: np.pad(p, ((0, 0), (0, len(a.nuove))))  # noqa: E731 - l'app non conosce le classi nuove
    p0 = vuote(L0["test"].exp().numpy())
    ris = {"app": misure(p0, y, src, s)}
    ok0 = p0.argmax(1) == y

    def guarda(pr):  # classe: riconosciute, foto della classe, altre foto dette così
        return {c: [int(((pr == pos[c]) & (y == pos[c])).sum()), int((y == pos[c]).sum()), int(((pr == pos[c]) & (y != pos[c])).sum())]
                for c in (S.get(x, x) for x in a.guarda)}

    def riga_banchi(p):
        pr, out = p.argmax(1), {}
        for f in dict.fromkeys(b[1] for b in B):
            i = [k for k, b in enumerate(B) if b[1] == f]
            out[f] = f"{sum(V[pr[k]] in B[k][2] for k in i)}/{len(i)}"
        return out
    if a.guarda:
        ris["app"]["guarda"] = guarda(p0.argmax(1))
    if B:
        ris["app"]["banchi"] = riga_banchi(L0["banchi"].numpy())
    print("app", json.dumps(ris["app"], ensure_ascii=False), flush=True)
    for nome in a.aggiunte:
        if nome in voti:
            tutte = torch.tensor([pos[c] for c in voti[nome].classi])
            P = {sp: voti[nome]([r["path"] for r in parti[sp]]) for sp in ("val", "test")}
            pb, valori = (voti[nome]([b[0] for b in B]) if B else None), 0
        else:
            car = {sp: pe.Caratteristiche(C, [r["path"] for r in parti[sp]]) for sp in parti}
            X = {sp: car[sp].ingresso(nome) for sp in parti}
            hd = rd.prepare_head([r for sp in parti for r in parti[sp]], np.concatenate([X[sp] for sp in parti]), a.testa)
            E = [ir.fit(hd, hd.X["train"].shape[1], k, ir.FIELD) for k in range(a.lettori)]
            tutte = torch.tensor([pos[c] for c in hd.classes])
            P = {sp: ir.probs(E, torch.from_numpy(X[sp])) for sp in ("val", "test")}
            pb, valori = None, int(X["test"].shape[1])
            if B:
                pb = ir.probs(E, torch.from_numpy(pe.Caratteristiche(C, [b[0] for b in B]).ingresso(nome)))
        vecchie, nuove = (tutte < n_app).nonzero()[:, 0], (tutte >= n_app).nonzero()[:, 0]
        assert tutte[nuove].tolist() == list(range(n_app, len(V))), "una classe nuova non ha foto"
        voto = tutte[vecchie]
        note = Y["val"] < n_app
        pv = P["val"][note][:, vecchie]
        sana = s if a.sana == "app" else None
        w = scegli_pesi(L0["val"][note], pv / pv.sum(1, keepdim=True), voto, Y["val"][note], sana)
        p = con_nuove(L0["test"], P["test"], voto, w, vecchie, nuove, sana).numpy()
        r = misure(p, y, src, s)
        r["pesi"] = [round(float(v), 3) for v in w]
        r["valori"], r["classi_esperto"] = valori, len(tutte)
        ok = p.argmax(1) == y
        r["diff"] = pe.differenza(ok, ok0)
        solo = np.isin(y, tutte.numpy())
        r["esperto_da_solo"] = round(100 * float((tutte.numpy()[P["test"].numpy().argmax(1)] == y)[solo].mean()), 2)
        if a.nuove:
            prima = y < n_app
            r["diff_classi_di_prima"] = pe.differenza(ok[prima], ok0[prima])
        if s is not None:
            r["diff_malate"] = pe.differenza(ok[y != s], ok0[y != s])
            r["malate_perse_pari_allarmi"] = [perse_a_pari_allarmi(p0, y, s, ris["app"]["sane_dette_malate"]),
                                              perse_a_pari_allarmi(p, y, s, ris["app"]["sane_dette_malate"])]
        if B:
            r["banchi"] = riga_banchi(con_nuove(L0["banchi"], pb, voto, w, vecchie, nuove, sana).numpy())
        if a.guarda:
            r["guarda"] = guarda(p.argmax(1))
        ris["+" + nome] = r
        print("+" + nome, json.dumps(r, ensure_ascii=False), flush=True)
        if a.out:
            json.dump(ris, open(a.out, "w"), ensure_ascii=False, indent=1)
    if a.salva:  # una testa per volta: l'altra, se c'è già nel file, resta
        f = Path(a.salva)
        d = torch.load(f, map_location="cpu", weights_only=True) if f.exists() else {"teste": {}, "classi_app": {}}
        if nome in voti:  # lettori a pezzetti: nel modello dell'app ci sono solo i pezzetti di BioCLIP 2
            v = voti[nome].lettori
            assert v.get("models") and v["encoder"] == "bioclip2", "servono i pesi di lettori su BioCLIP 2"
            lettori = {"models": v["models"], "ingresso": v["base"], "lato": v["lato"], "domande": v["domande"]}
        else:
            lettori = {"models": [m.state_dict() for m in E], "ingresso": nome}
        d["teste"][a.testa] = {**lettori, "voto": voto.tolist(), "pesi": [float(v) for v in w],
                               "vecchie": vecchie.tolist(), "nuove": nuove.tolist(), "sana": sana}
        d["classi_app"][a.testa] = V
        torch.save(d, f)


if __name__ == "__main__":
    main()
