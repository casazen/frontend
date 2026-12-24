import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { documentKindWords, formatDocumentAmount, numberingOf, seriesOf } from '@/features/fiscal/documents/document-model';
import { getProblemMessage } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { useFiscalDocument, useFiscalDocumentsContext, useIssuedNumbers } from '@/queries/use-fiscal-documents';
import type { FiscalDocumentDetail } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelAmount, PanelCheck, PanelFacts, PanelNote } from '../panel-parts';
import { useIssueAndSend } from './use-issue-and-send';

export default function IssueInvoicePanel({ item }: { item: WorkItem }) {
  const query = useFiscalDocument(item.row.source?.activity?.entityId ?? null);
  return query.data && !query.isError
    ? <IssueInvoice item={item} document={query.data} />
    : <PanelFrame loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} />;
}

function IssueInvoice({ item, document }: { item: WorkItem; document: FiscalDocumentDetail }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const [checked, setChecked] = useState(false);
  const issuing = useIssueAndSend(document);
  const correction = document.kind === 'CreditNote';
  const numbered = !correction && !document.replacesDocumentId;
  const context = useFiscalDocumentsContext(numbered);
  const issued = useIssuedNumbers(numbered);
  const next = numbered ? numberingOf(seriesOf(context.data?.guestDocumentSeries, todayInRome()), issued.data).next : null;
  const draft = document.status === 'Draft';
  const cash = (amount: number) => formatDocumentAmount(amount, document.currency, i18n.language);
  const kind = documentKindWords(t, document.kind);

  const submit = () => void action.run(() => issuing.run(document.id), {
    message: (error) => issuing.messageOf(getProblemMessage(error, t)) ?? t('fiscalDocuments.issue.failed'),
  });

  return (
    <PanelFrame
      action={action}
      title={t('panels.invoice.title', { document: kind, name: document.recipientName ?? item.stay?.guestName ?? '' })}
      submitLabel={t(issuing.sends ? 'panels.invoice.issueAndSend' : 'fiscalDocuments.issue.confirm')}
      onSubmit={draft ? submit : undefined}
    >
      <PanelAmount>{cash(document.total)}</PanelAmount>
      <PanelFacts facts={[
        { label: t('panels.invoice.recipient'), value: document.recipientName },
        { label: t('panels.invoice.taxable'), value: cash(document.taxableBase) },
        { label: t('panels.invoice.vat'), value: cash(document.vatAmount) },
        document.stampDuty > 0 && { label: t('panels.invoice.stamp'), value: cash(document.stampDuty) },
        { label: t('fiscalDocuments.issue.number'), value: next ? t('fiscalDocuments.issue.numberExpected', { number: next }) : document.number ?? t('fiscalDocuments.issue.numberUnknown') },
      ]} />
      <ul role="list" className="space-y-1.5 border-t pt-3 text-sm" aria-label={t('panels.invoice.lines')}>
        {document.lines.map((line) => (
          <li key={line.lineNumber} className="flex justify-between gap-4"><span className="min-w-0 wrap-anywhere">{line.description}</span><span className="shrink-0 tabular-nums">{cash(line.totalPrice)}</span></li>
        ))}
      </ul>
      {draft ? (
        <>
          <PanelNote tone="warn">{t('fiscalDocuments.issue.consequence')}{issuing.sends ? ` ${t('panels.invoice.realSend')}` : ''}</PanelNote>
          <PanelCheck needed={!checked} name="invoice-checked" value="checked" checked={checked} onChange={(event) => setChecked(event.target.checked)} title={t('panels.invoice.checked')} data-testid="invoice-checked" />
        </>
      ) : <PanelNote>{t('panels.invoice.notDraft')}</PanelNote>}
    </PanelFrame>
  );
}
