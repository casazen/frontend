import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import type { PlatformDraftView } from '@/api/platform-issuance.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate } from '@/lib/stay-dates';
import { DraftPreview } from './platform-draft-preview';

interface Props {
  view: PlatformDraftView;
  onEdit: (step: number) => void;
  confirmed: boolean;
  /** The supplier who issues; without it the document is of CasaZen, with the preview of the staff boards. */
  supplierIssuer?: string;
  onConfirm: (value: boolean) => void;
}

const settingsErrors = ['issuer_incomplete', 'channel_unavailable', 'commission_tax_review'];
const recipientErrors = ['buyer_incomplete', 'buyer_vat', 'buyer_fiscal_code', 'buyer_address', 'recipient_code', 'recipient_pec', 'duplicate_check'];

export function DraftReview({ view, onEdit, confirmed, onConfirm, supplierIssuer }: Props) {
  const { t, i18n } = useTranslation();
  const { draft, previewXml, errors, canIssue, previewHash, sandbox, fiscalNumber } = view;
  const { recipient } = draft;
  const money = (value: number) => formatMoney(value, view.currency, i18n.language, t);
  const issuer = previewXml ? new DOMParser().parseFromString(previewXml, 'application/xml').querySelector('CedentePrestatore') : null;
  const issuerAddress = ['Indirizzo', 'NumeroCivico', 'CAP', 'Comune', 'Provincia', 'Nazione'].map((key) =>
    issuer?.querySelector('Sede ' + key)?.textContent).filter(Boolean).join(' ');
  const stampIncluded = view.total - view.net - view.vat > 0.01;
  const number = (value: number) => value.toLocaleString(i18n.language, { maximumFractionDigits: 8 });
  const errorsInSettings = errors.some((code) => settingsErrors.includes(code));
  const buyerIssues = errors.some((code) => recipientErrors.includes(code));
  const lineIssues = errors.some((code) => !recipientErrors.includes(code) && !settingsErrors.includes(code));

  return (
    <>
      {errors.length > 0 && (
        <Alert variant="warning" title={t('admin.draft.finishBeforeIssue')} action={
          <>
            {buyerIssues && <Button variant="outline" type="button" onClick={() => onEdit(0)}>{t('admin.draft.editRecipient')}</Button>}
            {lineIssues && <Button variant="outline" type="button" onClick={() => onEdit(1)}>{t('admin.draft.editLines')}</Button>}
            {errorsInSettings && (
              <Button variant="soft" asChild>
                <Link to="/app/admin/settings/invoicing">
                  <Settings2 className="size-4" aria-hidden="true" />{t('admin.draft.settings')}
                </Link>
              </Button>
            )}
          </>
        }>
          <ul className="list-disc space-y-1 pl-4">
            {errors.map((code) => <li key={code}>{t('admin.draft.errors.' + code, { defaultValue: t('admin.draft.invalid') })}</li>)}
          </ul>
        </Alert>
      )}
      {supplierIssuer === undefined ? <DraftPreview view={view} issuer={issuer} /> : <article className="space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h3 className="font-semibold">{t(view.kind === 'credit' ? 'admin.draft.credit' : 'admin.draft.invoice')} · {view.kind === 'credit' ? 'TD04' : 'TD01'}</h3>
          <span>{formatStayDate(draft.date, i18n.language)}</span>
        </div>
        <p className="text-foreground/70">{fiscalNumber || t('admin.draft.futureNumber')}</p>
        <div className="grid gap-3 border-y py-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs text-foreground/70">{t('admin.draft.issuer')}</p>
            <p className="font-semibold">{issuer?.querySelector('Denominazione')?.textContent || supplierIssuer}</p>
            <p>{issuer?.querySelector('IdFiscaleIVA IdCodice')?.textContent}</p>
            <p>{issuerAddress}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-foreground/70">{t('admin.draft.customer')}</p>
            <p className="font-semibold">{recipient.name || '—'}</p>
            <p>{[recipient.vat, recipient.fiscalCode].filter(Boolean).join(' · ')}</p>
            <p>{[recipient.street, recipient.civic, recipient.postal, recipient.city, recipient.province, recipient.country].filter(Boolean).join(' ')}</p>
            {recipient.country === 'IT' && <p>{recipient.code || '0000000'} {(!recipient.code || recipient.code === '0000000') && recipient.pec}</p>}
          </div>
        </div>
        <ol className="divide-y">
          {draft.lines.map((line, i) => (
            <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
              <span>{line.description || '—'}</span>
              <span className="text-foreground/70 tabular-nums">
                {number(line.quantity)} × {number(line.unitPrice)} {view.currency} · {t('admin.billing.vat')} {number(line.vatRate)}% {line.nature}
              </span>
            </li>
          ))}
        </ol>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border-t pt-4 tabular-nums sm:ml-auto sm:max-w-80">
          <dt>{t('admin.billing.net')}</dt><dd className="text-right">{money(view.net)}</dd>
          <dt>{t('admin.billing.vat')}</dt><dd className="text-right">{money(view.vat)}</dd>
          {draft.stamp > 0 && <><dt>{t(stampIncluded ? 'admin.draft.stamp' : 'supplierInvoices.absorbed')}</dt><dd className="text-right">{money(draft.stamp)}</dd></>}
          <dt className="pt-2 text-lg font-semibold">{t('admin.billing.total')}</dt><dd className="pt-2 text-right text-lg font-semibold">{money(view.total)}</dd>
        </dl>
      </article>}
      {supplierIssuer !== undefined && previewXml && (
        <details className="rounded-xl border bg-card px-4 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-medium text-primary">{t('admin.draft.showXml')}</summary>
          <pre className="mb-4 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs [overflow-wrap:anywhere]">{previewXml}</pre>
        </details>
      )}
      {canIssue && previewHash && previewXml && supplierIssuer === undefined ? (
        <>
          <Alert variant={sandbox ? 'info' : 'warning'} title={sandbox ? undefined : t('admin.draft.liveTitle')}>{t(sandbox ? 'admin.draft.testHint' : 'admin.draft.liveHint')}</Alert>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-(--ink-700)" checked={confirmed} onChange={(event) => onConfirm(event.target.checked)} />
            {t(sandbox ? 'admin.draft.confirmTest' : 'admin.draft.confirmLive')}
          </label>
        </>
      ) : canIssue && previewHash && previewXml && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={confirmed}
            onChange={(event) => onConfirm(event.target.checked)} />
          <span>
            <span className="block font-semibold">{t(sandbox ? 'admin.draft.confirmTest' : 'admin.draft.confirmLive')}</span>
            <span className="mt-1 block text-foreground/70">{t(sandbox ? 'admin.draft.testHint' : 'admin.draft.liveHint')}</span>
          </span>
        </label>
      )}
    </>
  );
}
