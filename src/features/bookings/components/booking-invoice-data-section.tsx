import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, Pencil, ReceiptText, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { InvoiceDataSubstep } from '@/components/shared/invoice-data-substep';
import { useWorkspace } from '@/hooks/use-workspace';
import { getCountryOptions } from '@/lib/countries';
import { invoiceDataFormOf, missingIdentification } from '@/lib/invoice-data-schema';
import { useInvoiceData } from '@/queries/use-invoice-data';
import { INVOICE_DATA_SOURCES, type BookingInvoiceData } from '@/types';
import { DetailRow, DetailRows } from './detail-rows';

function addressLine(data: BookingInvoiceData, language: string): string {
  const street = [data.addressStreet, data.addressCivic].filter(Boolean).join(' ');
  const town = [data.postalCode, data.city].filter(Boolean).join(' ');
  const place = data.province ? `${town} (${data.province})` : town;
  const country =
    data.countryCode && data.countryCode !== 'IT'
      ? (getCountryOptions(language).find((option) => option.code === data.countryCode)?.name ?? data.countryCode)
      : '';
  return [street, place.trim(), country].filter(Boolean).join(', ');
}

export function BookingInvoiceDataSection({ bookingId, editing: controlledEditing, onEditingChange }: {
  bookingId: string;
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'payment.read');
  const canWrite = hasPermission('short-rent', 'payment.write');
  const invoice = useInvoiceData(bookingId, { enabled: canRead });
  const [localEditing, setLocalEditing] = useState(false);
  const editing = controlledEditing ?? localEditing;
  const setEditing = onEditingChange ?? setLocalEditing;

  const opener = useRef<HTMLButtonElement>(null);

  const close = () => setEditing(false);

  if (!canRead) return null;

  const data = invoice.data;
  const form = invoiceDataFormOf(data);
  const hasRecipient = Boolean(
    data && [data.name, data.fiscalCode, data.vatNumber, data.addressStreet, data.addressCivic, data.postalCode, data.city, data.sdiRecipientCode, data.pec].some(Boolean),
  );
  const missing = hasRecipient ? missingIdentification(form) : null;
  const source = data?.source !== undefined && (INVOICE_DATA_SOURCES as readonly string[]).includes(data.source) ? data.source : null;
  const address = data ? addressLine(data, i18n.language) : '';
  const company = form.recipientKind === 'Company';

  const origin = [data?.invoiceRequested === false ? t('invoiceData.section.notRequested') : null, source ? t(`invoiceData.source.${source}`) : null].filter(Boolean).join(' ');
  const openButton = (label: string, pencil = false) => (
    <Button ref={opener} type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => setEditing(true)} data-testid="booking-invoice-open">
      {pencil && <Pencil aria-hidden="true" className="size-4" />}{label}
    </Button>
  );

  return (
    <InfoCard divided title={t('invoiceData.section.title')} data-testid="booking-invoice-data">
      {invoice.isPending ? (
        <p role="status" className="text-sm text-foreground/70" data-testid="booking-invoice-data-loading">
          {t('invoiceData.section.loading')}
        </p>
      ) : invoice.isError ? (
        <div data-testid="booking-invoice-data-failed">
          <Blank icon={TriangleAlert} title={t('invoiceData.section.loadFailed')}
            action={<Button type="button" variant="outline" size="sm" onClick={() => void invoice.refetch()}><RefreshCw aria-hidden="true" className="size-4" />{t('invoiceData.retry')}</Button>} />
        </div>
      ) : (
        <>
          {data?.invoiceRequested && hasRecipient ? (
            <NoticeBar tone="info" icon={ReceiptText}><span data-testid="booking-invoice-requested">{t('invoiceData.section.requested')}</span></NoticeBar>
          ) : null}

          {hasRecipient ? (
            <>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground/65">{t('invoiceData.section.recipientDetails')}</h3>
              <DetailRows>
                {form.name ? <DetailRow label={t(`invoiceData.fields.name.${form.recipientKind}`)}>{form.name}</DetailRow> : null}
                {form.vatNumber && company ? <DetailRow label={t('invoiceData.fields.vatNumber.label')}>{form.vatNumber}</DetailRow> : null}
                {form.fiscalCode ? <DetailRow label={t('invoiceData.fields.fiscalCode.label')}>{form.fiscalCode}</DetailRow> : null}
                {form.vatNumber && !company ? <DetailRow label={t('invoiceData.fields.vatNumber.label')}>{form.vatNumber}</DetailRow> : null}
                {address ? <DetailRow label={t('invoiceData.fields.address.legend')}>{address}</DetailRow> : null}
                {form.sdiRecipientCode ? <DetailRow label={t('invoiceData.fields.sdiRecipientCode.label')}>{form.sdiRecipientCode}</DetailRow> : null}
                {form.pec ? <DetailRow label={t('invoiceData.fields.pec.label')}>{form.pec}</DetailRow> : null}
              </DetailRows>
              {missing ? (
                <div data-testid="booking-invoice-missing" data-field={missing}>
                  <NoticeBar tone="warning">{t(`invoiceData.section.missing.${missing === 'vatNumber' ? 'vatNumber' : 'fiscalCode'}`)}</NoticeBar>
                </div>
              ) : null}
              <p className="text-xs text-foreground/70">
                <span data-testid="booking-invoice-kind" data-kind={form.recipientKind}>{t(`invoiceData.section.kind.${form.recipientKind}`)}</span>
                {origin ? <span data-testid="booking-invoice-source" data-source={source ?? undefined}> {origin}</span> : null}
              </p>
            </>
          ) : (
            <div data-testid="booking-invoice-empty">
              <Blank icon={ReceiptText} title={t(data?.invoiceRequested ? 'invoiceData.section.requestedNoData' : 'invoiceData.section.empty')}
                description={data?.invoiceRequested ? undefined : t('invoiceData.section.notRequested')}
                action={canWrite ? openButton(t('invoiceData.section.add')) : undefined} />
            </div>
          )}

          {!canWrite ? (
            <div data-testid="booking-invoice-readonly"><NoticeBar tone="neutral" icon={Lock}>{t('invoiceData.section.readOnly')}</NoticeBar></div>
          ) : hasRecipient ? (
            <div className="flex justify-end">{openButton(t('invoiceData.section.edit'), true)}</div>
          ) : null}
        </>
      )}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus(); }}>
          <DialogHeader>
            <DialogTitle>{t('invoiceData.section.title')}</DialogTitle>
            <DialogDescription>{t('invoiceData.section.dialogIntro')}</DialogDescription>
          </DialogHeader>
          <InvoiceDataSubstep inDialog bookingId={bookingId} onDone={close} onCancel={close} />
        </DialogContent>
      </Dialog>
    </InfoCard>
  );
}

function Blank({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <span aria-hidden="true" className="cz-icon-tile bg-muted text-foreground/70 [--cz-icon-size:1rem] [--cz-icon-tile-size:2.5rem]"><Icon strokeWidth={1.75} /></span>
      <p className="font-semibold">{title}</p>
      {description && <p className="text-[0.8125rem] text-foreground/70">{description}</p>}
      {action}
    </div>
  );
}
