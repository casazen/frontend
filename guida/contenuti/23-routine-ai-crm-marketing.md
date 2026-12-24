---
id: routine-ai-crm
titolo: Routine AI, ospiti e marketing
sezione: Affitti brevi
ordine: 23
riassunto: Le routine fanno da sole cose ripetitive (messaggi, pulizie, promemoria, richieste di recensione) e le puoi provare in simulazione prima di attivarle. «Ospiti e marketing» raccoglie le schede degli ospiti, i gruppi di ospiti e le campagne e-mail, con procedure guidate e l'aiuto dell'AI; su attivazione, lo studio dei contenuti mostra e-mail e post social come li vedrà l'ospite e li fa correggere a mano o con l'AI, e i post si possono pubblicare o programmare su Instagram, Facebook e LinkedIn. I moduli sono spenti di partenza e si attivano su richiesta.
chi: [gestore, amministratore]
dove: Affitti brevi › Impostazioni › Routine AI · Affitti brevi › Ospiti e marketing (con la nuova navigazione: Servizi › CRM, tab Ospiti, Contatti, Gruppi, e Servizi › Marketing, tab Campagne, Modelli e Social) · Affitti brevi › Impostazioni › Marketing
parole_chiave: [routine, automazioni, AI Agents, simulazione, modalità test, registro, CRM, ospiti e marketing, schede ospiti, profili ospiti, tag, schede doppie, duplicati, gruppi di ospiti, gruppo, pubblici, segmento, campagne, campagna e-mail, procedura guidata, idee dell'AI, anteprima, studio dei contenuti, anteprima e-mail, editor visivo, riscrivere con l'AI, versioni, ripristinare una versione, post social, Instagram, Facebook, LinkedIn, hashtag, pubblicare sui social, programmare un post, collegare gli account social, newsletter, marketing, impostazioni marketing, stile dei testi, voce, importare ospiti, file CSV, file Excel, consenso marketing, disiscrizione, e-mail non consegnate, segnalazione spam, risultati della campagna, modelli di e-mail, modelli, visite dal link, codice di accesso, pulizia al check-out, promemoria documenti]
copre: [/app/short-rent/automations, /app/short-rent/settings/marketing, /app/short-rent/crm/guests, /app/short-rent/crm/guests/:id, /app/short-rent/crm/segments, /app/short-rent/crm/campaigns, /app/short-rent/crm/merge, /app/short-rent/crm/segments/:segmentId, /app/short-rent/crm/campaigns/:campaignId, /app/short-rent/crm/social, /app/short-rent/crm/social/meta-callback, /app/short-rent/crm/templates]
stato: su-attivazione
fonte_codice: [frontend/src/pages/RoutinesPage.tsx, frontend/src/components/routines/RoutineEditor.tsx, frontend/src/components/routines/RoutineLibrary.tsx, frontend/src/components/routines/RoutineSimulation.tsx, frontend/src/pages/crm/GuestList.tsx, frontend/src/pages/crm/GuestDetail.tsx, frontend/src/pages/SegmentsPage.tsx, frontend/src/pages/CampaignsPage.tsx, frontend/src/features/marketing/segment-wizard.tsx, frontend/src/features/marketing/campaign-wizard.tsx, frontend/src/features/marketing/import-wizard.tsx, frontend/src/features/marketing/settings-wizard.tsx, frontend/src/features/marketing/campaign-card.tsx, frontend/src/features/marketing/ideas-strip.tsx, frontend/src/features/marketing/studio/content-studio.tsx, frontend/src/features/marketing/studio/social-publish-panel.tsx, frontend/src/components/campaigns/CampaignAssets.tsx, frontend/src/features/crm/merge/merge-page.tsx, frontend/src/features/crm/profiles/profile-contacts.tsx, backend/Casazen.Web/Controllers/RoutinesController.cs, backend/Casazen.Web/Controllers/CrmController.cs, backend/Casazen.Web/Controllers/CampaignsController.cs, backend/Casazen.Infrastructure/Services/CampaignService.cs, backend/Casazen.Web/BackgroundJobs/MarketingDeliveryEventJob.cs, backend/Casazen.Web/Controllers/MarketingStudioController.cs, backend/Casazen.Infrastructure/Services/MarketingGuestImport.cs, backend/Casazen.Infrastructure/Services/MarketingStudio.cs, backend/Casazen.Infrastructure/Services/MarketingStudio.Content.cs, backend/Casazen.Infrastructure/Services/MarketingSocialService.cs, backend/Casazen.Infrastructure/Services/RoutineBookingActions.cs, backend/Casazen.Infrastructure/Services/RoutineService.cs, backend/Casazen.Infrastructure/Services/CleaningAutomationService.cs, backend/Casazen.Infrastructure/Services/AccessCodeService.cs, backend/Casazen.Core/Services/RoutineActionCatalog.cs, backend/Casazen.Core/Services/CommercialSignup.cs, frontend/src/features/marketing/groups/group-detail-page.tsx, frontend/src/features/marketing/viewer/campaign-viewer-page.tsx, frontend/src/features/marketing/social/social-page.tsx, frontend/src/features/marketing/meta/meta-callback-page.tsx, frontend/src/features/marketing/templates/templates-page.tsx, frontend/src/features/marketing/templates/template-gallery.tsx]
---

## In breve

Dalla riga di ogni routine puoi aprire **Prova su una prenotazione** oppure **Registro**. Nel registro verifica l’esito prima di richiedere tu la pulizia o di scrivere all’ospite. Lo stato attivo, da solo, non conferma che l’azione sia stata eseguita.

In **Ospiti** seleziona un conteggio per vedere tutto il gruppo corrispondente. I filtri precedenti vengono sostituiti. In **Gruppi di ospiti** controlla quante persone sono raggiungibili e il motivo delle esclusioni, se disponibile. In **Campagne e post** trovi prima il lavoro già avviato. Quando è attiva la vista per mese, errori e richieste di approvazione precedono le bozze dello stesso mese. Aprire una campagna non la invia.
**Routine AI** ti permette di dire a CasaZen «quando succede questo, fai quest'altro»: per esempio mandare le istruzioni d'arrivo due giorni prima, richiedere al check-in le pulizie per la partenza o chiedere la recensione. Ogni routine si prova prima su una prenotazione vera, in simulazione. **Ospiti e marketing** mostra le schede degli ospiti con soggiorni, spesa e possibilità di scrivergli, ti aiuta a unire le schede doppie e, con procedure guidate e l'aiuto dell'AI, prepara i gruppi di ospiti e le campagne e-mail.

**Entrambi sono su attivazione** ([[per-iniziare#cosa-significa-su-attivazione]]): di partenza sono spenti e, se non sono attivi per la tua organizzazione, le voci di menu non compaiono. «Ospiti e marketing» è in fase di rifinitura: quello che trovi funziona, ma l'invio c'è solo per email (non per WhatsApp né per telefono). Se ti servono, scrivi all'assistenza di CasaZen: in alto premi **Guida** e scegli «Scrivi all'assistenza».

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Libreria di modelli | Quattro routine pronte: pulizia al check-out, promemoria documenti, istruzioni prima dell'arrivo, richiesta di recensione | Routine AI › «Apri la libreria» | gestore, amministratore | Su attivazione | Creare una routine da un modello |
| Nuova routine | Scegli evento, momento, condizioni e azioni | Routine AI › «Nuova routine» | gestore, amministratore | Su attivazione | Creare una routine su misura |
| Prova su una prenotazione | Simula la routine su un soggiorno reale senza fare nulla | Routine › «Prova su una prenotazione» | gestore, amministratore | Su attivazione | Provare una routine prima di attivarla |
| Attiva, pausa, modalità test | Decidi se la routine esegue azioni reali, simulate o nessuna | Scheda della routine | gestore, amministratore | Su attivazione | Attivare o mettere in pausa una routine |
| Registro delle esecuzioni | Cosa ha fatto la routine, soggiorno per soggiorno | Routine › «Registro» | gestore, amministratore | Su attivazione | Leggere il registro delle esecuzioni |
| Elenco ospiti | Ospiti con soggiorni, spesa, canali e raggiungibilità, con un riepilogo in alto | Ospiti e marketing › «Ospiti» | gestore, amministratore | Su attivazione | Trovare un ospite |
| Scheda ospite | Totali, come viaggia, storico, tag e contatti | Ospiti e marketing › nome | gestore, amministratore | Su attivazione | Trovare un ospite |
| Tag | Parole tue per ritrovare gli ospiti | Scheda ospite | gestore, amministratore | Su attivazione | Aggiungere tag a un ospite |
| Schede doppie | Propone di unire le schede della stessa persona | Ospiti e marketing › «Schede doppie» | gestore, amministratore | Su attivazione | Unire due schede doppie |
| Gruppi di ospiti | Elenchi di ospiti con qualcosa in comune, con le regole in parole semplici e il numero di ospiti, da scegliere o da descrivere all'AI | Ospiti e marketing › «Gruppi» | gestore, amministratore | Su attivazione | Creare un gruppo di ospiti |
| Importazione di ospiti | Porta nella tua lista gli ospiti di un file Excel o CSV, in quattro passi, riconoscendo da sola le colonne | Ospiti e marketing › «Gruppi» › «Importa ospiti da un file» | gestore, amministratore | Su attivazione | Importare ospiti da un file |
| Campagne e-mail | Procedura guidata per scrivere ai tuoi ospiti, con idee dell'AI, approvazione, programmazione e risultati | Ospiti e marketing › «Campagne» | gestore, amministratore | Su attivazione | Scrivere e mandare una campagna |
| Studio dei contenuti | Mostra l'e-mail o il post come lo vedrà l'ospite (e-mail su computer e telefono, post su Instagram, Facebook e LinkedIn), lo fa correggere a mano, anche con l'editor visivo, o con l'AI, e tiene tutte le versioni | Ospiti e marketing › «Campagne» › procedura guidata, passo «Messaggio» · «I tuoi contenuti» › «Apri nello studio» | gestore, amministratore | Su attivazione | Correggere un contenuto nello studio |
| Pubblicazione sui social | Pubblica subito o programma un post su Instagram, Facebook e LinkedIn dagli account collegati, con lo stato di ogni pubblicazione | Studio dei contenuti › «Pubblica» | gestore, amministratore (collega gli account chi gestisce tutta l'organizzazione) | Su attivazione | Pubblicare o programmare un post sui social |
| Impostazioni del marketing | Stile dei testi (anche proposto dall'AI), dettagli delle case, quante e-mail al mese, chi è fedele, newsletter periodica | Ospiti e marketing › «Campagne» › «Impostazioni marketing» | gestore, amministratore | Su attivazione | Impostare lo stile e le regole del marketing |

## Come funziona

### Cosa è attivo e cosa no
- **Routine AI.** Di partenza è spenta. Per usarla servono due cose: che CasaZen la abiliti e che il modulo «AI: agenti e assistente messaggi» sia nella tua offerta (chi ha acquistato prima lo ha come «AI Agents»). Se non vedi «Routine AI» in Impostazioni, o la pagina dice «Le automazioni non sono disponibili in questo momento», non è attiva: chiedine l'attivazione all'assistenza di CasaZen (in alto premi **Guida** e scegli «Scrivi all'assistenza»). Il modulo si aggiunge da Amministrazione con «Gestisci piano e moduli» ([[account-team-piano]]).
- **Ospiti e marketing.** Di partenza è spento. È in fase di rifinitura: quello che trovi funziona (elenco e schede degli ospiti, tag, unione delle schede doppie, gruppi di ospiti, campagne e-mail con approvazione, programmazione e risultati). Per mandare una campagna serve anche il modulo «CRM e Marketing» nella tua offerta.
- **Studio dei contenuti.** È un'aggiunta di «Ospiti e marketing», spenta di partenza: quando è attiva, i testi dell'AI si aprono nello studio invece che nei semplici campi di testo.
- **Pubblicazione sui social.** Anch'essa spenta di partenza e separata dallo studio. Senza di essa i post restano testi da copiare e pubblicare tu.
- **Cosa non c'è.** Non c'è l'invio su WhatsApp né per telefono o SMS: l'ospite può dare il consenso a questi canali, ma CasaZen per ora scrive solo per email. Sui social CasaZen pubblica i post, ma non risponde ai commenti e non mostra le statistiche dei post. Non c'è la misura di chi apre le e-mail: CasaZen non mette pixel di tracciamento e conta solo, in totale, le visite arrivate dal link alla struttura e le prenotazioni fatte da quel link; una prenotazione fatta dal link resta collegata alla campagna o al contenuto.

### Le routine
Una routine è fatta da: un **evento** (quando parte), un eventuale **momento** (per esempio «2 giorni prima del check-in»), delle **condizioni** (a quali prenotazioni si applica) e delle **azioni** (cosa fa). Ci sono eventi come «Prima del check-in», «Dopo il check-out», «Nuova prenotazione», «Prenotazione confermata», «Prenotazione annullata», «Check-in online completato», «Pagamento riuscito», «Messaggio ospite ricevuto», «Recensione ricevuta» e «Ricorrenza settimanale».

**Cosa possono fare.** Le azioni sono: «Invia messaggio all'ospite», «Invia codice di accesso», «Richiedi recensione», «Crea la pulizia», «Crea un promemoria manuale», «Notifica proprietario», «Notifica staff», «Notifica team», «Attendi» (ore o giorni, poi le azioni dopo continuano) e «Aggiungi tag» (solo se è attivo il CRM). Se descrivi a parole una singola operazione («Organizza la pulizia con chi pulisce già la casa»), «Trova operazione» ti propone l'azione giusta.

**«Invia messaggio all'ospite» vuole un modello.** L'azione manda un testo scelto tra i «Modello messaggio» presenti nella tua organizzazione. Se la lista è vuota puoi scrivere il messaggio mentre crei la routine dal Cruscotto ([[cruscotto-notifiche-assistente#chiedere-una-routine-con-parole-tue]]). In questa pagina, senza un modello, la routine con un messaggio resta in prova (modalità test) e non puoi attivare l'invio vero («Scegli un modello nella routine prima di attivare l'invio»). Vedi [[messaggi-recensioni#i-modelli-di-messaggio]].

**«Invia codice di accesso» non apre serrature.** CasaZen non crea né revoca codici: manda per e-mail all'ospite il codice che hai scritto tu nell'immobile, e solo se la verifica dell'identità dell'ospite è riuscita (su attivazione: [[ospiti-checkin#il-codice-della-serratura-cosa-manda-casazen-e-cosa-no]]), il soggiorno è in arrivo o in corso e l'ospite ha un'e-mail. Se non lo è, l'azione risulta «Bloccata» nel registro («Il codice di accesso parte solo dopo la verifica dell'identità dell'ospite»). Senza verifica dell'identità non parte nessun codice: dai tu l'accesso all'ospite.

**Condizioni.** Puoi limitare la routine per «Immobile», «Canale della prenotazione», «Numero di ospiti», «Notti del soggiorno» e «Giorni tra la prenotazione e l'arrivo» (non vale per i portali: per loro il dato non è noto e la regola non scatta mai). Le condizioni possono essere «tutte vere» oppure «almeno una vera». Senza condizioni la routine parte per ogni prenotazione. In più c'è una **condizione AI** facoltativa, scritta a parole (per esempio «Solo per soggiorni di almeno tre notti»): l'AI guarda canale, stato, numero di ospiti e notti. Se i dati non bastano per decidere o il servizio AI non risponde, CasaZen riprova una volta. Se l'AI non decide ancora, la **richiesta di pulizia parte lo stesso**, per non lasciare la casa scoperta, e lo storico lo segnala. Se l'orario della pulizia è già passato, CasaZen usa il primo orario utile della giornata; se non c'è più tempo, la trovi nel Cruscotto; le altre azioni (messaggi, codici di accesso) non partono. Se invece la prenotazione non rispetta la condizione che hai scritto, l'azione viene saltata, anche per la pulizia.

**Tre stati.**
- **In pausa**: non fa nulla. Ogni routine nuova nasce in pausa.
- **Attiva in simulazione** (scheda «Test»): fa finta. Scrive nel registro cosa farebbe, ma non manda messaggi, non crea pulizie, non cambia nulla.
- **Attiva · azioni reali**: fa davvero le azioni. Per passare ad azioni reali CasaZen chiede conferma («Attivare le azioni reali?»).

**Cosa succede dopo, e si può annullare?** Un messaggio mandato, una pulizia creata o una richiesta di recensione partita **non si ritirano**. Per questo conviene provare prima in simulazione. Spegnere una routine ferma solo le esecuzioni future; se una routine è in attesa e la spegni, non va avanti.

**Dove agiscono.** Le routine valgono per tutta l'organizzazione. Per salvarle e provarle serve poter modificare gli immobili e avere accesso a tutti: chi vede solo alcuni immobili non le vede.

**Modulo aggiuntivo.** «AI: agenti e assistente messaggi» (prima «AI Agents») è un componente della tua offerta («Agenti preimpostati e personalizzati per gestire soggiorni, organizzare pulizie e comunicare con gli ospiti in autonomia»). Se non è attivo, la pagina dice «Le automazioni non sono disponibili in questo momento».

**Messaggi programmati.** I messaggi che una routine manderà a un soggiorno compaiono, con orario e stato, nella scheda «Soggiorno» della prenotazione ([[messaggi-recensioni#i-messaggi-programmati]]).

### Ospiti e marketing
**Con la nuova navigazione** la sezione diventa due voci del gruppo «Servizi»: **CRM** raccoglie a chi scrivere, con i tab «Ospiti» (l'elenco, la scheda dell'ospite, i dati e la privacy, «Schede doppie» e «Consensi»), «Contatti» e «Gruppi»; **Marketing** raccoglie cosa scrivere, con i tab «Campagne» (e-mail e WhatsApp), «Modelli» (i modelli di e-mail, quando disponibili) e «Social». La configurazione di WhatsApp resta in Impostazioni. Ogni voce compare se puoi aprire almeno uno dei suoi tab e apre il primo: se il tuo piano comprende solo i social, «Marketing» apre direttamente «Social». In Ospiti il collegamento «Gruppi in CRM» porta ai gruppi; nei contatti di CRM «Apri in Ospiti» riporta all'elenco degli ospiti. I percorsi qui sotto restano validi: «Ospiti e marketing › Schede doppie» diventa «CRM › Ospiti › Schede doppie», «Gruppi» è in «CRM», «Campagne» in «Marketing». Nei contatti di CRM la scheda di un ospite si apre in un pannello sopra l'elenco, con la posizione e le frecce per l'ospite precedente e successivo e un indice delle sezioni («In breve», «Contatti e tag», «Come prenota», «Storico dei soggiorni»); i vecchi indirizzi della scheda aprono lo stesso pannello e «Apri la scheda completa» apre la pagina.

La sezione costruisce una **scheda** per ogni ospite che ha soggiornato nei tuoi immobili: soggiorni, spesa, canali di prenotazione, recensioni, come viaggia (da solo, in coppia, in famiglia, in gruppo), tag e contatti. Vedi solo gli ospiti dei soggiorni negli immobili a cui hai accesso, gli ospiti importati per quegli immobili e chi ha lasciato l'indirizzo nella loro pagina di benvenuto; di ognuno vedi solo i contatti lasciati in quegli immobili: in un soggiorno, nella pagina di benvenuto della casa o in un elenco importato per quella casa. I contatti lasciati in case che non gestisci restano nascosti. Ha quattro schede in alto: **Ospiti** (l'elenco), **Gruppi** (a chi scrivere), **Campagne** (cosa scrivere) e **Schede doppie** (le persone comparse due volte). In cima all'elenco trovi un riepilogo (quanti ospiti, quanti raggiungibili via e-mail, quanti sono tornati e quanti sono fedeli) e, se serve, un solo consiglio sul prossimo passo. Nell'elenco e nella scheda di ogni ospite i portali compaiono con il loro logo (Airbnb, Booking.com e gli altri) e le case con la loro foto; la scheda mostra in alto il paese e la lingua dell'ospite.

**Raggiungibilità: cosa puoi scrivere a chi.** Ogni scheda ha uno stato che dice se puoi scrivergli per novità e offerte:
- **Raggiungibile, con consenso**: l'ospite ha dato il consenso e ha confermato l'email.
- **Raggiungibile, cliente diretto**: ha prenotato direttamente da te e ha confermato l'indirizzo; puoi proporgli servizi simili a quelli già acquistati, e ogni messaggio ha il link per annullare l'iscrizione.
- **Da confermare**: ha dato il consenso, ha prenotato direttamente da te o arriva da un elenco importato, ma non ha ancora confermato l'indirizzo dall'e-mail di conferma: per ora non puoi scrivergli. Nella sua scheda, in «Contatti», premi «Invia la richiesta di conferma»: l'ospite riceve un'e-mail e, se conferma, diventa raggiungibile.
- **Solo servizio**: puoi scrivergli solo per il soggiorno (conferme, istruzioni di arrivo, fattura). È il caso degli indirizzi dei portali.
- **Iscrizione annullata**: ha chiesto di non ricevere più email promozionali.
- **E-mail non consegnate**: le e-mail a quell'indirizzo sono tornate indietro (l'indirizzo non esiste o non accetta posta), sono state segnalate come spam oppure il servizio di invio blocca l'indirizzo. L'ospite non ha annullato l'iscrizione, ma CasaZen non gli manda più campagne; per i messaggi sul soggiorno verifica l'indirizzo con l'ospite.
- **Nessun contatto**: non c'è un indirizzo utilizzabile.

**Il consenso al marketing.** Lo dà l'ospite nel check-in online ([[ospiti-checkin]]): è facoltativo e non blocca il check-in. Tu non lo puoi dare al suo posto: puoi solo registrarne la revoca su sua richiesta, dalla sua scheda «Privacy». Una campagna parte solo per chi ha il consenso o è «cliente diretto», ha confermato l'indirizzo e non ha chiesto di non ricevere più e-mail. Se qualcuno scrive nella pagina di benvenuto della casa un indirizzo che hai già, un consenso o un permesso di cliente diretto già registrato non cambia, e nemmeno un indirizzo già confermato; un indirizzo che avevi solo per i messaggi sul soggiorno diventa invece «Da confermare» e riceve l'e-mail di conferma.

**Cosa è disponibile e cosa no.** Elenco e schede, tag, unione delle schede doppie, gruppi di ospiti, campagne e-mail con approvazione, programmazione e risultati funzionano. **Non c'è** l'invio su altri canali (WhatsApp, telefono): CasaZen per ora scrive solo per email. L'invio di una campagna richiede anche che il modulo sia compreso nella tua offerta («CRM e Marketing»).

### Le schede doppie
CasaZen accosta due schede che potrebbero essere la stessa persona (stessa email, stesso telefono, stesso nome con la stessa data di nascita, stesso nome nello stesso immobile): per esempio chi ha prenotato prima su un portale e poi sul tuo sito. **Non unisce mai nulla da solo**: decidi tu.

### I gruppi e le campagne
Con il permesso per il marketing e i dettagli abilitati, apri un gruppo in **Gruppi** per leggere «Chi entra nel gruppo» e «Chi riceve le e-mail». Da lì puoi scegliere «Scrivi una campagna». In **Campagne** apri una campagna per controllare l’anteprima, i destinatari e lo stato. Le azioni disponibili dipendono dallo stato della campagna.

Un **gruppo** è un elenco di ospiti con qualcosa in comune (per esempio «ha soggiornato almeno 2 volte»), scelto con regole che la schermata scrive in parole semplici, con il numero di ospiti che raggiunge. Lo puoi scegliere tra i **gruppi già pronti** (ospiti recenti, alla prima visita, di ritorno, fedeli, da riconquistare, con un soggiorno in arrivo, tutti gli ospiti e, se hai più case, chi è stato in ognuna), descriverlo all'AI con parole tue o costruirlo da zero. Nella procedura guidata il numero si aggiorna mentre aggiungi o togli regole, e conta solo gli ospiti che possono ricevere e-mail adesso. Se le regole scelgono anche ospiti che non possono riceverle (senza consenso, senza un indirizzo confermato o con le e-mail del mese già ricevute), lo vedi scritto: sulla scheda del gruppo, per esempio, «0 ospiti raggiungibili su 12». Un gruppo si può **modificare** (a mano o chiedendo all'AI cosa cambiare) e **eliminare** finché nessuna campagna, nessun contenuto dell'AI e nessuna newsletter lo usa: sulla scheda del gruppo vedi dove è usato. Le campagne non ancora inviate usano subito le nuove regole; quelle già inviate non cambiano. Nei vecchi testi e nei messaggi di errore lo stesso gruppo si chiama anche «segmento» o «pubblico».

Una **campagna** è un'e-mail a un gruppo. La procedura guidata «Nuova campagna» ti chiede, un passo alla volta: l'**obiettivo** (ringraziare chi è stato da te, far tornare chi manca da tempo, proporre un'offerta o un periodo libero, raccontare un evento nella tua zona, premiare gli ospiti fedeli, oppure scegliere tu di cosa parlare), la **casa e il gruppo** (ti consiglia il gruppo adatto all'obiettivo e, se non esiste ancora, lo crea per te), l'eventuale **evento** (l'AI lo cerca vicino alla casa nel periodo che scegli) e il **messaggio** (l'AI scrive oggetto e testo, tu li correggi e vedi l'anteprima dell'e-mail). Alla fine controlli il riepilogo e la mandi per l'approvazione. Se chiudi la finestra a metà, alla prossima apertura puoi riprendere da dove eri.

La scheda «Campagne» (pagina «Campagne e post») si apre con **«Cosa vuoi creare?»**: «Un'e-mail ai tuoi ospiti» apre la procedura guidata, «Un post per i social o un annuncio» apre il modulo dei contenuti per Instagram, Facebook, LinkedIn e annunci. Sotto compaiono le **idee dell'AI** (per esempio un evento in zona), ognuna con la foto della casa: con «Rivedi e invia» la apri nella procedura guidata, la rivedi e la mandi per l'approvazione. In «Le tue campagne» ogni campagna ha la miniatura dell'e-mail, un'etichetta colorata con lo stato e mostra a che punto è: Bozza → Approvazione → Approvata → Programmata → Inviata, con il prossimo passo e il pulsante giusto; per quelle inviate vedi quante e-mail sono partite, quante non sono state recapitate e quante disiscrizioni ci sono state; se non ne è partita nessuna, la scheda spiega perché (nessun ospite del gruppo aveva il consenso marketing e un indirizzo valido) e ti porta agli ospiti. In fondo, **«I tuoi contenuti»** raccoglie in una galleria le e-mail, i post e gli annunci preparati dall'AI, con la foto della casa, il canale e lo stato («Da rivedere», «Approvato», «In una campagna»); i filtri «Tutti», «E-mail», «Social» e «Annunci» mostrano solo un tipo. Con «Visualizza rapporto» vedi quante visite ha portato il link del contenuto («Clic») e le prenotazioni fatte da quel link. Le visite sono una stima: conta una visita per rete ogni 30 minuti; le anteprime dei link (per esempio su WhatsApp o sui social) e i controlli automatici della posta che CasaZen riconosce non contano, altri possono contare, e contano anche le tue prove. Una campagna passa da «Da approvare» (Cruscotto: [[cruscotto-notifiche-assistente]]) prima di partire.

Per un **post o un annuncio** scegli il canale tra i social (Instagram, Facebook, LinkedIn) e gli annunci, ognuno con il suo logo; l'e-mail non compare, perché ha la sua procedura. Il gruppo è **facoltativo**: il post è pubblico e il gruppo aiuta solo l'AI a scegliere il tono («Per tutti» se non ne scegli uno). Basta un'idea scritta da te oppure un evento.

**Gli eventi in zona.** «Cerca eventi» cerca sagre, concerti, fiere e feste vicino alla casa nel periodo che scegli (al massimo il numero di giorni indicato nella finestra). Ogni evento trovato ha la sua fonte e un'etichetta: «Data confermata», «Data da verificare» oppure «Evento ricorrente: verifica la data». Gli eventi ricorrenti arrivano dalla pagina Wikipedia del comune quando la ricerca sul web non è disponibile: la data è quella degli anni scorsi e va controllata prima di scriverla agli ospiti. Se l'evento che conosci non c'è, premi «Aggiungi un evento a mano» e scrivi nome, data e un'eventuale nota. Se la ricerca non è disponibile, CasaZen te lo dice e puoi aggiungere l'evento a mano.

**Gli interessi di un ospite.** Nella scheda dell'ospite, «Cosa sappiamo di questo ospite» riassume i soggiorni (che ospite è, stagione preferita, quanto spende, dove prenota). Tipo di viaggio e interessi li puoi correggere tu: aggiungi un interesse con un tocco o scrivendolo, toglilo con la X e premi «Salva le categorie». Se l'AI è attiva, legge recensioni, messaggi e richieste dell'ospite e propone degli interessi, che tu aggiungi o scarti; all'AI arrivano solo quante volte i testi parlano di certi argomenti, mai i testi. Se l'ospite non ha scritto niente, se i suoi testi non parlano di interessi riconoscibili o se gli interessi che emergono sono già tra i suoi o li hai scartati tu, CasaZen te lo dice invece di non mostrare nulla.

Quando una campagna parte:
- si rivalutano i destinatari al momento dell'invio;
- si saltano gli ospiti che hanno annullato l'iscrizione o non sono raggiungibili;
- se un'e-mail torna indietro perché l'indirizzo non esiste, o l'ospite la segnala come spam, quell'indirizzo non riceve più campagne (stato «E-mail non consegnate»); un rifiuto temporaneo, come una casella piena, conta solo tra le «Non recapitate» dei risultati;
- in fondo a ogni e-mail CasaZen aggiunge chi la manda (la ragione sociale, o il nome dell'organizzazione se manca, con la sede legale e la partita IVA se ci sono), i contatti che mostri agli ospiti e il link per annullare l'iscrizione; questo piè di pagina è nella lingua dell'ospite (se non la conosce, in quella dell'account) e il link c'è anche in inglese;
- le risposte degli ospiti arrivano all'«Email di contatto» dell'organizzazione, anche se non la mostri sul sito: chi riceve l'e-mail vede questo indirizzo;
- gli indirizzi di prova, che non ricevono posta (per esempio quelli che finiscono con example.com o .test), vengono saltati;
- c'è un limite mensile di email per ogni ospite (2 al mese, se non lo cambia l'organizzazione dalle «Impostazioni marketing»; con «Nessuna» non parte nulla): chi le ha già ricevute tutte nel mese dell'invio viene saltato;
- se il modulo viene spento prima dell'invio, la campagna programmata torna «Approvata» e non parte.

### Lo studio dei contenuti
Quando lo studio è attivo, ogni testo scritto dall'AI (l'e-mail di una campagna o un post) si apre in una finestra con due parti: a sinistra lo modifichi, a destra vedi **come lo vedrà l'ospite**.
- **L'e-mail** è mostrata così come parte, generata dallo stesso motore dell'invio: prima la riga della casella di posta (mittente, oggetto e testo di anteprima), poi il corpo con copertina, pulsante e piè di pagina con chi la manda, i contatti e il link per annullare l'iscrizione. Con «Computer» e «Telefono» cambi la larghezza. Il link per annullare l'iscrizione, in anteprima, non funziona. Sotto l'anteprima CasaZen ti dice a quale indirizzo arrivano le risposte e ti avvisa se mancano la ragione sociale, la sede legale o un contatto ([[account-team-piano#modificare-i-dati-dell-organizzazione]]).
- **Il post** è mostrato come appare nel feed di Instagram, di Facebook o di LinkedIn (scegli il social in alto): foto, testo tagliato con «altro» dove lo taglia il social, hashtag. È un'anteprima indicativa: ogni social può tagliare testo e foto in modo un po' diverso.

Nella scheda **«Modifica»** cambi a mano oggetto, testo di anteprima, titolo, testo, pulsante e foto (per l'e-mail una copertina, per i post fino a 10 foto, 9 su LinkedIn), e per i post gli hashtag. Per l'e-mail puoi passare da «Testo semplice» a «Editor visivo»: scrivi come in un programma di videoscrittura. Quando selezioni del testo compare una barra con il tipo di blocco (Testo, Titolo, Sottotitolo, Titoletto, Elenco puntato, Elenco numerato, Citazione), «Grassetto», «Corsivo», «Sottolineato», «Barrato», l'allineamento e «Aggiungi link»; digita / per inserire un blocco, anche un «Separatore». Un link deve iniziare con https:// oppure mailto:. Le sole immagini ammesse sono le foto della struttura: le altre vengono tolte. I contatori ti avvisano se superi i limiti di ogni social (per esempio 2.200 caratteri e 30 hashtag su Instagram, dove serve almeno una foto).

Nella scheda **«Chiedi all'AI»** scrivi cosa cambiare («rendila più breve e aggiungi che la colazione è inclusa») o premi una richiesta pronta («Più breve», «Più calorosa», «Più formale», «Più urgenza», «Aggiungi un'offerta», «In inglese», e «Oggetto più forte» per le e-mail o «Prima riga più forte», «Qualche emoji», «Hashtag migliori» per i post). L'AI parte da quello che vedi, anche dalle modifiche non ancora salvate, e cambia solo ciò che chiedi; non inventa prezzi, sconti o date.

Ogni salvataggio e ogni riscrittura dell'AI è una **versione**. Nella scheda **«Versioni»** vedi chi l'ha prodotta (l'AI, l'AI su tua richiesta, tu a mano) e la richiesta fatta all'AI; con «Ripristina» torni a una versione precedente, che diventa la più recente: non si perde niente. Se qualcun altro ha salvato nel frattempo, CasaZen non sovrascrive il suo lavoro: ti avvisa e ti propone «Ricarica l'ultima versione».

**La campagna di un'e-mail.** «Salva bozza» sulla scheda di un'e-mail in «I tuoi contenuti», o la fine della procedura guidata, prepara la campagna da quel contenuto; se la bozza c'è già, CasaZen la aggiorna invece di crearne un'altra. Ogni versione che salvi nello studio aggiorna anche la bozza. Quando la campagna è in **Da approvare** (Cruscotto), chi la decide la apre con «Modifica nello studio»: la versione salvata diventa quella da approvare, e nella coda resta visibile l'originale. Una campagna approvata, programmata o inviata non si modifica più.

### I post sui social
Se hai accesso a **Social**, scegli «Elenco» o «Calendario» per controllare i post per stato e canale. Per prepararne uno scegli «Nuovo post».

Se accedi tramite Facebook, al rientro in CasaZen potresti dover scegliere la Pagina della struttura. Controlla l’eventuale account Instagram associato e conferma con «Usa questa Pagina». Se hai avviato il collegamento durante la pubblicazione, verifica l’esito prima di riprovare per evitare un doppio invio. Se il collegamento è scaduto, scegli «Torna al contenuto» e riparti da «Pubblica».

Con la pubblicazione sui social attiva, nello studio di un post compare la scheda **«Pubblica»**. La prima volta chi gestisce tutta l'organizzazione preme «Collega gli account»: si apre una pagina sicura dove accede a Instagram, Facebook o LinkedIn (CasaZen non vede le password), poi torna nello studio e preme «Aggiorna». Per Instagram serve un account professionale collegato a una pagina Facebook.

Poi scegli su quali account pubblicare e quando: «Subito» o «Programma», con data e ora **in ora italiana**. Pubblicare vale come approvazione: esce esattamente la versione salvata che vedi nell'anteprima (se hai modifiche non salvate il pulsante resta spento). In «Pubblicazioni» vedi lo stato di ogni invio (Programmato, In pubblicazione, Pubblicato, Pubblicato in parte, Non pubblicato, Annullato), il link al post pubblicato e, se un social l'ha rifiutato, il motivo in parole semplici. Un post programmato si può annullare finché non è partito; uno pubblicato si toglie dal social stesso. Per uno stesso contenuto c'è al massimo una pubblicazione in attesa alla volta.

## Come fare

### Creare una routine da un modello
**Ti serve:** Routine AI attiva (modulo «AI: agenti e assistente messaggi»); il permesso di modificare gli immobili, con accesso a tutti; per le routine con un messaggio, almeno un modello di messaggio presente; per «Pulizia al check-out», su ogni immobile chi pulisce, il prezzo e l'ora.
1. Apri **Affitti brevi › Impostazioni › Routine AI** e premi «Apri la libreria» («Modelli di routine»).
2. Scegli un modello: «Pulizia al check-out», «Promemoria documenti prima dell'arrivo», «Istruzioni prima dell'arrivo» o «Richiesta di recensione».
3. Controlla l'evento e il momento, e personalizza le azioni. Dove serve scegli il modello del messaggio («Modello messaggio»); se non ce ne sono, vedi «Invia messaggio all'ospite vuole un modello».
4. Premi «Salva in pausa». Se il modello contiene azioni non ancora disponibili puoi solo «Crea in modalità test».
5. **Pulizia automatica (su attivazione).** Se non hai nessuna routine di pulizia, basta impostare chi pulisce sull'immobile: CasaZen invia la richiesta 7 giorni prima di ogni partenza. Se hai una routine, anche in pausa, decide la routine. Per «Pulizia al check-out» servono prima, su ogni immobile, chi pulisce, il prezzo e l'ora: premi «Imposta chi pulisce». Con la routine «Pulizia al check-out» attiva e il fornitore configurato, CasaZen invia la richiesta al check-in per il giorno della partenza. Nello storico del soggiorno trovi la richiesta, poi l’accettazione e il completamento quando vengono registrati. Gli immobili senza chi pulisce restano come prima.

La routine nasce **in pausa**: non fa nulla finché non la attivi.
> **Attenzione:** il promemoria documenti arriva a tutti gli ospiti, anche a chi li ha già mandati: le routine non controllano ancora se l'ospite ha già mandato i documenti.

### Creare una routine su misura
**Ti serve:** Routine AI attiva e il permesso di modificare gli immobili.
1. Premi «Nuova routine».
2. Scrivi il «Nome» (per esempio «Invia istruzioni 2 giorni prima») e scegli il «Tipo di evento».
3. In «Temporizzazione» scegli quando parte («2 giorni prima del check-in», «All'ora dell'evento»…).
4. In «Condizioni» aggiungi quelle che servono («Aggiungi una condizione»), oppure lasciale vuote.
5. In «Azioni» scegli «Aggiungi azione» e configurala. Puoi metterne più di una: vengono eseguite nell'ordine che scegli, e con «Attendi» puoi mettere una pausa tra l'una e l'altra.
6. Premi «Crea routine».

Puoi avere al massimo 50 routine. Se premi «Crea e attiva la routine» parte subito con azioni reali: di solito conviene prima provare.

### Provare una routine prima di attivarla
**Ti serve:** una routine già creata e almeno una prenotazione su cui provarla.
1. Sulla scheda della routine premi «Prova su una prenotazione».
2. Cerca per codice o ospite («Cerca per codice o ospite», «Cerca») e scegli una prenotazione.
3. Premi «Simula con questi dati».
4. Leggi il «Risultato della prova»: se la prenotazione soddisfa le condizioni, vedi per ogni azione se «Partirebbe» o è «Bloccata», e perché.

La prova fa gli stessi controlli di un evento reale: per «Crea la pulizia» controlla che sull'immobile sia impostato chi pulisce, che il fornitore sia attivo, lavori nel comune dell'immobile e nella stessa valuta dell'immobile (prezzi e pagamenti sono nella valuta dell'immobile e nulla viene convertito). Se la pulizia partirebbe, la prova dice chi la riceverebbe (un tuo fornitore di fiducia o un fornitore del marketplace CasaZen), quando, per quanto tempo e a che prezzo concordato. Un **fornitore** riceve una richiesta che **deve accettare**: finché non la accetta, la pulizia non è confermata. Fa eccezione un tuo **fornitore di fiducia** assegnato all'immobile che ha attivato l'accettazione automatica: se a quell'ora è libero nella sua agenda (dentro i suoi orari, senza ferie, giorni chiusi o altri lavori), la pulizia risulta **subito accettata**. Un fornitore del marketplace deve sempre rispondere. Se non si accetta da sola, la prova dice perché. Chi pulisce è sempre un fornitore: anche una persona del tuo staff va registrata come fornitore.

Se la routine è in modalità test o è spenta, la prova lo dice: in quel caso un evento reale non fa nulla davvero. La prova lascia invariati la prenotazione e lo stato della routine.

### Attivare o mettere in pausa una routine
1. Nell'elenco usa le schede «Attive», «Inattive» e «Test».
2. Per passare a azioni reali scegli «Passa alle azioni reali» e conferma «Conferma attivazione». **Da lì messaggi, pulizie e richieste di recensione partono davvero e non si ritirano.**
3. Per tornare a provare scegli «Passa alla simulazione».
4. Per fermarla usa l'interruttore «Attiva». Un messaggio di conferma dice «Routine disattivata».
5. Per cancellare una routine premi «Elimina» e conferma: si cancella anche il suo registro. Non si può annullare.

Una routine con azioni non ancora disponibili si può provare in simulazione ma non attivare.

### Leggere il registro delle esecuzioni
1. Sulla scheda della routine premi «Registro».
2. Per ogni esecuzione vedi l'esito: «Completata», «Simulata», «In attesa» (con «Riprende il …»), «Bloccata», «Non riuscita», «Nulla da fare» o «In corso».
3. Aprila per vedere le singole azioni («Eseguita», «Simulata: non è stato fatto nulla», «Saltata», «Bloccata», «Non riuscita») e il perché: per esempio «Il codice di accesso parte solo dopo la verifica dell'identità dell'ospite», «Questo immobile non ha chi pulisce» o «L'invito per questa prenotazione è già stato inviato».

Se il modulo AI non è attivo per la tua organizzazione, nessuna routine lavora: ogni evento che l'avrebbe fatta partire compare nel registro come «Non riuscita», con il motivo.

Il registro mostra le ultime esecuzioni.

### Trovare un ospite
**Ti serve:** «Ospiti e marketing» attivo e il permesso di leggere gli ospiti. Le schede arrivano dalle prenotazioni, dagli elenchi importati e dalla pagina di benvenuto delle case. Un soggiorno conta dal check-out o, se il check-out non è stato registrato, dal giorno dopo la partenza; un no-show non conta. Chi non ha ancora soggiornato (per esempio chi ha lasciato solo l'indirizzo nella pagina di benvenuto) in «Che ospite è» risulta «Non ha ancora soggiornato», oppure «In arrivo» se ha una prenotazione confermata non ancora finita.
1. Apri **Affitti brevi › Ospiti e marketing**: si apre la scheda «Ospiti».
2. Scrivi nel campo «Cerca un ospite» (parte del nome, oppure email o telefono interi).
3. Restringi con «Filtri»: «Prenotato su», «Lingua», «Paese» (codice a due lettere, per esempio IT), «Tag», «Raggiungibile via e-mail», «Soggiorni» (almeno N). Ordina per «Ultimo soggiorno», «Nome (A-Z)», «Spesa più alta» o «Più soggiorni».
4. Premi sul nome per aprire il profilo: «In breve» (soggiorni, spesa totale e media, anticipo medio), «Come viaggia», «Dove prenota», «Immobili», «Recensioni», «Storico dei soggiorni» e «Contatti».

### Aggiungere tag a un ospite
**Ti serve:** il permesso di modificare gli ospiti.
1. Apri il profilo dell'ospite.
2. Nel riquadro «Tag» scrivi il tag (per esempio «VIP») e premi «Aggiungi».
3. Per toglierlo premi sulla X del tag.

Fino a 50 tag per ospite, di massimo 40 caratteri. I tag sono tuoi: servono per ritrovare gli ospiti e prepararli per gli invii.

### Chiedere la conferma di un contatto
**Ti serve:** un ospite «Da confermare»: ha dato il consenso al marketing, ha prenotato direttamente da te o arriva da un elenco importato, e non ha ancora confermato l'indirizzo. Per potergli scrivere per novità e offerte:
1. Apri il profilo › «Contatti».
2. Sulla riga dell'email premi «Invia la richiesta di conferma».
3. L'ospite riceve un'email per confermare l'iscrizione.

Il pulsante non c'è, e la richiesta non parte, per chi ha chiesto di non ricevere più email e per un indirizzo in «E-mail non consegnate». Non puoi nemmeno rimandarla dopo pochi minuti, né oltre il numero massimo di richieste a quell'indirizzo.

In «Contatti», accanto a un numero di telefono o WhatsApp, «Scrivi su WhatsApp» apre la chat con l'ospite nel tuo WhatsApp, in una nuova scheda; manca per un contatto che ha chiesto di non essere più contattato. Il messaggio lo scrivi e lo invii tu, fuori da CasaZen: per novità e offerte vale il consenso dell'ospite, come per le email, e un numero anonimo di Booking.com o Airbnb serve solo per i messaggi del soggiorno.

### Unire due schede doppie
**Ti serve:** il permesso di modificare gli ospiti.
1. Apri **Ospiti e marketing › Schede doppie**.
2. Leggi perché CasaZen ha accostato le due schede.
3. Se sono la stessa persona scegli di unirle, indica quale scheda tenere e conferma. Lo storico e i contatti dell'altra passano a quella che tieni; nessun consenso cambia. **Non si può annullare.**
4. Se sono persone diverse dillo e conferma: la coppia non ti viene più riproposta.

### Creare un gruppo di ospiti
**Ti serve:** «Ospiti e marketing» attivo e il permesso per il marketing.
1. Apri **Ospiti e marketing › Gruppi** e premi «Crea un gruppo» (o «Crea il tuo primo gruppo», o scegli direttamente uno dei «Gruppi già pronti»).
2. Passo «Scegli»: scrivi con parole tue chi vuoi raggiungere e premi «Proponi con l'AI», oppure tocca un gruppo già pronto (per ognuno vedi quanti ospiti sono). Con «Parto da zero» costruisci le regole da solo.
3. Passo «Controlla»: leggi le regole in parole semplici e guarda il numero di «ospiti raggiunti», che cambia mentre lavori. Con la matita cambi una regola, con la X la togli, con «Aggiungi una regola» scegli tra ultimo soggiorno, numero di soggiorni, tipo di ospite, casa, lingua, paese, etichetta e spesa. Con più regole decidi se devono valere tutte o almeno una.
4. Passo «Conferma»: dai un nome al gruppo e premi «Crea il gruppo».
5. Alla fine puoi premere «Scrivi una campagna per questo gruppo» e continuare senza uscire.

Per portare dentro gli ospiti passati da un file vedi «Importare ospiti da un file».

### Modificare o eliminare un gruppo
**Ti serve:** «Ospiti e marketing» attivo e il permesso per il marketing. Chi vede solo alcune case modifica ed elimina solo i gruppi che non nominano altre case e che non servono anche a case che non gestisce (una campagna di tutta l'organizzazione o di un'altra casa, un'e-mail dell'AI preparata per un'altra casa, la newsletter): sulla scheda di questi gruppi, al posto di «Modifica» e del cestino, trova «Usato anche per case che non gestisci: lo cambia chi gestisce tutta l'organizzazione.».
1. Apri **Ospiti e marketing › Gruppi**. Sulla scheda del gruppo vedi «Dove è usato» (campagne, e-mail dell'AI, newsletter).
2. Per cambiarlo premi «Modifica». Passo «Regole»: cambia le regole a mano come quando lo crei, oppure scrivi in «Cambia con l'AI» cosa cambiare (per esempio «Togli chi non torna da più di 2 anni») e premi «Cambia con l'AI». Il numero degli ospiti si aggiorna mentre lavori.
3. Passo «Nome»: tieni o cambia il nome e leggi cosa succede: le campagne non ancora inviate (e la newsletter, se usa il gruppo) useranno le nuove regole, quelle già inviate non cambiano. Premi «Salva modifiche».
4. Per eliminarlo premi il cestino sulla scheda e conferma con «Elimina il gruppo». Gli ospiti restano: sparisce solo il gruppo. **Non si può annullare.** Un post o un annuncio fatto con il gruppo non lo blocca: il contenuto resta, senza gruppo. Se il gruppo è in uso da campagne, e-mail dell'AI o newsletter, CasaZen ti dice da cosa e non lo elimina: puoi però cambiarne le regole con «Modifica le regole» (se il gruppo serve anche a case che non gestisci, può cambiarlo solo chi gestisce tutta l'organizzazione).

### Importare ospiti da un file
**Ti serve:** «Ospiti e marketing» attivo, il permesso per il marketing, almeno una casa e un file CSV o Excel (.xlsx) fino a 2 MB, con i titoli delle colonne nella prima riga e un ospite per riga, ognuno con almeno un'e-mail o un telefono.
1. Apri **Ospiti e marketing › Gruppi** e premi «Importa ospiti da un file».
2. Passo «File»: trascina il file nel riquadro o premi «Scegli il file». Il file viene letto e non viene conservato. Se non è un CSV o un Excel, o supera i 2 MB, te lo dice subito.
3. Passo «Colonne»: sotto «Così leggeremo i primi ospiti» vedi come verranno letti i primi ospiti. Le colonne che CasaZen ha riconosciuto sono già abbinate («Riconosciuta»); se serve, cambiale con il menu accanto a ogni dato. Serve almeno una colonna con le e-mail o con i telefoni, e una colonna si può usare per un dato solo. Le date vanno scritte come 31/12/2025 oppure 2025-12-31.
4. Passo «Permesso»: scegli «Hanno acconsentito a ricevere le tue e-mail», «Hanno già soggiornato da te» (serve la data dell'ultimo soggiorno: se non l'hai abbinata, scegli lì la colonna) oppure «Solo messaggi legati al soggiorno». Nel dubbio l'ultima è la scelta più prudente. Resta registrato su ogni contatto.
5. Passo «Provenienza»: scegli la casa in cui hanno soggiornato (se il file comprende più case, importalo una volta per casa) e scrivi da dove arrivano i contatti, per esempio «Modulo di iscrizione del sito, 2025»: resta registrato come prova.
6. Premi «Importa gli ospiti». Alla fine vedi quanti ospiti sono stati aggiunti, quanti c'erano già e le righe che non si sono potute leggere, ognuna con il motivo; da lì puoi creare subito un gruppo.

Gli ospiti importati con «Hanno acconsentito a ricevere le tue e-mail» o «Hanno già soggiornato da te» ricevono promozioni solo dopo aver confermato l'indirizzo: apri la scheda di un ospite e, in «Contatti», premi «Invia la richiesta di conferma». L'e-mail spiega che li hai inseriti nella tua lista e chiede se vogliono ricevere le tue offerte; se non confermano, non ricevono nulla di promozionale.

Gli ospiti che hai già (stessa e-mail o stesso telefono) non vengono duplicati. I soggiorni passati che importi («Hanno già soggiornato da te») si sommano a quelli delle prenotazioni nel numero di soggiorni della scheda e nei gruppi, e restano anche se unisci due schede; nello «Storico dei soggiorni» compaiono solo le prenotazioni. I numeri di telefono e gli indirizzi anonimi di Booking.com e Airbnb servono solo per i messaggi legati al soggiorno, non per le promozioni.

### Scrivere e mandare una campagna
**Ti serve:** il permesso per il marketing; il modulo «CRM e Marketing» nella tua offerta; almeno una casa; ospiti con il consenso al marketing e un'e-mail utilizzabile.
1. Apri **Ospiti e marketing › Campagne** e premi «Scrivi una campagna». Nello stesso punto trovi «Crea un post» e, quando disponibile, «Scegli un modello». Puoi anche partire da un gruppo («Scrivi una campagna» sulla sua scheda) o da un'idea dell'AI («Rivedi e invia»).
2. Passo «Obiettivo»: scegli cosa vuoi ottenere. Sotto ogni obiettivo vedi il gruppo consigliato.
3. Passo «Ospiti»: scegli la casa (se ne hai più di una) e il gruppo. Quello consigliato è già selezionato; se non esiste ancora, CasaZen lo crea quando premi «Continua». Con «Crea un altro gruppo» ne fai uno nuovo senza uscire. Se nel gruppo nessun ospite può ricevere l'e-mail (consenso marketing e indirizzo valido), la procedura te lo dice: puoi scegliere un altro gruppo o salvare la campagna come bozza, ma non inviarla. Lo stesso vale se nelle «Impostazioni marketing» hai scelto «Nessuna» e-mail al mese. Se invece gli ospiti del gruppo hanno già ricevuto tutte le e-mail di questo mese, CasaZen ti avvisa ma non ti blocca: la campagna partirà se la programmi dal mese prossimo.
4. Solo per l'obiettivo sull'evento, passo «Evento»: scegli il periodo, premi «Cerca eventi» (può durare fino a un minuto), scegli un evento, aggiungilo tu con «Aggiungi un evento a mano» oppure premi «Salta, scrivo senza evento». Per un evento con «Evento ricorrente: verifica la data» controlla la data prima di continuare.
5. Passo «Messaggio»: premi «Scrivilo con l'AI» (per le offerte e per «Scelgo io di cosa parlare» scrivi prima di cosa si tratta: l'AI non inventa date, prezzi o sconti). Correggi «Oggetto dell'e-mail» e «Testo del messaggio», e guarda l'anteprima. Con «Più breve», «Più caloroso» o «Più formale» fai riscrivere il testo; con «Preferisco scriverlo io» scrivi tutto a mano. Se lo studio dei contenuti è attivo, al posto dei campi trovi lo studio, con l'e-mail vera a destra ([[routine-ai-crm#correggere-un-contenuto-nello-studio]]): salva le modifiche prima di premere «Continua».
6. Passo «Invio»: controlla il riepilogo e premi «Invia per approvazione» (oppure «Salva come bozza»). Sotto l'anteprima vedi a quale indirizzo arrivano le risposte e, se mancano i dati di chi manda l'e-mail (ragione sociale, sede legale, un contatto), l'avviso «Mancano i dati del mittente»: la campagna parte lo stesso, firmata con il nome che l'avviso ti mostra (la ragione sociale, se l'hai scritta, altrimenti il nome dell'organizzazione), ma conviene completarli prima. Chi è titolare o amministratore li completa con «Apri le impostazioni»; gli altri lo chiedono a un amministratore. Chi può decidere la approva da «Da approvare» (Cruscotto).
7. Dopo l'approvazione, nella scheda della campagna scegli quando farla partire («Domani alle 10», «Sabato alle 10» o una data e un'ora tue) e premi «Programma». Se gli ospiti del gruppo hanno già ricevuto tutte le e-mail di questo mese, scegli una data dal mese prossimo: per una data di questo mese «Programma» resta spento.
8. Dopo l'invio apri «Vedi testo e risultati»: «Inviate», «Non recapitate», «Visite dal link» (solo se l'e-mail contiene il link alla struttura) e «Disiscritti». CasaZen non registra chi apre l'e-mail e dei clic conta solo il totale, quindi non c'è una percentuale di aperture; una prenotazione fatta dal link dell'e-mail resta però collegata alla campagna.

Se chiudi la finestra a metà, alla prossima apertura trovi «Hai una campagna a metà»: «Riprendi» o «Ricomincia» (finché non ricarichi la pagina).

### Gestire i modelli di e-mail
**Ti serve:** il permesso per il marketing; il modulo «CRM e Marketing» nella tua offerta; i modelli di e-mail e lo studio dei contenuti attivi (su attivazione).
1. Apri **Marketing › Modelli** (con la nuova navigazione). Gli stessi modelli si aprono anche da **Campagne** con «Scegli un modello».
2. In «Pronti» trovi le e-mail già scritte da CasaZen, in «I miei modelli» quelle della tua organizzazione. Scegli la lingua dei modelli (Italiano o Inglese) in «Filtri» e filtra per tema: Stagioni e feste, Offerte, Relazione con gli ospiti, Novità ed eventi. «Consigliato» e «Di stagione» segnalano i modelli adatti al momento; «Ti chiede: …» elenca i dettagli da completare.
3. Premi «Usa»: si apre la procedura «Nuova campagna» con il testo del modello. Completa i dettagli richiesti (per esempio sconto o periodo dell'offerta), scegli il gruppo di ospiti e manda la campagna per l'approvazione come al solito.
4. In «I miei modelli» premi «Crea con l'AI» (se l'AI è attiva) o «Crea a mano». Scegli lingua e tema, scrivi nome, oggetto, testo e pulsante e inserisci i dati che cambiano con i pulsanti; poi premi «Salva il modello». Il modello è salvato per tutta l'organizzazione.
5. Su un modello tuo trovi «Modifica», «Duplica» ed «Elimina»; un modello pronto si può solo duplicare e poi modificare. Eliminare un modello non cambia le e-mail già create.

Solo chi può modificare i modelli vede i pulsanti per crearli, modificarli ed eliminarli. Per ora i modelli sono solo per le e-mail: non ci sono modelli per WhatsApp.

**Una campagna inviata non si ritira.** Le email partono solo agli ospiti che hanno dato il consenso e non hanno annullato l'iscrizione.

### Correggere un contenuto nello studio
**Ti serve:** «Ospiti e marketing» e lo studio dei contenuti attivi, il permesso per il marketing e un testo scritto dall'AI.
1. Apri lo studio: nella procedura «Nuova campagna» arrivi al passo «Messaggio» e premi «Scrivilo con l'AI»; per un testo già pronto apri **Ospiti e marketing › Campagne**, scorri fino a «I tuoi contenuti» e premi «Apri nello studio» sulla scheda del contenuto. Per un post nuovo premi «Un post per i social o un annuncio» in «Cosa vuoi creare?»: in «Dove vuoi pubblicarlo?» tocca il logo del social o dell'annuncio, scegli la casa, se vuoi un gruppo («Per chi è? (facoltativo)»), scrivi di cosa parlare o scegli un evento, e premi «Scrivi il post con l'AI» (o «Scrivi l'annuncio con l'AI»). Il contenuto si apre nello studio e resta in «I tuoi contenuti», dove lo riapri con «Apri nello studio».
2. Guarda a destra «Come lo vedrà l'ospite»: per un'e-mail scegli «Computer» o «Telefono», per un post scegli il social.
3. Per cambiarlo a mano usa la scheda «Modifica». Per l'e-mail puoi scegliere «Editor visivo»: seleziona il testo per la barra di formattazione (tipo di blocco, grassetto, allineamento, link) o digita / per inserire un blocco.
4. Per farlo cambiare all'AI apri «Chiedi all'AI», scrivi cosa vuoi cambiare e premi «Riscrivi con l'AI», oppure premi una richiesta pronta. Il risultato è una nuova versione.
5. Premi «Salva». Con «Annulla modifiche» torni all'ultima versione salvata.
6. Per tornare indietro apri «Versioni» e premi «Ripristina» sulla versione che vuoi.

Se chiudi la finestra con modifiche non salvate, CasaZen te lo chiede prima: «Continua a modificare» o «Chiudi senza salvare».

### Pubblicare o programmare un post sui social
**Ti serve:** lo studio dei contenuti e la pubblicazione sui social attivi, il permesso per il marketing, un post salvato e almeno un account collegato (lo collega chi gestisce tutta l'organizzazione). Per Instagram serve almeno una foto.
1. Apri il post nello studio ([[routine-ai-crm#correggere-un-contenuto-nello-studio]]) e la scheda «Pubblica».
2. Se gli account non sono ancora collegati, premi «Collega gli account», accedi ai social nella pagina che si apre, poi torna e premi «Aggiorna».
3. In «Dove pubblicare» scegli gli account.
4. In «Quando» scegli «Subito» oppure «Programma» e indica data e ora (ora italiana, nel futuro ed entro sei mesi).
5. Premi «Pubblica ora» o «Programma la pubblicazione».
6. Segui lo stato in «Pubblicazioni»; per un post programmato puoi premere «Annulla» finché non è partito.

Se il social risponde con un errore, CasaZen lo scrive nella riga della pubblicazione: correggi il post, salvalo e pubblicalo di nuovo. Se il social non ha risposto, controlla sul social prima di riprovare, per non pubblicare due volte.

### Impostare lo stile e le regole del marketing
**Ti serve:** «Ospiti e marketing» attivo, il permesso per il marketing e l'accesso a tutte le case: chi vede solo alcune case trova un avviso e non può cambiare le impostazioni.
1. Apri **Ospiti e marketing › Campagne** e premi «Impostazioni marketing».
2. Passo «Stile»: scegli uno stile pronto (caldo e familiare, elegante e curato, diretto e pratico, allegro e spiritoso) oppure incolla un tuo testo o il link del tuo sito (deve iniziare con https://) e premi «Proponi uno stile»: lo propone l'AI e tu lo correggi nel riquadro «Il tuo stile, con parole tue». Con «Torna al testo di prima» recuperi quello che c'era.
3. Passo «Case»: facoltativo. Per ogni casa puoi indicare il sito (https://) e le note da ricordare nei messaggi.
4. Passo «Regole»: scegli quante e-mail di marketing al mese, al massimo, riceve ogni ospite («Nessuna», «Una al mese» o «Fino a due al mese»), dopo quanti soggiorni un ospite è «fedele» e dopo quanti mesi senza soggiorni va «riconquistato».
5. Passo «Newsletter»: scegli se vuoi che l'AI prepari una newsletter a intervalli regolari. Se sì, scegli la casa, il gruppo di ospiti (o creane uno), ogni quanto e cosa deve contenere. Ogni numero arriva in «Da approvare»: non parte niente senza il tuo via libera.
6. Passo «Riepilogo»: ricontrolla e premi «Salva le impostazioni». Con «Cambia» torni al passo che vuoi.

Con «Nessuna» non parte nessuna e-mail di marketing: finché non cambi la scelta, CasaZen non ti fa mandare in approvazione né programmare una campagna, e le routine non mandano i loro messaggi promozionali. Il numero di e-mail al mese conta solo le campagne: i messaggi promozionali delle routine non lo consumano. Lo stile conta per i testi che scrive l'AI; le regole sui soggiorni e sui mesi decidono chi finisce nei gruppi «Ospiti fedeli» e «Da riconquistare».

## Flussi completi

### Flusso: da un evento al messaggio dell'ospite con una routine
1. La prenotazione si conferma ([[prenotazioni]]).
2. La routine «Istruzioni prima dell'arrivo» pianifica un messaggio 2 giorni prima del check-in (serve un modello di messaggio scelto nella routine).
3. Nella prenotazione, «Messaggi programmati» mostra il messaggio. Se manca un dato (per esempio il codice d'accesso) resta «Bloccato» e lo vedi.
4. Prima dell'invio puoi modificarlo, saltarlo o mandarlo subito ([[messaggi-recensioni]]).
5. Il messaggio parte tra le 8:00 e le 21:00 e compare nella conversazione come «Messaggio automatico».

### Flusso: da un ospite a una campagna
1. L'ospite dà il consenso nel check-in online ([[ospiti-checkin]]) e conferma l'indirizzo.
2. La sua scheda diventa «Raggiungibile, con consenso».
3. Crei un gruppo e una campagna con le procedure guidate, la mandi in approvazione e la programmi.
4. CasaZen manda le email e, in fondo a ogni email, mette chi la manda, i contatti e il link per annullare l'iscrizione.

## Regole e limiti
- Routine AI e «Ospiti e marketing» sono spenti di partenza: compaiono solo se attivati per la tua organizzazione.
- Al massimo 50 routine per organizzazione.
- Una routine nasce in pausa; l'attivazione con azioni reali chiede conferma.
- Le routine vedono solo l'organizzazione intera: chi ha accesso a pochi immobili non le gestisce.
- Un messaggio di una routine parte tra le 8:00 e le 21:00 (ora italiana); non viene mandato se l'orario previsto è passato da troppo tempo.
- Le azioni con un messaggio vogliono un modello di messaggio già presente: l'app non ha una pagina per crearne.
- Il codice di accesso parte solo dopo la verifica dell'identità riuscita.
- Campagne: serve il modulo CRM nella tua offerta, destinatari con consenso e indirizzo utilizzabile, link di disiscrizione in ogni email, limite di 2 email al mese per ospite (se non cambiato: se tutto il gruppo le ha già ricevute, la campagna si programma dal mese dopo). Solo email: niente WhatsApp, telefono o SMS.
- L'AI scrive solo bozze: non invia nulla e non inventa date, prezzi o sconti. Ogni testo lo rileggi e lo approvi tu prima che parta.
- Tag: 50 per ospite, 40 caratteri ciascuno.
- Per leggere le schede serve poter leggere gli ospiti; per unire le schede doppie e modificare i tag serve poterli modificare; gruppi e campagne richiedono il permesso per il marketing. Titolare e amministratori hanno già tutti i permessi.

## Domande frequenti

### Perché non vedo «Routine AI» o «Ospiti e marketing» nel menu?
«Routine AI» è in **Impostazioni**, che vedono solo il titolare e gli amministratori. Se non la trovi neanche lì, o non vedi «Ospiti e marketing» (con la nuova navigazione «CRM» e «Marketing»), è perché non sono attivi per la tua organizzazione: sono funzioni su attivazione e di partenza sono spente ([[per-iniziare#cosa-significa-su-attivazione]]). Chiedine l'attivazione all'assistenza di CasaZen: in alto premi **Guida** e scegli «Scrivi all'assistenza». Il modulo («AI: agenti e assistente messaggi», «CRM e Marketing») si aggiunge anche da Amministrazione con «Gestisci piano e moduli».

### La routine non ha mandato il messaggio. Perché?
Apri il «Registro» della routine: per ogni azione c'è il motivo (per esempio modello del messaggio assente, nessuna conversazione, canale che non lo accetta, esecuzione in simulazione). Un messaggio promozionale (una campagna) di una routine parte solo per e-mail, all'indirizzo dell'ospite, con chi lo manda e il link per annullare l'iscrizione, e solo verso chi ha dato il consenso al marketing e non ha annullato l'iscrizione. Non parte per una prenotazione arrivata da un portale, che dà solo un suo indirizzo di inoltro, né per un ospite senza un indirizzo e-mail utilizzabile, né quando nelle «Impostazioni marketing» è scelto «Nessuna». Non dipende dalla conversazione: parte anche se la conversazione è chiusa, per esempio dopo la fine del soggiorno. In ognuno di questi casi il registro dice il motivo, e nella scheda «Soggiorno» della prenotazione il messaggio programmato mostra già prima perché non partirà.

### Posso provare una routine senza mandare messaggi veri?
Sì: attivala in simulazione («Test»), oppure usa «Prova su una prenotazione».

### Spegnere una routine annulla i messaggi già programmati?
I messaggi non ancora partiti non partono più: nell'elenco della prenotazione il motivo è «La routine è stata spenta o non contiene più questo messaggio».

### Perché un ospite non può ricevere la mia campagna?
Può non avere dato il consenso, non aver confermato l'indirizzo, aver annullato l'iscrizione, avere un indirizzo a cui le e-mail non arrivano più («E-mail non consegnate»), avere un indirizzo di un portale (solo servizio), oppure aver già ricevuto il numero massimo di email del mese. Se nessuna campagna parte, controlla anche che nelle «Impostazioni marketing» non sia scelto «Nessuna» come numero di e-mail al mese.

### Il CRM manda messaggi su WhatsApp?
No: per ora le campagne partono solo per email. Non ci sono nemmeno SMS o telefonate. Sui social CasaZen pubblica post (se la pubblicazione sui social è attiva), non messaggi privati.

### L'anteprima dell'e-mail è proprio quella che arriva?
Sì: è generata dallo stesso motore dell'invio, con la stessa copertina, lo stesso pulsante e lo stesso piè di pagina. Cambiano solo il link per annullare l'iscrizione (finto in anteprima), la lingua del piè di pagina e il modo in cui ogni programma di posta disegna i caratteri. Il piè di pagina, in anteprima, è nella lingua dell'account; nell'e-mail vera è nella lingua di ogni ospite (se non la conosce, in quella dell'account). Il testo che scrivi tu resta come l'hai scritto.

### La routine «Invia codice di accesso» non manda il codice. Perché?
Il codice parte solo se la verifica dell'identità dell'ospite è riuscita (su attivazione), il soggiorno è in arrivo o in corso e l'ospite ha un'e-mail. CasaZen non apre serrature: manda solo il codice che hai scritto tu nell'immobile. Se non usi la verifica dell'identità, dai tu l'accesso all'ospite ([[ospiti-checkin#il-codice-della-serratura-cosa-manda-casazen-e-cosa-no]]).

## Glossario
- **Azione**: cosa fa una routine (mandare un messaggio, creare una pulizia…).
- **Modalità test (simulazione)**: la routine scrive nel registro cosa farebbe, ma non fa nulla.
- **Gruppo**: elenco di ospiti scelto con regole (nei vecchi testi si chiama anche «segmento» o «pubblico»).
- **Consenso**: il permesso dell'ospite a ricevere novità e offerte.
- **Scheda ospite**: la pagina dell'ospite con soggiorni, spesa e contatti.
- **Studio dei contenuti**: la finestra dove vedi un'e-mail o un post come lo vedrà l'ospite e lo correggi a mano o con l'AI.
- **Versione**: ogni salvataggio o riscrittura dell'AI di un contenuto; una versione precedente si può ripristinare.

## Vedi anche
- [[messaggi-recensioni]]: messaggi programmati e richieste di recensione.
- [[ospiti-checkin]]: il consenso marketing dell'ospite e il codice della serratura.
- [[prenotazioni]]: eventi e stati delle prenotazioni.
- [[cruscotto-notifiche-assistente]]: la coda «Da approvare».
- [[account-team-piano]]: moduli e piano dell'organizzazione.
