import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileUp, Plus } from 'lucide-react';
import { LONG_RENT_PROPERTIES_PATH, LONG_RENT_PROPERTY_CREATE_PATH } from '@/features/properties/long-rent/paths';
import { PageHeader } from '@/components/layout/page-header';
import { ListView } from '@/components/shared/list-view/list-view';
import { Button } from '@/components/ui/button';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useWorkspace } from '@/hooks/use-workspace';
import { useLeases } from '@/queries/use-leases';
import { LongRentGuide } from '@/features/onboarding/components/long-rent-guide';
import type { LeaseSummary } from '@/types';
import { useLeasesList } from './lease-list';

const LEASE_CREATE_PATH = '/app/long-rent/leases/new';
const DOCUMENTS_UPLOAD_PATH = '/app/long-rent/documents/upload';

const START_STEPS = [
  { key: 'property', href: LONG_RENT_PROPERTY_CREATE_PATH },
  { key: 'ape', href: LONG_RENT_PROPERTIES_PATH },
  { key: 'lease', href: LEASE_CREATE_PATH },
] as const;

/** First visit with no contracts: the three steps, in order, instead of a single "create" button. */
function LongRentStartGuide() {
  const { t } = useTranslation();

  return (
    <ol className="mx-auto grid max-w-2xl gap-3 text-left" data-testid="long-rent-start-guide">
      {START_STEPS.map((step, index) => (
        <li key={step.key} className="flex gap-3 rounded-lg border bg-card p-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {index + 1}
          </span>
          <div className="min-w-0 space-y-1">
            <p className="font-medium">{t(`leases.guide.${step.key}.title`)}</p>
            <p className="text-sm text-muted-foreground">{t(`leases.guide.${step.key}.description`)}</p>
            <Button variant={index === 0 ? 'default' : 'outline'} size="sm" asChild>
              <Link to={step.href}>{t(`leases.guide.${step.key}.cta`)}</Link>
            </Button>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function LeasesPage() {
  const { t } = useTranslation();
  const list = useLeasesList();
  const viewsScope = useListViewsScope();
  const { hasPermission } = useWorkspace();
  const canCreate = hasPermission('long-rent', 'lease.create');

  const { data, isLoading, isError, error, refetch } = useLeases(undefined, { refetchOnMount: true });
  const leases: readonly LeaseSummary[] = data ?? [];
  const noLeasesAtAll = !isLoading && !isError && leases.length === 0;

  return (
    <div className="min-w-0 space-y-6" data-testid="leases-page">
      <PageHeader
        title={t('nav.leases')}
        description={t('leaseList.description')}
        crumbs="auto"
        primary={canCreate ? { label: t('longRentOverview.actions.createLease'), icon: Plus, to: LEASE_CREATE_PATH, testId: 'lease-list-new' } : undefined}
        secondary={canCreate ? [{ label: t('cfDocuments.title'), icon: FileUp, to: DOCUMENTS_UPLOAD_PATH }] : []}
        mobilePrimary="fab"
      />

      <LongRentGuide />

      <ListView<LeaseSummary>
        list={list}
        rows={leases}
        isLoading={isLoading}
        isError={isError && !isLoading}
        error={error}
        errorTitle={t('leases.loadError')}
        onRetry={() => void refetch()}
        viewsScope={viewsScope}
        testId="lease-list"
      />

      {noLeasesAtAll ? <LongRentStartGuide /> : null}
    </div>
  );
}
