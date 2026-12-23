import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wrench } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { groupRequests, lastStep } from '@/features/service-requests/lib/request-list';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useServiceRequests } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { propertyServiceRequestPath, propertyTabPath } from '../properties-paths';
import { OverviewCard, OverviewRow } from '@/components/shared/overview-card';

const SHOWN = 4;

export function PropertyServicesCard({ propertyId, canRequest }: { propertyId: string; canRequest: boolean }) {
  const { t } = useTranslation();
  const requests = useServiceRequests({ propertyId, pageSize: 50 });
  const all = useMemo(() => {
    const { toFollow, closed } = groupRequests(requests.data?.items ?? []);
    return [...toFollow, ...closed];
  }, [requests.data]);

  return (
    <OverviewCard title={t('property.services.title')} data-testid="property-services-card">
      {requests.isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('serviceRequest.listLoading')}</span>
          <Skeleton aria-hidden="true" className="h-10 w-full motion-reduce:animate-none" />
        </div>
      ) : requests.isError ? (
        <ErrorState testId="property-services-error" title={t('serviceRequest.listLoadError')} error={requests.error} onRetry={() => void requests.refetch()} />
      ) : all.length === 0 ? (
        <p className="text-sm text-foreground/70">{t('serviceRequest.emptyForProperty')}</p>
      ) : (
        <ul role="list" className="space-y-3">
          {all.slice(0, SHOWN).map((request) => <li key={request.id}><ServiceRow request={request} /></li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {canRequest ? (
          <Button asChild variant="ghost" size="sm">
            <Link to={propertyServiceRequestPath(propertyId)} data-testid="property-overview-request-service">
              <Wrench aria-hidden="true" className="size-4" />
              {t('property.list.actions.requestService')}
            </Link>
          </Button>
        ) : null}
        {all.length > SHOWN ? (
          <Button asChild variant="ghost" size="sm">
            <Link to={propertyTabPath(propertyId, 'activity')}>{t('property.services.all', { count: all.length })}</Link>
          </Button>
        ) : null}
      </div>
    </OverviewCard>
  );
}

function ServiceRow({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const at = request.scheduledStart ?? lastStep(request).at;
  const when = at ? formatRomeDateTime(at, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const title = request.serviceName || getServiceCategoryLabel(request.category, t);
  return (
    <OverviewRow
      title={<Link to={interventionPath(request.id)} className="hover:underline focus-visible:outline-2 focus-visible:outline-ring">{title}</Link>}
      detail={[when, request.supplierName].filter(Boolean).join(' · ')}
    >
      <StatusBadge kind="request" status={request.status} />
    </OverviewRow>
  );
}
