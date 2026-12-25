import { Suspense, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { hasAccountBillingPage } from '@/lib/org-billing-admin';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAddWebhookTarget, useAgentSettings, useRemoveWebhookTarget, useSaveAgentSettings } from '@/queries/agents.queries';
import type { AgentAutonomy, AgentOrgSettings, AgentSettings, AgentWebhookTarget } from '@/types/agents.types';
import { amountInput, AUTONOMIES, guestsYes, monthName, parseAmount, webhookHost } from '../agents-model';
import { useAgentScreens } from '../agents-screens';
import { useAgentAccess } from '../use-agents-base';
import { AgentCard, FactList, Row, RowList } from './agent-parts';
import { ListLoading } from './list-states';
import { LINK_BUTTON } from './agent-looks';
import { WebhookTargetPanel } from './webhook-target-panel';

const TOGGLES = [
  { field: 'memoryEnabled', flag: 'agentMemory' },
  { field: 'improvementsEnabled', flag: 'agentImprovement' },
  { field: 'suggestionsEnabled', flag: 'automationSuggestions' },
] as const;

function SettingRow({ id, title, hint, children }: { id: string; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-(--stone-100) py-2.5 last:border-0">
      <label htmlFor={id} className="min-w-0 flex-[1_1_11.25rem] text-[15px] font-semibold">
        {title}
        <span className="mt-0.5 block text-sm font-normal text-(--stone-700)">{hint}</span>
      </label>
      {children}
    </div>
  );
}

export function RulesTab() {
  const { t } = useTranslation();
  const settings = useAgentSettings();
  if (settings.isPending) return <ListLoading testId="agent-rules-loading" />;
  if (settings.isError) return <ErrorState title={t('agents.rules.loadError')} error={settings.error} onRetry={() => void settings.refetch()} testId="agent-rules-error" />;
  return <RulesForm settings={settings.data} />;
}

type Draft = Omit<AgentOrgSettings, 'defaultMaxAmount'> & { amount: string };

function RulesForm({ settings }: { settings: AgentSettings }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { canManage } = useAgentAccess();
  const { sites: Sites } = useAgentScreens();
  const save = useSaveAgentSettings();
  const id = useId();
  const saved: Draft = {
    defaultAutonomy: settings.defaultAutonomy,
    amount: `${amountInput(settings.defaultMaxAmount, i18n.language)} €`,
    memoryEnabled: settings.memoryEnabled,
    improvementsEnabled: settings.improvementsEnabled,
    suggestionsEnabled: settings.suggestionsEnabled,
  };
  const [changes, setChanges] = useState<Partial<Draft>>({});
  const [checked, setChecked] = useState(false);
  const draft = { ...saved, ...changes };
  const amount = parseAmount(draft.amount);
  const problem = checked && amount === null;
  const toggles = TOGGLES.filter(({ flag }) => flags[flag]);
  const change = (part: Partial<Draft>) => setChanges((current) => ({ ...current, ...part }));
  const reset = () => {
    setChanges({});
    setChecked(false);
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (amount === null) {
      document.getElementById(`${id}-amount`)?.focus();
      return;
    }
    const { defaultAutonomy, memoryEnabled, improvementsEnabled, suggestionsEnabled } = draft;
    save.mutate({ defaultAutonomy, defaultMaxAmount: amount, memoryEnabled, improvementsEnabled, suggestionsEnabled }, { onSuccess: reset });
  }

  return (
    <div className="space-y-5" data-testid="agent-rules">
      {canManage ? null : <p role="note" className="rounded-lg bg-(--stone-100) px-3.5 py-3 text-sm">{t('agents.rules.readOnly')}</p>}
      <form id={`${id}-form`} onSubmit={submit} noValidate className="space-y-5">
        <AgentCard title={t('agents.rules.newFlows')}>
          <SettingRow id={`${id}-autonomy`} title={t('agents.rules.autonomy')} hint={t('agents.rules.autonomyHint')}>
            <Select id={`${id}-autonomy`} className="h-11" wrapperClassName="w-auto max-md:w-full" disabled={!canManage} value={draft.defaultAutonomy} onChange={(event) => change({ defaultAutonomy: event.target.value as AgentAutonomy })}>
              {AUTONOMIES.map((value) => <option key={value} value={value}>{t(`agents.rules.autonomyOption.${value}`)}</option>)}
            </Select>
          </SettingRow>
          <SettingRow id={`${id}-amount`} title={t('agents.rules.amount')} hint={t('agents.rules.amountHint')}>
            <div>
              <Input id={`${id}-amount`} inputMode="decimal" autoComplete="off" className="h-11 w-28" disabled={!canManage} value={draft.amount} onChange={(event) => change({ amount: event.target.value })}
                aria-invalid={problem || undefined} aria-describedby={problem ? `${id}-problem` : undefined} />
            </div>
          </SettingRow>
          {problem ? <p id={`${id}-problem`} role="alert" className="text-sm text-danger-foreground">{t('agents.question.amountProblem')}</p> : null}
        </AgentCard>
        {toggles.length > 0 ? (
          <AgentCard title={t('agents.rules.learning')}>
            {toggles.map(({ field }) => (
              <SettingRow key={field} id={`${id}-${field}`} title={t(`agents.rules.${field}`)} hint={t(`agents.rules.${field}Hint`)}>
                <span className="grid size-11 place-items-center -me-2.5">
                  <input id={`${id}-${field}`} type="checkbox" disabled={!canManage} checked={draft[field]} onChange={(event) => change({ [field]: event.target.checked })}
                    className="size-[22px] accent-(--ink-700) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
                </span>
              </SettingRow>
            ))}
          </AgentCard>
        ) : null}
      </form>
      {flags.agentWebhooks ? <WebhookTargets targets={settings.webhookTargets} canManage={canManage} /> : null}
      {Sites ? <Suspense fallback={<ListLoading testId="agent-sites-loading" />}><Sites /></Suspense> : null}
      <CreditCard credit={settings.credit} />
      {canManage ? (
        <div className="flex justify-end gap-3 max-md:*:flex-1">
          <Button type="button" variant="outline" className="min-h-11" disabled={save.isPending} onClick={reset}>{t('agents.cancel')}</Button>
          <Button type="submit" form={`${id}-form`} className="min-h-11" loading={save.isPending}>{t('agents.save')}</Button>
        </div>
      ) : null}
    </div>
  );
}

function CreditCard({ credit }: { credit: AgentSettings['credit'] }) {
  const { t, i18n } = useTranslation();
  const { contexts } = useWorkspace();
  // `useGrouping: 'always'`: without it Italian writes 5000 and 10.000 in the same column.
  const number = new Intl.NumberFormat(i18n.language, { useGrouping: 'always' });
  const tokens = (count: number) => t('agents.credit.tokens', { value: number.format(count) });
  return (
    <AgentCard title={t('agents.credit.title')} testId="agent-credit">
      <FactList facts={[
        { term: t('agents.credit.agents'), value: tokens(credit.agents) },
        { term: t('agents.credit.updates'), value: tokens(credit.updates) },
        { term: t('agents.credit.usedIn', { month: monthName(i18n.language) }), value: t('agents.credit.usedOf', { used: number.format(credit.used), included: number.format(credit.included) }) },
      ]} />
      {hasAccountBillingPage(contexts) ? <Link to={ACCOUNT_BILLING_PATH} className={`${LINK_BUTTON} mt-1`}>{t('agents.credit.subscription')}</Link> : null}
    </AgentCard>
  );
}

function WebhookTargets({ targets, canManage }: { targets: readonly AgentWebhookTarget[]; canManage: boolean }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const add = useAddWebhookTarget();
  const remove = useRemoveWebhookTarget();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const [toRemove, setToRemove] = useState<AgentWebhookTarget | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  const open = targets.find((target) => target.id === seen);
  const host = webhookHost(text);
  const known = targets.some((target) => target.host === host);
  const problem = checked && (host === null ? 'agents.webhook.hostProblem' : known ? 'agents.webhook.hostKnown' : null);

  const close = () => {
    setAdding(false);
    setText('');
    setChecked(false);
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (host !== null && !known) add.mutate(text.trim(), { onSuccess: close });
  }

  return (
    <AgentCard title={t('agents.webhook.targets')} testId="agent-webhook-targets">
      {targets.length > 0 ? (
        <RowList className="border-b border-(--stone-100) pb-3">
          {targets.map((target) => (
            <Row
              key={target.id}
              title={target.host}
              detail={[
                target.confirmedAt ? t('agents.webhook.confirmedOn', { date: formatRomeDateTime(target.confirmedAt, i18n.language, { day: 'numeric', month: 'long' }) }) : t('agents.webhook.waitsConfirmation'),
                ...(guestsYes(target) ? [t('agents.webhook.withGuests')] : []),
              ].join(' · ')}
              end={canManage ? (
                <span className="flex gap-2 max-md:flex-col">
                  <Button type="button" variant={target.confirmedAt ? 'outline' : 'default'} className="min-h-11 px-3 text-[13px]" aria-haspopup="dialog" aria-label={t(target.confirmedAt ? 'agents.webhook.seeHost' : 'agents.webhook.confirmHost', { host: target.host })} onClick={() => setSeen(target.id)}>
                    {t(target.confirmedAt ? 'agents.question.see' : 'agents.webhook.confirm')}
                  </Button>
                  <Button type="button" variant="outline" className="min-h-11 px-3 text-[13px]" aria-label={t('agents.webhook.removeHost', { host: target.host })} onClick={() => setToRemove(target)}>{t('agents.webhook.remove')}</Button>
                </span>
              ) : undefined}
            />
          ))}
        </RowList>
      ) : <p className="text-sm text-(--stone-700)">{t('agents.webhook.none')}</p>}
      {targets.length > 0 ? <p className="mt-3 text-sm text-(--stone-700)">{t('agents.webhook.guestsRule')}</p> : null}
      {!canManage ? null : adding ? (
        <form onSubmit={submit} noValidate className="mt-3">
          <label htmlFor={id} className="text-sm font-semibold">{t('agents.webhook.newHost')}</label>
          <p id={`${id}-hint`} className="text-sm text-(--stone-700)">{t('agents.webhook.newHostHint')}</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Input id={id} autoFocus inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} className="h-11 min-w-0 flex-[1_1_14rem]" value={text} onChange={(event) => setText(event.target.value)}
              aria-invalid={Boolean(problem) || undefined} aria-describedby={problem ? `${id}-problem` : `${id}-hint`} />
            <Button type="submit" className="min-h-11" loading={add.isPending}>{t('agents.webhook.add')}</Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={add.isPending} onClick={close}>{t('agents.cancel')}</Button>
          </div>
          {problem ? <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-danger-foreground">{t(problem)}</p> : null}
        </form>
      ) : (
        <button type="button" className={`${LINK_BUTTON} mt-1`} onClick={() => setAdding(true)} data-testid="agent-webhook-add">{t('agents.webhook.addTarget')}</button>
      )}
      <ConfirmationDialog
        open={toRemove !== null}
        onOpenChange={(open) => { if (!open) setToRemove(null); }}
        title={t('agents.webhook.removeTitle', { host: toRemove?.host })}
        description={t('agents.webhook.removeText')}
        confirmLabel={t('agents.webhook.remove')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={async () => { if (toRemove) await remove.mutateAsync(toRemove.id); }}
      />
      {open ? <WebhookTargetPanel key={open.id} target={open} onClose={() => setSeen(null)} /> : null}
    </AgentCard>
  );
}
