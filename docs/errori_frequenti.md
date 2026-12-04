# Dove il modello sbaglia di più e come rimediare

Analisi del 04/12/2026 sul modello Y, nella versione dell'app (modello quantizzato, foto preparata come nel browser).
Le foto di prova non sono mai state usate per l'addestramento; per ognuna è salvata la risposta del modello
(`scripts/giri/eval_web.py` con `PREDS`). Fra parentesi, dove serve, il modello W pubblicato prima, sulle stesse foto.

## Quadro generale

| Lettore | Foto di prova | Risposta giusta | Giusta fra le prime 3 |
|---|---|---|---|
| Coltura | 5.545 | 94,2% (W 90,7%) | 98,0% |
| Malattia | 4.373 | 87,6% (W 75,9%) | 96,7% |
| Insetti, tutte le foto | 3.712 | 72,2% (W 72,9%) | 85,6% |
| Insetti, senza IP102 | 1.169 | 89,2% | 95,2% |
| Carenze | 125 | 84,8% (W 84,8%) | 98,4% |

- **Piante sane.** Prima W dava un allarme di malattia sul 42,7% delle piante sane; ora Y lo fa sul 10,0%.
  Le piante malate dette sane passano dallo 0,8% all'1,3% (42 foto su 3.281).
- **Insetti.** IP102 è una raccolta cinese di insetti del riso e dei cereali, in gran parte assenti in Calabria, e
  abbassa la media. Sulle foto di insetti di Calabria, Europa (Observation.org) e Bugwood Y riconosce l'89% delle
  foto. Se si conta giusto anche il genere o il gruppo (ad esempio "nottua del genere Agrotis" invece della
  specie), su tutte le foto si arriva al 77%.
- **Fiducia.** Il 32% degli errori sulle malattie e il 51% di quelli sugli insetti hanno una probabilità sotto
  0,5: l'app li presenta già come risposta incerta, con più ipotesi. Gli errori sulle carenze invece hanno tutti
  una probabilità sopra 0,5, quindi il modello sbaglia con sicurezza.

## Malattie riconosciute peggio

Classi con almeno 8 foto di prova.

| Malattia | Foto | Giuste | Fra le prime 3 | Scambiata soprattutto con |
|---|---|---|---|---|
| Muffa grigia (Botrytis) | 41 | 46% | 76% | monilia, antracnosi della fragola, lebbra (Colletotrichum) |
| Marciume nero del melo | 11 | 55% | 100% | ticchiolatura |
| Corineo delle drupacee | 22 | 59% | 91% | maculatura del ciliegio, cladosporiosi del pesco |
| Mosaico del pomodoro | 46 | 61% | 80% | accartocciamento giallo (TYLCV), cladosporiosi, pianta sana |
| Xylella fastidiosa | 13 | 62% | 77% | sintomi diversi (pochi casi, foto di esperti) |
| Antracnosi degli agrumi | 26 | 65% | 92% | danno da minatrice serpentina |
| Alternaria del pomodoro | 82 | 67% | 98% | peronospora del pomodoro (19 foto) |
| Septoriosi del pomodoro | 50 | 72% | 94% | maculatura batterica, alternaria |
| Maculatura batterica | 67 | 76% | 96% | septoriosi (13 foto) |
| Melanosi degli agrumi | 29 | 76% | 97% | huanglongbing (greening) |
| Peronospora della vite | 56 | 82% (W 98%) | 96% | pianta sana (8 foto) |

Coppie confuse più spesso, nei due sensi:

| Coppia | Errori |
|---|---|
| alternaria ↔ peronospora del pomodoro | 28 |
| maculatura batterica ↔ septoriosi del pomodoro | 20 |
| cercosporiosi ↔ elmintosporiosi del mais | 17 |
| due classi di carenza nella malattia ("disturbo nutrizionale" e "più elementi insieme") | 16 |
| accartocciamento giallo ↔ mosaico del pomodoro | 12 |
| cancro del castagno ↔ Xylella | 11 |

## Insetti riconosciuti peggio

Sulle foto delle nostre zone (senza IP102), classi con almeno 8 foto:

| Insetto | Foto | Giuste | Scambiato con |
|---|---|---|---|
| Tignola della patata | 8 | 25% | tignola delle crucifere, tignola del pomodoro |
| Crisopidi (larve, uova) | 9 | 44% | crisopa adulta: è la stessa famiglia e il consiglio è lo stesso ("utile, non trattare") |
| Ragnetto rosso comune | 14 | 50% | tripide, altri acari |
| Nottua piccola (Spodoptera exigua) | 10 | 60% | nottua americana (S. frugiperda, da quarantena) |
| Cocciniglia mollo | 10 | 60% | altre cocciniglie |
| Coccinelle e antocoridi predatori | 8-22 | 62-77% | altre coccinelle e antocoridi: il consiglio non cambia |
| Tignoletta della vite | 15 | 73% | altre piccole farfalle |
| Tignola del pomodoro (Tuta) | 26 | 77% | minatrice serpentina degli agrumi (le mine si somigliano) |

Su IP102 gli errori sono fra specie dello stesso genere o della stessa famiglia:
- nottue del genere Agrotis;
- afidi dei cereali;
- cicaline e piralidi del riso;
- mosche della frutta asiatiche (Bactrocera);
- acari piccoli: Brevipalpus scambiato con i fitoseidi predatori, Tetranychus con Petrobia.

Solo 17 dei 127 errori sulle foto delle nostre zone vanno verso un insetto di IP102.

## Carenze

| Carenza | Foto | Giuste | Scambiata con |
|---|---|---|---|
| Potassio | 18 | 67% | nessun disturbo (4), azoto (2) |
| Azoto | 14 | 79% | nessun disturbo (3) |
| Nessun disturbo | 56 | 82% | potassio (5), azoto (5) |
| Calcio (marciume apicale) | 11 | 100% | - |
| Ferro | 11 | 100% | - |

## Da cosa dipendono gli errori

1. **Sintomi davvero simili.** Ad esempio:
   - macchie piccole di septoriosi e di maculatura batterica;
   - le prime fasi di alternaria e peronospora;
   - lesioni del mais viste da vicino;
   - marciumi dei frutti: muffa grigia, monilia, antracnosi;
   - mine di Tuta e di minatrice serpentina.

   Si distinguono per dettagli piccoli, come puntini neri, anelli, muffa sulla pagina inferiore o bordi delimitati
   dalle nervature, che in una foto intera spesso non si vedono.
2. **Virus e carenze.** Mosaico, TYLCV, potassio e azoto all'inizio somigliano a una pianta sana. La conferma
   richiede il laboratorio: analisi fogliare per le carenze, ELISA o PCR per i virus.
3. **Insetti piccoli o in forme diverse.** Acari, tripidi, larve di nottue, uova e larve di crisopa occupano pochi
   pixel o cambiano aspetto con lo stadio di sviluppo.
4. **Classi che si sovrappongono.** Ad esempio "Agrotis" (genere) e "Agrotis ipsilon" (specie), "Miridi"
   (famiglia) e un miride preciso, crisopa e crisopidi, le due classi di carenza nel lettore delle malattie. Una
   parte degli errori misurati non è un errore vero.
5. **Etichette deboli nei dati.** Le 23 foto di peronospora della vite (Merlot, dati aperti di Mendeley) sono viste
   d'insieme della chioma con macchie minuscole. W le riconosceva per lo stile della fotocamera; Y le vede quasi
   sane. Lo stesso vale per alcune foto di PlantDoc prese dai motori di ricerca.
6. **Poche foto di campo.** Le classi con meno di 30 foto di campo nell'addestramento sono quelle che vanno peggio:
   - muffa grigia sui frutti;
   - corineo;
   - mosaico;
   - marciume nero del melo su foglia;
   - antracnosi e melanosi degli agrumi;
   - tignola della patata;
   - ragnetto rosso sulle foglie.

## Come rimedierei

### Nell'app, senza riaddestrare

1. **Più viste della stessa foto** (centro, foto intera, ritaglio al 70%). Su PlantDoc la malattia passa da 80,0% a
   83,6%. La verifica sulle altre raccolte è in corso; se il guadagno regge, va nell'app.
2. **Risposta al livello giusto per gli insetti.** Quando le specie più probabili sono dello stesso gruppo, l'app
   dice già il gruppo e mostra le specie come ipotesi. Lo fa per 9 gruppi: cocciniglie, aleurodidi, afidi, acari,
   tripidi, psille, cimici, minatori fogliari e nottue, e solo quando il gruppo ha almeno il 75% di probabilità.
   Va estesa a:
   - miridi;
   - cicaline;
   - piccole farfalle che scavano mine o gallerie (Tuta, tignola della patata, tignoletta della vite, tignole
     delle crucifere);
   - mosche della frutta (Bactrocera, Ceratitis).

   Contando giusto il genere o il gruppo, sulle foto di prova la risposta sarebbe giusta in circa il 77% dei casi,
   invece del 72%. È una stima approssimata.
3. **Domande per le coppie confuse.** Quando fra le prime ipotesi ci sono due malattie di una coppia nota, l'app fa
   una domanda e usa la risposta per riordinare le ipotesi. Ad esempio:
   - "Vedi puntini neri al centro delle macchie?" (septoriosi);
   - "Ci sono anelli concentrici?" (alternaria);
   - "Sotto la foglia c'è muffa bianca?" (peronospora).

   Oggi l'app mostra già come distinguerle, ma non usa la risposta.
4. **Carenze.** La domanda "foglie vecchie o giovani?" c'è già. Va chiesta sempre quando il lettore propone una
   carenza, perché è proprio ciò che separa potassio e azoto (foglie vecchie) da ferro e manganese (foglie
   giovani). Va anche consigliata l'analisi fogliare, perché qui il modello sbaglia con sicurezza.

### Nel prossimo addestramento (giro Z)

1. **Unire le classi che si sovrappongono:**
   - le due classi di carenza nel lettore delle malattie (poi è il lettore delle carenze a dire quale elemento);
   - crisopa e crisopidi;
   - Agrotis genere e specie.
2. **Etichette forti dove ci sono le maschere.** Il dataset del Merlot ha le maschere delle lesioni: usare i ritagli
   intorno alle macchie invece della chioma intera.
3. **Più foto di campo per le classi deboli**, verificate a vista e controllate contro i doppioni come per il giro
   Y. Fonti: iNaturalist (foto "research grade" del Mediterraneo), Bugwood, dataset aperti di Mendeley e Zenodo.
   Classi:
   - muffa grigia su fragola, uva e kiwi;
   - corineo su pesco, albicocco e ciliegio;
   - mosaico del pomodoro (ToMV e ToBRFV);
   - antracnosi e melanosi degli agrumi;
   - marciume nero del melo su foglia;
   - ragnetto rosso con il danno sulle foglie;
   - tignola della patata;
   - cocciniglie degli agrumi.
4. **Meno peso a IP102** per le specie assenti in Italia, così il lettore si concentra sugli insetti che si
   incontrano davvero. Il guadagno atteso sulle foto delle nostre zone è piccolo: solo 17 errori su 127 vanno
   verso specie di IP102.

### Con le tue foto

Le foto di campo con una diagnosi confermata sono le più utili. Contano soprattutto:
- carenze con l'analisi fogliare;
- virus confermati in laboratorio;
- insetti piccoli ripresi da vicino, accanto al danno.

Il modo migliore per scattarle è descritto nella guida "Come fotografare" dell'app.

## Fonti verificate per il giro Z (04/12/2026)

### Foto per l'addestramento

| Fonte | Cosa | Licenza | Esito |
|---|---|---|---|
| iNaturalist, solo "research grade" (identificazione confermata da altri utenti) | S. exigua 500 foto (prima 200), S. frugiperda 500 (prima 200), cocciniglia mollo 268, ragnetto rosso 209, corineo 430, *Botryosphaeria obtusa* 11 (marciume nero del melo, nuova) | CC0, CC BY, CC BY-NC; autore salvato | aggiunte; al massimo 5 foto per autore, divisione addestramento/prova per autore |
| Bugwood Images (specialisti delle università USA) | muffa grigia: tolte 35 foto su piantine di conifere e alberi forestali in vivaio (Picea, Larix, Pinus...), che non sono colture | CC BY-NC | filtro `ospite_escludi` in `configs/bugwood.yaml` |
| Mendeley Data 93h9p62kg4 e jttrv2w27r (pomodoro, Bangladesh, 2025) | alternaria, peronospora, maculatura batterica, TYLCV, acari | CC BY 4.0 | **scartati**: a vista molte etichette non corrispondono ai sintomi (foglie quasi sane come "maculatura batterica", alternaria senza anelli, "acari" con chiazze da mosaico), tutte su carta bianca |
| Mendeley Data yxf2yv5ymt (peronospora su Merlot, con maschere) | ritagli intorno alle macchie segnate | CC BY 4.0 | **fuori dall'addestramento**: anche nei ritagli le macchie si vedono in 1 caso su 24; le foto restano solo fra quelle di prova |
| Bugwood: Tobamovirus, Septoria, Alternaria del pomodoro | mosaico, septoriosi, alternaria | CC BY-NC | quasi esaurite: le foto disponibili sono già usate |

Escluse anche: PlantSeg (licenza non commerciale e senza modifiche, foto prese dal web), un dataset di fragole con
immagini sintetiche (DALL·E), le foto EPPO (solo uso didattico) e le foto del Ministero giapponese (diritti non
chiari).

### Schede e articoli per le domande "Come separarli" dell'app

Ogni scheda in `configs/quiz_tips.yaml` riporta la fonte; l'app la mostra sotto il consiglio.

- Spodoptera: EPPO, Standard PM 7/124 (diagnosi di *S. littoralis*, *S. litura*, *S. frugiperda*,
  *S. eridania*): https://eppo.int/media/uploaded_images/ACTIVITIES/plant_quarantine/short_notes/pm7-124-1-en.pdf;
  IPPC, guida al monitoraggio di *S. frugiperda*:
  https://assets.ippc.int/static/media/uploads/Africa_app/11_survey_guidance_for_spodoptera_frugiperda.pdf
- Mosaico del pomodoro (ToBRFV): EPPO Global Database, https://gd.eppo.int/taxon/TOBRFV/datasheet; Defra,
  https://planthealthportal.defra.gov.uk/assets/factsheets/ToBRFV-factsheet_v2024_FINAL.pdf
- Ragnetto rosso: UC IPM, Pest Note 7405, https://ipm.ucanr.edu/PMG/PESTNOTES/pn7405.html
- Tignola della patata: UC IPM, https://ipm.ucanr.edu/agriculture/potato/potato-tuberworm/
- Corineo: UC IPM, https://ipm.ucanr.edu/home-and-landscape/shot-hole-or-coryneum-blight; Purdue University,
  https://fff.hort.purdue.edu/article/shot-hole-disease; Utah State University,
  https://extension.usu.edu/planthealth/research/coryneum-or-shothole-blight.php
- Muffa grigia: UMass Extension, https://www.umass.edu/agriculture-food-environment/fruit/fact-sheets/strawberry-ipm-gray-mold
- Cocciniglie, tripidi, tignola delle crucifere, minatrice degli agrumi: schede UC IPM e UF/IFAS citate nelle
  singole voci.

### Cosa cambia nell'app (senza riaddestrare)

- 15 schede nuove "Come separarli" per le coppie sbagliate più spesso, anche fra insetti: l'app le mostra quando
  le due classi sono fra le prime 3 ipotesi, con la fonte.
- Risposta per gruppo estesa a miridi, cicaline, piccole farfalle (tignole e carpocapse) e mosche della frutta.
- Classi unite nel giro Z: "sintomi di carenza" dentro "disturbo nutrizionale" nel lettore delle malattie (quale
  elemento manca lo dice il lettore delle carenze), crisopidi dentro crisopa.

## Prima analisi (modello W, solo PlantDoc e PlantWild)

Su 1.151 foto W sbagliava la malattia su 184. Gli errori erano concentrati sul pomodoro:
- alternaria e peronospora (20);
- maculatura batterica e septoriosi (16);
- virus (21).

Seguivano mais (12) e melo (8). Per queste coppie sono state aggiunte le foto di campo del giro Y:
- pomodoro dal Pakistan: Mendeley Data, doi:10.17632/3mbnb82mxd.2, CC BY 4.0;
- mais CD&S della Purdue: osf.io/s6ru5;
- nuove specie di Bugwood: CC BY-NC.

Nell'app sono stati aggiunti anche i consigli "Come separarle".
