import { useTranslation } from 'react-i18next';
import type { SupplierServiceRequest } from '@/types/service-request';
import { receivedText, requestTimes } from './supplier-request-cells';
import { supplierStateOf } from './supplier-state';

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

