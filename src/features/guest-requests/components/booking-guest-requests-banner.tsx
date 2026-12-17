import { useState } from 'react';
import { Gift } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GuestExtraRequest } from '@/types/guest-extra-request.types';
import { summaryOf } from '../guest-request-model';
import { GuestRequestDecision } from './guest-request-decision';
import { GuestRequestDeclineDialog } from './guest-request-decline-dialog';

export function BookingGuestRequestsBanner({ requests }: { requests: readonly GuestExtraRequest[] }) {
  const { t, i18n } = useTranslation();
  const [declining, setDeclining] = useState<GuestExtraRequest | null>(null);
  if (requests.length === 0) return null;

  return (
    <section
      aria-label={t('guestRequests.banner.label')}
      data-testid="booking-guest-requests-banner"
      className="flex flex-col gap-3 rounded-[10px] border border-warning-border bg-warning-soft p-3.5 text-sm"
    >
      {requests.map((request, index) => (
        <div key={request.id} className="flex flex-wrap items-center gap-3.5">
          <Gift aria-hidden="true" className="size-[22px] shrink-0 text-warning-foreground" strokeWidth={1.8} />
          <div className="min-w-[220px] flex-1 leading-[1.45]">
            {index === 0 ? <strong>{t('guestRequests.banner.title', { count: requests.length })} </strong> : null}
            {summaryOf(request, i18n.language, t)}
            {request.guestNote ? <div className="text-[13px] text-warning-foreground">{`«${request.guestNote}»`}</div> : null}
          </div>
          <GuestRequestDecision request={request} onDecline={setDeclining} layout="inline" />
        </div>
      ))}
      <GuestRequestDeclineDialog request={declining} onClose={() => setDeclining(null)} />
    </section>
  );
}
