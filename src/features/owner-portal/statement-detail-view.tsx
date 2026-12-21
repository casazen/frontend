import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReceiptText, ArrowLeft, BedDouble, ExternalLink, MessageSquare } from 'lucide-react';
import { ownerPortalApi } from '@/api/ownerPortal.api';
import { FocusBlock } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonCard, SkeletonLine } from '@/components/ui/skeleton';
import { ownerReadStateOf, safeDownloadName } from '@/features/owner-portal/owner-portal-model';
import { currencyCode, formatMoney, periodLabel, sectionsWithLines } from '@/features/owner-portal/owner-statement-model';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { PortalNotice, PortalPageHeading, PortalReadProblem, StatusPill, TOUCH } from '@/features/owner-portal/portal-parts';
import {
  MoneyNote,
  PdfButton,
  StatementBalances,
  StatementNet,
  StatementSectionBlock,
  StatementTotalsList,
  TouristTaxBox,
} from '@/features/owner-portal/statement-parts';
import { useOwnerDownload } from '@/features/owner-portal/use-owner-download';
import { formatStayDate, romeDateOf } from '@/lib/stay-dates';
import { useOwnerStatement } from '@/queries/ownerPortal';
import { isFeatureEnabled } from '@/config/feature-flags';
import { monthOf } from '@/features/owner-portal/owner-bookings-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { OwnerBreadcrumb } from '@/features/owner-portal/owner-breadcrumb';

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

/**
 * One published statement as a page (`/portale-proprietari/contabilita/:statementId`) or in the side panel of the statements list (board 13): its net and totals in the currency of
 * the statement, the lines as its PDF groups them, the tourist tax for information only, the linked invoice of the manager and the PDF. A statement that is not the owner's own and one
 * that does not exist are the same «not found» (the server answers 404 for both). Never a guest: a stay is told by its property, its days, its channel and its booking code.
 */
export function StatementDetailView({ statementId, variant = 'page' }: { statementId: string | undefined; variant?: 'page' | 'panel' }) {
  const { t, i18n } = useTranslation();
  const panel = variant === 'panel';
  const phone = useMediaQuery(PHONE_QUERY);
  const read = useOwnerStatement(statementId);
  const { download, busyKey } = useOwnerDownload();
  const { flags } = useFeatureFlags();
  const bookingsOpen = isFeatureEnabled(flags, 'ownerBookingNet') && isFeatureEnabled(flags, 'agencyTier');
  const layout = useOwnerPortalLayout();
  const language = i18n.language;

  const back = panel ? null : (
    <Button asChild variant="ghost" className={`${TOUCH} -ml-3`}>
      <Link to={ownerPortalPaths.accounting}>
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {t('ownerPortal.accounting.detail.back')}
      </Link>
    </Button>
  );

  if (!statementId) return <PortalNotice state="unavailable" testId="owner-statement-missing" />;

  if (read.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonLine className="h-8 w-64" />
        <SkeletonCard label={t('ownerPortal.accounting.loading')} />
        <SkeletonCard />
      </div>
    );
  }

  if (read.isError) {
    return (
      <div className="space-y-4">
        {back}
        {ownerReadStateOf(read.error) === 'unavailable' ? (
          <Alert variant="warning" title={t('ownerPortal.accounting.detail.notFound.title')} data-testid="owner-statement-not-found">
            {t('ownerPortal.accounting.detail.notFound.description')}
          </Alert>
        ) : (
          <PortalReadProblem error={read.error} failedTitle={t('ownerPortal.accounting.detail.error')} onRetry={() => void read.refetch()} testId="owner-statement-error" />
        )}
      </div>
    );
  }

  const detail = read.data;
  if (!detail) return null;

  const { statement } = detail;
  const currency = statement.currency;
  const period = periodLabel(statement.year, statement.month, language);
  const sections = sectionsWithLines(detail.sections);
  const key = `statement:${statement.statementId}`;
  const month = String(statement.month).padStart(2, '0');
  const invoiceNumber = detail.ownerInvoiceNumber?.trim();
  const subtitle = [
    t('ownerPortal.accounting.version', { number: statement.version }),
    t('ownerPortal.accounting.publishedOn', { date: formatStayDate(romeDateOf(statement.publishedAt), language, DATE) }),
  ].join(' · ');

  return (
    <div className="space-y-6" data-testid="owner-statement-detail" data-status={statement.superseded ? 'Superseded' : 'Published'}>
      <div className="space-y-2">
        {layout && !panel ? (
          <OwnerBreadcrumb items={[{ label: t(bookingsOpen ? 'ownerPortal.shell.nav.statements' : 'ownerPortal.shell.nav.accounting'), to: ownerPortalPaths.accounting }, { label: t('ownerPortal.layout.texts.statementTitle', { period }) }]} />
        ) : back}
        {layout && phone ? (
          <div className="rounded-2xl border bg-[var(--resident-tint)] p-4" data-testid="owner-statement-balance-top">
            <p className="text-sm text-muted-foreground">{t('ownerPortal.accounting.totals.closingBalance')}</p>
            <p className="text-2xl font-semibold tabular-nums">{formatMoney(statement.totals.closingBalance, currency, language)}</p>
          </div>
        ) : null}
        <PortalPageHeading icon={ReceiptText}
          title={t(layout ? 'ownerPortal.layout.texts.statementTitle' : 'ownerPortal.accounting.statementTitle', { period })}
          description={subtitle}
          actions={
            <>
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
              {bookingsOpen ? (
                <Button asChild variant="outline" className={TOUCH}>
                  <Link to={`${ownerPortalPaths.bookings}?${new URLSearchParams(monthOf(`${statement.year}-${month}-01`)).toString()}`} data-testid="owner-statement-bookings">
                    <BedDouble aria-hidden="true" className="h-4 w-4" />
                    {t('ownerPortal.bookings.ofTheMonth')}
                  </Link>
                </Button>
              ) : null}
              <Button asChild variant="outline" className={TOUCH}>
                <Link to={`${ownerPortalPaths.messages}?topic=statementVersion&statementVersionId=${encodeURIComponent(statement.statementId)}`}>
                  <MessageSquare aria-hidden="true" className="h-4 w-4" />
                  {t('ownerPortal.accounting.ask')}
                </Link>
              </Button>
              {panel ? (
                <Button asChild variant="ghost" className={TOUCH}>
                  <Link to={ownerPortalPaths.statement(statement.statementId)} data-testid="owner-statement-open-page">
                    <ExternalLink aria-hidden="true" className="h-4 w-4" />
                    {t('ownerPortal.layout.statements.openPage')}
                  </Link>
                </Button>
              ) : null}
            </>
          }
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <StatusPill tone={statement.superseded ? 'neutral' : 'success'}>
            {statement.superseded ? t('ownerPortal.accounting.status.superseded') : t('ownerPortal.accounting.status.published')}
          </StatusPill>
          {statement.agencyName ? <span className="min-w-0 break-words">{statement.agencyName}</span> : null}
          {detail.ownerName ? <span className="min-w-0 break-words">{t('ownerPortal.accounting.detail.owner', { name: detail.ownerName })}</span> : null}
        </div>
      </div>

      {statement.hasPdf ? null : (
        <p className="text-sm text-muted-foreground" data-testid="owner-statement-no-pdf">
          {t('ownerPortal.accounting.pdf.notAvailable')}
        </p>
      )}

      {statement.superseded && statement.supersededByStatementId ? (
        <FocusBlock
          tone="info"
          title={t('ownerPortal.accounting.supersededNote')}
          primary={{ label: t('ownerPortal.accounting.detail.openNewer'), href: ownerPortalPaths.statement(statement.supersededByStatementId), testId: 'owner-statement-newer' }}
          data-testid="owner-statement-superseded"
        />
      ) : statement.superseded ? (
        <Alert variant="info" data-testid="owner-statement-superseded">
          <p>{t('ownerPortal.accounting.supersededNote')}</p>
        </Alert>
      ) : null}

      <section aria-labelledby="owner-statement-summary-title" className="space-y-4 rounded-md border bg-card p-4">
        <h2 id="owner-statement-summary-title" className="text-lg font-semibold">
          {t('ownerPortal.accounting.detail.summaryTitle')}
        </h2>
        <StatementNet net={statement.totals.net} currency={currency} />
        <StatementTotalsList totals={statement.totals} currency={currency} />
        <div className="space-y-1">
          <h3 className="text-base font-semibold">{t('ownerPortal.accounting.detail.balancesTitle')}</h3>
          <StatementBalances totals={statement.totals} currency={currency} />
        </div>
        <p className="text-sm text-muted-foreground">{t('ownerPortal.accounting.detail.signHint')}</p>
        {currencyCode(currency) ? null : <MoneyNote testId="owner-statement-currency-missing">{t('ownerPortal.accounting.currencyMissing')}</MoneyNote>}
      </section>

      {invoiceNumber ? (
        <p className="text-sm" data-testid="owner-statement-invoice">
          <span className="font-medium">
            {detail.ownerInvoiceDate
              ? t('ownerPortal.accounting.detail.invoice', { number: invoiceNumber, date: formatStayDate(detail.ownerInvoiceDate, language, DATE) })
              : t('ownerPortal.accounting.detail.invoiceNoDate', { number: invoiceNumber })}
          </span>{' '}
          <span className="text-muted-foreground">{t('ownerPortal.accounting.detail.invoiceHint')}</span>
        </p>
      ) : null}

      <section aria-labelledby="owner-statement-lines-title" className="space-y-4">
        <h2 id="owner-statement-lines-title" className="text-xl font-semibold">
          {layout ? t('ownerPortal.layout.texts.linesTitle') : t('ownerPortal.accounting.detail.linesTitle')}
        </h2>
        {sections.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground" data-testid="owner-statement-no-lines">
            {t('ownerPortal.accounting.detail.noLines')}
          </p>
        ) : (
          sections.map((section) =>
            layout && phone ? (
              <details key={section.section} className="rounded-md border bg-card p-3" data-testid="owner-statement-section-fold">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">{t(`ownerPortal.accounting.sections.${section.section}`)}</summary>
                <StatementSectionBlock section={section} currency={currency} />
              </details>
            ) : (
              <StatementSectionBlock key={section.section} section={section} currency={currency} />
            ),
          )
        )}
      </section>

      <TouristTaxBox rows={detail.touristTax} />
    </div>
  );
}
