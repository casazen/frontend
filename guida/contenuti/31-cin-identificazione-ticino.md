---
id: cin-identificazione-ticino
titolo: CIN, identificazione degli ospiti e notifiche in Svizzera
menu: CIN e identificazione degli ospiti
sezione: Adempimenti
ordine: 31
riassunto: Dove chiedere, inserire e controllare il CIN (e cosa succede senza), come funziona la verifica dell'identità degli ospiti e il codice della serratura, e come notificare gli ospiti alla polizia del Canton Ticino o all'autorità di un altro cantone (solo per immobili in Svizzera).
chi: [gestore, amministratore, ospite]
dove: Affitti brevi › Adempimenti › CIN, Notifica cantonale, Verifiche · Impostazioni › Identificazione
parole_chiave: [verifiche, registro delle verifiche, riaprire una verifica, verifica rifiutata, approvazione manuale, nuova foto, codice di accesso, WhatsApp, CIN, codice identificativo nazionale, non ho il CIN, richiedere il CIN, BDSR, Ministero del Turismo, sanzione CIN, codice regionale, CIR, identificazione, verifica identità, selfie, documento ospite, codice serratura, QR di ingresso, Svizzera, Ticino, ospiti svizzeri, polizia cantonale, notifica ospiti, numero identificativo struttura, LEAR]
copre: [/app/short-rent/compliance/cin, /app/short-rent/verifications, /app/short-rent/compliance/identification, /app/short-rent/compliance/ticino, /app/short-rent/compliance/cantonal]
stato: disponibile
fonte_codice: [frontend/src/features/cin/cin-compliance-page.tsx, frontend/src/features/cin/cin-deadline.ts, frontend/src/features/compliance/identification/identification-page.tsx, frontend/src/pages/SwissCompliancePage.tsx, frontend/src/features/compliance/ticino, frontend/src/features/compliance/swiss, backend/Casazen.Core/Regulatory/CinFormat.cs, backend/Casazen.Infrastructure/Services/IdentityVerificationFlowService.cs, backend/Casazen.Infrastructure/Services/AccessCodeService.cs, backend/Casazen.Infrastructure/Services/DocumentOcrService.cs, backend/Casazen.Infrastructure/Identity/LocalCheckInDocumentReader.cs, backend/Casazen.Infrastructure/Services/TicinoNotificationService.cs, backend/docs/runbooks/cin-format.md, backend/docs/runbooks/guest-notification-switzerland.md]
---

## In breve

Nelle liste con filtro «Da gestire» le righe che richiedono un intervento precedono le altre. Puoi cercare un immobile anche dopo aver attivato il filtro. Prima di mostrare o modificare un codice di accesso verifica sempre lo stato dell’identificazione.
Il **CIN** (codice identificativo nazionale) è il codice che ogni alloggio in affitto breve in Italia deve avere: lo chiedi sul portale del Ministero del Turismo, lo inserisci nell'immobile e CasaZen controlla che sia nel formato giusto. **Senza un CIN valido la casa non si attiva e non si può prenotare dal tuo sito.** La pagina **Identificazione** serve a impostare il codice della serratura che CasaZen manda all'ospite **solo dopo** che la sua identità è stata verificata. Per gli immobili in **Svizzera** (e solo per quelli) CasaZen non chiede il CIN: nel Canton Ticino ogni ospite va notificato alla polizia cantonale entro 24 ore e CasaZen prepara il file, ma la notifica la fai tu sul portale.

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Conformità CIN | Mostra il CIN di ogni immobile, se è valido, mancante o non valido, e la scadenza | Adempimenti › CIN | gestore, amministratore | Disponibile | Controllare il CIN di tutti gli immobili |
| Richiesta del CIN | Apre il portale del Ministero del Turismo (BDSR) dove si chiede il codice | Adempimenti › CIN, pulsante «Richiedi il CIN sul portale» | gestore, amministratore | Disponibile | Chiedere il CIN |
| Inserimento del CIN | Salva il codice e ne controlla il formato | Scheda immobile › Modifica, oppure passo «Codice CIN» dell'attivazione | chi può modificare gli immobili | Disponibile | Inserire o correggere il CIN |
| Identificazione e accesso | Imposta il codice della serratura di ogni immobile e apre il QR di ingresso | Impostazioni › Identificazione | chi può modificare gli immobili | Disponibile | Impostare il codice della serratura |
| Verifica dell'identità dell'ospite | L'ospite fotografa il documento e scatta un selfie; il volto è confrontato con il documento | Check-in online dell'ospite | ospite | Su attivazione | Capire la verifica dell'identità |
| Decisione dell'operatore | Una persona approva, rifiuta, chiede una nuova foto o riapre una verifica rifiutata finché il soggiorno è attivo | Adempimenti › Verifiche | chi può decidere le verifiche | Disponibile | Registrare la decisione su una verifica d'identità |
| Banco di verifica | Mostra documento e selfie affiancati, tiene la verifica aperta mentre aspetti una nuova foto, permette di aggiungere foto arrivate su WhatsApp o per email e di approvare a mano con i dati del documento | Adempimenti › Verifiche | chi può decidere le verifiche | Su attivazione | Verificare un ospite a mano |
| Codice di accesso dopo la verifica | Invia il codice per email, chat del portale o WhatsApp; se l'ospite non ha canali te lo mostra da comunicare tu | Adempimenti › Verifiche, verifica approvata › «Codice di accesso» | chi può decidere le verifiche | Su attivazione | Dare il codice a un ospite senza email |
| Registro delle verifiche | Elenco in ordine e concatenato di decisioni, richieste e invii del codice, con controllo di integrità ed esportazione CSV | Adempimenti › Verifiche › «Registro» | chi può decidere le verifiche | Su attivazione | Esportare il registro delle verifiche |
| Notifica alla polizia del Ticino | Prepara il file da caricare sul portale cantonale e tiene traccia del giorno | Adempimenti › Notifica cantonale, Panoramica (voce «Notifica»), scheda immobile, prenotazione › Check-in online | chi può leggere i dati degli ospiti; per dichiarare, chi può inviare i dati degli ospiti | Disponibile | Notificare gli ospiti alla polizia del Ticino |
| Notifica agli altri cantoni | Prepara i dati da copiare sul portale dell'autorità del cantone | Adempimenti › Notifica cantonale, Panoramica (voce «Notifica»), scheda immobile, prenotazione › Check-in online | come sopra | Su attivazione | Notificare gli ospiti in un altro cantone |
| Avvisi sulle 24 ore del Ticino | E-mail e notifiche prima e dopo la scadenza | Arrivano da sole | chi può inviare i dati degli ospiti | Su attivazione | Notificare gli ospiti alla polizia del Ticino |

## Come funziona

### CIN: cosa è e cosa controlla CasaZen
Il CIN è obbligatorio per ogni alloggio in affitto breve in Italia: va **esposto all'esterno dell'immobile** e **indicato in ogni annuncio**, come ricorda la pagina stessa. Si chiede sul portale ufficiale del Ministero del Turismo (BDSR, la banca dati delle strutture ricettive): nella pagina **Adempimenti › CIN** il pulsante «Richiedi il CIN sul portale» (con la dicitura «BDSR — Ministero del Turismo») apre il sito in una nuova scheda; lo stesso pulsante, con lo stesso nome, compare anche nel riquadro di avviso sul CIN. CasaZen non rilascia il CIN e non lo chiede al posto tuo: **chiedilo prima di attivare la casa** (vedi «Chiedere il CIN»).

Cosa fa CasaZen:
- **Controlla il formato.** Il CIN valido è «IT» seguito da 6 cifre (provincia e comune), da 2 caratteri (categoria) e da 1 a 8 caratteri finali, per esempio IT015146C2ABCDEFGH. Spazi e trattini li toglie da sola e mette tutto in maiuscolo. Il vecchio formato «IT» + 15 cifre non è valido.
- **Non verifica che il CIN esista nella banca dati ufficiale.** «Valido» vuol dire solo «nel formato corretto». La pagina scrive «Il CIN è nel formato corretto», non «registrato».
- **Dà uno stato a ogni immobile:** «Valido», «Mancante» o «Non valido».
- **Lo mostra agli ospiti** sul sito di prenotazione, come testo semplice, solo se è valido. Gli ospiti non vedono mai «mancante» o «non valido».
- **Lo usa per attivare l'immobile.** Senza un CIN valido l'attivazione non si completa e l'immobile non si può prenotare dal tuo sito. Se un immobile già attivo perde un requisito obbligatorio, CasaZen lo sospende e te lo comunica per e-mail; torna attivo quando completi di nuovo i requisiti.
- **Mostra la scadenza** (se impostata) e te la ricorda: «Mancano N giorni alla scadenza del …», «La scadenza del … è oggi» oppure «La scadenza del … è superata: inserisci il CIN al più presto.». Con una scadenza impostata ti avvisa anche 30, 7 e 1 giorni prima.

La pagina ricorda anche le sanzioni indicate nel testo della legge: da € 800 a € 8.000 per l'assenza del CIN, da € 500 a € 5.000 per la mancata esposizione o indicazione negli annunci. CasaZen non dà consulenza legale: verifica con il tuo consulente.

**CIN e codice regionale.** Il CIN è nazionale. Alcune Regioni hanno anche un codice proprio (si chiama CIR o CUSR) che il loro portale chiede: è un codice diverso, CasaZen non lo controlla e non lo scambia con il CIN. Compare solo come campo facoltativo «Codice della struttura» nelle credenziali ISTAT (vedi [[alloggiati-istat]]).

### Identificazione degli ospiti
Ci sono tre parti che lavorano insieme: il codice della serratura, la verifica dell'identità dell'ospite e la decisione di una persona quando serve.

**1. La pagina «Identificazione e accesso» (per te).** Elenca i tuoi immobili e dice per ciascuno se il codice della serratura è «Codice impostato» o «Codice mancante». Da qui imposti o cambi il codice e apri il **QR di ingresso** da stampare. Il codice è **in sola scrittura**: lo vedi solo mentre lo scrivi; una volta salvato CasaZen non lo mostra più (per cambiarlo ne scrivi uno nuovo).

**CasaZen non apre la serratura.** Conserva il codice che scrivi tu e lo manda all'ospite, per e-mail e sulla schermata del check-in, **solo dopo una verifica dell'identità andata a buon fine** (confronto automatico oppure approvazione di una persona) e solo per un soggiorno attivo (non per richieste, annullamenti o soggiorni già finiti). Se hai scelto di trattenere il codice finché l'imposta di soggiorno non è pagata ([[imposta-soggiorno-documenti]]), parte solo dopo il pagamento. Senza un codice impostato, un ospite verificato non riceve nulla per entrare. **Se non usi la verifica dell'identità, CasaZen non manda nessun codice**: daglielo tu, per esempio con un messaggio.

**2. La verifica dell'identità (per l'ospite).** Dentro il check-in online l'ospite:
- fotografa il documento. Per la patente servono fronte e retro. Anche per la carta d’identità la guida indica quale lato inquadrare. Per il passaporto basta la pagina con la foto;
- dà o nega il consenso al controllo del volto («Acconsento al controllo del volto» / «Non acconsento»);
- avvia la **verifica con la fotocamera frontale**, guarda avanti e poi gira la testa a sinistra e a destra nell’ordine indicato. L’illustrazione mostra il movimento richiesto e l’ospite vede la propria inquadratura nel riquadro. Mantieni la posizione finché compare la freccia successiva. Se il viso esce dall’inquadratura o è poco illuminato, la guida indica come sistemarsi e aspetta. Se serve riprovare un movimento, il tentativo d’identificazione resta disponibile. Le indicazioni compaiono sotto il video sul telefono e accanto al video quando c’è spazio.

CasaZen legge il documento **al suo interno**: prima la zona a lettura ottica (MRZ), poi il testo stampato. Non indovina: se un dato non è leggibile, resta da inserire a mano, e i dati letti sono sempre confermati dall'ospite. Nel modulo, «Vai al primo campo da correggere» porta alla casella segnalata. Al termine premi «Conferma i dati e continua». Senza il modulo AI, la lettura locale con OCR resta disponibile e un operatore verifica l’identità senza chiedere un selfie automatico. Con il modulo AI e il consenso dell’ospite, se configurati, sono disponibili il completamento dei dati con AI e il confronto del volto.

Nel check-in guidato l’ospite conferma i dati, prende visione dell’informativa e accetta le eventuali regole della casa prima del selfie. Quando la verifica automatica riesce, il check-in viene inviato e compare la conferma. Una ripresa incerta può essere ripetuta. L’ospite può scegliere la verifica assistita. Anche un volto diverso da quello del documento o una ripresa senza una persona dal vivo richiedono la verifica di un operatore. Per i minorenni è prevista la verifica assistita.

**Su attivazione** ([[per-iniziare#cosa-significa-su-attivazione]]). Il confronto automatico del volto non è attivo di partenza: lo attiva CasaZen, chiedilo all'assistenza di CasaZen (in alto premi **Guida** e scegli «Scrivi all'assistenza»). Finché non è attivato, l'identità la verifica sempre una persona. Il pulsante «Controlla l'identità» che vedi in Adempimenti ti porta alla prenotazione, scheda «Documenti», dove vedi cosa ha mandato l'ospite.

**3. La decisione di una persona.** Nella coda **Adempimenti › Verifiche** (vedi [[cruscotto-notifiche-assistente]]) puoi «Approva la verifica», «Non verificato» (con una nota obbligatoria), «Richiedi una nuova foto» o «Rifiuta il check-in». Dopo aver contattato l'ospite fuori da CasaZen registri la decisione: approvando, all'ospite arriva per e-mail il codice di accesso della struttura (se ne ha uno); «Non verificato» non invia nulla; «Rifiuta il check-in» chiude il check-in e l'ospite non può riprovare. Ogni decisione resta nel registro delle verifiche.

**Il banco di verifica (su attivazione).** Con il banco attivo la scheda **Verifiche** ha tre viste: «Da verificare», «In attesa dell'ospite» e «Registro». Aprendo un caso vedi il volto e la foto del documento affiancati, tutte le foto ricevute e i dati inseriti dall'ospite. Se chiedi una nuova foto la verifica **non sparisce**: passa in «In attesa dell'ospite» e puoi decidere in qualsiasi momento, anche prima che la foto arrivi. Le foto restano visibili finché la verifica è aperta e vengono cancellate alla decisione; nel registro resta la loro impronta (SHA-256), che permette di dimostrare quali file hai visto senza conservarli. Se l'ospite ha già inviato documento e selfie nel check-in e poi sceglie l'identificazione con una persona, li trovi nel caso: anche quelli letti dalla scansione del modulo e quelli di un tentativo non riuscito. Vale anche per gli immobili in Ticino: lì il documento non va in archivio, ma con il banco attivo documento e selfie restano cifrati solo per la tua verifica e vengono cancellati alla decisione o quando la verifica automatica riesce.

**Dove restano i dati.**
- Le foto del documento acquisite per la verifica d’identità restano **cifrate** nello spazio privato della sessione di check-in. CasaZen le recupera per il selfie anche se l’ospite riapre la sessione. Le cancella quando il check-in è completato o la sessione scade. Questo vale anche per gli immobili in Ticino.
- Le immagini del selfie sono elaborate in memoria e cancellate al termine della verifica.
- Dopo l'invio dell'Alloggiati, se è attiva la cancellazione dopo la ricevuta, le foto dei documenti di un soggiorno sono cancellate quando la ricevuta lo mette in regola (vedi [[alloggiati-istat]] e [[imposta-soggiorno-documenti#conservazione-e-privacy-dei-dati-degli-ospiti]]).
- I dati anagrafici e del documento dei soggiorni (cioè quelli per Alloggiati) restano fino a 5 anni dopo la partenza, poi sono anonimizzati.

**Limiti.** L'identificazione non sostituisce l'obbligo di identificare l'ospite di persona o con il documento: CasaZen verifica, ma la responsabilità resta tua. Non è prevista per i minorenni. La verifica automatica richiede che i modelli di confronto del volto siano pronti: se il servizio è temporaneamente indisponibile, l’ospite può riprovare o chiedere assistenza.

### Svizzera e Ticino: notifica degli ospiti
**Questa parte riguarda solo gli immobili che si trovano in Svizzera.** Se la tua casa è in Italia (per esempio a Como) e ospiti persone svizzere, non devi notificarle in Svizzera: i loro dati si comunicano alla Questura con Alloggiati Web come quelli di tutti gli altri ospiti ([[alloggiati-istat]]). In **Svizzera** non esistono CIN, Alloggiati Web e ISTAT. Il regime dipende dal cantone dell'immobile, che CasaZen ricava dal comune svizzero che indichi nei dati dell'immobile o, se manca, dal CAP e dalla città. Se il cantone non si riesce a stabilire, l'immobile resta «senza cantone noto» e non riceve nessun flusso finché non scegli il comune.

**Canton Ticino.** La polizia del Canton Ticino vuole ogni ospite notificato **entro 24 ore dall'arrivo** (dal primo arrivo registrato; senza arrivo registrato, entro la fine del giorno di arrivo). Il portale (notifiche.ti.ch) non ha un collegamento automatico e **CasaZen non vi accede mai e non conosce le tue credenziali**: CasaZen scrive il file, tu lo carichi e dichiari che è fatto. Nessun pulsante di CasaZen notifica la polizia: «Ho caricato il file» registra solo la tua dichiarazione.
- Il check-in per un immobile in Ticino chiede in più, per ogni adulto, tipo e numero del documento, l'indirizzo di casa (via, CAP, città) e, una volta per soggiorno, la targa dell'auto (facoltativa).
- Il file è un **CSV** (di norma in codifica Windows-1252, come il modello ufficiale) o un **XML**. Le lettere che la codifica non può contenere sono scritte senza accento: la pagina avvisa quante sono, così controlli i nomi sul portale.
- Per un **gruppo di 6 o più persone** nel file c'è solo il capogruppo (con il numero di membri sopra e sotto i 14 anni): la scheda con nome, cognome, data di nascita e nazionalità di tutti va conservata 5 anni a disposizione della polizia. CasaZen la scarica come CSV.
- I **minorenni senza adulto** servono con l'autorizzazione scritta dei genitori, da conservare 5 anni. Se manca, la polizia va avvisata subito: CasaZen non contatta mai la polizia.
- Per creare il file serve il **numero identificativo della struttura** («Numero identificativo LEAR / NO-LEAR», per esempio NL-12345678), quello che Ticino Turismo ti ha dato con la registrazione.
- Una volta caricato il file, il giorno si chiude con la **dichiarazione «Ho caricato il file»** oppure caricando la **ricevuta** del portale (il riepilogo come PDF, immagine o CSV, fino a 10 MB). Il giorno si chiude anche senza ricevuta.
- Se scarichi di nuovo il file di un giorno già chiuso, CasaZen ti chiede conferma: se lo carichi ancora, il portale potrebbe creare notifiche doppie.

**Altri cantoni** (su attivazione). Ogni cantone ha una regola sua: alcuni chiedono solo un registro da tenere, altri una notifica a un'autorità. CasaZen mostra, nella scheda «Notifica degli ospiti nel tuo cantone», quattro riquadri con la loro icona («Obbligo», «Scadenza», «Conservazione», «Come») e un livello di certezza («Verificato», «Parzialmente verificato», «Non verificato»; il «?» accanto al titolo dice che cosa significa: «Letto sulle fonti ufficiali», «Le fonti non sono tutte ufficiali o non dicono tutto», «Non abbiamo trovato una fonte ufficiale»): in ogni caso verifica con il comune o la polizia, perché CasaZen non dà consulenza legale. Dove la notifica è prevista, ti prepara i dati ospite per ospite da **copiare** sul portale del cantone; non c'è un file. Per i cantoni dove le fonti non indicano una scadenza la riga dice «Scadenza non nota». Se le fonti non dicono con certezza che la notifica vale per chi affitta una casa privata, decidi tu e puoi cambiare la risposta nella scheda dell'immobile.

**Nella prenotazione.** Per un soggiorno in un immobile svizzero la scheda «Check-in online» della prenotazione mostra il riquadro della notifica svizzera al posto di quello di Alloggiati Web: lo stato della notifica del giorno di arrivo («Da notificare», «Scadenza superata», «In attesa dell’arrivo», «Notificata»), la scadenza e il pulsante «Apri la notifica dell’arrivo». Negli altri cantoni il riquadro mostra anche «Obbligo», «Scadenza» e «Come» del cantone e il pulsante «Apri il registro ospiti»; dove CasaZen non prepara la notifica rimanda a «Adempimenti dell’immobile». La «Cronologia» di questi soggiorni non ha la voce di Alloggiati Web.

**Check-in guidato, arrivo e check-out.** Per un soggiorno in Svizzera queste schermate parlano della notifica degli ospiti alla polizia del cantone, non di Alloggiati Web o della Questura, e i dati degli ospiti sono giudicati completi su ciò che serve alla notifica. «Conferma e invia» del check-in guidato non notifica nessuno: la schermata «Check-in registrato» ricorda la notifica (in Ticino su notifiche.ti.ch) e ha il collegamento «Apri la notifica degli ospiti». «Registra arrivo» dice se mancano dati per la notifica. Nel check-out guidato il secondo passo è «Notifica ospiti»: mostra lo stato della notifica del giorno di arrivo e **non blocca il check-out**; se la notifica non risulta fatta, o CasaZen non ne conosce lo stato, il riepilogo «Il soggiorno è chiuso» lo dice e il «Prossimo passo» rimanda a «Apri la notifica degli ospiti della prenotazione». Nella scheda della prenotazione, «Cosa succede ora» propone la notifica del giorno di arrivo finché è da fare.

**Avvisi (su attivazione).** Per il Ticino, e per i giorni dei cantoni che li hanno, CasaZen avvisa chi può inviare i dati degli ospiti: la sera del giorno di arrivo (o 2 ore dopo l'arrivo previsto), 6 ore prima della scadenza, alla scadenza e con al massimo 2 promemoria a distanza di 24 ore, finché il giorno non è chiuso. L'e-mail va all'indirizzo dell'organizzazione e non contiene mai nomi o numeri di documento, solo i tipi di dato che mancano.

### Differenze per paese dell'immobile
| Cosa | Italia | Svizzera: Ticino | Svizzera: altri cantoni | Altri paesi |
|---|---|---|---|---|
| CIN | obbligatorio | non serve | non serve | non serve |
| Comunicazione degli ospiti | Alloggiati Web, entro 24 ore ([[alloggiati-istat]]) | notifica alla polizia cantonale, entro 24 ore | notifica o registro, secondo il cantone | non gestita da CasaZen |
| ISTAT | secondo la regione | no | no | no |
| Attivazione | dati base, CIN, documenti, sicurezza | comune svizzero e numero identificativo della struttura | comune svizzero | — |
| Imposta di soggiorno | comunale, calcolata da CasaZen ([[imposta-soggiorno-documenti]]) | conteggio notti di fine anno | secondo la regola dell'immobile | — |

## Come fare

### Chiedere il CIN
**Ti serve:** i dati dell'immobile (indirizzo con numero civico) e l'accesso al portale del Ministero del Turismo (BDSR), che ti spiega come entrare. Il tempo di rilascio lo decide il portale: chiedilo per tempo, prima di attivare la casa. Il permesso di modificare gli immobili serve solo per inserire poi il codice.
1. Apri **Affitti brevi › Adempimenti › CIN**.
2. Premi «Richiedi il CIN sul portale»: si apre il sito del Ministero del Turismo (BDSR) in una nuova scheda.
3. Segui la procedura sul portale. Nella richiesta si dichiarano anche i requisiti di sicurezza dell'immobile (estintori e, dove c'è gas o una fiamma, rilevatori di gas e di monossido): CasaZen non verifica né certifica quello che dichiari.
4. Quando il portale ti dà il codice, torna in CasaZen e inseriscilo (vedi «Inserire o correggere il CIN»).

> **Nota:** finché non c'è un CIN valido l'immobile non si attiva e non si può prenotare dal tuo sito. Gli altri passaggi dell'attivazione puoi comunque completarli nell'ordine che preferisci ([[alloggiati-istat#attivare-gli-adempimenti-di-un-immobile]]).

### Inserire o correggere il CIN
**Ti serve:** il permesso di modificare gli immobili e il codice CIN.
1. Apri **Affitti brevi › Adempimenti › CIN**.
2. Premi «Aggiungi il CIN» (se manca) o «Correggi il CIN» (se non è valido) sulla riga dell'immobile: si apre la modifica dell'immobile.
3. Nel campo «Codice CIN» scrivi il codice come lo trovi sul portale, anche con spazi o trattini: CasaZen li toglie.
4. Salva. La riga passa a «Valido» se il formato è corretto.
5. Se l'immobile non è attivo, completa l'attivazione (vedi [[alloggiati-istat#attivare-gli-adempimenti-di-un-immobile]]): senza CIN valido non si può.

Se non hai ancora il codice, vedi «Chiedere il CIN».

### Controllare il CIN di tutti gli immobili
1. Apri **Adempimenti › CIN**.
2. In cima c'è un riquadro: se hai immobili senza CIN valido dice quanti sono e la scadenza; se è tutto a posto dice «Tutti gli immobili hanno un CIN valido».
3. Sotto trovi l'elenco «I tuoi immobili» con proprietà, città, codice CIN e stato.
4. Chi può solo leggere (senza il permesso di modificare) vede «Apri» al posto del pulsante di correzione.

### Impostare il codice della serratura
**Ti serve:** il permesso di modificare gli immobili e il codice della serratura (CasaZen non apre la porta: manda il codice all'ospite).
1. Apri **Impostazioni › Identificazione** (solo titolare e amministratori).
2. Sulla riga dell'immobile premi «Imposta codice» (o «Cambia codice»).
3. Scrivi il «Codice della serratura» e premi «Salva codice». Dopo il salvataggio non lo rivedi più.
4. Per stampare il QR dell'ingresso premi «QR di ingresso».
5. Se un immobile è senza codice, la riga dice «Senza codice, un ospite verificato non riceve nulla per entrare.»

Se il salvataggio non riesce compare «Non siamo riusciti a salvare il codice. Quello di prima non è cambiato: riprova tra un momento.»

> **Nota:** il codice parte solo dopo una verifica dell'identità andata a buon fine. Se non usi la verifica dell'identità, daglielo tu.

### Registrare la decisione su una verifica d'identità
**Ti serve:** il permesso di decidere le verifiche.
1. Apri **Adempimenti › Verifiche**.
2. Apri la verifica: vedi i controlli automatici (qualità della foto, documento, confronto del volto) e i tentativi.
3. Contatta l'ospite fuori da CasaZen (per esempio con una videochiamata).
4. Scegli «Approva la verifica» (nota facoltativa) oppure «Non verificato» (nota obbligatoria), oppure «Richiedi una nuova foto» (all'ospite arriva un nuovo link), oppure «Rifiuta il check-in» (motivo obbligatorio).
5. Dopo l'approvazione l'ospite riceve il codice per e-mail, se l'immobile ne ha uno. Un rifiuto chiude il check-in e non si può riaprire dall'ospite.

### Verificare un ospite a mano
**Ti serve:** il permesso di decidere le verifiche; il banco di verifica attivo (su attivazione).
1. Apri **Adempimenti › Verifiche** e scegli il caso in «Da verificare» o in «In attesa dell'ospite». Se l'ospite non ha fatto o non ha finito il check-in online, apri la prenotazione, scheda «Check-in online», e nel riquadro «Identità dell'ospite» premi «Apri la verifica».
2. Se ti servono altre foto o una conferma, premi «Scrivi all'ospite», modifica il testo proposto e premi «Invia»: il messaggio parte nella chat di CasaZen della prenotazione e nelle conversazioni WhatsApp collegate. Se non c'è un canale disponibile compare «Messaggio non inviato» con il testo da copiare e mandare tu. Nel registro resta che hai scritto e su quali canali, non il testo.
3. Se l'ospite ti ha mandato documento o selfie su WhatsApp o per email, premi «Aggiungi foto», scegli che cosa mostra la foto e caricala dal dispositivo oppure sceglila tra le foto della conversazione WhatsApp collegata alla prenotazione.
4. Confronta volto e documento. Spunta i tre «Controlli dell'operatore»: senza, «Approva…» resta spento.
5. Premi «Approva…», scegli come hai verificato l'identità (foto del check-in online, di persona, chat di CasaZen, WhatsApp, email o altro), controlla o scrivi i dati del documento (nome, cognome, tipo e numero sono obbligatori) e scrivi una nota.
6. Lascia spuntato «Invia subito il codice di accesso» e premi «Approva e registra».

Se manca una foto puoi sempre chiedere una nuova foto con «Chiedi una nuova foto»: compare il link da mandare tu all'ospite se non ha email né chat. L'ospite può aprire la richiesta anche dal suo portale: nella pagina del soggiorno trova «Conferma la tua identità» e il check-in parte direttamente da documento e selfie, perché i dati degli ospiti sono già salvati. Finita la verifica l'ospite torna al soggiorno senza reinviare il check-in. Se nel frattempo approvi o rifiuti tu la verifica, la richiesta sparisce dal portale e l'ospite rivede il check-in completato. Per rifiutare premi «Rifiuta…» e scrivi il motivo.

### Riaprire una verifica rifiutata
**Ti serve:** il permesso di decidere le verifiche; il banco di verifica attivo (su attivazione); un soggiorno ancora attivo (non cancellato e con l'ospite non ancora partito).
1. Apri la verifica rifiutata da **Adempimenti › Verifiche**, oppure dalla prenotazione con «Apri la verifica».
2. Nel riquadro «Verifica rifiutata» premi «Riapri la verifica».
3. Scrivi perché la riapri (per esempio «l'ospite ha mandato un documento leggibile su WhatsApp») e premi «Riapri».
4. La verifica torna in «Da verificare»: puoi chiedere una nuova foto, scrivere all'ospite, aggiungere foto e approvarla o rifiutarla di nuovo. Il rifiuto e la riapertura con il motivo restano nel registro.

Una verifica approvata non si riapre. Le foto viste prima del rifiuto sono già state cancellate: per decidere di nuovo servono foto nuove o una verifica di persona.

### Dare il codice a un ospite senza email
1. Dopo l'approvazione si apre «Codice di accesso». Se l'ospite non ha email, chat o WhatsApp leggi «Nessun canale per inviare il codice».
2. Premi «Mostra il codice» e comunicalo tu, per esempio al telefono. Ogni volta che il codice viene mostrato resta nel registro.
3. Per rimandarlo più tardi apri di nuovo la verifica approvata e premi «Codice di accesso», poi «Invia di nuovo».

### Esportare il registro delle verifiche
1. Apri **Adempimenti › Verifiche** e scegli «Registro».
2. Controlla il riquadro in alto: «Registro integro» significa che la catena delle impronte è stata ricalcolata e corrisponde. «Registro alterato dalla voce #N» indica una modifica successiva: contatta l'assistenza e conserva l'esportazione.
3. Apri «Filtri» per scegliere periodo o evento e per premere «Esporta CSV». Il file contiene anche l'esito del controllo di integrità.

### Notificare gli ospiti alla polizia del Ticino
**Ti serve:** un immobile in Ticino; il permesso di leggere i dati degli ospiti (per scaricare il file) e di inviare i dati degli ospiti (per dichiarare il giorno); le **tue** credenziali del portale delle notifiche e l'app di autenticazione; un **computer** (si scarica un file e lo si carica sul portale).
1. In **Adempimenti › Notifica cantonale** premi «Notifica gli ospiti» sull'immobile, oppure nella Panoramica cerca la voce «Notifica alla polizia gli ospiti arrivati il {data}» e premi «Notifica», oppure apri la scheda dell'immobile e premi «Notifica gli ospiti alla polizia», oppure apri la prenotazione, scheda «Check-in online», riquadro «Notifica alla polizia (Ticino)», e premi «Apri la notifica dell’arrivo». Si apre la finestra «Notifica alla polizia: {immobile}».
2. Se manca il numero identificativo, scrivilo in «Numero identificativo LEAR / NO-LEAR» e premi «Salva».
3. Passo **Ospiti da notificare**: controlla gli arrivi del giorno. Se un ospite non è nel file perché mancano dati, premi «Completa i dati» o apri la prenotazione.
4. Passo **Scarica il file**: premi «Scarica il file (CSV)» (o «Scarica in formato XML»). Per un gruppo di 6 o più premi anche «Scarica la scheda del gruppo di {nome}».
5. Passo **Carica sul portale**: premi «Apri il portale delle notifiche», accedi con le tue credenziali e il codice dell'app di autenticazione, apri «Notifiche → Invio», scegli il file e premi «Invia». Controlla che gli accenti dei nomi si leggano bene.
6. Passo **Ho caricato il file**: premi «Ho caricato il file». Il giorno esce dagli adempimenti e chi lavora con te lo vede subito. Premilo solo dopo aver caricato il file sul portale.
7. Passo **Aggiungi la ricevuta** (facoltativo): carica il riepilogo del portale con «Aggiungi la ricevuta». Per i minorenni senza adulto, «Archivia l'autorizzazione».

Se hai premuto «Ho caricato il file» per sbaglio, usa «Non l'ho caricato: riapri il giorno».

> **Nota:** il vecchio indirizzo della notifica del Ticino non è più una pagina: apre Adempimenti con la finestra della notifica in primo piano, così i link e i segnalibri continuano a funzionare.

### Notificare gli ospiti in un altro cantone
Su attivazione ([[per-iniziare#cosa-significa-su-attivazione]]). Funziona come per il Ticino, ma senza file.
1. In **Adempimenti** premi «Notifica» sulla voce «Notifica all'autorità gli ospiti arrivati il {data}», oppure apri la scheda dell'immobile («Apri la notifica degli ospiti»), oppure apri la prenotazione, scheda «Check-in online», riquadro «Notifica degli ospiti (Svizzera)», e premi «Apri la notifica dell’arrivo».
2. Leggi i riquadri «Obbligo», «Scadenza», «Conservazione» e «Come» e il livello di certezza.
3. Passo **Ospiti**: usa «Copia tutto» per ogni ospite o «Copia {campo}» per ogni dato.
4. Passo **Apri il portale**: premi «Apri il portale ufficiale», incolla i dati e conferma.
5. Passo **Ho notificato**: premi «Ho notificato». Per annullare, «Non l'ho notificato: riapri il giorno».

## Flussi completi

### Flusso: ospite in un immobile del Ticino
1. L'ospite compila il check-in online con in più documento, indirizzo e targa ([[ospiti-checkin]]).
2. Il giorno di arrivo il giorno compare in Adempimenti tra le **Scadenze di legge**.
3. Tu apri «Notifica», controlli gli ospiti e scarichi il file.
4. Carichi il file su notifiche.ti.ch con le tue credenziali.
5. Premi «Ho caricato il file» e, se vuoi, aggiungi la ricevuta.
6. Il giorno si chiude; ricevute e schede gruppo restano 5 anni e poi sono cancellate da CasaZen.

### Flusso: dalla verifica d'identità al codice della serratura
1. Hai impostato il codice della serratura in **Identificazione**.
2. L'ospite completa il check-in e la verifica dell'identità.
3. Se passa, CasaZen gli manda il codice per e-mail e lo mostra sulla schermata del check-in. Se non passa, una persona decide in **Verifiche**.
4. Se la decisione è «Approva la verifica», il codice parte. Se è «Non verificato» o «Rifiuta il check-in», non parte nulla.
5. Se non usi la verifica dell'identità, nessun codice parte da CasaZen: lo dai tu all'ospite.

## Regole e limiti
- **CIN**: formato «IT» + 6 cifre + 2 caratteri + da 1 a 8 caratteri. CasaZen non controlla che esista sul portale. Senza un CIN valido l'immobile non si attiva e non si può prenotare dal tuo sito.
- **Codice regionale (CIR o CUSR)**: è un codice diverso dal CIN, che alcune Regioni chiedono; CasaZen non lo controlla.
- **Codice serratura**: solo in scrittura; mai mostrato dopo il salvataggio. CasaZen lo manda solo dopo una verifica dell'identità riuscita.
- **Minorenni**: mai verificati in automatico.
- **Ticino**: notifica entro 24 ore dall'arrivo; file CSV o XML; ricevute e schede gruppo conservate 5 anni e poi cancellate in automatico; l'autorizzazione dei genitori per minori senza adulto si conserva 5 anni.
- **Gruppi**: dal sesto componente (6 o più persone) il file contiene solo il capogruppo.
- **Chi può cosa**: vedere la notifica e scaricare il file richiede il permesso di leggere i dati degli ospiti; dichiarare il giorno e aggiungere la ricevuta richiede il permesso di inviare i dati degli ospiti; impostare il codice della serratura, il numero identificativo della struttura e il CIN richiede il permesso di modificare gli immobili.
- **Fuori dall'Italia** la comunicazione alla Polizia italiana non si applica; la notifica svizzera riguarda solo gli immobili che si trovano in Svizzera.

## Domande frequenti

### Non ho il CIN: dove lo ottengo?
Si chiede sul portale del Ministero del Turismo (BDSR): apri **Adempimenti › CIN** e premi «Richiedi il CIN sul portale». Quando hai il codice lo inserisci in CasaZen. Finché manca, l'immobile non si attiva e non si può prenotare dal tuo sito. Vedi «Chiedere il CIN».

### Cosa succede se la casa non ha il CIN?
CasaZen non attiva l'immobile e non lo rende prenotabile dal tuo sito; in Adempimenti compare la voce da sistemare. La legge indica sanzioni per l'assenza del CIN e per la mancata esposizione o indicazione negli annunci (la pagina CIN le riporta): verifica con il tuo consulente.

### CasaZen verifica se il mio CIN è vero?
No. Controlla il formato. Se il codice è nel formato giusto lo considera valido.

### Il CIN e il codice regionale (CIR) sono la stessa cosa?
No. Il CIN è il codice nazionale. Alcune Regioni hanno anche un loro codice (CIR o CUSR). CasaZen controlla solo il CIN; il codice regionale compare solo come campo facoltativo nelle credenziali ISTAT.

### Ho ospiti svizzeri nel mio appartamento a Como: devo notificarli in Ticino?
No. La notifica svizzera riguarda solo gli immobili che si trovano in Svizzera. Gli ospiti svizzeri in un immobile italiano si comunicano ad Alloggiati Web come tutti gli altri ([[alloggiati-istat]]).

### Perché il mio immobile in Svizzera non mi chiede il CIN?
Perché il CIN è un obbligo italiano. Per la Svizzera conta il cantone.

### Il codice della serratura non è arrivato all'ospite: perché?
CasaZen lo manda solo dopo una verifica dell'identità andata a buon fine, e solo se il codice è impostato in **Identificazione**. Se non usi la verifica dell'identità, o se la verifica è ancora in attesa di una persona (**Adempimenti › Verifiche**), il codice non parte: daglielo tu. Con il banco di verifica attivo puoi mostrarlo o rimandarlo dalla verifica approvata.

### Il codice della serratura è sparito dopo il salvataggio: è un errore?
No, è voluto: nessuno può rileggerlo. Per cambiarlo scrivine uno nuovo con «Cambia codice».

### L'ospite non ha acconsentito al controllo del volto. Cosa succede?
La verifica passa a una persona: tocca a te decidere in **Verifiche**.

### Posso caricare il file del Ticino due volte?
Meglio di no: il portale potrebbe duplicare le notifiche. Se devi aggiungere un ospite tardi, controlla prima sul portale.

## Glossario
- **CIN**: codice identificativo nazionale dell'alloggio.
- **BDSR**: banca dati delle strutture ricettive del Ministero del Turismo, dove si chiede il CIN.
- **CIR / CUSR**: codice regionale che alcune Regioni chiedono, diverso dal CIN.
- **MRZ**: la zona del documento leggibile a macchina.
- **LEAR / NO-LEAR**: il numero con cui la struttura è registrata in Ticino.
- **Capogruppo**: chi guida un gruppo di ospiti nella notifica.
- **Identificazione**: la verifica che l'ospite sia chi dice di essere, con documento e selfie.

## Vedi anche
- [[alloggiati-istat]]: Adempimenti, Alloggiati Web e ISTAT.
- [[imposta-soggiorno-documenti]]: imposta di soggiorno, conteggio notti del Ticino, archivio documenti.
- [[ospiti-checkin]]: il check-in dell'ospite.
- [[cruscotto-notifiche-assistente]]: le altre code di decisioni del Cruscotto.
