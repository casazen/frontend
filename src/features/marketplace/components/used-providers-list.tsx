import { Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import type { MarketplaceActiveProvider } from '@/types';
import { marketplaceSupplierPath } from '../lib/marketplace-paths';
import { MarketplaceList, MarketplaceRow } from './marketplace-list';

export function UsedProvidersList({ providers }: { providers: readonly MarketplaceActiveProvider[] }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);

  return (
    <MarketplaceList testId="marketplace-used-providers">
      {providers.map((provider) => {
        const testId = `marketplace-provider-${provider.supplierOrgId}`;
        const path = marketplaceSupplierPath(provider.supplierOrgId);
        const facts = [
          provider.openCount > 0 ? t('marketplace.mine.providers.openRequests', { count: provider.openCount }) : null,
          provider.lastCategory ? t('marketplace.mine.providers.lastCategory', { category: getServiceCategoryLabel(provider.lastCategory, t) }) : null,
        ].filter(Boolean);
        const detail = <span data-testid={`${testId}-facts`}>{facts.join(' · ')}</span>;
        if (isPhone) return <MarketplaceRow key={provider.supplierOrgId} testId={testId} openTestId={`${testId}-link`} name={provider.supplierName} detail={detail} to={path} />;
        return (
          <MarketplaceRow
            key={provider.supplierOrgId}
            testId={testId}
            name={provider.supplierName}
            detail={detail}
            leading={
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-primary-soft text-primary-text">
                <Wrench className="size-4" />
              </span>
            }
            trailing={
              <Button asChild variant="outline" size="sm" className="h-9 px-3 text-[13px]">
                <Link to={path} aria-label={t('marketplace.mine.providers.viewAria', { name: provider.supplierName })} data-testid={`${testId}-link`}>
                  {t('marketplace.mine.providers.view')}
                </Link>
              </Button>
            }
          />
        );
      })}
    </MarketplaceList>
  );
}
