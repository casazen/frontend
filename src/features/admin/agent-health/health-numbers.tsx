import { ArrowDown, ArrowUp, CircleCheck, Clock, TriangleAlert, User, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { AgentHealthTotals } from '@/types/agent-health.types';
import { percentOf } from './health-model';
import { useHealthWords } from './use-health-words';

type Outcome = 'alone' | 'withPerson' | 'failed' | 'stuck';

const OUTCOMES: { key: Outcome; icon: LucideIcon; iconTone: string; moreIs?: 'good' | 'bad' }[] = [
  { key: 'alone', icon: CircleCheck, iconTone: 'text-success-foreground', moreIs: 'good' },
  { key: 'withPerson', icon: User, iconTone: 'text-info-foreground' },
  { key: 'failed', icon: TriangleAlert, iconTone: 'text-danger-foreground', moreIs: 'bad' },
  { key: 'stuck', icon: Clock, iconTone: 'text-warning-foreground', moreIs: 'bad' },
];

export function HealthNumbers({ totals, previous }: { totals: AgentHealthTotals; previous: AgentHealthTotals }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  return (
    <ul role="list" className="grid grid-cols-2 gap-2 md:gap-3.5 lg:grid-cols-4" data-testid="agent-health-numbers">
      {OUTCOMES.map(({ key, icon: Icon, iconTone, moreIs }) => {
        const share = percentOf(totals[key], totals.runs);
        const change = totals[key] - previous[key];
        const good = moreIs && change !== 0 ? (change > 0) === (moreIs === 'good') : null;
        const Arrow = change > 0 ? ArrowUp : ArrowDown;
        return (
          <li key={key} className="min-w-0 rounded-lg border bg-card px-4 py-3.5 max-md:px-3 max-md:py-2.5" data-outcome={key}>
            <p className="flex items-start gap-2 text-sm font-semibold max-md:text-[13px]"><Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', iconTone)} />{t(`agents.health.outcome.${key}`)}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-(--ink-900)">
              <span className="text-[30px] font-bold leading-tight tabular-nums max-md:text-2xl">{words.number(totals[key])}</span>
              {share === null ? null : <span className="text-[15px] text-(--stone-700) tabular-nums max-md:text-[13px]">{words.percent(share)}</span>}
            </p>
            <p className={cn('mt-0.5 flex items-center gap-1 text-[13px] font-semibold', good === null ? 'text-(--stone-700)' : good ? 'text-success-foreground' : 'text-danger-foreground')}>
              {change === 0 ? t('agents.health.change.same') : (
                <><Arrow aria-hidden="true" className="size-3.5 shrink-0" />{t(change > 0 ? 'agents.health.change.more' : 'agents.health.change.fewer', { number: words.number(Math.abs(change)) })}</>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function HealthFacts({ totals, previous }: { totals: AgentHealthTotals; previous: AgentHealthTotals }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const before = (value: number) => t('agents.health.facts.before', { number: words.number(value) });
  const facts = [
    ['runs', words.number(totals.runs), t('agents.health.facts.running', { count: totals.running, number: words.number(totals.running) })],
    ['time', words.minutes(totals.medianMinutes, 'long'), t('agents.health.facts.timeHint')],
    ['decisions', words.number(totals.aiDecisions), before(previous.aiDecisions)],
    ['tokens', words.number(totals.tokens), before(previous.tokens)],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4" data-testid="agent-health-facts">
      {facts.map(([key, value, detail]) => (
        <div key={key} className="min-w-0 bg-card px-4 py-3 max-md:px-3">
          <dt className="text-[13px] text-(--stone-700)">{t(`agents.health.facts.${key}`)}</dt>
          <dd>
            <span className="block text-lg font-bold leading-snug text-(--ink-900) tabular-nums">{value}</span>
            <span className="block text-[13px] text-(--stone-700)">{detail}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
