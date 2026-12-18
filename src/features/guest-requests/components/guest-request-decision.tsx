import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useApproveGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import type { GuestExtraRequest } from '@/types/guest-extra-request.types';
import { agreedTimeLabelKey, guestRequestPath, initialAgreedTime, isAgreedTime, priceOf } from '../guest-request-model';

interface GuestRequestDecisionProps {
  request: GuestExtraRequest;
  onDecline: (request: GuestExtraRequest) => void;
  layout?: 'stack' | 'inline';
}

// The banner has no time field: it approves at the time the guest asked, and without one it opens the request on its page.
export function GuestRequestDecision({ request, onDecline, layout = 'stack' }: GuestRequestDecisionProps) {
  const { t, i18n } = useTranslation();
  const approve = useApproveGuestExtraRequest();
  const [time, setTime] = useState(() => initialAgreedTime(request));
  const timeId = useId();
  const stack = layout === 'stack';
  const timeMissing = request.needsTime && !isAgreedTime(time);
  const label = stack ? t('guestRequests.actions.approveFor', { amount: priceOf(request, i18n.language, t) }) : t('guestRequests.actions.approve');
  const buttonClass = stack ? 'min-h-11 w-full' : 'min-h-10 px-4';

  const approveButton = !stack && timeMissing ? (
    <Button asChild className={cn(buttonClass, 'font-bold')}>
      <Link to={guestRequestPath(request.id, 'approve')} data-guest-request-approve="">{label}</Link>
    </Button>
  ) : (
    <Button
      type="button"
      className={cn(buttonClass, 'font-bold')}
      data-guest-request-approve=""
      data-testid={`guest-request-approve-${request.id}`}
      disabled={timeMissing || approve.isPending}
      loading={approve.isPending}
      onClick={() => approve.mutate({ id: request.id, bookingId: request.bookingId, agreedTime: request.needsTime ? time : undefined })}
    >
      {label}
    </Button>
  );

  return (
    <div className={cn('flex gap-2', stack ? 'flex-col' : 'flex-wrap items-center')}>
      {stack && request.needsTime && (
        <div className="flex flex-col gap-1">
          <label htmlFor={timeId} className="text-xs font-semibold text-foreground/85">{t(agreedTimeLabelKey(request))}</label>
          <Input
            id={timeId}
            type="time"
            required
            value={time}
            disabled={approve.isPending}
            onChange={(event) => setTime(event.target.value)}
            aria-describedby={timeMissing ? `${timeId}-hint` : undefined}
            className="min-h-10 border-[var(--stone-600)] text-[15px]"
          />
          {timeMissing && <p id={`${timeId}-hint`} className="text-xs text-warning-foreground">{t('guestRequests.errors.timeRequired')}</p>}
        </div>
      )}
      {approveButton}
      <Button
        type="button"
        variant="outline"
        className={cn(buttonClass, 'border-border-strong bg-card font-semibold')}
        disabled={approve.isPending}
        data-testid={`guest-request-decline-${request.id}`}
        onClick={() => onDecline(request)}
      >
        {t('guestRequests.actions.decline')}
      </Button>
    </div>
  );
}
