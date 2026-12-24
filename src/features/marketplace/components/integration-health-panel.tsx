import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { translateErrorCode } from '@/lib/api-errors';
import type { useMarketplaceHealth } from '@/queries/use-marketplace';
import type { MarketplaceHealthItem, MarketplaceQuota } from '@/types';
import { checkedOf, fixPathOf, formatWhen, groupHealthByProperty, quotaOf, quotaPercent } from '../lib/active-model';
import { marketplaceReturnTarget } from '../lib/marketplace-entry';
import { useOpenEntryDetails } from '../lib/use-entry-details';
import { CARD_BUTTON } from './marketplace-card';
import { MarketplaceNotice, MarketplaceProblem } from './marketplace-notice';
import { MineCard } from './mine-card';

type HealthQuery = ReturnType<typeof useMarketplaceHealth>;

interface IntegrationHealthPanelProps {
  query: HealthQuery;
  mayFix: (kind: string) => boolean;
}

function QuotaLine({ quota, isPhone }: { quota: MarketplaceQuota | null; isPhone: boolean }) {
  const { t, i18n } = useTranslation();

  if (!quota) {
    return (
      <p className="text-[13px] text-muted-foreground" data-testid="marketplace-health-quota-unknown">
        {t('marketplace.health.quota.unknown')}
      </p>
    );
  }

  const percent = quotaPercent(quota);
  const number = new Intl.NumberFormat(i18n.language, { useGrouping: 'always' }).format;
  const values = { used: number(quota.used), limit: number(quota.limit) };
  const readAt = formatWhen(quota.readAt, i18n.language, t);
  const usage = percent === null ? t('marketplace.health.quota.units', values) : t('marketplace.health.quota.usage', { ...values, percent });

  return (
    <>
      <div className="space-y-1.5" data-testid="marketplace-health-quota" data-warn={quota.warn ? 'true' : 'false'}>
        <p className="text-[13px]">
          {isPhone && percent !== null ? t('marketplace.health.quota.short', { percent }) : `${usage}${readAt ? ` ${t('marketplace.health.quota.readAt', { when: readAt })}` : ''}`}
        </p>
        {percent === null ? null : (
          <Progress value={percent} label={t('marketplace.health.quota.label')} valueText={usage} className="h-2.5 bg-muted [&>*]:bg-amber-700" />
        )}
      </div>
      {quota.warn ? (
        <MarketplaceNotice tone="warning" role="status" testId="marketplace-health-quota-warn">
          {t('marketplace.health.quota.warn')}
        </MarketplaceNotice>
      ) : null}
    </>
  );
}

function ProblemNotice({ item, mayFix, isPhone }: { item: MarketplaceHealthItem; mayFix: (kind: string) => boolean; isPhone: boolean }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const openDetails = useOpenEntryDetails();
  const testId = `marketplace-health-problem-${item.kind}-${item.code}-${item.propertyId ?? 'org'}`;
  const lastSync = formatWhen(item.lastSyncedAt, i18n.language, t);
  const property = item.propertyId ? { id: item.propertyId, name: item.propertyName ?? '' } : null;
  const fixTo = mayFix(item.kind) ? fixPathOf({ kind: item.kind, code: item.code, property }, marketplaceReturnTarget(location)) : null;
  const subject = item.propertyName ? `${item.name} · ${item.propertyName}` : item.name;
  const problem = item.error ? item.error.message || translateErrorCode(item.error.code, t) || t('marketplace.mine.card.errorGeneric') : t('marketplace.health.toFixNoDetail');

  return (
    <li className="list-none">
      <MarketplaceNotice
        tone="danger"
        testId={testId}
        action={
          fixTo ? (
            <Button asChild size="sm" className={CARD_BUTTON}>
              <Link to={fixTo} aria-label={t('marketplace.health.fixAria', { name: item.name })} data-testid={`${testId}-fix`}>
                {t('marketplace.health.fix')}
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={CARD_BUTTON}
              onClick={(event) => openDetails(item, item.propertyId, event.currentTarget)}
              aria-label={t('marketplace.health.detailsAria', { name: item.name })}
              data-testid={`${testId}-details`}
            >
              {t('marketplace.health.details')}
            </Button>
          )
        }
      >
        {isPhone ? (
          t('marketplace.health.toFixShort', { name: subject })
        ) : (
          <>
            <b>{subject}</b>: <span data-testid={`${testId}-error`}>{problem}</span>{' '}
            <span data-testid={`${testId}-sync`}>{lastSync ? t('marketplace.health.checked', { when: lastSync }) : `${t('marketplace.mine.card.neverSynced')}.`}</span>
          </>
        )}
      </MarketplaceNotice>
    </li>
  );
}

/**
 * The health of the active integrations (E09/F03/US02/T01, MKT-04, NF-57): the ones that have a problem first, each with `Correggi`, which opens the wizard of its kind for that
 * property; the quota of the channel manager's API as the server reports it; then how many are fine and how many still wait. It is a read of CasaZen's own
 * rows: «Aggiorna» reads it again, it does not ask the channel manager (that is what «Controlla di nuovo» means elsewhere: here the channel manager is read by the sync, every 30 minutes). A read that failed is said and can be tried again, never read as «no problem»; a 403 and a 404
 * are said as what they are, and the rows of an older read are not shown for any of them.
 */
export function IntegrationHealthPanel({ query, mayFix }: IntegrationHealthPanelProps) {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const items = query.data?.outcome === 'items' ? query.data.items.filter(({ kind }) => kind !== 'Tool') : [];
  let body;

  if (query.isError) {
    body = (
      <MarketplaceProblem
        testId="marketplace-health-error"
        title={t('marketplace.health.loadError')}
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t('shared.errorState.retry')}
          </Button>
        }
      />
    );
  } else if (!query.data) {
    body = (
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground" role="status" data-testid="marketplace-health-loading">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t('marketplace.health.loading')}
      </p>
    );
  } else if (query.data.outcome === 'forbidden') {
    body = <MarketplaceNotice tone="neutral" testId="marketplace-health-forbidden">{t('marketplace.health.forbidden')}</MarketplaceNotice>;
  } else if (query.data.outcome === 'notFound') {
    body = <MarketplaceNotice tone="neutral" testId="marketplace-health-not-found">{t('marketplace.health.notFound')}</MarketplaceNotice>;
  } else if (items.length === 0) {
    body = <p className="text-[13px] text-muted-foreground" data-testid="marketplace-health-empty">{t('marketplace.health.empty')}</p>;
  } else {
    const groups = groupHealthByProperty(items);
    const problems = groups.flatMap((group) => group.problems);
    const fine = groups.flatMap((group) => group.fine);
    const waiting = groups.reduce((total, group) => total + group.waiting.length, 0);
    const { oldest, never } = checkedOf(fine);
    const checked = formatWhen(oldest, i18n.language, t);
    const summary = [
      fine.length > 0 ? t(problems.length > 0 ? 'marketplace.health.others' : 'marketplace.health.calm', { count: fine.length }) : null,
      waiting > 0 ? t('marketplace.health.waiting', { count: waiting }) : null,
      problems.length === 0 && checked ? t('marketplace.health.checked', { when: checked }) : null,
      never > 0 ? t('marketplace.health.neverChecked', { count: never }) : null,
    ].filter(Boolean);
    body = (
      <>
        {problems.length > 0 ? (
          <ul role="list" className="space-y-2.5" data-testid="marketplace-health-problems">
            {problems.map((item) => (
              <ProblemNotice key={item.activationId} item={item} mayFix={mayFix} isPhone={isPhone} />
            ))}
          </ul>
        ) : null}
        <QuotaLine quota={quotaOf(items)} isPhone={isPhone} />
        <div className="flex flex-wrap items-center gap-2 max-md:*:w-full">
          <p className="min-w-0 flex-1 text-[13px] max-md:sr-only" data-testid="marketplace-health-summary">{summary.join(' ')}</p>
          <Button type="button" variant="outline" size="sm" className="max-md:h-11" onClick={() => void query.refetch()} disabled={query.isFetching} data-testid="marketplace-health-refresh">
            <RefreshCw aria-hidden="true" className={query.isFetching ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'} />
            {t('marketplace.health.refresh')}
          </Button>
        </div>
      </>
    );
  }

  return (
    <MineCard title={t('marketplace.health.title')} description={t('marketplace.health.description')} phoneTitle={false} testId="marketplace-health-panel">
      {body}
    </MineCard>
  );
}
