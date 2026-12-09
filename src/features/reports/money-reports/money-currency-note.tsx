import { useTranslation } from 'react-i18next';
import { CurrencyScopeNote } from '@/components/finance/currency-choice';
import { offersCurrencyChoice } from '@/components/finance/currency-scope';

interface MoneyCurrencyNoteProps {
  report: { currency?: string; currencies?: string[] };
  cuts?: 'all' | 'collections';
  testId: string;
}

export function MoneyCurrencyNote({ report, cuts = 'all', testId }: MoneyCurrencyNoteProps) {
  const { t } = useTranslation();

  // A server from before the one-currency rule sends no currency and adds up the homes of every currency.
  if (!report.currency) {
    return (
      <p className="text-sm text-foreground/70" data-testid={testId}>
        {t('reports.money.currencyNote')}
      </p>
    );
  }
  if (!offersCurrencyChoice(report.currencies)) return null;
  if (cuts === 'all') return <CurrencyScopeNote currency={report.currency} scope="all" testId={testId} />;
  return (
    <p className="text-sm text-foreground/70" data-testid={testId}>
      {t('reports.collections.currencyNote', { currency: report.currency })}
    </p>
  );
}
