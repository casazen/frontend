import { useTranslation } from 'react-i18next';
import { Select, type SelectProps } from '@/components/ui/select';

interface CurrencySelectProps extends Omit<SelectProps, 'value' | 'onChange' | 'children'> {
  currencies: readonly string[];
  value: string;
  onValueChange: (currency: string) => void;
}

export function CurrencySelect({ currencies, value, onValueChange, ...props }: CurrencySelectProps) {
  return (
    <Select value={value} onChange={(event) => onValueChange(event.target.value)} {...props}>
      {currencies.map((code) => (
        <option key={code} value={code}>
          {code}
        </option>
      ))}
    </Select>
  );
}

export function CurrencyScopeNote({ currency, scope, testId }: { currency: string; scope: 'all' | 'money'; testId: string }) {
  const { t } = useTranslation();
  return (
    <p className="text-sm text-foreground/70" data-testid={testId}>
      {t(scope === 'all' ? 'finance.currency.noteAll' : 'finance.currency.noteMoney', { currency })}
    </p>
  );
}
