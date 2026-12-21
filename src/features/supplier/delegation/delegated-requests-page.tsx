import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { startServiceRequest } from '@/api/service-requests.api';
import { refreshSupplierRequests } from '@/queries/refresh-supplier-requests';
import { useCompleteServiceRequest } from '@/queries/use-service-requests';
import { CompleteDialog } from '../requests/complete-dialog';
import { useTranslation } from 'react-i18next';
import { Check, Inbox } from 'lucide-react';
import { toast } from 'sonner';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { SkeletonList } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { useAcceptSupplierRequests, useSupplierInbox } from '@/queries/supplier/use-inbox';
import type { SupplierServiceRequest } from '@/types/service-request';
import { actionsOf, canBulkAccept, requestTitle, requestWhen } from '../requests/request-model';
import { supplierPlaceLabel } from '@/features/service-requests/lib/place';

const T = 'supplier.delegation.requests';
const NOT_AGENCY_REQUEST = 'supplier_delegation_not_agency_request';

function RequestRow({ request, busy, onAccept }: { request: SupplierServiceRequest; busy: boolean; onAccept: () => void }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [draft, setDraft] = useState<SupplierServiceRequest | null>(null);
  const complete = useCompleteServiceRequest();
  const start = useMutation({
    mutationFn: startServiceRequest,
    onSettled: () => refreshSupplierRequests(client),
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t(`${T}.startError`)),
  });
  const when = requestWhen(request, i18n.language);
  const title = requestTitle(request, t);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card p-4" data-testid={`delegated-request-${request.id}`}>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="break-words font-medium first-letter:uppercase">{title}</p>
        <p className="break-words text-sm text-foreground/70">
          {[request.propertyName || (request.propertyId ? null : supplierPlaceLabel(request, t)), when.day, when.time].filter(Boolean).join(' · ')}
        </p>
        <StatusBadge kind="request" status={request.status} perspective="supplier" />
      </div>
      {canBulkAccept(request) ? (
        <Button size="sm" onClick={onAccept} disabled={busy} aria-label={t(`${T}.acceptAria`, { title })} data-testid={`delegated-request-accept-${request.id}`}>
          <Check aria-hidden="true" className="size-4" />
          {t(`${T}.accept`)}
        </Button>
      ) : actionsOf(request).primary === 'complete' ? (
        <div className="flex flex-wrap gap-2">
          {request.status === 'PresoInCarico' && (
            <Button size="sm" variant="outline" disabled={busy || start.isPending || !!draft}
              onClick={() => start.mutate(request.id)}>{t(`${T}.start`)}</Button>
          )}
          <Button size="sm" disabled={busy || start.isPending || !!draft} onClick={() => setDraft(request)}
            data-testid={`delegated-complete-${request.id}`}>{t('supplier.requests.action.complete')}</Button>
        </div>
      ) : null}
      {draft && (
        <CompleteDialog request={draft} isPending={complete.isPending} onCancel={() => setDraft(null)}
          onConfirm={(notes) => complete.mutate({ id: draft.id, notes }, { onSuccess: () => setDraft(null) })} />
      )}
    </li>
  );
}

export function DelegatedRequestsPage() {
  const { t } = useTranslation();
  // The backend keeps the list to the agency's own requests while the agency works on the supplier's behalf.
  const inbox = useSupplierInbox({ status: 'open', pageSize: 50 });
  const accept = useAcceptSupplierRequests();

  const acceptOne = async (id: string) => {
    try {
      const outcome = await accept.mutateAsync([id]);
      const result = outcome.results.find((item) => item.id === id);
      if (result?.accepted) {
        toast.success(t(`${T}.accepted`));
      } else {
        toast.error(t(result?.code === NOT_AGENCY_REQUEST ? `${T}.notAgencyRequest` : `${T}.acceptError`));
      }
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t(`${T}.acceptError`));
    }
  };

  const items = inbox.data?.items ?? [];
  return (
    <div className="min-w-0 space-y-6" data-testid="delegated-requests-page">
      <ServicePageHeader icon={Inbox} title={t(`${T}.title`)} description={t(`${T}.description`)} />
      {inbox.isError ? (
        <ErrorState testId="delegated-requests-error" title={t(`${T}.loadError`)} error={inbox.error} onRetry={() => void inbox.refetch()} />
      ) : !inbox.data ? (
        <SkeletonList items={3} label={t(`${T}.loading`)} />
      ) : items.length === 0 ? (
        <div data-testid="delegated-requests-empty">
          <EmptyState icon={Inbox} title={t(`${T}.emptyTitle`)} description={t(`${T}.emptyDescription`)} />
        </div>
      ) : (
        <ul className="space-y-3" aria-label={t(`${T}.title`)}>
          {items.map((request) => (
            <RequestRow key={request.id} request={request} busy={accept.isPending} onAccept={() => void acceptOne(request.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}
