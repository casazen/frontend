import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { propertySenderApi } from '@/api/property-sender.api';
import { questuraCredentialsApi } from '@/api/questura-credentials.api';
import { ChoiceCard } from '@/components/ui/choice-card';
import {
  confirmationOf, delegationTextKey, isAutomaticSender, knownReason, SENDER_WIZARD_DEFAULTS, switchKind, switchProblemOf, toSwitchRequest, type SenderWizardValues,
} from '@/features/compliance/sender-wizard/sender-wizard-model';
import { QuesturaCredentialsFields } from '@/features/properties/components/questura-credentials-fields';
import { EMPTY_QUESTURA_CREDENTIALS, validateQuesturaCredentials, type QuesturaCredentialsErrors } from '@/features/properties/components/questura-credentials-form';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { directRoutesPath, useDirectRoutes, type DirectRoutes } from '@/queries/use-direct-routes';
import type { PropertySender } from '@/types';
import type { ComplianceSenderType } from '@/types/checkin-wizard.types';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction, type PanelOutcome } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelChoices, PanelNote } from '../panel-parts';

export default function AutoSendPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const propertyId = item.propertyId ?? '';
  const sender = useQuery({ queryKey: ['today-panels', 'sender', propertyId], queryFn: () => propertySenderApi.get(propertyId), gcTime: 0, staleTime: Infinity });
  const routes = useDirectRoutes(propertyId);
  const failed = sender.isError ? sender : routes.isError ? routes : null;
  if (failed || sender.isPending || !routes.data) {
    return <PanelFrame loading={!failed} failed={failed && { error: getProblemMessage(failed.error, t), onRetry: () => void failed.refetch() }} />;
  }
  if (!sender.data) return <PanelFrame><PanelNote tone="warn">{t('panels.law.autoSend.noAccess')}</PanelNote></PanelFrame>;
  return <Choose read={sender.data} routes={routes.data} />;
}

const REFUSALS: Readonly<Record<string, string>> = {
  confirmationRequired: 'panels.law.autoSend.confirmFirst',
  delegationRequired: 'institutionalPortals.delegation',
  delegationOutdated: 'compliance.sender.delegation.unknownVersion',
  changedConcurrently: 'senderSettings.stale',
};

function Choose({ read, routes }: { read: PropertySender; routes: DirectRoutes }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { item, close, setDirty } = usePanel();
  const action = usePanelAction();
  const propertyId = read.propertyId;
  const property = item.row.property?.name ?? '';
  const canDirect = routes.alloggiatiAvailable || read.availableSenders.includes('CasaZen');
  const choices: ComplianceSenderType[] = [...(canDirect ? ['CasaZen' as const] : []), ...(read.availableSenders.includes('ChannelManager') ? ['ChannelManager' as const] : []), 'Manual'];
  const [sender, setSender] = useState<ComplianceSenderType | ''>(isAutomaticSender(read.sender) && choices.includes(read.sender) ? read.sender : choices.length === 2 ? choices[0] : '');
  const [consent, setConsent] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [reconciled, setReconciled] = useState(false);
  const [autoSend, setAutoSend] = useState<boolean | null>(null);
  const [credentials, setCredentials] = useState(EMPTY_QUESTURA_CREDENTIALS);
  const [errors, setErrors] = useState<QuesturaCredentialsErrors>({});
  const [askSeen, setAskSeen] = useState(false);

  const direct = sender === 'CasaZen';
  const textVersion = direct ? routes.delegationVersion : read.delegationTextVersion;
  const textKey = delegationTextKey(textVersion);
  const needsConsent = isAutomaticSender(sender) && (direct || !read.delegationAccepted);
  const changes = sender !== '' && switchKind(read.sender, sender) !== 'same';
  const canChangeAutoSend = hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION);
  const values: SenderWizardValues = {
    ...SENDER_WIZARD_DEFAULTS, sender, delegationConsentVersion: consent ? textVersion : '', switchConfirmed: sender && confirmed ? confirmationOf(read.sender, sender) : '', autoSendGuests: autoSend,
  };
  const choose = (value: ComplianceSenderType) => {
    setSender(value);
    setConsent(false);
    setConfirmed(false);
    setReconciled(false);
  };

  const withCasaZen = async (): Promise<PanelOutcome> => {
    if (!read.questuraCredentialsConfigured) {
      const found = validateQuesturaCredentials(credentials);
      setErrors(found);
      if (Object.keys(found).length > 0) throw new KnownPanelError(t('panels.frame.completeFirst'));
      await questuraCredentialsApi.set(propertyId, credentials);
    }
    await ApiClient.put<DirectRoutes>(`${directRoutesPath(propertyId)}/alloggiati`, { previousSendersDisabled: confirmed, periodReconciled: reconciled, delegationVersion: textVersion });
    return { title: t('panels.law.autoSend.done', { property }), body: t('panels.law.autoSend.doneCasaZen') };
  };
  const withChannelManager = async (): Promise<PanelOutcome | void> => {
    await propertySenderApi.switch(propertyId, toSwitchRequest(values, read, { canChangeAutoSend }));
    const test = await propertySenderApi.testConnection(propertyId);
    if (test.outcome === 'Verified') return { title: t('panels.law.autoSend.done', { property }), body: t('compliance.sender.test.outcome.active') };
    if (test.outcome === 'Unverifiable') {
      setAskSeen(true);
      return;
    }
    const reason = knownReason(test.reason);
    throw new KnownPanelError(t(reason ? `compliance.sender.test.reason.${reason}` : 'compliance.sender.test.outcome.inactive'));
  };
  const activate = () => void action.run(async () => {
    if (direct) return withCasaZen();
    if (sender === 'ChannelManager') return withChannelManager();
    if (changes) await propertySenderApi.switch(propertyId, toSwitchRequest(values, read));
    setDirty(false);
    close();
  }, {
    message: (error) => {
      const known = knownPanelMessage(error);
      const refusal = switchProblemOf(error);
      return known ?? (refusal && REFUSALS[refusal] ? t(REFUSALS[refusal]) : undefined);
    },
    fallback: t('institutionalPortals.activationFailed'),
  });
  const declare = () => void action.run(async () => {
    await propertySenderApi.declareActivated(propertyId);
    return { title: t('panels.law.autoSend.declared', { property }), body: t('compliance.sender.test.outcome.declared') };
  }, { fallback: t('compliance.sender.test.declareError') });

  if (askSeen) {
    return (
      <PanelFrame action={action} submitLabel={t('compliance.sender.test.ask.yes')} onSubmit={declare} others={[{ label: t('panels.law.autoSend.notSeen'), onClick: () => setAskSeen(false) }]}>
        <PanelNote testId="auto-send-ask"><p className="font-semibold">{t('compliance.sender.test.ask.title')}</p><p>{t('compliance.sender.test.ask.text')}</p></PanelNote>
      </PanelFrame>
    );
  }
  return (
    <PanelFrame action={action} submitLabel={t(sender === 'Manual' ? 'panels.law.autoSend.keep' : 'panels.law.autoSend.submit')} onSubmit={activate}>
      <PanelChoices needed={sender === ''} legend={t('panels.law.autoSend.who')}>
        {choices.map((value) => (
          <ChoiceCard key={value} name="sender" value={value} title={t(`compliance.sender.choice.options.${value}.title`)} description={t(`panels.law.autoSend.option.${value}`)} checked={sender === value} onChange={() => choose(value)} />
        ))}
      </PanelChoices>
      {direct && !read.questuraCredentialsConfigured ? (
        <div data-panel-needed={Object.values(credentials).every(Boolean) ? undefined : ''}>
          <QuesturaCredentialsFields values={credentials} errors={errors} onChange={(field, value) => { setCredentials((current) => ({ ...current, [field]: value })); setErrors((current) => ({ ...current, [field]: undefined })); }} />
        </div>
      ) : null}
      {direct ? (
        <>
          <PanelNote tone="warn">{t('institutionalPortals.cutoverHint')}</PanelNote>
          <PanelCheck needed={!confirmed} title={t('institutionalPortals.disabled')} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          <PanelCheck needed={!reconciled} title={t('institutionalPortals.reconciled')} checked={reconciled} onChange={(event) => setReconciled(event.target.checked)} />
        </>
      ) : changes ? (
        <PanelCheck needed={!confirmed} title={t('compliance.sender.summary.switch.confirm')} description={t(`compliance.sender.summary.switch.${switchKind(read.sender, sender)}`)} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
      ) : null}
      {needsConsent ? (
        textKey ? (
          <>
            <details className="rounded-lg border px-3.5 py-1 text-sm" open>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{t('compliance.sender.delegation.textLabel')}</summary>
              <p className="max-h-48 overflow-y-auto pb-3 whitespace-pre-line" tabIndex={0}>{t(textKey)}</p>
            </details>
            <PanelCheck needed={!consent} title={t('compliance.sender.delegation.consent')} checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          </>
        ) : <div data-panel-needed=""><PanelNote tone="warn">{t('compliance.sender.delegation.unknownVersion')}</PanelNote></div>
      ) : null}
      {sender === 'ChannelManager' && canChangeAutoSend ? (
        <PanelCheck title={t('compliance.sender.autoSend.label')} description={t('compliance.sender.autoSend.consequence.on')} checked={autoSend ?? read.autoSendGuestsToOctorate === true} onChange={(event) => setAutoSend(event.target.checked)} />
      ) : null}
    </PanelFrame>
  );
}
