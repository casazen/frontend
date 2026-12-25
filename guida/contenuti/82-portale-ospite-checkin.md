---
id: portale-ospite
titolo: Portale ospite
sezione: Sito e portali
ordine: 82
riassunto: La pagina personale che ogni ospite riceve per il suo soggiorno: check-in online, guida della casa, servizi, chat, pagamenti, documenti e recensione, in cinque lingue. Come la prepari, come mandi il link, cosa vede l'ospite e quando, e cosa vedi tu delle sue azioni.
chi: [ospite, gestore, amministratore]
dove: Impostazioni › Portale ospiti · Prenotazioni › scheda di una prenotazione › «Accesso ospite» · Cruscotto › «Richieste ospiti»
parole_chiave: [portale ospite, offerta all'ospite, una notte in più, proposta di altre date, ritirare l'offerta, messaggi ospite, copiare il Wi-Fi, carrello degli extra, pagare più extra insieme, richieste degli ospiti, richieste extra, approvare un extra, link personale, check-in online, guida della casa, istruzioni di arrivo, servizi, extra, chat, documenti, recensione, privacy, lingue, tedesco, francese, spagnolo, QR, codice di accesso, serratura, ospite, I miei soggiorni, prepara il tuo arrivo, link scaduto, Wi-Fi]
copre: [/app/short-rent/settings/guest-portal, /app/short-rent/settings/house-guide, /app/short-rent/guest-requests, /s/:slug, /s/action/checkin/:token, /s/action/documents/:documentId, /s/action/org/:orgSlug/review/:bookingId, /s/action/org/:orgSlug/cancellation/:bookingId, /checkin/:token, /documents/view/:documentId, /app/guest-stays]
stato: su-attivazione
fonte_codice: [frontend/src/features/guest-portal/guest-portal-page.tsx, frontend/src/features/guest-portal/stay-guide.tsx, frontend/src/features/guest-portal/stay-chat.tsx, frontend/src/features/guest-portal/stay-booking.tsx, frontend/src/features/guest-portal/stay-offer-card.tsx, frontend/src/features/bookings/components/stay-offer-panel.tsx, frontend/src/features/guest-portal/stay-extras-cart.tsx, backend/Casazen.Infrastructure/GuestPortal/GuestHostExtraService.Cart.cs, frontend/src/features/guest-requests/guest-requests-page.tsx, frontend/src/features/guest-requests/guest-request-model.ts, frontend/src/features/guest-portal/stay-extra-sheet.tsx, frontend/src/features/guest-portal/guest-linked-section.tsx, frontend/src/features/guest-portal/linked-stay-paths.ts, frontend/src/features/guest-portal/guest-portal-payments.tsx, frontend/src/features/guest-portal/guest-portal-stay-change.tsx, frontend/src/features/guest-portal/guest-portal-privacy.tsx, frontend/src/features/guest-portal/guest-account-stays-page.tsx, frontend/src/features/guest-portal/house-guide-fields.ts, frontend/src/features/settings/guest-portal-settings-page.tsx, frontend/src/features/onboarding/components/guest-portal-setup.tsx, frontend/src/features/bookings/components/guest-portal-link-panel.tsx, frontend/src/features/bookings/components/guest-stay-change-panel.tsx, frontend/src/features/checkin/checkin-page.tsx, frontend/src/features/checkin/lib/guest-locale.ts, frontend/src/features/checkin/tourist-tax-step.tsx, frontend/src/features/checkin/ConsentStep.tsx, frontend/src/features/checkin/identity-step.tsx, frontend/src/pages/DoorCheckInPage.tsx, backend/Casazen.Core/GuestPortal/GuestPortalRules.cs, backend/Casazen.Core/GuestPortal/PortalContext.cs, backend/Casazen.Core/GuestPortal/IGuestPortalEmailService.cs, backend/Casazen.Core/GuestPortal/GuestPortalSetup.cs, backend/Casazen.Core/Entities/GuestPortalLink.cs, backend/Casazen.Web/Controllers/GuestPortalLinkController.cs, backend/Casazen.Web/Controllers/GuestPortalSetupController.cs, backend/Casazen.Web/Controllers/GuestPortalOverviewController.cs, backend/Casazen.Web/Controllers/PublicGuestCheckInController.cs, backend/Casazen.Infrastructure/GuestPortal/GuestStayLinkProvider.cs, backend/Casazen.Infrastructure/Services/AccessCodeService.cs, backend/Casazen.Core/Features/FeatureFlags.cs, frontend/src/features/checkin/components/checkin-receipt.tsx, frontend/src/features/guest-portal/stay-redesign.tsx]
---

## In breve
Dal soggiorno apri **Pagamenti** per il saldo e per scaricare i documenti già emessi. In **Servizi ed extra** gli ordini degli extra della casa precedono le offerte. Anche sul telefono vedi la categoria e, se presente, la foto del servizio. Puoi cercare e ordinare direttamente nel catalogo. Con **Filtri** imposti anche il prezzo massimo. L’orario concordato compare solo dopo la conferma del pagamento. Nel check-in puoi scegliere il documento o compilare a mano prima del QR per passare al telefono.

Il **portale ospite** è una pagina personale che l'ospite apre dal telefono con un **link**, senza account. Raccoglie tutto il suo soggiorno: i dati della prenotazione, il **check-in online**, la **guida della casa** con le istruzioni di arrivo, i servizi e gli extra, la chat con te, i pagamenti, i documenti e la recensione. Parla **italiano, inglese, tedesco, francese e spagnolo**.

Ogni prenotazione confermata ha il suo link, di qualunque origine (tuo sito, portali, inserita da te). Tu lo mandi o lo copi dalla scheda della prenotazione e prepari il portale una volta per casa da **Impostazioni › Portale ospiti**. Il portale è **su attivazione** ([[per-iniziare#cosa-significa-su-attivazione]]): di partenza è spento, e finché non è attivo sul tuo account restano i link separati di check-in, cancellazione, recensione e documenti. Se non vedi «Portale ospiti» in Impostazioni o «Accesso ospite» nella prenotazione, chiedine l'attivazione all'assistenza di CasaZen: in alto premi **Guida** e scegli «Scrivi all'assistenza».

Due durate da non confondere: il **link del check-in** vale 7 giorni dall'invio; il **link personale del portale** vale fino alla fine del 30° giorno dopo la partenza.

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Link personale del soggiorno | Un indirizzo privato per ogni prenotazione che porta l'ospite al suo portale | Prenotazione › «Accesso ospite» | gestore, amministratore | Su attivazione | Preparare e mandare il link del portale |
| Invio dell'e-mail «Prepara il tuo arrivo» | Manda all'ospite il link con un'e-mail col tuo marchio | Prenotazione › «Accesso ospite» › «Invia email» | gestore, amministratore | Su attivazione | Preparare e mandare il link del portale |
| Rigenerare o revocare il link | Il link vecchio smette di funzionare | «Accesso ospite» › «Impostazioni» › «Rigenera link» · «Revoca link» | gestore, amministratore | Su attivazione | Rigenerare o revocare il link |
| Configurazione del portale | Sette passaggi per ogni casa: marchio, guida, extra, fornitori, chat, recensioni, regole dei portali | Impostazioni › Portale ospiti | gestore con il permesso sul portale ospiti | Su attivazione | Configurare il portale di una casa |
| Check-in online dell'ospite | Dati degli ospiti, documento, tassa di soggiorno, verifica d'identità, consensi | Portale › «Check-in online» | ospite | Su attivazione | Fare il check-in online (per l'ospite) |
| Guida della casa | Istruzioni di arrivo, Wi-Fi, regole, consigli sulla zona, contatti | Portale › «Guida della casa» | ospite | Su attivazione | Scrivere la guida della casa |
| Servizi ed extra | Gli extra che offri, ordinabili e pagabili dal portale | Portale › «Servizi e extra» | ospite | Su attivazione | Configurare il portale di una casa |
| Nuova pagina del soggiorno | Foto della casa a tutta pagina, saluto con il nome dell'ospite, «Prima di partire» con le cose da fare e l'avanzamento, extra, guida e riepilogo della prenotazione; sezioni in alto sul computer e in basso sul telefono | Portale › «Soggiorno» | ospite | Su attivazione | Come funziona |
| Extra pagati dopo l'approvazione | Per un extra da approvare l'ospite non paga e non blocca la carta finché non approvi; dopo l'approvazione paga entro la scadenza | Portale › «Extra dell'host» · Prenotazione › «Servizi e ordini» | ospite, gestore | Su attivazione | Approvare un extra che l'ospite paga dopo |
| Carrello degli extra | L'ospite mette nel carrello gli extra della casa a conferma immediata e quelli che hai approvato, e li paga tutti insieme con un solo pagamento | Portale › «Extra» · «Soggiorno» › «Paga tutto» | ospite | Su attivazione | Come funziona |
| Richieste degli ospiti | Gli extra chiesti dal portale da approvare o rifiutare, in quattro elenchi: da decidere, in attesa del pagamento, confermate, rifiutate o annullate; avviso, campanella, notifica sul telefono ed e-mail a ogni nuova richiesta | Cruscotto › «Richieste ospiti» · in alto nella prenotazione | gestore, amministratore | Su attivazione | Decidere le richieste degli ospiti |
| Chat con l'host | Messaggi tra ospite e host; risposte automatiche opzionali (funzione a parte, su attivazione) | Portale › «Chat con l'host» | ospite, gestore | Su attivazione | Come funziona |
| Pagamenti e documenti | Saldo, tassa di soggiorno, ricevute e documenti in PDF | Portale › «Pagamenti», «Documenti e ricevute» | ospite | Su attivazione | Come funziona |
| Modifica del soggiorno | L'ospite chiede nuove date o ospiti, tu approvi o rifiuti | Portale › «Informazioni sulla prenotazione» | ospite, gestore | Su attivazione | Rispondere a una richiesta di modifica del soggiorno |
| Offerta all'ospite | Un agente propone una notte in più o altre date: l'ospite accetta o rifiuta, tu puoi ritirarla | Portale › «Informazioni sulla prenotazione» · prenotazione › «Portale ospite» | ospite, gestore | Su attivazione | Ritirare un'offerta fatta all'ospite |
| Cancellazione e recensione | L'ospite annulla (prenotazioni dirette) e, dopo il soggiorno, recensisce | Portale | ospite | Su attivazione | Come funziona |
| Richieste privacy | L'ospite chiede copia o cancellazione dei suoi dati | Portale › «Privacy e dati personali» | ospite, gestore | Su attivazione | Gestire una richiesta privacy dal portale |

## Come funziona

### Chi riceve un link e quando
- Hanno un link le prenotazioni **confermate**, con **check-in effettuato** o con **check-out effettuato**, di **qualsiasi origine**: tuo sito, Airbnb, Booking.com, inserite da te.
- **Non** hanno un link le richieste (da accettare), le prenotazioni annullate, quelle segnate «Non è arrivato» e quelle finite da più di 30 giorni.
- Il link funziona **fino alla fine del 30° giorno dopo la partenza**. Se sposti la partenza più avanti, il link si allunga.
- Ogni prenotazione ha **un solo link attivo** alla volta. L'indirizzo è lungo e casuale: chiunque lo abbia può aprire il portale, quindi mandalo solo all'ospite.
- Se un link già mandato resta aperto per una prenotazione poi annullata, l'ospite vede la prenotazione com'è (annullata), ma non le informazioni riservate.
- Il **link del check-in online** è un'altra cosa: vale 7 giorni dall'invio e, se ne generi uno nuovo, il vecchio smette di funzionare ([[ospiti-checkin]]). Con il portale attivo il link del check-in porta dentro la sezione «Check-in online» del portale.

### Come arriva il link all'ospite
- Dentro l'**e-mail di conferma** della prenotazione e dentro i messaggi del check-in online.
- Con l'e-mail **«Prepara il tuo arrivo»**, che mandi tu quando vuoi con **«Invia email»** (col tuo marchio e nella lingua dell'ospite).
- A mano: **«Copia link»** e lo mandi tu (WhatsApp, SMS…). Serve per le prenotazioni dei portali senza indirizzo e-mail dell'ospite.
- Per le prenotazioni dei portali che ci danno la chat, anche nella chat del portale.

### Cosa vede l'ospite
Il portale si apre sulla **pagina del soggiorno**: «Il tuo soggiorno» con arrivo, partenza, ospiti e codice prenotazione, e il **prossimo passo** da fare («Completa il check-in», «Paga la tassa di soggiorno» o «Guida della casa»). Sotto, solo le voci che la barra non ripete: «Informazioni sulla prenotazione», «Documenti e ricevute» (dopo la partenza anche «Privacy e dati personali») e, a check-in fatto, «Check-in completato». Le altre sezioni sono nella barra con «Soggiorno», «Guida», «Servizi», «Chat» e «Altro»: in basso sul telefono, a sinistra sul computer.

| Sezione | Cosa c'è |
|---|---|
| **Check-in online** | Il modulo per i dati degli ospiti (vedi sotto). Prima che si apra: «L'host ti avviserà quando potrai fare il check-in»; dopo l'invio: «Check-in completato» |
| **Guida della casa** | Indirizzo, istruzioni di arrivo, la casa, partenza, parcheggio, numeri utili, consigli sulla zona e regole della casa. L'indirizzo completo, le istruzioni di accesso, il codice della serratura e il Wi-Fi compaiono **solo dopo che il check-in online dell'ospite risulta completato**; per i soggiorni già finiti, annullati o «non arrivato» non compaiono mai |
| **Servizi e extra** | Gli extra che offri tu; con i fornitori, anche i loro servizi (funzione a parte, su attivazione) |
| **Chat con l'host** | I messaggi con te; se la conversazione è chiusa l'ospite li rilegge soltanto |
| **Informazioni sulla prenotazione** | Orario di arrivo (salvabile: «Arrivo tardi» o un'ora), modifica del soggiorno, «Cancella prenotazione», pagamenti, documenti, privacy, «I miei soggiorni» |
| **Pagamenti** | Totale del soggiorno, già versato, saldo con «Paga ora», tassa di soggiorno, pagamenti dei servizi |
| **Documenti e ricevute** | I PDF del soggiorno da scaricare; «Chiedi una correzione» per un dato sbagliato |
| **Recensione** | Dopo la partenza: «Scrivi una recensione», entro 14 giorni, con voto, commento facoltativo e «Mostra il mio nome» |
| **Privacy e dati personali** | «Richiedi una copia dei dati» e «Richiedi la cancellazione dei dati» |

**La prima pagina del portale.** Con la nuova grafica (su attivazione) il portale occupa tutto lo schermo. In cima c'è la prima foto della casa con il saluto all'ospite per nome (per esempio «Ciao Sophie, mancano 3 giorni»), le date, il numero di ospiti e **Vedi le foto** per sfogliare le altre. Usa le foto dell'annuncio della casa; se la casa non ne ha, l'immagine principale del tuo sito. La scheda **Prima di partire** (durante il soggiorno **Durante il soggiorno**) mostra con un cerchio quanti passi sono fatti e, per ognuno di quelli che restano, un pulsante: il check-in, un extra approvato da pagare con la scadenza, la tassa di soggiorno, il saldo e l'orario di arrivo. Sotto ci sono gli extra della casa con **Aggiungi** (conferma immediata) o **Richiedi** (su richiesta), e i collegamenti alla guida, ai consigli sulla zona e a ricevute e documenti. Sul computer le sezioni (Soggiorno, Check-in, Extra, Guida della casa, Messaggi) sono in alto e a destra c'è il riepilogo della prenotazione con gli orari della casa, l'indirizzo e il pulsante per scriverti. Sul telefono le sezioni sono in una barra in basso e la pagina mostra anche codice porta, Wi-Fi, come arrivare e orari. Quando il codice porta è disponibile, l'ospite preme **Mostra il codice** nel riquadro **Codice porta** (sul computer nel riepilogo della prenotazione) e lo vede lì, con **Copia**, senza aprire la guida; prima della disponibilità il riquadro dice quando arriverà. Un pallino o un numero sulla sezione segnala il check-in da fare e gli extra che aspettano l'ospite.

**La pagina degli extra e il check-in.** Con la nuova grafica la pagina **Extra** mostra in alto un avviso arancione quando un extra approvato aspetta il pagamento, poi **I tuoi extra** con lo stato di ognuno (Da pagare, In attesa, Confermato) e i passi fatti. Sotto ci sono le categorie e le schede degli extra con foto, prezzo e, per i fornitori, il nome del fornitore scelto da te. Una scheda si apre in un pannello per scegliere quantità, giorno e orario e per pagare. Con il pagamento con carta attivo, il portale controlla l'agenda del fornitore: i servizi senza orari liberi nei giorni del soggiorno restano in fondo con l'avviso «Non disponibile nelle date del tuo soggiorno» e non si possono richiedere, e nel pannello compaiono solo i giorni con orari liberi. Gli extra della casa che non si possono avere in quelle date (per esempio un ingresso anticipato con la notte prima già occupata) non vengono mostrati. Il check-in si apre a tutto schermo: sul computer a sinistra c'è la foto della casa con i passi da fare, sul telefono una barra in alto con l'avanzamento; il QR per continuare dal telefono è in evidenza. Alla fine l'ospite vede la conferma, il codice della porta se c'è e il Wi-Fi da copiare.

**Guida della casa, messaggi e prenotazione.** Con la nuova grafica anche le altre pagine del portale si aprono con la foto della casa in alto e il pulsante per tornare indietro. In **Guida della casa** il **Codice di ingresso** è in evidenza con **Mostra il codice** e **Copia**; accanto ci sono il **Wi-Fi** (con **Copia**, che copia la password se la guida la indica come «Password: …»), l'**indirizzo** con **Apri in Mappe** e gli **orari** di arrivo e partenza. Prima del check-in queste schede dicono quando compariranno i dati. Sotto, **In questa guida** elenca le sezioni scritte da te; ognuna si apre con un tocco, e le istruzioni di arrivo e di accesso divise in paragrafi diventano passi numerati. Chiudono le **Regole della casa** e **Non trovi qualcosa?** con il pulsante per scriverti. In **Messaggi** la conversazione è divisa per giorno: i messaggi dell'ospite a destra, i tuoi a sinistra, le risposte automatiche e i messaggi automatici con un colore a parte. L'ospite scrive in basso; con **Voglio parlare con l'host** il messaggio arriva a te anche quando le risposte automatiche sono attive. Accanto, **Risposte veloci nella guida** porta alle sezioni che hai compilato (Wi-Fi, arrivo, accesso, parcheggio, orari). **La tua prenotazione** riassume date, ospiti, codice e indirizzo, permette di indicare l'orario di arrivo e di chiedere una modifica, e raccoglie **Pagamenti**, **Documenti e ricevute**, **Privacy e dati personali**, **I miei soggiorni** e, per le prenotazioni dirette prima dell'arrivo, **Cancella prenotazione**. Pagamenti, documenti, privacy e recensione usano le stesse schede e gli stessi pulsanti.

**Extra da approvare, pagati dopo.** Con la funzione attiva, quando l'ospite chiede un extra che richiede la tua approvazione non paga nulla e la sua carta non viene bloccata. Quando approvi dalla prenotazione, l'ospite riceve un'e-mail con il link per pagare e una **scadenza**: 48 ore dall'approvazione, ma al più tardi 12 ore prima del servizio (se approvi a ridosso, l'ospite ha comunque almeno 2 ore). L'e-mail mostra la foto della casa, chi ha approvato, l'importo e il pulsante **Paga e conferma**. Prima della scadenza riceve fino a due promemoria (a 24 ore e a 2 ore). Il servizio è **confermato solo dopo il pagamento**, e l'ospite riceve la conferma. Se non paga in tempo, la richiesta si annulla senza costi e l'ospite ne riceve notizia. Se rifiuti, l'ospite riceve un'e-mail e non gli viene addebitato nulla. Gli extra senza approvazione si pagano subito, come prima.

**Carrello degli extra.** Con la funzione attiva (su attivazione) l'ospite non paga più un extra alla volta. Nella pagina **Extra**, **Aggiungi** mette nel carrello un extra della casa a conferma immediata senza pagarlo; per quelli venduti a quantità sceglie quante unità con **−** e **+**. Gli extra che hai approvato entrano da soli nel carrello («Approvato · nel carrello») con la loro scadenza. Sul telefono una barra in basso mostra quanti extra ci sono e il totale, con **Vedi e paga**; sul computer il carrello è nella colonna a destra. Nel carrello l'ospite toglie un extra con **Togli**, annulla una richiesta approvata con **Annulla richiesta** e paga tutto con **Paga {importo} e conferma**: un solo addebito con carta o portafoglio digitale. Nella pagina **Soggiorno**, in «Prima di partire», compare «N extra da pagare» con il totale, la scadenza più vicina e **Paga tutto**. Gli extra sono confermati quando il pagamento è registrato; ricevi ancora una notifica per ogni extra approvato che viene pagato. I servizi dei fornitori restano fuori dal carrello: si prenotano e si pagano a parte, con l'importo bloccato sulla carta finché il fornitore conferma.

**Prima e dopo il check-in.** Prima che l'ospite abbia completato il check-in vede il soggiorno, la guida senza i dati riservati, la chat, gli extra e i pagamenti. **Solo dopo** il check-in compaiono l'indirizzo preciso, le istruzioni di accesso, il Wi-Fi e, se c'è, il codice della serratura.

**Orari concordati.** Quando un check-in anticipato o un check-out posticipato è pagato e confermato, l’orario compare accanto alla data del soggiorno. L’ora indicativa comunicata dall’ospite non modifica la prenotazione. Se è previsto l’invio programmato del codice di accesso, l’anticipo confermato modifica l’orario di disponibilità e lascia invariati i controlli di accesso.

**Le lingue.** Il portale si apre nella lingua che l'ospite ha scelto l'ultima volta in un check-in, altrimenti in quella predefinita della tua organizzazione, altrimenti in italiano. L'ospite la cambia dal menu in alto (IT, EN, DE, FR, ES).
Il **marchio** (nome, logo e colore) è quello del tuo sito di prenotazione: [[sito-prenotazione#personalizzare-l-aspetto-del-sito]].

Per i soggiorni arrivati da **un portale** (Airbnb, Booking.com…) valgono i limiti del portale: l'ospite non può annullare né cambiare le date da qui («Per modificare o cancellare, usa il canale su cui hai prenotato») e i pagamenti restano sul portale. Può però aggiungere il soggiorno al suo account.

### Il check-in online dell'ospite, passo per passo
L'ospite apre il portale e preme **«Fai il check-in»** (oppure il link del check-in che ha ricevuto). Il modulo ha fino a sei passi, in cinque lingue: documento (facoltativo), ospiti, documento d'identità, tassa di soggiorno (su attivazione), verifica dell'identità (su attivazione), informativa e consensi. I passi uno per uno, con cosa serve prima, sono nel compito «Fare il check-in online (per l'ospite)» più sotto. Non c'è nessuna firma da fare nel modulo. Cosa succede dopo, dal tuo lato: [[ospiti-checkin#il-check-in-online-dal-lato-del-gestore]] e [[alloggiati-istat]].

### Come lo prepari: i sette passaggi di una casa
In **Impostazioni › Portale ospiti** scegli la casa e completi i passaggi (ognuno si salva con **«Salva il passaggio»**). I passaggi fatti hanno un segno di spunta e, finiti tutti, compare «Configurazione del portale completata».

| Passaggio | Cosa fai |
|---|---|
| **Marchio** | Controlli il nome, il logo e il colore che gli ospiti vedranno (si cambiano in [[sito-prenotazione]]) |
| **Guida della casa** | Scrivi le informazioni per il soggiorno. Puoi premere «Genera suggerimenti» o «Cerca consigli sulla zona» e usarli con «Usa nella bozza della guida» |
| **Extra dell'host** | Con «Nuovo extra» o «Gestisci» apri la finestra guidata per dettagli, prezzo, disponibilità e pubblicazione. Salva l’extra e confermi con «Ho verificato gli extra e i prezzi.» |
| **Fornitori** | Scegli se offrire agli ospiti i servizi dei fornitori regionali di CasaZen (Sì/No) ([[marketplace]]). Sono disponibili i servizi a prezzo fisso per intervento, IVA inclusa, nella valuta della casa. In «Fornitori di fiducia», «Aggiungi un nuovo fornitore» apre l’invito guidato con email e identificativi facoltativi. È una funzione a parte, su attivazione e spenta di partenza |
| **Chat** | Imposti le risposte automatiche dalle informazioni della guida; confermi con «Ho verificato le impostazioni della chat.» |
| **Recensioni** | Scegli se far lasciare una recensione dal portale (Sì/No) |
| **Regole OTA** | Controlli le condizioni dei canali per i servizi a pagamento; puoi nascondere i servizi a pagamento ai soggiorni Airbnb. Il rispetto delle condizioni resta tua responsabilità |

Gli extra hanno anche una pagina propria: **Impostazioni › Ospiti e soggiorno › Extra per gli ospiti** apre lo stesso passaggio «Extra dell'host» per la casa che scegli, senza gli altri passaggi del portale.

Il passaggio **Guida della casa** non si può confermare se la guida è vuota: aggiungi almeno un'informazione e salva.

### La guida della casa
I campi della guida sono raggruppati così: **Arrivo e parcheggio** (come arrivare, orari di check-in, parcheggio), **Durante il soggiorno** (la casa, numeri utili, consigli sulla zona, Wi-Fi), **Partenza** (istruzioni, orari di check-out) e **Informazioni riservate** (istruzioni di accesso e Wi-Fi: visibili solo dopo il check-in). Le regole della casa si scrivono nella scheda dell'immobile. Con **«Compila la guida con l'AI»** una bozza si prepara dai dati dell'alloggio: controllala e premi **«Salva guida»** per renderla visibile agli ospiti.

Con le sezioni personalizzate attive, scegli **Aggiungi sezione** e inserisci un titolo, per esempio «Raccolta differenziata». Sia nelle sezioni predefinite sia in quelle personalizzate, usa la barra sopra il testo per aggiungere titoli, grassetto, corsivo, sottolineature, elenchi, citazioni e link. Posiziona il cursore tra le istruzioni e incolla una foto, un video o il suo link HTTPS. Un link YouTube, Vimeo o a un file video (per esempio `.mp4`) scritto su una riga a sé diventa un video che l’ospite guarda direttamente nella guida. I link di OneDrive, SharePoint, Google Drive, Dropbox e iCloud aprono una pagina di condivisione, spesso con accesso, e restano link: per mostrare quel video incolla il file MP4 oppure caricalo su YouTube o Vimeo. Puoi copiare file JPG, PNG, WebP o MP4 fino a 32 MiB ciascuno. L’ospite vedrà i contenuti nello stesso ordine. Usa le frecce per ordinare le sezioni personalizzate. Premi **Salva guida** per mostrare la guida agli ospiti. I file nelle sezioni **Istruzioni di accesso** e **Wi-Fi** seguono la visibilità delle rispettive istruzioni. Le sezioni personalizzate si vedono anche dal link di benvenuto della casa.


> **Nota:** CasaZen non apre le serrature e non crea né revoca codici d'accesso. Il codice che l'ospite vede nella schermata **Check-in completato**, nel riquadro **Codice porta** della pagina del soggiorno (pulsante **Mostra il codice**) e in **Guida della casa › Codice di ingresso** è quello che hai scritto tu nell'immobile, e compare solo dopo il check-in e solo se la verifica dell'identità (su attivazione) è riuscita. Senza verifica dell'identità non compare nessun codice: scrivi le istruzioni di accesso nelle «Informazioni riservate» della guida (l'ospite le legge dopo il check-in) oppure mandale tu con un messaggio.

### Chat e risposte automatiche
La chat del portale arriva nella tua casella **Messaggi** ([[messaggi-recensioni]]) e si chiude 7 giorni dopo la partenza. Le **risposte automatiche** sono una funzione a parte, su attivazione e spenta di partenza: se è attiva, e l'assistente è acceso per l'organizzazione e per la casa, le domande pratiche sugli orari di check-in e check-out, sul parcheggio e su dove trovare il Wi-Fi ricevono una risposta automatica presa dalla guida, **solo se la risposta è nella guida**; tutte le altre domande arrivano a te. Se la funzione non è attiva, ogni messaggio dell'ospite arriva a te e non parte nulla da solo.

### Cosa vedi tu delle azioni dell'ospite
- **Check-in**: lo stato lo leggi nella scheda «Check-in online» della prenotazione ([[ospiti-checkin]]).
- **Messaggi**: arrivano in **Messaggi**.
- **Richieste di modifica del soggiorno**: compaiono nella prenotazione con ospiti, totale attuale e totale proposto: «Approva la modifica» o «Rifiuta la richiesta».
- **Offerte degli agenti**: con «Agenti AI» attivo, la scheda «Offerta all'ospite» mostra che cosa è stato proposto e, dopo, com'è finita.
- **Richieste privacy** dal portale: compaiono nella scheda dell'ospite come «Richiesta di copia dei dati» o «Richiesta di cancellazione dei dati», con il pulsante «Chiudi richiesta» da premere dopo aver risposto all'ospite.
- **Ordini di servizi ed extra**: nella prenotazione, sotto «Servizi e ordini».
- **Recensione** scritta dopo il soggiorno: in **Messaggi › Recensioni** e sul tuo sito.
- **Orario di arrivo** salvato dall'ospite: è un'informazione per te, non una regola.

### Richieste degli ospiti
Quando un ospite chiede dal portale un extra che vuoi approvare tu (per esempio un arrivo anticipato, una partenza posticipata o un cesto della colazione), la richiesta arriva nel **Cruscotto › «Richieste ospiti»**. Il numero rosso accanto alla scheda dice quante aspettano una tua decisione. Nel portale l'ospite può aggiungere un breve messaggio per te («Messaggio per l'host»), che vedi sotto la richiesta.

Ti avvisiamo subito con l'avviso e la campanella mentre usi CasaZen, con la notifica sull'app e con un'e-mail; se non decidi, ti mandiamo un promemoria dopo 12 ore. Scegli i canali in **Profilo › Notifiche** alle righe «Richieste extra degli ospiti» ed «Extra pagati o annullati». L'avviso non mostra il nome dell'ospite: lo vedi aprendo la richiesta.

Ogni richiesta mostra ospite, casa, date del soggiorno, codice della prenotazione, il giorno del servizio, il prezzo e, prima di decidere, entro quando l'ospite dovrebbe pagare se approvi adesso. Le richieste sono divise in quattro elenchi:
- **Da decidere**: aspettano «Approva» o «Rifiuta».
- **Aspettano il pagamento**: le hai approvate e l'ospite deve ancora pagare. Vedi la scadenza e se gli abbiamo già mandato un promemoria.
- **Confermate**: l'ospite ha pagato. L'importo è nei pagamenti della prenotazione.
- **Rifiutate o annullate**: le hai rifiutate, l'ospite le ha annullate, non ha pagato in tempo o non hai deciso entro l'ora del servizio.

Le stesse richieste da decidere compaiono anche **in alto nella prenotazione**, con «Approva» e «Rifiuta», e la scheda «Portale ospite» mostra quante sono. Con lo spazio di lavoro della prenotazione sono in «Dettagli», sotto «Extra acquistati dall'ospite», e il numero è accanto a «Dettagli».

### Il QR della porta e «I miei soggiorni»
- Se l'immobile ha un QR sulla porta, l'ospite che arriva lo inquadra, scrive codice prenotazione (o cognome) e data di arrivo e prosegue fino alla verifica dell'identità (su attivazione): [[ospiti-checkin]], [[immobili#stampare-il-codice-qr]].
- L'ospite con un account può usare **«Aggiungi questo soggiorno al mio account»** e ritrovare i suoi soggiorni in **«I miei soggiorni»**: ci arriva dal portale (richiede l'accesso).

## Come fare

### Fare il check-in online (per l'ospite)
**Ti serve:** il link del tuo soggiorno (lo trovi nell'e-mail di conferma, nell'e-mail «Prepara il tuo arrivo» o in un messaggio dell'host); i dati di **tutte** le persone che soggiornano, minori compresi (nome, cognome, sesso, data e luogo di nascita, cittadinanza; per un alloggio in Svizzera niente sesso né luogo di nascita, ma l'indirizzo di casa, facoltativo); il documento d'identità di chi lo lascia (ospite singolo, capofamiglia o capogruppo); la fotocamera del telefono se vuoi far leggere il documento a CasaZen; un selfie e il documento davanti e dietro se l'host usa la verifica dell'identità; una carta se la tassa di soggiorno si paga online. Non serve nessun account. Il check-in di norma si apre 3 giorni prima dell'arrivo: se è ancora chiuso leggi «L'host ti avviserà quando potrai fare il check-in».
1. Apri dal telefono il link del soggiorno. Se vuoi, cambia lingua dal menu in alto (italiano, inglese, tedesco, francese, spagnolo).
2. Premi **«Fai il check-in»** (oppure apri direttamente il link del check-in).
3. Se hai aperto il link da un computer o da un tablet, il passo **Documento** mostra **«Continua dal telefono»** con un codice QR: inquadralo con la fotocamera del telefono e il check-in si apre lì, dal primo passo. Altrimenti, nel passo **Documento**, scegli il tipo di documento e autorizza la fotocamera. Tieni i quattro bordi dentro la cornice. Se lo scatto automatico non parte, usa il pulsante della fotocamera. Acquisisci anche il retro se richiesto. Puoi scegliere **«Inserisci i dati a mano»**.
4. Nello stesso passo, controlla e correggi i dati letti. Completa i campi mancanti e le anagrafiche di tutti i componenti, minori compresi. In modalità gruppo o famiglia gli estremi del documento sono richiesti solo per il capogruppo o il capofamiglia. Con **«Ognuno per sé»** sono richiesti per ogni ospite singolo.
5. Se compare **Verifica dell’identità**, dai il consenso e segui le indicazioni davanti alla fotocamera anteriore: la ripresa parte da sola. CasaZen riusa il documento acquisito nel passo precedente; se quella foto non basta per il confronto, la rifai lì, senza tornare indietro. Se compare **Tassa di soggiorno**, puoi pagarla con carta o leggere come saldarla in struttura.
6. In **Informativa e consensi**, spunta «Ho preso visione dell’informativa» e accetta le regole della casa quando richiesto. Premi **«Invia check-in»**.
7. Nella schermata **Check-in completato**, se il codice porta è già disponibile lo vedi lì, con **Copia**. Se non lo è ancora, la schermata dice quando comparirà: dopo la verifica dell'identità, il giorno dell'arrivo se l'host lo manda a un orario, oppure dopo il pagamento della tassa di soggiorno. Se riapri il link più tardi, il codice compare quando è disponibile.

Se la struttura ha attivato l’invio diretto, al termine del check-in CasaZen programma la comunicazione ad Alloggiati Web per il giorno di arrivo. La verifica dei documenti di tutti gli ospiti all’arrivo è separata dalla comunicazione. Da quel momento il portale ti mostra l'indirizzo preciso, le istruzioni di accesso e il Wi-Fi; il codice di accesso arriva solo dopo la verifica dell'identità, se l'host la usa, e dopo il pagamento della tassa se l'host la chiede prima. Se riapri il link i dati non si rivedono (per la tua privacy): per correggerli scrivi all'host. Non c'è nessuna firma da fare.

### Preparare e mandare il link del portale
**Ti serve:** il portale ospite attivo; il permesso di modificare «Prenotazioni e calendario»; una prenotazione «Confermata», con «Check-in effettuato» o «Check-out effettuato» (non una richiesta, né annullata, né «non arrivato», né finita da più di 30 giorni); l'e-mail dell'ospite, oppure lo mandi tu con «Copia link».
1. Apri **Affitti brevi › Prenotazioni** e la prenotazione.
2. Cerca il riquadro **«Accesso ospite»** (con lo spazio di lavoro della prenotazione è «Link di check-in» nella scheda «Ospiti», con «Copia link», «Apri il portale», «Scrivi all'ospite» e «Genera link»; nella scheda «Check-in online» si chiama «Link personale dell'ospite»).
3. Premi **«Genera link»** (se non c'è ancora). Nella scheda del check-in il pulsante può chiamarsi «Abilita il check-in nel portale».
4. Per mandarlo: **«Invia email»** (compare «Email messa in coda») oppure **«Copia link»** e lo mandi tu.
5. Per vedere cosa vede l'ospite premi **«Apri il portale»**.
6. Se il riquadro non compare o dice «Il link del soggiorno non è disponibile», la prenotazione non ha diritto a un link (richiesta, annullata, non arrivato, finita da oltre 30 giorni) o il portale non è attivo.

Cosa succede dopo: l'ospite apre il portale; non devi fare altro. Con «Invia email» l'ospite riceve «Prepara il tuo arrivo»; non si può rimandare più volte nello stesso minuto.

### Rigenerare o revocare il link
**Ti serve:** lo stesso di «Preparare e mandare il link del portale». **Il link già condiviso smette di funzionare e l'azione non si annulla.**
1. Nel riquadro **«Accesso ospite»** apri **«Impostazioni»**.
2. Premi **«Rigenera link»** o **«Revoca link»**.
3. Leggi l'avviso («Il link già condiviso smetterà di funzionare») e premi **«Conferma rigenerazione»** (o «Conferma revoca»), oppure «Annulla».

Cosa succede dopo: il link vecchio non apre più nulla. Se rigeneri, mandi il nuovo; se revochi, l'ospite non ha più accesso finché non ne generi uno. Non si annulla.

### Configurare il portale di una casa
**Ti serve:** il permesso di gestione del portale ospiti (la pagina compare solo con la funzione attiva); le informazioni sulla casa (come arrivare, orari, Wi-Fi, parcheggio, numeri utili); i tuoi extra e listini, se li offri.
1. Apri **Impostazioni › Portale ospiti**.
2. Scegli la casa nel menu **«Alloggio»**.
3. Apri il primo passaggio, fai quello che dice («Marchio», «Guida della casa»…) e premi **«Salva il passaggio»**.
4. Vai avanti fino all'ultimo («Regole OTA»). A fine percorso leggi «Configurazione del portale completata».
5. Ripeti per le altre case.

Si può riprendere in qualsiasi momento dal passaggio che hai lasciato; i passaggi già fatti restano segnati.

### Scrivere la guida della casa
**Ti serve:** il portale ospiti attivo e le informazioni da dare agli ospiti (come arrivare, orari, la casa, partenza, parcheggio, numeri utili, istruzioni di accesso, Wi-Fi).
1. In **Impostazioni › Portale ospiti**, scegli la casa e apri il passaggio **«Guida della casa»**. Con la nuova navigazione la trovi anche in **Impostazioni › Ospiti e soggiorno › Guida della casa**, nella scheda dell'immobile dopo «Accesso e istruzioni» e, in **Amministrazione › Immobili**, nel menu della riga dell'immobile.
2. Compila i campi (arrivo, orari, la casa, partenza, parcheggio, numeri utili, consigli, istruzioni di accesso, Wi-Fi). Per una bozza premi **«Compila la guida con l'AI»**: controlla i testi.
3. Premi **«Salva guida»**: compare «Guida aggiornata». Poi premi «Salva il passaggio».

La guida non è visibile agli ospiti finché non la salvi.

### Rispondere a una richiesta di modifica del soggiorno
**Ti serve:** i permessi sulle prenotazioni (e sui pagamenti, se cambia la differenza da pagare); una richiesta fatta dall'ospite dal portale.
1. Apri la prenotazione: nel riquadro della richiesta leggi gli ospiti e i due totali.
2. Premi **«Approva la modifica»** o **«Rifiuta la richiesta»**.
3. Se compare «Impossibile aggiornare la richiesta», controlla date, prezzo e permessi e riprova.

Cosa succede dopo: se approvi, le nuove date o i nuovi ospiti sostituiscono i vecchi e l'ospite vede la differenza da pagare; se rifiuti, resta la prenotazione originale. L'ospite vede lo stato («In attesa di approvazione», «Modifica approvata», «Richiesta rifiutata»).

### Ritirare un'offerta fatta all'ospite
**Ti serve:** «Agenti AI» attivo ([[routine-ai-crm#agenti-ai]]), il permesso di modificare le prenotazioni e un'offerta che aspetta ancora l'ospite.
1. Apri la prenotazione e, nel suo menu, scegli **«Portale ospite»**. Nella scheda «Offerta all'ospite» leggi date, ospiti, prezzo e fino a quando vale.
2. Premi **«Ritira l'offerta»** e conferma.

**Risultato:** l'ospite non può più accettarla e la prenotazione resta com'è. Per 7 giorni la scheda dice com'è finita: «Accettata», «Rifiutata», «Scaduta», «Ritirata» o «Non vale più». «Ritirata» compare anche quando l'ospite ha accettato e tu hai rifiutato la modifica. «Non vale più» compare se la prenotazione è cambiata nel frattempo, o se l'ospite prova ad accettare ma le notti sono già prese o il prezzo è cambiato. Finché l'ospite non prova, l'offerta resta aperta fino alla scadenza.
**Se qualcosa non va:** se l'ospite ha risposto un attimo prima di te, la scheda mostra la sua risposta. Se ha accettato, la prenotazione è già aggiornata e ricevi una notifica.

### Rispondere a una proposta (per l'ospite)
**Ti serve:** il link del tuo soggiorno e una prenotazione fatta sul sito della struttura.
1. Apri il portale. Se c'è una proposta la trovi in alto, con «Rispondi entro» e l'ora.
2. Aprila e confronta «Adesso» con «Se accetti»: date, notti e prezzo.
3. Premi **«Accetta»** o **«Rifiuta»**.

**Risultato:** se accetti, il soggiorno cambia subito e, se c'è una differenza, la paghi con «Paga la differenza». Se rifiuti non cambia niente. A volte la struttura deve ancora confermare: la risposta arriva nella stessa pagina.
**Se qualcosa non va:** se la risposta non parte, la proposta vale ancora: riprova tra poco. Se è scaduta puoi chiedere tu una modifica, nella stessa pagina.

### Approvare un extra che l'ospite paga dopo
**Ti serve:** la funzione «extra pagati dopo l'approvazione» attiva; i permessi sulle prenotazioni; una richiesta di extra fatta dall'ospite dal portale.
1. Apri la prenotazione: nel riquadro dell'accesso ospite, sotto gli ordini degli extra, trovi la richiesta in stato «Richiesto». Se le richieste degli ospiti sono attive, la trovi anche in alto nella prenotazione e in **Cruscotto › «Richieste ospiti»** ([[#decidere-le-richieste-degli-ospiti]]).
2. Se l'extra ha un orario (ingresso anticipato o uscita posticipata), indica l'ora concordata.
3. Premi **«Approva»** oppure **«Rifiuta»**.

Cosa succede dopo: se approvi, l'ordine passa a «Da pagare» e vedi la scadenza entro cui l'ospite deve pagare; l'ospite riceve un'e-mail con il link e, se serve, i promemoria. Quando paga, l'ordine diventa «Pagato». Se la scadenza passa senza pagamento, l'ordine si annulla da solo senza costi. Se rifiuti, l'ospite riceve un'e-mail e non paga nulla.

### Decidere le richieste degli ospiti
**Ti serve:** la funzione attiva sul tuo account; il permesso di gestire le prenotazioni.
1. Apri **Cruscotto › «Richieste ospiti»**, oppure tocca la notifica o il pulsante dell'e-mail: si apre direttamente la richiesta.
2. Nell'elenco «Da decidere» leggi la richiesta, il messaggio dell'ospite e entro quando pagherebbe.
3. Se l'extra ha un orario, controlla o cambia l'«Orario di ingresso» o l'«Orario di uscita».
4. Premi **«Approva · …»** con il prezzo, oppure **«Rifiuta»**.
5. Se rifiuti, scegli il motivo («Non è possibile in quella data», «L'alloggio non è pronto in tempo» o «Altro motivo»), scrivi se vuoi un messaggio per l'ospite e premi **«Rifiuta la richiesta»**.

Cosa succede dopo: se approvi, l'ospite riceve un'e-mail e paga dal portale entro 48 ore, o fino a 12 ore prima del servizio se è più vicino. Gli ricordiamo la scadenza 24 ore e 2 ore prima. L'extra è confermato solo quando ha pagato e ti avvisiamo; se non paga in tempo, la richiesta si annulla senza costi e ti avvisiamo. Finché non ha pagato puoi premere **«Ritira l'approvazione»**: l'ospite viene avvisato che il pagamento non serve più e la richiesta torna da decidere. Se rifiuti, l'ospite riceve un'e-mail nella sua lingua con il motivo e non paga nulla. Se non decidi entro l'ora del servizio, la richiesta si chiude da sola.

### Gestire una richiesta privacy dal portale
**Ti serve:** il permesso di gestire gli ospiti.
1. Apri la scheda dell'ospite: sotto **«Richieste privacy dal portale»** vedi la richiesta.
2. Gestiscila: per la copia o la cancellazione dei dati vedi [[ospiti-checkin#esportare-anonimizzare-o-cancellare-i-dati-di-un-ospite]].
3. Rispondi all'ospite.
4. Premi **«Chiudi richiesta»** e confermi: l'ospite vede la richiesta chiusa.

## Flussi completi

### Flusso: dalla prenotazione al soggiorno con il portale
1. **L'ospite** prenota (dal tuo sito o da un portale): [[sito-prenotazione]].
2. **CasaZen** manda la conferma con il link del portale (se il portale è attivo).
3. **Tu** controlli la scheda «Accesso ospite» e, se serve, mandi «Prepara il tuo arrivo».
4. **L'ospite** apre il portale e, quando il check-in si apre, completa il modulo.
5. **CasaZen** prepara i dati per la comunicazione alla Questura: [[alloggiati-istat]]; **tu** verifichi e invii (o la invia il tuo channel manager).
6. **L'ospite** dopo il check-in vede indirizzo, istruzioni di accesso e Wi-Fi.
7. **Durante il soggiorno** usa guida, chat ed extra; **tu** rispondi dalla casella Messaggi.
8. **Dopo la partenza** l'ospite scarica i documenti e può scrivere la recensione, entro 14 giorni.

## Regole e limiti
- Il link del portale vale fino alla fine del 30° giorno dopo la partenza; uno solo attivo per prenotazione. Il link del check-in vale invece 7 giorni dall'invio.
- Nessun link per richieste, prenotazioni annullate, «non arrivato» o finite da più di 30 giorni.
- Il portale cambia lingua tra **italiano, inglese, tedesco, francese e spagnolo**. Il resto dell'app e il sito di prenotazione sono in italiano e inglese.
- Indirizzo preciso, istruzioni di accesso, codice della serratura e Wi-Fi solo dopo il check-in completato e solo per soggiorni in corso o in arrivo.
- Annullare e cambiare le date dal portale vale solo per le **prenotazioni dirette**; per i portali si usa il canale.
- Un'offerta all'ospite vale al massimo **24 ore** e solo prima dell'arrivo. Finché l'ospite non accetta, la prenotazione resta com'è.
- La recensione si scrive entro **14 giorni dopo la partenza**.
- La chat di una prenotazione si chiude 7 giorni dopo la partenza.
- Le foto dei documenti nel check-in sono JPG, PNG o WebP fino a 5 MB.
- CasaZen non apre serrature né crea o revoca codici d'accesso fisici: il codice è quello che scrivi tu e parte solo dopo la verifica dell'identità riuscita.
- Il portale non è indicizzato dai motori di ricerca.

## Domande frequenti

### Ho aperto il check-in dal computer: posso finirlo dal telefono?
Sì. Su un computer o un tablet il passo **Documento** mostra **«Continua dal telefono»** con un codice QR: inquadralo con la fotocamera del telefono e il check-in si apre sul telefono, dal primo passo, dove fotografare il documento e fare il selfie è più semplice. I dati già scritti sul computer non passano sul telefono. Anche il passo **Verifica dell'identità** mostra lo stesso codice quando la struttura ti chiede una nuova verifica dopo il check-in o quando arrivi dal QR della porta: lì il telefono si apre direttamente sulla verifica, perché i dati sono già salvati. Il codice apre il tuo check-in come il link: non condividerlo. Sul telefono il codice non compare.

### Il link del portale è lo stesso del check-in?
Con il portale attivo, il link del check-in porta dentro la sezione «Check-in online» del portale. Sono però due link con durate diverse: quello del check-in vale 7 giorni dall'invio, quello del portale fino alla fine del 30° giorno dopo la partenza. Un check-in già inviato non si riapre.

### Per quanto tempo funziona il link?
Il link del check-in vale 7 giorni dall'invio (uno nuovo sostituisce il vecchio). Il link personale del portale vale fino alla fine del 30° giorno dopo la partenza.

### Cosa deve avere pronto l'ospite per il check-in online?
Il link del soggiorno, i dati di tutte le persone (minori compresi), il documento di chi lo lascia e, se c'è la verifica dell'identità, un selfie; una carta se la tassa si paga online. I passi sono in «Fare il check-in online (per l'ospite)».

### Quando vede l'ospite l'indirizzo preciso e il Wi-Fi?
Solo dopo che il suo check-in online risulta completato, e solo per un soggiorno in corso o in arrivo. Prima vede il resto del portale, senza i dati riservati.

### Come arriva all'ospite il codice della serratura?
CasaZen non apre serrature: mostra o manda solo il codice che hai scritto tu nell'immobile, e solo dopo la verifica dell'identità riuscita (su attivazione). Se non la usi, scrivi le istruzioni di accesso nelle «Informazioni riservate» della guida della casa, oppure mandale tu.

### L'ospite dice che il link non funziona.
Probabilmente è scaduto o è stato revocato o rigenerato. Genera di nuovo il link dalla prenotazione e mandalo.

### L'ospite non ha un'e-mail: come gli mando il link?
Con **«Copia link»**: lo incolli in WhatsApp o in un SMS.

### L'ospite può cambiare lingua?
Sì, dal menu in alto del portale. La lingua iniziale è quella che ha scelto l'ultima volta in un check-in, altrimenti quella predefinita della tua organizzazione, altrimenti l'italiano.

### Cosa vede un ospite di Airbnb o Booking.com?
Il portale con check-in, guida, chat (se il portale la permette), documenti e privacy. Non può annullare né cambiare date da qui e i pagamenti restano sul portale.

### Posso togliere gli extra a pagamento ai soggiorni Airbnb?
Sì: nel passaggio «Regole OTA» spunta «Nascondi i servizi a pagamento ai soggiorni Airbnb».

## Glossario
- **Portale ospite**: la pagina personale del soggiorno.
- **Link personale**: l'indirizzo privato del portale di una prenotazione.
- **Prossimo passo**: l'azione che il portale propone all'ospite («Completa il check-in», «Paga la tassa di soggiorno», «Guida della casa»).
- **Guida della casa**: le informazioni per il soggiorno che scrivi tu.
- **Check-in online**: il modulo con i dati degli ospiti, prima dell'arrivo.
- **Informazioni riservate**: indirizzo preciso, istruzioni di accesso, codice della serratura e Wi-Fi: l'ospite li vede solo dopo il check-in.

## Vedi anche
- [[ospiti-checkin]]: il check-in dal lato del gestore e cosa succede ai dati.
- [[sito-prenotazione]]: la prenotazione che porta al portale.
- [[dominio-incorpora]]: il portale ospite sul tuo dominio.
- [[messaggi-recensioni]]: chat e recensioni.
- [[alloggiati-istat]]: la comunicazione degli ospiti alla Questura.
