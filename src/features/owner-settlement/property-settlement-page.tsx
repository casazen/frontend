import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { Building2, Calculator } from 'lucide-react';
import { Tabs } from '@/components/ui/tabs';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useProperties } from '@/queries/use-properties';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { FixedRevenueSection } from './components/fixed-revenue-section';
import { PropertySettlementEditor } from './components/property-settlement-editor';
import { SETTLEMENT_COMPANIES_PATH } from './settlement-model';

const SettlementStudio = lazy(async () => ({
  default: (await import('./simulator/settlement-studio')).SettlementStudio,
}));

export function PropertySettlementPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate
      testId="owner-settlement-page"
      title={t('ownerSettlement.title')}
      description={t('ownerSettlement.description')}
      loadingLabel={t('ownerSettlement.loading')}
    >
      <PropertySettlementBody />
    </AgencyFinanceGate>
  );
}

function PropertySettlementBody() {
  const { t } = useTranslation();
  const properties = useProperties();
  const [params, setParams] = useSearchParams();
  const studio = params.get('view') === 'simulator';
  // Load the simulator on first use, then keep both forms mounted while navigating between them.
  const [visitedStudio, setVisitedStudio] = useState(studio);
  if (studio && !visitedStudio) setVisitedStudio(true);
  const list = Array.isArray(properties.data) ? properties.data : [];
  const asked = params.get('property') ?? '';
  const propertyId = list.some((property) => property.id === asked) ? asked : '';

  const choose = (id: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set('property', id);
        else next.delete('property');
        return next;
      },
      { replace: true },
    );

  return (
    <div className="space-y-6" data-testid="owner-settlement-page">
      <PageHeader title={t('ownerSettlement.title')} description={t('ownerSettlement.description')} crumbs="auto" />
      <Tabs
        label={t('ownerSettlement.title')}
        param="view"
        defaultValue="property"
        items={[
          {
            value: 'property',
            label: t('settlementStudio.propertyTab'),
            icon: Building2,
          },
          {
            value: 'simulator',
            label: t('settlementStudio.studioTab'),
            icon: Calculator,
          },
        ]}
      >
        <div hidden={studio} className="space-y-6">
          <p className="break-words text-sm text-foreground/70">
            {t('ownerSettlement.companiesHint')}{' '}
            <Link to={SETTLEMENT_COMPANIES_PATH} className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
              {t('ownerSettlement.companiesLink')}
            </Link>
          </p>
          {properties.isPending ? (
            <SkeletonCard lines={2} label={t('ownerSettlement.loading')} />
          ) : properties.isError ? (
            <OwnerAccountingError error={properties.error} title={t('ownerSettlement.propertiesError')} onRetry={() => void properties.refetch()} />
          ) : (
            <>
              <Field label={t('ownerSettlement.property')} className="max-w-md">
                <Select value={propertyId} onChange={(event) => choose(event.target.value)} data-testid="settlement-property">
                  <option value="">{t('ownerSettlement.chooseProperty')}</option>
                  {list.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {propertyId ? (
                <div className="space-y-10">
                  <PropertySettlementEditor properties={list} key={propertyId} propertyId={propertyId} />
                  <FixedRevenueSection propertyId={propertyId} />
                </div>
              ) : (
                <p className="text-sm text-foreground/60" data-testid="settlement-no-property">
                  {t('ownerSettlement.noProperty')}
                </p>
              )}
            </>
          )}
        </div>
        {visitedStudio && (
          <div hidden={!studio}>
            <Suspense fallback={<SkeletonCard lines={4} label={t('ownerSettlement.loading')} />}>
              <SettlementStudio />
            </Suspense>
          </div>
        )}
      </Tabs>
    </div>
  );
}
