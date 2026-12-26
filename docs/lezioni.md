# Schemi animati (video-lezioni)

Dentro la scheda **Corsi** dell'app c'è la sezione **Schemi animati**: lezioni a passi, disegnate e animate, che spiegano
in parole semplici come agiscono i prodotti (Gowan, Mormino, AIFAR) sulla pianta, sul fungo o sull'insetto e come si
capiscono malattie, insetti e carenze. Funzionano anche senza rete, non pesano (sono disegni vettoriali, non video) e,
se il telefono ha una voce italiana, possono essere lette ad alta voce.

## Dove si trovano nell'app

- **Corsi → Schemi animati**: l'elenco delle 17 lezioni, divise in «Come agiscono i prodotti» e «Capire malattie, insetti e
  carenze», più la ricerca di un prodotto, di una sostanza o di un codice (per esempio `Scudex`, `eddha`, `frac 3`, `irac 3a`)
  con i pulsanti Gowan / Mormino / AIFAR.
- **Dentro ogni corso** (funghi, insetti succhiatori, carenze, agrumi, vite…): «Schemi animati collegati» con le lezioni che
  servono a quel corso.
- **Nella Difesa** (accanto a ogni prodotto): il collegamento «Come agisce ▶» apre la lezione più specifica per quel
  prodotto; il pulsante «Indietro» riporta dove si era.
- Le lezioni viste si ricordano solo sul telefono (localStorage, chiave `plantcare-lezioni-viste`).

## Com'è fatta una lezione

Ogni lezione ha da 4 a 6 passi. Per ogni passo: un disegno che cambia (e si anima), un titolo e un testo breve. In più:
«In parole semplici», «Da ricordare», «Attenzione», tutti i passi scritti (per chi non vuole l'animazione), i prodotti che
lavorano così, le parole utili (glossario), 2 domande di verifica con la spiegazione della risposta giusta, le fonti.
I comandi sono ‹ ▶ › (indietro, avvia/pausa, avanti), i puntini dei passi e la tastiera (frecce). Con
«riduci animazioni» attivo nel telefono le animazioni si fermano e si vedono i disegni finali di ogni passo.

## Da dove vengono i dati

```
configs/lezioni_prodotti.yaml     13 lezioni sui prodotti (testi, passi, domande, fonti, glossario, avvertenza)
configs/lezioni_capire.yaml        4 lezioni su malattie, insetti, virus e carenze
configs/lezioni_collegamenti.yaml  quali lezioni vanno in quale corso e quali regole legano un prodotto a una lezione
app/data/catalogo.json             prodotti Gowan (composizione, codici FRAC/IRAC, azione, frasi di etichetta)
configs/difesa/altri_fornitori.yaml  prodotti Mormino e AIFAR
        └── scripts/lezioni.py  ──►  app/data/lezioni.json      (si legge con app/lezioni.js)
app/lezioni_scene.js               i disegni (una scena per lezione, un elemento ha il suo passo in data-p)
app/lezioni.js                     il motore (comandi, voce, ricerca, pagine)
app/lezioni.css                    colori (variabili --sc-*, tema chiaro e scuro), animazioni, comandi
```

I prodotti non si riscrivono: si leggono dal catalogo dell'app. Un prodotto va alle lezioni per **codice** FRAC/IRAC
(per esempio FRAC M01/M02/M04 → «lo scudo sulla foglia»), per **parola dell'azione** scritta in etichetta (contatto,
translaminare, preventiva…) e, per i concimi, per **carenza** (il ferro non chelato, come il solfato, non finisce nella
lezione sui chelati). La prima lezione di un prodotto è la più specifica e quella che apre «Come agisce ▶».
Il costruttore ruota le opzioni delle domande in modo che la risposta giusta cada a turno al 1º, 2º e 3º posto.

La ricostruzione di `lezioni.json` avviene da sola insieme al catalogo quando gira `scripts/aggiorna_norme.py --app`
(il controllo giornaliero delle norme); a mano: `python scripts/lezioni.py`.

## Regole sui contenuti

- Le lezioni spiegano il **meccanismo**. Dosi, epoche, intervalli di sicurezza e limiti sono solo quelli dell'etichetta e del
  Disciplinare: la pagina lo dice e rimanda a Botte e Consigli.
- Ogni affermazione si appoggia a una fonte aperta: l'etichetta o la scheda del prodotto, le liste FRAC e IRAC, articoli
  ad accesso aperto di Europa PMC/PubMed Central, il rapporto EFSA, le schede delle università. Le fonti sono elencate in fondo
  a ogni lezione.
- Si usano i **colori** dei fornitori (blu e verde Gowan), non i loro loghi.
- Un test impedisce di mettere nei testi indirizzi e-mail, immagini o richieste di rete.

## Come aggiungere una lezione

1. Scrivere i passi, i testi, le domande e le fonti in uno dei due file `configs/lezioni_*.yaml`.
2. Disegnare la scena in `app/lezioni_scene.js` (`S.nome = { passi: N, etichetta, svg() }`). Ogni elemento ha `data-p`:
   `"2"` solo il passo 2, `"2-4"` dal 2 al 4, `"3-"` dal 3 in poi, `"-3"` fino al 3, `"1,4-5"` più intervalli. Gli
   elementi che si muovono usano `gm(passo, mossa, dx, dy, disegno)`. Le classi dei colori e dei tratti sono in `app/lezioni.css`.
3. Collegarla ai corsi e ai prodotti in `configs/lezioni_collegamenti.yaml`.
4. `python scripts/lezioni.py` (controlla che i passi siano quelli della scena) e `python -m pytest tests/test_lezioni.py`.
5. Se si aggiunge un file all'app, metterlo nell'elenco di `sw.js` e cambiare il numero di versione della cache.

## Prove

`tests/test_lezioni.py` controlla: dati aggiornati rispetto alle fonti, testi e domande, fonti aperte, ogni prodotto del
catalogo con almeno una lezione, passi delle scene uguali a quelli dei testi, ogni passo che cambia il disegno, classi dei
disegni definite nel CSS, tema scuro e animazioni ridotte, ricerca (anche per codice), pagine HTML e collegamenti con
Corsi, Difesa e `sw.js`. In più, a mano, si può guardare ogni passo di ogni scena in Chromium (chiaro e scuro) e controllare
che nessun testo esca dal disegno o si sovrapponga a un altro.

## Limiti

- Sono schemi semplificati per capire, non protocolli: la scelta del prodotto e della dose spetta a chi legge l'etichetta
  e il Disciplinare, e all'agronomo.
- La voce usa quella del telefono: se non c'è una voce italiana il pulsante non compare.
- Un prodotto nuovo del catalogo che non rientra in nessuna regola resta senza lezione: lo dicono la riga «prodotti senza lezione» della ricostruzione e il test, così qualcuno aggiunge la regola in `configs/lezioni_collegamenti.yaml`.
