import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FilterRow, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { RevenueDashboard } from './components/revenue-dashboard';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { useRevenue } from '@/queries/use-payments';
import { useProperties } from '@/queries/use-properties';
import { ArrowLeft } from 'lucide-react';
import { formatStayDate, startOfMonth, todayInRome } from '@/lib/stay-dates';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { REPORT_REVENUE_PATH } from '@/features/reports/reports-pills';

function defaultStartDate(): string {
  return startOfMonth(todayInRome());
}

function defaultEndDate(): string {
  return todayInRome();
}

export function RevenueAnalysis() {
  const { t, i18n } = useTranslation();
  const { data: properties } = useProperties({ mode: 'short' });
  const [propertyId, setPropertyId] = useState('');
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month' | 'year'>('month');

  const selectedPropertyId = useMemo(() => {
    if (propertyId) return propertyId;
    return properties?.[0]?.id ?? '';
  }, [propertyId, properties]);

  const { data: analytics, isLoading } = useRevenue({
    propertyId: selectedPropertyId || undefined,
    startDate,
    endDate,
    groupBy: selectedPropertyId ? undefined : groupBy,
  });

  const changed = [startDate !== defaultStartDate(), endDate !== defaultEndDate(), groupBy !== 'month'];
  const reset = () => {
    setPropertyId('');
    setStartDate(defaultStartDate());
    setEndDate(defaultEndDate());
    setGroupBy('month');
  };

  return (
    <div className="space-y-6" data-testid="revenue-analysis">
      <FilterRow
        testId="revenue-filters"
        label={t('revenue.filters')}
        start={
          <Select aria-label={t('revenue.property')} value={selectedPropertyId} onChange={(event) => setPropertyId(event.target.value)}>
            {(properties ?? []).length === 0 ? <option value="">{t('revenue.noProperties')}</option> : null}
            {(properties ?? []).map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </Select>
        }
        end={
          <FiltersMenu
            count={changed.filter(Boolean).length}
            onClear={propertyId || changed.some(Boolean) ? reset : undefined}
            clearLabel={t('revenue.resetFilters')}
            triggerTestId="revenue-filters-button"
            panelTestId="revenue-filters-panel"
          >
            <FiltersFields>
              <Field label={t('revenue.startDate')}>
                <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
              </Field>
              <Field label={t('revenue.endDate')}>
                <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
              </Field>
              <Field label={t('revenue.groupBy')}>
                <Select value={groupBy} onChange={(event) => setGroupBy(event.target.value as typeof groupBy)}>
                  {(['day', 'week', 'month', 'year'] as const).map((value) => (
                    <option key={value} value={value}>
                      {t(`revenue.period.${value}`)}
                    </option>
                  ))}
                </Select>
              </Field>
            </FiltersFields>
          </FiltersMenu>
        }
      />
      {startDate && endDate ? (
        <p className="text-sm text-muted-foreground" data-testid="revenue-period">
          {formatStayDate(startDate, i18n.language)} – {formatStayDate(endDate, i18n.language)}
        </p>
      ) : null}

      {isLoading ? (
        <LoadingScreen message={t('revenue.loading')} className="h-auto flex-1" />
      ) : analytics ? (
        <RevenueDashboard analytics={analytics} />
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {t('revenue.empty')}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function RevenuePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { flags } = useFeatureFlags();
  // With the unified navigation the analysis is the view «Ricavi» of Report: the old address opens it.
  if (flags.unifiedNavigation) return <Navigate to={REPORT_REVENUE_PATH} replace />;

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title={t('revenue.pageTitle')}
          description={t('revenue.pageDescription')}
          action={
            <Button variant="outline" onClick={() => navigate('/app/short-rent/payments')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('revenue.backToPayments')}
            </Button>
          }
        />

        <RevenueAnalysis />
      </div>
    </AppShell>
  );
}
