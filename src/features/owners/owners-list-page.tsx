import { useState } from 'react';
import { ArrowRight, FileSignature, Home, Mail, UserPlus } from 'lucide-react';
import { FilterPill, FilterRow, FilterSearchInput } from '@/components/shared/filter-row';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { SkeletonCard } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { useOwnerMandates, useOwnerNames } from '@/queries/use-owner-accounting';
import type { OwnerPropertyShare, PropertyOwnerSummary } from '@/types';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { OWNER_ONBOARDING_PATH, mandateOfRow, ownerFinancialPath, shortId } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { StateChip } from './components/owner-ui';
import { OwnerStayDecision } from './owner-stay-decision';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';
import { useConfigureAction } from '@/features/settings-center/use-configure-action';

const VISIBLE_OWNERS = 20;
const PLAIN_GRID = 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]';
const SHARES_GRID = 'sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]';

export function OwnersListPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="owners-page" title={t('owners.title')} description={t('owners.description')} loadingLabel={t('owners.loading')}>
      <OwnersBody />
      <OwnerStayDecision />
    </AgencyFinanceGate>
  );
}

const nameOf = (owner: PropertyOwnerSummary, unnamed: (id: string) => string): string => `${owner.firstName} ${owner.lastName}`.trim() || unnamed(shortId(owner.id));

/** The owners are added in the owner step of «Inizia con CasaZen», a page of Affitti brevi that only exists while its flag is on. */
function useCanAddOwners(): boolean {
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  return flags.octorateOnboarding && hasPermission('short-rent', 'property.read');
}

function OwnersBody() {
  const { t } = useTranslation();
  const configure = useConfigureAction('owners', 'owners-configure');
  const owners = useOwnerNames();
  const canOpen = useCommercialRouteAccess();
  const canAdd = useCanAddOwners() && canOpen(OWNER_ONBOARDING_PATH);
  const [showAll, setShowAll] = useState(false);
  const [unassigned, setUnassigned] = useState(false);
  const [query, setQuery] = useState('');
  const { flags } = useFeatureFlags();
  const secondary = [
    ...(configure ? [configure] : []),
    ...(canAdd
      ? [
          { label: t('financeFlow.shares'), icon: Home, to: `${OWNER_ONBOARDING_PATH}#phase-shares`, testId: 'owners-shares' },
          { label: t('financeFlow.invites'), icon: Mail, to: `${OWNER_ONBOARDING_PATH}#phase-portal`, testId: 'owners-invites' },
        ]
      : []),
  ];
  const header = (
    <PageHeader
      title={t('owners.title')}
      crumbs="auto"
      primary={canAdd ? { label: t('owners.add'), icon: UserPlus, to: OWNER_ONBOARDING_PATH, testId: 'owners-add' } : undefined}
      secondary={secondary.length > 0 ? secondary : undefined}
    />
  );

  if (owners.isPending) {
    return (
      <div className="space-y-6" data-testid="owners-page">
        {header}
        <SkeletonCard lines={4} label={t('owners.loading')} />
      </div>
    );
  }
  if (owners.isError || !owners.data || getHttpStatus(owners.error) === 404) {
    return (
      <div className="space-y-6" data-testid="owners-page">
        {header}
        <OwnerAccountingError error={owners.error} title={t('owners.loadError')} onRetry={() => void owners.refetch()} />
      </div>
    );
  }

  const list = owners.data;
  if (canAdd && list.length === 0) return <Navigate to={OWNER_ONBOARDING_PATH} replace />;
  const withoutHomes = list.filter(owner => owner.propertyCount === 0).length;
  const filtered = list.filter(owner => (!unassigned || owner.propertyCount === 0) && matchesSearch(nameOf(owner, id => t('ownerAccounting.owner.unnamed', { id })), query));
  const shown = showAll ? filtered : filtered.slice(0, VISIBLE_OWNERS);
  const showShares = flags.agencyTier && list.some(owner => Array.isArray(owner.properties));

  return (
    <div className="space-y-6" data-testid="owners-page">
      {header}
      <PlainSection title={t('owners.list.title')} count={filtered.length} data-testid="owners-list">
        <FilterRow
          label={t('listView.filters.title')}
          search={
            <FilterSearchInput
              label={t('owners.list.search')}
              placeholder={t('owners.list.searchPlaceholder')}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setShowAll(false);
              }}
              data-testid="owners-search"
            />
          }
          pillsLabel={t('listView.chips.label')}
          pills={
            withoutHomes > 0 || unassigned
              ? [false, true].map((value) => (
                  <FilterPill
                    key={String(value)}
                    aria-pressed={unassigned === value}
                    count={value ? withoutHomes : list.length}
                    onClick={() => {
                      setUnassigned(value);
                      setShowAll(false);
                    }}
                    data-testid={value ? 'owners-filter-unassigned' : 'owners-filter-all'}
                  >
                    {t(value ? 'financeFlow.unassigned' : 'listView.filters.all')}
                  </FilterPill>
                ))
              : null
          }
        />
        {shown.length ? (
          <div>
            {showShares ? (
              <div aria-hidden="true" className={`hidden gap-4 border-t py-2 text-xs font-medium uppercase tracking-wide text-foreground/70 sm:grid ${SHARES_GRID}`} data-testid="owners-columns">
                <span>{t('owners.columns.owner')}</span>
                <span>{t('owners.columns.shares')}</span>
                <span>{t('owners.columns.mandate')}</span>
                <span />
              </div>
            ) : null}
            <ul role="list" className="divide-y border-y">
              {shown.map(owner => <OwnerRow key={owner.id} owner={owner} canView={canOpen(ownerFinancialPath(owner.id))} showShares={showShares} />)}
            </ul>
          </div>
        ) : <p role="status" className="rounded-xl border bg-surface-2 p-4 text-sm">{t('listView.noResults.title')}</p>}
        {filtered.length > VISIBLE_OWNERS ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowAll(current => !current)} data-testid="owners-show-all">
            {showAll ? t('owners.list.showLess') : t('owners.list.showAll', { count: filtered.length })}
          </Button>
        ) : null}
      </PlainSection>
    </div>
  );
}

function OwnerRow({ owner, canView, showShares }: { owner: PropertyOwnerSummary; canView: boolean; showShares: boolean }) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { date, percent } = useOwnerFormat();
  const today = todayInRome();
  const settled = owner.mandateInForce ?? null;
  const mandates = useOwnerMandates(owner.id, settled === null);
  const name = nameOf(owner, (id) => t('ownerAccounting.owner.unnamed', { id }));
  const state = mandateOfRow(settled, mandates.isError ? undefined : mandates.data, today);

  const facts: string[] = [];
  if (owner.entityKind === null) facts.push(t('owners.row.noProfile'));
  else if (owner.entityKind !== undefined) {
    const kind = t(`ownerProfile.options.entityKind.${owner.entityKind}`);
    facts.push(owner.settlementCurrency ? t('owners.row.kindAndCurrency', { kind, currency: owner.settlementCurrency }) : t('owners.row.kindNoCurrency', { kind }));
  }
  const shares = showShares ? owner.properties : undefined;
  if (!shares && typeof owner.propertyCount === 'number') {
    facts.push(owner.propertyCount > 0 ? t('owners.row.properties', { count: owner.propertyCount }) : t('owners.row.noProperties'));
  }
  const profileLine = facts.join(' · ');

  let mandateLine;
  if (settled === null && mandates.isPending) {
    mandateLine = <span>{t('owners.row.mandateLoading')}</span>;
  } else if (state === null) {
    mandateLine = (
      <span role="alert">
        {t('owners.row.mandateError')}{' '}
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => void mandates.refetch()}>
          {t('shared.errorState.retry')}
        </Button>
      </span>
    );
  } else if (state.kind === 'active') {
    mandateLine = (
      <span data-state="active">
        {t('owners.row.mandateActive', {
          percent: percent(state.mandate.commissionPercent),
          vat: state.mandate.commissionIncludesVat ? t('ownerMandate.vat.included') : t('ownerMandate.vat.excluded'),
          from: date(state.mandate.validFrom),
        })}
      </span>
    );
  } else if (state.kind === 'upcoming') {
    mandateLine = (
      <span data-state="upcoming">
        {t('owners.row.mandateUpcoming', { percent: percent(state.mandate.commissionPercent), from: date(state.mandate.validFrom) })}
      </span>
    );
  } else {
    mandateLine = <StateChip tone="warning" data-state="missing">{t('owners.row.mandateMissing')}</StateChip>;
  }

  return (
    <li className={`grid min-w-0 items-center gap-1 py-3 sm:gap-4 ${shares ? SHARES_GRID : PLAIN_GRID}`} data-testid="owner-row" data-owner={owner.id}>
      <div className="flex min-w-0 items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="break-words text-base font-semibold">
            {canView ? <Link to={pathOf(ownerFinancialPath(owner.id))} className="min-w-0 break-words underline-offset-4 hover:underline" data-testid={`owner-${owner.id}-open`}>
              {name}
            </Link> : name}
          </h3>
          {profileLine ? (
            <p className="break-words text-sm text-foreground/70" data-testid="owner-profile-line">
              {profileLine}
            </p>
          ) : null}
        </div>
      </div>
      {shares ? <OwnerShares shares={shares} /> : null}
      <div className="flex min-w-0 items-start gap-2 text-sm" data-testid="owner-mandate-line">
        {state?.kind === 'missing' ? null : <FileSignature aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/70" />}
        <div className="min-w-0 break-words">{mandateLine}</div>
      </div>
      {canView ? <Button asChild size="sm" variant="ghost" className="min-h-11 justify-self-start px-0 sm:px-2">
        <Link to={pathOf(ownerFinancialPath(owner.id) + '?tab=mandate')} aria-label={t('financeFlow.openMandate', { owner: name })}>
          {t('ownerProfile.tabs.mandate')}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </Button> : null}
    </li>
  );
}

function OwnerShares({ shares }: { shares: OwnerPropertyShare[] }) {
  const { t } = useTranslation();
  const { percent } = useOwnerFormat();
  if (shares.length === 0) {
    return <p className="text-sm text-foreground/70" data-testid="owner-shares">{t('owners.row.noProperties')}</p>;
  }
  return (
    <p className="min-w-0 break-words text-sm" data-testid="owner-shares">
      <span className="sr-only">{t('owners.columns.shares')}: </span>
      {shares.map((share, index) => (
        <span key={share.propertyId}>
          {index > 0 ? ' · ' : null}
          <abbr title={share.propertyName} className="font-medium no-underline">{share.shortCode || share.propertyName}</abbr>{' '}
          {percent(share.sharePercent)}
        </span>
      ))}
    </p>
  );
}
