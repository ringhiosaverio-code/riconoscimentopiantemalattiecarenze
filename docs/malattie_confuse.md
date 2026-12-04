# Malattie che il modello confonde di più

Analisi del 04/12/2026 sul modello pubblicato W, vista centrale (come l'app), sulle foto di prova di
PlantDoc e PlantWild: 1151 foto, 184 errori sulla malattia.

## Coppie confuse più spesso

| Vera | Detta dal modello | Errori |
|---|---|---|
| Alternariosi pomodoro | Peronospora pomodoro | 12 |
| Maculatura batterica | Septoriosi pomodoro | 10 |
| Peronospora pomodoro | Alternariosi pomodoro | 8 |
| Elmintosporiosi mais | Cercosporiosi mais | 6 |
| Cercosporiosi mais | Elmintosporiosi mais | 6 |
| Septoriosi pomodoro | Maculatura batterica | 6 |
| Septoriosi pomodoro | Alternariosi pomodoro | 6 |
| Accartocciamento giallo (TYLCV) | Mosaico pomodoro | 6 |
| TYLCV | Sana | 5 |
| Mosaico pomodoro | Sana | 5 |
| Mosaico pomodoro | TYLCV | 4 |
| Ticchiolatura melo | Ruggine melo | 4 |
| Marciume nero melo | Ticchiolatura melo | 4 |

- Il 70% degli errori ha una confidenza sotto 0,5: l'app li mostra già come risposta incerta.
- La malattia giusta è fra le prime tre nel 94,2% dei casi su PlantDoc e nel 97,0% su PlantWild.

## Da cosa dipendono gli errori

1. **Sintomi simili davvero.** Macchie piccole di Septoria e di maculatura batterica, le prime fasi di
   alternariosi e peronospora, e le lesioni di mais viste da vicino si distinguono solo per dettagli
   (picnidi, anelli, bordi delimitati dalle nervature).
2. **Virus con sintomi lievi.** Mosaico e TYLCV iniziali sembrano foglie sane o carenze; la conferma
   richiede un test di laboratorio.
3. **Etichette sbagliate in PlantDoc.** Alcune foto di prova sono etichettate male (dataset raccolto da
   motori di ricerca): una parte dell'errore misurato non è del modello.
4. **Foto piccole o con filigrana**, ritagliate da siti web.
5. **Poche foto di campo in addestramento.** Ad esempio, l'alternariosi era imparata soprattutto da patata
   e da foto di laboratorio (PlantVillage).

## Cosa è stato fatto (giro Y)

- Foto di campo nuove:
  - pomodoro dal Pakistan (Mendeley Data, doi:10.17632/3mbnb82mxd.2, CC BY 4.0), 141 foto scelte a vista;
  - mais CD&S dell'Università Purdue (osf.io/s6ru5): 523 di cercosporiosi e 497 di elmintosporiosi;
  - Bugwood (CC BY-NC) per le specie della tabella.
  - Tutte le foto nuove sono state controllate con dHash contro le foto esistenti, per non avere copie
    fra addestramento e prova.
- Nell'app, quando due malattie della tabella sono fra le prime tre risposte, compare "Come separarle"
  con i segni distintivi (configs/quiz_tips.yaml, schede di estensione universitarie).
- Nella guida "Come fotografare" ci sono consigli per questi casi:
  - avvicinarsi alle macchie piccole;
  - fotografare la pagina inferiore per muffe e cladosporiosi;
  - per i virus, foglie giovani e pianta intera;
  - per il mais, almeno una spanna di foglia.
- Più viste della stessa foto (centro, intera, ritaglio al 70%): su PlantDoc la malattia passa da 80,0% a
  83,6%. La verifica sulle altre raccolte è in corso prima di metterla nell'app.

## Cosa servirebbe ancora

- Foto di campo di mosaico del pomodoro e di marciume nero del melo su foglia: online ce ne sono poche.
- Foto dell'utente stesso, con la diagnosi confermata.
