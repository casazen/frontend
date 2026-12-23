import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { FilterPill, FilterRow, FiltersMenu } from '@/components/shared/filter-row';
import { ErrorState } from '@/components/shared/error-state';
import { ActivityCard } from '@/components/activities/ActivityCard';
import { useMyActivities } from '@/queries/internalActivities';
import { useProperties } from '@/queries/use-properties';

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

  const uniqueProperties = useMemo(() => {
    if (!activities) return [];
    const names = new Map((properties.data ?? []).map((property) => [property.id, [property.shortCode, property.name].filter(Boolean).join(' ')]));
    const propertyIds = [...new Set(activities.map((a) => a.propertyId))];
    return propertyIds
      .map((id) => ({ id, label: names.get(id) || id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [activities, properties.data]);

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

  return (
    <div className="space-y-6">
      <PageHeader title={t('activity.staff.title')} description={t('activity.staff.description')} crumbs="auto" />

      <FilterRow
        label={t('listView.filters.title')}
        pillsLabel={t('activity.filter.status')}
        pillsTestId="status-filter-select"
        pills={([
          ['all', 'activity.filter.allStatuses'],
          ['Pending', 'activity.status.pending'],
          ['InProgress', 'activity.status.in_progress'],
          ['Completed', 'activity.status.completed'],
        ] as const).map(([value, labelKey]) => (
          <FilterPill
            key={value}
            aria-pressed={statusFilter === value}
            count={(activities ?? []).filter((activity) => (value === 'all' || activity.status === value) && (propertyFilter === 'all' || activity.propertyId === propertyFilter)).length}
            onClick={() => setStatusFilter(value)}
            data-testid={`status-filter-${value}`}
          >
            {t(labelKey)}
          </FilterPill>
        ))}
        end={
          <FiltersMenu count={propertyFilter === 'all' ? 0 : 1} onClear={propertyFilter === 'all' ? undefined : () => setPropertyFilter('all')} triggerTestId="staff-activities-filters-button" panelTestId="staff-activities-filters-panel">
            <Field label={t('activity.filter.property')}>
              <Select id="property-filter" value={propertyFilter} onChange={(event) => setPropertyFilter(event.target.value)} data-testid="property-filter-select">
                <option value="all">{t('activity.filter.allProperties')}</option>
                {uniqueProperties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.label}
                  </option>
                ))}
              </Select>
            </Field>
          </FiltersMenu>
        }
      />

      {!filteredActivities || filteredActivities.length === 0 ? (
        <Card data-testid="staff-activities-empty">
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {statusFilter === 'all' && propertyFilter === 'all'
                ? t('activity.staff.empty')
                : t('activity.staff.emptyFiltered')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2 xl:items-start" data-testid="staff-activities-list">
          {filteredActivities.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
      )}
    </div>
  );
}
