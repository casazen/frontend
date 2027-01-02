---
id: cruscotto-notifiche-assistente
titolo: Cruscotto, Da fare, notifiche e assistente
menu: Cruscotto e notifiche
sezione: Per iniziare
ordine: 3
riassunto: Cosa vedi ogni giorno nel Cruscotto, come lavorare con «Da fare» e «Da approvare», dove trovi le «Verifiche» dell'identità, come funzionano campanella e avvisi, cosa sa fare davvero «Chiedi a CasaZen» e cosa si attiva nelle impostazioni AI.
chi: [gestore, amministratore]
dove: Affitti brevi › Cruscotto (schede Da fare, Da approvare) · Adempimenti › Verifiche · campanella e «Chiedi a CasaZen» in alto · Impostazioni › AI
parole_chiave: [cruscotto, da fare oggi, cosa devo fare, oggi, arrivi, partenze, da fare, attività, approvazione, verifiche, notifiche, campanella, avvisi, assistente, chiedi a CasaZen, AI, routine]
copre: [/app/short-rent, /app/short-rent/activities, /app/short-rent/approval-queue, /app/short-rent/settings/ai, /app/short-rent/settings/assistant]
stato: disponibile
fonte_codice: [frontend/src/features/dashboard/dashboard-page.tsx, frontend/src/features/dashboard/lib/home-model.ts, frontend/src/features/dashboard/lib/work-model.ts, frontend/src/features/dashboard/components/home-work.tsx, frontend/src/features/dashboard/lib/activity-rows.ts, frontend/src/features/dashboard/use-dashboard-section.ts, frontend/src/features/guided-path/guide-banner.tsx, frontend/src/features/guided-path/guide-hint.tsx, frontend/src/features/todo/todo-list.tsx, frontend/src/features/todo/lib/todo-model.ts, frontend/src/pages/ApprovalQueuePage.tsx, frontend/src/features/approvals/lib/approval-model.ts, frontend/src/pages/VerificationQueuePage.tsx, frontend/src/features/notifications/notification-bell.tsx, frontend/src/features/notifications/use-notifications-realtime.ts, frontend/src/components/shared/alert-popup.tsx, frontend/src/features/assistant/ask/navigation.ts, frontend/src/features/assistant/ask/ask-panel.tsx, frontend/src/features/assistant/assistant-settings-page.tsx, frontend/src/features/settings/ai-settings-page.tsx, backend/Casazen.Web/Controllers/AskNavigationController.cs]
---

## In breve
> **Con la nuova navigazione** il Cruscotto è solo per il lavoro del giorno: Oggi, Da fare, Da approvare e Richieste ospiti (anche voce di Soggiorni). Le card del mese, «Ricavi per settimana» e «I numeri essenziali» sono in **Contabilità › Report › Il mese** ([[report-commercialista]]); «Apri Report» nel menu della testata porta lì. «Il mese» è incluso in ogni piano: lo apre chi può leggere gli incassi. Se il tuo ruolo non apre Report, li ritrovi qui come prima.

Il **Cruscotto** è la pagina da cui parti ogni mattina: cosa succede oggi, cosa devi fare e i numeri essenziali. Le schede **Da fare** e **Da approvare** raccolgono ciò che aspetta una tua decisione; le identità degli ospiti da verificare sono in **Adempimenti › Verifiche**. La **campanella** e gli avvisi ti dicono quando succede qualcosa, senza ricaricare la pagina. **Chiedi a CasaZen** ti dice dove si fa una cosa e ti porta al punto giusto dell'app; alcuni testi (sezioni della guida della casa, risposte automatiche della chat, regole della casa, titolo e descrizione dell'annuncio, extra per gli ospiti) può prepararli lui, ma li salva solo se li approvi.

> **Suggerimento:** **in pratica, ogni giorno** fai tre cose, in quest'ordine. 1) Apri il **Cruscotto** e guarda «Oggi» (arrivi, partenze, pulizie) e «Da fare». 2) Guarda la **campanella**: ti dice cosa è successo e porta alla pagina giusta. 3) Se usi l'assistente o le campagne, apri **Da approvare**: ciò che prepara CasaZen non parte senza il tuo sì. Il pulsante **Guida** serve finché non hai finito la configurazione. «Home» e «Cruscotto» sono la stessa pagina: la pagina iniziale di Affitti brevi. Il primo giorno è normale che sia quasi vuoto: si riempie quando hai una casa attiva. Dal telefono la campanella e il Cruscotto si usano dal browser; le notifiche sul telefono arrivano con l'app «CasaZen», che non è ancora negli store ([[app-mobile]]).

## Funzionalità
| Funzionalità | Cosa fa | Dove si trova | Chi può usarla | Disponibilità | Come si usa |
|---|---|---|---|---|---|
| Cruscotto | Mostra oggi, cose da fare e numeri | Affitti brevi › Cruscotto | gestore, amministratore | Disponibile | Leggere il Cruscotto ogni giorno |
| Oggi | Arrivi, partenze, pulizie e interventi del giorno | Cruscotto › «Oggi» | gestore, amministratore | Disponibile | Leggere il Cruscotto ogni giorno |
| Da fare oggi | Un solo elenco di ciò che devi fare oggi, da tutte le pagine, con scadenza e pulsante | Cruscotto | gestore, amministratore | Su attivazione | Sapere cosa fare oggi |
| Schede di oggi e ordine | Una scheda per ogni cosa da fare, a tutta pagina, con l'ordine che scegli tu | Cruscotto › «Ordine» | gestore, amministratore | Su attivazione | Sapere cosa fare oggi |
| Automatizza | Procedure già compilate per affidare un lavoro all'AI o a CasaZen | Cruscotto › «Automatizza» · «Chiedi a CasaZen» | amministratore, gestore | Su attivazione | Far fare un lavoro all'AI o a CasaZen |
| In attesa nelle altre pagine | Le voci di menu con qualcosa in attesa, con il numero | Cruscotto, sotto «Da fare oggi» | gestore, amministratore | Su attivazione | Sapere cosa fare oggi |
| I numeri essenziali | Ricavi, occupazione, prenotazioni in arrivo | Cruscotto › «I numeri essenziali» | gestore, amministratore | Disponibile | Cambiare periodo e immobile |
| Da fare | Elenco delle attività, dalla più urgente | Cruscotto › scheda «Da fare» | gestore, amministratore | Disponibile | Lavorare con «Da fare» |
| Da approvare | Bozze e azioni che aspettano la tua approvazione | Cruscotto › scheda «Da approvare» | amministratore, gestore | Disponibile | Approvare, modificare o rifiutare un elemento |
| Verifiche | Identità degli ospiti che aspetta una persona | Adempimenti › scheda «Verifiche» | amministratore, gestore | Disponibile | Registrare la decisione su una verifica |
| Campanella | Elenco delle notifiche, con numero da leggere | In alto, icona «Notifiche» | tutti | Disponibile | Leggere le notifiche |
| Avvisi in primo piano | Un avviso alla volta per le scadenze | Sopra la pagina, in basso a destra | gestore, amministratore | Disponibile | Rispondere a un avviso |
| «Chiedi a CasaZen» | Spiega dove si fa una cosa e ti ci porta, apre pagine, trova prenotazioni, prepara testi ed extra da approvare | In alto, accanto a «Cerca» | gestore, amministratore | Disponibile | Chiedere a CasaZen |
| Impostazioni AI | Porta alle routine, all'assistente e alla verifica dei volti | Impostazioni › AI | gestore, amministratore | Disponibile | Controllare le impostazioni AI |
| Assistente per i messaggi | Prepara bozze di risposta agli ospiti | Impostazioni › AI › Assistente | gestore, amministratore | Su attivazione | Regolare l'assistente dei messaggi |

## Come funziona

### Il Cruscotto
Il titolo è «Buongiorno, [il tuo nome]». Sotto, una riga riassume la giornata: per esempio «2 arrivi, 1 partenza, 1 richiesta da approvare», oppure «giornata tranquilla, niente di urgente».

In alto trovi i pulsanti, a seconda dei tuoi permessi:
- «Crea prenotazione» (serve poter modificare le prenotazioni);
- «Aggiungi immobile» (serve poter modificare gli immobili);
- «Richiedi un intervento» (serve poter richiedere interventi);
- «I numeri essenziali», per passare alla vista dei numeri.

**Filtri.** Se hai più di un immobile compare «Filtri della Home»: scegli un **Immobile** (di base «Tutti gli immobili assegnati») e usa «Azzera filtri» per tornare indietro. Vedi solo gli immobili che ti sono assegnati.

**Se non hai ancora immobili** vedi «Aggiungi il tuo primo immobile» (oppure «Completa il tuo primo immobile» con «Riprendi da dove eri» se l'avevi iniziato). Appena l'immobile è attivo compaiono giornata, cose da fare e numeri.

**«Oggi»** è la lista della giornata. Puoi filtrarla per tipo: «Tutti», «Arrivi», «Pulizie», «Partenze», «Interventi». Per ogni arrivo vedi il numero di ospiti e lo stato del check-in online:
- «Link di check-in non ancora inviato»;
- «Link inviato: in attesa dell'ospite»;
- «Check-in online in corso»;
- «Modulo inviato · dati ospiti incompleti»;
- «Dati del check-in completi»;
- «Link di check-in scaduto».

Se devi completare i dati, «Apri check-in» porta alle azioni di arrivo. Negli altri casi «Vedi check-in» apre i dati della prenotazione. Per le partenze trovi «Registra partenza». Se esiste una richiesta di pulizie, vedi il suo stato. «Routine pulizie attiva» indica che esiste un’automazione applicabile all’immobile. Con il cruscotto delle code attivo un soggiorno è una riga sola: la pulizia legata al soggiorno non ha una riga sua, ma ora, fornitore e stato compaiono sotto la partenza (o sotto l’arrivo, se la partenza non è oggi). Il filtro «Pulizie» mostra anche queste partenze; le pulizie senza soggiorno restano righe proprie. La presa in carico richiede conferma del fornitore. Se chi legge non può modificare le prenotazioni, può solo consultare lo stato. La data degli arrivi segue l'ora di Roma. Se la lista è lunga vedi «Altro N oggi» e «Vedi le prenotazioni». Se non c'è niente: «Giornata libera» con «Apri il calendario». Se la Home mostra solo una parte delle attività lo dice: «La Home mostra solo una parte delle attività di oggi».

**Il Cruscotto delle code (su attivazione).** Il titolo diventa «Cruscotto», con il riassunto della giornata sotto; le tessere aprono le code già filtrate e i numeri del mese restano aperti in card, una per valuta, con «Apri Report». Se puoi leggere i pagamenti vedi anche «Da incassare»: l'importo, quante prenotazioni aspettano il saldo e quante sono scadute, e «di cui scaduto …» con l'importo degli ospiti già arrivati. Ogni card dei ricavi dice «di cui … da incassare» e, se c'è, «di cui scaduto …» nella sua valuta: euro e franchi non si sommano mai. In «Oggi» una partenza con un saldo aperto mostra «Saldo da incassare» e, se puoi registrare gli incassi, il pulsante «Registra incasso», che apre la scheda «Pagamento» della prenotazione. Sul telefono le card stanno in due colonne sotto «Il mese».

**Da fare oggi (su attivazione).** Il Cruscotto diventa un solo elenco: ciò che devi fare oggi, dal più urgente. Ci trovi le cose scadute, ciò che blocca un arrivo, ciò che scade oggi e gli ospiti che aspettano una risposta. Tessere, filtro immobile, «Oggi», numeri e planner non sono più nella pagina. Il lavoro arriva da tutte le pagine: check-in e identità, Alloggiati, ISTAT, imposta di soggiorno, saldi da incassare di chi arriva o parte oggi, pulizie, richieste di prenotazione, annunci, canali, documenti fiscali, proprietari. Ogni voce dice cosa fare e per chi («Verifica l'identità di …», «Incassa … da …»), poi immobile, numero di ospiti, codice e canale della prenotazione, date del soggiorno e orario di arrivo quando c'è, il motivo e la scadenza. Il pulsante porta il nome dell'azione e apre il punto esatto dove si fa: per esempio «Carica la prova» apre il caricamento con immobile e mese già scelti, «Registra incasso» apre l'incasso di quella prenotazione. Se il pulsante dice «Apri» puoi solo consultare; se manca, il motivo dice cosa fare. Oltre le otto voci premi **Vedi tutte**. Se una parte dei dati non si carica la pagina lo dice e puoi premere **Riprova**. Se le attività sono tantissime vedi le più urgenti: completandole compaiono le altre. Se non c'è niente leggi «Per oggi non hai niente da fare».

**Schede di oggi (su attivazione).** L'elenco diventa una pagina di schede. Il titolo dice quante cose hai da fare («Oggi hai 5 cose da fare») e la prima scheda, più grande, è quella da cui partire. Ogni scheda mostra scadenza, cosa fare e perché, casa, ospite e soggiorno; il pulsante apre il punto esatto e **Dettagli** apre tutto sul soggiorno. In cima ci sono sempre chi arriva oggi e le scadenze di legge. Con **Ordine** sposti gli altri gruppi (chi aspetta una risposta, case da preparare, soldi, proprietari e annunci): l'ordine vale per te, su tutti i tuoi dispositivi, e **Ordine consigliato** lo riporta com'era. Lo cambi anche in **Impostazioni › Preferenze personali**. Sotto il titolo una barra dice quante attività hai già fatto oggi, per esempio «3 di 11 fatte oggi», e a parte quelle fatte da CasaZen. Le attività dei prossimi giorni si aprono in fondo alla pagina.

**Pannelli delle attività (su attivazione).** Un tocco sulla scheda apre il lavoro in un pannello, sul telefono dal basso: i dati ci sono già e il campo che manca è in evidenza.

- **Ospiti e check-in**: verifica dell'identità, dati degli ospiti, link del check-in, chiusura del soggiorno, casa pronta, richieste e codice di accesso, copia e cancellazione dei dati personali. La copia dei dati si scarica e la consegni tu; la cancellazione è definitiva e il pannello lo dice prima del pulsante.
- **Comunicazioni di legge**: invio ad **Alloggiati Web**, correzione dei dati rifiutati, ricevute, prova ISTAT e dichiarazione dell'imposta sul mese e sull'immobile giusti, aliquota del Comune, imposta da restituire (contanti, bonifico o carta), notifica alla polizia del Ticino, invio automatico e credenziali, provate subito.
- **Messaggi e richieste**: risposta all'ospite, bozze da approvare o rifiutare con il motivo, messaggi programmati fermi, richieste di prenotazione. Se una risposta non è partita la trovi pronta da inviare di nuovo.

**Fatto** compare solo dopo la conferma del servizio. Se il portale rifiuta, leggi il motivo nel pannello e non perdi ciò che hai scritto. **Avanti** passa all'attività successiva.

**Automatizza (su attivazione).** Sulle schede che si possono affidare trovi una striscia. **Falla fare all'AI** (viola) riguarda le pulizie, le risposte agli ospiti e le richieste di prenotazione; **Automatizza** (verde) riguarda i saldi mancanti, i documenti degli ospiti, i documenti dei proprietari e l'invio degli ospiti alla Questura, che CasaZen fa con regole fisse, senza AI. Accanto a ogni procedura leggi quante volte hai fatto quel lavoro nell'ultimo mese. Dal pulsante **Automatizza** in alto trovi tutte le procedure e «Una routine tua», che scrivi a parole. Niente parte da solo: prima leggi cosa farà, poi la provi sulle ultime prenotazioni senza inviare nulla, infine premi **Attiva**. Se manca l'AI operativa la procedura mostra i passi e il prezzo del modulo. Le routine attive si vedono, si mettono in pausa e si cancellano in **Automazioni**.

**Attività automatiche (su attivazione).** Ciò che CasaZen può fare da sola non compare più nell'elenco: le ricevute degli invii automatici, l'ISTAT affidato al tuo channel manager, la pulizia con il fornitore già impostato e un calendario iCal fermo da meno di 2 ore. Se qualcosa non riesce, la voce torna qui.

**Percorso guidato.** Il pulsante di una voce ti porta dove si fa il lavoro, già pronto: per esempio **Carica la ricevuta** apre subito il caricamento con immobile e giorno scelti. In alto trovi una striscia che dice cosa fare, con **Torna al Cruscotto**. Il campo o il pulsante da toccare adesso ha un contorno arancione e un'etichetta («Compila qui», «Scegli qui», «Carica qui il file», «Leggi e spunta», «Ora premi qui») che passa da sola a quello dopo. Se è più sotto, premi **Continua più in basso**. Quando tocca a te decidere leggi «Decidi qui»: CasaZen mostra il punto e non suggerisce la risposta. Puoi chiudere la striscia con la «×» e continuare da solo. Se una comunicazione ad Alloggiati Web in scadenza non ha una prova, la voce ti chiede di **comunicare gli ospiti**; se l'hai già fatta premi **Ho già la ricevuta**. Vale anche dai pulsanti di **Da fare**.

Sotto l'elenco, «Altre … attività più avanti» apre ciò che scade dopo oggi o non ha scadenza. **«In attesa nelle altre pagine»** collega le voci di menu che hanno qualcosa in attesa, con lo stesso numero che vedi nel menu (per esempio messaggi, approvazioni, incassi, adempimenti). Il menu «⋯» in alto contiene «Nuova prenotazione», «Apri il planner», le altre pagine della sezione e il Report.

**Il dettaglio di una voce.** Tocca una voce: a destra (sul telefono in un foglio dal basso) vedi perché va fatta, l'immobile, la prenotazione con il canale, l'ospite, le date del soggiorno, chi arriva dopo nello stesso immobile e lo stato di saldo, check-in e pulizia, quando CasaZen li conosce. Da lì fai l'azione, apri la prenotazione o premi «Apri nel planner».

**«Assegna» su una pulizia** apre la pagina Interventi sulla prenotazione. Se la scelta del fornitore sul posto è attiva, apre invece un riquadro sulla voce con i fornitori di pulizia dell'immobile: il predefinito è il primo ed è già scelto, i tuoi fornitori hanno l'etichetta «Tuo fornitore». «Assegna a …» crea l'intervento con un clic e dice a chi è andato («Pulizia assegnata a …»). Se la pulizia è già assegnata a un altro fornitore, il soggiorno non ha ancora una pulizia da assegnare o il fornitore non è più disponibile, il riquadro lo dice e resta aperto. Senza fornitori, o per altre opzioni, «Apri Interventi per altre opzioni» porta alla pagina Interventi. Esc chiude il riquadro.

**Le priorità del Cruscotto** compaiono quando rimangono attività da svolgere. In genere vedi le prime quattro; «Vedi tutte (N)» le apre tutte e «Mostra meno» le richiude. Ogni riga ha un pulsante: «Completa», «Rispondi», «Accetta», «Conferma», «Paga», «Controlla», «Registra partenza», «Completa i dati» e così via. Hanno una scadenza: «Scaduto», «Entro oggi alle 18:00», «Entro domani alle 09:00» o «Quando puoi». Per le richieste di prenotazione puoi **accettare** o **rifiutare**; rifiutando, l'ospite riceve un'email e le date tornano disponibili. Se hai attivato «Mostra prima le attività nel cruscotto» (menu del profilo › «Personalizza area di lavoro»), «Da fare» viene prima di «Oggi».

**«I numeri essenziali»** è un pannello che si apre dal titolo. Scegli il **periodo**: «Questo mese» (di base), «Ultimi 30 giorni», «Ultimi 3 mesi», «Quest'anno». Trovi ricavi, occupazione, prenotazioni in arrivo, prossimi arrivi e il numero di richieste da approvare, con il confronto sul periodo precedente. I **ricavi** sono per competenza: contano le notti dei soggiorni confermati, nel periodo in cui si fanno. Il grafico è per settimana o per mese e può mostrare la parte «Prevista». Chi non gestisce gli incassi vede «I ricavi li vede chi gestisce gli incassi»: occupazione, arrivi e cose da fare restano visibili. Se hai immobili in Italia e in Svizzera, accanto al periodo compare «Valuta»: ricavi e grafico riguardano solo gli immobili in quella valuta (euro e franchi non si sommano), mentre occupazione e arrivi restano di tutti gli immobili. Il riquadro «Stato canali OTA» compare solo se hai attivato l'integrazione con i portali.

### Da fare

In «Oggi» le scadenze di check-in vengono prima dei servizi con orario. Seguono le partenze e gli arrivi senza orario. «Chiedi quali check-in mancano oggi» interroga l’assistente. Se usi i solleciti, «Vedi check-in e identità da verificare» apre le attività pertinenti.

Il conteggio della campanella indica le notifiche da leggere. Ignorare un avviso o leggerne la notifica lascia aperta la relativa attività. Dopo una decisione, le liste si aggiornano con gli esiti del servizio. Tornando a «Da fare» con Indietro ritrovi i filtri.
La scheda **Da fare** elenca tutte le attività «dalla più urgente alla meno urgente». Serve poter leggere gli immobili. Ogni voce ha: il **titolo**, il **perché** (una riga che spiega la regola), la **scadenza** («Entro [data] alle [ora]», «Scaduta: …»), l'**urgenza** («Urgente», «Importante», «Quando puoi») e a cosa si riferisce (un immobile, una prenotazione, il tuo account), con la foto dell'immobile quando c'è. L'icona accanto al titolo dice il tipo di azione.

Le attività che puoi incontrare, per gruppi:
- **Ospiti e soggiorni**: check-in da completare, link di check-in da consegnare, check-out da completare, richiesta speciale dell'ospite, messaggio a cui rispondere, identità dell'ospite da verificare.
- **Adempimenti**: Alloggiati Web e ISTAT in scadenza, ricevuta da recuperare, ricevuta o invio ISTAT da controllare, imposta di soggiorno da inserire o in scadenza, credenziali da rinnovare, rimborso della tassa di soggiorno.
- **Calendari e canali**: date già occupate, prenotazione cambiata anche sul tuo channel manager, annuncio modificato sul canale, collegamento da sistemare, immobile importato da controllare.
- **Pulizie e interventi**: pulizia da richiedere, pulizia da rivedere dopo un cambio di date.
- **Soldi e documenti**: documento fiscale da sistemare, autofatture da controllare, rendiconto del proprietario.
- **Messaggi automatici e AI**: messaggio da approvare, messaggio programmato da sistemare, promemoria manuale di una routine.
- **Altre**: procedura da riprendere, privacy dell'ospite (copia o cancellazione dei dati).

Nel percorso del soggiorno «Da fare oggi» mostra solo ciò che richiede il tuo intervento. Non compaiono la pulizia di fine soggiorno che una routine attiva creerà per l'immobile, la pulizia già affidata a un fornitore (tocca a lui), il link di check-in che CasaZen invia da solo prima dell'arrivo, il codice di accesso che parte in automatico e i messaggi a cui l'assistente ha già risposto da solo. Il check-in e la verifica dell'identità compaiono quando devi sbloccarli o sollecitare l'ospite. Se l'automazione non riesce più a farlo in tempo, l'attività torna a te. Con una routine di pulizia attiva la voce «Assegna» compare solo quando serve davvero: il fornitore ha rifiutato, la routine non è riuscita o il soggiorno è iniziato e la pulizia è ancora scoperta.

Cosa puoi fare su una voce:
- **«Fallo ora»** apre la pagina giusta per risolverla.
- **«Segna come fatto»** la toglie dall'elenco. CasaZen ti chiede conferma: «Segnare questa attività come fatta?». Se la cosa non è davvero risolta, **CasaZen potrebbe riproporla**.
- Puoi **filtrare** per tipo, per immobile o per «Riguardano l'account», e «Mostra tutte» azzera i filtri.
- Una parte delle voci appare come «I tuoi prossimi passi» (Adesso, Programmato) quando derivano da un percorso guidato.

Il numero rosso su «Da fare» e sul pulsante **Guida** conta le attività urgenti. Se l'elenco è troppo lungo, CasaZen mostra «Le prime N cose da fare» e invita a risolvere dall'alto.

### Da approvare
La **coda di approvazione** raccoglie quello che CasaZen o le tue regole hanno preparato e che **non parte senza il tuo sì**. Serve il permesso di decidere sulle approvazioni (di base titolare, amministratori e property manager) o di gestire il marketing. I tipi:
- **Bozza di messaggio**: una risposta a un ospite, spesso scritta dall'assistente.
- **Risposta a una recensione**.
- **Campagna** (email di marketing).
- **Testo AI**.
- **Routine**.
- **Passo di un flusso** e **Richiesta di un assistente**, quando sono attivi gli agenti AI e gli assistenti collegati: qui dici solo sì o no ([[routine-ai-crm#agenti-ai]]).

Ogni elemento mostra il contenuto, se è «Generato da AI», una **affidabilità** (alta o bassa, «controllala bene»), quando **scade** e, per le bozze, la «Situazione» (per esempio Wi-Fi, Come arrivare, Reclamo). Puoi:
- **Approvare** («Approva», «Approva e invia» o «Approva e pubblica»);
- **Modificare** il testo prima (resta visibile l'originale; «Ripristina l'originale»); un messaggio non può essere vuoto né più lungo di 2000 caratteri; una campagna ha bisogno di oggetto (una sola riga) e testo;
- per una **campagna** vedi l'e-mail come la leggerà l'ospite. Se è fatta di semplici paragrafi la correggi come testo: una riga vuota separa i paragrafi e il link alla struttura resta in fondo. Se ha un'impaginazione (foto, pulsante, titoli) qui cambi solo l'oggetto, oppure rifiuti la campagna e ne prepari una nuova. Se la campagna è stata preparata nello studio dei contenuti e lo studio è attivo, al posto di «Modifica» trovi «Modifica nello studio»: si apre lo studio e la versione che salvi diventa quella da approvare ([[routine-ai-crm#lo-studio-dei-contenuti]]);
- **Rifiutare**, scrivendo il **motivo**: viene registrato.

Cosa succede dopo:
- **Messaggio**: parte verso l'ospite («Messaggio inviato all'ospite»). Se il canale lo gestisce il tuo channel manager: «Messaggio preso in carico dal tuo channel manager: sarà lui a inviarlo all'ospite». Se non siamo sicuri della consegna lo diciamo: controlla la conversazione prima di scriverlo di nuovo.
- **Risposta a una recensione**: viene pubblicata ed è **pubblica e non si può più ritirare**.
- **Campagna**: viene approvata e, se ha una data di invio, programmata; altrimenti la programmi dalle campagne.
- Un elemento già approvato non viene inviato due volte («Era già approvato»).
- Se qualcosa non va, l'elemento **resta in attesa**: puoi riprovare, oppure modificare il testo e approvarlo di nuovo.

Gli elementi appena decisi restano nella lista «Decisi adesso». Un elemento può scadere: stato «Scaduto». Puoi filtrare per «Tipo».

### Verifiche
La scheda **Verifiche** («Coda di verifica») mostra gli **ospiti la cui identità aspetta la verifica di una persona**. Serve il permesso di decidere sulle verifiche (di base titolare, amministratori e property manager). Compare un elemento quando l'ospite chiede una persona, quando il controllo automatico non è sicuro, o quando le impostazioni dell'organizzazione prevedono sempre una persona. Se non usi questa verifica, la coda è vuota («Nessuna verifica in attesa»).

Per ogni caso vedi l'ospite, il soggiorno, «Perché è qui» e «Cosa ha rilevato il controllo automatico» (documento, ripresa dal vivo, qualità della foto, confronto del volto…), con i tentativi. In alto, i numeri degli ultimi 30 giorni. Un badge «Soglie provvisorie» ti dice di considerare provvisorio l'esito automatico.

Azioni:
- **«Confronta le foto»** (se è attiva la revisione con le foto): apre la foto del documento accanto ai selfie conservati perché il controllo automatico non bastava. Da lì scegli «Accetta», «Rifiuta» (con il motivo: l'ospite non riceve il codice di accesso) o «Richiedi una nuova foto». Dopo la scelta le foto vengono cancellate, e comunque entro 48 ore; ogni apertura resta nel registro attività. Lo stesso pulsante è nella scheda «Check-in online» della prenotazione.
- **«Videochiamata»**: incolla il link di una riunione (deve cominciare con `https://`); lo mandiamo all'ospite per email e **non resta nella scheda della prenotazione**.
- **«Registra la decisione»**: «Approva la verifica» (l'ospite riceve per email il codice di accesso della struttura, se ne ha uno) oppure «Non verificato» (serve un motivo; il check-in si chiude, l'ospite non può riprovare e non viene inviato nessun codice).
- **«Richiedi una nuova foto»**: l'ospite riceve un nuovo link.
- **«Rifiuta il check-in»**.

Le decisioni restano nel registro delle verifiche. Vedi anche [[ospiti-checkin]] e [[cin-identificazione-ticino]].

### Notifiche
- Nel menu **Affitti brevi**, il numero accanto a **Prenotazioni** indica le richieste da confermare, quello accanto a **Messaggi** i messaggi da leggere e quello accanto a **Incassi** i pagamenti da incassare. I numeri scompaiono quando il conteggio arriva a zero.
- **Campanella.** È l'icona «Notifiche» in alto a destra: il numero ti dice quante non hai ancora letto. Aprila: le notifiche sono divise per giorno, quelle nuove hanno il segno «Da leggere». Toccandone una si apre la pagina collegata e la notifica risulta letta. «Segna tutte come lette» le azzera; «Mostra altre» carica le più vecchie. Se non c'è niente: «Nessuna notifica. Quando un ospite scrive o c'è qualcosa da fare, lo trovi qui.»
- **Aggiornamenti in tempo reale.** La campanella e le pagine collegate (per esempio **Da fare**) si aggiornano da sole, senza ricaricare. Se la connessione in tempo reale si interrompe, il numero continua ad aggiornarsi a intervalli.
- **Messaggio a comparsa.** Quando arriva una notifica e la campanella è chiusa, compare per circa 8 secondi un messaggio in un angolo con il testo e «Apri».
- **Avvisi in primo piano.** Per ciò che non può aspettare (per esempio Alloggiati Web o ISTAT in scadenza, check-in o check-out da chiudere, sincronizzazione di un canale non riuscita) compare un avviso **alla volta** sopra la pagina, in basso a destra (su telefono sopra la barra in basso). Ha tre scelte: **«Fallo ora»** (apre la prenotazione o l'immobile), **«Ricordamelo più tardi»** (scegli «Tra 15 minuti», «Tra 1 ora», «Tra 4 ore» o «Domani alle 9:00»; le scelte oltre la scadenza non sono disponibili) e **«Ignora»**. Gli avvisi aspettano mentre hai aperta una procedura guidata e compaiono quando la chiudi.

Che cosa ti notifica CasaZen, in sintesi:
- **Ospiti e prenotazioni**: nuova prenotazione, messaggio di un ospite, check-in completato, dati ospite mancanti, richiesta o modifica dal portale ospiti, recensione ricevuta.
- **Adempimenti**: Alloggiati Web in scadenza, scaduto o non riuscito; notifica all'autorità in Svizzera e in Ticino da fare o scaduta; imposta di soggiorno pagata online.
- **Servizi e fornitori**: richiesta presa in carico, iniziata, completata, rifiutata, preventivo, orario proposto, pagamento ricevuto.
- **Documenti fiscali, dominio e supporto**: documento emesso, fattura scartata dallo SDI, dominio verificato, richiesta «Fallo per me» presa in carico o chiusa.
- **Identità**: verifica che aspetta una persona.

**Le preferenze** (quali eventi ti avvisano e per quali canali, e le ore di silenzio) le imposti da **Profilo › Notifiche**: vedi [[account-team-piano#impostare-le-preferenze-di-notifica]]. Le notifiche non compaiono nell'ambiente dimostrativo.

### Chiedi a CasaZen
**Chiedi a CasaZen** è il pulsante con le scintille accanto a «Cerca» (su schermi stretti resta solo l'icona). Apre una finestra con il campo «Chiedi come fare una cosa o cerca una pagina». Non ti rimanda al manuale: per leggerlo usa la ricerca del pannello **Guida** ([[per-iniziare]]).

**Cosa sa fare:**
- **Dirti dove si fa una cosa e portarti lì**: chiedi, per esempio, «come imposto le istruzioni di arrivo?». Risponde con una breve spiegazione, il percorso nel menu (qui «Impostazioni › Portale ospiti › Guida della casa › Come arrivare») e un pulsante che apre quel punto, già sull'immobile giusto se lo stai guardando o se sei su una sua prenotazione. Gli argomenti che conosce così sono:
  - portale ospiti (servono il portale attivo e il permesso di gestirlo): istruzioni di arrivo, presentazione della casa, istruzioni di partenza, parcheggio, consigli sulla zona, codici di accesso e Wi-Fi, guida della casa, extra dell'host e risposte automatiche della chat;
  - immobili: regole della casa e testi dell'annuncio (servono i permessi per modificare gli immobili), prezzi (chi può modificare gli immobili va al passo «Prezzi», chi può solo consultarli alla sezione dei prezzi dell'immobile), calendari iCal, foto, CIN;
  - il resto dell'app: Alloggiati e ISTAT, imposta di soggiorno, incassi online con Stripe Connect, contratti degli affitti lunghi, interventi dei fornitori, recensioni.

  Ogni risposta dice anche cosa CasaZen non fa (per esempio che non invia da sola le schedine alla Questura, non paga l'imposta di soggiorno e non registra i contratti). Se un argomento riguarda un immobile e non ne stai guardando nessuno, il pulsante diventa «Scegli l'immobile» e apre l'elenco degli immobili. Per le altre domande ti mostra le pagine che corrispondono, ciascuna con il suo posto nel menu («Nel menu: …»).
- **Affidare un lavoro (su attivazione)**: scrivi per esempio «automatizza le pulizie» o «fai rispondere l'AI agli ospiti» e si apre la stessa procedura del Cruscotto, già compilata. Se la richiesta riguarda più lavori ti chiede quale. Se descrivi una routine tua, prepara i passi dal tuo testo. Attivi sempre tu, con **Attiva**. Se «Affida un lavoro» è attivo, anche una domanda a cui nessuna pagina risponde passa a quella conversazione: cerca la risposta nella guida e usa il credito AI.
- **Preparare un testo al posto tuo**: per questi argomenti ti chiede se vuoi che lo prepari lui (per esempio «Vuoi che provi a prepararle io? Te le mostro prima di salvarle.»):
  - **sezioni della guida della casa**: istruzioni di arrivo, presentazione della casa, istruzioni di partenza, parcheggio e consigli sulla zona;
  - **risposte automatiche della chat**: prepara insieme i testi «Orari di check-in» e «Orari di check-out» della guida della casa, che la chat usa per rispondere. Partono solo se le risposte automatiche sono attive al passo «Chat» del portale ospiti: Chiedi a CasaZen non le attiva;
  - **extra per gli ospiti**: propone fino a tre extra adatti all'immobile (per esempio check-in anticipato o check-out posticipato) con un prezzo indicativo. Li salva **non pubblicati** e con approvazione richiesta: gli ospiti non li vedono finché non controlli prezzi e dettagli e li pubblichi dagli extra dell'host;
  - **regole della casa**: scrive il testo di «Altre regole» partendo da quello che hai già scelto nel passo «Regole» (fumo, animali, feste, bambini, ore di silenzio, orari);
  - **titolo e descrizione dell'annuncio**: li scrive dai dati dell'immobile, senza guardare le foto, e li salva in italiano; le altre lingue restano come sono.

  Questa possibilità c'è solo se è attiva per la tua installazione e se puoi modificare gli immobili; per guida, chat ed extra serve anche poter gestire il portale ospiti.
  - Se hai aperto Chiedi a CasaZen da un immobile o da una sua prenotazione lavora su quell'immobile; altrimenti ti chiede «Per quale immobile vuoi preparare…».
  - Ti mostra la bozza e da dove viene (scritta con l'AI dai dati dell'immobile, composta dai soli dati dell'immobile, o da fonti pubbliche sulla zona). Se il campo ha già un testo, «Sostituisce il testo attuale: mostralo» te lo fa rileggere.
  - **«Approva e salva»** la salva su quell'immobile e cambia solo i campi della bozza: la sezione della guida della casa, le regole della casa, il titolo e la descrizione, oppure aggiunge gli extra non pubblicati. Poi il pulsante sotto il messaggio ti porta a controllare. Se hai aperto la configurazione o la modifica di quell'immobile, i testi approvati compaiono anche nel modulo, così il suo salvataggio non rimette quelli di prima.
  - Gli extra si salvano uno alla volta: se il salvataggio si ferma a metà, quelli già salvati sono segnati «Già salvato, non pubblicato» e restano tra gli extra dell'host anche se poi premi «Non va bene».
  - **«Non va bene»** ti chiede «Vuoi che riprovi?»: puoi scrivere cosa cambiare in «Cosa devo cambiare? (facoltativo)» e premere «Riprova», oppure premere «Preferisco farlo io» per aprire la pagina e farlo a mano.
  - Codici di accesso, istruzioni per entrare e password del Wi-Fi non li prepara mai: ti dice dove inserirli.
- **Preparare le istruzioni di arrivo da una prenotazione**: nella scheda «Check-in online» del dettaglio di una prenotazione, «Prepara le istruzioni di arrivo» apre Chiedi a CasaZen sull'immobile della prenotazione e prepara subito la bozza da approvare. Il pulsante c'è solo quando Chiedi a CasaZen può preparare le bozze.
- **Aprire una pagina per nome**: scrivi «apri i messaggi» o solo il nome. Trova solo le pagine che **puoi aprire** (permessi, piano e funzioni attive).
- **Trovare una prenotazione**: scrivi «prenotazione Rossi» o il codice. Se ce n'è una sola, la apre; altrimenti ne mostra fino a sei e «Cerca nell'elenco prenotazioni».
- **Dirti le attività aperte**: «cose da fare» risponde «Ci sono N attività aperte» (o «Tutto in regola. Nessuna attività aperta.»), propone le prime cinque con il pulsante per aprirle e il collegamento a **Da fare**.
- **Portarti alla pagina giusta**: «report alloggiati» (o «ricevute alloggiati») apre l'**Archivio delle prove**, mentre «come funziona Alloggiati?» ti spiega cosa fa CasaZen e dove; «fatture di ottobre» apre **Documenti fiscali** già filtrati sul mese (e sulle fatture); «impostazioni» apre le impostazioni dell'organizzazione; «crea una routine per le pulizie» apre **Routine AI** (nei modelli o in creazione, secondo le parole usate).
- **Trovare i check-in incompleti di oggi**: la domanda suggerita «Quali arrivi di oggi hanno il check-in incompleto?» (pulsante «Chiedi quali check-in mancano oggi») elenca gli arrivi del giorno (ora di Roma), per «Tutti gli immobili assegnati» o per l'immobile selezionato, con lo stato del link («Link da inviare», «Link inviato · dati in attesa», «Link scaduto», «Compilazione in corso», «Modulo inviato · dati ospiti incompleti»). Scegli una prenotazione con «Apri prenotazione» per verificarla.
- **Preparare un invito**: «voglio invitare Marta come manager» (anche con l'email, e con «come amministratore», «come collaboratore» o «come commercialista») apre il modulo «Invita un utente» già compilato con nome, email, ruolo e area. Se indichi un'altra organizzazione ti dice qual è quella attiva. L'invio lo confermi tu e serve poter gestire le persone.

**Cosa non fa:**
- **Non salva nulla senza di te.** Salva solo la bozza che hai approvato con «Approva e salva». Non pubblica gli extra, non attiva le risposte automatiche, non invia messaggi, non registra pagamenti, non cambia prenotazioni.
- **Non è una chat libera**: se non capisce dice «Non ho trovato una risposta. Prova con altre parole…» e non inventa risposte.
- Non ti mostra ciò a cui non hai accesso: ti dice «Questa funzione non è disponibile per il tuo profilo».

**Riservatezza.**
- Legge solo con i **tuoi permessi** e solo gli immobili che ti sono assegnati.
- Molte richieste le capisce CasaZen stesso, nel tuo browser. Se non riesce, il **testo che hai scritto (al massimo 200 caratteri)** e l'elenco degli argomenti che puoi aprire possono essere mandati al servizio di intelligenza artificiale di CasaZen **solo per capire di cosa parli**. Il servizio restituisce soltanto il tipo di richiesta (per esempio «argomento», «pagina» o «prenotazione») e una parola chiave. Per questo non scrivere nel campo dati sensibili (documenti, carte, password).
- Per preparare una bozza il servizio AI riceve solo dati generali dell'immobile (tipo di alloggio, zona, piano, orari di check-in e check-out, dotazioni e regole) e ciò che scrivi in «Cosa devo cambiare?»: non il nome, l'indirizzo, i codici o i testi già scritti nella guida. I consigli sulla zona partono da fonti pubbliche sulla città dell'immobile. Se il servizio AI non è disponibile, la bozza è composta dai soli dati dell'immobile.
- Se il servizio AI non è disponibile, CasaZen cerca soltanto tra gli argomenti che conosce e i nomi delle pagine.
- Nell'ambiente dimostrativo i dati sono di esempio («Dati dimostrativi») e non prepara bozze.

### Impostazioni AI
**Impostazioni › AI** raccoglie ciò che usa l'intelligenza artificiale. Serve poter modificare gli immobili. Trovi:
- **Routine AI** («Apri le routine», «Sfoglia i modelli»): «Organizza il lavoro sugli arrivi e le partenze. Scegli cosa avvia una routine, controlla le azioni e provala prima di attivarla». Esempio: «Al check-out › Richiedi la pulizia dell'immobile». Se il tuo piano non include il modulo, vedi «Il modulo non è attivo per la tua organizzazione» e, per l'amministratore, «Gestisci piano e moduli». Vedi [[routine-ai-crm]].
- **Assistente** («Rivedi le regole per le risposte agli ospiti», «Apri le impostazioni»): compare solo se l'assistente per i messaggi è attivo per te (su attivazione).
- **Confronto del volto con il documento**. Se il servizio è attivo e l’ospite acconsente, il sistema confronta il selfie con la foto del documento. Se disattivi il confronto, la verifica spetta a una persona. Imposta la «Soglia di accettazione» e i «Tentativi dell’ospite» (da 1 a 5). Sotto la soglia o esauriti i tentativi interviene un operatore. Salva le modifiche per applicarle alla tua organizzazione. Per abilitare l’approvazione automatica vedi [[ospiti-checkin#attivare-la-verifica-automatica-dell-identita]].
- Le impostazioni del fornitore AI e dei modelli sono della piattaforma e le gestisce il personale CasaZen: non le vedi.

> **Nota:** un testo scritto dall'AI è sempre una **bozza da rivedere**: dove lo vedi trovi l'etichetta «Contenuto generato con AI».

### Assistente per i messaggi (su attivazione)
Se è attivo, prepara **solo bozze** di risposta ai messaggi degli ospiti. **Nessun messaggio parte senza la tua approvazione** e gli ospiti non vengono avvisati che la bozza l'ha scritta l'assistente. Le bozze arrivano in **Da approvare** come «Bozza di messaggio» (con «Generato da AI» e l'affidabilità); le trovi anche nella conversazione, con «Approva e invia», «Modifica» e «Rifiuta».

In **Impostazioni › AI › Assistente** hai tre sezioni:
- **Regole**: «Assistente acceso», «Tono», «Lingue», «Orari» (le ore in cui prepara le bozze), «Firma» (al massimo 300 caratteri), «Argomenti su cui l'assistente può rispondere» e «Argomenti vietati». Se un argomento è vietato o non consentito l'assistente non scrive e crea un'attività in **Da fare**. Le regole le cambia solo l'amministratore dell'organizzazione. Nella stessa scheda trovi **Le tue risposte**: informazioni, domande frequenti e regole che scrivi tu («Aggiungi una risposta», da 1 a 1000 caratteri, in una lingua o in qualsiasi lingua). L'assistente le usa per scrivere le bozze; quelle «Spente» restano ma non vengono usate. «Informazioni che mancano» elenca gli argomenti su cui non c'è nulla. L'assistente **non legge mai i codici di accesso dell'immobile** (serrature, cassetta delle chiavi).
- **Immobili**: le stesse scelte per un singolo immobile (o «segue di nuovo l'organizzazione»).
- **Situazioni**: per ogni situazione (Wi-Fi, Come arrivare, Parcheggio, Animali, Reclamo, Cancellazione o rimborso…) scegli «Prepara una bozza» oppure «Decide una persona» (l'assistente non scrive e ti crea un'attività in Da fare).

Per modificare immobili e situazioni serve poter modificare gli immobili; senza il permesso puoi solo leggere.

Una bozza può non arrivare perché: l'assistente è spento, il messaggio è troppo vecchio, hai già risposto, l'ospite ha scritto di nuovo, l'annuncio non è confermato o il collegamento con i canali non è attivo. La conversazione ti dice il motivo («Apri le impostazioni dell'assistente» o «Apri le attività da fare»).

## Come fare

### Leggere il Cruscotto ogni giorno
1. Apri **Affitti brevi › Cruscotto** (su telefono è la prima voce della barra in basso).
2. Leggi la riga sotto il titolo: ti dice cosa c'è oggi.
3. In «Oggi» controlla arrivi e partenze. Se trovi «Check-in da completare», premi «Apri check-in». La stessa attività torna tra le priorità quando nascondi gli arrivi. Le verifiche di identità da decidere restano separate.
4. In «Da fare» premi il pulsante della prima riga, oppure «Vedi tutte».
5. Se serve, apri «I numeri essenziali».

### Sapere cosa fare oggi
Vale quando «Da fare oggi» è attivo sul Cruscotto.
1. Apri **Affitti brevi › Cruscotto** e parti dalla prima voce: è la più urgente.
2. Premi il suo pulsante: si apre il punto esatto dove si fa. Per le pulizie «Assegna» apre la richiesta di pulizia già compilata con il soggiorno o, se attivo, il riquadro con i fornitori.
3. Se vuoi capire meglio di cosa si tratta, tocca la voce e leggi il dettaglio.
4. Quando l'elenco è vuoto, guarda «In attesa nelle altre pagine» e le attività più avanti.

### Fare un lavoro senza lasciare il Cruscotto
Vale quando le schede di oggi sono attive sul Cruscotto.
1. Premi il pulsante della scheda: il lavoro si apre di lato (dal basso sul telefono), con i dati già inseriti e il campo che manca in evidenza.
2. Completa ciò che manca e premi il pulsante in fondo. Se il salvataggio non riesce, il motivo compare lì e quello che hai scritto resta.
3. Dopo il salvataggio puoi passare subito al lavoro successivo.

Si aprono così, tra gli altri: chi pulisce, lo spostamento o l'annullamento di una pulizia, il conto di un intervento, i saldi e i pagamenti falliti, le fatture e le autofatture, gli annunci rifiutati, gli immobili importati, il CIN, i calendari iCal fermi, due prenotazioni sulle stesse notti, i documenti e i soggiorni dei proprietari. Prima di emettere un documento leggi l'avviso: dopo l'emissione non si modifica più.

### Far fare un lavoro all'AI o a CasaZen
Vale quando le schede di oggi sono attive sul Cruscotto.
1. Premi **Falla fare all'AI** o **Automatizza** su una scheda, il pulsante **Automatizza** in alto, oppure scrivilo a **Chiedi a CasaZen**.
2. Leggi «Quando», «Che cosa fa» e «Se non riesce». Per una routine tua scrivi cosa deve succedere e premi **Prepara i passi**, poi controllali.
3. Premi **Provala**: vedi cosa sarebbe successo con le ultime prenotazioni. Non parte nulla.
4. Scegli se farla lavorare davvero o tenerla in prova e premi **Attiva**.

### Chiedere una routine con parole tue
Vale quando la richiesta a parole è attiva. Senza, premi **Prepara i passi** e scegli i passi dagli elenchi.
1. Scrivi cosa vuoi in **Crea la tua routine** o a **Chiedi a CasaZen**, per esempio «Manda il link del portale ospiti dopo la conferma della prenotazione».
2. CasaZen ti propone la routine intera: quando parte, per quali prenotazioni, che cosa fa e il testo del messaggio. Con **Cambia il testo** lo correggi.
3. Se manca qualcosa ti fa una domanda. Scegli una risposta o scrivila con parole tue. Per cambiare la proposta scrivi in «Vuoi cambiare qualcosa?».
4. Se una parte non si può automatizzare la trovi in «Resta a te». Se non si può fare nulla leggi «Questo non posso farlo» e, quando c'è, quello che CasaZen può fare al suo posto.
5. Premi **Provala**, poi **Attiva**. Il messaggio nuovo resta tra i tuoi modelli solo se attivi la routine.

Se scrivi «Ho troppe attività da fare, possiamo automatizzarne qualcuna?» vedi le attività tornate più spesso negli ultimi 30 giorni. Con **Affidala** apri l'automazione adatta; quelle con «Resta a te» non si possono affidare.

**Un caso intero.** Se è attivo il cambio di soggiorno automatico, puoi descrivere tutto il caso: «Se un ospite vuole aggiungere una notte, controlla se è libera, mandagli il prezzo e quando accetta allunga il soggiorno». Funziona così:
1. L'ospite chiede il cambio dal portale ospiti. Il portale controlla il planning e mostra il nuovo prezzo.
2. Quando l'ospite accetta, la routine controlla di nuovo date e prezzo e cambia il soggiorno. L'ospite riceve l'e-mail e, se c'è una differenza da pagare, il link.
3. La routine agisce solo entro i limiti che leggi nella proposta: tipo di cambio (notti in più, notti in meno, date diverse, numero di ospiti), notti in più al massimo e quanto può scendere il prezzo. Se non dici nulla sul prezzo, un soggiorno che costa meno resta a te.
4. Fuori dai limiti, o se una notte non è più libera, la richiesta resta nella prenotazione e rispondi tu.

Vale per le prenotazioni dirette confermate, prima dell'arrivo. Le prenotazioni dei portali si cambiano sul portale. Per creare, modificare o attivare questa routine serve anche il permesso di gestire i pagamenti.

**Fornitori, extra e pulizie in ritardo.** Se questi casi sono attivi, una routine può partire anche quando:
- un lavoro per un soggiorno è confermato con il fornitore, oppure il fornitore lo rifiuta o manda un preventivo;
- una pulizia doveva finire da più di un'ora e nessuno l'ha segnata come fatta;
- un ospite chiede un extra da approvare, oppure ha pagato il check-out posticipato.

Per esempio: «Se un fornitore rifiuta un lavoro, avvisa il team e aggiungi l'attività di trovarne un altro». La routine avvisa e aggiunge attività. Accettare un preventivo, scegliere un altro fornitore e approvare un extra resta a te. Con una pulizia in ritardo la routine non scrive all'ospite, perché la prenotazione è di chi è già partito.

> **Attenzione:** una routine non può pagare i fornitori. CasaZen te lo dice e ti propone un'alternativa.

### Far chiedere a CasaZen saldi e documenti
1. Apri **Automatizza** e scegli «Chiedi i saldi», «Ricorda i documenti» o «Rinnova i documenti».
2. Scegli quanti giorni prima e, se serve, per quali case o proprietari. Premi **Provala**: vedi a chi avrebbe scritto e a chi no, con il motivo.
3. Scegli **In automatico** oppure la modalità più prudente e premi **Attiva**. Se sei partito da una scheda puoi farla subito: alla fine leggi che cosa è successo davvero.
4. CasaZen scrive una volta sola, tra le 9 e le 20. Chi ha già pagato o già mandato i documenti non riceve nulla. Se non arriva risposta, l'attività torna nel Cruscotto.
5. Per cambiarla o spegnerla riapri la stessa procedura da **Automatizza** e premi **Spegni**.

### Far valutare le richieste di prenotazione
1. Apri **Automatizza** e scegli «Valuta le richieste». Serve l'AI operativa.
2. Con **Prepara, decido io** trovi il consiglio con il motivo e una risposta da rileggere. Accetti o rifiuti sempre tu.
3. Con **Accetta da sola** CasaZen accetta solo se le date sono libere, il prezzo è quello di listino e il voto dell'ospite è almeno 4. Il voto viene dalle recensioni che hai già dato a quell'ospite: se non ce ne sono, decidi tu. Non rifiuta mai da sola.
4. Un'ora prima della scadenza arriva un avviso sul telefono.

### Cambiare periodo e immobile
1. Per l'immobile usa «Filtri della Home › Immobile» (compare se ne hai più di uno).
2. Per il periodo apri «I numeri essenziali» e scegli in «Periodo dei numeri».
3. «Azzera filtri» riporta tutto come prima.

### Lavorare con «Da fare»
1. Apri **Cruscotto › Da fare**.
2. Leggi la prima voce e premi «Fallo ora»: si apre la procedura giusta.
3. Se l'hai già risolta fuori da CasaZen, premi «Segna come fatto» e conferma.
4. Per cercare una cosa precisa usa i filtri «Filtra per tipo» e «Filtra per immobile».

Se non c'è niente, vedi «Non c'è niente da fare». Se le attività non si caricano, premi «Riprova» (se compare) o ricarica la pagina.

### Approvare, modificare o rifiutare un elemento
1. Apri **Cruscotto › Da approvare**.
2. Leggi il contenuto, l'affidabilità e la scadenza.
3. Per cambiare il testo premi «Modifica», correggi e premi «Salva e approva» (o «Salva»). Per una campagna preparata nello studio dei contenuti, con lo studio attivo, premi «Modifica nello studio», correggi e premi «Salva»: poi la approvi dalla coda.
4. Per approvare premi «Approva» (o «Approva e invia» / «Approva e pubblica»).
5. Per rifiutare premi «Rifiuta», scrivi il motivo e conferma («Rifiuta elemento»).
6. Controlla il messaggio di esito: dice se il testo è partito, è in carico al tuo channel manager o se serve riprovare.

> **Attenzione:** una risposta a una recensione, una volta pubblicata, non si può ritirare. Rileggila prima.

### Registrare la decisione su una verifica
1. Apri **Adempimenti › Verifiche** e scegli il caso.
2. Leggi «Perché è qui» e i controlli automatici.
3. Se vuoi parlare con l'ospite premi «Videochiamata», incolla il link (`https://…`) e premi «Invia all'ospite».
4. Dopo il contatto premi «Registra la decisione»: «Approva la verifica» oppure «Non verificato» (con il motivo).

Alternativa: «Richiedi una nuova foto» o «Rifiuta il check-in» (chiude il check-in, l'ospite non può riprovare).

### Leggere le notifiche
1. Premi la campanella «Notifiche» in alto.
2. Tocca una notifica per aprire la pagina collegata: risulta letta.
3. Premi «Segna tutte come lette» per azzerarle.

### Rispondere a un avviso
1. Quando compare un avviso, premi «Fallo ora» per aprire la pagina collegata.
2. Se non puoi adesso premi «Ricordamelo più tardi» e scegli quando.
3. Premi «Ignora» solo se l'avviso non ti serve.

### Chiedere a CasaZen
1. Premi «Chiedi a CasaZen» in alto, accanto a «Cerca». In Amministrazione trovi i collegamenti ai dati di fatturazione, agli inviti e al piano se il tuo profilo può aprirli.
2. Scrivi cosa vuoi fare («come imposto le istruzioni di arrivo?»), una pagina («impostazioni») o una prenotazione («prenotazione Rossi») e premi «Chiedi».
3. Leggi la risposta e premi il pulsante che ti porta al punto giusto.

**Trovare i check-in incompleti di oggi**
1. Apri «Chiedi a CasaZen» e premi «Chiedi quali check-in mancano oggi» (o scrivi la domanda).
2. Leggi l'elenco: per ogni arrivo vedi lo stato del link.
3. Premi «Apri prenotazione» per completare. Se la fonte è parziale ti avvisa e puoi aprire gli arrivi di oggi.

**Farsi preparare un testo o degli extra**
1. Chiedi, per esempio, «come imposto le istruzioni di arrivo?», «come scrivo le regole della casa?», «come imposto le risposte automatiche?» o «voglio offrire servizi extra agli ospiti», oppure apri la prenotazione e, nella scheda «Check-in online», premi «Prepara le istruzioni di arrivo».
2. Premi «Sì, prepara una bozza» e, se te lo chiede, scegli l'immobile.
3. Leggi la bozza e premi «Approva e salva». Se non va bene premi «Non va bene», scrivi cosa cambiare e premi «Riprova», oppure «Preferisco farlo io».
4. Per gli extra: apri gli extra dell'host, controlla i prezzi e pubblicali. Per le risposte della chat: controlla che le risposte automatiche siano attive al passo «Chat».
4. Premi «Apri la guida della casa» per controllarla.

Se non vedi modelli: «L'organizzazione non ha modelli attivi. Puoi scrivere il messaggio nella prenotazione». Se manca la conversazione: «Per questa prenotazione non è disponibile una conversazione per i modelli».

### Controllare le impostazioni AI
1. Apri **Impostazioni › AI**.
2. Per le routine premi «Apri le routine» o «Sfoglia i modelli», scegli, controlla le azioni e provale prima di attivarle.
3. Per l'assistente dei messaggi premi «Apri le impostazioni» (se è attivo).
4. Per il confronto del volto accendilo o spegnilo e regola soglia e tentativi, poi salva.

### Regolare l'assistente dei messaggi
1. Apri **Impostazioni › AI › Assistente › Regole**.
2. Accendi «Assistente acceso», scegli «Tono», «Lingue», «Orari» e «Firma».
3. Scegli gli argomenti consentiti e quelli vietati.
4. Premi «Salva le regole». Poi, in **Situazioni**, decidi per ognuna se prepara una bozza o decide una persona.

## Flussi completi

### Flusso: dal messaggio di un ospite alla risposta approvata
1. **L'ospite** scrive su un canale o sul sito.
2. **CasaZen** ti avvisa (campanella e, se l'hai chiesto, email o telefono: [[account-team-piano#impostare-le-preferenze-di-notifica]]).
3. **L'assistente** (se attivo) prepara una bozza o crea un'attività in **Da fare**.
4. **Tu** apri **Da approvare**, controlli, modifichi se serve e premi «Approva e invia».
5. **CasaZen** manda il messaggio e lo segna come inviato, oppure lo passa al tuo channel manager.
6. La conversazione resta in [[messaggi-recensioni]].

### Flusso: una scadenza di legge
1. **CasaZen** crea una voce in **Da fare** (per esempio «Alloggiati Web da inviare») e un avviso in primo piano.
2. **Tu** premi «Fallo ora»: si apre la procedura ([[alloggiati-istat]]).
3. **Tu** completi e confermi.
4. **CasaZen** chiude la voce quando l'adempimento risulta fatto; se l'hai chiusa tu con «Segna come fatto» senza risolvere, potrebbe riproporla.

### Flusso: verifica dell'identità di un ospite
1. **L'ospite** completa il check-in e carica documento e selfie.
2. **CasaZen** fa il controllo automatico (se acceso) e, se non è sicuro o l'ospite lo chiede, mette il caso in **Verifiche** e ti avvisa.
3. **Tu** apri il caso, parli con l'ospite se serve e registri la decisione.
4. **CasaZen** manda all'ospite il codice di accesso (se c'è) o chiude il check-in.

## Regole e limiti
- Cruscotto e «Da fare» mostrano solo gli immobili che ti sono assegnati.
- «Da fare» si apre con il permesso di leggere gli immobili; «Da approvare» con quello di decidere le approvazioni o gestire il marketing; «Verifiche» con quello di decidere sulle verifiche.
- Un messaggio da approvare non può essere vuoto né superare 2000 caratteri. Il motivo di un rifiuto è obbligatorio e viene registrato.
- Una risposta a una recensione pubblicata non si può ritirare.
- «Segna come fatto» non risolve il problema: CasaZen può riproporre l'attività.
- Il link di videochiamata deve cominciare con `https://`, non contenere spazi né password e non superare 500 caratteri.
- Gli avvisi in primo piano compaiono uno alla volta e non durante una procedura guidata. Le scelte di rinvio oltre la scadenza non sono disponibili.
- Le scadenze di legge nelle notifiche non si possono spegnere del tutto.
- «Chiedi a CasaZen» salva soltanto la sezione della guida della casa che approvi; il testo che scrivi (al massimo 200 caratteri, 500 quando puoi chiedere una routine a parole) può essere analizzato dal servizio AI solo quando le regole interne non lo capiscono. Le richieste di una routine vanno sempre al servizio AI, senza email e numeri di telefono.
- L'assistente dei messaggi prepara **solo bozze** e la firma è lunga al massimo 300 caratteri.

## Domande frequenti

### Non vedo la scheda «Da approvare» o la scheda «Verifiche» di Adempimenti.
Compaiono solo se il tuo ruolo permette di decidere su quelle cose. Chiedi a un amministratore ([[account-team-piano]]).

### Ho premuto «Ignora» su un avviso. L'ho perso?
No: la voce resta in **Da fare** finché la cosa non è risolta.

### La campanella non si aggiorna.
Di solito si aggiorna da sola. Se la connessione in tempo reale si interrompe, il numero si aggiorna comunque a intervalli; ricarica la pagina se serve.

### «Chiedi a CasaZen» può modificare una prenotazione?
No. Spiega dove si fa una cosa, apre pagine, trova prenotazioni e prepara testi. L'unica cosa che salva è una sezione della guida della casa, e solo dopo che hai premuto «Approva e salva».

### Perché «Chiedi a CasaZen» non mi propone di preparare la bozza?
Lo fa solo per le sezioni della guida della casa che sa scrivere (istruzioni di arrivo, presentazione della casa, partenza, parcheggio, consigli sulla zona), se la funzione è attiva per la tua installazione e se puoi modificare gli immobili e gestire il portale ospiti. Negli altri casi ti dice dove farlo e ti porta lì.

### Gli ospiti sanno che la bozza l'ha scritta l'assistente?
No: l'avviso resta dentro CasaZen. Per questo rileggi sempre il testo prima di approvarlo.

### Perché «Da fare» mostra solo le prime attività?
Se l'elenco è molto lungo mostra le più urgenti: risolvile e le altre compaiono.

## Glossario
- **Cruscotto**: la pagina iniziale di Affitti brevi.
- **Da fare**: elenco delle attività che aspettano te.
- **Da approvare**: coda delle azioni che partono solo dopo il tuo sì.
- **Verifica**: controllo dell'identità di un ospite fatto da una persona.
- **Avviso in primo piano**: avviso a comparsa per le scadenze.
- **Bozza**: testo proposto che non parte finché non lo approvi.

## Vedi anche
- [[per-iniziare]]: menu, «Cerca» e Guida.
- [[account-team-piano]]: preferenze di notifica, persone e ruoli.
- [[prenotazioni]]: dettaglio, calendario e check-in.
- [[messaggi-recensioni]]: conversazioni con gli ospiti e recensioni.
- [[routine-ai-crm]]: routine AI e campagne.
- [[alloggiati-istat]]: scadenze di legge.
