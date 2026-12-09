import { useTranslation } from 'react-i18next';
import { todayInRome } from '@/lib/stay-dates';
import type { InvoiceSeriesPlacement } from '@/types';
import { invoiceNumberExample } from '../settlement-model';

const EXAMPLE_NUMBER = 7508;

export function NumberingExample({ series, digits, placement, number = EXAMPLE_NUMBER }: { series: string | null; digits: number; placement: InvoiceSeriesPlacement; number?: number }) {
  const { t } = useTranslation();
  const year = Number(todayInRome().slice(0, 4));
  return (
    <p className="break-words text-sm text-foreground/70" aria-live="polite" data-testid="numbering-example">
      {t('ownerSettlement.companies.example')}{' '}
      <code className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-foreground">{invoiceNumberExample(series, digits, placement, number, year)}</code>
    </p>
  );
}
