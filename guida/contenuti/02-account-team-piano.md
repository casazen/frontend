---
id: account-team-piano
titolo: Account, persone, ruoli e piano
sezione: Account e piano
ordine: 2
riassunto: Come gestire la tua organizzazione: dati e impostazioni, persone e inviti, ruoli e permessi, immobili dell'account, piano, limiti, fatturazione dell'abbonamento, «Consiglia CasaZen», profilo e notifiche.
chi: [amministratore, gestore, commercialista]
dove: Amministrazione › Home, Persone, Immobili, Fatturazione, Impostazioni · Impostazioni (Affitti brevi e lunghi) · Profilo
parole_chiave: [calcolatore, design partner, codice sconto, appartamenti, confronto piani, risparmio potenziale, identificazione ospiti, NFC, credito AI, ricarica, invii SDI, channel manager, organizzazione, persone, invito, ruoli, permessi, posti, piano, fatturazione, abbonamento, Stripe, consiglia, referral, profilo, notifiche, immobili, responsabile, contestazioni, valutazione AI, soglia di fiducia]
copre: [/app/short-rent/settings, /app/short-rent/settings/organization, /app/short-rent/settings/invitations, /app/short-rent/settings/plan, /app/short-rent/settings/billing, /app/short-rent/profile, /app/short-rent/profile/notifications, /app/long-rent/settings, /app/long-rent/settings/organization, /app/long-rent/settings/invitations, /app/long-rent/settings/plan, /app/long-rent/settings/billing, /app/long-rent/profile, /app/account, /app/account/people, /app/account/people/invite, /app/account/people/roles, /app/account/people/:key/preview, /app/account/properties, /app/account/billing, /app/account/billing/plan, /app/account/billing/details, /app/account/billing/referrals, /app/account/settings, /app/account/profile, /app/admin (non-utente), /app/admin/users (non-utente), /app/admin/suppliers (non-utente), /app/admin/suppliers/invite (non-utente), /app/account/people/activities, /app/admin/workspaces (non-utente), /app/admin/billing (non-utente), /app/admin/platform-invoices (non-utente), /app/admin/sdi-usage (non-utente), /app/admin/seo (non-utente), /app/admin/marketing (non-utente), /app/admin/cin (non-utente), /app/admin/compliance/tax-rates (non-utente), /app/admin/compliance/ltr-reference-data (non-utente), /app/admin/compliance/istat-regions (non-utente), /app/admin/jobs (non-utente), /app/admin/agents (non-utente), /app/admin/ai (non-utente), /app/admin/demo (non-utente), /app/admin/property-preparation (non-utente), /app/admin/profile (non-utente), /app/admin/invite-qr (non-utente), /app/admin/ai/playground (non-utente), /app/admin/settings (non-utente), /app/admin/integrations (non-utente), /app/admin/settings/invoicing, /app/admin/settings/e-invoicing-service]
stato: disponibile
fonte_codice: [frontend/src/features/account/account-home-page.tsx, frontend/src/features/account/account-settings-page.tsx, frontend/src/features/account/billing/account-billing-page.tsx, frontend/src/features/account/properties/account-properties-page.tsx, frontend/src/features/team/people-page.tsx, frontend/src/features/team/invite/invite-page.tsx, frontend/src/features/team/roles-page.tsx, frontend/src/features/team/person-preview-page.tsx, frontend/src/features/billing/plans-page.tsx, frontend/src/features/billing/billing-settings-page.tsx, frontend/src/features/settings/organization/organization-settings-page.tsx, frontend/src/features/invites/host-invites-page.tsx, frontend/src/features/profile/profile-page.tsx, frontend/src/features/profile/notification-preferences-page.tsx, backend/Casazen.Core/Services/PlanCatalog.cs, backend/Casazen.Core/OrgTeam/OrgCapabilityCatalog.cs, backend/Casazen.Core/OrgTeam/OrgInvitationRules.cs]
---

## In breve
Qui gestisci chi lavora con te, cosa può fare, quanto paghi e come ti avvisa CasaZen. Chi amministra l'organizzazione (titolare e amministratori) lavora nell'area **Amministrazione**. Gli stessi dati, piano e fatturazione compaiono anche in **Impostazioni** di Affitti brevi e Affitti lunghi, ma sono sempre riservati all'amministratore. Il **Profilo** (le tue notifiche, il tipo di operatore) è di ognuno.

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Home dell'account | Mostra cosa richiede attenzione, persone, immobili e attività recenti | Amministrazione › Home | amministratore | Disponibile | Leggere la Home dell'account |
| Organizzazione | Nome, indirizzo pubblico, contatti, lingua | Impostazioni › Organizzazione (anche Amministrazione › Impostazioni) | amministratore | Disponibile | Modificare i dati dell'organizzazione |
| Persone | Elenco di chi lavora con te e degli inviti | Amministrazione › Persone | amministratore | Disponibile | Invitare una persona nel team |
| Ruoli e permessi | Spiega cosa può fare ogni ruolo | Amministrazione › Persone › Ruoli | amministratore | Disponibile | Capire cosa può fare un ruolo |
| «Cosa vede» una persona | Anteprima di menu e permessi, anche con un altro ruolo | Persone › nome della persona | amministratore | Disponibile | Vedere cosa vede una persona |
| Aree e immobili assegnati | Limita dove lavora ogni persona | Persone › «Aree e immobili» | amministratore | Disponibile | Cambiare aree e immobili di una persona |
| Disattivare e riattivare | Toglie e ridà l'accesso senza cancellare nulla | Persone › «Disattiva» / «Riattiva» | amministratore | Disponibile | Disattivare e riattivare una persona |
| Immobili dell'account | Vista unica degli immobili in affitto breve e lungo, con responsabile e stato | Amministrazione › Immobili | amministratore | Disponibile | Assegnare il responsabile di un immobile |
| Confronto e calcolatore | Mostra canoni, moduli e risparmio potenziale per il numero di appartamenti | Sito CasaZen › Prezzi | tutti | Disponibile | Confrontare i piani e stimare il risparmio |
| Piano e limiti | Piano scelto, immobili e posti usati, confronto piani | Amministrazione › Fatturazione | amministratore | Disponibile | Cambiare piano |
| Moduli e aree attive | Funzioni extra e aree di gestione del piano | Amministrazione › Fatturazione | amministratore | Disponibile | Piano, limiti e moduli |
| Utilizzo dei moduli | Credito AI e consumi SDI del mese, ricariche disponibili | Amministrazione › Abbonamento CasaZen | amministratore | Su attivazione | Piano, limiti e moduli |
| Fatturazione dell'abbonamento | Metodo di pagamento, dati e fatture dell'abbonamento | Amministrazione › Fatturazione | amministratore | Disponibile | Aggiornare pagamento e dati di fatturazione |
| «Consiglia CasaZen» | Invita altri host con un link | Impostazioni › Consiglia CasaZen (con la nuova navigazione: Amministrazione › Fatturazione › «Consiglia CasaZen») | gestore, amministratore | Disponibile | Consigliare CasaZen a un altro host |
| Profilo | Dati del tuo account e tipo di operatore | Menu profilo › Profilo | tutti | Disponibile | Cambiare il tipo di operatore |
| Preferenze di notifica | Scegli canali e ore di silenzio | Profilo › Notifiche | tutti | Disponibile | Impostare le preferenze di notifica |
| Privacy e dati | Scarica i dati dell'organizzazione | Amministrazione › Impostazioni | amministratore | Disponibile | Scaricare i dati dell'organizzazione |

## Come funziona

### Dove trovi le cose
- **Amministrazione** è l'area di chi gestisce l'account: voci «Home», «Persone», «Immobili», «Fatturazione» e «Impostazioni» (le ultime due sono fisse in fondo al menu). La vedono titolare e amministratori; a un altro ruolo compaiono solo le voci che può aprire. Su telefono la barra in basso porta a «Home», «Persone», «Proprietari» e «Chiusura»; le altre voci («Immobili», «Fatture emesse», «Fatturazione», «Impostazioni», «Il mio profilo», «Guida») sono in «Altro». Senza «Proprietari» e «Chiusura mensile» la barra mostra «Home», «Persone» e «Immobili».
- **Cambio d'area.** Il selettore in alto nella barra laterale (su telefono in «Altro») elenca «Le tue aree» con la descrizione di ognuna (Amministrazione: «Persone, proprietari, fatture e abbonamento») e, in fondo, il tuo ruolo nell'area aperta: ogni area mostra solo ciò che il ruolo permette.
- **Impostazioni** di Affitti lunghi (in fondo al menu) ha le schede «Organizzazione», «Consiglia CasaZen», «Piano» e «Fatturazione». Quelle di Affitti brevi sono l'unico posto dove si configura l'area e le vedono solo il titolare e gli amministratori: raccolgono, divise per argomento, «Organizzazione», «Consiglia CasaZen», «Fornitori fidati», le pagine del sito («Aspetto», «Dominio», «Incorpora nel tuo sito», «Documenti del sito»), «Stripe Connect», «Piano», «Fatturazione», il fisco e gli adempimenti («Profilo fiscale», «Fatturazione elettronica», «Invio a Polizia e ISTAT», «Identificazione»), i canali («Canali e calendari», «OTA», «Il tuo channel manager», «Integrazione»), l'operatività («Flusso delle prenotazioni», «Routine AI», «Portale ospiti») e la comunicazione («WhatsApp», «AI», «Marketing»); le voci su attivazione compaiono solo se attive; quelle del sito e dei pagamenti sono spiegate in [[sito-prenotazione]] e [[incassi]]. Se hai anche l'area Amministrazione, «Piano» e «Fatturazione» ti portano direttamente alla pagina «Abbonamento CasaZen» di Amministrazione.
- Con la nuova navigazione **Impostazioni** è una pagina di Amministrazione con le sezioni a card. Se manca qualcosa (dati dell'agenzia, incassi online, CIN, credenziali di Alloggiati Web, descrizioni degli immobili) la voce «Impostazioni» del menu ha un punto ambra e in cima alla pagina compare «Da completare» con il collegamento alla pagina giusta. La ricerca trova anche le schede di ogni immobile (per esempio «Villa Ulivo › Adempimenti»); se non trova nulla suggerisce le parole dei gestionali più diffusi. Una pagina di un modulo non incluso nel piano, come «Fatturazione elettronica», la vedono solo gli amministratori della fatturazione: dice cosa puoi fare già oggi (preparare i documenti e scaricarne l'XML) e porta a «Vedi il piano». La sezione del sito si chiama «Booking engine».
- **Posti e titolare.** Con Host Base i posti sono 2, uno per il titolare e uno per un’altra persona. Ogni invito in attesa riserva un posto. Di norma puoi reinviare lo stesso invito una volta all’ora.
- **Profilo**: apri il menu in alto a destra (le tue iniziali) e scegli «Profilo».
- Chi non è amministratore che apre una pagina riservata legge «Riservato all'amministratore dell'organizzazione» e a chi rivolgersi. Non vede errori né dati.

### Home dell'account
Il nome in alto identifica l’organizzazione. «Gestisci inviti» apre direttamente la scheda se c’è un solo invito in attesa. Se ce ne sono diversi, mostra la lista filtrata. L’avviso sugli immobili da completare apre la relativa selezione in Amministrazione. «Organizzazione» riguarda il team, mentre «Profilo» riguarda il tuo account personale. Le «Scorciatoie» portano anche a «Integrazioni» (canali, pagamenti, Alloggiati: si apre Impostazioni) e a «Sicurezza dell'account» (si apre il tuo profilo). L'avviso sulle credenziali di Alloggiati Web ha «Configura», che apre i portali istituzionali in Impostazioni; chi non configura l'organizzazione apre invece gli adempimenti.

La Home di Amministrazione risponde a «cosa richiede la mia attenzione?».
- **Adesso**: la cosa più urgente, con un pulsante. Se non c'è niente: «Niente di urgente».
- **Da controllare**: l'elenco delle altre cose. Può contenere: un problema con il pagamento del piano («Aggiorna il pagamento»), inviti non ancora accettati (con i giorni di attesa del più vecchio), immobili che non possono ancora ricevere prenotazioni («Completa l'attivazione per poter ricevere prenotazioni») e immobili senza le credenziali di Alloggiati Web.
- **Numeri**: «Persone attive» (con «su N posti» o «Nessun limite di posti») e «Immobili» (quanti in affitto breve e quanti in affitto lungo).
- **Attività recente**: cosa ha fatto il team di importante (per esempio inviti, ruoli cambiati, immobili attivati).
- Dove CasaZen ha i dettagli, «Da controllare» li scrive riga per riga: la data del rinnovo del piano, gli immobili da completare con quello che manca (per esempio «TOR Torretta · mancano CIN e documenti») e gli immobili senza credenziali di Alloggiati Web; oltre i primi vedi «e altri N».

### Persone
La pagina «Persone» elenca chi lavora con te e chi hai invitato. Ogni riga ha **Persona** (con le iniziali), **Ruolo**, **Aree e immobili** e **Stato**. Stati: attiva, invitata (con la data in cui scade l'invito), invito scaduto e disattivata (con la data). In alto leggi i posti occupati; «Ruoli e permessi» è accanto a «Invita». In alto puoi cercare («Cerca per nome o email»), filtrare per area e ruolo e scegliere «Tutte», «Attive», «Inviti in attesa», «Inviti scaduti» o «Disattivate».

Aprendo una persona vedi chi è (email, data di ingresso, chi l'ha invitata, scadenza del link), il ruolo e gli immobili. Le azioni dipendono dal caso:

| Azione | Quando c'è |
|---|---|
| «Cambia ruolo» | Persona attiva, non titolare, non te stesso |
| «Aree e immobili» | Persona attiva con ruolo diverso da Amministratore |
| «Disattiva» / «Riattiva» | Persona attiva / persona disattivata |
| «Reinvia», «Copia il link», «Annulla l'invito» | Inviti in attesa |

Blocchi: **il titolare non si può cambiare né disattivare**; **non puoi cambiare te stesso**; **solo il titolare può modificare un amministratore** e nominarne uno.

### Ruoli e permessi
Ci sono **cinque ruoli**, uguali per tutte le organizzazioni:
- **Titolare**: è il proprietario dell'account, può fare tutto e non si può togliere.
- **Amministratore**: tutto: persone, permessi, piano, fatture e impostazioni.
- **Property manager**: immobili, prenotazioni, contratti, incassi e fornitori. Niente piano e fatture.
- **Collaboratore**: lavoro di ogni giorno sugli immobili assegnati: arrivi, ospiti, interventi. Vede i prezzi ma non li cambia e non vede gli incassi.
- **Contabile**: sola lettura su prenotazioni, incassi, contratti, canoni e fatture. Non modifica niente.

La pagina «Ruoli e permessi» mostra la tabella «Chi può fare cosa», con questi argomenti: Prenotazioni e calendario; Prezzi e regole; Ospiti e documenti; Incassi e pagamenti ai fornitori; Contratti e inquilini; Canoni e solleciti; Interventi dei fornitori; Persone e permessi; Piano e fatture; Fornitori di fiducia; Impostazioni dell'azienda; Sicurezza e registro attività. Per ognuno, ogni ruolo ha uno di tre livelli: **Sì** (lo vede e lo può cambiare), **Sola lettura** (lo vede ma non lo cambia), **No** (non lo vede).

Le **aree** e gli **immobili** assegnati a ogni persona restringono ancora di più cosa vede:
- puoi scegliere le **aree** (Affitti brevi, Affitti lunghi) per ogni ruolo tranne l'Amministratore, che vede tutte le aree attive;
- puoi limitare gli **immobili** («Solo alcuni») **solo al Collaboratore**. Gli altri ruoli vedono tutti gli immobili delle aree scelte.

Non ci sono ancora ruoli personalizzati, permessi diversi per ogni immobile e passaggio della titolarità: oggi si lavora con questi cinque ruoli.

### Posti
In **Persone**, controlla il totale dei posti occupati e seleziona «Attive» oppure «Inviti in attesa» per vedere chi li usa. Gli inviti scaduti sono separati. Se i posti finiscono durante un invito, apri la gestione degli inviti in una nuova scheda. Lascia il modulo aperto e torna alla scheda di partenza per aggiornare i posti senza riscrivere i dati.

Il piano stabilisce quanti **posti** hai per il team. Contano le persone attive, **anche il Contabile**, e gli inviti in attesa. Quando una persona accetta, usa il posto già riservato. Il posto torna libero se disattivi la persona, annulli l’invito o lo lasci scadere.

### Piano, limiti e moduli
Il confronto usa lo stesso numero di immobili e posti. La differenza tra canoni riguarda le tariffe fisse confrontabili a parità di valuta e trattamento IVA. I moduli e i consumi restano separati. Se il piano consente di cambiare il numero di immobili, digitando il nuovo valore vedi una stima prima della conferma.

Il listino 3.11 riporta canoni mensili IVA esclusa. L’attivazione è su invito. Chi ha già un contratto mantiene le proprie condizioni.

| Piano | Canone | Cosa comprende |
|---|---|---|
| Host Base | 12 € per il primo immobile, 4 € per ogni altro | Calendario, iCal, Channel Manager, Booking Engine, suggerimenti stagionali di prezzo e sconti per soggiorni lunghi, check-in e identificazione locale, adempimenti supportati, affitti brevi e lunghi, preparazione dei documenti fiscali, 2 posti nel team compreso il titolare |
| Agency Base | 14 € per appartamento attivo | Funzioni Base, gestione del team, portale proprietari e rendicontazione multi-immobile |

| Modulo facoltativo | Canone e quota mensile | Ricarica |
|---|---|---|
| AI operativa | 9 € per organizzazione con 2 milioni di token | 3 € per 1 milione di token |
| Fatturazione elettronica tramite SDI | 16,90 € per partita IVA con 50 documenti | 12,90 € per altri 50 documenti |

AI e invio SDI si attivano separatamente. Senza AI non vedi «Chiedi a CasaZen», le routine, i suggerimenti automatici dell’AI o il prezzo calcolato con l’AI. I suggerimenti stagionali di prezzo restano compresi nel Base. Senza SDI puoi preparare i documenti ed esportare l’XML. I comandi di invio, delega e gestione delle quote compaiono solo dopo l’attivazione. Puoi sempre consultare le fatture di abbonamento ricevute da CasaZen.

Con Host Base e Agency Base, per attivare l’AI apri **Amministrazione › Abbonamento CasaZen › Stato dei moduli** e scegli «Attiva add-on». Il canone AI è unico per organizzazione. Con il servizio SDI per emittente, acquista il piano e poi attiva in **Impostazioni** ogni partita IVA idonea. Tre abbonamenti SDI costano complessivamente 50,70 € al mese, IVA esclusa.

Quando finisce il credito AI puoi continuare a usare il Base. Puoi usare il tuo servizio di fatturazione ed esportare l’XML. Gli invii tramite CasaZen richiedono il modulo attivo, la delega e il collegamento dell’emittente. Per inviare oltre la quota mensile occorre una ricarica. Gli esiti delle pratiche prese in carico restano consultabili. RLI si paga per pratica, con imposte e bollo separati. WhatsApp è a carico del cliente. CasaZen non applica commissioni proprie sulle prenotazioni dirette. Chi incassa paga le commissioni del suo conto Stripe.

**Come attivare il servizio per una partita IVA**

1. In **Impostazioni** completa il profilo fiscale italiano dell’emittente. Se gestisci più proprietari, seleziona il profilo autorizzato per il documento. Ogni partita IVA ha il proprio abbonamento e la propria delega.
2. Verifica il prezzo e la quantità di documenti nella schermata di acquisto. L’attivazione richiede la conferma del pagamento da parte di Stripe. Se il servizio non è ancora disponibile, puoi continuare con il tuo gestionale.
3. Conferma la delega e collega l’emittente. Controlla partita IVA ed email prima di confermare. Per gli Host e le agenzie seleziona il canale CasaZen per gli invii delegati.
4. Controlla il saldo del mese prima di trasmettere. Le ricariche valgono per la partita IVA selezionata e per il mese di acquisto, secondo il calendario italiano. Se l’esito di un invio è incerto, verifica la pratica prima di riprovare.
5. Se revochi la delega, gli invii si fermano. Gestisci separatamente l’abbonamento. Verifica con il tuo conservatore il deposito dei file e delle ricevute ufficiali.

**Per i contratti già attivi**
- Se superi il limite di immobili, conservi quelli già inseriti. Per aggiungerne altri devi rientrare nel limite o cambiare piano.
- Per controllare posti e immobili già usati, apri «Abbonamento CasaZen». Se una funzione è bloccata, segui «Gestisci piano e moduli» oppure chiedi all'amministratore. Un piano con «Prezzo in definizione» non è ancora acquistabile.
- Chi gestisce il piano può aprire «Gestisci piano e moduli» e aggiungere affitti brevi o lunghi da «Gestisci le aree attive».
- **Accesso aperto.** Se vedi questo avviso, per ora immobili, persone e dominio personalizzato seguono un piano più alto del tuo. I pagamenti non cambiano: un abbonamento già attivo continua a essere addebitato, un piano scelto ora si paga da subito e i moduli a pagamento restano quelli che hai acquistato. Quando l'accesso aperto finirà valgono i limiti del piano che paghi; CasaZen ti avvisa prima. Se i prezzi dei piani sono ancora in definizione, l'avviso lo dice: per ora i piani non si possono acquistare.

### Fatturazione dell'abbonamento
Se un pagamento è in ritardo usa l’azione in cima alla pagina. Al ritorno dal pagamento attendi la conferma. Se l’attesa si prolunga, usa il controllo dello stato prima di avviare altre operazioni. «Fatture dell’abbonamento», quando disponibile, apre i documenti emessi da CasaZen.

In «Abbonamento CasaZen» (Amministrazione › Fatturazione) trovi il riepilogo del contratto e le opzioni disponibili. Con la nuova navigazione la pagina ha le schede «Riepilogo» (tutte le parti qui sotto), «Piano e moduli» (il tuo piano e il confronto dei piani, con gli esiti del pagamento), «Dati di fatturazione» (metodo di pagamento, dati delle fatture e significato degli stati) e «Consiglia CasaZen». Il vecchio indirizzo dell'abbonamento in Impostazioni apre «Piano e moduli».

- **Il tuo piano** mostra le condizioni attive. Con Host Base o Agency Base trovi il canone mensile e, quando disponibile, il comando per modificare il numero di immobili.
- **Piani e prezzi** mostra a chi ha un contratto precedente i canoni del listino e il costo dei moduli facoltativi. Consultare il listino lascia invariato il contratto.
- **Metodo di pagamento**: la carta si gestisce su Stripe; in CasaZen non la vediamo né la salviamo. Il pulsante è «Apri il portale di pagamento sicuro». Dal portale cambi piano, aggiorni la carta e scarichi le fatture dell'abbonamento.
- **Pagamenti dentro CasaZen** (su attivazione): al posto del portale compaiono «Fatture da pagare» e «Metodo di pagamento». «Paga» o «Paga tutte» chiedono conferma con l'importo e la carta, poi addebitano la carta salvata; se la banca chiede l'autenticazione si apre la finestra di Stripe. L'esito è «Pagamento riuscito», «Pagamento in conferma» oppure il rifiuto della banca con «Cambia carta». «Aggiungi una carta» o «Cambia carta» apre il modulo sicuro di Stripe dentro la pagina: i dati della carta li riceve Stripe, non CasaZen. Salvata la carta, anche i rinnovi si pagano da soli («Rinnovi addebitati in automatico»). Per disdire o cambiare piano resta «Disdetta e cambio piano su Stripe». Lo stesso blocco compare in Impostazioni › Piano, nell'iscrizione e, per i fornitori, in Impostazioni › Piano del portale fornitori.
- **Pagamenti recenti su Stripe** raccoglie i PDF dei pagamenti. Le fatture fiscali appaiono in «Fatture ricevute da CasaZen» dopo la consegna o l’emissione manuale.
- **Dati di fatturazione**: Fatturazione elettronica, Codice fiscale, PEC e Codice SDI. Se mancano vedi «Da completare». Nel passaggio di pagamento puoi anche indicare Paese e Partita IVA: la Partita IVA viene verificata prima di essere usata in fattura.
- **Stato dei moduli** mostra le funzioni incluse, gli extra attivi e quelli disponibili per il tuo piano. Dal Marketplace puoi aprire la stessa pagina per aggiungere un modulo Base.
- **Utilizzo dei moduli** mostra il credito AI del mese e le eventuali ricariche. Per lo SDI Base puoi controllare i documenti disponibili per ogni partita IVA e, quando abilitato, acquistare un blocco di 50 fatture per quella partita IVA. Nei contratti precedenti trovi il conteggio degli invii inclusi e delle eccedenze.
- **Cosa significano gli stati dell'abbonamento**:
  - **Attivo**: il rinnovo è automatico.
  - **In prova**: alla scadenza il pagamento parte in automatico.
  - **Pagamento in ritardo**: l'ultimo pagamento non è riuscito; il piano resta attivo solo per un breve periodo di tolleranza. Aggiorna il metodo di pagamento.
  - **Pagamento da completare**: il primo pagamento non è stato completato, il piano a pagamento non è attivo.
  - **Non pagato**: l'abbonamento è sospeso; paga la fattura aperta dal portale per riattivarlo.
  - **Scaduto**: l'abbonamento è terminato; scegli un piano per abbonarti di nuovo.
  - **Nessun abbonamento**: usi il piano senza abbonamento a pagamento.

### «Consiglia CasaZen»
In **Impostazioni › Consiglia CasaZen** (voce in fondo al menu) puoi invitare un altro host. Con la nuova navigazione la trovi in **Amministrazione › Fatturazione**, scheda «Consiglia CasaZen», e il vecchio indirizzo porta lì. L'invito non gli assegna ruoli: si registra come tutti gli altri. Scrivi l'email del tuo amico, un messaggio facoltativo e, se vuoi, la lingua dell'email (Predefinita, Italiano o Inglese). Hai un numero massimo di inviti al giorno: sopra l'elenco vedi «Inviti di oggi: X di Y» e, quando li finisci, da quando potrai inviarne altri. L'elenco «I tuoi inviti» mostra lo stato: In attesa, Usato, Scaduto o Revocato.

### Profilo e preferenze di notifica
Il **Profilo** mostra il tuo nome, l'email, il tuo ruolo e l'ID utente. Per il titolare c'è il tipo di operatore («Modifica tipo»). «Apri le notifiche» porta alle tue preferenze. Il ruolo che vedi nel Profilo descrive il tuo tipo di utente; il ruolo nel team (Titolare, Amministratore…) lo vedi in Persone.

Le **Notifiche** sono una tabella: per ogni evento scegli i canali. Le scelte valgono solo per te e si salvano da sole.
- **Eventi:** Nuova prenotazione, Prenotazione annullata, Nuovo messaggio di un ospite, Messaggio urgente, Risposta da approvare, Scadenza di legge, Errore di sincronizzazione, Problema con un messaggio programmato. Se le richieste degli ospiti sono attive sul tuo account compaiono anche «Richieste extra degli ospiti» (nuova richiesta da approvare, promemoria dopo 12 ore) ed «Extra pagati o annullati» (l'ospite ha pagato, oppure non ha pagato in tempo).
- **Canali:** Campanella, Email, Notifica sul telefono, Notifica nel browser. Un canale che ancora non può consegnare è segnato «Non ancora disponibile».
- **Predefinito:** finché non scegli, vale la scelta predefinita (con il bollino «Predefinito»). I valori predefiniti sono questi: «Nuova prenotazione», «Nuovo messaggio di un ospite», «Messaggio urgente» e «Risposta da approvare» avvisano con «Notifica sul telefono» e «Campanella»; «Scadenza di legge» con «Notifica sul telefono», «Campanella» e «Email»; «Prenotazione annullata», «Errore di sincronizzazione» e «Problema con un messaggio programmato» solo con la «Campanella». «Richieste extra degli ospiti» avvisa con «Notifica sul telefono», «Campanella» ed «Email»; «Extra pagati o annullati» solo con la «Campanella». «Notifica nel browser» è segnata «Non ancora disponibile». La riga «Nuova prenotazione» non decide l'e-mail di avviso di una nuova prenotazione: vedi «Come ricevo un'e-mail quando arriva una prenotazione?».
- **Scadenze di legge:** non si possono spegnere del tutto. Lascia attivo almeno un canale.
- **Ore di silenzio:** imposti «Dalle» e «Alle» (orario italiano). In quelle ore le notifiche sul telefono e le email aspettano la fine del silenzio; la campanella si aggiorna sempre; le scadenze di legge ti avvisano comunque. Inizio e fine uguali significano nessun silenzio.

### Immobili dell'account
La pagina **Amministrazione › Immobili** mostra tutti gli immobili, in affitto breve e lungo. Colonne: Immobile (con il codice breve), Modalità, Stato, Completezza, Responsabile e Accesso. Filtri: «Tutti», «Affitto breve», «Affitto lungo», «Da completare» (quelli che non possono ancora ricevere prenotazioni) e filtri per responsabile e stato.
- **Due viste dello stesso elenco** (con la nuova navigazione, per chi apre sia Affitti brevi sia Amministrazione): accanto ai filtri scegli «Elenco» (l'elenco di lavoro di Affitti brevi) o «Responsabili e accessi» (questa pagina).
- **Completezza**: per gli affitti brevi una barra con la percentuale e quello che manca (per esempio «67% · manca foto, calendario»). Contano dati di base, CIN, documenti, sicurezza, foto e calendario.
- **Responsabile**: è la persona avvisata, insieme agli amministratori, quando succede qualcosa sull'immobile (prenotazioni, interventi, scadenze). Se manca premi «Assegna»: finché non c'è viene avvisato chi ha creato l'immobile. Compare solo chi può già accedere a quell'immobile.
- **Configura** e **Guida della casa** (con la nuova navigazione, per titolare e amministratori, solo per gli immobili in affitto breve): «Configura» è il pulsante della riga e apre la scheda dell'immobile in Impostazioni; la guida della casa è nel menu della riga. Se l'immobile non può ancora ricevere prenotazioni il pulsante è «Completa».
- **Passa ad affitto breve/lungo**: cambia la modalità dell'immobile; l'anteprima ti dice cosa va sistemato prima.
- **Elimina l'immobile**: per confermare scrivi ELIMINA. Non si può ripristinare da qui. Non compare più negli elenchi, nel calendario e sul sito; libera un posto nel piano; documenti e dati fiscali restano archiviati per obbligo di conservazione. Non puoi eliminarlo se ha prenotazioni in corso o future o un contratto attivo: prima vanno spostate, annullate o concluse.

### Impostazioni dell'account (Amministrazione)
Apri **Amministrazione › Impostazioni** o la ricerca globale **Ctrl+K** (**⌘K** su Mac). Cerca una voce, un campo o una sigla come **PEC**, **iCal** o **posti letto**. Seleziona il risultato per aprire la configurazione. Nella ricerca delle impostazioni premi Invio per aprire il primo risultato. Trovi dati e accessi dell’agenzia, immobili, sito, incassi, regole di liquidazione, adempimenti, canali, prenotazioni e comunicazione. Le voci disponibili dipendono dalle aree, dai moduli e dai permessi attivi.

Con la nuova navigazione Impostazioni è riservata al titolare e agli amministratori e si apre sempre nel menu di Amministrazione, anche quando arrivi da Affitti brevi con **Profilo › Organizzazione**. Un collaboratore continua a trovare il suo profilo, le notifiche e le pagine di lavoro ai loro indirizzi.

Impostazioni contiene solo le configurazioni. Persone, Ruoli, Accesso agli immobili, Attività, Immobili, Abbonamento CasaZen e Fatture emesse restano pagine di **Amministrazione**: in Impostazioni le categorie «Agenzia» e «Immobili e annunci» hanno un collegamento a quelle pagine, il riquadro «Pagine in Amministrazione» le elenca e la ricerca le trova. I vecchi indirizzi delle impostazioni di queste pagine portano ad Amministrazione.

In **Immobili e annunci › Gruppi e codici** (con il planner compatto attivo) crei, rinomini ed elimini i gruppi di immobili, con nome e colore, e vedi per ogni gruppo quanti immobili ha e i loro codici brevi. Eliminare un gruppo non elimina gli immobili: restano senza gruppo. Il gruppo e il codice breve di un immobile si assegnano dalla sua scheda (Generale), raggiungibile con «Configura» dall'elenco dei codici.

Ogni titolo di categoria apre una pagina con le sue configurazioni. Nel dettaglio usa l’indice laterale su desktop o il selettore su mobile per cambiare voce. Il collegamento **Impostazioni dell’agenzia** riapre il catalogo.

In **Portali istituzionali** scegli l’immobile e apri Configurazione generale, Alloggiati Web, ISTAT o Tassa di soggiorno. La disponibilità degli invii dipende dalla struttura e dalla regione.

In **Immobili e unità** o **Canali e calendari** apri la voce relativa a regole, dotazioni, prezzi, documenti o calendari iCal e scegli la struttura. Nel dettaglio ISTAT la regione e il servizio dipendono dalla struttura. Il salvataggio delle credenziali, la capienza dell’immobile e l’attivazione degli invii hanno controlli distinti. Puoi anche raggiungere direttamente queste sezioni della pagina:
- **Organizzazione**: gli stessi campi di «Impostazioni › Organizzazione» (vedi «Modificare i dati dell'organizzazione»);
- **Incassi online**: compare se puoi aprire la pagina dei pagamenti e serve a collegare il tuo account Stripe per ricevere i pagamenti degli ospiti. I fondi vanno direttamente sul tuo conto Stripe: CasaZen non trattiene i tuoi incassi. Per i dettagli vedi [[incassi]];
- **Dati di fatturazione**: rimando a «Abbonamento CasaZen» per Partita IVA, codice destinatario (SDI) e PEC;
- **Privacy e dati**: il file con i dati dell'organizzazione (solo per l'amministratore).

Se nome e indirizzo del sito sono ancora provvisori vedi «Scegli il nome e l'indirizzo del tuo sito» con «Compila i dati»; se manca il collegamento dei pagamenti compare un avviso analogo.

### Pagine di Amministrazione che non sono per gli utenti
La **Console staff** è riservata ai super amministratori di CasaZen. Da qui gestiscono gli utenti della piattaforma, i workspace e la fatturazione di CasaZen, compresi gli invii al Sistema di Interscambio. La guida dedicata raggruppa i percorsi dello staff e mostra i collegamenti disponibili per il tuo profilo.

**Panoramica CasaZen** mostra per prima cosa utenti, workspace, abbonamenti attivi e lordo del mese. Sotto, **Da verificare** elenca le code dalla più urgente: apri una riga per vedere la coda filtrata. Accanto trovi gli altri stati delle fatture e degli abbonamenti. Per controllare gli accessi, in **Workspace** seleziona il numero dei membri. Il numero delle fatture apre invece i documenti emessi da CasaZen per quel cliente. Verifica nome e passaggio di piano prima di salvare.

In **Contestazioni**, voce del menu sotto **Fornitori**, le schede «Da decidere», «In attesa del fornitore», «Decise dall’AI» e «Tutte» mostrano quante pratiche ci sono: «Da decidere» conta solo quelle che aspettano la decisione, «In attesa del fornitore» quelle in cui il fornitore ha ancora tempo per rispondere; la scheda dell’AI c’è solo se la prima valutazione AI è attiva. Ogni riga dice il lavoro con il codice della richiesta, l’immobile e chi paga (host o cliente privato), il motivo, il fornitore, lo stato, entro quando decidere, il pagato e l’importo rimborsabile nella valuta del pagamento e, con l’AI, la proposta e la fiducia. Apri la contestazione con «Apri» se è ancora aperta o con «Vedi» se è chiusa; l’indirizzo della pagina con la pratica aperta si può copiare e condividere con un collega dello staff e consulta lo storico del fornitore senza uscire dalla pratica. Nel dettaglio trovi i fatti del pagamento, cosa dice il cliente, cosa risponde il fornitore, se ha proposto di tornare a sistemare e cosa ha risposto il cliente, le foto di entrambi e la prova del lavoro. Se qualcuno ha chiesto la revisione di una persona, il dettaglio indica entro quando decidere. La «Proposta dell’AI» indica l’esito, la fiducia rispetto alla soglia, i motivi e cosa ha letto: non vede le foto né i dati di pagamento. «Usa la proposta» compila la decisione e chiede la conferma; «Decido diversamente» lascia il modulo vuoto. Il rimborso al cliente arriva al massimo all’importo rimborsabile, il prezzo del fornitore, e ogni decisione si conferma in un secondo passaggio: «Rimborsa» con l’importo oppure «Conferma, nessun rimborso».

Prima di confermare una decisione il dettaglio mostra dove finisce ogni euro: quanto torna al cliente, quanto riceve il fornitore e la garanzia, che resta a CasaZen. Sotto trovi i movimenti Stripe con importo, data e riferimento da copiare.

In **Fornitori › Pagamenti** vedi i pagamenti dei servizi: «Tutti», «Da controllare», «Trattenuti», «Pagati» e «Rimborsati». Per ognuno leggi quanto è stato pagato, quanto è tornato al cliente, quanto ha ricevuto il fornitore e quanto resta a CasaZen. «Da controllare» raccoglie i rimborsi rifiutati, i trasferimenti fermi, le contestazioni della banca e i pagamenti da confrontare con Stripe: quelli non compaiono negli altri gruppi. Apri un pagamento per vedere ogni movimento con i riferimenti da copiare. «Rimborsa…» restituisce tutto o una parte finché il fornitore non è stato pagato: al massimo il prezzo del fornitore, perché la garanzia resta sempre a CasaZen; l’app chiede conferma dell’importo. Se Stripe rifiuta un rimborso, «Invia di nuovo» ripete lo stesso importo. In **Filtri** scegli stato, fornitore, ritardo e data. «Esporta il mese» scarica il file CSV.

Il riquadro «Decisioni dell’AI», sotto l’elenco, regola la «Decisione automatica», la «Soglia di fiducia» (dal 50 al 100%) e il «Rimborso massimo deciso dall’AI»: se lo lasci vuoto, l’AI non rimborsa mai da sola e propone soltanto. Non decide mai da sola quando il fornitore non ha risposto in tempo o non si è presentato, con il motivo «Altro», sopra il rimborso massimo o sotto la soglia. Se il servizio AI non è configurato, il riquadro lo dice e decide sempre lo staff.

In **Processi** seleziona **Processi non riusciti** per isolare gli errori. **Aggiorna** rilegge gli esiti senza avviare i processi. In **Ambiente demo** verifica l’organizzazione prima di reimpostare la vetrina. Se annulli o cambi organizzazione, serve una nuova conferma.

In **Salute degli agenti**, sotto **Processi**, vedi come lavorano gli agenti AI in tutti i workspace: numeri e codici, mai i contenuti dei clienti. Parti da **Problemi aperti**: ogni riga porta al punto della pagina da guardare. In **Incarichi da controllare** leggi perché un incarico è fallito, si è fermato o è passato a una persona. Copia la traccia per cercarla oppure, se c’è il collegamento, scegli **Apri la traccia**. Con «confronta» vedi come vanno le versioni del flusso.

Nella scheda **Prove con AI vera** avvii un giro di casi inventati per vedere che cosa decide l’AI: non parte nessun messaggio, pagamento o invio, e il giro si ferma da solo quando arriva al tetto di token. In produzione le prove non partono.

In **Impostazioni › Integrazioni**, leggi in **Funzioni attive** che cosa fa ogni funzione e se è attiva: le attive sono le prime e **Mostra tutte** apre l’elenco completo. Il pannello mostra lo stato dell’ambiente e non lo modifica.

Se un servizio segnala **Da completare** o **Non funziona**, scegli **Come risolvere**. CasaZen ricontrolla il servizio e, se il problema persiste, chiede all’IA istruzioni mirate. Il controllo automatico della pagina non genera richieste IA. Valuta i passaggi suggeriti, applica le modifiche necessarie e scegli **Verifica**. Se manca il servizio IA, puoi configurarlo in **Impostazioni**.

Se amministri un’agenzia con il piano Agency Base e la funzione è attiva, trovi le attività interne in **Persone → Attività** nell’area di amministrazione del tuo workspace.

## Come fare

### Leggere la Home dell'account
1. Apri **Amministrazione › Home**.
2. Leggi «Adesso» e premi il pulsante per risolvere la cosa più urgente.
3. Scorri «Da controllare» per il resto e guarda i numeri di persone e immobili.

### Modificare i dati dell'organizzazione
Serve essere amministratore dell'organizzazione.
1. Apri **Impostazioni › Organizzazione** (in Affitti brevi o Affitti lunghi) oppure **Amministrazione › Impostazioni**.
2. Cambia i campi: «Nome organizzazione», «Indirizzo pubblico» (da 3 a 63 caratteri tra lettere, numeri e trattini), «Email di contatto», «Telefono», «Ragione sociale», «Sede legale».
3. Spunta «Mostra l'email di contatto agli ospiti» solo se vuoi che compaia sul tuo sito di prenotazione (di base non è pubblicata).
4. Scegli la «Lingua dell'account»: è la lingua delle email che mandi al team, come gli inviti. I tuoi ospiti scelgono la loro.
5. Premi «Salva impostazioni». Con la nuova navigazione, in **Impostazioni › Agenzia › Dati dell'agenzia**, «Annulla» e «Salva» stanno nella barra in fondo alla pagina: dice «Modifiche non salvate» con i campi cambiati, oppure «Tutto salvato», e chi ha fatto l'ultima modifica e quando (per esempio «Ultima modifica: Marta R., 12/12/2026»). «Annulla» riporta i campi ai valori salvati.

CasaZen controlla se l'indirizzo è libero. Se lo cambi, il vecchio indirizzo continua a portare al tuo sito e resta riservato a te, ma aggiorna comunque i link che hai condiviso (annunci, QR code, social). Ragione sociale e sede legale compaiono nel piè di pagina del sito di prenotazione e in fondo alle e-mail delle campagne ([[routine-ai-crm#ospiti-e-marketing]]). L'«Email di contatto» è anche l'indirizzo a cui arrivano le risposte degli ospiti alle campagne, anche se non la mostri sul sito: chi riceve l'e-mail la vede. Logo, colori e tema del sito si cambiano in «Aspetto».

In questa pagina trovi anche **Richieste ai fornitori**: l'opzione «Invia le richieste anche a fornitori di riserva». Quando chiedi un intervento, la richiesta va al fornitore che scegli e anche ad altri fornitori della zona dichiarati come riserve. Il fornitore scelto ha un'ora per accettare: se non lo fa, il lavoro passa alla prima riserva che accetta. Per ogni richiesta puoi scegliere diversamente.

### Invitare una persona nel team
Puoi invitare persone sia con Host sia con Agency. Devi essere titolare o amministratore del workspace, avere un abbonamento attivo e un posto libero. Ti serve l'indirizzo e-mail esatto che la persona userà per entrare. Se vuoi limitare un Collaboratore ad alcune case («Solo alcuni»), aggiungi prima le case.

**Host Base comprende 2 posti in totale.** Il titolare occupa il primo. Un collaboratore attivo o un invito in attesa occupa il secondo.

1. Apri **Amministrazione › Persone** e premi «Invita». Se in alto non vedi «Amministrazione», cambia area (vedi [[per-iniziare#andare-in-amministrazione-o-cambiare-area-di-lavoro]]).
2. **Chi**: scrivi «Nome e cognome» ed «Email», e scegli la lingua dell'email (Italiano o Inglese). Scrivi l'indirizzo con cui la persona entrerà: **l'invito funziona solo con quell'indirizzo** (con un altro la persona non può accettarlo). La password la sceglie la persona invitata: tu non la vedi mai.
3. **Ruolo**: scegli il ruolo («Che ruolo avrà?»). «Confronta i ruoli in una tabella» apre il confronto. Come scegliere: **Collaboratore** per chi lavora ogni giorno su alcune case (arrivi, ospiti, interventi) senza toccare prezzi e incassi; **Property manager** per chi ti aiuta a gestire case, prenotazioni, contratti, incassi e fornitori; **Contabile** per il tuo commercialista (sola lettura); **Amministratore** solo per chi deve gestire anche persone, piano e fatture (lo nomina soltanto il titolare).
4. **Aree e immobili**: scegli le aree («Affitti brevi», «Affitti lunghi»). Per il Collaboratore scegli anche «Tutti gli immobili» o «Solo alcuni» e spunta gli immobili.
5. **Riepilogo**: controlla persona, ruolo, aree e immobili e premi «Invia l'invito».
6. Vedi «Invito inviato a [nome]». Da lì puoi «Copia il link», «Vedi gli inviti» o «Invita un altro utente».

La persona riceve un'email con il link per accettare. Il link vale **7 giorni** e dopo **3 giorni** CasaZen manda un promemoria. Scegliendo la password e accettando, la persona riaccetta Termini, Privacy e DPA. Il posto è riservato da quando invii l'invito. Se la persona accetta, usa quel posto come membro del team. Se annulli l'invito o il link scade, il posto torna libero. Se l'email non parte, puoi copiare il link e mandarlo tu.

Errori frequenti:
- «Questa persona fa già parte del team» e «C'è già un invito in attesa per questa email: reinvialo dall'elenco delle persone».
- Se leggi «Hai usato tutti i posti del piano», annulla un invito in attesa che non serve più, disattiva chi non lavora più con te o scegli un piano con più posti.
- «Il tuo account non può assegnare alcun ruolo»: chiedi a un amministratore.

Si può annullare finché non è accettato (vedi «Reinviare, copiare o annullare un invito»).

### Capire cosa può fare un ruolo
1. Apri **Amministrazione › Persone** e premi «Ruoli e permessi».
2. Leggi i cinque ruoli e quante persone ne hanno uno.
3. Guarda la tabella «Chi può fare cosa»: Sì, Sola lettura o No per ogni argomento.

### Vedere cosa vede una persona
1. Apri **Persone** e premi sul ruolo per vedere direttamente i permessi. Dal nome puoi aprire la scheda della persona: dove CasaZen lo registra, la scheda mostra anche «Ultimo accesso» (per esempio «oggi 09:12»), oppure dice che la persona non è ancora entrata.
2. Vedi aree, menu e immobili di quella persona, e «Cosa può fare».
3. Per un'ipotesi premi «E se fosse…» e scegli un altro ruolo: vedi «Stai provando…». **Non cambia niente** finché non salvi il ruolo dalla modifica. Per cambiarlo davvero premi «Rendi [nome] [ruolo]».

### Cambiare il ruolo di una persona
1. Apri **Persone**, scegli la persona e premi «Cambia ruolo».
2. Leggi «Cosa potrà fare in più» e «Cosa non potrà più fare».
3. Premi «Salva il ruolo».

Il nuovo ruolo vale **entro un minuto**. Aree e immobili restano quelli di ora.

### Cambiare aree e immobili di una persona
Controlla le voci «Modifiche da confermare» prima del salvataggio. La freccia indica il passaggio dagli accessi attuali a quelli scelti. In caso di salvataggio parziale verifica quali modifiche sono già riuscite prima di riprovare.

1. Apri **Persone**, scegli la persona e premi «Aree e immobili».
2. Scegli le aree. Per il Collaboratore scegli anche gli immobili.
3. Premi «Salva aree e immobili».

Se salvano le aree ma non gli immobili, CasaZen te lo dice: riprova.

### Disattivare e riattivare una persona
1. Apri **Persone**, scegli la persona e premi «Disattiva».
2. Per confermare scrivi DISATTIVA e premi «Disattiva l'accesso».
3. La persona non può più entrare dalla richiesta successiva. Prenotazioni, messaggi e interventi che ha creato restano. Si libera un posto.

Per riattivare premi «Riattiva» e conferma. La persona torna con la password di prima e gli stessi permessi, se il piano ha un posto libero.

### Reinviare, copiare o annullare un invito
1. Apri **Persone** e filtra per «Inviti in attesa» oppure «Inviti scaduti».
2. «Reinvia» manda una nuova email con un nuovo link (valido altri 7 giorni): il link precedente smette di funzionare.
3. «Copia il link» ti dà il link da mandare tu. Il link di prima non funziona più.
4. Scegli «Annulla l'invito» e conferma. Poi il link smette di funzionare e il posto si libera. Hai qualche secondo per ripensarci.

### Assegnare il responsabile di un immobile
1. Apri **Amministrazione › Immobili**.
2. Sulla riga dell'immobile scegli «Assegna il responsabile» (puoi selezionare più immobili e assegnarlo a tutti).
3. Scegli la persona e premi «Assegna». Se non trovi la persona, premi «Gestisci gli accessi».

### Aggiungere o eliminare un immobile dall'Amministrazione
1. Per aggiungere premi «Aggiungi un immobile» e scegli «Affitto breve» (serve il CIN) o «Affitto lungo» (contratti, canoni e scadenze). Si apre il modulo della sezione scelta ([[immobili]]).
2. Per eliminare apri il menu dell'immobile e scegli «Elimina l'immobile». Leggi cosa succede, scrivi ELIMINA e conferma.

### Confrontare i piani e stimare il risparmio
1. Sul sito CasaZen apri **Prezzi**. Inserisci il numero di appartamenti o usa i pulsanti **+** e **−**.
2. Verifica il canone Agency e il risparmio potenziale. L’esempio usa 6 soggiorni mensili per appartamento, 15 minuti risparmiati a soggiorno e 24 € all’ora. Il valore del tempo recuperato meno il canone Base è una stima, senza moduli facoltativi.
3. Per le case di proprietà, inserisci separatamente il numero di immobili in Host Base.
4. In fondo a ciascuna offerta vedi il totale con AI e SDI per una partita IVA, senza ricariche.

**Esempio con 260 appartamenti.** Agency Base costa 3.640 € al mese. Il risparmio potenziale è 5.720 €. Con 10 milioni di token e 300 fatture per una partita IVA, il costo del mese diventa 3.754,40 € (3.640 € + 33 € + 81,40 €).

### Iscriversi con un codice Design Partner
La funzione compare su attivazione, solo nel passaggio di pagamento dell'iscrizione con il piano Base.
1. Nel passaggio di pagamento, in «Hai un codice Design Partner?», inserisci il codice che trovi nell'accordo e premi «Applica». Se il codice non è valido o non è più utilizzabile, compare un avviso sotto il campo.
2. Con il codice applicato, il riepilogo aggiunge ai moduli scelti un pacchetto AI (fino a 10 milioni di token al mese) e un pacchetto SDI (fino a 300 documenti al mese per partita IVA). Mostra anche il prezzo di listino, lo «Sconto Design Partner» con la durata e il totale mensile, IVA esclusa.
3. «Rimuovi» toglie il codice prima del pagamento. Dopo l'attivazione, i moduli di un abbonamento Design Partner si cambiano con l'assistenza CasaZen.

### Cambiare piano
Serve essere amministratore dell'organizzazione.
1. Apri **Amministrazione › Fatturazione** e premi «Cambia piano» (o «Scegli un piano»).
2. Confronta i piani e scegli.
3. Se non hai un abbonamento, indichi paese e Partita IVA e completi il pagamento su Stripe. Se ne hai uno, il cambio si conferma sul portale di Stripe.
4. Tornato su CasaZen vedi «Pagamento confermato: il piano [nome] è attivo». Con la nuova navigazione torni direttamente nella scheda «Piano e moduli» (o in «Dati di fatturazione», se arrivi dal metodo di pagamento). Se la conferma tarda, premi «Aggiorna lo stato».

### Aggiornare pagamento e dati di fatturazione
1. In **Amministrazione › Fatturazione** premi «Apri il portale di pagamento sicuro» per carta, fatture e disdetta.
2. Nei «Dati di fatturazione» completa Codice fiscale, PEC e Codice SDI per le fatture elettroniche.
3. Se vedi «C'è un problema con il pagamento del piano», premi «Aggiorna il pagamento».
4. Con i pagamenti dentro CasaZen attivi, in «Fatture da pagare» premi «Paga» su una fattura o «Paga tutte», controlla importo e carta e conferma. Senza carta salvata si apre prima «Nuova carta»: inserisci i dati nel modulo di Stripe e premi «Salva la carta».

### Consigliare CasaZen a un altro host
1. Apri **Impostazioni › Consiglia CasaZen**.
2. Scrivi «Email del tuo amico» e, se vuoi, il messaggio e la lingua.
3. Premi «Invia invito». Vedi «Invito inviato a [email], valido fino al [data]».
4. Dall'elenco puoi «Reinvia» (nuovo link, il vecchio smette di funzionare) o «Revoca» (il link non funziona più e puoi creare un nuovo invito per la stessa email).

### Impostare le preferenze di notifica
Se l’ora di fine precede quella di inizio, il silenzio termina il giorno successivo. Verifica l’anteprima prima di salvare. Con due orari uguali disattivi il silenzio.

1. Apri **Profilo › Notifiche** (oppure «Gestisci le notifiche» dal Profilo).
2. Per ogni evento accendi o spegni i canali: la scelta si salva da sola («Preferenze salvate»).
3. In «Ore di silenzio» scegli «Dalle» e «Alle» e premi «Salva gli orari».

### Scaricare i dati dell'organizzazione
1. Apri **Amministrazione › Impostazioni › Privacy e dati**.
2. Premi «Scarica i dati dell'organizzazione».
3. Si scarica un file con i dati fiscali dell'organizzazione, le persone del team e, se puoi leggerlo, il registro delle attività. Contiene dati personali: conservalo con cura.

Per chiudere l'account o far cancellare i dati devi scrivere all'assistenza: non si fa da qui.

### Cambiare il tipo di operatore
1. Apri **Profilo** e premi «Modifica tipo».
2. Scegli «Affitti brevi», «Locazioni di lungo periodo» o «Entrambi» e premi «Salva modifiche» (se servono, prima rivedi i documenti).
3. Il piano non cambia da qui: dopo il salvataggio si apre la pagina del piano.

## Flussi completi

### Flusso: dalla scelta del piano al primo collaboratore
1. **Tu (titolare)** crei l'account e scegli il piano ([[per-iniziare#creare-il-tuo-account-e-la-tua-attivita]]).
2. **CasaZen** crea l'organizzazione e ti porta in Affitti brevi.
3. **Tu** apri **Amministrazione › Persone › Invita**, scegli ruolo, aree e immobili e invii.
4. **CasaZen** manda l'email; dopo 3 giorni un promemoria.
5. **La persona** accetta (vedi [[per-iniziare#entrare-in-un-team-con-un-invito]]).
6. **Tu** controlli «Cosa vede» e, se serve, correggi aree e immobili.

### Flusso: quando finiscono i posti
1. **CasaZen** ti avvisa in «Invita» con «Hai usato tutti i posti del piano».
2. **Tu** disattivi chi non lavora più con te (libera un posto) oppure passi a un piano con più posti.
3. **Tu** invii di nuovo l'invito.

### Flusso: pagamento in ritardo
1. **Stripe** non riesce a incassare: lo stato diventa «Pagamento in ritardo».
2. **CasaZen** mostra il problema nella Home dell'account e in Fatturazione.
3. **Tu** premi «Aggiorna il pagamento» e sistemi la carta sul portale.
4. Se il pagamento non rientra, l'abbonamento diventa «Non pagato» (sospeso) e poi «Scaduto».

## Regole e limiti
- Piano e fatturazione sono dell'**amministratore dell'organizzazione**. Organizzazione e persone dipendono dal permesso di gestire persone/impostazioni.
- **Inviti**: validità 7 giorni, promemoria dopo 3 giorni; occupano un posto fino all'accettazione o alla scadenza. Solo il titolare nomina un amministratore.
- **Posti**. Quando apri «Invita» vedi quanti posti restano nel tuo piano. Contano il titolare, gli altri membri attivi (anche il Contabile) e gli inviti in attesa ancora validi. I membri disattivati non occupano posti. Per i vecchi contratti i limiti standard sono 2 posti con Starter, 10 con Pro e posti illimitati con Scale e Agency.
- **Immobili inclusi nei vecchi contratti**: Pro fino a 50, Scale illimitati. Host Base e Agency Base si pagano per immobile: in «Abbonamento CasaZen» vedi quanti immobili conta il tuo piano.
- **Il titolare** non si cambia né si disattiva; nessuno cambia il proprio ruolo da Persone.
- **Cambio di ruolo**: vale entro un minuto. **Disattivazione**: vale dalla richiesta successiva.
- **Consiglia CasaZen**: numero massimo di inviti al giorno (lo vedi nella pagina).
- **Eliminazione di un immobile**: non si può con prenotazioni in corso o future o con un contratto attivo; non si ripristina; documenti e dati fiscali restano archiviati.
- **Scadenze di legge** nelle notifiche: non si possono spegnere del tutto e passano anche nelle ore di silenzio.
- La carta di credito è gestita solo da Stripe.
- La lingua dell'interfaccia è Italiano o English.

## Domande frequenti

### Perché non vedo «Persone» o «Fatturazione»?
Perché il tuo ruolo non le include. Solo titolare e amministratori gestiscono persone, piano e fatture. Chiedi a chi amministra l'account.

### Ho disattivato una persona: perde i suoi dati?
No. Quello che ha creato (prenotazioni, messaggi, interventi) resta. Puoi riattivarla con gli stessi permessi, se c'è un posto libero.

### Posso dare a una persona solo alcuni immobili?
Sì, ma solo se ha il ruolo Collaboratore. Gli altri ruoli vedono tutti gli immobili delle aree scelte.

### Come cambio il titolare dell'account?
Non è previsto: il passaggio della titolarità non fa ancora parte di CasaZen.

### Dove scarico le fatture dell'abbonamento?
In **Account › Abbonamento CasaZen**, i titolari e gli amministratori trovano le fatture di abbonamento emesse da CasaZen per la propria organizzazione. Le fatture delle commissioni si trovano in **Fornitore › Impostazioni › Incassi**. Quando la fatturazione elettronica CasaZen è attiva, puoi scaricare l’XML dopo la conferma di emissione dello SDI. Per i documenti di pagamento Stripe, seleziona **Apri il portale di pagamento sicuro**.

L’abbonamento entra nel registro quando Stripe conferma il pagamento. Per le commissioni, CasaZen raggruppa i movimenti del mese chiuso per fornitore e valuta, tenendo conto dei rimborsi. Le fatture del tuo gestionale per ospiti e proprietari restano nell’area documenti fiscali e nella chiusura proprietari.

### Come emette una fattura il super admin CasaZen?
1. In **Console staff › Impostazioni › Fatturazione CasaZen** verifica l’emittente, la serie e il canale Openapi. Controlla se stai operando in ambiente di prova o in produzione.
2. In **Fatturazione e SDI** apri un incasso o scegli **Nuova fattura**. La colonna e il filtro **Origine fattura** distinguono abbonamenti, ricariche AI e SDI, modulo SDI, contratti a canone concordato, registrazioni dei contratti, commissioni e prestazioni. Se una fattura è già stata emessa con un altro gestionale, apri la pratica e scegli **Registra emissione manuale** prima di creare la bozza.
3. Completa i dati del cliente, compreso il suo codice destinatario o la PEC quando necessario. Il codice di ricezione delle fatture di CasaZen non serve per emettere la fattura. Verifica righe e IVA e controlla l’anteprima. Puoi salvare la bozza anche con gli invii sospesi. Il riferimento Stripe è separato dal numero fiscale.
4. Conferma la singola versione. In ambiente di prova la simulazione non ha valore fiscale. In produzione, prima di riprovare un invio con esito incerto, cerca il documento su Openapi.
5. In **Registro e chiusure** consulta le versioni XML e gli esiti, oppure elabora un mese di commissioni. Per uno scarto correggi il documento prima di approvarlo di nuovo. In caso di mancata consegna avvisa il cliente ed evita un secondo invio. Per un documento già emesso, quando necessario, crea una nota di credito collegata.
6. **Scarica esito** salva il resoconto di Openapi.

### Come conservo una fattura emessa da CasaZen?
In **Impostazioni › Fatturazione CasaZen** scegli Openapi per la conservazione, salva e verifica il servizio. Il token di CasaZen deve avere anche i permessi per la conservazione dell’API SDI. Se il servizio non è ancora attivo per la partita IVA, controlla il canone, il rinnovo e il costo delle operazioni prima di confermare l’attivazione. Cambiare l’opzione in CasaZen non disdice il servizio presso Openapi.

Dal dettaglio di una fattura emessa conferma il deposito dell’XML originale. Questa operazione non invia nuovamente la fattura allo SDI. Aggiorna lo stato fino alla conferma della conservazione e verifica il riferimento e la data della ricevuta. Se l’esito è incerto, verifica il deposito esistente su Openapi prima di procedere. Le simulazioni in sandbox non hanno valore fiscale.

Puoi anche continuare a usare un altro conservatore. Per documentare una conservazione esterna già eseguita, verifica la ricevuta del conservatore e registrane il riferimento.

### Ho più immobili di quelli del piano. Cosa succede?
Restano tutti, ma non puoi aggiungerne altri finché non rientri nel limite o cambi piano.

### Come chiudo l'account?
Scrivi all'assistenza dalla pagina Privacy e dati.

### Come ricevo un'e-mail quando arriva una prenotazione?
Non devi accendere niente: quando un ospite prenota dal tuo sito e paga online («Paga ora» o l'acconto) oppure sceglie «Paga alla scadenza», CasaZen ti manda subito un'e-mail di avviso. Va all'«Email di contatto» dell'organizzazione e, se sono persone diverse, anche al responsabile dell'immobile e agli amministratori. Per cambiare l'indirizzo cambia l'«Email di contatto» ([[account-team-piano#modificare-i-dati-dell-organizzazione]]). L'avviso non dipende dall'interruttore «Email» della riga «Nuova prenotazione» in **Profilo › Notifiche** e non aspetta le ore di silenzio. Con «Paga in struttura» non parte alla conferma, perché la richiesta l'hai accettata tu. Se la prenotazione arriva da Airbnb o Booking.com tramite il tuo channel manager, CasaZen non manda nessuna e-mail: la trovi in **Prenotazioni**.

## Glossario
- **Titolare**: chi ha creato l'organizzazione.
- **Posto**: un posto del piano per una persona (attiva o invitata).
- Un **modulo facoltativo** aggiunge al piano l’AI operativa o il servizio SDI con conservazione.
- **Responsabile**: la persona avvisata, con gli amministratori, per un immobile.
- **Portale di fatturazione**: pagina sicura di Stripe dove gestisci carta e fatture.
- **Ore di silenzio**: fascia oraria in cui telefono ed email aspettano.

## Vedi anche
- [[per-iniziare]]: registrazione, aree e menu.
- [[cruscotto-notifiche-assistente]]: campanella, Da fare e assistente.
- [[immobili]]: aggiungere e attivare gli immobili.
- [[agenzie-proprietari]]: proprietari, rendiconti e chiusura mensile.


### Come configura il servizio il super admin

In **Impostazioni › Fatturazione CasaZen** si configura l’identità fiscale della piattaforma. In **Impostazioni › Servizio fatturazione elettronica** si gestiscono il token dedicato ai workspace, la verifica di Openapi, gli importi, i prezzi Stripe mensili per Host e gestori, Business e Pro fornitori, il prezzo della ricarica, le quote e i costi stimati. Il token resta sul server. L’attivazione del servizio richiede una verifica riuscita. In dev si usano solo la sandbox e dati di prova. Per gli invii reali occorre verificare il contratto di intermediazione e attivare un servizio esterno di conservazione.
