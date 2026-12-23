import { cn } from '@/lib/utils';

export type MoneySplitTone = 'blocked' | 'held' | 'refunded' | 'supplier' | 'guarantee';

export interface MoneySplitPart {
  tone: MoneySplitTone;
  label: string;
  cents: number;
}

const TONES: Record<MoneySplitTone, string> = {
  blocked: 'bg-[repeating-linear-gradient(135deg,#d98a0b_0_4px,#fbe4b5_4px_8px)]',
  held: 'bg-warning',
  refunded: 'bg-[#2f62c4]',
  supplier: 'bg-(--salvia-600)',
  guarantee: 'bg-(--ametista-600)',
};

interface MoneySplitProps {
  title: string;
  totalLabel: string;
  parts: readonly MoneySplitPart[];
  money: (cents: number) => string;
  testId?: string;
}

/** Where every cent of a payment is: one bar and one line per part. What went to nobody comes last, so that the bar and the list read in the same order. */
export function MoneySplit({ title, totalLabel, parts, money, testId = 'money-split' }: MoneySplitProps) {
  const total = parts.reduce((sum, part) => sum + part.cents, 0);
  if (total <= 0) return null;
  const filled = parts.filter((part) => part.cents > 0);
  const shown = [...filled, ...parts.filter((part) => part.cents === 0)];
  return (
    <section className="space-y-2 text-sm" data-testid={testId}>
      <h3 className="font-semibold">{title}</h3>
      <div aria-hidden="true" className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
        {filled.map((part) => (
          <span key={part.tone} className={TONES[part.tone]} style={{ flex: `${part.cents} 1 0` }} />
        ))}
      </div>
      <dl className="grid gap-y-1">
        {shown.map((part) => (
          <div key={part.tone} className={cn('flex items-baseline gap-2.5', part.cents === 0 && 'text-muted-foreground')} data-testid={`${testId}-${part.tone}`}>
            <span aria-hidden="true" className={cn('size-3 shrink-0 self-center rounded-[3px]', part.cents > 0 ? TONES[part.tone] : 'border border-border-strong')} />
            <dt className={cn('min-w-0 flex-1', part.cents === 0 && 'font-medium')}>{part.label}</dt>
            <dd className={cn('whitespace-nowrap tabular-nums', part.cents > 0 && 'font-semibold')}>{money(part.cents)}</dd>
          </div>
        ))}
        <div className="ms-5.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 pt-1 font-semibold">
          <dt className="border-t pt-1">{totalLabel}</dt>
          <dd className="whitespace-nowrap border-t pt-1 text-right tabular-nums">{money(total)}</dd>
        </div>
      </dl>
    </section>
  );
}
