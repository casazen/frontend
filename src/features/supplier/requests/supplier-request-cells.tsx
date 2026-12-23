import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { DeskCard } from '@/components/shared/list-view/desk-list-view';
import type { ListCell } from '@/components/shared/list-view/list-types';
import { deskDay, deskTime, requestCode } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import { isOpenServiceDispute } from '@/types/service-dispute';
import type { SupplierServiceRequest } from '@/types/service-request';
import { listedPrice, requestTitle, respondByText } from './request-model';
import { supplierShare, supplierStateOf } from './supplier-state';
import { SupplierStatePill } from './supplier-state-pill';

export const requestWho = (request: SupplierServiceRequest) => [requestCode(request.id), request.clientName?.trim()].filter(Boolean).join(' · ');

export function requestCell(request: SupplierServiceRequest, cell: ListCell, t: TFunction) {
  return (
    <>
      {cell.open(requestTitle(request, t))}
      <span className="mt-0.5 block text-xs text-muted-foreground wrap-break-word">{requestWho(request)}</span>
    </>
  );
}

function requestTimes(request: SupplierServiceRequest, t: TFunction, language: string): { day: string; note: string | null } {
  const start = request.scheduledStart;
  const respond = respondByText(request, language, t);
  if (!start) return { day: t('supplier.requests.facts.whenTbd'), note: respond };
  return { day: deskDay(start, language), note: respond ?? [deskTime(start, language), request.scheduledEnd ? deskTime(request.scheduledEnd, language) : null].filter(Boolean).join('–') };
}

export function RequestWhenCell({ request }: { request: SupplierServiceRequest }) {
  const { t, i18n } = useTranslation();
  const { day, note } = requestTimes(request, t, i18n.language);
  return (
    <>
      {day}
      {note ? <span className="block text-xs leading-5 text-muted-foreground">{note}</span> : null}
    </>
  );
}

interface Received {
  amount: string;
  instead: string | null;
}

/** What the supplier gets for the job; while a complaint is open the same amount is on hold. */
export function receivedText(request: SupplierServiceRequest, t: TFunction, language: string, { onHold = false }: { onHold?: boolean } = {}): Received | null {
  const share = supplierShare(request);
  const cents = share?.cents ?? listedPrice(request);
  const state = supplierStateOf(request);
  if (cents == null || state === 'rejected' || state === 'cancelled') return null;
  const text = (value: number) => exactMoney(value, language, request.price?.currency);
  if (onHold && isOpenServiceDispute(request.dispute?.status)) return { amount: t('supplier.disputes.held', { amount: text(cents) }), instead: null };
  return { amount: text(cents), instead: share && share.cents < share.of ? t('supplier.disputes.insteadOf', { amount: text(share.of) }) : null };
}

export function ReceivedCell({ request, onHold }: { request: SupplierServiceRequest; onHold?: boolean }) {
  const { t, i18n } = useTranslation();
  const received = receivedText(request, t, i18n.language, { onHold });
  if (!received) return <>{['rejected', 'cancelled'].includes(supplierStateOf(request)) ? '—' : t('supplier.requests.facts.priceTbd')}</>;
  return (
    <>
      {received.amount}
      {received.instead ? <span className="block text-xs text-muted-foreground">{received.instead}</span> : null}
    </>
  );
}

export function supplierRequestCard(request: SupplierServiceRequest, t: TFunction, language: string, { onHold = false, note }: { onHold?: boolean; note?: string } = {}): DeskCard {
  const received = receivedText(request, t, language, { onHold });
  const when = requestTimes(request, t, language);
  return {
    title: requestTitle(request, t),
    end: received?.amount ?? '—',
    lines: [requestWho(request), [note ?? [when.day, when.note].filter(Boolean).join(' · '), received?.instead].filter(Boolean).join(' · ')],
    pill: <SupplierStatePill request={request} />,
  };
}
