import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wrench } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { isClosedRequest } from '@/features/service-requests/long-rent/long-rent-request-model';
import { groupRequests, lastStep } from '@/features/service-requests/lib/request-list';
import { formatRomeDateTime, formatStayDate, romeDateOf } from '@/lib/stay-dates';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useServiceRequests } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { propertyServiceRequestPath, propertyTabPath } from '../properties-paths';
import { OverviewActions, OverviewCard, OverviewRow, QUIET_ACTION } from '@/components/shared/overview-card';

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
        <div role="list" className="flex flex-col gap-3.5 max-md:gap-2">
          {all.slice(0, SHOWN).map((request) => <ServiceRow key={request.id} request={request} />)}
        </div>
      )}
      <OverviewActions>
        {canRequest ? (
          <Button asChild variant="ghost" size="sm" className={QUIET_ACTION}>
            <Link to={propertyServiceRequestPath(propertyId)} data-testid="property-overview-request-service">
              <Wrench aria-hidden="true" className="size-4" />
              {t('property.list.actions.requestService')}
            </Link>
          </Button>
        ) : null}
        {all.length > SHOWN ? (
          <Button asChild variant="ghost" size="sm" className={QUIET_ACTION}>
            <Link to={propertyTabPath(propertyId, 'activity')}>{t('property.services.all', { count: all.length })}</Link>
          </Button>
        ) : null}
      </OverviewActions>
    </OverviewCard>
  );
}

function ServiceRow({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const at = request.scheduledStart ?? lastStep(request).at;
  const closed = isClosedRequest(request.status);
  const when = !at ? '' : closed ? formatStayDate(romeDateOf(at), i18n.language, { day: '2-digit', month: '2-digit' }) : formatRomeDateTime(at, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const title = request.serviceName || getServiceCategoryLabel(request.category, t);
  return (
    <OverviewRow
      role="listitem"
      className="last:border-b max-md:last:border-b-0"
      title={<Link to={interventionPath(request.id)} className="hover:underline focus-visible:outline-2 focus-visible:outline-ring">{title}</Link>}
      detail={[when, request.supplierName].filter(Boolean).join(' · ')}
    >
      <StatusBadge kind="request" status={request.status} look="plain" />
    </OverviewRow>
  );
}
