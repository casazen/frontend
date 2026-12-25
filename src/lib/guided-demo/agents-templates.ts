import type { TodoActivity } from '@/api/internal-activities.api';
import { addDays, formatStayDate } from '@/lib/stay-dates';
import type { AgentFlowDetail, AgentStepKind, AgentTemplate } from '@/types/agents.types';
import type { ServiceRequest } from '@/types/service-request';
import { sampleVilla } from './scenario';

interface DemoTemplate extends Omit<AgentTemplate, 'kinds'> {
  trigger: AgentFlowDetail['trigger'];
  steps: AgentFlowDetail['steps'];
}

const step = (key: string, kind: AgentStepKind, title: string, detail: string, agentName: string | null = null): AgentFlowDetail['steps'][number] =>
  ({ key, kind, title, detail, agentName, tools: [], status: 'idle' });

export const DEMO_TEMPLATES: readonly DemoTemplate[] = [
  {
    key: 'cleanings-between-stays', name: 'Pulizie tra i soggiorni', usesAi: true, trigger: { kind: 'event', label: "Alla partenza dell'ospite" },
    description: "A ogni partenza chiede la pulizia ai tuoi fornitori, sollecita, passa al successivo se serve, controlla le foto e avvisa l'ospite in arrivo.",
    steps: [step('request', 'agent', 'Pulizie', 'Trova chi pulisce e quando', 'Pulizie'), step('quality', 'check', 'Qualità', 'Controlla numero di foto, foto obbligatorie, lista e orario', 'Qualità')],
  },
  {
    key: 'one-more-night', name: 'Una notte in più', usesAi: true, trigger: { kind: 'event', label: "Quando l'ospite lo chiede" },
    description: "Quando un ospite chiede altre date, controlla se sono libere, gli manda un'offerta con il prezzo e la scadenza e aggiorna il soggiorno solo se accetta.",
    steps: [step('offer', 'agent', 'Offerte', "Prepara l'offerta con prezzo e scadenza", 'Offerte'), step('dates', 'check', 'Date', 'Aggiorna il soggiorno solo se accetta')],
  },
  {
    key: 'house-guide', name: 'Guida della casa', usesAi: true, trigger: null,
    description: "Controlla che cosa c'è già nella guida di una casa, ti chiede solo quello che manca, una domanda alla volta, e lo scrive.",
    steps: [step('write', 'agent', 'Ospiti', 'Chiede quello che manca e lo scrive', 'Ospiti'), step('complete', 'check', 'Guida completa', 'Controlla che non manchi niente')],
  },
  {
    key: 'receipts-and-submissions', name: 'Ricevute e verifica degli invii', usesAi: true, trigger: { kind: 'schedule', label: 'Ogni sera alle 21' },
    description: "Ogni sera scarica le ricevute Alloggiati, le mette nelle prenotazioni e controlla gli invii ad Alloggiati e ISTAT. Ti scrive solo se c'è qualcosa da fare.",
    steps: [
      step('receipts', 'script', 'Scarica le ricevute', 'Le mette nelle prenotazioni'), step('compare', 'check', 'Confronta gli invii', 'Alloggiati e ISTAT'),
      step('explain', 'agent', 'Adempimenti', 'Spiega che cosa manca', 'Adempimenti'), step('yes', 'confirm', 'Il tuo sì', "Solo se c'è qualcosa da fare"),
    ],
  },
  {
    key: 'istat-month', name: 'ISTAT del mese', usesAi: false, trigger: { kind: 'schedule', label: 'Il primo giorno di ogni mese' },
    description: 'Quando il mese è chiuso sceglie la strada per ogni casa: collegamento diretto con la Regione, dove è attivo, oppure numeri pronti per te. Chiede conferma prima di inviare e poi controlla che la Regione abbia accettato i dati.',
    steps: [step('way', 'script', 'Scegli la strada', 'Una per ogni casa'), step('send', 'builtin', 'Invio del mese', "Chiede conferma e controlla l'esito")],
  },
  {
    key: 'pay-supplier-after-check', name: 'Paga il fornitore dopo il controllo', usesAi: false, trigger: { kind: 'event', label: 'Quando un lavoro è finito' },
    description: "Quando un fornitore segna finito un lavoro, controlla foto, lista e orario. Poi ti lascia il pagamento pronto con l'importo, oppure ti dice che cosa guardare. Paghi sempre tu.",
    steps: [
      step('check', 'check', 'Controlla il lavoro', 'Numero di foto, foto obbligatorie, lista e orario'), step('prepare', 'builtin', 'Prepara il pagamento', 'Se è tutto a posto'),
      step('tell', 'builtin', 'Ti dice che cosa guardare', 'Se manca qualcosa'),
    ],
  },
];

export const demoTemplates = (): AgentTemplate[] =>
  DEMO_TEMPLATES.map(({ key, name, description, usesAi, steps }) => ({ key, name, description, usesAi, kinds: [...new Set(steps.map(({ kind }) => kind))] }));

export const PAYMENT_REQUEST_ID = 'cf000000-0000-4000-8000-000000000071';
const SUPPLIER = 'Marco (TEST)';
const dayBefore = (day: string) => addDays(day, -1);

const POINTS = [['rooms', '10:20'], ['bathrooms', '10:35'], ['kitchen', '10:50'], ['beds', '11:10'], ['amenities', '11:20'], ['trash', '11:25'], ['closing', '11:35']];
const PHOTOS = ["Com'era all'arrivo", 'Soggiorno', 'Camera', 'Bagno', 'Cucina'];
const photoPath = (index: number) => `/service-requests/${PAYMENT_REQUEST_ID}/photos/${index}`;

export function demoWorkPhoto(path: string): Blob | null {
  const name = PHOTOS.find((_, index) => photoPath(index) === path);
  return name === undefined ? null : new Blob([
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" font-family="sans-serif" text-anchor="middle"><rect width="800" height="600" fill="#dceff2"/><rect y="420" width="800" height="180" fill="#c4dfe4"/>`,
    `<text x="400" y="290" font-size="56" fill="#1c5f6e">${name}</text><text x="400" y="520" font-size="34" fill="#1c5f6e">FOTO DI TEST</text></svg>`,
  ], { type: 'image/svg+xml' });
}

/** A cleaning that is done and checked, with a price agreed outside CasaZen: the flow has prepared the payment, the person pays. */
export function demoJobToPay(day: string): ServiceRequest {
  const done = dayBefore(day);
  return {
    id: PAYMENT_REQUEST_ID, orgId: 'demo', bookingId: null, propertyId: sampleVilla.id, propertyName: sampleVilla.name, category: 'cleaning', serviceName: 'Pulizie', supplierName: SUPPLIER,
    supplierOrgId: 'demo-supplier-org-1', status: 'Completato', urgency: 'Normal', chargeToGuest: false, rentalContext: 'ShortRent', scheduledStart: `${done}T10:00:00Z`, scheduledEnd: `${done}T12:00:00Z`,
    createdAt: `${addDays(day, -3)}T10:00:00Z`, takenAt: `${addDays(day, -2)}T08:00:00Z`, completedAt: `${done}T11:40:00Z`, updatedAt: `${done}T11:40:00Z`,
    price: { currency: 'EUR', finalAmountCents: 7000, amountCents: 7000 }, paymentMode: 'Manual', hostAction: { kind: 'markPaid' }, availableActions: [],
    requiredAfterPhotos: PHOTOS.length - 1,
    checklist: POINTS.map(([point, time]) => ({ id: `cleaning.${point}`, done: true, doneAt: `${done}T${time}:00Z` })),
    workPhotos: PHOTOS.map((_, index) => ({ id: `demo-photo-${index}`, url: `/api${photoPath(index)}`, uploadedAt: `${done}T${index === 0 ? '10:02' : '11:38'}:00Z`, phase: index === 0 ? 'Before' : 'After' })),
    history: [
      { status: 'Richiesto', actor: 'Host', at: `${addDays(day, -3)}T10:00:00Z` }, { status: 'PresoInCarico', actor: 'Supplier', at: `${addDays(day, -2)}T08:00:00Z` },
      { status: 'Completato', actor: 'Supplier', at: `${done}T11:40:00Z` },
    ],
  };
}

export function demoPaymentToDo(day: string): TodoActivity {
  return {
    id: 'demo-payment', activityType: 'SupplierPaymentReady', action: 'PaySupplier', entityType: 'ServiceRequest', entityId: PAYMENT_REQUEST_ID, propertyId: sampleVilla.id, dueAt: null, urgency: 'Medium',
    reason: `70,00 € a ${SUPPLIER} per la pulizia del ${formatStayDate(dayBefore(day), 'it', { day: 'numeric', month: 'long' })}. Controllo superato: 5 foto su 5, lista completa, finita in orario.`,
    createdAt: `${dayBefore(day)}T11:45:00Z`,
  };
}
