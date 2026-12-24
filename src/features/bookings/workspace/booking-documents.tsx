import type { ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Download, FileText, Printer, Receipt, type LucideIcon } from 'lucide-react';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { downloadPdf } from '@/api/fiscal-documents.api';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { contentDispositionFileName } from '@/features/document-archive/document-file';
import { documentLinkOf, ledgerDocumentKey } from '@/features/payments/lib/payment-ledger';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { saveBlobAs } from '@/lib/file-download';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useBookingMoney } from '@/queries/use-booking-workspace';
import { useBookingFiscalDocuments } from '@/queries/use-fiscal-documents';
import type { AlloggiatiStatusDto, Booking, BookingFiscalDocument } from '@/types';
import { chargeName } from './payments/payment-lines';
import { useBookingSummaryPdf } from './use-booking-summary-pdf';

/** Every paper of the stay in one place: the receipts of Alloggiati Web, the summary and the documents issued to the guest. */
export function BookingDocuments({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const compliance = useCommercialModule('compliance');
  const alloggiati = useAlloggiatiStatus(booking.id, compliance);
  const canReadMoney = hasPermission('short-rent', 'payment.read');
  const fiscal = useBookingFiscalDocuments(booking.id, { enabled: canReadMoney && documentLinkOf(hasPermission, flags) !== null });
  const money = useBookingMoney(booking.id, canReadMoney);
  const summary = useBookingSummaryPdf(booking.id, booking.bookingCode);
  const receipts = (fiscal.data ?? []).filter((document): document is BookingFiscalDocument & { number: string; source: string } => Boolean(document.number && document.source));

  return (
    <InfoCard divided title={t('bookingWorkspace.documents.title')} data-testid="booking-documents">
      <ul className="divide-y divide-[var(--stone-100)]">
        {alloggiati.data?.canDownloadDirectReceipt && <AlloggiatiReceipt status={alloggiati.data} />}
        <DocumentRow icon={Printer} title={t('bookingWorkspace.documents.summary')} detail={t('bookingWorkspace.documents.summaryHint')}
          action={<DownloadButton label={t('bookingWorkspace.documents.downloadSummary')} busy={summary.isPending} onClick={() => summary.mutate()} testId="booking-documents-summary" />} />
        {receipts.map((document) => {
          const kindKey = ledgerDocumentKey('kind', document.kind);
          const kind = kindKey ? t(kindKey) : document.kind;
          const line = money.data?.lines.find((item) => item.fiscalDocumentNumber === document.number);
          return <FiscalDocument key={document.id} document={document} title={line ? t('bookingWorkspace.documents.named', { kind, item: chargeName(t, line) }) : kind} />;
        })}
      </ul>
    </InfoCard>
  );
}

function AlloggiatiReceipt({ status }: { status: AlloggiatiStatusDto }) {
  const { t } = useTranslation();
  const download = useMutation({
    mutationFn: () => alloggiatiApi.downloadDirectReceipt(status.bookingId),
    onSuccess: (blob) => saveBlobAs(blob, `alloggiati-${status.bookingId}.pdf`),
  });
  const guests = status.directGuests ?? [];
  const accepted = guests.filter((guest) => guest.outcome === 'accepted');
  const waiting = guests.length - accepted.length;
  const partial = accepted.length > 0 && waiting > 0;
  return (
    <DocumentRow icon={FileText}
      title={partial ? t('bookingWorkspace.documents.alloggiatiOf', { records: accepted.map((guest) => guest.position + 1).join(', ') }) : t('bookingWorkspace.documents.alloggiati')}
      detail={[status.confirmationNumber, partial && t('bookingWorkspace.documents.alloggiatiWaiting', { count: waiting })].filter(Boolean).join(' · ')}
      failed={download.isError}
      action={<DownloadButton label={t('bookingWorkspace.documents.downloadNamed', { name: t('bookingWorkspace.documents.alloggiati') })} busy={download.isPending} onClick={() => download.mutate()} />} />
  );
}

function FiscalDocument({ document: { id, number, source }, title }: { document: { id: string; number: string; source: string }; title: string }) {
  const { t } = useTranslation();
  const download = useMutation({
    mutationFn: () => downloadPdf({ id, source }),
    onSuccess: ({ blob, contentDisposition }) => saveBlobAs(blob, contentDispositionFileName(contentDisposition) ?? `${number}.pdf`),
  });
  return (
    <DocumentRow icon={Receipt} title={title} detail={number} failed={download.isError}
      action={<DownloadButton label={t('bookingWorkspace.documents.downloadNamed', { name: `${title} ${number}` })} busy={download.isPending} onClick={() => download.mutate()} />} />
  );
}

function DocumentRow({ icon: Icon, title, detail, action, failed = false }: { icon: LucideIcon; title: string; detail: string; action: ReactNode; failed?: boolean }) {
  const { t } = useTranslation();
  return (
    <li className="flex min-w-0 items-center gap-3 py-4 text-sm first:pt-1 last:pb-1">
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text"><Icon className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="break-words font-semibold">{title}</p>
        {detail && <p className="break-words text-[0.8125rem] text-muted-foreground">{detail}</p>}
        {failed && <p role="alert" className="text-xs text-destructive">{t('bookingWorkspace.documents.failed')}</p>}
      </div>
      {action}
    </li>
  );
}

function DownloadButton({ label, busy, onClick, testId }: { label: string; busy: boolean; onClick: () => void; testId?: string }) {
  const { t } = useTranslation();
  return (
    <Button type="button" size="sm" variant="outline" className="shrink-0 pointer-coarse:min-h-11" onClick={onClick} disabled={busy} aria-label={label} data-testid={testId}>
      <Download aria-hidden="true" className="size-4" />{t('bookingWorkspace.documents.download')}
    </Button>
  );
}
