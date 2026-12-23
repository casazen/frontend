import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { todayInRome } from '@/lib/stay-dates';
import { useSetSettlementCounters, useSettlementCounters } from '@/queries/use-owner-settlement';
import type { SettlementCompany } from '@/types';
import { messageOf } from '@/features/owner-accounting/owner-accounting-model';
import { invoiceNumberExample } from '../settlement-model';

const NEXT_NUMBER = /^\d{1,9}$/;

function parseNext(text: string): number | null | 'invalid' {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  if (!NEXT_NUMBER.test(trimmed)) return 'invalid';
  const value = Number(trimmed);
  return value > 0 ? value : 'invalid';
}

export function CompanyCounters({ company }: { company: SettlementCompany }) {
  const { t } = useTranslation();
  const thisYear = Number(todayInRome().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const counters = useSettlementCounters(company.id, year);
  const save = useSetSettlementCounters(company.id);
  const [slip, setSlip] = useState('');
  const [invoice, setInvoice] = useState('');
  const [error, setError] = useState<string | null>(null);

  const slipNext = parseNext(slip);
  const invoiceNext = parseNext(invoice);
  const valid = slipNext !== 'invalid' && invoiceNext !== 'invalid' && (slipNext !== null || invoiceNext !== null);
  const years = [thisYear - 1, thisYear, thisYear + 1];

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!valid || save.isPending) return;
    setError(null);
    try {
      await save.mutateAsync({ year, slipNextNumber: slipNext, ownerInvoiceNextNumber: invoiceNext });
      setSlip('');
      setInvoice('');
      toast.success(t('ownerSettlement.counters.saved'));
    } catch (failure) {
      setError(messageOf(failure, t));
    }
  };

  const data = counters.data;
  const format = (number: number) =>
    data ? invoiceNumberExample(data.ownerInvoiceSeries, company.ownerInvoiceNumberDigits, company.ownerInvoiceSeriesPlacement, number, year) : String(number);

  const last = (number: number, text = String(number)) => (number > 0 ? text : t('ownerSettlement.counters.none'));

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-3" data-testid={`company-counters-${company.id}`}>
      {counters.isError ? <Alert variant="danger">{messageOf(counters.error, t)}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy={counters.isPending}>
        <Field label={t('ownerSettlement.counters.year')}>
          <Select value={String(year)} onChange={(event) => setYear(Number(event.target.value))} data-testid="counters-year">
            {years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Last label={t('ownerSettlement.counters.lastSlip')} testId="counters-last-slip" value={data && last(data.slipLastNumber)} />
        <Field label={t('ownerSettlement.counters.nextSlip')} optional error={slipNext === 'invalid' ? 'ownerSettlement.errors.nextNumber' : undefined}>
          <Input inputMode="numeric" value={slip} autoComplete="off" onChange={(event) => setSlip(event.target.value)} data-testid="counters-next-slip" />
        </Field>
        <Last label={t('ownerSettlement.counters.lastInvoice')} testId="counters-last-invoice" value={data && last(data.ownerInvoiceLastNumber, format(data.ownerInvoiceLastNumber))} />
        <Field label={t('ownerSettlement.counters.nextInvoice')} optional error={invoiceNext === 'invalid' ? 'ownerSettlement.errors.nextNumber' : undefined}>
          <Input inputMode="numeric" value={invoice} autoComplete="off" onChange={(event) => setInvoice(event.target.value)} data-testid="counters-next-invoice" />
        </Field>
      </div>
      {error ? (
        <Alert variant="danger" data-testid="counters-error">
          {error}
        </Alert>
      ) : null}
      <Button type="submit" className="w-full" loading={save.isPending} disabled={!valid} data-testid="counters-save">
        {t('ownerSettlement.counters.save')}
      </Button>
    </form>
  );
}

function Last({ label, value, testId }: { label: string; value: string | undefined; testId: string }) {
  return (
    <dl className="min-w-0 space-y-1.5 text-sm">
      <dt className="font-medium">{label}</dt>
      <dd className="flex min-h-11 items-center break-words tabular-nums" data-testid={value === undefined ? undefined : testId}>
        {value ?? '…'}
      </dd>
    </dl>
  );
}
