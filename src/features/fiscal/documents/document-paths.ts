export const ACCOUNT_INVOICES_PATH = '/app/account/invoices';
export const FISCAL_DOCUMENTS_PATH = '/app/short-rent/fiscal/documents';

export function fiscalDocumentPath(documentId: string): string {
  return `${FISCAL_DOCUMENTS_PATH}/${encodeURIComponent(documentId)}`;
}

export interface FromBooking {
  id: string;
  name: string;
}

export function fromBookingState(booking: FromBooking): { fromBooking: FromBooking } {
  return { fromBooking: booking };
}

export function fromBookingOf(state: unknown): FromBooking | null {
  if (typeof state !== 'object' || state === null || !('fromBooking' in state)) return null;
  const from = (state as { fromBooking: unknown }).fromBooking;
  if (typeof from !== 'object' || from === null) return null;
  const { id, name } = from as Record<string, unknown>;
  return typeof id === 'string' && id !== '' && typeof name === 'string' && name !== '' ? { id, name } : null;
}
