import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SeoProductLink } from './components/seo-product-link';
import { useTranslation } from 'react-i18next';
import { Calculator, Loader2, MapPin, type LucideIcon } from 'lucide-react';
import { usePublishedSeoPages } from '@/queries/use-public-seo';
import { useSeoMeta } from '@/lib/seo-meta';
import { Button } from '@/components/ui/button';
import { BrandHero } from '@/features/public-site/components/brand-hero';
import type { SeoPublishedPage } from '@/types/seo.types';

const topics = ['all', 'rent', 'tax'] as const;

export function SeoHubPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<'all' | 'rent' | 'tax'>('all');
  const { data, isLoading, isError, refetch, isFetching } = usePublishedSeoPages();

  useSeoMeta({
    title: t('publicSeo.hub.metaTitle'),
    description: t('publicSeo.hub.metaDescription'),
    canonicalUrl: data?.canonicalUrl,
    noindex: isError || (data !== undefined && data.pages.length === 0),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center" data-testid="seo-hub-loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const pages = (data?.pages ?? []).filter((page) => page.path.startsWith('/p/'));
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const terms = normalize(query).trim().split(/\s+/);
  const matches = pages.filter(page => terms.every(term =>
    normalize([page.title, page.comuneName, page.regionSlug, page.pageType === 'TouristTaxCalc' ? t('publicSeo.reader.tax') : t('publicSeo.reader.rent')].join(' ')).includes(term)));
  const guides = topic === 'tax' ? [] : matches.filter((page) => page.pageType === 'ComplianceGuide');
  const calculators = topic === 'rent' ? [] : matches.filter((page) => page.pageType === 'TouristTaxCalc');

  return (
    <div className="mx-auto max-w-4xl space-y-8" data-testid="seo-hub-page">
      <BrandHero title={t('publicSeo.hub.title')} description={t('publicSeo.reader.intro')}>
        <Link className="mt-4 inline-flex items-center gap-1 font-semibold underline underline-offset-4" to="/search">
          {t('publicSeo.reader.homes')}
        </Link>
      </BrandHero>

      {isError ? (
        <div className="mt-6 rounded-lg border border-destructive/40 p-4" role="alert" data-testid="seo-hub-error">
          <p>{t('publicSeo.hub.loadError')}</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => refetch()} disabled={isFetching}>
            {t('publicSeo.hub.retry')}
          </Button>
        </div>
      ) : pages.length === 0 ? (
        <p className="text-muted-foreground" data-testid="seo-hub-empty">
          {t('publicSeo.hub.empty')}
        </p>
      ) : (
        <>
          <div className="space-y-4">
            <label className="block font-semibold">
              {t('publicSeo.reader.find')}
              <input type="search" value={query} onChange={event => setQuery(event.target.value)}
                className="mt-2 block w-full rounded-xl border border-[var(--cz-public-line-strong)] bg-white px-4 py-3 font-normal" />
            </label>
            <div className="flex flex-wrap gap-2">
              {topics.map(key =>
                <Button type="button" key={key} aria-pressed={key === topic} variant={topic === key ? 'default' : 'outline'} onClick={() => setTopic(key)}>
                  {t('publicSeo.reader.' + key)}
                </Button>)}
            </div>
            <div role="status">{!guides.length && !calculators.length && t('publicSeo.reader.none')}</div>
          </div>
          <HubSection heading={t('publicSeo.hub.guidesHeading')} pages={guides} testId="seo-hub-guides" icon={MapPin} />
          <HubSection
            heading={t('publicSeo.hub.calculatorsHeading')}
            pages={calculators}
            testId="seo-hub-calculators"
            icon={Calculator}
          />
          <SeoProductLink />
        </>
      )}
    </div>
  );
}

interface HubSectionProps {
  heading: string;
  pages: SeoPublishedPage[];
  testId: string;
  icon: LucideIcon;
}

function HubSection({ heading, pages, testId, icon: Icon }: HubSectionProps) {
  if (pages.length === 0) return null;

  return (
    <section data-testid={testId}>
      <h2 className="public-display text-xl">{heading}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {pages.map((page) => (
          <li
            key={page.path}
            // `items-start`: the icon and the title start at the top of the card, so that a title on two lines in one card does not
            // put the text of its neighbour, centered in a taller card, at another height.
            className="public-site-card relative flex items-start gap-3 p-4 transition-shadow focus-within:ring-2 focus-within:ring-[var(--cz-public-primary-text)] hover:shadow-[var(--cz-public-shadow-widget)] motion-reduce:transition-none"
          >
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cz-brand-tint)] text-[var(--cz-brand-tint-text)]"
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <Link
                to={page.path}
                className="font-semibold outline-none after:absolute after:inset-0 hover:text-[var(--cz-public-primary-text)]"
              >
                {page.title}
              </Link>
              <p className="text-sm text-[var(--cz-public-muted)]">{page.comuneName}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
