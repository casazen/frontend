import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InvoiceDataFields } from '@/components/shared/invoice-data-fields';
import { useInvoiceDataForm } from '@/components/shared/use-invoice-data-form';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { formatDocumentAmount } from '@/features/fiscal/documents/document-model';
import { getProblemMessage } from '@/lib/api-errors';
import { INVOICE_FIELDS_COPY } from '@/lib/invoice-data-copy';
import { useDocumentSdi, useFiscalDocument, useRefreshFiscalDocument, useStartDocumentCorrection } from '@/queries/use-fiscal-documents';
import { INVOICE_DATA_FIELDS, type FiscalDocumentDetail, type FiscalDocumentSdiState, type InvoiceDataTextField } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelFacts, PanelNote } from '../panel-parts';
import { useIssueAndSend } from './use-issue-and-send';

const FIELD_OF_CODE: Readonly<Record<string, InvoiceDataTextField>> = { '00305': 'vatNumber', '00306': 'fiscalCode', '00311': 'sdiRecipientCode' };
const FIELDS_ID = 'panel-invoice-data';

export default function CorrectInvoicePanel({ item }: { item: WorkItem }) {
  const id = item.row.source?.activity?.entityId ?? null;
  const document = useFiscalDocument(id);
  const sdi = useDocumentSdi(id, 'guest');
  if (document.data && sdi.data) return <CorrectInvoice item={item} document={document.data} sdi={sdi.data} />;
  const failed = document.isError || sdi.isError;
  return <PanelFrame loading={!failed} failed={failed && { onRetry: () => { void document.refetch(); void sdi.refetch(); } }} />;
}

function CorrectInvoice({ item, document, sdi }: { item: WorkItem; document: FiscalDocumentDetail; sdi: FiscalDocumentSdiState }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const start = useStartDocumentCorrection();
  const refresh = useRefreshFiscalDocument();
  const issuing = useIssueAndSend(document);
  const bookingId = document.bookingId ?? item.bookingId ?? '';
  const form = useInvoiceDataForm(bookingId, { enabled: bookingId !== '' });
  const replacement = useRef<string | null>(null);
  const refreshed = useRef(false);
  const fields = useRef<HTMLDivElement>(null);
  const [right, setRight] = useState(false);
  // The rejection is about what was sent: the panel stays on the same document while its own correction replaces it.
  const [correctable] = useState(sdi.canCorrect);
  const changed = INVOICE_DATA_FIELDS.some((field) => form.values[field] !== form.base[field]);

  const pointed = FIELD_OF_CODE[sdi.errorCode ?? ''];
  const toFix = !changed && !right;
  const ready = form.query.isSuccess;

  useEffect(() => {
    const input = pointed && ready ? fields.current?.querySelector<HTMLElement>(`[id="${FIELDS_ID}-${pointed}"]`) : null;
    if (!input) return;
    input.toggleAttribute('data-panel-needed', toFix);
    if (toFix) input.focus();
  }, [pointed, ready, toFix]);

  useEffect(() => {
    if (Object.keys(form.errors).length > 0) fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [form.errors]);

  const submit = () => void action.run(async () => {
    if (bookingId !== '' && !form.check()) throw new Error('invalid');
    if (replacement.current === null) {
      const change = await start.mutateAsync({ documentId: document.id });
      if (change === null) throw new Error('unreadable');
      replacement.current = change.id;
    }
    if (!refreshed.current) {
      if (bookingId !== '') {
        if (!(await form.submit())) throw new Error('invalid');
        await refresh.mutateAsync({ documentId: replacement.current });
      }
      refreshed.current = true;
    }
    return issuing.run(replacement.current);
  }, {
    message: (error) => {
      if (error instanceof Error && error.message === 'invalid') return t('panels.frame.completeFirst');
      if (error instanceof Error && error.message === 'unreadable') return t('fiscalDocuments.correction.startUnreadable');
      return issuing.messageOf(getProblemMessage(error, t)) ?? t('fiscalDocuments.correction.startFailed');
    },
  });

  return (
    <PanelFrame
      action={action}
      loading={bookingId !== '' && form.query.isLoading}
      failed={form.query.isError && { onRetry: () => void form.query.refetch() }}
      title={t('panels.correct.title')}
      subtitle={[document.number, document.recipientName, formatDocumentAmount(document.total, document.currency, i18n.language)].filter(Boolean).join(' · ')}
      submitLabel={t(issuing.sends ? 'panels.correct.submit' : 'panels.correct.submitNoSend')}
      onSubmit={correctable ? submit : undefined}
    >
      {correctable ? (
        <>
          <PanelNote tone="warn"><strong>{t('fiscalDocuments.sdi.reason.rejectedTitle')}</strong> {sdi.reason ?? t('fiscalDocuments.sdi.reason.unknown')}</PanelNote>
          {bookingId !== '' ? (
            <div ref={fields} data-panel-needed={toFix && !pointed ? '' : undefined}>
              <InvoiceDataFields copy={INVOICE_FIELDS_COPY.host} idPrefix={FIELDS_ID} values={form.values} errors={form.errors} onChange={form.change} disabled={action.busy !== null} />
            </div>
          ) : null}
          {!changed ? (
            <PanelCheck needed={bookingId === '' && !right} name="invoice-data-right" value="right" checked={right} onChange={(event) => setRight(event.target.checked)}
              title={t('panels.correct.right')} description={t('panels.correct.rightHint')} data-testid="invoice-data-right" />
          ) : null}
          <PanelFacts facts={[
            { label: t('fiscalDocuments.issue.number'), value: document.number ? t('panels.correct.keeps', { number: document.number }) : t('fiscalDocuments.issue.numberKeptUnknown') },
            { label: t('fiscalDocuments.issue.total'), value: formatDocumentAmount(document.total, document.currency, i18n.language) },
          ]} />
          <PanelNote>{t('panels.correct.consequence')}{issuing.sends ? ` ${t('panels.invoice.realSend')}` : ''}</PanelNote>
        </>
      ) : <PanelNote>{t(sdi.status === 'delivered' ? 'fiscalDocuments.correction.delivered' : 'fiscalDocuments.correction.notCorrectable')}</PanelNote>}
    </PanelFrame>
  );
}
