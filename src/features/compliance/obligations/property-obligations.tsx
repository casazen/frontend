import { useState } from 'react';
import { AlertTriangle, Building2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow, FilterSearchInput } from '@/components/shared/filter-row';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { ComplianceConfigureLink } from '@/features/compliance/components/compliance-configure-link';
import { usePropertyObligations } from '@/features/compliance/use-compliance';
import type { PropertyObligations } from '@/types/obligations.types';
import { inView, OBLIGATION_TONES, obligationText, refusedIstat, viewsFor, type ObligationKind, type ObligationView } from './obligations-model';

const NO_ROWS: PropertyObligations[] = [];
const CIN_TONES = { Valid: 'success', Missing: 'danger', Invalid: 'danger' } as const;
const KINDS: ObligationKind[] = ['police', 'istat', 'touristTax'];

export function CredentialsRefusedNotice() {
  const { t } = useTranslation();
  const { data } = usePropertyObligations();
  const refused = refusedIstat(Array.isArray(data) ? data : NO_ROWS);
  if (refused.length === 0) return null;
  const title = t('complianceSection.obligations.refused.title');
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft p-4 text-sm text-danger-foreground" data-testid="istat-credentials-refused">
      <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-56 break-words">
        <strong className="block">{title}</strong>
        {t('complianceSection.obligations.refused.description', { properties: refused.map((row) => row.propertyName).join(', ') })}
      </span>
      <ComplianceConfigureLink page="portals" subject={title} testId="istat-refused-configure" />
    </div>
  );
}

export function PropertyObligationsTable() {
  const { t } = useTranslation();
  const query = usePropertyObligations();
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ObligationView>('all');
  const rows = Array.isArray(query.data) ? query.data : NO_ROWS;
  const found = rows.filter((row) => matchesSearch([row.propertyName, row.shortCode, row.city, row.cinCode].filter(Boolean).join(' '), search));
  const shown = found.filter((row) => inView(row, view));
  const title = t('complianceSection.obligations.title');

  const state = (row: PropertyObligations, kind: ObligationKind) => {
    const { key, count } = obligationText(kind, row[kind]);
    return <StatusPill tone={OBLIGATION_TONES[row[kind].state] ?? 'neutral'} data-testid={`obligation-${kind}`} data-state={row[kind].state}>{t(`complianceSection.obligations.${key}`, { count })}</StatusPill>;
  };
  const cin = (row: PropertyObligations) =>
    row.cinStatus ? (
      <StatusPill tone={CIN_TONES[row.cinStatus]}>{t(`complianceSection.obligations.cin.${row.cinStatus}`)}</StatusPill>
    ) : (
      <StatusPill tone="neutral">{t('complianceSection.obligations.state.NotRequired')}</StatusPill>
    );
  const action = (row: PropertyObligations) => (
    <Button asChild variant="outline" size="sm" className="pointer-coarse:min-h-11">
      <Link to={`/app/short-rent/properties/${row.propertyId}`} aria-label={t('complianceSection.obligations.openOf', { property: row.propertyName })}>{t('complianceSection.obligations.open')}</Link>
    </Button>
  );
  const name = (row: PropertyObligations) => (
    <span className="block min-w-0 break-words">
      <span className="block font-semibold">{row.propertyName}</span>
      <span className="block text-sm font-normal text-muted-foreground">{row.city}</span>
    </span>
  );
  const columns: DataColumn<PropertyObligations>[] = [
    { key: 'property', header: t('complianceSection.obligations.columns.property'), rowHeader: true, cell: name },
    ...KINDS.map((kind) => ({ key: kind, header: t(`complianceSection.obligations.columns.${kind}`), cell: (row: PropertyObligations) => state(row, kind) })),
    { key: 'cin', header: t('complianceSection.obligations.columns.cin'), cell: cin },
  ];
  const narrowed = rows.length > 0;

  return (
    <PlainSection title={title} count={query.data ? shown.length : undefined} data-testid="property-obligations">
      {query.isError && !query.data ? (
        <ErrorState title={t('complianceSection.obligations.loadError')} error={query.error} onRetry={() => void query.refetch()} testId="property-obligations-error" />
      ) : (
        <div className="space-y-4">
          {rows.length > 1 ? (
            <FilterRow
              label={t('listView.filters.title')}
              testId="property-obligations-filters"
              search={<FilterSearchInput label={t('complianceSection.obligations.search')} placeholder={t('complianceSection.obligations.search')} value={search} onChange={(event) => setSearch(event.target.value)} />}
              pillsLabel={t('listView.chips.label')}
              pills={viewsFor(rows).map((candidate) => (
                <FilterPill key={candidate} aria-pressed={view === candidate} count={found.filter((row) => inView(row, candidate)).length} onClick={() => setView(candidate)} data-testid={`obligations-view-${candidate}`}>
                  {t(`complianceSection.obligations.views.${candidate}`)}
                </FilterPill>
              ))}
            />
          ) : null}
          <DataView
            label={title}
            rows={shown}
            columns={columns}
            isLoading={query.isLoading}
            rowKey={(row) => row.propertyId}
            rowTestId={(row) => `obligations-row-${row.propertyId}`}
            rowActions={action}
            empty={{
              icon: Building2,
              title: t(narrowed ? 'complianceSection.obligations.filtered' : 'complianceSection.obligations.empty'),
              description: t(narrowed ? 'complianceSection.obligations.filteredHint' : 'complianceSection.obligations.emptyHint'),
            }}
            renderCard={(row) => (
              <div className="grid gap-3">
                <div className="flex items-start justify-between gap-2">{name(row)}{action(row)}</div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  {KINDS.map((kind) => (
                    <div key={kind} className="min-w-0"><dt className="text-muted-foreground">{t(`complianceSection.obligations.columns.${kind}`)}</dt><dd>{state(row, kind)}</dd></div>
                  ))}
                  <div className="min-w-0"><dt className="text-muted-foreground">{t('complianceSection.obligations.columns.cin')}</dt><dd>{cin(row)}</dd></div>
                </dl>
              </div>
            )}
          />
        </div>
      )}
    </PlainSection>
  );
}
