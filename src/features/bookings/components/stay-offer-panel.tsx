import { useEffect, useRef, useState } from 'react';
import { Calendar, Clock, type LucideIcon } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { hostStayChangeApi } from '@/api/stay-change.api';
import { InfoCard } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { Booking } from '@/types';
import type { HostStayChangeState, StayOfferOutcome } from '@/types/stay-change.types';
import { StayChangeFacts } from './stay-change-facts';
import { useStayChangeRows, useStayDates } from './use-stay-change-rows';

type ToldOutcome = Exclude<StayOfferOutcome, 'accepted_to_confirm'>;

const OUTCOMES: Record<ToldOutcome, { icon?: LucideIcon; closed: 'answered' | 'withdrawn' | 'expired' | 'closed' }> = {
  accepted: { closed: 'answered' },
  declined: { closed: 'answered' },
  expired: { icon: Clock, closed: 'expired' },
  withdrawn: { closed: 'withdrawn' },
  unavailable: { closed: 'closed' },
};

interface StayOfferPanelProps {
  booking: Pick<Booking, 'id' | 'checkInDate' | 'checkOutDate'>;
  state: HostStayChangeState;
  onAccepted: () => void;
  reread: () => Promise<unknown>;
}

/** Other dates an agent proposed to the guest: while they wait for an answer the host can take them back, afterwards the host reads how it ended. */
export function StayOfferPanel({ booking, state: { offer, lastOffer }, onAccepted, reread }: StayOfferPanelProps) {
  const { t, i18n } = useTranslation();
  const rows = useStayChangeRows(booking);
  const { range } = useStayDates();
  const [asking, setAsking] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const seenOpen = useRef<string | null>(null);
  const openId = offer?.id;
  const acceptedId = lastOffer?.status === 'accepted' ? lastOffer.id : undefined;
  useEffect(() => {
    if (openId) {
      seenOpen.current = openId;
    } else if (acceptedId && seenOpen.current === acceptedId) {
      seenOpen.current = null;
      onAccepted();
    }
  }, [openId, acceptedId, onAccepted]);
  const withdraw = useMutation({
    mutationFn: (offerId: string) => hostStayChangeApi.withdrawOffer(booking.id, offerId),
    // The guest may have answered in the meantime: the state read again tells what really happened.
    onSettled: () => reread(),
  });
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const text = (key: string) => t(`bookingWorkspace.portal.offer.${key}`);

  const outcome = !offer && lastOffer && lastOffer.status !== 'accepted_to_confirm' ? { ...lastOffer, status: lastOffer.status } : null;
  const good = outcome?.status === 'accepted';
  return (
    <>
      {offer ? (
        <InfoCard divided title={text('title')} titleRef={title} data-testid="booking-stay-offer"
          status={<StatusPill tone="info">{text('waiting')}</StatusPill>}>
          <NoticeBar tone="info" icon={Calendar}>{text('intro')}</NoticeBar>
          <StayChangeFacts rows={[...rows(offer), { label: text('until'), value: <time dateTime={offer.expiresAt}>{when(offer.expiresAt)}</time> }]} />
          {withdraw.isError && withdraw.variables === offer.id && <NoticeBar tone="danger">{text('withdrawError')}</NoticeBar>}
          <div className="flex flex-wrap justify-end gap-2 max-md:*:flex-1">
            <Button ref={trigger} size="sm" variant="danger-outline" className="pointer-coarse:min-h-11" disabled={withdraw.isPending} onClick={() => setAsking(true)}>{text('withdraw')}</Button>
          </div>
        </InfoCard>
      ) : outcome ? (
        <InfoCard divided title={text('title')} titleRef={title} data-testid="booking-stay-offer-outcome" data-outcome={outcome.status}
          status={<StatusPill tone={good ? 'success' : 'neutral'}>{text(`outcome.${outcome.status}.state`)}</StatusPill>}>
          <NoticeBar tone={good ? 'success' : 'neutral'} icon={OUTCOMES[outcome.status].icon}>{text(`outcome.${outcome.status}.text`)}</NoticeBar>
          <StayChangeFacts rows={[
            { label: text('proposedDates'), value: range(outcome.checkIn, outcome.checkOut) },
            { label: text('proposedTotal'), value: formatCurrency(outcome.total, outcome.currency) },
            { label: text(`closed.${OUTCOMES[outcome.status].closed}`), value: <time dateTime={outcome.closedAt}>{when(outcome.closedAt)}</time> },
          ]} />
        </InfoCard>
      ) : null}
      <ConfirmationDialog
        open={asking && Boolean(offer)}
        onOpenChange={setAsking}
        title={text('withdrawTitle')}
        description={text('withdrawText')}
        confirmLabel={text('withdraw')}
        variant="danger-outline"
        isLoading={withdraw.isPending}
        onConfirm={async () => { if (offer) await withdraw.mutateAsync(offer.id).catch(() => undefined); }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (trigger.current ?? title.current)?.focus();
        }}
      />
    </>
  );
}
