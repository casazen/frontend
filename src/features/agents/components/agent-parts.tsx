import type { ReactNode } from 'react';
import { Check, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import { cn } from '@/lib/utils';
import type { AgentFlowStatus, AgentFlowSummary, AgentRunSummary } from '@/types/agents.types';
import { FLOW_STATUS_TONE, RUN_STATUS_TONE, flowChips, isLeftToYou, type AgentChipKind } from '../agents-model';
import { AGENT_PILL_CLASS, kindLook, topicLook } from './agent-looks';

export function KindChip({ kind, count = 1, label, className }: { kind: AgentChipKind; count?: number; label?: string; className?: string }) {
  const { t } = useTranslation();
  const { icon: Icon, tone } = kindLook(kind);
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[13px] font-semibold leading-normal', tone, className)} data-kind={kind}>
      <Icon aria-hidden="true" className="size-[15px] shrink-0" />
      {label ?? t(`agents.kind.${kind}`, { count })}
    </span>
  );
}

export function KindChips({ stepKinds, className }: { stepKinds: AgentFlowSummary['stepKinds']; className?: string }) {
  return (
    <span className={cn('flex flex-wrap gap-1.5', className)}>
      {flowChips(stepKinds).map(({ kind, count }) => <KindChip key={kind} kind={kind} count={count} />)}
    </span>
  );
}

export function FlowStatusPill({ status, className }: { status: AgentFlowStatus; className?: string }) {
  const { t } = useTranslation();
  return <StatusPill tone={FLOW_STATUS_TONE[status]} className={cn(AGENT_PILL_CLASS, className)}>{t(`agents.flowStatus.${status}`)}</StatusPill>;
}

/** A routine has no goal to reach: when it is over it was simply done. */
export function RunStatusPill({ run, managesFlow, routine = false, className }: { run: Pick<AgentRunSummary, 'status' | 'assignee'>; managesFlow: boolean; routine?: boolean; className?: string }) {
  const { t } = useTranslation();
  const { status } = run;
  const label = routine && status === 'done' ? 'routineDone' : status === 'handedOver' && !isLeftToYou(run, managesFlow) ? 'handedOverOthers' : status;
  return <StatusPill tone={RUN_STATUS_TONE[status]} className={cn(AGENT_PILL_CLASS, className)}>{t(`agents.runStatus.${label}`)}</StatusPill>;
}

export function AgentCard({ title, titleId, action, className, children, testId }: {
  title?: string;
  titleId?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <section aria-label={titleId ? undefined : title} aria-labelledby={titleId} data-testid={testId} className={cn('min-w-0 rounded-lg border bg-card px-5 py-4.5 max-md:p-3.5', className)}>
      {title ? (
        <div className="mb-3.5 flex flex-wrap items-center gap-3">
          <h2 id={titleId} className="min-w-0 flex-1 font-sans text-[17px] font-semibold tracking-normal wrap-anywhere">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Names on the left, values on the right: the facts of a flow, of a job, of the credit. */
export function FactList({ facts, className }: { facts: readonly { term: ReactNode; value: ReactNode; key?: string }[]; className?: string }) {
  return (
    <dl className={cn('space-y-2.5 text-sm', className)}>
      {facts.map(({ term, value, key }, index) => (
        <div key={key ?? index} className="flex items-baseline justify-between gap-4">
          <dt className="min-w-0 text-(--stone-700) wrap-anywhere">{term}</dt>
          <dd className="min-w-0 text-right font-semibold wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul role="list" className={cn('divide-y divide-(--stone-100)', className)}>{children}</ul>;
}

export function Row({ title, detail, end }: { title: ReactNode; detail?: ReactNode; end?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-[1_1_9rem]">
        <p className="text-[15px] font-semibold wrap-anywhere">{title}</p>
        {detail ? <p className="mt-0.5 text-[13px] text-(--stone-700) wrap-anywhere">{detail}</p> : null}
      </div>
      {end}
    </li>
  );
}

export type CheckState = boolean | null;

/** A list of cases, or the checks of a goal: done, not done, not known yet. The state is also said in words. */
export function CheckList({ items }: { items: readonly { key: string; label: string; ok: CheckState }[] }) {
  const { t } = useTranslation();
  return (
    <ul role="list" className="space-y-3">
      {items.map(({ key, label, ok }) => (
        <li key={key} className={cn('flex items-center gap-2.5 text-sm font-medium', ok !== true && 'text-(--stone-700)')}>
          <span aria-hidden="true" className={cn('grid size-6 shrink-0 place-items-center rounded-full border-2', ok ? 'border-success-foreground bg-success-foreground text-white' : ok === false ? 'border-danger-border' : 'border-(--stone-300)')}>
            {ok ? <Check className="size-3.5" strokeWidth={3} /> : null}
          </span>
          <span className="min-w-0 wrap-anywhere">
            {label}
            <span className="sr-only">{`, ${t(ok ? 'agents.check.yes' : ok === false ? 'agents.check.no' : 'agents.check.waiting')}`}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The cases that always hold (what starts a flow, what makes it ask): ticked, with nothing to wait for. */
export function PlainList({ items }: { items: readonly string[] }) {
  return (
    <ul role="list" className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-center gap-2.5 text-sm font-medium">
          <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-success-foreground text-white"><Check className="size-3.5" strokeWidth={3} /></span>
          <span className="min-w-0 wrap-anywhere">{item}</span>
        </li>
      ))}
    </ul>
  );
}

const NODE_TONES = {
  when: 'bg-[#e4edfd] text-[#1f4fa8]',
  only: 'bg-[#fdf0d8] text-[#8a4b05]',
  does: 'bg-(--ametista-700) text-white',
} as const;

export interface FlowNode {
  tone: keyof typeof NODE_TONES;
  icon: LucideIcon;
  title: string;
  content: ReactNode;
}

/** The steps of a routine or of a script, one under the other, on a line. */
export function NodeFlow({ nodes }: { nodes: readonly FlowNode[] }) {
  return (
    <ol role="list" className="space-y-0">
      {nodes.map(({ tone, icon: Icon, title, content }, index) => (
        <li key={index} className={cn('relative flex gap-3.5 pb-7 last:pb-0', index < nodes.length - 1 && "before:absolute before:bottom-0 before:left-[19px] before:top-10 before:w-0.5 before:bg-(--ametista-200) before:content-['']")}>
          <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-full', NODE_TONES[tone])}><Icon className="size-[18px]" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-(--stone-700)">{title}</p>
            <div className={cn('mt-2.5 text-[15px] font-medium wrap-anywhere', tone === 'does' && 'font-semibold')}>{content}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function TopicTile({ code }: { code: string }) {
  const { icon: Icon, tone } = topicLook(code);
  return <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-md max-md:hidden', tone)}><Icon className="size-[18px]" /></span>;
}
