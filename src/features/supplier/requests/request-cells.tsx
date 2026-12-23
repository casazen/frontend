import { Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CasaZenMark } from '@/components/brand/casazen-mark';
import { Monogram } from '@/components/shared/monogram';
import type { SupplierServiceRequest } from '@/types/service-request';
import { supplierPlaceLabel } from '@/features/service-requests/lib/place';

export function RequestWho({ request }: { request: SupplierServiceRequest }) {
  const client = request.clientName?.trim();
  const sub = [client, request.propertyName].filter(Boolean).join(' · ');
  if (!sub) return null;
  return (
    <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm font-normal text-foreground/70">
      {client ? <Monogram name={client} className="size-5 rounded-full text-[0.6rem] leading-none" /> : null}
      <span className="min-w-0 break-words">{sub}</span>
    </span>
  );
}

export function WhereCell({ request }: { request: SupplierServiceRequest }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="block break-words">{supplierPlaceLabel(request, t)}</span>
      {request.source === 'showcase' ? (
        <span className="flex items-center gap-1.5 text-sm text-foreground/70">
          <Store aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="min-w-0 break-words">{t('supplier.requests.facts.fromShowcase')}</span>
        </span>
      ) : null}
    </>
  );
}

export function SourceCell({ request }: { request: SupplierServiceRequest }) {
  const { t } = useTranslation();
  const showcase = request.source === 'showcase';
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" data-source={showcase ? 'showcase' : 'casazen'}>
      {showcase ? <Store aria-hidden="true" className="size-4 shrink-0 text-foreground/70" /> : <CasaZenMark size={16} />}
      <span className="min-w-0 break-words">{t(showcase ? 'supplier.requests.facts.fromShowcase' : 'supplier.requests.facts.fromHost')}</span>
    </span>
  );
}

