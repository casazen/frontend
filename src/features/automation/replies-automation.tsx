import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { assistantProblemMessage, thresholdPercent } from '@/features/assistant/lib/assistant-model';
import { useAssistantRules, useSaveAssistantRules } from '@/queries/use-assistant-settings';
import { Actions, Flow, ModeChoice, ModuleNeeded, StepBar, type AutomationStepProps } from './automation-parts';
import { ASSISTANT_PATH } from './use-automation-offers';

type Mode = 'auto' | 'draft';

export function RepliesAutomation({ needsModule, onBack, onClose, onDone, onBusy }: AutomationStepProps) {
  const { t } = useTranslation();
  const rules = useAssistantRules(!needsModule);
  const save = useSaveAssistantRules();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode>('auto');

  const activate = () => {
    const base = rules.data;
    if (!base) return;
    onBusy(true);
    const { tone, languages, signature, hoursFrom, hoursTo, allowedTopics, forbiddenTopics, confidenceThreshold } = base;
    save.mutate(
      { base, request: { enabled: true, autoSend: mode === 'auto', tone, languages, signature, hoursFrom, hoursTo, allowedTopics, forbiddenTopics, confidenceThreshold } },
      {
        onSuccess: () => onDone({ title: t(mode === 'auto' ? 'automation.done.ai' : 'automation.done.draft'), body: t('automation.done.body') }),
        onSettled: () => onBusy(false),
      },
    );
  };

  return (
    <>
      <StepBar steps={[t('automation.steps.what'), t('automation.steps.activate')]} current={step} />
      {step === 0 ? (
        <>
          <Flow when={t('automation.replies.when')} does={t('automation.replies.does')} fail={t('automation.replies.fail')} />
          {needsModule ? <ModuleNeeded onClose={onClose} /> : null}
          <Actions>
            <Button type="button" variant="outline" onClick={onBack ?? onClose}>{t(onBack ? 'automation.back' : 'automation.cancel')}</Button>
            {needsModule ? null : <Button type="button" onClick={() => setStep(1)} data-testid="automation-next">{t('automation.next')}</Button>}
          </Actions>
        </>
      ) : (
        <>
          {rules.data ? (
            <div className="space-y-4">
              <ModeChoice<Mode>
                legend={t('automation.activate.freedom')}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'auto', label: t('automation.replies.auto', { percent: thresholdPercent(rules.data.confidenceThreshold) }), hint: t('automation.replies.autoHint') },
                  { value: 'draft', label: t('automation.replies.draft'), hint: t('automation.replies.draftHint') },
                ]}
              />
              <p className="text-sm text-muted-foreground">
                {t('automation.activate.whereReplies')}{' '}
                <Link to={ASSISTANT_PATH} onClick={onClose} className="font-semibold text-primary-text hover:underline">{t('automation.replies.rules')}</Link>
              </p>
            </div>
          ) : rules.isError ? (
            <Alert variant="danger">{t('automation.replies.loadError')}</Alert>
          ) : <SkeletonLine lines={3} />}
          {save.isError ? <Alert variant="danger" className="mt-4" data-testid="automation-error">{assistantProblemMessage(save.error, t) || t('automation.activate.error')}</Alert> : null}
          <Actions>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setStep(0)}>{t('automation.back')}</Button>
            {rules.isError
              ? <Button type="button" onClick={() => void rules.refetch()}>{t('automation.retry')}</Button>
              : <Button type="button" disabled={!rules.data} loading={save.isPending} onClick={activate} data-testid="automation-activate">{t('automation.activateAction')}</Button>}
          </Actions>
        </>
      )}
    </>
  );
}
