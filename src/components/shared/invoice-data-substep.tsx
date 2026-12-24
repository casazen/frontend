import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { InvoiceDataFields } from '@/components/shared/invoice-data-fields';
import { getProblemMessage } from '@/lib/api-errors';
import { INVOICE_FIELDS_COPY } from '@/lib/invoice-data-copy';
import { cn } from '@/lib/utils';
import { useInvoiceDataForm } from './use-invoice-data-form';
import { INVOICE_DATA_SOURCES } from '@/types';

export interface InvoiceDataSubstepProps {
  bookingId: string;
  onDone: () => void;
  onCancel: () => void;
  /** Inside a window that already has the title and the introduction. */
  inDialog?: boolean;
}

/**
 * «Who to invoice» (FIS-01, NF-81, UX-02): the sub-step where the host checks who the invoice of a booking is made out to and corrects it. A nested
 * panel with «Done» and «Cancel» that returns to the place it was opened from, so it can be put inside the booking or inside any wizard without
 * leaving the process: it is made of plain controls and plain buttons, no `<form>`, so it never submits the form that holds it.
 *
 * It starts from what CasaZen has (the data of the channel manager or of the guest's check-in is already in the fields) and says where it came from.
 * «Done» checks the data with the rules of the server, saves it as the host's own (what the host writes is never overwritten by an import or by
 * the guest) and closes; when nothing was changed it closes without saving, so a look at the data does not make the host its author. A field
 * the server refuses is shown on the field in simple words, with what the host typed kept.
 */
export function InvoiceDataSubstep({ bookingId, onDone, onCancel, inDialog = false }: InvoiceDataSubstepProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { query, values, errors, change, submit, saving } = useInvoiceDataForm(bookingId);
  const [problem, setProblem] = useState<string | null>(null);

  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [focusRequest, setFocusRequest] = useState(0);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (focusRequest === 0) return;
    panel.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [focusRequest]);

  const done = async () => {
    setProblem(null);
    try {
      if (await submit()) onDone();
      else setFocusRequest((count) => count + 1);
    } catch (error) {
      setProblem(getProblemMessage(error, t) ?? t('invoiceData.substep.saveFailed'));
    }
  };

  // Enter in a field is «Done». It is also what keeps the panel from submitting the form that holds it: inside a wizard, Enter in a field would
  // otherwise press that form's own submit button.
  const keyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (query.isSuccess && !saving) void done();
  };

  const source = query.data?.source;
  const knownSource = source !== undefined && (INVOICE_DATA_SOURCES as readonly string[]).includes(source);

  return (
    <section
      ref={panel}
      aria-labelledby={inDialog ? undefined : titleId}
      className={cn('flex min-w-0 flex-col gap-5', !inDialog && 'rounded-md border p-4')}
      onKeyDown={keyDown}
      data-testid="invoice-data-substep"
    >
      <div className="flex flex-col gap-1">
        {!inDialog && (
          <>
            <h3 id={titleId} ref={heading} tabIndex={-1} className="text-base font-semibold outline-none">
              {t('invoiceData.substep.title')}
            </h3>
            <p className="text-sm text-muted-foreground">{t('invoiceData.substep.intro')}</p>
          </>
        )}
        {knownSource ? (
          <p className="text-sm text-muted-foreground" data-testid="invoice-data-substep-source" data-source={source}>
            {t(`invoiceData.source.${source}`)}
          </p>
        ) : null}
      </div>

      {query.isPending ? (
        <p role="status" className="text-sm text-muted-foreground" data-testid="invoice-data-substep-loading">
          {t('invoiceData.substep.loading')}
        </p>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-2" data-testid="invoice-data-substep-load-failed">
          <p role="alert" className="text-sm text-destructive">
            {t('invoiceData.substep.loadFailed')}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
            {t('invoiceData.retry')}
          </Button>
        </div>
      ) : (
        <InvoiceDataFields
          copy={INVOICE_FIELDS_COPY.host}
          idPrefix="invoice-data"
          values={values}
          errors={errors}
          onChange={change}
          disabled={saving}
        />
      )}

      {problem ? (
        <p role="alert" className="text-sm text-destructive" data-testid="invoice-data-substep-problem">
          {problem}
        </p>
      ) : null}

      <div className={cn('flex flex-wrap gap-2', inDialog && 'flex-row-reverse border-t pt-4')}>
        <Button
          type="button"
          onClick={() => void done()}
          loading={saving}
          disabled={!query.isSuccess}
          data-testid="invoice-data-substep-done"
        >
          {t(inDialog ? 'common.save' : 'invoiceData.substep.done')}
        </Button>
        <Button type="button" variant={inDialog ? 'outline' : 'ghost'} onClick={onCancel} disabled={saving} data-testid="invoice-data-substep-cancel">
          {t('invoiceData.substep.cancel')}
        </Button>
      </div>
    </section>
  );
}
