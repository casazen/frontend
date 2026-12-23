import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Banknote, ExternalLink, Files, FileSpreadsheet, FileText, Landmark, MessageSquare, ReceiptText } from 'lucide-react';
import { ownerPortalApi } from '@/api/ownerPortal.api';
import { EmptyState } from '@/components/shared/empty-state';
import { OwnerPdfPreview } from '@/features/owner-documents/pdf-preview';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { currentData, safeDownloadName, safeExternalUrl } from '@/features/owner-portal/owner-portal-model';
import { currencyCode, formatMoney, invoiceKindOf, periodLabel, sortedInvoices, sortedStatements } from '@/features/owner-portal/owner-statement-model';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { PortalLoading, PortalPageHeading, PortalReadProblem, StatusPill, TOUCH } from '@/features/owner-portal/portal-parts';
import { MoneyNote, PdfButton, StatementNet, StatementTotalsList } from '@/features/owner-portal/statement-parts';
import { useOwnerDownload } from '@/features/owner-portal/use-owner-download';
import { StatementFilter, StatementPanel, StatementTotals } from '@/features/owner-portal/statements-layout';
import { statementHomes, statementsInRange, statementsOfHome, statementRangeOf } from '@/features/owner-portal/statements-layout-model';
import { useOwnerBookingsOpen, useOwnerMonthlyStatementOpen, useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { OwnerWithholdingSection } from '@/features/owner-portal/withholding-section';
import { formatStayDate, romeDateOf } from '@/lib/stay-dates';
import { useOwnerExternalDocuments, useOwnerInvoices, useOwnerStatements } from '@/queries/ownerPortal';
import type { OwnerPortalExternalDocument, OwnerPortalInvoice, OwnerPortalStatement } from '@/types';

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

type Downloads = ReturnType<typeof useOwnerDownload>;

function commonAgency(items: ReadonlyArray<{ agencyName: string }>): string | null {
  const names = new Set(items.map((item) => item.agencyName.trim()).filter(Boolean));
  return names.size === 1 ? [...names][0] : null;
}

function SectionHeading({ id, title, agency }: { id: string; title: string; agency: string | null }) {
  return (
    <div>
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      {agency ? <p className="break-words text-sm text-muted-foreground" data-testid={`${id}-agency`}>{agency}</p> : null}
    </div>
  );
}

function StatementCard({ statement, downloads, latest = false, showAgency, panelHref }: { statement: OwnerPortalStatement; downloads: Downloads; latest?: boolean; showAgency: boolean; panelHref?: string }) {
  const { t, i18n } = useTranslation();
  const { download, busyKey } = downloads;
  const layout = useOwnerPortalLayout();
  const language = i18n.language;
  const period = periodLabel(statement.year, statement.month, language);
  const key = `statement:${statement.statementId}`;
  const languageCode = language.toLowerCase().startsWith('en') ? 'en' : 'it';
  const month = String(statement.month).padStart(2, '0');

  return (
    <li className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-5" data-testid="owner-statement" data-status={statement.superseded ? 'Superseded' : 'Published'}>
      <div className={latest ? 'flex flex-wrap items-start justify-between gap-4 rounded-xl bg-[var(--resident-tint)] p-4' : 'flex flex-wrap items-start justify-between gap-4'}>
        <div className="flex min-w-0 items-start gap-3">
          <span className="cz-icon-tile shrink-0 bg-card text-[var(--resident-ink)]"><Landmark aria-hidden="true" /></span>
          <div className="min-w-0">
            <h3 className="break-words text-base font-semibold">{t(layout ? 'ownerPortal.layout.texts.statementTitle' : 'ownerPortal.accounting.statementTitle', { period })}</h3>
            <p className="break-words text-sm text-muted-foreground">
              {t('ownerPortal.accounting.version', { number: statement.version })} ·{' '}
              {t('ownerPortal.accounting.publishedOn', { date: formatStayDate(romeDateOf(statement.publishedAt), language, DATE) })}
            </p>
            {showAgency && statement.agencyName ? <p className="break-words text-sm text-muted-foreground">{statement.agencyName}</p> : null}
          </div>
        </div>
        <div className="min-w-0 sm:text-right"><StatementNet net={statement.totals.net} currency={statement.currency} /></div>
      </div>
      {statement.superseded ? (
        <StatusPill tone="neutral">{t('ownerPortal.accounting.status.superseded')}</StatusPill>
      ) : layout ? (
        <StatusPill tone="info" data-testid="owner-statement-published">{t('ownerPortal.accounting.status.published')}</StatusPill>
      ) : null}
      <details className="text-sm">
        <summary className="min-h-11 w-fit cursor-pointer rounded py-3 font-medium text-muted-foreground focus-visible:ring-2">
          {t('ownerPortal.accounting.detail.summaryTitle')}
        </summary>
        <StatementTotalsList totals={statement.totals} currency={statement.currency} />
      </details>
      {currencyCode(statement.currency) ? null : <MoneyNote testId="owner-statement-currency-missing">{t('ownerPortal.accounting.currencyMissing')}</MoneyNote>}
      {statement.superseded ? <p className="text-sm text-muted-foreground">{t('ownerPortal.accounting.supersededNote')}</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button asChild variant={latest ? 'default' : 'outline'} className={TOUCH}>
          <Link to={panelHref ?? ownerPortalPaths.statement(statement.statementId)} aria-label={t('ownerPortal.accounting.openAria', { period, number: statement.version })} data-testid="owner-statement-open">
            {t('ownerPortal.accounting.open')}
          </Link>
        </Button>
        {statement.hasPdf ? (
          <PdfButton
            label={t('ownerPortal.accounting.pdf.download')}
            ariaLabel={t('ownerPortal.accounting.pdf.downloadStatementAria', { period, number: statement.version })}
            disabled={busyKey !== null}
            loading={busyKey === key}
            onClick={() =>
              void download(
                key,
                () => ownerPortalApi.downloadStatementPdf(statement.statementId),
                safeDownloadName(null, 'application/pdf', `${t('ownerPortal.accounting.pdf.statementFile')}-${statement.year}-${month}-v${statement.version}`),
              )
            }
            testId="owner-statement-pdf"
          />
        ) : null}
        <Button asChild variant="outline" className={TOUCH}>
          <Link to={`${ownerPortalPaths.messages}?topic=statementVersion&statementVersionId=${encodeURIComponent(statement.statementId)}`}>
            <MessageSquare aria-hidden="true" className="h-4 w-4" />
            {t('ownerPortal.accounting.ask')}
          </Link>
        </Button>
      </div>
      {statement.payoutSlips?.map((slip) => {
        const slipKey = `payout:${slip.payoutId}`;
        const slipTitle = t('ownerSettlement.slip.number', { number: slip.number });
        const fileName = t('ownerSettlement.slip.fileName', { number: slip.number });
        const read = () => ownerPortalApi.downloadPayoutSlip(statement.statementId, slip.payoutId, languageCode);
        return (
          <div key={slip.payoutId} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="cz-icon-tile shrink-0 bg-muted"><Banknote aria-hidden="true" /></span>
              <div>
                <p className="font-medium">{slipTitle}</p>
                <p className="text-sm text-muted-foreground">
                  {formatStayDate(slip.paidOn, language, DATE)} · {formatMoney(slip.netAmount, slip.currency, language)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <OwnerPdfPreview title={slipTitle} fileName={fileName} read={read} />
              <PdfButton
                label={t('ownerSettlement.slip.download')}
                ariaLabel={t('ownerSettlement.slip.downloadNumber', { number: slip.number })}
                disabled={busyKey !== null}
                loading={busyKey === slipKey}
                onClick={() => void download(slipKey, read, fileName)}
                testId="owner-payout-slip"
              />
            </div>
          </div>
        );
      })}
      {statement.hasPdf ? null : (
        <p className="text-sm text-muted-foreground" data-testid="owner-statement-no-pdf">
          {t('ownerPortal.accounting.pdf.notAvailable')}
        </p>
      )}
    </li>
  );
}

function PmInvoiceCard({ invoice, statements, downloads, showAgency }: { invoice: OwnerPortalInvoice; statements: readonly OwnerPortalStatement[]; downloads: Downloads; showAgency: boolean }) {
  const { t, i18n } = useTranslation();
  const { download, busyKey } = downloads;
  const language = i18n.language;
  const kind = invoiceKindOf(invoice.kind);
  const title = t('ownerPortal.accounting.pmInvoices.cardTitle', {
    kind: t(`ownerPortal.accounting.pmInvoices.kind.${kind}`),
    number: invoice.number,
    date: formatStayDate(invoice.issueDate, language, DATE),
  });
  const statement = invoice.statementId ? statements.find((item) => item.statementId === invoice.statementId) : undefined;
  const period =
    invoice.periodYear && invoice.periodMonth
      ? periodLabel(invoice.periodYear, invoice.periodMonth, language)
      : statement
        ? periodLabel(statement.year, statement.month, language)
        : null;
  const key = `invoice:${invoice.invoiceId}`;
  const file = t('ownerPortal.accounting.pdf.invoiceFile');
  const fileName = safeDownloadName(`${file}-${invoice.number.replace(/[^A-Za-z0-9_-]+/g, '-')}`, 'application/pdf', file);
  const read = () => ownerPortalApi.downloadInvoicePdf(invoice.invoiceId, language.toLowerCase().startsWith('en') ? 'en' : 'it');

  return (
    <li className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 sm:p-5" data-testid="owner-pm-invoice">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-start gap-2 break-words text-base font-semibold"><ReceiptText className="mt-0.5 size-5 shrink-0 text-primary-text" aria-hidden="true" /><span className="min-w-0">{title}</span></h3>
          {period ? <p className="break-words text-sm text-muted-foreground">{t('ownerPortal.accounting.pmInvoices.of', { period })}</p> : null}
          {showAgency && invoice.agencyName ? <p className="break-words text-sm text-muted-foreground">{invoice.agencyName}</p> : null}
        </div>
        {invoice.creditedInFull ? <StatusPill tone="neutral">{t('ownerPortal.accounting.pmInvoices.creditedInFull')}</StatusPill> : null}
      </div>

      <div>
        <p className="text-sm text-muted-foreground">{t('ownerPortal.accounting.pmInvoices.total')}</p>
        <p className="text-lg font-semibold tabular-nums" data-testid="owner-pm-invoice-total">
          {formatMoney(invoice.total, invoice.currency, language)}
        </p>
      </div>
      {currencyCode(invoice.currency) ? null : <MoneyNote testId="owner-pm-invoice-currency-missing">{t('ownerPortal.accounting.pmInvoices.currencyMissing')}</MoneyNote>}

      <div className="flex flex-wrap gap-2">
        <OwnerPdfPreview title={title} fileName={fileName} read={read} />
        <PdfButton
          label={t('ownerPortal.accounting.pdf.download')}
          ariaLabel={t('ownerPortal.accounting.pdf.downloadInvoiceAria', { title })}
          disabled={busyKey !== null}
          loading={busyKey === key}
          onClick={() => void download(key, read, fileName)}
          testId="owner-pm-invoice-pdf"
        />
        {statement ? (
          <Button asChild variant="outline" className={TOUCH}>
            <Link
              to={ownerPortalPaths.statement(statement.statementId)}
              aria-label={t('ownerPortal.accounting.openAria', { period: periodLabel(statement.year, statement.month, language), number: statement.version })}
            >
              {t('ownerPortal.accounting.open')}
            </Link>
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function LinkedInvoiceCard({ invoice, statements }: { invoice: OwnerPortalExternalDocument; statements: readonly OwnerPortalStatement[] }) {
  const { t, i18n } = useTranslation();
  const url = safeExternalUrl(invoice.documentUrl);
  const statement = statements.find((item) => item.statementId === invoice.statementVersionId);
  return (
    <li className="min-w-0 rounded-md border bg-card p-4" data-testid="owner-invoice">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-base font-semibold">
            {t('ownerPortal.accounting.invoiceTitle', { number: invoice.externalNumber, date: formatStayDate(invoice.externalDate, i18n.language, DATE) })}
          </h3>
          {statement ? (
            <p className="text-sm text-muted-foreground">
              {t('ownerPortal.accounting.invoiceOf', { period: periodLabel(statement.year, statement.month, i18n.language) })}
            </p>
          ) : null}
        </div>
        <StatusPill tone="neutral">{t(`ownerPortal.accounting.invoiceStatus.${invoice.status}`)}</StatusPill>
      </div>
      <div className="mt-3">
        {url ? (
          <Button asChild variant="outline" className={TOUCH}>
            <a href={url} target="_blank" rel="noopener noreferrer" data-testid="owner-invoice-link">
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
              {t('ownerPortal.accounting.openInvoice')}
              <span className="sr-only"> {t('ownerPortal.accounting.opensNewTab')}</span>
            </a>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t('ownerPortal.accounting.noInvoiceLink')}</p>
        )}
      </div>
    </li>
  );
}

function LinkedInvoicesSection({ statements }: { statements: readonly OwnerPortalStatement[] }) {
  const { t } = useTranslation();
  const linked = useOwnerExternalDocuments();
  const list = linked.isError ? undefined : linked.data;
  if (linked.isLoading || (!linked.isError && (!list || list.length === 0))) return null;

  return (
    <section aria-labelledby="owner-invoices-title" className="space-y-3">
      <h2 id="owner-invoices-title" className="text-xl font-semibold">
        {t('ownerPortal.accounting.invoicesTitle')}
      </h2>
      {linked.isError ? (
        <PortalReadProblem error={linked.error} failedTitle={t('ownerPortal.accounting.invoicesError')} onRetry={() => void linked.refetch()} testId="owner-invoices-error" />
      ) : (
        <ul className="space-y-3" data-testid="owner-invoices">
          {list?.map((invoice) => (
            <LinkedInvoiceCard key={invoice.id} invoice={invoice} statements={statements} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The accounting of the owner (E07/F07/US01/T03, E13/F02/US02/T01): the statements the agency PUBLISHED (and the ones a newer version superseded) each with its net and its totals
 * in the currency of the statement, the way to open its lines and to download its PDF, then the invoices of the property manager with their PDF, the links of the invoices
 * issued elsewhere (only for the owner that has some) and a link to the Documents page, where the accounting documents the agency shares are listed with the others (UX round 3: the page
 * used to list them a second time). The amounts are the server's: the page writes them in the currency of the data (an
 * amount with no currency has no symbol, and the page says so) and never works one out. The portal has no payout state and no evidence of a payment or of a submission for the owner, so no
 * «paid», no «sent», no «accepted» appears here. Guests never appear: a statement tells its stays by property, days, channel and booking code. Behind the flag of the tax exports the page also has
 * the withholding of the year and the data of the owner's Certificazione Unica (E18/F02/US01/T01), which tell only what the agency recorded and never the recipient data, the stays or the co-owners.
 */
export function OwnerStatements() {
  const { t } = useTranslation();
  const layout = useOwnerPortalLayout();
  const bookingsOpen = useOwnerBookingsOpen();
  const monthlyOpen = useOwnerMonthlyStatementOpen();
  const statementsName = layout && bookingsOpen;
  const [view, setView] = useState<'all' | 'statements' | 'invoices'>('all');
  const statements = useOwnerStatements();
  const invoices = useOwnerInvoices();
  const downloads = useOwnerDownload();
  const [params, setParams] = useSearchParams();
  const range = statementRangeOf(params.get('from'), params.get('to'));
  const allStatements = sortedStatements(currentData(statements) ?? []);
  const homes = statementHomes(allStatements);
  const askedHome = params.get('immobile') ?? '';
  const homeId = homes.length > 1 && homes.some((home) => home.propertyId === askedHome) ? askedHome : '';
  const statementList = layout ? statementsOfHome(statementsInRange(allStatements, range), homeId) : allStatements;
  const panelId = layout ? params.get('distinta') : null;
  const panelHref = (statementId: string) => {
    const next = new URLSearchParams(params);
    next.set('distinta', statementId);
    return `?${next.toString()}`;
  };
  const setPanel = (statementId: string | null) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (statementId) next.set('distinta', statementId);
      else next.delete('distinta');
      return next;
    });
  const setChoice = ({ from, to, propertyId }: { from: string; to: string; propertyId: string }) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of [['from', from], ['to', to], ['immobile', propertyId]] as const) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      next.delete('distinta');
      return next;
    }, { replace: true });
  const invoiceList = sortedInvoices(currentData(invoices) ?? []);
  const statementAgency = commonAgency(statementList);
  const invoiceAgency = commonAgency(invoiceList);

  return (
    <div className="space-y-8">
      <PortalPageHeading
        icon={Landmark}
        title={statementsName ? t('ownerPortal.shell.nav.statements') : t('ownerPortal.accounting.title')}
        description={layout ? t('ownerPortal.layout.texts.accountingDescription') : t('ownerPortal.accounting.description')}
      />

      {monthlyOpen ? (
        <Button asChild variant="outline" className={`${TOUCH} w-fit`}>
          <Link to={ownerPortalPaths.monthlyStatement()} data-testid="owner-monthly-statement-link">
            <FileSpreadsheet aria-hidden="true" className="h-4 w-4" />
            {t('ownerMonthly.portal.open')}
          </Link>
        </Button>
      ) : null}

      <FilterRow
        label={t('listView.filters.title')}
        pillsLabel={t('ownerDocumentDesk.type')}
        pills={([
          ['all', 'ownerDocumentDesk.all', Files],
          ['statements', 'ownerDocumentDesk.statementsAndSlips', Banknote],
          ['invoices', 'ownerDocumentDesk.invoices', ReceiptText],
        ] as const).map(([value, labelKey, icon]) => (
          <FilterPill key={value} className="min-h-11" icon={icon} aria-pressed={view === value} onClick={() => setView(value)}>
            {t(labelKey)}
          </FilterPill>
        ))}
        end={layout && view !== 'invoices' ? <StatementFilter from={range.from} to={range.to} propertyId={homeId} homes={homes} onSearch={setChoice} /> : null}
      />

      {view !== 'invoices' && <section aria-labelledby="owner-statements-title" className="space-y-3">
        <SectionHeading id="owner-statements-title" title={t('ownerPortal.accounting.statementsTitle')} agency={statementAgency} />
        {statements.isLoading ? (
          <PortalLoading label={t('ownerPortal.accounting.loading')} />
        ) : statements.isError ? (
          <PortalReadProblem error={statements.error} failedTitle={t('ownerPortal.accounting.error')} onRetry={() => void statements.refetch()} testId="owner-accounting-error" />
        ) : layout && allStatements.length > 0 && statementList.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground" data-testid="owner-statements-none-in-range">{t(homeId ? 'ownerPortal.layout.statements.noneForHome' : 'ownerPortal.layout.statements.noneInRange')}</p>
        ) : statementList.length === 0 ? (
          <div data-testid="owner-statements-empty">
            <EmptyState icon={Landmark} title={t('ownerPortal.accounting.noStatements')} description={t('ownerPortal.accounting.emptyHint')} />
          </div>
        ) : (
          <>
            {layout ? <p className="text-sm text-muted-foreground" data-testid="owner-statements-count">{t('ownerPortal.layout.statements.count', { count: statementList.length })}</p> : null}
            <ul className="space-y-3" data-testid="owner-statements">
              {statementList.map((statement, index) => (
                <StatementCard key={statement.statementId} statement={statement} downloads={downloads} latest={index === 0} showAgency={statementAgency === null} panelHref={layout ? panelHref(statement.statementId) : undefined} />
              ))}
            </ul>
            {layout ? <StatementTotals statements={statementList} /> : null}
          </>
        )}
        {panelId && statements.data ? <StatementPanel statements={statementList} statementId={panelId} onMove={setPanel} onClose={() => setPanel(null)} /> : null}
      </section>}

      {view !== 'statements' && <section aria-labelledby="owner-pm-invoices-title" className="space-y-3">
        <SectionHeading id="owner-pm-invoices-title" title={t('ownerPortal.accounting.pmInvoices.title')} agency={invoiceAgency} />
        {invoices.isLoading ? (
          <PortalLoading label={t('ownerPortal.accounting.loading')} />
        ) : invoices.isError ? (
          <PortalReadProblem error={invoices.error} failedTitle={t('ownerPortal.accounting.pmInvoices.error')} onRetry={() => void invoices.refetch()} testId="owner-pm-invoices-error" />
        ) : invoiceList.length === 0 ? (
          <div data-testid="owner-pm-invoices-empty">
            <EmptyState icon={FileText} title={t('ownerPortal.accounting.pmInvoices.empty')} description={t('ownerPortal.accounting.pmInvoices.emptyHint')} />
          </div>
        ) : (
          <ul className="space-y-3" data-testid="owner-pm-invoices">
            {invoiceList.map((invoice) => (
              <PmInvoiceCard key={invoice.invoiceId} invoice={invoice} statements={statementList} downloads={downloads} showAgency={invoiceAgency === null} />
            ))}
          </ul>
        )}
      </section>}

      {view !== 'statements' && <LinkedInvoicesSection statements={statementList} />}

      <OwnerWithholdingSection />

      <Button asChild variant="link" className={`${TOUCH} -ml-4 w-fit`}>
        <Link to={ownerPortalPaths.documents} data-testid="owner-accounting-documents-link">
          {t('ownerPortal.shell.nav.documents')}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
