import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock, Minus, Plus, Receipt, Trash2, User } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { cn, formatCurrency } from '@/lib/utils';
import { useRemoveBookingCharge } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import type { BookingMoney, BookingMoneyLine } from '@/types/booking-workspace.types';
import { ChannelLogo } from '../../components/channel-logo';
import { bookingSourceName } from '../../lib/ota-stay';
import { AddChargeDialog } from './add-charge-dialog';
import { chargeName, lineDetail } from './payment-lines';
import { BODY_ROW, DETAIL, FOOT_ROW, HEAD_ROW, PaymentPanel, TD, TH } from './payment-panel';

export function ChargesPanel({ booking, money, canWrite }: { booking: Booking; money: BookingMoney; canWrite: boolean }) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<BookingMoneyLine | null>(null);
  const remove = useRemoveBookingCharge(booking.id);
  const amount = (value: number) => formatCurrency(value, money.currency);
  const plain = (value: number) => amount(value).replace(/[\s\u00a0]*[^\d\s.,-]+[\s\u00a0]*/u, '');
  const share = (payer: BookingMoneyLine['payer']) => money.lines.filter((line) => line.payer === payer).reduce((sum, line) => sum + line.amount, 0);
  const channelShare = money.channelShare ?? share('Channel');
  const guestShare = money.guestShare ?? share('Guest');
  const fiscalColumn = money.lines.some((line) => line.fiscalDocument !== undefined);
  const canAdd = canWrite && money.guestShare !== undefined && !booking.noShowAt && ['Confirmed', 'CheckedIn', 'CheckedOut'].includes(booking.status);
  const removeButton = (line: BookingMoneyLine) => canWrite && line.charge?.addedByHost && !line.charge.settled ? (
    <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 pointer-coarse:size-11" onClick={() => setRemoving(line)}
      aria-label={t('bookingWorkspace.charges.remove', { name: line.charge.name })}>
      <Trash2 aria-hidden="true" className="size-4" />
    </Button>
  ) : null;

  return (
    <PaymentPanel id="booking-owed" flush icon={Receipt} title={t('bookingWorkspace.payments.charges')}
      action={canAdd && (
        <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => setAdding(true)} data-testid="booking-add-charge">
          <Plus aria-hidden="true" className="size-4" />{t('bookingWorkspace.charges.add')}
        </Button>
      )}>
      <table className="w-full text-sm max-md:hidden">
        <thead>
          <tr className={HEAD_ROW}>
            <th scope="col" className={TH}>{t('bookingWorkspace.payments.item')}</th>
            <th scope="col" className={cn(TH, 'text-right')}>{t('bookingWorkspace.payments.amount')}</th>
            <th scope="col" className={TH}>{t('bookingWorkspace.payments.collector')}</th>
            {fiscalColumn && <th scope="col" className={cn(TH, 'whitespace-nowrap')}>{t('bookingWorkspace.payments.fiscal.title')}</th>}
          </tr>
        </thead>
        <tbody>
          {money.lines.map((line, index) => (
            <tr key={line.charge?.id ?? `${line.kind}-${index}`} className={BODY_ROW}>
              <th scope="row" className={cn(TD, 'text-left font-semibold')}>
                <span className="flex items-center justify-between gap-1">
                  <span className="min-w-0 break-words">{chargeName(t, line)}<LineDetail booking={booking} line={line} currency={money.currency} /></span>
                  {removeButton(line)}
                </span>
              </th>
              <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums')}>{amount(line.amount)}</td>
              <td className={TD}><Payer booking={booking} line={line} /></td>
              {fiscalColumn && <td className={TD} data-testid={`booking-money-fiscal-${index}`}><FiscalState line={line} /></td>}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className={FOOT_ROW}>
            <th scope="row" className={cn(TD, 'py-3 text-left font-semibold')}>{t('bookingWorkspace.payments.total')}</th>
            <td className={cn(TD, 'whitespace-nowrap py-3 text-right font-bold tabular-nums')}>{amount(money.total)}</td>
            <td className={cn(TD, 'py-3 font-medium')} colSpan={fiscalColumn ? 2 : undefined}>
              {channelShare > 0
                ? t('bookingWorkspace.payments.split', { channel: plain(channelShare), guest: plain(guestShare) })
                : t('bookingWorkspace.payments.splitGuest', { guest: plain(guestShare) })}
            </td>
          </tr>
        </tfoot>
      </table>

      <ul className="text-sm md:hidden" aria-label={t('bookingWorkspace.payments.charges')}>
        {money.lines.map((line, index) => (
          <li key={line.charge?.id ?? `${line.kind}-${index}`} className={cn(BODY_ROW, 'flex items-start justify-between gap-3 px-4 py-3')}>
            <div className="min-w-0 space-y-1">
              <p className="break-words font-semibold">{chargeName(t, line)}</p>
              <LineDetail booking={booking} line={line} currency={money.currency} />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><Payer booking={booking} line={line} />{fiscalColumn && <><Dot /><FiscalState line={line} /></>}</div>
            </div>
            <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums">{removeButton(line)}{amount(line.amount)}</span>
          </li>
        ))}
        <li className="space-y-0.5 bg-[var(--stone-50)] px-4 py-3">
          <p className="flex justify-between gap-3 text-base font-bold"><span>{t('bookingWorkspace.payments.total')}</span><span className="tabular-nums">{amount(money.total)}</span></p>
          <p className="flex justify-between gap-3 text-xs text-muted-foreground">
            <span>{channelShare > 0 ? t('bookingWorkspace.payments.splitNames') : t('bookingWorkspace.payments.payer.Guest')}</span>
            <span className="tabular-nums">{channelShare > 0 ? `${plain(channelShare)} · ${plain(guestShare)}` : plain(guestShare)}</span>
          </p>
        </li>
      </ul>

      {adding && <AddChargeDialog bookingId={booking.id} onClose={() => setAdding(false)} />}
      <ConfirmationDialog
        open={removing !== null}
        onOpenChange={(open) => { if (!open) setRemoving(null); }}
        title={t('bookingWorkspace.charges.removeTitle', { name: removing?.charge?.name ?? '' })}
        description={t('bookingWorkspace.charges.removeText')}
        confirmLabel={t('bookingWorkspace.charges.removeConfirm')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={() => { if (removing?.charge) remove.mutate(removing.charge.id, { onSettled: () => setRemoving(null) }); }}
      />
    </PaymentPanel>
  );
}

const Dot = () => <span aria-hidden="true" className="text-[var(--stone-400)]">·</span>;

function LineDetail({ booking, line, currency }: { booking: Booking; line: BookingMoneyLine; currency: string }) {
  const { t } = useTranslation();
  const detail = lineDetail(t, line, (value) => formatCurrency(value, currency), booking);
  return detail ? <span className={DETAIL}>{detail}</span> : null;
}

function Payer({ booking, line }: { booking: Booking; line: BookingMoneyLine }): ReactNode {
  const { t } = useTranslation();
  if (line.payer === 'Channel') {
    const channel = bookingSourceName(booking, t);
    return (
      <span className="inline-flex min-w-0 items-center gap-2">
        <ChannelLogo brand={booking.source} origin={booking.origin} variant="chip" className="h-5 w-10" />
        <span className="min-w-0">{t('bookingWorkspace.payments.payerDetail.channel', { channel })}</span>
      </span>
    );
  }
  const key = line.settled === true ? 'paid' : line.settled === false ? (line.kind === 'TouristTax' ? 'onArrival' : 'toPay') : null;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <User aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0">{key ? t(`bookingWorkspace.payments.payerDetail.${key}`) : t('bookingWorkspace.payments.payer.Guest')}</span>
    </span>
  );
}

const FISCAL_VIEW = { Issued: { tone: 'success', icon: Check }, ToIssue: { tone: 'warning', icon: Clock }, NotRequired: { tone: 'neutral', icon: Minus } } as const;

function FiscalState({ line }: { line: BookingMoneyLine }) {
  const { t } = useTranslation();
  if (!line.fiscalDocument) return <span className="text-muted-foreground">—</span>;
  const view = FISCAL_VIEW[line.fiscalDocument];
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <StatusPill tone={view.tone} icon={view.icon} className="whitespace-nowrap">{t(`bookingWorkspace.payments.fiscal.${line.fiscalDocument}`)}</StatusPill>
      {line.fiscalDocument === 'Issued' && line.fiscalDocumentNumber && (
        <span className="text-xs text-muted-foreground">{t('bookingWorkspace.payments.fiscal.number', { number: line.fiscalDocumentNumber })}</span>
      )}
    </span>
  );
}
