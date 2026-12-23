import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import type { PlatformDraftView } from '@/api/platform-issuance.api';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate } from '@/lib/stay-dates';

/** The document as it will be issued: who, what and how much, with the lines in a table where there is room for one. */
export function DraftPreview({ view, issuer }: { view: PlatformDraftView; issuer: Element | null }) {
  const { t, i18n } = useTranslation();
  const { draft, previewXml, fiscalNumber } = view;
  const { recipient } = draft;
  const money = (value: number) => formatMoney(value, view.currency, i18n.language, t);
  // A price per unit can have up to eight decimals, more than an amount shows.
  const unitPrice = (value: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: view.currency, maximumFractionDigits: 8 }).format(value);
  const number = (value: number) => value.toLocaleString(i18n.language, { maximumFractionDigits: 8 });
  const seat = ['Indirizzo', 'NumeroCivico', 'CAP', 'Comune', 'Provincia', 'Nazione'].map((key) => issuer?.querySelector('Sede ' + key)?.textContent).filter(Boolean).join(' ');
  const lines = [issuer?.querySelector('Denominazione')?.textContent || t('admin.draft.issuerName'), issuer?.querySelector('IdFiscaleIVA IdCodice')?.textContent, seat].filter(Boolean);
  const address = [recipient.street, recipient.civic, recipient.postal, recipient.city, recipient.province, recipient.country].filter(Boolean).join(' ');
  const stampLabel = t(view.total - view.net - view.vat > 0.01 ? 'admin.draft.stamp' : 'admin.draft.stampAbsorbed');
  const stacked = (values: readonly (string | null | undefined)[]) => values.map((value, index) => <span key={index} className="block">{value}</span>);

  return (
    <PanelSection title={`${t('admin.draft.preview')}${view.kind === 'credit' ? ` · ${t('admin.draft.credit')} TD04` : ''}`} className="space-y-4">
      <div className="grid items-start gap-x-6 gap-y-2 md:grid-cols-2">
        <PanelFacts items={[
          [t('admin.draft.issuer'), stacked(lines)],
          [t('admin.draft.number'), fiscalNumber || <span className="text-muted-foreground">{t('admin.draft.futureNumber')}</span>],
          [t('admin.draft.shortDate'), formatStayDate(draft.date, i18n.language)],
        ]} />
        <PanelFacts items={[
          [t('admin.draft.customer'), stacked([recipient.name || '—', address])],
          ...(recipient.vat ? [[t('admin.draft.recipient.vat'), recipient.vat] as const] : []),
          ...(recipient.fiscalCode ? [[t('admin.draft.recipient.fiscalCode'), recipient.fiscalCode] as const] : []),
          ...(recipient.country === 'IT' ? [[t('admin.draft.recipient.code'), recipient.code || '0000000'] as const] : []),
          ...(recipient.country === 'IT' && recipient.pec && (!recipient.code || recipient.code === '0000000') ? [[t('admin.draft.recipient.pec'), recipient.pec] as const] : []),
        ]} />
      </div>
      <table className="w-full text-sm tabular-nums max-md:hidden">
        <thead>
          <tr className="border-b bg-surface-2 text-xs text-muted-foreground [&_th]:px-3 [&_th]:py-2.5 [&_th]:font-semibold">
            <th scope="col" className="text-left">{t('admin.draft.description')}</th>
            <th scope="col" className="text-right">{t('admin.draft.quantity')}</th>
            <th scope="col" className="text-right">{t('admin.draft.netPrice')}</th>
            <th scope="col" className="text-right">{t('admin.billing.vat')}</th>
            <th scope="col" className="text-right">{t('admin.draft.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {draft.lines.map((line, index) => (
            <tr key={index} className="border-b [&_td]:px-3 [&_td]:py-2.5">
              <td className="[overflow-wrap:anywhere]">{line.description || '—'}</td>
              <td className="text-right">{number(line.quantity)}</td>
              <td className="whitespace-nowrap text-right">{unitPrice(line.unitPrice)}</td>
              <td className="whitespace-nowrap text-right">{number(line.vatRate)}% {line.nature}</td>
              <td className="whitespace-nowrap text-right">{money(line.quantity * line.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="[&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2.5">
          {draft.stamp > 0 && <tr className="border-b"><th scope="row" colSpan={4} className="text-left font-normal">{stampLabel}</th><td className="text-right">{money(draft.stamp)}</td></tr>}
          <tr className="border-t bg-surface-2 font-semibold">
            <th scope="row" colSpan={3} className="text-left">{t('admin.draft.documentTotal')}</th>
            <td className="whitespace-nowrap text-right">{money(view.vat)}</td>
            <td className="whitespace-nowrap text-right">{money(view.total)}</td>
          </tr>
        </tfoot>
      </table>
      <ul role="list" className="divide-y text-sm md:hidden">
        {draft.lines.map((line, index) => (
          <li key={index} className="py-2">
            {line.description || '—'}
            <span className="block tabular-nums text-muted-foreground">{number(line.quantity)} × {unitPrice(line.unitPrice)} · {t('admin.billing.vat')} {number(line.vatRate)}% {line.nature}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1.5 text-sm md:hidden tabular-nums [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
        <div><dt className="text-muted-foreground">{t('admin.billing.net')}</dt><dd>{money(view.net)}</dd></div>
        <div><dt className="text-muted-foreground">{t('admin.billing.vat')}</dt><dd>{money(view.vat)}</dd></div>
        {draft.stamp > 0 && <div><dt className="text-muted-foreground">{stampLabel}</dt><dd>{money(draft.stamp)}</dd></div>}
        <div className="border-t pt-2 font-semibold"><dt>{t('admin.draft.documentTotal')}</dt><dd>{money(view.total)}</dd></div>
      </dl>
      {previewXml && (
        <details className="text-sm">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm text-primary-text underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><FileText className="size-4" aria-hidden="true" />{t('admin.draft.showXml')}</summary>
          <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs [overflow-wrap:anywhere]">{previewXml}</pre>
        </details>
      )}
    </PanelSection>
  );
}
