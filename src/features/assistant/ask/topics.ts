import { normalizeText } from '@/components/shared/command-palette/search';

export type GuideSection = 'arrival' | 'house' | 'departure' | 'parking' | 'localTips';

export const GUEST_PORTAL_PATH = '/app/short-rent/settings/guest-portal';

interface TopicTexts {
  /** What it is and where it lives in the app, as Ask says it. */
  answerKey: string;
  /** The name of the place the link opens. */
  linkKey: string;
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
  link: (propertyId: string | null) => string;
  /** The section of the house guide Ask can draft for a property and save once the host approves it, and how Ask offers it. */
  draft?: { section: GuideSection; offerKey: string };
  /** Whether the place belongs to one property: without one in context the link opens the page and the draft asks which one. */
  perProperty: boolean;
}

const guideLink = (field?: string) => (propertyId: string | null) => {
  const query = new URLSearchParams();
  if (propertyId) query.set('propertyId', propertyId);
  query.set('step', 'guide');
  if (field) query.set('field', field);
  return `${GUEST_PORTAL_PATH}?${query}`;
};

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
    page: GUEST_PORTAL_PATH,
    link: guideLink('arrival'),
    draft: { section: 'arrival', offerKey: 'ask.topics.arrival.offer' },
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
    page: GUEST_PORTAL_PATH,
    link: guideLink('house'),
    draft: { section: 'house', offerKey: 'ask.topics.house.offer' },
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
    page: GUEST_PORTAL_PATH,
    link: guideLink('departure'),
    draft: { section: 'departure', offerKey: 'ask.topics.departure.offer' },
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
    page: GUEST_PORTAL_PATH,
    link: guideLink('parking'),
    draft: { section: 'parking', offerKey: 'ask.topics.parking.offer' },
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
    page: GUEST_PORTAL_PATH,
    link: guideLink('localTips'),
    draft: { section: 'localTips', offerKey: 'ask.topics.localTips.offer' },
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
    page: GUEST_PORTAL_PATH,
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
    page: GUEST_PORTAL_PATH,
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
    perProperty: true,
    answerKey: 'ask.topics.extras.answer',
    linkKey: 'ask.topics.extras.link',
    subjectKey: 'ask.topics.extras.subject',
    placeKeys: ['guestPortal.setup.extras'],
  },
  {
    id: 'guest-chat-replies',
    hint: 'Automatic replies of the guest portal chat',
    terms: ['risposte automatiche', 'risposta automatica', 'chat degli ospiti', 'auto reply', 'automatic replies'],
    page: GUEST_PORTAL_PATH,
    link: portalStepLink('chat'),
    perProperty: true,
    answerKey: 'ask.topics.chat.answer',
    linkKey: 'ask.topics.chat.link',
    subjectKey: 'ask.topics.chat.subject',
    placeKeys: ['guestPortal.setup.chat'],
  },
];

export function topicById(id: string | undefined): AskTopic | undefined {
  return ASK_TOPICS.find((topic) => topic.id === id);
}

/** The topic a question names in so many words, without asking the model. The longest phrase wins: «istruzioni di accesso» before «accesso». */
export function matchTopic(question: string, topics: readonly AskTopic[] = ASK_TOPICS): AskTopic | undefined {
  const text = ` ${normalizeText(question).replace(/\bcheckin\b/g, 'check in').replace(/\bcheckout\b/g, 'check out')} `;
  let best: { topic: AskTopic; length: number } | undefined;
  for (const topic of topics) {
    for (const term of topic.terms) {
      if (text.includes(` ${term} `) && (!best || term.length > best.length)) best = { topic, length: term.length };
    }
  }
  return best?.topic;
}
