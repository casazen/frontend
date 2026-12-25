---
id: prenotazioni
titolo: Prenotazioni e calendario
sezione: Affitti brevi
ordine: 20
riassunto: Come lavorare una prenotazione dall'arrivo della richiesta alla partenza dell'ospite: elenco, calendario, nuova prenotazione a mano, richieste da accettare, modifiche, annullamenti, chiusura del soggiorno e passaggi che CasaZen fa da solo.
chi: [gestore, amministratore]
dove: Affitti brevi › Prenotazioni · Affitti brevi › Calendario
parole_chiave: [prenotazione, prenotazioni, calendario, richiesta di prenotazione, paga in struttura, accettare, rifiutare, annullare, annullamento, cancellare prenotazione, rimborso, blocco date, bloccare date, iCal, Airbnb, Booking.com, no-show, arrivo, partenza, check-out, channel manager, soggiorno, nuova prenotazione, doppia prenotazione, esportare le prenotazioni, CSV]
copre: [/app/short-rent/bookings, /app/short-rent/bookings/create, /app/short-rent/bookings/calendar, /app/short-rent/bookings/flow, /app/short-rent/bookings/:id, /app/short-rent/bookings/:id/edit, /book/:orgSlug/requests/:bookingId/confirm]
stato: disponibile
fonte_codice: [frontend/src/features/bookings/bookings-page.tsx, frontend/src/features/bookings/bookings-list.tsx, frontend/src/features/bookings/use-bookings-export.tsx, frontend/src/features/bookings/booking-create-page.tsx, frontend/src/features/bookings/booking-detail-page.tsx, frontend/src/features/bookings/booking-edit-page.tsx, frontend/src/features/bookings/calendar-page.tsx, frontend/src/features/bookings/booking-flow-page.tsx, backend/Casazen.Web/Controllers/BookingController.cs, backend/Casazen.Web/Controllers/BookingLifecycleController.cs, backend/Casazen.Web/Controllers/BookingApprovalController.cs, backend/Casazen.Web/Controllers/BookingCancellationController.cs, backend/Casazen.Core/Services/OnSiteRequests.cs, backend/Casazen.Core/Services/IBookingFlowSettingsService.cs, backend/Casazen.Infrastructure/Services/OnSiteRequestNotifier.cs, backend/Casazen.Infrastructure/Services/StayLifecycleService.cs, backend/Casazen.Core/Regulatory/CheckInReadinessRules.cs]
---

## In breve
**Prenotazioni** è l'elenco di tutti i soggiorni dei tuoi immobili: quelli del tuo sito, quelli dei portali (Airbnb, Booking.com e altri) e quelli che inserisci tu. **Calendario** mostra gli stessi soggiorni, più i blocchi, giorno per giorno. Aprendo una prenotazione vedi sempre «Cosa succede ora», cioè chi deve fare il prossimo passo: tu o l'ospite. Molti passaggi (invio del link per il check-in online, registrazione di arrivo e partenza) li fa CasaZen da solo, e li puoi cambiare nella scheda **Flusso**. Due cose da sapere subito: le richieste del tuo sito con «Paga in struttura» **scadono dopo 24 ore** se non rispondi, e la partenza si può registrare in due modi (da sola o con il check-out guidato: vedi «Due modi di chiudere un soggiorno»).

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Elenco prenotazioni | Tutte le prenotazioni con ricerca, schede di stato, filtri e viste salvate; esporta in CSV | Prenotazioni | gestore, amministratore | Disponibile | Trovare una prenotazione |
| Nuova prenotazione | Registra un soggiorno preso per telefono o di persona, in 5 passi | Prenotazioni › «Nuova prenotazione» | gestore, amministratore | Disponibile | Creare una prenotazione manuale |
| Richieste «Da confermare» | Accetti o rifiuti le richieste con pagamento in struttura (hai 24 ore) | Prenotazioni › scheda «Da confermare» | gestore, amministratore | Disponibile | Rispondere a una richiesta di prenotazione |
| Scheda prenotazione | Soggiorno con storico, messaggi, check-in online, pagamento | Prenotazioni › nome dell'ospite | gestore, amministratore | Disponibile | Leggere la scheda di una prenotazione |
| Registra arrivo | Segna che l'ospite è arrivato (stato «Check-in effettuato») | Riga o menu della scheda con arrivo manuale | gestore, amministratore | Disponibile | Registrare l'arrivo di un ospite |
| Chiusura del soggiorno | La partenza si registra da sola oppure con il check-out guidato (imposta, pulizie, casa pronta) | Scheda prenotazione · Adempimenti | gestore, amministratore | Disponibile | Chiudere il soggiorno alla partenza |
| Modifica prenotazione | Cambia date, ospiti e note, con ricalcolo di prezzo e pagamenti | Scheda › menu | gestore, amministratore | Disponibile | Modificare una prenotazione |
| Annulla prenotazione | Annulla e, dove serve, rimborsa | Riga o scheda › «Annulla prenotazione» | gestore, amministratore | Disponibile | Annullare una prenotazione |
| Soggiorno da verificare | Ti avvisa quando il calendario del portale non corrisponde più al soggiorno | Scheda prenotazione, elenco | gestore, amministratore | Disponibile | Controllare un soggiorno da verificare |
| Calendario | Vista Timeline, Mese, Settimana o Giorno, con legenda | Calendario | gestore, amministratore | Disponibile | Aprire e leggere il calendario |
| Blocca date | Chiude le notti per proprietario, manutenzione o altro motivo | Calendario › «Blocca date» | gestore, amministratore | Disponibile | Bloccare delle date |
| Crea soggiorno OTA | Trasforma un blocco di un calendario iCal in un soggiorno con i dati dell'ospite | Calendario › blocco | gestore, amministratore | Disponibile | Creare un soggiorno da un blocco di un altro canale |
| Flusso | Scegli quali passaggi fa CasaZen e quali fai tu | Prenotazioni › scheda «Flusso» | amministratore (gli altri la leggono) | Disponibile | Scegliere cosa fa CasaZen da solo |
| Portale ospiti della prenotazione | Gestisci l'area dell'ospite per quel soggiorno | Scheda › menu «Portale ospiti» (con lo spazio di lavoro: Ospiti per il link, Dettagli per gli extra) | gestore, amministratore | Su attivazione | Vedi [[portale-ospite]] |
| Messaggi programmati | Mostra i messaggi che le routine manderanno all'ospite | Scheda › «Soggiorno» | gestore, amministratore | Su attivazione | Vedi [[routine-ai-crm]] |
| Spazio di lavoro della prenotazione | Testata su due righe, percorso del soggiorno e tab Dettagli, Ospiti, Addebiti e pagamenti, Messaggi, Note e documenti, Storico | Scheda prenotazione | gestore, amministratore | Su attivazione | Lavorare una prenotazione dallo spazio di lavoro |
| Da fare e avvisi con pannello | Le attività di oggi e dei prossimi giorni; ognuna si apre in un pannello laterale | Da fare · Cruscotto › «Da fare oggi» | gestore, amministratore | Su attivazione | Sbrigare le attività dal pannello laterale |
| Planner | Il calendario di tutti gli immobili con gruppi, codici brevi, ricerca, filtri rapidi e schermo intero | Calendario | gestore, amministratore | Su attivazione | Usare il Planner |

## Come funziona

> **Nota:** le frasi «serve poter modificare…» riguardano i collaboratori con un ruolo limitato. Se hai creato tu l'account (titolare) o sei amministratore, hai già tutti i permessi.

### Gli stati di una prenotazione
Ogni prenotazione ha uno di questi cinque stati.

| Stato | Cosa significa | Cosa puoi fare |
|---|---|---|
| In attesa | Il soggiorno non è ancora valido: è una richiesta con «Paga in struttura» che aspetta te o l'email dell'ospite, oppure un pagamento online non ancora completato. Le date sono tenute da parte. | Accettare o rifiutare la richiesta; altrimenti aspettare. Se nessuno risponde, la richiesta scade e le date tornano libere. |
| Confermata | Il soggiorno è valido e le notti sono occupate sul calendario, sul sito e sui canali collegati. | Mandare il link per il check-in online, verificare l'orario di arrivo, modificare (dove consentito), annullare. |
| Check-in effettuato | L'arrivo è registrato: l'ospite è nell'immobile. | Verificare la partenza, annullare se serve. |
| Check-out effettuato | Il soggiorno è concluso. | Leggere i messaggi (per 7 giorni), chiedere una recensione, vedere incassi e documenti. |
| Annullata | Le date sono di nuovo libere. | Leggere il motivo nello «Storico del soggiorno» (con lo spazio di lavoro attivo: tab «Storico»). Non si riapre: se serve, ne crei una nuova. |

> **Attenzione:** «Check-in online» (i dati e i documenti che l'ospite compila) e «Check-in effettuato» (l'arrivo registrato) sono due cose diverse. Il primo si prepara prima dell'arrivo, il secondo è il momento in cui l'ospite entra. Lo spiega [[ospiti-checkin]].

### Da dove arriva una prenotazione e cosa cambia
L'elenco mostra il **canale** (Sito diretto, Inserita a mano, Airbnb, Booking.com, Expedia, Vrbo, Tripadvisor, Agoda, Altri canali): per i portali vedi il loro logo, per gli altri il nome con un'icona. Sotto compare l'**origine** (Portale, Sito dell'agenzia, Sito CasaZen, Manuale) solo quando aggiunge qualcosa al canale: per esempio il portale dietro il tuo channel manager, o il sito dell'agenzia finché non ne hai caricato il logo.

Per un «Sito diretto» al posto della scritta vedi il **logo del sito da cui ha prenotato l'ospite**: il logo della tua agenzia se è arrivato dal sito dell'agenzia, il logo di CasaZen se è arrivato dal sito CasaZen. Il logo basta: nell'elenco, nel riquadro laterale e nel dettaglio della prenotazione sotto non compare anche «Sito dell'agenzia» o «Sito CasaZen»; quelle parole restano nel filtro «Origine» dell'elenco. Il logo dell'agenzia è quello caricato in **Aspetto** ([[sito-prenotazione]]): finché non ne carichi uno resta la scritta «Sito diretto». Lo stesso logo compare nel dettaglio della prenotazione, nel calendario, nei prossimi soggiorni dell'immobile, nei soggiorni dell'ospite e nella scheda della prenotazione dentro i messaggi.

| Come arriva | Quando è valida | Chi incassa | Modifica | Annullamento |
|---|---|---|---|---|
| Sito, pagamento online con carta | Appena l'ospite paga (ha 30 minuti per completare, poi scade) | CasaZen, sul tuo conto di pagamento | Sì, prima dell'arrivo; i pagamenti si adeguano | Da te, con rimborso |
| Sito, «Paga in struttura» | Quando la accetti | Tu, in struttura | Non finché è una richiesta | Da te, o il rifiuto |
| Inserita a mano | Subito | Tu (link di pagamento, bonifico o in struttura) | Sì, prima dell'arrivo | Da te |
| Portale (Airbnb, Booking.com…) tramite il tuo channel manager | Quando arriva, già confermata | Il portale | Sul portale: lo chiede l'ospite | Dal portale, oppure con «Chiedi l'annullamento» dove il portale lo permette |
| Blocco di un calendario iCal | Non è una prenotazione: sono solo date occupate, senza il nome dell'ospite | Il portale | — | — |

Per una prenotazione di un portale CasaZen non calcola i prezzi: mostra gli importi che comunica il canale, in «Importi del canale» nella scheda «Pagamento». Non registrare l'incasso anche in CasaZen: lo conteresti due volte nei ricavi.

**Le richieste «Da confermare» non sono quelle dei portali.** Il passaggio «Da confermare» esiste solo per le richieste del tuo sito con «Paga in struttura». Le prenotazioni di Airbnb, Booking.com e degli altri portali non passano da lì: arrivano dal tuo channel manager già confermate (se un portale ti chiede di approvare una richiesta, lo fai sul portale). Se i portali sono collegati solo con un calendario iCal, in CasaZen arrivano come date occupate senza il nome dell'ospite: per mandargli il check-in online e comunicarlo alla Questura trasformale in soggiorno ([[prenotazioni#creare-un-soggiorno-da-un-blocco-di-un-altro-canale]]).

### Cosa fa CasaZen da solo e cosa devi fare tu
Con le impostazioni iniziali CasaZen fa da solo questi passaggi, e ti avvisa quando li ha fatti:
- conferma le prenotazioni dei portali e quelle pagate sul tuo sito;
- manda all'ospite il link per il check-in online 3 giorni prima dell'arrivo;
- registra l’arrivo all’orario concordato, se la gestione degli orari è attiva, altrimenti a fine giornata,
- registra la partenza all’orario di check-out concordato o previsto per l’immobile,
- dichiara la casa pronta quando la pulizia è fatta;
- fa scadere le richieste senza risposta e i pagamenti non completati, e libera le date.

Restano **a te**: rispondere alle richieste «Da confermare»; la comunicazione ad Alloggiati Web (è un obbligo di legge: CasaZen prepara i dati, l'invio lo fai tu o lo fa il tuo channel manager, e **«Conferma e invia» del check-in guidato non la manda alla Questura**: vedi [[alloggiati-istat]] e [[ospiti-checkin]]); segnare il no-show **il giorno di arrivo** (dopo, se l'arrivo è già registrato, non si può più); registrare gli incassi fatti fuori da CasaZen; gestire modifiche e cancellazioni dei portali; completare i dati degli ospiti se mancano.

### Due modi di chiudere un soggiorno
La partenza dell'ospite si può registrare in due modi. Non sono la stessa cosa.

- **Partenza registrata da CasaZen.** Con le impostazioni iniziali, all'orario di check-out la prenotazione passa a «Check-out effettuato» da sola. CasaZen non ti chiede nulla: non registra come hai riscosso l'imposta di soggiorno (nella chiusura resta «riscossione non indicata»), lascia le richieste di pulizia alle eventuali routine attive e dichiara la casa pronta solo come hai scelto nel «Flusso» («Al check-out» o «Quando la pulizia è fatta»).
- **Check-out guidato.** Lo fai tu, dal giorno di arrivo, su una prenotazione «Confermata» o «Check-in effettuato». Ti accompagna in cinque passi, o in una pagina sola se è attivo il check-out su una pagina (Soggiorno, Alloggiati, Pulizie, Imposta, Proprietà; per un immobile in Svizzera il secondo passo è «Notifica ospiti», vedi [[cin-identificazione-ticino]]) e si chiude con «Chiudi soggiorno». È qui che confermi che l'ospite è partito, chiedi le pulizie a un fornitore, indichi come è stata riscossa l'imposta di soggiorno e dichiari la casa pronta. Se la partenza automatica è attiva, CasaZen chiude il soggiorno al primo controllo utile dopo l’orario di check-out anche con la procedura aperta. I dati già salvati restano disponibili.

Il check-out guidato **non è obbligatorio** e non è bloccato da Alloggiati o dalla casa non pronta. Se lo salti non perdi nulla del soggiorno, ma queste cose restano da fare a mano: dichiarare la casa pronta (finché non lo fai resta in **Adempimenti › Da chiudere**), dire come hai riscosso l'imposta di soggiorno e chiedere le pulizie. I passi del check-out guidato e la pagina dell'imposta sono in [[imposta-soggiorno-documenti#chiudere-un-soggiorno-con-il-check-out]].

### Il calendario: cosa vedi

Sul calendario le icone indicano pulizie, manutenzioni ed esperienze con una data. Un’attività da sola apre il dettaglio, più attività nello stesso giorno portano all’agenda sotto la griglia. Le frecce accanto alla data passano ai giorni con attività. Un intervento da solo non blocca la vendita di una notte.

Quando puoi modificare prenotazioni e immobili, scegli una notte dalla griglia e apri **Disponibilità**. Puoi controllare anche la prima notte ancora utile dal dettaglio di un blocco. Se più vincoli coincidono, rivedili tutti. Per iCal e il tuo channel manager intervieni alla fonte e poi ricontrolla. Lo stato degli invii recenti per il periodo riguarda le modifiche al calendario. Un invio fallito da solo non dimostra che la notte sia chiusa.

La vista attiva è sottolineata. Il periodo e i comandi di navigazione sono sopra le date. La legenda è sotto il calendario. Nelle celle strette il nome dell’ospite ha precedenza sul canale, consultabile aprendo il soggiorno.

Nell’elenco prenotazioni, leggi le date in blu da sinistra a destra, dall’arrivo alla partenza. Sulla scheda del soggiorno trovi il riepilogo del pagamento prima dei riferimenti della prenotazione.

Quando la Timeline mostra un solo immobile, il nome passa sopra le date e la griglia usa tutta la larghezza. Scorri orizzontalmente sui telefoni. Con più immobili, i nomi rimangono a sinistra.
Il calendario ha quattro viste: **Timeline** (tutti gli immobili, un giorno per colonna), **Mese**, **Settimana** e **Giorno** (un immobile alla volta). Su uno schermo largo si apre la Timeline: accanto al nome di ogni immobile c'è la sua foto di copertina, e le prenotazioni e le date bloccate dei portali mostrano il logo del portale quando la barra è abbastanza larga; aprendo la barra leggi sempre il nome del canale. Apri **Legenda** per vedere il significato dei colori e dei simboli.
- Prenotazione confermata;
- Richiesta in attesa di conferma;
- Ospite arrivato;
- Soggiorno concluso;
- Date bloccate da un altro canale (iCal);
- Soggiorno OTA da verificare;
- Date chiuse da te (proprietario, manutenzione);
- In attesa di pagamento dell'ospite;
- Intervento di un fornitore;
- Date occupate due volte (conflitto: va risolto scegliendo quale soggiorno tenere).

I prezzi e le restrizioni per notte (soggiorno minimo, arrivi e partenze chiusi) si leggono e si cambiano dallo stesso calendario: li spiega [[prezzi-tariffe]].

### La cronologia di una prenotazione
Nella scheda «Soggiorno» trovi lo «Storico del soggiorno» nel riepilogo; con lo spazio di lavoro attivo il riepilogo mostra le «Ultime attività» e «Apri lo Storico» porta all'elenco completo, dal più recente. Qui trovi gli eventi registrati (richiesta ricevuta, prenotazione confermata, pagamento ricevuto, link inviato, documenti ricevuti, arrivo, avvio del check-out guidato, partenza, rimborsi). Se la prenotazione è annullata trovi il motivo: l'ospite ha annullato, hai rifiutato la richiesta, la richiesta è scaduta, l'ospite non ha confermato l'email in tempo, il pagamento non è arrivato in tempo, le date non erano più libere quando l'ospite ha pagato.

Nello storico operativo puoi aprire le richieste ai fornitori e distinguere «Intervento richiesto» da «Intervento accettato». Il completamento della pulizia e «Immobile pronto per una nuova prenotazione» sono passaggi distinti. Se lo storico operativo non è disponibile, trovi ancora le richieste in «Interventi». Le «Routine AI attive» indicano le automazioni abilitate. Il comando «Aggiungi o modifica routine» richiede il modulo AI e i permessi di amministrazione.

### Concordare un arrivo anticipato o una partenza posticipata
Se la gestione degli orari è attiva, apri gli extra della prenotazione e inserisci «Orario concordato» prima di approvare il check-in anticipato o il check-out posticipato. Per un extra già pagato senza orario puoi inserire un orario futuro e premere «Salva». Dopo aver fornito il servizio scegli «Segna erogato», anche se manca un orario. Una volta pagato l’extra, l’ospite trova l’orario accanto alla data nel portale. L’ora di arrivo indicativa comunicata dall’ospite resta separata.

Perché un extra sposti l’orario della prenotazione, in **Extra della casa** imposta «Cambia l’orario del soggiorno» su «Early check-in» o «Late check-out»: il nome dell’extra da solo non basta. Con la gestione degli orari attiva puoi indicare anche un «Orario predefinito», per esempio le 13:00 per un late check-out. Quando l’ospite paga, la prenotazione prende quell’orario; se l’extra richiede la tua approvazione, lo trovi già compilato e puoi cambiarlo. L’orario predefinito vale solo se anticipa l’arrivo o posticipa la partenza standard della casa.

Se l’extra è pagato e l’orario è confermato, lo vedi in «Soggiorno» accanto alla data. L’orario concordato non è modificabile e resta valido anche se disattivi i nuovi accordi. Se CasaZen ti chiede di indicare l’orario, verifica la richiesta aggiornata e inseriscilo prima di approvarla.

Con la registrazione automatica e la gestione degli orari attive, CasaZen aggiorna lo stato al primo controllo utile. Senza un accordo valgono gli orari dell’immobile. Se anche questi mancano, CasaZen usa le 15:00 per l’arrivo e le 10:00 per la partenza. Con la gestione degli orari disattivata, in assenza di accordi già validi, l’arrivo viene registrato a fine giornata e la partenza all’orario dell’immobile o alle 10:00.

Se hai attivato l’invio programmato del codice di accesso, la disponibilità tiene conto dell’anticipo concordato e pagato. L’ospite deve comunque soddisfare i requisiti di accesso.

Se l’ospite non arriva, apri **Check-in online › Apri il check-in guidato** il giorno di arrivo. Anche dopo un arrivo automatico puoi correggere lo stato se CasaZen mostra «L’ospite non è arrivato». Leggi le condizioni in [[ospiti-checkin#segnare-che-l-ospite-non-e-arrivato]].

## Come fare

### Trovare una prenotazione
1. Apri **Affitti brevi › Prenotazioni**. La lista si apre sulla scheda «In arrivo». Ogni scheda mostra il conteggio per quello stato, aggiornato in base alla ricerca e ai filtri.
2. Scegli una scheda: «Tutte», «Da confermare», «In arrivo», «In corso», «Concluse» o «Cancellate». «Da confermare» mostra anche il numero delle richieste che aspettano te.
3. Scrivi nel campo «Cerca ospite, codice o immobile». La ricerca guarda in tutte le prenotazioni, non solo nella pagina che vedi.
4. Sopra l'elenco c'è una sola riga: ricerca, stati e, in fondo, «Filtri». Premi «Filtri» per restringere con «Immobile», «Canale», «Origine», «Arrivo tra le date», «Check-in online» (Tutti, Documenti ricevuti, Link da inviare, In attesa dell'ospite: che cosa vuol dire ciascuno lo spiega la tabella in [[ospiti-checkin#capire-a-che-punto-e-il-check-in-online]]).
5. Sempre in «Filtri» trovi le viste per ciò che cerchi spesso: «Arrivi dei prossimi 7 giorni», «Documenti da ricevere» o «Solo prenotazioni dirette».
6. Premi sulle date blu per aprire la scheda completa. Il nome dell’ospite apre il riepilogo rapido.

Ogni riga mostra ospite e immobile, il giorno di arrivo in evidenza con le date e le notti, il canale, lo stato e il totale con, sotto, a che punto è l'incasso. Con la scelta delle colonne puoi aggiungere Email, Pagamento (Non incassato, Incassato in parte, Incassato, Rimborsato) e Codice. Se lo spazio di lavoro della prenotazione è attivo, sotto l'ospite trovi il codice breve dell'immobile e il codice della prenotazione, sotto le date notti e ospiti, il Pagamento ha una colonna sua prima del Totale, e puoi aggiungere anche le colonne Check-in, Check-out e Ospiti. La lista e i filtri restano nell'indirizzo della pagina: «Indietro» e l'aggiornamento ti riportano dove eri.

### Esportare le prenotazioni in CSV
1. In **Prenotazioni** scegli lo stato, la ricerca e i filtri che ti servono.
2. Premi «Filtri» e scegli le colonne che vuoi nel file.
3. Sempre in «Filtri», premi l'esportazione. Il pulsante dice quante righe avrà il file.

**Risultato:** il file CSV è tra i download. Con «Agenti AI» attivo ([[routine-ai-crm#agenti-ai]]) contiene tutte le prenotazioni trovate; altrimenti «Esporta questa pagina» salva solo le righe che vedi. Per poche prenotazioni selezionale e premi «Esporta la selezione».
**Se qualcosa non va:** «Le prenotazioni sono troppe per un solo file» vuol dire che sono 10.000 o più. Scegli un periodo più corto o un solo immobile, poi riprova.

### Usare le etichette
Le etichette servono a raggruppare le prenotazioni a modo tuo, per esempio «Ospite abituale». Compaiono quando la funzione è attiva per la tua organizzazione.
1. Titolare e amministratori le creano in **Impostazioni › Prenotazioni e prezzi › Stati ed etichette**, con nome e colore.
2. Nella scheda della prenotazione apri «Etichette» e spunta quelle che servono.
3. Nell'elenco delle prenotazioni usa il filtro per etichetta.

Se elimini un'etichetta, sparisce dalle prenotazioni che la usavano; le prenotazioni restano.

### Creare una prenotazione manuale
**Ti serve:** il permesso di modificare «Prenotazioni e calendario»; l'immobile e le date; nome ed e-mail dell'ospite (l'e-mail serve per mandargli il check-in online); sapere come pagherà (link di pagamento, bonifico o in struttura). Dopo la creazione il soggiorno è subito **Confermato**.
1. Apri **Affitti brevi › Prenotazioni** e premi «Nuova prenotazione». Se arrivi dalla scheda di un immobile, l'immobile è già scelto.
2. Passo **Soggiorno**: scegli l'immobile, l'«Arrivo (check-in)» e la «Partenza (check-out)», poi gli «Adulti» (18 anni o più) e i «Minori». Se il comune chiede l'età dei minori per la tassa di soggiorno, o se l'immobile ha prezzi diversi per età dei bambini (su attivazione), ti viene chiesta.
3. Premi «Avanti». CasaZen controlla se le date sono libere, anche nel tuo channel manager se l'immobile è collegato. Se sono occupate, ti propone le date libere più vicine con «Usa …». Se sono già bloccate dal calendario di un portale, puoi premere «Collega» per completare quella prenotazione invece di crearne una seconda.
4. Passo **Ospite**: «Nome e cognome» ed «Email» bastano. L'email serve perché l'ospite riceva il link per il check-in online. Telefono e note sono facoltativi. I documenti e i dati di tutti gli ospiti li compila l'ospite con il check-in online.
5. Passo **Prezzo**: il prezzo lo calcola CasaZen dalle impostazioni dell'immobile (notti, pulizia, supplemento bambini se impostato, tassa di soggiorno). Cambia il «Totale della prenotazione» solo se hai concordato un altro prezzo; con «Torna al prezzo calcolato» annulli la modifica. La tassa di soggiorno resta quella calcolata.
6. Passo **Pagamento** (non c'è se stai completando una prenotazione di un portale): scegli «Link di pagamento» (l'ospite paga online con carta e l'incasso si registra da solo), «Bonifico» o «Paga in struttura» (in questi due casi segni tu l'incasso).
7. Passo **Riepilogo**: leggi «Cosa succede quando crei la prenotazione» e premi «Crea la prenotazione».
8. Nella schermata finale vedi che cosa è andato a buon fine e cosa resta da fare. Con «Crea e invia il link» mandi il link di pagamento; se lo crei senza inviarlo, il link compare per intero e puoi copiarlo. Chi ha quel link può aprire il pagamento: mandalo solo all'ospite. Con «Apri la prenotazione» passi alla scheda.

Cosa succede dopo: le notti risultano occupate sul calendario, sul sito di prenotazione e nel calendario iCal che i portali leggono. Pochi giorni prima dell'arrivo l'ospite riceve per email il link per il check-in online. Se l'immobile è collegato al tuo channel manager, la prenotazione viene creata anche lì e chiude le date sugli altri canali: se questo non riesce, la schermata finale lo dice e ti offre «Riprova l'invio».
> **Attenzione:** se il pagamento lo incassa il portale, non registrare l'incasso anche in CasaZen: lo conteremmo due volte nei tuoi ricavi.
> **Nota:** la bozza si salva da sola: se esci, ritrovi quello che avevi scritto.

### Rispondere a una richiesta di prenotazione
**Ti serve:** il permesso di modificare «Prenotazioni e calendario». Una richiesta arriva dal tuo sito quando l'ospite sceglie «Paga in struttura». **Hai 24 ore** dal momento in cui l'ospite conferma la sua e-mail.

**Come ti accorgi che è arrivata.** CasaZen ti manda un'e-mail all'indirizzo di contatto della tua organizzazione, con il giorno e l'ora entro cui rispondere e il collegamento alla pagina delle richieste. La richiesta compare anche nel Cruscotto («N richieste da approvare», [[cruscotto-notifiche-assistente]]) e nella scheda «Da confermare» di Prenotazioni.
1. Apri **Affitti brevi › Prenotazioni › Da confermare**. Ogni richiesta dice «Rispondi entro» la data e l'ora (ora italiana).
2. Per accettare premi «Accetta» sulla riga, oppure apri la scheda e usa il pulsante di conferma in «Cosa succede ora». La prenotazione diventa **Confermata** e l'ospite riceve l'e-mail di conferma della prenotazione.
3. Per rifiutare scegli «Rifiuta la richiesta» dal menu della riga. Puoi scrivere un «Messaggio all'ospite (facoltativo)» e poi premere «Conferma rifiuto». L'ospite riceve un'email con il tuo messaggio e le date tornano libere.

**Se non rispondi entro 24 ore** la richiesta scade da sola: l'ospite riceve un'e-mail che lo avvisa che il gestore non ha risposto in tempo, non ha la prenotazione e le date tornano disponibili. Il rifiuto e la scadenza non si possono annullare: l'ospite dovrà fare una nuova richiesta.

Una richiesta compare in «Da confermare» solo dopo che l'ospite ha confermato la sua email, con il link dell'email «richiesta ricevuta» (una pagina pubblica del tuo sito di prenotazione; ha 30 minuti per farlo). Finché non lo fa vedi «Attesa conferma email ospite» e non puoi ancora rispondere. Le prenotazioni dei portali non passano da qui: vedi «Da dove arriva una prenotazione e cosa cambia».

### Leggere la scheda di una prenotazione
1. Apri la prenotazione dall'elenco o dal calendario.
2. Sotto le date del soggiorno trovi il prossimo passo e, quando disponibile, l’azione da eseguire. In «Soggiorno» vedi le richieste ai fornitori. «Richiesta inviata dalla routine AI» indica una pulizia creata automaticamente per quella prenotazione. Controlla lo stato per sapere se il fornitore ha accettato e scegli «Apri intervento» per i dettagli. Se vedi solo la routine attiva, la richiesta potrebbe ancora mancare. Lo storico completo segue gli interventi. Per i documenti apri «Check-in online». Nelle parti diverse da «Soggiorno», sotto il nome c'è una fascia con la foto dell'immobile, l'arrivo, la partenza, le notti, gli ospiti e il totale.
3. Sotto trovi le parti della scheda, qui descritte una per una.

- **Soggiorno**: a sinistra l'immobile con la sua foto e l'indirizzo, il check-in e il check-out (con gli orari dell'immobile, se li hai indicati), gli ospiti e le richieste speciali; sotto, le richieste ai fornitori (per esempio «Richiedi le pulizie»), le recensioni di quel soggiorno e, su attivazione ([[per-iniziare#cosa-significa-su-attivazione]]), i messaggi programmati. A destra l'ospite con i contatti e, se c'è il suo numero, «Scrivi su WhatsApp» ([[messaggi-recensioni#scrivere-a-un-ospite-su-whatsapp]]), i «Riferimenti della prenotazione» (codice, origine, data di creazione e ultimo aggiornamento) e il riquadro «Pagamento» con il totale e quanto è già incassato; «Dettagli» apre la parte Pagamento.
- **Messaggi**: la conversazione con l'ospite (solo per le prenotazioni del tuo sito, confermate; si chiude 7 giorni dopo la partenza). Vedi [[messaggi-recensioni]].
- **Check-in online**: a sinistra lo stato del link e i dati e documenti dell'ospite, a destra Alloggiati Web. Vedi [[ospiti-checkin]].
- **Pagamento**: nel «Riepilogo pagamento» il prezzo diviso in soggiorno, pulizia e tassa di soggiorno, con il totale; accanto lo «Stato del pagamento» con una barra di quanto è incassato, l'«Importo incassato», «Resta da incassare» e il pulsante «Registra incasso». Sotto, su attivazione, i «Documenti fiscali» della prenotazione: per ognuno il totale, cosa contiene (per esempio «Soggiorno · Imposta di soggiorno») e a chi è intestato; il nome apre la pagina del documento ([[fisco-documenti#aprire-un-documento-dalla-prenotazione]]). Accanto ci sono i «Dati di fatturazione», poi l'elenco degli incassi. Vedi [[incassi]].
- Dal menu della scheda: «Portale ospiti» (su attivazione), «Modifica prenotazione», «Apri l'immobile», «Apri il calendario», «Annulla prenotazione».

### Registrare l'arrivo di un ospite
**Ti serve:** il permesso di modificare «Prenotazioni e calendario» e una prenotazione «Confermata», dal giorno di arrivo al giorno di partenza.
1. Trova la prenotazione «Confermata» in **Prenotazioni** e verifica i dati.
2. Se hai scelto «Lo fai tu», scegli «Registra arrivo» nella riga o nel menu con i tre punti della scheda. Se CasaZen non riesce a verificare la modalità, premi «Riprova». In modalità automatica non devi confermare nulla. Accanto alla data, «Registrazione automatica» indica come verrà registrato l’arrivo.
3. CasaZen ti dice se i dati degli ospiti per Alloggiati Web sono completi (per un immobile in Svizzera, quelli per la notifica alla polizia del cantone). Se mancano puoi registrare l'arrivo lo stesso e completarli subito dopo con «Completa i dati degli ospiti» (per modificare i dati degli ospiti serve il permesso di inviare i dati degli ospiti, lo stesso di Alloggiati Web).

La prenotazione passa a «Check-in effettuato». Se registri l'arrivo dopo il giorno previsto, il termine per Alloggiati Web resta calcolato dal giorno di check-in; in Svizzera resta da fare la notifica degli ospiti del giorno di check-in. **Se l'ospite non arriva**, segnalalo il giorno stesso dal check-in guidato con «L'ospite non è arrivato» ([[ospiti-checkin#segnare-che-l-ospite-non-e-arrivato]]): una volta registrato l'arrivo (da te o da CasaZen) non si può più segnare, e il soggiorno prosegue come uno normale anche per i documenti fiscali ([[fisco-documenti]]).

### Chiudere il soggiorno alla partenza
**Ti serve:** il permesso di modificare «Prenotazioni e calendario»; una prenotazione «Confermata» o «Check-in effettuato», dal giorno di arrivo; per il check-out guidato, sapere come hai riscosso l'imposta di soggiorno.
1. Se non fai nulla, con le impostazioni iniziali CasaZen registra la partenza da sola all'orario di check-out: la prenotazione passa a «Check-out effettuato».
2. Con la partenza manuale puoi dichiarare l’imposta, chiedere le pulizie o dichiarare la casa pronta. Seleziona «Registra partenza» dal menu della prenotazione o da **Adempimenti**. Dal giorno di partenza trovi il comando anche nella riga di **Prenotazioni**. Completa la procedura fino a «Chiudi soggiorno». I passi sono in [[imposta-soggiorno-documenti#chiudere-un-soggiorno-con-il-check-out]].
3. Se preferisci che CasaZen non chiuda mai da sola, in **Impostazioni › Flusso delle prenotazioni** metti «Partenza» su «Lo fai tu» ([[prenotazioni#scegliere-cosa-fa-casazen-da-solo]]).

Dopo «Chiudi soggiorno» la prenotazione risulta conclusa. La partenza registrata non si disfa da qui.

### Modificare una prenotazione
**Ti serve:** il permesso di modificare «Prenotazioni e calendario» (e quello di gestire i pagamenti se i soldi si muovono).
1. Apri la prenotazione e scegli «Modifica prenotazione» dal menu. Se la voce non c'è, la prenotazione non si può modificare da CasaZen (vedi «Regole e limiti»).
2. Cambia date, numero di ospiti e minori, oppure le note. Il prezzo viene ricalcolato, tassa di soggiorno compresa.
3. Per una prenotazione del tuo sito già pagata si apre «Controlla prima di salvare»: ti dice il nuovo totale e che cosa succede ai soldi (rimborso sulla carta, addebito sulla carta salvata, link di pagamento per la differenza, oppure niente). Finché non premi «Conferma e salva» non è salvato nulla.
4. Se l'immobile è collegato al tuo channel manager, la modifica parte anche lì. La pagina ti dice a che punto è; se non è arrivata premi «Riprova ora». Se lì la prenotazione è stata cambiata, le due versioni sono affiancate (date, ospiti e totale, con pulizie, tassa ed extra di CasaZen compresi in entrambi i totali perché siano confrontabili): scegli «Tieni la versione di CasaZen» oppure «Usa la versione del tuo channel manager».

Se i soldi si muovono serve anche il permesso di gestire i pagamenti; per cambiare solo le note basta quello delle prenotazioni. Se nuove date si sovrappongono a un altro soggiorno o a un blocco, il salvataggio è rifiutato.

### Annullare una prenotazione
**Ti serve:** il permesso di modificare «Prenotazioni e calendario»; se si muovono soldi (un rimborso o un pagamento non completato da annullare) anche il permesso di gestire i pagamenti. **L'annullamento e il rimborso non si possono disfare.**
1. Dalla riga o dalla scheda scegli «Annulla prenotazione».
2. Leggi cosa succede: CasaZen calcola quanto l'ospite ha pagato con carta («Pagato con Stripe»), quanto è già stato rimborsato («Già rimborsato», «Rimborsi in attesa di Stripe») e se c'è un pagamento non completato (che viene annullato, così l'ospite non può più pagare). Se c'è qualcosa da rimborsare sulla carta («Rimborsabile ora»), sotto trovi «Rimborso totale» con l'importo che verrà restituito: **non c'è niente da scegliere, perché quando annulli tu il rimborso è sempre totale** (vedi sotto).
3. Scrivi, se vuoi, il «Motivo (visibile solo a te)».
4. Premi «Annulla prenotazione». L'ospite riceve un'email di annullamento, senza il motivo. Le date tornano disponibili.

> **Attenzione:** se annulli tu una prenotazione pagata online, CasaZen rimborsa all'ospite **tutto** ciò che ha pagato con carta, qualunque siano le condizioni di cancellazione dell'immobile: la finestra non ti lascia rimborsare meno. L'annullamento e il rimborso non si possono annullare né ritirare. Se non vuoi rimborsare tutto, non annullare da qui.

Quando annulli tu una prenotazione pagata online, CasaZen rimborsa all'ospite tutto ciò che ha pagato con carta. Un rimborso risulta fatto solo quando lo conferma il servizio di pagamento: fino ad allora lo vedi «in attesa». Gli importi pagati fuori da CasaZen (contanti, bonifico) non vengono restituiti da CasaZen: ti dice quanto resta da rimborsare e lo gestisci tu.
Per una prenotazione di un portale la finestra è diversa: «Chiedi al tuo channel manager di annullare questa prenotazione». Premi «Chiedi l'annullamento»: la prenotazione risulta annullata in CasaZen solo quando il tuo channel manager conferma. Da CasaZen non si muove nessun pagamento. Se il portale non lo permette, trovi la frase che dice come fare (di solito: l'ospite annulla sul portale).

### Controllare un soggiorno da verificare
Quando il calendario del portale collegato non mostra più la prenotazione, o mostra date diverse, il soggiorno compare con «Da verificare» (elenco) e con il riquadro «Soggiorno da verificare» (nella scheda «Soggiorno» della prenotazione). CasaZen non modifica né cancella nulla: le date restano occupate.
1. Apri la prenotazione e leggi il riquadro (rimossa dal calendario, oppure date cambiate).
2. Controlla sul portale. Se la prenotazione è stata cancellata, annulla il soggiorno in CasaZen.
3. Se il portale ha date nuove giuste, premi «Applica le date del canale». Altrimenti premi «Segna come verificato».

### Lavorare una prenotazione dallo spazio di lavoro
**Ti serve:** lo spazio di lavoro della prenotazione attivo per la tua organizzazione.
1. Apri la prenotazione. La prima riga mostra nome dell'ospite, stato, «Da incassare» con il totale, «Messaggio», «Registra incasso» e il menu «Altro», dove trovi anche «Sposta» e, per ultimo, l'annullamento. Sul telefono i pulsanti restano fissi in basso.
2. La seconda riga legge la prenotazione come una frase: codice, codice breve e immobile, date e notti, ospiti, canale. Il nome dell'immobile apre la sua scheda; il pulsante accanto al codice del canale lo copia.
3. Sotto la testata il percorso del soggiorno mostra le tappe come punti: Pagamento, Check-in online, Identità, Alloggiati (in Ticino «Notifica cantonale»), Codice d'accesso, Arrivo, Pulizie, Partenza. Ogni tappa dice il suo stato a parole; una tappa di un modulo non attivo non compare.
4. Premi una tappa o il pulsante della frase «chi deve agire» per aprire l'attività nel pannello laterale. «n da decidere» apre le decisioni che aspettano te.
5. Passa da un tab all'altro: Dettagli, Ospiti, Addebiti e pagamenti, Messaggi, Note e documenti e Storico. Accanto a «Ospiti» leggi quanti ospiti sono da completare; accanto a «Dettagli» quante richieste extra aspettano una tua decisione. In «Note e documenti» trovi le note per lo staff, per il proprietario o per le pulizie, gli adempimenti (Alloggiati Web o la notifica del cantone, l'ISTAT del mese e il Cassetto Compliance con «Carica la ricevuta»), il riepilogo della prenotazione in PDF, le ricevute Alloggiati e i documenti fiscali da scaricare. I dati da scrivere a mano sul portale Alloggiati Web sono chiusi: li apri da «Dati da inserire a mano sul portale Alloggiati Web». In «Storico» il colore dell'icona dice l'argomento: verde soldi e conferme, blu ospite, arancio interventi, ambra adempimenti, viola routine ed extra, rosso annullamenti.
6. In Dettagli le richieste speciali dell'ospite sono in cima, prima di tutto il resto. Sotto il soggiorno, «Extra acquistati dall'ospite» elenca ciò che ha chiesto o comprato dal portale, con «Approva» e «Rifiuta»; il catalogo si cambia dalle impostazioni, con «Configura gli extra». Se il server li indica, trovi la riga «Cancellazione» (per esempio «Non più rimborsabile (dal 11 dic)», oppure fino a quando il rimborso è intero o parziale) e, accanto al paese dell'ospite, la lingua che parla: quella scelta nel check-in online o, se manca, quella probabile del suo paese.
7. In Ospiti i riquadri in alto dicono a che punto è il check-in online e quanti ospiti sono previsti. In «Link di check-in» trovi «Copia link», «Apri il portale», «Scrivi all'ospite» e «Genera link»: un link nuovo sostituisce quello di prima, che smette di funzionare. Se gli ospiti per posto sono attivi, sotto trovi una riga per ogni ospite previsto, anche senza dati: tipo, nascita, cittadinanza, documento con il numero mascherato e lo stato (Completo, Da completare, Documento da verificare), con i dati che mancano. «Completa» o «Apri» aprono i dati degli ospiti senza cambiare pagina; «Aggiungi ospite» aggiunge una persona.
8. In Addebiti e pagamenti la colonna «Cosa è dovuto» elenca gli addebiti e le commissioni del canale; «Cosa è incassato» mostra il saldo e gli incassi registrati. «Aggiungi addebito» aggiunge una voce (per esempio un late check-out) a ciò che l'ospite deve pagare: non parte nessun messaggio, e un addebito aggiunto a mano si può togliere. In «Registra incasso» scegli se hai ricevuto il saldo del soggiorno o la tassa di soggiorno pagata in struttura. Gli importi del canale (commissione, netto, chi incassa) stanno in questa scheda. Se l'ospite ha pagato con carta tramite CasaZen, qui vedi anche il «Costo dei pagamenti con carta in CasaZen»; per una prenotazione diretta il riquadro «Costo dei pagamenti» mostra il «Netto incassato con carta». Quando il server lo indica, ogni addebito dice se il documento fiscale è Emesso (con il numero), Da emettere o Non previsto. Nel saldo, sotto «Totale», la tassa di soggiorno è separata dal soggiorno: la incassi per il Comune e non è un ricavo. In «Rendicontazione al proprietario» ogni costo ha il suo nome (Pulizie, Biancheria, Costo del pagamento) e la commissione porta il nome della tua agenzia; un costo aggiunto a mano è evidenziato con «Modificato a mano», con chi l'ha inserito e quando, e resta fuori dal netto finché non è approvato. La ritenuta è quella della configurazione fiscale del proprietario: vedi il netto prima e dopo. È un acconto: l'eventuale differenza la versa il proprietario con la dichiarazione. Se non si può ancora calcolare leggi «Al lordo», con il link alla distinta mensile; se l'ha già trattenuta il portale, la riga lo dice.

### Sbrigare le attività dal pannello laterale
**Ti serve:** il percorso del soggiorno attivo per la tua organizzazione.
1. Apri **Da fare** dalla barra laterale, oppure «Da fare oggi» nel Cruscotto. Le attività sono divise in Oggi, Domani e Prossimi giorni; puoi vedere solo le tue, quelle dell'ospite o tutte.
2. Premi una riga: si apre il pannello dell'attività, non la prenotazione. Nel pannello decidi una verifica d'identità, rispondi a una richiesta, sollecita il check-in, registri un incasso o mandi il codice d'accesso. Nel pannello di un pagamento di una prenotazione inserita in CasaZen, «Sollecita» manda di nuovo all'ospite il link di pagamento: sotto vedi quando l'hai sollecitato e da quando puoi farlo di nuovo.
3. Dopo una decisione il pannello passa da solo all'attività successiva. Per muoverti usa «Precedente» e «Successiva» oppure i tasti J e K.
4. «Apri la prenotazione» porta alla scheda già sulla tappa giusta. I conflitti di date aprono invece il Planner sui giorni interessati.

### Usare il Planner
**Ti serve:** il Planner attivo per la tua organizzazione.
1. Apri **Calendario**: la pagina si chiama «Planner». Le barre cominciano a metà del giorno d'arrivo e finiscono a metà di quello di partenza, così vedi il tempo per le pulizie tra due soggiorni.
2. Ogni barra mostra, nell'ordine, stato, canale, ospiti, pagamento e nome. Un lucchetto rosso con la scritta «Arrivo bloccato» indica che check-in o identità non sono completi alla soglia scelta.
3. Le unità sono raggruppate: accanto al nome del gruppo leggi quante sono, la valuta e la città (o il Paese, se le città sono diverse). Premi il nome per chiuderlo o riaprirlo, oppure scegli un solo gruppo in «Filtri». I soggiorni del proprietario hanno l'icona della casa. Le viste sono Per unità, Mese, Settimana e Giorno; «Vista elenco», accanto alle viste, apre Prenotazioni. Mese, Settimana e Giorno mostrano tutti gli immobili: ogni voce ha il nome e il codice dell'unità, «+N altre» apre il giorno. Per vedere i prezzi e scegliere i giorni da bloccare o cambiare, indica un «Immobile» in «Filtri».
4. Sopra il calendario c'è una sola riga: periodo, ricerca, «Arrivi oggi», «Partenze oggi», «Avvisi» e, in fondo, «Filtri» (Giorni mostrati, Gruppo, Immobile, Densità, Schermo intero). Cerca per nome, codice o codice del canale: il Planner si sposta sulle date della prenotazione e la apre. «Arrivi oggi» e «Partenze oggi» mettono in evidenza solo quei soggiorni. «Avvisi» apre l'elenco di ciò che c'è da gestire nel periodo visibile: ogni voce apre la sua attività in Da fare. Se una modifica di prezzi o regole non è arrivata al tuo channel manager, l'ultima voce lo dice e porta alle «Ultime modifiche». Infine «Apri Da fare e avvisi sul periodo visibile» apre l'elenco completo.
5. In «Filtri», con il mouse, puoi scegliere la densità «Compatta», che chiude anche il menu di sinistra per lasciare più spazio; sugli schermi touch resta «Comoda». «Schermo intero», o il tasto F, allarga il Planner.
6. Premi una barra per il riepilogo: arrivo e partenza con gli orari, un solo «Da incassare» diviso tra ospite e canale (con la tassa di soggiorno all'arrivo e ciò che il canale versa dopo il check-out), i contatti e la lingua dell'ospite, le tappe del soggiorno come icone con sotto le scadenze di check-in, Alloggiati e pulizia, e i pulsanti «Messaggio», «Registra incasso» e «Sposta». «Apri la scheda» è in alto. L'icona accanto al codice OTA copia il codice del canale. Lo spostamento chiede conferma. Sul telefono il riepilogo si apre dal basso e le frecce «Precedente» e «Successiva» passano alle prenotazioni vicine senza chiuderlo.
7. Se lo spostamento tra unità è attivo, «Sposta» elenca le altre unità libere nelle stesse date (quelle occupate o non adatte dicono perché) e chiede «Spostare la prenotazione?» con «Sposta in» e il codice dell'unità: date, prezzo e ospiti restano gli stessi. Sullo schermo largo puoi anche trascinare la barra di una prenotazione inserita in CasaZen sulla riga di un'altra unità: la barra resta tratteggiata al suo posto finché non confermi. Sul telefono «Sposta» è nel menu «…» del riepilogo e si apre dal basso: scegli l'unità in «A» e premi «Sposta in». Le prenotazioni dei canali e quelle già inviate ad Alloggiati non si spostano da CasaZen: cambia l'unità sul canale, la modifica arriva tramite il tuo channel manager. Gli interventi già richiesti restano sull'unità di prima: un avviso ti dice quanti sono.

### Aprire e leggere il calendario
1. Apri **Affitti brevi › Calendario**. Da **Prenotazioni** ci arrivi anche dal menu «⋯» in alto, con «Vista calendario».
2. Scegli la vista (Timeline, Mese, Settimana, Giorno), il periodo e, se vuoi, un solo immobile. Con una sola scelta nell'indirizzo puoi condividere o salvare la vista.
3. Premi su un soggiorno per vederne il riepilogo e aprire la scheda. Premi su un blocco per leggerne il motivo.
4. Se nella Timeline compare «date occupate due volte», due soggiorni si sovrappongono: aprili e decidi quale tenere.
5. Sopra il calendario trovi «Ultime modifiche»: le variazioni di prezzo, restrizioni e blocchi mandate al tuo channel manager, con il loro stato («Salvata in CasaZen», «In invio», «Accettata dal tuo channel manager», «Non inviata»). Dove non sono partite premi «Riprova».

Se non hai immobili, il calendario ti porta a «Vai alle proprietà» per crearne uno.

### Bloccare delle date
**Ti serve:** il permesso di modifica degli immobili.
1. Nel calendario premi «Blocca date» (sul telefono è nel menu «⋯» in alto), oppure seleziona i giorni direttamente sul calendario e premi «Blocca».
2. Scegli «Dalla notte del» e «Di nuovo libero dal» (il primo giorno di nuovo prenotabile, come il giorno di partenza di un soggiorno).
3. Scegli il «Motivo»: «Soggiorno del proprietario», «Manutenzione» o «Altro motivo». Aggiungi una nota se vuoi: la vedi solo tu.
4. Premi «Blocca date».

Le notti non sono più prenotabili sul sito e risultano occupate sui canali che leggono il tuo calendario. Non puoi bloccare giorni già passati né notti già occupate da una prenotazione o da un altro blocco. Per toglierlo apri il blocco e premi «Elimina blocco»: le notti tornano prenotabili.

### Creare un soggiorno da un blocco di un altro canale
**Ti serve:** il nome, il cognome e l'e-mail dell'ospite (li trovi nel messaggio di prenotazione del portale). Un blocco «Date bloccate su …» arriva da un calendario iCal collegato: sono date occupate su un altro canale, senza i dati dell'ospite. Se è una prenotazione ricevuta su un portale, puoi farla diventare un soggiorno per mandare il link del check-in e gestire Alloggiati Web.
1. Nel calendario apri il blocco.
2. Premi «Crea soggiorno OTA».
3. Scrivi «Nome ospite», «Cognome ospite» ed «Email ospite» (il link del check-in viene mandato a quell'indirizzo). Scegli il «Canale della prenotazione». Numero di ospiti e importo sono facoltativi.
4. Premi «Crea soggiorno». Poi usa «Apri il soggiorno».

Non si può creare un soggiorno da un blocco già terminato.

### Scegliere cosa fa CasaZen da solo
Serve essere amministratore dell'organizzazione: gli altri vedono la pagina ma non la cambiano.
1. Apri **Affitti brevi › Impostazioni › Flusso delle prenotazioni** (solo titolare e amministratori).
2. Per ogni passaggio scegli «In automatico» (lo fa CasaZen) o «Lo fai tu»: «Link del check-in online», «Arrivo», «Partenza», «Casa pronta per il prossimo ospite».
3. Per il link scegli «Giorni prima dell'arrivo» (da 0 a 7). Per «Casa pronta» scegli «Quando la pulizia è fatta» o «Al check-out».
4. Premi «Salva il flusso».

I passaggi che lasci in automatico non finiscono più nella tua lista «Da fare». «Conferma» è sempre automatica per i portali e per i pagamenti online; «Dati degli ospiti» li inserisce l'ospite; la comunicazione ad Alloggiati Web è sempre tua; la pulizia si imposta su ogni immobile.

## Flussi completi

### Flusso: prenotazione dal tuo sito, dalla richiesta alla recensione
1. L'ospite sceglie date e immobile sul tuo sito ([[sito-prenotazione]]). Se paga con carta la prenotazione è **Confermata** da sola; se sceglie «Paga in struttura» diventa una richiesta.
2. Per una richiesta: l'ospite conferma l'email, tu rispondi entro 24 ore ([[prenotazioni#rispondere-a-una-richiesta-di-prenotazione]]).
3. Pochi giorni prima dell'arrivo CasaZen manda il link per il check-in online; l'ospite compila i dati ([[ospiti-checkin#il-check-in-online-dal-lato-del-gestore]]).
4. Controlli i dati degli ospiti e prepari la comunicazione ad Alloggiati Web ([[alloggiati-istat]]).
5. Il giorno di arrivo, se l'ospite non arriva, lo segni «non arrivato»; altrimenti CasaZen registra l’arrivo secondo il flusso impostato (o lo registri tu).
6. Durante il soggiorno rispondi ai messaggi ([[messaggi-recensioni]]).
7. Alla partenza CasaZen registra il check-out da sola, oppure lo chiudi tu con il check-out guidato; la casa viene dichiarata pronta dopo la pulizia. Tassa di soggiorno e documenti: [[imposta-soggiorno-documenti]].
8. Dopo la partenza chiedi la recensione all'ospite ([[messaggi-recensioni#chiedere-una-recensione-a-un-ospite]]) e controlli gli incassi ([[incassi]]).

### Flusso: prenotazione da un portale
1. La prenotazione arriva dal tuo channel manager già confermata, con l'icona del canale e il segno «OTA» ([[canali-channel-manager]]).
2. L'incasso lo fa il portale: tu controlli gli «Importi del canale».
3. CasaZen manda il link per il check-in online (per email o nella chat del portale, se il canale lo permette). Se non riesce, la scheda dice perché e ti offre «Copia link» per mandarlo tu.
4. Se l'ospite cambia o cancella sul portale, il soggiorno compare «Da verificare»: lo controlli come descritto sopra.

### Flusso: prenotazione presa per telefono
1. Crei la prenotazione manuale ([[prenotazioni#creare-una-prenotazione-manuale]]) e scegli come pagherà l'ospite.
2. L'ospite riceve il link di pagamento (se lo hai scelto) e, prima dell'arrivo, il link per il check-in online.
3. Se paga con bonifico o in struttura, a incasso avvenuto premi «Registra incasso» nella scheda «Pagamento».

## Regole e limiti
- **Richieste «Paga in struttura»**: al massimo 30 notti; l'ospite ha 30 minuti per confermare l'email; dopo la conferma hai **24 ore** per rispondere (ora italiana); poi la richiesta scade e l'ospite riceve un'e-mail. Finché è in attesa, le date sono tenute da parte sul sito e nel calendario e risultano occupate anche sui portali che leggono il tuo calendario iCal.
- **Pagamento online**: l'ospite ha 30 minuti per completare; poi la prenotazione scade e le date tornano libere.
- **Nuova prenotazione manuale**: l'arrivo non può essere già passato; la partenza è dopo l'arrivo; massimo 366 notti; gli ospiti non possono superare la capienza dell'immobile. Sotto il soggiorno minimo dell'immobile puoi procedere: la prenotazione la inserisci tu.
- **Link per il check-in online**: parte 3 giorni prima dell'arrivo (da 0 a 7, lo scegli in «Flusso») e vale 7 giorni. Un nuovo link sostituisce quello di prima, che smette di funzionare.
- **Registrazione automatica di arrivo e partenza**: CasaZen controlla ogni minuto con gli orari concordati attivi, altrimenti ogni ora, gli arrivi e le partenze degli ultimi 3 giorni. Se la partenza automatica è attiva e il check-out guidato è ancora aperto, CasaZen registra la partenza anche dopo questi tre giorni, purché l’arrivo sia registrato. I soggiorni segnati «non arrivato» sono esclusi.
- **Registra arrivo**: possibile dal giorno di check-in al giorno di partenza (ora italiana).
- **«L'ospite non è arrivato»**: si segna solo dal giorno di arrivo, solo finché la prenotazione è «Confermata» (cioè prima che l'arrivo sia registrato) e solo se la comunicazione ad Alloggiati Web non risulta già inviata.
- **Check-out guidato**: dal giorno di arrivo, su una prenotazione «Confermata» o «Check-in effettuato». Non è obbligatorio.
- **Modifica di date e ospiti**: solo per le prenotazioni inserite da te e per quelle confermate del tuo sito, prima dell'arrivo. Non si cambiano una prenotazione già iniziata, una annullata, una richiesta in attesa e una arrivata da un portale (per quelle lo chiede l'ospite sul portale). Le note si cambiano comunque. Per una prenotazione senza modifica possibile la scheda ti dice cosa fare.
- **Annullamento**: possibile per prenotazioni «In attesa», «Confermata» e «Check-in effettuato». Non per una già annullata o già conclusa. Quando annulli tu, il rimborso delle somme pagate con carta è sempre totale: la finestra non ti lascia scegliere un importo e le condizioni di cancellazione dell'immobile non contano. Se si muovono soldi serve anche il permesso di gestire i pagamenti.
- **Messaggi con l'ospite**: la conversazione si chiude 7 giorni dopo la partenza.
- **Permessi**: leggere prenotazioni e calendario è consentito anche a chi ha la sola lettura (per esempio il commercialista). Per accettare, modificare, annullare, registrare arrivo e partenza serve poter modificare «Prenotazioni e calendario». Bloccare date e cambiare prezzi dal calendario richiede il permesso di modifica degli immobili. I movimenti di denaro richiedono anche il permesso di gestire i pagamenti. Titolare e amministratori hanno tutti questi permessi.
- Un collaboratore con accesso solo ad alcuni immobili vede solo le loro prenotazioni.

## Domande frequenti

### Posso riaprire una prenotazione annullata?
No. Crei una nuova prenotazione manuale per le stesse date, se sono ancora libere.

### Perché non vedo «Modifica prenotazione»?
La prenotazione è già iniziata, è annullata, è una richiesta in attesa oppure arriva da un portale. Per un portale chiedi all'ospite di cambiare sul portale: la scheda ti dice con quali parole.

### Come faccio a sapere che è arrivata una richiesta di prenotazione?
Ti arriva un'e-mail all'indirizzo di contatto della tua organizzazione, e la richiesta compare nel Cruscotto e in **Prenotazioni › Da confermare**. Hai 24 ore dal momento in cui l'ospite conferma la sua e-mail: vedi [[prenotazioni#rispondere-a-una-richiesta-di-prenotazione]].

### Ho una prenotazione in attesa che non vedo in «Da confermare». Perché?
Una richiesta compare in «Da confermare» solo dopo che l'ospite ha confermato la sua email. Prima la vedi come «Attesa conferma email ospite».

### Cosa vede l'ospite dopo che accetto o rifiuto la richiesta?
Se accetti riceve l'e-mail di conferma della prenotazione. Se rifiuti riceve un'e-mail con il tuo messaggio (se lo hai scritto) e le date tornano libere. Se non rispondi entro 24 ore riceve un'e-mail che dice che non hai risposto in tempo.

### Le richieste di Airbnb o Booking.com si accettano in CasaZen?
No. «Da confermare» riguarda solo le richieste del tuo sito con «Paga in struttura». Le prenotazioni dei portali arrivano dal tuo channel manager già confermate; se un portale ti chiede di approvare qualcosa, lo fai sul portale.

### Devo fare il check-out guidato per ogni ospite?
No. La partenza si registra anche da sola. Il check-out guidato serve per dichiarare come hai riscosso l'imposta di soggiorno, chiedere le pulizie a un fornitore e dichiarare la casa pronta: se lo salti, queste cose restano da fare a mano (la casa non dichiarata pronta resta in **Adempimenti › Da chiudere**). Vedi «Due modi di chiudere un soggiorno».

### Posso rimborsare solo una parte quando annullo una prenotazione?
No. Se annulli tu, CasaZen rimborsa sempre tutto ciò che l'ospite ha pagato con carta, anche se le condizioni di cancellazione dell'immobile prevederebbero meno: la finestra mostra solo «Rimborso totale». Il rimborso non si ritira. Se non vuoi rimborsare tutto, non annullare da qui. I pagamenti fatti fuori da CasaZen (contanti, bonifico) non li restituisce CasaZen: lo gestisci tu ([[incassi]]).

### Le date risultano occupate due volte. Cosa faccio?
Apri i due soggiorni dalla Timeline e decidi quale tenere. Se una è di un portale e non è più valida, annullala dal portale o con «Chiedi l'annullamento».

### Cosa succede se cambio le date di una prenotazione già pagata?
CasaZen ricalcola il prezzo e, prima di salvare, ti mostra se rimborsa l'ospite, addebita la differenza sulla carta salvata o gli manda un link di pagamento. Se hai ricevuto parte del pagamento fuori da CasaZen, ti dice quanto devi restituire tu.

### Dove vedo se l'ospite ha compilato il check-in online?
Nell'elenco usa il filtro «Check-in online» (per esempio «Documenti ricevuti» o «In attesa dell'ospite») oppure apri la scheda «Check-in online» della prenotazione. Se un ospite non l'ha fatto: [[ospiti-checkin#un-ospite-non-ha-fatto-il-check-in-online-cosa-faccio]].

### Una prenotazione di un portale può essere cancellata da CasaZen?
Solo dove il portale lo permette, tramite il tuo channel manager («Chiedi l'annullamento»). Altrimenti la cancella l'ospite sul portale.

### Posso importare le prenotazioni da un file Excel?
No: in Prenotazioni non c'è un comando per importare da file. Le prenotazioni arrivano dal tuo sito, dai calendari iCal o dal tuo channel manager, oppure le inserisci tu una alla volta con «Nuova prenotazione». L'elenco lo puoi invece esportare: vedi «Esportare le prenotazioni in CSV».

## Glossario
- **Canale**: da dove arriva la prenotazione (il tuo sito, un portale, tu).
- **Channel manager**: il programma che collega CasaZen ai portali. Vedi [[canali-channel-manager]].
- **Check-in online**: il modulo con i dati e i documenti che l'ospite compila prima di arrivare.
- **Check-in effettuato**: stato della prenotazione quando l'arrivo è registrato.
- **Check-out guidato**: la procedura (cinque passi, o una pagina sola su attivazione) con cui chiudi il soggiorno dichiarando imposta di soggiorno, pulizie e casa pronta.
- **iCal**: un calendario condiviso tra programmi; un blocco iCal mostra solo date occupate, senza dati dell'ospite.
- **Immobile**: la casa o l'appartamento che affitti (in alcune schermate si chiama anche «proprietà» o «alloggio»).
- **No-show**: l'ospite che non si presenta.
- **OTA**: portale di prenotazione (Airbnb, Booking.com…).
- **Richiesta**: prenotazione del tuo sito con «Paga in struttura», valida solo se la accetti entro 24 ore.

## Vedi anche
- [[ospiti-checkin]]: il check-in online dell'ospite e l'anagrafica.
- [[messaggi-recensioni]]: scrivere agli ospiti e rispondere alle recensioni.
- [[incassi]]: registrare incassi e rimborsi.
- [[prezzi-tariffe]]: prezzi e restrizioni per notte dal calendario.
- [[canali-channel-manager]]: collegare i portali.
- [[alloggiati-istat]]: comunicazione degli ospiti alla Questura.
- [[imposta-soggiorno-documenti]]: tassa di soggiorno, check-out guidato e documenti.
