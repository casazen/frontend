import { useState, useSyncExternalStore } from 'react';
import { ArrowRight, CalendarDays, MapPin, Search, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { SEARCH_PATH } from '../site-pages';

const MAX_GUESTS = 12;
const subscribeNever = () => () => {};
const noToday = () => '';

export function HomeSearch() {
  const { t } = useTranslation();
  const today = useSyncExternalStore(subscribeNever, () => todayInRome(), noToday);
  const [arrival, setArrival] = useState('');
  const [departure, setDeparture] = useState('');
  const firstDeparture = arrival ? addDays(arrival, 1) : today ? addDays(today, 1) : undefined;
  const changeArrival = (value: string) => {
    setArrival(value);
    if (departure && value && departure <= value) setDeparture('');
  };

  return (
    <section className="cz-stays" data-testid="home-search" aria-labelledby="home-search-title">
      <img className="cz-stays-view" src="/site/lago-di-como.webp" alt="" fetchPriority="high" width="2172" height="724" />
      <div className="cz-stays-inner">
        <h1 id="home-search-title">{t('site.home.search.title')} <em>{t('site.home.search.accent')}</em></h1>
        <p>{t('site.home.search.text')}</p>
        <form action={SEARCH_PATH} method="get" role="search" aria-labelledby="home-search-title">
          <label>
            <span><MapPin aria-hidden="true" />{t('site.home.search.where')}</span>
            <input id="home-search-where" name="where" type="text" maxLength={100} autoComplete="off" enterKeyHint="search"
              placeholder={t('site.home.search.wherePlaceholder')} />
          </label>
          <label>
            <span><CalendarDays aria-hidden="true" />{t('site.home.search.checkin')}</span>
            <input id="home-search-checkin" name="checkin" type="date" min={today || undefined} value={arrival}
              onChange={e => changeArrival(e.target.value)} />
          </label>
          <label>
            <span><CalendarDays aria-hidden="true" />{t('site.home.search.checkout')}</span>
            <input id="home-search-checkout" name="checkout" type="date" min={firstDeparture}
              value={departure} onChange={e => setDeparture(e.target.value)} />
          </label>
          <label>
            <span><UsersRound aria-hidden="true" />{t('site.home.search.guests')}</span>
            <select id="home-search-guests" name="guests" defaultValue="2">
              {Array.from({ length: MAX_GUESTS }, (_, index) => index + 1).map(count =>
                <option key={count} value={count}>{t('site.home.search.guestsCount', { count })}</option>)}
            </select>
          </label>
          <button type="submit"><Search aria-hidden="true" size={21} />{t('site.home.search.submit')}</button>
        </form>
        <a className="cz-host-door" href="#gestionale">
          <span>{t('site.home.search.host')}</span> {t('site.home.search.discover')} <ArrowRight aria-hidden="true" size={17} />
        </a>
      </div>
    </section>
  );
}
