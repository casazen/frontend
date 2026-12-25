import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useConfirmWebhookTarget, useNewWebhookSecret } from '@/queries/agents.queries';
import type { AgentWebhookTarget } from '@/types/agents.types';
import { guestsYes } from '../agents-model';
import { AgreeBox } from '../portals/portal-fields';
import { AgentPanel, PanelAlert } from './agent-panel';
import { FactList } from './agent-parts';
import { SecretOnce } from './copy-field';

/** The yes to the data of the guests, apart from the one to the address and never already given. */
export function GuestsChoice({ checked, onChange, disabled }: { checked: boolean; onChange: (checked: boolean) => void; disabled: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <AgreeBox title={t('agents.webhook.sendGuests')} detail={t('agents.webhook.sendGuestsHint')} checked={checked} onChange={onChange} disabled={disabled} />
      {checked ? <PanelAlert tone="warning" title={t('agents.webhookOut.guestsTitle')}>{t('agents.webhookOut.guestsText')}</PanelAlert> : null}
    </div>
  );
}

/** One address the flows send data to: the two confirmations, and the secret whoever receives the data checks our signature with. */
export function WebhookTargetPanel({ target, onClose }: { target: AgentWebhookTarget; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const confirm = useConfirmWebhookTarget();
  const secret = useNewWebhookSecret();
  const [guests, setGuests] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const busy = confirm.isPending || secret.isPending;
  const guestsSince = guestsYes(target);
  const day = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long' });
  const save = () => { confirm.mutateAsync({ id: target.id, includesGuests: guests }).then(onClose, () => undefined); };

  return (
    <AgentPanel
      title={target.host}
      withAi={false}
      busy={busy}
      onClose={onClose}
      testId="agent-webhook-target"
      footer={(
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setReplacing(true)} data-testid="agent-webhook-new-secret">{t('agents.webhook.newSecret')}</Button>
          {target.confirmedAt && !guests ? null : <Button type="button" loading={confirm.isPending} disabled={busy} onClick={save} data-testid="agent-webhook-target-save">{t(target.confirmedAt ? 'agents.save' : 'agents.webhookOut.confirm')}</Button>}
        </>
      )}
    >
      <FactList facts={[
        { term: t('agents.webhook.address'), value: target.confirmedAt ? t('agents.webhook.confirmedOn', { date: day(target.confirmedAt) }) : t('agents.webhook.toConfirm') },
        { term: t('agents.webhook.guests'), value: guestsSince ? t('agents.webhook.guestsSince', { date: day(guestsSince) }) : t('agents.webhook.guestsNone') },
        ...(secret.data ? [] : [{ term: t('agents.webhook.secret'), value: t('agents.webhookIn.once') }]),
      ]} />
      {guestsSince ? <p className="text-sm">{t('agents.webhook.guestsForGood')}</p> : <GuestsChoice checked={guests} onChange={setGuests} disabled={busy} />}
      {secret.data ? <SecretOnce label={t('agents.webhook.secret')} value={secret.data.secret} hint={t('agents.webhook.secretKeepIt')} copyLabel={t('agents.webhook.copySecret')} testId="agent-webhook-secret" /> : null}
      <p className="text-sm text-(--stone-700)">{t('agents.webhook.secretHint')}</p>
      <ConfirmationDialog
        open={replacing}
        onOpenChange={setReplacing}
        title={t('agents.webhook.replaceSecretTitle')}
        description={t('agents.webhook.replaceSecretText')}
        confirmLabel={t('agents.webhook.newSecret')}
        isLoading={secret.isPending}
        onConfirm={async () => { await secret.mutateAsync(target.id); }}
      />
    </AgentPanel>
  );
}
