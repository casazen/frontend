import { useWorkspace } from '@/hooks/use-workspace';
import { useOnboardingStatus } from '@/queries/use-onboarding-status';
import { BookingSiteNav } from './components/booking-site-nav';
import { useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { useCurrentUser } from '@/queries/use-users';
import { useProperties } from '@/queries/use-properties';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { VetrinaPreviewPanel } from './components/vetrina-preview-panel';
import { VetrinaUrlCopy } from './components/vetrina-url-copy';
import { VetrinaPropertyList } from './components/vetrina-property-list';
import { buildPropertyBookingPath, buildOrgBookingPath, isPropertyPublishable } from '@/lib/booking-url';
import { orgSiteUrl, propertySiteUrl } from '@/lib/booking-link';
import { SitePublicationBanner } from '@/features/onboarding/components/site-publication-banner';
import { useOrgBookingSite } from './domain/use-org-domain';

export function VetrinaPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { org } = useCurrentUser();
  const { data: properties = [], isLoading: propertiesLoading, isError, refetch } = useProperties({ mode: 'short' });
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const { hasPermission } = useWorkspace();
  const { data } = useOnboardingStatus();
  const site = data?.steps?.find((step) => step.key === 'sitePublished');
  const ready = site ? site.state === 'done' : data?.sitePublished;
  const published = properties.filter((p) => isPropertyPublishable({ ...p, complianceStatus: p.complianceStatus ?? undefined }));

  const orgSlug = org?.slug ?? null;
  const orgBookingPath = orgSlug ? buildOrgBookingPath(orgSlug) : null;
  const bookingSite = useOrgBookingSite(org?.id, orgSlug);

  const selectedProperty = published.find((p) => p.id === selectedPropertyId) ?? null;
  const previewPath = orgSlug ? (selectedProperty ? buildPropertyBookingPath(orgSlug, selectedProperty) : orgBookingPath) : null;

  const handlePropertySelect = (id: string) => {
    setSelectedPropertyId((prev) => (prev === id ? null : id));
  };

  return (
    <AppShell>
      {orgBookingPath && bookingSite ? (
        <div className="flex min-w-0 flex-col gap-4 lg:h-[calc(100dvh-var(--header-height)-3rem)] lg:min-h-0">
          <div className="shrink-0">
            <PageHeader
              title={t(flags.unifiedNavigation ? 'nav.bookingEngine' : 'directBooking.title')}
              description={org?.name}
              status={ready ? <span className="text-sm text-success-foreground">{t('directBooking.ready')}</span> : undefined}
            />
            <BookingSiteNav />
            <div className="mt-3 empty:hidden">
              <SitePublicationBanner />
            </div>
          </div>
          <VetrinaUrlCopy url={orgSiteUrl(bookingSite.site)} status={bookingSite.status} variant="inline" />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-5 lg:flex-row">
            <section className="min-w-0 lg:w-[41%] lg:overflow-y-auto">
              <h2 className="flex min-h-11 items-center font-semibold">
                {propertiesLoading || isError
                  ? t('directBooking.propertiesLabel')
                  : t('directBooking.publishedCount', { published: published.length, total: properties.length })}
              </h2>
              {isError ? (
                <div role="alert" className="text-sm">
                  {t('directBooking.loadFailed')}{' '}
                  <button type="button" className="min-h-11 underline" onClick={() => void refetch()}>
                    {t('shared.errorFallback.tryAgain')}
                  </button>
                </div>
              ) : (
                <VetrinaPropertyList
                  properties={properties}
                  isLoading={propertiesLoading}
                  bookingSite={bookingSite}
                  selectedId={selectedProperty?.id ?? null}
                  canReadProperty={hasPermission('short-rent', 'property.read')}
                  onSelect={handlePropertySelect}
                />
              )}
            </section>
            <div className="flex h-[65svh] min-h-80 min-w-0 flex-col overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
              {previewPath ? (
                <VetrinaPreviewPanel
                  bookingSitePath={previewPath}
                  publicUrl={
                    selectedProperty ? propertySiteUrl(bookingSite.site, selectedProperty) : orgSiteUrl(bookingSite.site)
                  }
                />
              ) : (
                <div className="flex flex-1 items-center justify-center p-8 text-center text-muted-foreground">
                  <p className="text-sm">{t('directBooking.selectPropertyHint')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full">
          <PageHeader title={t(flags.unifiedNavigation ? 'nav.bookingEngine' : 'directBooking.title')} description={t('directBooking.description')} />
          <Card className="mt-6">
            <CardContent className="py-12 text-center">
              <Globe className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{t('directBooking.noOrg')}</p>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
