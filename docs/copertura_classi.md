# Copertura delle classi

Generato da `scripts/copertura_classi.py` su `data/processed/manifest_v2_Z.csv`. Classi deboli: 270 su 429.

Foto di campo = fonti con foto scattate in campo da persone diverse (iNaturalist, Bugwood, PlantDoc, osservazioni verificate...). Una classe è debole se ha meno di 40 foto di campo, se una sola fonte non di campo fa più del 70% delle foto, se una coltura del Sud a cui si applica ha meno di 10 foto di campo o se il modello la riconosce meno di 6 volte su 10 sulle foto di campo di prova.

Priorità 1: il modello pubblicato la sbaglia già sulle foto di campo di prova. Priorità 2: riguarda colture del Sud (o tutte le colture). Priorità 3: le altre.


## Priorità 1 (13 classi)

| Lettore | Classe | Train | Di campo | Fonte principale | Prova di campo | Perché è debole |
|---|---|---|---|---|---|---|
| pest | Psilla africana degli agrumi (Trioza erytreae, vettore del greening, da quarantena) (Trioza erytreae) | 32 | 32 | inat_calabria (78%) | 2/5 | riconosciuta 2/5 sulle foto di campo di prova; solo 32 foto di campo |
| disease | Argentature e deformazioni da tripidi | 50 | 50 | danni (100%) | 3/6 | riconosciuta 3/6 sulle foto di campo di prova; foto di campo su 0 colture del Sud |
| pest | Tripide occidentale dei fiori (Frankliniella occidentalis) | 53 | 53 | bugwood (60%) | 2/6 | riconosciuta 2/6 sulle foto di campo di prova |
| disease | Colonie di afidi e foglie accartocciate | 58 | 58 | danni (100%) | 1/5 | riconosciuta 1/5 sulle foto di campo di prova; foto di campo su 0 colture del Sud |
| pest | Tignola della patata (Phthorimaea operculella) (Phthorimaea operculella) | 61 | 61 | bugwood (51%) | 1/5 | riconosciuta 1/5 sulle foto di campo di prova |
| disease | Marciume nero del melo | 3075 | 101 | agml_appleleaf9 (83%) | 3/8 | riconosciuta 3/8 sulle foto di campo di prova; 83% da agml_appleleaf9 |
| pest | Mosca bianca delle serre (Trialeurodes vaporariorum) | 525 | 113 | ip102 (78%) | 2/5 | riconosciuta 2/5 sulle foto di campo di prova; 78% da ip102 |
| pest | Coccinella variabile (predatrice di afidi) (Hippodamia variegata) | 168 | 168 | inat_calabria (93%) | 2/6 | riconosciuta 2/6 sulle foto di campo di prova |
| disease | Mosaico del pomodoro | 500 | 239 | plantvillage (52%) | 24/42 | riconosciuta 24/42 sulle foto di campo di prova |
| pest | Cocciniglia mollo (Coccus hesperidum) | 322 | 322 | inat_calabria (65%) | 6/11 | riconosciuta 6/11 sulle foto di campo di prova |
| disease | Peronospora delle cucurbitacee | 775 | 327 | agml_vegleaf (58%) | 5/9 | riconosciuta 5/9 sulle foto di campo di prova; poche foto di campo su cucumis_sativus (0) |
| disease | Muffa grigia (Botrytis cinerea) | 428 | 428 | bugwood (52%) | 13/25 | riconosciuta 13/25 sulle foto di campo di prova; foto di campo su 1 colture del Sud |
| disease | Septoriosi del pomodoro | 3904 | 452 | agml_ccmt (56%) | 20/34 | riconosciuta 20/34 sulle foto di campo di prova |

## Priorità 2 (236 classi)

| Lettore | Classe | Train | Di campo | Fonte principale | Prova di campo | Perché è debole |
|---|---|---|---|---|---|---|
| disease | Corinesporiosi del pomodoro (target spot) | 982 | 0 | plantvillage (100%) | - | solo 0 foto di campo; 100% da plantvillage; poche foto di campo su solanum_lycopersicum (0) |
| disease | Marssonina del melo (Diplocarpon coronariae) | 1224 | 0 | agml_pepperfield (100%) | - | solo 0 foto di campo; 100% da agml_pepperfield; poche foto di campo su malus_domestica (0) |
| disease | Maculatura grigia del melo | 1222 | 0 | agml_pepperfield (100%) | - | solo 0 foto di campo; 100% da agml_pepperfield; poche foto di campo su malus_domestica (0) |
| disease | Oidio del melo (Podosphaera leucotricha) | 948 | 0 | agml_appleleaf9 (100%) | - | solo 0 foto di campo; 100% da agml_appleleaf9; poche foto di campo su malus_domestica (0) |
| disease | Spaccature dei frutti di melanzana | 160 | 0 | agml_brinjalfruit (100%) | - | solo 0 foto di campo; 100% da agml_brinjalfruit; poche foto di campo su solanum_melongena (0) |
| disease | Danno da piralide dei germogli e dei frutti della melanzana (Leucinodes orbonalis) | 581 | 0 | agml_brinjalfruit (100%) | - | solo 0 foto di campo; 100% da agml_brinjalfruit; poche foto di campo su solanum_melongena (0) |
| disease | Marciume molle dei frutti di melanzana | 179 | 0 | agml_brinjalfruit (100%) | - | solo 0 foto di campo; 100% da agml_brinjalfruit; poche foto di campo su solanum_melongena (0) |
| disease | Maculatura fogliare (blight) del pomodoro | 1038 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt; poche foto di campo su solanum_lycopersicum (0) |
| disease | Accartocciamento fogliare del pomodoro | 409 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt; poche foto di campo su solanum_lycopersicum (0) |
| disease | Verticilliosi del pomodoro | 618 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt; poche foto di campo su solanum_lycopersicum (0) |
| disease | Danno da acari e tripidi | 87 | 0 | agml_chili (100%) | - | solo 0 foto di campo; 100% da agml_chili; poche foto di campo su capsicum_annuum (0) |
| disease | Macchia nera degli agrumi (Phyllosticta citricarpa, organismo da quarantena UE) | 349 | 0 | aperti (56%) | - | solo 0 foto di campo; poche foto di campo su citrus_limon (0), citrus_sinensis (0) |
| disease | Macchia grassa degli agrumi | 216 | 0 | aperti (63%) | - | solo 0 foto di campo; poche foto di campo su citrus_sinensis (0) |
| disease | Cocciniglia rossa e suoi esiti sulla foglia | 233 | 0 | aperti (55%) | - | solo 0 foto di campo; poche foto di campo su citrus_sinensis (0) |
| disease | Danno da acaro texano degli agrumi (Eutetranychus banksi) | 80 | 0 | agml_citrusuat (100%) | - | solo 0 foto di campo; 100% da agml_citrusuat; poche foto di campo su citrus_sinensis (0) |
| disease | Danno da insetti sulla melanzana | 438 | 0 | agml_eggplant (100%) | - | solo 0 foto di campo; 100% da agml_eggplant; poche foto di campo su solanum_melongena (0) |
| disease | Maculatura fogliare della melanzana | 482 | 0 | agml_eggplant (100%) | - | solo 0 foto di campo; 100% da agml_eggplant; poche foto di campo su solanum_melongena (0) |
| disease | Mosaico della melanzana | 1092 | 0 | agml_eggplant (100%) | - | solo 0 foto di campo; 100% da agml_eggplant; poche foto di campo su solanum_melongena (0) |
| disease | Muffa bianca della melanzana | 51 | 0 | agml_eggplant (100%) | - | solo 0 foto di campo; 100% da agml_eggplant; poche foto di campo su solanum_melongena (0) |
| disease | Avvizzimento della melanzana | 53 | 0 | agml_eggplant (100%) | - | solo 0 foto di campo; 100% da agml_eggplant; poche foto di campo su solanum_melongena (0) |
| disease | Danno da larve defogliatrici del fico (Ficus leaf worm) | 1080 | 0 | agml_fig (100%) | - | solo 0 foto di campo; 100% da agml_fig; poche foto di campo su ficus_carica (0) |
| disease | Maculatura batterica della vite | 80 | 0 | agml_grape (100%) | - | solo 0 foto di campo; 100% da agml_grape; poche foto di campo su vitis_vinifera (0) |
| disease | Batteriosi del limone | 285 | 0 | aperti (70%) | - | solo 0 foto di campo; 70% da aperti; poche foto di campo su citrus_limon (0) |
| disease | Accartocciamento virale del limone | 93 | 0 | agml_lemon (100%) | - | solo 0 foto di campo; 100% da agml_lemon; poche foto di campo su citrus_limon (0) |
| disease | Foglia disseccata | 347 | 0 | aperti (57%) | - | solo 0 foto di campo; poche foto di campo su citrus_limon (0) |
| disease | Danno da acari (ragnetti) | 290 | 0 | aperti (68%) | - | solo 0 foto di campo; poche foto di campo su citrus_limon (0) |
| disease | Virus della maculatura gialla dell'iris (IYSV) | 225 | 0 | agml_onion (100%) | - | solo 0 foto di campo; 100% da agml_onion; poche foto di campo su allium_cepa_tropea (0) |
| disease | Stemfiliosi e antracnosi della cipolla | 72 | 0 | agml_onion (100%) | - | solo 0 foto di campo; 100% da agml_onion; poche foto di campo su allium_cepa_tropea (0) |
| disease | Maculatura porpora della cipolla | 16 | 0 | agml_onion (100%) | - | solo 0 foto di campo; 100% da agml_onion; poche foto di campo su allium_cepa_tropea (0) |
| disease | Batteriosi della patata | 457 | 0 | agml_potato (100%) | - | solo 0 foto di campo; 100% da agml_potato; poche foto di campo su solanum_tuberosum (0) |
| disease | Malattie fungine della patata (generiche) | 600 | 0 | agml_potato (100%) | - | solo 0 foto di campo; 100% da agml_potato; poche foto di campo su solanum_tuberosum (0) |
| disease | Danno da nematodi sulla patata | 56 | 0 | agml_potato (100%) | - | solo 0 foto di campo; 100% da agml_potato; poche foto di campo su solanum_tuberosum (0) |
| disease | Danno da insetti sulla patata | 489 | 0 | agml_potato (100%) | - | solo 0 foto di campo; 100% da agml_potato; poche foto di campo su solanum_tuberosum (0) |
| disease | Virosi della patata | 426 | 0 | agml_potato (100%) | - | solo 0 foto di campo; 100% da agml_potato; poche foto di campo su solanum_tuberosum (0) |
| disease | Alternariosi | 409 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su allium_cepa_tropea (0) |
| disease | Alternariosi con acari | 8 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su solanum_lycopersicum (0) |
| disease | Avvizzimento batterico | 202 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su solanum_lycopersicum (0) |
| disease | Marciume del bulbo | 24 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su allium_cepa_tropea (0) |
| disease | Bruchi (larve di lepidotteri) | 705 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su allium_cepa_tropea (0) |
| disease | Fusariosi | 606 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su allium_cepa_tropea (0), solanum_lycopersicum (0) |
| disease | Danno da nottua del pomodoro (Helicoverpa armigera) | 224 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su solanum_lycopersicum (0) |
| disease | Danno da acari | 312 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su solanum_lycopersicum (0) |
| disease | Scottatura solare | 41 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su solanum_lycopersicum (0) |
| disease | Virosi | 1397 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024; poche foto di campo su allium_cepa_tropea (0), solanum_lycopersicum (0) |
| disease | Antracnosi del cetriolo | 429 | 0 | agml_vegleaf (100%) | - | solo 0 foto di campo; 100% da agml_vegleaf; poche foto di campo su cucumis_sativus (0) |
| disease | Virosi della melanzana (begomovirus) | 576 | 0 | agml_vegleaf (100%) | - | solo 0 foto di campo; 100% da agml_vegleaf; poche foto di campo su solanum_melongena (0) |
| disease | Accartocciamento fogliare del pomodoro (begomovirus) | 605 | 0 | agml_vegleaf (100%) | - | solo 0 foto di campo; 100% da agml_vegleaf; poche foto di campo su solanum_lycopersicum (0) |
| disease | Verticilliosi della melanzana | 584 | 0 | agml_vegleaf (100%) | - | solo 0 foto di campo; 100% da agml_vegleaf; poche foto di campo su solanum_melongena (0) |
| disease | Cancro batterico del mango (Xanthomonas) | 201 | 0 | aperti (100%) | - | solo 0 foto di campo; 100% da aperti; poche foto di campo su mangifera_indica (0) |
| disease | Disseccamento dei rami del mango (die-back) | 211 | 0 | aperti (100%) | - | solo 0 foto di campo; 100% da aperti; poche foto di campo su mangifera_indica (0) |
| disease | Oidio del mango (Oidium mangiferae) | 199 | 0 | aperti (100%) | - | solo 0 foto di campo; 100% da aperti; poche foto di campo su mangifera_indica (0) |
| pest | Piralide arrotolatrice delle foglie del riso (Cnaphalocrocis medinalis) | 668 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Bruco defogliatore del riso (Naranga aenescens) | 288 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosca minatrice del fusto del riso | 152 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Piralide del riso (Chilo suppressalis) | 627 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Piralide gialla del riso (Scirpophaga incertulas) | 293 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cecidomia galligena del riso (Orseolia oryzae) | 284 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosca del fusto del riso (Chlorops oryzae) | 213 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina bruna del riso (Nilaparvata lugens) | 492 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina dal dorso bianco del riso (Sogatella furcifera) | 529 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Piccola cicalina bruna (Laodelphax striatellus) | 325 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Punteruolo acquatico del riso (Lissorhoptrus oryzophilus) | 511 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina verde del riso (Nephotettix) | 229 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Tripide del riso | 91 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Fitofago delle cariossidi del riso | 242 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Larve di scarabeidi (vermi bianchi) | 509 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Grillotalpa (Gryllotalpa) | 986 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Falena dal margine bianco | 82 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Grande nottua terricola (Agrotis) | 292 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Nottua (Mythimna) | 627 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Afidi | 2456 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cetonia asiatica (Protaetia brevitarsis) | 338 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Piralide del pesco e del mais (Conogethes punctiferalis) | 403 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Afide della spiga (Sitobion avenae) | 384 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Afide dei cereali (Schizaphis graminum) | 179 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Afide del ciliegio a grappolo e dell'avena (Rhopalosiphum padi) | 422 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cecidomia del frumento (Sitodiplosis mosellana) | 283 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Acaro dei cereali (Penthaleus major) | 133 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Acaro dei cereali (Petrobia latens) | 143 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Tripide del frumento (Haplothrips tritici) | 168 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Tentredine del frumento (Cephus) | 196 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosca minatrice dei cereali (Cerodonta denticornis) | 76 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosca della barbabietola (Pegomya) | 55 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Altiche | 471 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosche minatrici della barbabietola | 179 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Piralide della barbabietola (Loxostege sticticalis) | 160 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cleono della barbabietola | 182 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Maggiolino asiatico (Serica orientalis) | 104 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Fitonomo dell'erba medica (Hypera postica) | 309 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Nottua del lino | 639 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Miride dell'erba medica (Adelphocoris lineolatus) | 386 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Ligo (Lygus lineolaris) | 484 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cavallette e locuste | 835 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Meloide (Lytta polita) | 388 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Meloide delle leguminose (Epicauta) | 844 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Meloidi | 1137 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Afide maculato dell'erba medica (Therioaphis maculata) | 148 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Tripide del ginestrino (Odontothrips loti) | 103 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Tripidi | 522 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Calcide dei semi di erba medica (Bruchophagus roddi) | 95 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Pieride (Pieris canidia) | 281 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Miride verde (Apolygus lucorum) | 219 | 0 | ip102 (100%) | 1/1 | solo 0 foto di campo; 100% da ip102 |
| pest | Limacodidi | 840 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Fillossera della vite (Viteus vitifoliae) | 192 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Acaro falso ragno (Brevipalpus lewisi) | 14 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Crisomelide della vite (Oides decempunctata) | 169 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Acaro tarsonemide (Polyphagotarsonemus latus) | 48 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cocciniglia farinosa (Pseudococcus comstocki) | 183 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Sesia della vite (Parathrene regalis) | 84 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Sfinge della vite (Ampelophaga) | 458 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Fulgoride maculato (Lycorma delicatula) | 3185 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cerambicide (Xylotrechus) | 690 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina verde (Cicadella viridis) | 767 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Miridi | 3048 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina della vite (Erythroneura apicalis) | 42 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Macaone asiatico degli agrumi (Papilio xuthus) | 269 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Eriofide rugginoso degli agrumi (Phyllocoptruta oleivora) | 100 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cocciniglia degli agrumi (Unaspis yanonensis) | 246 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cocciniglia cerosa rossa (Ceroplastes rubens) | 145 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cocciniglia nera (Parlatoria ziziphi) | 44 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cocciniglia farinosa (Nipaecoccus viridis) | 59 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosca degli agrumi cinese (Bactrocera minax) | 226 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Mosca degli agrumi giapponese (Bactrocera tsuneonis) | 89 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Nottua succhiatrice dei frutti (Adris tyrannus) | 184 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Afide bruno degli agrumi (Toxoptera citricida) | 111 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Tripide del peperoncino (Scirtothrips dorsalis) | 480 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cecidomia (Dasineura) | 300 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina flatide (Lawana imitata) | 344 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina flatide (Salurnis marginella) | 292 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Punteruolo tagliafoglie del mango (Deporaus marginatus) | 126 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Nottua minatrice dei germogli del mango (Chlumetia transversa) | 183 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicalina del mango | 55 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cerambicide del mango (Rhytidodera bowringii) | 333 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Punteruolo del mango (Sternochetus frigidus) | 272 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| pest | Cicaline | 3444 | 0 | ip102 (100%) | - | solo 0 foto di campo; 100% da ip102 |
| disease | Danno da tignola del pomodoro (Tuta absoluta) | 158 | 1 | agml_tuta (89%) | - | solo 1 foto di campo; 89% da agml_tuta; poche foto di campo su solanum_lycopersicum (0) |
| disease | Danno da ragnetto rosso sul pomodoro | 1174 | 2 | plantvillage (100%) | - | solo 2 foto di campo; 100% da plantvillage; poche foto di campo su solanum_lycopersicum (2) |
| pest | Crisonfalo (Chrysomphalus aonidum) | 126 | 2 | ip102 (98%) | - | solo 2 foto di campo; 98% da ip102 |
| pest | Fitoseidi, acari predatori (Amblyseius, Neoseiulus, Typhlodromus) (Phytoseiidae) | 5 | 5 | inat_calabria (100%) | 0/1 | solo 5 foto di campo |
| disease | Fumaggine | 529 | 6 | aperti (76%) | 0/1 | solo 6 foto di campo; 76% da aperti; poche foto di campo su citrus_limon (0), mangifera_indica (0) |
| disease | Ticchiolatura del pero (Venturia pyrina) | 8 | 8 | inat_calabria (88%) | 0/1 | solo 8 foto di campo; poche foto di campo su pyrus_communis (0) |
| pest | Ilesino dell'olivo (Hylesinus oleiperda) (Hylesinus oleiperda) | 8 | 8 | inat_calabria (100%) | 1/3 | solo 8 foto di campo |
| pest | Cocciniglia farinosa della vite (Planococcus ficus) | 8 | 8 | inat_calabria (100%) | 0/1 | solo 8 foto di campo |
| pest | Cocciniglia dell'olivo (Pollinia pollini) (Pollinia pollini) | 8 | 8 | bugwood (100%) | 0/1 | solo 8 foto di campo |
| pest | Nottua asiatica del cotone (Spodoptera litura) | 790 | 8 | ip102 (99%) | - | solo 8 foto di campo; 99% da ip102 |
| disease | Alternariosi del melo (Alternaria mali) | 1230 | 9 | agml_pepperfield (99%) | - | solo 9 foto di campo; 99% da agml_pepperfield; poche foto di campo su malus_domestica (0) |
| disease | Ruggine del fico (Cerotelium fici) | 9 | 9 | inat_calabria (100%) | - | solo 9 foto di campo; poche foto di campo su ficus_carica (0) |
| pest | Cecidomia delle foglie dell'olivo (Dasineura oleae) | 9 | 9 | inat_calabria (100%) | - | solo 9 foto di campo |
| disease | Antracnosi del pesco | 11 | 11 | plantwild (100%) | 0/1 | solo 11 foto di campo |
| pest | Cocciniglia bianca rossa degli agrumi (Chrysomphalus dictyospermi) (Chrysomphalus dictyospermi) | 11 | 11 | inat_calabria (91%) | - | solo 11 foto di campo |
| disease | Mosaico del cetriolo (virus CMV, su molte orticole) | 12 | 12 | inat_calabria (100%) | 1/2 | solo 12 foto di campo; foto di campo su 0 colture del Sud |
| pest | Mosca del cavolo (Delia radicum) (Delia radicum) | 12 | 12 | inat_calabria (92%) | - | solo 12 foto di campo |
| pest | Ragnetto rosso degli agrumi (Panonychus citri) | 228 | 12 | ip102 (95%) | - | solo 12 foto di campo; 95% da ip102 |
| disease | Avvizzimento maculato (TSWV) | 537 | 13 | agml_vegleaf (98%) | - | solo 13 foto di campo; 98% da agml_vegleaf; poche foto di campo su solanum_lycopersicum (2) |
| disease | Punture di cimici sui frutti (cimice verde, cimice asiatica) | 14 | 14 | danni (86%) | 2/2 | solo 14 foto di campo; foto di campo su 0 colture del Sud |
| pest | Cecidomia afidofaga (larve arancioni tra gli afidi) (Aphidoletes aphidimyza) | 14 | 14 | bugwood (57%) | 1/1 | solo 14 foto di campo |
| disease | Gommosi, marciume del colletto e cancri da Phytophthora (agrumi, avocado, kiwi e altre legnose) | 15 | 15 | verificate (80%) | - | solo 15 foto di campo; foto di campo su 0 colture del Sud |
| disease | Maculatura anulare del broccolo (Mycosphaerella brassicicola) | 15 | 15 | plantwild (100%) | 0/1 | solo 15 foto di campo |
| pest | Eriofide rugginoso del pomodoro (Aculops lycopersici) (Aculops lycopersici) | 15 | 15 | bugwood (73%) | - | solo 15 foto di campo |
| pest | Aleurodide degli agrumi (Dialeurodes citri) | 15 | 15 | bugwood (60%) | - | solo 15 foto di campo |
| disease | Maculatura angolare della fragola (Xanthomonas fragariae) | 16 | 16 | bugwood (100%) | 1/1 | solo 16 foto di campo |
| pest | Minatrice serpentina delle orticole (Liriomyza huidobrensis) (Liriomyza huidobrensis) | 16 | 16 | bugwood (56%) | - | solo 16 foto di campo |
| pest | Mosca della cipolla (Delia antiqua) (Delia antiqua) | 18 | 18 | bugwood (94%) | - | solo 18 foto di campo |
| pest | Tentredine del susino (Hoplocampa flava) (Hoplocampa flava) | 18 | 18 | inat_calabria (100%) | 1/1 | solo 18 foto di campo |
| disease | Melanosi degli agrumi (Diaporthe citri) | 222 | 19 | aperti (86%) | - | solo 19 foto di campo; 86% da aperti; poche foto di campo su citrus_limon (0), citrus_sinensis (0) |
| disease | Maculatura bruna del pero e stemfiliosi (Stemphylium vesicarium) | 20 | 20 | bugwood (100%) | - | solo 20 foto di campo; poche foto di campo su allium_cepa_tropea (0), pyrus_communis (0) |
| disease | Antracnosi degli agrumi | 298 | 20 | aperti (66%) | - | solo 20 foto di campo; poche foto di campo su citrus_limon (0) |
| pest | Afidio, parassitoide degli afidi (mummie dorate) (Aphidius) | 22 | 22 | inat_calabria (100%) | 0/2 | solo 22 foto di campo |
| pest | Afide nero degli agrumi (Toxoptera aurantii) | 154 | 22 | ip102 (86%) | - | solo 22 foto di campo; 86% da ip102 |
| disease | Fori e gallerie nei frutti da carpocapsa e tortrici | 23 | 23 | danni (100%) | 0/2 | solo 23 foto di campo; foto di campo su 0 colture del Sud |
| disease | Maculatura batterica del pesco | 1626 | 24 | plantvillage (99%) | 0/1 | solo 24 foto di campo; 99% da plantvillage; poche foto di campo su prunus_persica (0) |
| disease | Oidio del ciliegio | 742 | 25 | plantvillage (97%) | 0/3 | solo 25 foto di campo; 97% da plantvillage |
| disease | Cercosporiosi del peperoncino | 147 | 25 | agml_chili (83%) | 1/3 | solo 25 foto di campo; 83% da agml_chili |
| pest | Afelinidi, parassitoidi di aleurodidi, cocciniglie e afidi (pupari e mummie nere) (Aphelinidae) | 25 | 25 | inat_calabria (100%) | 0/2 | solo 25 foto di campo |
| pest | Anagiro, parassitoide del cotonello (Anagyrus) | 26 | 26 | inat_calabria (100%) | - | solo 26 foto di campo |
| disease | Gallerie della piralide del mais e del peperone (Ostrinia nubilalis) | 27 | 27 | danni (100%) | 1/1 | solo 27 foto di campo; foto di campo su 0 colture del Sud |
| disease | Mal secco degli agrumi (Plenodomus tracheiphilus) | 27 | 27 | letteratura (70%) | 0/1 | solo 27 foto di campo; poche foto di campo su citrus_limon (0), citrus_reticulata (0), citrus_sinensis (0) |
| disease | Peronospora della melanzana (Phytophthora) | 27 | 27 | plantwild (100%) | 2/3 | solo 27 foto di campo |
| pest | Afide verde del susino (Brachycaudus helichrysi) (Brachycaudus helichrysi) | 28 | 28 | inat_calabria (82%) | 0/1 | solo 28 foto di campo |
| pest | Cocciniglia del viburno sull'olivo (Lichtensia viburni) (Lichtensia viburni) | 28 | 28 | inat_calabria (100%) | 2/4 | solo 28 foto di campo |
| disease | Marciume molle batterico del cavolfiore | 31 | 31 | plantwild (100%) | 1/2 | solo 31 foto di campo |
| disease | Bruciatura fogliare della fragola | 800 | 32 | plantvillage (96%) | 3/3 | solo 32 foto di campo; 96% da plantvillage |
| disease | Oidio del peperone | 200 | 32 | aperti (43%) | 4/6 | solo 32 foto di campo |
| disease | Mosaico della lattuga (virus LMV) | 33 | 33 | plantwild (100%) | 3/3 | solo 33 foto di campo |
| disease | Danno da minatrice serpentina degli agrumi (Phyllocnistis citrella) | 314 | 34 | aperti (64%) | 3/3 | solo 34 foto di campo; poche foto di campo su citrus_limon (0) |
| disease | Peronospora della cipolla (Peronospora destructor) | 39 | 39 | bugwood (85%) | 1/1 | solo 39 foto di campo; poche foto di campo su allium_cepa_tropea (0) |
| disease | Colonie lanose dell'afide lanigero del melo (Eriosoma lanigerum) | 39 | 39 | danni (100%) | 3/4 | solo 39 foto di campo |
| disease | Marciume a bersaglio della melanzana | 168 | 39 | agml_brinjalfruit (77%) | 4/4 | solo 39 foto di campo; 77% da agml_brinjalfruit |
| disease | Mosaico del fico (virus FMV) | 42 | 42 | inat_calabria (100%) | 4/4 | poche foto di campo su ficus_carica (0) |
| disease | Verticilliosi (Verticillium dahliae) | 44 | 44 | bugwood (59%) | 1/2 | foto di campo su 0 colture del Sud |
| disease | Cercosporiosi della melanzana | 628 | 49 | agml_vegleaf (92%) | 2/4 | 92% da agml_vegleaf |
| disease | Accartocciamento fogliare della vite (virus) | 546 | 57 | vinevirus (90%) | 5/7 | 90% da vinevirus |
| disease | Ticchiolatura degli agrumi (Elsinoë fawcettii) | 274 | 58 | aperti (74%) | - | 74% da aperti; poche foto di campo su citrus_limon (0), citrus_sinensis (0) |
| pest | Aleurodide spinoso degli agrumi (Aleurocanthus spiniferus) | 462 | 59 | ip102 (87%) | 1/1 | 87% da ip102 |
| disease | Ruggine del pesco | 61 | 61 | inat_calabria (38%) | 1/2 | poche foto di campo su prunus_persica (8) |
| disease | Alternariosi (Alternaria alternata: maculatura bruna degli agrumi e di altre colture) | 66 | 66 | bugwood (100%) | 0/2 | foto di campo su 0 colture del Sud |
| disease | Mosaico del melo (virus) | 1312 | 72 | agml_pepperfield (95%) | 8/8 | 95% da agml_pepperfield |
| disease | Oidio della vite | 409 | 83 | agml_grape (80%) | 1/2 | 80% da agml_grape |
| disease | Striatura batterica del frumento | 91 | 91 | plantwild (100%) | 7/11 | poche foto di campo su triticum_durum (0) |
| disease | Sintomi di carenza nutrizionale (più elementi insieme) | 1591 | 93 | aperti (52%) | 11/11 | poche foto di campo su cucumis_sativus (0), solanum_lycopersicum (0), solanum_melongena (0) |
| disease | Ragnetto rosso: punteggiature, bronzatura e ragnatele sulle foglie | 95 | 95 | inat_calabria (100%) | 3/4 | foto di campo su 0 colture del Sud |
| disease | Marciume nero delle crucifere | 550 | 102 | agml_vegleaf (81%) | 16/16 | 81% da agml_vegleaf; poche foto di campo su brassica_oleracea_italica (0) |
| disease | Ruggine bruna del frumento | 103 | 103 | plantwild (100%) | 11/13 | poche foto di campo su triticum_durum (0) |
| disease | Vaiolatura della fragola (Mycosphaerella fragariae) | 108 | 108 | inat_calabria (100%) | 5/5 | poche foto di campo su fragaria_ananassa (0) |
| disease | Huanglongbing (greening) degli agrumi | 4513 | 110 | plantvillage (85%) | 13/13 | 85% da plantvillage; poche foto di campo su citrus_limon (0), citrus_sinensis (0) |
| disease | Ruggine nera del frumento (Puccinia graminis) | 112 | 112 | plantwild (100%) | 19/20 | poche foto di campo su triticum_durum (0) |
| disease | Maculatura fogliare della vite (Isariopsis) | 880 | 128 | plantvillage (85%) | 14/15 | 85% da plantvillage |
| disease | Cotonello e Icerya: masse cerose bianche su rami, foglie e frutti | 129 | 129 | inat_calabria (100%) | 3/3 | foto di campo su 0 colture del Sud |
| disease | Peronospora delle brassicacee (cavolfiore, cavolo, broccolo) | 547 | 133 | agml_vegleaf (76%) | 8/10 | 76% da agml_vegleaf |
| disease | Disseccamento da Xylella fastidiosa | 136 | 136 | bugwood (42%) | 8/13 | foto di campo su 0 colture del Sud |
| disease | Oidio delle crucifere (Erysiphe cruciferarum) | 158 | 158 | inat_calabria (100%) | 3/4 | poche foto di campo su brassica_oleracea_italica (0) |
| disease | Oidio del nocciolo (Erysiphe corylacearum) | 161 | 161 | inat_calabria (96%) | 8/8 | poche foto di campo su corylus_avellana (5) |
| pest | Elateridi o ferretti (Agriotes) (Agriotes) | 688 | 164 | ip102 (76%) | 5/5 | 76% da ip102 |
| disease | Colonie di aleurodidi (mosche bianche) sulla pagina inferiore delle foglie | 170 | 170 | inat_calabria (100%) | 5/5 | foto di campo su 0 colture del Sud |
| disease | Carbone volante del frumento (Ustilago tritici) | 171 | 171 | plantwild (100%) | 21/21 | poche foto di campo su triticum_durum (0) |
| pest | Nottua del cavolo (Mamestra brassicae) (Mamestra brassicae) | 685 | 174 | ip102 (75%) | 4/6 | 75% da ip102 |
| disease | Septoriosi del frumento | 185 | 185 | plantwild (100%) | 25/26 | poche foto di campo su triticum_durum (0) |
| pest | Nottua dei seminati (Agrotis ipsilon) | 692 | 187 | ip102 (73%) | 5/6 | 73% da ip102 |
| disease | Ruggine bianca delle crucifere (Albugo candida) | 194 | 194 | inat_calabria (82%) | 5/5 | poche foto di campo su brassica_oleracea_italica (0) |
| disease | Oidio del frumento | 219 | 219 | plantwild (100%) | 25/26 | poche foto di campo su triticum_durum (0) |
| disease | Marciume nero della vite | 1045 | 221 | plantvillage (79%) | 19/20 | 79% da plantvillage |
| disease | Cancro della corteccia del castagno (Cryphonectria parasitica) | 225 | 225 | inat_calabria (73%) | 126/143 | poche foto di campo su castanea_sativa (0) |
| disease | Colpo di fuoco batterico (Erwinia amylovora) | 226 | 226 | bugwood (64%) | 6/8 | poche foto di campo su malus_domestica (0), pyrus_communis (0) |
| disease | Fusariosi della spiga del frumento | 253 | 253 | plantwild (100%) | 33/34 | poche foto di campo su triticum_durum (0) |
| disease | Cocciniglie su foglie, rami e frutti (scudetti e corpi cerosi) | 278 | 278 | inat_calabria (100%) | 6/9 | foto di campo su 0 colture del Sud |
| disease | Ruggine gialla del frumento (Puccinia striiformis) | 282 | 282 | plantwild (100%) | 29/33 | poche foto di campo su triticum_durum (0) |
| disease | Marciume del colletto e dei frutti (Phytophthora capsici) | 301 | 301 | bugwood (98%) | 1/2 | foto di campo su 0 colture del Sud |
| disease | Cancro batterico degli agrumi | 832 | 308 | plantwild (37%) | 38/39 | poche foto di campo su citrus_limon (0), citrus_sinensis (0) |
| disease | Marciume bianco da Sclerotinia (Sclerotinia sclerotiorum) | 323 | 323 | bugwood (86%) | 5/7 | foto di campo su 0 colture del Sud |
| disease | Rogna (Pseudomonas savastanoi) | 345 | 345 | inat_calabria (81%) | 15/19 | poche foto di campo su olea_europaea (5) |
| disease | Corineo delle drupacee (Wilsonomyces carpophilus) | 420 | 420 | inat_calabria (83%) | 13/20 | poche foto di campo su prunus_avium (0), prunus_persica (0) |
| disease | Ticchiolatura del melo | 5198 | 438 | agml_appleleaf9 (83%) | 35/42 | 83% da agml_appleleaf9 |
| disease | Antracnosi da Colletotrichum (lebbra dell'olivo e di altre colture) | 644 | 459 | bugwood (38%) | 5/5 | foto di campo su 1 colture del Sud |
| disease | Mal bianco del pesco e della rosa (Podosphaera pannosa) | 553 | 553 | inat_calabria (86%) | 11/11 | poche foto di campo su prunus_avium (2), prunus_persica (0) |
| disease | Accartocciamento giallo del pomodoro | 4468 | 704 | plantvillage (84%) | 40/53 | 84% da plantvillage |
| disease | Ruggine del pero (Gymnosporangium sabinae) | 721 | 721 | inat_calabria (68%) | 51/51 | poche foto di campo su malus_domestica (1), pyrus_communis (0) |

## Priorità 3 (21 classi)

| Lettore | Classe | Train | Di campo | Fonte principale | Prova di campo | Perché è debole |
|---|---|---|---|---|---|---|
| disease | Avvizzimento batterico del banano (Xanthomonas) | 652 | 0 | agml_banana (100%) | - | solo 0 foto di campo; 100% da agml_banana |
| disease | Danno da Spodoptera frugiperda sul mais | 229 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt |
| disease | Danno da cavallette sul mais | 539 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt |
| disease | Danno da crisomelidi sul mais | 748 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt |
| disease | Maculatura fogliare (blight) del mais | 782 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt |
| disease | Macchie fogliari del mais | 992 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt |
| disease | Striatura del mais (virus MSV) | 775 | 0 | agml_ccmt (100%) | - | solo 0 foto di campo; 100% da agml_ccmt |
| disease | Fori da insetti sulle foglie del susino | 515 | 0 | agml_plum (100%) | - | solo 0 foto di campo; 100% da agml_plum |
| disease | Antracnosi del melograno (Colletotrichum) | 457 | 0 | agml_pomegranate (100%) | - | solo 0 foto di campo; 100% da agml_pomegranate |
| disease | Danno da tignola del carrubo sul melograno (Ectomyelois ceratoniae) | 445 | 0 | agml_pomegranate (100%) | - | solo 0 foto di campo; 100% da agml_pomegranate |
| disease | Scottatura solare del melograno | 313 | 0 | agml_pomegranate (100%) | - | solo 0 foto di campo; 100% da agml_pomegranate |
| disease | Danno abiotico | 63 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024 |
| disease | Curvulariosi | 209 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024 |
| disease | Nottua americana del mais, adulto (Spodoptera frugiperda) | 494 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024 |
| disease | Danno da nottua americana del mais, larva (Spodoptera frugiperda) | 480 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024 |
| disease | Striatura fogliare | 1752 | 0 | agml_tom2024 (100%) | - | solo 0 foto di campo; 100% da agml_tom2024 |
| disease | Peronospora della fava e del pisello (Peronospora viciae) | 20 | 20 | inat_calabria (100%) | 0/1 | solo 20 foto di campo |
| disease | Nebbia rossa del susino (Polystigma rubrum) | 23 | 23 | inat_calabria (100%) | 3/3 | solo 23 foto di campo |
| disease | Ruggine del susino | 28 | 28 | plantwild (100%) | 3/3 | solo 28 foto di campo |
| disease | Antracnosi del fagiolo (Colletotrichum lindemuthianum) | 36 | 36 | bugwood (100%) | 1/1 | solo 36 foto di campo |
| disease | Ruggine comune del mais | 1141 | 226 | plantvillage (73%) | 21/25 | 73% da plantvillage |
