import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Calculator, House, LibraryBig } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SEO_HUB_PATH } from '../seo-paths';
import type { SeoPagePublic } from '@/types/seo.types';
import { formatCurrency } from '@/lib/utils';
import { touristTaxAmountLabel, touristTaxRuleDetails } from '@/lib/tourist-tax';
import { usePublishedSeoPages } from '@/queries/use-public-seo';
import './guide-reader.css';

const questions = ['place', 'exempt', 'receipt'] as const;

function sourceUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function GuideReader({ page }: { page: SeoPagePublic }) {
  const { t, i18n } = useTranslation();
  const city = page.comuneName;
  const rates = page.touristTaxRates ?? [];
  const rate = rates.length === 1 ? rates[0] : undefined;
  const example = rate?.calculationMethod === 'PerPersonPerNight' && !rate.seasonStart && !rate.seasonEnd &&
    rate.reducedRateMaxAge == null && rate.reducedRatePerPersonPerNight == null && !rate.effectiveTo &&
    rate.ratePerPersonPerNight > 0 && (rate.maxNights === null || rate.maxNights > 0);
  const nights = Math.min(3, rate?.maxNights ?? 3);
  const sources = [...new Set(rates.map(item => sourceUrl(item.sourceUrl)?.href).filter((url): url is string => !!url))];
  const comoSource = sources.find(href => href === 'https://www.comune.como.it/export/sites/comune-di-como/.galleries/Settore-14/TARIFFE-IMPOSTA-DI-SOGGIORNO.pdf');
  const como = page.comuneSlug === 'como' && page.regionSlug === 'lombardia' && example &&
    rate?.ratePerPersonPerNight === 3 && rate.maxNights === 4 && rate.effectiveFrom?.startsWith('2024-01-01') && comoSource;
  const money = (amount: number) => formatCurrency(amount, 'EUR', i18n.language);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <div className="mb-8 space-y-5">
      <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold" aria-label={t('publicSeo.reader.nav')}>
        <Link className="inline-flex items-center gap-2 underline-offset-4 hover:underline" to={SEO_HUB_PATH}>
          <LibraryBig size={17} aria-hidden />{t('publicSeo.reader.library')}
        </Link>
        {rates.length > 0 && <a className="inline-flex items-center gap-2 underline-offset-4 hover:underline" href="#calcolo">
          <Calculator size={17} aria-hidden />{t('publicSeo.reader.estimate')}
        </a>}
        <Link className="inline-flex items-center gap-2 underline-offset-4 hover:underline" to={'/search?' + new URLSearchParams({ where: city })}>
          <House size={17} aria-hidden />{t('publicSeo.reader.stay', { city })}
        </Link>
      </nav>
      {rates.length > 0 && <section className="public-site-card overflow-hidden" aria-labelledby="guide-rates">
        <div className="bg-[var(--cz-brand-tint)] p-5 text-[var(--cz-brand-tint-text)] sm:p-7">
          <h2 className="public-display text-2xl" id="guide-rates">{t('publicSeo.reader.summary', { city })}</h2>
          <ul className="mt-4 grid gap-5">
            {rates.map((item, index) => {
              const start = Date.parse(item.effectiveFrom);
              const end = item.effectiveTo ? Date.parse(item.effectiveTo) : NaN;
              return <li key={index} className="space-y-1">
                {item.accommodationCategory && <strong>{item.accommodationCategory}</strong>}
                <p className="text-xl font-semibold">{touristTaxAmountLabel(item, t)}</p>
                <p className="text-sm">{touristTaxRuleDetails(item, t).join(' · ')}</p>
                {Number.isFinite(start) && <p className="text-sm">{t('publicSeo.reader.from', { date: date.format(start) })}</p>}
                {Number.isFinite(end) && <p className="text-sm">{t('publicSeo.reader.ends', { date: date.format(end) })}</p>}
              </li>;
            })}
          </ul>
        </div>
        <div className="space-y-3 p-5 sm:px-7">
          {example && rate && <div>
            <h3 className="font-semibold">{t('publicSeo.reader.example')}</h3>
            <p className="mt-1 text-lg tabular-nums">2 × {nights} × {money(rate.ratePerPersonPerNight)} = <strong>{money(2 * nights * rate.ratePerPersonPerNight)}</strong></p>
          </div>}
          <p className="text-sm text-[var(--cz-public-muted)]">{t('publicSeo.reader.check')}</p>
          {como && <div className="space-y-3 border-t border-[var(--cz-public-line-strong)] pt-4">
            <h3 className="public-display text-xl">{t('publicSeo.reader.compareRates')}</h3>
            <p>{t('publicSeo.reader.decision', { rate: money(3) })}</p>
            <p>{t('publicSeo.reader.comparison', { amount: money(24) })}</p>
            <p>{t('publicSeo.reader.checkPeriod')}</p>
            <a className="block text-sm font-semibold underline underline-offset-4" href={como}>{t('publicSeo.reader.official')}</a>
          </div>}
          {sources.filter(href => href !== como).map(href => <a key={href} href={href} className="flex w-fit items-center gap-1 break-all text-sm font-semibold underline underline-offset-4">
            {t('publicSeo.reader.source', { host: new URL(href).hostname })}<ArrowUpRight size={16} aria-hidden />
          </a>)}
        </div>
      </section>}
    </div>
  );
}

export function GuideQuestions() {
  const { t } = useTranslation();
  return <section className="my-9" aria-labelledby="guide-questions">
    <h2 id="guide-questions" className="public-display mb-4 text-2xl">{t('publicSeo.reader.questions')}</h2>
    {questions.map(key =>
      <details className="border-t border-[var(--cz-public-line-strong)] py-4" key={key}>
        <summary className="cursor-pointer font-semibold">{t('publicSeo.reader.' + key + 'Q')}</summary>
        <p className="mt-3 max-w-prose leading-7">{t('publicSeo.reader.' + key + 'A')}</p>
      </details>)}
  </section>;
}

export function RelatedArticles({ page }: { page: SeoPagePublic }) {
  const { t } = useTranslation();
  const { data } = usePublishedSeoPages();
  const related = (data?.pages ?? [])
    .filter(item => item.path.startsWith('/p/') && item.regionSlug === page.regionSlug &&
      (item.comuneSlug !== page.comuneSlug || item.pageType !== page.pageType))
    .sort((a, b) => Number(b.comuneSlug === page.comuneSlug) - Number(a.comuneSlug === page.comuneSlug))
    .slice(0, 4);
  if (!related.length) return null;
  return <section className="my-9" aria-labelledby="related-guides">
    <h2 className="public-display mb-4 text-2xl" id="related-guides">{t('publicSeo.reader.seeAlso')}</h2>
    <ul className="grid gap-3 sm:grid-cols-2">
      {related.map(item => <li key={item.path}>
        <Link className="public-site-card block h-full p-4 font-semibold underline-offset-4 hover:underline" to={item.path}>
          {item.title}
        </Link>
      </li>)}
    </ul>
  </section>;
}
