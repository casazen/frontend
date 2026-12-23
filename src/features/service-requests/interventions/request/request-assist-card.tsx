import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { AiContentNotice } from '@/components/shared/ai-content-notice';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { usePartnersByServiceCategory } from '@/queries/use-marketplace';
import { useRequestAssist, useRequestAssistAvailability } from '@/queries/use-service-request-assist';
import { useServiceCategories } from '@/queries/use-service-categories';
import type { ServiceRequestAssist, ServiceRequestAssistReason } from '@/types/service-request-assist';
import { assign, NO_SUPPLIER } from './request-form';
import { ASSIST_MAX_TEXT, ASSIST_MIN_TEXT, assistOutcome, realPropertyId, type AssistOutcome, type RequestValues } from './request-model';

interface RequestAssistCardProps {
  onUse: (channel: AssistOutcome['channel'], step: AssistOutcome['step']) => void;
}

const RETRYABLE: readonly ServiceRequestAssistReason[] = ['ai_unavailable', 'ai_invalid_answer'];

const SHORT_TEXT = 30;

/**
 * «Preferisci raccontarcelo?» under the choices of the step «Chi» (WIZ-AI-REQUEST): the host describes the job in a few words and the AI
 * proposes the service, the urgency, a sentence for the supplier and who to ask (CasaZen suppliers whenever one covers the property:
 * the rule is the server's, not the AI's). Nothing is decided without the host: the proposal is read, and «Vedi i fornitori» (or «Vedi i
 * partner») puts it in the answers of the wizard, which go on being the host's to change. The card exists only where an AI is in effect;
 * when the AI is not behind an answer it says why, and the wizard is the one it always was. A proposal of the external channel is
 * followed only where the catalog has a partner for its service: with none the card says so and leaves the way on to the host.
 */
export function RequestAssistCard({ onUse }: RequestAssistCardProps) {
  const { t } = useTranslation();
  const { control, setValue, getValues, register, formState } = useFormContext<RequestValues>();
  const categories = useServiceCategories();
  const { partnersFor } = usePartnersByServiceCategory();
  const availability = useRequestAssistAvailability();
  const assist = useRequestAssist();
  const propertyId = useWatch({ control, name: 'propertyId' });
  const text = useWatch({ control, name: 'assistText' });
  const [open, setOpen] = useState(true);
  const [answer, setAnswer] = useState<ServiceRequestAssist | null>(null);

  if (availability.data?.available !== true) return null;

  const trimmed = text.trim();
  const ready = trimmed.length >= ASSIST_MIN_TEXT && propertyId !== '';

  const ask = () => {
    if (!ready) return;
    assist.mutate({ propertyId: realPropertyId(propertyId), text: trimmed }, { onSuccess: (result) => setAnswer(result) });
  };

  const close = () => {
    assist.reset();
    setAnswer(null);
    setOpen(false);
  };

  const edit = () => {
    assist.reset();
    setAnswer(null);
  };

  const followable = (outcome: AssistOutcome) => outcome.channel !== 'external' || partnersFor(outcome.values.category ?? '').length > 0;

  const use = (proposal: ServiceRequestAssist) => {
    const outcome = assistOutcome(proposal, getValues(), categories.data ?? []);
    if (!outcome || !followable(outcome)) return;
    if (getValues('category') !== outcome.values.category) assign(setValue, NO_SUPPLIER);
    assign(setValue, outcome.values);
    onUse(outcome.channel, outcome.step);
  };

  const proposal = answer ? assistOutcome(answer, getValues(), categories.data ?? []) : null;

  return (
    <section className="min-w-0 rounded-lg border bg-card" aria-labelledby="request-assist-title" data-testid="request-assist">
      <h3 id="request-assist-title" className="border-b border-muted px-4 py-3 text-[15px] font-semibold">{t('requestWizard.assist.title')}</h3>
      <div className="min-w-0 space-y-3 p-4">
      <p className="text-[13px]">{t('requestWizard.assist.text')}</p>

      <div aria-live="polite" aria-busy={assist.isPending} className="min-w-0 space-y-3">
        {!open ? (
          <Button type="button" variant="outline" onClick={() => setOpen(true)} data-testid="request-assist-open">
            {t('requestWizard.assist.open')}
          </Button>
        ) : answer ? (
          proposal ? (
            <Proposal answer={answer} canUse={followable(proposal)} onUse={() => use(answer)} onEdit={edit} onSkip={close} />
          ) : (
            <NoProposal reason={answer.reason ?? 'ai_not_understood'} onRetry={ask} onEdit={edit} onSkip={close} retrying={assist.isPending} />
          )
        ) : (
          <>
            <Field
              label={t('requestWizard.assist.write.label')}
              hint={
                trimmed.length >= ASSIST_MIN_TEXT && trimmed.length < SHORT_TEXT
                  ? t('requestWizard.assist.write.tip')
                  : t('requestWizard.assist.write.hint')
              }
              counter={`${text.length}/${ASSIST_MAX_TEXT}`}
              error={formState.errors.assistText}
            >
              <Textarea
                rows={3}
                maxLength={ASSIST_MAX_TEXT}
                placeholder={t('requestWizard.assist.write.placeholder')}
                data-testid="request-assist-text"
                {...register('assistText')}
              />
            </Field>

            {assist.isError ? (
              <Alert variant="danger" action={<RetryButton onClick={ask} />} data-testid="request-assist-error">
                {getProblemMessage(assist.error, t) ?? t('requestWizard.assist.error')}
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 max-md:[&>*]:flex-1">
              <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={close} disabled={assist.isPending} data-testid="request-assist-close">
                {t('requestWizard.assist.write.close')}
              </Button>
              <Button type="button" size="sm" className="pointer-coarse:min-h-11" onClick={ask} disabled={!ready} loading={assist.isPending} data-testid="request-assist-submit">
                <Sparkles aria-hidden="true" className="size-4" />
                {assist.isPending ? t('requestWizard.assist.write.loading') : t('requestWizard.assist.write.submit')}
              </Button>
            </div>
          </>
        )}
      </div>
      {open ? <p className="text-xs text-muted-foreground">{t('requestWizard.assist.privacy')}</p> : null}
      </div>
    </section>
  );
}

export function AssistChoiceLine({ goTo }: { goTo: (stepId: string) => void }) {
  const { t } = useTranslation();
  const { control } = useFormContext<RequestValues>();
  const [category, aiCategory] = useWatch({ control, name: ['category', 'aiCategory'] });

  if (aiCategory === '' || aiCategory !== category) return null;

  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-info-border bg-info px-3.5 py-2 text-[13px] text-info-foreground" data-testid="request-ai-choice">
      <span>{t('requestWizard.assist.chosen', { service: getServiceCategoryLabel(aiCategory, t) })}</span>
      <Button type="button" variant="link" className="h-auto p-0 text-[13px] font-semibold text-foreground pointer-coarse:min-h-11" onClick={() => goTo('service')} data-testid="request-ai-choice-change">
        {t('requestWizard.assist.change')}
      </Button>
    </p>
  );
}

function RetryButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button type="button" size="sm" variant="outline" onClick={onClick} data-testid="request-assist-retry">
      {t('requestWizard.assist.none.retry')}
    </Button>
  );
}

interface ProposalProps {
  answer: ServiceRequestAssist;
  canUse: boolean;
  onUse: () => void;
  onEdit: () => void;
  onSkip: () => void;
}

function Proposal({ answer, canUse, onUse, onEdit, onSkip }: ProposalProps) {
  const { t } = useTranslation();
  const casazen = answer.channel === 'casazen';

  return (
    <div className="space-y-2 rounded-lg border border-info-border bg-info px-3.5 py-3 text-[13px] text-info-foreground" data-testid="request-assist-result" data-channel={answer.channel ?? undefined}>
      <p className="font-semibold">{t('requestWizard.assist.result.title')}</p>
      <p>
        {t('requestWizard.assist.result.service')}: <span data-testid="request-assist-category">{getServiceCategoryLabel(answer.category ?? '', t)}</span>
        {' · '}
        {t('requestWizard.assist.result.urgency')}: <span data-testid="request-assist-urgency">{t(`requestWizard.what.urgencies.${answer.urgency ?? 'Normal'}.title`)}</span>
        {' · '}
        {t('requestWizard.assist.result.who')}: <span data-testid="request-assist-who">
          {casazen ? t('requestWizard.assist.result.casazen', { count: Math.max(answer.casazenSuppliers, 1) }) : t('requestWizard.assist.result.external')}
        </span>
      </p>

      {answer.explanation ? <p>{answer.explanation}</p> : null}

      {answer.summary ? (
        <div className="space-y-1 rounded-md bg-card p-3 text-foreground" data-testid="request-assist-note">
          <p className="text-xs font-medium text-foreground/70">{t('requestWizard.assist.result.note')}</p>
          <p>{answer.summary}</p>
        </div>
      ) : null}

      <AiContentNotice visible />

      {canUse ? null : (
        <Alert variant="info" data-testid="request-assist-no-partners">
          {t('requestWizard.proposals.noPartners')}
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="ghost" className="text-foreground pointer-coarse:min-h-11" onClick={onEdit} data-testid="request-assist-edit">
          {t('requestWizard.assist.result.edit')}
        </Button>
        <Button type="button" size="sm" variant="ghost" className="text-foreground pointer-coarse:min-h-11" onClick={onSkip} data-testid="request-assist-skip">
          {t('requestWizard.assist.result.skip')}
        </Button>
        {canUse ? (
          <Button type="button" size="sm" className="bg-(--ink-800) text-white hover:bg-(--ink-800)/90 pointer-coarse:min-h-11" onClick={onUse} data-testid="request-assist-use">
            {casazen ? t('requestWizard.assist.result.useCasazen') : t('requestWizard.assist.result.usePartners')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

interface NoProposalProps {
  reason: ServiceRequestAssistReason;
  retrying: boolean;
  onRetry: () => void;
  onEdit: () => void;
  onSkip: () => void;
}

function NoProposal({ reason, retrying, onRetry, onEdit, onSkip }: NoProposalProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3" data-testid="request-assist-none" data-reason={reason}>
      <Alert variant="info" action={RETRYABLE.includes(reason) ? <RetryButton onClick={onRetry} /> : undefined}>
        {t(`requestWizard.assist.none.${reason}`)}
      </Alert>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={onEdit} disabled={retrying} data-testid="request-assist-edit">
          {t('requestWizard.assist.result.edit')}
        </Button>
        <Button type="button" variant="ghost" onClick={onSkip} data-testid="request-assist-skip">
          {t('requestWizard.assist.result.skip')}
        </Button>
      </div>
    </div>
  );
}
