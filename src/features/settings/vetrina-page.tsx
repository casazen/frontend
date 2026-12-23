import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Link2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { SitePublicationBanner } from '@/features/onboarding/components/site-publication-banner';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { orgSiteUrl, propertySiteUrl } from '@/lib/booking-link';
import { buildOrgBookingPath, buildPropertyBookingPath, isPropertyOnSite } from '@/lib/booking-url';
import { useOnboardingStatus } from '@/queries/use-onboarding-status';
import { useProperties } from '@/queries/use-properties';
import { useCurrentUser } from '@/queries/use-users';
import type { Property } from '@/types';
import { BookingLinkDialog } from './components/booking-link-dialog';
import { BookingSiteNav } from './components/booking-site-nav';
import { VetrinaPreviewPanel } from './components/vetrina-preview-panel';
import { VetrinaPropertyList } from './components/vetrina-property-list';
import { VetrinaUrlCopy } from './components/vetrina-url-copy';
import { useOrgBookingSite } from './domain/use-org-domain';

const isOnSite = (property: Property) => isPropertyOnSite({ ...property, complianceStatus: property.complianceStatus ?? undefined });

export function VetrinaPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { org } = useCurrentUser();
  const { data: properties = [], isLoading: propertiesLoading, isError, refetch } = useProperties({ mode: 'short' });
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [linkPropertyId, setLinkPropertyId] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const { hasPermission } = useWorkspace();
  const { data } = useOnboardingStatus();
  const siteStep = data?.steps?.find((step) => step.key === 'sitePublished');
  const ready = siteStep ? siteStep.state === 'done' : data?.sitePublished;
  const published = properties.filter(isOnSite);

  const orgSlug = org?.slug ?? null;
  const bookingSite = useOrgBookingSite(org?.id, orgSlug);
  const title = t(flags.unifiedNavigation ? 'nav.bookingEngine' : 'directBooking.title');

  if (!orgSlug || !bookingSite) {
    return (
      <AppShell>
        <div className="space-y-5">
          <PageHeader title={title} description={t('directBooking.description')} />
          <Alert
            variant="warning"
            action={
              <Button asChild variant="outline" size="sm">
                <Link to={`${SETTINGS_ROOT}/agency`}>{t('directBooking.organizationData')}</Link>
              </Button>
            }
          >
            {t('directBooking.noOrg')}
          </Alert>
        </div>
      </AppShell>
    );
  }

  const selectedProperty = published.find((property) => property.id === selectedPropertyId) ?? null;
  const linkProperty = properties.find((property) => property.id === linkPropertyId) ?? null;
  const canReadProperty = hasPermission('short-rent', 'property.read');
  const defaultLinkProperty = selectedProperty ?? published[0];

  const selectProperty = (id: string) => {
    setSelectedPropertyId((previous) => (previous === id ? null : id));
    if (id !== selectedPropertyId && window.matchMedia?.('(max-width: 1023px)').matches) {
      previewRef.current?.scrollIntoView({ block: 'start' });
    }
  };

  const openLink = (property: Property) => {
    setLinkPropertyId(property.id);
    setLinkOpen(true);
  };

  return (
    <AppShell>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeader title={title} description={org?.name} />
        <BookingSiteNav />
        <SitePublicationBanner />
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm">
          {ready ? (
            <Badge variant="success" className="gap-1 rounded-full font-semibold">
              <Check className="size-3" aria-hidden />
              {t('directBooking.ready')}
            </Badge>
          ) : null}
          <p>{t('directBooking.description')}</p>
        </div>
        <VetrinaUrlCopy url={orgSiteUrl(bookingSite.site)} status={bookingSite.status} />
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
          <Card className="min-w-0">
            <h2 className="flex min-h-[4.0625rem] items-center border-b px-5 text-base font-semibold">
              {propertiesLoading || isError
                ? t('directBooking.propertiesLabel')
                : t('directBooking.publishedCount', { published: published.length, total: properties.length })}
            </h2>
            <div className="flex flex-col gap-3.5 px-5 py-4 max-sm:px-3">
              <VetrinaPropertyList
                properties={properties}
                isLoading={propertiesLoading}
                isError={isError}
                onRetry={() => void refetch()}
                bookingSite={bookingSite}
                selectedId={selectedProperty?.id ?? null}
                canReadProperty={canReadProperty}
                canPublish={hasPermission('short-rent', 'property.write')}
                onSelect={selectProperty}
                onLink={openLink}
              />
              {defaultLinkProperty ? (
                <Button type="button" variant="outline" size="sm" className="self-start max-sm:w-full" onClick={() => openLink(defaultLinkProperty)}>
                  <Link2 className="size-4" aria-hidden />
                  {t('directBooking.bookingLinkAction')}
                </Button>
              ) : null}
            </div>
          </Card>
          <div ref={previewRef} className="min-w-0 scroll-mt-20">
            <VetrinaPreviewPanel
              // The frame is a page of its own: only a new one shows a home that was just published or hidden.
              key={published.map((property) => property.id).join()}
              bookingSitePath={selectedProperty ? buildPropertyBookingPath(orgSlug, selectedProperty) : buildOrgBookingPath(orgSlug)}
              publicUrl={selectedProperty ? propertySiteUrl(bookingSite.site, selectedProperty) : orgSiteUrl(bookingSite.site)}
              property={selectedProperty}
            />
          </div>
        </div>
      </div>
      {linkProperty ? (
        <BookingLinkDialog
          key={linkProperty.id}
          open={linkOpen}
          onOpenChange={setLinkOpen}
          property={linkProperty}
          publishable={isOnSite(linkProperty)}
          bookingSite={bookingSite}
        />
      ) : null}
    </AppShell>
  );
}
