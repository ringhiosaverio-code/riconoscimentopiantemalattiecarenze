/* I riquadri delle lezioni su leguminose, prati ed erbai: un riquadro per passo, disegnato da app/lezioni_scene_foraggi.js.
   I numeri scritti qui sono gli stessi dei testi e delle fonti (lo controlla tests/test_lezioni.py). */
(function (root) {
  'use strict';
  var D = {
    leg_azoto: { e: 'Leguminose con i noduli sulle radici che trasformano l\'azoto dell\'aria; parte dell\'azoto resta per il cereale dopo', q: [
      { p: 'piante', t: 'Tutte leguminose', s: 'da granella o da foraggio', lista: [['fava', 'Fava'], ['cece', 'Cece'], ['medica', 'Erba medica'], ['violetto', 'Trifoglio']] },
      { p: 'noduli', t: 'I noduli sulle radici', frecce: true, righe: [['noduli', 'la casa dei rizobi'], ['segnali', 'i fattori Nod'], ['azoto (N2)', 'entra dall\'aria']] },
      { p: 'noduli', t: 'Dentro sono rosa', righe: [['leghemoglobina', 'tiene basso l\'ossigeno'], ['zuccheri', 'dalla pianta ai batteri'], ['azoto', 'dai batteri alla pianta']] },
      { p: 'numeri', t: 'Quanto azoto, per ettaro', voci: [['130', 'kg', 'lupino', 'media mondiale'], ['148', 'kg', 'fava', 'media mondiale'], ['100-200', 'kg l\'anno', 'trifoglio', 'sotterraneo']] },
      { p: 'catena', t: 'Per chi viene dopo', s: 'quanto azoto della leguminosa recupera', tappe: [['verde', 'Leguminosa', 'erbaio o medica'], ['semina', '1° cereale', '17-25%'], ['granella', '2° cereale', '1-4%']], nota: 'il resto non arriva subito alle colture' },
      { p: 'schede', t: 'In pratica', voci: [['semina', 'Inoculare', 'se il terreno è nuovo', 'per quella pianta'], ['si', 'Fava', 'bilancio di azoto', 'sempre positivo'], ['avviso', 'Soia', 'positivo solo', 'nel 17-20% dei casi']] }
    ] },
    leg_medica: { e: 'La medica con la radice profonda, la semina, i tagli e il rischio di meteorismo', q: [
      { p: 'ritratto', t: 'Erba medica', pianta: 'medica', dy: 36, voci: [['poliennale', 'in coltura di solito 3-4 anni'], ['radice a fittone', 'resiste molto alla siccità'], ['teme i ristagni', 'e i terreni acidi'], ['medio impasto', 'o argillosi ben strutturati']] },
      { p: 'calendario', t: 'Quando si semina', righe: [['Semina', [[2, 3, 'fL'], [8, 9, 'fO']], 'fine inverno (5-6 °C) o fine estate irrigata']], nota: 'dose: non oltre 15-20 kg/ha' },
      { p: 'numeri', t: 'Quanti tagli l\'anno', s: 'a fioritura appena iniziata', voci: [['2', 'tagli', 'clima arido'], ['4-5', 'tagli', 'irriguo o', 'ambienti freschi'], ['10-12', 'tagli', 'oasi', 'subtropicali']] },
      { p: 'schede', t: 'Come si usa', voci: [['fieno', 'Fieno', 'si affiena'], ['verde', 'Verde', 'tagliata e', 'data fresca'], ['insilato', 'Insilato', 'poco diffuso'], ['pascolo', 'Pascolo', 'con prudenza']] },
      { p: 'rumine', t: 'Il meteorismo', righe: [['gas in trappola', 'in una schiuma stabile'], ['fianco sinistro', 'gonfio: è urgente'], ['erba giovane', 'pascolare con prudenza']] },
      { p: 'elenco', t: 'I nemici', voci: [['insetto', 'Apion, fitonomo, cecidomia'], ['fungo', 'Maculatura, antracnosi, rizoctonia'], ['fungo', 'Fusariosi e verticilliosi'], ['cuscuta', 'Cuscuta', 'la pianta parassita']] }
    ] },
    leg_sulla: { e: 'La sulla sulle argille: semina, taglio, usi e tannini', q: [
      { p: 'ritratto', t: 'Sulla', pianta: 'sulla', voci: [['fittone robusto', 'per le argille difficili'], ['anche calanchi', 'calcaree o sodiche'], ['regge il secco', 'non il freddo forte'], ['muore', 'a 6-8 °C sotto zero']] },
      { p: 'calendario', t: 'Quando si semina', s: 'serve il suo rizobio', righe: [['Autunno', [[10, 11, 'fL']], 'tradizione: seme vestito 80-100 kg/ha'], ['Primavera', [[3, 4, 'fY']], 'seme nudo 20-25 kg/ha'], ['Fine estate', [[9, 9, 'fO']], 'oggi: sulle stoppie di frumento']] },
      { p: 'catena', t: 'Taglio e pascolo', tappe: [['verde', 'Primo taglio', 'aprile-maggio'], ['pascolo', 'Ricacci', 'si pascolano'], ['calendario', '2° anno', 'taglio e pascolo']] },
      { p: 'schede', t: 'Tre modi di usarla', voci: [['fieno', 'Fieno', 'erba grossolana', '4-5 t/ha'], ['insilato', 'Insilato', 'si può fare'], ['pascolo', 'Pascolo', 'si può fare']] },
      { p: 'schede', t: 'I tannini aiutano', voci: [['mucca', 'Meno gonfiore', 'tannini condensati', 'in quantità moderata'], ['si', 'Contro i vermi', 'difese più alte', 'negli agnelli']] }
    ] },
    leg_trifogli_annuali: { e: 'Trifoglio alessandrino, incarnato e sotterraneo', q: [
      { p: 'piante', t: 'Tre trifogli di un anno', lista: [['alessandrino', 'Alessandrino', 'vuole caldo'], ['incarnato', 'Incarnato', 'regge il freddo'], ['sotterraneo', 'Sotterraneo', 'si risemina']] },
      { p: 'tabella', t: 'Alessandrino: i tagli per tipo', col: ['Tipo', 'Tagli'], w0: 160, righe: [['Fahl', '1'], ['Saidi', '2-3'], ['Kadrawi', '2-3'], ['Miskawi', '3-4']], nota: 'niente gelo (sotto 0 °C); regge fino a 40 °C' },
      { p: 'ritratto', t: 'Incarnato', pianta: 'incarnato', voci: [['resiste al freddo', 'semina ai primi di ottobre'], ['25-35 kg/ha', 'file a 18-20 cm'], ['erbaio', '25-30 t/ha di verde'], ['tagliato tardi', 'i peli danno disturbi']] },
      { p: 'ritratto', t: 'Sotterraneo', pianta: 'sotterraneo', voci: [['si risemina', 'interra i semi'], ['terreni acidi', 'clima mediterraneo'], ['15000 ettari', 'in Italia, 80% in Sardegna'], ['semina d\'autunno', 'a spaglio, 25-35 kg/ha']] },
      { p: 'animale', t: 'Al pascolo', chi: 'pecora', righe: [['continuo e deciso', 'meglio con le pecore'], ['aspettare', '3-4 settimane dalla rinascita'], ['formononetina', 'può ridurre la fertilità']] }
    ] },
    leg_trifogli_prato: { e: 'Trifoglio violetto e ladino: durata, semina, tagli', q: [
      { p: 'piante', t: 'Due trifogli da prato', lista: [['violetto', 'Violetto', 'pratense'], ['ladino', 'Ladino', 'bianco']] },
      { p: 'ritratto', t: 'Trifoglio violetto', pianta: 'violetto', voci: [['dura 2 anni', 'al Sud, 4-5 al Nord'], ['pH 6-7', 'medio impasto fresco'], ['freddo sì', 'caldo secco no'], ['rotazione', 'torna dopo 5 anni']] },
      { p: 'calendario', t: 'Violetto: semina e sfalci', righe: [['Semina', [[2, 3, 'fL']], '30-35 kg/ha'], ['Sfalci', [[5, 5, 'fK'], [6, 6, 'fK']], '2° anno: metà maggio e fine giugno']], nota: 'fieno 5-6 t/ha, proteine 17-18%' },
      { p: 'ritratto', t: 'Ladino', pianta: 'ladino', voci: [['4 anni', 'la durata del ladinaio'], ['temperato-umido', 'terreni leggeri e calcarei'], ['acqua', 'irrigazione indispensabile'], ['5-6 kg/ha', 'seme nel frumento']] },
      { p: 'numeri', t: 'Ladino: tanti tagli', voci: [['4-6', 'tagli', 'all\'anno'], ['10-12', 't/ha', 'di fieno,', 'punte 12-15'], ['18-19', '%', 'di proteine']], nota: 'si usa anche nei prati-pascoli' }
    ] },
    leg_lupinella_ginestrino: { e: 'Lupinella e ginestrino, foraggi che non gonfiano', q: [
      { p: 'piante', t: 'Lupinella e ginestrino', s: 'gonfiano poco o niente', lista: [['lupinella', 'Lupinella'], ['ginestrino', 'Ginestrino']] },
      { p: 'ritratto', t: 'Lupinella', pianta: 'lupinella', voci: [['terreni magri', 'sciolti, calcarei, sassosi'], ['freddo e secco', 'li regge bene'], ['2-3 anni', 'in coltura']] },
      { p: 'calendario', t: 'Lupinella: semina', s: 'fieno a inizio fioritura, 4-5 t/ha', righe: [['Sud', [[10, 11, 'fL']], 'autunno: 120 kg/ha di seme vestito'], ['Centro', [[3, 3, 'fY']], 'marzo: 60 kg/ha di seme nudo']], nota: 'quasi tutto il raccolto nel primo taglio' },
      { p: 'ritratto', t: 'Ginestrino', pianta: 'ginestrino', voci: [['perenne', 'in prato puro 2-4 anni'], ['pH circa 6,5', 'umido o secco'], ['12-15 kg/ha', '15-20 in un cereale'], ['miscugli', 'si presta bene']] },
      { p: 'tabella', t: 'Ginestrino: quanto produce', col: ['Quando', 'Tagli', 't/ha di secco'], w0: 120, righe: [['1° anno', '1-2', '2-3 a taglio'], ['montagna', '3-4', '6-7'], ['pianura irrigua', '3-4', '10-11']], nota: 'fieno, insilato, pascolo' },
      { p: 'animale', t: 'Contro il gonfiore', righe: [['lupinella', 'al 10-12% della razione'], ['non lo azzera', 'salvi 5 manzi su 11'], ['sola medica', 'gonfi 11 su 12'], ['ginestrino', 'non dà meteorismo']] }
    ] },
    leg_vecce: { e: 'Veccia comune e villosa, in erbaio con le graminacee', q: [
      { p: 'ritratto', t: 'Veccia comune', pianta: 'veccia', voci: [['Vicia sativa', 'la veccia comune'], ['soprattutto al Sud', 'd\'Italia'], ['al Nord', 'può morire per il freddo']] },
      { p: 'schede', t: 'Comune o villosa?', voci: [['caldo', 'Comune', 'per il Sud', 'teme il gelo'], ['freddo', 'Villosa', 'più resistente,', 'distesa a terra']] },
      { p: 'piante', t: 'Insieme alle graminacee', lista: [['veccia', 'Veccia'], ['avena', 'Avena'], ['loiessa', 'Loiessa']] },
      { p: 'catena', t: 'Dopo la veccia', tappe: [['verde', 'Erbaio', 'veccia e cereale'], ['fieno', 'Fieno', 'di buona qualità'], ['semina', 'Cereale', 'azoto: 17-25%']], nota: 'il cereale recupera parte dell\'azoto delle leguminose' }
    ] },
    leg_fava: { e: 'Fava, favetta e favino: semina, clima, raccolta e nemici', q: [
      { p: 'ritratto', t: 'Tre tipi di fava', pianta: 'fava', voci: [['fava grossa', 'baccelli e semi'], ['favetta', 'via di mezzo'], ['favino', 'erbai, sovesci, mangimi'], ['terreni pesanti', 'pH subalcalino']] },
      { p: 'calendario', t: 'Quando seminare', s: 'piante al metro quadro: 12-15, 25-35, 40-60', righe: [['Centro', [[10, 11, 'fL']], 'ottobre-novembre'], ['Sud', [[11, 11, 'fO']], 'seconda decade di novembre'], ['Primavera', [[2, 3, 'fY']], 'il prima possibile']] },
      { p: 'schede', t: 'Freddo e caldo', voci: [['freddo', 'Gelo', '-6 °C: fatale', 'da giovane'], ['si', 'Favino', 'regge fino', 'a -15 °C'], ['caldo', 'Caldo', 'oltre 25 °C', 'cadono i fiori']] },
      { p: 'tabella', t: 'La raccolta', col: ['Prodotto', 'Resa'], w0: 190, righe: [['semi secchi', '2-3 t/ha'], ['semi freschi (industria)', '5-6 t/ha'], ['baccelli da orto', 'a mano']], nota: 'granella, erbaio e sovescio' },
      { p: 'elenco', t: 'I nemici', voci: [['orobanche', 'Orobanche', 'seminare circa 3 settimane più tardi'], ['afide', 'Afide nero e tonchio'], ['fungo', 'Antracnosi e ruggine'], ['virus', 'Virus del mosaico']] }
    ] },
    leg_pisello: { e: 'Il pisello: clima fresco, semina, raccolta e nemici', q: [
      { p: 'ritratto', t: 'Pisello', pianta: 'pisello', voci: [['ama il fresco', 'teme caldo e secco'], ['niente ristagni', 'terreni sciolti, pH 6,5-7,5'], ['freddo', '-8 °C a 4-5 foglie']] },
      { p: 'calendario', t: 'Quando seminare', s: '150-250 kg/ha e oltre', righe: [['Centro-Nord', [[2, 2, 'fY']], 'febbraio: terreno a 5-6 °C'], ['Nord', [[10, 10, 'fL']], 'autunno: varietà resistenti'], ['Centro-Sud', [[11, 11, 'fO']], 'autunno: varietà resistenti']], nota: 'profondità 50-70 mm, file a 18-25 cm' },
      { p: 'numeri', t: 'La raccolta', voci: [['3,5-4', 't/ha', 'granella', 'secca'], ['4-4,5', 't/ha', 'semi freschi', 'per l\'industria']], nota: 'i semi freschi si colgono a 110 gradi tenderometrici' },
      { p: 'elenco', t: 'Usi e rotazione', voci: [['granella', 'Granella per persone e animali'], ['calendario', 'Industria: in scatola o surgelato'], ['verde', 'Erbaio da foraggio'], ['semina', 'Rotazione: almeno 4-5 anni']] },
      { p: 'elenco', t: 'I nemici', voci: [['fungo', 'Peronospora, antracnosi, fusariosi'], ['afide', 'Afide verde e nero', 'trasmettono anche virus'], ['chicco', 'Tonchio del seme']] }
    ] },
    leg_cece: { e: 'Il cece: secco, semina, raccolta e malattie', q: [
      { p: 'ritratto', t: 'Cece', pianta: 'cece', voci: [['regge il secco', 'non l\'umidità'], ['poco sale', 'tollera poco la salinità'], ['terreni', 'medi o leggeri e profondi']] },
      { p: 'calendario', t: 'Quando seminare', s: '100-180 kg/ha (tipo Tabuli)', righe: [['Marzo', [[3, 3, 'fY']], 'fine inverno, nel Mediterraneo'], ['Centro-Sud', [[10, 11, 'fL']], 'autunno: varietà resistenti al freddo']], nota: 'file a 35-40 cm' },
      { p: 'catena', t: 'La raccolta', s: 'luglio-agosto', tappe: [['verde', 'Estirpo', 'a mano'], ['secco', 'Essiccare', 'in mazzetti'], ['granella', 'Sgranare', 'oltre 3 t/ha']], nota: ['con semina autunnale circa 4 t/ha', 'la paglia è poco gradita agli animali'] },
      { p: 'schede', t: 'Le malattie', voci: [['fungo', 'Rabbia', 'Ascochyta rabiei,', 'la più grave'], ['fungo', 'Altre', 'ruggine e', 'avvizzimenti']] },
      { p: 'elenco', t: 'Insetti e parassiti', voci: [['bruco', 'Helicoverpa nei baccelli'], ['insetto', 'Minatrice delle foglie (Liriomyza)'], ['chicco', 'Tonchio in magazzino'], ['orobanche', 'Orobanche']] }
    ] },
    leg_lenticchia: { e: 'La lenticchia: clima asciutto, semina, raccolta e paglie', q: [
      { p: 'ritratto', t: 'Lenticchia', pianta: 'lenticchia', sc: 1.4, voci: [['clima asciutto', '250-350 mm di pioggia'], ['terreni', 'di fertilità media o bassa'], ['non va', 'umidi, salini, calcarei']] },
      { p: 'calendario', t: 'Quando seminare', s: '300-400 semi al metro quadro', righe: [['Pianura', [[11, 11, 'fL']], 'novembre'], ['Altura', [[3, 4, 'fY']], 'marzo-aprile']], nota: 'file a 15-25 cm' },
      { p: 'catena', t: 'La raccolta', tappe: [['verde', 'Taglio', 'o estirpo'], ['secco', 'Essiccare', 'in campo'], ['granella', 'Sgranare', '1,5-2 t/ha']], nota: ['seme piccolo 60-80 kg/ha, grosso 120-160', 'fosforo: 30 kg/ha'] },
      { p: 'schede', t: 'Due prodotti', voci: [['granella', 'Granella', 'alimento per', 'le persone'], ['fieno', 'Paglie', 'foraggio molto', 'apprezzato']] },
      { p: 'elenco', t: 'I nemici', voci: [['fungo', 'Marciumi delle radici e ruggine'], ['insetto', 'Sitona e afidi'], ['bruco', 'Etiella nei legumi'], ['chicco', 'Tonchi', 'Bruchus e Callosobruchus'], ['orobanche', 'Orobanche', 'meno grave che sulla fava']] }
    ] },
    leg_fagiolo: { e: 'Il fagiolo: terreno, semina, raccolta, malattie e insetti', q: [
      { p: 'ritratto', t: 'Fagiolo', pianta: 'fagiolo', voci: [['sciolto e fresco', 'non troppo calcareo'], ['muore', 'a 1-2 °C'], ['teme', 'secco, crosta e sale'], ['acqua', 'di solito irrigazione']] },
      { p: 'calendario', t: 'Quando seminare', s: 'germina da 13-14 °C, 100-200 kg/ha', righe: [['Semina', [[4, 8, 'fL']], 'da aprile a inizio agosto'], ['Granella', [[4, 6, 'fO']], 'ultima a metà giugno, varietà precoci']] },
      { p: 'schede', t: 'Due raccolte', voci: [['granella', 'Granella secca', 'baccelli secchi', '2-2,5 t/ha'], ['verde', 'Fagiolini', 'a mano, poco', 'alla volta']] },
      { p: 'elenco', t: 'Le malattie', voci: [['fungo', 'Antracnosi', 'molto grave'], ['virus', 'Mosaico comune'], ['fungo', 'Ruggine e muffa grigia'], ['avviso', 'Batteriosi ad alone']] },
      { p: 'elenco', t: 'Gli insetti', voci: [['afide', 'Afidi'], ['insetto', 'Ragnetto rosso'], ['chicco', 'Tonchio', 'anche in magazzino']] }
    ] },
    leg_lupino: { e: 'Il lupino: terreni, semina, raccolta, alcaloidi', q: [
      { p: 'ritratto', t: 'Lupino', pianta: 'lupino', voci: [['bianco', 'l\'adatto in Italia'], ['terreni subacidi', 'sciolti e drenati'], ['gelo', 'lo regge solo il bianco']] },
      { p: 'tabella', t: 'Che pH vuole', col: ['Specie', 'pH'], w0: 180, righe: [['lupino bianco', 'fino a 7,2'], ['lupino giallo', '4,8-6']] },
      { p: 'calendario', t: 'La semina', s: '100-150 kg/ha', righe: [['Semina', [[10, 11, 'fL']], 'file a 25-35 cm, 20-30 piante al metro']], nota: 'fosforo: 60-80 kg/ha' },
      { p: 'catena', t: 'La raccolta', tappe: [['calendario', 'Giugno-luglio', 'matura'], ['avviso', 'Baccelli', 'si aprono'], ['granella', 'Granella', '2,5-3,5 t/ha']] },
      { p: 'animale', t: 'Proteine e alcaloidi', righe: [['proteine', 'oltre il 35%'], ['alcaloidi', 'amari o velenosi'], ['lavaggio lungo', 'per toglierli'], ['varietà dolci', 'pochi alcaloidi']] },
      { p: 'elenco', t: 'I nemici', voci: [['fungo', 'Marciumi delle radici', 'Fusarium, Rhizoctonia, Pythium'], ['virus', 'Malattie da virus']] }
    ] },
    leg_soia: { e: 'La soia: semina, acqua, raccolta e nemici', q: [
      { p: 'ritratto', t: 'Soia', pianta: 'soia', voci: [['proteine 40%', 'circa, nel seme'], ['olio 18-20%', 'annuale estiva'], ['pH 6,5', 'né troppo umido né sciolto']] },
      { p: 'calendario', t: 'Quando seminare', s: 'file a 40-45 cm', righe: [['Primo', [[4, 5, 'fL']], 'primavera: 30-35 piante al metro'], ['Secondo', [[5, 6, 'fO']], 'entro metà giugno: circa 40']] },
      { p: 'schede', t: 'L\'acqua', voci: [['acqua', 'Consumo', 'circa metà', 'del mais'], ['si', 'Irrigare', 'salvo estati', 'molto piovose'], ['sale', 'Salinità', 'la tollera', 'moderatamente']] },
      { p: 'numeri', t: 'La raccolta', s: 'foglie quasi cadute, steli bruni', voci: [['35-45', 'q/ha', 'resa'], ['12-14', '%', 'umidità', 'alla raccolta']], nota: 'settembre; ottobre avanzato se seconda coltura' },
      { p: 'elenco', t: 'I nemici', voci: [['insetto', 'Cimice verde e ragnetto rosso'], ['fungo', 'Peronospora, Septoria, Phytophthora'], ['virus', 'Mosaico e batteri'], ['avviso', 'Grandine e allettamento']] }
    ] },
    leg_minori: { e: 'Cicerchia, arachide, fieno greco e carrubo', q: [
      { p: 'piante', t: 'Quattro leguminose', lista: [['cicerchia', 'Cicerchia'], ['arachide', 'Arachide'], ['fienogreco', 'Fieno greco'], ['carrubo', 'Carrubo']] },
      { p: 'ritratto', t: 'Cicerchia', pianta: 'cicerchia', voci: [['terreni magri', 'senza ristagni'], ['100-120 kg/ha', 'in autunno, file 40-50 cm'], ['2-2,5 t/ha', 'raccolta giugno-luglio'], ['troppa: nervi', 'convulsioni, paralisi']] },
      { p: 'ritratto', t: 'Arachide', pianta: 'arachide', voci: [['aprile-maggio', 'semina'], ['terreni sabbiosi', 'pH 5-6'], ['olio fino al 50%', 'il panello agli animali'], ['conservare bene', 'rischio aflatossine']] },
      { p: 'ritratto', t: 'Fieno greco', pianta: 'fienogreco', voci: [['non gonfia', 'e vuole poca acqua'], ['in Sicilia', '90 animali intossicati'], ['ocratossina A', 'una tossina di muffe']] },
      { p: 'ritratto', t: 'Carrubo', pianta: 'carrubo', sc: 1.15, voci: [['saccarosio', '32-38% nel baccello maturo'], ['proteine', '3-4%'], ['fibra', '27-50%'], ['tannini', '16-20%']] }
    ] },
    leg_nemici: { e: 'Orobanche, cuscuta, tonchi e afidi delle leguminose', q: [
      { p: 'catena', t: 'Orobanche', s: 'parassita delle radici', tappe: [['orobanche', 'Si attacca', 'alle radici'], ['calendario', 'Si vede tardi', 'a danno fatto'], ['semina', 'Semi vivi', 'per tanto tempo']] },
      { p: 'schede', t: 'Orobanche: cosa aiuta', voci: [['calendario', 'Rotazione', 'una ogni 5, meglio', 'ogni 9 colture'], ['semina', 'Più tardi', 'fava: circa', '3 settimane'], ['si', 'Varietà', 'resistenti', 'se ci sono']] },
      { p: 'elenco', t: 'Cuscuta', voci: [['cuscuta', 'Fusti sottili senza foglie', 'avvolgono e succhiano'], ['chicco', 'Fino a 16000 semi per pianta', 'vitali 15 anni e più'], ['semina', 'Arriva con il seme', 'soprattutto di erba medica'], ['avviso', 'Tagliare prima che faccia seme', 'vicino alla pianta']] },
      { p: 'schede', t: 'Tonchi e afidi', voci: [['chicco', 'Tonchi', 'nei semi, anche', 'in magazzino'], ['afide', 'Afidi', 'succhiano e', 'portano virus']] },
      { p: 'elenco', t: 'Le difese che contano', voci: [['semina', 'Seme pulito'], ['calendario', 'Rotazioni lunghe'], ['si', 'Controlli in campo e in magazzino'], ['avviso', 'Diserbanti solo secondo etichetta']] }
    ] },
    for_prati: { e: 'Prato permanente, prato in rotazione, erbaio, pascolo e miscugli', q: [
      { p: 'schede', t: 'Tre parole', voci: [['pascolo', 'Permanente', '5 anni o più', 'senza rotazione'], ['calendario', 'Avvicendato', 'qualche anno,', 'nella rotazione'], ['verde', 'Erbaio', 'breve, di solito', 'una stagione']] },
      { p: 'tabella', t: 'Prati nella rotazione', col: ['Coltura', 'Durata'], w0: 190, righe: [['lupinella', '2-3 anni'], ['ginestrino', '2-4 anni'], ['erba medica', '3-4 anni'], ['loietto inglese', '3-4 anni']] },
      { p: 'piante', t: 'Erbai', s: 'colture brevi che si raccolgono tutte', lista: [['loiessa', 'Loiessa'], ['incarnato', 'Incarnato', '25-30 t/ha'], ['panico', 'Panìco']] },
      { p: 'schede', t: 'Chi raccoglie l\'erba?', voci: [['verde', 'Sfalcio', 'si taglia e', 'va in stalla'], ['pascolo', 'Pascolo', 'la mangiano', 'gli animali'], ['avviso', 'Medica', 'al pascolo', 'con prudenza']] },
      { p: 'piante', t: 'I miscugli', s: 'graminacee e leguminose insieme', lista: [['mazzolina', 'Mazzolina'], ['violetto', 'Violetto'], ['medica', 'Medica'], ['loiessa', 'Loiessa', 'da limitare']] }
    ] },
    for_loiessa: { e: 'Loiessa e loietto inglese', q: [
      { p: 'piante', t: 'Due loietti', lista: [['loiessa', 'Loiessa', 'loietto italico'], ['loietto', 'Loietto', 'inglese']] },
      { p: 'ritratto', t: 'Loiessa', pianta: 'loiessa', voci: [['annua o biennale', 'erbai e prati brevi'], ['svelta', 'ricaccia più volte'], ['alta 40-100 cm', 'teme il freddo'], ['nei miscugli', 'prevale: limitarla']] },
      { p: 'ritratto', t: 'Loietto inglese', pianta: 'loietto', voci: [['3-4 anni', 'di più se ben curato'], ['ottimo', 'per il pascolo'], ['insieme', 'al trifoglio bianco'], ['troppo pascolo', 'prevalgono gli steli']] },
      { p: 'schede', t: 'Terreno e clima', voci: [['acqua', 'Fresco', 'anche molta', 'acqua'], ['secco', 'Siccità', 'la soffre', 'molto'], ['si', 'Inverno mite', 'resta', 'verde']] }
    ] },
    for_graminacee: { e: 'Festuche, erba mazzolina, coda di topo e gramigna', q: [
      { p: 'piante', t: 'Graminacee che restano', lista: [['festuca', 'Festuca'], ['mazzolina', 'Mazzolina'], ['codaditopo', 'Coda di topo'], ['gramigna', 'Gramigna']] },
      { p: 'ritratto', t: 'Festuca arundinacea', pianta: 'festuca', voci: [['6-10 anni', 'di buone rese'], ['ogni terreno', 'freddo e secco'], ['alta 80-170 cm', 'anche su suoli umidi'], ['lenta', '1° anno quasi nulla']] },
      { p: 'schede', t: 'Tagliare in tempo', voci: [['avviso', 'Arundinacea', 'dopo la spiga è', 'spesso rifiutata'], ['si', 'Dei prati', '5-8 anni,', 'più gradita'], ['freddo', 'Montagna', 'ama il fresco,', 'anche in quota']] },
      { p: 'ritratto', t: 'Erba mazzolina', pianta: 'mazzolina', voci: [['5-8 anni', 'freddo sì, secco discreto'], ['tagliare presto', 'dopo la spiga peggiora'], ['ruggini', 'temibili'], ['miscugli', 'con le leguminose']] },
      { p: 'ritratto', t: 'Coda di topo', pianta: 'codaditopo', voci: [['5-8 anni', 'climi freddi e montani'], ['molto gradita', 'ma poche proteine'], ['niente aridità', 'lunga']] },
      { p: 'ritratto', t: 'Gramigna', pianta: 'gramigna', voci: [['35-37 °C', 'il suo caldo ideale'], ['pascolo continuo', 'regge secco e fuoco'], ['500 mm', 'di pioggia o più'], ['selvatica', 'infestante temibile']] }
    ] },
    for_cereali: { e: 'Avena, orzo, triticale e segale', q: [
      { p: 'piante', t: 'Cereali per gli animali', lista: [['avena', 'Avena'], ['orzo', 'Orzo'], ['triticale', 'Triticale'], ['segale', 'Segale']] },
      { p: 'ritratto', t: 'Avena', pianta: 'avena', voci: [['erbaio', 'molto importante'], ['ottobre', 'o marzo-aprile'], ['120-150 kg/ha', 'in autunno se caldo'], ['gelo', '-10 °C e -14 °C']] },
      { p: 'schede', t: 'Orzo', voci: [['semina', 'Autunno', 'la regola al', 'Centro-Sud'], ['terra', 'Magri', 'sciolti ma', 'ben drenati'], ['sale', 'Salinità', 'la sopporta più', 'del frumento']] },
      { p: 'ritratto', t: 'Triticale', pianta: 'triticale', voci: [['maturazione cerosa', 'anche al posto del mais'], ['pascolo', 'ricaccia bene'], ['100-200 kg/ha', 'file a 20-30 cm'], ['5 cm', 'di profondità']] },
      { p: 'ritratto', t: 'Segale', pianta: 'segale', voci: [['freddo', 'la regge molto'], ['terreni', 'acidi, sabbiosi, magri'], ['segale cornuta', 'sclerozi tossici'], ['limite', '1 per mille']] }
    ] },
    for_mais: { e: 'Il mais per trinciato e insilato', q: [
      { p: 'ritratto', t: 'Il mais vuole caldo', pianta: 'mais', voci: [['12 °C', 'terreno per seminare'], ['sotto 10 °C', 'non germina'], ['22-24 °C', 'l\'ideale per crescere'], ['oltre 32-33 °C', 'in fiore: danni']] },
      { p: 'calendario', t: 'Quando seminare', s: '15-24 kg/ha, indicativo', dy: 34, righe: [['Prima', [[4, 4, 'fL']], 'aprile'], ['Dopo erbaio', [[5, 5, 'fY']], 'fine maggio'], ['Dopo orzo', [[6, 6, 'fO']], 'inizio giugno'], ['Dopo grano', [[7, 7, 'fK']], 'primi di luglio']] },
      { p: 'numeri', t: 'Quando trinciare', s: 'maturazione cerosa', voci: [['32-35', '%', 'umidità della', 'spiga'], ['40-45', '%', 'acqua nella', 'granella']], nota: 'granturchino alla fioritura: 30-50 piante al metro' },
      { p: 'schede', t: 'La granella in magazzino', voci: [['secco', 'Secca', 'non oltre il', '13% di acqua'], ['muffa', 'Muffe', 'Aspergillus,', 'aflatossine']] },
      { p: 'catena', t: 'Estati calde e secche', tappe: [['secco', 'Mais stressato', 'caldo e secco'], ['muffa', 'Più B1', 'nel mais'], ['latte', 'M1', 'nel latte']], nota: 'controllare le partite prima di usarle' }
    ] },
    for_sorgo: { e: 'Sorgo, miglio e panìco: erbai estivi', q: [
      { p: 'ritratto', t: 'Sorgo', pianta: 'sorgo', voci: [['chiede meno acqua', 'del mais'], ['120-150 mm', 'di pioggia, giugno-agosto'], ['al Sud', '150-200 mm di soccorso'], ['pH 5,5-8,5', 'va bene']] },
      { p: 'calendario', t: 'Quando seminare', s: 'terreno a 14 °C, 10-15 kg/ha', righe: [['Sud', [[4, 4, 'fL']], 'da fine aprile'], ['Centro', [[5, 5, 'fY']], 'metà maggio']], nota: 'file a 40-50 cm' },
      { p: 'animale', t: 'Durrina: attenzione', righe: [['piante giovani', 'liberano cianuro'], ['2022, Nord-Ovest', '66 vacche in 5 aziende'], ['segni', 'affanno, a terra, convulsioni'], ['matura', 'ne ha meno']] },
      { p: 'piante', t: 'Miglio e panìco', s: 'ciclo di circa 3-4 mesi', lista: [['miglio', 'Miglio', '5-6 kg/ha'], ['panico', 'Panìco', '6-8 kg/ha']] },
      { p: 'schede', t: 'Caldo sì, ristagni no', voci: [['caldo', 'Estivi', 'reggono secco', 'e caldo'], ['ristagno', 'No', 'freddo e', 'ristagni'], ['insilato', 'Panìco', '100-250 quintali', 'per ettaro']] }
    ] },
    for_altri: { e: 'Colza, cavolo, bietola e cicoria', q: [
      { p: 'piante', t: 'Altre piante per gli animali', lista: [['colza', 'Colza'], ['cavolo', 'Cavolo'], ['bietola', 'Bietola'], ['cicoria', 'Cicoria']] },
      { p: 'calendario', t: 'Colza da erbaio', s: '70-80 piante al metro quadro, file a 25-35 cm', righe: [['Nord', [[9, 9, 'fL']], 'settembre'], ['Sud', [[9, 11, 'fO']], 'fino a novembre']], nota: 'terreni freschi e profondi, pH circa 6,5' },
      { p: 'animale', t: 'Il panello di colza', righe: [['solo in miscela', 'con altri mangimi'], ['glucosinolati', 'sono tossici'], ['doppio zero', 'ne ha pochi']] },
      { p: 'schede', t: 'Cavolo e bietola', voci: [['verde', 'Cavolo', 'da foraggio nei', 'Paesi del Nord'], ['verde', 'Bietola', 'foglie, colletti', 'e polpe']] },
      { p: 'ritratto', t: 'Cicoria', pianta: 'cicoria', voci: [['al pascolo', 'rende come le leguminose'], ['600 mm', 'di pioggia almeno'], ['2ª estate', 'va a seme, peggiora'], ['nitrati', 'può accumularli']] }
    ] },
    for_conserva: { e: 'Fieno e insilato: come non perdere valore', q: [
      { p: 'catena', t: 'Il fieno', tappe: [['verde', 'Sfalcio', 'erba fresca'], ['secco', 'Asciuga', 'e respira ancora'], ['fieno', 'Imballo', 'asciutto']] },
      { p: 'schede', t: 'La pioggia costa', voci: [['pioggia', 'Più tempo', '3-4 giorni', '(erba medica)'], ['avviso', 'Perdite', 'foglie che si', 'staccano']] },
      { p: 'numeri', t: 'Quando imballare', s: 'prova su un fieno di graminacea', voci: [['15', '%', 'di umidità:', 'meno perdite'], ['20', '%', 'più umido:', 'più perdite']] },
      { p: 'catena', t: 'L\'insilato', tappe: [['verde', 'Trinciato', 'verde'], ['insilato', 'Chiusura', 'senza aria'], ['si', 'pH sotto 5', 'muffe frenate']] },
      { p: 'schede', t: 'Fieno-silo e mais', voci: [['insilato', 'Fieno-silo', 'con il 40-60%', 'di umidità'], ['calendario', 'Mais', 'a maturazione', 'cerosa'], ['avviso', 'Aria', 'fa partire', 'i guasti']] }
    ] },
    for_rischi: { e: 'Meteorismo, durrina, nitrati e altri rischi', q: [
      { p: 'rumine', t: 'Il meteorismo', righe: [['schiuma stabile', 'il gas non esce'], ['fianco sinistro', 'gonfio: urgenza'], ['erba giovane', 'medica e trifogli']] },
      { p: 'elenco', t: 'Come ridurre il gonfiore', voci: [['calendario', 'Limitare gli alimenti che gonfiano'], ['si', 'Lupinella (10-12%) o ginestrino'], ['avviso', 'Antischiuma col veterinario', 'per esempio il poloxalene']] },
      { p: 'animale', t: 'Sorgo giovane', righe: [['cianuro', 'dalla durrina'], ['segni', 'affanno, a terra, convulsioni'], ['sangue', 'rosso vivo'], ['più maturo', 'è meno rischioso']] },
      { p: 'animale', t: 'Nitrati: dove', chi: 'pecora', righe: [['fieni', 'avena, mais, loiessa, sorgo'], ['più rischio', 'concimi, siccità, freddo'], ['15 cm bassi', 'del fusto: più ricchi'], ['oltre 1%', 'della secca: pericolo']] },
      { p: 'numeri', t: 'Nitrati: segni e limiti', voci: [['30 min', '- 2 ore', 'inizio dei', 'segni'], ['6-24', 'ore', 'la morte,', 'nei casi gravi'], ['0,3', '%', 'obiettivo: sotto', 'questo valore']], nota: 'analizzare il foraggio sospetto e introdurlo piano' },
      { p: 'elenco', t: 'Altri pericoli', voci: [['granella', 'Lupini amari: alcaloidi'], ['avviso', 'Cicerchia in grandi quantità'], ['pascolo', 'Sotterraneo ricco di formononetina'], ['verde', 'Incarnato tagliato tardi']] }
    ] },
    for_muffe: { e: 'Dalle muffe sul mais all\'aflatossina nel latte', q: [
      { p: 'schede', t: 'Muffe e tossine', voci: [['muffa', 'Muffe', 'producono', 'micotossine'], ['caldo', 'Mais', 'caldo e secco:', 'più aflatossina B1']] },
      { p: 'catena', t: 'Dalla mangiatoia al latte', tappe: [['chicco', 'Mais', 'con B1'], ['mucca', 'Vacca', 'la mangia'], ['latte', 'Latte', 'con M1']], nota: 'passa 1-2% (sotto 30 litri al giorno), fino al 6%' },
      { p: 'tabella', t: 'I limiti di legge', col: ['Dove', 'Massimo'], w0: 200, righe: [['latte: aflatossina M1', '50 ng/L'], ['mangimi: materie prime, B1', '0,02 mg/kg'], ['per animali da latte, B1', '0,005 mg/kg']] },
      { p: 'numeri', t: 'Nel Nord Italia', s: '95882 campioni di latte, 2013-2021', voci: [['0,7', '%', 'sopra il', 'limite'], ['0,4', '%', 'tra 40 e 50', 'ng/L']] },
      { p: 'elenco', t: 'Prevenire', voci: [['secco', 'Granella secca: non oltre il 13%'], ['insilato', 'Insilati chiusi bene'], ['si', 'Analisi delle materie prime'], ['no', 'Niente alimenti ammuffiti']] }
    ] },
    for_velenose: { e: 'Le erbe velenose disegnate una per una: ferula, colchico, cicuta, senecio, oleandro e felce aquilina', q: [
      { p: 'ritratto', t: 'Ferula', pianta: 'ferula', voci: [['ferulenolo', 'il sangue non coagula'], ['emorragie', 'anche mortali'], ['a rischio', 'pecore, capre, bovini, cavalli'], ['non tutte', 'solo alcuni tipi']] },
      { p: 'ritratto', t: 'Colchico', pianta: 'colchico', voci: [['fiori in autunno', 'foglie in primavera'], ['nel fieno', 'resta velenoso'], ['circa 48 ore', 'dopo: bava, coliche, diarrea']] },
      { p: 'ritratto', t: 'Cicuta', pianta: 'cicuta', voci: [['sul fusto', 'piccole macchie violacee'], ['agitazione', 'tremori, barcollamento'], ['poi', 'abbattimento, a terra'], ['nei bovini', 'malformazioni ai vitelli']] },
      { p: 'ritratto', t: 'Senecio', pianta: 'senecio', voci: [['fegato', 'segni dopo settimane o mesi'], ['nel fieno', 'resta'], ['insilato', 'lo riduce di circa il 90%']] },
      { p: 'ritratto', t: 'Oleandro', pianta: 'oleandro', voci: [['tutta la pianta', 'fresca o secca'], ['5-10 foglie', 'per una vacca adulta'], ['2-8 ore', 'e può morire']] },
      { p: 'ritratto', t: 'Felce aquilina', pianta: 'felce', voci: [['circa 3 mesi', 'di pasti ripetuti'], ['bovini', 'sangue nelle urine'], ['cavalli', 'manca la tiamina (B1)']] }
    ] }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = D; else root.LezioniDisegniForaggi = D;
})(typeof window !== 'undefined' ? window : this);
