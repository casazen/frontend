import { cn } from '@/lib/utils';

export type MoneySplitTone = 'blocked' | 'held' | 'refunded' | 'supplier' | 'guarantee';

export interface MoneySplitPart {
  tone: MoneySplitTone;
  label: string;
  cents: number;
}

const TONES: Record<MoneySplitTone, string> = {
  blocked: 'bg-[repeating-linear-gradient(45deg,var(--color-warning)_0_6px,var(--color-warning-soft)_6px_12px)]',
  held: 'bg-[color:var(--color-warning)]',
  refunded: 'bg-[color:var(--color-info)]',
  supplier: 'bg-[color:var(--color-success)]',
  guarantee: 'bg-primary',
};

interface MoneySplitProps {
  title: string;
  totalLabel: string;
  parts: readonly MoneySplitPart[];
  money: (cents: number) => string;
  testId?: string;
}

export function MoneySplit({ title, totalLabel, parts, money, testId = 'money-split' }: MoneySplitProps) {
  const total = parts.reduce((sum, part) => sum + part.cents, 0);
  if (total <= 0) return null;
  const filled = parts.filter((part) => part.cents > 0);
  return (
    <section className="space-y-2 text-sm" data-testid={testId}>
      <h3 className="font-semibold">{title}</h3>
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {filled.map((part) => (
          <span key={part.tone} className={TONES[part.tone]} style={{ flex: `${part.cents} 1 0` }} />
        ))}
      </div>
      <dl className="space-y-1">
        {parts.map((part) => (
          <div key={part.tone} className="flex items-baseline gap-2" data-testid={`${testId}-${part.tone}`}>
            <span aria-hidden="true" className={cn('size-3 shrink-0 self-center rounded-sm', part.cents > 0 ? TONES[part.tone] : 'border border-border')} />
            <dt className={cn('min-w-0 flex-1', part.cents === 0 && 'text-muted-foreground')}>{part.label}</dt>
            <dd className={cn('whitespace-nowrap font-medium tabular-nums', part.cents === 0 && 'font-normal text-muted-foreground')}>{money(part.cents)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-2 border-t border-border pt-1 font-semibold">
          <dt>{totalLabel}</dt>
          <dd className="whitespace-nowrap tabular-nums">{money(total)}</dd>
        </div>
      </dl>
    </section>
  );
}
