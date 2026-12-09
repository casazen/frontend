import { useState } from 'react';
import { ArrowRight, Building2, FileSignature, Search, UserPlus, UserRound } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { SkeletonCard } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { useOwnerMandates, useOwnerNames } from '@/queries/use-owner-accounting';
import type { PropertyOwnerSummary } from '@/types';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { OWNER_ONBOARDING_PATH, mandateOfRow, ownerFinancialPath, shortId } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { IconTile, StateChip } from './components/owner-ui';

const VISIBLE_OWNERS = 20;

export function OwnersListPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="owners-page" title={t('owners.title')} description={t('owners.description')} loadingLabel={t('owners.loading')}>
      <OwnersBody />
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
  const owners = useOwnerNames();
  const canAdd = useCanAddOwners();
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const header = (
    <PageHeader
      title={t('owners.title')}
      description={t('owners.description')}
      crumbs="auto"
      primary={canAdd ? { label: t('owners.add'), icon: UserPlus, to: OWNER_ONBOARDING_PATH, testId: 'owners-add' } : undefined}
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
  if (list.length === 0) return <Navigate to={OWNER_ONBOARDING_PATH} replace />;
  const filtered = list.filter(owner => matchesSearch(nameOf(owner, id => t('ownerAccounting.owner.unnamed', { id })), query));
  const shown = showAll ? filtered : filtered.slice(0, VISIBLE_OWNERS);

  return (
    <div className="space-y-6" data-testid="owners-page">
      {header}
      <PlainSection title={t('owners.list.title')} count={filtered.length} data-testid="owners-list">
        <label className="relative block max-w-md">
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-foreground/70" />
          <span className="sr-only">{t('owners.list.search')}</span>
          <Input type="search" className="min-h-11 rounded-full ps-9" value={query} placeholder={t('owners.list.searchPlaceholder')} onChange={event => { setQuery(event.target.value); setShowAll(false); }} data-testid="owners-search" />
        </label>
        {shown.length ? (
          <ul role="list" className="grid gap-3 pt-1 lg:grid-cols-2">
            {shown.map(owner => <OwnerRow key={owner.id} owner={owner} />)}
          </ul>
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

function OwnerRow({ owner }: { owner: PropertyOwnerSummary }) {
  const { t } = useTranslation();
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
  if (typeof owner.propertyCount === 'number') {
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
    <li className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-5" data-testid="owner-row" data-owner={owner.id}>
      <div className="flex min-w-0 items-start gap-3">
        <IconTile icon={owner.entityKind === 'LegalEntity' ? Building2 : UserRound} />
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="break-words text-base font-semibold">
            <Link to={ownerFinancialPath(owner.id)} className="min-w-0 break-words underline-offset-4 hover:underline" data-testid={`owner-${owner.id}-open`}>
              {name}
            </Link>
          </h3>
          {profileLine ? (
            <p className="break-words text-sm text-foreground/70" data-testid="owner-profile-line">
              {profileLine}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex min-w-0 items-start gap-2 text-sm" data-testid="owner-mandate-line">
        {state?.kind === 'missing' ? null : <FileSignature aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/70" />}
        <div className="min-w-0 break-words">{mandateLine}</div>
      </div>
      <Button asChild size="sm" variant="outline" className="self-start">
        <Link to={ownerFinancialPath(owner.id)} aria-label={t('owners.row.openLabel', { owner: name })}>
          {t('owners.row.open')}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </Button>
    </li>
  );
}
