import numpy as np, sys, collections
d = np.load(sys.argv[1]); cls = list(d['cls']); H = cls.index('healthy')
Y, F = d['Y'].clip(1e-9), d['F'].clip(1e-9); w0 = 0.25
lY = np.log(Y); lf = (np.log(F) - (1 - w0) * lY) / w0
vera = np.array([cls.index(v) for v in d['vera']]); split, fonte = d['split'], d['fonte']
def pred(w, b):
    l = w * lf + (1 - w) * lY; l = l.copy(); l[:, H] += b; return l.argmax(1)
def per_fonte(p, m):
    r = {}
    for s in sorted(set(fonte[m])):
        k = m & (fonte == s); r[s] = ((p[k] == vera[k]).mean() * 100, k.sum())
    return r
def score(p, m):  # media per fonte, così nessuna fonte grande domina
    return np.mean([a for a, _ in per_fonte(p, m).values()])
V, T = split == 'val', split == 'test'
grid = [(w, b) for w in (0, .1, .2, .25, .3, .4, .5) for b in np.round(np.arange(-.5, 2.01, .1), 2)]
res = sorted(((score(pred(w, b), V), w, b) for w, b in grid), reverse=True)
print('migliori sulla validazione:', [(round(s, 2), w, b) for s, w, b in res[:8]])
print('Y sulla validazione:', round(score(pred(0, 0), V), 2))
_, w, b = res[0]
for nome, (ww, bb) in {'Y': (0, 0), 'Y+spinta': (0, max(b for s, w_, b in res if w_ == 0 and s == max(r[0] for r in res if r[1] == 0))), 'scelto': (w, b), 'fuso': (.25, 0)}.items():
    p = pred(ww, bb); pf = per_fonte(p, T); tot = (p[T] == vera[T]).mean() * 100
    sane = T & (vera == H); fa = (p[sane] != H).mean() * 100
    mal = T & (vera != H); rec = (p[mal] == vera[mal]).mean() * 100
    print(f'\n{nome} w={ww} b={bb}: test {tot:.2f}  falsi allarmi sane {fa:.1f}%  malate giuste {rec:.1f}%')
    print('  ' + '  '.join(f'{s}={a:.1f}' for s, (a, n) in pf.items()))

print('\n--- misto: se Y(+b) dice sana vale Y, altrimenti fuso w ---')
def misto(w, b):
    py = pred(0, b); pm = pred(w, b); return np.where(py == H, py, pm)
best = max(((score(misto(w, b), V), w, b) for w, b in grid))
print('validazione Y+spinta best', max((score(pred(0, b), V), b) for _, b in grid), 'misto best', best)
for nome, p in {'misto scelto': misto(best[1], best[2]), 'misto w.25 b.2': misto(.25, .2)}.items():
    pf = per_fonte(p, T); tot = (p[T] == vera[T]).mean() * 100
    sane = T & (vera == H); fa = (p[sane] != H).mean() * 100
    print(f'{nome}: test {tot:.2f} falsi allarmi {fa:.1f}%'); print('  ' + '  '.join(f'{s}={a:.1f}' for s, (a, n) in pf.items()))
# calibrazione (ECE) di Y con spinta
def ece(P, m, nb=15):
    c = P[m].max(1); ok = P[m].argmax(1) == vera[m]; e = 0
    for i in range(nb):
        k = (c > i / nb) & (c <= (i + 1) / nb)
        if k.any(): e += k.mean() * abs(c[k].mean() - ok[k].mean())
    return e * 100
for b in (0, .2):
    P = Y.copy(); P[:, H] *= np.exp(b); P /= P.sum(1, keepdims=True); print('ECE test b=', b, round(ece(P, T), 2))
p = misto(.25, .2)
l = .25 * lf + .75 * lY; l[:, H] += .2; Pm = np.exp(l - l.max(1, keepdims=True)); Pm /= Pm.sum(1, keepdims=True)
Py = Y.copy(); Py[:, H] *= np.exp(.2); Py /= Py.sum(1, keepdims=True)
P = np.where((Py.argmax(1) == H)[:, None], Py, Pm)
print('ECE misto w.25 b.2: test', round(ece(P, T), 2), 'val', round(ece(P, V), 2), '| Y test', round(ece(Y / Y.sum(1, keepdims=True), T), 2))
