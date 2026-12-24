import { useContext, useEffect, type ReactNode } from 'react';
import { ChevronRight, Plus, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageCrumbs } from '@/components/layout/page-crumbs';
import { PageHeaderPrimary } from '@/components/layout/page-header-actions';
import { Button } from '@/components/ui/button';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { INTERVENTIONS_PATH, REQUEST_INTERVENTION_PATH } from '@/features/service-requests/interventions/paths';
import { usePageTitle } from '@/hooks/use-page-title';
import type { PageCrumb } from '@/lib/page-crumbs';
import { useUiStore } from '@/store/ui-store';
import { MarketplaceTabs, type MarketplaceSection } from './marketplace-tabs';

interface MarketplaceFrameProps {
  section: MarketplaceSection;
  title: string;
  phoneTitle?: string;
  description?: string;
  crumbs?: PageCrumb[];
  /** «Interventi» and «Richiedi un intervento», where the page is about the suppliers. */
  requests?: boolean;
  children: ReactNode;
}

export function MarketplaceFrame({ section, title, phoneTitle, description, crumbs, requests = false, children }: MarketplaceFrameProps) {
  const { t } = useTranslation();
  const can = useContext(WorkspaceContext)?.hasPermission;
  const setPhoneTitle = useUiStore((state) => state.setPhoneTitle);
  const onPhone = phoneTitle ?? t('marketplace.title');
  usePageTitle(title);
  useEffect(() => {
    setPhoneTitle(onPhone);
    return () => setPhoneTitle(null);
  }, [onPhone, setPhoneTitle]);

  const canRead = requests && can?.('short-rent', 'property.read');
  const canRequest = requests && can?.('short-rent', 'servicerequest.write');
  return (
    <div className="min-w-0 space-y-2.5 md:space-y-5" data-testid="marketplace-page">
      <div className="flex flex-wrap items-end gap-3" data-testid="page-header">
        <div className="min-w-0 flex-1 max-md:sr-only">
          {crumbs ? <div className="mb-1"><PageCrumbs items={crumbs} /></div> : null}
          <h1 className="workspace-title">{title}</h1>
          {description ? <p className="mt-1.5 max-w-[90ch] text-[15px] text-foreground/75">{description}</p> : null}
        </div>
        {canRead || canRequest ? (
          <div className="flex flex-wrap items-center gap-2">
            {canRead ? (
              <Button asChild variant="outline" className="max-md:hidden">
                <Link to={INTERVENTIONS_PATH}>
                  <Wrench aria-hidden="true" className="size-4" />
                  {t('interventions.title')}
                </Link>
              </Button>
            ) : null}
            {canRequest ? <PageHeaderPrimary action={{ label: t('interventions.request'), icon: Plus, to: REQUEST_INTERVENTION_PATH }} mode="bar" /> : null}
          </div>
        ) : null}
      </div>
      <MarketplaceTabs section={section} select={requests} />
      {canRead ? (
        <Link to={INTERVENTIONS_PATH} className="flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-text md:hidden">
          {t('interventions.title')}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      ) : null}
      {children}
    </div>
  );
}
