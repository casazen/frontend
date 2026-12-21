import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, FolderOpen, Landmark, ReceiptText } from 'lucide-react';
import { ownerPortalApi } from '@/api/ownerPortal.api';
import { formatStayDate } from '@/lib/stay-dates';
import { useMarkOwnerDocumentRead, useOwnerDocuments } from '@/queries/ownerPortal';
import type { OwnerDocument, OwnerPortalProperty, OwnerPortalSummary, OwnerSummaryCurrency } from '@/types';
import { NetStatus } from './owner-booking-parts';
import { ReaderStatePill } from './owner-document-reader-state';
import { currentData, primaryVersion, safeDownloadName } from './owner-portal-model';
import { formatMoney, periodLabel } from './owner-statement-model';
import { documentsByReaderState, formatOccupancy } from './owner-summary-model';
import { ownerPortalPaths } from './paths';
import { StatusPill } from './portal-parts';
import { useOwnerDownload } from './use-owner-download';

const CARD = 'min-w-0 rounded-2xl border bg-card';
const CARD_HEAD = 'flex flex-wrap items-center gap-3 border-b px-4 py-3';
const ICON = 'cz-icon-tile shrink-0 bg-[var(--resident-tint)] text-[var(--resident-active)]';
const LINK = 'inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline';
const MONTH_COLUMNS = ['property', 'occupancy', 'net', 'status', 'actions'] as const;
const DATE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

function monthName(summary: OwnerPortalSummary, language: string): string {
  return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(summary.year, summary.month - 1, 1)));
}

type WithLastStatement = OwnerSummaryCurrency & { lastStatement: NonNullable<OwnerSummaryCurrency['lastStatement']> };

/** The last statement from the summary: the netto proprietario of the statement, and apart from it the balance actually transferred. */
export function SummaryLastStatementCard({ summary, statementsName }: { summary: OwnerPortalSummary; statementsName: string }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const rows = summary.currencies.filter((item): item is WithLastStatement => Boolean(item.lastStatement));
  if (rows.length === 0) return null;
  const newest = rows.reduce((best, item) => (item.lastStatement.year * 12 + item.lastStatement.month > best.lastStatement.year * 12 + best.lastStatement.month ? item : best));
  const single = new Set(rows.map((item) => item.lastStatement.statementId)).size === 1;

  return (
    <section className={CARD} aria-labelledby="owner-home-last-statement" data-testid="owner-home-last-statement">
      <div className={CARD_HEAD}>
        <span className={ICON}><ReceiptText aria-hidden="true" /></span>
        <h2 id="owner-home-last-statement" className="min-w-0 flex-1 text-base font-semibold">
          {t('ownerPortal.layout.dashboard.lastStatement', { period: periodLabel(newest.lastStatement.year, newest.lastStatement.month, language) })}
        </h2>
        <StatusPill tone="info">{t('ownerPortal.accounting.status.published')}</StatusPill>
      </div>
      <div className="space-y-3 p-4">
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
          {rows.map(({ currency, lastStatement }) => (
            <div key={currency} className="contents">
              <dt className="text-muted-foreground">
                {t('ownerPortal.layout.dashboard.netIn', { currency })}
                {rows.length > 1 && lastStatement.agencyName ? ` · ${lastStatement.agencyName}` : ''}
              </dt>
              <dd className="text-end font-semibold tabular-nums" data-testid="owner-home-last-net">{formatMoney(lastStatement.net, currency, language)}</dd>
              <dd className="col-span-2 text-muted-foreground" data-testid="owner-home-last-balance" data-paid={lastStatement.paid || undefined}>
                {lastStatement.paid && lastStatement.paidOn
                  ? t('ownerPortal.layout.summary.balancePaid', {
                    amount: formatMoney(lastStatement.paidAmount ?? lastStatement.net, currency, language),
                    date: formatStayDate(lastStatement.paidOn, language, DATE),
                  })
                  : t('ownerPortal.layout.summary.balanceDue')}
              </dd>
            </div>
          ))}
        </dl>
        <Link to={single ? ownerPortalPaths.statement(newest.lastStatement.statementId) : ownerPortalPaths.accounting} className={LINK} data-testid="owner-home-latest-statement">
          {single ? t('ownerPortal.accounting.open') : statementsName}
        </Link>
      </div>
    </section>
  );
}

/** The estimated net of the month still open, per currency. The API keeps no transfer schedule, so no planned date is shown. */
export function NextPayoutCard({ summary }: { summary: OwnerPortalSummary }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const rows = summary.currencies.flatMap((item) => (item.nextPayoutEstimate ? [{ currency: item.currency, estimate: item.nextPayoutEstimate }] : []));
  if (rows.length === 0) return null;
  const month = new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(rows[0].estimate.year, rows[0].estimate.month - 1, 1)));

  return (
    <section className={CARD} aria-labelledby="owner-home-next-payout" data-testid="owner-home-next-payout">
      <div className={CARD_HEAD}>
        <span className={ICON}><Landmark aria-hidden="true" /></span>
        <h2 id="owner-home-next-payout" className="min-w-0 flex-1 text-base font-semibold">{t('ownerPortal.layout.summary.nextPayout', { month })}</h2>
        <NetStatus status="Estimate" />
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 p-4 text-sm">
        {rows.map(({ currency, estimate }) => (
          <div key={currency} className="contents">
            <dt className="text-muted-foreground">{t('ownerPortal.layout.dashboard.netIn', { currency })}</dt>
            <dd className="text-end font-semibold tabular-nums" data-testid="owner-home-next-net">{formatMoney(estimate.net, currency, language)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Year net per currency (never added across currencies), occupancy of the month on rented nights only, and the owner's own stays told apart. */
export function SummaryFigures({ summary, propertyCount }: { summary: OwnerPortalSummary; propertyCount: number }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const month = monthName(summary, language);
  const tile = 'rounded-2xl border bg-card p-4';
  return (
    <section aria-labelledby="owner-home-figures" data-testid="owner-home-figures">
      <h2 id="owner-home-figures" className="sr-only">{t('ownerPortal.layout.summary.figures')}</h2>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summary.currencies.map((item) => (
          <div key={item.currency} className={tile} data-testid={`owner-home-year-net-${item.currency}`}>
            <dt className="text-sm text-muted-foreground">{t('ownerPortal.layout.summary.yearNet', { currency: item.currency })}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{formatMoney(item.yearNet, item.currency, language)}</dd>
            {item.yearNetEstimate !== 0 ? (
              <dd className="text-xs text-muted-foreground">{t('ownerPortal.bookings.summary.ofWhichEstimate', { amount: formatMoney(item.yearNetEstimate, item.currency, language) })}</dd>
            ) : null}
          </div>
        ))}
        <div className={tile} data-testid="owner-home-occupancy">
          <dt className="text-sm text-muted-foreground">{t('ownerPortal.layout.summary.occupancy', { month })}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{formatOccupancy(summary.nights.monthOccupancy, language)}</dd>
          <dd className="text-xs text-muted-foreground">{t('ownerPortal.layout.summary.occupancyHint', { count: Math.max(propertyCount, 1) })}</dd>
        </div>
        <div className={tile} data-testid="owner-home-year-nights">
          <dt className="text-sm text-muted-foreground">{t('ownerPortal.layout.summary.yearNights')}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{summary.nights.yearBooked}</dd>
          {summary.nights.yearOwnStays > 0 ? (
            <dd className="text-xs text-muted-foreground">{t('ownerPortal.layout.summary.ownStays', { count: summary.nights.yearOwnStays })}</dd>
          ) : null}
        </div>
      </dl>
    </section>
  );
}

/** The properties with occupancy and net of the month and whether that net is final; a property the summary does not cover keeps its links with no figures. */
export function PropertiesMonthTable({ properties, summary }: { properties: readonly OwnerPortalProperty[]; summary: OwnerPortalSummary }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const month = monthName(summary, language);
  const rows = properties.map((property) => ({ property, figures: summary.properties.find((item) => item.propertyId === property.propertyId) }));
  const none = t('ownerPortal.layout.summary.noFigures');

  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block" data-testid="owner-properties-month">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {MONTH_COLUMNS.map((column) => (
                <th key={column} scope="col" className="px-3 py-2 text-start font-medium">{t(`ownerPortal.layout.summary.column.${column}`, { month })}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ property, figures }) => (
              <tr key={property.propertyId} className="border-t" data-testid="owner-property-month-row">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-3">
                    {figures?.shortCode ? <span className="font-mono text-xs text-muted-foreground">{figures.shortCode}</span> : null}
                    <div className="min-w-0">
                      <Link to={ownerPortalPaths.property(property.propertyId)} className="font-semibold hover:underline">{property.propertyName}</Link>
                      <p className="text-xs text-muted-foreground">{figures?.city ?? property.address}</p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2 tabular-nums">{figures ? formatOccupancy(figures.monthOccupancy, language) : none}</td>
                <td className="px-3 py-2 font-semibold tabular-nums">{figures ? formatMoney(figures.monthNet, figures.currency, language) : none}</td>
                <td className="px-3 py-2">{figures ? <NetStatus status={figures.isFinal ? 'Final' : 'Estimate'} /> : none}</td>
                <td className="px-3 py-2">
                  <CalendarLink property={property} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y rounded-2xl border bg-card md:hidden" data-testid="owner-properties-month-cards">
        {rows.map(({ property, figures }) => (
          <li key={property.propertyId} className="flex items-start justify-between gap-3 p-3 text-sm">
            <div className="min-w-0">
              <p className="font-semibold">
                {figures?.shortCode ? <span className="me-2 font-mono text-xs text-muted-foreground">{figures.shortCode}</span> : null}
                <Link to={ownerPortalPaths.property(property.propertyId)} className="hover:underline">{property.propertyName}</Link>
              </p>
              <p className="text-muted-foreground">
                {[figures?.city ?? property.address, figures ? t('ownerPortal.layout.summary.cardOccupancy', { value: formatOccupancy(figures.monthOccupancy, language) }) : null].filter(Boolean).join(' · ')}
              </p>
              <CalendarLink property={property} />
            </div>
            {figures ? (
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-semibold tabular-nums">{formatMoney(figures.monthNet, figures.currency, language)}</span>
                <NetStatus status={figures.isFinal ? 'Final' : 'Estimate'} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function CalendarLink({ property }: { property: OwnerPortalProperty }) {
  const { t } = useTranslation();
  return (
    <Link to={ownerPortalPaths.calendar(property.propertyId)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:underline">
      <CalendarDays aria-hidden="true" className="size-4" />
      {t('ownerPortal.shell.nav.calendar')}
      <span className="sr-only"> · {property.propertyName}</span>
    </Link>
  );
}

/** The shared documents with what the owner did with them; opening one downloads it and marks it read (downloading is not signing). */
export function DocumentsToRead() {
  const { t } = useTranslation();
  const documents = currentData(useOwnerDocuments());
  const { download, busyKey } = useOwnerDownload();
  const markRead = useMarkOwnerDocumentRead();
  const shown = documentsByReaderState(documents?.documents ?? [], 3);
  if (shown.length === 0) return null;

  const open = async (document: OwnerDocument) => {
    const version = primaryVersion(document);
    if (!version) return;
    const saved = await download(version.id, () => ownerPortalApi.downloadDocument(document.id, version.id), safeDownloadName(version.fileName, version.contentType, document.title));
    if (saved) markRead.mutate(document.id);
  };

  return (
    <section className={CARD} aria-labelledby="owner-home-documents" data-testid="owner-home-documents">
      <div className={CARD_HEAD}>
        <span className={ICON}><FolderOpen aria-hidden="true" /></span>
        <h2 id="owner-home-documents" className="min-w-0 flex-1 text-base font-semibold">{t('ownerPortal.layout.documents.title')}</h2>
        <Link to={ownerPortalPaths.documents} className={LINK}>{t('ownerPortal.layout.documents.seeAll')}</Link>
      </div>
      <ul className="divide-y px-4">
        {shown.map((document) => (
          <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm" data-testid="owner-home-document">
            {primaryVersion(document) ? (
              <button
                type="button"
                className="min-h-11 min-w-0 break-words text-start font-medium hover:underline disabled:opacity-60"
                disabled={busyKey !== null}
                onClick={() => void open(document)}
                aria-label={t('ownerPortal.layout.documents.openAria', { title: document.title })}
              >
                {document.title}
              </button>
            ) : (
              <span className="min-w-0 break-words font-medium">{document.title}</span>
            )}
            {document.readerState ? <ReaderStatePill state={document.readerState} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
