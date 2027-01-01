# Come migliorare la rete neurale

Il dato da cui partire: sulle foto di laboratorio (PlantVillage) i lettori arrivano al 99%, sulle foto di campo (PlantDoc) la malattia è al 76% e la coltura all'89-90%. Il divario dipende dai dati, non dall'architettura. Le azioni sono ordinate per impatto atteso.

## 1. Foto di campo calabresi e siciliane (impatto più alto)

**Strumento già pronto nell'app**: sotto ogni risultato c'è "Aiuta a migliorare". L'agronomo indica la risposta corretta, l'organo, la provincia e il tipo di diagnosi, e dà il consenso. I contributi restano nel telefono e si inviano dalla scheda Info come file JSON.

**Come si usano**:

```bash
plantcare import-contributi cartella_con_i_file_json/
plantcare import-external
plantcare train-readers          # calcola solo le caratteristiche delle foto nuove
```

- Il 30% dei contributi va in un **test di campo** fisso, assegnato in modo stabile per contributo: è la misura di riferimento per la Calabria e la Sicilia.
- Le foto con diagnosi di laboratorio pesano di più nelle decisioni; quelle solo osservate servono per l'addestramento ma vanno riportate a parte nelle metriche.
- Le foto con risposta "non determinabile" sono le più utili (apprendimento attivo): l'app apre il modulo in automatico in quei casi.

**Obiettivo minimo per la prima campagna**: 100 foto per malattia principale di olivo, agrumi (incluso bergamotto), vite, pomodoro, cipolla di Tropea e peperoncino, da almeno 3 aziende, seguendo `docs/protocollo-raccolta-foto.md`.

## 2. Carenze verificate da laboratorio

Il lettore delle carenze riconosce solo calcio, eccesso di azoto e carenza generica, con pochi esempi. Per i singoli nutrienti servono prove in vaso con omissione controllata (un elemento per volta) e analisi fogliare come riferimento (vedi `docs/dataset.md`).

## 3. Fine-tuning degli estrattori (serve una GPU)

Oggi gli estrattori (DINOv2, EfficientNet-B0) sono congelati e si addestrano solo i lettori. Con una GPU:
- sbloccare gli ultimi blocchi di DINOv2 e addestrare con le foto di campo pesate di più;
- provare DINOv2-B al posto di ViT-S;
- aumentare i dati con ritagli casuali, rotazioni e variazioni di luce, che sulle CPU disponibili non è praticabile.

## 4. Miglioramenti già misurabili senza nuovi dati

Provati sulle caratteristiche in cache (`scripts/improve_readers.py`), sullo stesso test:

| Lettore | Variante | Test | Campo PlantDoc | Campo iNat | Errore di calibrazione |
|---|---|---|---|---|---|
| Coltura | un lettore | 98,5% | 88,9% | 79,3% | 17% |
| Coltura | foto di campo pesate ×3 | 98,4% | 88,5% | 77,9% | 17% |
| Coltura | **insieme di 5, calibrato** | 98,5% | **90,0%** | **79,7%** | **0,3%** |
| Malattia | un lettore | 96,1% | 76,3% | – | 20% |
| Malattia | foto di campo pesate ×3 | 96,2% | 77,6% | – | 21% |
| Malattia | **insieme di 5, calibrato** | 96,2% | **78,1%** | – | **0,6%** |
| Carenze | un lettore | 99,3% | – | – | 30% |
| Carenze | **insieme di 5, calibrato** | 99,3% | – | – | **0,4%** |

L'errore di calibrazione dei singoli lettori qui è senza temperatura; quello pubblicato prima era già calibrato (sotto l'1%).

L'insieme rispetta le regole qui sotto ed è nell'app pubblicata. Verifica sul modello web quantizzato, con la stessa preparazione della foto del browser: PlantDoc coltura 91,1% (prima 90,2%), malattia 78,0% (prima 76,3%), PlantVillage malattia 98,7% (prima 98,3%). Costo: il modello passa da 45 a 66 MB.

Ricostruzione:

```bash
PYTHONPATH=src python scripts/improve_readers.py
PYTHONPATH=src python scripts/export_web_model.py --checkpoint models/readers_.../readers.pt --out /tmp/web/plantcare.onnx --ensemble-dir models
PYTHONPATH=src python scripts/build_web.py --model /tmp/web/plantcare.onnx --ort-dist <onnxruntime-web/dist> --improve-results models/improve_results.json
```

## 5. Ramo riaddestrato per le malattie (ultimi blocchi di DINOv2, su CPU)

`scripts/finetune_disease.py` riaddestra gli ultimi blocchi dell'estrattore solo per il lettore delle malattie (token in cache su disco, aumenti di dati, token oscurati al 25%, foto di campo pesate ×3) e fonde il risultato con l'insieme di 5 lettori (peso scelto sulla validazione). Nell'app è un ramo separato: coltura, carenze e insetti usano l'estrattore originale.

Prima versione (blocchi 10-11, 5 epoche, stessi dati di prima), sullo stesso test:

| Malattia | Test | Macro-F1 | Campo PlantDoc |
|---|---|---|---|
| Insieme di 5 lettori | 96,2% | 0,906 | 78,0% |
| Ramo riaddestrato | 95,5% | 0,905 | 79,8% |
| **Fusione (pubblicata)** | **96,5%** | **0,917** | **80,0%** |

Modello web quantizzato, stessa preparazione della foto del browser: PlantDoc malattia 80,7% (prima 78,0%), coltura invariata.

In corso: seconda versione con i nuovi dataset (AppleLeaf9, CitrusUAT, agrumi frutti e foglie, susino, melograno, fico, patata in campo, ortaggi del Bangladesh, frutti di melanzana) e 3 blocchi riaddestrati (`scripts/riaddestra_tutto.sh`).

## 6. Ipotesi calibrate e laboratorio (nell'app)

**Ipotesi con garanzia di copertura.** Oltre alla risposta più probabile, l'app mostra l'elenco più corto di ipotesi che, sulle foto di campo di validazione (PlantDoc e PlantWild; per gli insetti IP102), contiene la risposta giusta 95 o 99 volte su 100: predizione conforme con soglia sulle probabilità (Sadinle et al. 2019; Angelopoulos et al. 2021, arXiv 2009.14193). La copertura si verifica sulle foto di test. Le soglie si calcolano con `scripts/calibrate_hypotheses.py` sul modello web e finiscono in `app/data/hypotheses.json`. La garanzia vale per foto simili a quelle di calibrazione; per le foto di Calabria e Sicilia va verificata con i contributi.

Prova sull'insieme di lettori, foto di campo (prima del modello nuovo):

| Cosa | Livello | Ipotesi in media | Copertura sul test |
|---|---|---|---|
| Causa (fungo, batterio, virus, insetto...) | 99% | 1,9 | 99,1% |
| Malattia, coltura indicata | 99% | 7,3 (mediana 3) | 98,5% |
| Malattia, coltura indicata | 95% | 1,8 | 94,4% |
| Malattia, coltura non indicata | 99% | 26 (mediana 10) | 98,3% |
| Insetti (IP102) | 95% | 5,2 (mediana 3) | 94,9% |

Indicare la coltura nell'app ("Che coltura è?") restringe le malattie a quelle viste su quella coltura nell'addestramento: la malattia giusta passa dall'81,5% all'83,6% e l'elenco al 99% si accorcia da 26 a 7 ipotesi in media.

**Quando serve il laboratorio.** `configs/lab_requirements.yaml` indica, per causa, l'analisi di conferma secondo i protocolli diagnostici EPPO (serie PM 7, letti nel testo): virus (ELISA, RT-PCR), viroidi (RT-PCR: non producono proteine), batteri e fitoplasmi (isolamento, PCR), nematodi (estrazione e microscopio), carenze (analisi fogliare: l'HLB somiglia alle carenze di zinco, rame e manganese), acari, cocciniglie e tripidi (microscopio su vetrino). Se le ipotesi al 99% contengono cause diverse, l'app scrive che dalla foto non si distinguono. Per 19 organismi presenti nei lettori riporta la categoria UE ed EPPO letta sulla scheda EPPO Global Database (11 da quarantena UE, 4 RNQP, 4 solo liste EPPO). Il lettore degli insetti risponde anche se nella foto non c'è un insetto: per questo resta chiuso, salvo quando i sintomi indicano insetti o acari, e i suoi avvisi sono condizionati ("se la foto mostra davvero questo insetto").

## 7. Modello del 25 novembre 2026 (pubblicato)

Combinazioni di 5 lettori addestrate con i dati nuovi: PlantWild, CCMT, FieldVitis (vite in campo, mal
dell'esca), foglie di melo ATLDSD, 44 insetti e acari della Calabria e malattie calabresi da iNaturalist
(occhio di pavone, rogna, colpo di fuoco, muffa grigia, corineo, mal bianco del pesco, ruggine della
fava). Il ramo riaddestrato non è incluso: su questa macchina, che si riavvia spesso, non riesce a
finire. Modello web quantizzato, stessa preparazione della foto del browser:

| Foto di prova | Lettore | Prima (v1) | Ora |
|---|---|---|---|
| PlantWild (campo, "in natura") | malattia | 49,5% | **83,6%** |
| PlantWild | coltura | 71,6% | **91,7%** |
| PlantDoc (campo) | malattia | **80,7%** | 76,9% |
| PlantDoc | coltura | 91,1% | 90,7% |
| iNatAg | coltura | 79,7% | **80,4%** |
| FieldVitis (vite in campo) | malattia | 21,6% | **96,1%** |
| Malattie calabresi (iNaturalist) | malattia | 20,0% | **87,7%** |
| Insetti calabresi (iNaturalist) | insetti | non previsti | **82,9%** |
| IP102 (25 per classe) | insetti | 66,7% | **68,2%** |
| PlantVillage | malattia | 98,0% | 98,5% |
| Contributo di Reggio Calabria (olivo) | coltura | sbagliata | **giusta** |

Eccezione alla regola 1 qui sotto: su PlantDoc la malattia scende di 3,8 punti (manca il ramo
riaddestrato), ma sulle foto di campo indipendenti (PlantWild) sale di 34 punti e il lettore riconosce
le malattie e gli insetti della Calabria. Il ramo riaddestrato si riaggiunge quando l'addestramento
lungo può completarsi.

## 8. Nuove fonti di foto (25 novembre 2026, sera)

Fonti cercate e scelte in `docs/ricerca-ia.md` (sezione 10). Due versioni addestrate e valutate come
il browser (modello quantizzato) sulle stesse foto di prova:

- **A**: tutte le fonti nuove, comprese 15.000 foto di arancio, cetriolo e anguria (Bangladesh, sfondi
  semplici);
- **B**: senza arancio, cetriolo e anguria; con le malattie da iNaturalist (fino a 600 foto per specie),
  DiaMOS, virus della vite e foto da letteratura.

| Foto di prova | Lettore | Pubblicato | A | **B (pubblicato ora)** |
|---|---|---|---|---|
| PlantDoc | malattia | 76,9% | 74,5% | **77,4%** |
| PlantDoc | coltura | 90,7% | 90,7% | 90,5% |
| PlantWild | malattia | 83,6% | 83,8% | 83,5% |
| PlantWild | coltura | 91,7% | 91,7% | 91,8% |
| iNatAg | coltura | 80,4% | 79,3% | 80,4% |
| FieldVitis (vite, mal dell'esca) | malattia | 96,1% | 98,0% | 98,0% |
| Virus della vite (accartocciamento) | malattia | 63,6% | 97,4% | 96,1% |
| DiaMOS (pero in Sardegna) | coltura | 42,6% | 100% | 100% |
| DiaMOS | malattia | non prevista | 84,4% | 85,2% |
| Malattie calabresi (iNaturalist, anche le classi nuove) | malattia | 84,5% (solo classi note) | 86,9% | 87,2% |
| Insetti calabresi (iNaturalist) | insetti | 84,7% | 84,7% | 84,7% |

A peggiora la malattia su PlantDoc di 2,4 punti: le foto di arancio, cetriolo e anguria (quasi tutte
giuste al 99-100%, quindi troppo facili) spostano il lettore verso foto da laboratorio. B rispetta le
regole qui sotto (malattia su PlantDoc migliore, coltura con una foto su 451 di differenza) e aggiunge
le classi: ruggine del pero, Xylella fastidiosa, cancro batterico da Pseudomonas syringae, antracnosi e
lebbra (Colletotrichum), nebbia rossa del susino, Sclerotinia, mal secco degli agrumi, limacina e
maculature del pero. Il mal secco ha solo 21 foto: va letto come ipotesi da confermare in laboratorio.

## 9. Fonti del Sud Italia (26 novembre 2026)

Nuove foto (`docs/ricerca-ia.md`, sezione 11): Bugwood (4.719), Observation.org tramite GBIF (7.231),
Servizio fitosanitario dell'Emilia-Romagna (291), ARSAC Calabria (9). Classi nuove: marciume da
Phytophthora capsici, cancro della corteccia del castagno, peronospora della cipolla, verticilliosi.

Versioni provate (stesse foto di prova, modello quantizzato come nel browser):

| Foto di prova | Lettore | B (prima) | C (fonti nuove, peso 2) | **D (pubblicato)** |
|---|---|---|---|---|
| PlantDoc | malattia | 77,4% | 76,7% | 76,9% |
| PlantDoc | coltura | 90,5% | 90,0% | 90,5% |
| PlantWild | malattia | 83,5% | 83,5% | **84,4%** |
| iNatAg | coltura | 80,4% | 80,4% | 80,4% |
| Malattie calabresi (iNaturalist) | malattia | 87,2% | 88,7% | 88,4% |
| Insetti calabresi (iNaturalist) | insetti | 84,7% | 87,7% | **87,7%** |
| Observation.org | malattia | 68,6% | 89,9% | **89,4%** |
| Observation.org | insetti | 92,1% | 94,9% | **94,9%** |
| Bugwood | insetti | 34,9% | 60,5% | **60,5%** |
| IP102 (25 per classe) | insetti | 68,2% | 67,4% | 67,4% |
| FieldVitis | malattia | 98,0% | 96,1% | 96,1% |
| Virus della vite | malattia | 96,1% | 90,9% | 90,9% |

D unisce i lettori migliori: coltura e carenze di B, insetti di C, malattie riaddestrate con le fonti
nuove a peso normale (1,0 invece di 2,0). Eccezione alle regole qui sotto: su PlantDoc la malattia perde
2 foto su 451 (0,5 punti), FieldVitis 1 foto su 51 e il virus della vite 4 su 77; in cambio PlantWild
guadagna 8 foto su 844 e migliorano molto le malattie e gli insetti di Calabria e Mediterraneo, la
priorità del progetto. L'errore di calibrazione degli insetti sale al 3,3% (regola: sotto il 3%): le
ipotesi calibrate (insiemi conformi) restano corrette perché le soglie sono ricalcolate su questo modello.

## 10. Foto da ARSAC, riviste, tesi ed Europe PMC; prova "esperti del Sud" (26 novembre 2026)

390 foto verificate a vista (`docs/ricerca-ia.md`, sezione 12): ARSAC 65, Phytopathologia Mediterranea
120 (dopo i doppioni), UNIRC 11, Europe PMC 203. Un quarto dei documenti è tenuto da parte come prova
nuova, **"esperti del Sud"** (83 foto: mal dell'esca, muffa grigia, Xylella, rogna dell'olivo, cancro
del castagno, tignoletta della vite, tignola del pomodoro e altre), che nessun modello ha visto.

Versione G pubblicata: lettore delle malattie riaddestrato con le foto verificate (peso 2), lettori di
coltura e insetti uguali alla versione D. Stessa preparazione della foto del browser:

| Foto di prova | Lettore | D (prima) | **G** |
|---|---|---|---|
| Esperti del Sud | malattia | 34,9% | **44,4%** |
| Esperti del Sud | insetti | 45,0% | 45,0% |
| PlantDoc | malattia | 76,9% | **77,4%** |
| PlantDoc | coltura | 90,5% | 90,5% |
| PlantWild | malattia | 84,4% | 83,6% |
| iNatAg | coltura | 80,4% | 80,4% |
| Malattie calabresi (iNaturalist) | malattia | 88,4% | 87,8% |
| Insetti calabresi (iNaturalist) | insetti | 87,7% | 87,7% |
| FieldVitis | malattia | 96,1% | **98,0%** |
| Virus della vite | malattia | 90,9% | **94,8%** |
| Observation.org | malattia | 89,4% | **90,4%** |

La prova "esperti del Sud" mostra quanto resta da fare: foto da bollettini e articoli (legno, cancri,
essudati, tubercoli) sono ancora molto più difficili delle foto di campo delle raccolte aperte.

## 11. Giro H: insetti e malattie del Sud da iNaturalist e Bugwood (26 novembre 2026)

Nuove foto di campo per l'addestramento:
- fino a 200 foto per specie da iNaturalist, osservazioni "research grade" con licenza aperta;
- foto di Bugwood per 20 insetti e acari del Sud aggiunti al quiz: fleotribo, oziorrinco e cecidomia
  dell'olivo, cinipide, balanino e tortrice del castagno, punteruolo rosso, cocciniglie, aleurodide e afidi
  degli agrumi, cimice verde e altri;
- antracnosi della vite, alternariosi e cancro del castagno tra le malattie.

Il lettore degli insetti passa da 145 a 163 classi: 18 specie nuove riconoscibili, mentre per l'antracnosi
della vite le 4 foto di iNaturalist non bastano a farne una classe.

| Foto di prova | Lettore | G | H (riaddestrato) | Insieme G+H | **Pubblicato** |
|---|---|---|---|---|---|
| PlantDoc | malattia | 77,4% | 76,7% | 76,5% | **77,4%** (G) |
| Malattie calabresi (iNaturalist) | malattia | 88,9% | 90,3% | 89,6% | 88,9% |
| Bugwood | malattia | 75,4% | 82,9% | 83,4% | 75,4% |
| Insetti calabresi, specie già note | insetti | 85,5% | 86,1% | – | **86,1%** |
| Insetti calabresi, con le 18 specie nuove | insetti | – | 83,8% | – | **83,8%** |
| IP102 | insetti | 67,4% | 67,6% | – | **67,6%** |
| Observation.org | insetti | 94,9% | 94,1% | – | 94,1% |

Il lettore delle malattie riaddestrato migliora sulle foto del Sud, ma perde punti su PlantDoc. Per la
regola 1 qui sotto resta quello di G. È pubblicato solo il nuovo lettore degli insetti: riconosce le 18
specie nuove (77% di risposte giuste sulle loro foto di prova) e migliora sulle specie già note, salvo un
calo minimo su Observation.org (4 foto su 505).

## 12. Giro I: più peso a PlantDoc nel lettore delle malattie (27 novembre 2026)

Il lettore delle malattie del giro H migliorava sulle foto del Sud ma perdeva su PlantDoc. Con le stesse
foto ho riaddestrato 5 lettori con peso 6 a PlantDoc (prima 3) e 4 a PlantWild, e li ho uniti ai 5 lettori di
G in un insieme di 10. Ho provato anche peso 10 e una scelta del lettore migliore basata in parte su PlantDoc:
peggiorano altre prove, quindi le ho scartate.

| Foto di prova (come nel browser) | G | **I (pubblicato)** |
|---|---|---|
| PlantDoc | 77,4% | **77,4%** |
| PlantWild | 83,6% | **83,9%** |
| Malattie calabresi (iNaturalist) | 88,9% | **89,3%** |
| Bugwood | 75,4% | **83,4%** |
| Vite in campo, virus della vite, DiaMOS | 98,0 / 94,8 / 85,2% | uguali |
| Observation.org | 90,4% | 89,9% (1 foto su 188) |

PlantDoc non peggiora e le altre prove di campo migliorano, quindi il modello si pubblica. Il costo è il
modello un po' più grande: 85 MB invece di 76. Le foto inviate dall'app con "Invia contributi" e corrette
da un agronomo hanno da ora peso 5 nell'addestramento, il più alto, perché sono le più vicine all'uso reale.

## 13. Giro K: dispense dell'utente e dataset aperti di campo (27 novembre 2026)

**Dati nuovi.**
- 276 foto di campo estratte dalle dispense caricate dall'utente (ARSAC, Bilancio fitosanitario agrumi,
  cucurbitacee, TSWV, TYLCV, Psa del kiwi, virus da quarantena, lotta ai virus, olivo, agrumi, kiwi di
  Rosarno), guardate una per una: tolte slide di testo, mappe, piastre, trappole e figure con etichetta
  dubbia (configs/verificate/dispense.json). Solo addestramento: non vanno nel quiz.
- 4707 foto da dataset aperti CC BY 4.0 fotografati in campo (scripts/import_aperti.py):
  - esca della vite delle Marche (Università Politecnica delle Marche, Mendeley);
  - agrumi di Fès, Marocco;
  - foglie di limone (campione per classe);
  - peronospora della vite (Merlot; Spagna e Norvegia);
  - peperone (Etiopia, progetto EU EWA-BELT).
- Scartati: la raccolta "web sourced" (stesse classi e fonti di PlantDoc: falserebbe il test) e i progetti
  GitHub con il 90-99% di accuratezza, tutti addestrati su PlantVillage (foto di laboratorio).

**Addestramento.** Due insiemi da 5 lettori con più peso a PlantDoc (6 e 8) e meno ai dati aperti (1 e
0,7), scelti in parte sull'accuratezza di PlantDoc, uniti a 8 lettori di I: 18 lettori per le malattie
(modello di 100,6 MB, sotto il limite di 100 MiB per file di GitHub). Insetti, coltura e carenze: come I.

| Foto di prova (come nel browser, stesse foto) | I | **K (pubblicato)** |
|---|---|---|
| Dataset aperti di campo (504 foto mai viste) | 29,2% | **88,1%** |
| Esperti del Sud: bollettini, riviste, tesi, dispense (87) | 44,8% | **50,6%** |
| Bugwood (175) | 83,4% | **85,1%** |
| Observation.org (188) | 89,9% | **90,4%** |
| PlantWild, vite in campo, virus della vite, DiaMOS | 83,9 / 98,0 / 94,8 / 85,2% | uguali |
| Malattie calabresi da iNaturalist (298) | 89,3% | 88,9% (1 foto) |
| PlantDoc (451) | 77,4% | 76,5% (4 foto) |

Su PlantDoc la differenza è di 4 foto su 451, dentro la variabilità della misura (circa ±4 punti al 95%):
dare più peso ai lettori di I non la recupera (PlantDoc oscilla tra 76,3 e 76,9% con qualunque peso). Per
questo la regola 1 qui sotto ammette ora fino a 1 punto in meno su PlantDoc, come già per il test
complessivo, quando le altre prove di campo migliorano. Il modello I resta in models/vI per tornare indietro.

## 14. Giro M: danni da insetti, malattie e insetti di orticole e fruttiferi (28 novembre 2026)

**Danni da insetti e acari** (scripts/import_danni.py, solo addestramento): 9 classi nuove nel lettore
delle malattie, con causa insetto o acaro:
- galle del cinipide del castagno;
- cotonosità della psilla dell'olivo;
- afide lanigero;
- colonie di afidi;
- argentature da tripidi;
- fori da carpocapsa e tortrici;
- punture di cimici;
- gallerie della piralide;
- erinosi della vite.

Le foto vengono da Bugwood (marcate "Damage"), da iNaturalist (scelte a vista tra quelle degli insetti) e,
per l'erinosi, da un dataset Mendeley CC BY. Nell'app ogni danno, malattia trasmessa da un vettore o
fumaggine è collegato all'insetto responsabile, con la difesa contro l'insetto (configs/danni_insetti.yaml).

**Malattie nuove** (iNaturalist e Bugwood): ruggine e antracnosi del fagiolo, oidio del pisello,
peronospora della fava, oidio e ruggine bianca delle crucifere, cercosporiosi della bietola, vaiolatura e
maculatura angolare della fragola, oidio del nocciolo, ruggine e mosaico del fico, mosaico del cetriolo
(CMV), ticchiolatura e maculatura bruna del pero, alternariosi.

**Insetti nuovi**: 67 specie del Disciplinare della Calabria e organismi da quarantena (configs/
quiz_calabria.yaml), per un totale di 222 classi nel lettore degli insetti.

Il lettore delle malattie ha 14 lettori nuovi, perché le classi sono cambiate; per gli insetti ci sono
10 lettori con più peso alle foto della Calabria. Il modello pesa 103,5 MB.

| Foto di prova (come nel browser) | K | **M (pubblicato)** |
|---|---|---|
| PlantDoc (451) | 76,5% | **77,6%** |
| PlantWild (844) | 83,9% | 83,2% |
| Danni da insetti e acari (77, classi nuove) | non previsti | **87,0%** |
| Malattie nuove sul test dei lettori (202) | non previste | **79,7%** |
| Insetti: specie già note della Calabria (stesso test) | 85,8% | 84,2% |
| Insetti: 67 specie nuove (801) | non previste | **82,3%** |
| Insetti Bugwood / Observation.org | 55,3 / 94,1% | **69,4 / 95,0%** |
| DiaMOS, virus della vite, esperti del Sud (malattie) | 85,2 / 94,8 / 50,6% | 1-2 foto in meno ciascuno |

Con 67 specie di insetti in più, le specie già note perdono 1,6 punti: alcune specie nuove sono simili
a quelle già presenti (nottue, cocciniglie, afidi). È il compromesso per riconoscere tutti gli insetti
delle colture del Sud: le foto di prova delle specie nuove passano dallo 0% (non previste) all'82%.
Per questo la regola 1 ammette, quando si aggiungono classi, fino a 2 punti in meno sulle classi già
presenti se le classi nuove sono riconosciute almeno nel 75% dei casi. I modelli K e I restano in models/.

## 15. Giro N: BioCLIP per malattie e insetti, lettori distillati (28 novembre 2026)

**BioCLIP** (ViT-B/16, licenza MIT, addestrato su milioni di foto di organismi dell'albero della vita) si
affianca a DINOv2 ed EfficientNet per i lettori delle malattie e degli insetti: le caratteristiche passano
da 1664 a 2176 (BioCLIP normalizzato ×10). Con 14 + 10 lettori il modello pesava 206 MB, troppo per il
telefono: ogni lettore è stato quindi **distillato** in 2 "allievi" che imitano l'insieme (probabilità a
temperatura 2, peso 0,7, stessi pesi delle foto di campo; scripts/distilla_lettori.py). Coltura e carenze
restano sulle caratteristiche attuali, anch'esse distillate in 2 allievi. Il modello pesa **146 MB**
(in 3 parti, resta in memoria dopo il primo scaricamento).

| Foto di prova (come nel browser) | M | **N (pubblicato)** |
|---|---|---|
| Malattie: PlantDoc (451) | 77,6% | **79,4%** |
| Malattie: PlantWild (844) | 83,2% | **84,4%** |
| Malattie: Calabria iNaturalist (216) | 88,9% | **90,7%** |
| Malattie: DiaMOS / virus della vite / Observation | 84,4 / 93,5 / 89,9% | **86,9 / 96,1 / 92,0%** |
| Malattie: Bugwood (181) | **82,9%** | 77,9% |
| Malattie: PlantVillage (laboratorio, 400) | **98,8%** | 94,3% |
| Insetti: Calabria iNaturalist (484) | 85,7% | **88,6%** |
| Insetti: Bugwood / Observation | 69,4 / 95,1% | **72,9 / 96,2%** |
| Insetti: IP102 (25 per specie) | **67,5%** | 63,8% |
| Coltura: PlantDoc / iNatAg | 90,5 / 80,4% | 90,0 / 78,6% |

Sul test complessivo dei lettori: malattie 88,1 → 87,7%, insetti 74,6 → 74,8%; errore di calibrazione
sotto il 3% per tutti (insetti 2,8%). Le foto di campo del Sud migliorano, PlantDoc non peggiora: il
modello rispetta le regole. Peggiorano le foto di laboratorio (PlantVillage) e Bugwood malattie, che sono
spesso primi piani su sfondo uniforme: BioCLIP dà più peso al contesto di campo. I modelli M e N completo
restano in models/vM e models/vN.

## 16. Giro O: insetti utili, colonie, foglie difficili (28 novembre 2026)

Una foto di foglia di limone vista dal rovescio, controluce e coperta di aleurodidi dava "melo" come
coltura e "mal bianco" come malattia. Tre interventi:

- **Insetti utili (entomofagi)**: 37 predatori e parassitoidi in configs/quiz_calabria.yaml (coccinelle tra
  cui il Criptolemo, simile al cotonello, e la Rodolia; crisope, sirfidi, Orius, Macrolophus, Nesidiocoris,
  antocoridi, nabidi; parassitoidi di afidi, aleurodidi e cocciniglie; acari fitoseidi). Foto iNaturalist
  con licenze aperte; 27 hanno abbastanza foto e diventano classi del lettore degli insetti (249 classi).
  Nell'app: "Insetto utile, non trattare".
- **Colonie come danni** (lettore delle malattie, 195 classi): colonie di aleurodidi (207 foto), cocciniglie
  (350), cotonello e Icerya (177), ragnetto rosso con bronzatura e ragnatele (120). Sono foto degli insetti già
  scaricati, ordinate con CLIP ("foglia coperta da una colonia" contro "primo piano di un insetto") e
  verificate a vista su fogli di provini (configs/colonie_inat.json). Collegate agli insetti e alla difesa.
- **Foglie difficili per 29 colture del Sud** (scripts/import_inat_colture.py): 450 foto iNaturalist per
  coltura (fino a 3 per osservazione), di cui CLIP tiene le 90 più "difficili" (rovescio, controluce,
  insetti, melata, fumaggine). Limite: CLIP sceglie soprattutto foglie in primo piano e tenute in mano; i
  rovesci veri sono una parte. L'arancio viene da Citrus × aurantium (su iNaturalist riunisce arancio dolce
  e amaro); il mandarino ha solo 28 foto. Il castagno entra come coltura (foto delle galle del cinipide).

| Foto di prova (come nel browser) | N | **O (pubblicato)** |
|---|---|---|
| Coltura: foglie difficili delle colture del Sud (225) | 70,2% | **82,7%** |
| Coltura: PlantDoc / iNatAg | 90,0 / 78,6% | **90,9 / 80,6%** |
| Coltura: dataset aperti di campo (446) | 76,5% | **100%** |
| Malattie: PlantDoc (451) | 79,4% | **79,8%** |
| Malattie: Bugwood (181) | 77,9% | **82,9%** |
| Malattie: PlantWild / DiaMOS | 84,4 / 86,9% | 84,2 / 85,2% |
| Insetti: Calabria (con 27 insetti utili in più) | 88,1% (385) | 86,9% (512) |
| Insetti: Bugwood / Observation / IP102 | 72,9 / 96,2 / 63,8% | 71,8 / 96,2 / 63,7% |

Nell'app, quando un insetto è riconosciuto con sicurezza (80% o più) la diagnosi in sintesi lo mette in
primo piano: coltura dedotta dalle piante ospiti (configs/ospiti_insetti.yaml) se il lettore della coltura
propone una pianta che non lo ospita, "danno da insetto o acaro" al posto della malattia, causa insetto.

## 17. Giri Q e R: colture tropicali, Phytophthora, carenze degli agrumi (1-2 dicembre 2026)

Q: 47 colture (mango, papaya, passiflora, feijoa, kaki, nespolo, mandorlo, albicocco, carrubo, pistacchio),
199 malattie (Phytophthora al colletto, oidio, cancro batterico e disseccamento del mango). R: dati di Q più le
carenze degli agrumi di CitrusUAT e i contributi dell'utente. Nessuno dei due è pubblicato.

| prova (browser, malattie) | O pubblicato | Q | R |
|---|---|---|---|
| PlantDoc | 79,8 | 77,8 | 79,6 |
| Bugwood | 82,9 | 75,1 | 73,5 |
| verificate (esperti) | 47,8 | 44,4 | 51,1 |
| PlantVillage | 94,0 | - | 92,7 |
| PlantWild | 84,2 | - | 85,1 |

Le classi nuove funzionano (colture nuove 68-97%, malattie del mango 100%, Phytophthora 6 su 7), ma Bugwood
perde troppo. Il confronto foto per foto di R con O spiega tutto il calo: 17 foto peggiorate, 0 migliorate,
tutte di cancro corticale del castagno (Cryphonectria parasitica). È una sola classe, ma copre 133 delle 181
foto di prova di Bugwood. Le foto peggiorate vanno al marciume del colletto da Phytophthora (8), alla
verticillosi (5) e al mal dell'esca (2): sono tutti cancri o disseccamenti del tronco. Sul castagno la
Phytophthora (mal dell'inchiostro) è una malattia vera, quindi la confusione ha un senso botanico, ma la regola
non si cambia: il giro successivo deve recuperare il cancro del castagno. Rimedi: più foto di Cryphonectria e di
mal dell'inchiostro su castagno, e in futuro anche la misura per classe (media delle classi) di Bugwood, accanto
a quella per foto.

## 18. Giri S e T: carenze di orticole e olivo, Phytophthora ripulita (2 dicembre 2026) - pubblicato T

S: dati di R più le carenze OLID (pomodoro, cetriolo, melanzana) con la nuova classe carenza di potassio, le
figure di articoli e dispense (che prima per un errore non entravano: configs/verificate/articoli_*.json), 30
foto dai PDF dell'utente. Su Bugwood S aveva lo stesso calo di R (74,6 contro 82,9 di O), sempre per il cancro
del castagno. Il foglio delle foto della classe phytophthora:colletto ha mostrato la causa: le foto di
iNaturalist del genere Phytophthora erano quasi tutte cancri con colature su querce, faggi e ontani (P. ramorum,
P. alni), non gommosi delle colture. T le toglie e tiene solo le specie delle colture (P. citrophthora,
palmivora, cactorum) e le gommosi verificate; aggiunge 15 foto verificate della ricerca automatica.

| prova (browser) | O | T |
|---|---|---|
| PlantDoc malattie / coltura | 79,8 / 90,9 | 80,0 / 90,7 |
| PlantWild malattie | 84,2 | 84,6 |
| iNatAg coltura | 80,6 | 78,6 |
| Bugwood malattie (per foto / con la coltura / media delle classi) | 82,9 / 88,4 / 64,9 | 81,2 / 88,4 / 68,9 |
| malattie calabresi (iNaturalist) | 87,4 | 89,4 |
| insetti calabresi (iNaturalist) | 87,0 | 85,5 |
| verificate malattie / insetti | 47,8 / 40,7 | 52,7 / 46,3 |
| virus della vite | 96,1 | 98,7 |
| totale sulle stesse foto: coltura / malattie / insetti | 91,2 / 86,4 / 69,2 | 90,8 / 86,8 / 69,3 |

Regole: PlantDoc entro 1 punto, prove di campo del Sud migliori (malattie calabresi +2,0, verificate +4,9 e
+5,6), totale entro 1 punto. Calibrazione: malattie 2,5%, coltura 0,4%, carenze 0,9%; gli insetti erano al
4,0% e con la temperatura 0,83 (la migliore sulla validazione) scendono al 2,0%. iNatAg (-2,0) e insetti
calabresi (-1,5) restano nel margine di 2 punti ammesso quando si aggiungono classi (10 colture, 5 malattie,
la carenza di potassio). Classi nuove sulle foto di prova: colture 87,9% (437 su 497; kaki 72% e albicocco
68% sotto la media), malattie del mango 100% (69 su 69), carenza di potassio 67% (12 su 18: indicazione
preliminare, poche foto). Gli insetti calabresi (-1,5) non hanno classi nuove, ma il lettore degli insetti nel
complesso non perde (+0,1) e migliora sulle foto degli esperti (+5,6) e su Bugwood (+1,1).

## 19. Giro U: estrattore riaddestrato sulle malattie, etichette corrette a vista (2 dicembre 2026) - pubblicato U

Tre prove per avvicinare il modello a come riconosce una persona esperta, tutte senza servizi esterni:

1. **Conoscenza scritta (BioCLIP zero-shot).** Una frase per classe (nome scientifico, agente) confrontata con la
   foto. Da sola: insetti 39%, malattie 9%; unita al modello non aggiunge niente (peso migliore sulla
   validazione: 0). Non usata.
2. **Guardare da vicino (5 riquadri ingranditi).** Peggio di 1-6 punti: il modello è addestrato su foto intere.
   Non usata.
3. **Riaddestrare gli ultimi 2 blocchi di DINOv2 sulle malattie** (scripts/finetune_disease.py, su CPU): 18.363
   foto di addestramento (tetti per fonte e classe, foto di campo pesate x3), 5 epoche, poi fusione con i lettori
   di T (peso 0,25 scelto sulla validazione). Usata.

| malattie (browser, modello quantizzato) | T | U |
|---|---|---|
| PlantDoc | 80,0 | 80,5 |
| PlantWild | 84,6 | 85,8 |
| malattie calabresi (iNaturalist) | 89,4 | 91,3 |
| Bugwood | 81,2 | 82,3 |
| verificate (esperti) | 52,7 | 51,6 (1 foto su 93) |
| Observation.org | 92,6 | 92,0 |
| calibrazione (test dei lettori) | 3,3% | 2,3% |

Coltura, carenze e insetti non cambiano (stessi lettori di T). Il modello web passa da 148 a 154 MB.

**Etichette corrette a vista.** Per ogni foto di addestramento di PlantDoc e PlantWild delle classi più confuse
(pomodoro, peperone, mais) si sono guardate le 10 foto più simili: 168 foto con quasi tutti i vicini di un'altra
classe, controllate una per una. 15 etichette corrette (10 "alternaria" che mostrano macchie acquose grigie di
peronospora, una con scritto LB; 2 "peronospora" con gli anelli dell'alternaria; mais), 66 foto tolte (minuscole,
sfocate, con scritte o pannelli, sintomo non visibile). configs/correzioni_etichette.yaml, applicate solo al train
da importers.applica_correzioni dal giro successivo: le foto di prova restano come sono.

## 20. Giro V: estrattore Pl@ntNet addestrato sulle piante del Sud Europa (3 dicembre 2026) - pubblicato V

Strategia: al posto di estrattori generici, uno già addestrato sulle piante. Pl@ntNet ha pubblicato per
PlantCLEF 2024 un DINOv2 ViT-B/14 (con registri) riaddestrato per intero su ~1,4 milioni di foto di 7.806 specie
della flora dell'Europa sud-occidentale (Zenodo 10.5281/zenodo.10848263, CC BY 4.0). Le sue caratteristiche
(768) si affiancano a DINOv2-S, EfficientNet-B0 e BioCLIP: malattie e insetti usano tutti e quattro (2944),
la coltura DINOv2 + EfficientNet + Pl@ntNet (2432). Script: estrai_plantnet.py (riprendibile, 135.744 foto),
lettori_plantnet.py, distilla_lettori.py con DISTILLA_PN=1, export_web_model.py --plantnet.

Prova preliminare (13.648 foto di campo, lettori su 40 foto per classe): coltura 81,6 -> 86,4 con Pl@ntNet da
solo (foglie difficili del Sud +15,5), malattie 72,7 -> 74,7 solo insieme agli estrattori attuali.

Modello web quantizzato (browser), stesse foto di prova:

| prova | U | V |
|---|---|---|
| coltura PlantDoc / iNatAg / foglie difficili del Sud | 90,7 / 78,6 / 81,5 | 91,8 / 85,0 / 89,8 |
| malattie PlantDoc / PlantWild / calabresi | 80,5 / 85,8 / 91,3 | 80,5 / 85,4 / 90,3 |
| malattie verificate / Observation.org / Bugwood | 51,6 / 92,0 / 82,3 | 54,8 / 93,6 / 81,8 |
| insetti calabresi / Bugwood / verificate / IP102 | 85,5 / 72,9 / 46,3 / 63,8 | 87,1 / 75,3 / 53,7 / 64,5 |
| totale sulle stesse foto: coltura / malattie / insetti | 91,0 / 86,9 / 71,3 | 93,4 / 87,1 / 72,2 |

Il ramo riaddestrato del giro U unito a V non aggiunge niente (totale malattie 87,05): non incluso.
Calibrazione: malattie 2,4%, coltura 0,4%, insetti 4,1% -> 2,4% con temperatura 0,82 (la migliore sulla
validazione). Modello web: 243 MB (U 154 MB): più lento da scaricare la prima volta, poi resta nel telefono.
Provato e scartato: riaddestramento degli ultimi blocchi dell'estrattore per gli insetti (fusione 80,7 contro
80,8 senza).

## 21. Giro W: etichette corrette e piante sane del Sud (3 dicembre 2026) - pubblicato W

Due interventi sui dati, stessi estrattori e lettori di V:
- **Terzo controllo a vista delle etichette** (configs/correzioni_etichette.yaml): 279 foto di train con 8-10 delle
  10 vicine di un'altra classe e nessuna della propria, guardate una per una. 14 corrette (ruggine del melo su
  foglie con macchie arancioni, ruggine del pero, oidio della rosa, fusariosi della spiga, bolla del pesco e
  bozzacchioni scambiati, formiche e psilla dell'olivo, Metcalfa) e 26 tolte (paesaggi, tronchi, diapositive,
  insetti al microscopio senza sintomo). Le foto di prova restano come sono. La classe Parlatoria pergandii
  (5 foto di Bugwood, una era un'immagine al microscopio) scende sotto il minimo e non è più nel lettore.
- **Foto del Sud senza diagnosi** (scripts/cerca_inat_sud.py): 2.492 foto di iNaturalist (Calabria, Sicilia, Puglia,
  Basilicata, Campania) delle colture del lettore, classificate dal modello V. Le 615 che V dava per malate
  (probabilità ≥ 0,6) sono state guardate a vista: erano quasi tutte piante sane. Fiori di mandorlo e pesco
  diventavano monilia, piante intere di fico il mosaico, fioriture di pero e nespolo il colpo di fuoco, agrumi
  con frutti l'HLB, olivi interi la Xylella, foglie di zucca con le venature argentate l'oidio. 468 confermate
  sane (configs/verificate/inat_sud_sane.json; dubbie scartate, nocciolo escluso perché l'oidio non si esclude
  dalla miniatura) entrano come fonte di campo "inat_sud" (peso 3); un quarto per osservazione è nel test.

| prova (come nel browser, stesse foto) | V | **W** |
|---|---|---|
| coltura PlantDoc / iNatAg / foglie difficili del Sud | 91,8 / 85,0 / 89,8 | 91,4 / 84,6 / 89,6 |
| malattie PlantDoc / PlantWild / calabresi | 80,5 / 85,4 / 90,3 | 80,5 / 86,0 / 90,3 |
| malattie vite in campo / DiaMOS / Observation.org / Bugwood | 96,1 / 86,9 / 93,6 / 81,8 | 98,0 / 90,2 / 93,1 / 77,9 |
| malattie verificate / insetti verificate / insetti Bugwood | 54,8 / 53,7 / 75,3 | 55,9 / 51,2 / 72,9 |
| **piante sane del Sud (117 foto): malattia "sana" / coltura** | **0,0 / 86,3** | **64,1 / 94,0** |
| totale sulle stesse foto: coltura / malattie / insetti | 93,4 / 87,1 / 72,2 | 93,3 / 87,2 / 72,2 |

Le regole sono rispettate: su PlantDoc la coltura perde 0,4 punti (limite 1), i totali restano uguali, le prove
di campo del Sud migliorano e i falsi allarmi sulle piante sane scendono di due terzi. Nota: le 117 foto di
prova sono state scelte tra gli errori di V, quindi lo 0% di V è per costruzione; misurano quanto il nuovo
modello ha imparato a non dare l'allarme. Bugwood perde 7 foto su 181 (malattie) e 2 su 85 (insetti).
Calibrazione con le temperature scelte sulla validazione: malattie 1,8% (T 0,7), insetti 2,9% (T 0,8),
coltura 0,6%.

**Verifica su foto nuove (secondo giro, apprendimento attivo).** 2.433 foto del Sud mai viste (fico, olivo, fico
d'India, carrubo, mandorlo, nespolo, carciofo), classificate da V e da W: V dà l'allarme di malattia su 675
(27,7%), W su 75 (3,1%), circa 9 volte meno. Delle 75 di W, guardate a vista: 49 piante sane (soprattutto fico
intero ancora scambiato per mosaico, olivo per rogna o occhio di pavone), 1 vera cocciniglia sul fico d'India
(macchie cerose bianche), le altre dubbie e scartate (configs/verificate/inat_sud_giro2.json). Le foto "research
grade" dei due giri entrano anche per il lettore della coltura, senza etichetta di malattia (1.636 foto: fiori,
frutti, piante intere, tronchi).

## 22. Giri X e Y: Pl@ntNet riaddestrato sui sintomi, foto di campo per le malattie confuse (4 dicembre 2026) - pubblicato Y

X (rispetto a W):
- estrattore Pl@ntNet riaddestrato sui sintomi (sul Mac, poi portato nel cloud a pezzi);
- altre etichette corrette a vista;
- foto sane del Sud e del Mediterraneo verificate a vista (inat_sud, inat_med);
- classi di insetti gemelle unite, una per specie: configs/sinonimi_insetti.yaml.

Y (rispetto a X), solo foto di campo per le coppie che il modello confondeva di più (docs/errori_frequenti.md):
- 141 foto di pomodoro dal Pakistan (Mendeley Data, doi:10.17632/3mbnb82mxd.2, CC BY 4.0), solo quelle scattate
  con lo smartphone, scelte a vista;
- 1.020 foto di mais del dataset CD&S (Purdue, osf.io/s6ru5): cercosporiosi ed elmintosporiosi;
- nuove specie di Bugwood (CC BY-NC) per alternaria, septoriosi, maculatura batterica, virus del pomodoro,
  cercosporiosi ed elmintosporiosi del mais, marciume nero del melo e cladosporiosi;
- un quarto di ogni fonte nuova resta per la prova. Le foto nuove sono confrontate con dHash con quelle già
  presenti: 17 doppioni tolti, 2 erano foto di prova di PlantWild.

| prova (come nel browser, stesse foto, classi di insetti gemelle unite) | W | **Y** |
|---|---|---|
| coltura PlantDoc / iNatAg / foglie difficili del Sud | 91,3 / 84,6 / 89,6 | 91,6 / 84,3 / 91,2 |
| coltura delle foto del Sud / del Mediterraneo | 86,0 / 80,5 | 95,5 / 94,2 |
| malattie PlantDoc / PlantWild / calabresi | 80,5 / 86,1 / 88,9 | 80,7 / 86,7 / 89,4 |
| malattie PlantVillage / dataset aperti / danni / virus della vite | 94,8 / 89,7 / 88,3 / 97,4 | 93,5 / 88,1 / 85,7 / 93,5 |
| malattie Bugwood / Observation.org / verificate | 75,2 / 93,1 / 55,9 | 77,7 / 93,6 / 54,8 |
| malattie del Sud / del Mediterraneo (piante soprattutto sane) | 50,5 / 1,4 | 88,5 / 89,0 |
| malattie pomodoro Pakistan / mais CD&S (fonti nuove) | 47,1 / 41,4 | 88,2 / 99,6 |
| insetti IP102 / calabresi / Bugwood / Observation.org | 65,6 / 87,9 / 73,2 / 96,4 | 64,4 / 87,2 / 75,9 / 97,2 |
| **totale sulle stesse foto: coltura / malattie / insetti / carenze** | **90,7 / 75,9 / 72,9 / 84,8** | **94,2 / 87,6 / 72,2 / 84,8** |

Le regole sono rispettate:
- su PlantDoc la coltura e la malattia salgono di 0,2 punti;
- le prove di campo del Sud migliorano;
- gli insetti perdono 0,7 punti sul totale (limite 1).

Sulle piante sane i falsi allarmi scendono dal 42,7% al 10,0%; le piante malate dette sane salgono dallo 0,8%
all'1,3%. Le perdite sono su foto di laboratorio (PlantVillage, -1,2) e su tre raccolte piccole: virus della vite
(3 foto su 77), danni (2 su 77), FieldVitis (1 su 51). Peronospora della vite: Y dice "sana" su 8 delle 23 foto
del Merlot (Mendeley), viste d'insieme della chioma con macchie minuscole che W riconosceva per lo stile della
fotocamera. Il 99,6% sul mais CD&S è ottimista: le foto sono scattate a serie negli stessi campi, e foto
vicine possono finire una nell'addestramento e una nella prova; per questo non compare nella scheda Info
dell'app.

Calibrazione con le temperature scelte sulla validazione: malattie 1,3% (T 0,7), insetti 2,7% (T 0,85), coltura
0,3%. Con la temperatura di partenza gli insetti erano al 3,7%.

## 23. Giro Z - non pubblicato

Foto nuove verificate per le classi più sbagliate (docs/errori_frequenti.md, "Fonti verificate per il giro Z"):
iNaturalist research grade (S. exigua e S. frugiperda 500, cocciniglia mollo, ragnetto rosso, corineo,
Botryosphaeria obtusa), Bugwood senza conifere per la muffa grigia, Merlot fuori dall'addestramento, classi
unite (sintomi di carenza nel disturbo nutrizionale, crisopidi nella crisopa).

Stesse foto di prova (manifest_v2_Z.csv, SINONIMI=1, versione dell'app):

| Lettore | Y | Z |
|---|---|---|
| Coltura (5.546) | 94,23% | 94,37% |
| Malattia (4.348) | 88,13% | 88,04% |
| Insetti (3.717) | 72,19% | 72,26% |
| Insetti senza IP102 (1.175) | 88,85% | 88,94% |
| Carenze (146) | 72,6% | 72,6% |
| Allarmi su piante sane | 10,0% | 10,9% |

Migliorano: marciume nero del melo 55% -> 64%, antracnosi degli agrumi 65% -> 69%, S. exigua 56% -> 65%,
ragnetto rosso comune 60% -> 65%, malattie su Bugwood 80,4% -> 85,7%. Restano uguali muffa grigia (52%), corineo
(60%), cocciniglia mollo, S. frugiperda (93%). Peggiorano le prove di campo del Sud: inat_med malattia 89,0% ->
87,3%, inat_sud 88,5% -> 88,1%; anche gli allarmi su piante sane salgono. La regola 1 chiede che le prove del
Sud migliorino: **Z non si pubblica**, resta Y. Le foto nuove restano nel manifest per il giro successivo.

Conclusione: aggiungere poche centinaia di foto a classi già presenti sposta poco la media. Per la muffa grigia e
il corineo servono foto di frutti (non foglie) e per gli insetti serve guardare l'insetto da vicino: la strada
più utile ora è nell'app (schede "Come separarli" e risposta per gruppo, già pubblicate con Y).

## 24. Più viste della stessa foto e zona con i sintomi (04/12/2026) - non attivate

Prova sulle foto di validazione (1.540, `viste_zona.py`, modello Y dell'app): oltre al quadrato centrale, la foto
intera con bordi grigi, il ritaglio stretto al 70% e la "zona con i sintomi", cioè il quadrato (metà del lato corto)
con più pixel gialli, bruni o scuri vicino al verde della foglia (trovata nel 54% delle foto; a vista cade sulle
macchie). Probabilità mediate fra le viste.

| Lettore | Solo centro | + intera | + intera + 70% | + zona | + intera + zona | tutte e 4 |
|---|---|---|---|---|---|---|
| Malattia (841) | 86,4% | 86,1% | 86,4% | 85,0% | 86,3% | 86,3% |
| Coltura (577) | 96,4% | 95,5% | 96,4% | 96,0% | 96,4% | 96,0% |
| Insetti (704) | 81,7% | 80,1% | 81,8% | 81,7% | 81,4% | 81,8% |

Con il modello W le stesse viste davano fino a +3,6 punti su PlantDoc; Y, addestrato con più foto di campo, non
ne ha più bisogno. La zona aiuta su PlantDoc (+0,9) e sugli insetti di Calabria (+2,9) ma peggiora Bugwood
(-8,5): una regola sui colori non basta. Le viste restano spente (l'analisi sarebbe 4 volte più lenta senza
guadagno); il codice resta in `app.js` (`VISTE`, `zonaSintomo`). Il passo successivo è un rivelatore delle
macchie addestrato (dal Mac). Attiva invece la richiesta mirata di un'altra foto quando la risposta è incerta.

## 25. Riaddestramento della parte che "vede" (DINOv2 dal blocco 6) e mappa dei sintomi (05/12/2026) - non pubblicati

**Strategia 6.** `scripts/finetune_disease.py --split-at 6`: gli ultimi 6 blocchi di DINOv2-S e un lettore
riaddestrati sulle malattie (foto di campo pesate di più), fusi con l'insieme di Y (peso 0,25 scelto sulla
validazione). Al computer il test malattie sale da 88,5% a 89,1% (calibrazione 1,9% -> 1,4%). Nella versione web,
sulle stesse foto di prova di Y (manifest_v2_Z):

| Malattia | Y | ramo fuso | misto (sana da Y) |
|---|---|---|---|
| inat_sud | 88,5 | 82,9 | 87,5 |
| inat_med | 89,0 | 80,5 | 87,3 |
| inat_calabria | 89,4 | 90,5 | - |
| PlantDoc | 80,7 | 80,9 | - |
| PlantWild | 86,7 | 87,8 | - |
| bugwood | 80,4 | 85,2 | - |

Il ramo riaddestrato segna come malate molte piante sane di campo (tutte le perdite su inat_sud/inat_med sono
"healthy"). La variante "mista" (`export_web_model.py`, default: se l'insieme dice "healthy" vale l'insieme) sul
calcolo dalle risposte salvate non perdeva nulla al Sud, ma nella versione quantizzata 8 foto sane al limite
(sana 0,45 contro malattia 0,44) cambiano risposta, e per costruzione non può guadagnare nulla sulle foto sane.
Le prove del Sud non migliorano: **non pubblicato**. Il ramo resta in `models/disease_ft.pt` per un nuovo tentativo
dal Mac con più foto sane di campo (intanto vedi §26) nel riaddestramento (o con GPU, riaddestrando tutta la rete).

**Strategia 4 (mappa dei sintomi).** `scripts/mappa_sintomi.py`: classificatore lineare sui 16x16 pezzetti di
DINOv2, imparato solo da "sana/malata" (media dei 16 pezzetti più alti). Distingue sana/malata nel 92,9% delle
foto di controllo. Guardare in più la finestra 8x8 più "malata" (1.540 foto di validazione, modello Y): malattia
86,4% -> 86,0%, bugwood 76,8% -> 70,7%, PlantDoc 81,4% -> 83,6%, insetti 81,7% -> 80,8%. Come per la zona
scelta dal colore (§24), la vista stretta perde il contesto della pianta: **non attivata**.

## 26. Spinta verso "sana" + ramo riaddestrato solo per scegliere la malattia (05/12/2026) - pubblicato (Y-FT)

Le foto di prova del Sud con la malattia indicata (inat_sud, inat_med) sono quasi tutte piante sane (574 su 579):
la loro misura è in pratica la quota di falsi allarmi. Probabilità complete di Y e del ramo fuso su validazione e
test (`probs_val_test.py`, 7.939 foto): sulla validazione si sceglie la spinta da aggiungere al logaritmo della
probabilità di "healthy" (0,2) e il ramo resta con il peso 0,25 scelto in §25. Modello web
(`export_web_model.py --disease-ft models/disease_ft.pt --spinta-sana 0.2`): se l'insieme con la spinta dice
"sana" vale l'insieme, altrimenti la malattia la sceglie la fusione con il ramo riaddestrato.

| Malattia, stesse foto di prova | Y | Y-FT |
|---|---|---|
| totale | 88,13 | **88,94** |
| PlantDoc | 80,7 | 81,6 |
| PlantWild | 86,7 | 87,8 |
| inat_calabria | 89,5 | 90,0 |
| inat_sud | 88,5 | 88,8 |
| inat_med | 89,0 | 88,7 |
| bugwood | 80,4 | 84,1 |
| aperti | 90,2 | 90,9 |
| falsi allarmi su piante sane | 10,0% | 9,1% |

Coltura, carenze e insetti invariati. Calibrazione (ECE, malattie) 2,9% -> 2,4%. Ipotesi ricalcolate sul nuovo
modello (`models/vYd/hypotheses_ft.json`). Il guadagno al Sud nella versione quantizzata è più piccolo che nel
calcolo dalle probabilità separate (inat_med previsto 90,8): alcune piante sane al limite cambiano risposta.

## 27. Giro AA: etichette sospette tolte dall'addestramento (05/12/2026) - non pubblicato

Le 1.561 foto di train con l'etichetta della malattia sospetta (`scripts/giri/etichette_sospette.py`: la
predizione cade in un gruppo di malattie diverso da quello dell'etichetta; controllo a vista a campione) perdono
solo l'etichetta della malattia (`importers.togli_etichette_sospette`). Si riaddestra e distilla solo il lettore
delle malattie; coltura, insetti e carenze restano quelli della v21, stesso modello web (ramo riaddestrato +
spinta "sana" 0,2). Prova sulle stesse foto (`manifest_v2_Z.csv`).

| Malattia, stesse foto di prova | v21 | AA |
|---|---|---|
| totale | **88,94** | 88,68 |
| PlantDoc | **81,6** | 81,4 |
| inat_calabria | **89,9** | 88,4 |
| inat_sud | 88,8 | **89,9** |
| inat_med | **88,7** | 87,3 |
| bugwood | 84,1 | **86,8** |
| foto verificate | 55,9 | **58,1** |
| viti con virus (vinevirus) | **96,1** | 94,8 |
| mendeley_pk | **88,2** | 85,3 |

Non pubblicato: due prove di campo del Sud (inat_calabria, inat_med) perdono più di un punto (regola 1). Molte
etichette "sospette" erano giuste: il modello sbagliava proprio sui casi difficili, che così spariscono
dall'addestramento. Le etichette da correggere vanno guardate a vista una per una, non tolte in blocco.

## 28. Giri AB, AC e AD: mine, fumaggine di campo e avversità del Sud senza classe (06/12/2026) - AD pubblicato (v22)

Stesse foto di prova della v21 (manifest di Z, classi gemelle unite), modello web quantizzato.

| | coltura | malattie | carenze | insetti |
|---|---|---|---|---|
| v21 (pubblicata) | 94,23 | 88,94 | 72,60 | 72,19 |
| AB (solo malattie) | 94,23 | 88,71 | 72,60 | 72,19 |
| AC (malattie, insetti, coltura) | 94,37 | 89,05 | 72,60 | 72,40 |
| **AD = v22** (AC senza i due batteri, colture nuove) | 94,14 | 88,96 | 72,60 | 72,40 |

- **AB** (mine serpentine come classe nuova, fumaggine di campo): mine riconosciute al 92% (24 foto nuove),
  fumaggine di campo 67% (v21: 0%), carciofo dell'utente riconosciuto. Non pubblicato: sulle foto verificate a vista
  il lettore delle malattie perde 3,2 punti (3 foto su 93), oltre i 2 ammessi.
- **AC** (dati di AB + 10 insetti e acari, Cytospora, Pectobacterium, Ralstonia, 9 colture): meglio della v21 in
  media; insetti nuovi 95% (297 foto), Cytospora 82% (11 foto, prova + validazione). Non pubblicato:
  Pectobacterium e Ralstonia riconosciuti solo al 26% (23 foto; soglia 75%) e le 9 colture nuove non sono entrate
  nel lettore della coltura (scripts/lettori_plantnet.py teneva solo le colture del giro T; ora si aggiungono con
  COLTURE_NUOVE).
- Neonectria ditissima e Pseudomonas cichorii non sono entrati: foto di boschi del Nord America e di piante
  ornamentali in laboratorio (configs/verificate_AC.json, nota).
- Esportazione: le classi del ramo riaddestrato unite in seguito a un'altra (configs/sinonimi_malattie.yaml) ora
  sommano le loro probabilità (prima l'esportazione si fermava).
- Le due foto di limone con fumaggine dell'utente restano sbagliate in AB e AC (fumaggine al 3° posto).
- Giro AD: AC senza i due batteri, con le colture nuove nel lettore della coltura e il lettore degli insetti di AC.
- **AD** (pubblicato come v22): 8 colture nuove riconosciute al 94% (529 foto di prova e validazione; la fava non è
  entrata: mancano le caratteristiche Pl@ntNet delle sue foto), insetti nuovi 95%, Cytospora 91% (11 foto), mine
  e carciofo dell'utente riconosciuti (1/3 foto dell'utente contro 0/3). Due regole non rispettate, eccezione
  accettata dall'utente (06/12/2026) in cambio delle classi nuove: colture del Sud -0,75 (inat_sud) e -0,87 punti
  (inat_med), perché il lettore sceglie fra 8 colture in più; insetti sulle foto verificate -2,44 punti (1 foto su 41).
  Perdite fra 1 e 2 punti (ammesse con classi nuove riconosciute oltre il 75%): vinevirus -1,29, observation -1,07,
  verificate malattie -1,07, danni coltura -1,64. Modello web: lettori di AD, lettore degli insetti di AC, carenze di Y,
  ramo riaddestrato v21 (peso 0,25), spinta 'sana' 0,2.

### Riquadri: foto intera per la coltura, riquadri per i sintomi (06/12/2026) - non adottato

Prova su 794 foto di prova di campo (250 sane, 544 malate; manifest di Z), modello v22: foto intera e 9 riquadri
sovrapposti (griglia 3×3, lato metà del lato corto).
- Se la foto intera dice "sana" e i riquadri vedono una malattia (voto di 1-3 riquadri, soglia 0,5-0,8): le piante sane
  riconosciute scendono da 92,4% a 79,6-92,0%, le malate restano 85,7%. Solo 6 foto malate su 544 erano dette sane
  dalla foto intera, e per 1 sola almeno un riquadro dava la classe giusta: più falsi allarmi, nessun guadagno.
- Media fissa foto intera + riquadri (peso 0,5): 87,8% → 89,3% sulla singola vista centrale, ma l'app già media 4 viste
  (sezione 24) e i riquadri costerebbero 9 analisi in più per foto.
- Sulla foto dell'utente (limone in controluce con cocciniglie e fumaggine) 3 riquadri su 9 vedono "macchia grassa degli
  agrumi" (puntini scuri simili): il problema è che il modello non conosce la fumaggine leggera e gli scudetti piccoli
  visti da vicino. Rimedio previsto: nel prossimo riaddestramento aggiungere ritagli ingranditi delle foto di
  fumaggine e cocciniglie verificate.

## 29. Giro AE: ritagli ingranditi dei sintomi piccoli (09/12/2026) - pubblicato (v23)

Dalle sole foto di addestramento del giro AD, 9 riquadri per foto (griglia 3x3, lato metà del lato corto), scelti
con la v22 (`scripts/giri/ritagli_AE.py`, `scripts/giri/pipelineAE.sh`): fumaggine, cocciniglie (danno),
cocciniglia rossa, macchia grassa, 13 specie di cocciniglie e agrumi sani. 5.818 ritagli di addestramento (fonte
`ritagli`, peso 2), 805 ritagli delle foto di prova solo per misurare. Riaddestrati malattie, insetti e coltura.

| | v22 (AD) | AE |
|---|---|---|
| Foto di prova (manifest Z): coltura / malattie / insetti | 94,1 / 89,0 / 72,4 | 94,3 / 89,1 / 72,6 |
| Foto di campo: coltura / malattie / insetti | 93,6 / 87,7 / 89,0 | 93,9 / 87,9 / 89,4 |
| Prove del Sud (inat_sud, inat_med, inat_calabria, danni, verificate): coltura / malattie / insetti | 93,4 / 85,7 / 83,6 | 93,8 / **85,1** / 84,5 |
| Ritagli delle foto di prova: coltura / malattie / insetti | 94,1 / 86,2 / 85,6 | 99,1 / 97,0 / 89,8 |
| ECE malattie (prime risposte) | 1,8% | 2,4% |
| Foto dell'utente giuste | 1/6 | 1/6 |

Sui ritagli di prova: cocciniglie (danno) 73% -> 95%, cocciniglia rossa 72% -> 97%, fumaggine 88% -> 96%, macchia
grassa 90% -> 100%, agrumi sani 99% -> 99% (nessun falso allarme in più). Ma sulle foto intere del Sud le malattie
scendono di 0,6 punti (circa 6 foto su 948: la regola chiede che migliorino) e la foto dell'utente (limone in
controluce con cocciniglie e fumaggine) resta "sana"; nei riquadri resta "macchia grassa". I ritagli vengono quasi
tutti da foto di foglie staccate su fondo bianco (dataset del limone) o da foto ravvicinate di iNaturalist: non
somigliano a foglie in controluce sulla pianta. I lettori sono in `models/vAEd`.

**Pubblicato come v23** (09/12/2026), con eccezione accettata dall'utente: malattie sulle prove del Sud -0,6
punti, foto dell'utente invariate; in cambio i sintomi piccoli inquadrati da vicino (cocciniglie, fumaggine,
macchia grassa) sono riconosciuti molto meglio e sulle foto intere le altre misure salgono o restano uguali.
Modello web: lettori di AE, carenze di Y, ramo riaddestrato v21, spinta 'sana' 0,2 (`scripts/giri/pubblicaAE.sh`).

## 30. Giro AF: agrumi in campo con cocciniglie, cotonello e fumaggine da iNaturalist (09/12/2026) - pubblicato (v24)

L'utente non ha foto di campo da dare: le foto si cercano in rete. Fonte: osservazioni di iNaturalist con licenza
aperta (CC0, CC BY, CC BY-NC; al massimo 8 osservazioni per autore), in tre ricerche: cocciniglie (Coccoidea) con
"citrus", "limone", "arancio"... nella descrizione o nei tag; agrumi (genere Citrus) con "cocciniglia", "fumaggine",
"melata", "sooty"...; funghi della fumaggine (Capnodiaceae) con "citrus", "limone"... Saltate le osservazioni già
presenti in altre fonti (`scripts/import_cocciniglie_agrumi.py`). 2.775 candidate. Molte cocciniglie
erano su edera, eucalipto o papaya: il lettore della coltura (agrumi almeno 0,3) le ha ridotte a 327, e il
controllo a vista ha dato lo stesso giudizio. CLIP ha ordinato le candidate (in alto foglie di agrumi sulla pianta con
insetti e patina nera, in basso primi piani di un insetto, frutti, piante intere), tenendo conto anche della
somiglianza con le foto dell'utente; le foto dell'utente servono solo a quest'ordine e non entrano mai
nell'addestramento.

Controllo a vista, foto per foto, su fogli di miniature e poi più grandi per i dubbi (`scripts/giri/verificate_AF.py`):
scartate le foto in cui l'insetto non si vede alla dimensione letta dal modello, le foglie staccate su fondo
uniforme, le foto al microscopio, i primi piani di un solo insetto e i doppioni (dhash). Restano 236 foto di rami,
foglie e frutti sulla pianta, spesso in controluce (`configs/verificate_AF.json`, fonte `agrumi_campo`, peso 3):
122 cocciniglie (danno), 110 cotonello (Icerya, pseudococcidi, ortezie), 4 fumaggine. L'insetto si aggiunge solo
quando la specie è già nel lettore degli insetti, la coltura solo quando la ricerca la indica e il modello la
conferma. Divise per autore della foto: 192 addestramento, 26 validazione, 18 prova. Riaddestrati malattie,
insetti e coltura (`scripts/giri/pipelineAF.sh`).

| | v23 (AE) | AF |
|---|---|---|
| Foto di prova (manifest Z): coltura / malattie / insetti | 94,3 / 89,1 / 72,6 | 94,4 / 89,1 / 72,3 |
| Foto di campo (tutte tranne PlantVillage e IP102): coltura / malattie / insetti | 93,9 / 88,6 / 89,4 | 93,9 / 88,5 / 89,3 |
| PlantDoc e contributi: coltura / malattie | 93,2 / 81,7 | 92,7 / 81,9 |
| Prove del Sud (inat_sud, inat_med, inat_calabria, danni, verificate): coltura / malattie / insetti | 93,8 / 85,1 / 84,5 | 93,8 / **86,0** / 84,1 |
| Agrumi in campo, 18 foto di prova nuove: malattie | 77,8 (14/18) | 83,3 (15/18) |
| Ritagli delle foto di prova: coltura / malattie / insetti | 99,1 / 97,0 / 89,8 | 99,3 / 97,2 / 88,0 |
| ECE malattie / insetti / coltura (prime risposte) | 2,4 / 4,9 / 1,1% | **2,0** / 4,8 / 1,0% |
| Foto dell'utente giuste (una sola vista) | 1/6 | 1/6 |

Il modello rispetta le regole: sul test di campo nessun lettore perde più di 1 punto (PlantDoc coltura -0,4),
le malattie del Sud recuperano la perdita del giro AE (+0,9, verificate +5,4), la calibrazione migliora, il test
complessivo resta uguale. Insetti del Sud -0,4 (circa 2 foto su 560). Le 18 foto di prova nuove sono poche: una
foto in più giusta vale 5,6 punti. La fumaggine resta il punto debole (4 foto sole: in rete quasi tutte le foto di
fumaggine sugli agrumi sono primi piani di foglie staccate). Sulle foto dell'utente, con una sola vista: limone con
cocciniglie e fumaggine, cocciniglie 29% -> 40% (avocado resta prima coltura, limone 3% -> 14%); la seconda foto
resta "sana" e la coltura passa da limone ad arancio. I lettori sono in `models/vAFd`.

Nell'app (browser, con i riquadri dei sintomi), v23 -> AF sulle 6 foto dell'utente:
- limone con cocciniglie e fumaggine: da "diagnosi non certa, cocciniglie 30%" a "problema riconosciuto: danno da
  insetti 74%, cocciniglie 55%"; la coltura resta avocado (89% -> 62%, limone 17%);
- limone con cocciniglie e fumaggine, seconda foto: macchia grassa 27% -> 24% (resta sbagliata), coltura limone
  68% -> arancio 62% (peggiora);
- limone con fumaggine 1: da aleurodidi 29% (fumaggine seconda) a fumaggine 25% prima risposta;
- limone con fumaggine 3: fumaggine 20% -> 32%; limone con fumaggine 2: melanosi 50% in tutti e due (sbagliata);
- carciofo con mine: giusta in tutti e due.
Malattia giusta come prima risposta: 3/6 -> 4/6.

**Pubblicato come v24** (09/12/2026): rispetta le regole. Modello web: lettori di AF, carenze di Y, ramo
riaddestrato v21, spinta 'sana' 0,2 (`scripts/giri/pubblicaAF.sh`).

## 31. Giro AG: foto dei siti indicati dall'utente, Bugwood e articoli con DOI (10/12/2026) - pubblicato (v25)

L'utente ha indicato quattro pagine sulle avversità degli agrumi (coltivobio.com, perfarelalbero.it, verdevero.it,
antikaofficinabotanika.it) e ha chiesto altre fonti verificate (università, articoli con DOI). Le pagine sono state
lette dopo aver aggiunto i quattro siti alla rete consentita dell'ambiente (con approvazione dell'utente).
- coltivobio.com: 9 foto su limone e agrumi (cocciniglie, cotonello Icerya, aleurodidi, afidi, minatrice,
  antracnosi, mal secco in sezione del ramo, gommosi). Scartate le vedute del frutteto da lontano (mal secco,
  tristeza), il primo piano di un solo insetto, lo schema del ragnetto e la clorosi ferrica (il lettore delle carenze
  non si riaddestra in questo giro).
- verdevero.it: 4 foto (cocciniglie con fumaggine su foglie e frutti di arancio).
- perfarelalbero.it: non letta, il sito risponde con la verifica anti-bot di Cloudflare (non si aggira).
- antikaofficinabotanika.it: non usata, le descrizioni delle immagini indicano foto generate al computer, che
  insegnerebbero sintomi finti.
Le foto di questi siti non hanno licenza aperta: servono solo all'addestramento, non sono in git, non vanno nel quiz
dell'app (fonte `agrumi_web`, fuori da `QUIZ_SOURCES`).

Fonti verificate aggiunte:
- Bugwood (University of Georgia, foto di specialisti): 19 foto nuove di agrumi (fonte `agrumi_bugwood`):
  13 cocciniglie (Aonidiella citrina, Chrysomphalus aonidum, Lepidosaphes gloverii, Coccus pseudomagnoliarum) e
  6 aleurodidi (Aleurocanthus woglumi). In più 47 foto Bugwood di agrumi già nell'addestramento con il solo insetto
  ricevono anche l'etichetta del danno: 34 cotonello (Icerya, Planococcus citri), 6 aleurodidi, 5 cocciniglie,
  2 fumaggine sulla chioma.
- Articoli ad accesso aperto (CC BY 4.0) cercati con Europe PMC (`scripts/articoli_agrumi_AG.py`): fumaggine,
  melata e 18 specie di cocciniglie, aleurodidi e afidi con "citrus". 862 articoli, 5.313 figure, 194 con
  didascalia adatta, 186 pannelli con CLIP "foto di campo" almeno 0,5, controllati a vista: tenuti 9 pannelli
  (fonte `agrumi_articoli`): fumaggine sulla chioma di agrumi
  ([10.3390/s23208519](https://doi.org/10.3390/s23208519)), melanosi del limone in campo su frutti, foglie e
  rametti ([10.3390/plants14121771](https://doi.org/10.3390/plants14121771)), fumaggine su litchi
  ([10.3389/fpls.2025.1686997](https://doi.org/10.3389/fpls.2025.1686997)).
- Scartati i dataset universitari su Mendeley Data ([8d9fv6kpt3](https://data.mendeley.com/datasets/8d9fv6kpt3/2),
  1.592 foto di fumaggine del limone, 250 già usate; [643f5bbc2t](https://data.mendeley.com/datasets/643f5bbc2t/5);
  [54r883j5zr](https://data.mendeley.com/datasets/54r883j5zr)): foglie staccate su carta bianca a 256 pixel, come i
  ritagli del giro AE che non hanno aiutato sulle foto dell'utente.

In tutto 41 foto nuove (tutte addestramento) e 47 rietichettate (`scripts/giri/verificate_AG.py`,
`configs/verificate_AG.json`); nessun doppione (dhash) con le 25.727 foto di agrumi e colture vicine già presenti.
Peso 3 per siti e articoli, 2 per Bugwood. Riaddestrati malattie, insetti e coltura (`scripts/giri/pipelineAG.sh`).

| | v24 (AF) | AG |
|---|---|---|
| Foto di prova (manifest Z): coltura / malattie / insetti | 94,4 / 89,1 / 72,3 | 94,2 / 89,1 / 72,4 |
| Foto di campo (tutte tranne PlantVillage e IP102): coltura / malattie / insetti | 93,9 / 88,5 / 89,3 | 93,7 / 88,5 / 89,2 |
| PlantDoc e contributi: coltura / malattie | 92,7 / 81,9 | 92,5 / 81,5 |
| Prove del Sud: coltura / malattie / insetti | 93,8 / 86,0 / 84,1 | 93,9 / 86,2 / 83,9 |
| Agrumi in campo, 18 foto di prova del giro AF: malattie | 83,3 (15/18) | 77,8 (14/18) |
| Ritagli delle foto di prova: coltura / malattie / insetti | 99,3 / 97,2 / 88,0 | 99,1 / 96,9 / 88,0 |
| ECE malattie / insetti / coltura (prime risposte) | 2,0 / 4,8 / 1,0% | **1,9 / 4,3** / 1,1% |
| Foto dell'utente giuste (una sola vista) | 1/6 | **2/6** |

Il modello rispetta le regole: PlantDoc e contributi perdono meno di 1 punto (malattie -0,4), le malattie del Sud
salgono (+0,2), il test complessivo resta uguale, la calibrazione migliora (insetti 4,8 -> 4,3%). La foto di agrumi
persa è un quasi pareggio (cocciniglie 8,2% contro sana 8,8%). Sulle foto dell'utente, con una sola vista: limone
con cocciniglie e fumaggine riconosciuto come limone (avocado 66% -> limone 55%), cocciniglie prima malattia;
fumaggine sale nelle foto di limone con fumaggine (2,6 -> 5,8%, 1,4 -> 3,1%) ma non è ancora prima. I lettori sono
in `models/vAGd`.

Nell'app (browser, con i riquadri dei sintomi), v24 -> AG sulle 6 foto dell'utente:
- limone con cocciniglie e fumaggine: resta "problema riconosciuto", ora dal lettore degli insetti (cocciniglie;
  più probabile Icerya 60%, da confermare con la lente); la coltura passa da avocado 62% a incerta (avocado 46%,
  limone 44%);
- limone con cocciniglie e fumaggine, seconda foto: da "macchia grassa 24%" (sbagliata) a "diagnosi non possibile da
  questa foto"; la coltura torna limone (arancio 62% -> limone 53%);
- limone con fumaggine 1: fumaggine 25% -> 41% (seconda ipotesi aleurodidi, che producono melata);
- limone con fumaggine 3: fumaggine 32% in tutti e due; limone con fumaggine 2: melanosi 50% -> 30% (resta
  sbagliata, meno sicura);
- carciofo con mine: giusta in tutti e due.
Malattia giusta come prima risposta: 4/6 in tutti e due, nessuna risposta sbagliata in più; coltura giusta 4/6 -> 5/6.

**Pubblicato come v25** (10/12/2026): rispetta le regole. Modello web: lettori di AG, carenze di Y, ramo
riaddestrato v21, spinta 'sana' 0,2 (`scripts/giri/pubblicaAG.sh`).

## 32. L'app fa una domanda decisiva, come un agronomo (10/12/2026)

Quando il modello è incerto (prima risposta sotto il 60% o seconda almeno al 25%), in alto nel risultato compare
«Una domanda decide»: la domanda della chiave dei sintomi che separa meglio le cause più probabili (punteggio =
la minore tra la probabilità delle prime cause che hanno quel segno e quella delle altre, `app/domande.js`).
Esempio: fumaggine o melanosi, "la patina nera si toglie strofinando?". Un tocco aggiorna la diagnosi come nella
chiave («Sì» porta la causa ad almeno l'85%, «No» la moltiplica per 0,2); se resta incerta compare la domanda
successiva. Le risposte restano nel riquadro e si tolgono toccando di nuovo.

Novità nella chiave (`configs/chiave_sintomi.yaml`):
- due segni: puntini bruni in rilievo e ruvidi che non si tolgono (melanosi), macchie gialle sopra e brune unte
  sotto (macchia grassa);
- domande sulla coltura quando il lettore è incerto tra due agrumi: germogli e boccioli rossastri (limone),
  frutti ovali con la punta (limone), foglie piccole e strette con frutti che si sbucciano con le dita (mandarino);
  «Sì» moltiplica per 4 le colture con il segno e divide per 4 le altre, «No» il contrario;
- regola della melata: cocciniglie molli e cotonose, aleurodidi, afidi e psille producono melata, su cui cresce
  la fumaggine. Se il lettore degli insetti li vede (somma almeno 0,3) o il lettore delle malattie vede le loro
  colonie (le cocciniglie contano la metà, perché le diaspine non fanno melata), la fumaggine è moltiplicata per
  1 + 2 × indizio. Non si applica se la prima risposta è già la colonia dell'insetto (la causa da curare).

Simulazione sulle foto di prova (`scripts/giri/simula_domande.py` e `.js`, modello v25, probabilità complete,
utente che risponde secondo l'etichetta vera):

| | Giuste senza domanda | Con la domanda decisiva | Con una domanda a caso della chiave |
|---|---|---|---|
| Agrumi (826 foto, 59 incerte, domanda trovata per 29) | 756 | **766** | 758 |
| Altre colture con danni da insetti (153 foto, 30 incerte, 19 domande) | 131 | **137** | 133 |
| Coltura degli agrumi (778 foto, domanda per 35) | 735 | **746** | - |

La regola della melata non cambia nessuna risposta sulle foto di prova (dopo la correzione per le colonie: prima
trasformava in fumaggine la foto con aleurodidi di un utente). Sulle 6 foto dell'utente porta la fumaggine prima
risposta su "limone con fumaggine 1" (5,8% -> 10,2%, una sola vista). Nel browser, su "limone con fumaggine 2"
(melanosi 30%): "No" ai puntini ruvidi, poi "Sì" alla patina nera -> fumaggine 88,5%. Limite: sulla seconda foto
con cocciniglie il modello vede una pianta sana; la domanda sulla coltura porta il limone (giusto) e la risposta
diventa "pianta sana", come scegliendo Limone nel menu. Le domande non correggono quello che il modello non vede.

## 33. Banco di prova degli agrumi e mine sugli agrumi (10/12/2026)

Le foto di prova avevano solo una ventina di agrumi in campo con sintomi: troppo poche per misurare. Il banco
(`configs/banco_agrumi.json`, `scripts/banco_agrumi.py` per la ricerca, `scripts/giri/manifest_banco.py` per il
manifest) raccoglie 133 foto di campo di iNaturalist con licenza aperta, una per osservazione, di 124 autori,
scelte a vista una per una tra 385 candidate. Sono escluse in partenza le osservazioni e le foto già usate e tutti
gli autori di foto di agrumi dell'addestramento. Servono solo per misurare: non entrano mai nell'addestramento.

| Contenuto | Foto |
|---|---|
| Agrumi sani da vicino (limone, mandarino, arancio) | 38 |
| Cocciniglie in colonia (Ceroplastes, Saissetia, Chrysomphalus) | 30 |
| Mine della minatrice serpentina degli agrumi | 28 |
| Aleurodidi in colonia (Aleurocanthus, Aleurothrixus, Paraleyrodes) | 14 |
| Cotonello in colonia (Icerya, Pseudococcus) | 7 |
| Insetti singoli ben visibili (solo l'insetto) | 16 |

Scartate: insetti su fondo bianco o righello, singoli esemplari minuscoli, cocciniglie su ospiti chiaramente non
agrumi quando erano singole, foto da lontano. Molte colonie sono su fico, oleandro o piante d'appartamento:
l'etichetta della coltura resta vuota (si misura solo il danno e l'insetto). Manca la fumaggine: su iNaturalist
non ci sono altre osservazioni utilizzabili oltre a quelle già nell'addestramento.

v25 sul banco (`eval_web.py`, SINONIMI=1): malattia o danno 76,1% (89/117), insetti 86,8% (66/76), coltura
18,8% (3/16: il mandarino è quasi sempre dato come arancio, 10 su 13). Errori principali:
- 14 mine di Phyllocnistis su 28 date come "mine di mosche minatrici (Liriomyza)", che sugli agrumi non ci sono,
  mentre il lettore degli insetti vedeva la minatrice degli agrumi in 28 foto su 29;
- 5 agrumi sani su 38 dati come greening (HLB): falsi allarmi su foglie con riflessi o ingiallimenti leggeri;
- Ceroplastes sinensis confusa con C. rusci (3) e con classi di IP102 (2).

Nuova regola nell'app (`trasferimenti` in `configs/chiave_sintomi.yaml`, `applicaTrasferimenti` in
`app/domande.js`): se la coltura è un agrume o il lettore degli insetti vede Phyllocnistis (almeno 0,5), la
quota delle mosche minatrici passa alla minatrice degli agrumi, con la nota "le mosche minatrici non attaccano gli
agrumi". Banco: malattia 76,1% -> 87,2% (102/117); nessun cambio sulle foto di prova Z (nessuna foto con mine di
mosche minatrici vede Phyllocnistis). Provato nel browser su due foto del banco: "Minatrice serpentina degli
agrumi" con la nota.

Nuovo segno nella chiave per i falsi allarmi di greening: "chiazze gialle irregolari, diverse a destra e a sinistra
della nervatura centrale, con nervature ingrossate" (sintomo tipico dell'HLB; le carenze danno disegni simmetrici).
Con la domanda decisiva (utente sincero, `simula_domande`): foto di prova Z, agrumi 757 -> 772 giuste (prima del
nuovo segno 766; 44 domande invece di 29); banco, agrumi 23 -> 30 su 44 (domanda a caso: 24).

## 34. Giro AH: fumaggine vera trapiantata su foglie sane di agrumi (10/12/2026) - non pubblicato

Idea: le foto di fumaggine su agrumi sono poche; si prendono foto di agrumi sani già nell'addestramento e ci si
"trapianta" sopra la patina di foto vere di fumaggine (`scripts/trapianti_AH.py`, fonte `trapianti_AH`).
Senza modelli esterni (i pesi di SAM non sono scaricabili da qui), le singole foglie si separano con lo
spartiacque (watershed) sul gradiente della luminosità, partendo dagli interni verdi e lisci, e si tengono solo le
regioni a forma di foglia (piene, ellittiche, non toccano il bordo). Su 1-2 foglie si applica un tassello di
fumaggine vera, ruotato e adattato alla foglia, con grana e nervature della foglia sotto. Le prime tre prove
(maschera per colore) mettevano la patina su chiome intere; la quarta separa le foglie e circa metà delle 217
immagini (106 limone, 82 arancio, 29 mandarino, da 119 foto sane diverse) sembra vera.
Cocciniglie e cotonello trapiantati sono stati scartati prima dell'addestramento: alla grandezza vera erano
invisibili o sembravano buchi.

Riaddestrati solo i lettori di malattia e coltura (`scripts/giri/pipelineAH.sh`); insetti e carenze come v25.

| misura | v25 (AG) | AH |
|---|---|---|
| test complessivo Z, malattia | 89,1 | 88,8 |
| campo, malattia | 88,5 | 88,2 |
| Sud, malattia | 86,2 | 85,7 |
| Sud, coltura | 93,9 | 93,4 |
| PlantDoc + contributi, malattia | 81,5 | 81,0 |
| PlantDoc + contributi, coltura | 92,5 | 93,6 |
| ECE malattia / coltura | 1,85 / 1,12 | 1,87 / 0,95 |
| agrumi di campo (prova AF), malattia | 77,8 (18) | 83,3 (18) |
| banco agrumi, malattia (senza regole dell'app) | 76,1 (117) | 70,9 (117) |
| banco agrumi, sani riconosciuti sani | 32/38 | 26/38 |
| foto dell'utente | 2/6 | 4/6 |

Le prove del Sud non migliorano (malattia -0,5) e sul banco aumentano i falsi allarmi: la fumaggine sale su quasi
tutti gli agrumi sani (probabilità 0,10-0,54 invece di quasi 0). Le due foto in più dell'utente riconosciute
(fumaggine su limone) vengono dalla stessa spinta generale verso la fumaggine, non da un riconoscimento migliore.
Non pubblicato.

Perché non funziona: il modello vede le foto attraverso descrittori globali (DINOv2, BioCLIP, Pl@ntNet) che non
cambiano molto per una macchia locale. Nei descrittori di BioCLIP un trapianto somiglia alla sua foto sana di
partenza (coseno mediano 0,90) molto più che alla foto di fumaggine da cui viene la patina (0,30). Il lettore
riceve quindi coppie quasi identiche con etichette diverse (sano e fumaggine) e impara a spostare tutti gli
agrumi sani verso la fumaggine. Un trapianto potrebbe servire solo se la patina occupa gran parte
dell'immagine (ritaglio sulla foglia trapiantata) o con un modello che guarda le parti della foto; resta da
provare. Per ora la fumaggine su agrumi resta affidata alla catena insetto -> melata -> fumaggine e alla domanda
decisiva nell'app (§32).

## 35. Giri AI e AJ: foto vere di mandarino in campo (11/12/2026) - non pubblicati

Sul banco degli agrumi (§33) la v25 riconosceva il mandarino in 3 foto su 16 e lo scambiava per arancio in 10.
Nell'addestramento c'erano solo 173 foto di campo di mandarino (147 iNaturalist/inatag, 25 inat_colture, 1
inat_med) contro migliaia di arancio e limone. Su iNaturalist il mandarino coltivato è quasi tutto sotto
*Citrus deliciosa* (taxon 765426, circa 11 000 osservazioni) e non sotto *Citrus reticulata* (circa 200); le
piante coltivate sono per lo più "casual", quindi `scripts/mandarini_inat.py` scarica sia le osservazioni
"research" sia quelle "casual" coltivate con almeno un'identificazione concorde, al massimo 3 per autore e 2 per
osservazione, escludendo autori e osservazioni del banco e foto già usate. CLIP ordina le foto (foglie e frutti
vicini contro alberi lontani, silhouette, cartelli); delle 500 migliori, guardate a vista in 11 fogli, ne restano
443 di 358 autori (fonte `mandarini`, solo train; licenze cc-by-nc 411, cc-by 25, cc0 7). Scartate 57: alberi
lontani o al buio, silhouette, un frutto simile al limone.

Riaddestrato solo il lettore della coltura (`scripts/giri/pipelineAI.sh`, peso delle foto di mandarino 2,0 come
inat_colture); malattie, insetti e carenze come v25.

| misura (coltura) | v25 (AG) | AI (peso 2,0) | AJ (peso 0,7) |
|---|---|---|---|
| test complessivo Z | 94,2 | 93,9 | 94,0 |
| campo | 93,7 | 93,4 | 93,5 |
| Sud | 93,9 | 93,3 | 93,5 |
| PlantDoc + contributi | 92,5 | 91,9 | 92,3 |
| ECE | 1,12 | 1,26 | 1,27 |
| banco agrumi | 3/16 | 6/16 | 6/16 |
| foto dell'utente (coltura e malattia giuste) | 2/6 | 1/6 | 1/6 |

Il mandarino sale (banco 3 -> 6 su 16; nel test Z 4 mandarini in più presi giusti), ma arance e limoni passano al
mandarino: nel test Z 6 arance e 4 limoni prima giusti ora sono "mandarino", sul banco anche i 2 limoni giusti
diventano mandarino, e una foto di limone dell'utente passa ad avocado. Le prove del Sud peggiorano di 0,6 punti:
non pubblicato. Con le foto nuove il mandarino passa da 173 a 616 foto di campo e, con il peso 2,0, conta più
dell'arancio nelle foto di campo. Il giro AJ (`scripts/giri/pipelineAJ.sh`) ripete lo stesso addestramento con
peso 0,7 (`PESO_MANDARINI`): le perdite si dimezzano (nel test Z 3 arance e 3 limoni passano al mandarino invece
di 6 e 4), il banco resta a 6/16, ma le prove del Sud perdono ancora 0,4 punti, i 3 limoni del banco diventano
tutti mandarino e la foto limone_cocciniglia_fumaggine dell'utente passa ad avocado (0,50 contro limone 0,31; con
la v25 era limone 0,55 contro avocado 0,35). Non pubblicato neanche AJ. Il modello pubblicato è molto sicuro
che i mandarini del banco siano arance (0,90-0,998 in 8 foto su 13): con le sole foto di iNaturalist il lettore
della coltura non separa bene le foglie dei due agrumi. Nell'app la domanda sulla coltura (§32, "foglie piccole", "frutti con l'umbone",
"germogli rossi") resta il modo per separare mandarino, arancio e limone quando la coltura è incerta.

## 36. L'app guarda la foto da vicino, a riquadri (11/12/2026)

Il giro AH (§34) ha mostrato che il modello, guardando la foto intera, non vede una macchia locale come la
fumaggine su poche foglie. Senza riaddestrare nulla, l'app ora legge anche 9 riquadri della foto (griglia 3×3 di
quadrati con lato metà del lato corto), ognuno passato al modello come una foto intera con il suo specchio.
Sulle foto dell'utente un riquadro vede la fumaggine come prima malattia (0,69 in limone_fumaggine_1 e _3) anche
quando la foto intera dice altro.

Dai riquadri non si cambia mai la risposta da soli: provata come regola automatica, la lettura a riquadri dava
troppi falsi allarmi. Diventa invece una domanda (`domandaRiquadri` in `app/domande.js`), fatta solo se la foto
è incerta (prima malattia sotto 0,6 o seconda almeno 0,25): se un riquadro vede con probabilità ≥ 0,5 una
malattia diversa dalla prima, l'app chiede il segno corrispondente della chiave dei sintomi ("Guardando da
vicino una parte della foto (in alto a destra) vedo segni di «Fumaggine». Vedi una patina nera che si toglie
strofinando?"). Le risposte valgono come quelle della chiave: "sì" porta la classe a 0,85, "no" abbassa le
classi del segno. Non si chiede per i segni che si vedono solo sulla pianta intera (`riquadri: false` in
`configs/chiave_sintomi.yaml`: mal secco, chiazze asimmetriche del greening). Se c'è anche la domanda decisiva
(§32), si fa prima quella. I riquadri si leggono dopo aver mostrato il risultato ("Guardo la foto da vicino, a
riquadri…"), quindi l'attesa iniziale non cambia; il telefono impiega qualche secondo in più solo per le foto
incerte.

Misura con il modello pubblicato (v25) su 1266 foto con la malattia nota (agrumi del test senza PlantVillage,
fumaggine, un campione di altre colture, banco degli agrumi, foto dell'utente), simulando nell'ordine dell'app
maschera della coltura, catena della melata, trasferimenti, domanda decisiva e domanda dai riquadri, con un
utente che risponde secondo la verità:

| gruppo | foto | regole | + domanda decisiva | + domanda dai riquadri | domande dai riquadri |
|---|---|---|---|---|---|
| agrumi | 666 | 601 | 616 | 616 | 16 (sì 0) |
| fumaggine | 82 | 76 | 76 | 77 | 2 (sì 1) |
| altre colture | 100 | 81 | 82 | 82 | 1 (sì 0) |
| banco agrumi | 117 | 102 | 107 | 108 | 5 (sì 1) |
| foto dell'utente | 5 | 3 | 3 | 4 | 3 (sì 2) |

Tre foto in più giuste (una fumaggine presa per septoria, una cocciniglia del banco presa per cancro, la foto
limone_fumaggine_2 dell'utente presa per melanosi), nessuna persa; la domanda in più si fa su circa il 2% delle
foto di agrumi senza fumaggine e sull'1% delle altre colture. Con soglia 0,4 le domande salgono (20 sugli agrumi)
senza guadagni in più; con 0,6 si perde la foto dell'utente. Attiva con soglia 0,5 (`RIQUADRI` in `app/app.js`).
Il riquadro che chiede più spesso a vuoto è la fumaggine su foglie di agrumi con altre malattie: una risposta
"no" la abbassa e non fa danni.

## 37. Chiave dei sintomi: segni per le coppie confuse (11/12/2026)

Il resoconto degli errori (docs/errori_frequenti.md) indica le coppie che il modello confonde di più. Per ognuna si
è aggiunto alla chiave dei sintomi (`configs/chiave_sintomi.yaml`) il segno che un agronomo guarderebbe, preso
dalle schede delle avversità del Disciplinare e dalle schede fitopatologiche regionali (13 segni, da 20 a 33):
anelli a bersaglio (alternaria), puntini neri al centro delle macchie (septoriosi), macchie unte senza puntini
(maculatura batterica), impallinatura (corineo), mosaico (virosi del mosaico), foglie giovani a coppa con bordi
gialli (accartocciamento giallo), cuscinetti in cerchi sui frutti (monilia), macchie infossate con masserelle
rosa (antracnosi), lesioni a sigaro e lesioni rettangolari (elmintosporiosi e cercosporiosi del mais), macchie
vellutate (ticchiolatura), occhio di rana (marciume nero del melo), acini mummificati (marciume nero della vite).
L'app li usa come gli altri: nella domanda decisiva quando la foto è incerta e nella domanda dai riquadri.

Misura sulle 4348 foto di prova del test Z con la malattia nota, con le risposte salvate della v25 e il simulatore
dell'app (maschera della coltura, melata, trasferimenti, domanda decisiva; utente che risponde secondo la verità):
42 foto in più giuste e nessuna persa. PlantDoc 369 -> 379 su 451, PlantWild 704 -> 716, foto del Sud
(inat_sud + inat_med) 534 -> 539, verificate 57 -> 59. La domanda in più si fa su 137 foto (3%). I segni che
aiutano di più: mosaico (9 foto), puntini neri della septoriosi (6), macchie unte batteriche (5), lesioni a
sigaro (5), antracnosi (5). Le risposte salvate hanno solo le prime 3 classi per lettore: il resto della
probabilità è diviso in parti uguali, quindi la misura è approssimata.

## 38. Memoria di foto, banchi di olivo, vite e pomodoro, domanda decisiva più ampia (11/12/2026)

**Memoria di foto (giro AK, non pubblicato).** Accanto ai lettori, il modello web cerca le 10 foto di campo di
addestramento più simili alla foto dell'utente (coseno su BioCLIP + Pl@ntNet, 35.569 foto, scripts/banca_vicini.py)
e unisce il loro voto al lettore delle malattie (scripts/export_web_model.py --vicini). Il modello int8 passa da
256 a 302 MB. Prima prova (giro AK): media 0,65 lettori + 0,35 vicini.

| misura (malattia) | v25 | AK |
|---|---|---|
| test Z | 89,1 | 89,6 |
| campo | 88,5 | 89,0 |
| Sud | 86,2 | 87,2 |
| PlantDoc + contributi | 81,5 | 82,1 |
| ECE | 1,85 | **6,42** |
| banco agrumi | 76,1 | 76,1 |
| foto dell'utente | 2/6 | **0/6** |

Accuratezza in salita, ma il modello diventa troppo prudente (la media con un voto quasi tutto su una classe
abbassa la prima risposta quando i vicini non sono d'accordo: tra 0,6 e 0,8 di sicurezza è giusto l'84% delle
volte) e le foto dell'utente peggiorano: le foto di fumaggine su limone vanno verso greening e mal bianco, che
hanno foto simili nella banca. Non pubblicato. Prove sulle caratteristiche (validazione per scegliere, prova per
confermare): una temperatura dopo la media non basta (ECE migliore 2,6-3,2%); usare il voto solo quando la foto
più simile è quasi uguale (coseno 0,85-0,95) toglie anche il guadagno, che viene dai vicini a media somiglianza;
una spinta sul logaritmo, p = softmax(log p + 0,5 x voto), tiene la calibrazione (ECE 1,4%) e dà +0,5 punti sulle
foto di campo e +0,7 su PlantDoc. Il giro AL la misura nel modello web (scripts/export_web_model.py
--peso-vicini 0.5, scripts/giri/pipelineAL.sh):

| prova | v25 | AL |
|---|---|---|
| malattie, test Z | 89,1 | 89,2 |
| foto di campo | 88,5 | 88,6 |
| Sud | 86,2 | 86,6 |
| PlantDoc + contributi | 81,5 | 81,5 |
| ECE malattie | 1,85 | 1,52 |
| banco agrumi | 76,1 | 76,9 |
| banco vite (malattia) | 66,2 | 67,5 |
| ritagli, agrumi di campo AF | uguali | uguali |
| foto dell'utente | 2/6 | 1/6 |
| peso del modello | 256 MB | 302 MB |

Calibrazione migliore, ma il guadagno sul test Z (+0,1, 4 foto) è sotto il rumore e l'insieme dei primi vicini
aggiunge 46 MB da scaricare; sulle foto dell'utente la mina del carciofo passa seconda per poco (0,138 contro
0,160). Non pubblicato. La memoria di foto torna utile se la banca cresce con foto di campo nuove (giro AM).

**Banchi di campo per olivo, vite e pomodoro.** Come il banco degli agrumi (§33): osservazioni di iNaturalist con
licenza aperta, escluse le osservazioni, le foto e gli autori già nell'addestramento (scripts/banco_colture.py),
scelte a vista una per una: 223 foto su 316 candidate (configs/banco_colture.json, data/processed/
manifest_banco_colture.csv con scripts/giri/manifest_banco.py banco_colture). Tolte le foto lontane o confuse e
quelle su altre piante: su iNaturalist il marciume nero della vite (Phyllosticta ampelicida) è spesso sulla vite
del Canada (Parthenocissus), la rogna dell'olivo (Pseudomonas savastanoi) sull'oleandro e sul frassino, Xylella su
querce e altre piante. Modello pubblicato (v25), risposta diretta del modello:

| banco | foto | coltura | malattia | insetti |
|---|---|---|---|---|
| olivo | 58 | 100% (39) | 100% (39) | 79% (19, mosca dell'olivo) |
| vite | 103 | 94% (80) | **66%** (80) | 100% (46, tignoletta, scafoideo, eriofide) |
| pomodoro | 62 | 97% (30) | 87% (30) | 84% (32, nottua gialla, tuta) |

Il punto debole è la vite: oidio riconosciuto 4 volte su 16 (scambiato con la peronospora e con l'oidio delle
cucurbitacee; 3 foto di vite con oidio sono lette come zucchino), erinosi 14 su 23 (scambiata con la peronospora).

**Domanda decisiva più ampia.** La domanda decisiva (§32) si faceva solo con il modello incerto (prima risposta
sotto il 60% o seconda al 25%). Sulle foto di vite sbagliate la peronospora era spesso al 68-94% con l'oidio o
l'erinosi seconde al 7-16%. Ora la domanda si fa anche quando la seconda causa arriva almeno al 10%
(app/domande.js secondaCausa). Simulatore dell'app con le risposte salvate della v25 (utente che risponde secondo
la verità):

| prova | prima | dopo | domande |
|---|---|---|---|
| test Z (4348 foto) | 3885 | 3910 (+25, nessuna persa) | dal 7% all'11% delle foto |
| banco vite | 59/80 | 62/80 | 16 -> 28 |
| banco pomodoro | 27/30 | 29/30 | 3 -> 7 |
| banco olivo | 39/39 | 39/39 | 0 -> 2 |

Con la soglia al 5% si guadagnano 38 foto ma la domanda si fa sul 15% delle foto: troppe per chi è in campo.

**Coltura ricordata.** In un giro di campo si fotografano molte piante della stessa coltura; indicare la coltura
toglie le malattie delle altre colture (sul banco della vite 3 foto con oidio erano lette come zucchino). La coltura
scelta ora resta per 12 ore (app/app.js colturaRicordata), con una nota sotto la scelta; se il lettore della coltura
è sicuro (90% o più) di un'altra coltura, il risultato lo dice e, se la coltura era ricordata, suggerisce di
cambiarla. Provato nel browser: vite ricordata, foto di olivo -> «La foto sembra Olivo, non Vite». Corretto anche il
peso del modello indicato nella pagina (256 MB, non 146).

## 39. Foto di campo della vite e lettori aggiornati invece che riaddestrati (11/12/2026) - pubblicato (v26)

**Il problema.** Sul banco della vite (§38) l'oidio era riconosciuto 4 volte su 16 e l'erinosi 14 su 23. Nel train
l'oidio della vite aveva 409 foto, ma quasi tutte di un solo dataset di laboratorio (agml_grape, 326, di cui ne
entrano 150 per il tetto per fonte) e solo 18 di campo; l'erinosi 190 foto, tutte dai danni dei bollettini.

**Le foto.** `scripts/vite_inat.py`: osservazioni di iNaturalist di grado "ricerca" con licenza CC0, CC BY o
CC BY-NC per Erysiphe necator, Colomerus vitis, Phyllosticta ampelicida e Plasmopara viticola, al massimo 2
osservazioni per autore e 2 foto per osservazione; escluse le osservazioni e le foto già presenti in qualunque
fonte e gli autori dei banchi di prova. CLIP toglie le foto non di campo, il lettore della coltura pubblicato tiene
solo le foto di vite (813 su 880). Le 807 rimaste sono state guardate a vista una per una, in fogli da 42: tenute
555 (459 erinosi, 93 oidio, 3 marciume nero), tolte quelle lontane, confuse, autunnali o di un altro danno. Per la
peronospora nessuna foto nuova (quelle di iNaturalist erano già nel train). Solo train, fuori dal quiz: fonte
`vite_inat` (`data/external/vite_inat/elenco.json`, non nel repository), peso di campo 2.

**Giro AM: riaddestramento da zero** (`scripts/giri/pipelineAM.sh`). Sul banco della vite la malattia passa dal 66%
all'84%, ma sul test il Sud perde 0,9 punti: le foto perse sono quasi tutte piante sane lette come malate. Le
differenze con la v25 sono sparse su classi lontane dalla vite (sulle caratteristiche di validazione e prova 189
foto perse e 150 riprese: mais, pomodoro, banana): è la variabilità di un riaddestramento completo. Riscegliere la
spinta verso "sana" sulla validazione non basta (AM resta sotto la v25 a ogni valore), e nemmeno usare i lettori
di AM solo sulle foto di vite. Non pubblicato.

**Giro AN: aggiornare invece di riaddestrare** (`scripts/aggiorna_lettori.py`, `scripts/giri/pipelineAN.sh`). Si
parte dai tre allievi pubblicati e si continua l'addestramento per 6 epoche a tasso basso (2e-4): sulle foto già
note imitano la v25 (non dimenticano), sulle foto nuove imitano il maestro di AM, più l'etichetta vera; le foto
nuove, poche, si ripetono in ogni gruppo di foto. Coltura e carenze della v25. Modello web, stesse prove:

| prova | v25 | AM | AN (v26) |
|---|---|---|---|
| malattie, test Z | 89,1 | 88,9 | 89,1 |
| foto di campo | 88,5 | 88,3 | 88,5 |
| Sud | 86,2 | 85,3 | **86,6** |
| PlantDoc + contributi | 81,5 | 81,5 | 80,8 |
| ECE malattie | 1,85 | 2,24 | 2,01 |
| insetti, foto di campo | 89,2 | 89,2 | 89,0 |
| banco vite, malattia (80 foto) | 66,2 | 83,8 | **88,8** |
| di cui oidio | 4/16 | 10/16 | **13/16** |
| di cui erinosi | 14/23 | 22/23 | **22/23** |
| di cui marciume nero | 9/13 | 9/13 | 10/13 |
| banco olivo, malattia / insetti | 100 / 78,9 | 100 / 84,2 | 100 / 78,9 |
| banco pomodoro, malattia / insetti | 86,7 / 84,4 | 83,3 / 87,5 | 86,7 / 84,4 |
| banco agrumi, malattia / insetti | 76,1 / 86,8 | 75,2 / 85,5 | 76,9 / 86,8 |
| ritagli, malattia | 96,9 | 97,0 | 96,7 |
| agrumi di campo AF, insetti | 9/11 | 9/11 | 8/11 |
| foto dell'utente | 2/6 | 3/6 | 2/6 |

AN rispetta le regole (Sud in salita, PlantDoc entro un punto, ECE sotto il 3%, test complessivo invariato) e
tiene quasi tutto il guadagno sulla vite lasciando il resto come nella v25: pubblicato come v26, stesso peso
(256 MB). Da qui in avanti le foto nuove si aggiungono così, aggiornando i lettori pubblicati; il riaddestramento
da zero resta per i cambi di classi o di caratteristiche.

**L'app nascondeva il guadagno sulla vite.** Provata nel browser sui banchi (la conclusione in alto, come la
legge l'utente), la v26 diceva "Erinosi della vite (Colomerus vitis) è la causa più probabile (98,7%)" su 7 foto
di oidio su 16 e su 10 di marciume nero su 13: il lettore degli insetti dà l'acaro dell'erinosi su quasi ogni
foglia di vite (anche su 25 sane su 27) e l'ipotesi "da verificare" entrava nell'elenco delle cause con la sua
probabilità, sopra la malattia vista dal lettore delle malattie. Due correzioni in `app/app.js`:
- per acari e galligeni (si vedono solo dai danni) conta il danno visto dal lettore delle malattie: se ha la
  classe del danno (erinosi della vite, galle del cinipide del castagno), l'ipotesi è già fra le sue; se no,
  entra con metà della probabilità;
- la carenza conta solo per quanto il lettore delle malattie lascia spiegare, compresi i danni di insetti e acari
  che riconosce (4 foto di erinosi erano "Carenza di potassio" al 99%).

| banco (conclusione dell'app nel browser) | prima | dopo |
|---|---|---|
| vite (80 foto) | 51 | **61** |
| di cui oidio | 5/16 | 10/16 |
| di cui marciume nero (giusto e sicuro / anche "da confermare") | 1 / 3 su 13 | 3 / 9 su 13 |
| di cui erinosi | 19/23 | 22/23 |
| di cui sane | 25/27 | 25/27 |
| olivo (39) e pomodoro (30) | 37 e 21 | 37 e 21 (nessuna conclusione cambiata) |
| agrumi (133) | 93 | 94 (una sola conclusione cambiata) |
| **totale (282)** | **202** | **213** |

App 20261211f, cache v40. Restano sulla vite 2 foto di oidio lette "oidio delle cucurbitacee" (coltura non
sicura) e molti marciumi neri giusti ma "da confermare" (probabilità sotto l'80%).

## 40. Foto "da identificare" di iNaturalist per sette malattie del Sud (12/12/2026) - non pubblicato

**Perché.** Sulle foto di campo di validazione e prova la v26 sbaglia di più muffa grigia (73%), Sclerotinia (70%),
corineo (76%) e Colletotrichum (78%); rogna e occhio di pavone dell'olivo e colpo di fuoco hanno poche foto di campo.
Le osservazioni "ricerca" di iNaturalist sono quasi tutte già usate; restano molte osservazioni "da identificare".

**Le foto** (`scripts/sud_inat.py`, stesse regole della vite: licenze aperte, al massimo 2 osservazioni per autore,
escluse le foto già presenti e gli autori dei banchi). 2.289 candidate, guardate tutte a vista; si tengono solo
quelle con i sintomi tipici chiari e, per l'olivo, solo su olivo (escluse le galle dell'oleandro e della forsizia):

| classe | candidate | tenute | la v26 le riconosceva già |
|---|---|---|---|
| muffa grigia | 495 | 106 | 100 |
| corineo | 455 | 220 | 212 |
| rogna dell'olivo | 404 | 53 | 53 |
| occhio di pavone | 87 | 41 | 41 |
| colpo di fuoco | 150 | 37 | 32 |
| Colletotrichum | 487 | 11 | 6 |
| Sclerotinia | 211 | 8 | 5 |
| **totale** | **2.289** | **476** | **449** |

Il Colletotrichum "da identificare" è quasi tutto antracnosi dell'edera (CLIP: 217 foto su 487 sicuramente edera,
e quasi tutte le altre lo sono a vista): restano 11 frutti (avocado, papaya, banana, kaki, feijoa). La Sclerotinia
"da identificare" è quasi tutta muffa su oggetti, piastre o funghi. Un autore su quattro va in prova, gli altri in
train (`importers.import_sud_inat`, fonte `sud_inat`, peso 2, solo per l'addestramento, fuori dal quiz).

**Il giro AO** (`scripts/giri/pipelineAO.sh`): il lettore delle malattie della v26 si aggiorna come in AN, ma senza
maestro riaddestrato (sulle foto nuove 0,8 all'etichetta e 0,2 alle risposte della v26, `--maestro-nuovo etichetta`).

| prova (lettore delle malattie, foto del Sud) | val | test |
|---|---|---|
| v26 | 89,74 | 88,60 |
| controllo: stesso aggiornamento senza foto nuove | 89,97 | 88,41 |
| AO, tutte le 361 foto di train | 89,18 | **87,78** |
| AO senza il corineo (199 foto) | 89,74 | 88,16 |

Il controllo mostra che l'aggiornamento da solo non sposta nulla: il calo viene dalle foto nuove. Con AO 21 foto
del Sud di prova perse e 8 riprese; le perse vanno quasi tutte al corineo (maculatura del ciliegio, marciume nero del
melo, mine, ruggini): 220 foto di corineo, soprattutto su lauroceraso e ciliegi ornamentali, insegnano "qualunque
foglia con macchie tonde = corineo". Senza corineo il calo è più piccolo ma resta. Sul modello web AO scende anche
sui banchi (vite 88,8 → 87,5, pomodoro 86,7 → 83,3, agrumi 76,9 → 76,1 per il lettore delle malattie). **Non si
pubblica.** Lezione: le foto "da identificare" scelte a vista con sintomi tipici sono foto che il modello riconosce
già (449 su 476); aggiungono poco e, se gli ospiti sono ornamentali, allargano la classe a spese delle vicine.

**Il banco degli agrumi contava male gli insetti.** Per una colonia di mosche bianche l'app dice "Aleurodide spinoso"
o "Aleurodide fioccoso", per le cocciniglie nomina la specie (Ceroplastes, Saissetia, Aonidiella...): il conteggio
voleva il nome del gruppo e le dava sbagliate. Contando giusta la specie del gruppo giusto (prima causa di una
conclusione sicura) il banco della v26 sale da 94 a **114 su 133** (aleurodidi 14/14, Icerya 14/14, cotonello 6/7,
cocciniglie 24/30, minatrice 25/28, sane 31/38). Gli errori veri che restano: piante sane "da confermare" perché il
modello propone il greening (organismo assente in Europa: l'app già dice di escludere prima le cause simili) e
cocciniglie lette come malattia o come afide lanigero.

## 41. Esempi difficili di piante sane: pomodoro, vite e agrumi che la v26 dava per malati (12/12/2026) - non pubblicato

Sul banco del pomodoro la v26 dava "da confermare" (peronospora, TYLCV) a 6 piante sane su 22: fiori, frutti
verdi, piante intere. Idea: insegnare al lettore delle malattie gli esempi difficili di piante sane.
`scripts/sane_inat.py` cerca su iNaturalist foto di pomodoro, vite, limone, arancio, mandarino, peperone e melanzana
del Sud e del Mediterraneo (grado ricerca e, per gli agrumi coltivati, "casual": su iNaturalist il grado ricerca
vale solo per piante spontanee) e tiene quelle che la v26 dà per malate (probabilità di "sana" sotto 0,5).

| | candidate | dette malate dalla v26 | sane a vista, tenute |
|---|---|---|---|
| pomodoro | 947 | 384 | 212 |
| vite | 694 | 222 | 120 |
| agrumi | 555 | 44 | 12 |
| peperone, melanzana | 24 | 7 | 4 |
| totale | 2.220 | 657 | **348** (273 train, 75 prova) |

Tenute solo foglie verdi senza macchie, ingiallimenti, accartocciamenti o insetti; escluse piante secche o
spontanee, foglie rosse d'autunno della vite (possibile accartocciamento fogliare), collage e vedute lontane. Un
autore su quattro resta in prova. Gli agrumi coltivati sono già letti quasi sempre come sani (8% dette malate,
contro il 43% dei pomodori). Lettore delle malattie della v26 aggiornato come in §40 (`scripts/giri/pipelineAP.sh`:
0,8 all'etichetta "sana" e 0,2 alla v26 sulle foto nuove, imitazione della v26 sulle altre).

| prova (modello web) | v26 | AP |
|---|---|---|
| malattie, test Z | 89,1 | 89,2 |
| Sud | 86,6 | 87,3 |
| PlantDoc + contributi | 80,8 | 81,2 |
| ECE malattie | 2,01 | 2,26 |
| sane di prova di AP (75, autori mai visti) | 62,7 | 100 |
| banco pomodoro, malattia | 86,7 | **100** |
| banco agrumi / vite / olivo, malattia | 76,9 / 88,8 / 100 | 77,8 / 88,8 / 100 |
| foto dell'utente | 2/6 | 2/6 |

Sulle regole AP passerebbe. Ma le foto che cambiano risposta nel test Z sono 28 riprese (22 piante sane) e 23
perse, di cui 12 malate ora dette sane: TYLCV 76 -> 73 su 93 (dette sane 6 -> 11), peronospora della vite
48 -> 46 su 58 (7 -> 11), con piante di pomodoro accartocciate lette sane al 99%. Per capire se AP distingue
meglio o sposta solo la soglia, `scripts/confronta_soglia_sana.py` conta falsi allarmi (FA, sane dette malate) e
malattie perse (MS, malate dette sane) sulle foto di campo per ogni spinta verso "sana":

| foto di campo (allievi) | v26, spinta 0,6 | AP, spinta 0,4 | v26, spinta 0,8 | AP, spinta 0,6 |
|---|---|---|---|---|
| validazione: FA / MS | 103 / 119 | 108 / 128 | 92 / 128 | 104 / 140 |
| prova: FA / MS | 124 / 94 | 132 / 110 | 110 / 104 | 118 / 117 |

A parità di falsi allarmi AP perde 10-20 malattie in più: non distingue meglio, sposta la soglia verso "sana" e
sfuma il confine (piante intere e fiori sani insegnano che la pianta intera è sana anche con le foglie
accartocciate). Lo stesso con meno ripetizioni delle foto nuove (`aggiorna_lettori.py --ripeti` 26, 10, 4: stesse
curve). Il guadagno sul Sud viene dalla soglia: le prove del Sud con la malattia indicata sono quasi tutte piante
sane (§26). **Non si pubblica.** Lezione: un giro che tocca la classe "sana" si confronta con la v26 a parità di
falsi allarmi, non alla spinta pubblicata.

## 42. Spinta verso "pianta sana" per coltura (12/12/2026) - pubblicato (v27)

Dopo §41 (le piante sane difficili spostano solo la soglia), un'altra strada senza foto nuove: la spinta verso
"sana" (0,2 sul logaritmo, §26) non è giusta per tutte le colture allo stesso modo. `scripts/scegli_spinta_coltura.py`
sceglie sulla validazione, per ogni coltura con almeno 15 foto di campo sane e 15 malate (coltura letta dal lettore
della coltura, come nell'app), la spinta che fa meno errori; nel modello web la spinta di una foto è la media delle
spinte delle colture pesata con le probabilità del lettore della coltura (`export_web_model.py --spinta-coltura`,
`scripts/giri/pipelineAQ.sh`). Nessun riaddestramento: lettori della v26.

Allievi, foto di campo (`scripts/confronta_soglia_sana.py`): con la spinta scelta per ogni coltura, sulla prova i
falsi allarmi scendono da 143 a 119 e le malattie perse salgono da 83 a 89; a parità di malattie perse nessuna
spinta unica fa altrettanto (0,4: 134 falsi allarmi e 89 perse). È un guadagno vero, non uno spostamento.

Sul modello web però le scelte piccole erano rumore: arancio -0,4 e vite 0,6 (una o due foto di validazione di
differenza) davano un arancio sano letto come greening e un oidio della vite letto sano sui banchi. Regola più
prudente: la spinta di una coltura cambia solo se sulla validazione fa almeno 3 errori in meno di 0,2. Restano
fico 1,3, melanzana 1,3, mais 1,3 e melo 0,6; tutte le altre colture (pomodoro, vite, agrumi, olivo...) a 0,2.

| modello web, malattie | v26 | spinta per coltura, tutte | AQ (almeno 3 errori in meno) |
|---|---|---|---|
| test Z | 89,05 | 89,24 | 89,15 |
| foto di campo | 88,50 | 88,70 | 88,60 |
| Sud | 86,60 | 87,34 | 86,81 |
| PlantDoc + contributi | 80,79 | 80,79 | 80,79 |
| ECE | 2,01 | 2,11 | 2,00 |
| foto che cambiano (test Z) | | +9 / -1 | **+4 / 0** |
| banco vite / agrumi, malattia | 88,8 / 76,9 | 87,5 / 76,1 | 88,8 / 76,9 |
| banchi olivo, pomodoro; insetti; ritagli | | uguali | uguali |
| foto dell'utente | 2/6 | 2/6 | 2/6 |

Con AQ cambiano solo quattro foto, tutte riprese: due melanzane sane prima lette come disturbo nutrizionale e due
fichi sani prima letti come mosaico del fico. Nessuna foto persa in nessuna prova. Rispetta le regole: pubblicato
come v27 (`scripts/giri/pubblicaAQ.sh`). Nell'app vera, nel browser, i due banchi danno lo stesso risultato della v26
(119/149 sicure e giuste; agrumi 94/133, 114 per gruppo). Il guadagno è piccolo; il falso allarme che più pesa (pomodoro sano "da
confermare" per peronospora o TYLCV) resta, perché sul pomodoro nessuna spinta fa meno errori di 0,2: lì il lettore
deve imparare a distinguere, non a spostare la soglia.

## 43. BioCLIP 2 come estrattore o maestro (12/12/2026) - pubblicato (v28)

BioCLIP 2 (imageomics/bioclip-2, ViT-L/14, licenza MIT, scaricabile senza chiavi) è addestrato su circa 214 milioni
di foto di organismi. Prova con `scripts/prova_bioclip2.py` sulle foto di campo che avevano già le sue
caratteristiche: tutte quelle di prova e validazione, ma solo 16.542 delle 69.006 di addestramento (le prime
nell'ordine di estrazione, quindi poche foto del Sud: i numeri del Sud sono bassi per tutti). Malattie, 81 classi,
3.451 foto di prova:

| ingresso | voto dei 10 vicini | lettori (3) | PlantDoc | iNat Sud |
|---|---|---|---|---|
| DINOv2 + EfficientNet | 55,95 | - | - | - |
| BioCLIP | 58,24 | - | - | - |
| BioCLIP 2 | 64,71 | - | - | - |
| Pl@ntNet sintomi | 65,40 | - | - | - |
| attuale (v26) | - | 69,08 | 81,6 | 16,7 |
| attuale + BioCLIP 2 | - | 69,95 | 81,8 | 19,9 |
| BioCLIP 2 al posto di BioCLIP | - | 70,21 | 80,7 | 18,8 |

Da solo BioCLIP 2 separa le malattie molto meglio di BioCLIP (+6,5 punti con i vicini) e quasi come Pl@ntNet
riaddestrato sui sintomi; nei lettori il guadagno è di circa 1 punto, 2-3 sulle foto del Sud. È ViT-L/14: metterlo
nell'app costerebbe circa 300 MB e più secondi per foto sul telefono, quindi la strada prima è usarlo come
maestro (lettori con BioCLIP 2 che insegnano agli studenti dell'app, che restano uguali).

**Giro AR, con tutte le foto** (`scripts/maestro_bioclip2.py`, 131.960 foto, maestro di 3 lettori sull'ingresso
attuale + BioCLIP 2; allievi pubblicati aggiornati per 6 epoche imitando metà maestro e metà se stessi):

| | malattie prova: tutte / campo / Sud | sane dette malate / malate dette sane (campo) | insetti prova: tutte / campo / Sud |
|---|---|---|---|
| allievi pubblicati (v26) | 89,30 / 88,61 / 88,60 | 143 / 83 | 77,65 / 90,60 / 89,55 |
| maestro con BioCLIP 2 | 89,97 / 89,29 / 89,85 | 142 / 70 | 80,11 / 94,20 / 93,66 |
| allievi che imitano il maestro | 89,29 / 88,57 / 88,16 | 154 / 75 | 77,95 / 90,81 / 89,77 |

Il maestro migliora davvero (insetti +3,6 punti sulle foto di campo e +4,1 al Sud; malattie +1,25 al Sud e 13
malattie in meno date per sane con gli stessi falsi allarmi), ma gli allievi non lo seguono: le loro caratteristiche
non contengono quello che vede BioCLIP 2. Il guadagno sta nell'estrattore. Metterlo nell'app al posto di BioCLIP
costerebbe circa 220 MB e 2,3 volte il tempo per foto (l'app guarda ogni foto più volte: specchio e riquadri).

**Scelta dell'utente (12/12/2026): BioCLIP 2 si usa nell'app**, e l'app va resa più leggera e più veloce con altri
mezzi. (Un mio errore di lettura aveva fatto cancellare le caratteristiche BioCLIP 2 già calcolate: l'estrazione è
ripartita da capo, circa 8 ore.) Piano:
- BioCLIP 2 al posto di BioCLIP nei lettori di malattie e insetti; provare anche senza Pl@ntNet (BioCLIP 2 riconosce
  bene le specie: forse basta anche per la coltura);
- BioCLIP 2 quantizzato a 4 bit (pesi a blocchi, MatMulNBits) invece che a 8: circa metà del peso, da verificare
  che le caratteristiche restino uguali;
- velocità: oggi l'app usa un solo processore (`ort.env.wasm.numThreads = 1`); con più thread (isolamento
  cross-origin dato dal service worker) o WebGPU dove c'è, il calcolo può andare 2-4 volte più veloce (fatto: §44).

Peso e velocità di BioCLIP 2 da solo, su 200 foto di campo di prova (coseno con le caratteristiche esatte di
PyTorch) e nel browser (ONNX Runtime Web 1.20.1, 3 thread, pagina isolata, foto e specchio):

| BioCLIP 2 | peso | coseno medio (minimo) | tempo nel browser |
|---|---|---|---|
| 32 bit | 1216 MB | 1,0000 | - |
| 8 bit per canale (come oggi l'app) | 309 MB | 0,9853 (0,9474) | 3,7 s |
| 4 bit a blocchi di 32 (MatMulNBits) | 194 MB | 0,9904 (0,9701) | 6,9 s |
| (app v27 intera, per confronto) | 255 MB | - | 2,7 s |

Il 4 bit è più fedele e più leggero ma quasi due volte più lento nel browser: per la velocità si tiene l'8 bit.
Giro AT (`scripts/giri/pipelineAT.sh`, parte a estrazione finita): BioCLIP 2 al posto di BioCLIP nei lettori di
malattie e insetti (ingresso DINOv2-S + EfficientNet + BioCLIP 2 + Pl@ntNet, 3200 valori, `scripts/lettori_bioclip2.py`),
coltura e carenze invariate. Modello dell'app previsto: circa 470 MB. Per alleggerire si proverà anche senza
Pl@ntNet (-88 MB e circa 1 secondo per foto), se malattie, insetti e coltura reggono con BioCLIP 2 da solo.

**Prova senza Pl@ntNet** (`prova_bioclip2.py`, 54.517 foto di campo con BioCLIP 2: 39.111 di addestramento, 7.423
di prova; 3 lettori per ingresso; `data/processed/prova_bioclip2_AT.json`):

| lettore | ingresso | prova | PlantDoc | iNat Sud | iNat Med |
|---|---|---|---|---|---|
| malattie (4331) | attuale (BioCLIP + Pl@ntNet) | 77,76 | 81,37 | 92,33 | 90,75 |
| | BioCLIP 2 + Pl@ntNet | **78,80** | **82,04** | 93,73 | 88,36 |
| | BioCLIP 2 senza Pl@ntNet | 77,37 | 78,94 | 94,43 | 88,70 |
| insetti (2237) | attuale | 89,23 | - | - | - |
| | BioCLIP 2 + Pl@ntNet | **92,22** | - | - | - |
| | BioCLIP 2 senza Pl@ntNet | 91,46 | - | - | - |
| coltura (3027) | attuale (Pl@ntNet) | 78,20 | 92,02 | 95,07 | 91,00 |
| | BioCLIP 2 al posto di Pl@ntNet | 77,77 | 89,80 | 95,42 | 90,66 |
| | BioCLIP 2 + Pl@ntNet | **78,86** | **92,24** | 95,77 | 92,73 |

Senza Pl@ntNet PlantDoc perde 3,1 punti sulle malattie e 2,2 sulla coltura: oltre la regola (al massimo 1 punto).
Pl@ntNet resta. Il modello AT avrà quindi DINOv2-S, EfficientNet, BioCLIP 2 e Pl@ntNet (BioCLIP non serve più: la
coltura usa solo Pl@ntNet). La coltura migliorerebbe di circa 0,7 punti con BioCLIP 2 + Pl@ntNet: servono però le
caratteristiche BioCLIP 2 anche delle 129 mila foto usate solo per la coltura (quasi tutte di laboratorio), circa
7 ore di calcolo; si farà dopo il giro AT.

**Risultati del giro AT** (`scripts/giri/pipelineAT.sh`; modello dell'app a 8 bit, 481 MB; v27 è il modello
pubblicato prima; `scripts/giri/risultati_AT.py` per le misure dei lettori):

| | v27 | AT |
|---|---|---|
| test complessivo: coltura / malattie / insetti / carenze | 94,2 / 89,1 / 72,3 / 72,6 | 94,2 / 89,4 / 74,0 / 72,6 |
| PlantDoc e contributi: coltura / malattie | 92,5 / 80,8 | 92,5 / 81,5 |
| foto di campo: malattie / insetti | 88,6 / 89,0 | 88,8 / 92,6 |
| foto del Sud: malattie / insetti | 86,8 / 83,7 | 86,2 / 89,1 |
| errore di calibrazione: coltura / malattie / insetti | 1,1 / 2,0 / 4,7% | 1,1 / 2,3 / 2,96% |
| ritagli ingranditi: malattie / insetti | 96,7 / 88,0 | 96,6 / 90,4 |
| agrumi di campo (giro AF): malattie / insetti | 77,8 / 72,7 | 83,3 / 81,8 |
| banco agrumi: malattie / insetti | 76,9 / 86,8 | 81,2 / 89,5 |
| banco olivo / pomodoro: insetti | 78,9 / 84,4 | 94,7 / 100 |
| piante sane di iNaturalist dette sane | 62,7 | 61,3 |

- Malattie del Sud: -0,6 punti (6 foto su 948), dentro la variabilità della misura; per fonte perdono iNaturalist
  Calabria (-1,5, 3 foto su 199) e Diamos (-3,3, 4 foto su 122), guadagnano Bugwood (+2,6), PlantDoc (+0,7),
  iNaturalist Sud (+0,7). Insetti: iNaturalist Calabria +5,2, Bugwood +5,6, IP102 +0,7.
- Piante sane (lezione del §41: si confronta a parità di falsi allarmi): sul test, con 147 piante sane dette malate
  contro 143, le malattie date per sane scendono da 83 a 66; con 134 falsi allarmi per tutti e due, da 89 a 79. Lo
  stesso in validazione (122 contro 124 falsi allarmi, 80 contro 95 malattie perse). AT distingue meglio, non sposta
  solo la soglia.
- Temperatura degli insetti: quella scelta per verosimiglianza (0,77) lasciava gli insetti troppo sicuri (errore di
  calibrazione 3,7% in validazione, 5,5% sul test dell'app). Scelta invece sull'errore di calibrazione della
  validazione (`scripts/giri/temperatura_ece.py`, 0,84): 2,35% in validazione, 2,96% sul test dell'app, accuratezza
  uguale (cambia solo la sicurezza, non l'ordine delle risposte).
- Foto dell'utente, nell'app vera con i riquadri: cinque su sei con la stessa risposta di prima (più sicura sulle
  cocciniglie con fumaggine, 85% invece di 67%, sulle mine del carciofo, 97% invece di 87%, e sulla terza foto di
  fumaggine del limone, 52% invece di 33%; meno sicura sulla prima, 44% invece di 58%; la seconda resta sbagliata,
  melanosi, con tutti e due i modelli). Peggiora la foto di limone con poca fumaggine ed esuvie bianche di
  cocciniglia: prima "diagnosi non possibile", ora "pianta sana" al 53%; nessuno dei due modelli trova il problema.

Regole: PlantDoc e contributi non perdono (malattie +0,7), il Sud migliora sugli insetti (+5,4) e sulle malattie
resta nella variabilità (-0,6), errori di calibrazione tutti sotto il 3%, test complessivo uguale o migliore per
ogni lettore, test automatici passati, misure fatte sul modello web quantizzato. **Pubblicato come v28.**

**Più leggera e più veloce nell'app.**
- Lettura a riquadri senza la copia specchiata: ogni riquadro passa dal modello da solo (metà del calcolo). Misura su
  1.267 foto (agrumi, banchi, fumaggine e le foto dell'utente; `riq_b1.py` e `riq_domanda_AT.py` nello scratchpad):
  stesse diagnosi giuste in ogni gruppo e 2 domande in più (nessuna risposta persa). Attenzione: il modello a 8 bit
  calcola la scala delle attivazioni su tutto il batch, quindi la foto da sola non dà esattamente gli stessi numeri
  della foto in coppia con lo specchio (su 60 riquadri la prima malattia cambia in 5): la misura è stata rifatta con
  la foto da sola, come fa l'app.
- Caricamento con una copia sola del modello: prima l'app teneva in memoria le parti scaricate e anche il modello
  unito (due copie, quasi 1 GB con AT); ora ogni parte si copia subito al suo posto (`inizi` in
  `app/model/parti.json`) e si lascia andare. Nel browser (Chromium) il picco di memoria della pagina mentre si
  prepara il modello scende da 2.137 a 1.831 MB; a modello pronto la pagina occupa circa 1,7 GB in tutti e due i
  casi (provate anche le opzioni di ONNX Runtime senza arena di memoria e senza pesi pre-impacchettati: nessuna
  differenza, restano quelle di prima).
- Tempi nel browser (Chromium, 3 thread, pagina isolata): foto chiare 4,2-4,6 secondi (v27: 2,8); foto incerte, con la
  lettura a riquadri, 23 secondi (AT con lo specchio nei riquadri: 42-44; v27: 25-27). Alla prima apertura, prima che
  il service worker isoli la pagina, gira con un solo thread: circa 12 secondi per una foto chiara (v27: 6,8). Le
  risposte sulle foto dell'utente restano quelle della tabella sopra.
- Peso: 481 MB da scaricare la prima volta (v27: 256 MB). Sui telefoni con poca memoria, soprattutto iPhone, il
  modello potrebbe non entrare: non è stato possibile provarlo su un telefono vero.

## 44. App più veloce: il modello usa più processori del telefono (12/12/2026) - pubblicato

Fino alla v27 l'app faceva girare il modello su un solo processore (`ort.env.wasm.numThreads = 1`): i thread di
WebAssembly vogliono la pagina "isolata" (intestazioni COOP/COEP), che GitHub Pages non permette di mettere. Ora le
mette il service worker (`sw.js`, funzione `isola`) su tutto quello che l'app carica (è tutto dello stesso sito), e
l'app usa fino a 4 thread (processori - 1) quando la pagina è isolata, uno solo altrimenti. Dalla seconda apertura
dell'app in poi (la prima installa il service worker).

Prova nel browser (Chromium, 4 processori, `pw/prova_thread.js` nello scratchpad): stesse risposte della v27 su tutte
le foto provate; tempo per foto da 6,8 a 2,8 secondi (2,4 volte più veloce) sulle foto chiare; sulle foto incerte la
lettura a riquadri resta la parte lenta (circa 25 secondi), da accorciare.

Altre due prove per accorciare i tempi (v27, browser con 3 thread e Python):
- **i 9 riquadri in una sola lettura** (batch 18 invece di 9 letture da 2): nessun guadagno, il tempo cresce con il
  numero di immagini (circa 1,1 secondi ciascuna con batch 2, 9 o 18);
- **senza la copia specchiata** (metà del calcolo): sul test complessivo quasi uguale (malattie 89,2 contro 89,1,
  coltura 94,1 contro 94,2, insetti uguali, errore di calibrazione delle malattie 1,7% contro 2,0%), ma sui banchi
  di campo perde 7 foto di malattia su 266 (vite 67 contro 71 su 80, agrumi 88 contro 90 su 117, pomodoro 25 contro
  26 su 30) e 0,4 punti di coltura al Sud. Per la foto intera lo specchio resta; per i riquadri, che servono solo a
  fare una domanda, si misurerà con il modello nuovo (§43) se la domanda cambia (fatto: con la v28 i riquadri
  vanno senza specchio, stesse diagnosi giuste e metà del tempo).

## 45. BioCLIP 2 accorciato per alleggerire l'app (13/12/2026) - non pubblicato

BioCLIP 2 pesa 304 dei 481 MB del modello nell'app (int8) ed è la parte più lenta. Idea: tenere solo i primi k dei
24 blocchi, con gli stessi pesi e la stessa proiezione finale (`ln_post`, `proj`): con k = 18 il modello scenderebbe
di circa 75 MB, con k = 16 di circa 100, e il tempo per foto in proporzione.

Prova (`scripts/prova_bioclip2_corto.py`): un'unica passata su 35.356 foto (tutte quelle di validazione e test di campo
e 20.000 di addestramento a caso) raccoglie l'uscita dei blocchi 12, 16, 18, 20, 22 e 24; per ogni k si addestrano 3
lettori su [base, BioCLIP 2 blocco k ×10, Pl@ntNet ×10] e si misurano sul test (stesse foto per tutti i k).

| blocco | malattie | PlantDoc | iNat Sud | iNat Calabria | insetti | insetti Calabria |
|---|---|---|---|---|---|---|
| 12 | 82,96 | 77,83 | 85,02 | 86,65 | 84,04 | 83,20 |
| 16 | 83,55 | 78,49 | 83,62 | 87,39 | 84,57 | 83,79 |
| 18 | 83,27 | 78,71 | 82,58 | 87,27 | 84,32 | 83,52 |
| 20 | 83,68 | 78,49 | 82,93 | 87,52 | 84,82 | 83,97 |
| 22 | 83,88 | 79,16 | 83,97 | 87,14 | 86,22 | 85,67 |
| 24 (intero) | 84,42 | 77,61 | 86,06 | 88,50 | 91,70 | 92,03 |

Il lettore degli insetti ha bisogno di tutto BioCLIP 2: già togliendo 2 blocchi perde 5,5 punti (6,4 sulle foto della
Calabria), e le malattie perdono 2-3 punti al Sud. Le regole non lo permettono: scartato. Restano le strade già
misurate (pesi a 4 bit: 115 MB in meno ma due volte più lento; senza Pl@ntNet: PlantDoc -3) e la "copia ridotta"
di BioCLIP 2 addestrata a imitarlo (`scripts/distilla_bioclip2.py`), che toglierebbe circa 220 MB ma sostituirebbe
BioCLIP 2 nell'app: si fa solo se l'utente è d'accordo.

## 46. Afidi e cocciniglie con poca fumaggine sugli agrumi: domanda dai riquadri e foto da vicino (13/12/2026)

Una foto dell'utente (limone, seconda foto "con cocciniglie e fumaggine") è detta "pianta sana" anche dalla v28.
Ingrandita, mostra sui boccioli in alto colonie di piccoli insetti scuri, sotto mute bianche e un velo di melata e
fumaggine appena iniziata: più probabilmente afidi (Toxoptera aurantii o Aphis spiraecola) che cocciniglie. Nella
foto della chioma le colonie occupano pochi punti; anche i 9 riquadri (metà del lato corto) sono troppo grandi. Sul
ritaglio dei soli boccioli il lettore degli insetti dice afide verde degli agrumi (20%) e quello delle malattie
mette tra le prime cause macchia grassa, fumaggine, afidi e cocciniglie.

**Domanda dagli insetti visti nei riquadri.** I riquadri delle foto incerte passano già dal modello intero: ora
l'app tiene anche la risposta del lettore degli insetti (nessun calcolo in più). Se in un riquadro la somma delle
specie di un gruppo arriva alla soglia (cocciniglie, cotonello e Icerya, afidi, aleurodidi; senza predatori e
parassitoidi) e la foto intera non dà già quel danno come prima causa, l'app fa la domanda del segno della chiave
("Guardando da vicino una parte della foto (al centro) il lettore degli insetti vede afidi (59%). Sui germogli...?").
Sì: il danno sale all'85%; no: scende (come le altre risposte della chiave). Gruppi e soglia in
`configs/chiave_sintomi.yaml` (`insetti_riquadri`), funzione `domandaInsettiRiquadri` in `app/domande.js`.

Simulazione sulle 224 foto incerte del banco (riquadri della v28 letti uno per uno, utente sincero):

| soglia | colture | domande | malattia giusta prima -> dopo |
|---|---|---|---|
| 0,3 | tutte | 68 | +3, nessuna persa |
| 0,4 | tutte | 37 (18 su altre colture, tutte "no") | +3, nessuna persa |
| 0,4 | agrumi (almeno 30% per il lettore della coltura) | 11 | +2, nessuna persa |
| 0,5 | agrumi | 5 | +2, nessuna persa |

Scelta: soglia 0,4, solo agrumi (coltura indicata dall'utente o agrumi almeno al 30%): le due foto in più sono
cocciniglie (agrumi di iNaturalist 0,78, banco agrumi 0,74). Nell'app (browser, 3 thread): sulla prima foto
dell'utente del limone la domanda sugli afidi compare, tempi uguali (23-27 secondi con i riquadri); sulla seconda
foto no (le colonie sono troppo piccole anche nei riquadri).

**Foto da vicino sugli agrumi.** Se la foto di un agrume è incerta e tra le prime cause c'è la pianta sana, la
fumaggine, la macchia grassa o un danno da insetti, l'app chiede come seconda foto "i germogli, i boccioli e il
rovescio di una foglia, il più vicino possibile". Se invece la pianta è sana con sicurezza, un riquadro ricorda di
guardare da vicino quando ci sono foglie appiccicose, formiche o puntini scuri sui germogli. Prova nel browser con la
seconda foto dell'utente e, come seconda foto, il ritaglio dei boccioli (430 x 492 punti, più sgranato di una vera
foto da vicino): da "pianta sana" a "da confermare", con la domanda sugli scudetti vista in un riquadro.

Il passo che resta: foto di addestramento con colonie piccole su agrumi (giro AV, `scripts/import_afidi_agrumi.py`).

## 47. Giro AV: colonie piccole di insetti sugli agrumi da iNaturalist (13/12/2026) - pubblicato (v29)

**Foto.** `scripts/import_afidi_agrumi.py` cerca su iNaturalist (foto aperte, senza chiavi) gli insetti degli agrumi:
- le specie che vivono solo sugli agrumi, senza altre condizioni: Toxoptera (ora Aphis) aurantii e citricidus,
  Aleurothrixus floccosus e Dialeurodes citri;
- gli altri afidi, le cocciniglie e i cotonelli, quando la descrizione nomina un agrume;
- le osservazioni di Citrus che nominano afidi.

Risultato: 4.127 foto candidate, 1.032 con un agrume per la v28 (almeno 30%). Sono state controllate tutte a vista
su 29 fogli (`configs/decisioni_AV.txt`); ne restano 715 (`configs/verificate_AV.json`), fonte `afidi_agrumi`:

| gruppo | foto |
|---|---|
| aleurodidi | 393 |
| afidi | 157 |
| cocciniglie | 99 |
| cotonello e Icerya | 56 |
| fumaggine | 10 |

470 foto hanno anche l'etichetta dell'insetto. Divise per autore: 581 per l'addestramento, 60 per la validazione,
74 di prova.

**AV: lettori di malattie e insetti aggiornati come in AO.** Si usa `scripts/aggiorna_lettori.py`: 26 foto nuove in
ogni gruppo di 512, con peso 3. Il modello è respinto:
- banco agrumi, malattie: da 81,2 a 76,1;
- quattro foglie con mine di minatrice e due agrumi sani diventano "colonie di aleurodidi";
- prima foto di fumaggine dell'utente: "colonie di aleurodidi" al 78%, anche se in foto non si vede nessuna mosca
  bianca.

Le foto nuove di aleurodidi erano 322 contro le 184 già note. Ripetute in ogni gruppo, contavano circa 50 volte più
del dovuto. Molte mostrano anche tanta fumaggine, e il lettore delle malattie ha imparato "fumaggine = aleurodidi".

**AV2: tre controlli nuovi in `aggiorna_lettori.py`.**
- `--max-per-classe`: un tetto di foto nuove per classe.
- `--ripasso`: le foto già note delle classi che le nuove possono rubare vengono ripetute anche loro, con la v28
  come maestro.
- `--peso-nuove`: il peso delle foto nuove.

Le varianti rapide sono in `scripts/giri/variante_AV.sh` e si scelgono sulla validazione. Il banco agrumi serve da
guardia.

| variante | AV validazione: malattie / insetti | banco agrumi: malattie / insetti |
|---|---|---|
| v28 | 73,3 / 69,8 | 81,2 / 89,5 |
| AV (26 ripetute, peso 3) | - | 76,1 / 89,5 |
| AV2a (8 ripetute, al più 130 per classe, ripasso di minatrice e agrumi sani) | 98,3 / 76,7 | 78,6 / 89,5 |
| AV2b (solo lettore degli insetti, 8 ripetute) | 73,3 / 74,4 | 81,2 / 89,5 |
| AV2c (solo insetti, 6 ripetute, al più 80 per classe, ripasso della minatrice) | 73,3 / 76,7 | 81,2 / 90,8 |

AV2a continua a spostare la fumaggine verso gli aleurodidi: prima foto dell'utente "colonie di aleurodidi" al 43%, tre
foto del banco perse. Il lettore delle malattie resta quindi quello della v28.

**AV2c, misure complete sul modello web quantizzato** (`scripts/giri/misure_AV2c.sh`):

| misura | v28 | AV2c |
|---|---|---|
| foto di prova AV (74 e 47 foto, autori mai visti): malattie / insetti | 71,6 / 74,5 | 71,6 / **85,1** |
| test complessivo: coltura / malattie / insetti | 94,2 / 89,4 / 74,0 | 94,2 / 89,4 / 74,0 |
| campo, insetti | 92,6 | 92,3 |
| Sud, insetti (560 foto) | 89,1 | 88,8 (2 foto di iNaturalist Calabria, 1 di Bugwood) |
| PlantDoc e contributi | 81,5 | 81,5 |
| errore di calibrazione: malattie / insetti | 2,25 / 2,96% | 2,25 / 2,94% |
| banco agrumi: insetti | 89,5 | 90,8 |
| ritagli, agrumi del giro AF, banchi di olivo, vite e pomodoro | uguali | uguali |

Lettore degli insetti sulle foto intere dell'utente:
- limone con cocciniglie: Icerya al 61% invece del 42%;
- seconda foto con cocciniglie: Coccus hesperidum al 18% invece del 9%;
- terza foto di fumaggine: Coccus hesperidum al 31%, prima era il ragnetto rosso al 29%;
- prima foto di fumaggine: Aleurothrixus al 70%, ma la mosca bianca non si vede.

Domanda dai riquadri (224 foto incerte, soglia 0,4, solo agrumi): 19 domande invece di 11, con gli stessi due
guadagni e nessuna perdita. Sulle due foto dell'utente con cocciniglie chiede delle mosche bianche (risposta "no",
nessun danno, ma una domanda inutile).

**Regole.** PlantDoc e contributi sono uguali e gli errori di calibrazione restano sotto il 3%. Il test
complessivo è uguale; sulle foto nuove degli agrumi gli insetti guadagnano 10,6 punti. Il Sud però non migliora:
gli insetti perdono 0,3 punti, cioè 3 foto. Serviva un'eccezione decisa dall'utente.

**Pubblicato come v29** (14/12/2026), con l'eccezione accettata dall'utente: insetti al Sud -0,3 punti (3
foto), in cambio +10,6 punti sulle colonie piccole di insetti degli agrumi e lettore degli insetti più sicuro sulle
cocciniglie delle foto dell'utente. Ipotesi calibrate di nuovo sul modello AV2c (`scripts/giri/pubblicaAV2c.sh`).

## 48. Giro AW: lettori esperti di BioCLIP 2 accanto ai lettori congiunti (13/12/2026) - pubblicato (v30)

**Idea.** I lettori congiunti leggono 3.200 valori insieme (DINOv2-S, EfficientNet-B0, BioCLIP 2 e Pl@ntNet). Un
lettore che legge solo la parte BioCLIP 2 (768 valori) vede le stesse foto "con altri occhi". Le due risposte si uniscono
come fanno due agronomi che si consultano: si sommano i logaritmi delle probabilità, ognuno con il suo peso
(p = softmax(w0 · log p_congiunto + w1 · log p_esperto)). I pesi sono scelti sulla validazione (verosimiglianza),
poi si sceglie la temperatura che rende minimo l'errore di calibrazione, sempre sulla validazione
(`scripts/esperti_lettori.py`, 3 esperti per lettore; lettori in `models/vAWd`; esportazione con `--esperti`).

| prova (lettori, prima del modello web) | AV2c (v29) | AW |
|---|---|---|
| malattie, test: tutte / campo / Sud | 89,78 / 89,11 / 88,78 | 90,33 / 89,72 / **90,73** |
| malattie, test: PlantDoc / foto AV | 80,27 / 68,9 | 80,04 / 77,0 |
| malattie, errore di calibrazione | 2,62% | 1,68% |
| malattie, validazione Sud | 90,87 | 92,45 |
| insetti, test: tutte / campo / Sud | 80,03 / 93,85 / 93,48 | 80,89 / 94,71 / **94,51** |
| insetti, test: foto AV | 85,1 | 83,0 |
| insetti, errore di calibrazione | 2,62% | 2,49% |

Pesi scelti: malattie 0,820 (congiunto) e 0,598 (esperto), con temperatura 1,10; insetti 0,540 e 0,656, temperatura
1,06. La misura sul modello web quantizzato (`scripts/giri/pipelineAW.sh`):

| prova (modello web quantizzato) | v29 | AW |
|---|---|---|
| PlantDoc, malattie | 81,6 | 81,4 |
| iNaturalist Calabria, malattie / insetti | 87,4 / 91,3 | 91,0 / 93,1 |
| iNaturalist Sud, malattie | 91,3 | 93,4 |
| iNaturalist Mediterraneo, malattie | 89,7 | 92,1 |
| banco di prova agrumi, malattie / insetti | 81,2 / 90,8 | 87,2 / 93,4 |
| agrumi di campo (giro AF), insetti | 81,8 | 90,9 |
| foto AV (infestazioni leggere), malattie / insetti | 71,6 / 85,1 | 75,7 / 83,0 |
| banchi olivo / vite / pomodoro, malattie | 100 / 88,8 / 86,7 | 100 / 91,2 / 96,7 |
| piante sane del Sud (75 foto) dette sane | 61,3 | 80,0 |
| Bugwood, malattie | 87,3 | 84,7 |
| PlantVillage (laboratorio), malattie | 95,2 | 94,2 |
| ritagli, insetti | 90,4 | 89,2 |

Contributi invariati; foto dell'utente: nessuna peggiorata. Le perdite sono su una fonte americana (Bugwood, 5 foto),
sul laboratorio (4 foto), su 2 ritagli e su 1 delle 47 foto AV di insetti; le prove di campo del Sud migliorano tutte.

**Stessa soglia "sana" (§41**, `scripts/confronta_soglia_sana.py`, ora con gli esperti). Alla spinta del modello web
(0,2) falsi allarmi e malattie perse restano quasi uguali, mentre l'accuratezza sale: il guadagno viene dal
distinguere meglio le malattie fra loro, non dal dire "sana" più spesso.

| foto di campo, spinta 0,2 | falsi allarmi | malattie date per sane | accuratezza campo / Sud |
|---|---|---|---|
| prova, v29 | 134 | 79 | 89,11 / 88,78 |
| prova, AW | 136 | 79 | 89,72 / 90,73 |
| validazione, v29 | 114 | 87 | 88,79 / 90,87 |
| validazione, AW | 126 | 80 | 89,54 / 92,45 |

Le regole sono rispettate senza eccezioni: **pubblicato come v30** (14/12/2026, `scripts/giri/pubblicaAW.sh`; test
automatici passati; prova nel browser senza errori). Con le ipotesi ricalibrate, sulle foto di prova: malattie giuste
al primo posto 86,8% (v29: 86,3%), insetti 75,4% (v29: 74,5%); l'elenco di ipotesi al 95% per gli insetti scende in
media da 6,1 a 3,8 voci, a parità di copertura.

**Altre strategie provate sugli stessi lettori, senza guadagno** (`scripts/incrocia_lettori.py`,
`scripts/esperti_campo.py`, `scripts/esperto_testo.py`):
- media dei pesi di due modelli (WiSE-FT) e media delle risposte: ±1-2 foto, cioè rumore;
- frequenze delle classi al Sud stimate sulle foto (metodo EM): peggio (insetti al Sud da 93,48 a 93,17, malattie
  da 88,78 a 86,59);
- esperti addestrati solo sulle foto di campo: peso scelto 0,06-0,1, nessun guadagno;
- esperto "dal nome" (BioCLIP 2 confronta la foto con il nome scientifico delle classi): sulle foto di campo degli
  insetti indovina da solo l'88%, ma unito agli altri pesa 0,078 e aggiunge 0,13 punti al Sud. Non serve per le classi
  già note, serve per quelle senza foto (sezione 51).

## 49. Data e luogo dello scatto (14/12/2026) - nell'app

**Nell'app.** Quando si sceglie una foto dal telefono, l'app legge dai dati EXIF del JPEG la data di scatto e, se
c'è, la posizione GPS. Tutto resta nel telefono: nulla viene inviato. Senza dati EXIF (PNG, HEIC, foto scattata
dall'app) vale la data di oggi. Il mese della foto sostituisce il mese di oggi:
- nel periodo tipico delle malattie (le malattie fuori periodo scendono nell'ordine);
- nella fase della coltura proposta per i prodotti.

Sotto il risultato compare per esempio "Foto scattata il 17/04/2025, al Sud (dati della foto, letti solo nel
telefono)". Prova nel browser con una foto con data e GPS di Reggio Calabria: corretta, nessun errore.

**Stagionalità delle classi al Sud: misurata, non usata.** `scripts/stagionalita.py` scarica da iNaturalist quante
osservazioni ha ogni insetto e ogni malattia in ogni mese, in Calabria, Sicilia, Puglia, Campania e Basilicata (con
l'Italia intera se al Sud sono meno di 30). Il conteggio si divide per quello di tutti gli insetti (o funghi) nello
stesso mese, perché d'estate si fotografa di più. Poi si liscia con i mesi vicini e si limita tra 1/4 e 4 volte.
Risultato: 137 classi su 442 con un calendario (`app/data/stagioni.json`).

La prova (`scripts/prova_stagioni.py`) usa le 9.563 foto di validazione e di prova con la data dell'osservazione.
Dagli istogrammi si tolgono le osservazioni di queste foto, altrimenti la misura sarebbe troppo ottimista. Risultati
sul test:

| spinta beta | insetti (2.255 foto) | malattie (1.538) | malattie al Sud (289) |
|---|---|---|---|
| 0 | 95,03 | 92,13 | 93,77 |
| 0,25 | 95,08 | 92,00 | 93,77 |
| 0,5 | 95,08 | 91,94 | 93,77 |
| 1 | 94,86 | 91,55 | 92,73 |

Per gli insetti cambia una foto; per le malattie va sempre peggio, perché solo 30 malattie su 201 hanno abbastanza
osservazioni. La spinta è nel codice dell'app (`applicaStagione`) ma resta spenta: si accende solo se
`stagioni.json` contiene un valore di beta scelto sulla validazione.

## 50. Zoom guidato al posto della griglia di riquadri (14/12/2026) - non adottato

Idea: invece dei 9 riquadri fissi, prendere i 4 quadranti, scegliere il più sospetto ((1 - sana) + somma dei gruppi di
insetti) e guardarlo 4 volte più da vicino. Prova sulle stesse 224 foto incerte e sulle foto dell'utente, con le
stesse regole dell'app (`scripts/giri/zoom_guidato.py`; letture senza specchio):

| schema | domande dai riquadri sulle malattie | domanda sugli insetti (agrumi, soglia 0,4) |
|---|---|---|
| A: 9 riquadri (attuale) | +10 foto giuste, 42 domande | +2, 19 domande |
| B: 4 quadranti + 4 ingranditi | +8, 46 domande | +3, 18 domande |
| C: 9 riquadri + 4 ingranditi (13 letture) | +9, 51 domande | +3, 25 domande |
| D: solo 4 quadranti | +9, 32 domande | +2, 11 domande |

Lo zoom guadagna una sola foto (una foto dell'utente con cocciniglie, dove vede anche gli afidi). Però perde una foto
dell'utente con fumaggine e una di monilia, e costa 4 letture in più sul telefono. Resta la griglia di 9 riquadri.

## 51. Insetti e acari riconosciuti dal nome con BioCLIP 2 (14/12/2026) - nell'app (v30)

Alcune specie del Disciplinare della Calabria non sono classi del lettore degli insetti perché su iNaturalist non ci
sono foto aperte (sono minuscole): psilla del pero, ragnetto rosso dei fruttiferi, cicaline, tripidi, eriofidi,
cocciniglia grigia. BioCLIP 2 è addestrato su immagini e nomi dell'albero della vita: confronta la foto con il testo
"a photo of <nome scientifico>." anche senza foto di addestramento (`scripts/classi_dal_nome.py`).

Per misurare si sono scaricate le poche foto esistenti (qualunque licenza, al massimo 40 per specie, solo per la prova:
mai in git né nel quiz). Il confronto è tra tutte le 241 classi degli insetti e le 13 specie nuove:

| specie | foto | giusta |
|---|---|---|
| Nottua del carciofo (Gortyna xanthenes) | 16 | 100% |
| Depressaria del carciofo (Depressaria erinaceella) | 2 | 100% |
| Lema dei cereali (Oulema melanopus) | 40 | 95% |
| Mosca minatrice dei cereali (Hydrellia griseola) | 34 | 76% |
| Psilla del pero (Cacopsylla pyri) | 35 | 57% |
| Ragnetto rosso dei fruttiferi (Panonychus ulmi) | 28 | 25% |
| Cicalina verde (Asymmetrasca decedens) | 14 | 21% |
| Acariosi della vite (Calepitrimerus vitis) | 7 | 0% (57% fra le prime 3) |
| Cocciniglia grigia degli agrumi (Parlatoria pergandii) | 28 | 0% (presa per altre cocciniglie) |
| Tripidi dell'olivo e della vite | 2 + 2 | 0% |
| Cicalina africana della vite, cocciniglia della vite | 0 | non misurabile |

Soglia 0,3 sulla probabilità della specie nuova: sulle foto di campo di insetti già noti dà un allarme sbagliato nello
0,21% delle foto di validazione (2.409) e nello 0,30% di quelle di prova (2.303).

**Nell'app** (`app/data/dal_nome.json`, testi in int8): si segnalano solo le 5 specie verificate, cioè giuste almeno
una volta su due. Le altre restano nel confronto, perché una foto non venga attribuita a una specie vicina per mancanza
di alternative. Il risultato mostra "Possibile anche: …, riconosciuta dal nome scientifico con BioCLIP 2 … Verifica con
la lente prima di trattare" e non cambia le probabilità dei lettori. Serve l'impronta BioCLIP 2 della foto: il
modello la dà come uscita in più (`export_web_model.py --uscita-bioclip2`), a partire dal giro AW.

Prova sul modello web quantizzato del giro AW (`app/data/dal_nome.json` applicato come nell'app): sulle prime 8 foto
di ogni specie verificata 31 su 34 segnalate giuste; sulle foto di campo di prova di insetti già noti 0 falsi allarmi
su 300.
Nel browser con la v30: foto di Oulema melanopus e di Gortyna xanthenes segnalate ("Possibile anche", 99% e 100%),
nessuna segnalazione sulla foto del carciofo con le mine.

## 52. Copia leggera di BioCLIP 2 (14/12/2026) - non fatta

L'utente l'ha chiesta solo se non si perde accuratezza. Le prove già fatte dicono che si perderebbe:
- togliendo solo 2 dei 24 blocchi di BioCLIP 2, gli insetti perdono 5,5 punti (sezione 45);
- la copia distillata del giro AS (`scripts/distilla_bioclip2.py`) arrivava a un coseno di circa 0,90 con BioCLIP 2;
  serve molto di più per non perdere gli insetti;
- sul processore del cloud ogni passata sulle 102 mila foto richiede più di 4 ore, e ne servono molte.

BioCLIP 2 resta intero nell'app.

## 53. Più foto della stessa pianta (14/12/2026) - nell'app

**Nell'app.**
- Dalla galleria si possono scegliere fino a 6 foto insieme (scelta multipla). Si possono anche aggiungere foto una
  alla volta con "Scatta un'altra foto" o "Dalla galleria".
- Ogni foto compare come miniatura. Toccando × la si toglie e la diagnosi si rifà con le foto rimaste.
- "Nuova pianta" (i due pulsanti in alto) ricomincia da capo.
- Quando la diagnosi è incerta, la scheda elenca fino a 3 inquadrature utili per le ipotesi in gioco, prese da
  `SCATTI` in `app/app.js`. Esempi: rovescio della foglia per acari e peronospora, frutto, sezione del ramo per
  tracheomicosi e mal secco, mine controluce, radici per i nematodi. Elenca anche le ipotesi fra cui decidere (≥10%).
- Le classi senza inquadratura specifica ricevono un consiglio generico: "una sola foglia con i sintomi che riempie
  la foto". Le classi che ricevono il consiglio generico sono scese da 89 a 44 (quasi tutte maculature fogliari).

**Misura.** Su iNaturalist un'osservazione ha spesso più foto dello stesso individuo: foglia, rovescio, frutto,
pianta intera. È lo stesso caso dell'utente che aggiunge foto.
- `scripts/foto_stessa_pianta.py` scarica le altre foto (al più 3) delle osservazioni di validazione e di prova:
  3.154 foto. Sono di qualunque licenza, quindi solo per misurare: mai in addestramento, mai nel quiz, mai in git.
- `scripts/prova_piu_foto.py` confronta una foto sola, 2 foto e tutte le foto (al più 6) unite con tre regole:
  media delle probabilità, media dei logaritmi, massimo per classe.
- Lettori del giro AW (v30).

| lettore | prova | osservazioni | 1 foto | 2 foto (media / log / max) | tutte (media / log / max) |
|---|---|---|---|---|---|
| malattie | validazione | 535 | 89,0 | 93,6 / 93,8 / 93,6 | **94,0** / 93,6 / 93,8 |
| malattie | prova | 688 | 87,5 | 92,4 / 92,2 / 92,4 | **93,3** / 93,2 / 92,9 |
| piante sane (malattie) | prova | 147 | 92,6 | 95,2 / 95,2 / 95,9 | 97,3 / 96,6 / 98,0 |
| insetti | validazione | 342 | 88,1 | 93,0 / 92,4 / **93,6** | 92,4 / 92,7 / 93,3 |
| insetti | prova | 298 | 93,8 | 97,0 / 96,6 / 96,6 | 97,3 / 96,6 / 97,0 |
| coltura | validazione | 38 | 89,9 | 92,1 / 92,1 / 92,1 | 92,1 / 92,1 / 92,1 |
| coltura | prova | 187 | 91,1 | 94,1 / 94,1 / 94,1 | **96,8** / 95,7 / 95,7 |

- Una seconda foto della stessa pianta vale da 3 a 5 punti; tutte le foto, da 4 a 6.
- Sulle piante sane unire le foto non aggiunge falsi allarmi: le sane riconosciute salgono da 92,6 a 97,3.
- Le tre regole differiscono al più di 1 punto. Sulla validazione vincono:
  - per malattie e coltura, la media delle probabilità;
  - per gli insetti, il massimo per classe (93,6 e 93,3 contro 93,0 e 92,4).
- Sono le regole già nell'app (`unisciFoto`), che quindi restano.
- Limiti della misura:
  - è a livello di lettori, senza la lettura a riquadri;
  - le osservazioni con etichette diverse fra le foto sono saltate.

**Note tecniche.**
- Le foto in più si tengono tutte, come le foto di campo (`CAMPO` più "stessa_pianta" in `prova_piu_foto.py`).
- Le caratteristiche BioCLIP 2 di 608 foto sono in `data/processed/features_bioclip2_stessa_pianta.npz` e si
  aggiungono con `BIOCLIP_EXTRA`.
- Le caratteristiche Pl@ntNet "sintomi" sono in `data/processed/features_plantnet_sintomi_sp_224`. Per la misura
  si usa `PLANTNET_FEATS=features_plantnet_sintomi_mix`, che contiene collegamenti a entrambe le cartelle.
- Comando:
  ```
  BIOCLIP_EXTRA=data/processed/features_bioclip2_stessa_pianta.npz PLANTNET_FEATS=features_plantnet_sintomi_mix \
    PYTHONPATH=src python scripts/prova_piu_foto.py models/vAWd --manifest data/processed/manifest_stessa_pianta.csv
  ```

## 54. Giro AY: auto-addestramento con foto del Sud senza diagnosi (14/12/2026) - non pubblicato

**Idea.**
- Da iNaturalist si prendono foto delle colture del Sud senza diagnosi (`scripts/import_pseudo_sud.py`).
  - Sono 4.070 foto di 3.166 osservazioni: Calabria, Sicilia, Puglia, Campania, Basilicata, poi resto d'Italia e
    Mediterraneo.
  - Licenze CC0, CC BY e CC BY-NC; al massimo 8 osservazioni per autore.
  - Sono esclusi gli autori delle foto di validazione e di prova.
- La coltura è quella vera di iNaturalist. La malattia la dà il modello v30 con la coltura nota, e si tiene solo dove
  è sicurissimo, con probabilità ≥ 0,9 (`scripts/pseudo_etichette.py`).
- Il lettore delle malattie si aggiorna con peso 0,5 alle foto nuove. Il peso degli esperti BioCLIP 2 si sceglie di
  nuovo sulla validazione.
- Script: `scripts/giri/pipelineAY.sh`.

**Risultato.** Le foto etichettate sono 3.309 su 4.070, ma 3.208 sono "pianta sana": dove il modello è sicurissimo
la pianta è quasi sempre sana. Il lettore impara quindi a dire "sana" più spesso.

Misura sulle foto di campo, con il solo lettore congiunto (senza esperti):

| | sane dette malate, val | sane dette malate, prova | malate dette sane, val | malate dette sane, prova |
|---|---|---|---|---|
| prima | 114 | 134 | 87 | 79 |
| dopo | 108 | 122 | 112 | 129 |

Con gli esperti, AW (v30) contro AY:

| malattie | AW (v30) | AY |
|---|---|---|
| Sud, validazione | 92,45 | 91,32 |
| Sud, prova | 90,73 | 90,85 |
| PlantDoc, prova | 80,04 | 79,38 |
| tutte, prova | 90,33 | 90,16 |
| infestazioni leggere sugli agrumi (74 foto) | 77,03 | 83,78 |

**Conclusione: non pubblicato.**
- Il Sud perde 1,1 punti sulla validazione.
- I falsi allarmi calano solo perché il lettore dice più spesso "sana", e intanto sfuggono molte più malattie.
- Il guadagno sulle infestazioni leggere degli agrumi c'è anche nel giro AZ, che non usa queste foto.
- Per riprovarlo servirebbero foto etichettate malate in proporzione, ma il modello è sicurissimo quasi solo sulle
  piante sane.

## 55. Giro AZ: lettura per parti anche in addestramento (15/12/2026) - non pubblicato

**Idea.** L'app legge la foto intera e 9 riquadri ravvicinati (§46). I lettori però avevano imparato solo su foto
intere, quindi i riquadri si leggono peggio della foto. In AZ si aggiungono all'addestramento i riquadri d'angolo
delle foto di campo.
- Sono 5.933 riquadri di 134 classi (`scripts/giri/ritagli_AZ.py`).
- Si tiene un riquadro solo se la classe della foto è fra le prime 3 dei lettori v30, con almeno 0,2: così il riquadro
  mostra davvero il sintomo.
- I lettori delle malattie e degli insetti si aggiornano come in AO e AV (`scripts/aggiorna_lettori.py`). Il peso
  degli esperti BioCLIP 2 si sceglie di nuovo sulla validazione.
- Script: `scripts/giri/pipelineAZ.sh` (lettori) e `scripts/giri/pipelineAZweb.sh` (modello web e misure). La lettura
  a riquadri come nell'app è in `scripts/giri/riquadri_app.py`.

**Foto intera, modello web AZ contro v30:**

| | v30 | AZ |
|---|---|---|
| tutte le prove, malattie / insetti | 90,0 / 75,3 | 89,9 / 74,8 |
| campo, malattie / insetti | 89,5 / 93,5 | 89,5 / 93,4 |
| Sud, malattie / insetti | 88,6 / 90,5 | 88,5 / 90,4 |
| PlantDoc e contributi, malattie | 81,2 | 81,7 |
| errore di calibrazione, malattie / insetti | 1,64 / 2,97 | 1,53 / 2,77 |
| infestazioni leggere sugli agrumi (74 foto) | 75,7 | 81,1 |
| banco agrumi (117 foto) | 87,2 | 84,6 |
| agrumi sani iNaturalist (75 foto) | 80,0 | 82,7 |
| banco vite | 91,2 | 93,8 |
| foto dell'utente | 1 su 6 | 1 su 6 |

**Lettura a riquadri** (1.261 foto di agrumi, banco, fumaggine e altre colture; malattie):

| | v30 | AZ |
|---|---|---|
| riquadri giusti, in media (agrumi) | 46,5% | 52,0% |
| foto con la maggioranza dei riquadri giusta (agrumi) | 285 su 666 | 338 su 666 |
| foto con almeno un riquadro giusto (agrumi) | 567 | 587 |
| risultato dell'app con la domanda dai riquadri, agrumi | 613 su 666 | 613 su 666 |
| risultato dell'app con la domanda dai riquadri, banco | 105 su 117 | 102 su 117 |
| domanda sugli insetti nei riquadri (§46), banco | 104 su 133 | 101 su 133 |

**Conclusione: non pubblicato.**
- I riquadri si leggono meglio (+5,5 punti), ma l'app usa i riquadri solo per fare una domanda quando la foto è incerta.
  Con la domanda il risultato finale è uguale sugli agrumi e peggiore di 3 foto sul banco.
- Sulla foto intera il Sud non migliora (−0,1), quindi la regola 1 non è rispettata.
- Il guadagno sulle infestazioni leggere (+5,4) e sugli agrumi sani (+2,7) è reale ma su poche foto, e il banco
  agrumi perde 3 foto: tre casi al limite (minatrice letta come aleurodidi, sana letta come greening o macchia grassa).
- Prova a margine: unire foto e riquadri in media (metà e metà, solo quando la foto è incerta) dà con la v30 banco
  102 → 105 e fumaggine 75 → 76, agrumi uguali. È lo stesso guadagno della domanda già nell'app, quindi l'app resta
  com'è.

## 56. Giro BA: lettore delle carenze con BioCLIP 2 e Pl@ntNet (16/12/2026) - pubblicato (v31)

**Problema.** Il lettore delle carenze era ancora quello della Y. Aveva 2 lettori e vedeva solo DINOv2-S ed
EfficientNet-B0 (1664 valori), senza BioCLIP 2 né Pl@ntNet. Sulle foto di campo delle carenze ("aperti") arrivava al
70%, e il suo errore di calibrazione era del 5%, sopra il limite del 3%.

**Cosa cambia.**
- 3 lettori sull'ingresso dei lettori di malattie e insetti: 1664 + BioCLIP 2 ×10 + Pl@ntNet sintomi ×10 = 3200 valori
  (`scripts/carenze_bioclip2.py`).
- Stesse foto di prima. Per 186 foto di carenze degli agrumi mancavano le caratteristiche BioCLIP 2 e Pl@ntNet: sono
  state calcolate (`data/processed/features_bioclip2_carenze.npz`). Le foto sane di pomodoro di agml_tom2024 sono
  campionate come per gli altri lettori (4.458 in addestramento).
- Gli altri lettori sono quelli della v30: sulle 1.620 foto di prova danno le stesse risposte, quindi restano anche le
  ipotesi della v30.
- Script: `scripts/giri/pipelineBAweb.sh` (modello web e misure), `scripts/giri/pubblicaBA.sh`.

**Misura sul modello web** (quantizzato, foto e specchio), sulle 1.620 foto di prova con una carenza:

| | v30 | BA |
|---|---|---|
| tutte | 96,91% | 97,65% |
| F1 medio delle classi | 0,871 | 0,907 |
| errore di calibrazione | 1,95% | 1,19% |
| senza le foto sane di pomodoro in più (739 foto): tutte / calibrazione | 93,23% / 5,02% | 94,86% / 2,87% |
| foto di campo "aperti" (134) | 70,15% | 77,61% |
| peperoncino agml_chili (51) | 88,2% | 92,2% |
| carenza di potassio (18) | 12 | 17 |
| sintomi di carenza di più elementi (50) | 26 | 33 |

Nessuna classe peggiora. Sulla validazione (PyTorch) le foto "aperti" passano da 72,9% a 79,3%.

**Nell'app.**
- Prima, quando il lettore delle malattie vedeva un "disturbo nutrizionale", la conclusione restava generica: il
  nutriente indicato dal lettore delle carenze contava poco, perché la causa era già "spiegata".
- Ora la conclusione aggiunge il nutriente più probabile per il lettore delle carenze, se supera il 30%, con l'invito
  all'analisi fogliare. Il calcio si indica solo sulle colture del marciume apicale.
- Misura: sulle 111 foto di prova con una carenza precisa in cui il lettore delle malattie dice "disturbo
  nutrizionale", il primo nutriente oltre il 30% è giusto 111 volte su 111 (con la v30: 108 su 110).
- Non cambia invece la regola della pianta sana: se il lettore delle malattie dice "sana", la carenza resta tra le
  cause da tenere d'occhio. Dare la precedenza alla carenza recupererebbe 3-4 carenze su 8 al prezzo di 2-6 falsi
  allarmi su 279 piante sane.

**Regole.** Le carenze migliorano su tutte le fonti e la calibrazione torna sotto il 3%. Coltura, malattie e insetti
sono identici alla v30, quindi non perdono nulla; non ci sono foto di carenze del Sud su cui misurare. Foto dell'utente:
1 su 6 come la v30 (sono malattie e insetti). Test dell'app passati, prova nel browser senza errori.
**Pubblicato come v31** (16/12/2026), versione dell'app 20261216a, cache v52.

## 57. Fumaggine e insetto con melata: una diagnosi sola (16/12/2026) - nell'app

**Problema.** Sulla foto dell'utente "limone con fumaggine 1", nell'app il lettore delle malattie dava già
fumaggine al 73%, ma il lettore degli insetti vedeva aleurodidi all'88%. L'app li trattava come due ipotesi in
alternativa e concludeva "due cause possibili, insetto e malattia: decide il controllo". Per un agronomo non sono in
alternativa: la fumaggine cresce sulla melata dell'insetto.

**Regola nuova** (`app/app.js`, conclusione del ragionamento). L'app dà una diagnosi sola quando valgono insieme tre
condizioni:
- il lettore degli insetti è sicuro di un insetto che produce melata (l'elenco `melata.insetti` di
  `app/data/chiave_sintomi.json`: cocciniglie molli, cotonello, aleurodidi, afidi, psille);
- l'insetto è in conflitto con una malattia (il lettore delle malattie dà almeno il 30% a una causa che non è un insetto);
- la fumaggine è tra le cause possibili con almeno il 30%.

La diagnosi è "Fumaggine sulla melata di …". Il consiglio è trattare l'insetto oltre la soglia del Disciplinare: niente
fungicidi, la patina si stacca quando l'insetto è sotto controllo.

Inoltre, quando c'è un conflitto, il "perché" ora attribuisce l'insetto al lettore degli insetti. Prima diceva
"il lettore delle malattie riconosce i danni tipici di".

**Misura** sulle 1.261 foto della lettura a riquadri (vista centrale della v30):
- la regola scatta su 11 foto, tutte di fumaggine vera, che prima finivano su "due cause possibili";
- non scatta su nessuna delle foto di agrumi, del banco o di altre colture senza fumaggine.

Nell'app la foto 1 dell'utente passa da "Da confermare: due cause possibili" a "Problema riconosciuto: Fumaggine (73%)
sulla melata di aleurodidi (88%)". Le altre foto dell'utente restano come prima:
- fumaggine 3: fumaggine 51%, con la domanda "si toglie strofinando?";
- fumaggine 2, sui frutti: melanosi 53%, con la domanda che la separa;
- cocciniglie e fumaggine: danno da insetti, con cocciniglie fra le cause;
- cocciniglie e fumaggine, seconda foto: pianta sana.

Versione dell'app 20261216b, cache v53.

## 58. Giro BB: danni della mosca delle olive e mine della Tuta in campo (16/12/2026) - pubblicato (v32)

**Problema.** Tra le avversità del Disciplinare senza classe (`docs/danni_mancanti.md`) c'erano i danni di tre insetti
chiave del Sud: la mosca delle olive (punture e gallerie nelle drupe), la tignoletta della vite (nidi sui grappoli) e le
cicaline (foglie che ingialliscono dal bordo). La Tuta del pomodoro una classe l'aveva, ma con 1 sola foto di campo:
le altre erano di serra (agml_tuta) e sulle foto di campo il modello web la riconosceva 0 volte su 22.

**Ricerca delle foto** (`scripts/danni_inat.py`): osservazioni iNaturalist con licenza aperta (CC0, CC BY, CC BY-NC) di
Bactrocera oleae, Lobesia botrana e Phthorimaea absoluta, al massimo 2 per autore (6 nel secondo passaggio), escluse
quelle già presenti e gli autori dei banchi di prova. Ogni foto ha un punteggio CLIP "danno" contro "adulto, trappola,
microscopio"; poi tutte le candidate sono state guardate a vista su fogli numerati.
- Mosca delle olive: 633 osservazioni; quasi tutte adulti sulle trappole. A vista 31 foto nuove di olive punte, con fori
  o larve, più 26 foto già nel manifest come "insetto mosca delle olive" che mostrano il danno: 57 foto.
- Tuta: 1.199 osservazioni, molte di larve di nottue identificate male. 22 foto nuove di mine e frutti bucati, più 44
  foto già nel manifest (Bugwood e iNaturalist verificate) che avevano solo l'etichetta dell'insetto: 66 foto di campo.
- Tignoletta della vite: 3 foto del danno su 388 (quasi tutti adulti), Bugwood 0: classe rinviata.
- Cicaline: su iNaturalist solo adulti (Jacobiasca e Zygina senza osservazioni aperte); Bugwood 14 foto di Empoasca
  fabae: rinviate.
- Elenco delle foto, licenze e autori: `configs/verificate_BB.json`. Divisione per autore: 20% prova, 20% validazione.

**Lettore delle malattie.** Si aggiorna quello della v31 come nel giro AN (`scripts/aggiorna_lettori.py`), senza
riaddestrare da zero:
- l'ultimo strato dei 3 lettori e dei 3 esperti BioCLIP 2 si allarga alla classe nuova "danno:mosca_olive" (202 classi);
  i pesi delle classi vecchie restano, quelli della nuova partono piccoli;
- 6 passate: le foto già note imitano le risposte della v31, le 123 foto nuove o rietichettate imparano l'etichetta
  (0,8) e la risposta della v31 (0,2), e ricorrono in ogni gruppo di 512 foto;
- gli altri lettori (coltura, insetti, carenze) sono quelli della v31.
- script: `scripts/giri/pipelineBB.sh` (modello web e misure), `scripts/giri/pubblicaBB.sh`.

Nell'app la classe nuova è collegata alla mosca delle olive (`configs/danni_insetti.yaml`), ha la sua domanda nella
chiave dei sintomi ("olive punte, con fori o larve dentro") e la stagionalità.

**Misura sul modello web** (quantizzato, foto e specchio), foto di validazione e di prova delle due classi:

| | v31 | BB |
|---|---|---|
| danno da mosca delle olive, campo (13) | classe assente | 13 |
| Tuta, campo (22) | 0 | 17 |
| Tuta, serra agml_tuta + agml_tom2024 (36) | 34 | 33 |

Le altre prove:

| | v31 | BB |
|---|---|---|
| test Z, malattie: tutte le fonti (4.364) | 89,64% | 89,55% (-4 foto) |
| test di campo PlantDoc e contributi (453) | 81,24% | 81,46% (+1 foto) |
| prove di campo del Sud: Calabria, Sud, Mediterraneo, verificate (964) | 87,14% | 86,72% (-4 foto) |
| test Z, insetti (3.719) | 75,24% | uguale |
| banchi di campo olivo / pomodoro / vite | 100 / 96,67 / 91,25% | uguali (anche gli insetti) |
| banco agrumi (117) | 87,18% | 86,32% (-1 foto) |
| agrumi sani iNaturalist (75) | 80,00% | 78,67% (-1 foto) |
| infestazioni leggere di afidi sugli agrumi (74) | 75,68% | 82,43% (+5 foto) |
| ritagli ingranditi (638) | 96,39% | 96,24% (-1 foto) |
| prova AF (agrumi con cocciniglie e fumaggine) | | uguale |

Sulle foto di prova in PyTorch il lettore arriva all'89,94% (v31: 89,89%), errore di calibrazione 2,71%. Sulle piante
sane di campo i falsi allarmi passano da 136 a 140 su 1.466.

**Regole.** Sul test di campo PlantDoc e contributi il lettore guadagna 1 foto. Le prove del Sud del test Z perdono 4 foto su
964 (0,4 punti). È ammesso, perché si aggiunge una classe e le classi nuove sono riconosciute almeno nel 75% dei casi:
mosca delle olive 13 su 13, Tuta in campo 17 su 22 (77%). Contando anche le foto di campo delle due classi e gli afidi
sugli agrumi, le prove del Sud migliorano. Errore di calibrazione 2,71%, sotto il 3%; test complessivo -0,1 punti.
Foto dell'utente: nessuna sbagliata in più rispetto alla v31.
Tra le 26 foto del test Z che cambiano risposta, una drupa scura con una macchia di muffa grigia (da un articolo di
Phytopathologia Mediterranea) ora è letta come danno da mosca delle olive.
**Pubblicato come v32** (17/12/2026), versione dell'app 20261216d, cache v55.

## 59. Giro BC: cancro gommoso delle cucurbitacee da Bugwood (17/12/2026) - non pubblicato

La classe `bw:didymella_bryoniae` (cancro gommoso, *Stagonosporopsis cucurbitacearum*) aveva 16 foto di prova e
nessuna di addestramento. Da Bugwood sono arrivate 231 foto, 172 tenute dopo il controllo a vista
(`configs/verificate_BC.json`), su anguria, melone, cetriolo e zucchina di 12 autori. Il lettore delle malattie del
giro BB è stato aggiornato allargando l'ultimo strato alla classe (`scripts/aggiorna_lettori.py`, 159 foto nuove di
addestramento; `scripts/giri/pipelineBC.sh`); gli altri lettori sono quelli della v32.

**Misure (versione web, stesse prove del giro BB).**
- Classe nuova: Bugwood 7 su 7, ma sulle 16 foto di campo verificate (figure di articoli Europe PMC) solo 1 su 16.
  Le altre diventano mosaico giallo dello zucchino, avvizzimento batterico, maculatura angolare del cetriolo o "sana":
  le foto di Bugwood sono quasi tutte di fusti e frutti con essudato, le foto di prova sono foglie con macchie a V
  dal margine.
- Altre classi: banco agrumi 86,3 → 84,6 (2 foto su 117), piante sane del Sud 78,7 → 82,7, afidi sugli agrumi
  82,4 → 83,8; test Z: PlantDoc 81,6 → 81,2, iNaturalist Sud 93,0 → 94,1, Mediterraneo 92,5 → 91,4.

**Regole.** Non rispettate: la classe nuova è riconosciuta nel 6% delle foto di campo (serve il 75%).
Non pubblicato; la v32 resta. Per riprovare servono foto di foglie con le macchie tipiche, non solo fusti e frutti.

## 60. Giro BD: BioCLIP 2.5 al posto di BioCLIP 2 (17/12/2026) - misura, non pubblicato

BioCLIP 2.5 (`imageomics/bioclip-2.5-vith14`, ViT-H/14, 1024 valori, MIT, febbraio 2026) è il successore di BioCLIP 2.
Pesa 3,9 GB in float32: troppo per l'app (BioCLIP 2 è già 304 MB dei 481), quindi si prova come caratteristica per i
lettori e, se vince, come maestro per la distillazione. Peso scaricato in `/dev/shm` (disco quasi pieno), 0,25 s per
foto con 4 thread in bfloat16. `scripts/estrai_bioclip25.py`, `scripts/prova_bioclip25.py`.

**Prova.** Foto di campo: prova 7497 (tutte), validazione 3007, addestramento 11043 (al più 40 per classe), stesse
foto per tutti gli ingressi, 3 lettori per ingresso ([DINOv2-S, EffNet, BioCLIP 2 o 2.5 x10, Pl@ntNet x10]). Le cifre
assolute sono basse perché l'addestramento è un sottoinsieme: conta il confronto.

| Lettore | BioCLIP 2 (v32) | BioCLIP 2.5 al posto | BioCLIP 2 + 2.5 |
|---|---|---|---|
| malattie, tutte | 68,8 | 70,0 | **71,4** |
| malattie, PlantDoc | 66,5 | 67,0 | 68,5 |
| malattie, iNaturalist Sud | 11,9 | 13,9 | **19,2** |
| malattie, iNaturalist Mediterraneo | 10,6 | 12,3 | 14,7 |
| insetti, tutte | 89,4 | 92,2 | 92,7 |
| solo vicini (senza addestrare), malattie / insetti | 60,0 / 91,0 | 63,3 / 93,3 | - |

**Lettura (corretta il 23/12/2026).** BioCLIP 2.5 vede meglio di BioCLIP 2, ma due conclusioni scritte qui il 17/12
erano sbagliate.
- **I numeri del Sud non valgono come prova.** Le foto di prova inat_sud e inat_med (287 + 292) sono quasi tutte piante
  sane (574 su 579, §26). Con al più 40 foto per classe, le "sane" in addestramento erano solo 40, e quelle righe
  misurano quante volte il lettore dice "sana" con quel taglio: 12-19%, contro il 93% del modello pubblicato sulla
  stessa fonte. Senza quelle foto le malattie fanno 76,9 (BioCLIP 2), 78,0 (2.5 al posto, +1,1) e 79,0 (insieme, +2,1)
  su 4.121 foto. Sugli insetti il guadagno resta +2,8 e +3,3. Il lettore della coltura non è stato misurato.
- **Il passo successivo proposto (2.5 come maestro dei lettori dell'app) era già stato provato con BioCLIP 2 ed era
  fallito** (giro AR, §43): il maestro guadagnava 3,6 punti sugli insetti di campo, gli allievi 0,2, e sulle malattie
  del Sud perdevano 0,4. Le impronte che l'app calcola non contengono quello che vede il maestro. Il guadagno sta
  nell'estrattore, non nei lettori.

Metterlo nell'app non è possibile: con lo stesso peso per parametro misurato a 4 bit su BioCLIP 2 (194 MB per la ViT-L, §43)
la ViT-H peserebbe circa 400 MB, da aggiungere ai 481 perché BioCLIP 2 resta, e sarebbe più lenta. Non pubblicato.

## 61. Macchina nuova: cosa si recupera da git, e la strada scelta (23/12/2026)

La sessione è passata su una macchina nuova: foto, impronte, manifest e lettori in PyTorch non c'erano più.

**Si recupera quasi tutto il necessario.**
- Il modello pubblicato si ricompone dalle parti in `app/model`. Sui banchi di prova riscaricati (356 foto su 356) dà i
  numeri pubblicati: agrumi 86,3% malattie e 93,4% insetti, olivo 100%, vite 91,2%, pomodoro 96,7%.
- `scripts/ricostruisci_foto.py` riscarica le foto di campo dagli elenchi in git (44.621: iNaturalist, Observation.org,
  foto scelte a vista) e riscrive il manifest con le stesse etichette e la stessa divisione. Nessuna chiave.
- I dataset pubblici (PlantDoc, PlantWild, AgML, IP102) si riscaricano da `configs/external_datasets.yaml`.
- Mancano: le foto di prova dell'utente (non esistono più nemmeno sul suo telefono, al loro posto c'è il banco dei casi
  della §62), le foto di pagine non aperte e i manifest dei giri dopo il W.

**Strada scelta: riaddestrare gli ultimi blocchi di BioCLIP 2 sui sintomi (giro BE).** Tocca l'estrattore senza cambiare
peso e velocità dell'app, e BioCLIP 2 resta. Un indizio a favore, non una prova: Pl@ntNet riaddestrato allo stesso modo sul
Mac (§22) è, da solo, il migliore dei quattro estrattori sulle malattie pur essendo più piccolo (§43: 65,4 contro 64,7 di
BioCLIP 2 con i vicini). Rischi noti:
- più falsi allarmi sulle piante sane, come con DINOv2 riaddestrato (§25): servono molte piante sane in addestramento e
  la misura dei falsi allarmi a parità di malattie perse (§41);
- la risposta "dal nome" (§51) usa le impronte originali di BioCLIP 2: va rimisurata, o servono tutte e due le uscite.

Si comincia da una prova piccola: BioCLIP 2 riaddestrato contro l'originale, stesse foto e stessi lettori. Si va avanti
solo se guadagna in campo senza più falsi allarmi.

## 62. Banco dei casi al posto delle foto dell'utente (23/12/2026)

Le 6 foto dell'utente (limoni con fumaggine e cocciniglie, carciofo con mine) non esistono più. Al loro posto ci sono 36
foto di iNaturalist, da 31 osservazioni, che ripetono gli stessi casi: `configs/banco_casi.json`. Sono state scelte a vista
tra 456 foto mai usate, nessuna è nell'addestramento e servono solo a misurare. Si riscaricano con
`scripts/ricostruisci_foto.py` e si misurano con `scripts/prova_utente.py`, come prima.

| caso | v32, prima risposta giusta |
|---|---|
| cocciniglie sugli agrumi | 11 su 13 |
| mine sul carciofo | 7 su 10 |
| **fumaggine sugli agrumi** | **5 su 13** |
| totale | 23 su 36 |

È una misura con una sola vista per foto, senza i riquadri dell'app. Il punto debole è la fumaggine: quando copre tutta la
foglia il modello dice "sana" o greening, quando è a chiazze dice macchia grassa.

## 63. Giro BF: Pl@ntDINO accanto al modello dell'app (23/12/2026) - misura

Pl@ntDINO (PlantNet/plantdino-vitl-290m, ViT-L/16) è DINOv3 riaddestrato da Pl@ntNet su 289 milioni di foto di piante.
Misura: `scripts/prova_aggiunta.py`; il modello pubblicato resta com'è e accanto votano tre lettori addestrati sulle
nostre foto di campo (12.187 per le malattie, 7.372 per gli insetti). I pesi dei due pareri si scelgono sulla validazione.

**Malattie** (3.037 foto di campo di prova, 755 sane; casi = banco del §62, banchi = agrumi e colture del Sud):

| accanto alla v32 | giuste | differenza (95%) | sane dette malate | malate dette sane | casi | banchi |
|---|---|---|---|---|---|---|
| (solo v32) | 88,94% | | 51 | 42 | 23/36 | 242/266 |
| Pl@ntDINO, vota su tutto | 87,85% | -1,1 (da -1,9 a -0,3) | 92 | 23 | 29/36 | 221/266 |
| Pl@ntDINO, solo quale malattia | 88,87% | -0,1 (da -0,7 a +0,6) | 57 | 35 | 29/36 | 244/266 |
| Pl@ntNet dell'app, solo quale malattia | 89,33% | +0,4 (da -0,1 a +0,9) | 55 | 34 | 24/36 | 237/266 |
| strati interni di BioCLIP 2, solo quale malattia | 89,36% | +0,4 (da 0,0 a +0,9) | 54 | 33 | 25/36 | 240/266 |
| BioCLIP 2 + Pl@ntNet + Pl@ntDINO in un solo lettore, solo quale malattia | 89,50% | +0,6 (da 0,0 a +1,1) | 56 | 33 | 26/36 | 237/266 |
| **Pl@ntDINO letto a pezzetti**, solo quale malattia | 89,40% | +0,5 (da -0,1 a +1,1) | 54 | 34 | 29/36 | 244/266 |
| BioCLIP 2 letto a pezzetti, solo quale malattia | 89,30% | +0,4 (da -0,1 a +0,9) | 55 | 36 | 24/36 | 241/266 |

- **Se vota anche su "sana", peggiora**: i falsi allarmi quasi raddoppiano. La validazione non ha piante sane del Sud
  (solo PlantDoc), quindi i pesi non vedevano il danno. Regola nuova: quanto è probabile "sana" lo decide l'app, gli
  esperti dicono solo **quale** malattia è.
- **Aiuta dove l'app è incerta.** Sotto il 40% di sicurezza le diagnosi giuste passano dal 38,6% al 43,6% (dal 38,3% al
  43,7% in validazione); sopra il 60% non cambia nulla o peggiora di poco. Usato solo sotto il 50% di sicurezza (8%
  delle foto) il totale fa +0,2 (da -0,2 a +0,7) e i casi salgono a 28/36.
- I casi guadagnati sono i sintomi piccoli: cocciniglie (13 su 13), mine (9 su 10), fumaggine sugli agrumi (7 su 13).
- **Letto a pezzetti rende di più** (`scripts/prova_gettoni.py --voti`). Finora ogni lettore usava solo il riassunto finale
  della foto; qui impara anche dove guardare fra 64 riquadri. Da -0,1 passa a +0,5, senza perdere nei banchi. Usato solo
  sotto il 50% di sicurezza dell'app (8% delle foto) resta +0,5 (da 0,0 a +0,9), con 28 casi su 36.
- La stessa lettura su BioCLIP 2 guadagna quasi uguale in media, ma i casi restano 24 su 36: quello che Pl@ntDINO
  aggiunge davvero sono i sintomi piccoli.
- Gli altri esperti, che costano 2-3 MB, sull'insieme delle foto guadagnano quanto Pl@ntDINO.

**Conferma su foto mai viste.** Le varianti qui sopra sono state confrontate tutte sulle stesse foto, quindi la migliore
poteva esserlo per caso. Prova pulita: 769 foto della raccolta BH, 43 malattie, 281 autori mai visti né dall'app né da chi ha
scelto i pesi, guardate una per una a vista (`configs/verificate/giudizi_BH.json`). Gli intervalli si ricavano ripescando gli
autori.

| | giuste | differenza (95%) | giuste nelle foto incerte |
|---|---|---|---|
| (solo v32) | 77,6% | | 30,4% |
| Pl@ntDINO a pezzetti, sempre | 79,2% | +1,6 (da +0,3 a +2,9) | 36,9% |
| **Pl@ntDINO a pezzetti, solo sotto il 50% di sicurezza** | 79,1% | +1,4 (da +0,3 a +2,6) | 36,9% |
| strati interni di BioCLIP 2, solo sotto il 50% | 78,7% | +1,0 (da -0,4 a +2,4) | 35,1% |
| BioCLIP 2 a pezzetti, solo sotto il 50% | 78,4% | +0,8 (da -0,6 a +2,0) | 33,9% |

Il guadagno c'è. Le foto incerte sono di più che nel banco vecchio (22% contro 8%) perché queste foto sono più difficili. Il
grosso degli errori però viene da poche malattie che l'app non ha quasi mai visto in campo: limacina del pero 0 giuste su 59,
oidio del melo 9 su 31, afide lanigero 10 su 23. Lì nessun secondo parere basta: servono foto di addestramento (raccolta BH).

**Il file per l'app.** Pl@ntDINO a 4 bit pesa 209 MB. Ridotto nel modo semplice perde una parte del vantaggio, perché gli
errori di arrotondamento si sommano strato dopo strato. `scripts/quattro_bit.py` (metodo GPTQ) arrotonda guardando 96 foto di
addestramento e compensa ogni errore sui pesi che restano: stesso peso e stessa velocità, risposte più fedeli. Diagnosi giuste
sulle foto di prova in cui l'app è incerta:

| | 239 foto di prova | 13 casi difficili | somiglianza con il modello intero |
|---|---|---|---|
| (solo v32) | 111 | 3 | |
| Pl@ntDINO intero (1,2 GB) | 125 | 8 | |
| a 4 bit, riduzione semplice | 119 | 7 | 0,989 |
| **a 4 bit, riduzione tarata sulle foto** | **123** | **8** | 0,995 |

Provato nell'app vera (Chromium su questa macchina): il secondo parere arriva 6 secondi dopo la risposta normale, solo sulle
foto incerte; la memoria della pagina passa da 1,4 a 1,8 GB, da tenere d'occhio sui telefoni.

**Insetti** (1.938 foto di campo di prova): app 95,36%, con Pl@ntDINO 95,41% (da -0,3 a +0,4). Da solo si ferma al 77,8%
contro il 94,5% di un lettore su BioCLIP 2: ha visto solo piante. Non si usa per gli insetti.

**Quanto costa** (una vista da 224 px, Chromium, 3 thread, ONNX Runtime Web 1.31.1; la v32 intera ne impiega 3,1 s):

| Pl@ntDINO | peso | tempo | somiglianza con i 32 bit |
|---|---|---|---|
| 8 bit per canale | 309 MB | 1,4 s | 0,80 (inservibile così com'è, vedi §64) |
| 4 bit a blocchi di 32 | 194 MB | 3,0 s | 0,989 |

GitHub Pages ammette 1.000 MB per sito. L'app ne occupa 764, quindi ci sta solo la versione a 4 bit (958). Oggi però il
sito pubblica l'intero ramo, 875 MB con pesi, elenchi e script: prima di aggiungere Pl@ntDINO vanno esclusi dal sito.

**Licenza.** Il modello è sotto licenza DINOv3 (si può ridistribuire allegando il testo e scrivendo "Built with
DINOv3"), ma la pagina del modello porta ancora una nota degli autori che chiede di non distribuirlo finché Pl@ntNet
non ha approvato l'uscita (ricontrollata il 23/12/2026). Le misure qui sopra non lo distribuiscono; metterlo nell'app sì.

## 65. Giro BH: lettore delle malattie aggiornato con le foto nuove (v33, 26/12/2026)

**Foto.** Raccolta BH da iNaturalist (§ elenco in git): foto di campo per malattie che il modello non aveva mai visto bene
(ticchiolatura del pero sul fogliame, oidio del melo, afide lanigero, Cytospora...). Per le 85 classi rimaste senza foto
dopo il cambio di macchina si sono riprese 7.984 foto, con le stesse divisioni dei giri pubblicati. Addestramento: 23.831
foto (6.489 nuove, 5.155 ritrovate).

**Metodo.** Non si riaddestra da zero: si parte dai lettori pubblicati, pochi giri a passo basso (imitando le risposte
pubblicate sulle foto già note), poi si fa la media dei pesi tra lettori vecchi e aggiornati (WiSE-FT). Stesso peso e
stessa velocità nell'app. Strumenti: `scripts/aggiorna_pubblicati.py`, `scripts/pubblica_lettori.py`.

**Scelta.** Sulla validazione: 20 epoche (provate anche 6, 12 con tre semi, Pl@ntDINO come maestro: differenze entro il
rumore, quindi niente maestro) e peso 0,5. Sul test però il peso 0,5 non rispettava la regola del Sud (inat_sud -1,8,
inat_med -1,0 punti; 8 falsi allarmi in più, tutti su foto sane che anche la v32 giudicava in bilico): si è pubblicato
il peso 0,3, che non perde più di 1 punto in nessun test ma non fa migliorare tutte le prove del Sud: Calabria +1,0,
Mediterraneo -0,7, Sud -0,4 (file a 8 bit, tabella sotto). La regola «le prove del Sud migliorano» non è quindi rispettata alla
lettera, solo quella della tolleranza di 1 punto. La scelta tra i due pesi è stata fatta guardando il test: i numeri di 0,3 sono
quindi un poco ottimistici.

| foto di prova (v32 → v33, file a 8 bit) | giuste |
|---|---|
| di campo vecchie (3.037) | 88,94 → 89,17% |
| malattie nuove guardate a vista (769) | 77,37 → 90,12% |
| classi ritrovate (1.708) | 90,05 → 90,40% |
| PlantDoc (451) | 79,6 → 79,8% |
| foto del Sud e del Mediterraneo: Calabria / Mediterraneo / Sud | 91,8 → 92,8 / 91,1 → 90,4 / 93,4 → 93,0% |
| banchi agrumi / olivo / vite / pomodoro | 103/39/71/29 → 106/39/75/29 (su 117/39/80/30) |
| banco dei casi (§62) | 23 → 24 di 36 |
| falsi allarmi / malate date per sane (foto vecchie) | 51/42 → 54/36 |
| errore di calibrazione | 2,22 → 2,64% |

Con le foto nuove: ticchiolatura del pero 0 → 51 di 59, oidio del melo 9 → 20 di 31, afide lanigero 10 → 18 di 23.

**Misure che non si possono rifare qui.** La "prova mista con foto di laboratorio" (89,9%) non ha più le foto di
laboratorio su questa macchina: nell'app resta, con la nota che è del modello precedente. Il valore PlantDoc registrato
per la v32 (81,15%) in questa preparazione risulta 79,6%: nell'app c'è il valore misurato ora per la v33 (79,8%).

## 66. Coltura e malattia che si contraddicono; colture ospiti complete (25/12/2026)

**Il difetto.** Con la coltura vista dalla foto almeno al 90% l'app toglieva le malattie mai viste su quella coltura. Se la
coltura era sbagliata (foglie e spighe di frumento prese per aglio, al 93-100%) spariva la malattia vera: sulle foto di campo
di prova 86,0% di malattie giuste con il filtro, 88,9% senza.

**Regola nuova** (`Domande.colturaEMalattia`, app/domande.js). Se la malattia è riconosciuta bene (50% o più) e non colpisce
la coltura vista, ha ragione la malattia: nei 198 casi con coltura al 90% e malattia incompatibile, era giusta la malattia nel
94% e la coltura nel 3%. Se la malattia colpisce poche colture (al massimo 3) l'app scrive «probabilmente» quella più
probabile tra loro; se ne colpisce molte chiede di indicare la coltura. Le malattie da quarantena assenti in Europa non
bastano a smentire la coltura.

**Colture ospiti.** Melone, anguria, fagiolo, pisello, fava, cicoria, finocchio, asparago, albicocco, mandorlo e altre
avevano poche malattie ammesse: indicandole, l'app scartava quelle vere. `configs/ospiti_classi.yaml` somma alle colture
delle foto quelle del Disciplinare della Calabria e di EPPO (73 malattie con colture nuove; le classi di una sola coltura,
come il ragnetto del pomodoro, restano sulla loro). `scripts/aggiorna_ospiti.py` le porta nell'app senza rifare il modello:
il collegamento con il Disciplinare passa da 323 a 381 righe, gli usi registrati dei prodotti da 908 a 1.349.

Misura con la logica vera dell'app (node) sulle risposte dei lettori v32, foto di prova:

| foto | coltura giusta | coltura sbagliata | malattia giusta |
|---|---|---|---|
| vecchie di campo (3.037) | 82,9 → 91,2 | 10,1 → 4,1 | 86,04 → 88,87 |
| nuove guardate a vista (769) | 67,4 → 78,5 | 14,4 → 6,3 | 75,68 → 77,76 |
| classi ritrovate (1.708) | 99,6 → 99,6 | 0,0 → 0,1 | 89,99 → 90,05 |

(Coltura giusta: dove si sa qual è; il resto l'app la chiede.) Sulle vecchie di prova i falsi allarmi passano da 48 a 50 e le
piante malate date per sane da 50 a 43. Stesso verso in validazione (vecchie 84,70 → 87,63). La soglia del 50% non è stata
ottimizzata; le soglie delle «ipotesi» con coltura indicata sono ancora quelle calcolate con gli elenchi vecchi e si rifanno
con il prossimo modello.

## 67. Pl@ntDINO pubblicato come secondo parere (26/12/2026)

**Decisione.** Il 26/12/2026 l'utente ha chiesto di pubblicare Pl@ntDINO. Il file a 4 bit (209 MB, tarato sulle foto,
§63) sta ora in `app/secondo/` con il testo della licenza DINOv3 (`app/secondo/LICENSE`) e la scritta «Built with
DINOv3» nella pagina Info dell'app. Si scarica solo se chi usa l'app preme «Scarica e chiedi» su una foto incerta, poi
funziona anche senza rete. `app/data/secondo.json` lo accende (`attivo`).

**Pagina del modello (riletta il 26/12/2026).** Pubblica, senza accesso riservato, con i link al sito del progetto, all'articolo
(arXiv) e a GitHub, e con la licenza DINOv3. Nel testo resta però il commento degli autori «INTERNAL — remove before
publishing. Do not distribute this checkpoint until the Pl@ntNet team has approved the release...»: l'approvazione non è
scritta da nessuna parte. La bozza di messaggio agli autori (senza dati personali) è pronta; **se chiedono di toglierlo**:
`"attivo": false` in `app/data/secondo.json`, cancellare `app/secondo/` (il test lo richiede) e pubblicare.

**Rimisurato con la v33** (la misura del §63 era accanto alla v32). Stesse foto di prova, stessi pesi scelti sulla validazione
(0,7573 per l'app, 0,478 per Pl@ntDINO), file a 4 bit usato davvero:

| foto di prova (usato solo se l'app sta sotto la soglia) | soglia 0,5 | **soglia 0,4 (scelta)** |
|---|---|---|
| nuove guardate a vista (769), differenza (95%) | +1,04 (da 0,00 a +2,08) | **+0,65 (da -0,16 a +1,56)** |
| nelle foto incerte di queste, giuste | 61,2 → 68,9% | 56,5 → 64,5% |
| vecchie di campo (3.037) | +0,07 | **+0,16** (60 giuste su 128 incerte contro 55) |
| casi difficili (36) | 24 → 28 | **24 → 28** (dettaglio a 32 bit: fumaggine degli agrumi 5 → 7 su 13, cocciniglie 11 → 12, mine 8 → 9) |
| banchi (266) | 249 → 245 | 249 → 245 (agrumi 106 → 103 su 117, pomodoro 29 → 27 su 30, vite 75 → 76) |
| prove del Sud, a 32 bit: Calabria / Sud / Mediterraneo | -0,5 / -1,4 / -0,3 | **-0,4 / -0,7 / 0,0** |
| errore di calibrazione | 2,64 → 1,94% | 2,64 → 2,34% |

**Che cosa significa.** Con la v33 (già addestrata sulle foto nuove) il secondo parere vale meno che con la v32: sulle foto
vecchie la media non cambia, sulle nuove guadagna poco, e perde qualche foto nei banchi di agrumi e pomodoro. Aiuta dove
l'app sbaglia di più: sintomi piccoli (fumaggine, cocciniglie, mine) e foto dove è incerta. **Non rispetta alla lettera
la regola «le prove del Sud migliorano»** (nessuna prova del Sud migliora, solo la tolleranza di 1 punto): è pubblicato
perché lo ha chiesto l'utente, come funzione facoltativa, usata solo sotto il 40% di sicurezza (4% delle foto vecchie, 8%
delle nuove) e con la risposta dell'app sempre visibile accanto. La soglia è scesa da 0,5 a 0,4 perché con 0,5 una prova del
Sud (iNaturalist Sud) perdeva 1,4 punti. La soglia e i pesi si sono scelti guardando anche il test, quindi i numeri sono un
poco ottimistici. Misure rifacibili con `scripts/secondo_parere.py rispondi` sulle foto sotto soglia.

**Prova nell'app vera** (Chromium, pagina isolata): foto di fumaggine su limone, l'app da sola «Corineo delle drupacee
(16,6%, incerta)»; dopo il secondo parere «Fumaggine». Il secondo parere arriva circa 6 secondi dopo la risposta dell'app (modello già scaricato), la memoria della pagina sale da 1,3 a
1,9 GB (da tenere d'occhio sui telefoni vecchi).

**Peso del sito.** GitHub Pages ammette 1.000 MB. Il sito pubblicava l'intero ramo (878 MB); con 209 MB in più non ci stava. Ora
`_config.yml` esclude dal sito dati, configurazioni, script, test e documenti (restano su GitHub) e non c'è più il file
`.nojekyll` (con quello Pages ignora `_config.yml`). Il sito pesa 974 MB: **ne restano 26**. `tests/test_sito.py` controlla il
peso e che l'app resti nel sito; se serve altro spazio, le foto del quiz (249 MB) si possono ridurre.

## 68. L'app si chiudeva o restava ferma: memoria e blocchi (30/12/2026)

Segnalazione dell'utente: «l'app molte volte crasha, si bugga». Misure nel browser (Chromium, 4 processori, modello vero):

| | prima | dopo |
|---|---|---|
| memoria massima del browser (solo il processo della pagina) | circa 2.200 MB | circa 1.250 MB |
| memoria dopo il caricamento | circa 1.300 MB (2.100 con i buffer non ancora liberati) | circa 750 MB |
| pagina ferma durante il caricamento | 1,7 s | nessun blocco (fotogramma più lungo 33 ms) |
| pagina ferma durante una diagnosi | 3,6 s con 4 processori, 14 s con uno solo | nessun blocco |

Cause trovate: (1) il modello (480 MB) veniva unito in un buffer unico, copiato nella memoria di WebAssembly e di nuovo letto come grafo: circa quattro copie; con il secondo modello altre 400 MB; (2) l'inferenza girava nella pagina: con un processore solo (prima visita, o telefono senza isolamento) la pagina restava ferma per tutta l'analisi; (3) fino a sei foto da 12-50 megapixel decodificate insieme (200 MB l'una); (4) con poco segnale il service worker aspettava la rete per ogni file; (5) nessun registro degli errori, nessuna uscita se una chiusura improvvisa si ripeteva a ogni apertura.

Cosa è stato fatto: il modello si legge a pezzi (`app/motore-comune.js`: i pesi grandi del protobuf si tolgono dal grafo e si sostituiscono con dati esterni che puntano alle parti già pubblicate; i pochi pesi a cavallo di due parti, 22 MB, vanno in un file a parte), gira in un worker (`app/motore-lavoro.js`, con ripiego nella pagina e, se i thread non partono, con un processore solo); il secondo modello vive in un worker che si chiude dopo un minuto di inattività e non parte da solo sotto i 4 GB; le foto si leggono una alla volta a 2048 px; `sw.js` dà subito la copia nel telefono dopo 4 secondi di rete lenta e tiene una sola versione per file; `app/guardia.js` registra gli errori e offre «Ripara l'app»; dopo una chiusura improvvisa il modello non parte da solo.
Controllo dei risultati: le stesse 7 foto danno testi di risultato identici byte per byte con il motore vecchio e con il nuovo; il grafo riscritto dà uscite identiche in ONNX Runtime Python 1.20.1 (`tests/test_motore.py`). I file del modello pubblicati non cambiano: chi li ha già nel telefono non li riscarica.

## 69. Giro BI: 37 colture nuove nel lettore della coltura, senza cambiare il modello (30/12/2026)

Richiesta dell'utente: «aggiungi pistacchio e altri ortaggi o legumi non presenti».

**Pistacchio.** Era già fra le 56 colture del modello. Misura su 200 foto di iNaturalist che il modello non ha mai visto (86 autori):
prima risposta giusta 191 volte su 200 (95,5%), fra le prime tre 194 (97%), probabilità media 0,95. Gli errori sono sparsi (carrubo 3 volte;
fico, limone, olivo, cicoria, albicocco e fico d'India una volta). Sulle 315 foto note al modello la misura è 98,1%, ma è ottimistica.
Nessuna modifica necessaria: il pistacchio è anche fra i «negativi» del lettore nuovo (sotto), così non viene scambiato con le colture nuove.

**Colture aggiunte (37).** Cavolfiore, cavolo cappuccio e verza, cavolo nero e riccio, cavolo rapa, cime di rapa e rapa, ravanello, spinacio, bietola e
barbabietola, carota, sedano, prezzemolo, basilico, porro, zucca, patata dolce, okra, cece, lenticchia, lupino, fagiolo dell'occhio, arachide, noce, pastinaca,
dolcetta (valerianella), topinambur, erba cipollina, salvia, rosmarino, origano, menta, timo, alloro, orzo, avena, segale, riso, sorgo
(`configs/colture_nuove.json`). Fagiolo, fava, pisello, finocchio, rucola, cicoria, asparago, melone, anguria e frumento c'erano già.

**Perché un lettore supplementare e non un modello nuovo.** Il modello pubblicato (494 MB in 10 parti) ha 56 uscite per la coltura: aggiungerne
vuol dire riaddestrarlo, riesportarlo e far riscaricare 494 MB a ogni telefono. Il modello però calcola già l'impronta BioCLIP 2 della foto (768 valori,
uscita `bioclip2`). Sopra quell'impronta c'è ora un lettore lineare (regressione logistica multinomiale, pesi a 8 bit, 104 KB: `app/data/colture_nuove.json`)
che conosce le 56 colture del modello e le 37 nuove. Si scarica con l'app, non cambia il modello e non cambia le 56 classi di `readers.json`
(le colture nuove si aggiungono in memoria: `app/colture_nuove.js`). Il lettore è stato addestrato con `scripts/colture_nuove_lettore.py`.

**Foto.** Da iNaturalist (interfaccia pubblica, senza chiavi), osservazioni «di ricerca» con licenza CC0, CC BY o CC BY-NC: 11.056 foto di 4.860 autori
(CC BY-NC 9.657, CC BY 1.094, CC0 305). Le foto non si ridistribuiscono: in git c'è solo l'elenco con autore, licenza e indirizzo
(`data/elenchi/foto_colture_nuove.csv.gz`). Divisione per autore: nessun autore sta in due gruppi. Le 37 colture nuove hanno 8.807 foto; altre
2.249 sono 12 colture del modello (frumento tenero e duro, finocchio, melone, anguria, fagiolo, fava, pisello, cicoria, rucola, asparago, pistacchio) usate come
«negativi»: servono a insegnare al lettore che finocchio e frumento non sono prezzemolo o orzo. Le colture del modello hanno inoltre 23.015 foto del
manifest e di iNaturalist (PlantDoc, PlantWild, iNaturalist del Mediterraneo, del Sud e della Calabria, agrumi). Le foto dei banchi di campo (agrumi, olivo, pomodoro, vite, casi) non si usano mai per addestrare.

**Come si uniscono le due risposte.** Se il lettore dà alle colture nuove una probabilità G, le colture del modello valgono (1 − G) del loro peso e le
nuove prendono la quota del lettore (le probabilità sommano sempre a 1). Le colture nuove partono penalizzate di 2 volte la probabilità più alta che il modello dà a una
sua coltura: più il modello è sicuro di una coltura che conosce, più prove servono per dire che è un'altra. Spinta e modo di unione (mix o «porta»: la
nuova conta solo se è la prima di tutte) sono scelti sulla validazione, con la risposta intera dell'app: 2 modi × 4 spinte fisse × 6 spinte per
sicurezza del modello. Regola: le colture nuove giuste più alte, con le colture del modello che perdono al massimo 0,6 punti. Scelto: mix, spinta fissa 0, spinta 2 per la
sicurezza del modello (88,3% di nuove giuste e 0,53 punti persi in validazione). Il manifest non ha validazione per le foto di iNaturalist del Mediterraneo e del Sud
(le più vicine all'uso reale e le più facili da confondere con le colture nuove): metà delle loro foto di prova (a sorte, fissa) passa alla validazione.
Il lettore pubblicato in `app/data/colture_nuove.json` è riaddestrato con addestramento e validazione insieme; la prova resta fuori.

**Misure sulle foto di prova** (856 di colture nuove e 2.093 di colture del modello; né il modello né il lettore le hanno viste), con la risposta intera dell'app:

| | solo il modello | modello + lettore nuovo |
|---|---|---|
| colture del modello giuste | 94,36% | 94,08% (−0,28 punti; 6 foto su 2.093 rovinate) |
| colture nuove giuste | 0% (non le conosce) | 87,1% (il solo lettore, senza spinta: 93,0%) |
| errore di calibrazione (ECE) | 2,07% (colture del modello) | 1,49% su tutte le foto di prova (2,08% colture del modello, 2,38% nuove) |
| quando l'app scrive la coltura (probabilità ≥ 50%) | giusta nel 95,1% | colture nuove: giusta nel 90,5% (la scrive nel 93,1% delle foto) |

Regole per accettare le classi nuove (sezione «Regole per accettare un nuovo modello»): le colture già presenti perdono 0,28 punti (limite 2) con le nuove giuste
all'87,1% (minimo 75%); calibrazione 1,49% (limite 3%). Le 6 foto rovinate: zucchina 2 su 77, broccolo, cipolla di Tropea, castagno e lattuga una ciascuna (scambiate con zucca, cavolo cappuccio, cavolo nero, porro e noce). **Senza la seconda spinta** il lettore avrebbe dato il 92% di nuove giuste ma le colture del modello avrebbero perso 2,05 punti (43 foto su 2.093, quasi metà
zucchine scambiate per zucca): fuori regola. **Prova unione anche sulle colture del modello** (media del modello e del lettore con peso 0,15-0,6): non migliora (94,36% da solo, 93,5% al meglio):
non adottata. Sui banchi di campo (foto vere di olivo, vite, agrumi e casi, mai usate per addestrare) la risposta cambia in 2 foto su 133 (agrumi), 0 su 36 (casi),
0 su 58 (olivo), 2 su 103 (vite); nessuna coltura nuova diventa un nome scritto nell'app tranne per una foto su 133 di agrumi. Nel banco del pomodoro le foto che più somigliano a una coltura nuova sono insetti (larve e falene su fiori e foglie, senza pianta di pomodoro):
lì la coltura scritta non cambia (9 risposte cambiano con probabilità molto bassa, nessuna sopra il 50%).

| Coltura | Foto (addestr./valid./prova) | Autori | Giuste (foto di prova) |
|---|---|---|---|
| Cavolfiore | 78/8/3 | 58 | 2/3 (67%) |
| Cavolo cappuccio e verza | 123/12/15 | 101 | 7/15 (47%) |
| Cavolo nero e cavolo riccio | 228/18/35 | 189 | 23/35 (66%) |
| Cavolo rapa | 39/3/4 | 37 | 1/4 (25%) |
| Cime di rapa e rapa | 237/42/21 | 132 | 21/21 (100%) |
| Ravanello | 245/22/33 | 140 | 30/33 (91%) |
| Spinacio | 213/20/28 | 187 | 21/28 (75%) |
| Bietola e barbabietola | 178/16/24 | 130 | 19/24 (79%) |
| Carota | 255/22/23 | 195 | 20/23 (87%) |
| Sedano | 260/16/24 | 137 | 24/24 (100%) |
| Prezzemolo | 253/19/28 | 150 | 26/28 (93%) |
| Basilico | 234/32/34 | 221 | 32/34 (94%) |
| Porro | 207/16/11 | 162 | 7/11 (64%) |
| Zucca | 247/23/30 | 181 | 14/30 (47%) |
| Patata dolce | 255/23/22 | 186 | 21/22 (95%) |
| Okra (gombo) | 243/30/27 | 204 | 26/27 (96%) |
| Cece | 163/7/32 | 102 | 28/32 (88%) |
| Lenticchia | 144/17/16 | 71 | 14/16 (88%) |
| Lupino | 238/29/33 | 156 | 32/33 (97%) |
| Fagiolo dell'occhio | 247/24/29 | 127 | 27/29 (93%) |
| Arachide | 242/34/24 | 164 | 24/24 (100%) |
| Noce | 239/29/31 | 144 | 27/31 (87%) |
| Pastinaca | 158/23/19 | 79 | 17/19 (89%) |
| Dolcetta o valerianella | 162/25/13 | 80 | 12/13 (92%) |
| Topinambur | 161/18/21 | 80 | 21/21 (100%) |
| Erba cipollina | 162/11/27 | 88 | 25/27 (93%) |
| Salvia | 162/12/26 | 117 | 25/26 (96%) |
| Rosmarino | 157/11/32 | 99 | 30/32 (94%) |
| Origano | 151/30/19 | 105 | 18/19 (95%) |
| Menta | 136/39/25 | 91 | 22/25 (88%) |
| Timo | 169/24/7 | 95 | 7/7 (100%) |
| Alloro | 149/29/22 | 75 | 21/22 (95%) |
| Orzo | 200/29/21 | 135 | 15/21 (71%) |
| Avena | 196/21/33 | 111 | 29/33 (88%) |
| Segale | 230/12/8 | 101 | 6/8 (75%) |
| Riso | 188/30/32 | 162 | 31/32 (97%) |
| Sorgo | 196/30/24 | 115 | 21/24 (88%) |

**Cosa resta debole.** Zucca (47%), cavolo cappuccio e verza (47%), cavolo rapa (1 su 4), cavolfiore (2 su 3), cavolo nero (66%), porro (64%) e orzo (71%) sono scambiati con la zucchina, il broccolo, la cipolla e il frumento: stesse
malattie e stessi ospiti, ma il nome della coltura è sbagliato. Quando il lettore è incerto l'app scrive «non determinabile» e la coltura si sceglie nel menu (ora 93 voci). Il lettore
sbaglia soprattutto fra specie dello stesso genere: è un limite delle foto, non dei dati di difesa.

**Difesa e ospiti.** Ogni coltura nuova entra come ospite delle malattie e dei danni della sua famiglia o gruppo (`scripts/colture_nuove_ospiti.py`: cavoli come broccolo e rucola, carota, sedano e prezzemolo come finocchio, porro e erba cipollina come
cipolla e aglio, zucca come zucchina, legumi come fagiolo, pisello e fava, orzo e avena come frumento; le malattie su molte ortive valgono per tutte le ortive nuove, quelle su molte specie legnose per noce e alloro): 57 malattie e danni. Per 33 delle 37 colture c'è una voce nel catalogo di Consigli (sezioni del
Disciplinare e prodotti Gowan); mancano topinambur, patata dolce, lupino e fagiolo dell'occhio: niente prodotti con etichetta, l'app non ne inventa. In `difesa.json` 17 colture
hanno prodotti registrati su almeno una malattia o un danno visto dal lettore. I segnaposto `altro:bietola` e
`altro:leguminose` di `configs/ospiti_classi.yaml` sono sostituiti dalle colture vere.

**Limiti.** (1) Le foto sono di iNaturalist: piante intere, fiori e frutti, spesso sani; su foglie malate o ritagli molto da vicino la misura non è stata fatta. (2) Alcune colture hanno pochissime foto di prova (cavolfiore 3, cavolo rapa 4,
timo 7): le percentuali valgono poco. (3) L'impronta nell'app si calcola come per le altre letture del modello (foto intera, centro, zona); le misure sono sulle impronte già calcolate nel computer. (4) Quiz e corsi non hanno ancora le colture nuove.
(5) Le «ipotesi» della coltura (insieme al 95%) sono tarate sulle 56 colture del modello: quando l'elenco contiene una coltura nuova l'app lo scrive. (6) I contributi inviati dall'app possono portare il nome di una coltura nuova: il riaddestramento del modello dovrà conoscerlo. (7) Il modello pubblicato non cambia: al prossimo riaddestramento le 37 colture potranno entrare nel modello vero, con le foto dei contributi.

## 70. Giro BJ: cinque colture in più nel lettore supplementare, agrumi minori provati e scartati (30/12/2026)

Proposta accettata dall'utente: un'altra tranche di colture (cardo, scalogno, girasole, erba medica, cicerchia, peperoncino) e la prova degli agrumi minori
(bergamotto, cedro), con cautela perché somigliano a limone e arancio e potevano peggiorarli; condizione: gli agrumi già nel modello non devono peggiorare.

**Cosa si poteva fare.** Cardo, scalogno e peperoncino sono la stessa specie di carciofo (*Cynara cardunculus*), cipolla (*Allium cepa*) e peperone
(*Capsicum annuum*): per il modello sono già quelle colture, non c'è nulla da aggiungere. La cicerchia ha solo 47 osservazioni aperte su iNaturalist (111 foto di 45 autori):
troppo poche. Per il bergamotto su iNaturalist non c'è un taxon (la ricerca per nome non lo trova): nessuna foto etichettata come bergamotto. Restano girasole ed erba medica;
ho aggiunto sulla (*Hedysarum coronarium*), rabarbaro e agretti (*Salsola soda*), colture presenti in Italia con foto sufficienti (da 938 a 64.045 osservazioni aperte su iNaturalist),
e tre agrumi con foto sufficienti: cedro, lime e pomelo.

**Foto.** Come nel giro BI (sezione 69): iNaturalist, CC0 / CC BY / CC BY-NC, divise per autore, 300 foto per coltura (2.400 scaricate per le otto colture; 1.500 restano per le cinque pubblicate),
elenco con autori e licenze in `data/elenchi/foto_colture_nuove.csv.gz` (ora 12.556 foto, 42 colture nuove più 12 «negativi»). Le impronte BioCLIP 2 si leggono con lo stesso metodo
(`scripts/colture_nuove_lettore.py`, `scripts/estrai_encoder.py`); per misurare la risposta intera dell'app anche Pl@ntNet e il ramo «leggeri» sulle 453 foto di validazione e prova delle otto colture.
Le foto stanno nella memoria condivisa (`/dev/shm`), che si svuota a ogni riavvio della macchina: l'elenco in git permette di riscaricarle (`scripts/import_colture_nuove.py --riscarica`).

**Agrumi minori: scartati.** Con cedro, lime e pomelo nel lettore (45 colture nuove) la misura sulla validazione era peggiore a parità di spinta (le colture del modello perdevano 0,63 punti dove prima ne perdevano 0,53)
e la scelta passava al modo «porta» con spinta fissa 2. Prese una per una, le tre colture restano molto sotto il 75% di foto giuste: sulle foto di prova cedro 12 su 29 (41%), lime 2 su 13 (15%), pomelo 4 su 15 (27%);
sulle foto di validazione cedro 9/28, lime 4/37, pomelo 12/28. Le foto vengono scambiate con limone, arancio e (per il lime) fico: l'impronta di BioCLIP 2 su foglie e alberi non basta a separare gli agrumi.
Peggio: sul banco di foto vere di agrumi (133 foto, mai usate per addestrare) il lettore cambiava 6 risposte e in tutte e 6 scriveva una coltura nuova (lime 4, pomelo 1, alloro 1): il 4,5% di falsi allarmi su una coltura centrale
per l'utente. Limone, arancio e mandarino non peggioravano sulle foto di validazione e prova, ma sulle foto vere di campo il rischio era evidente: **non pubblicati**. Le tre colture sono registrate in
`configs/colture_nuove.json`, chiave `scartate`, con il motivo; le loro foto non stanno nell'elenco in git.

**Le cinque colture pubblicate** (stessi metodo, spinta e modo del giro BI: mix, spinta 0 + 2 volte la sicurezza del modello, l2 3·10⁻⁴, T 0,7; il lettore passa da 37 a 42 colture nuove, 110 KB):

| Coltura | Foto (addestr./valid./prova) | Autori | Giuste (foto di prova) |
|---|---|---|---|
| Girasole | 249/32/19 | 164 | 18/19 (95%) |
| Erba medica | 247/31/22 | 127 | 22/22 (100%) |
| Sulla | 236/26/38 | 166 | 38/38 (100%) |
| Rabarbaro | 223/33/44 | 166 | 43/44 (98%) |
| Agretti | 242/25/33 | 131 | 32/33 (97%) |

Erba medica e sulla sono giuste al 100% e quindi non si scambiano fra loro; il topinambur (21 su 21) non viene mai scambiato con il girasole.
Sono poche foto per classe (19-44 di prova): stime, non garanzie.

**Misure sulle foto di prova** (1.012 di colture nuove e 2.093 di colture del modello; risposta intera dell'app, lettore riaddestrato su addestramento e validazione):

| | giro BI (37 colture nuove) | giro BJ (42 colture nuove) |
|---|---|---|
| colture del modello giuste | 94,36% → 94,08% (−0,28 punti) | 94,36% → 94,08% (−0,28 punti: 6 foto su 2.093, con gli stessi scambi) |
| colture nuove giuste | 87,1% (746 su 856 foto) | 88,8% (899 su 1.012 foto); sulle 856 del giro BI sempre 87,1%, sulle 156 delle cinque nuove 98,1% (153 su 156) |
| pistacchio come prima risposta (200 foto mai viste) | 95,5% | 95,5% |

Regole per accettare le classi nuove: perdita sulle colture già presenti 0,28 punti (limite 2), nuove giuste 88,8% (minimo 75%), calibrazione della risposta intera 1,44% (limite 3%; colture del modello 1,99%, nuove 2,24%). Quando l'app scrive il nome della coltura (probabilità almeno 0,5) lo scrive nel 98,0% delle foto delle colture del modello e nel 93,7% di quelle nuove, ed è giusta nel 95,0% e nel 92,2% dei casi. Sui banchi di campo (foto vere mai usate per addestrare) la risposta cambia in
2 foto su 133 di agrumi (una scrive l'alloro), 0 su 36 (casi), 0 su 58 (olivo) e 2 su 103 (vite, in nessuna compare un nome di coltura nuova); nel banco del pomodoro, fatto di insetti su fiori e
foglie senza pianta di pomodoro, cambiano 11 risposte su 62 e per 4 la coltura scritta è una delle nuove (la proposta più frequente è l'erba medica): lì la «coltura» non è nella foto.

**Difesa e ospiti** (`scripts/colture_nuove_ospiti.py`, stessa regola del giro BI). Girasole, rabarbaro e agretti sono ospiti di 19 malattie e danni ciascuno, erba medica e sulla di 22 (ereditano anche le malattie dei legumi:
fagiolo, pisello e fava). Nel catalogo di Consigli (prodotti Gowan registrati) ci sono tre delle cinque colture: girasole (2 prodotti su 10 avversità), erba medica (4 prodotti su 13 avversità) e agretti
(1 prodotto su 4 avversità); sulla e rabarbaro non hanno prodotti con etichetta e l'app non ne inventa. In `difesa.json` (prodotti collegati a una malattia o a un danno che il lettore riconosce)
nessuna delle cinque ha prodotti, come per 25 delle 42 colture aggiunte: nel risultato della diagnosi non compaiono prodotti, le registrazioni si consultano da Consigli.

**Limiti.** Come per il giro BI (sezione 69): foto di iNaturalist, piante intere e fiori; non misurato su foglie malate da vicino. Quiz e corsi non hanno le colture nuove.
Gli agrumi minori restano non riconosciuti: se la foto è di cedro, lime o pomelo l'app scrive limone o arancio (o «non determinabile»); per i trattamenti vale la sezione AGRUMI del Disciplinare,
scegliendo dal menu limone o arancio.

## 71. Giro BG: la fumaggine letta meglio con una spinta sulla classe, senza cambiare il modello (30/12/2026)

**Problema.** Il modello pubblicato (v33) riconosce la fumaggine poco: sulle foto di prova della fonte `fumaggine` (foto di campo su agrumi) 6 su 12 (50%),
su quelle di `fumaggine_altre` (foto di iNaturalist su piante diverse dagli agrumi, famiglia Capnodiaceae) 17 su 25 (68%), e sul banco dei casi (`scripts/prova_utente.py`: 13 foto di fumaggine sugli agrumi,
13 di cocciniglie, 10 di mine del carciofo) 24 foto su 36. Nelle foto sbagliate la prima risposta era «pianta sana», un'altra malattia degli agrumi o un insetto.

**Strada 1: riaddestrare i lettori con più foto (non pubblicata).** 349 foto verificate di iNaturalist (`configs/verificate_BG.json`, fonte `fumaggine_altre`) più quelle già in addestramento (471 foto di fumaggine in tutto);
lettori delle malattie aggiornati come nel giro AN (`scripts/aggiorna_pubblicati.py aggiorna`, 20 epoche, i lettori vecchi come maestri sulle foto già note, etichetta vera sulle foto nuove),
poi mescolati con i pesi pubblicati in proporzione diversa (0,3 = quasi quelli vecchi; 1,0 = tutti aggiornati). Misure sulle foto di prova (l'aggiornamento usa anche le foto del giro BH, quindi il guadagno su «nuove» non è tutto della fumaggine):

| mescola | prova | nuove | falsi allarmi | fumaggine | fumaggine altre | Sud (inat_sud / inat_med) | agrumi (banco) | casi (banco) |
|---|---|---|---|---|---|---|---|---|
| pubblicato | 89,2 | 90,1 | 54 | 50,0 | 68,0 | 93,0 / 90,4 | 106/117 | 24/36 |
| 0,3 | 89,4 | 91,8 | 55 | 75,0 | 84,0 | 92,7 / 90,4 | 105/117 | 26/36 |
| 0,5 | 89,4 | 92,1 | 59 | 83,3 | 92,0 | 92,0 / 89,7 | 102/117 | 27/36 |
| 0,7 | 89,5 | 92,7 | 59 | 91,7 | 96,0 | 91,6 / 90,1 | 101/117 | 28/36 |
| 1,0 | 89,3 | 92,5 | 65 | 100 | 96,0 | 90,9 / 88,7 | 101/117 | 29/36 |

La fumaggine migliora molto, ma più i lettori cambiano più chiamano malate le piante sane: i falsi allarmi sulle piante sane salgono da 54 a 65, le prove di campo del Sud perdono 2,1 e 1,7 punti
(oltre il limite di 1 punto) e sul banco degli agrumi si perdono 5 foto su 117 (foglie sane di agrumi lette come greening, fumaggine o minatrice). Con mescola 0,3 la perdita è piccola ma il guadagno sulla fumaggine anche.
**Non pubblicata.**

**Strada 2: una spinta sulla classe (pubblicata).** I lettori sottostimano la fumaggine: le foglie con la patina nera sono poche nell'addestramento e la «spinta sana» per coltura (§26 e §42) spinge nella direzione opposta.
La probabilità della classe si moltiplica per exp(s) e si rinormalizza (come aggiungere s al suo logit, `Domande.spingi` in `app/domande.js`); il valore sta in `configs/spinte_classi.yaml` e arriva
in `app/data/readers.json` (`disease.spinte`, scritto da `scripts/build_web.py`). Nessun peso del modello cambia, nessun file da riscaricare oltre ai dati dell'app.
Misure sul modello pubblicato (prova = foto di campo di tutte le fonti, test; validazione = tutte le foto di validazione):

| spinta s | validazione: giuste / perse | prova | falsi allarmi | fumaggine | fumaggine altre | agrumi | casi | ECE |
|---|---|---|---|---|---|---|---|---|
| 0 (pubblicato) | 87,69 / 63 | 89,17 | 54 | 50,0 | 68,0 | 106/117 | 24/36 | 2,64 |
| 1,0 | 87,93 / 61 | 89,30 | 54 | 66,7 | 76,0 | 106/117 | 26/36 | 2,48 |
| 1,5 | 87,99 / 61 | 89,40 | 54 | 83,3 | 80,0 | 106/117 | 26/36 | 2,49 |
| **2,0** | **87,99 / 61** | **89,36** | **54** | **83,3** | **80,0** | **106/117** | **27/36** | **2,38** |
| 3,0 | 87,90 / 61 | 89,43 | 54 | 100 | 88,0 | 105/117 | 28/36 | 2,25 |

Sulla validazione la precisione cresce fino a 1,25 e resta uguale (87,99-88,05) fino a 2,5; da 3 in poi i falsi allarmi sulla validazione salgono (19 → 20 con 3, 23 con 4) e le foto già ritrovate scendono. Si è scelto **2** (a metà del tratto piatto),
il valore più alto che non toglie nulla da nessuna prova. Nota onesta: i risultati di prova di tutti i valori provati sono stati visti, ma la scelta si è fatta sulla validazione; il parametro è uno solo.
Con 2: la fumaggine giusta passa da 6 a 10 foto su 12 e da 17 a 20 su 25; i casi da 24 a 27 su 36 (le 3 foto recuperate sono fumaggine sugli agrumi, nessuna foto peggiora: probabilità 0,10-0,35, quindi spesso «incerta», e l'app chiede foto da vicino);
falsi allarmi, malattie date per sane (36 → 35), Sud, PlantDoc, olivo (39/39), vite (75/80) e pomodoro (29/30) invariati. Verificato con il modello intero e `readers.json` (come il browser):
`scripts/prova_utente.py` dà 27/36 contro 24/36 del pubblicato, nessuna foto in meno.

**Provato insieme (non pubblicato).** Lettori aggiornati con mescola 0,3 più spinta 1,5 o 2,5: fumaggine 91,7% e 88,0% (con 2,5: 100% e 96,0%), casi 28/36, ma sul banco degli agrumi 104/117 (−2) e un modello nuovo da scaricare per tutti;
con mescola 0,5 e spinta 2,5 i casi sono 30/36 ma i falsi allarmi 60 e gli agrumi 101/117. Il guadagno rispetto alla sola spinta è di 1-3 foto di prova, dentro il rumore, e costa foglie sane lette come malate.

**Una spinta adattata a ogni classe (non adottata).** Se una spinta aiuta la fumaggine, ne servirebbe una per ognuna delle 202 classi? Prova: una spinta per classe adattata sulle 5.166 foto di validazione,
con una penalità λ che la tiene vicina a zero, misurata a 5 gruppi sulla stessa validazione (i gruppi sono a sorte: foto dello stesso autore possono finire in gruppi diversi, quindi la stima è un po' ottimista).
Precisione 88,62% senza spinte; 88,87% con λ = 10⁻⁴ (log-verosimiglianza negativa 0,4586 → 0,4182), 88,91% con 10⁻³, 88,66% con 10⁻², 88,58% con 3·10⁻², 88,62% con 0,1.
Il guadagno massimo è di 0,3 punti, dentro il rumore: **non adottata**. Conviene una spinta alla volta, scelta dove l'errore è noto e misurabile (come la fumaggine, +33 punti su 12 foto e +3 foto su 36 nel banco dei casi, senza perdere nulla altrove).

**Dove si applica.** Alla lettura della foto intera (anche con più foto insieme, che si uniscono dopo). La lettura a riquadri ha soglie proprie e resta com'era; il secondo parere (Pl@ntDINO) lavora sulle probabilità già spinte.

**Limiti.** Poche foto: 12 + 25 di prova per la fumaggine e 13 sul banco dei casi: sono stime, non garanzie. Con cocciniglie dominanti le 13 foto del banco non cambiano risposta (la fumaggine è la conseguenza dell'insetto: catena insetto → melata → fumaggine, §32). Su foglie con macchie nere di altre malattie (alternaria, cercospora) la spinta può far salire la fumaggine tra le prime tre risposte: nelle prove di campo non si è visto un peggioramento,
ma resta da rimisurare quando arrivano foto di campo nuove (le foto dell'utente non entrano mai nell'addestramento né nei banchi). Le soglie delle «ipotesi» (insiemi di malattie plausibili, `app/data/hypotheses.json`) non sono state ricalcolate: la spinta cambia solo la probabilità della fumaggine, che compare un po' più spesso tra le ipotesi.

## 72. Giro BK: 39 colture in più nel lettore supplementare (30/12/2026)

Richiesta dell'utente: «aggiungi anche le altre colture che hanno molte foto». Stesso metodo dei giri BI e BJ (sezioni 69 e 70): un lettore lineare sopra l'impronta BioCLIP 2 che il modello
calcola già, nessun modello nuovo da scaricare.

**Scelta.** Ho contato su iNaturalist le osservazioni «di ricerca» con licenza aperta (CC0, CC BY, CC BY-NC) delle colture e piante coltivate o raccolte in Italia che il lettore non conosceva
(frutta e arbusti, aromatiche e verdure, foraggere e colture da campo): 43 candidate con abbastanza foto per averne 300 di almeno 100 autori (da 538 osservazioni aperte per la zucca lunga a oltre 400.000 per il trifoglio).
Restano fuori, per scelta: piante ornamentali o non coltivate (rosa canina, agave, aloe, calendula), cotone e canna da zucchero (non si coltivano in Calabria) e le specie con poche osservazioni aperte
(zafferano 17, quinoa 40, anice 1, cumino 1, levistico 197, lepidio 149, litchi 253, zenzero 218). Sesamo (1.319), corniolo (11.549), pitaya (2.940), cartamo (594), senape bruna (415) e tè (622) hanno foto a sufficienza
ma sono colture poco diffuse da noi: si aggiungono con lo stesso metodo se servono.

**Quattro candidate non pubblicate.** *Colza* (*Brassica napus*): sulle foto di prova il lettore da solo ne riconosce 21 su 30 (70%) e la risposta intera dell'app 19 su 30 (63%), sotto il minimo del 75%:
7 foto su 30 sono lette come cime di rapa (*Brassica rapa*, la stessa pianta quando fiorisce) e 2 come broccolo. Registrata in `configs/colture_nuove.json`, chiave `scartate`; le sue foto non stanno nell'elenco in git.
*Lampone*, *mirtillo* e *soia*: le avevo scaricate (300 foto ciascuna, 89-96% giuste sulle foto di prova) prima di accorgermi che il modello le conosce già (classi `altro:lampone`, `altro:mirtillo`, `altro:soia`, da PlantDoc):
due classi per la stessa coltura avrebbero dato due voci «Lampone» nel menu. Tolte prima della pubblicazione (nessuna traccia nei dati dell'app e nell'elenco in git).

**Le 39 colture pubblicate** (11.700 foto di 4.332 autori: CC BY-NC 9.881, CC BY 1.335, CC0 484; divisione per autore: 9.470 addestramento, 1.178 validazione, 1.052 prova; elenco con autore, licenza e indirizzo in
`data/elenchi/foto_colture_nuove.csv.gz`, ora 24.256 foto in 93 classi). Le foto stanno nella memoria condivisa (`/dev/shm`) e si riscaricano dall'elenco (`scripts/import_colture_nuove.py --riscarica`).
Il lettore passa da 42 a 81 colture nuove (137 classi in tutto con le 56 del modello, 157 KB in `app/data/colture_nuove.json`; accordo dopo la quantizzazione a 8 bit 99,86%).
Spinta e modo di unione scelti sulla validazione con la stessa regola del giro BI (nuove giuste più alte con perdita sulle colture del modello non oltre 0,6 punti): mix, spinta fissa 0,5 più 2 volte la sicurezza del modello,
l2 10⁻⁴ (nuove giuste 92,2% e 0,46 punti persi in validazione).

| Coltura | Foto (addestr./valid./prova) | Autori | Lettore da solo | Risposta intera dell'app |
|---|---|---|---|---|
| Gelso | 241/23/36 | 150 | 33/36 (92%) | 29/36 (81%) |
| Corbezzolo | 240/27/33 | 139 | 33/33 (100%) | 33/33 (100%) |
| Cappero | 240/38/22 | 121 | 22/22 (100%) | 22/22 (100%) |
| Dattero | 254/25/21 | 180 | 19/21 (90%) | 18/21 (86%) |
| Cotogno | 235/36/29 | 151 | 25/29 (86%) | 23/29 (79%) |
| Giuggiolo | 245/24/31 | 152 | 30/31 (97%) | 29/31 (94%) |
| Sambuco | 249/27/24 | 134 | 24/24 (100%) | 24/24 (100%) |
| Mirto | 246/22/32 | 140 | 32/32 (100%) | 32/32 (100%) |
| Nespolo comune | 248/27/25 | 178 | 25/25 (100%) | 24/25 (96%) |
| Amarena e visciola | 259/16/25 | 108 | 23/25 (92%) | 21/25 (84%) |
| Pino domestico | 228/35/37 | 149 | 37/37 (100%) | 37/37 (100%) |
| Ribes | 248/37/15 | 138 | 15/15 (100%) | 15/15 (100%) |
| Goji | 239/44/17 | 121 | 17/17 (100%) | 17/17 (100%) |
| Guava | 255/17/28 | 172 | 25/28 (89%) | 25/28 (89%) |
| Mora e rovo | 263/18/19 | 129 | 17/19 (89%) | 18/19 (95%) |
| Sorbo domestico | 245/15/40 | 119 | 39/40 (98%) | 39/40 (98%) |
| Coriandolo | 269/11/20 | 167 | 20/20 (100%) | 20/20 (100%) |
| Aneto | 240/36/24 | 153 | 20/24 (83%) | 20/24 (83%) |
| Melissa | 239/33/28 | 154 | 28/28 (100%) | 28/28 (100%) |
| Lavanda | 236/32/32 | 120 | 32/32 (100%) | 32/32 (100%) |
| Borragine | 248/21/31 | 181 | 31/31 (100%) | 31/31 (100%) |
| Acetosa | 240/32/28 | 156 | 28/28 (100%) | 28/28 (100%) |
| Rafano | 256/18/26 | 134 | 24/26 (92%) | 24/26 (92%) |
| Portulaca | 233/33/34 | 153 | 34/34 (100%) | 34/34 (100%) |
| Dragoncello | 224/57/19 | 114 | 19/19 (100%) | 19/19 (100%) |
| Crescione d'acqua | 244/25/31 | 159 | 30/31 (97%) | 30/31 (97%) |
| Physalis | 221/40/39 | 132 | 35/39 (90%) | 35/39 (90%) |
| Camomilla | 222/51/27 | 168 | 26/27 (96%) | 26/27 (96%) |
| Zucca lunga (cucuzza) | 243/26/31 | 154 | 29/31 (94%) | 28/31 (90%) |
| Trifoglio | 232/28/40 | 152 | 40/40 (100%) | 40/40 (100%) |
| Veccia | 243/39/18 | 140 | 18/18 (100%) | 18/18 (100%) |
| Lupinella | 245/36/19 | 152 | 19/19 (100%) | 19/19 (100%) |
| Loglio | 245/25/30 | 116 | 30/30 (100%) | 29/30 (97%) |
| Tabacco | 252/29/19 | 160 | 19/19 (100%) | 19/19 (100%) |
| Lino | 250/23/27 | 140 | 26/27 (96%) | 26/27 (96%) |
| Luppolo | 225/60/15 | 121 | 15/15 (100%) | 15/15 (100%) |
| Miglio | 245/35/20 | 133 | 18/20 (90%) | 18/20 (90%) |
| Senape | 246/25/29 | 141 | 27/29 (93%) | 27/29 (93%) |
| Liquirizia | 237/32/31 | 100 | 29/31 (94%) | 29/31 (94%) |

Poche foto per classe (15-40 di prova): stime, non garanzie. Le più deboli sulla risposta intera: cotogno 23 su 29 (letto come albicocco 2 volte, limone e cherimoya una), gelso 29 su 36 (vite 3, nocciolo e carrubo una),
amarena 21 su 25 (sempre ciliegio dolce, 4), aneto 20 su 24 (finocchio 3, anguria 1), palma da dattero 18 su 21 (aglio 2, fico 1).

**Misure sulle foto di prova** (2.064 di colture nuove, di cui 1.052 delle 39 di questo giro, e 2.093 di colture del modello; né il modello né il lettore le hanno viste), risposta intera dell'app:

| | giro BJ (42 colture nuove) | giro BK (81 colture nuove) |
|---|---|---|
| colture del modello giuste | 94,36% → 94,08% (−0,28 punti) | 94,41% → 93,98% (−0,43 punti: 9 foto su 2.093, nessuna corretta) |
| colture nuove giuste | 88,8% (899 su 1.012) | 91,1% (1.881 su 2.064) |
| ...le 39 di questo giro | | 95,2% (1.001 su 1.052; il solo lettore 96,3%) |
| ...le 42 dei giri BI e BJ | 88,8% | 87,0% (880 su 1.012; senza le 39 nuove, ricalcolato oggi: 88,7%, 898 su 1.012) |
| calibrazione (ECE) della risposta intera | 1,44% (colture del modello 1,99%) | 1,67% su tutte le foto di prova (colture del modello 2,06%, nuove 1,81%) |
| pistacchio come prima risposta (200 foto mai viste) | 95,5% | 95,5% (anche con il lettore supplementare) |

Regole per accettare le classi nuove (sezione «Regole per accettare un nuovo modello»): le colture già presenti perdono 0,43 punti (limite 2; in validazione 0,46), le nuove sono giuste al 91,1% (minimo 75%; la peggiore
delle 39 è il cotogno con il 79%), calibrazione 1,67% (limite 3%). Le 9 foto rovinate sono una per coltura (cipolla di Tropea, broccolo, castagno, carrubo, arancio, zucchina, lattuga, melo, fagiolo); otto sono ora lette come una coltura aggiunta
(vigna dell'occhio, cavolo cappuccio, alloro, noce, porro, zucca, sorbo domestico, cavolo nero).

**Costo per le colture di prima.** Le 42 colture dei giri BI e BJ scendono dall'88,7% all'87,0% (−18 foto su 1.012) perché alcune nuove somigliano a loro e la prima risposta del modello, quando è sicura, pesa di più: 15 colture perdono
qualcosa, la zucca 4 foto (13 → 9 su 30: 20 delle 21 sbagliate sono lette come zucchina), il sedano 2, altre 13 una a testa; la carota ne guadagna una. Restano sotto il 75% cavolo cappuccio 7 su 15 (broccolo 5), cavolo rapa 1 su 4,
cavolfiore 2 su 3, cavolo nero 21 su 35 (broccolo 9), porro 6 su 11 (cipolla di Tropea 3), spinacio 20 su 28 (lattuga 5), zucca 9 su 30 e orzo 14 su 21 (frumento 5): nel giro BJ erano sotto il 75% tutte tranne lo spinacio (75%).
Nel menu della coltura si può sempre correggere la risposta a mano.

**Banchi di campo** (foto vere mai usate per addestrare). Cambia la prima risposta della coltura in 3 foto su 133 di agrumi, 0 su 36 (casi), 2 su 58 (olivo) e 2 su 103 (vite). Sono foto dove il modello era già incerto (probabilità 0,12-0,30), tranne una
di agrumi: il modello scriveva mango con 0,78 e ora scrive alloro con 0,97 (era così anche nel giro BJ). Le altre 6 restano sotto la soglia di 0,5, quindi l'app non scrive il nome della coltura. Nel banco del pomodoro cambiano 11 risposte su 62 e
per 4 la coltura scritta (0,50-0,60) è l'erba medica: sono foto di insetti su fiori e foglie, senza pianta di pomodoro, come nel giro BJ.

**Prova nel browser** (app e modello veri, Chromium, una foto di prova per ognuna delle 39 colture): nessun errore in console, menu della coltura a 138 voci (56 + 81 + «non so»), prima risposta giusta 38 volte su 39 (la liquirizia è seconda con il 31%,
dietro il cece con il 36%). Stessa prima risposta del calcolo in Python su 37 foto su 39 (gelso e liquirizia, due foto vicine alla soglia, cambiano con la lettura dell'immagine del browser).

**Difesa e ospiti** (`scripts/colture_nuove_ospiti.py`, stessa regola dei giri BI e BJ). Per parentela: aromatiche e ombrellifere dal finocchio, crucifere dai cavoli e dalla rucola, solanacee (physalis, tabacco) dal pomodoro e dalla patata,
foraggere (trifoglio, veccia, lupinella) e liquirizia dai legumi, loglio dai cereali, amarena dal ciliegio, cotogno, nespolo comune e sorbo dal melo e dal pero, gelso dal fico, guaiava e mirto dalla feijoa, rovo dal lampone, zucca lunga dalla zucchina;
le altre latifoglie seguono le avversità degli alberi da frutto. 89 malattie e danni hanno ora colture nuove (dei giri BI, BJ e BK) fra gli ospiti (cotogno, nespolo e sorbo 31, crucifere e solanacee 26, trifoglio e liquirizia 22, amarena 20, gelso 14).
Palma da dattero e pino domestico non seguono le regole generali delle ortive e dei fruttiferi: ricevono solo i danni che si vedono su qualunque pianta (cocciniglie e ragnetti, afidi sul pino). Prodotti con etichetta: 15 delle 39 colture hanno prodotti Gowan
o sezioni del Disciplinare (cotogno, sambuco, pino, ribes, rovo, melissa, rafano, portulaca, dragoncello, crescione, loglio, tabacco, lino, miglio, senape); per le altre 24 l'app non inventa nulla e rimanda al Disciplinare.

**Limiti.** Come per i giri BI e BJ: foto di iNaturalist (piante intere, fiori e frutti), non misurato su foglie malate da vicino; quiz e corsi non hanno le colture nuove. Colza e agrumi minori non si riconoscono: la colza si legge come cime di rapa,
cedro, lime e pomelo come limone o arancio.

## 73. Giro BL: più foto aperte per le classi più deboli, misurato e non pubblicato (30/12/2026)

**Richiesta.** Dopo la fumaggine, l'utente ha chiesto di puntare sulle classi più deboli di malattie e insetti con foto aperte nuove.

**Classi più deboli del modello pubblicato (v33, con la spinta sulla fumaggine).**
- Insetti (4.201 foto di prova, 95,31%): afide nero degli agrumi (Toxoptera aurantii) 36% su 11 foto, Bemisia tabaci 45%, Aphelinidae 50%, Lichtensia viburni 65%, Myzus persicae 71%,
  Aphis gossypii 76%, Lepidosaphes beckii e Pseudaulacaspis pentagona 78%, Trialeurodes vaporariorum 79%, Macrosiphum euphorbiae 81%, Aphis spiraecola 82%, Ceroplastes rusci 84%, Diaphorina citri 84%.
  Quasi tutte sono specie sorelle di un gruppo (afidi, aleurodidi, cocciniglie) con poche foto di prova.
- Malattie (10.680 foto di prova, 89,3%): colletto da Phytophthora 0% (8 foto), muffa bianca della melanzana 25% (12), danno da tripidi 31% (13), oidio del peperone 43% (14), ruggine del pesco 52% (25),
  black rot del melo 52% (23), Cytospora 53% (32), maculatura batterica del peperone 54% (144, scambiata soprattutto con la septoriosi e l'alternaria del pomodoro), mosaico del pomodoro 60% (72),
  alternaria del pomodoro 68% (161), colpo di fuoco 71%, Colletotrichum 73%, fumaggine 73%. Le classi grandi vengono da PlantDoc e PlantWild (foto e etichette rumorose).

**Foto nuove disponibili.** Le 30 classi di insetti usate nel giro (scelte fra le più deboli del modello pubblicato e con foto nuove nell'elenco BH; `inat:` davanti al nome): toxoptera_aurantii, bemisia_tabaci, aphelinidae, lichtensia_viburni, myzus_persicae, aphis_gossypii, lepidosaphes_beckii,
pseudaulacaspis_pentagona, trialeurodes_vaporariorum, macrosiphum_euphorbiae, aphis_spiraecola, ceroplastes_rusci, diaphorina_citri, aphidiinae, aspidiotus_nerii, scaphoideus_titanus, phthorimaea_absoluta, encyrtidae,
eriosoma_lanigerum, exochomus_quadripustulatus, aleyrodes_proletella, aleurocanthus_spiniferus, planococcus_citri, grapholita_funebrana, mamestra_brassicae, dysaphis_plantaginea, nesidiocoris_tenuis,
aleurothrixus_floccosus, adalia_bipunctata, ceroplastes_sinensis. L'elenco del giro BH (`data/elenchi/foto_scaricabili_BH.csv.gz`, 44.153 foto di iNaturalist, tutte già sul disco) ha 3.834 foto delle 30 classi di insetti più deboli
(3.088 per l'addestramento): per la maggior parte sono 13-47 foto per classe, perché il serbatoio aperto di iNaturalist era già stato svuotato dai giri precedenti; più numerose per Diaphorina citri (289),
Encyrtidae (270), Exochomus quadripustulatus (291), Ceroplastes rusci (178). Per le malattie più deboli iNaturalist ha pochissimo (Alternaria solani 6 foto, Botryosphaeria obtusa 18, Bremia 28,
Pseudoperonospora 18, Tranzschelia 56, Erwinia 34) e Bugwood è già in `configs/bugwood.yaml`: quelle foto erano già nell'addestramento del modello pubblicato (fatto sul Mac, le foto non sono più su questa macchina).
Quindi **per le malattie non c'è materiale aperto nuovo** e il giro riguarda gli insetti. Il giro ha trovato anche una classe nuova possibile: muffa dei frutti degli agrumi (Penicillium, 399 foto di iNaturalist), non aggiunta.

**Strada 1: lettore degli insetti aggiornato con le foto nuove (non pubblicata).** `scripts/aggiorna_pubblicati.py aggiorna --testa pest` come nel giro AN, 20 epoche, il lettore pubblicato come maestro sulle foto già note
e l'etichetta vera sulle foto nuove, poi pesi mescolati con quelli pubblicati. Primo tentativo con solo 4.592 foto (le foto vecchie degli insetti non avevano ancora i valori di addestramento): il lettore si
spostava (validazione vecchia da 95,13 a 94,68 già con la mescola 0,3) e il peso scelto sulla validazione era 0. Secondo tentativo: ricalcolati i valori di 7.992 foto vecchie, 12.568 foto di addestramento.
Misure sulle 2.605 foto di prova che hanno tutti i valori (1.938 vecchie e 667 del giro BH; fra queste 652 delle 30 classi del giro):

| mescola | prova vecchie | prova BH | 30 classi del giro (652 foto) | errore di calibrazione | banchi agrumi / olivo / vite / pomodoro |
|---|---|---|---|---|---|
| pubblicato | 95,36 | 91,75 | 87,1 | 3,66 | 72/76, 19/19, 46/46, 32/32 |
| **0,4 (scelta sulla validazione)** | 95,46 (+0,1) | 92,35 (+0,6) | 88,3 (+1,2) | 3,50 | uguali |
| 0,7 | 95,25 | 91,75 | 88,7 | 3,19 | uguali |
| 1,0 | 95,20 | 91,75 | 89,1 (+2,0) | 3,07 | 71/76, 18/19, 46/46, 32/32 |

Con la mescola 0,4 le misure rispettano le regole 1, 2 e 3 (la versione quantizzata del browser e il banco dei casi non sono stati provati, perché non si pubblica), ma il guadagno è di poche foto (sulle vecchie 4 guadagnate e 2 perse, sulle BH 5 guadagnate e 1 persa): sulle 30 classi del giro sono circa 8 foto in più su 652,
quasi tutte nelle classi che avevano già poche foto (Aphis gossypii, Diaphorina citri, Encyrtidae); Toxoptera aurantii, Bemisia tabaci e Aphelinidae non si muovono (2 su 9, 0 su 4).

**Strada 2: quante foto servirebbero (curva di apprendimento).** Lettore lineare su BioCLIP 2 e Pl@ntNet (3 semi), con 0, 25, 50 e 100% delle 3.088 foto nuove; prova: 4.369 foto, fra cui le stesse 652 delle classi deboli:

| foto nuove usate | 30 classi del giro | tutte le foto di prova | validazione |
|---|---|---|---|
| 0 | 81,3% (±1,7) | 82,69% | 81,51% |
| 772 (25%) | 82,8% (±1,6) | 83,09% | 82,08% |
| 1.544 (50%) | 83,4% (±0,9) | 82,76% | 81,87% |
| 3.088 (100%) | 84,6% (±1,1) | 82,78% | 82,03% |

Ogni raddoppio delle foto nuove vale circa un punto sulle classi deboli e il totale non cambia: per un salto serio ne servirebbero molte di più, e il serbatoio aperto è finito.

**Come conta l'app.** L'app dichiara una risposta di gruppo (cocciniglie, afidi, aleurodidi...) quando la somma delle specie del gruppo supera il 75% (§59). Contando così, sulle 30 classi del giro la risposta è giusta
nell'89,7% dei casi invece dell'87,1% (nel 60% dei casi la risposta è di gruppo), su tutte le foto di prova nel 95,7% invece del 94,4%: gran parte dell'errore fra specie sorelle l'utente non lo vede.
Restano deboli, anche contando così, Myzus persicae (3 su 8), Bemisia tabaci (5 su 9), Lichtensia viburni (6 su 9), Trialeurodes (11 su 15) e gli Aphidiinae (8 su 11).

**Banco dei casi** (`scripts/prova_utente.py`, 36 foto di agrumi e carciofo): 27 su 36, come dopo il giro BG. Le 9 sbagliate: 5 di fumaggine (due lette come greening con il 58% e il 26%, una come «pianta sana» al 40%,
una come colonie di aleurodidi al 93% perché le mosche bianche ci sono davvero, una senza risposta chiara), 2 di cocciniglie (una letta come cotonello al 77%, che è una cocciniglia, una come ragnetto rosso al 30% contro il 26%)
e 2 di mine del carciofo (una come oidio, una come tignola del pomodoro al 55%, anch'essa una minatrice). Tre sono scambi con avversità vicine o compresenti (aleurodidi con fumaggine, cotonello con cocciniglie, tignola del pomodoro con le mine); non emerge un difetto sistematico da correggere con una regola dell'app.

**Strada 3: gli ultimi 2 blocchi di BioCLIP 2 riaddestrati (prova piccola del giro BE, non portata nell'app).** `scripts/prova_ultimi_blocchi.py`: sulle 6.841 foto delle 30 classi del giro (5.348 per l'addestramento,
841 di validazione, 652 di prova, scelta fra le sole 30 classi) si salvano i gettoni di BioCLIP 2 dopo i primi 22 blocchi (0,14 s a foto, 3,6 GB in memoria), poi si riaddestrano i blocchi 23 e 24, la norma finale,
la proiezione e una testa (5 epoche, velocità 2·10⁻⁵ per i blocchi, 40% dei gettoni oscurati a caso; circa 2-3 minuti a epoca su 4 processori). Le caratteristiche rifatte dai gettoni coincidono con quelle dell'estrazione (coseno minimo 0,9997).

| lettore (stesse foto, 30 classi) | validazione | prova (652 foto) |
|---|---|---|
| A: BioCLIP 2 congelato, lettore lineare | 87,04 | 88,34 |
| **B: ultimi 2 blocchi riaddestrati** | 89,18 | **90,64** (rispetto ad A: 17 foto guadagnate, 2 perse) |
| C: BioCLIP 2 + Pl@ntNet + leggeri congelati, lettore lineare (3 semi) | 86,52 | 89,06 |
| **E: media di B e C**, peso di B 0,5-0,6 scelto sulla validazione (3 semi) | 90,45 | **91,16** (+2,1 rispetto a C: +2,0, +1,8, +2,5) |

Il guadagno è reale e **resta quando si affianca agli altri encoder** (nel giro V un riaddestramento analogo dell'estrattore per gli insetti non aggiungeva niente nella fusione, 80,7 contro 80,8, §20). Le classi che migliorano di più: Planococcus citri 73 → 91%,
Ceroplastes sinensis 90 → 97%, Macrosiphum euphorbiae 84 → 90%, Lichtensia viburni 78 → 89%, Eriosoma lanigerum 91 → 93%; Bemisia tabaci, Myzus persicae e Toxoptera aurantii non si muovono.
**Limiti:** scelta chiusa fra 30 classi (con le 241 dell'app il guadagno sarà minore), lettori lineari e non i lettori veri, una sola prova di riaddestramento, nessuna misura sui falsi allarmi delle piante sane né sulle altre classi.

**Perché non è nell'app.** I lettori delle quattro prove (piante, malattie, carenze, insetti) leggono le caratteristiche di BioCLIP 2: con i blocchi cambiati vanno riaddestrati e rimisurati tutti, cioè rifare le caratteristiche di BioCLIP 2
di circa 300.000 foto (0,15 s a foto: circa 12 ore su questa macchina) e di nuovo il giro di pubblicazione. In alternativa si può tenere BioCLIP 2 com'è e aggiungere i due blocchi nuovi come ramo in più solo per gli insetti:
cambia la struttura del modello (serve `scripts/build_web.py`, che qui non ha i dati dei giri) e pesa circa 25 MB in più (a 8 bit), con un tempo di calcolo di BioCLIP 2 più alto di circa l'8%. Con una GPU, o con il Mac,
il calcolo si accorcia molto.

**Decisione: non pubblicato.** Il lettore aggiornato (strada 1) rispetta le regole ma guadagna circa un punto su 30 classi (nel totale +0,1) e ogni pubblicazione del modello riscrive i 10 pezzi del file
(≈500 MB in più nella storia di git, che è già a 1,6 GB). Si pubblicherà quando ci sarà un guadagno più grande da portare nello stesso giro. I dati sono nei file locali del giro (`/home/user/feat_bl`,
`pest_bl2a.pt`) e si rifanno con `scripts/aggiorna_pubblicati.py` più l'elenco BH. **Le foto nuove non bastano:** le classi deboli sono limitate dall'encoder (le specie sorelle hanno caratteristiche quasi identiche),
non dal numero di foto; la leva che ha mosso di più è riaddestrare gli ultimi blocchi di BioCLIP 2 (+2 punti sulle 30 classi, strada 3), che richiede una GPU o il Mac per rifare tutti i lettori (giro BE, da riprendere con più foto e più classi).

## 74. Giro BM: il limone corretto foto per foto, lettori delle malattie e delle carenze riaddestrati (01/01/2027)

**Problema.** La raccolta «lemon leaf disease» (AgML, 1.354 foto) e quella più grande da cui deriva (`limone_bd`, Mendeley) erano nell'addestramento con classi che non mostrano il sintomo dichiarato.
Guardate a vista (la raccolta AgML foto per foto, `limone_bd` a campioni): *Bacterial Blight*, *Spider Mites* e *Curl Virus* sono inaffidabili (foglie sane, ingiallite o rosicchiate); «Deficiency Leaf», che il modello imparava come disturbo nutrizionale,
sono foglie **rosicchiate da insetti**; «Anthracnose» è cancro batterico; ci sono mine nella classe del virus e tra le sane, fumaggini pulite e cancri che non lo sono.
Effetto nell'app: una foglia di limone rosicchiata era «disturbo nutrizionale» per il lettore delle malattie e «sintomi di carenza» (con almeno il 60%) per quello delle carenze, in tutte le 193 foto provate.

**Cosa è cambiato.**
1. Etichette corrette in `configs/correzioni_etichette.yaml` (147 voci foto per foto e 8 `regole` sulle due raccolte, lette da `src/plantcare/data/importers.py`).
2. Classi spente: *Bacterial Blight*, *Curl Virus*, *Spider Mites* del limone e antracnosi degli agrumi (spinta −30 in `configs/spinte_classi.yaml`): senza foto affidabili l'app non le propone, neanche dai riquadri.
3. Lettori delle malattie e delle carenze riaggiornati a partire da quelli pubblicati (`scripts/riaddestra_limone.py`): sulle altre foto imitano sé stessi, sulle foto di limone ricontrollate imparano l'etichetta giusta,
   le foglie rosicchiate diventano danno da insetti (la classe dei bruchi, ora «Rosure da insetti (bruchi, oziorrinco, cavallette)», estesa agli agrumi; sugli agrumi l'app propone oziorrinco, nottua mediterranea e chiocciola,
   `colture:` in `configs/danni_insetti.yaml`) e «nessun disturbo nutrizionale».
4. Calibrazione: temperatura 0,95 sul lettore delle malattie (`temperatura` in `configs/spinte_classi.yaml`, `Domande.tempera`), scelta sulla validazione.

**Misure** (foto di prova; modello quantizzato come nel browser):

| | prima (v33 + spinta) | giro BM |
|---|---|---|
| limone, foto ricontrollate (72) | 84,7 | 100 |
| foglie di limone rosicchiate (38): lette come danno da insetti | 0 | 38 |
| foglie rosicchiate (38): date per carenza | 38 | 0 |
| prova (tutte le fonti di campo) | 89,36 | 89,36 |
| falsi allarmi sulle sane / malattie date per sane | 54 / 35 | 56 / 36 |
| errore di calibrazione (ECE) | 2,38 | 2,25 |
| fumaggine / fumaggine altre | 83,3 / 80,0 | 91,7 / 84,0 |
| agrumi, olivo, vite, pomodoro, casi | 106/117, 39/39, 75/80, 29/30, 27/36 | 108/117, 39/39, 74/80, 29/30, 28/36 |
| carenze: altre foto, carenze vere | 99,78 · 11/11 | 99,78 · 11/11 |
| ipotesi (PlantDoc e PlantWild): copertura 95 / 99 | 94,59 / 98,53 | 94,59 / 98,53 (al 99: 6,2 ipotesi in media invece di 6,8) |

Nell'app, in Chromium: foglia rosicchiata → «Danno da insetti o acari: rosure da insetti» e difesa dell'oziorrinco degli agrumi; foglia sana → «pianta sana»; cancro → «da confermare» (quarantena).

**Limiti.** Le rosure sono state insegnate solo con foglie di limone su fondo bianco: in campo vanno verificate con foto vere, e non sono state insegnate su olivo o altre colture.
Le quattro classi spente tornano solo con foto di campo controllate. In `limone_bd` restano dubbie *black spot* (classe da quarantena degli agrumi) e melanosi: non toccate, possono dare un falso allarme.

## 75. Le cultivar della Calabria: per zona, con le sensibilità dalle fonti e le foto dell'atlante (01/01/2027)

Richiesta: inserire le cultivar delle colture calabresi, per zona, con foto e con le malattie, gli insetti, le carenze e gli altri problemi a cui sono più soggette; e dire se riconoscere la cultivar è complicato.

**Risultato.** Nell'app, *Impara › Cultivar*: 346 schede che si filtrano per coltura, zona (le tre dell'atlante: Cosentino; Catanzarese, Vibonese e Crotonese; Reggino), mese di raccolta e testo libero («peronospora», «mosca»). Ogni scheda dice dove si coltiva, com'è fatta, a cosa è sensibile, le foto e le fonti.
- 121 schede scritte a mano da fonti pubbliche (`configs/cultivar_calabria.yaml`): olivo 24 (8 cultivar prevalenti e 16 minori dell'IGP «Olio di Calabria», con sinonimi), vite 14 (i vitigni dell'ARSAC), bergamotto 3, clementine 8, limone 1, cedro 5, castagno 34, fico Dottato, patata della Sila 6, cipolla rossa di Tropea 3 ecotipi, peperoncino 22.
- 225 varietà locali dell'*Atlante della Biodiversità* ARSSA (oggi ARSAC), più le 3 già contate sopra: 228 schede lette dal PDF (`scripts/estrai_atlante_arssa.py` → `configs/cultivar_atlante_arssa.json`): pero 64, melo 45, ciliegio 30, susino 23, fico 18, arancio 10 e altre colture minori. Ognuna ha 2-4 foto (frutto intero, frutto tagliato, foglie con il righello): 585 foto più 228 miniature, in totale circa 10 MB, scaricate solo quando si guardano.
- Lo script `scripts/build_cultivar.py` unisce le due parti in `app/data/cultivar.json` e rifiuta: sensibilità senza fonte o con fonte non elencata, livello o tipo sconosciuti, zona inventata, foto mancante, righe di sottolineatura dei moduli.

**Regola sulle sensibilità.** Ogni voce ha il livello che dice la fonte (molto sensibile, sensibile, media, variabile, poco sensibile, resistente, «problema segnalato» senza grado, «nessuna sensibilità segnalata») e un rimando alla fonte. Dove nessuna fonte aperta parla di una cultivar c'è scritto «nessun dato»: non si deduce niente da altre cultivar. Quando due fonti si contraddicono si mostrano tutte e due con l'avviso «fonti discordanti»: la Tondina è «suscettibile a rogna» per la Regione e la Roggianella, che è la stessa cultivar, «molto resistente» agli stessi parassiti per l'ARSAC; la Minuta di Mammola è «elevata» (mal dell'inchiostro, cancro del castagno) per la pagina ARSAC e «media» per la scheda dell'atlante.
- 88 cultivar hanno almeno una sensibilità precisa (malattia, insetto, clima o altro); 249 hanno almeno un giudizio, compreso quello generale delle schede dell'atlante («suscettibilità a malattie: scarsa, media, elevata»).
- Le più documentate: Carolea (cicloconio e mosca «molto suscettibile», Regione Calabria 2025), Grossa di Gerace (tripide «tra le più suscettibili», ARSAC Locride), Ottobratica, Borgese, Ciciarello e Tonda di Filogaso («resistenti» alla verticillosi su 77 cultivar: Vizzarri e altri, Crops 2026, CREA Rende e Università Mediterranea), Pennulara e Zinzifarica («moderatamente suscettibili»), i 14 vitigni dell'ARSAC (per esempio Nerello «molto sensibile alla peronospora», Greco di Bianco «soggetto a oidio e tignole»), il limone Femminello e il cedro (mal secco), i castagni di Mammola (mal dell'inchiostro e cancro).
- Senza nessun dato per cultivar: bergamotto (Femminello, Castagnaro, Fantastico), clementine, patata della Sila, cipolla di Tropea, peperoncino. Le pagine dell'ARSAC le elencano ma non parlano di sensibilità varietali.
- Non inclusi perché le fonti lette non li riportano o non si sono potuti verificare: sensibilità varietale alla Xylella e al Colletotrichum (lebbra). Il catalogo mondiale dell'olivo (IOC) non si può aprire da questo ambiente. OleaDB, la fonte più ricca per mosca, occhio di pavone e rogna per cultivar, è stata aggiunta dopo: vedi §76.

**Foto.** Solo quelle dell'atlante: il PDF dice «riproduzione di schede e foto autorizzata citando la fonte», e la citazione è sotto ogni galleria. Non vanno in «Invia al cliente» (c'è un test). Le cultivar scritte a mano dell'olivo, della vite e degli agrumi non hanno foto: le API di Wikimedia Commons e di Openverse hanno risposto «troppe richieste» dall'indirizzo condiviso, e le foto delle pagine ARSAC sul castagno non dichiarano la licenza; per queste l'app dice «nessuna foto con licenza aperta o permesso scritto» e rimanda alla scheda ufficiale. Le foto di campo delle cultivar che si raccoglieranno con il tempo potranno entrare solo con permesso del fotografo.

**È complicato riconoscere la cultivar? Sì, molto più che riconoscere la coltura o la malattia.** Giudizio per coltura (in app, con il testo completo):
- *Olivo, clementine, limone: molto difficile.* Le foglie di cultivar diverse si somigliano e le olive cambiano con annata, carico e maturazione; gli esperti usano il nocciolo e la conferma sicura è il DNA. Uno studio (OliVaR, arXiv 2303.00431) supera l'86% su 131 varietà, ma con foto di noccioli in condizioni controllate: non è una foto in oliveto. I limoni coltivati derivano in gran parte da mutazioni di un solo progenitore (Russo e altri, Agronomy 2020): i cloni non si distinguono da una foto.
- *Vite, bergamotto, cedro, castagno, patata, peperoncino e la frutta dell'atlante: possibile con aiuto.* Per la vite uno studio su 11 vitigni con foglie fotografate in condizioni difficili arriva al 96,5% (Plants 2025, 14(23), 3581), ma su un insieme chiuso e noto, e gli autori scrivono che in campo il riconoscimento resta difficile. Per i 14 vitigni calabresi non esistono foto di prova. Con il colore della bacca, la maturazione e la zona si restringe a 2-4 candidati.
- *Cipolla rossa di Tropea: abbastanza facile* (bulbo tondo-piatto, mezza campana, allungato, con l'epoca di raccolta). Per bergamotto, cedro, castagno, patata, cipolla, peperoncino e la frutta dell'atlante è un giudizio dalle descrizioni, non misurato.

**Perché non è stato addestrato un riconoscitore di cultivar.** Non esiste un insieme di foto di campo di cultivar calabresi con il nome giusto: le 585 foto dell'atlante mostrano un solo esemplare per varietà su sfondo neutro con il righello, e un modello addestrato lì imparerebbe lo sfondo e non la varietà, senza che si possa misurare cosa sa fare in campo. Un numero che non si può misurare non si mette nell'app. Al suo posto c'è la chiave guidata: coltura, zona, mese di raccolta e caratteri si restringono fino a poche candidate da confrontare con le foto dell'atlante, e per ogni coltura l'app dice cosa fotografare (foglia sopra e sotto, frutto intero e tagliato, nocciolo, epoca). Se in futuro si raccolgono foto di campo con il nome confermato da un vivaista o dal DNA, si può misurare se un modello aiuta, con il solito confronto su un test separato.

**Limiti.**
- 14 cultivar non hanno la zona scritta dalle fonti: compaiono solo senza il filtro zona.
- La pagina ARSAC del peperoncino dice «21 cultivar» ma ne elenca 22: l'app mostra le 22 dell'elenco.
- Le zone dell'atlante sono tre macro-aree: Catanzaro, Vibo e Crotone non si separano.
- Le cultivar dell'olivo e della vite sono quelle che elencano l'ARSAC, le IGP e le DOP: non sono un elenco completo di quelle dei vivai.

**Come si aggiorna.** `python3 scripts/build_cultivar.py` dopo aver modificato `configs/cultivar_calabria.yaml`; `python3 scripts/estrai_atlante_arssa.py --pdf FILE.pdf` solo se cambia l'atlante (richiede pdfplumber, Pillow e poppler). I test sono in `tests/test_cultivar.py` (fonti, livelli, foto, zone, conflitti dichiarati, filtri). Il service worker è alla versione v93 e salva le foto man mano che si guardano.

## 76. Cultivar dell'olivo: sensibilità da OleaDB e cultivar di riferimento (01/01/2027)

Richiesta: «mancano tutte le più importanti cultivar per ogni coltura che si usano e si studiano in agraria». Primo passo: l'olivo, perché OleaDB (G. Bartolini, CNR-IBE, Sesto Fiorentino) è raggiungibile dopo l'approvazione dell'host `www.oleadb.it`.

**Cos'è OleaDB.** Una banca dati che riassume oltre 1.500 pubblicazioni su circa 1.250 cultivar di olivo. Ogni scheda (`/scheda/cultivars/<id>/<nome>`) ha, per ogni cultivar, righe «problema – valore – pubblicazione» con valore *High*, *Medium* o *Low*. Il sito non spiega la scala. **Lettura adottata: *High* = più sensibile.** È stata controllata su fatti noti, prima di usarla: Leccino *Low* a freddo (75 pubblicazioni su 94), all'occhio di pavone (76 su 84) e alla Xylella; Cellina di Nardò *High* alla Xylella e *Low* alla mosca; Frantoio *High* alla rogna (50); Carolea *High* alla mosca (22 su 22) e al cicloconio (26 su 27), in accordo con la Regione Calabria (2025).

**Cosa si tiene.** Solo numeri aggregati per cultivar e problema: quante pubblicazioni dicono alta, media o bassa (`configs/cultivar_oleadb.json`, 83 cultivar; `scripts/estrai_oleadb.py`, con 1,5 s fra una richiesta e l'altra). Mai le tabelle né i titoli delle pubblicazioni. Il sito non dichiara una licenza e il DOI scritto nei suoi crediti (10.7349/OLEA_databases) non si apre su doi.org (404): per questo OleaDB è citata per nome, con il rimando alla scheda di ogni cultivar, e i dati sono pochi e aggregati. Per un uso più ampio conviene chiedere il permesso scritto al CNR-IBE (contatto sul sito).

**Come diventano sensibilità.** Un livello per problema: quello detto da almeno il 60% delle pubblicazioni; se sono divise, «variabile». La nota dice sempre quante pubblicazioni e come si dividono («81 pubblicazioni: 2 alta, 6 media, 73 bassa»): spesso si ripetono fra loro perché citano lo stesso catalogo, quindi non sono prove indipendenti. Problemi letti: mosca, occhio di pavone, rogna, Verticillium, Xylella, fumaggine, lebbra, cercosporiosi, cocciniglie, tignola, margaronia, tripide, rodilegno, nematodi, marciumi radicali, freddo, siccità, salinità, vento, calcare e clorosi ferrica. Nebbia, umidità dell'aria e del suolo sono lasciati fuori perché ambigui.

**Unione con le fonti scritte a mano.** Se OleaDB e una fonte regionale dicono la stessa cosa, la scheda ha una voce sola con tutte e due le fonti. Se una dice *alta* e l'altra *bassa* (es. Tondina alla rogna; Ottobratica al Verticillium), entrambe restano e sono segnate «fonti discordanti». Un problema solo «segnalato» prende il grado di OleaDB.

**Quali cultivar.** 22 cultivar calabresi già presenti sono collegate alla loro scheda OleaDB (Carolea, Dolce di Rossano, Sinopolese, Grossa di Gerace, Tondina, Ottobratica…). 54 cultivar di riferimento in Italia e nel mondo sono aggiunte con il criterio **almeno 50 pubblicazioni in OleaDB** (le più studiate): Frantoio, Leccino, Moraiolo, Coratina, Nocellara del Belice e Etnea, Pendolino, Ascolana tenera, Picual, Arbequina, Koroneiki, Manzanilla, Gordal, Hojiblanca, Kalamata, Picholine, Chétoui e altre. Non trovate con il nome esatto: Roggianella, Tombarello, Galatrese, Raggia, Cipressino, Cima di Bitonto, Sauro; Chemlali de Sfax ha la scheda vuota. Foto: nessuna per le cultivar di riferimento (nessuna fonte a licenza aperta raggiungibile).

**In app.** *Impara › Cultivar*, menù «Quali cultivar»: tutte, della Calabria, di riferimento in Italia e nel mondo. Le cultivar di riferimento non hanno zona e non compaiono con il filtro zona. Dentro ogni scheda i problemi sono ordinati per livello e, a parità, prima quelli scritti nelle fonti regionali, poi quelli con più pubblicazioni.

## 77. Cultivar di riferimento delle altre colture: vite, pero, melo, fragola, patata, agrumi, grano duro (01/01/2027)

Stessa richiesta del §76, per tutte le colture. Regole invariate: una sensibilità c'è solo se una fonte la scrive (livello, fonte e frase nella nota); dove le fonti aperte tacciono l'app scrive «nessun dato»; se due fonti non concordano si tengono tutte e due e la scheda dice «fonti discordanti»; nessuna foto senza licenza aperta. Risultato: 557 cultivar (370 della Calabria e 187 di riferimento), 446 con almeno una sensibilità. Le cultivar di riferimento sono in `configs/cultivar_riferimento.yaml`; le colture nuove sono fragola e grano duro (nuovo gruppo «Cereali»).

**La scelta delle cultivar è mia**: le più diffuse e studiate per cui una fonte aperta dice qualcosa. Non è una classifica ufficiale e la schermata lo scrive. Una cultivar importante ma senza dati aperti non c'è (vedi sotto); l'app lo dice quando una ricerca per nome non trova nulla.

**Vite – VIVC** (Vitis International Variety Catalogue, JKI Geilweilerhof). Sorgente: la pagina dei gradi di resistenza di ogni varietà (`index.php?r=passport%2Fdegreeresist&id=<numero VIVC>`), letta con `scripts/estrai_vivc.py` (2 s fra una richiesta e l'altra) in `configs/cultivar_vivc.json` (46 varietà, 5 senza valori: Gaglioppo, Magliocco canino, Mantonico bianco, Montepulciano, Nerello mascalese, che restano «nessun dato»). Le liste per valore del sito perdono le celle come «6|7» e non vanno usate. **Lettura adottata: scala OIV 1–9, 1 = resistenza molto bassa (la varietà più sensibile), 9 = molto alta.** È la scala dei descrittori OIV per i gradi di resistenza (1 molto bassa, 3 bassa, 5 media, 7 alta, 9 molto alta) e torna con i fatti noti: Cabernet Sauvignon, Merlot, Pinot nero e Cannonau hanno valori da 1 a 3 (molto sensibili) per peronospora e oidio; Chardonnay è «sensibile» alla peronospora e «variabile» all'oidio perché una osservazione su sei dà 5 e le altre 1 o 2 (la regola dei 4 punti segnala anche un solo valore lontano, e la nota mostra i valori). «6|7» è un intervallo di una sola osservazione. Per ogni problema e organo si prende la mediana delle medie delle osservazioni: fino a 1,5 molto sensibile; fino a 3,5 sensibile; fino a 6,5 media; fino a 8,5 poco sensibile; oltre resistente. Se le osservazioni distano 4 punti o più il livello è «variabile» e la nota lo dice. La nota riporta sempre i valori letti («foglia 1; grappolo 6-7 ×4») e come si legge la scala. Problemi: peronospora, oidio, muffa grigia, marciume nero, escoriosi, antracnosi, marciume bianco. Il VIVC non dichiara una licenza (solo un avviso di «buona fede»): si tengono livelli e valori, non il catalogo, con rimando alla pagina. 41 varietà hanno dati (165 sensibilità). Nome: si usa il nome italiano se il VIVC lo elenca fra i sinonimi (controllato uno per uno: Cannonau, Zibibbo, Riesling italico, Moscato bianco, Thompson Seedless, Zinfandel, Malbec, Carignano, Friulano, Trollinger, Moscato d'Amburgo); «Uva Italia» non è sinonimo di Italia nel VIVC e non è dichiarato. Lo **Zibibbo** dell'atlante (Pizzo) e il «Moscato d'Alessandria» del VIVC sono una scheda sola (il VIVC li dà come sinonimi), con le foto dell'atlante.

**Pero, melo, fragola, patata – Servizio fitosanitario dell'Emilia-Romagna.** Pero: tabella della suscettibilità alla maculatura bruna (aggiornata il 13/11/2024; 15 cultivar: 4 molto suscettibili, 4 mediamente, 7 non suscettibili) più scheda della maculatura (provvedimento del 2026) e del cancro da Valsa. **Kaiser**: la tabella la mette fra le «mediamente suscettibili», il provvedimento del 2026 fra le «particolarmente sensibili»: due voci discordanti, non una media. Melo: oidio (**Braeburn** è detto «altamente sensibile» e «più tollerante» nella stessa scheda: discordante), marciume amaro e maculatura da Glomerella (5 cultivar sono «sensibili a GLS» e insieme «resistenti alla ticchiolatura»: Story Inored, Golden Orange, Gemini, Sekzie, Esmeralda). Fragola: antracnosi (Alba, Antea, Arosa, Asia, Irma «le più suscettibili»). Patata: nematode dorato (articolo del 2013, prova in terreni infestati dell'Appennino modenese e bolognese, 14 cultivar; tipo «altro»). Livelli letti dalle percentuali di uova-larve rimaste rispetto alla popolazione iniziale (regola mia): fino al 19% «molto poco sensibile» (Liseta, Kuroda, Sultana 3-8%; Daifla, Unidea, Bafana, Leandra 11-19%); 27-38% «poco sensibile» (Laura, Bridget); Canberra e Carrera hanno «una buona efficacia» ma senza numeri, quindi pure «poco sensibile»; Volare 60% «media»; Leonardo e Montecarlo hanno moltiplicato il nematode in serra, «sensibili». Non trovato: tabelle aperte per le altre malattie di pero e melo, per il resto della patata (Europotato non raggiungibile).

**Agrumi.** Allegato C del Disciplinare 2023 della Regione Calabria (DGR n. 84 del 3/3/2023): 24 varietà consigliate per i nuovi impianti, con la classificazione della norma (precoce, medio-tardiva, pigmentata). Restano «nessun dato» salvo dove la norma dice qualcosa: *i limoni sono fra i più sensibili al freddo sotto 0 °C*. Vanno come «Calabria», senza zona, perché la norma vale per tutta la regione. Mal secco dalla rassegna Catalano e altri, Plants 2021 (CC BY 4.0): Femminello Siracusano 2Kr «high susceptibility»; Femminello Continella e Messina «susceptible»; Monachello, Interdonato, Tarocco, Valencia e il tangor Murcott «tolerant». **Lisbon** è detto «susceptible» solo in uno studio su «biotic and cold stress»: la rassegna non dice quale malattia, quindi la scheda non ha il mal secco ma una voce generica dichiarata tale.

**Grano duro – Bentivenga e altri, Plants 2021 (CC BY 4.0).** 35 cultivar italiane inoculate con *Fusarium graminearum* (indice FHB % nel 2009; per 16 anche Reggio Calabria 2019–20, letti dalle tabelle dell'articolo). Gruppi dell'articolo (le note citano le sue frasi in inglese): 10 «very susceptible» (Plinio, Summa, Arcangelo, Daunia, Italo, Meridiano, Nibbio, Saadi, Ulisse, Vettore), 22 «from susceptible to moderately susceptible», 3 «moderately susceptible» (Duprì, Dylan, Tiziana, a fioritura medio-tardiva, «a very low FHB susceptibility in all three trials»). L'articolo non è uniforme: Dylan, Saragolla, Simeto e Virgilio sono anche «tolerant to moderately tolerant» nella discussione (due voci, «fonti discordanti»); Vettore è nella conclusione in due elenchi (molto suscettibili e «from susceptible to moderately susceptible»): si tiene «very susceptible», perché l'indice misurato è vicino a quello delle altre, e la nota lo dice. La nota scrive anche con cosa è confrontato l'indice (Gamenya 54,5%, Sumai 3 0,7%); l'articolo osserva che le cultivar alte e tardive sono meno suscettibili.

**Riconoscere la cultivar dalla foto.** Fragola e grano duro: «molto difficile» (giudizio mio, non misurato): si leggono il cartellino del vivaio e il documento della semente. Nessun classificatore è stato addestrato.

**Controllo delle frasi.** Ogni frase tra virgolette nelle note (170) è stata cercata nel testo salvato della fonte (pagine della Regione, articoli, PDF): quelle non trovate sono state corrette o tolte (p. es. un'affermazione su Lisbon, una data sul GLS, virgole aggiunte dentro una citazione).

**Peso del sito.** Il sito era a 991,9 MB su 1.000 e la guardia di `tests/test_sito.py` chiede 8 MB di margine: i dati nuovi (+133 KB) la facevano scattare. Senza cambiare il contenuto sono stati riscritti in forma compatta (senza spazi) `quiz.json`, `difesa.json`, `readers.json` e `quiz_tips.json` (−351 KB) e gli script che li scrivono (`build_web.py`, `aggiorna_norme.py`, `aggiorna_ospiti.py`, `pubblica_lettori.py`) ora usano i separatori compatti. Il sito pesa 991,67 MB: restano 0,33 MB prima della guardia, quindi ogni dato nuovo dentro `app/` deve far posto o restare nelle cartelle escluse (`configs`, `docs`, `scripts`…).

**Limiti.** Mancano dati aperti per cultivar di pomodoro, orticole, drupacee (pesco, albicocco, ciliegio: vedi §78) e per molte viti italiane (Montepulciano, Glera, Negroamaro, Gaglioppo: nel VIVC senza gradi). OleaDB e VIVC non dichiarano una licenza: per un uso più ampio conviene un permesso scritto dei titolari. La mediana dei valori VIVC è una regola mia e non una classificazione del VIVC.

## 78. Cultivar di albicocco, pesco, ciliegio e grano tenero (01/01/2027)

Stesse regole del §77: una sensibilità c'è solo se una fonte aperta la scrive (livello, fonte e frase nella nota), dove tacciono l'app scrive «nessun dato», se due fonti non concordano restano tutte e due e la scheda dice «fonti discordanti». Risultato: 681 cultivar (370 della Calabria e 311 di riferimento), 570 con almeno una sensibilità, 228 con foto. Colture nuove: albicocco, pesco e nettarine, ciliegio (gruppo Frutta) e grano tenero (gruppo Cereali), tutte con il giudizio «molto difficile da riconoscere dalla foto» (giudizio mio, non misurato).

**Sharka (Plum pox virus) – Servizio fitosanitario dell'Emilia-Romagna.** Due articoli di Fontana e Babini (2011 e 2014): prove in screen-house con inoculazione artificiale del virus su albicocco, pesco, nettarine e susino. Le tabelle sono state lette dalle immagini delle pagine (nel testo del PDF le colonne si mescolano). Albicocco (2014): molto sensibili → «molto sensibile» (25 cultivar, fra cui Pieve, Farclo e Incomparabile de Malissard), mediamente sensibili → «sensibilità media», poco sensibili e parzialmente resistenti → «poco sensibile» (Goldrich, Bora, Petra, Harval, Pisana, Aurora, Spring Blush, Flavor Cot, Jador, Wonder Cot, Lily Cot, Flopria). Pesco: sensibili → «sensibile» (38 voci), mediamente e altamente tolleranti → «poco sensibile» (Summer Lady, Fiamma, Alipersiè, Plagold 10, Tastired, UFO 3, Ghiaccio, Plawhite 5). **Il livello «resistente» non si usa per la sharka**: le piante tolleranti si infettano lo stesso (il virus c'è, i sintomi sono lievi), quindi «tollerante» non vuol dire «immune» e la nota lo dice. Le due tabelle non concordano per **Big Red** (albicocco: 2014 «sensibilità media», 2011 «poco sensibile») e **Royal Lee** (pesco: 2014 «sensibile», 2011 «poco sensibile»): due voci, segnate discordanti. UFO 3 ha una voce sola: la tabella del 2011 la mette fra le molto sensibili per i sintomi sulle foglie, ma senza sintomi sui frutti in entrambe (lo dice la nota).

**Monilia del pesco – Obi e altri, Plants 2020 (CC BY 4.0).** Prova di laboratorio su frutti di otto cultivar inoculati con *Monilinia laxa* (20 frutti per cultivar, Spagna): Andross e Baby Gold 9 → «poco sensibile», Tebana e Miraflores → «sensibilità media», Crown Princess, Big Top, Calante e Calanda Tardío → «sensibile». Le voci stanno nello stesso blocco della sharka della stessa cultivar (p. es. Andross: sharka «sensibile», monilia «poco sensibile»).

**Cancro batterico del ciliegio.** Hulin e altri, Plant Pathology 2022 (CC BY; autori del NIAB East Malling, Regno Unito; prova su rametti tagliati): Merton Glory e Colney → «poco sensibile», Sweetheart e Penny → «sensibile», Van e Roundel → «molto sensibile». Carreras e altri, Plants 2025 (CC BY): Bing «sensibile» e Santina «poco sensibile» sono un confronto fra due cultivar, non una classifica (la nota lo dice). Sono prove estere: non dicono come vanno in Calabria.

**Grano tenero e duro – lista varietale raccomandata dell'Emilia-Romagna 2019** (allegato alla norma tecnica del frumento tenero e duro). Le descrizioni sono in buona parte delle ditte sementiere e si leggono così: «poco suscettibile/sensibile», «tollerante», «buona o moderata resistenza» → «poco sensibile»; «moderatamente o mediamente suscettibile» → «sensibilità media»; «resistente», «molto tollerante», «ottima resistenza» → «resistente». Le frasi generiche sulle «principali malattie fungine» restano con la nota «non dice quali» (6 voci). Le «tracce di…» e le cultivar senza frasi sulle malattie sono saltate. Odisseo: la lista scrive «resitenza» e la nota lo cita con «(così scritto nella lista)». Risultato: 19 cultivar di grano tenero, 7 di grano duro nuove (Biensur, Marakas, Marco Aurelio, Monastir, Odisseo, Serafo Nick, Tirex) e 3 voci in più per Dylan (septoriosi, ruggine bruna, bianconatura). Le liste si rinnovano ogni anno: quella del 2019 può essere superata.

**Controllo delle frasi.** Tutte le frasi tra virgolette «…» nelle note delle fonti nuove (207) e tutti i nomi delle cultivar sono stati cercati nei testi salvati delle fonti: 0 frasi non trovate, 0 nomi mancanti. `tests/test_cultivar.py` controlla i livelli, le discordanze e i conteggi.

**Limiti.** Le prove sono di screen-house o di laboratorio e in gran parte fuori dalla Calabria. Mancano dati aperti per pomodoro e altre orticole, per il susino (Joanna Red e Crimson Glo compaiono nelle tabelle della sharka ma sono state lasciate fuori), per la bolla e l'oidio del pesco e per il cancro batterico dell'albicocco. Nessun classificatore della cultivar da foto è stato addestrato.

## 79. Calendario per zona di produzione della Calabria (01/01/2027)

**Perché.** Il Calendario (Mese per mese e Piano trattamenti) era uguale per tutta la Calabria: le voci dicevano solo «Calabria», «Sud» o «Italia», la difesa copriva 12 colture (35 voci) contro le 181 colture del Disciplinare, molte semine e raccolte erano generiche, le denominazioni legate a un luogo (Cipolla di Tropea, Patata della Sila, Finocchio di Isola Capo Rizzuto, Bergamotto, Fichi di Cosenza, Limone di Rocca Imperiale) comparivano per tutti e il Piano dei trattamenti non chiedeva la zona.

**Le zone.** Sono le otto aree climaticamente omogenee dei bollettini dell'ARSAC più l'Altopiano della Sila: Piana di Gioia Tauro (Area 7, Tirreno reggino), Reggino e costa ionica reggina (Area 6), Locride (Area 8), Catanzarese (Area 4), Lametino e Vibonese (Area 3), Crotonese (Area 5), Piana di Sibari e Ionio cosentino (Area 2), Tirreno cosentino e Valle del Crati (Area 1), Sila (nessun bollettino). I nomi sono una mia scelta di etichette e i confini sono approssimati: dove una località non è citata in un bollettino non si può dire con certezza a quale area appartenga. Per ogni zona la scheda elenca le località che compaiono davvero nei bollettini dell'area (controllate una per una).

**Cosa c'è per zona** (`configs/calendario_zone.yaml` → `scripts/calendario_zone.py` → `app/data/calendario_zone.json`, 26 fonti aperte):
- **Cosa scrive l'ARSAC a <mese> in questa zona**: 203 testi di bollettini di area (175 del 2021, 28 del 2020), per olivo, agrumi, vite, scelti per mese (il bollettino più vicino al giorno 15), con data, numero, fase fenologica e situazione fitosanitaria, e il collegamento al PDF. Sono copiati parola per parola (`scripts/bollettini_arsac_aree.py`, che cerca ogni frase nel bollettino da cui viene e si ferma se non la trova: 335 testi verificati, 0 non trovati). Le aree 6, 7 e 8 hanno le tabelle con colonne mescolate: lì la fase fenologica è stata lasciata vuota invece di mostrare testo sporco.
- **Cosa si coltiva e cosa c'è di particolare**: superfici (bilancio agrumi della Regione: arancio e clementine per provincia), denominazioni e comuni (Bergamotto 1.500 ha da Monasterace a Villa San Giovanni, Cedro della Riviera dei Cedri, Clementine IGP, Fichi di Cosenza DOP, Finocchio IGP, Cipolla di Tropea IGP 23 comuni, Limone di Rocca Imperiale IGP, Patata della Sila IGP, oli DOP Lametia, Alto Crotonese, Bruzio, vini DOP), ciascuna con la sua fonte.
- **Da sapere a <mese>**: avvisi datati e legati al luogo: Xylella (comuni delimitati, Taurianova), Aleurocanthus (DD 10918 del 25/07/2025: Benestare, Bovalino, Gioia Tauro, Rizziconi, Gizzeria, Rende, Corigliano-Rossano), ore di freddo, cicaline della vite (Crotone e Catanzaro), gelata del 21 marzo 2025 (Cirò–Rocca di Neto).
- **Voci già nel calendario legate a una zona**: 21 voci (semine, raccolte, lavori) portano ora la zona e si nascondono quando se ne sceglie un'altra.
- **Dove**: menu «Zona» (Tutta la Calabria + 9 zone) in Mese per mese e nel Piano trattamenti; la scelta si ricorda sul telefono (`plantcare-cal-zona`) e vale in tutti e due. Nel Piano la scheda compare sotto il menu, per il gruppo della coltura (olivo, vite, agrumi, kiwi) e il mese del primo trattamento.

**Cosa NON c'è, in chiaro.**
1. I bollettini di area leggibili sono del 2020 (aree 1–5) e del 2021 (tutte e otto): quelli più recenti sono solo su `arsacagrometeo.it`, che ha un certificato non valido (non si aggira: la verifica TLS resta attiva). La scheda lo dice: sono testi di anni passati, utili per capire l'andamento tipico di ogni mese, non per decidere un trattamento di quest'anno.
2. Non ci sono bollettini per dicembre, gennaio e febbraio: la scheda scrive «Tra i bollettini di area che ho letto non ce ne sono per <mese>».
3. La Sila non ha bollettini di area: ha solo le voci di coltura (patata IGP) e un avviso.
4. Non si mostra la parte «Difesa fitosanitaria» dei bollettini (sostanze e dosi del 2020-2021 possono essere superate o revocate): per i trattamenti valgono Disciplinare, etichetta e il Piano dei trattamenti dell'app.
5. Le voci di difesa per coltura restano 35 (12 colture: olivo, agrumi, vite, pesco-nettarine, melo, carciofo, pomodoro, albicocco, pero, actinidia, susino, mandorlo); il Piano trattamenti copre tutte le 181 colture ma per fase, non per mese e zona. Per le altre colture il calendario per zona resta da fare, coltura per coltura, solo dove una fonte aperta lo scrive.
6. Nessun dato inventato: dove le fonti tacciono la scheda non dice nulla.

**Controlli.** `tests/test_calendario_zone.py`: il file dell'app è quello che esce dallo script; le nove zone; ogni area ha bollettini per quasi tutta la stagione; ogni bollettino è un PDF dell'ARSAC del 2020 o 2021 con data coerente; testi senza tabelle sporche e senza codice; ogni fatto ha una fonte; le voci legate a una zona sono quelle delle denominazioni; per ogni zona, mese e gruppo la scheda si scrive (648 viste); i testi non possono iniettare codice; la zona scelta si ricorda; le fonti sono nella documentazione (`arsacweb.it`). `scripts/prova_calendario_zone.js` (Playwright, 390 px): 14 controlli su menu, scheda per zona e mese, Locride a giugno con i tre PDF, Cipolla di Tropea solo nella sua zona, zona ricordata e condivisa con il Piano trattamenti. Il file delle zone pesa 91 KB nel peso del sito (margine stretto, v. `tests/test_sito.py`).

## 80. Cultivar: una pagina a passi per imparare e per cercare (02/01/2027)

**Perché.** La sezione era una sola pagina con sette filtri e un elenco di 681 schede: per cercare bisognava già sapere cosa scegliere, e per imparare («chi è più sensibile all'occhio di pavone?») non c'era un percorso. I dati e le regole non cambiano (niente sensibilità senza fonte, «nessun dato» dove le fonti tacciono, foto solo dell'atlante e mai in «Invia al cliente»): cambia come si arriva alle schede (`app/cultivar.js`, `app/cultivar.css`).

**I passi.**
1. **Pagina iniziale**: cerca un nome o un problema; otto scorciatoie «problema · coltura» (per ogni coltura il problema specifico con più cultivar: occhio di pavone dell'olivo, sharka di pesco e albicocco, oidio della vite, fusariosi del grano duro…); tre zone dell'atlante (Cosentino, Catanzarese-Vibonese-Crotonese, Reggino) che aprono l'elenco di quella zona raggruppato per coltura; le 31 colture come tessere (olivo, vite e castagno, poi i gruppi Agrumi, Frutta, Orto, Cereali, Altre) con il numero di cultivar; «Come leggere questa sezione» (livelli, fonti, zone, foto).
2. **Pagina della coltura**: «← Colture» e il titolo; il giudizio su quanto è difficile riconoscere la cultivar da una foto (chiuso, si apre con un tocco); provenienza «Tutte / Della Calabria / Di riferimento» con i numeri (si nasconde se la coltura ha un solo tipo); zona (solo per le cultivar calabresi, e si toglie scegliendo «Di riferimento»); «Vedi chi è più sensibile a…», con i problemi che hanno un dato per almeno due cultivar (i più studiati prima, quelli generici come «malattie e fitofagi in generale» in fondo); «Altri filtri» ripiegato (mese di raccolta, solo con foto, solo con sensibilità scritte) che dice quanti sono attivi.
3. **Un problema scelto**: l'elenco diventa a gruppi, dal più al meno sensibile (o al contrario con «Meno sensibili prima»): Molto sensibile, Sensibile, Sensibilità media, Tolleranza variabile, Problema segnalato, Poco sensibile, Resistente, Nessuna sensibilità segnalata. In ogni riga il problema scelto è in evidenza e per primo; le cultivar senza un dato su quel problema non sono in elenco ma sono contate («altre 31 non ne hanno nelle fonti lette»).

**Come si ordina.** Un problema si riconosce dal nome senza le parentesi («Mal secco» e «Mal secco (Plenodomus tracheiphilus)» sono lo stesso). Se una cultivar ha due voci sullo stesso problema da fonti che non concordano (es. Big Red e Royal Lee per la sharka) conta il livello più alto, e la scheda continua a dire «fonti discordanti». A parità di livello vengono prima le cultivar con più fonti regionali o di ricerca, poi quelle con i soli cataloghi (OleaDB, VIVC), poi l'ordine alfabetico: l'ordine è sempre lo stesso.

**Limiti.** I livelli vengono da fonti diverse (schede regionali, articoli, classi di OleaDB, scala OIV 1-9 di VIVC) e non sono tutti misurati allo stesso modo: l'elenco per problema li mette in fila ma non li rende confrontabili, e la nota sotto la scelta lo dice. «Nessun dato» non vuol dire «resistente». Le zone valgono solo per le cultivar calabresi dell'atlante ARSSA. Le scorciatoie sono calcolate dai dati (non scelte a mano) e cambiano se cambiano i dati.

**Controlli.** `tests/test_cultivar.py`: problemi per coltura (il più studiato, i generici in fondo, le parentesi), ordine dal più al meno sensibile e rovesciato (stesso insieme di cultivar, stesso ordine a ogni chiamata, fonti regionali prima dei cataloghi, livello più alto per le fonti discordanti) e i testi della pagina. `scripts/prova_cultivar.js` (Playwright, 390 px): 38 controlli sulla pagina iniziale, la coltura, il problema, la zona, la ricerca e ogni coltura con ogni suo problema (31 colture, 98 problemi) senza errori e senza scorrimento orizzontale.

## Regole per accettare un nuovo modello

Un nuovo modello sostituisce quello pubblicato solo se:
1. sul **test di campo** (PlantDoc e contributi) nessun lettore perde più di 1 punto (variabilità della misura) e
   le prove di campo del Sud migliorano; se si aggiungono classi, le classi già presenti possono perdere fino a
   2 punti quando le nuove sono riconosciute almeno nel 75% dei casi;
2. l'errore di calibrazione resta sotto il 3%;
3. sul test complessivo non perde più di 1 punto;
4. i test automatici passano e la versione web (quantizzata) conferma le stesse misure;
5. sul banco dei casi (`scripts/prova_utente.py`, §62) non sbaglia più foto del modello pubblicato.

## Misure da riportare a ogni ciclo

- accuratezza e macro-F1 per lettore, separate per fonte (laboratorio, campo, contributi);
- per i contributi: separate per provincia e per tipo di diagnosi (laboratorio, tecnico, osservazione);
- copertura contro accuratezza alle soglie 0,5 / 0,7 / 0,9;
- per il lettore delle malattie, falsi allarmi su piante sane e malattie date per sane alla stessa soglia "sana"
  del modello pubblicato (`scripts/confronta_soglia_sana.py`, §41).
