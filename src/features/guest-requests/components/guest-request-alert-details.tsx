import { useTranslation } from 'react-i18next';
import { useGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import { formatRequestDay, placeOf } from '../guest-request-model';

// The guest's name is left out on purpose: the pop-up can be read by anyone near the screen.
export function GuestRequestAlertDetails({ requestId }: { requestId: string }) {
  const { t, i18n } = useTranslation();
  const request = useGuestExtraRequest(requestId).data;
  if (!request) return null;
  const day = request.serviceStartsAt ? formatRequestDay(request.serviceStartsAt, i18n.language) : '';
  return (
    <div className="space-y-0.5" data-testid="guest-request-alert-details">
      <p className="font-bold leading-snug">{t('guestRequests.alert.toDecide', { name: request.name })}</p>
      <p className="text-[13px] text-foreground/75">{[placeOf(request), day].filter(Boolean).join(' · ')}</p>
    </div>
  );
}
