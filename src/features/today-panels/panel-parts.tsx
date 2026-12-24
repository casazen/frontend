import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { ChoiceCard, ChoiceGroup, type ChoiceCardProps, type ChoiceGroupProps } from '@/components/ui/choice-card';
import { ChoiceLookContext } from '@/components/ui/choice-look';
import { cn } from '@/lib/utils';

export const PANEL_SELECT = 'h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50';

/** `warn` says why the work is here (a refusal, a missing thing); the plain one gives a fact. */
export function PanelNote({ tone = 'info', children, testId }: { tone?: 'info' | 'warn'; children: ReactNode; testId?: string }) {
  const Icon = tone === 'warn' ? AlertTriangle : Info;
  return (
    <div data-testid={testId} className={cn('flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm', tone === 'warn' ? 'border border-danger-border bg-danger-soft text-danger-foreground' : 'bg-muted')}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><div className="min-w-0 wrap-anywhere">{children}</div>
    </div>
  );
}

export interface PanelFact {
  label: string;
  value: ReactNode;
}

export function PanelFacts({ facts }: { facts: readonly (PanelFact | false | null | undefined)[] }) {
  const shown = facts.filter((fact): fact is PanelFact => Boolean(fact) && Boolean((fact as PanelFact).value));
  return shown.length === 0 ? null : (
    <dl className="space-y-1.5 text-sm">
      {shown.map((fact) => (
        <div key={fact.label} className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">{fact.label}</dt>
          <dd className="min-w-0 text-right font-semibold wrap-anywhere">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PanelAmount({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <p className="text-[1.75rem] leading-tight font-semibold tabular-nums">{children}</p>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Radios or checkboxes as rows. `needed` keeps the cursor and the outline on the question until it has an answer. */
export function PanelChoices({ needed, ...group }: ChoiceGroupProps & { needed?: boolean }) {
  return (
    <ChoiceLookContext.Provider value="row">
      <div data-panel-needed={needed ? '' : undefined}><ChoiceGroup minCardWidth={30} {...group} /></div>
    </ChoiceLookContext.Provider>
  );
}

export function PanelCheck({ needed, ...choice }: Omit<ChoiceCardProps, 'type'> & { needed?: boolean }) {
  return (
    <ChoiceLookContext.Provider value="row">
      <div data-panel-needed={needed ? '' : undefined}><ChoiceCard type="checkbox" {...choice} /></div>
    </ChoiceLookContext.Provider>
  );
}
