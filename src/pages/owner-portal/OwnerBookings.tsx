import { useEffect, useRef } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { CalendarRange, ChevronLeft, ChevronRight, Download, ShieldCheck, X } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { isFeatureEnabled } from '@/config/feature-flags';
import {
  bookingsCsv, COUNT_BY, countByOf, NET_STATUS_FILTERS, netStatusOf, nightsByProperty, periodOf, placeOwnStays, shiftMonth, shownCurrencies, withOwnStays, type ShownCurrency,
} from '@/features/owner-portal/owner-bookings-model';
import { formatMoney, periodLabel } from '@/features/owner-portal/owner-statement-model';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { NetStatus } from '@/features/owner-portal/owner-booking-parts';
import { StatusPill } from '@/features/owner-portal/portal-parts';
import { ownerChannelLabel } from '@/features/owner-portal/owner-booking-channel';
import { PortalLoading, PortalPageHeading, PortalReadProblem, TOUCH } from '@/features/owner-portal/portal-parts';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { saveBlobAs } from '@/lib/file-download';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useOwnerBookingNet, useOwnerBookings, useOwnerProperties } from '@/queries/ownerPortal';
import type { OwnerBookingNetWithholding, OwnerBookingRow, OwnerOwnStayRow } from '@/types';

const SHORT_DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: '2-digit', month: '2-digit' };

/**
 * The stays in the owner's properties with the one figure the owner looks for, the net, and the total of the period. A table per currency: euro and francs are
 * never added. No guest's data is read or shown (ADR-011-R3): the API sends none, and the page has no column for it.
 */
export function OwnerBookings() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const enabled = isFeatureEnabled(flags, 'agencyTier') && isFeatureEnabled(flags, 'ownerBookingNet');
  const [params, setParams] = useSearchParams();
  const period = periodOf(params.get('from'), params.get('to'), todayInRome());
  const countBy = countByOf(params.get('countBy'));
  const status = netStatusOf(params.get('status'));
  const propertyId = params.get('property') ?? '';
  const detail = params.get('detail');
  const properties = useOwnerProperties();
  const read = useOwnerBookings({ ...period, countBy, propertyId: propertyId || undefined }, enabled);
  const language = i18n.language;
  const layout = useOwnerPortalLayout();
  const phone = useMediaQuery(PHONE_QUERY);

  if (!enabled) return <Navigate to={ownerPortalPaths.home} replace />;

  const change = (changes: Record<string, string | null>) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const move = (delta: number) => {
    const next = shiftMonth(period.from, delta);
    change({ ...next, detail: null });
  };

  const groups = read.data ? shownCurrencies(read.data.currencies, status) : [];
  const rows = groups.flatMap((group) => group.rows);
  // An own stay has no net, so a filter on the state of the net leaves it out.
  const ownStays = layout && status === 'all' ? read.data?.ownStays ?? [] : [];
  const placed = placeOwnStays(groups, ownStays);
  const channelLabel = (channel: string) => ownerChannelLabel(channel, t);
  const periodText = `${formatStayDate(period.from, language, { day: 'numeric', month: 'short' })} – ${formatStayDate(period.to, language, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const exportCsv = () => {
    const header = ['ref', 'shortCode', 'property', 'arrival', 'departure', 'nights', 'nightsInPeriod', 'channel', 'stay', 'channelCommission', 'agencyCommission', 'costs', 'net', 'status', 'currency']
      .map((column) => t(`ownerPortal.bookings.csv.${column}`));
    const separator = language.toLowerCase().startsWith('it') ? ';' : ',';
    const csv = bookingsCsv(groups, header, (value) => t(`ownerPortal.bookings.status.${value}`), channelLabel, separator);
    saveBlobAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), t('ownerPortal.bookings.csv.fileName', { from: period.from, to: period.to }));
  };
  const detailRow = detail ? rows.find((row) => row.bookingRef === detail) ?? null : null;

  return (
    <div className="space-y-6" data-testid="owner-bookings">
      <PortalPageHeading
        title={t('ownerPortal.bookings.title')}
        description={t('ownerPortal.bookings.description')}
        icon={CalendarRange}
        actions={
          <Button type="button" variant="outline" className={TOUCH} onClick={exportCsv} disabled={rows.length === 0} data-testid="owner-bookings-csv">
            <Download aria-hidden="true" className="size-4" />
            {t('ownerPortal.bookings.export')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-2xl border bg-card p-4" data-testid="owner-bookings-filters">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{t('ownerPortal.bookings.period')}</p>
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => move(-1)} aria-label={t('ownerPortal.bookings.previousMonth')} data-testid="owner-bookings-prev">
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="min-w-[10rem] text-center text-sm font-semibold" aria-live="polite" data-testid="owner-bookings-period">{periodText}</span>
            <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => move(1)} aria-label={t('ownerPortal.bookings.nextMonth')} data-testid="owner-bookings-next">
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{t('ownerPortal.bookings.countBy.label')}</p>
          <Segmented
            label={t('ownerPortal.bookings.countBy.label')}
            value={countBy}
            onValueChange={(value) => change({ countBy: value === 'departure' ? null : value })}
            options={COUNT_BY.map((value) => ({ value, label: t(`ownerPortal.bookings.countBy.${value}`), testId: `owner-bookings-count-${value}` }))}
          />
        </div>
        {layout && (properties.data?.length ?? 0) > 1 ? (
          <div className="space-y-1 md:hidden">
            <p className="text-xs font-medium text-muted-foreground">{t('ownerPortal.bookings.property')}</p>
            <Segmented
              label={t('ownerPortal.bookings.property')}
              value={propertyId}
              onValueChange={(value) => change({ property: value || null, detail: null })}
              testId="owner-bookings-property-pills"
              options={[
                { value: '', label: t('ownerPortal.bookings.allProperties', { count: properties.data?.length ?? 0 }) },
                ...(properties.data ?? []).map((property) => ({ value: property.propertyId, label: property.propertyName })),
              ]}
            />
          </div>
        ) : null}
        <label className={layout && (properties.data?.length ?? 0) > 1 ? 'hidden space-y-1 md:block' : 'space-y-1'}>
          <span className="block text-xs font-medium text-muted-foreground">{t('ownerPortal.bookings.property')}</span>
          <select
            value={propertyId}
            onChange={(event) => change({ property: event.target.value || null, detail: null })}
            className="min-h-11 rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-testid="owner-bookings-property"
          >
            <option value="">{t('ownerPortal.bookings.allProperties', { count: properties.data?.length ?? 0 })}</option>
            {(properties.data ?? []).map((property) => (
              <option key={property.propertyId} value={property.propertyId}>{property.propertyName}</option>
            ))}
          </select>
        </label>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{t('ownerPortal.bookings.netStatus')}</p>
          <Segmented
            label={t('ownerPortal.bookings.netStatus')}
            value={status}
            onValueChange={(value) => change({ status: value === 'all' ? null : value })}
            options={NET_STATUS_FILTERS.map((value) => ({ value, label: t(`ownerPortal.bookings.statusFilter.${value}`), testId: `owner-bookings-status-${value}` }))}
          />
        </div>
      </div>

      {read.isError && !read.data ? (
        <PortalReadProblem error={read.error} failedTitle={t('ownerPortal.bookings.loadError')} onRetry={() => void read.refetch()} />
      ) : !read.data ? (
        <PortalLoading label={t('ownerPortal.bookings.loading')} />
      ) : rows.length === 0 && ownStays.length === 0 ? (
        <EmptyState icon={CalendarRange} title={t('ownerPortal.bookings.empty')} description={t('ownerPortal.bookings.emptyHint')} />
      ) : (
        <>
          <Summary groups={groups} ownStays={ownStays.length} />
          {groups.map((group) => (
            <CurrencyTable key={group.currency} group={group} ownStays={placed.byCurrency.get(group.currency) ?? []} channelLabel={channelLabel} onDetail={(ref) => change({ detail: ref })} selected={detail} layout={layout} />
          ))}
          {placed.apart.length > 0 ? <OwnStaysApart stays={placed.apart} /> : null}
          {detailRow && layout && phone ? (
            <NetDetailSheet rows={rows} row={detailRow} currencyOf={(item) => groups.find((group) => group.rows.includes(item))?.currency ?? ''} onMove={(ref) => change({ detail: ref })} onClose={() => change({ detail: null })} />
          ) : detailRow ? (
            <NetDetail row={detailRow} currency={groups.find((group) => group.rows.includes(detailRow))?.currency ?? ''} onClose={() => change({ detail: null })} />
          ) : null}
        </>
      )}

      <div className="space-y-2 rounded-2xl border bg-card p-4 text-sm" data-testid="owner-bookings-notes">
        <p className="flex items-start gap-2"><ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{t('ownerPortal.bookings.privacy')}</p>
        <p><strong>{t('ownerPortal.bookings.status.Estimate')}</strong>: {t('ownerPortal.bookings.estimateHint')}</p>
        <p><strong>{t('ownerPortal.bookings.status.Final')}</strong>: {t('ownerPortal.bookings.finalHint')}</p>
      </div>
    </div>
  );
}

function Summary({ groups, ownStays }: { groups: ShownCurrency[]; ownStays: number }) {
  const { t, i18n } = useTranslation();
  const stays = groups.reduce((total, group) => total + group.rows.length, 0);
  const nights = groups.reduce((total, group) => total + group.totals.nights, 0);
  const byProperty = nightsByProperty(groups);
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="owner-bookings-summary">
      <div className="rounded-2xl border bg-card p-4">
        <dt className="text-sm text-muted-foreground">{t('ownerPortal.bookings.summary.stays')}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{stays}</dd>
        {ownStays > 0 ? <dd className="text-xs text-muted-foreground" data-testid="owner-bookings-own-count">{t('ownerPortal.layout.summary.ownStays', { count: ownStays })}</dd> : null}
      </div>
      <div className="rounded-2xl border bg-card p-4">
        <dt className="text-sm text-muted-foreground">{t('ownerPortal.bookings.summary.nights')}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{nights}</dd>
        {byProperty.length > 1 ? (
          <dd className="text-xs text-muted-foreground">{byProperty.map((item) => t('ownerPortal.bookings.summary.nightsAt', { count: item.nights, name: item.name })).join(' · ')}</dd>
        ) : null}
      </div>
      {groups.map((group) => (
        <div key={group.currency} className="rounded-2xl border bg-card p-4" data-testid={`owner-bookings-net-${group.currency}`}>
          <dt className="text-sm text-muted-foreground">{t('ownerPortal.bookings.summary.net', { currency: group.currency })}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{formatMoney(group.totals.net, group.currency, i18n.language)}</dd>
          {group.totals.estimate !== 0 ? (
            <dd className="text-xs text-muted-foreground">{t('ownerPortal.bookings.summary.ofWhichEstimate', { amount: formatMoney(group.totals.estimate, group.currency, i18n.language) })}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

const LAYOUT_COLUMNS = ['property', 'code', 'channel', 'arrival', 'departure', 'nights', 'total', 'net', 'status', 'actions'] as const;
const LAYOUT_COLUMN_KEY: Partial<Record<(typeof LAYOUT_COLUMNS)[number], string>> = {
  code: 'ownerPortal.layout.bookings.column.code',
  total: 'ownerPortal.layout.bookings.column.total',
};

function singlePropertyOf(group: ShownCurrency): string | null {
  const names = new Set(group.rows.map((row) => row.propertyName));
  return names.size === 1 ? [...names][0] : null;
}

function CurrencyTable({ group, ownStays, channelLabel, onDetail, selected, layout }: { group: ShownCurrency; ownStays: OwnerOwnStayRow[]; channelLabel: (channel: string) => string; onDetail: (ref: string) => void; selected: string | null; layout: boolean }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const money = (value: number) => formatMoney(value, group.currency, language);
  const day = (value: string) => formatStayDate(value, language, SHORT_DAY);
  const captionId = `owner-bookings-${group.currency}`;
  return (
    <section aria-labelledby={captionId} className="space-y-2" data-testid="owner-bookings-table">
      <h2 id={captionId} className="text-lg font-semibold">
        {layout && singlePropertyOf(group)
          ? t('ownerPortal.layout.bookings.tableTitleProperty', { property: singlePropertyOf(group), currency: group.currency })
          : t('ownerPortal.bookings.tableTitle', { currency: group.currency })}
      </h2>
      {layout ? <BookingCards group={group} ownStays={ownStays} channelLabel={channelLabel} onDetail={onDetail} selected={selected} /> : null}
      {layout ? <LayoutTable group={group} ownStays={ownStays} channelLabel={channelLabel} onDetail={onDetail} selected={selected} captionId={captionId} /> : (
      <div className="overflow-x-auto rounded-2xl border bg-card" tabIndex={0} role="region" aria-labelledby={captionId}>
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-muted/50 text-start text-xs text-muted-foreground">
            <tr>
              {['property', 'arrival', 'departure', 'nights', 'channel', 'gross', 'net', 'status', 'actions'].map((column) => (
                <th key={column} scope="col" className="px-3 py-2 text-start font-medium">{t(`ownerPortal.bookings.column.${column}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={row.bookingRef} className="border-t" data-testid="owner-booking-row" aria-current={selected === row.bookingRef || undefined}>
                <td className="px-3 py-2 font-mono text-xs" title={row.propertyName}>{row.propertyShortCode || row.propertyName}</td>
                <td className="whitespace-nowrap px-3 py-2">{day(row.arrival)}</td>
                <td className="whitespace-nowrap px-3 py-2">{day(row.departure)}</td>
                <td className="px-3 py-2 tabular-nums">{row.nightsInPeriod}</td>
                <td className="px-3 py-2">{channelLabel(row.channel)}</td>
                <td className="px-3 py-2 tabular-nums">{money(row.stay)}</td>
                <td className="px-3 py-2 font-semibold tabular-nums">{money(row.net)}</td>
                <td className="px-3 py-2"><NetStatus status={row.status} /></td>
                <td className="px-3 py-2">
                  <Button type="button" variant="ghost" className="min-h-11" onClick={() => onDetail(row.bookingRef)}
                    aria-label={t('ownerPortal.bookings.detailAria', { property: row.propertyName, from: day(row.arrival), to: day(row.departure) })} data-testid="owner-booking-detail">
                    {t('ownerPortal.bookings.detail')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t bg-muted/30 font-semibold">
              <th scope="row" className="px-3 py-2 text-start" colSpan={3}>{t('ownerPortal.bookings.total')}</th>
              <td className="px-3 py-2 tabular-nums">{group.totals.nights}</td>
              <td className="px-3 py-2 text-xs font-normal text-muted-foreground">{t('ownerPortal.bookings.staysCount', { count: group.rows.length })}</td>
              <td className="px-3 py-2 tabular-nums">{money(group.totals.stay)}</td>
              <td className="px-3 py-2 tabular-nums" data-testid="owner-bookings-total-net">{money(group.totals.net)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      )}
    </section>
  );
}

interface GroupViewProps {
  group: ShownCurrency;
  ownStays: OwnerOwnStayRow[];
  channelLabel: (channel: string) => string;
  onDetail: (ref: string) => void;
  selected: string | null;
}

function LayoutTable({ group, ownStays, channelLabel, onDetail, selected, captionId }: GroupViewProps & { captionId: string }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const money = (value: number) => formatMoney(value, group.currency, language);
  const day = (value: string) => formatStayDate(value, language, SHORT_DAY);
  return (
    <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block" tabIndex={0} role="region" aria-labelledby={captionId} data-testid="owner-bookings-layout-table">
      <table className="w-full min-w-[52rem] text-sm">
        <thead className="bg-muted/50 text-start text-xs text-muted-foreground">
          <tr>
            {LAYOUT_COLUMNS.map((column) => (
              <th key={column} scope="col" className="px-3 py-2 text-start font-medium">{t(LAYOUT_COLUMN_KEY[column] ?? `ownerPortal.bookings.column.${column}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {withOwnStays(group.rows, ownStays).map((item) => {
            if (item.own) return (
            <tr key={`own-${item.stay.stayId}`} className="border-t" data-testid="owner-own-stay-row">
              <td className="px-3 py-2 font-mono text-xs" title={item.stay.propertyName}>{item.stay.propertyShortCode || item.stay.propertyName}</td>
              <td className="px-3 py-2">—</td>
              <td className="px-3 py-2">—</td>
              <td className="whitespace-nowrap px-3 py-2">{day(item.stay.arrival)}</td>
              <td className="whitespace-nowrap px-3 py-2">{day(item.stay.departure)}</td>
              <td className="px-3 py-2 tabular-nums">{item.stay.nightsInPeriod}</td>
              <td className="px-3 py-2">—</td>
              <td className="px-3 py-2"><StatusPill tone="neutral">{t('ownerPortal.layout.dashboard.strip.kind.ownerStay')}</StatusPill></td>
              <td className="px-3 py-2">—</td>
              <td />
            </tr>
          );
            const { row } = item;
            return (
            <tr key={row.bookingRef} className="border-t" data-testid="owner-booking-row" aria-current={selected === row.bookingRef || undefined}>
              <td className="px-3 py-2 font-mono text-xs" title={row.propertyName}>{row.propertyShortCode || row.propertyName}</td>
              <td className="px-3 py-2 font-mono text-xs">{row.bookingRef}</td>
              <td className="px-3 py-2">{channelLabel(row.channel)}</td>
              <td className="whitespace-nowrap px-3 py-2">{day(row.arrival)}</td>
              <td className="whitespace-nowrap px-3 py-2">{day(row.departure)}</td>
              <td className="px-3 py-2 tabular-nums">{row.nightsInPeriod}</td>
              <td className="px-3 py-2 tabular-nums">{money(row.stay)}</td>
              <td className="px-3 py-2 font-semibold tabular-nums">{money(row.net)}</td>
              <td className="px-3 py-2"><NetStatus status={row.status} /></td>
              <td className="px-3 py-2">
                <Button type="button" variant="ghost" className="min-h-11" onClick={() => onDetail(row.bookingRef)}
                  aria-label={t('ownerPortal.bookings.detailAria', { property: row.propertyName, from: day(row.arrival), to: day(row.departure) })} data-testid="owner-booking-detail">
                  {t('ownerPortal.bookings.detail')}
                </Button>
              </td>
            </tr>
          );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t bg-muted/30 font-semibold">
            <th scope="row" className="px-3 py-2 text-start" colSpan={5}>
              {t('ownerPortal.bookings.total')} · {t('ownerPortal.bookings.staysCount', { count: group.rows.length })}
              {ownStays.length > 0 ? `, ${t('ownerPortal.layout.bookings.withoutOwn', { count: ownStays.length })}` : ''}
            </th>
            <td className="px-3 py-2 tabular-nums">{group.totals.nights}</td>
            <td className="px-3 py-2 tabular-nums">{money(group.totals.stay)}</td>
            <td className="px-3 py-2 tabular-nums" data-testid="owner-bookings-total-net">{money(group.totals.net)}</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** The phone view of a currency (board 12·390): one card per stay with the net on the right, then the total. */
function BookingCards({ group, ownStays, channelLabel, onDetail, selected }: GroupViewProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const money = (value: number) => formatMoney(value, group.currency, language);
  const day = (value: string) => formatStayDate(value, language, SHORT_DAY);
  return (
    <div className="space-y-2 md:hidden" data-testid="owner-bookings-cards">
      <ul className="divide-y rounded-2xl border bg-card">
        {withOwnStays(group.rows, ownStays).map((item) => {
            if (item.own) return (
          <li key={`own-${item.stay.stayId}`} className="flex items-start justify-between gap-3 p-3 text-sm" data-testid="owner-own-stay-card">
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-xs text-muted-foreground"><span title={item.stay.propertyName}>{item.stay.propertyShortCode || item.stay.propertyName}</span></p>
              <p className="font-medium">{day(item.stay.arrival)} → {day(item.stay.departure)} · {t('ownerPortal.calendar.nights', { count: item.stay.nightsInPeriod })}</p>
            </div>
            <StatusPill tone="neutral">{t('ownerPortal.layout.dashboard.strip.kind.ownerStay')}</StatusPill>
          </li>
        );
            const { row } = item;
            return (
          <li key={row.bookingRef} className="flex items-start justify-between gap-3 p-3 text-sm" data-testid="owner-booking-card" aria-current={selected === row.bookingRef || undefined}>
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-xs text-muted-foreground"><span title={row.propertyName}>{row.propertyShortCode || row.propertyName}</span> · {row.bookingRef}</p>
              <p className="font-medium">{day(row.arrival)} → {day(row.departure)} · {t('ownerPortal.calendar.nights', { count: row.nightsInPeriod })}</p>
              <p className="text-muted-foreground">{channelLabel(row.channel)} · {t('ownerPortal.layout.bookings.cardTotal', { amount: money(row.stay) })}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="font-semibold tabular-nums">{money(row.net)}</span>
              <NetStatus status={row.status} />
              <Button type="button" variant="ghost" className="min-h-11 px-2" onClick={() => onDetail(row.bookingRef)}
                aria-label={t('ownerPortal.bookings.detailAria', { property: row.propertyName, from: day(row.arrival), to: day(row.departure) })} data-testid="owner-booking-card-detail">
                {t('ownerPortal.bookings.detail')}
              </Button>
            </div>
          </li>
        );
          })}
      </ul>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 rounded-2xl border bg-muted/30 p-3 text-sm font-semibold" data-testid="owner-bookings-cards-total">
        <dt className="col-span-2">{t('ownerPortal.layout.bookings.cardsTotal', { count: group.rows.length, nights: group.totals.nights })}</dt>
        <dt className="font-normal text-muted-foreground">{t('ownerPortal.layout.bookings.column.total')}</dt>
        <dd className="text-end tabular-nums">{money(group.totals.stay)}</dd>
        <dt className="font-normal text-muted-foreground">{t('ownerPortal.bookings.column.net')}</dt>
        <dd className="text-end tabular-nums">{money(group.totals.net)}</dd>
      </dl>
    </div>
  );
}

/** On the phone the breakdown opens on the whole screen with the previous and the next stay (board 12·390). */
function NetDetailSheet({ rows, row, currencyOf, onMove, onClose }: { rows: OwnerBookingRow[]; row: OwnerBookingRow; currencyOf: (row: OwnerBookingRow) => string; onMove: (ref: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const index = rows.indexOf(row);
  const previous = rows[index - 1];
  const next = rows[index + 1];
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full max-w-none overflow-y-auto p-4 sm:max-w-none" data-testid="owner-booking-net-sheet" aria-describedby={undefined}>
        <div className="flex items-center gap-1 pe-10">
          <SheetTitle className="flex-1 text-sm font-medium text-muted-foreground" data-testid="owner-booking-net-position">
            {t('ownerPortal.layout.bookings.position', { index: index + 1, count: rows.length })}
          </SheetTitle>
          <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!previous} onClick={() => previous && onMove(previous.bookingRef)} aria-label={t('ownerPortal.layout.bookings.previous')} data-testid="owner-booking-net-previous">
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!next} onClick={() => next && onMove(next.bookingRef)} aria-label={t('ownerPortal.layout.bookings.next')} data-testid="owner-booking-net-next">
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <NetDetail row={row} currency={currencyOf(row)} onClose={onClose} inSheet />
      </SheetContent>
    </Sheet>
  );
}

function NetDetail({ row, currency, onClose, inSheet = false }: { row: OwnerBookingRow; currency: string; onClose: () => void; inSheet?: boolean }) {
  const { t, i18n } = useTranslation();
  const read = useOwnerBookingNet(row.bookingRef);
  const layout = useOwnerPortalLayout();
  const heading = useRef<HTMLHeadingElement>(null);
  const language = i18n.language;
  useEffect(() => heading.current?.focus(), [row.bookingRef]);
  const dates = `${formatStayDate(row.arrival, language, { day: 'numeric', month: 'short' })} – ${formatStayDate(row.departure, language, { day: 'numeric', month: 'short' })}`;
  const net = read.data;
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4" aria-labelledby="owner-booking-net-title" data-testid="owner-booking-net">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="owner-booking-net-title" ref={heading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">
          {t('ownerPortal.bookings.how.title', { property: row.propertyName, dates })}
        </h2>
        <NetStatus status={net?.status ?? row.status} />
        {inSheet ? null : (
          <Button type="button" variant="ghost" size="icon" className="ms-auto size-11" onClick={onClose} aria-label={t('ownerPortal.bookings.how.close')}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {read.isError ? (
        <PortalReadProblem error={read.error} failedTitle={t('ownerPortal.bookings.how.loadError')} onRetry={() => void read.refetch()} />
      ) : !net ? (
        <PortalLoading />
      ) : (
        <table className="w-full text-sm">
          <thead className="sr-only">
            <tr><th scope="col">{t('ownerPortal.bookings.how.step')}</th><th scope="col">{t('ownerPortal.bookings.how.amount')}</th></tr>
          </thead>
          <tbody>
            {net.lines.map((line, index) => (
              <tr key={`${line.kind}-${index}`} className={line.subtotal ? 'border-t font-semibold' : undefined}>
                <th scope="row" className="py-1.5 text-start font-[inherit]">{line.label}</th>
                <td className="py-1.5 text-end tabular-nums">{formatMoney(line.amount, net.currency ?? currency, language)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {layout && (net?.status ?? row.status) === 'Estimate' ? (
        <p className="text-sm text-muted-foreground" data-testid="owner-booking-net-final-when">
          {t('ownerPortal.layout.texts.finalWhen', { period: periodLabel(Number(row.departure.slice(0, 4)), Number(row.departure.slice(5, 7)), language) })}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground" data-testid="owner-booking-net-withholding">{withholdingText(net?.withholding, t)}</p>
    </section>
  );
}

function withholdingText(withholding: OwnerBookingNetWithholding | null | undefined, t: TFunction): string {
  if (!withholding) return t('ownerPortal.bookings.how.withholding');
  if (!withholding.applies) return t('ownerPortal.layout.bookings.withholding.none');
  const base = typeof withholding.ratePercent === 'number'
    ? t('ownerPortal.layout.bookings.withholding.rate', { rate: withholding.ratePercent })
    : t('ownerPortal.bookings.how.withholding');
  return withholding.withheldByPortal ? `${base} ${t('ownerPortal.layout.bookings.withholding.byChannel')}` : base;
}

function OwnStaysApart({ stays }: { stays: OwnerOwnStayRow[] }) {
  const { t, i18n } = useTranslation();
  const day = (value: string) => formatStayDate(value, i18n.language, SHORT_DAY);
  return (
    <section aria-labelledby="owner-bookings-own-apart" className="space-y-2" data-testid="owner-own-stays-apart">
      <h2 id="owner-bookings-own-apart" className="text-lg font-semibold">{t('ownerPortal.layout.property.ownerStays')}</h2>
      <ul className="divide-y rounded-2xl border bg-card">
        {stays.map((stay) => (
          <li key={stay.stayId} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm" data-testid="owner-own-stay-row">
            <p className="min-w-0">
              <span className="me-2 font-mono text-xs text-muted-foreground" title={stay.propertyName}>{stay.propertyShortCode || stay.propertyName}</span>
              {day(stay.arrival)} → {day(stay.departure)} · {t('ownerPortal.calendar.nights', { count: stay.nightsInPeriod })}
            </p>
            <StatusPill tone="neutral">{t('ownerPortal.layout.dashboard.strip.kind.ownerStay')}</StatusPill>
          </li>
        ))}
      </ul>
    </section>
  );
}
