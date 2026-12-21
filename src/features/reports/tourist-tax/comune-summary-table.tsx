import './tax-ledger.css';
import { useTranslation } from 'react-i18next';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ReportTableFrame } from '@/features/reports/overview/performance-table';
import { formatStayDate } from '@/lib/stay-dates';
import type { TouristTaxComuneSummary, TouristTaxRemittance, TouristTaxSummary, TouristTaxSummaryStatus } from '@/types';
import { RemittanceList } from './remittance-list';
import { formatCents } from './tourist-tax-model';

const SHORT_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

const STATUS_VARIANTS: Record<TouristTaxSummaryStatus, NonNullable<BadgeProps['variant']>> = {
  NothingOwed: 'outline',
  ToPay: 'warning',
  Paid: 'success',
  Overpaid: 'secondary',
};

const STICKY = 'sticky left-0 z-10 bg-background';
const HEAD = 'bg-muted px-3 py-3 text-xs font-semibold';
const FIGURE = 'px-3 py-3 text-right align-top tabular-nums';

interface ComuneSummaryTableProps {
  summary: TouristTaxSummary;
  canWrite: boolean;
  downloadingId: string | null;
  onRecord: (comune: TouristTaxComuneSummary) => void;
  onDownloadReceipt: (remittance: TouristTaxRemittance) => void;
  onDeleteRemittance: (remittance: TouristTaxRemittance) => void;
}

function IncompleteNote({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span className={className ?? 'mt-0.5 block text-xs text-foreground/70'} data-testid="tourist-tax-incomplete">
      {t('reports.touristTax.incomplete')}
    </span>
  );
}

/**
 * The tourist tax of the period, comune by comune (NF-100): the stays, the tax owed, the tax paid, the balance and where the comune
 * stands, then the payments of the comune with their receipts, and the total. Every figure is the server's; the browser adds nothing
 * up. A stay with no recorded tax is never a tax of zero: the owed amount and the state of a comune that counts such stays say that
 * the amount is incomplete. When the caller reaches only some of the properties the payments are not part of the summary: the table
 * has the owed side alone, and no button to record or delete a payment.
 */
export function ComuneSummaryTable({ summary, canWrite, downloadingId, onRecord, onDownloadReceipt, onDeleteRemittance }: ComuneSummaryTableProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const money = (cents: number | null) => (cents === null ? '—' : formatCents(cents, locale));
  const showPayments = !summary.paymentsHidden;
  const mayWrite = canWrite && showPayments;
  const columns = 3 + (showPayments ? 3 : 0) + (mayWrite ? 1 : 0);
  const { total } = summary;

  return (
    <div className="tax-ledger">
    <ReportTableFrame
      caption={t('reports.touristTax.caption', {
        from: formatStayDate(summary.period.from, locale, SHORT_DATE),
        to: formatStayDate(summary.period.to, locale, SHORT_DATE),
      })}
      testId="tourist-tax-table"
    >
      <thead>
        <tr className="border-b border-border">
          <th scope="col" className={`${STICKY} ${HEAD} text-left`}>
            {t('reports.touristTax.columns.comune')}
          </th>
          <th scope="col" className={`${HEAD} text-right`}>
            {t('reports.touristTax.columns.stays')}
          </th>
          <th scope="col" className={`${HEAD} text-right`}>
            {t('reports.touristTax.columns.owed')}
          </th>
          {showPayments ? (
            <>
              <th scope="col" className={`${HEAD} text-right`}>
                {t('reports.touristTax.columns.paid')}
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                {t('reports.touristTax.columns.balance')}
              </th>
              <th scope="col" className={`${HEAD} text-left`}>
                {t('reports.touristTax.columns.status')}
              </th>
            </>
          ) : null}
          {mayWrite ? (
            <th scope="col" className={`${HEAD} text-right`}>
              <span className="sr-only">{t('reports.touristTax.columns.actions')}</span>
            </th>
          ) : null}
        </tr>
      </thead>

      {[...summary.comuni].sort((a, b) => Number(b.status === 'ToPay') - Number(a.status === 'ToPay')).map((row) => (
        <tbody key={row.comune} className="border-b border-border" data-testid="tourist-tax-comune">
          <tr data-testid="tourist-tax-row">
            <th scope="row" className={`${STICKY} px-3 py-2 text-left align-top font-medium`}>
              <span className="break-words">{row.comune}</span>
            </th>
            <td data-figure={t('reports.touristTax.columns.stays')} className={FIGURE}>{row.stays}</td>
            <td data-figure={t('reports.touristTax.columns.owed')} className={FIGURE}>
              <div className="font-medium">{money(row.owedCents)}</div>
              {row.staysWithoutAmount > 0 ? <IncompleteNote /> : null}
            </td>
            {showPayments ? (
              <>
                <td data-figure={t('reports.touristTax.columns.paid')} className={FIGURE}>{money(row.paidCents)}</td>
                <td data-figure={t('reports.touristTax.columns.balance')} className={FIGURE}>{money(row.balanceCents)}</td>
                <td className="px-3 py-2 align-top">
                  {row.status ? (
                    <Badge variant={STATUS_VARIANTS[row.status]} data-testid="tourist-tax-status">
                      {t(`reports.touristTax.status.${row.status}`)}
                    </Badge>
                  ) : (
                    '—'
                  )}
                  {row.staysWithoutAmount > 0 ? <IncompleteNote className="mt-1 block text-xs text-foreground/70" /> : null}
                </td>
              </>
            ) : null}
            {mayWrite ? (
              <td className="px-3 py-2 text-right align-top">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 max-md:w-full"
                  aria-label={t('reports.touristTax.record.buttonFor', { comune: row.comune })}
                  onClick={() => onRecord(row)}
                  data-testid="tourist-tax-record"
                >
                  {t('reports.touristTax.record.button')}
                </Button>
              </td>
            ) : null}
          </tr>

          {showPayments && row.remittances && row.remittances.length > 0 ? (
            <tr data-testid="tourist-tax-remittances-row">
              <td colSpan={columns} className="px-3 pb-3 pt-0">
                <div className="min-w-0">
                  <RemittanceList
                    comune={row.comune}
                    remittances={row.remittances}
                    canWrite={mayWrite}
                    downloadingId={downloadingId}
                    onDownloadReceipt={onDownloadReceipt}
                    onDelete={onDeleteRemittance}
                  />
                </div>
              </td>
            </tr>
          ) : null}
        </tbody>
      ))}

      <tfoot>
        <tr className="border-t-2 border-border" data-testid="tourist-tax-total">
          <th scope="row" className={`${STICKY} px-3 py-2 text-left align-top font-semibold`}>
            {t('reports.touristTax.total')}
          </th>
          <td data-figure={t('reports.touristTax.columns.stays')} className={`${FIGURE} font-semibold`}>{total.stays}</td>
          <td data-figure={t('reports.touristTax.columns.owed')} className={`${FIGURE} font-semibold`}>
            <div>{money(total.owedCents)}</div>
            {total.staysWithoutAmount > 0 ? <IncompleteNote className="mt-0.5 block text-xs font-normal text-foreground/70" /> : null}
          </td>
          {showPayments ? (
            <>
              <td data-figure={t('reports.touristTax.columns.paid')} className={`${FIGURE} font-semibold`}>{money(total.paidCents)}</td>
              <td data-figure={t('reports.touristTax.columns.balance')} className={`${FIGURE} font-semibold`}>{money(total.balanceCents)}</td>
              <td />
            </>
          ) : null}
          {mayWrite ? <td /> : null}
        </tr>
      </tfoot>
    </ReportTableFrame>
    </div>
  );
}
