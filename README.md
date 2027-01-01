# PlantCare

**Apri l'app:** https://ringhiosaverio-code.github.io/riconoscimentopiantemalattiecarenze/ (funziona da telefono: il modello gira nel browser, la foto non lascia il dispositivo).

Sistema di riconoscimento visivo (deep learning) per piante di interesse agrario, con l'obiettivo di:

1. **riconoscere la coltura**, con priorità alle colture di maggior interesse agrario in Italia e a quelle tropicali/subtropicali presenti in Calabria;
2. **riconoscere malattie** di origine fungina, virale, da viroidi, batterica e da danni di insetti;
3. **riconoscere insetti** distinguendo gli **entomofagi** (utili) dai **fitofagi** (dannosi);
4. **stimare carenze nutrizionali** macro (N, P, K, Ca, Mg, S) e micro (Fe, Mn, Zn, Cu, B, Mo, Cl) dalle foto.

> **Avvertenza.** PlantCare è uno strumento di **supporto alla decisione**, non una diagnosi.
> Le immagini descrivono sintomi, non sempre la causa. Virus e viroidi richiedono conferma di laboratorio.
> Le carenze hanno sintomi confondibili con virosi, stress idrico e parassiti: il sistema può rispondere **"non determinabile"**.

## Colture prioritarie

- **Priorità 1 (Italia):** frumento tenero e duro, mais, vite, **olivo**, pomodoro, patata, melo, pero, pesco, ciliegio, kiwi, arancio, limone, mandarino, nocciolo, fragola, lattuga, peperone, melanzana, zucchina, cetriolo, carciofo, **aglio**, **broccolo**.
- **Priorità 2 (Calabria, tropicali/subtropicali):** bergamotto, avocado, banano, cherimoya, fico d'India.
- **Priorità 3 (interesse locale in Calabria):** **cipolla rossa di Tropea**, **peperoncino calabrese**.

Ogni malattia è descritta per **organo colpito**: foglia, frutto, fiore, infiorescenza, fusto, ramo, tronco, radice, tubero, bulbo. L'utente indica la parte colpita e il sistema ne mostra i sintomi. Le colture con poche malattie note (cherimoya, nocciolo, fico d'India) sono dichiarate come tali.

Le colture di priorità 2 e 3 hanno poche immagini pubbliche: per loro serve raccolta propria (vedi `docs/dataset.md`).

## Stato del progetto

| Area | Stato |
|---|---|
| Tassonomia (colture, agenti, malattie, insetti, nutrienti) | Versione 0.2.0 in `configs/taxonomy.yaml` |
| Pipeline dei dati (PlantVillage, IP102, manifest, duplicati, immagini corrotte) | Implementata e testata su dati sintetici |
| Addestramento multi-task (baseline) | Implementato e testato su dati sintetici |
| Metriche (F1 per classe, ECE, copertura vs accuratezza) | Implementate |
| Inferenza con astensione e avvertenze | Implementata |
| Interfaccia web e API (`/predict`) | Implementata |
| Schede per agronomi (malattie per organo, insetti, colture, carenze) | Implementate (`/api/*`), 77 malattie su 32 colture |
| Feedback degli agronomi (sì/no e correzione) | Implementato, attivo con `PLANTCARE_FEEDBACK_DIR` |
| Immagine Docker per la pubblicazione | Scritta, **non ancora costruita né provata** |
| **Baseline reale su PlantVillage e IP102** | **Non ancora eseguita**: i dati non sono stati scaricati in questo ambiente |
| Dati per carenze, viroidi, entomofagi | Da raccogliere (piano in `docs/dataset.md`) |

## Lettori ottici

L'app usa la fotocamera del telefono o del computer (oppure una foto caricata) e la passa a quattro **lettori ottici**:

| Lettore | Cosa riconosce | Dati di addestramento |
|---|---|---|
| Coltura | la specie coltivata | PlantVillage, PlantDoc, iNatAg (iNaturalist), dataset AgML per coltura |
| Malattia | malattie e danni visibili | PlantVillage (laboratorio), PlantDoc, PlantWild e FieldVitis (campo), dataset AgML (vite, limone, pomodoro, melanzana, patata, cipolla, peperoncino, banano, cavolfiore, *Tuta absoluta*), iNaturalist (malattie della Calabria), DiaMOS (pero in campo), virus della vite, dataset aperti di campo CC BY (esca delle Marche, agrumi del Marocco, limone, peronospora, peperone), foto verificate a vista da bollettini, tesi e dispense del Sud (solo addestramento), poche foto da letteratura ed EPPO per il mal secco degli agrumi |
| Insetti e acari | 102 specie di insetti dannosi | IP102 (uso accademico) |
| Carenze | sintomi di carenza, carenza di calcio, eccesso di azoto | dataset AgML di limone, peperoncino e pomodoro (etichette degli autori; il nutriente è indicato solo per calcio e azoto) |

**Risultati** (dettagli in `docs/lettori-ottici.md`): sulle foto di campo il lettore della malattia raggiunge il 76% (PlantDoc), quello della coltura il 79-89%, quello degli insetti il 74% (IP102). Su foto di laboratorio (PlantVillage) si arriva al 99%: la differenza indica che servono più foto di campo.

**Colture aggiunte dopo il modello.** Il lettore della coltura del modello pubblicato conosce 56 colture. Altre 81 (cavoli, rapa, ravanello, spinacio, bietola, carota, sedano, prezzemolo, basilico, porro, zucca, patata dolce, okra, ceci, lenticchie, lupini, fagiolo dell'occhio, arachide, noce, pastinaca, valerianella, topinambur, erba cipollina, salvia, rosmarino, origano, menta, timo, alloro, orzo, avena, segale, riso, sorgo, girasole, erba medica, sulla, rabarbaro, agretti, gelso, corbezzolo, cappero, dattero, cotogno, giuggiolo, sambuco, mirto, nespolo comune, amarena, pino domestico, ribes, goji, guaiava, mora e rovo, sorbo, coriandolo, aneto, melissa, lavanda, borragine, acetosa, rafano, portulaca, dragoncello, crescione, physalis, camomilla, zucca lunga, trifoglio, veccia, lupinella, loglio, tabacco, lino, luppolo, miglio, senape, liquirizia) le legge un lettore supplementare da 157 KB (`app/data/colture_nuove.json`) che guarda l'impronta BioCLIP 2 già calcolata dal modello: nessun nuovo scaricamento. Sulle foto di prova di iNaturalist le colture nuove sono giuste nel 91% dei casi e le colture del modello perdono 0,4 punti (94,4% → 94,0%). Gli agrumi minori (cedro, lime, pomelo) sono stati provati e scartati: sulle foto di agrumi vere facevano più danni che bene. Quattro candidate non sono state aggiunte: lampone, mirtillo e soia perché il modello le conosce già, la colza perché si confonde con le cime di rapa. Metodo, elenco delle foto con autori e licenze, limiti: `docs/miglioramento.md`, sezioni 69, 70 e 72. La fumaggine degli agrumi si legge meglio con una spinta sulla classe (sezione 71): sulle 12 foto di prova di campo giuste da 6 a 10 e sul banco dei casi da 24 a 27 su 36, senza cambiare il modello né i falsi allarmi.

Ogni lettore restituisce una **probabilità calibrata** (temperature scaling sulla validazione) e l'app mostra la sua **affidabilità misurata sul test**, separata per fonte (laboratorio o campo). Sotto la soglia di confidenza il lettore risponde "non determinabile".

L'elenco dei dataset, con licenza e citazione, è in `configs/external_datasets.yaml`. Il download è riproducibile con `python -m plantcare.data.download`, l'importazione con `plantcare import-external`, l'addestramento con `plantcare train-readers`.

## Quiz

La scheda **Quiz** dell'app mostra una foto a caso e cinque risposte (quattro nella versione con server), una sola corretta. Le categorie sono colture, malattie e danni, insetti e acari, carenze, oppure tutte mescolate.
- Le foto vengono dai dataset scientifici usati per l'addestramento, con l'etichetta dei loro autori.
- Le risposte sbagliate sono scelte tra le classi della stessa categoria; per le malattie, quando possibile, tra quelle della stessa coltura. Nell'app fino a tre di loro sono le specie che si confondono più spesso con quella giusta (secondo il modello), e dentro ogni specie tornano più spesso le foto su cui anche il modello esita (`configs/quiz_verifica.json`, `scripts/verifica_quiz.py`).
- La risposta corretta resta sul server fino alla risposta, e l'immagine viene servita senza esporre il percorso del file.
- Dopo la risposta compare la spiegazione dalla scheda: agente, sintomi, organi colpiti, avviso di laboratorio. Se la risposta è sbagliata, l'app spiega perché: come distinguere le malattie simili (`configs/quiz_tips.yaml`), causa diversa, sintomi a confronto.

Nell'app del browser il quiz va a **giri da 10 domande**: la foto (toccata si ingrandisce), le risposte e «Avanti» stanno in una schermata di telefono; dopo un errore compaiono affiancate la foto scelta e quella giusta, come distinguerle e la video-lezione. Gli errori tornano nel «Ripasso di oggi» dopo 1, 3 e 7 giorni (`app/quiz_giri.js`), e «Foto sbagliata?» nasconde la foto sul telefono e prepara l'elenco da mandare. Si può scegliere anche una sola coltura (olivo, agrumi, vite, frutta, orto, campo).

Nell'app del browser il quiz ha circa 9.300 foto, con **il Sud Italia e la Calabria in primo piano**. Escluse le domande di ripasso:
- 7 domande su 10 riguardano colture tipiche del Sud e della Calabria (olivo, agrumi, vite, pomodoro, peperone, melanzana, cipolla di Tropea, fico, fico d'India, melograno, kiwi, fragola), con le loro malattie e i loro insetti, e le specie scelte per la Calabria da iNaturalist ed EPPO;
- 2 su 10 riguardano le altre colture e avversità del Disciplinare calabrese;
- 1 su 10 riguarda il resto.

In ogni gruppo si sceglie prima la specie e poi la foto, così compaiono tutte le specie e non solo quelle con più foto. C'è anche la categoria "Solo Sud Italia e Calabria". Le fonti:
- fino a 30 foto per coltura, malattia o carenza da PlantDoc e dai dataset Project-AgML (CC BY 4.0);
- circa 4.100 foto da iNaturalist, prima quelle scattate in Calabria e poi nel resto d'Italia (osservazioni con identificazione confermata dalla comunità, licenze CC0, CC BY o CC BY-NC, autore e link all'osservazione sotto ogni foto) di olivo, agrumi, vite e altre arboree, e di 44 insetti e 15 malattie citati nel Disciplinare, come mosca delle olive, cocciniglie degli agrumi, occhio di pavone e rogna dell'olivo (`configs/quiz_calabria.yaml`, `scripts/import_inat_quiz.py`);
- per le specie del Sud con poche foto su iNaturalist (tripide dell'olivo, cicalina africana della vite, mal secco, antracnosi della vite, fumaggine, psilla del pero e altre) foto di Bugwood (CC BY-NC 3.0 US), dell'EPPO (uso didattico) e figure di articoli ad accesso aperto CC BY 4.0, verificate a vista (`scripts/import_quiz_extra.py`);
- per gli insetti di IP102 (Wu et al. 2019, **solo per uso accademico**, indicato sotto ogni foto) fino a 20 foto per quelli citati nel Disciplinare e 6 per gli altri.

Tutte le foto sono state controllate: il modello dell'app le ha lette una per una e quelle dubbie (risposta giusta poco probabile, oppure un'altra specie molto probabile) sono state guardate a vista, come tutte le foto di IP102 rimaste. Ne sono state tolte circa 1.500 (`configs/quiz_esclusi.yaml`, con il motivo per ciascuna):
- scritte, marchi e figure composte (circa 440), soprattutto nelle foto di IP102 prese dal web;
- sintomo o soggetto non visibile: piante lontane, paesaggi, foglie senza segni (circa 340);
- disegni, viste al microscopio ed esemplari da collezione su fondo uniforme (circa 180);
- pianta, specie o sintomo sbagliati (circa 310): oidio delle cucurbitacee fotografato su tarassaco, Xylella su querce americane, ruggine del susino sull'anemone (l'ospite alternativo), virus del mosaico del cetriolo su viole e piante ornamentali, specie di IP102 con l'etichetta sbagliata;
- doppioni;
- etichette inaffidabili del dataset Project-AgML «lemon leaf disease» (233 foto): foglie rosicchiate date per carenze, lesioni tipo cancro date per antracnosi, foglie secche.

Al loro posto ci sono foto sull'ospite giusto, scelte da Bugwood ed EPPO in base alla pianta indicata nella scheda e guardate a vista: Xylella su olivo in Puglia, oidio su cucurbitacee, oidio di Leveillula su pomodoro e peperone, ruggine del susino su Prunus, virus del mosaico del cetriolo su ortaggi. Alle foto dell'EPPO si taglia la striscia in basso con il nome scientifico, che dava la risposta. Una foto di IP102 tolta non viene sostituita con un'altra mai guardata: la specie resta con meno foto.

Le risposte sbagliate tornano più spesso (4 domande su 10 sono di ripasso) finché non si risponde giusto. Dopo ogni domanda su malattie e insetti c'è una scheda in sintesi: nome scientifico, ordine e famiglia, causa, colture, se serve il laboratorio, se è regolamentato, dove compare nelle norme di difesa della Calabria. Le foto già viste tornano solo dopo aver visto tutte le altre. Per radici, tuberi e bulbi non sono stati trovati dataset ripubblicabili: servono le foto raccolte con l'app.

Nella versione con server il quiz è attivo quando ci sono le immagini e il manifest (`data/processed/manifest_v2.csv`, oppure `PLANTCARE_QUIZ_MANIFEST` e `PLANTCARE_QUIZ_DATA`).

## Corsi

In cima alla scheda **Corsi e lezioni** ci sono «Continua da dove eri» (l'ultima lezione o l'ultimo corso) e «Prima della visita» (`app/visita.js`): si sceglie la coltura e compaiono le avversità del mese dal calendario con i prodotti registrati e ammessi dal Disciplinare, quelle in arrivo il mese dopo, lavori, semine e raccolte, le video-lezioni e 5 domande.

La scheda **Corsi** dell'app raccoglie le foto del quiz in 14 corsi di riconoscimento, ciascuno diviso in lezioni brevi: una lezione introduttiva su come si guarda (cosa controllare, con quale lente, in che stagione), poi i gruppi di specie con una foto d'esempio, cosa guardare e l'autore della foto, e alla fine le coppie che si confondono di più e come si distinguono.

- **Per argomento**: riconoscere le colture; malattie da funghi e peronospore (oidi, peronospore, ruggini, macchie fogliari, marciumi, funghi del legno, fumaggine); batteriosi, virosi e nematodi; insetti che pungono e succhiano (afidi, aleurodidi, psille, cocciniglie, cicaline, cimici, tripidi); insetti che rodono e scavano (minatrici, mosche della frutta, tignole e tortrici, nottue, rodilegno, coleotteri); acari; riconoscere il danno senza vedere l'insetto; carenze e disturbi nutrizionali; pianta sana, stress o malattia.
- **Per coltura**: agrumi, olivo, vite, orticole, fruttiferi; solo con le foto di quelle colture.

I corsi consigliati vengono dalle risposte del quiz: l'app ricorda, solo nel telefono, quante risposte sono giuste e sbagliate per ogni specie e coltura della foto. Consiglia i corsi con specie sbagliate all'ultima risposta, prima quelli con più errori e la quota di errori più alta (al più un corso per coltura, che altrimenti raccoglierebbe errori di argomenti diversi), e indica da quale lezione partire. Quando si risponde giusto a una specie sbagliata prima, il consiglio sparisce. Dopo una risposta sbagliata il quiz indica il corso e la lezione da ripassare; da ogni corso si può fare il quiz solo sulle sue foto.

Ogni specie dei corsi apre una **scheda approfondita**:
- **galleria per organo o stadio**: per le colture foglia, fiore, frutto, tronco o fusto, piantina, tuberi e bulbi; per insetti e acari uova, larva, neanide o ninfa, pupa, adulto, colonia e danno; per le malattie la foglia, il frutto, il ramo o il tronco;
- **quando si vede al Sud**: mese per mese, dalle osservazioni di iNaturalist;
- **testi**: per le colture portamento, organi e l'anno della coltura al Sud (fasi BBCH); per gli insetti gli stadi, il ciclo, quando e dove guardare; per le malattie il ciclo (svernamento, infezione, incubazione, sintomi), le fasi della coltura a rischio e i sintomi su ogni organo; poi danno, confusioni, situazione in Calabria e difesa.

I corsi per argomento hanno anche lezioni su ciclo e stadi (metamorfosi completa e incompleta, monitoraggio) e sul ciclo delle malattie fungine; i corsi per coltura hanno l'anno della coltura fase per fase, con le avversità da cercare in ciascuna.

Da dove viene la vista di ogni foto, nell'ordine:
1. le annotazioni di iNaturalist dell'osservazione: stadio, mina, galla, fiori e frutti (`scripts/corsi_annotazioni.py`);
2. l'organo indicato dalla fonte;
3. BioCLIP 2 senza addestramento, solo per le viste che riconosce bene: fiore, foglia, frutto, colonia (`scripts/corsi_viste.py`).

Le foto mancanti sono state cercate su iNaturalist (`scripts/corsi_foto.py`): licenza CC0, CC BY o CC BY-NC, autore citato. Sono 231, tutte guardate a vista; le 89 scartate sono elencate in `configs/corsi_foto_scartate.yaml`. I testi delle schede sono in `configs/corsi_schede.yaml`.

I corsi si scrivono in `configs/corsi.yaml` (titoli, testi delle lezioni, regole per scegliere le specie: lettore, causa, ordine o famiglia, nome, coltura) e `scripts/corsi.py` li costruisce in `app/data/corsi.json` dalle foto del quiz (chiamato anche da `scripts/build_web.py`). La scelta dei corsi da consigliare è in `app/corsi.js` (`tests/test_corsi.py`).

### Video-lezioni: piante, malattie, insetti e come agiscono i prodotti

Dentro **Corsi** c'è la sezione **Video-lezioni**: lezioni a passi (disegni vettoriali che si animano, leggeri; voce italiana naturale generata, salvabile sul telefono per la campagna, a schermo intero, con quiz anche sulle foto), divise in dieci gruppi: **le leguminose** (medica, sulla, trifogli, lupinella, ginestrino, vecce, fava, pisello, cece, lenticchia, fagiolo, lupino, soia, cicerchia, arachide, fieno greco, carrubo e i nemici comuni), **prati, erbai e pascoli per gli animali** (loiessa, festuche, mazzolina, cereali, mais, sorgo, fieno e insilato, meteorismo, nitrati, aflatossine ed erbe velenose), **la Calabria** (le otto aree dei bollettini ARSAC, agrumi, pomodoro, olivo (compresa la Xylella di Taurianova), vite e drupacee, per zona e per mese, la lotta e i prodotti Gowan, Mormino e AIFAR, con soglie e periodi; ogni numero ha il suo documento ARSAC o il Disciplinare), **piante e colture**, **malattie**, **insetti e acari**, **come agiscono i prodotti** Gowan, Mormino e AIFAR, **il rame, sale per sale e prodotto per prodotto** (idrossido, ossicloruro, solfato tribasico, poltiglia bordolese; e come difendono la pianta Airone, Cuproram, Assoram, Basiram, Hattrick, Electis e Bussola, con i numeri dell'etichetta) **i principi attivi uno per uno** (per ora tetraconazolo, penconazolo, tebuconazolo, spiroxamina e metrafenone, contro la peronospora zoxamide, cimoxanil, Reboot, fenilammidi, amisulbrom e fosfonato di potassio, e i biologici COS-OGA, Pythium oligandrum, Trichoderma e Bt kurstaki, e i prodotti contro insetti e acari: piretroidi con Botto, Dorotrin, Glorial e Forza, formetanato con Dicarzol, METI con Magister Ultra e Sanmite, exitiazox con Tenor SC, il coadiuvante Mago e lo zolfo nelle quattro forme Mormino: dove vanno nella pianta o nell'insetto, quale punto colpiscono, quando agiscono, etichetta e limiti; le frasi del produttore sono scritte come tali) e **i nutrienti e i concimi** (ferro con Sprinfer New, Ferquel, Ferrochelato e Ferro Magnesio, calcio, magnesio, boro e microelementi, azoto e potassio: cosa fanno nella pianta, cosa succede quando mancano e cosa dicono le schede dei concimi Gowan, Mormino e AIFAR; dalla diagnosi di una carenza si apre la lezione del nutriente) per i temi generali (scudo di contatto, prodotti che entrano nella foglia, momento d'azione, triazoli, peronospora, elicitori e fosfonati, microrganismi alleati, insetticidi sul sistema nervoso, Bt, acaricidi, chelati del ferro, coadiuvanti, resistenza). Le lezioni sulle malattie e sugli insetti si appoggiano a fonti aperte verificate (ciclo della malattia, quando e perché si manifesta, come si riconosce, cosa guardare). Anche i capitoli minori dei corsi hanno la loro lezione (psille, rodilegno, mosche delle radici e cecidomie, lumache, forbicine e formiche, altri acari, mais, soia e banano, funghi della patata). Ogni lezione ha testo breve, «da ricordare», domande di verifica con la spiegazione e le fonti. Si trovano nell'elenco a gruppi, dentro il capitolo del corso a cui appartengono, nella scheda di ogni specie, con «Video-lezione ▶» dopo la diagnosi e con «Come agisce ▶» accanto ai prodotti della Difesa; si cerca anche per malattia, insetto, coltura, prodotto, sostanza o codice (`frac 3`, `irac 3a`). Testi in `configs/lezioni_*.yaml`, disegni in `app/lezioni_scene*.js`, costruzione con `scripts/lezioni.py` (si aggiorna da sola con il controllo delle norme): vedi `docs/lezioni.md`.

In ogni lezione ci sono anche le **foto reali di campo** (per stadio dell'insetto, per organo della pianta e per fase della coltura, con autore, licenza, mese e luogo; da iNaturalist, Bugwood, EPPO, dataset e articoli scientifici ad accesso aperto; non entrano nei file per i clienti). Ogni lezione ha il riquadro **Invia al cliente**: crea sul telefono immagini (4:5), un PDF o un video (MP4) della lezione, con la frase che l'articolo 66 del regolamento (CE) 1107/2009 impone alla pubblicità dei prodotti fitosanitari e, se si vuole, nome e recapito dell'agente (restano solo nel telefono); si mandano con WhatsApp, e-mail o altre app. Vedi `docs/lezioni.md`.

## Consigli di difesa

La scheda **Consigli** prepara una ricetta come farebbe un tecnico della difesa integrata. Si scelgono:
- coltura;
- malattia o parassita;
- fase della coltura;
- situazione: prevenzione, primi sintomi o attacco in corso; per i parassiti, monitoraggio, forme giovani o infestazione.

Si possono indicare anche:
- giorni alla raccolta;
- produzione biologica;
- rispetto del Disciplinare;
- ultimo prodotto usato.

L'app mette in ordine i prodotti Gowan registrati e mostra perché. Le regole tengono conto di:
- posizionamento per fase nei programmi Gowan;
- tipo di azione scritto in etichetta;
- preferenza per i mezzi biologici e selettivi;
- alternanza dei gruppi FRAC e IRAC;
- esclusioni per fioritura e api, intervallo di sicurezza, stadi BBCH, Disciplinare della Calabria e stato UE delle
  sostanze.

La ricetta contiene:
- dose per ettolitro e per ettaro;
- quantità per la superficie e per la botte;
- numero massimo di trattamenti e intervallo;
- limiti del Disciplinare;
- rame metallo;
- coadiuvante MAGO;
- alternanza dei prodotti;
- concimi e biostimolanti facoltativi.

Sono **regole scritte con le loro fonti**, non una rete neurale (`configs/difesa/consigli_regole.yaml`, `app/consigli.js`).
Dettagli in [docs/consigli.md](docs/consigli.md).

## Preparazione della botte

La scheda **Botte** aiuta a preparare la miscela in tre passi:
1. la botte;
2. i prodotti;
3. il calcolo.

I prodotti si scelgono dal **catalogo Gowan**. Formulazione, tipo, contenuto di rame e, scelto l'uso registrato
sulla coltura, dose e limiti di etichetta si compilano da soli. Per i prodotti di altre aziende si scrivono i dati
dell'etichetta.
- **Proporzioni**: dal volume della botte e dalla dose di etichetta (per ettolitro, per ettaro o in percentuale) calcola quanto prodotto mettere e quanta superficie copre la botte.
- **Controlli**: segnala se la dose supera la massima di etichetta, per ettolitro o, con il volume d'acqua indicato, per ettaro. Per i rameici calcola i kg di rame metallo per ettaro e li confronta con i limiti del Disciplinare calabrese (28 kg/ha in 7 anni, media consigliata 4 kg/ha all'anno).
- **Miscibilità**: istruzioni numerate per caricare la botte, nell'ordine per tipo di formulazione. Segnala le incompatibilità documentate (zolfo con olio minerale e con prodotti alcalini, polisolfuro con olio), gli avvisi di temperatura e la prova in barattolo.

Le regole e le loro fonti sono in `configs/mixing_rules.yaml`. **Non è una rete neurale**: le dosi devono essere
esatte e derivare dall'etichetta autorizzata, che prevale su qualunque calcolo.

Per la malattia riconosciuta, il referto mostra:
- le sostanze ammesse dal Disciplinare di difesa integrata della Regione Calabria;
- i limiti d'uso;
- le sostanze uscite dall'elenco;
- quelle non più approvate nell'UE;
- i prodotti Gowan registrati, in ordine di preferenza, con il collegamento alla ricetta.

## Norme aggiornate in automatico

`scripts/aggiorna_norme.py` fa questi controlli:
- cerca sul sito ARSAC i nuovi Disciplinari della Calabria;
- scarica lo stato delle sostanze attive dalla banca dati UE dei pesticidi;
- se richiesto, rilegge pagine ed etichette Gowan;
- ricostruisce i dati di difesa dell'app.

Il flusso `.github/workflows/aggiorna-norme.yml` lo esegue ogni giorno (le etichette Gowan il lunedì). Se qualcosa cambia apre una pull request
con il riepilogo, che una persona controlla prima di pubblicare.

## App nel browser (GitHub Pages)

`index.html` e la cartella `app/` sono l'app statica pubblicata su GitHub Pages:
- lettori di coltura, malattia, carenze e insetti con ONNX Runtime Web (modello quantizzato a 8 bit per canale, circa 480 MB, accuratezza uguale al modello pieno sulle foto di test; malattie e insetti usano anche BioCLIP 2, e ogni lettore è la media calibrata di 2 lettori distillati da un insieme più grande, vedi docs/miglioramento.md);
- quiz con circa 9.300 foto controllate a vista da PlantDoc, Project-AgML (CC BY o MIT), iNaturalist (CC0, CC BY, CC BY-NC, con autore) e IP102 (solo uso accademico), Sud Italia e Calabria in primo piano;
- consigli di difesa con i prodotti Gowan e botte con il catalogo: regole e calcolatore verificati dai test (`tests/test_consigli.py`, `tests/test_sprayer.py`, `tests/test_webapp.py`);
- il lettore degli insetti è addestrato anche su IP102, concesso solo per uso accademico;
- aspetto: `app/aspetto.css` è lo strato grafico comune (angoli e ombre morbide, testata compatta, barra in basso con pastiglia sulla voce attiva, entrata dolce delle schede, tema scuro, «riduci movimento»); non carica caratteri né immagini da fuori e sta nella cache offline. **Navigazione a due livelli**: in basso ci sono cinque voci (Diagnosi, Calendario, Difesa, Impara, Info); dentro Calendario un selettore a segmenti passa fra Mese per mese e Piano trattamenti, dentro Difesa fra Consigli e Botte, dentro Impara fra Corsi e lezioni e Quiz; la voce in basso riporta all'ultima scheda aperta del gruppo. **Diagnosi**: un solo gesto (scatta o scegli dalla galleria); coltura e parte colpita, le istruzioni e la fotocamera dell'app stanno in riquadri ripiegati. **Risultato**: prima l'esito e «Cosa fare», poi i pulsanti («Scatta un'altra foto» se è incerto, «Prodotti e dosi», «Prepara la botte», «Condividi»); il «perché», le altre foto e domande, le norme, il referto e i dettagli tecnici dei lettori sono ripiegati, e Condividi li include comunque nel testo. Nelle schede Consigli e Calendario i menu che aspettano una scelta dicono quale («Prima scegli la coltura»), le condizioni facoltative sono ripiegate; la scheda Corsi ha i salti rapidi e i gruppi di video-lezioni come riquadri con icona; tornando a una scheda dal selettore si riparte da dove eri. Si prova con `tests/test_aspetto.py` e, con Playwright, con `scripts/prova_aspetto.js` (navigazione, schede, tema scuro, schermo largo) e `scripts/prova_risultato.js` (diagnosi vera con il modello: ordine dell'esito, pulsanti, parti ripiegate, Condividi);
- **Calendario** (`app/calendario_mese.js`): mese per mese in Calabria, per coltura, cosa controllare e trattare (criteri, sostanze e prodotti dal Disciplinare), cosa seminare, raccogliere e fare, e cosa ha segnalato l'ARSAC. Ogni voce ha la sua fonte: si scrive in `configs/calendario_mesi.yaml` e si costruisce con `python scripts/calendario_mesi.py` (test `tests/test_calendario_mesi.py`). La scheda «Piano trattamenti» (le date con etichette e carenze) è nella stessa voce;
- motore del modello: `app/motore.js` apre il modello in un worker (`app/motore-lavoro.js`), fuori dalla pagina, e `app/motore-comune.js` lo legge a pezzi: i pesi grandi non si copiano più in un buffer unico ma si passano a ONNX Runtime come dati esterni, direttamente dalle parti già nel telefono (stessi file pubblicati, stessi risultati). Il browser prima arrivava a oltre 2 GB di memoria e la pagina restava ferma fino a 14 secondi per foto; ora circa 1,2 GB al massimo e la pagina non si ferma. Le foto si leggono una alla volta e si tengono a 2048 px; se il worker non parte il modello si apre nella pagina; dopo una chiusura improvvisa il modello non parte da solo. `app/guardia.js` (primo script) registra gli errori nel telefono (Info → «Se l'app si blocca») e offre «Ripara l'app». `sw.js`: file con `?v=` dalla copia subito e aggiornati in silenzio, il resto rete prima con scadenza di 4 secondi. Prove: `tests/test_motore.py`, `scripts/prova_motore.js`.
- contributi: l'agronomo corregge il risultato, la foto resta nel telefono e si esporta come file JSON da importare con `plantcare import-contributi`. Il piano per migliorare la rete è in [docs/miglioramento.md](docs/miglioramento.md).

Per ricostruirla dopo un nuovo addestramento:

```bash
PYTHONPATH=src python scripts/export_web_model.py --checkpoint models/readers_.../readers.pt --out /tmp/web/plantcare.onnx
# quantizzazione per canale: vedi docs/lettori-ottici.md
PYTHONPATH=src python scripts/build_web.py --model <modello quantizzato> --ort-dist <onnxruntime-web/dist>
```

## Avvio rapido

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
pytest
```

Flusso completo, una volta scaricati i dataset in `data/raw/`:

```bash
plantcare check-taxonomy                       # tassonomia e copertura colture
plantcare build-manifest --check               # manifest + controlli su duplicati e immagini
plantcare train -c configs/train_baseline.yaml # baseline multi-task
plantcare serve --checkpoint models/baseline/model.pt
# poi aprire http://127.0.0.1:8000
```

## Per chi usa il sistema

- **Agronomi e tecnici:** `docs/guida-agronomi.md` spiega come leggere il risultato, quando serve il laboratorio e come inviare un feedback.
- **Validazione sul campo:** `docs/protocollo-validazione.md` definisce il protocollo per misurare le prestazioni reali.
- **Pubblicazione del servizio:** `docs/deploy.md` elenca i requisiti (modello validato, licenza, privacy, revisione scientifica).

## Struttura

```
configs/
  taxonomy.yaml          fonte unica di verità: classi e id stabili
  label_maps.yaml        etichette grezze dei dataset -> id della tassonomia
  datasets.yaml          percorsi dei dataset per build-manifest
  train_baseline.yaml    iperparametri della baseline
src/plantcare/
  taxonomy.py            caricamento e validazione della tassonomia
  labelmap.py            mappatura delle etichette dei dataset
  data/pipeline.py       scansione, split, duplicati, immagini corrotte, manifest
  model.py               backbone condiviso e teste multi-task con perdita mascherata
  train.py               addestramento e report
  metrics.py             F1, ECE, copertura vs accuratezza
  predict.py             inferenza con astensione e avvertenze
  api.py                 interfaccia web e endpoint /predict
  kb.py                  schede per agronomi (malattie, insetti, colture, carenze)
  difesa.py              Disciplinare della Calabria (versioni), stato UE delle sostanze, usi Gowan per il referto
  consigli.py            catalogo Gowan per Consigli e Botte (app/data/catalogo.json)
  sprayer.py             calcolatore della botte (gemello di app/sprayer.js)
  cli.py                 comando `plantcare`
metadata/                 mappa dei gruppi foglia di PlantVillage (per lo split senza fuga di dati)
Dockerfile                immagine per la pubblicazione (vedi docs/deploy.md)
tests/                   test unitari e di integrazione (dati sintetici)
docs/                    ricerca, dataset, architettura, consigli di difesa (docs/consigli.md)
.github/workflows/       controllo settimanale delle norme (aggiorna-norme.yml)
```

## Principi di progetto

- **Multi-task.** Un backbone condiviso con teste per coltura, malattia e fitofago. Vedi `docs/architettura.md`.
- **Gli id non si rinominano.** Modelli e dataset dipendono dagli id della tassonomia.
- **Fonti verificate.** Ogni citazione in `docs/ricerca.md` riporta lo stato della verifica.
- **Onestà sull'incertezza.** Probabilità, soglia di astensione e avvertenze per virosi e viroidi.
- **Validazione in campo.** I risultati su dati di laboratorio sovrastimano le prestazioni reali. Serve un test di campo separato.

## Roadmap

1. Scaricare PlantVillage e IP102, costruire il manifest e lanciare la prima baseline reale.
2. Far revisionare tassonomia, malattie e sintomi da un fitopatologo o agronomo.
3. Raccogliere dati per le colture di priorità 2 e per le lacune (carenze, viroidi, entomofagi).
4. Costruire un set di test di campo, separato per località e stagione.
5. Passare a DINOv2 come backbone e confrontarlo con la baseline.

## Licenza

Il codice e la documentazione sono rilasciati sotto **Apache License 2.0** (file `LICENSE`).

Attenzione: la licenza **non** copre i dataset di addestramento né i pesi del modello addestrati su di essi. Per IP102 l'uso commerciale richiede il permesso dell'autore, e la licenza di PlantVillage va verificata alla fonte. Vedi `NOTICE`.
