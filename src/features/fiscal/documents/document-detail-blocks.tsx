import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { FiscalDocumentDetail } from '@/types';
import {
  formatDocumentAmount,
  formatDocumentRate,
  hasCurrencyCode,
  LINE_AT_PROPERTY_STATE,
  lineTypeKey,
  paymentSplitOf,
  paymentWordsOf,
  vatSummaryOf,
  type PaymentPart,
  type PaymentSplit,
} from './document-model';
import { StatePill } from './document-state-badge';

export function Block({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="space-y-2" data-testid={testId}>
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function TotalRow({ label, children, strong = false, testId }: { label: string; children: ReactNode; strong?: boolean; testId?: string }) {
  return (
    <div className={cn('flex min-w-0 items-baseline justify-between gap-4', strong && 'border-t border-border pt-2 font-semibold')}>
      <dt className={strong ? undefined : 'text-foreground/70'}>{label}</dt>
      <dd className="whitespace-nowrap tabular-nums" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

const TH = 'px-2 py-2 text-left font-medium text-foreground/70';
const TH_NUM = 'px-2 py-2 text-right font-medium text-foreground/70';
const TD = 'px-2 py-2 align-top';
const TD_NUM = 'px-2 py-2 text-right align-top tabular-nums';

/**
 * The lines of the document, each with its type when the server says it, its amount without VAT and its rate. Every amount is in the currency of the document. The line of tourist tax that the portal left to
 * the host is marked «Da pagare in struttura» when, and only when, the server says so (`toCollectAtProperty`): the line stays what it is and so does its amount.
 */
export function LinesBlock({ detail, language }: { detail: FiscalDocumentDetail; language: string }) {
  const { t } = useTranslation();
  const money = (amount: number) => formatDocumentAmount(amount, detail.currency, language);

  return (
    <Block title={t('fiscalDocuments.detail.lines.title')} testId="fiscal-document-lines-block">
      {detail.lines.length === 0 ? (
        <p className="text-sm text-foreground/70" data-testid="fiscal-document-no-lines">
          {t('fiscalDocuments.detail.lines.none')}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="fiscal-document-lines">
            <caption className="sr-only">{t('fiscalDocuments.detail.lines.title')}</caption>
            <thead>
              <tr className="border-b">
                <th scope="col" className={TH}>
                  {t('fiscalDocuments.detail.lines.description')}
                </th>
                <th scope="col" className={TH_NUM}>
                  {t('fiscalDocuments.detail.lines.quantity')}
                </th>
                <th scope="col" className={TH_NUM}>
                  {t('fiscalDocuments.detail.lines.amount')}
                </th>
                <th scope="col" className={TH_NUM}>
                  {t('fiscalDocuments.detail.lines.rate')}
                </th>
              </tr>
            </thead>
            <tbody>
              {detail.lines.map((line) => {
                const typeKey = lineTypeKey(line.lineType);
                return (
                  <tr key={line.lineNumber} className="border-b last:border-0" data-testid="fiscal-document-line">
                    <td className={cn(TD, 'min-w-0 break-words')}>
                      <span className="block">{line.description}</span>
                      {line.lineType !== null ? (
                        <span className="block text-xs text-foreground/70" data-testid="fiscal-document-line-type">
                          {typeKey ? t(typeKey) : line.lineType}
                        </span>
                      ) : null}
                      {line.toCollectAtProperty ? (
                        <span className="mt-1 block">
                          <StatePill state={LINE_AT_PROPERTY_STATE} testId="fiscal-document-line-at-property" />
                        </span>
                      ) : null}
                    </td>
                    <td className={TD_NUM}>{new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(line.quantity)}</td>
                    <td className={TD_NUM} data-testid="fiscal-document-line-amount">
                      {money(line.totalPrice)}
                    </td>
                    <td className={TD_NUM}>
                      {line.vatRatePercent === 0
                        ? line.vatNatureCode
                          ? t('fiscalDocuments.detail.rate.noVatNature', { code: line.vatNatureCode })
                          : t('fiscalDocuments.detail.rate.noVat')
                        : formatDocumentRate(line.vatRatePercent, language)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Block>
  );
}

/**
 * The VAT per rate, drawn only when it adds up to the totals of the document (`vatSummaryOf`): a summary that does not is left out, and the totals under it, which are the server's, say what the
 * document is.
 */
export function VatBlock({ detail, language }: { detail: FiscalDocumentDetail; language: string }) {
  const { t } = useTranslation();
  const rows = vatSummaryOf(detail);
  if (rows === null) return null;
  const money = (amount: number) => formatDocumentAmount(amount, detail.currency, language);

  return (
    <Block title={t('fiscalDocuments.detail.vat.title')} testId="fiscal-document-vat-block">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-testid="fiscal-document-vat">
          <caption className="sr-only">{t('fiscalDocuments.detail.vat.title')}</caption>
          <thead>
            <tr className="border-b">
              <th scope="col" className={TH}>
                {t('fiscalDocuments.detail.vat.rate')}
              </th>
              <th scope="col" className={TH_NUM}>
                {t('fiscalDocuments.detail.vat.taxable')}
              </th>
              <th scope="col" className={TH_NUM}>
                {t('fiscalDocuments.detail.vat.vat')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.ratePercent}|${row.natureCode ?? ''}`} className="border-b last:border-0" data-testid="fiscal-document-vat-row">
                <td className={TD}>
                  {row.ratePercent === 0
                    ? row.natureCode
                      ? t('fiscalDocuments.detail.rate.noVatNature', { code: row.natureCode })
                      : t('fiscalDocuments.detail.rate.noVat')
                    : formatDocumentRate(row.ratePercent, language)}
                </td>
                <td className={TD_NUM}>{money(row.taxable)}</td>
                <td className={TD_NUM}>{money(row.vat)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

export function TotalsBlock({ detail, language }: { detail: FiscalDocumentDetail; language: string }) {
  const { t } = useTranslation();
  const money = (amount: number) => formatDocumentAmount(amount, detail.currency, language);

  return (
    <Block title={t('fiscalDocuments.detail.totals.title')} testId="fiscal-document-totals">
      <dl className="space-y-1.5 text-sm">
        <TotalRow label={t('fiscalDocuments.detail.totals.taxableBase')} testId="fiscal-document-taxable-base">
          {money(detail.taxableBase)}
        </TotalRow>
        <TotalRow label={t('fiscalDocuments.detail.totals.vat')} testId="fiscal-document-vat-total">
          {money(detail.vatAmount)}
        </TotalRow>
        {detail.stampDuty > 0 ? (
          <TotalRow label={t('fiscalDocuments.detail.totals.stampDuty')} testId="fiscal-document-stamp-duty">
            {money(detail.stampDuty)}
          </TotalRow>
        ) : null}
        <TotalRow label={t('fiscalDocuments.detail.totals.total')} strong testId="fiscal-document-total-line">
          {money(detail.total)}
        </TotalRow>
      </dl>
    </Block>
  );
}

function PaymentPartRow({ part, amount, testId }: { part: PaymentPart; amount: string; testId: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-4" data-testid={testId}>
      <dt className="min-w-0">
        <StatePill state={part.state} testId={`${testId}-state`} />
      </dt>
      <dd className="whitespace-nowrap font-medium tabular-nums" data-testid={`${testId}-amount`}>
        {amount}
      </dd>
    </div>
  );
}

function PaymentSplitRows({ split, currency, language }: { split: PaymentSplit; currency: string; language: string }) {
  const { t } = useTranslation();
  const money = (amount: number) => formatDocumentAmount(amount, currency, language);

  return (
    <div className="space-y-2">
      <dl className="space-y-2 text-sm" data-testid="fiscal-document-payment-split">
        {split.portal ? <PaymentPartRow part={split.portal} amount={money(split.portal.amount)} testId="fiscal-document-payment-portal" /> : null}
        <PaymentPartRow part={split.atProperty} amount={money(split.atProperty.amount)} testId="fiscal-document-payment-property" />
      </dl>
      {hasCurrencyCode(currency) ? null : (
        <p className="text-sm text-foreground/70" data-testid="fiscal-document-payment-no-currency">
          {t('fiscalDocuments.detail.payment.noCurrency')}
        </p>
      )}
    </div>
  );
}

export function PaymentBlock({ detail, language }: { detail: FiscalDocumentDetail; language: string }) {
  const { t } = useTranslation();
  const payment = paymentWordsOf(detail);
  const split = paymentSplitOf(detail);
  if (!split && !payment) return null;

  return (
    <Block title={t('fiscalDocuments.detail.payment.title')} testId="fiscal-document-payment-block">
      {split ? (
        <PaymentSplitRows split={split} currency={detail.currency} language={language} />
      ) : payment ? (
        <StatePill state={payment} testId="fiscal-document-detail-payment" />
      ) : null}
    </Block>
  );
}

export function IssuerBlock({ detail }: { detail: FiscalDocumentDetail }) {
  const { t } = useTranslation();
  if (detail.source !== 'CasaZen' || detail.status !== 'Issued') return null;
  const { issuer } = detail;

  return (
    <Block title={t('fiscalDocuments.detail.issuer.title')} testId="fiscal-document-issuer">
      {issuer ? (
        <div className="space-y-1 text-sm" data-testid="fiscal-document-issuer-snapshot">
          {issuer.legalName ? <p className="break-words font-medium">{issuer.legalName}</p> : null}
          {issuer.vatNumber ? (
            <p className="break-words text-foreground/70">{t('fiscalDocuments.detail.issuer.vatNumber', { number: issuer.vatNumber })}</p>
          ) : null}
          {issuer.country ? <p className="text-foreground/70">{t('fiscalDocuments.detail.issuer.country', { country: issuer.country })}</p> : null}
        </div>
      ) : (
        <p className="text-sm text-foreground/70" data-testid="fiscal-document-issuer-in-pdf">
          {t('fiscalDocuments.detail.issuer.inPdf')}
        </p>
      )}
    </Block>
  );
}
