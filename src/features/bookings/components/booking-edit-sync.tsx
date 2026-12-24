import type { HTMLAttributes, ReactNode } from 'react';
import { Ban, RefreshCw, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { Booking, OctorateVersion } from '@/types';
import { stayDateOf } from '../lib/booking-price';
import { syncReasonKey, syncRetriesByItself } from '../lib/octorate-sync';

interface BookingEditSyncProps {
  booking: Booking;
  busy: boolean;
  retryError: string | null;
  /** "Retry now" asks for the push again; `overwrite` writes CasaZen's version over the one that changed in the channel manager. */
  onRetry: (overwrite: boolean) => void;
  onUseChannelVersion?: () => void;
  waitOver?: boolean;
  onCheckAgain?: () => void;
  checking?: boolean;
}

/**
 * Where the push of an edit to the channel manager stands (E08/F03/US02, NF-75, NF-74), read from `octorateSync` of the booking: being sent (or, once the page has stopped
 * waiting for it, not answered yet, with «Check again»), failed with its reason and "Retry now", or, for a change the channel manager refused because the reservation
 * changed there, in conflict with both versions and the two choices (any other refusal, as the dates of a creation taken there, is a failure with its reason). `Synced` says
 * nothing, and so does a booking that is not mirrored: this is a notice for what is not done, never a success the server did not confirm. A conflict is `role="alert"` by
 * hand: an `Alert` announces only the danger variant by itself.
 */
export function BookingEditSync({ booking, busy, retryError, onRetry, onUseChannelVersion, waitOver = false, onCheckAgain, checking = false }: BookingEditSyncProps) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const sync = booking.octorateSync;
  if (!sync || sync.state === 'Synced') return null;

  if (sync.state === 'Pending') {
    return waitOver ? (
      <SyncRow
        testId="booking-sync-waiting"
        pill={<StatusPill tone="info" icon={RefreshCw}>{t('booking.edit.sync.pill.pending')}</StatusPill>}
        title={t('booking.edit.sync.waiting')}
        action={onCheckAgain && (
          <Button size="sm" variant="outline" disabled={busy} loading={checking} onClick={onCheckAgain} data-testid="booking-sync-check-again">
            {t('booking.edit.sync.checkAgain')}
          </Button>
        )}
      />
    ) : (
      <SyncRow
        role="status"
        testId="booking-sync-pending"
        pill={<StatusPill tone="info" icon={RefreshCw}>{t('booking.edit.sync.pill.pending')}</StatusPill>}
        title={t('booking.edit.sync.pending')}
      />
    );
  }

  if (sync.state === 'NotAllowedByChannel') {
    return (
      <SyncRow
        testId="booking-sync-not-allowed"
        pill={<StatusPill icon={Ban}>{t('booking.edit.sync.pill.notAllowed')}</StatusPill>}
        title={t('booking.edit.sync.notAllowedTitle')}
      >
        <p>{t('booking.edit.sync.notAllowed')}</p>
      </SyncRow>
    );
  }

  const versionsInConflict = sync.state === 'Conflict' && sync.lastOperation === 'Update';

  if (!versionsInConflict) {
    return (
      <SyncRow
        role="alert"
        testId="booking-sync-failed"
        data-state={sync.state}
        data-code={sync.errorCode ?? undefined}
        pill={<StatusPill tone="danger" icon={TriangleAlert}>{t('booking.edit.sync.pill.failed')}</StatusPill>}
        title={t('booking.edit.sync.failed.title')}
        action={sync.canRetry && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onRetry(false)} data-testid="booking-sync-retry">{t('booking.edit.sync.retry')}</Button>
        )}
      >
        <p>{t(syncReasonKey(sync.errorCode))}</p>
        {syncRetriesByItself(sync.errorCode) ? (
          <p>{t('booking.edit.sync.failed.retrying')}</p>
        ) : sync.canRetry ? (
          <p>{t('booking.edit.sync.failed.askAgain')}</p>
        ) : null}
        {retryError && <p className="text-destructive">{retryError}</p>}
      </SyncRow>
    );
  }

  const missing = t('booking.edit.conflict.notAvailable');
  const day = (value: string | null | undefined) =>
    value ? formatStayDate(stayDateOf(value), i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }) : missing;
  const theirs: OctorateVersion | null | undefined = sync.octorateVersion;
  const versionOf = (checkIn: string | null | undefined, checkOut: string | null | undefined, guests: number | null | undefined, price: number | null | undefined) => ({
    dates: `${day(checkIn)} → ${day(checkOut)}`,
    guests: typeof guests === 'number' ? t('booking.list.guestCount', { count: guests }) : missing,
    price: typeof price === 'number' ? formatCurrency(price, booking.currency ?? 'EUR') : missing,
  });
  const withTotal = typeof theirs?.total === 'number';
  const priced = withTotal || typeof theirs?.lodging === 'number';
  const ours = versionOf(booking.checkInDate, booking.checkOutDate, booking.numberOfGuests, withTotal ? booking.totalPrice : booking.basePrice);
  const other = versionOf(theirs?.checkIn, theirs?.checkOut, theirs?.guests, theirs?.total ?? theirs?.lodging);
  const rows = (['dates', 'guests', ...(priced ? (['price'] as const) : [])] as const);
  const rowLabel = { dates: t('booking.edit.review.dates'), guests: t('booking.edit.review.guests'), price: t(withTotal ? 'booking.edit.conflict.total' : 'booking.edit.conflict.lodging') };

  const keep = sync.canRetry && (
    <Button size="sm" variant="ink" className="max-md:w-full" disabled={busy} onClick={() => onRetry(true)} data-testid="booking-sync-keep-casazen">
      {t('booking.edit.conflict.keepCasazen')}
    </Button>
  );
  const use = onUseChannelVersion && (
    <Button size="sm" variant="outline" className="max-md:w-full" disabled={busy} onClick={onUseChannelVersion} data-testid="booking-sync-use-channel">
      {t('booking.edit.conflict.useChannelManager')}
    </Button>
  );
  const hints = [withTotal && t('booking.edit.conflict.totalHint'), keep && t('booking.edit.conflict.keepCasazenHint'), use && t('booking.edit.conflict.useChannelManagerHint')].filter(Boolean).join(' ');
  const problem = retryError && <p className="text-sm text-destructive">{retryError}</p>;

  if (phone) {
    const version = (label: string, values: typeof ours, action: ReactNode, testId: string) => (
      <section aria-label={label} className="space-y-2 rounded-lg border bg-card p-3.5" data-testid={testId}>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</h3>
        <p className="text-[13px]">{rows.map((row) => values[row]).join(' · ')}</p>
        {action || null}
      </section>
    );
    return (
      <div role="alert" className="space-y-2.5" data-testid="booking-sync-conflict">
        <Alert variant="warning" title={t('booking.edit.conflict.title')}>{t('booking.edit.conflict.description')}</Alert>
        {version(t('booking.edit.conflict.casazen'), ours, keep, 'booking-conflict-casazen')}
        {version(t('booking.edit.conflict.channelManager'), other, use, 'booking-conflict-channel')}
        {hints && <p className="text-xs text-muted-foreground">{hints}</p>}
        {problem}
      </div>
    );
  }

  return (
    <InfoCard divided role="alert" icon={TriangleAlert} tone="warning" title={t('booking.edit.conflict.title')} data-testid="booking-sync-conflict">
      <p className="text-[13px]">{t('booking.edit.conflict.description')}</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted text-left text-xs">
            <td className="w-40" />
            <th scope="col" className="px-3 py-2.5 font-semibold">{t('booking.edit.conflict.casazen')}</th>
            <th scope="col" className="px-3 py-2.5 font-semibold">{t('booking.edit.conflict.channelManager')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row} className="border-b border-muted">
              <th scope="row" className="px-3 py-2.5 text-left font-semibold">{rowLabel[row]}</th>
              <td className="px-3 py-2.5 tabular-nums" data-testid={`booking-conflict-casazen-${row}`}>{ours[row]}</td>
              <td className="px-3 py-2.5 tabular-nums" data-testid={`booking-conflict-channel-${row}`}>{other[row]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-2">{keep}{use}</div>
      {hints && <p className="text-xs text-muted-foreground">{hints}</p>}
      {problem}
    </InfoCard>
  );
}

interface SyncRowProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  pill: ReactNode;
  title: string;
  action?: ReactNode;
  testId: string;
}

function SyncRow({ pill, title, action, testId, children, ...props }: SyncRowProps) {
  const { t } = useTranslation();
  return (
    <InfoCard divided title={t('booking.edit.sync.title')} data-testid={testId} {...props}>
      <div className="flex flex-wrap items-start gap-3 max-md:flex-col max-md:items-stretch">
        <span className="shrink-0">{pill}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold wrap-break-word">{title}</p>
          <div className="text-[13px] text-muted-foreground wrap-break-word">{children}</div>
        </div>
        {action || null}
      </div>
    </InfoCard>
  );
}
