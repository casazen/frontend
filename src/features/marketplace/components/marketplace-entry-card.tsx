import type { MouseEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { rememberOpener } from '@/components/shared/detail-drawer/detail-opener';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import type { MarketplaceCatalogEntry } from '@/types';
import { httpsUrlOrNull, marketplaceAction, marketplaceActionLabel, marketplaceEntryValue, marketplaceReturnTarget, type MarketplaceCardAction } from '../lib/marketplace-entry';
import { MARKETPLACE_ENTRY_PARAM } from '../lib/marketplace-paths';
import { MarketplaceStatusBadge } from './marketplace-status-badge';

export interface BuiltInIntegration {
  href: string;
  icon: LucideIcon;
  detail: string | null;
  showStatus: boolean;
}

interface MarketplaceEntryCardProps {
  entry: MarketplaceCatalogEntry;
  builtIn?: BuiltInIntegration;
  testId?: string;
}

/** The logo the catalogue sends, ours when it sends none or it does not load, then the icon of a CasaZen function or the initials. */
function EntryLogo({ name, logoUrl, icon: Icon }: { name: string; logoUrl: string | null; icon?: LucideIcon }) {
  const { t } = useTranslation();
  const fallback = Icon ? (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-text">
      <Icon aria-hidden="true" className="size-5" />
    </span>
  ) : (
    <Monogram name={name} />
  );
  return <BrandLogo brand={Icon ? null : name} src={httpsUrlOrNull(logoUrl)} variant="tile" alt={t('marketplace.card.logoAlt', { name })} fallback={fallback} />;
}

/**
 * A card of the marketplace (MKT-01): the logo, the name, one line on what it is for, what it costs and who invoices (or that the cost
 * is not specified: never an invented price), where it stands, and one action: Activate or Fix (they open the wizard), Manage (the
 * Active tab). «Dettagli» opens the detail card, which the address names (`?entry=<kind>:<code>`) so that it can be shared.
 */
export function MarketplaceEntryCard({ entry, builtIn, testId = `marketplace-entry-${entry.kind}-${entry.code}` }: MarketplaceEntryCardProps) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [, setSearchParams] = useSearchParams();

  const action: MarketplaceCardAction | null = builtIn
    ? { kind: entry.status === 'Active' ? 'manage' : 'activate', to: builtIn.href }
    : marketplaceAction(entry, undefined, marketplaceReturnTarget(location));

  const label = action && marketplaceActionLabel(action, entry.kind);
  const reasonKey = `marketplace.detail.reason.${entry.reason}`;
  const reason = !action && !builtIn && entry.reason ? t(i18n.exists(reasonKey) ? reasonKey : 'marketplace.detail.reason.unknown') : null;

  const invoicerKey = `marketplace.card.invoicedBy.${entry.cost.invoicedBy}`;
  const cost = entry.cost.text
    ? t('marketplace.card.cost', { text: entry.cost.text, invoicedBy: t(i18n.exists(invoicerKey) ? invoicerKey : 'marketplace.card.invoicedBy.Unknown') })
    : null;

  const openDetails = (event: MouseEvent<HTMLButtonElement>) => {
    rememberOpener(event.currentTarget);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set(MARKETPLACE_ENTRY_PARAM, marketplaceEntryValue(entry));
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  return (
    <li className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-1.5 sm:gap-x-4 sm:px-4 lg:grid-cols-[minmax(14rem,32%)_minmax(0,1fr)_auto]" data-testid={testId}>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {builtIn && entry.code === 'calendars' && /airbnb/i.test(entry.name) && /booking\.com/i.test(entry.name) ? (
          <span aria-hidden="true" className="grid w-[4.5rem] shrink-0 gap-1">
            {['Airbnb', 'Booking.com'].map((brand) => (
              <BrandLogo key={brand} brand={brand} variant="chip" className="w-full py-0.5" />
            ))}
          </span>
        ) : (
          <EntryLogo key={entry.logoUrl ?? ''} name={entry.name} logoUrl={builtIn ? null : entry.logoUrl} icon={builtIn?.icon} />
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2">
          <h3 className="break-words text-sm font-semibold">
            {builtIn ? entry.name : (
              <button type="button" onClick={openDetails} aria-label={t('marketplace.card.detailsAria', { name: entry.name })}
                className="inline-flex min-h-11 max-w-full items-center rounded-sm text-start underline decoration-border underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring"
                data-testid={`${testId}-details`}>
                <span className="min-w-0 [overflow-wrap:anywhere]">{entry.name}</span>
              </button>
            )}
          </h3>
          {builtIn?.showStatus === false ? null : (
            <MarketplaceStatusBadge status={entry.status} className={entry.status === 'NotActive' ? 'sr-only' : undefined} data-testid={`${testId}-status`} />
          )}
        </div>
      </div>
      <div className="col-span-2 min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere] lg:col-span-1 lg:col-start-2 lg:row-start-1">
        {builtIn?.detail ? <p className="font-medium">{builtIn.detail}</p> : null}
        {entry.benefit && !builtIn?.detail ? <p className="hidden sm:block">{entry.benefit}</p> : null}
        {cost && <p className="font-medium text-foreground" data-testid={`${testId}-cost`}>{cost}</p>}
        {reason && <p data-testid={`${testId}-reason`}>{reason}</p>}
      </div>
      {action && label ? (
        <Button asChild variant={label === 'activate' && !builtIn ? 'default' : 'ghost'} size="sm"
          className="col-start-2 row-start-1 h-auto min-h-11 max-w-28 justify-self-end whitespace-normal px-2 text-center sm:max-w-none sm:px-3 lg:col-start-3">
          <Link to={action.to} aria-label={t(`marketplace.card.${label}Aria`, { name: entry.name })} data-testid={`${testId}-action`}>
            {t(`marketplace.card.${label}`)}
          </Link>
        </Button>
      ) : null}
    </li>
  );
}
