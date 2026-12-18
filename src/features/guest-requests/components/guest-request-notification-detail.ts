import { useTranslation } from 'react-i18next';
import { useGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import { priceOf } from '../guest-request-model';

// Like the pop-up, the line leaves out the guest's name: the bell can be read by anyone near the screen.
export function useGuestRequestNotificationDetail(type: string, requestId: string | null): string | null {
  const { t, i18n } = useTranslation();
  const request = useGuestExtraRequest(requestId ?? '', requestId !== null).data;
  if (!request) return null;
  const second = type === 'guest-extra-paid' ? priceOf(request, i18n.language, t) : request.propertyName;
  return [request.name, second].filter(Boolean).join(' · ');
}
