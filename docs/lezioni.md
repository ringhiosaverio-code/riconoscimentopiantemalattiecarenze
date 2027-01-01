# Video-lezioni (schemi animati)

Dentro la scheda **Corsi** dell'app c'è la sezione **Video-lezioni**: lezioni a passi, disegnate e animate, che spiegano
in parole semplici le **piante e le colture**, le **leguminose**, i **prati e gli erbai per gli animali**, le **malattie**,
gli **insetti e gli acari** e come agiscono i **prodotti** (Gowan, Mormino, AIFAR) sulla pianta, sul fungo o sull'insetto.
I disegni sono vettoriali (pesano pochissimo, non sono video) e il testo può essere letto da una voce italiana naturale.

## Dove si trovano nell'app

- **Corsi → Video-lezioni** (in cima alla pagina, con «Questo mese in Calabria»): dieci gruppi che si aprono con un tocco («La Calabria: colture, periodi e zone», «Le piante e le colture»,
  «Le leguminose: da granella e da foraggio», «Prati, erbai e pascoli per gli animali», «Le malattie delle piante», «Gli insetti e gli acari», «Come agiscono i prodotti»,
  «Il rame, sale per sale e prodotto per prodotto», «I principi attivi uno per uno», «I nutrienti e i concimi»; ogni gruppo dice quante lezioni ha e quante ne hai già viste), più la
  **ricerca**: una malattia, un insetto, una coltura, un prodotto, una sostanza o un codice (`peronospora vite`, `afidi`,
  `scudex`, `eddha`, `frac 3`, `irac 3a`), con i pulsanti Gowan / Mormino / AIFAR. Prima compaiono le lezioni, poi i prodotti; tra le lezioni vengono prima quelle dove la parola cercata sta nel titolo o nel riassunto, poi nei titoli dei passi, infine nelle parole chiave.
- **Dentro ogni capitolo di un corso** (per esempio «Oidi (mal bianco)» nel corso Funghi): il pulsante «▶ Video-lezione» di
  quel capitolo. Le altre lezioni di quel corso stanno in fondo, sotto «Schemi animati collegati». Dalla lezione, «Indietro»
  riporta allo stesso capitolo.
- **Nella scheda di una specie** (per esempio la peronospora della vite): il blocco «Video-lezioni» con le lezioni che la
  riguardano (fino a quattro, la più specifica per prima).
- **Nella Diagnosi** (dopo il risultato di una malattia, di un insetto o di una carenza): «Video-lezione: … ▶». **Nella
  Difesa**, accanto a ogni prodotto: «Come agisce ▶». Il pulsante «Indietro» riporta dove si era.
- Le lezioni viste si ricordano solo sul telefono (localStorage, chiave `plantcare-lezioni-viste`).

## Com'è fatta una lezione

La lezione si apre con un riquadro «In parole semplici», poi 4-6 passi, le foto «Dal vivo» e il riassunto «Da ricordare».
Per ogni passo: un disegno che cambia (e si anima), un titolo e un testo breve; le parole difficili si toccano per leggere la
spiegazione. Il disegno si può aprire a **schermo intero** (anche in orizzontale). Una barra in alto salta alle parti della pagina:
«Attenzione», tutti i passi scritti, i prodotti, le foto reali di campo (vedi sotto), le parole utili, il quiz (domande di testo e,
dove ci sono abbastanza foto, «cosa si vede in questa foto»), le fonti.
I comandi sono ‹ ▶ › (indietro, avvia/pausa, avanti), i puntini dei passi e la tastiera (frecce). Con
«riduci animazioni» attivo nel telefono le animazioni si fermano e si vedono i disegni finali di ogni passo.

## La voce

La voce è generata al computer con un modello aperto (Supertonic 3, voce F3) da `scripts/lezioni_voce.py`, frase per frase, così il
testo si illumina mentre si ascolta. I file audio stanno nella cartella `voce/` del repository (fuori dal sito, per il limite di
1 GB) e l'app li scarica da GitHub quando servono. **«Salva per la campagna»** scarica prima foto e voce di una lezione (o di un
gruppo) per usarle senza rete. Se un file manca o non c'è rete, l'app usa la voce italiana del telefono, quando c'è.

## Foto reali di campo

Ogni lezione ha, dopo «Attenzione», la sezione **Foto reali di campo**: foto vere, scattate in campo da altre persone, con autore e
licenza sotto ognuna (e, quando ci sono, mese e luogo dello scatto); toccando una foto si ingrandisce. Sono esempi per riconoscere, non diagnosi.
Le foto vengono da tre fonti:

- **Foto di esempio dai corsi** (`configs/lezioni_foto_esempi.yaml`): per ogni lezione le classi dei corsi (specie, malattie, carenze)
  di cui parla. `scripts/lezioni.py` prende da `app/data/corsi.json` una foto per stadio dell'insetto (uova, larva, ninfa, pupa,
  adulto, colonia, danno) o per organo della pianta (foglia, fiore, frutto, ramo, tronco), prima quelle di iNaturalist; non usa mai le
  foto di IP102 («solo per uso accademico») né quelle senza credito. Le foto stanno in `app/quiz/`, già nel sito. Per le foto di iNaturalist lo stadio è quello scritto da chi ha fatto
  l'osservazione (annotazione «fase di vita»).
- **Foto nuove per fase della coltura e per stadio** (`configs/lezioni_foto_piano.yaml`, `scripts/lezioni_foto.py`) per le lezioni sulla
  Calabria, «L'anno nell'oliveto, nell'agrumeto, nel vigneto, nell'orto e nel frutteto» e gli insetti utili: un «posto» è una foto che manca
  (specie, stadio o fenologia, mesi, etichetta). `cerca` chiede a iNaturalist (API pubblica, senza chiavi) le osservazioni «research grade» con foto CC0, CC BY o CC BY-NC,
  prima della Calabria, poi dell'Italia, poi del mondo, con il filtro sullo stadio (annotazione «fase di vita»), sulla fenologia (boccio, fiore, frutto) e sui mesi;
  `fogli` fa i fogli di controllo e **ogni foto si guarda a vista** prima di scegliere (`scegli`); `scarica` salva `app/foto_lezioni/*.webp`
  (lato lungo 600 px, 20-30 KB l'una) e scrive `configs/lezioni_foto.json` (autore, licenza, osservazione, mese, luogo), che `scripts/lezioni.py` unisce alle lezioni.
  Su una macchina nuova `scarica` riscarica le foto che mancano. Una galleria può rimandare a quella di un'altra lezione (`da: lezione/galleria`: «L'anno nell'oliveto» usa le foto della lezione
  sull'olivo in Calabria, e così per agrumi e orto). Un posto con `qualita: any` (osservazioni non ancora confermate dalla comunità, solo per sintomi) va dichiarato nella nota della galleria.
  Non si lancia più di una `scarica` per volta: tutte scrivono `configs/lezioni_foto.json`.
  Le foto nuove sono usate per le lezioni sulla Calabria, «L'anno…», insetti utili e nematodi, leguminose, prati ed erbai (circa 25 KB l'una).
- **Figure di articoli ad accesso aperto ed EPPO** (`configs/lezioni_foto_fonti.yaml`, `scripts/lezioni_foto_fonti.py`) per gli stadi e i sintomi
  che su iNaturalist non ci sono: uovo, larva, pupa e danni della tignoletta, malattie del legno della vite, mal secco, Xylella, puntura e pupari
  della mosca delle olive (oliveto di Mirto, Calabria), pupa della mosca mediterranea, uovo di Tuta, danni dei tripidi e del ragnetto rosso.
  Dagli articoli solo con licenza CC BY: ogni foto è un ritaglio di una figura, con autori, rivista, anno, la parola «ritaglio» e il collegamento
  all'articolo (DOI). Dall'EPPO Global Database, che dà le foto per uso didattico: autore e collegamento alla pagina. Lo script scarica,
  ritaglia e scrive `configs/lezioni_foto_fonti.json`; le foto si aggiungono alla galleria con lo stesso nome (nelle gallerie «stadio per stadio»
  restano in ordine: uovo, larva, pupa, adulto, danno). Anche queste **si guardano a vista** prima di metterle.

Regole: nessuna foto senza autore e licenza; le foto **non entrano in «Invia al cliente»** (molte sono CC BY-NC, uso non commerciale: le schede, il PDF e il video usano solo i
disegni e i testi); se per uno stadio non c'è una foto aperta verificata (per esempio uova e pupa della tignola dell'olivo, uova di Helicoverpa, uova della mosca mediterranea) lo stadio manca e la nota della galleria lo dice; se non ce n'è
nessuna per un'intera lezione (la gommosi del colletto degli agrumi: né su iNaturalist né nelle raccolte che usiamo) la pagina lo scrive con la nota della lezione
(`nota` in `configs/lezioni_foto_piano.yaml`) e `tests/test_lezioni.py` ammette solo questo caso (`SENZA_FOTO`); i crediti nominano sempre la licenza (le foto CC0 di iNaturalist, che non hanno un autore, dicono «CC0»);
le foto nuove stanno in `app/foto_lezioni/` e non in `app/quiz/` (che `scripts/build_web.py` ripulisce), nessun file inutilizzato, tetto di peso nei test
(il sito su GitHub Pages non può superare 1 GB); il service worker le tiene nella copia del telefono man mano che si vedono.

## Da dove vengono i dati

```
configs/lezioni_comuni.yaml        i dieci gruppi, il glossario (le parole utili) e l'avvertenza
configs/lezioni_piante.yaml        lezioni su piante, colture e carenze (gruppo «piante»)
configs/lezioni_malattie.yaml      lezioni sulle malattie (gruppo «malattie»)
configs/lezioni_insetti.yaml       lezioni su insetti e acari (gruppo «insetti»)
configs/lezioni_prodotti.yaml      13 lezioni sui prodotti (gruppo «prodotti»)
configs/lezioni_rame.yaml          7 lezioni sul rame: i quattro sali, la cellula, Airone, ossicloruro, idrossido, tribasico, bordolese (gruppo «rame»)
configs/lezioni_principi.yaml       lezioni sul singolo principio attivo, con il suo prodotto: tetraconazolo, penconazolo, tebuconazolo, spiroxamina, metrafenone; contro la peronospora zoxamide, cimoxanil, Reboot, fenilammidi, amisulbrom e fosfonato di potassio; i biologici COS-OGA (Ibisco), Pythium oligandrum (Polyversum), Trichoderma (Remedier) e Bt kurstaki (Astrel WDG); gli insetticidi e acaricidi piretroidi (Botto, Dorotrin, Glorial, Forza), il formetanato (Dicarzol), i METI (Magister Ultra, Sanmite), l'exitiazox (Tenor SC) il coadiuvante Mago e lo zolfo in quattro forme, con Cuprizol, Cuthiol e Stella Ramato per la parte di zolfo (gruppo «principi»)
configs/lezioni_nutrienti.yaml      5 lezioni sui nutrienti, con i concimi Gowan, Mormino e AIFAR: ferro (Sprinfer New, Ferquel, Ferrochelato, Ferro Magnesio), calcio (FitoFood Ca, Calcio Azoto Plus, Magnocal), magnesio (Mg Act+, Ferro Magnesio, Magnesio chelato), boro e microelementi (Fito Food B10, Micral), azoto e potassio (Ferti M N30, Nithiol, Leafkal, Best 15-5-30) (gruppo «nutrienti»)
configs/lezioni_calabria.yaml      le lezioni sulla Calabria (gruppo «calabria»): le otto aree dei bollettini ARSAC e le colture per zona e per mese; ogni numero ha il suo
                                   «numeri_fonti» e il suo documento ARSAC; «colture_prodotti» lega la lezione ai prodotti Gowan (impieghi in etichetta su quelle colture),
                                   Mormino (dosi per quei gruppi di colture) e ai concimi nominati a mano
configs/lezioni_leguminose.yaml    16 lezioni sulle leguminose da granella e da foraggio (gruppo «leguminose»), con i «numeri_fonti»
configs/lezioni_foraggere.yaml     11 lezioni su prati, erbai, fieno e insilato, rischi per gli animali ed erbe velenose (gruppo «foraggere»)
configs/lezioni_collegamenti.yaml  quali lezioni vanno in quale corso e quali regole legano un prodotto a una lezione
configs/corsi.yaml / app/data/corsi.json   i capitoli e le schede dei corsi a cui si collegano le lezioni
app/data/catalogo.json             prodotti Gowan (composizione, codici FRAC/IRAC, azione, frasi di etichetta)
configs/difesa/altri_fornitori.yaml  prodotti Mormino e AIFAR
        └── scripts/lezioni.py  ──►  app/data/lezioni.json      (si legge con app/lezioni.js)
app/lezioni_scene.js               i disegni di base e le scene dei prodotti (un elemento ha il suo passo in data-p)
app/lezioni_scene_pezzi.js         la libreria dei pezzi di disegno (sole, pioggia, mesi, frutti, foglie con i segni…)
app/lezioni_scene_calabria.js      i pezzi per le lezioni sulla Calabria: schema della regione con le otto aree (non in scala), barre, calendario dei mesi con periodi pieni (dal
                                   documento) e chiari (indicativi), schede delle malattie, famiglie di prodotti
app/lezioni_scene_piante.js, _malattie.js, _insetti.js, _rame.js, _principi.js   le scene dei gruppi (nel rame: un solo disegno a sei passi per ogni sale o prodotto;
                                   nei principi: passi di base uguali per tutti, L.* = il prodotto, dove va, quando agisce, etichetta, limiti, e T.* = il disegno del
                                   bersaglio, uno per famiglia: DMI, ammine, actina, ecc.); lo stesso file ha le scene dello zolfo e dei nutrienti
app/lezioni_disegni_foraggi.js     per leguminose e foraggere: un riquadro per passo, descritto con pochi dati (piante, calendario, tabella, numeri, animali…)
app/lezioni_scene_foraggi.js       i disegni di piante e icone e i tipi di riquadro che li trasformano in scene
app/lezioni_rete.js                voce registrata e «Salva per la campagna»
app/lezioni.js                     il motore (comandi, voce, ricerca, pagine, collegamenti ai corsi)
app/lezioni.css                    colori (variabili --sc-*, tema chiaro e scuro), animazioni, comandi, riquadri dei gruppi con la loro icona
app/aspetto.css                    strato grafico comune a tutta l'app (vedi README: «aspetto»)
```

Ogni lezione può dire in che **capitolo** di un corso sta (`capitoli: [[funghi, "Oidi (mal bianco)"]]`, controllato contro
`corsi.json`), a quali **schede** di specie si lega (`schede: ["disease|grapevine_downy_mildew", …]`; senza questo campo
valgono le specie dei suoi capitoli), con quali **parole** si cerca (`chiavi`). Il costruttore ne ricava l'indice
«specie → lezioni» (`per_classe`) usato dalle schede e dalla Diagnosi.

I prodotti non si riscrivono: si leggono dal catalogo dell'app. Un prodotto va alle lezioni per **codice** FRAC/IRAC
(per esempio FRAC M01/M02/M04 → «lo scudo sulla foglia»), per **parola dell'azione** scritta in etichetta (contatto,
translaminare, preventiva…) e, per i concimi, per **carenza** (il ferro non chelato, come il solfato di Sprinfer New, non finisce nella
lezione sui chelati ma ha la sua lezione sul ferro). La prima lezione di un prodotto è la più specifica e quella che apre «Come agisce ▶».
Il costruttore ruota le opzioni delle domande in modo che la risposta giusta cada a turno al 1º, 2º e 3º posto.

La ricostruzione di `lezioni.json` avviene da sola insieme al catalogo quando gira `scripts/aggiorna_norme.py --app`
(il controllo giornaliero delle norme); a mano: `python scripts/lezioni.py`.

## Le lezioni di oggi

134 lezioni in dieci gruppi (l'elenco si rifà con `python scripts/lezioni.py`; i titoli sono quelli dell'app):

- **La Calabria: colture, periodi e zone** (8): La Calabria a zone: dove sono le colture e perché cambiano i calendari; Agrumi in Calabria: periodi, zone e lotta; Pomodoro da industria in Calabria: periodi, zone e lotta; Olivo in Calabria: periodi, zone e lotta; Vite in Calabria: periodi, zone e lotta; Pesco, albicocco, ciliegio e susino in Calabria; La lotta in Calabria: controlla, decidi, scegli il mezzo; Gowan, Mormino e AIFAR: cosa c'è per le colture calabresi.
- **Le piante e le colture** (15): Carenze: foglie vecchie o foglie giovani?; Gli organi della pianta: acqua, zuccheri e dove guardare; La scala BBCH: il numero che dice a che punto è la pianta; Riconoscere la coltura: dalla forma alla foglia, al fiore; Riconoscere gli agrumi: il picciolo, la foglia e il profumo; Riconoscere le orticole: la famiglia dalla foglia; Riconoscere i fruttiferi: drupacee, pomacee e gli altri; Carenze a confronto: come si distinguono dalla foglia; L'anno nell'oliveto: cosa guardare fase per fase; L'anno nell'agrumeto: cosa guardare fase per fase; L'anno nel vigneto: cosa guardare fase per fase; L'anno nell'orto e in serra: cosa guardare fase per fase; L'anno nel frutteto: cosa guardare fase per fase; Quando non è una malattia: sole, vento e pianta sana; Mais, soia e banano: tre colture da riconoscere dalla foglia.
- **Le leguminose: da granella e da foraggio** (16): Leguminose e azoto: i noduli delle radici; Erba medica: semina, tagli e meteorismo; Sulla: il foraggio delle argille del Sud; Trifogli annuali: alessandrino, incarnato, sotterraneo; Trifoglio violetto e ladino: i trifogli da prato; Lupinella e ginestrino: foraggi che non gonfiano; Vecce: erbai insieme alle graminacee; Fava, favetta e favino; Pisello: granella, industria ed erbaio; Cece: il legume che regge il secco; Lenticchia: poca acqua e paglia buona; Fagiolo: granella e fagiolini; Lupino: tante proteine, attenzione agli alcaloidi; Soia: proteine e olio; Cicerchia, arachide, fieno greco e carrubo; I nemici comuni: orobanche, cuscuta e tonchi.
- **Prati, erbai e pascoli per gli animali** (11): Prato, erbaio, pascolo e miscugli; Loiessa e loietto inglese; Festuche, mazzolina, coda di topo e gramigna; Avena, orzo, triticale e segale; Mais da trinciato e da insilato; Sorgo, miglio e panìco; Colza, cavolo, bietola e cicoria; Fieno e insilato: come non perdere; Rischi nel foraggio: gonfiore, cianuro, nitrati; Muffe e aflatossine: dal campo al latte; Erbe velenose nei prati e nel fieno.
- **Le malattie delle piante** (16): Il ciclo di una malattia: perché la macchia è solo l'ultimo passo; I virus delle piante: come arrivano e perché non si curano; Fungo, batterio o virus? Come si riconosce chi fa ammalare la pianta; Peronospore: la muffa che vuole acqua (esempio: la vite); Oidi (mal bianco): la polvere che sta sopra la foglia (esempio: la vite); Ticchiolatura di melo e pero: le spore salgono dalle foglie cadute; Occhio di pavone dell'olivo: la malattia che aspetta nelle foglie; Muffa grigia e monilia: i marciumi di fiori e frutti; Batteri delle piante: ferite, cancri e rogne; Fumaggine: il fungo nero che vive sulla melata; Ruggini: pustole arancio che vivono solo su piante vive; Xylella: un batterio nei vasi dell'olivo e l'insetto che lo porta; Mal secco degli agrumi: il fungo che sale nei vasi del limone; Gommosi e marciume del colletto degli agrumi (Phytophthora); Nematodi galligeni: i vermi che fanno le galle sulle radici; Altre malattie da funghi: l'esempio della patata.
- **Gli insetti e gli acari** (22): Gli stadi degli insetti: dove fanno danno e come si riconoscono; Afidi: colonie che succhiano la linfa, lasciano melata e portano virus; Cocciniglie: scudetti, cera e il «crawler» che cammina; Aleurodidi (mosche bianche): sotto la foglia, melata e virus; Tripidi: minuscoli insetti che raschiano fiori, foglie e frutti; Cicaline e sputacchine: saltano e portano malattie dei vasi; Cimici: pungono frutti e semi; Minatrici: la larva che vive dentro la foglia; Mosche della frutta: la larva è dentro il frutto; Tignole e tortrici: la larva che entra nel frutto; Nottue e altri bruchi: rodono di notte; Coleotteri: elitre, rostri e larve nel terreno; Ragnetti rossi: gli acari che svuotano le foglie; Eriofidi: gli acari invisibili e i loro danni; Insetti e acari utili: i nemici naturali; Monitoraggio: contare per decidere; Leggere il danno quando l'insetto non si vede; Psille: le piccole cicale dalle ninfe piatte (cotonello, pero, agrumi); Rodilegno: le larve grandi che scavano gallerie nel legno; Mosche delle radici, cecidomie, tentredini e cinipidi: le larve nascoste; Lumache, forbicine e formiche: chi rode di notte e chi protegge gli afidi; Altri acari: il tarsonemide e i danni da acari che si vedono in foto.
- **Come agiscono i prodotti** (13): Rame, zolfo e folpet: lo scudo sulla foglia; Dove va il prodotto: contatto, translaminare, sistemico; Prima, durante o dopo l'infezione: quando agisce un prodotto; Contro i funghi veri: la membrana e la punta della ifa; Contro la peronospora: tre bersagli e un partner multisito; Svegliare le difese: elicitori e fosfonati; Alleati viventi: Pythium oligandrum e Trichoderma; Insetticidi che colpiscono i nervi: piretroidi e carbammati; Bt: l'insetticida che va mangiato; Acaricidi: togliere l'energia e fermare la crescita; Il ferro e i chelati: perché la clorosi ferrica vuole il chelato giusto; Coadiuvanti: bagnare, attaccare, niente schiuma; Alternare i gruppi: come si evita la resistenza.
- **Il rame, sale per sale e prodotto per prodotto** (7): Rame: idrossido, ossicloruro, tribasico e poltiglia a confronto; Cosa fa il rame al fungo e al batterio; Airone e Grifon: come difendono la pianta e perché; Rame ossicloruro: Cuproram, Iperion, Cuprin; Rame idrossido: Assoram Elite; Rame solfato tribasico: Basiram, Hattrick, Electis; Poltiglia bordolese: Bussola WG.
- **I principi attivi uno per uno** (21): Tetraconazolo (Domark 125 Plus, Galileo): come ferma il fungo; Penconazolo (Scudex): preventivo, curativo e bloccante; Tebuconazolo (Viver Elite WG): sopra e dentro la foglia; Spiroxamina (Pronto): quattro enzimi, un solo oidio; Metrafenone (Nabucco): l'antioidico che deforma le ife; Zoxamide (Zoxium 240 SC, Reboot): ferma la divisione delle cellule; Cimoxanil (Sarmox 45 DG, Reboot): translaminare, con un bersaglio da chiarire; Reboot (cimoxanil + zoxamide): due meccanismi in un solo prodotto; Fenilammidi (Kasko Met, Fantic F NC WG): bloccano l'RNA dei ribosomi; Amisulbrom (Genkotsu): blocca la respirazione dell'oomicete al sito Qi; Fosfonato di potassio (Cuneb): sistemico che agisce due volte; COS-OGA (Ibisco): l'allarme che accende le difese; Pythium oligandrum (Polyversum): tre modi di difendere; Trichoderma (Remedier): occupare il posto dei funghi dannosi; Bt kurstaki (Astrel WDG): dal granulo all'intestino della larva; Piretroidi (Botto, Dorotrin, Glorial, Forza): il canale del sodio; Formetanato (Dicarzol 50 SP): l'enzima che spegne il segnale nervoso; METI (Magister Ultra, Sanmite): togliere l'energia agli acari; Exitiazox (Tenor SC): fermare la crescita di uova e larve di acaro; Mago (coadiuvante): meno tensione superficiale, goccia più distesa; Zolfo: lo scudo contro l'oidio, in quattro forme.
- **I nutrienti e i concimi** (5): Ferro: la clorosi ferrica, sulle foglie o al terreno; Calcio: perché ai frutti ne arriva poco; Magnesio: clorofilla ed enzimi, e perché manca; Boro e microelementi: poco, ma il margine è stretto; Azoto e potassio: la foglia e il frutto.

## Regole sui contenuti

- Le lezioni spiegano il **meccanismo**. Dosi, epoche, intervalli di sicurezza e limiti sono solo quelli dell'etichetta e del
  Disciplinare: la pagina lo dice e rimanda a Botte e Consigli.
- Ogni affermazione si appoggia a una fonte aperta: l'etichetta o la scheda del prodotto, le liste FRAC e IRAC, articoli
  ad accesso aperto di Europa PMC/PubMed Central, il rapporto EFSA, le schede delle università. Le fonti sono elencate in fondo
  a ogni lezione.
- «Quello che le fonti non dicono, qui non c'è»: dove le fonti non sono d'accordo (per esempio quale sale di rame dura di più) la lezione lo dice;
  quello che è solo una dichiarazione del produttore è scritto come tale.
  Le dichiarazioni del produttore sui principi attivi (cere cuticolari, mobilità nella pianta, stadi del ciclo colpiti) vengono dai depliant e dalle note tecniche pubblicate da Gowan Italia
  sulla pagina di ogni prodotto (i collegamenti sono tra le fonti della lezione) e sono scritte come «dice il produttore»; le rassegne e gli studi ad accesso aperto confermano il bersaglio
  (tubulina, RNA polimerasi I, complesso III, xilema e floema), non la persistenza sulla foglia. Frasi su sicurezza o ambiente dei depliant non si riportano (art. 66, 1107/2009).
- Nelle lezioni dei gruppi «rame», «principi» e «nutrienti» ogni numero con la sua unità (%, g/L, kg/ha, giorni, volte…) deve venire dai dati dei prodotti collegati
  (composizione, etichetta, dosi, intervalli di sicurezza) oppure essere elencato in `numeri_fonti` (numeri presi da una fonte o ricavati con un
  calcolo, come 2 L/ha × 272 g/L = 544 g): lo controlla un test. `numeri_fonti` si legge dal file YAML e non va in `lezioni.json`.
- Nelle lezioni del gruppo «calabria» **ogni numero** (ettari, date, soglie, giorni caldi, numeri delle aree), sia nel testo sia nel disegno, deve essere in `numeri_fonti` con la frase del documento
  da cui viene (bilanci fitosanitari ARSAC 2024-2025, brochure e bollettini ARSAC) o con il calcolo che lo ha prodotto; i periodi che nessun documento scrive sono disegnati in chiaro e chiamati «indicativi».
  I prodotti legati a una lezione per coltura nascono dai dati (impieghi in etichetta, dosi Mormino): un test controlla che nessuno compaia per una coltura che la sua scheda non nomina.
- Nelle lezioni dei gruppi «leguminose» e «foraggere» vale la stessa regola dei numeri (testo e disegno), con pagine di
  agraria.org e articoli ad accesso aperto come fonti.
- Si usano i **colori** dei fornitori (blu e verde Gowan), non i loro loghi.
- Un test impedisce di mettere nei testi indirizzi e-mail, immagini o richieste di rete.

## Come aggiungere una lezione

1. Scrivere i passi, i testi, le domande e le fonti nel file `configs/lezioni_<gruppo>.yaml` giusto (`id`, `gruppo`, `scena`,
   `titolo`, `breve`, `chiavi`, `capitoli`, `schede`, `passi`, `semplice`, `ricorda`, `attenzione`, `fonti`, `verifica`, e per il rame
   anche `numeri_fonti`; vale anche per i «principi» e i «nutrienti»).
2. Disegnare la scena nel file del gruppo (`app/lezioni_scene_<gruppo>.js`: `S.nome = { passi: N, etichetta, svg() }`). Ogni
   elemento ha `data-p`: `"2"` solo il passo 2, `"2-4"` dal 2 al 4, `"3-"` dal 3 in poi, `"-3"` fino al 3, `"1,4-5"` più
   intervalli. Gli elementi che si muovono usano `gm(passo, mossa, dx, dy, disegno)`. I pezzi pronti sono in
   `app/lezioni_scene_pezzi.js`; le classi dei colori e dei tratti sono in `app/lezioni.css`.
3. Per i prodotti: collegarla in `configs/lezioni_collegamenti.yaml` (`regole_prodotti`; `per_prodotto` lega un prodotto per nome o
   composizione a una lezione specifica, che diventa la prima del prodotto, il pulsante «Come agisce ▶»).
4. `python scripts/lezioni.py` (controlla che i passi siano quelli della scena e che capitoli e schede esistano) e
   `python -m pytest tests/test_lezioni.py`.
5. Se si aggiunge un file all'app, metterlo nell'elenco di `sw.js`, in `index.html` e cambiare il numero di versione della cache.

## Invia al cliente: immagini, PDF e video

In fondo allo schema di ogni lezione c'è il riquadro **Invia al cliente** (`app/condividi.js`): dalla lezione si ricavano **schede** da mandare con WhatsApp,
e-mail o altre app. Si creano sul telefono, senza rete e senza inviare niente a nessuno (il file `app/lib/mp4-muxer.js`, MIT, si carica solo per il video).

- **Immagini** (PNG, 1080 x 1350, formato 4:5): copertina, «In parole semplici», una scheda per passo (schema e testo intero; se non sta in una
  scheda se ne fanno due, mai testo tagliato), «Da ricordare», «Attenzione» e chiusura con i prodotti della lezione e l'avvertenza comune.
- **PDF**: le stesse schede, una per pagina (JPEG dentro il PDF, 540 x 675 pt).
- **Video** (MP4 H.264, 720 x 900, 15 fotogrammi al secondo): le schede una dopo l'altra, con gli schemi che si muovono come nella lezione; nei passi
  restano le prime frasi del testo e manca «Da ricordare», così dura da un minuto e mezzo a due (da 70 a 120 secondi circa) e pesa 5-7 MB. Senza voce: i testi
  sono sullo schermo. Serve un telefono con WebCodecs e H.264 (iPhone con iOS 16.4 o più, Android e computer con Chrome recente); altrimenti il pulsante dice di usare
  le immagini o il PDF.
- **Invio**: se il telefono lo permette (Web Share) il pulsante **Invia** apre la scelta WhatsApp, e-mail ecc. con i file; **Salva** li scarica.
- **Nome sulle schede**: nel riquadro si possono scrivere nome, ruolo o azienda e telefono o e-mail; compaiono in fondo a ogni scheda e nella chiusura.
  Restano nella memoria del telefono (`localStorage`, chiave `plantcare.agente`), non in git e non sulla rete.
- **Frase di legge**: ogni scheda, ogni pagina del PDF e ogni fotogramma del video riporta, nel piede e ben leggibile, la frase dell'articolo 66 del regolamento (CE) 1107/2009
  «Usare i prodotti fitosanitari con precauzione. Prima dell'uso leggere sempre l'etichetta e le informazioni sul prodotto.» La stessa norma vieta diciture
  come «non tossico», «innocuo» o «a basso rischio», chiede che ogni affermazione sia tecnicamente giustificabile (qui valgono le regole delle fonti: quello che dice il produttore è scritto
  come tale), vieta di mostrare pratiche pericolose e la pubblicità di prodotti non autorizzati. `tests/test_condividi.py` controlla la frase su tutte le schede di tutte le lezioni,
  che le schede non taglino il testo e che nei testi non ci siano le diciture vietate. Restano a carico di chi invia: controllare che il prodotto sia ancora autorizzato e,
  se si vende per conto di un'azienda, se i materiali vanno approvati da lei.

Prova nel browser (disegno vero, PDF e video): `NODE_PATH=$(npm root -g) node scripts/prova_condividi.js scudo,rame_airone immagini,pdf,video` scrive i file in `/tmp/condividi/`
(poi `pdfinfo`, `ffprobe` e guardare le schede).

## Prove

`tests/test_lezioni.py` controlla: dati aggiornati rispetto alle fonti, testi e domande, fonti aperte, ogni prodotto del
catalogo con almeno una lezione, passi delle scene uguali a quelli dei testi, ogni passo che cambia il disegno, classi dei
disegni definite nel CSS, foto di campo in ogni lezione (file, autore, licenza, nessun file inutilizzato, peso massimo, assenza dalle schede per i clienti), numeri delle lezioni sul rame, sui principi attivi e sui nutrienti (dai dati dei prodotti o da `numeri_fonti`), numeri e prodotti delle lezioni sulla Calabria (da `numeri_fonti`; dagli impieghi in etichetta e dalle schede), colore e icona di ogni gruppo, prima lezione di ogni prodotto rameico, tema scuro e animazioni ridotte, ricerca (anche per codice), pagine HTML e collegamenti con
Corsi (capitoli e schede), Diagnosi, Difesa e `sw.js`; `tests/test_condividi.py` le schede per i clienti (frase di legge su ogni scheda, testo senza tagli, PDF, diciture vietate, file registrati). In più, a mano, si può guardare ogni passo di ogni scena in Chromium (chiaro e scuro) e controllare
che nessun testo esca dal disegno o si sovrapponga a un altro.

## Limiti

- Sono schemi semplificati per capire, non protocolli: la scelta del prodotto e della dose spetta a chi legge l'etichetta
  e il Disciplinare, e all'agronomo.
- La voce generata può sbagliare la pronuncia di qualche nome; il video per i clienti non ha voce.
- Un prodotto nuovo del catalogo che non rientra in nessuna regola resta senza lezione: lo dicono la riga «prodotti senza lezione» della ricostruzione e il test, così qualcuno aggiunge la regola in `configs/lezioni_collegamenti.yaml`.
