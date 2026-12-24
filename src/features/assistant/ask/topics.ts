import { normalizeText } from '@/components/shared/command-palette/search';
import { HOUSE_GUIDE_SETTINGS_PATH, houseGuidePath, PROPERTIES_PATH, propertyTabPath, propertyWizardPath } from '@/features/properties/properties-paths';
import type { DraftKindId } from './draft-kinds';

export const GUEST_PORTAL_PATH = '/app/short-rent/settings/guest-portal';

interface TopicTexts {
  /** What it is and where it lives in the app, as Ask says it. */
  answerKey: string;
  /** The name of the place the link opens. */
  linkKey: string;
  /** The name of the link when it can only open the list of the properties, for want of one in context. */
  listLinkKey?: string;
  /** The name of the thing, inside a sentence: «le istruzioni di arrivo». */
  subjectKey: string;
  /** Where it is inside the page, after the menus: «Guida della casa › Come arrivare». */
  placeKeys: readonly string[];
}

export interface AskTopic extends TopicTexts {
  id: string;
  /** For the classification of a free question (backend `api/ask/navigation`): English, short. */
  hint: string;
  /** Normalized phrases (`normalizeText`) that name the topic without the help of the model. */
  terms: readonly string[];
  /** The page the topic lives in: its entry in the route manifest decides whether the user may open it. */
  page: string;
  /** A permission the link needs beyond the page's own (the property wizard needs `property.write`, the list only `property.read`). */
  permission?: string;
  link: (propertyId: string | null) => string;
  /** The answer for whoever may open the page but lacks `permission`: what they can see and where, instead of a refusal. */
  readOnly?: { link: (propertyId: string | null) => string; answerKey: string; placeKeys: readonly string[] };
  /** What Ask can prepare for a property and save once the host approves it, and how Ask offers it. */
  draft?: { kind: DraftKindId; offerKey: string };
  /** Whether the place belongs to one property: without one in context the link opens the page and the draft asks which one. */
  perProperty: boolean;
}

const guideLink = (field?: string) => (propertyId: string | null) => houseGuidePath(propertyId, field);

const propertyTab = (tab: string) => (propertyId: string | null) =>
  propertyId ? propertyTabPath(encodeURIComponent(propertyId), tab) : PROPERTIES_PATH;

const wizardStep = (step: string) => (propertyId: string | null) =>
  propertyId ? propertyWizardPath(propertyId, step) : PROPERTIES_PATH;

const page = (path: string) => () => path;

const portalStepLink = (step: string) => (propertyId: string | null) => {
  const query = new URLSearchParams();
  if (propertyId) query.set('propertyId', propertyId);
  query.set('step', step);
  return `${GUEST_PORTAL_PATH}?${query}`;
};

export const ASK_TOPICS: readonly AskTopic[] = [
  {
    id: 'arrival-instructions',
    hint: 'Arrival or check-in instructions the guests read before they arrive at a property',
    terms: [
      'istruzioni di arrivo', 'istruzioni d arrivo', 'istruzioni per l arrivo', 'istruzioni arrivo', 'istruzioni per arrivare',
      'indicazioni di arrivo', 'indicazioni per l arrivo', 'come arrivare', 'istruzioni di check in', 'istruzioni per il check in',
      'arrival instructions', 'arrival info', 'check in instructions', 'how to get there', 'directions for guests',
    ],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink('arrival'),
    draft: { kind: 'arrival', offerKey: 'ask.topics.arrival.offer' },
    perProperty: true,
    answerKey: 'ask.topics.arrival.answer',
    linkKey: 'ask.topics.arrival.link',
    subjectKey: 'ask.topics.arrival.subject',
    placeKeys: ['guestPortal.setup.guide', 'guestPortal.guide.arrival'],
  },
  {
    id: 'house-welcome',
    hint: 'Presentation of the home for the guests: welcome text, equipment, how to use the house',
    terms: [
      'presentazione della casa', 'benvenuto agli ospiti', 'messaggio di benvenuto nella guida', 'testo di benvenuto', 'dotazioni della casa',
      'descrizione della casa per gli ospiti', 'welcome text', 'house description for guests', 'house welcome',
    ],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink('house'),
    draft: { kind: 'house', offerKey: 'ask.topics.house.offer' },
    perProperty: true,
    answerKey: 'ask.topics.house.answer',
    linkKey: 'ask.topics.house.link',
    subjectKey: 'ask.topics.house.subject',
    placeKeys: ['guestPortal.setup.guide', 'guestPortal.guide.house'],
  },
  {
    id: 'departure-instructions',
    hint: 'Departure or check-out instructions for the guests of a property',
    terms: [
      'istruzioni di partenza', 'istruzioni per la partenza', 'istruzioni di check out', 'istruzioni per il check out', 'indicazioni di partenza',
      'departure instructions', 'check out instructions',
    ],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink('departure'),
    draft: { kind: 'departure', offerKey: 'ask.topics.departure.offer' },
    perProperty: true,
    answerKey: 'ask.topics.departure.answer',
    linkKey: 'ask.topics.departure.link',
    subjectKey: 'ask.topics.departure.subject',
    placeKeys: ['guestPortal.setup.guide', 'guestPortal.guide.departure'],
  },
  {
    id: 'parking-info',
    hint: 'Parking information for the guests of a property',
    terms: ['parcheggio', 'parcheggiare', 'dove parcheggiare', 'informazioni sul parcheggio', 'parking'],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink('parking'),
    draft: { kind: 'parking', offerKey: 'ask.topics.parking.offer' },
    perProperty: true,
    answerKey: 'ask.topics.parking.answer',
    linkKey: 'ask.topics.parking.link',
    subjectKey: 'ask.topics.parking.subject',
    placeKeys: ['guestPortal.setup.guide', 'guestPortal.guide.parking'],
  },
  {
    id: 'local-tips',
    hint: 'Local tips for the guests: what to see and do near a property',
    terms: [
      'consigli sulla zona', 'consigli locali', 'cosa visitare', 'cosa fare in zona', 'cosa vedere', 'suggerimenti sulla zona',
      'local tips', 'things to do', 'what to visit',
    ],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink('localTips'),
    draft: { kind: 'localTips', offerKey: 'ask.topics.localTips.offer' },
    perProperty: true,
    answerKey: 'ask.topics.localTips.answer',
    linkKey: 'ask.topics.localTips.link',
    subjectKey: 'ask.topics.localTips.subject',
    placeKeys: ['guestPortal.setup.guide', 'guestPortal.guide.localTips'],
  },
  {
    id: 'access-wifi',
    hint: 'Door codes, keys, access instructions or Wi-Fi password shared with the guests after check-in',
    terms: [
      'codice della porta', 'codice della serratura', 'codice di accesso', 'codici di accesso', 'istruzioni di accesso', 'password wifi',
      'password del wifi', 'password wi fi', 'wifi', 'wi fi', 'keybox', 'cassetta delle chiavi', 'door code', 'access code', 'wifi password',
    ],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink('access'),
    perProperty: true,
    answerKey: 'ask.topics.access.answer',
    linkKey: 'ask.topics.access.link',
    subjectKey: 'ask.topics.access.subject',
    placeKeys: ['guestPortal.setup.guide', 'guestPortal.guide.privateGroup'],
  },
  {
    id: 'house-guide',
    hint: 'The whole guest house guide of a property, all its sections',
    terms: ['guida della casa', 'guida per gli ospiti', 'guida ospiti', 'house guide', 'guest guide'],
    page: HOUSE_GUIDE_SETTINGS_PATH,
    link: guideLink(),
    perProperty: true,
    answerKey: 'ask.topics.guide.answer',
    linkKey: 'ask.topics.guide.link',
    subjectKey: 'ask.topics.guide.subject',
    placeKeys: ['guestPortal.setup.guide'],
  },
  {
    id: 'guest-extras',
    hint: 'Paid extras offered to the guests in the guest portal (late check-out, transfer, breakfast)',
    terms: ['extra per gli ospiti', 'servizi extra', 'vendere extra', 'late check out', 'guest extras', 'upsell'],
    page: GUEST_PORTAL_PATH,
    link: portalStepLink('extras'),
    draft: { kind: 'extras', offerKey: 'ask.topics.extras.offer' },
    perProperty: true,
    answerKey: 'ask.topics.extras.answer',
    linkKey: 'ask.topics.extras.link',
    subjectKey: 'ask.topics.extras.subject',
    placeKeys: ['guestPortal.setup.extras'],
  },
  {
    id: 'guest-chat-replies',
    hint: 'Automatic replies of the guest portal chat',
    terms: [
      'risposte automatiche', 'risposta automatica', 'risposte automatiche della chat', 'chat degli ospiti', 'auto reply', 'automatic replies',
    ],
    page: GUEST_PORTAL_PATH,
    link: portalStepLink('chat'),
    draft: { kind: 'chatReplies', offerKey: 'ask.topics.chat.offer' },
    perProperty: true,
    answerKey: 'ask.topics.chat.answer',
    linkKey: 'ask.topics.chat.link',
    subjectKey: 'ask.topics.chat.subject',
    placeKeys: ['guestPortal.setup.chat'],
  },
  {
    id: 'house-rules',
    hint: 'House rules of a property shown in the listing: smoking, pets, parties, children, quiet hours, other rules',
    terms: [
      'regole della casa', 'regolamento della casa', 'regole per gli ospiti', 'regole dell alloggio', 'altre regole', 'house rules',
      'rules for guests',
    ],
    page: PROPERTIES_PATH,
    permission: 'property.write',
    link: wizardStep('rules'),
    draft: { kind: 'houseRules', offerKey: 'ask.topics.houseRules.offer' },
    perProperty: true,
    answerKey: 'ask.topics.houseRules.answer',
    linkKey: 'ask.topics.houseRules.link',
    listLinkKey: 'ask.openProperties',
    subjectKey: 'ask.topics.houseRules.subject',
    placeKeys: ['propertyWizard.steps.rules.label', 'propertyWizard.rules.other.label'],
  },
  {
    id: 'listing-texts',
    hint: 'Title and description of the public listing of a property',
    terms: [
      'descrizione dell annuncio', 'testo dell annuncio', 'testi dell annuncio', 'titolo dell annuncio', 'descrizione dell immobile',
      'scrivere l annuncio', 'scrivere la descrizione', 'titolo e descrizione', 'listing description', 'listing title', 'listing text',
      'property description',
    ],
    page: PROPERTIES_PATH,
    permission: 'property.write',
    link: wizardStep('descriptions'),
    draft: { kind: 'listing', offerKey: 'ask.topics.listing.offer' },
    perProperty: true,
    answerKey: 'ask.topics.listing.answer',
    linkKey: 'ask.topics.listing.link',
    listLinkKey: 'ask.openProperties',
    subjectKey: 'ask.topics.listing.subject',
    placeKeys: ['propertyWizard.steps.descriptions.label'],
  },
  {
    id: 'ical-calendars',
    hint: 'iCal calendars of the booking portals (Airbnb, Booking.com) linked to a property, import and export links',
    terms: [
      'ical', 'calendari ical', 'calendario ical', 'collegare il calendario', 'collego il calendario', 'calendario di airbnb', 'calendario airbnb',
      'calendario di booking', 'calendario booking', 'collegare airbnb', 'collegare booking', 'sincronizzare il calendario',
      'sincronizzazione calendari', 'link di esportazione', 'calendar sync', 'ical calendars', 'connect airbnb calendar',
    ],
    page: PROPERTIES_PATH,
    link: propertyTab('ical'),
    perProperty: true,
    answerKey: 'ask.topics.ical.answer',
    linkKey: 'ask.topics.ical.link',
    listLinkKey: 'ask.openProperties',
    subjectKey: 'ask.topics.ical.subject',
    placeKeys: ['property.detail.tabs.ical', 'ical.addTitle'],
  },
  {
    id: 'alloggiati',
    hint: 'Guest registration with the police (Alloggiati Web)',
    terms: [
      'alloggiati', 'alloggiati web', 'questura', 'schedine', 'schedina', 'schedine alloggiati', 'comunicazione alla questura',
      'comunicazione degli ospiti', 'registrare gli ospiti in questura', 'police registration', 'guest registration',
    ],
    page: '/app/short-rent/alloggiati',
    link: page('/app/short-rent/alloggiati'),
    perProperty: false,
    answerKey: 'ask.topics.alloggiati.answer',
    linkKey: 'ask.topics.alloggiati.link',
    subjectKey: 'ask.topics.alloggiati.subject',
    placeKeys: [],
  },
  {
    id: 'istat',
    hint: 'ISTAT tourism statistics sent to the regional portal: months to prove, proofs, ROSS1000',
    terms: ['istat', 'ross1000', 'statistiche istat', 'comunicazione istat', 'movimento turistico', 'tourism statistics'],
    page: '/app/short-rent/compliance/istat',
    link: page('/app/short-rent/compliance/istat'),
    perProperty: false,
    answerKey: 'ask.topics.istat.answer',
    linkKey: 'ask.topics.istat.link',
    subjectKey: 'ask.topics.istat.subject',
    placeKeys: [],
  },
  {
    id: 'tourist-tax',
    hint: 'Tourist tax (imposta di soggiorno): how it is computed, what is owed and paid to the town',
    terms: [
      'imposta di soggiorno', 'tassa di soggiorno', 'imposta soggiorno', 'tassa soggiorno', 'tourist tax', 'city tax',
    ],
    page: '/app/short-rent/reports',
    link: page('/app/short-rent/reports/tourist-tax'),
    perProperty: false,
    answerKey: 'ask.topics.touristTax.answer',
    linkKey: 'ask.topics.touristTax.link',
    subjectKey: 'ask.topics.touristTax.subject',
    placeKeys: ['reports.items.touristTaxSummary.name'],
  },
  {
    id: 'online-payments',
    hint: 'Online payments from the guests with Stripe Connect, payouts, recording payments received outside',
    terms: [
      'stripe', 'stripe connect', 'pagamenti online', 'incassi online', 'pagamento online', 'far pagare gli ospiti', 'pagamento con carta',
      'ricevere i pagamenti', 'online payments', 'card payments', 'get paid',
    ],
    page: '/app/short-rent/settings/payments',
    link: page('/app/short-rent/settings/payments'),
    perProperty: false,
    answerKey: 'ask.topics.payments.answer',
    linkKey: 'ask.topics.payments.link',
    subjectKey: 'ask.topics.payments.subject',
    placeKeys: [],
  },
  {
    id: 'lease-contracts',
    hint: 'Long-term rental lease contracts: create, documents, deadlines, registration',
    terms: [
      'contratto di affitto', 'contratto d affitto', 'contratti di affitto', 'contratto di locazione', 'contratti di locazione',
      'registrare il contratto', 'registrazione del contratto', 'contratto con l inquilino', 'lease contract', 'lease agreement',
      'rental agreement',
    ],
    page: '/app/long-rent/properties',
    link: page('/app/long-rent/properties'),
    perProperty: false,
    answerKey: 'ask.topics.leases.answer',
    linkKey: 'ask.topics.leases.link',
    subjectKey: 'ask.topics.leases.subject',
    placeKeys: ['longRentProperties.detail.tabs.contracts'],
  },
  {
    id: 'supplier-interventions',
    hint: 'Requests to suppliers and technicians: cleaning, maintenance, repairs for a property',
    terms: [
      'idraulico', 'elettricista', 'manutenzione', 'riparazione', 'impresa di pulizie', 'richiesta di intervento', 'richieste di intervento',
      'interventi', 'chiamare un fornitore', 'mandare un fornitore', 'richiesta a un fornitore', 'richieste ai fornitori', 'maintenance',
      'plumber', 'repair', 'request a supplier',
    ],
    page: '/app/short-rent/interventions',
    link: page('/app/short-rent/interventions'),
    perProperty: false,
    answerKey: 'ask.topics.interventions.answer',
    linkKey: 'ask.topics.interventions.link',
    subjectKey: 'ask.topics.interventions.subject',
    placeKeys: [],
  },
  {
    id: 'cin',
    hint: 'CIN, the national identification code of a short-term rental property',
    terms: ['cin', 'codice cin', 'codice identificativo nazionale', 'national identification code'],
    page: '/app/short-rent/compliance/cin',
    link: (propertyId) => (propertyId ? propertyTabPath(encodeURIComponent(propertyId), 'cin') : '/app/short-rent/compliance/cin'),
    perProperty: true,
    answerKey: 'ask.topics.cin.answer',
    linkKey: 'ask.topics.cin.link',
    subjectKey: 'ask.topics.cin.subject',
    placeKeys: [],
  },
  {
    id: 'property-photos',
    hint: 'Photos of a property: upload, cover, captions',
    terms: [
      'caricare le foto', 'carico le foto', 'aggiungere le foto', 'aggiungo le foto', 'foto dell immobile', 'foto della casa',
      'foto dell appartamento', 'foto dell annuncio', 'foto di copertina', 'property photos', 'listing photos', 'upload photos',
    ],
    page: PROPERTIES_PATH,
    link: propertyTab('photos'),
    perProperty: true,
    answerKey: 'ask.topics.photos.answer',
    linkKey: 'ask.topics.photos.link',
    listLinkKey: 'ask.openProperties',
    subjectKey: 'ask.topics.photos.subject',
    placeKeys: ['property.detail.tabs.photos'],
  },
  {
    id: 'prices',
    hint: 'Nightly prices of a property: base price, prices of single dates, seasonal suggestions',
    terms: [
      'prezzo per notte', 'prezzo a notte', 'prezzi per notte', 'prezzo base', 'prezzi dell immobile', 'prezzo dell immobile',
      'cambiare il prezzo', 'cambiare i prezzi', 'cambio il prezzo', 'cambio i prezzi', 'tariffe per notte', 'nightly rate', 'nightly price',
      'base price', 'property prices', 'change the price',
    ],
    page: PROPERTIES_PATH,
    permission: 'property.write',
    link: wizardStep('prices'),
    readOnly: { link: propertyTab('pricing'), answerKey: 'ask.topics.prices.readAnswer', placeKeys: ['property.detail.sections.pricing'] },
    perProperty: true,
    answerKey: 'ask.topics.prices.answer',
    linkKey: 'ask.topics.prices.link',
    listLinkKey: 'ask.openProperties',
    subjectKey: 'ask.topics.prices.subject',
    placeKeys: ['propertyWizard.steps.prices.label'],
  },
  {
    id: 'reviews',
    hint: 'Guest reviews and the replies of the host',
    terms: [
      'recensioni', 'recensione', 'rispondere alle recensioni', 'rispondere a una recensione', 'reviews', 'guest reviews', 'reply to reviews',
      'reply to a review',
    ],
    page: '/app/short-rent/reviews',
    link: page('/app/short-rent/reviews'),
    perProperty: false,
    answerKey: 'ask.topics.reviews.answer',
    linkKey: 'ask.topics.reviews.link',
    subjectKey: 'ask.topics.reviews.subject',
    placeKeys: [],
  },
];

export function topicById(id: string | undefined): AskTopic | undefined {
  return ASK_TOPICS.find((topic) => topic.id === id);
}

/**
 * The topic a question names in so many words, without asking the model. The longest phrase wins: «istruzioni di accesso» before «accesso».
 * `accepts` can leave terms out (those of one word, for the topics of another area).
 */
export function matchTopic(
  question: string,
  topics: readonly AskTopic[] = ASK_TOPICS,
  accepts: (topic: AskTopic, term: string) => boolean = () => true,
): AskTopic | undefined {
  const text = ` ${normalizeText(question).replace(/\bcheckin\b/g, 'check in').replace(/\bcheckout\b/g, 'check out')} `;
  let best: { topic: AskTopic; length: number } | undefined;
  for (const topic of topics) {
    for (const term of topic.terms) {
      if (!accepts(topic, term)) continue;
      if (text.includes(` ${term} `) && (!best || term.length > best.length)) best = { topic, length: term.length };
    }
  }
  return best?.topic;
}
