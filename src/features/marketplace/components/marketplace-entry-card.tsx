import { ExternalLink } from 'lucide-react';
import type { TFunction } from 'i18next';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { MarketplaceCatalogEntry } from '@/types';
import { BUILT_IN_KIND, builtInKey, builtInStatusOf } from '../lib/built-in';
import { httpsUrlOrNull, marketplaceAction, marketplaceActionLabel, marketplaceReturnTarget } from '../lib/marketplace-entry';
import { useOpenEntryDetails } from '../lib/use-entry-details';
import type { Integration } from '../lib/use-integrations';
import { EntryChip, EntryTile } from './entry-tile';
import { CARD_BUTTON, CARD_NOTE, CARD_TEXT, MarketplaceCard } from './marketplace-card';
import { MarketplaceRow } from './marketplace-list';
import { MarketplaceStatusBadge } from './marketplace-status-badge';
import { RecommendedBadge } from './recommended-badge';

function invoicerOf(entry: Pick<MarketplaceCatalogEntry, 'cost'>, t: TFunction, exists: (key: string) => boolean): string {
  const key = `marketplace.card.invoicedBy.${entry.cost.invoicedBy}`;
  return t(exists(key) ? key : 'marketplace.card.invoicedBy.Unknown');
}

const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** Never an invented price: without one the card says that it is not specified or, for a channel already in use, who asks for it. */
function costOf(entry: MarketplaceCatalogEntry, t: TFunction, exists: (key: string) => boolean): string {
  if (entry.cost.text) return t('marketplace.card.cost', { text: entry.cost.text, invoicedBy: invoicerOf(entry, t, exists) });
  if (entry.kind === 'LicensedFunction' || (entry.kind === 'Channel' && entry.status !== 'NotActive')) return t('marketplace.card.costFromLicense');
  if (entry.cost.invoicedBy !== 'Unknown') return `${t('marketplace.card.costUnknown')} (${invoicerOf(entry, t, exists)})`;
  return t(entry.kind === 'Partner' ? 'marketplace.card.invoicerUnknown' : 'marketplace.card.costUnknown');
}

/**
 * A card of the marketplace (MKT-01): the logo, the name, where it stands, one line on what it is for, what it costs and who invoices,
 * and its actions. On a phone it is a row that opens the details, which have the same actions. «Dettagli» writes the entry in the
 * address (`?entry=<kind>:<code>`) so that it can be shared.
 */
export function MarketplaceEntryCard({ entry }: { entry: MarketplaceCatalogEntry }) {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const location = useLocation();
  const openDetails = useOpenEntryDetails();
  const testId = `marketplace-entry-${entry.kind}-${entry.code}`;

  const action = marketplaceAction(entry, undefined, marketplaceReturnTarget(location));
  const label = action && action.kind !== 'manage' ? marketplaceActionLabel(action, entry.kind) : null;
  const reasonKey = `marketplace.detail.reason.${entry.reason}`;
  const reason = !action && entry.reason ? t(i18n.exists(reasonKey) ? reasonKey : 'marketplace.detail.reason.unknown') : null;
  const website = entry.kind === 'Partner' ? httpsUrlOrNull(entry.websiteUrl) : null;
  const siteLabel = label ? 'openSite' : 'discoverSite';
  const recommended = entry.recommended === true && entry.status === 'NotActive';
  const status = <MarketplaceStatusBadge status={entry.status} data-testid={`${testId}-status`} />;

  if (isPhone) {
    const working = entry.status === 'Active' || entry.status === 'Pending';
    const invoicer = entry.kind === 'Channel' ? t('marketplace.card.invoicedBy.ChannelManager') : entry.kind === 'Tool' && entry.cost.invoicedBy === 'Unknown' ? t('marketplace.card.costUnknown') : invoicerOf(entry, t, i18n.exists);
    const words = working
      ? [capital(invoicer)]
      : [recommended ? t('marketplace.recommended') : null, label ? t(`marketplace.card.${label}`) : reason, website ? t(`marketplace.card.${siteLabel}`) : null];
    return (
      <MarketplaceRow
        testId={testId}
        openTestId={`${testId}-details`}
        name={entry.name}
        detail={words.filter(Boolean).join(' · ')}
        leading={entry.kind === 'Channel' ? <EntryChip name={entry.name} /> : undefined}
        trailing={status}
        onOpen={(event) => openDetails(entry, undefined, event.currentTarget)}
      />
    );
  }

  return (
    <MarketplaceCard
      testId={testId}
      tile={<EntryTile key={entry.logoUrl ?? ''} name={entry.name} logoUrl={entry.logoUrl} />}
      name={entry.name}
      pill={status}
      actions={
        <>
          {action && label ? (
            <Button asChild size="sm" className={CARD_BUTTON}>
              <Link to={action.to} aria-label={t(`marketplace.card.${label}Aria`, { name: entry.name })} data-testid={`${testId}-action`}>
                {t(`marketplace.card.${label}`)}
              </Link>
            </Button>
          ) : null}
          {website ? (
            <Button asChild variant="outline" size="sm" className={CARD_BUTTON}>
              <a href={website} target="_blank" rel="noopener noreferrer" aria-label={t(`marketplace.card.${siteLabel}Aria`, { name: entry.name })} data-testid={`${testId}-site`}>
                <ExternalLink aria-hidden="true" className="size-4" />
                {t(`marketplace.card.${siteLabel}`)}
              </a>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={CARD_BUTTON}
            onClick={(event) => openDetails(entry, undefined, event.currentTarget)}
            aria-label={t('marketplace.card.detailsAria', { name: entry.name })}
            data-testid={`${testId}-details`}
          >
            {t('marketplace.card.details')}
          </Button>
        </>
      }
    >
      {recommended ? <RecommendedBadge testId={`${testId}-recommended`} /> : null}
      {entry.benefit ? <p className={CARD_TEXT}>{entry.benefit}</p> : null}
      <p className={CARD_NOTE} data-testid={`${testId}-cost`}>{costOf(entry, t, i18n.exists)}</p>
      {reason ? <p className={CARD_NOTE} data-testid={`${testId}-reason`}>{reason}</p> : null}
    </MarketplaceCard>
  );
}

/** What CasaZen connects by itself, in the same card. While its state is being read (or cannot be read) it has no state to show. */
export function BuiltInEntryCard({ integration }: { integration: Integration }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const openDetails = useOpenEntryDetails();
  const testId = `marketplace-integration-${integration.id}`;
  const key = builtInKey(integration.id);
  const name = t(`${key}.title`);
  const status = builtInStatusOf(integration.status);
  const pill = status ? <MarketplaceStatusBadge status={status} data-testid={`${testId}-status`} /> : null;
  const entry = { kind: BUILT_IN_KIND, code: integration.id };

  if (isPhone) {
    return (
      <MarketplaceRow
        testId={testId}
        openTestId={`${testId}-details`}
        name={name}
        detail={status === 'NotActive' ? t('marketplace.card.activate') : t(`${key}.short`)}
        leading={integration.id === 'calendars' ? <EntryChip name={t(`${key}.initials`)} /> : undefined}
        trailing={pill}
        onOpen={(event) => openDetails(entry, undefined, event.currentTarget)}
      />
    );
  }

  return (
    <MarketplaceCard
      testId={testId}
      tile={<EntryTile name={t(`${key}.initials`)} brand={false} />}
      name={name}
      pill={pill}
      actions={
        <>
          {status === 'NotActive' ? (
            <Button asChild size="sm" className={CARD_BUTTON}>
              <Link to={integration.href} aria-label={t('marketplace.card.activateAria', { name })} data-testid={`${testId}-action`}>
                {t('marketplace.card.activate')}
              </Link>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={CARD_BUTTON}
            onClick={(event) => openDetails(entry, undefined, event.currentTarget)}
            aria-label={t('marketplace.card.detailsAria', { name })}
            data-testid={`${testId}-details`}
          >
            {t('marketplace.card.details')}
          </Button>
        </>
      }
    >
      <p className={CARD_TEXT}>{t(`${key}.summary`)}</p>
      <p className={CARD_NOTE} data-testid={`${testId}-cost`}>{t(`${key}.costLine`)}</p>
    </MarketplaceCard>
  );
}
