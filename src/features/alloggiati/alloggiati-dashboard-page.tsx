import { useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import { Info, Send, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { PlainSection } from '@/components/shared/calm';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SkeletonCard, SkeletonLine } from '@/components/ui/skeleton';
import { NoteLine } from '@/features/dashboard/components/note-line';
import { urgencyOf, type RowNote } from '@/features/dashboard/lib/home-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { addDays, formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useAlloggiatiSummary } from '@/queries/use-alloggiati';
import type { AlloggiatiSummaryDto } from '@/types/alloggiati.types';
import { AlloggiatiSideColumn } from './components/alloggiati-side-column';
import { RegisterExport } from './components/register-export';
import { SendReadyDialog } from './components/send-ready-dialog';
import { MarkSentManuallyButton } from './components/resend-button';
import { ALLOGGIATI_VIEWS, countViews, groupOf, matchesFilters, readView, sectionsOf, type AlloggiatiView } from './alloggiati-list-model';
import { formatRecordDate } from './alloggiati-status.utils';

const NO_ROWS: AlloggiatiSummaryDto[] = [];
const LONG_DAY: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };

const bookingPath = (row: AlloggiatiSummaryDto) => `/app/short-rent/bookings/${row.bookingId}?tab=alloggiati`;

function deadlineNote(row: AlloggiatiSummaryDto, context: { t: TFunction; locale: string }): RowNote {
  const note = urgencyOf(row.deadlineAt, context);
  return row.isShortStay ? { ...note, text: `${note.text} (${context.t('alloggiati.shortStayTerm')})` } : note;
}

function Deadline({ row }: { row: AlloggiatiSummaryDto }) {
  const { t, i18n } = useTranslation();
  const group = groupOf(row);
  if (group === 'sent' || group === 'other') return <span className="text-muted-foreground max-md:hidden">—</span>;
  return row.isOverdue ? (
    <span data-testid="alloggiati-overdue-badge">
      <NoteLine note={{ text: t('alloggiati.overdue'), tone: 'danger' }} />
    </span>
  ) : (
    <NoteLine note={deadlineNote(row, { t, locale: i18n.language })} />
  );
}

function RowActions({ row }: { row: AlloggiatiSummaryDto }) {
  const { t } = useTranslation();
  const label = t(groupOf(row) === 'rejected' ? 'alloggiatiPage.fix' : 'alloggiatiPage.open');
  return (
    <span className="inline-flex flex-wrap items-start gap-2 md:justify-end">
      <Button asChild size="sm" variant={groupOf(row) === 'rejected' ? 'default' : 'outline'} className="min-h-9 pointer-coarse:min-h-11">
        <Link to={bookingPath(row)} aria-label={`${label}: ${row.guestName}`}>{label}</Link>
      </Button>
      {groupOf(row) === 'sent' ? null : <MarkSentManuallyButton bookingId={row.bookingId} status={row.status} checkInDate={row.checkInDate} />}
    </span>
  );
}

function Guest({ row, withProperty = false }: { row: AlloggiatiSummaryDto; withProperty?: boolean }) {
  const { t } = useTranslation();
  return (
    <span className="block min-w-0 break-words">
      <Link to={bookingPath(row)} className="font-semibold hover:underline focus-visible:outline-2">
        {row.guestName}{row.guestCount && row.guestCount > 1 ? ` +${row.guestCount - 1}` : ''}
      </Link>
      <span className="block text-sm font-normal text-muted-foreground">
        {withProperty ? `${row.propertyName} · ` : ''}{t('alloggiati.checkIn')} {formatRecordDate(row.checkInDate)}
        {row.bookingCode ? ` · ${t('alloggiatiPage.booking', { code: row.bookingCode })}` : ''}
      </span>
      {withProperty && row.guestCount ? <span className="block text-sm font-normal text-muted-foreground">{t('alloggiatiPage.cards', { count: row.guestCount })}</span> : null}
      {row.dataComplete ? null : <span className="block text-sm font-normal text-warning-foreground">{t('alloggiati.incompleteData')}</span>}
    </span>
  );
}

function CommunicationsTable({ label, rows }: { label: string; rows: AlloggiatiSummaryDto[] }) {
  const { t } = useTranslation();
  const status = (row: AlloggiatiSummaryDto) => <StatusBadge kind="alloggiati" status={row.status} data-testid="alloggiati-status-badge" />;
  const columns: DataColumn<AlloggiatiSummaryDto>[] = [
    { key: 'guestName', header: t('alloggiatiPage.columns.guests'), rowHeader: true, cell: (row) => <Guest row={row} /> },
    { key: 'propertyName', header: t('alloggiatiPage.columns.property') },
    ...(rows.some((row) => row.guestCount !== undefined)
      ? [{ key: 'guestCount', header: t('alloggiatiPage.columns.cards'), align: 'end' as const, cell: (row: AlloggiatiSummaryDto) => row.guestCount ?? '—' }]
      : []),
    { key: 'status', header: t('alloggiatiPage.columns.status'), cell: status },
    { key: 'deadlineAt', header: t('alloggiati.deadline'), cell: (row) => <Deadline row={row} /> },
  ];
  return (
    <DataView
      label={label}
      rows={rows}
      columns={columns}
      rowKey={(row) => row.bookingId}
      rowTestId={(row) => `alloggiati-row-${row.bookingId}`}
      rowActions={(row) => <RowActions row={row} />}
      renderCard={(row) => (
        <div className="grid gap-2">
          <Guest row={row} withProperty />
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">{status(row)}<Deadline row={row} /></span>
          <RowActions row={row} />
        </div>
      )}
    />
  );
}

function dayTitle(day: string, t: TFunction, locale: string): string {
  const today = todayInRome();
  const date = formatStayDate(day, locale, LONG_DAY);
  if (day === today) return t('alloggiatiPage.arrivals.today', { date });
  if (day === addDays(today, 1)) return t('alloggiatiPage.arrivals.tomorrow', { date });
  return t('alloggiatiPage.arrivals.day', { date });
}

export function AlloggiatiDashboardPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch } = useAlloggiatiSummary();
  const rows = Array.isArray(data) ? data : NO_ROWS;
  const [query, setQuery] = useState('');
  const [property, setProperty] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const view = readView(params.get('state'));
  const { hasPermission } = useWorkspace();
  const workbench = useFeatureFlags().flags.complianceWorkbench;
  const [sending, setSending] = useState<AlloggiatiSummaryDto[] | null>(null);

  const setView = (next: AlloggiatiView) => {
    const address = new URLSearchParams(params);
    if (next === 'all') address.delete('state');
    else address.set('state', next);
    setParams(address, { replace: true, preventScrollReset: true });
  };
  const clearFilters = () => {
    setProperty('');
    setFrom('');
    setTo('');
  };

  const propertyNames = useMemo(() => [...new Set(rows.map((row) => row.propertyName))].sort((a, b) => a.localeCompare(b, i18n.language)), [rows, i18n.language]);
  const filtered = rows.filter(
    (row) => matchesFilters(row, { property, from, to }) && matchesSearch([row.guestName, row.propertyName, formatRecordDate(row.checkInDate)].join(' '), query),
  );
  const ready = workbench && hasPermission('short-rent', 'alloggiati.submit') ? filtered.filter((row) => row.readyToSend) : NO_ROWS;
  const counts = countViews(filtered);
  const shown = view === 'all' ? filtered : filtered.filter((row) => groupOf(row) === view);
  const sections = sectionsOf(shown);
  const filterCount = [property, from, to].filter(Boolean).length;
  const narrowed = filterCount > 0 || query.trim() !== '';

  return (
    <AppShell>
      <div className="space-y-6" data-testid="alloggiati-dashboard">
        <PageHeader
          title={t('nav.alloggiati')}
          description={t('alloggiatiPage.description')}
          crumbs="auto"
          action={workbench ? <RegisterExport from={from} to={to} propertyId={rows.find((row) => row.propertyName === property)?.propertyId} /> : undefined}
          primary={ready.length > 0 ? { label: t('alloggiatiPage.send.button', { count: ready.length }), icon: Send, onClick: () => setSending(ready), testId: 'alloggiati-send-ready' } : undefined}
        />
        <SendReadyDialog rows={sending} onClose={() => setSending(null)} />

        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-6">
            {isError && !data ? (
              <ErrorState title={t('alloggiati.summaryError')} error={error} onRetry={() => void refetch()} testId="alloggiati-dashboard-error" />
            ) : isLoading ? (
              <>
                <SkeletonCard lines={3} label={t('alloggiati.loading')} />
                <SkeletonLine lines={4} />
              </>
            ) : (
              <>
                {rows.length > 0 ? (
                  <FilterRow
                    label={t('listView.filters.title')}
                    testId="alloggiati-filters"
                    search={<FilterSearchInput label={t('commandPalette.title')} placeholder={t('commandPalette.title')} value={query} onChange={(event) => setQuery(event.target.value)} />}
                    searchClassName="md:w-52"
                    pillsLabel={t('listView.chips.label')}
                    pills={ALLOGGIATI_VIEWS.map((candidate) => (
                      <FilterPill key={candidate} aria-pressed={view === candidate} count={counts[candidate]} onClick={() => setView(candidate)} data-testid={`alloggiati-view-${candidate}`}>
                        {t(`alloggiatiPage.views.${candidate}`)}
                      </FilterPill>
                    ))}
                    end={
                      <FiltersMenu count={filterCount} onClear={filterCount > 0 ? clearFilters : undefined} triggerTestId="alloggiati-filters-button">
                        <FiltersFields>
                          <Field label={t('alloggiatiPage.columns.property')}>
                            <Select value={property} onChange={(event) => setProperty(event.target.value)} data-testid="alloggiati-filter-property">
                              <option value="">{t('complianceArchive.filters.allProperties')}</option>
                              {propertyNames.map((name) => <option key={name} value={name}>{name}</option>)}
                            </Select>
                          </Field>
                          <Field label={t('alloggiatiPage.filters.from')}>
                            <Input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} data-testid="alloggiati-filter-from" />
                          </Field>
                          <Field label={t('alloggiatiPage.filters.to')}>
                            <Input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} data-testid="alloggiati-filter-to" />
                          </Field>
                        </FiltersFields>
                      </FiltersMenu>
                    }
                  />
                ) : null}

                {sections.days.map(({ day, rows: dayRows }) => {
                  const title = dayTitle(day, t, i18n.language);
                  return (
                    <PlainSection key={day} title={title} count={dayRows.length}>
                      <CommunicationsTable label={title} rows={dayRows} />
                    </PlainSection>
                  );
                })}
                {sections.others.length > 0 ? (
                  <PlainSection title={t('alloggiatiPage.others')} count={sections.others.length}>
                    <CommunicationsTable label={t('alloggiatiPage.others')} rows={sections.others} />
                  </PlainSection>
                ) : null}
                {shown.length === 0 ? (
                  <EmptyState
                    icon={ShieldCheck}
                    title={t(narrowed || (view !== 'all' && view !== 'toSend') ? 'alloggiatiPage.empty.filtered' : 'alloggiatiPage.empty.title')}
                    description={t(narrowed || (view !== 'all' && view !== 'toSend') ? 'alloggiatiPage.empty.filteredHint' : 'alloggiatiPage.empty.description')}
                    action={
                      narrowed
                        ? { label: t('listView.clear'), onClick: () => { clearFilters(); setQuery(''); } }
                        : { label: t('alloggiati.focus.ok.cta'), href: '/app/short-rent/bookings' }
                    }
                  />
                ) : null}

                <p className="flex items-start gap-3 rounded-xl bg-muted p-4 text-sm text-foreground/80" data-testid="alloggiati-manual-banner">
                  <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span className="min-w-0 break-words">{t('alloggiati.manualBanner')}</span>
                </p>
              </>
            )}
          </div>
          <AlloggiatiSideColumn />
        </div>
      </div>
    </AppShell>
  );
}
