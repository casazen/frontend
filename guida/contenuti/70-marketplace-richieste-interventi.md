---
id: marketplace
titolo: Marketplace dei servizi, interventi e fornitori fidati
menu: Marketplace e interventi
sezione: Fornitori e marketplace
ordine: 70
riassunto: Come trovi un fornitore nella tua zona (pulizie, idraulico, elettricista…), come gli chiedi un intervento, lo segui, lo paghi e lo annulli, e come inviti i tuoi fornitori di fiducia.
chi: [gestore, amministratore]
dove: Affitti brevi › Marketplace; Affitti brevi › Immobili › Interventi; Affitti brevi › Impostazioni › Fornitori fidati
parole_chiave: [marketplace, chi paga, pagatore, addebito all'ospite, distinta del proprietario, cambia fornitore, cambiare fornitore, richiedi un preventivo, richiesta di preventivo, richiedi il servizio, prenota e paga, servizio prenotato, riprova il pagamento, senza immobile, nessun immobile, dove, punto d'incontro, escursione, whatsapp, scrivere al fornitore, fornitori, intervento, richiedere un intervento, pulizie, idraulico, elettricista, manutenzione, perdita d'acqua, guasto urgente, emergenza, pronto intervento, preventivo, sollecito, fornitore non risponde, pagamento fornitore, fornitori fidati, portale del fornitore, per conto del fornitore, riserva, servizi esterni, verificato, link di pagamento, annullare un intervento, prova del lavoro, foto prima e dopo, lista delle cose da fare, contestazione, rimborso, autorizzare la carta, cosa chiedi, segnalare un problema, valutazione AI, revisione di una persona, torni pure, preferisco il rimborso, problema segnalato, contestazione chiusa, colazione]
copre: [/app/short-rent/marketplace, /app/short-rent/marketplace/categories, /app/short-rent/marketplace/categories/:category, /app/short-rent/marketplace/search, /app/short-rent/marketplace/mine, /app/short-rent/marketplace/suppliers/:orgId, /app/short-rent/interventions, /app/short-rent/interventions/request, /app/short-rent/interventions/:id, /app/short-rent/trusted-suppliers, /app/short-rent/trusted-suppliers/:trustedSupplierId/portal/services, /app/short-rent/trusted-suppliers/:trustedSupplierId/portal/services/new, /app/short-rent/trusted-suppliers/:trustedSupplierId/portal/services/:id, /app/short-rent/trusted-suppliers/:trustedSupplierId/portal/availability, /app/short-rent/trusted-suppliers/:trustedSupplierId/portal/requests, /service/pay/:paymentId]
stato: disponibile
fonte_codice: [frontend/src/features/marketplace/marketplace-page.tsx, frontend/src/features/marketplace/category-page.tsx, frontend/src/features/marketplace/search-page.tsx, frontend/src/features/marketplace/mine-page.tsx, frontend/src/features/marketplace/supplier-page.tsx, frontend/src/features/marketplace/marketplace-supplier-drawer.tsx, frontend/src/features/marketplace/components/supplier-card.tsx, frontend/src/features/marketplace/components/supplier-sections.tsx, frontend/src/features/service-requests/interventions/interventions-page.tsx, frontend/src/features/service-requests/interventions/intervention-page.tsx, frontend/src/features/service-requests/interventions/use-intervention-desk.tsx, frontend/src/features/service-requests/interventions/intervention-model.ts, frontend/src/features/service-requests/interventions/use-intervention-actions.tsx, frontend/src/features/service-requests/interventions/request/request-page.tsx, frontend/src/features/service-requests/interventions/request/request-model.ts, frontend/src/features/service-requests/interventions/request/request-pick-steps.tsx, frontend/src/features/service-requests/interventions/request/request-steps.tsx, frontend/src/features/service-requests/interventions/request/request-assist-card.tsx, frontend/src/features/service-requests/interventions/request/request-direct.tsx, frontend/src/features/service-requests/interventions/request/request-booking.tsx, frontend/src/features/service-requests/interventions/request/quote-request-panel.tsx, frontend/src/features/service-requests/lib/place.ts, frontend/src/pages/TrustedSuppliersPage.tsx, frontend/src/features/supplier/delegation/supplier-delegation-scope.tsx, frontend/src/features/supplier/delegation/delegated-requests-page.tsx, backend/Casazen.Web/Authorization/SupplierAccessAuthorizationHandler.cs, frontend/src/features/public-service-payment/service-payment-page.tsx, frontend/src/features/host-tracking/host-tracking.tsx, frontend/src/features/service-requests/long-rent/long-rent-requests-page.tsx, backend/Casazen.Core/Suppliers/HostServiceRequestActions.cs, backend/Casazen.Core/Options/ServiceRequestOptions.cs, backend/Casazen.Core/Options/SupplierPaymentsOptions.cs, backend/Casazen.Web/Controllers/TrustedSuppliersController.cs, frontend/src/features/service-requests/lib/request-photos-field.tsx, frontend/src/features/service-requests/interventions/intervention-payer.tsx, frontend/src/features/service-requests/interventions/reassign-supplier.tsx, backend/Casazen.Core/ServiceRequests/WorkChecklist.cs]
---

## In breve

In **Affitti brevi › Servizi › Richieste ai fornitori** trovi gli stessi interventi di **Immobili › Interventi**. Apri la richiesta per leggere la contestazione in **Garanzia CasaZen**. Se il lavoro non risultava completato e CasaZen dispone il rimborso dell’intero servizio, la richiesta passa a **Chiusa con rimborso**. La garanzia indica se il rimborso è in corso o già eseguito. Nell’elenco lo stato dice com’è finita: «Completata e pagata», «Rimborsata in parte» o «Rimborsata», con la somma tornata. Nella richiesta una barra divide l’importo pagato tra quanto è tornato a te, quanto riceve il fornitore e la garanzia, che resta a CasaZen anche con un rimborso completo; tra i movimenti Stripe trovi anche il pagamento al fornitore.

Prima di inviare la richiesta controlla **Inizio**, **Fine** e **Durata**. Se l’escursione dura quattro ore, scegli «Dalle 17:00 alle 21:00» per partire alle 17 e terminare alle 21. La fascia «Dalle 13:00 alle 17:00» termina alle 17.

In **Movimenti** trovi l’addebito e gli eventuali rimborsi con data, importo e riferimenti Stripe. Il **Rimborso netto** sottrae la garanzia eventualmente pagata a parte. Nel portale fornitore il prezzo e il rimborso riguardano solo il servizio. La barra dice dove sono i tuoi soldi e conta soltanto i rimborsi eseguiti. Per esempio, su 220 € pagati, il rimborso dell’intero servizio è 200 €. I 20 € di Garanzia CasaZen restano a CasaZen e sono fatturati al cliente nel riepilogo mensile. Con **Ricevuta Stripe** apri la ricevuta del pagamento. Premi **Fattura del fornitore** o **Nota di credito** per aprire il PDF quando il documento è disponibile.

Per un servizio con pagamento custodito da CasaZen, se il lavoro è ancora aperto dopo la fine prevista, il fornitore riceve un promemoria con la scadenza per registrare il completamento. Se il termine passa senza conferma, CasaZen apre una segnalazione. La mancata prestazione incide sul punteggio di affidabilità del fornitore quando la contestazione si chiude a favore del cliente.

Da Marketplace puoi aprire «Interventi» o iniziare una richiesta se hai il permesso. Negli affitti brevi, se un intervento è associato a una prenotazione, sotto l’immobile trovi il nome dell’ospite e le date del soggiorno. La dicitura «Routine AI · Pulizie» identifica le richieste create dalla routine. Lo stato accanto indica se il fornitore ha accettato. Se è disponibile un preventivo, «Valuta preventivo» apre la scheda prima di ogni decisione. La scadenza, quando presente, indica chi deve rispondere.
Nel **Marketplace** trovi i fornitori CasaZen che lavorano nei comuni dei tuoi immobili: pulizie, idraulico, elettricista, manutenzione e altri lavori. Quando ti serve un lavoro apri **Interventi** e premi «Richiedi un intervento»: scegli la casa, il servizio, il fornitore e l'orario, e la richiesta parte solo quando premi «Invia la richiesta». Se hai già trovato il servizio nel Marketplace, «Richiedi» sulla sua scheda apre «Richiedi il servizio»: una sola pagina con quello che serve al fornitore. Un servizio a prezzo fisso pagato in app si prenota e si paga subito, con «Prenota e paga».

Da quel momento segui tutto dalla pagina dell'intervento: il fornitore accetta, rifiuta o propone un altro orario; a lavoro finito paghi con la carta dentro CasaZen (quando è attivo) oppure segni tu che hai pagato. Annullare è sempre gratuito.

> **Attenzione:** CasaZen non è un servizio di pronto intervento. Se c'è un pericolo (acqua che allaga, odore di gas, scintille) chiama subito un tecnico o i soccorsi: leggi l'avviso in «Richiedere un intervento».

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Servizi per la casa | Mostra le categorie di lavoro (Pulizie, Idraulico, Elettricista…) con quanti fornitori ci sono nella tua zona | Marketplace › «Scopri» | gestore, amministratore | Disponibile | Trovare un fornitore nel Marketplace |
| Cerca | Cerca per nome del fornitore, servizio o categoria | Marketplace › «Vedi i fornitori» › casella «Cerca nel Marketplace» | gestore, amministratore | Disponibile | Cercare un fornitore per nome o servizio |
| Filtri e ordine | Mostra solo i tuoi fornitori, quelli disponibili questa settimana o quelli con il prezzo online; in «Filtri» scegli zona, immobile, ordine e «Solo verificati» | Marketplace › elenco dei fornitori | gestore, amministratore | Disponibile | Trovare un fornitore nel Marketplace |
| Scheda del fornitore | Foto, servizi con prezzi, zone, contatti («Scrivi su WhatsApp» solo per i tuoi fornitori di fiducia) e vetrina del fornitore | Marketplace › tocca un fornitore | gestore, amministratore | Disponibile | Aprire la scheda di un fornitore |
| Attivi | Mostra le integrazioni attive e i fornitori CasaZen a cui hai già chiesto un lavoro | Marketplace › «Attivi» | gestore, amministratore | Disponibile | Ritrovare i fornitori già usati |
| Richiedi un intervento | Guida in sei passi che manda la richiesta a un fornitore | Immobili › Interventi › «Richiedi un intervento» | gestore, amministratore (serve il permesso di richiedere interventi) | Disponibile | Richiedere un intervento |
| Richiedi il servizio | Una sola pagina per chiedere il servizio scelto nel Marketplace: immobile, giorno e orario, note e lista | Marketplace › scheda del fornitore › «Servizi» › «Richiedi» | gestore, amministratore (serve il permesso di richiedere interventi) | Disponibile | Richiedere un servizio dal Marketplace |
| Richiedi un preventivo | Chiede il prezzo a un fornitore senza scegliere un servizio, con un pannello in cui il fornitore è già scelto | Marketplace › card o scheda del fornitore › «Richiedi un preventivo» | gestore, amministratore (serve il permesso di richiedere interventi) | Su attivazione | Chiedere un preventivo a un fornitore |
| Prenota e paga | Per un servizio a prezzo fisso pagato in app: registra la richiesta e apre subito il pagamento con carta | «Richiedi il servizio» › «Prenota e paga» | gestore, amministratore | Su attivazione | Prenotare e pagare un servizio a prezzo fisso |
| Voto al fornitore | A lavoro concluso o pagato dai da 1 a 5 stelle; le card del Marketplace mostrano la media dei voti | Interventi › pannello dell'intervento › «Com'è andata?» | gestore, amministratore (serve il permesso di richiedere interventi) | Su attivazione | Dare un voto al fornitore |
| Foto nella richiesta e nel preventivo | Tu e il fornitore potete aggiungere fino a 5 foto a testa (JPEG, PNG o WebP): le tue aiutano il fornitore a fare il prezzo, le sue accompagnano il preventivo. Sono facoltative | Richiedi un intervento › «Dettagli»; Richiedi un preventivo; dettaglio dell'intervento | gestore, amministratore | Su attivazione | Chiedere un preventivo a un fornitore |
| Richiesta senza immobile | Chiede un servizio che non riguarda una casa (escursione, consegna, evento) con il luogo scritto in «Dove» | Richiedi un intervento › «Nessun immobile»; Richiedi il servizio › «Per quale immobile?» | amministratore e chi ha accesso a tutta l'organizzazione | Su attivazione | Chiedere un servizio senza immobile |
| Descrivi a parole | L'AI propone servizio, urgenza e chi chiamare da poche righe di testo | Richiedi un intervento › passo «Chi» | gestore, amministratore | Su attivazione | Descrivere il lavoro a parole |
| Invio anche alle riserve | La richiesta va anche ad altri fornitori, che subentrano se il primo non risponde | Richiedi un intervento › «Riepilogo» | gestore, amministratore | Su attivazione | Inviare le richieste anche ai fornitori di riserva |
| Elenco Interventi | Tutte le richieste fatte, con stato, prezzo e azione da fare | Immobili › Interventi | gestore, amministratore | Disponibile | Seguire un intervento |
| Sezioni «Interventi» e «Trova un fornitore» | Sotto il titolo di Interventi, con la nuova navigazione: «Trova un fornitore» apre la ricerca del Marketplace; l'amministratore vede anche «N fornitori fidati · Configura», che apre Impostazioni › Operatività › Fornitori fidati | Immobili › Interventi | gestore, amministratore | Disponibile | Trovare un fornitore |
| Pagina dell'intervento | «Prossimo passo», dettagli, foto del lavoro, fornitore e cronologia | Interventi › apri una riga | gestore, amministratore | Disponibile | Seguire un intervento |
| Scrivi su WhatsApp | Apre la chat WhatsApp con il numero di un tuo fornitore di fiducia, con un messaggio già pronto sulla richiesta (non per i fornitori del Marketplace) | Pagina dell'intervento › scheda «Fornitore» | gestore, amministratore | Disponibile | Scrivere a un fornitore su WhatsApp |
| Sollecita | Ricorda al fornitore di rispondere | Pagina dell'intervento › «Sollecita» | gestore, amministratore | Disponibile | Sollecitare un fornitore |
| Nuovo orario proposto | Accetti o rifiuti l'orario che il fornitore propone al posto del tuo | Pagina dell'intervento › «Accetta l'orario» | gestore, amministratore | Disponibile | Rispondere a un nuovo orario proposto |
| Conferma dell'importo | Confermi un importo finale molto sopra il preventivo prima di pagare | Pagina dell'intervento › «Conferma l'importo» | gestore, amministratore | Disponibile | Confermare l'importo finale |
| Paga con la carta | Paghi il fornitore dentro CasaZen, con Stripe | Pagina dell'intervento › «Paga» | gestore, amministratore | Su attivazione | Pagare un intervento con la carta |
| Segnala un problema | Ferma il pagamento al fornitore e apre una segnalazione con il motivo, cosa chiedi e le tue foto; la prova del fornitore è allegata in automatico | Pagina dell'intervento › riquadro «Garanzia CasaZen» | gestore, amministratore | Su attivazione | Segnalare un problema su un lavoro finito |
| Risposta al ritorno del fornitore | Accetti o rifiuti che il fornitore torni a sistemare («Va bene, torni pure» / «No, preferisco il rimborso») | Pagina dell'intervento › scheda «La tua segnalazione» | gestore, amministratore | Disponibile, quando il fornitore lo propone | Rispondere al fornitore che propone di tornare |
| Etichetta della segnalazione | «Problema segnalato» nell'elenco degli interventi finché la segnalazione è aperta; quando è chiusa lo stato dice com'è finita | Interventi (affitti brevi e lunghi) | gestore, amministratore | Disponibile | Seguire un intervento |
| Segna come pagato | Registri che hai già pagato il fornitore fuori da CasaZen | Pagina dell'intervento › «Segna come pagato» | gestore, amministratore (anche collaboratori che possono richiedere interventi) | Disponibile | Segnare un intervento come pagato |
| Chi paga | Registra sull'intervento chi paga il lavoro: proprietario o agenzia, come previsto dal mandato; i costi non si addebitano all'ospite | Pannello e pagina dell'intervento › «Chi paga»; Richiedi un intervento › «Riepilogo»; Richiedi il servizio | gestore, amministratore (serve il permesso di richiedere interventi) | Su attivazione | Scegliere chi paga un intervento |
| Cambia fornitore | Manda a un altro fornitore una richiesta che nessuno ha ancora preso in carico | Pannello e pagina dell'intervento › «Fornitore» › «Cambia» | gestore, amministratore (serve il permesso di richiedere interventi) | Su attivazione | Cambiare il fornitore di una richiesta inviata |
| Annulla intervento | Chiude la richiesta e avvisa il fornitore | Pagina dell'intervento › menu «⋯» | gestore, amministratore (serve poter modificare gli immobili) | Disponibile | Annullare un intervento |
| Richiedi di nuovo | Riparte dalla stessa richiesta dopo un rifiuto, un annullamento o un lavoro concluso | Pagina dell'intervento | gestore, amministratore | Disponibile | Richiedere di nuovo un intervento |
| Fornitori fidati | Elenco dei fornitori che inviti tu, con le case a cui sono assegnati | Impostazioni › Fornitori fidati | amministratore | Su attivazione | Invitare un fornitore di fiducia |
| Portale del fornitore per suo conto | Crei i servizi, gestisci l'agenda e accetti le richieste della tua agenzia nel portale di un fornitore di fiducia | Impostazioni › Fornitori fidati › «Apri portale fornitore» | amministratore | Su attivazione | Gestire il portale di un fornitore per suo conto |
| Pagina «Pagamento di un servizio» | Il link che arriva per e-mail per pagare un lavoro finito | Link ricevuto per e-mail | chi riceve il link | Su attivazione | Pagare dal link ricevuto per e-mail |
| Servizi esterni | Aziende esterne a cui ti affidi fuori da CasaZen | Marketplace › «Servizi esterni» e passo «Chi» | gestore, amministratore | Disponibile | Richiedere un intervento |
| Richieste di assistenza degli affitti lunghi | Stessa gestione, legata all'immobile e non al soggiorno | Affitti lunghi › Interventi | gestore, amministratore | Disponibile | Vedi [[affitti-lunghi]] |

## Come funziona

### Che cosa c'è nel Marketplace
Il **Marketplace** (**Affitti brevi › Marketplace**) ha due schede: «Scopri» e «Attivi». In «Scopri» trovi una card per ogni canale, strumento, servizio e add-on, divise per gruppo; nel gruppo «Servizi per la casa» «Vedi i fornitori» apre l'elenco con le categorie, la ricerca e i filtri. «Attivi» mostra accanto al nome quante integrazioni hai. Premi il nome di un canale, una funzione o un servizio esterno per leggere i dettagli. La riga mostra il costo quando è disponibile. L’azione a destra apre direttamente il percorso previsto.

Con «Attiva» scegli gli immobili da collegare. Con «Prepara richiesta» prepari il testo da inviare al tuo channel manager. Con «Apri sito» controlli i dati da fornire al servizio esterno prima di continuare sul suo sito. Al ritorno verifica lo stato in «Attivi».
- «Strumenti collegati» ti permette di collegare Stripe e verificare lo stato degli incassi con carta.
- «Canali di vendita» e «Add-on e ricariche» sono spiegati in [[canali-channel-manager]]. Le funzioni del tuo channel manager si richiedono da Impostazioni › Canali e calendari.
- **«Servizi per la casa»**: i fornitori CasaZen della tua zona per pulizie, manutenzione e altri lavori. È la parte di cui parla questa pagina.
- **«Servizi esterni»**: servizi di aziende esterne. Non sono fornitori CasaZen: il lavoro si organizza con loro, sul loro sito. Controlla sempre che servano la tua zona.

### Come si trovano i fornitori: la zona
Il Marketplace mostra i fornitori che coprono almeno uno dei tuoi immobili. Se un fornitore serve tutta la Toscana, compare per un immobile a Firenze. Se serve un raggio di 20 km da Milano, compare a Limbiate. Il raggio si misura in linea d’aria dal centro del comune scelto alla posizione dell’immobile o, se manca, al centro del suo comune. La stessa regola vale quando cerchi servizi da aggiungere al portale ospiti. Se a un immobile manca il comune, CasaZen lo dice («Aggiungi il comune per vedere i fornitori della tua zona»): lo scegli dall'elenco ufficiale nella scheda dell'immobile (vedi [[immobili]]). Se nel tuo territorio non c'è ancora nessun fornitore per una categoria, vedi «Ancora nessun fornitore» e un rimando alla sezione «Servizi esterni».

### Che cosa vedi di un fornitore
Su ogni card trovi il nome, le categorie, le zone, quanti lavori ha concluso con CasaZen, il prezzo «da…» e, solo quando è misurato, «Risponde in genere entro…». I segni di fiducia sono:
- **«Fidato»**: è uno dei tuoi fornitori, quelli che hai invitato tu. Li ritrovi con «I miei fornitori».
- **«Consigliato»**: lo ha solo il fornitore messo meglio nell'ordine (vicinanza, poi affidabilità e disponibilità), e solo se è davvero davanti agli altri.
- **«Verificato»**: il profilo del fornitore è attivo e ha una partita IVA indicata. Compare da solo e non misura la qualità del lavoro ([[area-fornitore#cos-e-verificato-e-come-lo-ottengo]]).

Aprendo il fornitore vedi anche la presentazione («Chi è»), i servizi con prezzo e durata, le categorie e le zone («Dove e cosa fa») e i contatti (telefono ed e-mail). Se il fornitore ha pubblicato una vetrina, c'è il pulsante «Vedi la vetrina» (vedi [[vetrina-fornitore]]). **Non vedi nessun importo di commissione**: il prezzo è quello del servizio.

### Il ruolo di «Interventi»
Il Marketplace serve a **conoscere** i fornitori; la richiesta si fa da **Interventi** (**Affitti brevi › Immobili › Interventi**). Lì trovi tutte le richieste che hai fatto, a che punto sono e cosa devi fare tu. Puoi anche partire da altri punti: la scheda di una prenotazione («Richiedi le pulizie» o «Altro intervento»), il Cruscotto («Richiedi un intervento») o la schermata finale del check-out («Richiedi le pulizie»).

### La richiesta è per la casa
Una richiesta riguarda **l'immobile**. Un soggiorno si può collegare alla fine, se vuoi (per esempio le pulizie del giorno in cui gli ospiti partono). Senza soggiorno la richiesta riguarda solo la casa.

Dove è attiva ([[per-iniziare#cosa-significa-su-attivazione]]), una richiesta può anche non riguardare nessuna casa: un'escursione, una consegna, un evento. Scegli «Nessun immobile» e scrivi in «Dove» l'indirizzo o il punto d'incontro. Una richiesta così è dell'organizzazione: la chiede e la vede solo chi ha accesso a tutta l'organizzazione, non si collega a un soggiorno e non va ai fornitori di riserva. In **Interventi**, nella Home e per il fornitore compare come «Senza immobile», seguito dal luogo.

### Cosa vede il fornitore
Nel riepilogo, prima di inviare, CasaZen ti dice cosa vedrà il fornitore:
- **Prima che accetti**: che tipo di intervento è e quanto è urgente, il giorno e l'orario, il comune e il CAP dell'immobile (non l'indirizzo), il nome della tua organizzazione e il prezzo previsto. Per una richiesta senza immobile, al posto del comune vede il luogo che hai scritto in «Dove».
- **Quando accetta**: anche il nome e l'indirizzo dell'immobile, le tue note e i tuoi contatti (e-mail e telefono).
- **Mai** i dati dei tuoi ospiti: se colleghi un soggiorno, il fornitore ne conosce solo le date.

### Gli stati di un intervento
| Stato | Cosa vuol dire |
|---|---|
| **Richiesto** | La richiesta è partita e aspetta la risposta del fornitore |
| **Preso in carico** | Il fornitore ha accettato: giorno e ora sono confermati |
| **In corso** | Il fornitore ha iniziato il lavoro |
| **Completato** | Il lavoro è finito: restano l'importo e il pagamento |
| **Pagato** | Il lavoro è concluso e pagato |
| **Rifiutato** | Il fornitore ha detto di no (puoi leggere il motivo se lo ha scritto) |
| **Annullato** | La richiesta è stata chiusa da te, dal fornitore o da CasaZen |

Nell'elenco i filtri rapidi sono: «Tutti», «In attesa» (aspettano la risposta del fornitore), «In corso» (presi in carico o già iniziati), «Da pagare» (lavori finiti: restano l'importo e il pagamento) e «Conclusi» (pagati, rifiutati o annullati).

### Il «Prossimo passo»
In cima alla pagina di un intervento c'è un solo riquadro evidenziato, «Prossimo passo», che dice **di chi è il turno** («Tocca a te» o «Tocca al fornitore») e ti dà un solo pulsante. Cambia così:
- **In attesa che il fornitore risponda**: puoi premere «Sollecita». Vedi fino a quando ha tempo per rispondere («Ha tempo per rispondere fino a…»).
- **Il fornitore propone un altro orario**: «Accetta l'orario» oppure «Rifiuta». Se rifiuti, la richiesta resta in attesa di un'altra risposta.
- **Intervento confermato** o **Il fornitore è al lavoro**: non devi fare nulla; se c'è un numero di telefono puoi usare «Chiama il fornitore».
- **Conferma l'importo finale**: il fornitore ha chiesto molto più del preventivo (vedi sotto).
- **Paga il servizio** (con la carta, dentro CasaZen) oppure **Controlla il lavoro, poi paga il fornitore** (fuori da CasaZen, con «Segna come pagato»). Subito sotto, «Controlla il lavoro prima di pagare» mostra lista, foto e resoconto del fornitore, anche se è un tuo fornitore fidato.
- **Il fornitore non è disponibile** (rifiuto): «Invia a un altro fornitore», con i dati già compilati.
- **Intervento annullato** (da te, dal fornitore o da CasaZen «in automatico»): «Richiedi di nuovo».
- **Intervento concluso e pagato**: «Richiedi di nuovo» con un tocco.

### Tempi di risposta e solleciti
> **Attenzione:** una richiesta in CasaZen non è una telefonata. Il fornitore ha di norma **due ore** per rispondere e l'urgenza «Emergenza» non accorcia questo tempo: è solo un'indicazione per lui. Per un guasto che non può aspettare chiama tu un tecnico.

Il fornitore ha un tempo limitato per rispondere, che vedi sempre nella pagina dell'intervento («Ha tempo per rispondere fino a…»). Per impostazione predefinita sono **due ore**; se la richiesta va anche ai fornitori di riserva (su attivazione), il fornitore che hai scelto ha **un'ora**. Poi:
- **Dove l'annullamento automatico è attivo** ([[per-iniziare#cosa-significa-su-attivazione]]: lo accende CasaZen), passato il tempo CasaZen annulla la richiesta da sola (il controllo gira ogni 10 minuti circa) e avvisa te e il fornitore: leggi «L'ha annullato CasaZen in automatico» e il motivo «Il fornitore non ha risposto in tempo». La rilanci con «Richiedi di nuovo».
- **Dove non è attivo**, la richiesta resta «Richiesto» anche dopo l'ora indicata: non si annulla da sola. Puoi sollecitare, aspettare o annullarla tu.

Con **«Sollecita»** il fornitore riceve un promemoria. Puoi sollecitarlo **una volta ogni 6 ore** (impostazione predefinita): prima, il pulsante mostra «Puoi sollecitare tra N ore» o «tra N minuti».
### Fornitori di riserva
> **Su attivazione.** Dove è attiva, ogni richiesta può partire anche verso altri fornitori della zona, dichiarati come **riserve** (fino a tre).

Funziona in due finestre di tempo:
1. Il fornitore che hai scelto ha **un'ora** per accettare. Se accetta, le riserve vengono avvisate e la richiesta si chiude per loro.
2. Se non accetta in tempo (o rifiuta), parte una seconda finestra di un'ora: **il primo fornitore contattato che accetta ha il lavoro**. Se nessuno accetta, le richieste decadono e puoi chiedere di nuovo.

Nella pagina dell'intervento compare il blocco **«Fornitori contattati»**: per ciascuno vedi se è «scelto da te» o «riserva» e a che punto è («In attesa», «Ha rifiutato», «Non ha risposto in tempo», «Ha il lavoro»…). Se annulli, anche le riserve sono avvisate. Nel passo «Riepilogo» trovi la casella «Invia anche a delle riserve» (già spuntata); l'impostazione generale è in **Impostazioni › Organizzazione**, «Invia le richieste anche a fornitori di riserva».

### Importo finale e conferma
Il fornitore può indicare un preventivo e poi, a lavoro finito, l'importo finale. Se l'importo finale supera il preventivo di **più del 20 %** (impostazione predefinita), devi **confermarlo** tu prima di poter pagare: il riquadro dice «Conferma l'importo finale» e il pulsante riporta la cifra (per esempio «Conferma € 120,00»).

### Come si paga un intervento
Inviare la richiesta non addebita nulla: si paga a lavoro finito (stato «Completato»). Il modo di pagamento si decide quando il fornitore accetta, e lo leggi nella pagina dell'intervento, alla voce «Pagamento»:
- **«Online, in CasaZen»** (su attivazione): paghi con la carta dentro CasaZen, con **Stripe**. L'intervento risulta pagato quando Stripe lo conferma a CasaZen; la pagina si aggiorna da sola. Gli importi molto piccoli (sotto 0,50 €) non si pagano online.
- **«Fuori da CasaZen: lo segni tu»**: paghi il fornitore come vi siete accordati (contanti, bonifico…) e poi premi «Segna come pagato». CasaZen non effettua il pagamento: registra solo che lo hai fatto.

**Commissioni.** Come gestore **non vedi nessun importo di commissione** né sulle schede né nel pagamento: paghi l'importo del lavoro (solo nella pagina «Fornitori fidati» un'etichetta dice a chi va la commissione, senza cifre). La commissione di CasaZen, quando c'è, la vede il fornitore nei suoi incassi (vedi [[area-fornitore]]).

### Chi paga l'intervento
> **Su attivazione.** Dove è attiva, ogni intervento dice anche **chi paga** il lavoro: «Proprietario · va nella distinta di…» (con il mese del lavoro) oppure «Agenzia». Se non scegli nulla vale «Agenzia».

Le regole:
- Paga il proprietario o l'agenzia, come previsto dal mandato: i costi non si addebitano all'ospite. Se l'ospite rompe qualcosa, vi accordate con lui a fine soggiorno, fuori da questa scelta.
- **Proprietario** si sceglie solo se l'immobile ha oggi un proprietario attivo; altrimenti un messaggio sotto la scelta te lo dice.
- Puoi cambiare chi paga finché l'intervento è richiesto, preso in carico o in corso. Quando è concluso, rifiutato o annullato la scelta resta visibile ma non si modifica più.

Un intervento a carico del proprietario, concluso e con l'importo indicato o accettato dal fornitore, entra nella distinta del mese del lavoro come riga «Intervento», divisa tra i proprietari secondo le quote. Finché l'importo non è definito la riga non compare. Chi paga non cambia il prezzo del fornitore.

### La prova del lavoro e le contestazioni
> **Su attivazione.**

Il fornitore chiude il lavoro con una prova diversa secondo la categoria della richiesta:

| Categoria | Cosa serve per chiudere |
|---|---|
| Pulizie, manutenzione, idraulico, elettricista, giardinaggio | almeno 1 foto di com'era all'arrivo, la lista spuntata, almeno 2 foto del lavoro finito |
| Lavanderia, biancheria | la lista e almeno 1 foto della consegna |
| Colazione | la lista (colazione consegnata, tutto quanto ordinato, allergie e richieste rispettate) e 1 foto della colazione, senza persone |
| Noleggio | la lista (mezzo consegnato, stato controllato con l'ospite, contratto, riconsegna) e almeno 2 foto del mezzo alla consegna |
| Eventi | la lista e almeno 1 foto dell'allestimento |
| Check-in, escursioni | solo la lista, con l'ora di ogni voce: niente foto degli ospiti |

La lista si fissa quando invii la richiesta: le voci della categoria e i punti che hai aggiunto tu, che il fornitore vede con le tue parole.

Nella pagina dell'intervento la scheda **«Prova del lavoro»** mostra quante voci sono spuntate, ogni voce con l'ora in cui è stata spuntata, le foto «Prima» e «Dopo» e, se qualcosa non è stato fatto, le voci aperte con il motivo nel resoconto del fornitore.

Se qualcosa non va, il **rimborso tramite CasaZen** vale solo per i fornitori del marketplace pagati online in CasaZen. Con loro, dopo l'invio della richiesta, autorizzi la carta su Stripe: il riquadro «Cosa succede ai tuoi soldi» spiega che l'importo è solo bloccato sulla carta, si addebita quando il fornitore accetta e da lì lo trattiene CasaZen; l'autorizzazione resta valida per il tempo indicato nel riquadro (di norma 48 ore). Dopo la fine del lavoro hai il tempo indicato nel riquadro «Garanzia CasaZen» (di norma 24 ore) per scegliere «Tutto a posto» o «Segnala un problema», e il pagamento resta trattenuto finché la segnalazione non è chiusa (vedi [[area-fornitore#segnalazioni-dei-clienti]]). Con un tuo fornitore pagato fuori da CasaZen la scheda te lo ricorda: l'accordo resta diretto con lui, per telefono o su WhatsApp.

Nella finestra «Segnala un problema» scegli il motivo e descrivi il problema: lo leggono il fornitore e CasaZen. **Su attivazione** rispondi anche a «Cosa chiedi?» («Che torni a sistemare», «Un rimborso parziale» o «Un rimborso totale») e con «Aggiungi una tua foto» alleghi fino a 3 foto (JPEG, PNG o WebP, al massimo 4 MB l'una). La prova del fornitore, cioè la lista con gli orari e le sue foto, è «Allegata in automatico»: non devi caricare nulla. Nella scheda «La tua segnalazione» trovi poi la risposta del fornitore e le foto di entrambi, che si aprono più grandi. Il fornitore ha il tempo indicato nella scheda per rispondere (di norma 6 ore). Se propone di tornare a sistemare, la scheda dice «Il fornitore propone di tornare a sistemare» e chi può agire risponde con «Va bene, torni pure» (concordate l'orario nei messaggi) o «No, preferisco il rimborso» (decide CasaZen). Accettare non chiude la segnalazione: quando il lavoro è a posto, ritirala. Il rimborso arriva al massimo al prezzo del fornitore: la garanzia CasaZen non si rimborsa. Se CasaZen non decide entro il termine indicato (di norma 24 ore dalla segnalazione), ti torna il prezzo del fornitore. Finché la segnalazione è aperta, la pagina si aggiorna da sola ogni minuto.

**Su attivazione** una prima valutazione dell'AI legge la segnalazione, la risposta del fornitore e i fatti della prova (la lista con gli orari, gli orari delle foto, il resoconto): non vede le foto né i dati di pagamento. Decide da sola solo sopra una soglia di fiducia scelta dallo staff di CasaZen, e mai quando il fornitore non ha risposto in tempo o non si è presentato, quando il motivo è «Altro» o quando il rimborso supera il massimo fissato. Se decide, la scheda mostra l'esito, i motivi e la data in cui la decisione diventa definitiva: fino ad allora tu o il fornitore potete premere «Chiedi che la riveda una persona», e a quel punto decide lo staff di CasaZen. Dopo la richiesta la scheda dice entro quando decide una persona: se non decide entro allora vale la decisione dell'AI (se l'AI non aveva deciso, il rimborso è completo). Il pulsante compare ogni volta che la segnalazione lo consente, anche senza la valutazione dell'AI. Le foto aggiunte dopo la decisione dell'AI le vede chi la rivede, ma non cambiano la decisione: per farle valutare chiedi la revisione.

### Fornitori fidati
I **fornitori fidati** sono i professionisti con cui lavori già: li inviti tu e, accettato l'invito, compaiono tra le proposte quando richiedi un intervento, accanto a quelli del Marketplace. Puoi assegnarli a tutte le tue case o solo ad alcune. Sotto il nome di ogni fornitore leggi da dove arriva: «Fornitore di fiducia · Commissione all'host» (lo hai invitato tu) oppure «Fornitore marketplace · Commissione a CasaZen».

> **Su attivazione.** Questa voce compare solo se l'organizzazione è sul piano Agency Base e solo a chi amministra l'organizzazione ([[per-iniziare#cosa-significa-su-attivazione]]). Se non la vedi, chiedi l'attivazione all'assistenza di CasaZen: in alto premi **Guida** e scegli «Scrivi all'assistenza» ([[per-iniziare#assistenza-come-scrivere-a-casazen]]).

### Il portale del fornitore gestito dall'agenzia
Molti fornitori abituali non hanno tempo di configurare il proprio profilo. Se la funzione è attiva, l'amministratore dell'agenzia può aprire il portale di un fornitore di fiducia e lavorare **per suo conto**. Può creare e modificare i servizi, gestire l'agenda (orari, giorni chiusi, assenze e blocchi) e accettare le richieste che **la tua agenzia** ha inviato a quel fornitore.

Ciò che riguarda il fornitore e i suoi altri clienti resta riservato. Nel calendario gli altri lavori compaiono solo come impegni, senza il nome del cliente né il comune. Le note di assenze e blocchi sono nascoste. Le richieste di altri clienti non si aprono e non si accettano. Profilo, impostazioni, vetrina, collegamenti del calendario, incassi e fatturazione restano esclusi.

### Link di pagamento per e-mail
Quando un lavoro finito si paga dentro CasaZen, il cliente può ricevere per e-mail un **link di pagamento** (pagina «Pagamento di un servizio»). Il link vale **30 giorni** («Il link vale fino al…») ed è legato a quel solo pagamento: se ne ricevi uno più recente, usa quello. Nella pagina vedi professionista, servizio, immobile, voci e totale, e premi «Paga». Dopo il pagamento compare «Pagamento ricevuto. Grazie!»; se il link non è valido o il pagamento è già stato saldato, la pagina lo dice.

### Tracciamento delle prenotazioni (Google Tag Manager)
Il «tracciamento» del tuo sito di prenotazione non riguarda i fornitori. Se hai un tuo dominio puoi inserire un identificativo **Google Tag Manager** (nella forma «GTM-ABC123») in **Impostazioni › Incorpora nel tuo sito**. Le pagine sul tuo dominio lo caricano **solo se l'ospite ha accettato le statistiche** nel banner dei cookie. Il dettaglio è in [[dominio-incorpora]].

### Affitti lunghi
Per gli affitti lunghi esiste la stessa gestione degli interventi (**Affitti lunghi › Interventi**, con «Richiedi intervento»): la richiesta è legata all'immobile e non a un soggiorno, e il riquadro «Prossimo passo» funziona allo stesso modo. Con la prova del lavoro attiva, anche qui la richiesta mostra la lista della categoria e puoi aggiungere i tuoi punti. Vedi [[affitti-lunghi]].

## Come fare

### Trovare un fornitore nel Marketplace
**Ti serve:** almeno un immobile con il **comune** scelto dall'elenco ufficiale ([[immobili]]): senza comune CasaZen non sa quale zona cercare.
1. Apri **Affitti brevi › Marketplace**: si apre la scheda «Scopri».
2. Nel gruppo «Servizi per la casa» premi «Vedi i fornitori» sulla categoria che ti serve (per esempio «Pulizie»). Sulla card leggi quanti fornitori ci sono nella tua zona. Nella pagina che si apre puoi cambiare categoria dai riquadri in alto.
3. Sopra l'elenco scegli **Tutti**, **I miei fornitori**, **Disponibili questa settimana** o **Con prezzo online**: il numero dice quanti sono. «Disponibili questa settimana» si basa sull'agenda del fornitore in CasaZen: l'orario lo conferma sempre lui.
4. In «Filtri» scegli la zona o l'immobile, l'ordine («Ordina per»: **Consigliati**, **Nome**, **Prezzo**, **Risposta più rapida**) e, se vuoi, «Solo verificati».
5. Premi «Vedi la scheda» per aprire la scheda del fornitore.

Se non vedi nessun fornitore, controlla che i tuoi immobili abbiano il comune: senza comune CasaZen non sa quale zona cercare.
> **Suggerimento:** se i filtri nascondono tutti i fornitori, premi «Azzera i filtri». «Configura», accanto ai filtri, apre le impostazioni dei fornitori fidati.

### Cercare un fornitore per nome o servizio
1. In **Marketplace** apri l'elenco dei fornitori con «Vedi i fornitori», oppure da **Interventi** con «Trova un fornitore», e scrivi nella casella «Cerca nel Marketplace» (esempio: «Fornitore, servizio o categoria»): l'elenco si aggiorna mentre scrivi.
2. La ricerca trova per nome del fornitore, per servizio e per categoria, anche senza maiuscole o accenti.
3. Se non trovi nessuno, allarga la zona in «Filtri» o premi «Invita un fornitore». Per tornare a tutti i fornitori svuota la casella.

### Aprire la scheda di un fornitore
1. Premi «Vedi la scheda» sulla card del fornitore: si apre un riquadro a lato (sul telefono sale dal basso).
2. Leggi «Servizi», «Dove e cosa fa» e «Contatti».
3. Premi «Apri la pagina» per la pagina intera (il suo indirizzo si può condividere) oppure «Vedi la vetrina» per la pagina pubblica del fornitore.

### Ritrovare i fornitori già usati
1. Apri **Marketplace** e premi la scheda «Attivi».
2. Nella sezione «Fornitori CasaZen» vedi i fornitori a cui hai già chiesto un lavoro, con «Ultimo lavoro» e le richieste aperte.
3. Premi «Vedi il fornitore» per aprirne la scheda.

### Richiedere un intervento
> **Attenzione:** CasaZen non è un servizio di pronto intervento. Se c'è un pericolo (acqua che allaga, odore di gas, scintille, fumo) chiama subito un tecnico di fiducia, i vigili del fuoco (115) o il numero unico di emergenza (112): non aspettare una richiesta in CasaZen. Una richiesta non è una telefonata: il fornitore ha di norma due ore per rispondere e «Emergenza» è solo un'indicazione per lui, non accorcia l'attesa. Dove l'annullamento automatico non è attivo, una richiesta senza risposta resta aperta ([[marketplace#tempi-di-risposta-e-solleciti]]).

**Ti serve:** il permesso di richiedere interventi, almeno un immobile con il **comune** scelto, e sapere che lavoro serve, per quando e con che urgenza. Non scrivere dati degli ospiti nelle note. Inviare la richiesta non addebita nulla: si paga a lavoro finito.

Gestisci affitti lunghi? La stessa richiesta si fa da **Affitti lunghi › Interventi**: vedi [[affitti-lunghi#chiedere-un-intervento-a-un-fornitore-per-una-casa-in-affitto-lungo]].

La richiesta parte **solo** quando premi «Invia la richiesta» all'ultimo passo. Fino ad allora puoi tornare indietro e cambiare tutto; se esci, CasaZen conserva una bozza delle prime risposte.
1. Apri **Affitti brevi › Immobili › Interventi** e premi «Richiedi un intervento». Il pulsante non compare se non puoi richiedere interventi.
2. Passo **«Immobile»** («Per quale immobile?»): scegli la casa. Se ne hai una sola è già scelta. Senza immobili compare «Prima serve un immobile» con «Aggiungi un immobile».
3. Passo **«Chi»** («Chi vuoi coinvolgere?»): lascia «Un fornitore per questo immobile» (è il consigliato) oppure scegli «Un servizio esterno» per un'azienda esterna a CasaZen. Se l'immobile non ha il comune, o nella zona non c'è nessun fornitore, CasaZen lo spiega e ti propone i servizi esterni.
4. Passo **«Servizio»** («Di che servizio hai bisogno?»): scegli il tipo di lavoro. Ogni tessera dice quanti fornitori ci sono.
5. Passo **«Proposte»** («Chi se ne occupa?»): scegli il fornitore. Vedi prima chi serve direttamente il comune, poi chi lo raggiunge entro il proprio raggio, dal centro più vicino, infine chi serve tutta la regione. A parità di vicinanza conta il punteggio del fornitore. Vedi prezzo, tempo di risposta e alcuni servizi, e i segni «Consigliato» e «Verificato». Se hai invitato fornitori di fiducia, sono qui con l'etichetta «Fornitore di fiducia».
6. Passo **«Dettagli»** («Quando e come?»):
   - scegli il **servizio** del fornitore, oppure «Altro lavoro» se non è nell'elenco;
   - se la prova del lavoro è attiva, nel riquadro **«Cosa deve fare il fornitore»** controlla la lista predefinita della categoria. Con «Aggiungi un punto» aggiungi fino a 8 punti tuoi (al massimo 120 caratteri ciascuno) e li togli con la «X». Il fornitore legge la lista prima di accettare: codici e indirizzi vanno nelle note, che vede solo dopo aver accettato;
   - scegli il **giorno** (non può essere già passato);
   - scegli uno degli **orari liberi** (sono mostrati in base all'agenda del fornitore). Se quel giorno non ce ne sono, CasaZen suggerisce i giorni vicini. Per «Altro lavoro» scrivi tu l'ora di inizio e scegli la durata (da 5 minuti a 24 ore);
   - indica l'**urgenza**: «Normale» (si può programmare), «Alta» (serve in tempi brevi) o «Emergenza» (serve subito). Quando scegli «Emergenza» compare l'avviso «CasaZen non è un pronto intervento e non chiama nessuno: con un pericolo (acqua che allaga, odore di gas, scintille) chiama subito un tecnico o i soccorsi.»;
   - scrivi le **note** (facoltative, fino a 1000 caratteri): cosa deve fare il fornitore. Non scrivere dati degli ospiti;
   - se vuoi, collega un **soggiorno** («Collega a un soggiorno»; la scelta predefinita è «Nessun soggiorno: solo la casa»).
7. Passo **«Riepilogo»** («Controlla e invia»): controlla le risposte (ognuna ha «Modifica»), il prezzo («Stima…», «Su preventivo» o «Da concordare con il fornitore») e il riquadro «Cosa vede il fornitore». Con un fornitore CasaZen pagato in app compare anche il riquadro «Con un fornitore CasaZen paghi in app»: dopo l'invio autorizzi la carta, l'importo si addebita quando il fornitore accetta e a lavoro finito hai il tempo indicato nel riquadro (di norma 24 ore) per «Tutto a posto» o per segnalare un problema.
8. Premi **«Invia la richiesta»**.
9. Compare «Richiesta inviata a [fornitore]»: il fornitore decide («accetta, rifiuta oppure ti propone un altro orario»), tu sei avvisato appena risponde, e puoi annullare quando vuoi senza costi. Premi «Vedi la richiesta» per aprirla oppure «Fai un'altra richiesta».

Errori comuni:
- «Questo orario è appena stato preso: scegline un altro»: il fornitore ha ricevuto un'altra richiesta; torna al passo «Dettagli» e scegli un altro orario.
- «Questo fornitore al momento non è disponibile» o «non lavora nel comune dell'immobile»: torna a «Proposte» e scegli un altro fornitore.
- «Non siamo riusciti a inviare la richiesta. Riprova tra poco: le tue risposte sono ancora qui».
- «CasaZen non ha ricevuto la conferma. Controlla gli interventi prima di inviare di nuovo la richiesta»: apri **Interventi** per vedere se la richiesta c'è già, così non la mandi due volte.

> **Nota:** se scegli «Un servizio esterno», il percorso finisce con «Ho scelto un servizio esterno»: **CasaZen non invia nulla**. Il lavoro si organizza sul sito del servizio esterno e non lo trovi in Interventi.

### Richiedere un servizio dal Marketplace
**Ti serve:** il permesso di richiedere interventi e un fornitore del Marketplace con il servizio che ti serve.
1. In **Marketplace** apri la scheda del fornitore e, in «Servizi», premi «Richiedi» sul servizio.
2. Si apre **«Richiedi il servizio»**. In cima vedi il servizio scelto: foto, nome, fornitore, prezzo e durata e, se lo paghi in app, «Garanzia CasaZen compresa».
3. In «Dove serve», scegli **«Per quale immobile?»**. Con un immobile puoi aprire «Collega a un soggiorno (facoltativo)»: il giorno resta tra arrivo e partenza. Se il fornitore non offre il servizio per quella casa, la pagina lo dice: scegli un altro immobile o torna al Marketplace.
4. In «Quando» scegli il **giorno** e uno degli **orari liberi** del fornitore. Se il servizio non ha una durata, scrivi tu l'ora di inizio e la durata.
5. Scrivi le **note** (facoltative) e controlla la lista «Cosa deve fare il fornitore», con i tuoi punti.
6. Premi **«Invia la richiesta»**. Compare «Richiesta inviata a [fornitore]», come per «Richiedi un intervento». Per un servizio a prezzo fisso pagato in app il pulsante è invece «Prenota e paga» ([[marketplace#prenotare-e-pagare-un-servizio-a-prezzo-fisso]]).

Errori comuni:
- «Scegli uno degli orari liberi.»: manca l'orario; sceglilo e premi di nuovo il pulsante.
- «CasaZen non ha ricevuto la conferma. Controlla i servizi richiesti prima di inviare di nuovo.»: apri **Interventi** per vedere se la richiesta c'è già.

### Chiedere un preventivo a un fornitore
**Ti serve:** il permesso di richiedere interventi e la funzione attiva per la tua organizzazione.
1. In **Marketplace**, nell'elenco dei fornitori, premi **«Richiedi un preventivo»** sulla card del fornitore (oppure nella sua scheda, dopo «Vedi la scheda»).
2. Si apre il pannello **«Richiedi un preventivo»** con il nome del fornitore in cima. Non scegli un servizio.
3. Scegli l'**immobile** (se hai aperto il Marketplace da un immobile è già scelto) e, se il fornitore fa più lavori, il **tipo di intervento**. In «Descrivi il lavoro» scrivi cosa serve. Se vuoi, indica le date preferite in «Dal» e «Al»: il fornitore le legge insieme alla descrizione. Se la funzione è attiva, puoi aggiungere anche fino a 5 foto, senza persone o documenti.
4. Premi **«Invia la richiesta»**. La richiesta va solo a quel fornitore, senza fornitori di riserva, e non viene mai accettata da sola: il fornitore risponde con il preventivo, che accetti o rifiuti come gli altri ([[marketplace#importo-finale-e-conferma]]).
5. Quando il fornitore risponde, in **Interventi** la riga mostra «Valuta preventivo»: apri il pannello per leggere le voci, il totale e le foto di entrambi.

### Dare un voto al fornitore
**Ti serve:** il permesso di richiedere interventi, la funzione attiva per la tua organizzazione e un intervento concluso o pagato.
1. In **Interventi** apri l'intervento e trova **«Com'è andata?»**.
2. Scegli da 1 a 5 stelle: il voto si salva subito. Per cambiarlo scegli un'altra stella.
3. Nel **Marketplace** la card del fornitore mostra la media dei voti e il numero di lavori. Finché non ci sono voti la stella non compare.

### Prenotare e pagare un servizio a prezzo fisso
> **Su attivazione:** solo per i fornitori del Marketplace che ricevono pagamenti online da CasaZen.

**Ti serve:** una carta e un servizio a prezzo fisso, non su preventivo.
1. In «Richiedi il servizio» compila immobile, giorno e orario e premi **«Prenota e paga»**: CasaZen registra la richiesta e apre subito il pagamento.
2. Inserisci i dati della carta e autorizza l'importo. La banca può chiederti una conferma (3-D Secure): dopo ritorni alla stessa pagina.
3. Compare **«Servizio prenotato»**: il pagamento è autorizzato sulla carta, il fornitore conferma entro l'orario indicato, l'addebito avviene quando accetta e, se rifiuta, l'importo si sblocca sulla carta. Se Stripe sta ancora confermando, la pagina si aggiorna da sola.
4. Premi «Vedi il servizio» per seguirlo in **Interventi**.

Se chiudi il pagamento o la carta non viene autorizzata, compare «Pagamento non completato»: il servizio è registrato, ma il fornitore può confermarlo solo dopo l'autorizzazione. Premi **«Riprova il pagamento»**: paghi lo stesso servizio, senza crearne un altro. Puoi autorizzare anche più tardi dalla pagina dell'intervento.

### Chiedere un servizio senza immobile
> **Su attivazione:** la scelta «Nessun immobile» compare solo dove è attiva e a chi ha accesso a tutta l'organizzazione.

1. In «Richiedi un intervento» scegli **«Nessun immobile»** nel passo «Immobile»; in «Richiedi il servizio» scegli «Nessun immobile» in «Per quale immobile?».
2. Scrivi in **«Dove»** l'indirizzo o il punto d'incontro (al massimo 200 caratteri). È obbligatorio per i lavori sul posto, le consegne e i noleggi; per i servizi agli ospiti (check-in, escursioni) e per gli eventi è facoltativo.
3. Scegli il fornitore, il giorno e l'orario come per una casa e invia. Il soggiorno non si collega e la richiesta non va ai fornitori di riserva.

Errori comuni:
- «Scrivi dove: un indirizzo o un punto d'incontro.»: «Dove» è vuoto per un servizio che lo richiede.
- «Un soggiorno si può collegare solo a una richiesta per un immobile.»: scegli un immobile o togli il soggiorno.

### Descrivere il lavoro a parole
> **Su attivazione:** il riquadro compare solo dove CasaZen ha l'assistente AI attivo.

1. Nel passo **«Chi»**, sopra le scelte, trovi «Preferisci raccontarcelo?».
2. Scrivi di cosa hai bisogno (almeno 8 caratteri, al massimo 600). Per esempio: «Il rubinetto della cucina perde, serve qualcuno domani mattina». Più dettagli dai (dove, da quando, per quando), più preciso è il consiglio. **Non scrivere nomi, telefoni o documenti degli ospiti.**
3. Premi «Suggerisci con l'AI». Compare «Ti consiglio»: il servizio, l'urgenza, una nota per il fornitore e chi coinvolgere.
4. Premi «Vedi i fornitori» (o «Vedi i servizi esterni») per usare il consiglio: il percorso continua da lì e **puoi cambiare tutto**. Con «Cambia le parole» riscrivi, con «Scelgo io» chiudi l'assistente.

L'AI non decide e non invia nulla: propone, e la richiesta parte solo quando premi «Invia la richiesta». Se non riesce a darti un consiglio (per esempio «Il consiglio dell'AI non è disponibile al momento»), scegli tu il servizio.

### Richiedere le pulizie dopo un check-out
1. Apri la scheda della prenotazione e, nella parte del soggiorno, premi «Richiedi le pulizie» (per un altro lavoro, «Altro intervento»). Oppure usa «Richiedi le pulizie» alla fine del check-out.
2. Il percorso si apre già con la casa, il soggiorno e il servizio «Pulizie» scelti, e il giorno di partenza degli ospiti.
3. Nel passo «Dettagli» CasaZen consiglia la **fascia giusta**: da quando gli ospiti partono (per impostazione predefinita alle 10:00, oppure l'orario di check-out dell'immobile) fino a quando arrivano i prossimi (per impostazione predefinita dalle 15:00, oppure l'orario di check-in dell'immobile). Con «Mostra tutti gli orari» vedi anche gli altri.
4. Prosegui fino a «Invia la richiesta».

### Seguire un intervento
1. Apri **Affitti brevi › Immobili › Interventi**.
2. Scegli un filtro rapido («In attesa», «In corso», «Da pagare», «Conclusi»), oppure cerca per tipo, immobile o fornitore. Puoi filtrare per «Tipo», «Immobile», «Fornitore» e «Giorno del lavoro».
3. Premi una riga: si apre un riquadro con «Apri la scheda» per la pagina completa. Nell'elenco vedi quando, il fornitore, lo stato e il prezzo («Da definire» se non è ancora noto), con la somma tornata se c'è stato un rimborso. Se il lavoro è oggi e gli ospiti arrivano, sotto il giorno leggi l'orario di arrivo. Sugli schermi più stretti l'elenco diventa a schede. Lo stato «Problema segnalato» indica una segnalazione aperta.
4. Nel pannello e nella pagina leggi in ordine: cosa succede adesso e cosa succede dopo, dove sono i soldi, i movimenti con i riferimenti Stripe, la prova del fornitore, «Quando e dove», il lavoro, il fornitore (con telefono, e-mail e, per i tuoi fornitori di fiducia, «Scrivi su WhatsApp»; se gestisci il suo portale, anche «Apri portale fornitore») e la «Cronologia». L'urgenza compare in «Quando e dove» solo se è alta o è un'emergenza. I pulsanti di ciò che puoi fare sono in fondo.
5. Dal menu «⋯» della riga puoi aprire l'immobile («Apri l'immobile»), il soggiorno («Apri il soggiorno»), chiamare il fornitore o annullare.

Ti avvisiamo noi quando il fornitore risponde o cambia qualcosa: non serve ricaricare la pagina.

### Scrivere a un fornitore su WhatsApp
WhatsApp si usa solo con i tuoi **fornitori di fiducia**, quelli che hai invitato tu. Con i fornitori del Marketplace CasaZen si comunica solo dentro CasaZen: per loro il pulsante non c'è.

1. Apri la pagina dell'intervento affidato a un tuo fornitore di fiducia.
2. Nella scheda «Fornitore» premi «Scrivi su WhatsApp». Si apre, in una nuova scheda, la chat con il numero del fornitore su WhatsApp (sul telefono l'app WhatsApp o WhatsApp Business, sul computer WhatsApp Web o l'app desktop).
3. Il messaggio è già scritto: dice quale richiesta, per quale casa e per quale giorno. Modificalo se vuoi e invialo da WhatsApp.
4. Torna alla scheda di CasaZen per continuare. Ogni volta che premi di nuovo il pulsante si riapre la stessa chat, con i messaggi precedenti.

Per i fornitori di fiducia lo stesso pulsante c'è nel riquadro che si apre premendo una riga di **Interventi**, nel menu «⋯» della riga e nei «Contatti» della scheda del fornitore.

> **Attenzione:** la conversazione resta solo in WhatsApp: CasaZen non la vede e non la salva, e quello che concordi in chat (orario, prezzo) non cambia la richiesta. Per spostare l'orario o confermare un importo usa i pulsanti della pagina dell'intervento. Il pulsante compare solo per un fornitore di fiducia che ha indicato un numero di telefono; un numero senza prefisso internazionale è considerato italiano.

### Sollecitare un fornitore
1. Apri la pagina dell'intervento in stato «Richiesto».
2. Nel «Prossimo passo» premi «Sollecita». Compare «Sollecito inviato al fornitore».
3. Se hai già sollecitato da poco, il pulsante dice «Puoi sollecitare tra…»: aspetta e riprova. Vedi anche «Ultimo sollecito».

Serve poter modificare gli immobili. Il sollecito non si può ritirare.

### Scegliere chi paga un intervento
> **Su attivazione.**

1. Apri l'intervento da **Interventi** (riquadro o pagina completa) e trova «Chi paga».
2. Scegli «Proprietario» oppure «Agenzia», come previsto dal mandato: i costi non si addebitano all'ospite. La scelta si salva subito.
3. Se l'opzione non si può usare (per esempio l'immobile non ha un proprietario attivo), sotto compare il motivo e resta la scelta precedente.
4. Puoi scegliere chi paga già quando chiedi il lavoro: in «Richiedi un intervento» la scelta è nel passo «Riepilogo», in «Richiedi il servizio» prima dell'invio.

### Cambiare il fornitore di una richiesta inviata
> **Su attivazione.**

1. Apri l'intervento in stato «Richiesto». «Cambia» compare accanto al fornitore solo finché nessuno ha preso in carico la richiesta e se non l'hai mandata anche a fornitori di riserva.
2. Premi «Cambia»: si apre l'elenco dei fornitori disponibili per quell'immobile e quel tipo di lavoro.
3. Scegli il nuovo fornitore e leggi cosa succede: il fornitore precedente non vede più la richiesta, il nuovo risponde con il proprio prezzo (un preventivo o un orario proposti dal precedente vengono ritirati) e il tempo di risposta riparte.
4. Premi «Invia a…» con il nome del fornitore. Se il fornitore non è più disponibile o ha già un impegno in quell'orario, il messaggio resta nella finestra e puoi sceglierne un altro.

### Rispondere a un nuovo orario proposto
1. Apri l'intervento: il riquadro dice «[Fornitore] propone un altro orario» e mostra anche l'orario che avevi chiesto e l'eventuale messaggio.
2. Premi «Accetta l'orario»: l'intervento è confermato.
3. Oppure premi «Rifiuta»: la richiesta resta in attesa di un'altra risposta.

### Confermare l'importo finale
1. Apri l'intervento in stato «Completato»: compare «Conferma l'importo finale».
2. Leggi la cifra chiesta e il preventivo, poi premi «Conferma» seguito dall'importo.
3. Da qui puoi pagare.

### Pagare un intervento con la carta
> **Su attivazione:** il pagamento con la carta compare solo per i fornitori che possono ricevere pagamenti online da CasaZen.

**Ti serve:** un lavoro in stato «Completato», il permesso di modificare gli immobili, una carta e un fornitore che riceve pagamenti online da CasaZen.
1. Apri l'intervento: il riquadro dice «Lavoro fatto: resta il pagamento».
2. Premi «Paga» (con la cifra, per esempio «Paga € 80,00»).
3. Nella finestra «Paga l'intervento» inserisci i dati della carta e conferma.
4. Compare «Pagamento inviato: aspettiamo la conferma di Stripe». La pagina si aggiorna da sola e l'intervento passa a «Pagato» quando Stripe conferma.
5. Se la carta viene rifiutata, compare «Il pagamento non è andato a buon fine. Controlla la carta o prova con un'altra»: premi di nuovo «Paga».

Serve poter modificare gli immobili. Un pagamento andato a buon fine non si ritira da qui.

### Segnalare un problema su un lavoro finito
> **Su attivazione:** solo per i fornitori del marketplace pagati online in CasaZen.

**Ti serve:** un lavoro finito da meno del tempo indicato nel riquadro «Garanzia CasaZen» (di norma 24 ore) e il permesso di modificare gli immobili.
1. Apri l'intervento e, nel riquadro «Garanzia CasaZen», premi «Segnala un problema».
2. In «Che cosa non va?» scegli il motivo e descrivi il problema. Con «Altro» la descrizione è obbligatoria.
3. Se compare «Cosa chiedi?», scegli che cosa chiedi e, se vuoi, premi «Aggiungi una tua foto» (fino a 3).
4. Premi «Invia la segnalazione»: il pagamento al fornitore si ferma. Se una foto non si carica, la finestra dice quale: puoi aggiungerla di nuovo dalla scheda «La tua segnalazione».
5. Segui la scheda «La tua segnalazione»: risposta del fornitore, foto ed esito. Se compare la valutazione dell'AI e non sei d'accordo, premi «Chiedi che la riveda una persona» prima della data indicata.
6. Se il fornitore propone di tornare a sistemare, rispondi con «Va bene, torni pure» o «No, preferisco il rimborso» (vedi [[marketplace#rispondere-al-fornitore-che-propone-di-tornare]]). Se torna e poi è tutto a posto, premi «Ritira la segnalazione».

### Rispondere al fornitore che propone di tornare
**Ti serve:** una segnalazione aperta in cui il fornitore propone di tornare a sistemare, e il permesso di modificare gli immobili.
1. Apri l'intervento: nella scheda «La tua segnalazione» leggi «Il fornitore propone di tornare a sistemare».
2. Premi «Va bene, torni pure» se vuoi che torni, oppure «No, preferisco il rimborso» se preferisci che decida CasaZen. Si risponde una volta sola.
3. Se hai accettato, concorda l'orario nei messaggi con il fornitore. La segnalazione resta aperta: quando il lavoro è a posto premi «Ritira la segnalazione»; altrimenti decide CasaZen.
4. Il fornitore vede la tua risposta nella sua richiesta.

### Segnare un intervento come pagato
**Ti serve:** un lavoro in stato «Completato», il permesso di richiedere interventi e di aver già pagato il fornitore fuori da CasaZen. L'operazione non si annulla.
1. Apri l'intervento e guarda «Controlla il lavoro prima di pagare»: le voci fatte e non fatte con l'orario, le foto Prima e Dopo, il resoconto. Se leggi «Nessuna prova del lavoro», il fornitore non ha lasciato né lista né foto: chiedigli conto del lavoro.
2. Paga il fornitore come vi siete accordati (contanti, bonifico…) e premi «Segna come pagato».
3. Spunta «Ho controllato il lavoro del fornitore» (oppure «Pago anche senza prove del lavoro»): senza la casella il pulsante resta spento. Nella finestra leggi anche: «CasaZen non effettua il pagamento: questo segna solo che l'hai già fatto» e «L'operazione non si può annullare e il fornitore riceverà una notifica».
4. Premi «Sì, ho pagato». Compare «Segnato come pagato».

Può farlo anche un collaboratore che può richiedere interventi.

### Annullare un intervento
1. Apri l'intervento e, dal menu «⋯», premi «Annulla intervento».
2. Scrivi **perché** annulli: il fornitore legge il motivo (al massimo 500 caratteri).
3. Premi «Annulla intervento». Compare «Intervento annullato».

Cosa succede: annullare è **sempre gratuito**; il fornitore riceve subito un avviso con il tuo motivo e l'intervento **non si può riaprire** (per riaverlo lo richiedi di nuovo). Se il lavoro risulta già iniziato, la finestra ti avvisa: se il fornitore ha già lavorato, mettetevi d'accordo direttamente. Serve poter modificare gli immobili.

### Richiedere di nuovo un intervento
1. Apri un intervento rifiutato, annullato o concluso.
2. Premi «Invia a un altro fornitore» (dopo un rifiuto) oppure «Richiedi di nuovo».
3. Si apre la richiesta guidata già compilata con la stessa casa e lo stesso tipo di lavoro. Dopo un rifiuto il fornitore che ha detto no non viene riproposto; negli altri casi sì.

### Invitare un fornitore di fiducia
> **Su attivazione** e solo per l'amministratore ([[per-iniziare#cosa-significa-su-attivazione]]).

**Ti serve:** il piano Agency Base, l'e-mail del fornitore (la stessa con cui si registrerà) e, se vuoi, le case a cui assegnarlo.

1. Apri **Affitti brevi › Impostazioni › Fornitori fidati** e premi «Invita fornitore».
2. Scrivi l'«Email fornitore»: dev'essere quella con cui il fornitore si registrerà.
3. Scegli le «Proprietà assegnate». Se non ne scegli nessuna, il fornitore lavora su tutte le tue proprietà.
4. Premi «Invia invito». Compare «Invito inviato: il fornitore riceve un'e-mail con il link per accettare.»
5. Il rapporto inizia **quando il titolare del profilo accetta**: da quel momento il fornitore compare nell'elenco e tra le proposte delle tue richieste.

L'e-mail con il link parte subito. Se dopo qualche minuto il fornitore non l'ha ricevuta, controlla che l'indirizzo sia giusto e la cartella dello spam. Il fornitore apre il link, crea l'account (o accede) con **quella e-mail** e accetta: i suoi passi sono in [[area-fornitore#registrarsi-con-un-invito]]. Per scegliere un fornitore dal Marketplace usa invece «Cerca fornitori nel marketplace CasaZen».

### Gestire il portale di un fornitore per suo conto
> **Su attivazione** e solo per l'amministratore ([[per-iniziare#cosa-significa-su-attivazione]]).

1. Attiva l'opzione in uno di questi modi:
   - nell'invito, spunta «Gestione del portale per conto del fornitore» prima di premere «Invia invito». L'opzione vale dal momento in cui il fornitore accetta;
   - per un fornitore già nell'elenco, in **Fornitori fidati** premi «Modifica», accendi «Gestione del portale per conto del fornitore» e premi «Salva».
2. Sulla scheda del fornitore leggi «Portale gestibile dall'agenzia per conto del fornitore» e premi «Apri portale fornitore». Trovi lo stesso pulsante nella scheda «Fornitore» di un suo intervento, nel pannello e nella pagina.
3. In alto compare «Stai operando per conto di…». Usa le schede «Servizi», «Agenda» e «Richieste della tua agenzia».
4. In «Richieste della tua agenzia» premi «Accetta» sulla richiesta nuova. Compare «Richiesta accettata per conto del fornitore».
5. Premi «Esci dal portale» per tornare a **Fornitori fidati**.

Per smettere, premi «Modifica», spegni l'opzione e salva: il pulsante «Apri portale fornitore» sparisce. Anche rimuovere il fornitore chiude l'accesso.

### Rimuovere un fornitore di fiducia
1. In **Fornitori fidati** premi «Rimuovi» sulla scheda del fornitore.
2. Conferma «Vuoi davvero rimuovere questo fornitore di fiducia?» con «Rimuovi». Compare «Fornitore rimosso».

I lavori già richiesti non cambiano; il fornitore non compare più tra le tue proposte.

### Inviare le richieste anche ai fornitori di riserva
> **Su attivazione.**

1. Per tutte le richieste: apri **Impostazioni › Organizzazione** e attiva «Invia le richieste anche a fornitori di riserva».
2. Per una sola richiesta: nel passo «Riepilogo» lascia spuntata, oppure togli la spunta, a «Invia anche a delle riserve».
3. Dopo l'invio, nella pagina dell'intervento controlli «Fornitori contattati».

### Pagare dal link ricevuto per e-mail
1. Apri il link «Pagamento di un servizio» che ti è arrivato per e-mail.
2. Controlla professionista, servizio, immobile, voci e totale.
3. Premi «Paga [importo]» e inserisci i dati della carta.
4. Vedi «Stiamo confermando il pagamento» e poi «Pagamento ricevuto. Grazie!».

Se leggi «Questo link di pagamento non è valido o è stato sostituito da uno più recente», usa l'e-mail più recente. Se leggi «Questo pagamento non è più disponibile», potrebbe essere già stato saldato in altro modo o ritirato.

## Flussi completi

### Flusso: dalla richiesta al pagamento di un intervento
1. **Tu**: dopo un check-out apri la prenotazione e premi «Richiedi le pulizie» (vedi [[prenotazioni]]), oppure vai in **Interventi** e premi «Richiedi un intervento».
2. **Tu**: scegli immobile, servizio, fornitore, giorno e orario libero, urgenza e note, poi «Invia la richiesta» ([[marketplace#richiedere-un-intervento]]).
3. **CasaZen**: manda la richiesta al fornitore (e, dove è attivo, alle riserve) e ti avvisa appena risponde.
4. **Fornitore**: accetta, rifiuta o propone un altro orario (vedi [[area-fornitore]]). Se propone un altro orario, **tu** premi «Accetta l'orario» o «Rifiuta» ([[marketplace#rispondere-a-un-nuovo-orario-proposto]]).
5. **Fornitore**: fa il lavoro, lo segna «Completato» e indica l'importo. Se è molto sopra il preventivo, **tu** premi «Conferma l'importo».
6. **Tu**: premi «Paga» (carta, dentro CasaZen) oppure paghi fuori e premi «Segna come pagato» ([[marketplace#pagare-un-intervento-con-la-carta]]).
7. L'intervento passa a «Pagato». Per riaverlo, «Richiedi di nuovo».

### Flusso: il fornitore non risponde
1. La richiesta è in «Richiesto» e il «Prossimo passo» dice «In attesa che [fornitore] risponda».
2. **Tu**: dopo un po' premi «Sollecita» (una volta ogni 6 ore).
3. Con le riserve attive: dopo un'ora il lavoro passa al primo fornitore di riserva che accetta e il blocco «Fornitori contattati» te lo dice.
4. Senza riserve, o se nessuno accetta: dove l'annullamento automatico è attivo, CasaZen annulla la richiesta e ti avvisa; altrimenti resta «Richiesto» e decidi tu se aspettare, sollecitare o annullarla.
5. **Tu**: premi «Richiedi di nuovo» e scegli un altro fornitore.

## Regole e limiti
- **Tempo di risposta**: due ore per impostazione predefinita; un'ora per il fornitore scelto più un'ora di gara tra le riserve, quando sono attive. L'annullamento automatico per mancata risposta c'è solo dove è attivo; altrimenti la richiesta resta aperta. Le durate possono essere diverse sul tuo ambiente: vale sempre quella scritta nella pagina dell'intervento.
- **Sollecito**: una volta ogni 6 ore (impostazione predefinita).
- **Importo finale**: oltre il 20 % sopra il preventivo serve la tua conferma prima di pagare (impostazione predefinita).
- **Riserve**: fino a tre, scelte tra i fornitori liberi della zona e della categoria.
- **Note**: al massimo 1000 caratteri. **Descrizione per l'AI**: da 8 a 600 caratteri. **Dove** (richiesta senza immobile): al massimo 200 caratteri.
- **Durata** di un lavoro scelto da te: da 5 minuti a 24 ore. Il giorno e l'ora non possono essere nel passato.
- **Annullare** è sempre gratuito; l'intervento annullato non si riapre.
- **Permessi**: chiedere un intervento e segnare un pagamento richiedono il permesso di richiedere interventi; sollecitare, rispondere a un orario, confermare l'importo, pagare con la carta e annullare richiedono il permesso di modificare gli immobili. Senza permesso il pulsante non compare e il «Prossimo passo» ti porta all'elenco.
- **Fornitori fidati**: solo l'amministratore dell'organizzazione e solo dove la voce è attivata.
- **Portale per conto del fornitore**: solo con l'opzione attiva sulla scheda del fornitore. Puoi accettare solo le richieste della tua agenzia. I nomi degli altri clienti, il profilo e la fatturazione del fornitore restano nascosti.
- **Dati degli ospiti**: il fornitore non li vede mai.
- **Servizi esterni**: CasaZen non li gestisce né li segue in «Interventi».
- **Pagamento online**: dipende dal fornitore; l'importo minimo è 0,50 €; il link di pagamento vale 30 giorni.

## Domande frequenti

### Perché non vedo nessun fornitore?
Quasi sempre manca il comune dell'immobile: aggiungilo dalla scheda dell'immobile (**Immobili › Modifica**) scegliendolo dall'elenco ufficiale. Altrimenti, nella tua zona non c'è ancora un fornitore per quella categoria: vedi i servizi esterni nel gruppo «Servizi esterni».

### Posso chiedere un intervento senza un soggiorno?
Sì. La richiesta riguarda la casa; il soggiorno si collega solo se vuoi, nel passo «Dettagli».

### Posso chiedere un servizio che non riguarda una casa?
Sì, dove la funzione è attiva e se hai accesso a tutta l'organizzazione: scegli «Nessun immobile» e scrivi in «Dove» l'indirizzo o il punto d'incontro ([[marketplace#chiedere-un-servizio-senza-immobile]]).

### Con «Prenota e paga» il servizio è già confermato?
No. L'importo è solo autorizzato sulla carta: il servizio è confermato quando il fornitore accetta, e solo allora avviene l'addebito. Se il fornitore rifiuta, l'importo si sblocca.

### Il fornitore vede i dati dei miei ospiti?
No. Vede il comune e il CAP prima di accettare e l'indirizzo dopo; se colleghi un soggiorno vede solo le date.

### Posso pagare in contanti o con bonifico?
Sì. Paghi come vi siete accordati e poi premi «Segna come pagato». CasaZen non esegue quel pagamento e non lo può annullare per te.

### CasaZen mi addebita una commissione?
Nelle schede e nel pagamento dell'intervento non vedi nessun importo di commissione: paghi l'importo del lavoro. Se hai dubbi sulla fattura del fornitore, chiedila a lui.

### Posso annullare quando il lavoro è già iniziato?
Sì, annullare è gratuito, ma se il fornitore ha già lavorato dovete accordarvi direttamente.

### Ho una perdita d'acqua o un guasto urgente: cosa faccio?
Chiama subito un tecnico di fiducia e, se c'è un pericolo (acqua che allaga, odore di gas, scintille, fumo), i vigili del fuoco (115) o il numero unico di emergenza (112). CasaZen non è un servizio di pronto intervento: una richiesta non è una telefonata, il fornitore ha di norma due ore per rispondere e «Emergenza» non accorcia l'attesa. Puoi mandare la richiesta anche subito, ma non aspettare la risposta per metterti in sicurezza.

### Il fornitore non risponde alla mia richiesta: cosa faccio?
Guarda l'orario scritto nella pagina dell'intervento («Ha tempo per rispondere fino a…») e premi «Sollecita» (una volta ogni 6 ore). Se non puoi aspettare, annulla la richiesta (è gratuito) e scegline un altro fornitore con «Richiedi di nuovo». Dove l'annullamento automatico è attivo CasaZen la annulla da sola passato il tempo e ti avvisa; dove non è attivo la richiesta resta aperta finché non la chiudi tu.

### Posso usare il mio idraulico di sempre?
Sì, se la tua organizzazione ha «Fornitori fidati»: invitalo con la sua e-mail. Quando accetta lo trovi tra le proposte.

## Glossario
- **Intervento**: una richiesta di lavoro che mandi a un fornitore e segui fino al pagamento.
- **Fornitore CasaZen**: professionista iscritto a CasaZen, che lavora nei comuni che ha scelto.
- **Fornitore di fiducia**: fornitore che hai invitato tu.
- **Riserva**: fornitore che riceve la richiesta insieme al primo e subentra se questo non risponde.
- **Servizio esterno**: servizio di un'azienda esterna a CasaZen; il lavoro si organizza sul suo sito.
- **Preventivo**: prezzo che il fornitore propone prima del lavoro.
- **Prossimo passo**: il riquadro che dice cosa fare adesso e a chi tocca.
- **Consigliato**: segno sul fornitore messo meglio nell'ordine per affidabilità e disponibilità, solo se è davvero davanti agli altri.
- **Verificato**: segno su un fornitore con profilo attivo e partita IVA indicata.
- **Marketplace**: la voce di menu dove trovi i fornitori CasaZen della tua zona e, in altri gruppi, i collegamenti ai canali di vendita e agli strumenti.
- **Pronto intervento**: servizio di emergenza (tecnici o soccorsi) che risponde subito; CasaZen non lo è.

## Vedi anche
- [[area-fornitore]]: come i fornitori ricevono, accettano e si fanno pagare.
- [[vetrina-fornitore]]: la pagina pubblica di un fornitore.
- [[immobili]]: il comune e gli orari di check-in e check-out dell'immobile.
- [[prenotazioni]]: le pulizie dal soggiorno.
- [[canali-channel-manager]]: gli altri gruppi del Marketplace (canali e funzioni).
- [[affitti-lunghi]]: gli interventi negli affitti lunghi.
- [[dominio-incorpora]]: Google Tag Manager sul tuo dominio.

## Servizi nel portale ospiti

In **Portale ospiti → Fornitori di fiducia**, cerca per nome del servizio o del fornitore. Puoi filtrare per categoria, prezzo massimo e visibilità. Apri **Configura**, imposta la commissione e seleziona **Esponi nel portale**. La scheda nel soggiorno mostra il prezzo finale. Le schede usano la prima foto del servizio e una copertina predefinita quando manca.
