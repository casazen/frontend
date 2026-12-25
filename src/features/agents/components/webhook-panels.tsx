import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAddWebhookTarget, useAgentSettings, useAgentWebhook, useConfirmWebhookTarget, useNewAgentWebhookKey, useRemoveAgentWebhookKey } from '@/queries/agents.queries';
import type { AgentFlowDetail, AgentFlowWebhook } from '@/types/agents.types';
import { momentText, webhookFields, webhookHost } from '../agents-model';
import { useAgentAccess } from '../use-agents-base';
import { useAgentText } from '../use-agent-text';
import { LINK_BUTTON } from './agent-looks';
import { AgentPanel, PanelAlert } from './agent-panel';
import { FactList } from './agent-parts';
import { CopyButton, ReadOnlyField, SecretOnce } from './copy-field';
import { ListLoading } from './list-states';
import { GuestsChoice } from './webhook-target-panel';

/** The address another program calls to start the flow. The key is shown once, in this panel, and leaves with it. */
export function IncomingWebhookPanel({ flow, onClose }: { flow: Pick<AgentFlowDetail, 'id' | 'usesAi' | 'definition'>; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const webhook = useAgentWebhook(flow.id);
  const newKey = useNewAgentWebhookKey();
  const removeKey = useRemoveAgentWebhookKey();
  const [asked, setAsked] = useState<'replace' | 'remove' | null>(null);
  const { data } = webhook;
  const fields = webhookFields(flow.definition);
  const hasKey = data?.hasKey || newKey.data !== undefined;
  const busy = newKey.isPending || removeKey.isPending;
  const create = () => newKey.mutateAsync(flow.id);
  const remove = async () => {
    await removeKey.mutateAsync(flow.id);
    newKey.reset();
  };
  const keyButton = (
    <Button key="key" type="button" variant={hasKey ? 'outline' : 'default'} loading={newKey.isPending} disabled={busy} onClick={() => (hasKey ? setAsked('replace') : void create().catch(() => undefined))} data-testid="agent-webhook-new-key">
      {t(hasKey ? 'agents.webhookIn.newKey' : 'agents.webhookIn.createKey')}
    </Button>
  );
  const copyAddress = data ? <CopyButton key="copy" variant={hasKey ? 'default' : 'outline'} value={data.url} label={t('agents.webhookIn.copyAddress')} /> : null;

  return (
    <AgentPanel
      title={t('agents.webhookIn.title')}
      withAi={flow.usesAi}
      busy={busy}
      onClose={onClose}
      testId="agent-webhook-in"
      footer={data ? (hasKey ? [keyButton, copyAddress] : [copyAddress, keyButton]) : undefined}
    >
      {webhook.isError && !data ? <ErrorState title={t('agents.webhookIn.loadError')} error={webhook.error} onRetry={() => void webhook.refetch()} testId="agent-webhook-error" /> : null}
      {webhook.isPending ? <ListLoading testId="agent-webhook-loading" /> : null}
      {data ? (
        <>
          <ReadOnlyField label={t('agents.webhookIn.address')} value={data.url} />
          {newKey.data ? <SecretOnce label={t('agents.webhookIn.key')} value={newKey.data.key} hint={t('agents.webhookIn.keepIt')} copyLabel={t('agents.webhookIn.copyKey')} testId="agent-webhook-key" /> : null}
          <FactList facts={[
            ...(newKey.data ? [] : [{ term: t('agents.webhookIn.key'), value: t(hasKey ? 'agents.webhookIn.once' : 'agents.webhookIn.noKey') }]),
            { term: t('agents.webhookIn.lastArrival'), value: data.lastArrivalAt ? say(momentText(data.lastArrivalAt, i18n.language)) : t('agents.webhookIn.never') },
            ...(fields ? [{ term: t('agents.webhookIn.fields'), value: fields.length > 0 ? fields.join(', ') : t('agents.webhookIn.noFields') }] : []),
          ]} />
          {fields ? <p className="text-sm text-(--stone-700)">{t('agents.webhookIn.fieldsRest')}</p> : null}
          {hasKey ? <p className="text-sm">{t('agents.webhookIn.signed')}</p> : <PanelAlert tone="warning" title={t('agents.webhookIn.keyNeeded')} />}
          {hasKey ? <button type="button" className={LINK_BUTTON} disabled={busy} onClick={() => setAsked('remove')} data-testid="agent-webhook-remove-key">{t('agents.webhookIn.removeKey')}</button> : null}
        </>
      ) : null}
      <ConfirmationDialog
        open={asked === 'replace'}
        onOpenChange={(open) => { if (!open) setAsked(null); }}
        title={t('agents.webhookIn.replaceTitle')}
        description={t('agents.webhookIn.replaceText')}
        confirmLabel={t('agents.webhookIn.newKey')}
        isLoading={newKey.isPending}
        onConfirm={async () => { await create(); }}
      />
      <ConfirmationDialog
        open={asked === 'remove'}
        onOpenChange={(open) => { if (!open) setAsked(null); }}
        title={t('agents.webhookIn.removeTitle')}
        description={t('agents.webhookIn.removeText')}
        confirmLabel={t('agents.webhookIn.removeKey')}
        variant="destructive"
        isLoading={removeKey.isPending}
        onConfirm={remove}
      />
    </AgentPanel>
  );
}

/** A flow found a new address to send data to: nothing leaves before an administrator says yes, and the data of the guests need a yes of their own. */
export function OutgoingWebhookPanel({ flow, webhook, onClose }: { flow: AgentFlowDetail; webhook: AgentFlowWebhook; onClose: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const { canManage } = useAgentAccess();
  const settings = useAgentSettings();
  const add = useAddWebhookTarget();
  const confirm = useConfirmWebhookTarget();
  const [address, setAddress] = useState(`https://${webhook.host}`);
  const [checked, setChecked] = useState(false);
  const [guests, setGuests] = useState(false);
  const busy = add.isPending || confirm.isPending;
  const what = flow.steps.find(({ key }) => key === webhook.stepKey)?.detail;
  const known = settings.data?.webhookTargets.find(({ host }) => host === webhook.host);
  const problem = checked && !known && webhookHost(address) !== webhook.host;

  async function send() {
    setChecked(true);
    if (!known && webhookHost(address) !== webhook.host) {
      document.getElementById(id)?.focus();
      return;
    }
    const target = known ?? await add.mutateAsync(address.trim());
    await confirm.mutateAsync({ id: target.id, includesGuests: guests });
    onClose();
  }

  return (
    <AgentPanel
      title={t('agents.webhookOut.title', { host: webhook.host })}
      withAi={flow.usesAi}
      busy={busy}
      onClose={onClose}
      testId="agent-webhook-out"
      footer={canManage ? (
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('agents.webhookOut.no')}</Button>
          <Button type="button" loading={busy} disabled={!settings.data} onClick={() => void send().catch(() => undefined)} data-testid="agent-webhook-confirm">{t('agents.webhookOut.confirm')}</Button>
        </>
      ) : <Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button>}
    >
      <FactList facts={[
        ...(what ? [{ term: t('agents.webhookOut.what'), value: what }] : []),
        { term: t('agents.webhook.guests'), value: t(guests ? 'agents.webhook.guestsIncluded' : 'agents.webhook.guestsNone') },
        ...(flow.trigger ? [{ term: t('agents.webhookOut.when'), value: flow.trigger.label }] : []),
      ]} />
      {canManage && settings.isError ? <ErrorState title={t('agents.rules.loadError')} error={settings.error} onRetry={() => void settings.refetch()} testId="agent-webhook-out-error" /> : null}
      {canManage && settings.data && !known ? (
        <div>
          <label htmlFor={id} className="text-sm font-semibold">{t('agents.webhook.fullAddress')}</label>
          <p id={`${id}-hint`} className="text-[13px] text-(--stone-700)">{t('agents.webhook.fullAddressHint')}</p>
          <Input id={id} inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} className="mt-1.5 h-11" disabled={busy} value={address} onChange={(event) => setAddress(event.target.value)}
            aria-invalid={problem || undefined} aria-describedby={problem ? `${id}-problem` : `${id}-hint`} />
          {problem ? <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-danger-foreground">{t('agents.webhook.otherHost', { host: webhook.host })}</p> : null}
        </div>
      ) : null}
      {webhook.includesGuests && canManage ? <GuestsChoice checked={guests} onChange={setGuests} disabled={busy} /> : null}
      {webhook.includesGuests && !canManage ? <p className="text-sm">{t('agents.webhook.guestsRule')}</p> : null}
      <p className="text-sm">{t('agents.webhookOut.administrator')}</p>
    </AgentPanel>
  );
}
