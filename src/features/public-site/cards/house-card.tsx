import { useId, useState, type HTMLAttributes, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Award, Check, ChevronDown, MapPin, Star } from 'lucide-react';
import { HelpTip } from '@/components/ui/help-tip';
import { useEmbed } from '@/features/embed/embed-context';
import { FavoriteButton } from '@/features/public-site/favorites/favorite-button';
import { formatAverage } from '@/features/reviews/lib/review-format';
import { formatDayMonth, formatPrice } from '@/features/public-site/stay/stay-format';
import type { StayState } from '@/features/public-site/stay/stay-state';
import { listAmenities } from '@/lib/public-amenities';
import { siteLocale } from '@/lib/site-language';
import { cn } from '@/lib/utils';
import type { PublicStayCard } from '@/types/public-stays.types';
import {
  availabilityNote,
  cardFacts,
  cardPrice,
  freeCancellationUntil,
  isGuestFavourite,
  placeOfCard,
  useCardLink,
} from './house-card-model';
import { PhotoCarousel } from './photo-carousel';
import { SITE_TAG_ICONS, isSiteTag } from './site-tags';
import './house-card.css';

const ROW_AMENITIES = 5;
const ROW_TAGS = 3;

export interface HouseCardProps {
  card: PublicStayCard;
  orgSlug?: string;
  variant?: 'grid' | 'row';
  nights?: number | null;
  stay?: StayState | null;
  mapLink?: HTMLAttributes<HTMLElement>;
  eager?: boolean;
  compact?: boolean;
  sharedTax?: boolean;
}

/**
 * A home of the booking site in a list (DB-07b, DB-07c): the photos, the heart, the name as the one link of the card (stretched
 * over all of it), the mark, the place, the facts and the price. The price is what the server says: the night while no dates are
 * chosen and, with dates, the total of the quote, with a word on the tourist tax that does not promise more than is known (the
 * tax is an estimate until the ages of the children are, and it is said). A label such as «Preferita dagli ospiti» is worked out
 * from the marks and never written by hand; the free cancellation is shown only with its date and only when the guest can use it.
 */
export function HouseCard({ card, orgSlug, variant = 'grid', nights = null, stay = null, mapLink, eager = false, compact = false, sharedTax = false }: HouseCardProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const searchState = pathname === '/search' ? { platformQuery: search } : undefined;
  const linkOf = useCardLink();
  const embed = useEmbed();
  const locale = siteLocale(i18n.language);
  const site = orgSlug ?? card.orgSlug ?? '';
  const ofAllSites = orgSlug === undefined;
  const host = ofAllSites ? card.hostName?.trim() : '';
  const to = linkOf(site, card, stay);
  const facts = cardFacts(card);
  const price = cardPrice(card, nights);
  const currency = card.price.currency;
  const place = placeOfCard(card, i18n.language);
  const favourite = isGuestFavourite(card);
  const freeUntil = variant === 'row' ? freeCancellationUntil(card) : null;
  const amenities = variant === 'row' ? listAmenities(card.amenities).slice(0, ROW_AMENITIES) : [];
  const tags = variant === 'row' ? card.tags.filter(isSiteTag).slice(0, ROW_TAGS) : [];
  const detailsId = useId();
  const [expanded, setExpanded] = useState(false);
  const detailsLabel = compact && (amenities.length > 0 || tags.length > 0)
    ? t(amenities.length > 0 ? 'platformSearch.card.amenities' : 'platformSearch.card.details')
    : null;
  const average = card.rating ? formatAverage(card.rating.average, i18n.language) : '';
  const unavailable = availabilityNote(card, t, locale);

  const factLine = [
    facts.guests ? t('publicSite.card.guests', { count: facts.guests }) : null,
    facts.bedrooms ? t('publicSite.card.bedrooms', { count: facts.bedrooms }) : null,
    facts.bathrooms ? t('publicSite.card.bathrooms', { count: facts.bathrooms }) : null,
    facts.areaSqm ? t('siteHome.card.area', { count: facts.areaSqm }) : null,
  ].filter(Boolean);

  const openFromPhoto = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('button, a')) return;
    navigate(to, { state: searchState });
  };

  return (
    <article className={cn('hcard', `hcard--${variant}`, unavailable && 'hcard--off', detailsLabel && 'hcard--details')} data-testid="house-card" data-prop={card.id} {...mapLink}>
      <div className="hcard__media" onClick={openFromPhoto}>
        <PhotoCarousel photos={card.photos} label={t('siteHome.card.photosOf', { name: card.name })} eager={eager} />
        {favourite ? (
          <div className="hcard__badges">
            <span
              className="hcard__chip"
              title={t('siteHome.card.guestFavouriteHint', { average, count: card.rating?.count ?? 0 })}
            >
              <Award aria-hidden="true" />
              {t('siteHome.card.guestFavourite')}
            </span>
          </div>
        ) : null}
        {ofAllSites ? null : <FavoriteButton site={site} propertyId={card.id} propertyName={card.name} className="hcard__heart" />}
      </div>

      <div className="hcard__body">
        <div className="hcard__top">
          <h3 className="hcard__title">
            <Link to={to} state={searchState} className="hcard__stretch" data-testid="house-card-link">
              {card.name}
            </Link>
          </h3>
          {card.rating ? (
            <p className="hcard__rating">
              <Star aria-hidden="true" />
              <strong aria-hidden="true">{average}</strong>
              <span aria-hidden="true">({card.rating.count})</span>
              <span className="sr-only">{t('siteHome.card.ratingLabel', { average, count: card.rating.count })}</span>
            </p>
          ) : null}
        </div>

        {/* In a grid the cards of a row share their rows (subgrid): a part this card has not is an empty row, so that the next ones stay in step. */}
        {place ? (
          <p className="hcard__zone">
            <MapPin aria-hidden="true" />
            {place}
          </p>
        ) : variant === 'grid' ? (
          <p className="hcard__zone" aria-hidden="true" />
        ) : null}
        {factLine.length > 0 ? (
          <p className="hcard__facts">{factLine.join(compact ? '\u00a0· ' : ' · ')}</p>
        ) : variant === 'grid' ? (
          <p className="hcard__facts" aria-hidden="true" />
        ) : null}
        {host ? (
          <p className="hcard__host" data-testid="house-card-host">
            {t('platformSearch.card.host', { host })}
          </p>
        ) : null}

        {variant === 'row' && !compact ? (
          <>
            {amenities.length > 0 ? (
              <ul className="hcard__amen" aria-label={t('siteHome.card.mainAmenities')}>
                {amenities.map((amenity) => {
                  const Icon = amenity.icon;
                  const label = amenity.labelKey ? t(amenity.labelKey) : amenity.fallbackLabel;
                  return (
                    <li key={amenity.id} title={label}>
                      <Icon aria-hidden="true" />
                      <span className="sr-only">{label}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {tags.length > 0 ? (
              <ul className="hcard__tags">
                {tags.map((tag) => {
                  const Icon = SITE_TAG_ICONS[tag];
                  return (
                    <li key={tag}>
                      <Icon aria-hidden="true" />
                      {t(`siteHome.tags.${tag}`)}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </>
        ) : null}

        <div className="hcard__foot">
          {unavailable ? (
            <p className="hcard__off-note" data-testid="house-card-off">
              {unavailable}
            </p>
          ) : price.kind === 'total' ? (
            <>
              <p className="hcard__price" data-testid="house-card-price" data-kind="total">
                <strong>{formatPrice(price.totalCents, currency, locale, t)}</strong>
                {!sharedTax && <span>{t('siteHome.card.totalFor', { count: price.nights })}</span>}
              </p>
              <p className="hcard__sub">
                {t('siteHome.card.perNightAverage', { price: formatPrice(price.perNightCents, currency, locale, t) })}
                {!sharedTax && <> · {t(`siteHome.card.tax.${price.tax}`)}</>}
                {price.tax === 'estimated' ? (
                  <HelpTip title={t('siteHome.card.taxHelpTitle')} label={t('siteHome.card.taxHelpLabel')} sheetOnPhone={!embed} className="hcard__help">
                    {t('siteHome.card.taxHelp')}
                  </HelpTip>
                ) : null}
              </p>
            </>
          ) : (
            <p className="hcard__price" data-testid="house-card-price" data-kind="from">
              <span>{t('publicSite.card.from')}</span>
              <strong>{formatPrice(price.perNightCents, currency, locale, t)}</strong>
              <span>/ {t('siteHome.card.night')}</span>
            </p>
          )}
          {compact && <span className="hcard__open" aria-hidden="true">{t('platformSearch.card.view')} <ArrowRight size={16} /></span>}
          {freeUntil && !unavailable ? (
            <p className="hcard__ok">
              <Check aria-hidden="true" />
              {t('siteHome.card.freeCancellation', { date: formatDayMonth(freeUntil, locale) })}
            </p>
          ) : null}
        </div>
      </div>
      {detailsLabel && (
        <>
          <button
            type="button"
            className="hcard__toggle"
            aria-label={`${detailsLabel} ${card.name}`}
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded(!expanded)}
          >
            {detailsLabel}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <p id={detailsId} className="hcard__details" hidden={!expanded}>
            {[...new Set([
              ...amenities.map((amenity) => amenity.labelKey ? t(amenity.labelKey) : amenity.fallbackLabel),
              ...tags.map((tag) => t(`siteHome.tags.${tag}`)),
            ])].join(' · ')}
          </p>
        </>
      )}
    </article>
  );
}
