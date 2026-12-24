---
id: canali-channel-manager
titolo: Canali, calendari e channel manager
sezione: Affitti brevi
ordine: 11
riassunto: Come evitare le doppie prenotazioni quando la stessa casa è su più portali (Airbnb, Booking.com e altri): calendari iCal (e perché CasaZen non fa da ponte tra i portali), il tuo channel manager, abbinamento degli annunci, canali e funzioni del Marketplace.
chi: [gestore, amministratore]
dove: Affitti brevi › Impostazioni › Canali e calendari
parole_chiave: [iCal, calendario, Airbnb, Booking.com, doppie prenotazioni, overbooking, due prenotazioni stessa notte, collegare Airbnb, collegare Booking, link calendario, sincronizzare calendari, esportare calendario, link di esportazione, date occupate, il tuo channel manager, attivare il tuo channel manager, channel manager, abbinamento, Marketplace, funzioni, OTA, canali, portali]
copre: [/app/short-rent/channels, /app/short-rent/ota, /app/short-rent/ota/create, /app/short-rent/integrations/channel-manager, /app/short-rent/marketplace/activate/:kind/:code, /app/short-rent/marketplace/request/:moduleCode, /app/short-rent/marketplace/partners/:code/activate]
stato: disponibile
fonte_codice: [frontend/src/features/channels/channels-page.tsx, frontend/src/features/channels/calendar-row.tsx, frontend/src/features/properties/components/ical-settings.tsx, frontend/src/features/properties/components/ical-export-section.tsx, frontend/src/features/ota/ota-page.tsx, frontend/src/features/ota/ota-setup-page.tsx, frontend/src/features/integrations/octorate/connect-wizard.tsx, frontend/src/features/marketplace/activation/activation-wizard-page.tsx, frontend/src/features/marketplace/functions/licensed-request-wizard-page.tsx, frontend/src/features/marketplace/partners/partner-wizard-page.tsx, frontend/src/i18n/locales/it.json, backend/docs/runbooks/ical.md, backend/docs/runbooks/octorate-webhooks.md, backend/Casazen.Core/Services/HostCalendarOverview.cs, backend/Casazen.Infrastructure/Services/ICalExportService.cs, backend/Casazen.Infrastructure/Services/PropertyICalSyncService.cs, backend/Casazen.Infrastructure/Octorate/BookingOctorateSyncService.cs, backend/Casazen.Infrastructure/Jobs/CalendarSyncJob.cs, backend/Casazen.Infrastructure/Jobs/OctorateBookingImportJob.cs, backend/Casazen.Infrastructure/Jobs/OctorateBookingSyncJob.cs, backend/Casazen.Core/Features/FeatureFlags.cs]
---

## In breve
Se affitti la stessa casa su più portali (per esempio Airbnb e Booking.com), le date occupate devono parlarsi, altrimenti rischi una **doppia prenotazione**: due ospiti sulla stessa notte. CasaZen ti dà due strade: i **calendari iCal** (per tutti, semplici ma con un ritardo di minuti o ore) e il **channel manager** (su attivazione, vedi [[per-iniziare#cosa-significa-su-attivazione]]; più completo). Per configurare un portale tramite il tuo channel manager parti dall’immobile in CasaZen.

**Con i soli calendari iCal CasaZen non fa da ponte tra i portali.** CasaZen legge le date occupate di ogni portale (circa ogni 15 minuti) e ti dà un suo link da incollare sui portali, ma quel link contiene solo ciò che si prenota su CasaZen: le prenotazioni del tuo sito, quelle che inserisci tu e i tuoi blocchi manuali. **Non** contiene le prenotazioni di Airbnb né quelle di Booking.com. Quindi una prenotazione di Airbnb non chiude le date su Booking.com passando da CasaZen. Per non avere due prenotazioni sulla stessa notte devi anche far leggere a ogni portale il calendario degli altri: su Airbnb quello di Booking.com e su Booking.com quello di Airbnb. I passi sono in [[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]]. Anche così resta un ritardo di minuti o ore.

Con iCal le prenotazioni dei portali arrivano come **date occupate, senza nome dell'ospite e senza prezzi**: per mandargli il check-in online e preparare la comunicazione degli ospiti alla Questura trasforma il blocco in soggiorno ([[prenotazioni#creare-un-soggiorno-da-un-blocco-di-un-altro-canale]]). Con il tuo channel manager arrivano le prenotazioni complete.

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Canali e calendari | Elenca i calendari collegati di tutte le case, con stato e ultimo aggiornamento | Affitti brevi › Impostazioni › Canali e calendari | gestore, amministratore | Disponibile | Controllare lo stato dei calendari |
| Collega un calendario iCal | Importa le date occupate di Airbnb, Booking.com o altri | Scheda immobile › Calendari iCal › «Collega un calendario» | gestore, amministratore (permesso di modifica degli immobili) | Disponibile | Collegare un calendario iCal |
| Link di esportazione di CasaZen | Link da incollare sui portali perché leggano le date occupate su CasaZen | Scheda immobile › Calendari iCal oppure Canali e calendari › CasaZen → portali | gestore, amministratore | Disponibile | Incollare il link di CasaZen sui portali |
| Calendari incrociati tra portali | Fa leggere ad Airbnb le date di Booking.com e viceversa: CasaZen non lo fa al posto tuo | Sui portali (in CasaZen copi solo i link) | gestore, amministratore | Disponibile | Evitare le doppie prenotazioni tra portali con i calendari iCal |
| Sincronizza ora | Rilegge subito un calendario | Canali e calendari; scheda immobile | gestore, amministratore (permesso di modifica) | Disponibile | Sincronizzare un calendario subito |
| Scollega | Toglie un calendario e libera le sue date | Scheda immobile › Calendari iCal | gestore, amministratore (permesso di modifica) | Disponibile | Scollegare un calendario |
| Rigenera link | Crea un nuovo link di esportazione e spegne il vecchio | Scheda immobile › Calendari iCal | gestore, amministratore (permesso di modifica) | Disponibile | Rigenerare il link di esportazione |
| Collega i tuoi canali  | Procedura guidata che collega il tuo channel manager e abbina gli annunci agli immobili | Si apre dall'attivazione degli immobili, dal Marketplace e dalla procedura «Aggiungi immobile» | gestore, amministratore (permesso sui canali) | Su attivazione | Collegare il tuo channel manager a CasaZen |
| Abbinamento degli annunci | Dice a quale immobile CasaZen corrisponde ogni annuncio | Dentro «Collega i tuoi canali» | gestore, amministratore | Su attivazione | Abbinare gli annunci ai tuoi immobili |
| Attiva un canale | Collega un portale al tuo channel manager, immobile per immobile | Marketplace › scheda › «Attiva» | gestore, amministratore (permesso sui canali) | Su attivazione | Attivare un canale dal Marketplace |
| Richiedi una funzione | Prepara la richiesta di una funzione che fa parte della licenza del tuo channel manager, una volta sola per tutti gli immobili collegati | Impostazioni › Canali e calendari › «Funzioni del tuo channel manager» › «Prepara richiesta» | gestore, amministratore (permesso sui canali) | Su attivazione | Richiedere una funzione del tuo channel manager |
| Attiva un servizio esterno | Ti accompagna sul sito di un'azienda esterna e registra l'attivazione | Marketplace › «Apri sito» | gestore, amministratore (permesso sui canali) | Disponibile | Attivare un servizio esterno |
| OTA Sync | Configurazione separata per piattaforma, disponibile secondo installazione e funzioni supportate | Pagina OTA nel menu Immobili | gestore, amministratore | Su attivazione | Usare la pagina OTA |

## Come funziona

| | Calendari iCal | Il tuo channel manager |
|---|---|---|
| Cosa puoi gestire | Date occupate | Annunci, prenotazioni, calendario e prezzi per i portali attivati |
| Da dove inizi | Scheda immobile › Calendari iCal | Affitti brevi › Immobili › Attivazione |
| Disponibilità | Disponibile | Su attivazione |

Per scambiare solo le date puoi usare iCal. Per gestire i portali tramite il tuo channel manager, associa prima ogni immobile alla sua struttura. La scheda di attivazione indica chi segue il collegamento.

**Come funziona iCal.** iCal è un link a un calendario che contiene solo le date occupate. Funziona in due direzioni, separate:

| Direzione | Cosa passa | Cosa non passa |
|---|---|---|
| **Dal portale a CasaZen**: tu incolli in CasaZen il link iCal del portale | Le date occupate di quel calendario. CasaZen lo legge circa ogni 15 minuti e le mostra nel calendario come blocchi con il logo o il nome del canale; occupano le notti anche sul tuo sito | Il nome dell'ospite, i prezzi, i pagamenti, i messaggi: solo «occupato» |
| **Da CasaZen al portale**: tu incolli sul portale il link di CasaZen | Le prenotazioni arrivate dal tuo sito, i soggiorni che inserisci tu e i tuoi blocchi manuali, sempre come «Occupato». Il portale rilegge il link ogni tanto (non subito) e chiude quelle date | Le prenotazioni dei portali (anche quelle che hai trasformato in soggiorno), le date importate dai calendari dei portali, prezzi, nomi, e-mail e note. Restano fuori anche le prenotazioni annullate e le richieste «Paga in struttura» finché non le accetti |

- Per questo CasaZen **non fa da ponte** tra due portali: il link di CasaZen è uno solo per casa e CasaZen non sa quale portale lo sta leggendo, quindi non ci mette le prenotazioni dei portali. Airbnb e Booking.com si parlano solo se li colleghi tu l'uno all'altro ([[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]]).
- Il link di CasaZen mostra solo «Occupato»: mai nomi, e-mail o note.
- Un calendario valido ma senza eventi libera tutte le date importate da quel calendario (le prenotazioni cancellate sul portale liberano le notti). Un file non valido non cambia nulla: le date restano come erano.
- Un evento termina il giorno della partenza: quel giorno resta libero per un nuovo arrivo. Gli eventi annullati non bloccano nulla.

**Limite reale di iCal: la finestra di ritardo.** Tra la prenotazione su un portale e il momento in cui gli altri portali la vedono passa del tempo (CasaZen circa 15 minuti, i portali anche alcune ore). Se due ospiti prenotano la stessa notte in quella finestra, nessuno può impedirlo, nemmeno con i link incrociati. CasaZen rifiuta invece una prenotazione che inserisci tu su notti già occupate. Per ridurre il rischio usa un channel manager.

**Quando un calendario è «da ricontrollare».** In Canali e calendari compare «Da ricontrollare» se l'ultimo tentativo è fallito o se non viene letto da più di 2 ore.

**Perché il tuo channel manager.** Il *channel manager* è un servizio a parte, con il suo account e le sue condizioni di abbonamento, che gestisce annunci, calendari, prenotazioni e prezzi su molti portali e fa da punto unico anche per le date. Collegandolo, CasaZen diventa il punto da cui lavori; non servono i link incrociati tra i portali collegati al tuo channel manager. CasaZen non vede mai la tua password: la inserisci solo sul sito del tuo channel manager e dai il consenso lì.

**Come si ottiene il tuo channel manager in CasaZen.** Questa parte è su attivazione: non si accende da un'impostazione del tuo account, la abilita CasaZen per l'installazione. Se non vedi «Collega i tuoi canali» o le schede del Marketplace per i collegamenti, scrivi all'assistenza di CasaZen (in alto premi **Guida** e scegli «Scrivi all'assistenza») e chiedi di attivare il collegamento con il tuo channel manager. Se il collegamento è gestito dallo staff puoi seguirne l’avanzamento dalla scheda dell’immobile. Se usi il tuo account del tuo channel manager, autorizza CasaZen ad accedere. Consulta «Costo e chi fattura» nelle schede del Marketplace.

**Cosa si sincronizza con il tuo channel manager** (verificato per ogni voce):
| Cosa | Verso | Quando |
|---|---|---|
| Prenotazioni dei portali (nuove, cambiate, cancellate) | Il tuo channel manager → CasaZen | Quando il tuo channel manager le segnala; ogni 6 ore CasaZen ricontrolla ciò che è cambiato; ogni notte alle 02:00 importa le prenotazioni delle case collegate |
| Date occupate (calendario) | Il tuo channel manager → CasaZen | Ogni 15 minuti, per i prossimi 365 giorni. Le notti chiuse diventano blocchi del tuo channel manager nel calendario: non si tolgono da CasaZen, le riapri nel tuo channel manager |
| Prezzi e restrizioni dei giorni | CasaZen → il tuo channel manager | Quando li cambi dal calendario o con «Cambia più giorni» (vedi [[prezzi-tariffe]]); lo stato dell'invio è visibile |
| Testi, foto e dotazioni dell'annuncio | CasaZen → canali | Quando premi «Pubblica» nel passo «Canali» della procedura «Aggiungi immobile» |
| Messaggi degli ospiti | portali ↔ CasaZen | Vedi [[messaggi-recensioni]] |
| Documenti fiscali | Il tuo channel manager → CasaZen | Funzione separata, su attivazione: vedi [[fisco-documenti]] |

Prenotazioni e date che registri tu in CasaZen vengono comunicate al tuo channel manager perché le date si chiudano anche sui portali.

**Il tuo channel manager al posto di iCal.** Quando una casa ha un annuncio confermato sul tuo channel manager e il suo calendario è stato letto una volta, per i canali Airbnb e Booking.com il calendario arriva dal tuo channel manager e CasaZen smette di leggere in automatico il link iCal di quel canale (il link resta, e «Sincronizza ora» funziona ancora). Un calendario del tipo «Altro» non viene mai sostituito. Se scolleghi il tuo channel manager, i link iCal tornano a essere letti.

**Abbinamento: un annuncio, un immobile.** In CasaZen un immobile è una sola unità. Per ogni annuncio del tuo channel manager dici a quale tuo immobile corrisponde e, se l'annuncio ha più camere, quale camera. CasaZen non scrive nulla su un immobile finché non confermi.

**Il Marketplace dei collegamenti.** Il Marketplace ha tre tipi di schede per i collegamenti (i fornitori di servizi sono spiegati in [[marketplace]]):
- **Add-on e ricariche**: un modulo di CasaZen che aggiungi a tutta l'organizzazione e il cui costo si somma all'abbonamento, oppure una ricarica che paghi una volta (vedi [[canali-channel-manager#aggiungere-un-add-on-o-una-ricarica-di-casazen]]).
- **Attiva**: un canale che CasaZen collega al tuo channel manager per te.
- **Apri sito** ti guida nella preparazione dei dati per il servizio esterno. Completa la registrazione sul sito esterno e al ritorno indica se l’hai conclusa.

**Funzioni del tuo channel manager.** Le funzioni della licenza del tuo channel manager non stanno nel Marketplace: le richiedi da **Impostazioni › Canali e calendari**, nella sezione «Funzioni del tuo channel manager», che compare quando il tuo channel manager è collegato. «Prepara richiesta» apre la procedura: controlli il testo e lo invii personalmente. Le funzioni attive restano visibili anche nella scheda «Attivi» del Marketplace.

**Pagina OTA.** Alcune installazioni mostrano anche il modulo «OTA Sync», con configurazioni specifiche per piattaforma. Per gli immobili gestiti tramite il tuo channel manager usa la scheda di attivazione dell’immobile.

**Chi può fare cosa.** Vedere Canali e calendari richiede il permesso di lettura degli immobili. Collegare, sincronizzare, scollegare, copiare o rigenerare il link richiede il permesso di modifica degli immobili: senza, vedi lo stato e nessun pulsante. Collegare il tuo channel manager e attivare canali e funzioni richiede il permesso di gestire i canali (OTA); alcuni passaggi sul suo pannello li può fare solo l'amministratore dell'organizzazione.

## Come fare

### Controllare lo stato dei calendari
1. Apri **Affitti brevi › Impostazioni › Canali e calendari** (solo titolare e amministratori).
2. Le case e i calendari da ricontrollare vengono prima. Ogni riga indica la direzione dello scambio. Per esempio, **Airbnb → CasaZen** riporta l’esito e l’ultimo tentativo di lettura del calendario Airbnb.
3. Con «Da ricontrollare» puoi usare «Controlla link» per aprire la scheda Calendari iCal della casa oppure «Sincronizza ora» per riprovare. «iCal sospeso · gestito dal tuo channel manager» indica che il tuo channel manager ha sostituito la lettura automatica di quel calendario. Vedi [[canali-channel-manager#risolvere-gli-errori-dei-calendari]].
4. Una casa senza calendari mostra «Nessun calendario collegato: le date non si aggiornano da sole» e il pulsante «Collega».
5. Se non hai nessun immobile vedi «Nessun immobile da collegare» e il pulsante «Vai agli immobili».

### Collegare un calendario iCal
Importa in CasaZen le date occupate di un portale. **Ti serve:** il permesso di modifica degli immobili, la casa già creata in CasaZen e l'accesso al tuo account Airbnb, Booking.com (o all'altro portale) per copiare il link del calendario.
1. Sul portale cerca la funzione che **esporta** il calendario dell'annuncio e copia il suo **link iCal**: un indirizzo che comincia con https. Ogni portale lo chiama in modo diverso: «Esporta calendario», «Sincronizza calendari», «Indirizzo segreto iCal». Secondo la guida dentro CasaZen, su Airbnb lo trovi nell'annuncio, in Disponibilità › Sincronizzazione calendari › «Esporta calendario»; su Booking.com, nell'Extranet, in Tariffe e disponibilità, nella sezione per sincronizzare i calendari (i nomi delle voci possono cambiare): scegli di esportare il calendario e copia l'indirizzo iCal che compare. I portali cambiano spesso nomi e posizioni: se non trovi la voce, cerca nel portale «esporta calendario» o «sincronizza calendari». Non usare il link dell'annuncio né quello di importazione.
2. In CasaZen apri **Affitti brevi › Impostazioni › Canali e calendari** e premi «Collega» sulla casa, oppure apri la scheda della casa e la scheda **Calendari iCal**. Se non sai dove trovare il link sul portale, accanto al campo «URL import (HTTPS)» premi il «?» e poi «Apri nel manuale»: si apre questa sezione della guida. La pagina «Come collegare il calendario via iCal», con i passi per Airbnb, Booking.com, VRBO, Google Calendar, Apple Calendar e Outlook, si apre da **Canali e calendari**. Premi il «?» accanto a «Come collegare i portali tra loro», poi «Come trovare il link iCal». Se il collegamento diretto è disattivato, lo stesso aiuto te lo segnala.
3. Nel modulo «Collega un calendario» scegli il «Canale»: Airbnb, Booking.com o Altro.
4. Se vuoi, scrivi un'«Etichetta (facoltativa)», fino a 60 caratteri, per esempio «Airbnb - camera 2». Serve se una casa ha più calendari.
5. Incolla il link in «URL import (HTTPS)». Deve cominciare con https ed essere raggiungibile da internet.
6. Premi «Aggiungi e sincronizza». Vedi «Calendario collegato: la prima sincronizzazione è in corso.».
7. Dopo pochi istanti lo stato diventa «Sincronizzato» e leggi quanti «periodi bloccati importati» ci sono. Le date sono occupate sul tuo sito.

Una casa può avere fino a 10 calendari, ognuno con un link diverso. Se il canale non lo scegli tu, CasaZen lo riconosce dall'indirizzo (Airbnb, Booking.com) o usa «Altro»: è solo una scritta.

> **Attenzione:** questo passo porta le date del portale **dentro CasaZen**, non le porta agli altri portali. Se la casa è su due o più portali, completa anche [[canali-channel-manager#incollare-il-link-di-casazen-sui-portali]] e [[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]].

### Incollare il link di CasaZen sui portali
Serve perché i portali chiudano le date prese su CasaZen (prenotazioni del tuo sito, quelle che inserisci tu e i blocchi manuali). **Ti serve:** il permesso di leggere gli immobili e l'accesso ai portali.
1. Apri la scheda **Calendari iCal** della casa e guarda il riquadro «Link di esportazione per le OTA».
2. Premi l'icona di copia accanto al link. Se la copia non riesce, seleziona il link e copialo a mano. In **Canali e calendari** trovi «Copia il link di CasaZen» nella riga **CasaZen → portali** della casa. Il link è privato. CasaZen non può verificare quando il portale lo legge.
3. Sul portale cerca la funzione che **importa** o sincronizza un calendario esterno e incolla il link, dandogli un nome (per esempio CasaZen). Su **Airbnb**: nell'annuncio apri Disponibilità › Sincronizzazione calendari › Importa calendario; su **Booking.com**: nell'Extranet apri Tariffe e disponibilità, nella sezione per sincronizzare i calendari, e aggiungi un calendario da importare. I nomi sui portali possono cambiare.
4. I portali rileggono il link ogni tanto: le modifiche non compaiono subito.

> **Attenzione:** chi ha il link vede le date occupate. Incollalo solo sui portali che devono leggerle e tienilo riservato.
> **Attenzione:** il link di CasaZen porta ai portali solo ciò che si prenota su CasaZen. Non basta per allineare tra loro Airbnb e Booking.com: serve anche il compito seguente.

### Evitare le doppie prenotazioni tra portali con i calendari iCal
Serve quando la stessa casa è su **due o più portali** (per esempio Airbnb e Booking.com) e non usi il tuo channel manager. CasaZen non passa le prenotazioni da un portale all'altro: devono leggere l'uno il calendario dell'altro. **Ti serve:** la casa già in CasaZen, l'accesso a tutti i portali dove è pubblicata e il permesso di modifica degli immobili.
1. Per ogni portale collega in CasaZen il suo calendario: [[canali-channel-manager#collegare-un-calendario-ical]]. Così le prenotazioni di quel portale chiudono le date sul tuo sito e nel calendario di CasaZen.
2. Per ogni portale incolla il link di CasaZen: [[canali-channel-manager#incollare-il-link-di-casazen-sui-portali]]. Così le prenotazioni del tuo sito e quelle che inserisci tu chiudono le date sui portali.
3. Su **ogni portale** importa anche il calendario degli altri portali. Con Airbnb e Booking.com: sul portale di Booking.com copia il link iCal di esportazione e incollalo su Airbnb (nella stessa funzione di importazione in cui hai incollato il link di CasaZen); poi fai il contrario, copiando il link di esportazione di Airbnb e incollandolo su Booking.com. Con tre portali ognuno importa gli altri due. Il link di esportazione di un portale lo copi come al passo 1 di [[canali-channel-manager#collegare-un-calendario-ical]].
4. Controlla ogni tanto **Canali e calendari**: se vedi «Da ricontrollare» agisci subito.
5. Quando arriva una prenotazione da un portale, nel calendario trovi un blocco: trasformalo in soggiorno per fare il check-in dell'ospite ([[prenotazioni#creare-un-soggiorno-da-un-blocco-di-un-altro-canale]]).

> **Attenzione:** senza il passo 3, una prenotazione di Airbnb non blocca mai le date su Booking.com, e viceversa: rischi due prenotazioni sulla stessa notte.
> **Nota:** anche con tutti i passi resta un ritardo di minuti o ore. Se due ospiti prenotano la stessa notte in quel ritardo, nessuno può impedirlo. Per ridurre il rischio collega il tuo channel manager (su attivazione).

### Sincronizzare un calendario subito
1. In **Canali e calendari** premi «Sincronizza ora» sulla riga, oppure fallo dalla scheda **Calendari iCal** della casa.
2. Il pulsante diventa «Sincronizzazione…» e lo stato «Sincronizzazione in corso». Quando finisce leggi «Sincronizzato».
3. Se premi più volte non parte più di una lettura alla volta.

### Scollegare un calendario
1. Apri la scheda **Calendari iCal** della casa e premi «Scollega» sul calendario.
2. Leggi «Scollegare il calendario?»: le date importate da quel canale tornano subito libere sul tuo sito e nel calendario. Se su quel portale hai ancora prenotazioni, potresti riceverne altre sulle stesse date. Gli altri calendari non cambiano.
3. Premi «Scollega».

È reversibile: puoi collegare di nuovo lo stesso link e le date tornano alla prima lettura.

### Rigenerare il link di esportazione
Ti serve se il link è finito a chi non dovrebbe averlo.
1. Nella scheda **Calendari iCal** premi «Rigenera link».
2. Conferma con «Rigenera». Vedi «Nuovo link creato: aggiornalo su Airbnb e Booking.com.».
3. Incolla il nuovo link su ogni portale dove avevi il vecchio.

> **Attenzione:** il vecchio link smette di funzionare subito. Fino a quando non aggiorni i portali, vedono le date occupate di CasaZen come libere.

### Collegare il tuo channel manager a CasaZen
Apri **Affitti brevi › Immobili › Attivazione** e seleziona l’appartamento. Se la funzione è assente, in **Guida** scegli «Scrivi all’assistenza».

1. **Individua l’immobile.** Se è già in CasaZen, usa la scheda esistente, anche se il suo annuncio è già su Booking.com o Airbnb. Crea una scheda CasaZen solo se l’immobile manca.
2. **Collega la struttura del tuo channel manager.** Se lo staff gestisce l’associazione, segui la preparazione dell’appartamento. CasaZen verifica automaticamente via API le strutture che crea sul tuo channel manager. Per ogni ID controlla l’accesso, la licenza e la camera. Se gestisci un tuo account del tuo channel manager, autorizza CasaZen, controlla gli annunci trovati e conferma l’abbinamento con l’immobile. Se ci sono più camere, scegli quella corrispondente.
3. **Controlla lo stato dell’appartamento.** Quando l’associazione attende la licenza, la scheda mostra l’ultima verifica di accesso e, se disponibili, il piano, la scadenza, il limite di camere e il numero di camere trovate. Lo staff verifica con il tuo channel manager che la licenza consenta di proseguire. Se il tuo channel manager rifiuta l’accesso, lo staff controlla il passaggio interrotto. Se serve un nuovo consenso per l’agenzia, il super admin sceglie **Autorizza l’accesso alle strutture** nella console CasaZen. Su il tuo channel manager serve un utente finale con accesso a tutte le strutture dell’agenzia. Se compare «Solo gli utenti finali…», chiedi al referente del tuo channel manager quale profilo usare. Dopo il consenso CasaZen riprende la verifica. Nel frattempo puoi proseguire con un appartamento già collegato.
4. **Aspetta «Collegamento completato».** La struttura è collegata quando CasaZen e il tuo channel manager sono sincronizzati. Nei «Passi del collegamento» CasaZen collega struttura e camera, invia la disponibilità (per le strutture preparate da CasaZen) e importa le prenotazioni del tuo channel manager. Le prenotazioni dirette future già presenti in CasaZen vengono inviate al tuo channel manager al momento del collegamento. Non devi fare nulla: finché i passi non sono completati la scheda mostra «Collegamento in corso».
5. **Configura i canali OTA.** A collegamento completato, nella sezione «Canali OTA» della scheda di attivazione apri il canale, per esempio Booking.com, e premi «Collega». CasaZen usa la struttura collegata per configurare il canale tramite il tuo channel manager. Se il canale richiede un consenso esterno, segui l’indicazione e torna alla procedura. Ogni canale ha il proprio esito. Vedi [[canali-channel-manager#attivare-un-canale-dal-marketplace]].

### Abbinare gli annunci ai tuoi immobili
1. Nel passo «Abbinamento» ogni annuncio ha una proposta di CasaZen («Proponiamo») o dice «Non abbiamo trovato un immobile uguale in CasaZen».
2. Per ogni annuncio scegli una sola cosa in «Cosa vuoi fare con …?»: «Conferma questo immobile», «Scegli un altro immobile», «Importa come nuovo immobile», «Non è un mio immobile» oppure «Lo faccio dopo».
3. Se l’annuncio ha più camere puoi scegliere direttamente la camera accanto alla casa proposta. La scelta seleziona anche la proposta. Controlla indirizzo e capienza, poi conferma nel riepilogo. Per gli annunci già abbinati, «Aggiorna stato iCal» rilegge lo stato dei calendari delle case visibili. Fino alla prima lettura riuscita dal tuo channel manager rimane attiva la lettura iCal. Solo i portali sostituiti passano al tuo channel manager.
4. Per le proposte chiare puoi premere «Conferma le proposte chiare» in una volta sola.
5. Un immobile corrisponde a un solo annuncio: se lo scegli due volte CasaZen te lo segnala.
6. Prosegui con «Controlla e conferma» e poi «Conferma e concludi».

Cosa succede: «Importa come nuovo immobile» crea la casa solo in CasaZen, inattiva e da controllare; sui canali non crea nulla. «Non è un mio immobile» lo esclude e non te lo propone più (puoi ripensarci). «Lo faccio dopo» lascia l'annuncio da confermare: finché non lo confermi, CasaZen non scrive su quell'immobile.

### Attivare un canale dal Marketplace
Su attivazione. Serve che il tuo channel manager sia collegato e che gli immobili siano già abbinati.
1. Nel Marketplace premi «Attiva» accanto al canale. Si apre «Attiva …» con «Salva ed esci» a ogni passo.
2. **Immobili.** Scegli gli immobili da collegare. Quelli non ancora collegati al tuo channel manager sono elencati come «Non ancora collegati», con il link «Collega gli immobili».
3. **Accesso.** CasaZen ti chiede solo ciò che serve a quel canale: nome utente e password (usati una sola volta, CasaZen non li conserva e valgono per tutti gli immobili scelti), oppure l'identificativo dell'immobile sul canale, oppure il consenso sul pannello del tuo channel manager. Il consenso sul pannello lo dà l'amministratore dell'organizzazione; dopo premi «Controlla di nuovo». Se non serve altro leggi «Per collegare … non serve altro: puoi andare avanti».
4. **Collegamento.** CasaZen crea il collegamento nel tuo channel manager, un immobile alla volta: «In attesa», «Collego…», «Collegato». Se un immobile non va, leggi il motivo e premi «Correggi i dati di accesso» o «Riprova».
5. **Importazione.** CasaZen legge tramite il tuo channel manager le camere disponibili sul canale.
6. **Camere.** Per ogni camera del canale scegli la camera corrispondente o «Non collegare questa camera». Le camere che non si possono gestire da CasaZen restano fuori. Premi «Salva e continua».
7. **Attivazione.** Rileggi il riepilogo e premi «Attiva …». Dopo l’abbinamento, CasaZen completa le operazioni previste per il portale, comprese prenotazioni ed eventuale calendario, e controlla l’esito.
8. Il risultato è «Attivazione completata», «Attivazione quasi completata» o «Non siamo riusciti ad attivare», con «Correggi» per le case da sistemare. CasaZen controlla il collegamento ogni 30 minuti e, se qualcosa non va, te lo segnala in «Da fare».

### Richiedere una funzione del tuo channel manager
Su attivazione. Alcune funzioni non le accende CasaZen: fanno parte della licenza del tuo channel manager e le chiedi tu.
1. Apri **Impostazioni › Canali e calendari** e, nella sezione «Funzioni del tuo channel manager», premi «Prepara richiesta» accanto alla funzione. Il primo passo dice cosa fa, per chi è e quanto costa (se il prezzo non è noto lo dice, e ricorda che lo fattura il tuo channel manager).
2. Non devi scegliere un immobile: la richiesta vale per tutti gli immobili collegati al tuo channel manager.
3. Nel passo «Richiesta» CasaZen prepara il testo da mandare al tuo channel manager. Premi «Copia il testo» e invialo tu.
4. Poi premi «Ho fatto la richiesta». La funzione risulta «Richiesta» sugli immobili collegati che non ce l'hanno ancora, finché non compare nella licenza. Il risultato elenca gli immobili per cui è stata registrata, quelli dove è già attiva, quelli non collegati al tuo channel manager (con il link per collegarli) e quelli rimasti da richiedere perché le risposte si sono interrotte. CasaZen controlla la licenza ogni giorno: quando il modulo compare, la funzione diventa «Attiva».

Se la licenza mostra già la funzione attiva su un immobile, quell'immobile non viene toccato. Se una funzione non risulta più nella licenza, passa a «Da correggere» e puoi chiederla di nuovo con lo stesso testo.

### Aggiungere un add-on o una ricarica di CasaZen
Gli add-on si attivano per tutta l'organizzazione. Il prezzo può dipendere dal numero di immobili. Servono un abbonamento attivo e il permesso di gestire la fatturazione. Ricavi e CRM sono disponibili da Pro. I moduli fiscali sono disponibili anche su Starter. Trovi limiti e prezzi in [[account-team-piano]].
1. Apri il Marketplace e, in «Add-on e ricariche», trova la scheda dell'add-on: mostra lo stato («Attivo» o «Non attivo»), il costo mensile (quota fissa e quota per immobile, oppure per organizzazione o per partita IVA) e, se non si può acquistare, il motivo.
2. Premi «Aggiungi all'abbonamento» (con l'offerta Base il pulsante è «Attiva»). Per «Invio fatture allo SDI» indichi quante partite IVA coprire; se il modulo è già attivo, «Aumenta le partite IVA» ne aggiunge altre. Prima di confermare vedi il riepilogo del costo.
3. Il costo mensile si somma al tuo abbonamento; per il periodo in corso paghi la parte proporzionale ai giorni rimasti, addebitata nella prossima fattura. L'importo è IVA esclusa.
4. Al termine l'add-on risulta «Attivo» e le sue funzioni sono subito disponibili. La quota per immobile segue il numero dei tuoi immobili e si aggiorna da sola ogni giorno.

Il gruppo compare a ogni organizzazione che ha add-on da acquistare o già attivi, anche con un contratto precedente all’offerta Base: in quel caso vedi i moduli del tuo contratto. **Ricariche.** Chi gestisce la fatturazione trova, sotto i moduli, «Ricariche»: «Ricarica AI» aggiunge token al credito AI del mese, «Più fatture SDI» aggiunge fatture alla partita IVA che scegli fino a fine mese. Sono disponibili solo con il modulo corrispondente attivo; senza, la scheda dice quale modulo attivare. Se il tuo contratto non ha una quota mensile di fatture SDI, la scheda mostra gli invii del mese e dice che non serve una ricarica; se la ricarica AI non è ancora disponibile per il tuo contratto, la scheda lo dice. Quantità e prezzo sono scritti sul pulsante. La ricarica si paga una volta con Stripe; dopo il pagamento torni alla pagina di fatturazione, dove vedi il credito aggiornato.

Per togliere un add-on usa il portale di fatturazione. Con il piano Agency Base gli add-on si gestiscono dalla fatturazione o con l'assistenza.

### Attivare un servizio esterno
Un servizio esterno è offerto da un'azienda esterna, non un fornitore CasaZen. Serve il permesso di gestire i canali.
1. Nel Marketplace premi «Apri sito» accanto al servizio esterno. Il primo passo, «Cosa serve», elenca i dati della tua casa che il servizio esterno potrebbe chiederti (nome, indirizzo, città, CAP, camere da letto, bagni, ospiti, CIN) con il pulsante «Copia» e la lista di cosa scegliere e autorizzare sul suo sito.
2. Nel passo «Sito del servizio» premi «Vai al sito di …» (sul telefono «Vai al sito del servizio»). Il sito si apre nella stessa scheda; CasaZen non invia nulla al servizio esterno: i dati li copi tu.
3. Fai l'attivazione sul sito del servizio esterno, poi torna in CasaZen (con «Indietro» del browser o riaprendo l'app: riprendi da dove eri).
4. Nel passo «Bentornato» rispondi a «Hai completato l'attivazione su …?» con «Sì, l'ho completata», scegliendo il giorno in cui l'hai fatta («Quando l'hai fatta?», oggi o prima). Se non hai finito scegli «Non ancora: salva ed esci».
5. Vedi «… risulta attivo»: «Dichiarato da te il …» oppure «Verificato: il collegamento lo mostra attivo».

Quello che imposti resta sul sito del servizio esterno: CasaZen non lo cambia. Se un giorno lo spegni lì, dillo in CasaZen e smetterà di mostrarlo come attivo.

### Usare la pagina OTA
1. Se CasaZen ha abilitato il modulo, apri **Affitti brevi › Impostazioni › OTA**. Le funzioni disponibili dipendono dalla piattaforma.
2. Per vedere quali portali sono collegati alla struttura del tuo channel manager e attivarli, apri **Immobili › Attivazione** e seleziona l’immobile.

### Risolvere gli errori dei calendari
1. Apri il calendario collegato e leggi il messaggio di errore.
2. Cerca il messaggio nella tabella e segui le indicazioni della colonna **Cosa fare**.
3. Dopo la correzione controlla la data dell’ultima sincronizzazione riuscita.

| Cosa vedi | Cosa significa | Cosa fare |
|---|---|---|
| «L'indirizzo del calendario non è valido: usa un link https pubblico» | Il link non comincia con https o non è pubblico | Copia di nuovo il link iCal dal portale |
| «Non è stato possibile scaricare il calendario» | Il link non risponde o non è corretto | Controlla che il link sia giusto e non scaduto; se l'hai rigenerato sul portale, incolla quello nuovo |
| «Il link non restituisce un calendario iCal valido» | Il link porta a un'altra pagina (per esempio un accesso) | Usa il link di esportazione iCal, non la pagina dell'annuncio |
| «Il calendario è troppo grande per essere importato» | File troppo grande | Chiedi al portale un calendario più corto |
| «La sincronizzazione del calendario non è riuscita: verrà ritentata automaticamente» | Errore momentaneo | Aspetta o premi «Sincronizza ora»; se dura, scollega e ricollega |
| «Questo calendario è già collegato alla proprietà» | Lo stesso link è già in elenco | Non serve aggiungerlo di nuovo |
| «Hai già collegato il numero massimo di calendari» | Limite di 10 per casa | Scollega un calendario che non usi |
| «L'etichetta del calendario può contenere al massimo 60 caratteri» | Etichetta troppo lunga o con a capo | Accorciala |
| Le date non si aggiornano | Calendario «Da ricontrollare» o link cambiato | Premi «Sincronizza ora»; controlla l'errore sulla riga |
| Una prenotazione dal portale non compare | iCal porta solo le date | Cerca il blocco nel calendario e trasformalo in soggiorno: vedi [[prenotazioni]] |
| Una prenotazione di Airbnb non chiude le date su Booking.com (o il contrario) | CasaZen non fa da ponte tra i portali | Fai leggere a ogni portale il calendario degli altri: [[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]] |
| Una modifica a prezzo o restrizioni risulta «Non inviata» | Il tuo channel manager non l'ha accettata | Premi «Riprova ora» sulla riga; finché non va, il tuo channel manager non ha quella modifica |
| «La camera non ha una licenza attiva nel tuo channel manager» | Manca la licenza della camera | Attivala nel tuo channel manager, poi riprova |
| «Il tuo channel manager non ha accettato l'accesso di CasaZen: ricollega l'account e riprova» | Il consenso non vale più | Rifai «Collegare il tuo channel manager a CasaZen» |
| «Il tuo channel manager ha quasi esaurito le richieste consentite» | Limite di richieste del tuo channel manager | Non fare nulla: l'invio riprende da solo più tardi |

## Flussi completi

### Flusso: calendari allineati con iCal
1. Aggiungi l'immobile e attivalo ([[immobili#aggiungere-un-immobile-con-la-procedura-guidata]]).
2. Per ogni portale copi il link iCal di esportazione e lo incolli in CasaZen ([[canali-channel-manager#collegare-un-calendario-ical]]).
3. CasaZen legge i calendari circa ogni 15 minuti: le date importate occupano le notti sul tuo sito ([[sito-prenotazione]]).
4. Copi il link di CasaZen e lo incolli su ogni portale ([[canali-channel-manager#incollare-il-link-di-casazen-sui-portali]]).
5. Su ogni portale incolli anche il link di esportazione degli altri portali: Booking.com su Airbnb e Airbnb su Booking.com ([[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]]). Senza questo passo i portali non si vedono tra loro.
6. Controlli ogni tanto «Canali e calendari»: se vedi «Da ricontrollare» agisci subito.
7. Quando arriva una prenotazione da un portale, nel calendario trovi un blocco: trasformalo in soggiorno per fare il check-in dell'ospite ([[prenotazioni]], [[ospiti-checkin]]).

### Flusso: dai calendari iCal al tuo channel manager
1. Colleghi il tuo channel manager ([[canali-channel-manager#collegare-il-tuo-channel-manager-a-casazen]]) e abbini gli annunci agli immobili.
2. CasaZen legge il calendario del tuo channel manager e, per Airbnb e Booking.com, non legge più i link iCal di quei canali.
3. Togli dal portale il link iCal di CasaZen, come ti dice il riepilogo.
4. Da qui prezzi e restrizioni cambiati in CasaZen partono anche verso il tuo channel manager ([[prezzi-tariffe#cambiare-prezzo-e-regole-di-piu-giorni-e-immobili]]).

## Regole e limiti
- Frequenza: CasaZen legge i calendari iCal circa ogni 15 minuti; un calendario si segnala «da ricontrollare» dopo 2 ore senza letture riuscite. I portali leggono il link di CasaZen con i loro tempi.
- Al massimo 10 calendari per immobile, ognuno con un link diverso. Il link deve essere https e pubblico.
- Un calendario scollegato libera subito le sue date; gli altri calendari non cambiano.
- Il link di esportazione di CasaZen contiene solo prenotazioni del tuo sito, soggiorni inseriti da te e blocchi manuali; non contiene prenotazioni dai portali né date importate. Mostra solo «Occupato».
- CasaZen non fa da ponte tra i portali: con i soli calendari iCal serve il collegamento incrociato fatto sui portali.
- Un file non valido lascia le date com'erano; un calendario valido ma vuoto le libera.
- Con il tuo channel manager: calendario letto ogni 15 minuti per 365 giorni; le notti chiuse nel tuo channel manager sono blocchi che non si tolgono da CasaZen.
- Un canale iCal «Altro» non viene mai sostituito dal tuo channel manager.
- Le funzioni del tuo channel manager sono su attivazione e dipendono dalla tua licenza e dal tuo piano con il tuo channel manager (prezzi e condizioni li vedi nelle schede del Marketplace: «Costo e chi fattura»).
- Le credenziali dei portali le inserisci solo sul tuo channel manager o sul portale; in CasaZen l'accesso di un canale (nome utente e password) viene usato una volta e non conservato.

## Domande frequenti

### Come evito le doppie prenotazioni tra Airbnb e Booking.com?
Con i calendari iCal: collega in CasaZen il calendario di ogni portale, incolla su ogni portale il link di CasaZen e, su Airbnb, importa anche il link di esportazione di Booking.com (e su Booking.com quello di Airbnb): CasaZen non fa da ponte tra i due portali. Resta un ritardo di minuti o ore; per ridurlo usa un channel manager (su attivazione). Passi: [[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]].

### Cosa significa iCal? E cosa vuol dire channel manager?
iCal è il link a un calendario che un portale ti dà: contiene solo le date occupate, non nomi né prezzi. Un channel manager è un programma che tiene allineati prezzi, date e prenotazioni su tutti i portali; CasaZen si collega al tuo channel manager (su attivazione).

### Devo scegliere tra iCal e il tuo channel manager? Quale uso?
Per cominciare bastano i calendari iCal. Il tuo channel manager serve se vuoi gestire da un solo punto prezzi, date e prenotazioni complete su più portali: è un servizio a parte, con il suo abbonamento, e in CasaZen è su attivazione. Puoi usare prima iCal e passare al tuo channel manager dopo ([[canali-channel-manager#flusso-dai-calendari-ical-al-tuo-channel-manager]]).

### Le prenotazioni dei portali arrivano con il nome dell'ospite?
Con iCal no: arrivano solo come date occupate, senza nome, prezzi e messaggi. Per gestire l'ospite trasforma il blocco in soggiorno ([[prenotazioni#creare-un-soggiorno-da-un-blocco-di-un-altro-canale]]). Con il tuo channel manager arrivano le prenotazioni complete.

### Perché Airbnb non vede le prenotazioni di Booking.com?
Perché CasaZen non fa da ponte: il link di esportazione non contiene le date importate. Incolla su Airbnb anche il link di esportazione di Booking.com, e viceversa ([[canali-channel-manager#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical]]).

### Quanto ci mette un portale a vedere una mia prenotazione?
Dipende dal portale: rilegge il link ogni tanto, spesso dopo alcune ore. Il tuo calendario in CasaZen si aggiorna subito.

### I prezzi che imposto in CasaZen arrivano su Airbnb e Booking.com?
Con i soli calendari iCal no: ai portali passano solo le date occupate e i prezzi li imposti ancora sui portali. Con il tuo channel manager prezzi e restrizioni dei giorni che cambi in CasaZen partono verso il tuo channel manager ([[prezzi-tariffe]]).

### Cosa succede se rigenero il link?
Il vecchio smette di funzionare subito. Aggiorna tutti i portali.

### Posso usare sia iCal sia il tuo channel manager?
Sì: finché il tuo channel manager non ha letto il calendario CasaZen continua con iCal; poi per Airbnb e Booking.com il calendario arriva dal tuo channel manager.

### Perché non vedo «Collega i tuoi canali» o il Marketplace dei canali?
Sono funzioni su attivazione: compaiono solo se CasaZen le ha attivate. Scrivi all'assistenza di CasaZen: in alto premi **Guida** e scegli «Scrivi all'assistenza», e chiedi di attivare il collegamento con il tuo channel manager. Se usi un tuo account del tuo channel manager, tieni pronto l’accesso per autorizzare CasaZen. Per le strutture gestite dallo staff segui lo stato dell’immobile in Attivazione.

### Perché «Attiva» mi chiede di collegare prima il tuo channel manager?
Perché i canali si collegano tramite il tuo channel manager: senza collegamento non c'è nulla a cui agganciarli. Premi «Collega il tuo channel manager».

## Glossario
- **iCal**: file di calendario che un portale pubblica con un link; porta solo le date occupate.
- **Link di esportazione**: il link che CasaZen ti dà e che incolli nei portali.
- **Blocco**: periodo occupato importato da un calendario o chiuso da te.
- **Doppia prenotazione** (overbooking): due prenotazioni sulla stessa notte, perché due portali non si sono parlati in tempo.
- **Channel manager**: il servizio che gestisce annunci, prenotazioni, calendari e prezzi su più portali.
- **Abbinamento**: scelta di quale immobile di CasaZen corrisponde a un annuncio.
- **OTA**: portale di prenotazione online (Airbnb, Booking.com, Expedia…).

## Vedi anche
- [[immobili]]: aggiungere e attivare una casa; la scheda «Calendari iCal».
- [[prezzi-tariffe]]: prezzi e restrizioni che CasaZen invia al tuo channel manager.
- [[prenotazioni]]: calendario, blocchi e soggiorni creati dalle date dei portali.
- [[messaggi-recensioni]]: messaggi e recensioni dei portali.
- [[marketplace]]: fornitori di servizi per la tua casa.
- [[fisco-documenti]]: documenti fiscali, anche quelli emessi dal tuo channel manager.
