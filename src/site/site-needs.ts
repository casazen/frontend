import type { AddonId } from './site-estimate';

type Intent = AddonId | 'owners';
type Quantity = 'properties' | 'seats' | 'bookings' | 'tools' | 'hourly' | 'minutes';
type Needs = Partial<Record<Quantity, number>> & { modules: AddonId[]; owners: boolean };

const EXAMPLES: Record<Intent, string[]> = {
  ai: [
    'intelligenza artificiale', 'artificial intelligence', 'aiagents', 'automatizzare', 'automazioni',
    'automatismi', 'automate', 'automation', 'messaggi', 'messaging', 'messages', 'risposte automatiche',
    'automatic replies', 'pulizie automatiche', 'automatic cleaning', 'automated cleaning', 'rispondere ospiti',
  ],
  channels: [
    'airbnb', 'bookingcom', 'vrbo', 'expedia', 'agoda', 'ota', 'channel manager', 'channel management',
    'sincronizzare disponibilita portali', 'sincronizzare canali', 'sync availability channels', 'sync calendars',
  ],
  booking: [
    'prenotazioni dirette', 'prenotazioni sito', 'prenotare sito', 'booking engine',
    'direct bookings', 'direct reservations', 'book directly', 'website bookings',
  ],
  operations: ['pulizie', 'manutenzione', 'interventi', 'fornitori', 'cleaning', 'maintenance', 'suppliers'],
  compliance: ['alloggiati', 'questura', 'istat', 'adempimenti', 'tassa soggiorno', 'tourist tax', 'compliance'],
  identification: ['identificazione', 'verifica documenti', 'verificare documenti', 'checkin online', 'id verification', 'verify identity'],
  fiscal: ['fatture', 'fatturazione', 'documenti fiscali', 'invoices', 'invoicing', 'tax documents'],
  sdi: ['sdi', 'fatture elettroniche', 'fatturazione elettronica', 'electronic invoices', 'electronic invoicing'],
  revenue: ['revenue', 'ricavi', 'prezzi dinamici', 'tariffe dinamiche', 'dynamic pricing', 'dynamic rates'],
  crm: ['crm', 'marketing', 'newsletter', 'campagne', 'campaigns'],
  owners: [
    'conto terzi', 'conto proprietari', 'altri proprietari', 'rendiconti proprietari', 'mandati proprietari',
    'behalf owners', 'other owners', 'owner statements', 'owner reports', 'manage third parties',
    'gestisco proprietari', 'manage owners', 'sono agenzia', 'siamo agenzia', 'piano agency', 'we agency', 'agency plan',
  ],
};

function terms(phrase: string) {
  return [...new Set(phrase.match(/[a-z]+/g))];
}

const labels = Object.keys(EXAMPLES) as Intent[];
const samples = labels.flatMap(intent =>
  EXAMPLES[intent].map(example => ({ intent, words: terms(example) })),
);
const frequency = new Map<string, number>();
for (const { words } of samples) {
  for (const word of words) frequency.set(word, (frequency.get(word) ?? 0) + 1);
}

// Binary term frequency keeps repeated words from changing the nearest example.
const weights = new Map([...frequency].map(([word, count]) => [word, Math.log((samples.length + 1) / (count + 1)) ** 2]));
const weight = (word: string) => weights.get(word)!;
const magnitude = (words: string[]) => Math.sqrt(words.reduce((sum, word) => sum + weight(word), 0));
const examples = samples.map(sample => ({ ...sample, norm: magnitude(sample.words) }));

function classify(clause: string, intents: Set<Intent>) {
  const words = terms(clause).filter(word => weights.has(word));
  for (const { intent, words: target, norm } of examples) {
    if (intents.has(intent)) continue;
    for (let start = 0; start < words.length; start++) {
      const window = words.slice(start, start + target.length);
      const dot = window.reduce((sum, word) => sum + (target.includes(word) ? weight(word) : 0), 0);
      // Changing to the agency tariff requires all the evidence in a matching example.
      if (dot / (norm * magnitude(window)) >= (intent === 'owners' ? 0.99 : 0.78)) {
        intents.add(intent);
        break;
      }
    }
  }
}

const MONTH = /^(?:al mese|ogni mese|mensil[ei]|a month|per month|each month|monthly|\/\s*(?:mese|month|mo))\b/;
const SOFTWARE = '(?:software|gestional[ei]|strumenti|programmi|pms|tools|subscriptions|apps)';
const TOOL_BEFORE = new RegExp(`\\b${SOFTWARE}(?: (?:attuale|a|pago|spendo|costa|costano|costs?|is))*[:=]?$`);
const TOOL_AFTER = new RegExp(`^(?:(?:di|in|per|on|for|il|i|my|un|the) )*${SOFTWARE}\\b`);

function monthlySoftware(before: string, after: string) {
  if (/\b(?:budget|preventivo|risparmio|save)\b/.test(before)) return false;
  if (MONTH.test(after)) return TOOL_BEFORE.test(before) || TOOL_AFTER.test(after.replace(MONTH, '').trimStart());
  return TOOL_AFTER.test(after) && MONTH.test(after.replace(TOOL_AFTER, '').trimStart());
}

function quantities(clause: string, record: (key: Quantity, amount: number) => void) {
  for (const match of clause.matchAll(/(?:€\s*)?\b(\d{1,7})\b(?:\s*€)?/g)) {
    const value = Number(match[1]);
    const before = clause.slice(0, match.index).trimEnd();
    const after = clause.slice(match.index + match[0].length).trimStart();
    if (/[\d+−-]$/.test(before)) continue;
    if (match[0].includes('€')) {
      if (/^(?:all[' ]ora|l[' ]ora|per ora|per hour|an hour|\/\s*(?:ora|h|hr|hour))\b/.test(after)) {
        record('hourly', value);
      } else if (monthlySoftware(before, after)) {
        record('tools', value);
      }
    } else if (/^(?:immobil[ei]|appartament[oi]|cas[ae]|alloggio?|unita|propert(?:y|ies)|apartments?|homes?|units?|rentals?)\b/.test(after)) {
      record('properties', value);
    } else if (/^(?:utent[ei]|post[oi] utente|users?|seats?)\b/.test(after)) {
      if (value > 0) record('seats', value);
    } else if (/^monthly (?:stays?|bookings?|reservations?)\b/.test(after)) {
      record('bookings', value);
    } else if (/^(?:soggiorni|soggiorno|prenotazioni|prenotazione|stays?|bookings?|reservations?)\b/.test(after)) {
      if (MONTH.test(after.replace(/^\w+\s*/, ''))) record('bookings', value);
    } else if (/^(?:minut[io]|min|minutes?)\s+(?:(?:risparmiati|saved)\s+)?(?:a|per|per ogni|a ogni|ogni|each) (?:soggiorno|prenotazione|stay|booking)\b/.test(after)
        && !/\b(?:impiego|perdo|spendo|spend|takes?)\b/.test(before.slice(-22))) {
      record('minutes', value);
    }
  }
}

export function interpretNeeds(text: string): Needs {
  const input = text.slice(0, 400).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/’/g, "'").replace(/\bbooking\.com\b/g, 'bookingcom').replace(/\beur(?:o|os)?\b/g, '€')
    .replace(/\bcheck[- ]in\b/g, 'checkin').replace(/\be-invoicing\b/g, 'electronic invoicing')
    .replace(/\b(?:ai agents?|agenti ai)\b/g, 'aiagents').replace(/(\d)min\b/g, '$1 min')
    .replace(/\d+(?:[.,]\d+)+|\d+\s*(?:[-–—]|or|o)\s*\d+/g, ' ')
    .replace(/\b(?:ai|ia)\b(?=\s*(?:$|[.,;!?]|(?:e|and|per|for|to|su|con|with)\b))/g, 'artificial intelligence');
  const intents = new Set<Intent>();
  const numbers = new Map<Quantity, number | undefined>();
  const statements = /[.,;!?\n]|\b(?:ma|pero|but|instead|however)\b|\b(?:e|and) (?=(?:voglio|vorrei|cerco|mi serve|i want|i need)\b)/;
  for (const part of input.split(statements)) {
    const clause = part.split(/\b(?:non|senza|nessun[ao]?|niente|no|not|without|don't|dont)\b/, 1)[0].trim().replace(/\s+/g, ' ');
    if (!clause) continue;
    classify(clause, intents);
    quantities(clause, (key, value) => {
      numbers.set(key, numbers.has(key) && numbers.get(key) !== value ? undefined : value);
    });
  }
  const modules = labels.filter((intent): intent is AddonId => intent !== 'owners' && intents.has(intent));
  const result: Needs = { modules, owners: intents.has('owners') };
  for (const [key, number] of numbers) if (number !== undefined) result[key] = number;
  return result;
}
