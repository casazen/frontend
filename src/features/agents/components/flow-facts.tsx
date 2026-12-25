import { useState } from 'react';
import { CalendarDays, Code, ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAgentSettings, useRestoreAgentFlow } from '@/queries/agents.queries';
import type { AgentFlowDetail, AgentFlowVersion } from '@/types/agents.types';
import { askText, autonomyRows, caseOf, guestsYes, hasAgents, scriptParts, tokenCount } from '../agents-model';
import { AgentCard, FactList, KindChip, NodeFlow, PlainList, Row, RowList } from './agent-parts';
import { AGENT_PILL_CLASS } from './agent-looks';
import { useAgentText } from '../use-agent-text';

export function GoalCard({ goal }: { goal: string }) {
  const { t } = useTranslation();
  return (
    <AgentCard title={t('agents.flow.goal')}>
      <p className="text-xl font-semibold leading-snug wrap-anywhere max-md:text-lg">{goal}</p>
    </AgentCard>
  );
}

export function StatsCard({ flow }: { flow: AgentFlowDetail }) {
  const { t, i18n } = useTranslation();
  const { done30d, total30d, askedYou30d, tokensPerCase, tokensThisMonth } = flow.stats;
  const spent = [
    { term: t('agents.stats.tokensPerCase'), value: tokensPerCase },
    { term: t('agents.stats.tokensThisMonth'), value: tokensThisMonth },
  ].flatMap(({ term, value }) => (value == null ? [] : [{ term, value: tokenCount(value, i18n.language) }]));
  const numbers = [
    { value: total30d > 0 ? t('agents.stats.of', { done: done30d, total: total30d }) : '0', label: t('agents.stats.succeeded', { count: total30d }) },
    // Fixed steps never have a doubt to ask about: what counts for them is how many times something went wrong.
    hasAgents(flow.stepKinds)
      ? { value: String(askedYou30d), label: t('agents.stats.askedYou', { count: askedYou30d }) }
      : { value: String(Math.max(total30d - done30d, 0)), label: t('agents.stats.errors', { count: total30d - done30d }) },
  ];
  return (
    <AgentCard title={t('agents.stats.title')} testId="agent-stats">
      <dl className="grid grid-cols-2 gap-4">
        {numbers.map(({ value, label }) => (
          <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="text-[13px] text-(--stone-700)">{label}</dt>
            <dd className="text-[26px] font-semibold leading-tight tabular-nums text-(--ink-800)">{value}</dd>
          </div>
        ))}
      </dl>
      {flow.usesAi && spent.length > 0 ? <FactList facts={spent} className="mt-3.5" /> : null}
    </AgentCard>
  );
}

export function StartAndAskCards({ flow }: { flow: AgentFlowDetail }) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const starts = [...(flow.trigger ? [flow.trigger.label] : []), ...(flow.trigger?.kind === 'request' || caseOf(flow.definition) === null ? [] : [t('agents.flow.whenYouAsk')])];
  const codes = flow.asks.length === 0 && flow.stepKinds.some(({ kind }) => kind === 'confirm') ? ['confirm.step'] : flow.asks;
  const asks = [...new Set(codes.map((ask) => say(askText(ask, flow.limits, i18n.language))))];
  return (
    <div className="grid gap-5 max-md:gap-3.5 lg:grid-cols-2">
      <AgentCard title={t('agents.flow.whenItStarts')}><PlainList items={starts} /></AgentCard>
      <AgentCard title={t('agents.flow.whenItAsks')}>
        {asks.length > 0 ? <PlainList items={asks} /> : <p className="text-sm text-(--stone-700)">{t('agents.asks.never')}</p>}
      </AgentCard>
    </div>
  );
}

export function AutonomyCard({ flow }: { flow: AgentFlowDetail }) {
  const { t, i18n } = useTranslation();
  return (
    <AgentCard title={t('agents.autonomy.title')} testId="agent-autonomy">
      <FactList facts={autonomyRows(flow, i18n.language).map(({ action, freedom, amount }) => ({ key: action, term: t(`agents.autonomy.action.${action}`, { amount }), value: t(`agents.autonomy.freedom.${freedom}`) }))} />
    </AgentCard>
  );
}

export function ScriptCards({ flow }: { flow: AgentFlowDetail }) {
  const { t } = useTranslation();
  const icons = [CalendarDays, ListChecks, Code];
  const tones = ['when', 'only', 'does'] as const;
  return flow.scripts.map((script) => {
    const parts = scriptParts(script.explanation);
    const title = flow.steps.find((step) => step.key === script.stepKey)?.title ?? t('agents.kind.script');
    return (
      <section key={script.stepKey} aria-label={title} className="rounded-lg border bg-card px-5 py-4.5 max-md:p-3.5">
        <KindChip kind="script" />
        <h2 className="mb-3.5 mt-3 font-sans text-[17px] font-semibold tracking-normal wrap-anywhere">{title}</h2>
        {parts.length > 0
          ? <NodeFlow nodes={parts.map((part, index) => { const look = index === parts.length - 1 ? 2 : Math.min(index, 1); return { tone: tones[look], icon: icons[look], title: part.title, content: part.text }; })} />
          : <p className="whitespace-pre-line text-[15px] wrap-anywhere">{script.explanation}</p>}
      </section>
    );
  });
}

export function ScriptFacts({ flow }: { flow: AgentFlowDetail }) {
  const { t } = useTranslation();
  if (flow.scripts.length === 0) return null;
  const all = (pick: 'reads' | 'changes') => [...new Set(flow.scripts.flatMap((script) => script[pick]))].join(', ') || t('agents.script.nothing');
  const author = flow.versions.find((version) => version.active)?.author;
  return (
    <AgentCard title={t('agents.kind.script')}>
      <FactList facts={[
        ...(author ? [{ term: t('agents.script.writtenBy'), value: author }] : []),
        { term: t('agents.script.reads'), value: all('reads') },
        { term: t('agents.script.changes'), value: all('changes') },
        { term: t('agents.script.credit'), value: t(flow.usesAi ? 'agents.script.creditUsed' : 'agents.script.creditNotUsed') },
      ]} />
    </AgentCard>
  );
}

export function WebhookFacts({ flow }: { flow: AgentFlowDetail }) {
  const { t } = useTranslation();
  const settings = useAgentSettings(flow.webhooks.some(({ includesGuests }) => includesGuests));
  // Wanted is not allowed: until an administrator says yes to them too, they are taken out of what leaves.
  const guestsOf = ({ host, includesGuests }: AgentFlowDetail['webhooks'][number]) => {
    if (!includesGuests) return 'guestsNone';
    if (!settings.data) return null;
    return guestsYes(settings.data.webhookTargets.find((target) => target.host === host)) ? 'guestsIncluded' : 'guestsWaiting';
  };
  return flow.webhooks.map((webhook) => {
    const guests = guestsOf(webhook);
    return (
      <AgentCard key={webhook.stepKey} title={t('agents.kind.webhook')}>
        <FactList facts={[
          { term: t('agents.webhook.sendsTo'), value: webhook.host },
          ...(guests ? [{ term: t('agents.webhook.guests'), value: t(`agents.webhook.${guests}`) }] : []),
          { term: t('agents.webhook.address'), value: t(webhook.confirmed ? 'agents.webhook.confirmed' : 'agents.webhook.toConfirm') },
        ]} />
      </AgentCard>
    );
  });
}

export function VersionsCard({ flow }: { flow: AgentFlowDetail }) {
  const { t, i18n } = useTranslation();
  const restore = useRestoreAgentFlow();
  const [asked, setAsked] = useState<AgentFlowVersion | null>(null);
  const versions = [...flow.versions].sort((a, b) => b.number - a.number);
  if (versions.length < 2) return null;
  const day = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long' });
  return (
    <AgentCard title={t('agents.versions.title')} testId="agent-versions">
      <RowList>
        {versions.map((version) => (
          <Row
            key={version.number}
            title={t('agents.versions.number', { number: version.number })}
            detail={[version.reason ?? (version.author ? t('agents.versions.by', { name: version.author }) : null), day(version.createdAt)].filter(Boolean).join(' · ')}
            end={version.active
              ? <StatusPill tone="success" className={AGENT_PILL_CLASS}>{t('agents.versions.active')}</StatusPill>
              : flow.canEdit && version.canRestore
                ? <Button type="button" variant="outline" className="min-h-11 px-3 text-[13px]" aria-label={t('agents.versions.restoreNumber', { number: version.number })} disabled={restore.isPending} onClick={() => setAsked(version)}>{t('agents.versions.restore')}</Button>
                : undefined}
          />
        ))}
      </RowList>
      <ConfirmationDialog
        open={asked !== null}
        onOpenChange={(open) => { if (!open) setAsked(null); }}
        title={t('agents.versions.confirmTitle', { number: asked?.number })}
        description={t('agents.versions.confirmText')}
        confirmLabel={t('agents.versions.restore')}
        isLoading={restore.isPending}
        onConfirm={async () => { if (asked) await restore.mutateAsync({ id: flow.id, version: asked.number }); }}
      />
    </AgentCard>
  );
}
