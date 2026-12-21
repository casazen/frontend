import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { INTERVENTIONS_PATH, REQUEST_INTERVENTION_PATH } from '@/features/service-requests/interventions/paths';
import { Store } from 'lucide-react';
import type { ReactNode } from 'react';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import type { PageCrumb } from '@/lib/page-crumbs';
import { MarketplaceTabs, type MarketplaceSection } from './marketplace-tabs';

interface MarketplaceFrameProps {
  section: MarketplaceSection;
  compact?: boolean;
  title: string;
  description?: string;
  crumbs?: PageCrumb[];
  toolbar?: ReactNode;
  children: ReactNode;
}

export function MarketplaceFrame({ section, compact, title, description, crumbs, toolbar, children }: MarketplaceFrameProps) {
  const { t } = useTranslation();
  const workspace = useContext(WorkspaceContext);
  const permissions = workspace?.hasPermission;
  return (
    <div className={compact ? 'min-w-0 space-y-3' : 'min-w-0 space-y-4'} data-testid="marketplace-page">
      <ServicePageHeader icon={Store} title={title} description={description} crumbs={crumbs}
        action={permissions?.('short-rent', 'property.read') && (
          <div className="flex flex-wrap items-center gap-x-4 text-sm font-medium text-primary-text">
            <Link className="inline-flex min-h-11 items-center hover:underline" to={INTERVENTIONS_PATH}>{t('interventions.title')}</Link>
            {permissions('short-rent', 'servicerequest.write') && <Link className="inline-flex min-h-11 items-center hover:underline" to={REQUEST_INTERVENTION_PATH}>{t('interventions.request')}</Link>}
          </div>
        )}
      />
      <div className={compact
        ? 'grid min-w-0 gap-2 sm:grid-cols-[minmax(12rem,1fr)_minmax(16rem,1fr)] sm:items-center'
        : 'grid min-w-0 gap-3 border-y py-2 lg:grid-cols-[minmax(12rem,1fr)_minmax(16rem,1fr)] lg:items-center'}>
        <MarketplaceTabs section={section} />
        {toolbar ? <div className="min-w-0">{toolbar}</div> : null}
      </div>
      {children}
    </div>
  );
}
