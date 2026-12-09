import {
  Calculator,
  CalendarClock,
  CalendarDays,
  Globe,
  Handshake,
  Inbox,
  Info,
  KeyRound,
  Landmark,
  ListChecks,
  Mail,
  ShieldCheck,
  Store,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CasaZenRing } from '@/components/brand/casazen-mark';
import { SEO_FEATURED_GUIDES, SEO_FEATURED_TAX_PAGES, SEO_HUB_PATH, type SeoFeaturedPage } from '@/features/public-seo/seo-paths';
import { homeFaq } from '../site-faq';
import { sitePageById } from '../site-pages';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { AiDeskScene, HeroProofRow } from './ai-desk-scene';
import { PricingSection } from './ai-sections';
import { AreaPrism } from './area-prism';
import { AutonomyCatalogue } from './autonomy-catalogue';
import { DayDeck } from './day-deck';
import { HomeSearch } from './home-search';
import { BrowserFrame, ChannelsCatalogue } from './home-showcase';
import { ItalyJourney } from './italy-journey';
import { AiGyro } from './pms-ai-pillar';
import {
  BulletList,
  CardGrid,
  CheckList,
  Eyebrow,
  Faq,
  FeatureCard,
  IconTile,
  PageHeader,
  PrimaryLink,
  SecondaryLink,
  Section,
  Steps,
  type Tint,
} from './site-blocks';

/**
 * Content of the pages of the public site. Every claim matches a feature that exists today, and the home shows it with
 * screens recorded from the app with example data: there are no customers, ratings or testimonials to quote, and none is invented.
 *
 * Access is still by invitation: there is no sign-up button, the call to action is "ask for an invitation", an e-mail to the configured
 * contact address (`InviteCta`). The public prices of the plans are the ones of `site-pricing.ts` (product owner, 2026-12-09).
 *
 * The home alternates its band tones (cream, ink, white, terra) so that no two neighbours share one. The copy is in `site.*` of
 * it.json and en.json.
 */

/** "Ask for an invitation": an e-mail link when the contact address is configured, otherwise only the notice. */
export function InviteCta({ legal, variant = 'primary' }: { legal: SiteLegal; variant?: 'primary' | 'secondary' }) {
  const { t } = useTranslation();
  const href = inviteHref(legal.email, t('site.invite.subject'));
  if (!href) return <p className="text-ink-600">{t('site.invite.notice')}</p>;
  const Link = variant === 'primary' ? PrimaryLink : SecondaryLink;
  return <Link href={href}>{t('site.invite.cta')}</Link>;
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

function GuideLinks({ title, pages, text }: { title: string; pages: readonly SeoFeaturedPage[]; text: (comune: string) => string }) {
  return (
    <div>
      <h4 className="text-base font-semibold text-ink-800">{title}</h4>
      <ul className="mt-3 flex flex-wrap gap-2">
        {pages.map((page) => (
          <li key={page.path}>
            <a
              href={page.path}
              className="inline-flex min-h-11 items-center rounded-full border border-ink-700/15 bg-white px-3.5 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-terra-500 hover:text-terra-800"
            >
              {text(page.comune)}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TEXT_LINK = 'inline-flex min-h-11 items-center text-terra-700 underline underline-offset-4 hover:text-terra-800';

const SITE_EXAMPLES = [
  { key: 'host', src: '/site/host-site.webp' },
  { key: 'supplier', src: '/site/supplier-site.webp' },
] as const;

function BookingBand() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="sito-diretto-title" className="relative overflow-hidden bg-ink-700">
      <CasaZenRing size={460} color="#ff9b6b" className="pointer-events-none absolute -left-32 -top-40 opacity-[0.1]" />
      <div className="relative mx-auto max-w-6xl px-5 py-14 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-12">
          <div>
            <h2 id="sito-diretto-title" className="text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {t('site.home.booking.title')}
            </h2>
            <p className="mt-4 max-w-[var(--cz-reading-width)] text-base leading-relaxed text-ink-100 sm:text-lg">{t('site.home.booking.text')}</p>
          </div>
          <div className="lg:pt-2">
            <CheckList items={range(4).map((n) => t(`site.home.booking.point${n}`))} onDark />
            <p className="mt-5 text-ink-200">{t('site.home.booking.domain')}</p>
          </div>
        </div>
        <ul
          aria-label={t('site.home.examples.title')}
          tabIndex={0}
          className="cz-snap-row mt-10 grid gap-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:grid-cols-2 lg:mt-12 lg:gap-12"
        >
          {SITE_EXAMPLES.map((item) => (
            <li key={item.key} className="min-w-0">
              <figure>
                <BrowserFrame src={item.src} alt={t(`site.home.examples.${item.key}.alt`)} />
                <figcaption className="mt-4">
                  <h3 className="font-display text-xl font-semibold text-white">{t(`site.home.examples.${item.key}.title`)}</h3>
                  <p className="mt-2 text-base leading-relaxed text-ink-100">{t(`site.home.examples.${item.key}.text`)}</p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-ink-200">{t('site.home.examples.caption')}</p>
      </div>
    </section>
  );
}

function FaqBand() {
  const { t, i18n } = useTranslation();
  return (
    <Section title={t('site.home.faq.title')} intro={t('site.home.faq.intro')} align="center">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <Faq items={homeFaq(t, i18n.language)} />
        <aside aria-labelledby="guide-comuni-title" className="rounded-3xl bg-cream-100 p-6 sm:p-7">
          <h3 id="guide-comuni-title" className="font-display text-2xl font-semibold tracking-tight text-ink-800">
            {t('site.home.guides.title')}
          </h3>
          <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-600">{t('site.home.guides.text')}</p>
          <div className="mt-6 space-y-6">
            <GuideLinks
              title={t('site.home.guides.guidesTitle')}
              pages={SEO_FEATURED_GUIDES}
              text={(comune) => t('site.home.guides.guideLink', { comune })}
            />
            <GuideLinks
              title={t('site.home.guides.taxTitle')}
              pages={SEO_FEATURED_TAX_PAGES}
              text={(comune) => t('site.home.guides.taxLink', { comune })}
            />
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-6 text-[0.95rem] font-semibold">
            <li>
              <a href={SEO_HUB_PATH} className={TEXT_LINK}>
                {t('site.home.guides.cta')}
              </a>
            </li>
            <li>
              <a href={sitePageById('aiPms').path} className={TEXT_LINK}>
                {t('site.aiPms.title')}
              </a>
            </li>
          </ul>
        </aside>
      </div>
    </Section>
  );
}

export function HomePage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <section data-cz-hero className="relative overflow-hidden border-b border-ink-700/10 bg-cream-50">
        <CasaZenRing size={640} className="pointer-events-none absolute -left-44 -top-60 opacity-[0.06]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-5 py-10 sm:gap-10 sm:py-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10 lg:pt-16 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] xl:gap-12 min-[80rem]:pb-28">
          <div className="min-w-0 max-sm:contents">
            <div className="max-sm:order-1">
              <Eyebrow>{t('site.ai.hero.eyebrow')}</Eyebrow>
              <h1 className="mt-5 text-balance font-display text-4xl font-semibold leading-[1.03] tracking-tight text-ink-800 sm:text-5xl xl:text-6xl">
                <span className="block">{t('site.ai.hero.title1')}</span>
                <span className="cz-ai-gradient block">{t('site.ai.hero.title2')}</span>
              </h1>
            </div>
            <div className="max-sm:order-2">
              <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-600 max-sm:mt-0 sm:text-lg">{t('site.heroDesk.subtitle')}</p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <PrimaryLink href="#ai-al-lavoro">{t('site.ai.hero.ctaWatch')}</PrimaryLink>
                <SecondaryLink href="#prezzi">{t('site.ai.hero.ctaPrices')}</SecondaryLink>
              </div>
              <HeroProofRow />
            </div>
          </div>
          <div className="min-w-0 max-sm:order-3 min-[80rem]:-mr-12 min-[90rem]:-mr-24">
            <AiDeskScene core={<AiGyro size={112} />} />
          </div>
        </div>
      </section>

      <div className="relative z-10 min-[80rem]:-mt-16">
        <AreaPrism />
      </div>

      <DayDeck />

      <AutonomyCatalogue />

      <ItalyJourney />

      <BookingBand />

      <ChannelsCatalogue lead />

      <PricingSection legal={legal} />

      <FaqBand />

      <section id="invito" aria-labelledby="invito-title" className="bg-terra-100">
        <div className="mx-auto max-w-6xl px-5 py-[var(--cz-section-gap)] sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <div className="max-w-2xl">
              <h2 id="invito-title" className="text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-ink-800 sm:text-4xl lg:text-5xl">
                {t('site.home.finalCta.title')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-ink-600 sm:text-lg">{t('site.home.finalCta.text')}</p>
            </div>
            <InviteCta legal={legal} />
          </div>
          <div className="mt-8 sm:mt-10">
            <HomeSearch />
          </div>
        </div>
      </section>
    </>
  );
}

const FEATURE_GROUPS: { title: string; intro: string; items: string[]; icon: LucideIcon; tint: Tint }[] = [
  {
    title: 'site.features.complianceTitle',
    intro: 'site.features.complianceIntro',
    icon: ShieldCheck,
    tint: 'terra',
    items: [
      'site.features.complianceItem1',
      'site.features.complianceItem2',
      'site.features.complianceItem3',
      'site.features.complianceItem4',
    ],
  },
  {
    title: 'site.features.touristTaxTitle',
    intro: 'site.features.touristTaxIntro',
    icon: Landmark,
    tint: 'ametista',
    items: ['site.features.touristTaxItem1', 'site.features.touristTaxItem2', 'site.features.touristTaxItem3'],
  },
  {
    title: 'site.features.bookingTitle',
    intro: 'site.features.bookingIntro',
    icon: Globe,
    tint: 'ink',
    items: [
      'site.features.bookingItem1',
      'site.features.bookingItem2',
      'site.features.bookingItem3',
      'site.features.bookingItem4',
    ],
  },
  {
    title: 'site.features.calendarTitle',
    intro: 'site.features.calendarIntro',
    icon: CalendarDays,
    tint: 'savoia',
    items: ['site.features.calendarItem1', 'site.features.calendarItem2'],
  },
  {
    title: 'site.features.suppliersTitle',
    intro: 'site.features.suppliersIntro',
    icon: Handshake,
    tint: 'salvia',
    items: ['site.features.suppliersItem1', 'site.features.suppliersItem2'],
  },
  {
    title: 'site.features.fiscalTitle',
    intro: 'site.features.fiscalIntro',
    icon: Calculator,
    tint: 'terra',
    items: ['site.features.fiscalItem1', 'site.features.fiscalItem2'],
  },
  {
    title: 'site.features.longRentTitle',
    intro: 'site.features.longRentIntro',
    icon: KeyRound,
    tint: 'savoia',
    items: ['site.features.longRentItem1', 'site.features.longRentItem2', 'site.features.longRentItem3'],
  },
];

export function FeaturesPage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('site.features.title')} intro={t('site.features.intro')} />
      <div className="mx-auto max-w-6xl px-5 py-14 sm:py-16">
        <CardGrid>
          {FEATURE_GROUPS.map((group) => (
            <FeatureCard
              key={group.title}
              title={t(group.title)}
              text={t(group.intro)}
              icon={group.icon}
              tint={group.tint}
              heading="h2"
              extra
            >
              <BulletList items={group.items.map((key) => t(key))} />
            </FeatureCard>
          ))}
        </CardGrid>
        <div className="mt-10 rounded-3xl border border-terra-200 bg-terra-50 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <IconTile icon={Info} tint="terra" />
            <h2 className="text-xl font-semibold text-ink-800">{t('site.features.noteTitle')}</h2>
          </div>
          <BulletList items={[t('site.features.note1'), t('site.features.note2'), t('site.features.note3')]} />
        </div>
      </div>
      <Section title={t('site.home.finalCta.title')} intro={t('site.home.finalCta.text')} tone="terra">
        <InviteCta legal={legal} />
      </Section>
    </>
  );
}

const SUPPLIER_STEPS = ['step1', 'step2', 'step3'] as const;

const SUPPLIER_CATEGORY_KEYS = [
  'categoryCleaning',
  'categoryMaintenance',
  'categoryPlumbing',
  'categoryLaundry',
  'categoryLinen',
  'categoryCheckIn',
  'categoryGardening',
  'categoryEvents',
  'categoryRental',
  'categoryExcursions',
] as const;

const CATEGORY_CHIP = [
  'bg-terra-100 text-terra-800',
  'bg-salvia-100 text-salvia-800',
  'bg-savoia-100 text-savoia-800',
  'bg-ametista-100 text-ametista-800',
  'bg-ink-100 text-ink-700',
];

export function SuppliersPage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('site.suppliers.title')} intro={t('site.suppliers.subtitle')}>
        <InviteCta legal={legal} />
      </PageHeader>
      <Section title={t('site.suppliers.howTitle')}>
        <Steps items={SUPPLIER_STEPS.map((step) => ({ text: t(`site.suppliers.${step}`) }))} />
      </Section>
      <Section title={t('site.suppliers.featuresTitle')} tone="salvia">
        <CardGrid count={3}>
          <FeatureCard icon={Inbox} tint="terra" title={t('site.suppliers.inboxTitle')} text={t('site.suppliers.inboxText')} />
          <FeatureCard
            icon={CalendarClock}
            tint="salvia"
            title={t('site.suppliers.availabilityTitle')}
            text={t('site.suppliers.availabilityText')}
          />
          <FeatureCard icon={Store} tint="savoia" title={t('site.suppliers.showcaseTitle')} text={t('site.suppliers.showcaseText')} />
        </CardGrid>
      </Section>
      <Section title={t('site.suppliers.faqTitle')} tone="cream">
        <Faq
          items={range(4).map((n) => ({
            question: t(`site.suppliers.q${n}`),
            answer: t(`site.suppliers.a${n}`),
          }))}
        />
      </Section>
      <Section title={t('site.suppliers.categoriesTitle')}>
        <ul className="flex flex-wrap gap-2.5">
          {SUPPLIER_CATEGORY_KEYS.map((key, index) => (
            <li key={key} className={`rounded-full px-4 py-1.5 text-sm font-medium ${CATEGORY_CHIP[index % CATEGORY_CHIP.length]}`}>
              {t(`site.suppliers.${key}`)}
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <InviteCta legal={legal} />
        </div>
      </Section>
    </>
  );
}

const PRINCIPLES: { icon: LucideIcon; tint: Tint }[] = [
  { icon: Landmark, tint: 'terra' },
  { icon: Wallet, tint: 'salvia' },
  { icon: ListChecks, tint: 'ametista' },
];

export function AboutPage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  const rows: { label: string; value: string | null }[] = [
    { label: t('site.about.nameLabel'), value: legal.name },
    { label: t('site.about.vatIdLabel'), value: legal.vatId },
    { label: t('site.about.addressLabel'), value: legal.address },
  ];
  const company = rows.filter((row) => row.value);
  return (
    <>
      <PageHeader title={t('site.about.title')} intro={t('site.about.intro')} />
      <Section title={t('site.about.principlesTitle')} intro={t('site.about.approach')}>
        <CardGrid count={3}>
          {PRINCIPLES.map(({ icon, tint }, index) => (
            <FeatureCard
              key={index}
              icon={icon}
              tint={tint}
              title={t(`site.about.principle${index + 1}Title`)}
              text={t(`site.about.principle${index + 1}Text`)}
            />
          ))}
        </CardGrid>
      </Section>
      <Section title={t('site.about.contactsTitle')} tone="cream">
        {legal.email ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex items-center gap-4 rounded-3xl border border-ink-700/10 bg-white p-6 shadow-soft">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-terra-100 text-terra-800">
                <Mail className="size-5" strokeWidth={1.9} />
              </span>
              <dl className="min-w-0">
                <div>
                  <dt className="text-sm font-semibold text-ink-800">{t('site.about.emailLabel')}</dt>
                  <dd className="mt-1 break-words">
                    <a href={`mailto:${legal.email}`} className="font-medium text-terra-700 underline underline-offset-4 hover:text-terra-800">
                      {legal.email}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        ) : (
          <p className="text-ink-500">{t('site.invite.notice')}</p>
        )}
      </Section>
      {company.length > 0 && (
        <Section title={t('site.about.companyTitle')}>
          <dl className="grid gap-5 sm:grid-cols-3">
            {company.map((row) => (
              <div key={row.label} className="rounded-3xl border border-ink-700/10 bg-white p-6 shadow-soft">
                <dt className="text-sm font-semibold text-ink-500">{row.label}</dt>
                <dd className="mt-1 break-words text-lg font-medium text-ink-800">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
    </>
  );
}
