---
id: area-fornitore
titolo: Area Fornitori, richieste, agenda, servizi e incassi
menu: Area fornitore
sezione: Fornitori e marketplace
ordine: 71
riassunto: Come un fornitore (pulizie, idraulico, elettricista…) attiva il profilo, riceve e accetta le richieste dei gestori, tiene l'agenda, scrive servizi e prezzi, conosce i suoi clienti e si fa pagare.
chi: [fornitore]
dove: Area Fornitori (Dashboard, Richieste, Disponibilità, Servizi e prezzi, Clienti, Fatture, Marketplace, Assistente AI, Impostazioni, Profilo)
parole_chiave: [fornitore, marketplace, add-on, ricariche, ricarica AI, più fatture SDI, registrarsi, iscrizione, invito, senza invito, attivazione, primo lavoro, richieste, preventivo, accettare, rifiutare, riserva, agenda, orari, iCal, servizi e prezzi, clienti, incassi, commissione, Stripe, partita IVA, verificato, profilo, ragione sociale, termini di servizio, fatture, XML, abbonamento, SDI, note di credito, piani, sito autonomo, widget, domini autorizzati, assistente AI, scadenziario, prova del lavoro, lista delle cose da fare, foto prima e dopo, foto finali, foto all'arrivo, noleggio, escursioni, segnalazione, torno a sistemare, valutazione AI, revisione di una persona, rispondi entro, contestazione in valutazione, colazione]
copre: [/app/supplier/ai, /app/supplier/dashboard, /app/supplier/inbox, /app/supplier/inbox/:id, /app/supplier/availability, /app/supplier/calendar, /app/supplier/services, /app/supplier/services/new, /app/supplier/services/:id, /app/supplier/clients, /app/supplier/settings, /app/supplier/earnings, /app/supplier/profile, /app/supplier/help/ical, /app/supplier/activation, /register, /register/claim, /app/supplier/invoices, /app/supplier/marketplace, /app/admin/service-disputes (non-utente)]
stato: disponibile
fonte_codice: [frontend/src/features/supplier/supplier-dashboard-page.tsx, frontend/src/features/supplier/supplier-inbox-page.tsx, frontend/src/features/supplier/supplier-request-detail-page.tsx, frontend/src/features/supplier/requests/request-parts.tsx, frontend/src/features/supplier/requests/use-request-actions.tsx, frontend/src/features/supplier/supplier-availability-page.tsx, frontend/src/features/supplier/supplier-calendar-sync-page.tsx, frontend/src/features/supplier/ical-help-page.tsx, frontend/src/features/supplier/services/supplier-services-page.tsx, frontend/src/features/supplier/services/supplier-service-wizard-page.tsx, frontend/src/features/supplier/services/supplier-service-detail-page.tsx, frontend/src/features/supplier/clients/supplier-clients-page.tsx, frontend/src/features/supplier/earnings/supplier-earnings-page.tsx, frontend/src/features/supplier/settings/supplier-settings-page.tsx, frontend/src/features/supplier/settings/auto-accept-section.tsx, frontend/src/features/supplier/supplier-profile-page.tsx, frontend/src/features/supplier/supplier-activation-page.tsx, frontend/src/pages/supplier-register-page.tsx, frontend/src/pages/supplier-claim-page.tsx, backend/Casazen.Core/Options/ServiceRequestOptions.cs, backend/Casazen.Core/Options/SupplierPaymentsOptions.cs, backend/Casazen.Core/Entities/Enums/SupplierStatus.cs, frontend/src/features/supplier/showcase/supplier-site-panel.tsx, frontend/src/features/embed/supplier-widget.tsx, frontend/src/features/supplier/settings/supplier-plan-panel.tsx, frontend/src/features/supplier/marketplace/supplier-marketplace-page.tsx, frontend/src/features/supplier/invoicing/supplier-deadlines.tsx, frontend/src/features/admin/admin-service-disputes-page.tsx, frontend/src/features/supplier/requests/work-proof-section.tsx, backend/Casazen.Core/ServiceRequests/WorkChecklist.cs]
---

## In breve

Nella scheda della richiesta seleziona la data per aprire l’agenda di quel giorno. In «Servizi e ordini ospiti» trovi prima le richieste che attendono una tua risposta. Controlla chi deve agire e verifica il pagamento prima di iniziare. «Altri ordini» raccoglie gli ordini senza attività in corso.
L'**area Fornitori** è lo spazio di chi offre servizi alle case dei gestori: pulizie, idraulico, elettricista, manutenzione e altro. Qui attivi il tuo profilo, scegli quando lavori, scrivi i tuoi servizi con i prezzi e rispondi alle richieste che arrivano dai gestori (e, dove è attivo, dai clienti della tua vetrina).

Il giro tipico è: ti registri (con un invito oppure, dove è aperta, da solo: [[area-fornitore#registrarsi-come-fornitore-senza-invito]]), **attivi il profilo** (cinque passi), imposti **orari** e **servizi** e, se vuoi, pubblichi la **vetrina**. Solo così i gestori della tua zona possono scegliere con te un orario libero: l'ordine completo è in [[area-fornitore#ricevere-il-primo-lavoro]]. Ogni richiesta ha un tempo per la risposta: tu accetti, rifiuti o mandi un preventivo. Per gli ordini del marketplace il cliente autorizza il pagamento prima dell’accettazione. A lavoro finito documenti il servizio e premi «Segna come completato».

**Da telefono:** l'area Fornitori si usa anche dal browser del telefono. L'app «CasaZen» per telefono (in arrivo) copre richieste, lavori, foto, pagamento e orari; il resto resta sul sito ([[app-mobile]]).

## Piani, sito e widget

Apri **Impostazioni › Piano** per confrontare i piani e gestire l’abbonamento. I prezzi mensili sono IVA esclusa. Con i pagamenti dentro CasaZen attivi, nella stessa scheda paghi le «Fatture da pagare» dell’abbonamento e salvi o cambi la carta nel modulo sicuro di Stripe, senza passare dal portale; il portale resta per disdire o cambiare piano.

- **Free** è gratuito. Personalizza il profilo e la galleria, pubblica i servizi e condividi il link della vetrina. I clienti possono chiederti un preventivo e acquistare il servizio concordato.
- **Smart** costa 6,90 € e aggiunge il sito autonomo con SEO e la prenotazione di una fascia oraria anche dal tuo sito.
- **Business** costa 12,90 € e comprende 20 documenti mensili, lo scadenziario, i solleciti e il report per il commercialista.
- **Pro** costa 18,90 € e porta a 50 i documenti totali del mese.

### Pubblicare il sito e integrare il calendario

1. Pubblica la vetrina e imposta servizi e disponibilità. Da Smart, apri **Impostazioni › Sito e widget**.
2. Per il sito autonomo seleziona **Pubblica il sito autonomo** e salva. Apri il link per verificare testi, fotografie, stile e servizi della vetrina. Acquisto e rinnovo del dominio personale restano a tuo carico.
3. Per inserire il calendario nel tuo sito, scrivi fino a 10 domini autorizzati, uno per riga. Indica solo il nome, ad esempio `esempio.it` e `www.esempio.it` su righe separate. Le pagine devono usare HTTPS.
4. Premi **Salva impostazioni**, poi **Copia codice**. Incolla il codice HTML nella pagina del sito e conserva il link che apre la pagina del fornitore se il browser blocca il widget.
5. Verifica anche da telefono. Il cliente sceglie servizio e fascia disponibile, poi prosegue su CasaZen per completare la prenotazione, confermare l’email e gestire il pagamento. Sito e widget usano la stessa agenda.

Per disattivare il widget svuota l’elenco dei domini e salva. Se torni a Free, il profilo e il catalogo restano disponibili. Puoi continuare a ricevere richieste dirette e a gestire le pratiche aperte.

### Add-on e ricariche nel Marketplace
Apri **Marketplace** nel menu (al telefono in «Altro»). La pagina raccoglie solo ciò che acquisti da CasaZen, con i prezzi del listino IVA esclusa.

- **AI operativa**: con Smart, Business o Pro premi «Attiva», controlla il nuovo canone del piano con l’AI e prosegui su Stripe. Con Free la scheda dice «Disponibile da Smart» e porta a «Vedi i piani». Se l’AI è già attiva trovi «Apri l'assistente AI».
- **Fatturazione elettronica**: è inclusa in Business e Pro. Se l’hai già, «Apri la fatturazione elettronica» porta a **Impostazioni › Fatturazione**; altrimenti «Scegli Business o Pro» porta ai piani.
- **Ricarica AI** e **Più fatture SDI**: mostrano quanto ti resta nel mese e il pulsante con quantità e prezzo. Prima di pagare confermi l’importo; la ricarica si paga una volta con Stripe. Senza il modulo la scheda dice quale attivare.

I pulsanti di acquisto compaiono a chi può gestire o scegliere il piano; gli altri vedono il motivo. Dopo il pagamento torni alla pagina del piano, dell’assistente AI o della fatturazione, dove vedi lo stato aggiornato.

## Assistente AI

Da Smart puoi attivare **AI operativa** in **Impostazioni → Piano**. In **Impostazioni → Assistente AI** scegli il tipo di testo, la lingua ed eventualmente un servizio o una richiesta. Per un preventivo, indica importi, valuta e condizioni. Evita dati personali e codici di accesso.

Scegli **Genera bozza**, correggi il testo e controlla prezzi e condizioni. Spunta la conferma e usa **Copia testo approvato** per riportarlo nel sito, nella scheda servizio o nel messaggio. La bozza resta nella pagina fino a quando la chiudi. Nessun contenuto viene inviato o pubblicato automaticamente.

Il team condivide 2 milioni di token mensili per 9 € più IVA. Puoi aggiungere un milione di token per 3 € più IVA tramite Stripe. Il saldo si aggiorna alla conferma del pagamento. A fine mese UTC il credito residuo scade, incluse le ricariche. Anche senza credito o con l’assistente indisponibile, restano attivi il sito, le prenotazioni e la gestione manuale.

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Registrazione su invito | Crea il tuo profilo fornitore dal link ricevuto per e-mail | Link dell'invito | fornitore | Disponibile | Registrarsi con un invito |
| Registrazione senza invito | Crea da solo il tuo profilo fornitore, dove la registrazione libera è aperta; altrimenti ti dice come avere un invito | Scelta del profilo › «Fornitore di servizi» | fornitore | Su attivazione | Registrarsi come fornitore senza invito |
| Primo lavoro | L'ordine dei passi dalla registrazione alla prima richiesta | Area Fornitori | fornitore | Disponibile | Ricevere il primo lavoro |
| Collega il tuo profilo | Collega il profilo già registrato al tuo account | Pagina «Collega il tuo profilo fornitore» | fornitore | Disponibile | Registrarsi con un invito |
| Attivazione del profilo | Cinque passi per comparire ai gestori | Attivazione | fornitore | Disponibile | Attivare il profilo |
| Dashboard | Le cose da fare, la giornata e i tuoi numeri | Dashboard | fornitore | Disponibile | Leggere la Dashboard |
| Richieste | Elenco di tutte le richieste con il tempo per rispondere | Richieste | fornitore | Disponibile | Rispondere a una richiesta |
| Accettare, rifiutare, completare | Le azioni su una richiesta | Richieste › apri una richiesta | fornitore | Disponibile | Rispondere a una richiesta |
| Preventivo | Mandi le voci e il totale; il cliente approva o rifiuta | Richiesta › «Invia un preventivo» | fornitore | Disponibile | Inviare un preventivo |
| Risposta a una segnalazione | Rispondi una volta sola alla segnalazione del cliente, anche con un tocco «Torno a sistemare» e con le tue foto; la tua prova è già allegata | Richiesta › riquadro della segnalazione | fornitore | Su attivazione | Rispondere a una segnalazione |
| Accettare come riserva | Dici che prenderesti il lavoro se il primo fornitore non risponde | Richiesta › «Accetta come riserva» | fornitore | Su attivazione | Accettare come riserva |
| Accettazione automatica | Le richieste dei clienti abituali si accettano da sole | Impostazioni › Risposte | fornitore | Disponibile | Accettare in automatico i clienti abituali |
| Agenda e disponibilità | Lavori, impegni, ferie e giorni chiusi, a giorno, settimana o mese | Disponibilità | fornitore | Disponibile | Impostare gli orari di lavoro |
| Calendario iCal | Collega il tuo calendario: gli impegni occupano posti nelle fasce interessate | Impostazioni › Calendario | fornitore | Disponibile | Collegare il calendario iCal |
| Guida iCal | Come trovare il link iCal su Airbnb, Booking.com, Google, Apple, Outlook | Guida iCal | fornitore | Disponibile | Collegare il calendario iCal |
| Servizi e prezzi | Il tuo listino: nome, prezzo, durata, giorni e foto | Servizi e prezzi | fornitore | Disponibile | Creare un servizio |
| Clienti | Chi ti ha chiesto un lavoro, con lo storico | Clienti | fornitore | Disponibile | Consultare i clienti |
| Incassi | Lordo, commissione e netto di ogni lavoro pagato online | Impostazioni › Incassi | fornitore | Su attivazione | Controllare gli incassi |
| Conto per i pagamenti | Colleghi il conto Stripe su cui ricevere i pagamenti | Impostazioni › Pagamenti | fornitore | Su attivazione | Collegare il conto per i pagamenti |
| Ricordare un pagamento | Mandi al cliente un nuovo link di pagamento | Richiesta › «Ricorda il pagamento» | fornitore | Su attivazione | Farsi pagare un lavoro |
| Incasso fuori da CasaZen | Solo per incarichi di fiducia con pagamento manuale | Richiesta › «Ho incassato fuori da CasaZen» | fornitore | Disponibile | Farsi pagare un lavoro |
| Profilo | Dati dell'attività, presentazione, zona, orari e foto | Profilo | fornitore | Disponibile | Aggiornare il profilo |
| Vetrina | La tua pagina pubblica | Vetrina | fornitore | Disponibile | Vedi [[vetrina-fornitore]] |

## Come funziona

### La nuova versione del portale
Quando la nuova versione del portale è attiva per il tuo account, cambiano nomi e posizioni, non le funzioni:

- nel menu **Oggi** sostituisce Dashboard e mostra prima «Da fare», poi «Oggi e prossimi giorni»; sui lavori in corso trovi **Completa**, sulle richieste da rispondere **Rispondi**;
- **Incassi e fatture** riunisce le schede **Incassi** (se i pagamenti online sono attivi) e **Fatture**; una riga degli incassi apre la richiesta nel pannello laterale, e **Nuova fattura** si compila in un pannello laterale;
- **Impostazioni** ha un menu a gruppi (Attività: Profilo e foto, Calendari; Richieste e soldi: Risposte alle richieste, Pagamenti online, Fatturazione elettronica; Piano e sito: Piano, Sito e widget, Assistente AI) e una ricerca che riconosce anche i sinonimi; su telefono è un elenco e ogni sezione si apre a schermo intero. Un pallino sulla voce indica che manca ancora un passo dell'attivazione;
- la **Guida iCal** non è più nel menu: la trovi dentro **Impostazioni › Calendari**, con «Apri a pagina intera»;
- in **Disponibilità** la settimana è una griglia per ora con la legenda; a destra vedi i tuoi orari in sola lettura e lo stato del calendario collegato. **Modifica gli orari** apre un pannello con il numero delle modifiche non salvate, **Annulla** e **Salva orari**. Un lavoro si apre nel pannello della richiesta, senza lasciare l'agenda;
- in alto a destra vedi il nome dell'attività e il piano; **Fatturazione** è nel menu del tuo profilo;
- la pagina **Vetrina** porta anche a **Impostazioni › Sito e widget**.


### Attivo, in attesa, sospeso
Il tuo profilo ha tre stati:
- **In attesa**: il profilo esiste ma non hai finito l'attivazione. I gestori **non** ti vedono.
- **Attivo**: hai completato l'attivazione e accettato i Termini di Servizio. Compari nella ricerca dei gestori («Visibile ai host nella ricerca»).
- **Sospeso**: uno staff di CasaZen ha sospeso l'account. Non ricevi nuove richieste e non puoi accettare, completare o rifiutare quelle esistenti. Per riattivarlo scrivi all'assistenza di CasaZen: in alto premi **Guida** e scegli «Scrivi all'assistenza» ([[per-iniziare#assistenza-come-scrivere-a-casazen]]).

Se CasaZen aggiorna i **Termini di Servizio**, compare un avviso «Accetta la nuova versione dei Termini di Servizio»: finché non accetti non puoi accettare, completare o rifiutare incarichi.

### Come arrivano le richieste
Le richieste arrivano da due strade:
- da un **gestore** CasaZen, che ti sceglie tra i fornitori della sua zona. Nell'elenco vedi «Host di CasaZen» come provenienza;
- da un **cliente della tua vetrina** («Dal tuo sito»), dove è attiva la prenotazione online (vedi [[vetrina-fornitore]]).

**Prima di accettare** vedi: tipo di lavoro, urgenza, giorno e orario, il comune («Indirizzo dopo che accetti») e il prezzo. Una richiesta **senza immobile** (un'escursione, una consegna, un evento) mostra al posto del comune il luogo scritto dal gestore, oppure «Senza immobile» se non ne ha scritto uno. **Dopo che accetti** vedi l'indirizzo completo e i contatti del cliente (nome, telefono, e-mail). Con i clienti si comunica dentro CasaZen: orari e importi si concordano con i pulsanti della richiesta. Se la richiesta è chiusa, i dati del cliente non sono più disponibili.

### Il tempo per rispondere
Ogni richiesta ha un tempo limite, scritto nella richiesta («Rispondi entro le 14:30»). Per impostazione predefinita un gestore aspetta **due ore**; se ha chiesto anche ad altri fornitori di riserva, il fornitore scelto ha **un'ora**. Dove l'annullamento automatico è attivo ([[per-iniziare#cosa-significa-su-attivazione]]: lo accende CasaZen), passato il tempo CasaZen annulla la richiesta e avvisa te e il gestore («Nessuno ha risposto in tempo»); dove non è attivo, la richiesta resta aperta finché non rispondi o il gestore non la annulla. In ogni caso il gestore sta aspettando: rispondi appena puoi. La risposta più rapida migliora il tuo «Tempo di risposta» (lo vedi in Dashboard e i gestori lo vedono sulla tua scheda come «Risponde in genere entro…»).

### Gli stati di una richiesta, dal tuo punto di vista
| Stato | Cosa fai tu |
|---|---|
| **Richiesto** («Da rispondere») | Accetti, rifiuti o mandi un preventivo |
| **In attesa del cliente** | Hai proposto un altro orario o inviato un preventivo: aspetti la risposta |
| **Preso in carico** («Programmate») | Fai il lavoro all'orario indicato |
| **In corso** | Stai lavorando: quando finisci, segni «Completato» |
| **Completato** («Da incassare») | Il cliente può segnalare un problema prima del rilascio del pagamento online |
| **Pagato** | Fine: non devi fare altro |
| **Rifiutato** / **Annullato** («Archivio») | Chiusa: se avevi un orario in agenda, torna libero |

In ogni richiesta il riquadro **«Adesso»** ti dice cosa fare e a chi tocca («Tocca a te»/«Il cliente»).

### Il preventivo
Per i servizi «Su preventivo» (o quando vuoi proporre un altro prezzo o un altro orario) puoi mandare un **preventivo**: delle voci con importo (da € 0,01 a € 100.000, totale massimo € 100.000), una nota e, se vuoi, un altro orario. Il cliente vede le voci e il totale e li **approva o rifiuta**; solo se li approva il lavoro è accettato a quel prezzo. L'orario proposto **non è riservato** finché il cliente non accetta. Finché il cliente non risponde puoi **modificare** o **ritirare** il preventivo (il cliente, se ritiri, non riceve nessun messaggio e la richiesta torna «da rispondere»). Se il cliente non risponde, il preventivo scade («Il cliente non ha risposto al preventivo in tempo»).

Per un ordine del marketplace concorda il totale **prima dell’accettazione**. Se cambia il prezzo, invia un preventivo e attendi l’autorizzazione del cliente su Stripe.

### Fornitore di riserva
> **Su attivazione.** Dove le riserve sono attive, un gestore può mandare la stessa richiesta a te e ad altri, indicando chi è il fornitore scelto.

Se sei una **riserva** lo vedi nella richiesta («Sei una riserva per questa richiesta»). Il fornitore scelto ha tempo fino a una certa ora. Tu puoi dire subito che prenderesti il lavoro con **«Accetta come riserva»**: la prima riserva che accetta chiude la gara (le altre non possono più accettare) e **il suo orario viene riservato in agenda**. Se il fornitore scelto accetta, il tuo orario torna libero e **non c'è nessuna penalità**. Se non accetta in tempo il lavoro passa a te e ti avvisiamo: solo allora vedi indirizzo e contatti. Se il tuo orario non è più libero quando il lavoro passa a te, la richiesta si chiude per te.

### Accettazione automatica dei clienti abituali
In **Impostazioni › Risposte** puoi attivare «Accetta in automatico i clienti abituali». Funziona così:
- vale per i gestori con cui hai già preso **almeno 3 lavori** (quelli annullati non contano): la prima richiesta accettata in automatico è la quarta;
- vale per i servizi **con un prezzo** e solo se l'orario scelto è **libero nella tua agenda**; non vale per i servizi su preventivo né per i clienti privati della vetrina;
- vale anche per le **pulizie al check-out** che un gestore ti manda in automatico, se ti ha tra i **fornitori di fiducia** di quell'immobile: al prezzo concordato con lui e solo se l'orario è **dentro i tuoi orari e libero** (niente ferie, giorni chiusi, altri lavori o pause in mezzo, e non oltre i lavori del giorno). Qui non servono i 3 lavori e non conta il preavviso minimo; se l'orario è già passato o non è libero, la richiesta ti arriva da accettare come sempre;
- ti avvisiamo ogni volta che una richiesta viene accettata da sola;
- puoi **annullare il lavoro** dalla richiesta, indicando un motivo, fino a quando non lo avvii.

### L'agenda e il calendario
La pagina **Disponibilità** («Agenda e disponibilità») mostra i tuoi lavori e i tuoi impegni a **giorno, settimana o mese** (su telefono parte dal giorno). I clienti possono prenotare solo quando sei libero. Gli orari di lavoro sono **fasce** (fino a tre al giorno, in ora di Roma: per una pausa pranzo ne servono due). **Senza orari non risultano slot**: i gestori non trovano nessun orario libero. Puoi **chiudere un giorno** («Chiudi questo giorno») e riaprirlo («Riapri questo giorno»).

CasaZen controlla i lavori dei prossimi 30 giorni e ti segnala quelli con un orario da sistemare: cade in un'ora che hai bloccato, nelle ferie o in un giorno di riposo, è fuori dai tuoi orari, si sovrappone a un altro lavoro o a un impegno del tuo calendario, la pausa tra due lavori è troppo corta, supera il massimo di lavori al giorno. Ogni caso ha il suo suggerimento («Sposta il lavoro a un altro orario»…) e il «Primo orario libero».

### Il calendario iCal
CasaZen importa gli impegni dal calendario collegato ogni 15 minuti. Un impegno occupato riduce i posti disponibili nelle ore interessate. Per gli eventi segnati «Disponibile» controlla le richieste di conferma. Puoi anche abbonarti al calendario di CasaZen da Google Calendar, Outlook o Apple Calendar. La frequenza di aggiornamento in questa direzione dipende dal servizio esterno.

### La valuta in cui lavori
Nel **Profilo** scegli la valuta in cui lavori: **euro (EUR)** o **franco svizzero (CHF)**. Prezzi, preventivi, pagamenti e commissioni sono in quella valuta e **nulla viene convertito**: ricevi richieste solo per gli immobili che usano la stessa valuta, e i gestori vedono il tuo profilo solo per quegli immobili. La valuta si cambia solo quando non hai richieste o ordini aperti; i lavori già chiusi restano nella valuta in cui li hai fatti.

### Come ti paga CasaZen
Apri la richiesta: una barra dice dove sono i soldi del cliente, cioè quanto ricevi tu, quanto è tornato al cliente e la garanzia, che resta a CasaZen. Sotto trovi i movimenti, con il riferimento del trasferimento sul tuo conto Stripe.
- **Ordini del marketplace**. Il cliente autorizza il totale su Stripe. All’accettazione viene addebitato l’importo. CasaZen trattiene i fondi fino alla fine del periodo per le contestazioni. Se nessuno segnala problemi, il compenso viene trasferito automaticamente al fornitore. In caso di contestazione il trasferimento resta sospeso fino alla decisione dello staff CasaZen. Lo staff esamina la contestazione in un’area riservata e può disporre un rimborso totale o parziale.
- **Incarichi di fiducia con pagamento manuale**. Solo quando la richiesta prevede questa modalità puoi registrare un pagamento ricevuto fuori da CasaZen. Gli ordini del marketplace non consentono di passare all’incasso manuale.

Gli stati del pagamento online che leggi nella richiesta: «Richiesto al cliente», «Importo bloccato sulla carta del cliente», «Pagato dal cliente: CasaZen trattiene i fondi…», «Pagamento rilasciato», «In elaborazione», «Rimborsato» o «Rimborsato in parte», «In contestazione», «Il trasferimento non è ancora riuscito: CasaZen riprova», «In verifica da CasaZen».

### Le tue fatture

Alla fine dell’attivazione puoi scegliere di aprire **Impostazioni › Fatturazione**. La scelta apre la configurazione senza acquisti. Salva i dati fiscali dell’emittente italiano e verifica la partita IVA. Senza il modulo puoi scaricare l’XML delle fatture dei servizi e gestire l’invio allo SDI e la conservazione con il tuo servizio.

Con **Free e Smart** puoi esportare gli XML disponibili. Per inviare da CasaZen scegli **Business** con 20 documenti al mese a 12,90 € oppure **Pro** con 50 documenti al mese a 18,90 €. Il canone del piano comprende una partita IVA. I prezzi sono IVA esclusa. Se ti servono altri 50 documenti, la ricarica da 12,90 € vale fino a fine mese, secondo il calendario italiano.

Quando il servizio è disponibile, controlla il piano e completa il pagamento su Stripe. Attendi la conferma in CasaZen. Conferma la delega e collega la partita IVA. In questa stessa pagina puoi controllare i consumi, acquistare una ricarica o revocare la delega. La revoca lascia attivo l’abbonamento. Per gestirlo apri **Gestisci abbonamento** e prosegui su Stripe.

Nel menu trovi **Fatture** con tutti i piani e **Impostazioni** in fondo. Apri **Richieste** e seleziona un lavoro pagato. In **Fatturazione** controlla numero, importo e stato della fattura collegata. Usa **Scarica XML** quando disponibile. Se il documento è scartato e l’invio è abilitato, correggi i dati consentiti e conferma il nuovo invio. Se manca il documento, verifica l’archivio prima di emettere un’altra fattura.

Con il modulo attivo, in **Servizi CasaZen** segui i documenti degli ordini. In **Fatture libere** puoi fatturare anche senza un ordine. Premi **Nuova fattura**, inserisci cliente, indirizzo e recapito, poi data e righe. Verifica imponibile, IVA, bollo e totale nell’anteprima. Conferma l’invio solo dopo aver verificato il documento. Le simulazioni in ambiente di prova non hanno valore fiscale.

Controlla gli esiti e correggi gli eventuali scarti. Per una fattura libera consegnata puoi scegliere **Crea nota di credito**. Gestisci la conservazione a norma con il tuo servizio. La consegna allo SDI da sola non attesta la conservazione.

Con **Business** e **Pro**, in **Fatture › Scadenziario pagamenti** apri **Filtri** e scegli il **Mese di riferimento** per controllare le scadenze. Per un pagamento scaduto premi **Invia sollecito** e conferma. Con **Filtri › Scarica CSV per il commercialista** ottieni il report del mese selezionato.

### La commissione
Quando è attiva la fatturazione elettronica di CasaZen, in **Impostazioni › Pagamenti** puoi completare indirizzo e recapito SDI. Ragione sociale e partita IVA vengono dal profilo del fornitore. In **Impostazioni › Incassi** trovi l’XML delle commissioni emesse da CasaZen dopo la chiusura del mese, per valuta. Se sei anche gestore, gli abbonamenti dell’organizzazione sono in **Account › Abbonamento CasaZen**. I documenti che rilasci agli ospiti vanno caricati nel singolo ordine.

Per i clienti acquisiti direttamente dal profilo, dal sito o dal widget la commissione CasaZen è **0%**, anche con Free. Sul **marketplace** CasaZen aggiunge il **10%** al compenso concordato. Per un servizio da 200 €, il cliente paga 220 €. Al fornitore spettano 200 € e a CasaZen 20 €. Il beneficiario sostiene separatamente i costi di pagamento. Il fornitore fattura la vendita al cliente, al gestore o all’host che ha acquistato il servizio. CasaZen fattura al fornitore solo la propria commissione.

### La prova del lavoro
> **Su attivazione.**

La richiesta arriva con una **lista di cose da fare** adatta alla categoria (per le pulizie: stanze, bagni, cucina, letti, asciugamani e kit, rifiuti, chiusura), più i punti che ha aggiunto il cliente. Prima di accettare la leggi nel riquadro «Cosa ti chiede il cliente»: i punti del cliente sono segnati «dal cliente» e una riga dice quali foto dovrai mandare per chiudere il lavoro (per esempio «1 foto all’arrivo e 2 foto del lavoro finito»). Indirizzo, note e contatti del cliente li vedi dopo aver accettato. Durante il lavoro, dal telefono vedi solo i passi del tuo lavoro, e un contatore in alto dice cosa manca:

- **lavori sul posto** (pulizie, manutenzione, idraulico, elettricista, giardinaggio): **«Com’era all’arrivo»** (almeno **1 foto**, prima di iniziare), **«Cosa hai fatto»** (tocchi ogni voce per spuntarla: si salva subito, con l’ora) e **«Lavoro finito»** (almeno **2 foto** scattate dopo l’inizio);
- **lavanderia e biancheria**: la lista e almeno **1 foto della consegna**;
- **colazione**: la lista (colazione consegnata, tutto quanto ordinato, allergie e richieste rispettate) e **1 foto della colazione**, senza persone;
- **noleggio**: la lista e almeno **2 foto del mezzo** alla consegna, che valgono anche per i danni alla riconsegna;
- **eventi**: la lista e almeno **1 foto dell’allestimento**;
- **check-in ed escursioni**: solo la lista, con l’ora; niente foto degli ospiti. Se una voce non si può fare, lasciala aperta e scrivi il motivo nel resoconto. Puoi caricare fino a 12 foto per lavoro. Il cliente vede la lista spuntata e le foto prima e dopo: è la tua prova se ci sono contestazioni.

### Segnalazioni dei clienti
> **Su attivazione**, solo per i pagamenti fatti online.

Se il cliente, il gestore o CasaZen segnalano un problema (lavoro non fatto, incompleto, non come descritto, qualità non attesa, altro motivo) vedi una **segnalazione** nella richiesta. Il pagamento resta **trattenuto da CasaZen**. Hai il tempo indicato nella richiesta (di norma **6 ore**) per rispondere, **una volta sola**, in testo semplice, scrivendo i fatti (cosa hai fatto, quando, cosa è successo): la richiesta dice fino a che ora hai tempo. Se non rispondi, decide comunque CasaZen; puoi rispondere anche dopo, finché CasaZen non ha deciso.

**Su attivazione** la segnalazione dice anche cosa chiede il cliente («Chiede: …») e mostra le sue foto; sotto trovi «La tua prova, già allegata», con la lista e i suoi orari e le tue foto all’arrivo e finali. Puoi rispondere con un tocco, «Torno a sistemare», anche senza scrivere nulla, e aggiungere fino a 3 foto con «Aggiungi una foto». Se proponi di tornare, il cliente risponde: con «Il cliente ha accettato che tu torni: concorda l’orario nei messaggi» concordate l’orario nei messaggi; con «Il cliente preferisce che decida CasaZen» decide lo staff. Accettare non chiude la segnalazione: resta aperta finché il cliente la ritira o CasaZen decide.

Con i pagamenti online attivi, la voce di menu **Contestazioni** raccoglie tutte le segnalazioni sui tuoi lavori. Filtra per «Da rispondere», «In valutazione» e «Chiuse»: il numero nel menu conta quelle a cui devi ancora rispondere. Ogni riga dice entro quando rispondere e il compenso: fermo durante la valutazione, poi pagato, pagato in parte o non pagato. «Rispondi» apre il pannello della richiesta.

Nell’elenco **Richieste** un’etichetta accanto allo stato mostra «Rispondi entro …» finché devi rispondere e «In valutazione» mentre decide CasaZen. Finché la segnalazione è aperta, la richiesta si aggiorna da sola ogni minuto.

**Su attivazione** una prima valutazione dell’AI legge la segnalazione, la tua risposta e i fatti della prova (non vede le foto né i dati di pagamento). Quando decide da sola lo dice, con i motivi e la data in cui la decisione diventa definitiva: fino ad allora puoi premere «Chiedi che la riveda una persona», e decide lo staff di CasaZen. Dopo la richiesta la segnalazione dice entro quando decide una persona: se non decide entro allora vale la decisione dell’AI (se l’AI non aveva deciso, il cliente riceve il rimborso completo). Il pulsante compare ogni volta che la segnalazione lo consente, anche senza la valutazione dell’AI. Le foto aggiunte dopo la decisione dell’AI le vede chi la rivede, ma non cambiano la decisione. La segnalazione si chiude **entro il termine indicato** (di norma 24 ore dall'apertura): se a quel punto CasaZen non ha deciso, è risolta **a favore del cliente**, che riceve il rimborso. Esiti: «Risolta a tuo favore» (il pagamento non viene rimborsato), «Risolta a favore del cliente» (con rimborso totale o parziale) o «Ritirata dal cliente». Un esito a favore del cliente può pesare sulla tua posizione di fornitore. Se nessuno segna il lavoro come completato e l'orario previsto è passato, CasaZen può aprire la segnalazione da solo.

### Dove sono i dati del cliente
Telefono ed e-mail del cliente li vedi solo **dopo che accetti** («Il contatto compare dopo che hai preso un lavoro di questo cliente»). I tuoi dati: il telefono e l'e-mail del tuo profilo li vedono i gestori che aprono la tua scheda nel Marketplace (sezione «Contatti»); l'indirizzo e i contatti del cliente, invece, li vedi tu solo dopo che accetti.

## Come fare

### Registrarsi con un invito
**Ti serve:** il link dell'invito (arriva per e-mail, ha una scadenza e si usa una sola volta) e l'indirizzo e-mail a cui è arrivato. Va bene dal computer o dal telefono.
1. Apri il link dell'**invito** che ti è arrivato per e-mail. La pagina mostra «Invito per [tua e-mail]», il comune e fino a quando vale («Valido fino al…», ora italiana).
2. Premi «Crea account e accetta l'invito». Se hai già un account con la stessa e-mail, premi «Ho già un account: accedi».
3. L'e-mail dell'account deve essere **quella dell'invito**: se sei entrato con un'altra, la pagina te lo dice («Accedi con l'email invitata»).
4. Finita la registrazione si apre l'**attivazione del profilo** ([[area-fornitore#attivare-il-profilo]]).

Se il link non funziona (invito scaduto, già usato o annullato) la pagina lo dice: serve un nuovo invito, chiedilo a chi te lo aveva mandato. Se non hai nessun invito, vedi «Registrarsi come fornitore senza invito».

> **Se hai già registrato il profilo con la stessa e-mail** e crei l'account dopo, la pagina «Collega il tuo profilo fornitore» lo collega: usa «Crea account» o «Ho già un account: accedi» con **la stessa e-mail**. Se l'e-mail non è verificata, apri il link che ti abbiamo inviato e poi premi «Riprova».

### Registrarsi come fornitore senza invito
**Ti serve:** un indirizzo e-mail a cui hai accesso, il nome della tua attività (o il tuo, se lavori in proprio), un numero di telefono e il comune principale in cui lavori. Va bene dal computer o dal telefono.

> **Attenzione:** il sito pubblico di CasaZen dice che per ora l'accesso è solo su invito e non ha un pulsante di registrazione. La registrazione libera dei fornitori c'è solo dove CasaZen l'ha aperta (su attivazione: [[per-iniziare#cosa-significa-su-attivazione]]). Se la pagina «Registrazione fornitore» dice «Registrazione su invito», è chiusa: usa la strada B o la strada C.

**Strada A: registrazione libera (dove è aperta)**
1. Crea il tuo account CasaZen ([[per-iniziare#creare-il-tuo-account-e-la-tua-attivita]]) e, nella scelta del profilo, premi «Fornitore di servizi»: si apre la pagina «Registrazione fornitore». Se l'account c'è già, la stessa scelta compare nella domanda «Offri servizi agli host (pulizie, manutenzione, check-in…)?» con «Registra la tua attività come fornitore».
2. Se leggi «Registrazione su invito» («Al momento i fornitori entrano in CasaZen solo su invito…»), la registrazione libera è chiusa: passa alla strada B o C.
3. Compila «Email», «Comune» (cercalo e scegli dall'elenco), «Nome attività / Ragione sociale» e «Telefono». Premi «Completa la registrazione».
4. Compare «Registrazione completata». Premi «Crea il tuo account» con **la stessa e-mail** oppure, se l'account ce l'hai già, «Ho già un account: accedi»: il profilo si collega al tuo account.
5. Si apre l'attivazione del profilo ([[area-fornitore#attivare-il-profilo]]). Finché non la completi i gestori non ti vedono.

**Strada B: chiedi l'invito a un gestore.** Se lavori già per un gestore che usa CasaZen, chiedigli di invitarti con la tua e-mail. Può farlo solo se la sua organizzazione ha «Fornitori fidati» ([[marketplace#invitare-un-fornitore-di-fiducia]]). Ti arriva un'e-mail con il link: poi segui «Registrarsi con un invito».

**Strada C: chiedi l'invito a CasaZen.** Sul sito pubblico di CasaZen (anche nella pagina «Per i fornitori») premi «Richiedi un invito»: si apre un'e-mail già compilata, con oggetto «Richiesta di invito a CasaZen». Inviala tu: da sola non parte nulla. Il pulsante c'è solo se il sito ha un indirizzo di contatto. Quanto tempo impiega CasaZen a risponderti non è scritto nell'app. Altri dettagli: [[per-iniziare#ottenere-un-invito-a-casazen]].

### Ricevere il primo lavoro
**Ti serve:** l'accesso come fornitore (vedi sopra), i dati della tua attività, i comuni e le categorie in cui lavori, i tuoi orari e il prezzo dei servizi che offri. Per farti pagare dentro CasaZen serve anche un conto bancario (IBAN). Lo stesso ordine vale dal telefono e dal computer.
1. **Registrati**: [[area-fornitore#registrarsi-con-un-invito]] oppure [[area-fornitore#registrarsi-come-fornitore-senza-invito]].
2. **Attiva il profilo** (cinque passi): [[area-fornitore#attivare-il-profilo]]. Da qui il tuo profilo è attivo, ma non basta.
3. **Imposta gli orari di lavoro**: [[area-fornitore#impostare-gli-orari-di-lavoro]]. Senza orari il gestore non trova nessun orario libero da scegliere.
4. **Crea e pubblica almeno un servizio con il prezzo**: [[area-fornitore#creare-un-servizio]]. È il servizio che il gestore sceglie nella richiesta.
5. Facoltativo: collega il tuo calendario ([[area-fornitore#collegare-il-calendario-ical]]), perché i tuoi impegni chiudano le ore.
6. Facoltativo: pubblica la vetrina, una pagina da condividere con i clienti ([[vetrina-fornitore#creare-e-pubblicare-la-vetrina]]).
7. Dove i pagamenti online sono attivi: collega il conto per i pagamenti ([[area-fornitore#collegare-il-conto-per-i-pagamenti]]).
8. Aspetta una richiesta. Quando un gestore ti sceglie arriva un avviso e la trovi in **Richieste › Da rispondere**, con l'ora entro cui rispondere ([[area-fornitore#rispondere-a-una-richiesta]]).

Se dopo qualche giorno non arriva nulla, controlla «Perché i gestori non mi trovano?» nelle domande frequenti.
### Attivare il profilo
**Ti serve:** la ragione sociale (o il tuo nome), un numero di telefono, il comune e le categorie in cui lavori e due righe su di te; facoltative le prime foto e la partita IVA (serve per il «Verificato»). Ci vogliono pochi minuti e i progressi si salvano.
1. Apri **Attivazione** (si apre da solo dopo la registrazione). Vedi «Passo 1 di 5». I progressi si salvano: puoi interrompere e riprendere.
2. **«Dati dell'attività»** («Chi sei?»): ragione sociale, telefono (con il prefisso se non italiano) e, se vuoi, la partita IVA.
3. **«Servizi e comuni»**: scegli almeno una **categoria di servizio** e la tua **zona di lavoro**. Puoi scegliere uno o più comuni dall’elenco ufficiale. Quando le zone estese sono attive, puoi anche scegliere una regione intera o indicare un comune e un raggio in chilometri. Chi offre un servizio in tutta la Toscana compare anche a Firenze.
4. **«Vetrina e foto»**: aggiungi le prime foto (puoi farlo anche dopo).
5. **«Presentazione»**: scrivi chi sei e cosa fai. Lo leggono i gestori quando ti scelgono.
6. **«Termini e attivazione»**: leggi i Termini di Servizio, spunta «Accetto i Termini di Servizio di CasaZen…» e premi «Attiva profilo».
7. Compare «Profilo fornitore attivato: da ora gli host possono trovarti».

> **Non hai ancora finito:** per ricevere richieste vere imposta gli orari di lavoro ([[area-fornitore#impostare-gli-orari-di-lavoro]]) e crea il primo servizio con il prezzo ([[area-fornitore#creare-un-servizio]]). Senza, il gestore non trova nessun orario libero da scegliere.

Se manca qualcosa, nel riepilogo «Prima di attivare» leggi cosa: la ragione sociale, un telefono valido, almeno una categoria, una zona di lavoro, la descrizione, i Termini; con «Vai al passo…» ci torni.

### Leggere la Dashboard
1. Apri **Dashboard**: in alto il saluto, poi il riquadro «Per cominciare» finché non hai fatto i primi passi (orari, primo servizio, profilo, vetrina, prima richiesta), con «Configura il tuo profilo» e «Passo X di 5».
2. **«Oggi e prossimi giorni»**: i lavori e le richieste da rispondere. Dalla riga puoi «Accetta» o accettare come riserva.
3. **«Da fare»**: richieste da rispondere, pagamenti in ritardo («Vedi i lavori da incassare»), eventi del calendario da confermare. Se non c'è niente: «Tutto in ordine».
4. **«I tuoi numeri»**: «Lavori completati», «Incassi netti», «Accettate» e «Tempo di risposta», per «Questo mese», «Ultimi 30 giorni» o «Ultimi 3 mesi», con il confronto con il periodo prima.

### Rispondere a una richiesta
1. Apri **Richieste**. L'elenco si apre su «Da rispondere». Le altre schede sono «In attesa del cliente», «Programmate», «Da incassare», «Archivio» e «Tutte».
2. Il pulsante in alto «Rispondi alla più urgente» apre la prima. Puoi anche cercare («Cerca servizio, comune o cliente») e filtrare per servizio, comune, provenienza e giorno del lavoro.
   Ogni riga ha l'icona del tipo di servizio e le iniziali del cliente; la provenienza è «Dal tuo sito» oppure «Host di CasaZen», con il marchio di CasaZen.
3. Apri la richiesta. Leggi «Il lavoro» (servizio, urgenza, note, immobile, soggiorno) e quando. Se la prova del lavoro è attiva, il riquadro «Cosa ti chiede il cliente» mostra la lista da spuntare e le foto da mandare.
4. Scegli:
   - **«Accetta»**: il lavoro è tuo; ora vedi indirizzo e contatti. Se il servizio è su preventivo, «Accetta senza preventivo» lo prende senza voci;
   - **«Rifiuta»**: scrivi il motivo (massimo 500 caratteri): il cliente lo legge e può scegliere un altro fornitore;
   - **«Invia un preventivo»** (vedi sotto).
5. Dopo la fine prevista del lavoro, inserisci un resoconto di almeno 10 lettere o cifre oppure, quando previsto, una foto. Se la richiesta ha la lista della prova del lavoro, spunta tutte le voci e carica le foto richieste per il tuo tipo di lavoro: il resoconto serve solo per le voci rimaste aperte ([[area-fornitore#la-prova-del-lavoro]]). Premi **«Segna come completato»**. Il cliente può verificare il lavoro e segnalare un problema.
6. Per annullare un lavoro già accettato usa **«Annulla il lavoro»** e scrivi il motivo: il cliente è avvisato e il tuo orario torna libero.

Per accettare **più richieste insieme**, nella scheda «Da rispondere» spunta le righe e premi «Accetta le selezionate»: le accetti **così come sono**, con il giorno e l'ora indicati. Le richieste che non si possono accettare (per esempio perché si sovrappongono a un lavoro già accettato) restano «da rispondere» e CasaZen te lo dice, con il motivo. Le richieste come riserva e quelle che vanno risposte con un'offerta non entrano nella scelta multipla.

Dopo un **rifiuto** la richiesta è chiusa («Hai rifiutato la richiesta»); dopo un'**accettazione** puoi solo annullare il lavoro.

### Inviare un preventivo
1. Apri la richiesta e premi «Invia un preventivo».
2. Aggiungi le **voci** («Aggiungi una voce»): una descrizione (per esempio «manodopera») e l'importo (per esempio «80» o «80,50»). Puoi togliere una voce.
3. Scrivi, se vuoi, una **nota per il cliente** (per esempio «il prezzo comprende i materiali»).
4. In «Quando» scegli «Tieni l'orario della richiesta» oppure «Proponi un altro orario» (giorno e ora): l'orario non è riservato finché il cliente non accetta.
5. Premi «Invia il preventivo». Compare «Preventivo inviato al cliente».
6. Per cambiarlo premi «Modifica il preventivo»; per toglierlo «Ritira il preventivo».

### Accettare come riserva
1. Apri la richiesta: dice «Sei una riserva per questa richiesta».
2. Premi «Accetta come riserva». Compare «Fatto: se il fornitore scelto non accetta in tempo, il lavoro può passare a te».
3. Se il fornitore scelto non accetta entro l'ora indicata, il lavoro è tuo e te lo diciamo.

### Accettare in automatico i clienti abituali
1. Apri **Impostazioni › Risposte**.
2. Attiva «Accetta in automatico i clienti abituali».
3. Leggi «Come funziona» (le regole sono sopra). Compare «Salvato.».

### Impostare gli orari di lavoro
1. Apri **Disponibilità**. Se non hai ancora orari compare «Orari di lavoro non impostati» con «Imposta orari».
2. Premi «Imposta orari» (o «Modifica gli orari»). Per ogni giorno scegli l'«Inizio» e la «Fine». Con «Aggiungi una fascia» aggiungi una seconda fascia (per la pausa pranzo); il massimo è tre al giorno. Per un giorno di riposo lascia vuoto («Riposo»).
3. In ogni fascia l'inizio deve venire prima della fine e due fasce non si possono sovrapporre. Imposta da 1 a 10 posti contemporanei per fascia. Per un elettricista può bastare un posto, per un’escursione puoi indicare più pacchetti. Ogni prenotazione occupa un posto e la fascia si chiude quando i posti sono esauriti.
4. Premi «Salva orari». Compare «Orari di lavoro aggiornati».

### Chiudere o riaprire un giorno
1. Apri **Disponibilità** e scegli la vista «Giorno» (o tocca il giorno nel mese).
2. Premi «Chiudi questo giorno»: il giorno risulta «Chiuso da te» e i clienti non lo vedono.
3. Per tornare disponibile premi «Riapri questo giorno».

### Collegare il calendario iCal
1. Apri **Impostazioni › Calendario** («Sincronizzazione Calendario»). Nella sezione «Collega il tuo calendario» (sotto ci sono i loghi dei calendari compatibili: Apple, Outlook, Google Calendar, Airbnb, Booking.com) premi «Incolla link iCal».
2. Nella finestra «Collega feed iCal» incolla il link in «URL feed iCal». Non sai dove trovarlo? Premi «Scopri come fare» (o apri **Guida iCal**): ci sono i passi per Airbnb, Booking.com, VRBO, Google Calendar, Apple Calendar e Outlook.
3. Premi «Salva e sincronizza». Compare «Sincronizzazione avviata: il calendario si aggiorna tra pochi istanti», poi «Feed iCal connesso».
4. Per aggiornare subito premi «Sincronizza ora»; di norma si aggiorna da solo ogni 15 minuti. Con «Modifica» cambi il link. Se la sincronizzazione fallisce vedi «Errore durante la sincronizzazione» con il motivo.
5. Gli eventi segnati «Disponibile» ricompaiono come «Da confermare»: per ognuno scegli «Sono disponibile» (i giorni tornano prenotabili) oppure «Segna occupato». La scelta vale per tutte le date di un evento ricorrente.
6. Per scollegarlo premi «Scollega» e conferma «Scollegare il calendario?»: i giorni e le ore che il calendario aveva chiuso si riaprono ai clienti; i tuoi blocchi e i giorni chiusi a mano restano.

Per vedere gli interventi di CasaZen nell’agenda esterna, attiva l’esportazione iCal, copia il link privato e aggiungilo come abbonamento tramite URL nell’app del calendario. Prima di accettare una prenotazione ravvicinata verifica entrambe le agende. Conserva il link come una password.

In **Disponibilità** controlla l’esito dell’importazione e l’ultima lettura del link di esportazione. Il link comprende interventi aperti, assenze e blocchi manuali, senza nomi né note. «Sincronizza ora» aggiorna gli impegni in entrata. L’app esterna sceglie quando leggere il link. Per confermare che abbia applicato le modifiche, verifica gli eventi nell’app.

### Creare un servizio
1. Apri **Servizi e prezzi** e premi «Aggiungi un servizio» (se non ne hai: «Crea il tuo primo servizio»). Ti guidiamo in quattro passi e la bozza si salva a ogni passo.
2. **«Cosa offri?»**: nome (massimo 60 caratteri, per esempio «Pulizia cambio ospiti»), categoria, una riga che lo spiega (massimo 200 caratteri) e descrizione (massimo 2000). Puoi aggiungere «Cosa è incluso» e «Cosa non è incluso» (una voce per riga).
3. **«Quanto costa?»**: scegli «Prezzo fisso» (una cifra per lavoro), «A ore» (tariffa oraria) o «Su preventivo» (il prezzo lo dici dopo aver visto il lavoro). L'importo va da € 0,01 a € 100.000. Con «I miei prezzi includono l'IVA» lo mostri ai clienti. Con «Aggiungi un supplemento» aggiungi voci (per esempio per ogni bagno in più), fino a 10.
4. **«Quanto dura e quando lo offri?»**: la durata di solito (serve a mostrare solo gli orari in cui ci sei), il preavviso minimo e i giorni in cui lo offri. Ogni prenotazione arriva come richiesta e la confermi tu.
5. **«Come lo vedranno i clienti?»**: aggiungi le foto (JPEG, PNG o WebP; la prima è la copertina) e guarda l'anteprima.
6. Premi «Pubblica il servizio», oppure spegni «Pubblica subito» e usa «Salva come bozza».

Un servizio **bozza** lo vedi solo tu; uno **pubblicato** è in elenco; uno **in pausa** non è visibile finché non lo riattivi. La zona in cui lavori è la stessa per tutti i servizi: la cambi una volta sola («Cambia la zona»).

### Modificare un servizio
1. In **Servizi e prezzi** filtra per «Tutti», «Pubblicati», «Bozze» o «In pausa» e premi il servizio.
2. Cambia i campi e premi «Salva le modifiche». Con «Visibile ai clienti» pubblichi o metti in pausa. «Come lo vedono i clienti» mostra l'anteprima.
3. Dal menu della riga trovi anche «Duplica», «Metti in pausa»/«Riattiva» e «Elimina».
4. «Elimina» chiede conferma: il servizio non si può ripristinare e i clienti non lo vedono più; **le richieste già ricevute restano dove sono**.

### Consultare i clienti
1. Apri **Clienti**. I filtri sono «Tutti», «Host», «Privati», «Nuovi» (non hai ancora preso nessun loro lavoro) e «Abituali» (almeno 3 lavori presi).
2. Cerca per nome. Apri un cliente per vedere il contatto (solo dopo che hai preso un suo lavoro), i «Lavori presi», gli «Ultimi lavori», il «Prossimo» lavoro e, dove sono attivi i pagamenti online, «Pagato».
3. «Le sue richieste» apre le richieste di quel cliente; «I suoi incassi» i suoi pagamenti.

### Collegare il conto per i pagamenti
> **Su attivazione:** finché i pagamenti online non sono attivi leggi «I pagamenti online non sono ancora attivi».

**Ti serve:** i dati della tua attività (ragione sociale e, se ce l'hai, partita IVA), un documento d'identità e l'IBAN del conto su cui vuoi ricevere i soldi. L'elenco preciso e i tempi di verifica li decide Stripe, il servizio che gestisce i pagamenti. Puoi fermarti e riprendere più tardi.
1. Apri **Impostazioni › Pagamenti**. Leggi lo stato: «Collega il conto per ricevere i pagamenti online».
2. Premi «Collega il conto»: ti porta su **Stripe**, dove inserisci i dati della tua attività e il conto su cui ricevere i soldi. CasaZen non vede né conserva i tuoi dati bancari.
3. Tornando, lo stato può essere «Stripe sta verificando i tuoi dati» (premi «Controlla di nuovo») o «Manca ancora qualcosa» (premi «Riprendi la configurazione»; se il link è scaduto ne ottieni uno nuovo).
4. Quando è attivo vedi «Puoi ricevere pagamenti online» e il pulsante «Apri la dashboard di Stripe».
5. La scheda «Dati per la fattura» mostra ragione sociale e partita IVA: per cambiarli usa «Modifica nel profilo».

### Controllare gli incassi
> **Su attivazione.**

1. Apri **Impostazioni › Incassi**. Sopra l'elenco: «Pagati questo mese», «Da incassare» e «Commissione di CasaZen questo mese».
2. Filtra per periodo («Questo mese», «Mese scorso», «Quest'anno», «Tutto il periodo») e per stato («Tutti», «Da incassare», «In ritardo», «Pagati»).
3. Ogni riga mostra Lavoro, Lordo, Commissione, Netto e Stato («Pagato», «Da incassare», «In ritardo di N giorni», «Rimborsato»…).
4. Premi «Scarica il riepilogo» per il file del periodo.

### Farsi pagare un lavoro
1. Apri la richiesta e verifica il metodo e lo stato del pagamento. Per gli ordini del marketplace attendi l’autorizzazione del cliente su Stripe prima di accettare.
2. Terminato il servizio, documenta il lavoro e segna la richiesta come completata. Segui il trasferimento nella sezione **Incassi**. Se il cliente apre una segnalazione, rispondi nella richiesta.
3. Solo per un incarico di fiducia con **pagamento manuale**, dopo aver ricevuto il denaro premi «Ho incassato fuori da CasaZen» e conferma «Registra l’incasso».

L'incasso registrato fuori **non si può annullare**: il cliente riceve un avviso e il lavoro risulta pagato; CasaZen non trattiene commissione.

### Rispondere a una segnalazione
> **Su attivazione.**
1. Apri la richiesta con la segnalazione: leggi fino a che ora hai tempo, «Cosa ha scritto…», il motivo e, se compaiono, cosa chiede il cliente e le sue foto.
2. Controlla «La tua prova, già allegata»: la lista con gli orari e le tue foto sono già nella segnalazione.
3. Se torni a sistemare, premi «Torno a sistemare»: la risposta parte subito, insieme a quello che hai già scritto in «La tua risposta».
4. Altrimenti scrivi la tua risposta in «La tua risposta» (solo fatti: cosa hai fatto, quando e cosa è successo) e, se vuoi, premi «Aggiungi una foto» (fino a 3).
5. Premi «Invia la risposta». Compare «Risposta inviata». Puoi rispondere **una sola volta**; finché non c’è una decisione il pagamento resta trattenuto da CasaZen.
6. Se compare la valutazione dell’AI e non sei d’accordo, premi «Chiedi che la riveda una persona» prima della data indicata.
7. Se hai proposto di tornare, la richiesta mostra la risposta del cliente: se accetta, concordate l’orario nei messaggi.

### Aggiornare il profilo
1. Apri **Profilo**. In alto trovi lo stato («Il tuo profilo è attivo» o «Imposta i tuoi orari di lavoro»).
2. Cambia «Dati dell'attività» (ragione sociale, telefono, partita IVA), la «Presentazione», «Servizi e zona», gli orari e le «Foto del tuo lavoro» (JPEG, PNG o WebP fino a 5 MB: si salvano appena le carichi o le sposti).
3. Premi «Salva i dati». Compare «Dati salvati».

L'e-mail dell'account non si cambia da qui: per cambiarla scrivi all'assistenza di CasaZen ([[per-iniziare#assistenza-come-scrivere-a-casazen]]).

## Flussi completi

### Flusso: dall'invito alla prima richiesta
1. **Il gestore o CasaZen** ti manda l'invito per e-mail (per un fornitore di fiducia vedi [[marketplace#invitare-un-fornitore-di-fiducia]]).
2. **Tu**: apri il link, crei l'account con la stessa e-mail ([[area-fornitore#registrarsi-con-un-invito]]).
3. **Tu**: completi l'attivazione in cinque passi e premi «Attiva profilo» ([[area-fornitore#attivare-il-profilo]]).
4. **Tu**: imposti gli orari ([[area-fornitore#impostare-gli-orari-di-lavoro]]) e crei il primo servizio ([[area-fornitore#creare-un-servizio]]). Senza questi due passi i gestori non trovano un orario libero.
5. **Tu** (facoltativo): pubblichi la vetrina ([[vetrina-fornitore]]).
6. **Un gestore** ti trova nel Marketplace e ti manda una richiesta ([[marketplace#richiedere-un-intervento]]).
7. **Tu**: la trovi in **Richieste › Da rispondere** e rispondi entro l'orario indicato.

### Flusso: dalla richiesta al pagamento
1. Il gestore invia la richiesta sul marketplace e autorizza il totale su Stripe.
2. Accetti il lavoro al prezzo indicato oppure invii un preventivo. Puoi anche rifiutare indicando il motivo.
3. All’accettazione Stripe addebita il totale. CasaZen mostra indirizzo e contatti e inserisce il lavoro in agenda.
4. Dopo la fine dell’intervento aggiungi il giustificativo richiesto e premi «Segna come completato».
5. Durante il periodo di contestazione il gestore può segnalare un problema.
6. Se non ci sono contestazioni, CasaZen trasferisce automaticamente il compenso. Puoi verificarlo in **Incassi**.
7. La richiesta passa a «Pagato».

### Flusso: richiesta su preventivo
1. Arriva una richiesta per un servizio «Su preventivo».
2. **Tu**: premi «Invia un preventivo». Se il cliente ha aggiunto delle foto le trovi in cima. Scrivi le voci e, se serve, proponi un altro orario. Se la funzione è attiva puoi aggiungere fino a 5 foto tue, facoltative: il cliente le vede con il preventivo.
3. Il cliente può rifiutare. Sul marketplace, per accettare autorizza prima il totale su Stripe, poi conferma il preventivo.
4. Esegui il lavoro al prezzo e all’orario accettati. Dopo la fine prevista, aggiungi il resoconto o la prova richiesta e segna il servizio come completato.

## Regole e limiti
- Un profilo **non attivo** non compare ai gestori; uno **sospeso** non riceve né gestisce richieste.
- **Registrazione**: con un invito (si usa una volta sola, con la stessa e-mail con cui è stato mandato); senza invito solo dove CasaZen ha aperto la registrazione libera dei fornitori.
- Il tempo per rispondere è **due ore** per impostazione predefinita; **un'ora** per il fornitore scelto quando ci sono riserve (poi un'altra ora di gara tra le riserve).
- Il motivo del rifiuto o dell'annullamento è visibile al cliente: massimo 500 caratteri.
- Una **riserva** non ha penalità se il primo fornitore accetta.
- **Accettazione automatica**: dal quarto lavoro con lo stesso gestore, solo per servizi con prezzo e orario libero; per le pulizie al check-out dei gestori che ti hanno tra i fornitori di fiducia dell'immobile, al prezzo concordato e con l'orario libero nella tua agenda.
- **Preventivo**: importi da € 0,01 a € 100.000 (totale massimo € 100.000); il cliente deve approvarlo.
- **Ordini del marketplace**. Per modificare il prezzo invia un preventivo prima dell’accettazione.
- **Servizio**: nome fino a 60 caratteri, riga fino a 200, descrizione fino a 2000; supplementi fino a 10; il numero massimo di servizi è limitato (se lo raggiungi, elimina un servizio).
- **Orari**: fino a tre fasce al giorno, ora di Roma.
- **iCal**: aggiornamento ogni 15 minuti.
- **Promemoria di pagamento**: uno al giorno per richiesta.
- **Segnalazione**: di norma 6 ore per rispondere (la richiesta indica il termine in vigore), una sola risposta; di norma chiusa entro 24 ore, e senza decisione è risolta a favore del cliente, che riceve al massimo il prezzo del servizio.
- **Pagamenti online**: dove sono attivi; sotto 0,50 (nella tua valuta) non si pagano online.
- I dati del cliente (indirizzo, telefono, e-mail) si vedono **dopo** l'accettazione.

## Domande frequenti

### Perché i gestori non mi trovano?
Controlla che il profilo sia **Attivo**, di aver scelto una **zona di lavoro** e una **categoria**, di avere **orari di lavoro** e almeno un servizio **pubblicato**. Senza orari non ci sono slot liberi.

### Posso rifiutare una richiesta?
Sì, con «Rifiuta» e il motivo. Il cliente lo legge e può scegliere un altro fornitore.

### Cosa succede se non rispondo in tempo?
La richiesta può passare a una riserva (dove attive) oppure, dove l'annullamento automatico è attivo, essere annullata da CasaZen («Nessuno ha risposto in tempo»). L'ordine in cui i gestori ti vedono tiene conto di affidabilità e disponibilità: rispondere in tempo ti aiuta.

### Perché non vedo l'indirizzo del cliente?
Lo vedi solo dopo che accetti la richiesta.

### Quanto trattiene CasaZen?
La commissione è dello **0%** per i clienti diretti. Sul marketplace equivale al **10%** del compenso concordato e viene aggiunta al prezzo del servizio. Trovi il dettaglio in **Incassi**.

### Posso cambiare l'e-mail del mio account?
Non da qui: scrivi all'assistenza di CasaZen ([[per-iniziare#assistenza-come-scrivere-a-casazen]]).

### Sono un fornitore e non ho un invito: come mi iscrivo?
Hai tre strade, spiegate in [[area-fornitore#registrarsi-come-fornitore-senza-invito]]: la registrazione libera (dove CasaZen l'ha aperta), l'invito di un gestore che usa «Fornitori fidati» oppure la richiesta a CasaZen con «Richiedi un invito» sul sito pubblico.

### Iscriversi come fornitore costa?
Registrazione e attivazione del profilo sono gratuite. In **Impostazioni › Piano** puoi scegliere se passare a un piano a pagamento.

### Cos'è «Verificato» e come lo ottengo?
È un segno che i gestori vedono sulla tua scheda nel Marketplace. Compare da solo quando il tuo profilo è **attivo** e nel profilo hai scritto la **partita IVA**: per averlo completa l'attivazione ([[area-fornitore#attivare-il-profilo]]) e scrivi la partita IVA in **Profilo › Dati dell'attività**. Non misura la qualità dei tuoi lavori. Nella tua vetrina pubblica, la sezione «Fiducia» mostra «Verificato» solo se in più il conto per i pagamenti è pronto ([[area-fornitore#collegare-il-conto-per-i-pagamenti]]).

### Come tolgo un servizio dalla vetrina?
Mettilo in pausa in **Servizi e prezzi** («Metti in pausa»): i clienti non lo vedono finché non lo riattivi.

## Glossario
- **Richiesta**: una richiesta di lavoro che ricevi da un gestore o da un cliente della vetrina.
- **Preventivo**: voci e totale che proponi prima del lavoro.
- **Riserva**: fornitore che riceve la richiesta insieme al primo e subentra se questo non risponde.
- **Fascia oraria**: un periodo di lavoro in un giorno (inizio e fine).
- **Slot**: un orario libero che il cliente può scegliere.
- **Netto**: quanto ti spetta, dopo la commissione.
- **Trattenuto**: pagamento già pagato dal cliente, tenuto da CasaZen fino al rilascio.
- **Segnalazione**: la comunicazione di un problema su un lavoro pagato online.
- **Ragione sociale**: il nome ufficiale della tua attività (o il tuo nome, se lavori in proprio).
- **Partita IVA**: il numero con cui la tua attività è registrata ai fini fiscali. Qui è facoltativa, ma serve per il «Verificato».
- **Verificato**: segno sulla tua scheda quando il profilo è attivo e c'è la partita IVA.
- **Consigliato**: segno che i gestori vedono sul fornitore messo meglio nell'ordine (affidabilità e disponibilità), solo se è davvero davanti agli altri.
- **Stripe**: il servizio che gestisce i pagamenti con carta e l'accredito sul tuo conto. CasaZen non vede né conserva i tuoi dati bancari.

## Vedi anche
- [[vetrina-fornitore]]: la tua pagina pubblica e le prenotazioni online.
- [[marketplace]]: come ti trova il gestore e cosa vede.
- [[per-iniziare#come-si-entra-invito-o-registrazione]]: i modi di entrare in CasaZen, invito e assistenza.
