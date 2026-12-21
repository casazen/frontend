import {
  CalendarDays,
  Calculator,
  FileSignature,
  Globe,
  Handshake,
  Landmark,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isDemoMode } from '@/config/demo.config';
import type { SiteLegal } from '../site-config';
import { sitePageById } from '../site-pages';
import { BrowserFrame, ChannelsCatalogue, ChannelsStrip } from './home-showcase';
import { ItalyJourney } from './italy-journey';
import { CardGrid, FeatureCard, FeatureDetails, PageHeader, Section, SecondaryLink, type Tint } from './site-blocks';
import { TourEntry, PublicTour } from './demo-tour';
import { InviteCta } from './site-pages-content';

interface RentGroup {
  key: string;
  icon: LucideIcon;
  tint: Tint;
  items: readonly string[];
}

const SHORT_GROUPS: readonly RentGroup[] = [
  { key: 'compliance', icon: ShieldCheck, tint: 'terra', items: ['complianceItem1', 'complianceItem2', 'complianceItem3', 'complianceItem4'] },
  { key: 'touristTax', icon: Landmark, tint: 'ametista', items: ['touristTaxItem1', 'touristTaxItem2', 'touristTaxItem3'] },
  { key: 'booking', icon: Globe, tint: 'ink', items: ['bookingItem1', 'bookingItem2', 'bookingItem3', 'bookingItem4'] },
  { key: 'calendar', icon: CalendarDays, tint: 'savoia', items: ['calendarItem1', 'calendarItem2'] },
  { key: 'suppliers', icon: Handshake, tint: 'salvia', items: ['suppliersItem1', 'suppliersItem2'] },
];

const LONG_GROUPS: readonly RentGroup[] = [
  { key: 'contracts', icon: FileSignature, tint: 'savoia', items: ['longRentItem1'] },
  { key: 'rent', icon: Wallet, tint: 'salvia', items: ['longRentItem2'] },
  { key: 'deadlines', icon: CalendarDays, tint: 'terra', items: ['longRentItem3'] },
  { key: 'tax', icon: Calculator, tint: 'ametista', items: ['fiscalItem1', 'fiscalItem2'] },
];

export function ShortRentPage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('site.shortRent.title')} intro={t('site.shortRent.intro')}
        preview={!isDemoMode && <PublicTour area="short" legal={legal} />}>
        <TourEntry area="short" />
        <SecondaryLink href={sitePageById('longRent').path}>{t('site.shortRent.otherLink')}</SecondaryLink>
        <p className="w-full text-ink-600">{t('site.tour.shortIntro')}</p>
      </PageHeader>
      <ChannelsStrip />
      <Section title={t('site.shortRent.example.title')} intro={t('site.shortRent.example.intro')} tone="cream">
        <ol className="grid gap-5 md:grid-cols-3">
          <li><h3 className="font-semibold">{t('site.shortRent.example.booking')}</h3>
            <p className="mt-2">{t('site.shortRent.example.request')}</p></li>
          <li><h3 className="font-semibold">{t('site.shortRent.example.approve')}</h3>
            <p className="mt-2">{t('site.shortRent.example.replyIt')}</p>
            <p className="mt-2" lang="en">{t('site.shortRent.example.replyEn')}</p></li>
          <li><h3 className="font-semibold">{t('site.shortRent.example.arrival')}</h3>
            <p className="mt-2">{t('site.shortRent.example.verify')}</p></li>
        </ol>
        <p className="my-5 text-sm text-ink-600">{t('site.shortRent.example.limits')}</p>
        <TourEntry area="short" />
      </Section>
      <Section title={t('site.shortRent.featuresTitle')} intro={t('site.shortRent.featuresIntro')}>
        <CardGrid>
          {SHORT_GROUPS.map((group) => (
            <FeatureCard
              key={group.key}
              title={t(`site.features.${group.key}Title`)}
              text={t(`site.features.${group.key}Intro`)}
              icon={group.icon}
              tint={group.tint}
              heading="h3"
              extra
            >
              <FeatureDetails label={t('site.overview.details')} items={group.items.map((item) => t(`site.features.${item}`))} />
            </FeatureCard>
          ))}
        </CardGrid>
      </Section>
      <ItalyJourney />
      <Section title={t('site.shortRent.guides')}>
        <div className="flex flex-wrap gap-3">
          <SecondaryLink href={sitePageById('channels').path}>{t('site.channels.title')}</SecondaryLink>
          <SecondaryLink href="/guida/ospiti-checkin.html">{t('site.shortRent.checkin')}</SecondaryLink>
          <SecondaryLink href="/guida/alloggiati-istat.html">{t('site.shortRent.reporting')}</SecondaryLink>
          <SecondaryLink href="/guida/imposta-soggiorno-documenti.html">{t('site.shortRent.tax')}</SecondaryLink>
          <SecondaryLink href="/guida/sito-prenotazione.html">{t('site.shortRent.website')}</SecondaryLink>
        </div>
      </Section>
      <ChannelsCatalogue />
      <Section title={t('site.shortRent.siteTitle')} intro={t('site.shortRent.siteIntro')} tone="cream">
        <div className="max-w-4xl">
          <BrowserFrame src="/site/host-site.webp" alt={t('site.home.examples.host.alt')} />
          <p className="mt-4 text-sm text-ink-500">{t('site.home.examples.caption')}</p>
        </div>
      </Section>
      <Section title={t('site.home.finalCta.title')} intro={t('site.home.finalCta.text')} tone="terra">
        <InviteCta legal={legal} />
      </Section>
    </>
  );
}

export function LongRentPage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('site.longRent.title')} intro={t('site.longRent.intro')}
        preview={!isDemoMode && <PublicTour area="long" legal={legal} />}>
        <TourEntry area="long" />
        <SecondaryLink href={sitePageById('shortRent').path}>{t('site.longRent.otherLink')}</SecondaryLink>
        <p className="w-full text-ink-600">{t('site.tour.longIntro')}</p>
      </PageHeader>
      <Section title={t('site.longRent.featuresTitle')} intro={t('site.longRent.featuresIntro')}>
        <CardGrid>
          {LONG_GROUPS.map((group) => (
            <FeatureCard
              key={group.key}
              title={t(`site.longRent.groups.${group.key}.title`)}
              text={t(`site.longRent.groups.${group.key}.text`)}
              icon={group.icon}
              tint={group.tint}
              heading="h3"
              extra
            >
              <FeatureDetails label={t('site.overview.details')} items={group.items.map((item) => t(`site.features.${item}`))} />
            </FeatureCard>
          ))}
        </CardGrid>
      </Section>
      <Section title={t('site.longRent.screenTitle')} intro={t('site.longRent.screenIntro')} tone="cream">
        <div className="max-w-4xl">
          <BrowserFrame src="/site/lease.webp" alt={t('site.longRent.screenAlt')} />
          <p className="mt-4 text-sm text-ink-500">{t('site.home.showcase.caption')}</p>
        </div>
      </Section>
      <Section title={t('site.home.finalCta.title')} intro={t('site.home.finalCta.text')} tone="terra">
        <InviteCta legal={legal} />
      </Section>
    </>
  );
}
