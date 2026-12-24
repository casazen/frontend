# AGENTS.md — CasaZen webapp (frontend)

> Verificato il 2026-11-27 su `develop@498fb224`. Letto da tutti gli agenti (Claude Code tramite `CLAUDE.md`, Cursor, Codex).
> **Questo repository è PUBBLICO** (`casazen/frontend`): niente segreti, niente documenti riservati (business plan, listino, pareri legali o fiscali, dati personali o di clienti). Le variabili `VITE_*` finiscono nel bundle del browser: mai segreti.

## Spirito critico sulle richieste

Vale per ogni richiesta dell'utente, anche quando è formulata come un ordine.

1. **Prima verifica, poi esegui.** Controlla le premesse della richiesta su codice, test, dati e documenti. Se una premessa è falsa, dillo subito con la prova (file, riga, risultato).
2. **Non dare ragione per cortesia.** Se la richiesta è sbagliata, rischiosa, inutile o già soddisfatta, oppure se esiste una strada più semplice, dillo prima di scrivere codice, con il motivo e una raccomandazione.
3. **Fermati solo quando serve.** Se il problema può causare danni, è difficile da annullare o cambia il risultato atteso, chiedi prima di procedere. Se è secondario, segnalalo in una riga e procedi.
4. **Non inventare obiezioni.** Se dopo la verifica la richiesta è corretta, eseguila senza riserve di circostanza. Se l'utente conferma dopo aver letto l'obiezione, la decisione è sua: non riaprirla senza fatti nuovi.
5. **Cambia parere solo davanti a fatti o argomenti**, non perché l'utente insiste. Distingui ciò che hai verificato da ciò che supponi.

## Console staff e fatturazione CasaZen

- La console staff è riservata al super admin della piattaforma. Separa i documenti emessi da CasaZen dalle attività e dalle fatture dei workspace cliente.
- Per le fatture elettroniche di CasaZen usa **Openapi Invoice Italia**. Verifica il contratto su [Openapi](https://console.openapi.com/oas/it/invoice.openapi.json). In dev usa esclusivamente la sandbox. Tieni dati di prova e destinatari fiscali reali separati.
- Per Host, PM e fornitori usa il canale separato **Openapi Invoice Italia** in **Impostazioni staff → Servizio fatturazione elettronica**. Mantieni credenziali cifrate e separate da quelle per le fatture di CasaZen. Verifica modulo pagato, delega e attivazione per ciascuna partita IVA. L’onboarding fornitore consente di proseguire senza acquistare. Free e Smart includono l’export XML. Business e Pro includono il pannello nel canone, senza addebitare in aggiunta il modulo di Host e PM. Senza modulo attivo lascia l’esportazione degli XML disponibili e proteggi le azioni a pagamento anche nelle API. Verifica il listino aggiornato e distingui il deposito a norma dall’archivio dei file.
- Le configurazioni seguono la sezione «Impostazioni: un unico centro di configurazione». Per la piattaforma usa **Impostazioni → Fatturazione CasaZen** per emittente, serie, IVA, credenziali, verifiche del canale, interruttore degli invii e conservazione. Mantieni credenziali cifrate sul server, senza mai restituire il valore salvato.
- Quando intervieni su pannelli e moduli, usa UI UX Pro Max in continuità con i componenti CasaZen. Verifica tastiera, schermi stretti, errori inline e conferma delle operazioni fiscali. Aggiorna guida, documentazione tecnica e test insieme al codice.

## Il progetto in breve

Webapp React per immobili, prenotazioni, ospiti, adempimenti, affitti lunghi e richieste ai fornitori; contiene anche il sito pubblico/vetrina (prerender), le pagine di prenotazione diretta, il portale ospite e il plugin WordPress (`integrations/wordpress/casazen/`). Backend: `casazen/backend` (API .NET, pubblico); app mobile: `casazen/mobile` (privato). Stack: React 19, TypeScript 5.9, Vite 8, React Router 7, TanStack Query 5, Zustand 5, Tailwind 4, Radix UI, Auth0, i18next, Vitest, Playwright (versioni esatte in `package.json`).

## Struttura

| Percorso | Responsabilità |
|---|---|
| `src/routes/`, `src/config/route-manifest.ts` | albero router, redirect, pagine pubbliche e protette; pagine operative con permessi, flag e navigazione |
| `src/components/auth/`, `src/components/layout/` | login, onboarding e guard delle aree; shell condivisa (header, sidebar, barra mobile) |
| `src/features/` | pagine, componenti e modelli per dominio |
| `src/api/` | contratti HTTP per dominio; client condiviso `src/api/client.ts`, base URL e token in `src/lib/axios.ts` |
| `src/queries/` | query, mutazioni, invalidazione (TanStack Query) |
| `src/store/` | stato UI locale (Zustand) |
| `src/i18n/` | risorse italiano/inglese |
| `src/site/`, `src/embed/` | pagine pubbliche e sito degli host; widget incorporabile |
| `e2e/`, `src/**/__tests__` | Playwright e Vitest |

Le aree sono `short-rent`, `long-rent` (per ora solo uso interno, vedi «Impostazioni: un unico centro di configurazione»), `account` (amministrazione dell'organizzazione cliente), `supplier` e `admin` (console staff). `ProtectedRoute`, `OnboardingGuard` e `ContextRouteGuard` orientano l'interfaccia, ma **l'autorizzazione sui dati resta dell'API**: non aggirare i controlli nel client. La guida è una route `help` in ogni area.

Convenzioni: richieste solo tramite i moduli API (niente `fetch('/api/...')` nelle feature); dati server in TanStack Query e, dopo una mutazione, invalidare tutte le query interessate (anche le varianti filtrate); **ogni testo UI passa da i18next con chiavi identiche in italiano e inglese** (`src/i18n/locales/{it,en}.json`); date di soggiorno con `src/lib/stay-dates.ts`; HTML esterno solo con la sanitizzazione condivisa; controlli accessibili (focus visibile, etichette per le icone, layout mobile); nessun token o dato personale in console. Notifiche in tempo reale (SignalR `/hubs/notifications`) e avvisi popup: dettagli in `docs/03-documenti-ai/runbook/frontend/architecture.md`. Un flusso a passi nella shell usa `WizardShell` (o `useWizardOpenFlag`) perché gli avvisi aspettino.

## Impostazioni: un unico centro di configurazione

- **Impostazioni è l'unico punto da cui l'organizzazione configura tutto**: agenzia e team, immobili e annunci, canali, prezzi, ospiti e check-in, adempimenti, pagamenti, proprietari e rendicontazione, operatività, comunicazione e AI, sito, integrazioni. È una voce fissa della navigazione principale, raggiungibile da ogni area, non solo dal menu dell'avatar.
- Ogni impostazione ha **un solo indirizzo canonico** dentro Impostazioni. Le pagine operative (planner, prenotazioni, code, adempimenti, immobili) mostrano lo stato e un collegamento «Configura» a quell'indirizzo, senza una seconda copia del modulo. Le route storiche reindirizzano all'indirizzo canonico, così i link in email e notifiche continuano a funzionare.
- **Si configura solo ciò che è attivo** per l'organizzazione: piano e moduli commerciali (`useCommercialModule`), feature flag, contesti e permessi dell'utente. Una sezione non attiva non compare, oppure compare come non inclusa nel piano con il collegamento al piano, senza moduli modificabili. Le API applicano gli stessi controlli: il client orienta, non protegge.
- Le pagine che mostrano o gestiscono record (Persone, Ruoli, Accesso agli immobili, Immobili, Registro attività, Abbonamento CasaZen) stanno in **Amministrazione** (`/app/account`), non in Impostazioni. Proprietari, Fatture emesse e Chiusura mensile stanno negli affitti brevi (sezioni Immobili e Contabilità, `/app/short-rent/...`) con gli stessi permessi; i vecchi indirizzi `/app/account/...` reindirizzano lì. Impostazioni contiene solo configurazioni e rimanda a quelle pagine con un collegamento, senza duplicarle; i vecchi indirizzi `/app/settings/...` di queste pagine reindirizzano ad Amministrazione.
- Gli **affitti lunghi** (`long-rent`) sono per ora solo per uso interno: le loro impostazioni non compaiono alle organizzazioni clienti.
- Separa le **preferenze personali** (profilo, lingua, notifiche personali) dalle impostazioni dell'organizzazione, e l'**abbonamento CasaZen** dalla fatturazione verso i clienti dell'organizzazione.
- La ricerca nelle impostazioni trova anche i sinonimi usati dai gestionali di provenienza (per esempio «Campi aggiuntivi», «Invio schedine», «Distinte»).

## Avvio e controlli

Node.js 22 e npm (come in CI).

```bash
npm ci
npm run dev            # http://localhost:5173, richiede .env.local con VITE_API_BASE_URL (default API locale: porta 5000, suffisso /api), VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID, VITE_AUTH0_AUDIENCE
npm run dev:demo       # dati locali: non prova autenticazione, persistenza o integrazioni
npm run lint && npm run typecheck && npm test && npm run build
```

La build esegue TypeScript, bundle browser, bundle SSR del sito, prerender e widget incorporabile. Un test mirato: `npx vitest run percorso/al/test.test.tsx`. Se vedi HTML al posto di JSON controlla `VITE_API_BASE_URL`; un `401` indica sessione/audience/tenant, un `403` autorizzazioni o organizzazione. Le variabili di deploy sono nella checklist del backend (`docs/03-documenti-ai/runbook/backend/deploy-checklist.md`); `.env.example` e la checklist sono confrontati da un test.

## Test

| Comando | Cosa verifica |
|---|---|
| `npm test` | Vitest (unitari e di componente) |
| `npm run test:e2e` | Playwright demo/L2 con fixture: non prova il backend reale |
| `npm run test:e2e:local` | progetto `local` con API e autenticazione configurate |
| `npm run test:e2e:staging`, `…:staging-gj` | smoke e Golden Journey sullo staging (servono configurazione e credenziali; mai quelle di produzione) |
| `npm run test:e2e:embed` | widget incorporabile |

I flussi L3 su stack effimero (`e2e/gj-l3/`, `e2e/stack/up.sh`) hanno il runbook condiviso `docs/03-documenti-ai/runbook/backend/golden-journey-l3.md` (workspace). Uno smoke saltato non prova lo staging reale. Prima di unire: controlli richiesti verdi e nessun conflitto (workflow in `.github/workflows/`).

## Commenti nel codice

**Il codice funge da commento**: nomi chiari, funzioni piccole, tipi che dicono ciò che serve. Non si scrivono commenti che ripetono il nome, i parametri o ciò che il codice già dice, né JSDoc descrittivi, né «Arrange/Act/Assert», né intestazioni di sezione, né sigle di ticket o di requisiti (`US-…`, `SP-…`, `E05/F07`), né codice commentato. Un commento resta solo se spiega il **perché** di una logica applicativa non ovvia (regola di business, legale, fiscale o di conformità, invariante, vincolo di concorrenza o di ordine, stranezza di un sistema esterno, ragione di sicurezza): breve e nel punto in cui serve. Restano i commenti funzionali (`eslint-disable`, `@ts-expect-error`, `@vitest-environment`, riferimenti triple-slash, `@vite-ignore`), il commento dentro un blocco vuoto (`catch {}`: lo chiede la regola `no-empty`) e i `TODO`/`FIXME`.

## Guida utente

Ci sono due guide e **la stessa PR che cambia un flusso aggiorna entrambe**:

1. **Guida in-app** (dopo il login, **Guida** nell'intestazione, `/app/<area>/help`): componente `src/features/help/product-guide-page.tsx`; **i testi stanno solo** sotto `productGuide` in `src/i18n/locales/{it,en}.json` (nessuna seconda copia Markdown). Ogni sezione ha id stabile, titolo, parole chiave e passi ordinati (ancora `#guide-<id>`). Argomenti: primi passi, immobili, prenotazioni, calendari iCal, ospiti/privacy, Alloggiati/adempimenti, pagamenti/messaggi, organizzazione/permessi, contratti, fornitori, assistenza.
2. **Guida HTML** (sorgenti `guida/**`, pagine generate `public/guida/**`, comando `npm run guida:build`): creata nel ramo `docs/guida-utente-html`; se non è ancora in `develop` citala comunque nella PR.

Regole editoriali: (1) descrivi azioni e risultati disponibili nell'app, con i nomi delle schermate; (2) aggiorna entrambe le lingue mantenendo gli stessi id; (3) verifica i limiti contro codice e runbook (es.: iCal non è un channel manager completo; scaricare un contratto non è firmarlo o registrarlo; una prenotazione non è un pagamento riuscito; controlla lo stato attuale di Alloggiati e dei flag prima di scrivere «automatico»); (4) non presentare obiettivi del pilota o decisioni commerciali come funzioni consegnate e non pubblicare dati commerciali, volumi, credenziali o appunti di intervista; (5) non duplicare normative e istruzioni di infrastruttura: i dettagli operativi restano nei runbook; (6) non nominare mai il fornitore ConcordatoFacile né «partner» nei testi per gli utenti. La guida è contenuto statico del bundle: il login non la rende riservata, quindi **nessuna informazione confidenziale**.

## Design: il mockup è la fonte di verità

Il mockup CasaZen è la **Bibbia del design**, obbligatoria per tutti gli agenti. Copre stile, navigazione e menu, pagine, testi, stati ed errori di ogni area, su desktop (1440 px) e telefono (390 px). È diviso in tre canvas Claude privati, che si leggono dall'account del titolare con gli strumenti degli artefatti:

| Canvas | Aree | Indirizzo |
|---|---|---|
| Mockup principale | affitti brevi, Amministrazione, affitti lunghi, portale fornitori, portale proprietari, portale ospiti, componenti | <https://claude.ai/artifact/EYahAEEgz7hC3pobX9h4vr> (slug `6daf9f85-52f4-4954-8d87-a280cdb5c19f`) |
| Pannello staff | console della piattaforma | <https://claude.ai/artifact/Py4nZTWEX8NtnyQBx1N49K> (slug `b9fd08d7-d675-44f4-b8c5-8314545a91f6`) |
| Mockup (seguito) | tavole aggiunte quando il mockup principale ha raggiunto il limite di file: report e chiusura mensile, consensi, viste salvate, riga «Intervento» della distinta | <https://claude.ai/artifact/HvgMtDH53Gm2jFpiuC8stH> (slug `8910e515-bfc8-464b-b7f2-5d4afa4cbbae`) |

**Copia nel repository, per gli agenti senza accesso ai canvas (per esempio Codex):** [`design/mockup-seguito/`](design/mockup-seguito/) contiene il solo canvas «Mockup (seguito)», versione `1798064957-f08b` del 2026-12-23, senza le tavole sugli esiti e sul giro dei soldi delle richieste ai fornitori (`GiroSoldi`, `HostEsiti`, `FornitoreEsiti`), che contengono importi della garanzia, e senza le due tavole di appunti di lavoro (`CruscottoRegole`, `ReportRegole`). Parti da `canvas.json` (titoli, pagine e dimensioni delle tavole), poi leggi `<Nome>.dc.html` (desktop) e `<Nome>390.dc.html` (telefono). I file si leggono come sorgente: nel browser non si disegnano, perché il motore `support.js` non è incluso. L'originale resta il canvas: non modificare la copia a mano, si riesporta. Mockup principale e Pannello staff non sono ancora copiati.

1. **Prima il mockup, poi il codice.** Ogni domanda o modifica di design, UX o UI parte dal mockup, per esempio una pagina, un menu, un testo, un colore o uno stato. Leggi la tavola, aggiornala o aggiungine una (desktop e 390 px), e solo dopo cambia il codice.
2. **Il codice si allinea al mockup, mai il contrario.** Una differenza tra app e mockup è un difetto dell'app. Fanno eccezione gli elementi segnati «Proposta» o «Serve backend», che sono approvati ma ancora da sviluppare.
3. **Nessuna funzione persa.** Un cambiamento al mockup non nasconde né toglie funzioni che l'app ha oggi. Se l'app mostra qualcosa che il mockup non ha, prima aggiungilo al mockup.
4. **Senza accesso al mockup non inventare il design.** Dichiaralo nella PR e chiedi all'utente.
5. **Una sola riga di filtri sopra ogni elenco** (`FilterRow` in `src/components/shared/filter-row.tsx`): ricerca, stati con il numero e, in fondo, un solo pulsante «Filtri» che contiene tutto il resto. Solo dove la tavola li disegna a parte (111, Immobili) «Viste» e «…» seguono «Filtri» nella stessa riga (`menusInRow`). Niente riquadri, seconde righe o menu sparsi sopra le tabelle.
6. **Solo dati di prova nel mockup**: nomi `@example.com`, CIN con `TEST`, «DOCUMENTO DI TEST». Niente dati reali, credenziali o schermate di altri prodotti.

## Flusso di consegna

Branch `feature/<nome>`, `fix/<nome>` o simili **da `develop`**; commit in Conventional Commits **senza** riga `Co-Authored-By`; **mai push o merge diretto su `develop` o `main`** (ci si arriva solo con una PR); PR verso `develop` con Riepilogo, come verificare e `Closes #N`; non si fa force-push su rami condivisi. Ogni funzione visibile a host, ospite, fornitore o staff aggiorna anche la demo del backend (`DemoShowcaseCatalog`, regola in `backend/.claude/rules/demo-seed.md`).

### PR e merge in `develop` senza chiederlo ogni volta

L'utente ha autorizzato in modo permanente gli agenti ad aprire e unire in `develop` le PR del proprio lavoro. In ogni sessione di sviluppo, a lavoro finito e provato:

1. Apri la PR verso `develop`.
2. Se ci sono conflitti, unisci `develop` nel tuo ramo e risolvili conservando entrambe le modifiche. Non riscrivere la storia dei rami condivisi.
3. Se la CI è rossa, trova la causa e correggila. Non saltare, disattivare o indebolire i test, e non rilanciare finché passa senza aver capito l'errore.
4. Unisci quando tutti i controlli sull'ultimo commit sono conclusi e verdi (quelli saltati di proposito dal workflow non bloccano) e non ci sono conflitti né commenti di revisione aperti. Verifica poi che il rilascio sull'ambiente di test sia riuscito. Se una funzione tocca backend e frontend, unisci prima il backend.
5. Nel resoconto indica le PR unite, i conflitti risolti, le correzioni alla CI e ciò che non hai verificato.

Fermati con la PR aperta e chiedi all'utente se:

- l'utente ha chiesto di non unire, oppure resta aperta una sua decisione o un'obiezione importante;
- la modifica cancella o trasforma dati in modo irreversibile;
- la CI resta rossa per una causa che non puoi correggere, o un conflitto richiede di scegliere tra due comportamenti;
- la PR appartiene a un'altra sessione o a un'altra persona.

L'autorizzazione non vale per `main`, per la produzione e per i suoi flag, che richiedono sempre una conferma esplicita. Una richiesta di sola analisi o una domanda non produce una PR.

### Anteprime e flag

**Anteprime Vercel.** Vercel pubblica da solo `develop` (ambiente di test) e `main` (produzione). Gli altri rami non hanno un'anteprima, perché il piano limita le pubblicazioni giornaliere e le anteprime bloccavano quelle di `develop`. Se una modifica va vista online prima dell'unione, pubblica lo stesso commit su un ramo `preview/<nome>` ed eliminalo dopo la prova. La regola è in `vercel.json` (`git.deploymentEnabled`).

**Flag in test.** Ogni rilascio sull'ambiente di test (merge in `develop`) accende sul backend di test, su Railway, i flag `Features__<Nome>` delle funzioni rilasciate, perché vanno provate. Restano spenti solo i flag dichiarati senza un flusso completo. In produzione i flag restano spenti finché l'utente non ne approva l'attivazione. La regola completa è nell'`AGENTS.md` del backend.

## Documentazione: tienila pulita e aggiornata

La documentazione di progetto sta nella cartella **`docs/` del workspace CasaZen** (la cartella che contiene `backend/`, `frontend/` e `mobile/`; **non** la cartella `docs/` di questo repository, che ha solo un `README.md` di indirizzamento), **fuori dai repository** di proposito. `01-documenti-ufficiali/` è scritta o approvata dall'utente o da professionisti; `03-documenti-ai/` è scritta dall'AI (requisiti, punti aperti, decisioni, revisioni, integrazioni, ADR, consegne, guide tecniche). Regole:

1. **Un solo posto.** Analisi, requisiti, punti aperti, decisioni, revisioni, runbook, ADR e report vivono solo in `docs/`. **Non creare `.md` sparsi in questo repository** (restano soltanto i README accanto al codice o alle risorse: componenti condivisi, `site-maps`, `public/brand`, plugin WordPress) e niente log, JSON di stato, cartelle «attempt», screenshot di verifica, report o appunti di sessione: sono rumore e restano nella storia git.
2. **La PR che cambia un comportamento aggiorna i documenti toccati**: lo stato dei requisiti (`docs/03-documenti-ai/requisiti/<area>.md`), i punti aperti (quelli chiusi vanno in `decisioni.md` con data e decisione), i runbook, **la guida utente** (`guida/**` sorgenti e `public/guida/**` pagine generate con `npm run guida:build`, più i testi `productGuide` in-app it/en) e **la documentazione tecnica ufficiale** (`docs/01-documenti-ufficiali/documentazione-tecnica/`, sorgenti e PDF: si rigenera quando cambiano architettura, stack, integrazioni, sicurezza o moduli).
3. **Una sola fonte per argomento**: collega, non copiare.
4. **Date assolute** (AAAA-MM-GG) e, in testa a ogni documento vivo, l'ultima verifica: `Verificato il AAAA-MM-GG su develop@<sha>` solo se hai davvero controllato; altrimenti `Stato: NON verificato — fonte: <file>`.
5. **A fine lavoro rimuovi i file temporanei** che hai creato (script, log, patch, screenshot, bozze).
6. **Documenti riservati** (business plan, listino, pareri, contratti, dati di clienti) **mai** in questo repository pubblico.
7. I **documenti ufficiali** (`01-documenti-ufficiali/`) non si riscrivono senza richiesta dell'utente.
8. Se una regola di questa sezione confligge con quanto trovi nel repository, **segnalalo** (nella PR o nel report) invece di scegliere in silenzio.

Senza accesso al workspace (per esempio in una sandbox cloud) non inventare né ricreare documenti qui: scrivi nella PR cosa andrebbe aggiornato in `docs/`.

## CasaZen — Listino ufficiale

Prima di rispondere o intervenire su prezzi, piani, moduli inclusi, extra, checkout o fatturazione, verifica su GitHub il [listino ufficiale di CasaZen](https://github.com/casazen/backend/blob/develop/docs/listino-prezzi.md) nella versione corrente di `casazen/backend` su `develop`. Cita versione e sezione pertinente. Se il checkout locale è precedente, segnala la divergenza e usa il documento aggiornato. Il vecchio `docs/business-plan/LISTINO.md` è storico.

- Distingui Host, Agency e fornitori secondo le sezioni del listino vigente. Verifica piano, unità di addebito, periodicità e IVA. Distingui l’inclusione nel piano dall’attivazione tecnica.
- Confronta schermate, codice, configurazioni e Stripe con il listino. Segnala le discrepanze senza dedurre da queste fonti nuovi prezzi o condizioni.
- Se il documento manca nel checkout, cercalo nel repository backend. Se resta inaccessibile o una voce è assente o ambigua, dichiaralo e lascia la tariffa da confermare.
