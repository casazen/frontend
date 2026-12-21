import { createElement } from 'react';
import { Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { cn } from '@/lib/utils';
import { useWithdrawGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import type { GuestExtraRequest, GuestExtraRequestTab } from '@/types/guest-extra-request.types';
import {
  guestRequestCardId, hintOf, iconOf, pillOf, placeOf, priceOf, quantityOf, stayOf, tabOfRequest, titleOf, whenOf,
} from '../guest-request-model';
import { GuestRequestDecision } from './guest-request-decision';

const LOOK: Record<GuestExtraRequestTab, { card: string; tile: string; hint: string; pill: string }> = {
  todo: {
    card: 'border-warning-border',
    tile: 'bg-primary-soft text-primary-text',
    hint: 'text-warning-foreground',
    pill: 'bg-warning-soft text-warning-foreground',
  },
  pay: {
    card: 'border-border',
    tile: 'bg-info-soft text-info-foreground',
    hint: 'text-info-foreground',
    pill: 'bg-info-soft text-info-foreground',
  },
  done: {
    card: 'border-border',
    tile: 'bg-success-soft text-success-foreground',
    hint: 'text-success-foreground',
    pill: 'bg-success-soft text-success-foreground',
  },
  closed: {
    card: 'border-border',
    tile: 'bg-muted text-foreground/70',
    hint: 'text-foreground/70',
    pill: 'bg-muted text-foreground/85',
  },
};

interface GuestRequestCardProps {
  request: GuestExtraRequest;
  now: number;
  highlighted?: boolean;
  onDecline: (request: GuestExtraRequest) => void;
}

const ICON_PROPS = { className: 'size-6 @xl:size-7', strokeWidth: 1.8 };

export function GuestRequestCard({ request, now, highlighted = false, onDecline }: GuestRequestCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const withdraw = useWithdrawGuestExtraRequest();
  const tab = tabOfRequest(request);
  const look = LOOK[tab];
  const title = titleOf(request, t);
  const titleId = `${guestRequestCardId(request.id)}-title`;
  const price = priceOf(request, locale, t);
  const bookingPath = `${BOOKINGS_PATH}/${encodeURIComponent(request.bookingId)}`;

  return (
    <article
      id={guestRequestCardId(request.id)}
      aria-labelledby={titleId}
      data-testid="guest-request-card"
      data-highlighted={highlighted || undefined}
      tabIndex={highlighted ? -1 : undefined}
      className={cn(
        'grid scroll-mt-24 grid-cols-[48px_minmax(0,1fr)] gap-[18px] rounded-xl border bg-card p-[18px] text-sm @xl:grid-cols-[64px_minmax(0,1fr)_220px]',
        look.card,
        highlighted && 'outline-none ring-2 ring-primary ring-offset-2 ring-offset-background',
      )}
    >
      <span aria-hidden="true" className={cn('grid size-12 place-items-center rounded-xl @xl:size-16', look.tile)}>
        {createElement(iconOf(request), ICON_PROPS)}
      </span>

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id={titleId} className="m-0 text-[17px] font-bold">{title}</h2>
          <span className={cn('rounded-full px-2.5 py-[3px] text-xs font-bold', look.pill)}>{t(pillOf(request).labelKey)}</span>
        </div>
        <p className="leading-[1.45] text-foreground/75">
          <strong className="text-foreground">{request.guestName}</strong>
          {' · '}{placeOf(request)}
          {' · '}{stayOf(request, locale, t)}
          {' · '}<Link to={bookingPath} className="text-primary-text hover:underline">{request.bookingCode}</Link>
        </p>
        <ul className="flex list-none flex-wrap gap-1.5 p-0" aria-label={t('guestRequests.card.detailsLabel')}>
          <li className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px]">{whenOf(request, locale, t)}</li>
          <li className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px]">{quantityOf(request, locale, t)}</li>
          <li className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px] font-bold">{price}</li>
        </ul>
        {request.guestNote ? (
          <blockquote className="m-0 rounded-lg border border-muted bg-background px-3 py-2 italic leading-[normal] text-foreground/85">
            <span className="sr-only">{t('guestRequests.card.noteLabel')} </span>{`“${request.guestNote}”`}
          </blockquote>
        ) : null}
        <p className={cn('flex items-start gap-2 text-[13px] leading-[1.45]', look.hint)}>
          <Clock aria-hidden="true" className="mt-px size-4 shrink-0" />
          <span>{hintOf(request, now, locale, t)}</span>
        </p>
      </div>

      <div className="col-span-full flex flex-col gap-2 @xl:col-span-1">
        {tab === 'todo' ? (
          <GuestRequestDecision request={request} onDecline={onDecline} />
        ) : (
          <>
            <Button asChild variant="outline" className="min-h-11 w-full border-border-strong bg-card">
              <Link to={messagesOfBookingPath(request.bookingId)}>{t('guestRequests.actions.writeGuest')}</Link>
            </Button>
            {request.canWithdraw ? (
              <Button
                type="button"
                variant="ghost"
                className="min-h-10 text-[13px] text-primary-text"
                loading={withdraw.isPending}
                data-testid={`guest-request-withdraw-${request.id}`}
                onClick={() => withdraw.mutate({ id: request.id, bookingId: request.bookingId })}
              >
                {t('guestRequests.actions.withdraw')}
              </Button>
            ) : null}
          </>
        )}
        <Link to={bookingPath} className="py-1.5 text-center text-[13px] font-semibold text-primary-text hover:underline">
          {t('guestRequests.actions.openBooking')}
        </Link>
      </div>
    </article>
  );
}
