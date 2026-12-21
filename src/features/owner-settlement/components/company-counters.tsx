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

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-3 rounded-lg border border-border p-3" data-testid={`company-counters-${company.id}`}>
      <div className="flex flex-wrap items-end gap-3">
        <h4 className="min-w-0 flex-1 text-sm font-semibold">{t('ownerSettlement.counters.title')}</h4>
        <Field label={t('ownerSettlement.counters.year')} className="w-32">
          <Select size="sm" value={String(year)} onChange={(event) => setYear(Number(event.target.value))} data-testid="counters-year">
            {years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {counters.isPending ? (
        <p role="status" className="text-sm text-foreground/70">
          {t('ownerSettlement.counters.loading')}
        </p>
      ) : counters.isError || !data ? (
        <Alert variant="danger">{messageOf(counters.error, t)}</Alert>
      ) : (
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-foreground/70">{t('ownerSettlement.counters.lastSlip')}</dt>
            <dd className="font-medium tabular-nums" data-testid="counters-last-slip">
              {data.slipLastNumber > 0 ? data.slipLastNumber : t('ownerSettlement.counters.none')}
            </dd>
          </div>
          <div>
            <dt className="text-foreground/70">{t('ownerSettlement.counters.lastInvoice')}</dt>
            <dd className="font-medium tabular-nums" data-testid="counters-last-invoice">
              {data.ownerInvoiceLastNumber > 0 ? format(data.ownerInvoiceLastNumber) : t('ownerSettlement.counters.none')}
            </dd>
          </div>
        </dl>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('ownerSettlement.counters.nextSlip')} optional error={slipNext === 'invalid' ? 'ownerSettlement.errors.nextNumber' : undefined}>
          <Input inputMode="numeric" value={slip} autoComplete="off" onChange={(event) => setSlip(event.target.value)} data-testid="counters-next-slip" />
        </Field>
        <Field label={t('ownerSettlement.counters.nextInvoice')} optional error={invoiceNext === 'invalid' ? 'ownerSettlement.errors.nextNumber' : undefined}>
          <Input inputMode="numeric" value={invoice} autoComplete="off" onChange={(event) => setInvoice(event.target.value)} data-testid="counters-next-invoice" />
        </Field>
      </div>
      <p className="break-words text-sm text-foreground/70">{t('ownerSettlement.counters.hint')}</p>
      {error ? (
        <Alert variant="danger" data-testid="counters-error">
          {error}
        </Alert>
      ) : null}
      <Button type="submit" size="sm" variant="outline" loading={save.isPending} disabled={!valid} data-testid="counters-save">
        {t('ownerSettlement.counters.save')}
      </Button>
    </form>
  );
}
