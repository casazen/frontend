import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';

export const extraLabels = {
  it: ['Extra dell’host', 'Caricamento…', 'Nessun extra disponibile', 'Richiedi', 'Prenota', 'Quantità', 'Paga ora', 'Annulla', 'Operazione non riuscita', 'I tuoi ordini'],
  en: ['Host extras', 'Loading…', 'No extras available', 'Request', 'Book', 'Quantity', 'Pay now', 'Cancel', 'Something went wrong', 'Your orders'],
  de: ['Extras der Unterkunft', 'Wird geladen…', 'Keine Extras verfügbar', 'Anfragen', 'Buchen', 'Menge', 'Jetzt bezahlen', 'Stornieren', 'Aktion fehlgeschlagen', 'Deine Bestellungen'],
  fr: ['Extras de l’hôte', 'Chargement…', 'Aucun extra disponible', 'Demander', 'Réserver', 'Quantité', 'Payer maintenant', 'Annuler', 'Échec de l’opération', 'Vos commandes'],
  es: ['Extras del anfitrión', 'Cargando…', 'No hay extras disponibles', 'Solicitar', 'Reservar', 'Cantidad', 'Pagar ahora', 'Cancelar', 'La operación falló', 'Tus pedidos'],
} as const;

const statuses = {
  it: ['Richiesto', 'Da pagare', 'Pagato', 'Rifiutato', 'Erogato', 'Annullato', 'Carta da autorizzare', 'Incasso in corso', 'Con il pagamento del soggiorno'],
  en: ['Requested', 'Awaiting payment', 'Paid', 'Declined', 'Fulfilled', 'Cancelled', 'Card authorization required', 'Payment processing', 'With the stay payment'],
  de: ['Angefragt', 'Zahlung ausstehend', 'Bezahlt', 'Abgelehnt', 'Erbracht', 'Storniert', 'Kartenautorisierung erforderlich', 'Zahlung wird verarbeitet', 'Mit der Zahlung des Aufenthalts'],
  fr: ['Demandé', 'En attente du paiement', 'Payé', 'Refusé', 'Fourni', 'Annulé', 'Autorisation de la carte requise', 'Paiement en cours', 'Avec le paiement du séjour'],
  es: ['Solicitado', 'Pendiente de pago', 'Pagado', 'Rechazado', 'Entregado', 'Cancelado', 'Se requiere autorización de la tarjeta', 'Pago en curso', 'Con el pago de la estancia'],
} as const;

export type Language = keyof typeof extraLabels;
interface Offer {
  id: string;
  name: string;
  description: string;
  unitPrice: number;
  currency: string;
  byQuantity: boolean;
  requiresApproval: boolean;
}
const statusKeys = ['Requested', 'ReadyToPay', 'Paid', 'Declined', 'Fulfilled', 'Cancelled', 'AwaitingAuthorization', 'CapturePending', 'PendingBookingPayment'] as const;
export const canPayExtraOrder = (status: HostExtraStatus) => status === 'ReadyToPay' || status === 'AwaitingAuthorization';
export type HostExtraStatus = typeof statusKeys[number];

export interface HostExtraOrder {
  id: string;
  name: string;
  quantity: number;
  amount: number;
  currency: string;
  status: HostExtraStatus;
  agreedCalendar?: 'None' | 'EarlyCheckIn' | 'LateCheckOut' | null;
  agreedTime?: string | null;
  paymentDueAt?: string | null;
  extraId?: string | null;
  inCart?: boolean;
  /** A request whose amount is held on the card: it is charged when the host accepts, with nothing more to pay. */
  cardHeld?: boolean;
}

export function useGuestHostExtras(path: string, language: Language, enabled: boolean, trackOrders = false) {
  return useQuery({
    queryKey: ['guest-host-extras', path, language],
    queryFn: ({ signal }) => ApiClient.get<{ offers: Offer[]; orders: HostExtraOrder[] }>(
      `${path}/host-extras`, { lang: language }, { public: true, signal },
    ),
    enabled, retry: false, gcTime: 0,
    refetchInterval: ({ state }) => trackOrders && state.data?.orders.some(
      (order) => order.status === 'Requested' || order.status === 'CapturePending' || canPayExtraOrder(order.status),
    ) ? 5000 : false,
  });
}

export function formatExtraPrice(language: string, amount: number, currency: string) {
  return new Intl.NumberFormat(language, { style: 'currency', currency }).format(amount);
}

export function hostExtraStatus(language: Language, status: HostExtraStatus) {
  return statuses[language][statusKeys.indexOf(status)];
}

type Copy = readonly [string, string, string, string, string];
const languageIndex = ['it', 'en', 'de', 'fr', 'es'] as const;

const extraCopy = {
  toPayTitle: ['Da pagare per confermare', 'Pay to confirm', 'Zum Bestätigen bezahlen', 'À payer pour confirmer', 'Paga para confirmar'],
  toPayBody: ['L’host ha approvato la tua richiesta. Il servizio è confermato solo dopo il pagamento.', 'Your host approved your request. The service is confirmed only once it is paid.', 'Dein Gastgeber hat deine Anfrage angenommen. Der Service ist erst nach der Zahlung bestätigt.', 'Votre hôte a accepté votre demande. Le service n’est confirmé qu’une fois payé.', 'Tu anfitrión ha aprobado tu solicitud. El servicio se confirma solo después del pago.'],
  payBy: ['Paga entro {date}', 'Pay by {date}', 'Bezahlen bis {date}', 'Payer avant le {date}', 'Paga antes del {date}'],
  left: ['mancano {time}', '{time} left', 'noch {time}', 'il reste {time}', 'quedan {time}'],
  lapsed: ['Scadenza passata: la richiesta si annulla senza costi.', 'The deadline has passed: the request is cancelled at no cost.', 'Die Frist ist abgelaufen: Die Anfrage verfällt kostenlos.', 'L’échéance est passée : la demande est annulée sans frais.', 'El plazo ha vencido: la solicitud se anula sin coste.'],
  requested: ['Richiesta inviata. Ti scriviamo appena l’host risponde: paghi solo se approva.', 'Request sent. We will write to you as soon as the host answers: you pay only if they approve.', 'Anfrage gesendet. Wir schreiben dir, sobald der Gastgeber antwortet: Du bezahlst nur bei Annahme.', 'Demande envoyée. Nous vous écrivons dès que l’hôte répond : vous ne payez que s’il accepte.', 'Solicitud enviada. Te escribimos en cuanto el anfitrión responda: solo pagas si la aprueba.'],
  approvalNote: ['Paghi solo dopo l’approvazione dell’host', 'You pay only after the host approves', 'Du bezahlst erst nach Annahme durch den Gastgeber', 'Vous ne payez qu’après l’accord de l’hôte', 'Solo pagas tras la aprobación del anfitrión'],
  instantNote: ['Confermato subito con il pagamento', 'Confirmed right away with payment', 'Mit der Zahlung sofort bestätigt', 'Confirmé immédiatement avec le paiement', 'Confirmado al instante con el pago'],
  stepRequested: ['Richiesto', 'Requested', 'Angefragt', 'Demandé', 'Solicitado'],
  stepApproved: ['Approvato', 'Approved', 'Angenommen', 'Accepté', 'Aprobado'],
  stepPaid: ['Pagato', 'Paid', 'Bezahlt', 'Payé', 'Pagado'],
  progress: ['Avanzamento della richiesta', 'Request progress', 'Fortschritt der Anfrage', 'Avancement de la demande', 'Progreso de la solicitud'],
  waiting: ['In attesa dell’host', 'Waiting for the host', 'Wartet auf den Gastgeber', 'En attente de l’hôte', 'Esperando al anfitrión'],
  approved: ['Approvato · da pagare', 'Approved · to pay', 'Angenommen · zu bezahlen', 'Accepté · à payer', 'Aprobado · por pagar'],
  confirmed: ['Confermato', 'Confirmed', 'Bestätigt', 'Confirmé', 'Confirmado'],
  yourExtras: ['I tuoi extra', 'Your extras', 'Deine Extras', 'Vos extras', 'Tus extras'],
} satisfies Record<string, Copy>;

export type ExtraCopyKey = keyof typeof extraCopy;

export function extraText(language: Language, key: ExtraCopyKey, values: Record<string, string> = {}) {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, value),
    extraCopy[key][languageIndex.indexOf(language)] as string,
  );
}

export type ExtraTone = 'waiting' | 'action' | 'done' | 'closed';

export function extraTone(order: HostExtraOrder): ExtraTone {
  if (order.status === 'Paid' || order.status === 'Fulfilled' || order.status === 'PendingBookingPayment') return 'done';
  if (order.status === 'Declined' || order.status === 'Cancelled') return 'closed';
  if (canPayExtraOrder(order.status)) return 'action';
  return 'waiting';
}

export function extraStatusLabel(language: Language, order: HostExtraOrder) {
  if (order.status === 'Requested') return extraText(language, 'waiting');
  if (order.status === 'ReadyToPay' && order.paymentDueAt) return extraText(language, 'approved');
  if (order.status === 'Paid' || order.status === 'Fulfilled') return extraText(language, 'confirmed');
  return hostExtraStatus(language, order.status);
}

/** The steps of an extra the host approves: requested, approved, paid; `null` for an extra bought directly. */
export function approvalProgress(order: HostExtraOrder): 0 | 1 | 2 | null {
  if (order.status === 'Requested') return 0;
  if (order.status === 'ReadyToPay') return order.paymentDueAt ? 1 : null;
  if ((order.status === 'Paid' || order.status === 'Fulfilled') && order.paymentDueAt) return 2;
  return null;
}

export function formatDeadline(language: string, iso: string) {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' }).format(new Date(iso));
}

export function timeLeft(language: string, iso: string, now = Date.now()) {
  const minutes = Math.round((Date.parse(iso) - now) / 60_000);
  if (minutes <= 0) return null;
  const format = new Intl.NumberFormat(language, { style: 'unit', unitDisplay: 'long', unit: minutes >= 120 ? 'hour' : 'minute' });
  return format.format(minutes >= 120 ? Math.floor(minutes / 60) : minutes);
}
