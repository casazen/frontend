import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  CalendarClock,
  Inbox,
  Info,
  Landmark,
  ListChecks,
  Mail,
  Store,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SEO_FEATURED_GUIDES, SEO_FEATURED_TAX_PAGES, SEO_HUB_PATH } from '@/features/public-seo/seo-paths';
import { SupplierPlans } from './supplier-plans';
import { homeFaq } from '../site-faq';
import { sitePageById } from '../site-pages';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { PricingSection } from './ai-sections';
import { MODULES, MODULE_IDS, type ModuleId } from '../site-modules';
import { AreaPrism } from './area-prism';
import { HomeHero } from './home-hero';
import { ModuleText } from './product-modules';
import {
  BulletList,
  CardGrid,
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

export function InviteCta({ legal, variant = 'primary' }: { legal: SiteLegal; variant?: 'primary' | 'secondary' }) {
  const { t } = useTranslation();
  const href = inviteHref(legal.email, t('site.invite.subject'));
  if (!href) return <p className="text-ink-600">{t('site.invite.notice')}</p>;
  const Link = variant === 'primary' ? PrimaryLink : SecondaryLink;
  return <Link href={href}>{t('site.invite.cta')}</Link>;
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

function LocalGuides() {
  const { t } = useTranslation();
  return (
    <section id="guide" className="cz-local-guides" aria-labelledby="guide-comuni-title">
      <div>
        <h2 id="guide-comuni-title">{t('site.home.guides.title')}</h2>
        <p>{t('site.home.guides.text')}</p>
        <div className="flex flex-col items-start">
          <a href={sitePageById('destinations').path} className="cz-guide-index">{t('site.destinations.label')} <ArrowRight size={17} aria-hidden="true" /></a>
          <a href={sitePageById('ticino').path} className="cz-guide-index">{t('site.travel.ticino.label')} <ArrowRight size={17} aria-hidden="true" /></a>
          <a href={sitePageById('hostTools').path} className="cz-guide-index">{t('site.travel.hostTools.label')} <ArrowRight size={17} aria-hidden="true" /></a>
          <a href={sitePageById('lake').path} className="cz-guide-index">{t('site.lake.label')} <ArrowRight size={17} aria-hidden="true" /></a>
        </div>
        <a href={SEO_HUB_PATH} className="cz-guide-index">{t('site.home.guides.cta')} <ArrowRight size={17} aria-hidden="true" /></a>
      </div>
      <ul>
        {SEO_FEATURED_GUIDES.map(({ comune, path }) => (
          <li key={path}>
            <a href={path}><BookOpen aria-hidden="true" />{t('site.home.guides.guideLink', { comune })}<ArrowRight aria-hidden="true" /></a>
          </li>
        ))}
        {SEO_FEATURED_TAX_PAGES.map(({ comune, path }) => (
          <li key={path}>
            <a href={path}><Landmark aria-hidden="true" />{t('site.home.guides.taxLink', { comune })}<ArrowRight aria-hidden="true" /></a>
          </li>
        ))}
      </ul>
    </section>
  );
}


function FaqBand() {
  const { t, i18n } = useTranslation();
  return (
    <section className="cz-questions">
      <h2>{t('site.home.faq.title')}</h2>
      <Faq items={homeFaq(t, i18n.language)} />
    </section>
  );
}

export function HomePage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <HomeHero />
      <PricingSection legal={legal} />
      <AreaPrism />
      <LocalGuides />
      <FaqBand />
      {legal.email && (
        <section id="invito" aria-labelledby="invito-title" className="bg-terra-100">
          <div className="mx-auto max-w-6xl px-5 py-[var(--cz-section-gap)] sm:py-16">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
              <div className="max-w-2xl">
                <h2 id="invito-title" className="text-balance text-3xl font-bold leading-tight tracking-[-0.05em] text-ink-800 sm:text-4xl lg:text-[2.75rem]">
                  {t('site.home.finalCta.title')}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-ink-600 sm:text-lg">{t('site.home.finalCta.text')}</p>
              </div>
              <InviteCta legal={legal} />
            </div>
          </div>
        </section>
      )}
    </>
  );
}

const FEATURE_DETAILS: Partial<Record<ModuleId, string[]>> = {
  channels: ['calendarItem1', 'calendarItem2'],
  compliance: ['complianceItem1', 'complianceItem2', 'complianceItem3', 'touristTaxItem1', 'touristTaxItem2', 'touristTaxItem3'],
  checkin: ['complianceItem4'],
  booking: ['bookingItem1', 'bookingItem2', 'bookingItem3', 'bookingItem4'],
  operations: ['suppliersItem1', 'suppliersItem2'],
  fiscal: ['fiscalItem1', 'fiscalItem2'],
  rentals: ['longRentItem1', 'longRentItem2', 'longRentItem3'],
};

export function FeaturesPage({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('site.features.title')} intro={t('site.features.intro')}>
        <PrimaryLink href="/#confronto">{t('site.calc.compare')}</PrimaryLink>
        <SecondaryLink href={sitePageById('aiPms').path}>{t('site.overview.ai')}</SecondaryLink>
      </PageHeader>
      <div className="mx-auto max-w-6xl px-5 py-14 sm:py-16">
        <CardGrid>
          {MODULE_IDS.map(id => {
            const items = FEATURE_DETAILS[id];
            return (
              <FeatureCard
                key={id}
                id={id}
                title={t(`site.modules.${id}.name`)}
                icon={MODULES[id].icon}
                tint={MODULES[id].tint}
                heading="h2"
                extraRows={3}
              >
                <ModuleText id={id} />
                <div>
                  {id === 'channels' && (
                    <a className="font-semibold text-ink-700 underline" href={sitePageById('channels').path}>{t('site.channels.compare')}</a>
                  )}
                  {items && (
                    <details className="cz-resources">
                      <summary>{t('site.overview.details')}<ChevronDown aria-hidden="true" /></summary>
                      <BulletList items={items.map(key => t(`site.features.${key}`))} />
                    </details>
                  )}
                </div>
              </FeatureCard>
            );
          })}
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
  'categoryBreakfast',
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
      <Section id="piani-fornitori" title={t('site.suppliers.billing')} intro={t('site.suppliers.terms')}>
        <SupplierPlans publicSite />
        <p className="mt-5 max-w-prose text-sm leading-relaxed text-ink-600">{t('site.suppliers.offer')}</p>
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
