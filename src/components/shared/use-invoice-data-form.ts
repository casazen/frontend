import { useMemo, useState } from 'react';
import {
  createInvoiceDataSchema,
  invoiceDataFormOf,
  invoiceFailuresOfZod,
  invoiceFieldErrorsOf,
  readInvoiceDataProblems,
  sameInvoiceData,
  toSaveInvoiceDataRequest,
  type InvoiceDataFieldErrors,
  type InvoiceDataFormValues,
} from '@/lib/invoice-data-schema';
import { useInvoiceData, useSaveInvoiceData } from '@/queries/use-invoice-data';
import type { InvoiceDataField, InvoiceDataTextField } from '@/types';

function changeOf(field: InvoiceDataField, value: string): Partial<InvoiceDataFormValues> {
  if (field === 'recipientKind') return { recipientKind: value === 'Company' ? 'Company' : 'Guest' };

  const change: Partial<Record<InvoiceDataTextField, string>> = {};
  change[field] = value;
  return change;
}

/**
 * What the host typed is kept apart from what the server has, so that a read that comes in while the host types (the guest sent the check-in, the
 * channel manager filled a field) never wipes what was typed.
 */
export function useInvoiceDataForm(bookingId: string, options: { enabled?: boolean } = {}) {
  const query = useInvoiceData(bookingId, options);
  const save = useSaveInvoiceData(bookingId);
  const schema = useMemo(() => createInvoiceDataSchema({ requireIdentification: true }), []);
  const base = useMemo(() => invoiceDataFormOf(query.data), [query.data]);
  const [edits, setEdits] = useState<Partial<InvoiceDataFormValues>>({});
  const [errors, setErrors] = useState<InvoiceDataFieldErrors>({});
  const values: InvoiceDataFormValues = { ...base, ...edits };

  const change = (field: InvoiceDataField, value: string) => {
    setEdits((previous) => ({ ...previous, ...changeOf(field, value) }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const check = (): boolean => {
    const checked = schema.safeParse(values);
    setErrors(checked.success ? {} : invoiceFieldErrorsOf(invoiceFailuresOfZod(checked.error)));
    return checked.success;
  };

  /** False when a field is refused, here or by the server: `errors` says which. Any other failure is thrown. */
  const submit = async (): Promise<boolean> => {
    if (!check()) return false;
    if (sameInvoiceData(values, base)) return true;
    try {
      await save.mutateAsync(toSaveInvoiceDataRequest(values));
      return true;
    } catch (error) {
      const refused = readInvoiceDataProblems(error);
      if (refused.length === 0) throw error;
      setErrors(invoiceFieldErrorsOf(refused));
      return false;
    }
  };

  return { query, base, values, errors, change, check, submit, saving: save.isPending };
}
