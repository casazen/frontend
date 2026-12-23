import { useId, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { ClipboardCheck, SlidersHorizontal } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/shared/error-state';
import { ActivityCard } from '@/components/activities/ActivityCard';
import { useMyActivities } from '@/queries/internalActivities';
import { useProperties } from '@/queries/use-properties';

const STATUS_LABELS: Record<string, string> = {
  Pending: 'activity.status.pending',
  InProgress: 'activity.status.in_progress',
  Completed: 'activity.status.completed',
};

export function StaffActivitiesPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="agency-activities" title={t('activity.staff.title')} description={t('activity.staff.description')} loadingLabel={t('activity.staff.loading')}>
      <AgencyActivities />
    </AgencyFinanceGate>
  );
}

function AgencyActivities() {
  const { t } = useTranslation();
  const { data: activities, isLoading, isError, error, refetch } = useMyActivities();
  const properties = useProperties();

  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  const propertyLabels = useMemo(
    () => new Map((properties.data ?? []).map((property) => [property.id, [property.shortCode, property.name].filter(Boolean).join(' ')])),
    [properties.data],
  );

  const uniqueProperties = useMemo(() => {
    if (!activities) return [];
    const propertyIds = [...new Set(activities.map((a) => a.propertyId))];
    return propertyIds
      .map((id) => ({ id, label: propertyLabels.get(id) || t('activity.unknownProperty') }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [activities, propertyLabels, t]);

  const filteredActivities = useMemo(() => {
    if (!activities) return [];

    return activities.filter((activity) => {
      const matchesProperty = propertyFilter === 'all' || activity.propertyId === propertyFilter;
      const matchesStatus = statusFilter === 'all' || activity.status === statusFilter;
      return matchesProperty && matchesStatus;
    });
  }, [activities, propertyFilter, statusFilter]);

  if (isLoading) {
    return (
      <div className="space-y-4" role="status" data-testid="staff-activities-loading">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <span className="sr-only">{t('activity.staff.loading')}</span>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        testId="staff-activities-error"
        title={t('activity.staff.loadError')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  const active = Number(propertyFilter !== 'all') + Number(statusFilter !== 'all');
  const summary = [
    propertyFilter === 'all' ? t('activity.filter.allProperties') : uniqueProperties.find((property) => property.id === propertyFilter)?.label,
    statusFilter === 'all' ? t('activity.filter.allStatuses') : t(STATUS_LABELS[statusFilter]),
  ].filter(Boolean).join(' · ');

  return (
    <div className="space-y-5">
      <PageHeader title={t('activity.staff.title')} description={t('activity.staff.description')} crumbs="auto" sectionTabs={false} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" role="status">{summary}</p>
        <Button type="button" variant={active > 0 ? 'soft' : 'outline'} size="sm" aria-expanded={filtersOpen} aria-controls={filtersId} onClick={() => setFiltersOpen((open) => !open)} data-testid="activity-filters-button">
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          {active > 0 ? t('listView.filters.buttonCount', { count: active }) : t('listView.filters.button')}
        </Button>
      </div>
      <div id={filtersId} hidden={!filtersOpen} className="rounded-lg border bg-card p-4">
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="property-filter">{t('activity.filter.property')}</Label>
            <Select
              id="property-filter"
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              data-testid="property-filter-select"
            >
              <option value="all">{t('activity.filter.allProperties')}</option>
              {uniqueProperties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status-filter">{t('activity.filter.status')}</Label>
            <Select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              data-testid="status-filter-select"
            >
              <option value="all">{t('activity.filter.allStatuses')}</option>
              <option value="Pending">{t('activity.status.pending')}</option>
              <option value="InProgress">{t('activity.status.in_progress')}</option>
              <option value="Completed">{t('activity.status.completed')}</option>
            </Select>
          </div>
        </div>
      </div>

      {!filteredActivities || filteredActivities.length === 0 ? (
        <div data-testid="staff-activities-empty" className="rounded-lg border bg-card">
          <EmptyState icon={ClipboardCheck} {...(active === 0
            ? { title: t('activity.staff.empty'), description: t('activity.staff.emptyHint') }
            : { title: t('activity.staff.emptyFiltered'), description: t('activity.staff.emptyFilteredHint'), action: { label: t('listView.clear'), onClick: () => { setPropertyFilter('all'); setStatusFilter('all'); } } })} />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-start" data-testid="staff-activities-list">
          {filteredActivities.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} property={propertyLabels.get(activity.propertyId)} />
          ))}
        </div>
      )}
    </div>
  );
}
