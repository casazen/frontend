import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SearchResultsPage } from '@/features/public-site/search/site-search-page';
import { PLATFORM_SCOPE } from '@/features/public-site/search/search-scope';
import { WHERE_PARAM } from '@/features/public-site/stay/use-stay-state';
import { useSeoMeta } from '@/lib/seo-meta';
import { usePlatformDestinations } from '@/queries/use-public-stays';
import './rental-portal.css';

const LEGACY_CITY_PARAM = 'city';

function DestinationLinks() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { data } = usePlatformDestinations();
  const [expanded, setExpanded] = useState(false);
  const available = data?.filter(place => place.count > 0) ?? [];
  const places = expanded ? available : available.slice(0, 4);
  if (!places?.length) return null;

  return (
    <nav aria-label={t('platformSearch.portal.places')} className="rental-places">
      <MapPin aria-hidden="true" size={17} />
      {places.map(({ id, label }) => {
        const next = new URLSearchParams(params);
        next.delete(LEGACY_CITY_PARAM);
        next.set(WHERE_PARAM, id);
        const current = params.get(WHERE_PARAM)?.toLowerCase() === id.toLowerCase();
        return (
          <Link key={id} to={{ search: next.toString() }} aria-current={current ? 'page' : undefined}>
            {label}
          </Link>
        );
      })}
      {available.length > 4 && <button type="button" aria-expanded={expanded} className="underline underline-offset-4" onClick={() => setExpanded(!expanded)}>
        {t(expanded ? 'publicSeo.reader.less' : 'publicSeo.reader.more')}
      </button>}
    </nav>
  );
}

/**
 * The public search of CasaZen across all the booking sites (BK-20, A8-13, redone as the results of a site: SEARCH-GLOBAL): «Dove ·
 * Quando · Chi», the free homes of every host with the total of their stay, the filters in a sheet with the count that follows, the
 * map beside the list and the nearby dates when nothing is free. It is the page of the results of a booking site (`SearchResultsPage`)
 * with the scope of all of them, inside the public shell with the look of the brand (never a host's). The search is in the address
 * (`?where=&checkin=&checkout=&guests=…`): it is shared, Back finds it again, and every card leads to the home on the site of its host
 * with the same dates.
 *
 * The page without a search is for the crawlers (title and description of its own); the address of a search (any parameter) is
 * `noindex,follow`: the results change with the dates and a page for each combination would only dilute the real ones.
 */
export function SearchPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const hasCriteria = Boolean(params.get(WHERE_PARAM)?.trim() || params.get('checkin') || params.get('checkout'));
  const searched = [...params.keys()].length > 0;

  useEffect(() => {
    const city = params.get(LEGACY_CITY_PARAM)?.trim();
    if (city === undefined) return;
    const next = new URLSearchParams(params);
    next.delete(LEGACY_CITY_PARAM);
    if (city && !next.get(WHERE_PARAM)) next.set(WHERE_PARAM, city);
    setParams(next, { replace: true });
  }, [params, setParams]);

  useSeoMeta({
    title: t('platformSearch.seo.title'),
    description: t('platformSearch.seo.description'),
    canonicalUrl: searched ? null : new URL('/search', window.location.origin).href,
    noindex: searched,
    follow: true,
  });

  return (
    <div className="rental-portal">
      {!hasCriteria && <header className="rental-hero">
        <h1>{t('platformSearch.portal.title')}</h1>
        <p>{t('platformSearch.portal.direct')}</p>
        <DestinationLinks />
      </header>}
      <SearchResultsPage scope={PLATFORM_SCOPE} compact={hasCriteria} />
      {hasCriteria && <DestinationLinks />}
      {!searched && <aside className="public-site-card mx-auto my-10 max-w-3xl space-y-3 p-6">
        <h2 className="public-display text-2xl">{t('publicSeo.reader.compare')}</h2>
        <p>{t('publicSeo.reader.destinations')}</p>
        <nav className="flex flex-wrap gap-x-6">
          <a className="py-3 font-semibold underline" href="/destinazioni">{t('site.destinations.label')}</a>
          <a className="py-3 font-semibold underline" href="/lago-di-como">{t('site.lake.label')}</a>
          <a className="py-3 font-semibold underline" href="/canton-ticino">{t('site.travel.ticino.label')}</a>
        </nav>
        <h2 className="public-display text-2xl">{t('publicSeo.reader.plan')}</h2>
        <p>{t('publicSeo.reader.planText')}</p>

      </aside>}
    </div>
  );
}
